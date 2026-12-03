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

test("Full-body Box3 Character framing, Superman support, Ember & Gold theme, circular chart, and nav are wired", () => {
  const vm = require("node:vm");
  const charAvatar = fs.readFileSync(path.join(__dirname, "..", "characterverse", "src", "components", "viewer", "CharacterAvatar.jsx"), "utf8");
  const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const scriptJs = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const styleCss = fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8");
  const serverJs = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  const migrationJs = fs.readFileSync(path.join(__dirname, "..", "group-migration.js"), "utf8");

  // 1. Box3 bounding-box framing (with SkinnedMesh getVertexPosition) & explicit 100% container dimensions
  assert.equal(charAvatar.includes("new THREE.Box3()"), true);
  assert.equal(charAvatar.includes("child.getVertexPosition"), true);
  assert.equal(styleCss.includes(".profile-v2-three-col"), true);
  assert.equal(styleCss.includes(".profile-toolbar-right"), true);
  assert.equal(charAvatar.includes("resolveCharacterDataFromAppearance"), true);
  assert.equal(charAvatar.includes("camera.lookAt(center.x, center.y, center.z)"), true);
  assert.equal(charAvatar.includes("width: '100%', height: '100%'"), true);

  // 2. Ember & Gold theme, zero purple background in profile page, and icon-only theme toggle
  assert.equal(indexHtml.includes('id="profileThemeToggle"'), true);
  assert.equal(indexHtml.includes('Day / Night'), false);
  const profilePageCss = styleCss.slice(styleCss.indexOf(".leetcode-profile-page {"), styleCss.indexOf(".leetcode-profile-shell {"));
  assert.equal(profilePageCss.includes("#0d0c0b"), true);
  assert.equal(profilePageCss.includes("#ebe6f0"), false);

  // 3. Compact circular LeetCode chart (zero pct text on ring, separate LeetCode % box, hover + touch/click interaction)
  assert.equal(indexHtml.includes('id="routeProfileLeetCodeChart"'), true);
  assert.equal(indexHtml.includes('id="routeProfileLeetCodePctBox"'), true);
  assert.equal(indexHtml.includes('<h4>LeetCode</h4>'), true);
  assert.equal(scriptJs.includes('class="lc-donut-pct"'), false);
  assert.equal(scriptJs.includes('pointerenter'), true);
  assert.equal(scriptJs.includes('pointerleave'), true);
  assert.equal(indexHtml.includes('id="routeProfileLeetCodeTitle"'), false);
  const fnStart = scriptJs.indexOf("function computeLeetCodeDonutSegments(");
  const fnEnd = scriptJs.indexOf("function renderProfileLeetCodeChart(", fnStart);
  const ctx = {};
  vm.runInNewContext(scriptJs.slice(fnStart, fnEnd), ctx);
  const donut = ctx.computeLeetCodeDonutSegments({ total: 100, easy: 50, medium: 49, hard: 1 });
  assert.equal(donut.total, 100);
  assert.equal(donut.segments.length, 3);
  assert.equal(donut.segments[0].pct, 50);
  assert.equal(donut.segments[2].pct, 1);
  assert.ok(donut.segments[2].frac >= 0.04); // small segment stays interactable
  const zeroDonut = ctx.computeLeetCodeDonutSegments({ total: 0, easy: 0, medium: 0, hard: 0 });
  assert.equal(zeroDonut.total, 0);
  assert.equal(zeroDonut.segments.length, 0);

  // 4. Dec 2026 legacy-exam-break cleanup & single coin amount in timeline
  assert.equal(migrationJs.includes('$pull: { breaks: { id: "legacy-exam-break" } }'), true);
  assert.equal(serverJs.includes("detail: `${categoryLabel} · ${date}`"), true);

  // 5. Navigation, 3-col Hero, 5 KPIs, 3-col Lower Grid, & illuminated platform
  assert.equal(charAvatar.includes("circleGeometry"), true);
  assert.equal(serverJs.includes("loadMergedLeetCodeMap(db, [memberId])"), true);
  assert.equal(indexHtml.includes('class="profile-v2-hero-right"'), true);
  assert.equal(indexHtml.includes('class="profile-v2-three-col"'), true);
  assert.equal(indexHtml.includes('id="myProfileNavBtn"'), true);
  assert.equal(indexHtml.includes('id="routeProfileHeatmapSection"'), true);
  assert.equal(indexHtml.includes('id="routeProfileBadgesSection"'), true);
  assert.equal(indexHtml.includes('id="routeProfileActivitySection"'), true);
  assert.equal(indexHtml.includes('id="profileMonthlyModal"'), true);
  assert.equal(indexHtml.includes('id="profileBadgesModal"'), true);
  assert.equal(indexHtml.includes('id="profileDailyModal"'), true);
  assert.equal(scriptJs.includes("data-profile-member-id"), true);
  assert.equal(styleCss.includes(".profile-v2-portrait-stage"), true);

  // 6. Heatmap is placed OUTSIDE hero, immediately BEFORE the 3-card summary row
  const heroEndIdx = indexHtml.indexOf("</section>", indexHtml.indexOf("class=\"leetcode-profile-card profile-v2-hero\""));
  const heatmapIdx = indexHtml.indexOf('id="routeProfileHeatmapSection"');
  const threeColIdx = indexHtml.indexOf('class="profile-v2-three-col"');
  assert.ok(heroEndIdx > 0 && heatmapIdx > heroEndIdx && threeColIdx > heatmapIdx);
  assert.equal(scriptJs.includes("hm-board"), true);
  assert.equal(scriptJs.includes("hm-month-block"), true);
  assert.equal(scriptJs.includes("--hm-month-cols"), true);
  const hmFn = scriptJs.slice(scriptJs.indexOf("function renderProfileHeatmap("), scriptJs.indexOf("function renderProfileBadges("));
  assert.equal(hmFn.includes("is-pad"), false);
  assert.equal(styleCss.includes("#ff8b42"), true);
  assert.equal(styleCss.includes("#ffc247"), true);
});

