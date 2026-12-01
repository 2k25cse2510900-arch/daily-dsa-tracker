"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  BADGE_CATALOG,
  computeLevelFromXp,
  computeProfileActivityAndStreaks,
  evaluateBadges,
  syncVerifiedXpAndBadges
} = require("../profile-v2");

function createMemoryDb() {
  const collections = new Map();
  const getCol = name => {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  };
  return {
    collection(name) {
      const store = getCol(name);
      return {
        async findOne(filter = {}) {
          if (filter._id && store.has(filter._id)) return structuredClone(store.get(filter._id));
          for (const doc of store.values()) {
            if (Object.entries(filter).every(([k, v]) => doc[k] === v)) return structuredClone(doc);
          }
          return null;
        },
        find(filter = {}) {
          const rows = [];
          for (const doc of store.values()) {
            if (Object.entries(filter).every(([k, v]) => doc[k] === v)) rows.push(structuredClone(doc));
          }
          return {
            async toArray() { return rows; }
          };
        },
        async updateOne(filter = {}, update = {}, opts = {}) {
          const id = filter._id;
          const existing = id && store.has(id) ? store.get(id) : null;
          if (!existing && !opts.upsert) return { matchedCount: 0 };
          if (!existing && opts.upsert) {
            const doc = { ...(id ? { _id: id } : {}), ...(update.$setOnInsert || {}), ...(update.$set || {}) };
            store.set(doc._id, structuredClone(doc));
            return { matchedCount: 0, upsertedId: doc._id };
          }
          const updated = structuredClone(existing);
          if (update.$set) Object.assign(updated, update.$set);
          store.set(id, updated);
          return { matchedCount: 1 };
        },
        count() { return store.size; }
      };
    }
  };
}

test("Streaks skip pre-joining dates, Sundays, and official breaks; missed past day breaks streak", () => {
  const group = {
    _id: "g1",
    timezone: "Asia/Kolkata",
    groupStartDate: "2026-08-01",
    breaks: [{
      id: "b1",
      name: "Midterm Break",
      type: "exam",
      startDate: "2026-08-06",
      endDate: "2026-08-07",
      timezone: "Asia/Kolkata",
      affectedModules: ["daily", "concepts", "report"]
    }]
  };
  const member = { id: "u1", name: "Alice", joinedDate: "2026-08-03" };

  // Week 2: Mon Aug 3 (slot 0) .. Sat Aug 8 (slot 5)
  // Aug 3-5 done (3 days), Aug 6-7 break (ineligible), Aug 8 done (4th day), Aug 9 Sunday (skipped)
  // Week 3: Mon Aug 10 (slot 0) done (5th day), Tue Aug 11 (slot 1) pending (today = 2026-08-11 -> deadline not passed!)
  const weeks = {
    "2": { daily: { u1: ["done", "done", "done", "blank", "blank", "done"] }, concepts: { u1: ["done", "blank"] } },
    "3": { daily: { u1: ["done", "blank", "blank", "blank", "blank", "blank"] }, concepts: {} }
  };

  const res = computeProfileActivityAndStreaks({
    memberId: "u1",
    group,
    member,
    weeks,
    now: new Date("2026-08-11T08:00:00.000Z") // 13:30 IST on 2026-08-11
  });

  assert.equal(res.currentStreak, 5);
  assert.equal(res.longestStreak, 5);
  assert.equal(res.totalActiveDays, 5);
  assert.equal(res.totalConceptsCompleted, 1);
  assert.equal(res.totalTasksCompleted, 6);

  // Pre-joining and break cells in heatmap are null
  const aug1 = res.heatmap.find(d => d.date === "2026-08-01");
  const aug6 = res.heatmap.find(d => d.date === "2026-08-06");
  assert.equal(aug1.status, null);
  assert.equal(aug6.status, null);

  // If today is Aug 12, then Aug 11 missed its deadline -> currentStreak resets to 0, longestStreak stays 5
  const afterMiss = computeProfileActivityAndStreaks({
    memberId: "u1",
    group,
    member,
    weeks,
    now: new Date("2026-08-12T08:00:00.000Z")
  });
  assert.equal(afterMiss.currentStreak, 0);
  assert.equal(afterMiss.longestStreak, 5);
});

test("XP calculation is idempotent, never deducts on missed days, and omits unverified quiz/battle badges", async () => {
  const db = createMemoryDb();
  const group = { _id: "g2", timezone: "Asia/Kolkata", groupStartDate: "2026-08-01", breaks: [] };
  const member = { id: "u2", name: "Bob", joinedDate: "2026-08-01" };
  const weeks = {
    "1": { daily: { u2: [null, null, null, null, null, "done"] }, concepts: { u2: ["done", "blank"] } }
  };

  const activity = computeProfileActivityAndStreaks({
    memberId: "u2",
    group,
    member,
    weeks,
    now: new Date("2026-08-03T08:00:00.000Z")
  });

  const first = await syncVerifiedXpAndBadges(db, { memberId: "u2", activity, hasGoldenMonth: false });
  const second = await syncVerifiedXpAndBadges(db, { memberId: "u2", activity, hasGoldenMonth: false });

  // 1 daily (25) + 1 concept (40) + First Step bronze badge (50) = 115 XP
  assert.equal(first.xp.totalXp, 115);
  assert.equal(second.xp.totalXp, 115);
  assert.equal(db.collection("memberXpLedger").count(), 3);
  assert.equal(first.xp.level, 2); // L1->L2 needs 100 XP, so 115 XP = Level 2 with 15/200 XP
  assert.equal(first.xp.currentLevelXp, 15);
  assert.equal(first.xp.nextLevelXp, 200);

  // Verify no quiz/battle badges exist in catalog
  assert.equal(BADGE_CATALOG.some(b => /quiz|battle|arena/i.test(b.id)), false);
});

test("Badge catalog unlocks First Step, 7/14/30-Day Streaks, Century Club, Golden Month, and Concept Master", () => {
  const badges = evaluateBadges({
    totalActiveDays: 100,
    totalTasksCompleted: 115,
    totalConceptsCompleted: 15,
    longestStreak: 30,
    hasGoldenMonth: true
  });

  for (const id of ["first-step", "streak-7", "streak-14", "streak-30", "half-century", "century-club", "golden-month", "concept-apprentice", "concept-master"]) {
    const b = badges.find(item => item.id === id);
    assert.equal(b?.unlocked, true, `Expected badge ${id} to unlock`);
  }
  assert.deepEqual(computeLevelFromXp(0), { level: 1, totalXp: 0, currentLevelXp: 0, nextLevelXp: 100, progressPercent: 0 });
});

test("Full-body Character framing, My Profile nav button, and clickable leaderboard links are wired", () => {
  const charAvatar = fs.readFileSync(path.join(__dirname, "..", "characterverse", "src", "components", "viewer", "CharacterAvatar.jsx"), "utf8");
  const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const scriptJs = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const styleCss = fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8");

  assert.equal(charAvatar.includes("camera.position.set(0, 0.85, 4.35)"), true);
  assert.equal(indexHtml.includes('id="myProfileNavBtn"'), true);
  assert.equal(indexHtml.includes('id="routeProfileHeatmapSection"'), true);
  assert.equal(indexHtml.includes('id="routeProfileBadgesSection"'), true);
  assert.equal(indexHtml.includes('id="routeProfileActivitySection"'), true);
  assert.equal(scriptJs.includes("data-profile-member-id"), true);
  assert.equal(styleCss.includes(".profile-v2-portrait-stage"), true);
});