test("Yearly heatmap monthly mini-grids compute exact 4, 5, 6 week columns, leap Feb 29, 12-month cap, and zero phantom cells", () => {
  const vm = require("node:vm");
  const scriptJs = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const fnStart = scriptJs.indexOf("function buildHeatmapMonthBlocks(");
  const fnEnd = scriptJs.indexOf("function renderProfileHeatmap(", fnStart);
  const ctx = {};
  vm.runInNewContext(scriptJs.slice(fnStart, fnEnd), ctx);

  const makeMonth = (ym, days) => Array.from({ length: days }, (_, i) => ({
    date: `${ym}-${String(i + 1).padStart(2, "0")}`,
    status: "pending",
    level: 0
  }));

  // Feb 2026: 28 days starting Sunday (offset 0) -> 4 columns
  // Feb 2024: 29 days (leap) starting Thursday (offset 4) -> 5 columns
  // Aug 2026: 31 days starting Saturday (offset 6) -> 6 columns
  const blocks = ctx.buildHeatmapMonthBlocks([
    ...makeMonth("2024-02", 29),
    ...makeMonth("2026-02", 28),
    ...makeMonth("2026-08", 31)
  ]);
  assert.equal(blocks.length, 3);

  const [febLeap, feb2026, aug2026] = blocks;
  assert.equal(febLeap.daysCount, 29);
  assert.equal(febLeap.firstWeekdayOffset, 4);
  assert.equal(febLeap.weekColumns, 5);
  assert.equal(febLeap.cells.length, 29);
  assert.equal(febLeap.cells[0].gridColumn, 1);
  assert.equal(febLeap.cells[0].gridRow, 5); // Thursday = row 5 (1-indexed)

  assert.equal(feb2026.daysCount, 28);
  assert.equal(feb2026.firstWeekdayOffset, 0);
  assert.equal(feb2026.weekColumns, 4);
  assert.equal(feb2026.cells[27].gridColumn, 4);
  assert.equal(feb2026.cells[27].gridRow, 7); // Saturday = row 7

  assert.equal(aug2026.daysCount, 31);
  assert.equal(aug2026.firstWeekdayOffset, 6);
  assert.equal(aug2026.weekColumns, 6);
  assert.equal(aug2026.cells[0].gridColumn, 1);
  assert.equal(aug2026.cells[0].gridRow, 7); // Saturday = row 7

  // Rolling 365-day range (Dec 2025..Dec 2026 = 13 prefixes) caps cleanly at 12 chronological month blocks
  const { computeProfileActivityAndStreaks } = require("../profile-v2");
  const rolling = computeProfileActivityAndStreaks({
    memberId: "m1",
    group: { id: "g1", timezone: "Asia/Kolkata", startDate: "2024-01-01", breaks: [] },
    member: { id: "m1", joinedDate: "2024-01-01", legacy: true },
    weeks: {},
    now: new Date("2026-12-03T12:00:00Z")
  });
  const rollingBlocks = ctx.buildHeatmapMonthBlocks(rolling.heatmap);
  assert.equal(rollingBlocks.length, 12);
  assert.equal(rollingBlocks[0].ym, "2026-01");
  assert.equal(rollingBlocks[11].ym, "2026-12");
  // No duplicate dates across all 12 blocks
  const seenDates = new Set(rollingBlocks.flatMap(b => b.cells.map(c => c.date)));
  assert.equal(seenDates.size, rollingBlocks.reduce((acc, b) => acc + b.cells.length, 0));
});

test("Monthly calendars render exact 28, 29 (leap), 30, and 31 days with proper eligibility and future pending", () => {
  const { scoreMemberMonth } = require("../scoring");
  const { computeProfileActivityAndStreaks } = require("../profile-v2");
  const group = {
    id: "g1",
    timezone: "Asia/Kolkata",
    startDate: "2024-01-01",
    breaks: []
  };
  const member = { id: "m1", joinedDate: "2024-01-01", legacy: true };

  // Feb non-leap (2025-02 -> 28 days), Feb leap (2024-02 -> 29 days), 30-day (2026-09), 31-day (2026-10)
  const feb2025 = scoreMemberMonth({ yearMonth: "2025-02", group, member, todayIso: "2026-12-03" });
  const feb2024 = scoreMemberMonth({ yearMonth: "2024-02", group, member, todayIso: "2026-12-03" });
  const sep2026 = scoreMemberMonth({ yearMonth: "2026-09", group, member, todayIso: "2026-12-03" });
  const oct2026 = scoreMemberMonth({ yearMonth: "2026-10", group, member, todayIso: "2026-12-03" });

  assert.equal(feb2025.days.length, 28);
  assert.equal(feb2024.days.length, 29);
  assert.equal(sep2026.days.length, 30);
  assert.equal(oct2026.days.length, 31);

  // Leading alignment: 2024-02-01 is Thursday (dayOfWeek = 4)
  assert.equal(feb2024.days[0].dayOfWeek, 4);
  // Sunday has status null and eligible false (2024-02-04 is Sunday)
  const sunday = feb2024.days.find(d => d.date === "2024-02-04");
  assert.equal(sunday.isSunday, true);
  assert.equal(sunday.eligible, false);
  assert.equal(sunday.status, null);

  // Future dates in current month must not be counted as missed
  const dec2026 = scoreMemberMonth({ yearMonth: "2026-12", group, member, upToDateIso: "2026-12-03", todayIso: "2026-12-03" });
  const futureDay = dec2026.days.find(d => d.date === "2026-12-15");
  assert.equal(futureDay.isFuture, true);
  assert.notEqual(futureDay.status, "missed");

  // Yearly heatmap preserves chronological 365-day rolling coverage
  const activity = computeProfileActivityAndStreaks({
    memberId: "m1",
    group,
    member,
    weeks: {},
    now: new Date("2026-12-03T12:00:00Z")
  });
  assert.equal(activity.heatmap.length, 365);
  assert.equal(activity.heatmap[0].date < activity.heatmap[364].date, true);
  assert.equal(activity.heatmap[364].date, "2026-12-03");
});
