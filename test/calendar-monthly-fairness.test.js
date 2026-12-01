"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  monthBounds,
  getPhaseForDate,
  isDateEligibleForMember,
  resolveGroupStartDate,
  resolveMemberStartDate,
  scheduledSlotsForMemberWeek
} = require("../group-schedule");
const { scoreMemberWeek, scoreMemberMonth } = require("../scoring");
const {
  buildMonthlyLeaderboardRows,
  finalizeWeeklySnapshot,
  finalizeMonthlySnapshot,
  finalizeCompletedPeriodsForAllGroups
} = require("../period-snapshots");
const { ensureLegacyGroup } = require("../group-migration");

function createMemoryDb() {
  const collections = new Map();
  const getCol = name => {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  };
  const matches = (doc, filter = {}) => {
    for (const [k, v] of Object.entries(filter)) {
      if (v && typeof v === "object" && "$exists" in v) {
        const exists = doc[k] !== undefined;
        if (exists !== v.$exists) return false;
      } else if (doc[k] !== v) {
        return false;
      }
    }
    return true;
  };
  return {
    collection(name) {
      const store = getCol(name);
      return {
        async findOne(filter = {}) {
          for (const doc of store.values()) {
            if (matches(doc, filter)) return structuredClone(doc);
          }
          return null;
        },
        find(filter = {}) {
          const rows = [];
          for (const doc of store.values()) {
            if (matches(doc, filter)) rows.push(structuredClone(doc));
          }
          return {
            sort() { return this; },
            async toArray() { return rows; }
          };
        },
        async updateOne(filter = {}, update = {}, opts = {}) {
          let existing = null;
          for (const [key, doc] of store.entries()) {
            if (matches(doc, filter)) { existing = { key, doc }; break; }
          }
          if (!existing && !opts.upsert) return { matchedCount: 0, modifiedCount: 0 };
          if (!existing && opts.upsert) {
            const doc = { ...(filter._id ? { _id: filter._id } : {}), ...(update.$setOnInsert || {}), ...(update.$set || {}) };
            const key = doc._id || `${store.size + 1}`;
            doc._id = key;
            store.set(key, structuredClone(doc));
            return { matchedCount: 0, modifiedCount: 0, upsertedId: key };
          }
          const updated = structuredClone(existing.doc);
          if (update.$set) Object.assign(updated, update.$set);
          store.set(existing.key, updated);
          return { matchedCount: 1, modifiedCount: 1 };
        },
        async insertOne(doc) {
          const key = doc._id || `${store.size + 1}`;
          store.set(key, structuredClone({ ...doc, _id: key }));
          return { insertedId: key };
        },
        count() { return store.size; }
      };
    }
  };
}

test("Group created August 2; member joins August 3 -> pre-joining dates are null/ineligible", () => {
  const group = {
    _id: "group-aug2",
    timezone: "Asia/Kolkata",
    groupStartDate: "2026-08-02",
    breaks: []
  };
  const member = {
    id: "m-aug3",
    name: "Late Joiner",
    joinedDate: "2026-08-03"
  };

  assert.equal(resolveGroupStartDate(group), "2026-08-02");
  assert.equal(resolveMemberStartDate(member, group), "2026-08-03");
  assert.equal(isDateEligibleForMember("2026-08-01", group, member), false);
  assert.equal(isDateEligibleForMember("2026-08-02", group, member), false); // Sunday + before join
  assert.equal(isDateEligibleForMember("2026-08-03", group, member), true);

  const augSummary = scoreMemberMonth({
    yearMonth: "2026-08",
    weeks: {},
    group,
    member,
    todayIso: "2026-08-31"
  });
  const aug1 = augSummary.days.find(d => d.date === "2026-08-01");
  const aug2 = augSummary.days.find(d => d.date === "2026-08-02");
  const aug3 = augSummary.days.find(d => d.date === "2026-08-03");
  assert.equal(aug1.status, null);
  assert.equal(aug2.status, null);
  assert.equal(aug3.status, "pending");
  assert.equal(augSummary.missedDays, 0);
});

test("Member joins August 28 and receives a fair 3/3 (100%) monthly result", () => {
  const group = {
    _id: "group-aug1",
    timezone: "Asia/Kolkata",
    groupStartDate: "2026-08-01",
    breaks: []
  };
  const member = {
    id: "m-aug28",
    name: "Aug28 Joiner",
    joinedDate: "2026-08-28"
  };

  // Aug 28 (Fri, wk 5 slot 4), Aug 29 (Sat, wk 5 slot 5), Aug 30 (Sun), Aug 31 (Mon, wk 6 slot 0)
  const weeks = {
    "5": { daily: { "m-aug28": ["blank", "blank", "blank", "blank", "done", "done"] }, concepts: {} },
    "6": { daily: { "m-aug28": ["done", "blank", "blank", "blank", "blank", "blank"] }, concepts: {} }
  };

  const summary = scoreMemberMonth({
    yearMonth: "2026-08",
    weeks,
    group,
    member,
    todayIso: "2026-08-31"
  });

  assert.equal(summary.eligibleDays, 3);
  assert.equal(summary.completedDays, 3);
  assert.equal(summary.completionRate, 100);
  assert.equal(summary.qualified, true);

  // Weekly prorating for Week 5 (Aug 28-29 = 2 of 6 slots)
  assert.deepEqual(scheduledSlotsForMemberWeek(5, group, member), [4, 5]);
  const wk5 = scoreMemberWeek({
    weekNumber: 5,
    daily: weeks["5"].daily["m-aug28"],
    concepts: ["done"],
    group,
    member
  });
  assert.equal(wk5.dailyPossible, 2);
  assert.equal(wk5.dailyDone, 2);
  assert.equal(wk5.conceptsPossible, 1);
  assert.equal(wk5.percent, 100);
});

test("15-day and 20-day admin breaks do not extend phases or count break days as missed", () => {
  const group15 = {
    _id: "group-brk-15",
    timezone: "Asia/Kolkata",
    groupStartDate: "2026-08-01",
    breaks: [{
      id: "brk-15",
      name: "15 Day Break",
      type: "exam",
      startDate: "2026-09-10",
      endDate: "2026-09-24",
      timezone: "Asia/Kolkata",
      affectedModules: ["daily", "concepts", "report"]
    }]
  };

  const p2 = getPhaseForDate("2026-09-15", group15);
  assert.equal(p2.name, "Phase 2");
  assert.equal(p2.start, "2026-09-01");
  assert.equal(p2.end, "2026-09-30"); // Never extended!
  assert.equal(p2.isBreak, true);

  const p3 = getPhaseForDate("2026-10-01", group15);
  assert.equal(p3.name, "Phase 3");
  assert.equal(p3.start, "2026-10-01");
  assert.equal(p3.end, "2026-10-31"); // Never shifted!

  const member = { id: "m1", name: "M1", joinedDate: "2026-08-01" };
  const sep = scoreMemberMonth({ yearMonth: "2026-09", weeks: {}, group: group15, member, todayIso: "2026-09-30" });
  const sep15 = sep.days.find(d => d.date === "2026-09-15");
  assert.equal(sep15.status, null);
  assert.equal(sep15.isBreak, true);
  assert.equal(sep.missedDays, 0);

  // 20-day break spanning month boundary (Oct 20 - Nov 8)
  const group20 = {
    ...group15,
    breaks: [{
      id: "brk-20",
      name: "20 Day Break",
      type: "holiday",
      startDate: "2026-10-20",
      endDate: "2026-11-08",
      timezone: "Asia/Kolkata",
      affectedModules: ["daily", "concepts", "report"]
    }]
  };
  assert.equal(getPhaseForDate("2026-10-25", group20).end, "2026-10-31");
  assert.equal(getPhaseForDate("2026-11-05", group20).end, "2026-11-30");
  assert.equal(getPhaseForDate("2026-12-01", group20).start, "2026-12-01");
});

test("Handles 28-day Feb, leap-year 29-day Feb, 30-day, and 31-day months automatically", () => {
  assert.equal(monthBounds("2026-08").daysInMonth, 31);
  assert.equal(monthBounds("2026-09").daysInMonth, 30);
  assert.equal(monthBounds("2027-02").daysInMonth, 28);
  assert.equal(monthBounds("2028-02").daysInMonth, 29);

  const group = { _id: "g-cal", timezone: "Asia/Kolkata", groupStartDate: "2026-08-01", breaks: [] };
  assert.equal(getPhaseForDate("2027-02-15", group).end, "2027-02-28");
  assert.equal(getPhaseForDate("2028-02-15", group).end, "2028-02-29");
});

test("Weekly reset/archival does not reset monthly calculations; month-end snapshots are idempotent", async () => {
  const db = createMemoryDb();
  const group = {
    _id: "group-new",
    name: "New Cohort",
    status: "active",
    timezone: "Asia/Kolkata",
    groupStartDate: "2026-08-01",
    breaks: []
  };
  await db.collection("groups").insertOne(group);
  await db.collection("groupMembers").insertOne({
    _id: "gm1", groupId: "group-new", userId: "u1", displayName: "Alice", role: "owner", status: "approved",
    joinedAt: new Date("2026-08-01T00:00:00.000Z"), joinedDate: "2026-08-01"
  });
  await db.collection("dashboard").insertOne({
    _id: "group-new",
    currentWeek: 6, // Weekly reset moved to Week 6
    weeks: {
      "1": { daily: { u1: ["null", "null", "null", "null", "null", "done"] }, concepts: { u1: ["done", "done"] } },
      "2": { daily: { u1: ["done", "done", "done", "done", "done", "done"] }, concepts: { u1: ["done", "done"] } }
    }
  });

  // Finalize Week 1 & August 2026
  const wkRes1 = await finalizeWeeklySnapshot(db, {
    group,
    groupMembers: [await db.collection("groupMembers").findOne({ userId: "u1" })],
    groupDoc: await db.collection("dashboard").findOne({ _id: "group-new" }),
    weekNumber: 1
  });
  assert.equal(wkRes1.inserted, true);
  // Idempotent second call creates no duplicate
  const wkRes2 = await finalizeWeeklySnapshot(db, {
    group,
    groupMembers: [await db.collection("groupMembers").findOne({ userId: "u1" })],
    groupDoc: await db.collection("dashboard").findOne({ _id: "group-new" }),
    weekNumber: 1
  });
  assert.equal(wkRes2.inserted, false);
  assert.equal(db.collection("weeklySnapshots").count(), 1);

  // Catch-up after server downtime (now = 2026-10-05) finalizes Aug & Sep 2026 once
  const catchUp1 = await finalizeCompletedPeriodsForAllGroups(db, new Date("2026-10-05T10:00:00.000Z"), "catch-up");
  assert.equal(catchUp1.monthsFinalized, 2); // 2026-08 and 2026-09
  const catchUp2 = await finalizeCompletedPeriodsForAllGroups(db, new Date("2026-10-05T10:05:00.000Z"), "catch-up");
  assert.equal(catchUp2.monthsFinalized, 0); // Idempotent: 0 new snapshots
  assert.equal(db.collection("monthlySnapshots").count(), 2);

  // Verify August snapshot retained Week 1 & Week 2 daily records even though currentWeek is 6
  const augSnap = await db.collection("monthlySnapshots").findOne({ _id: "group-new:2026-08" });
  assert.equal(augSnap.members[0].completedDays, 7);
});

test("Legacy 8-member DSA League group migrates with groupStartDate 2026-08-01 and no auto-breaks", async () => {
  const db = createMemoryDb();
  const members = Array.from({ length: 8 }, (_, i) => ({
    id: `m${i + 1}`,
    name: `Member ${i + 1}`,
    role: i === 0 ? "Leader" : "Member",
    email: `m${i + 1}@example.com`
  }));
  await db.collection("dashboard").insertOne({ _id: "shared", members, weeks: {}, currentWeek: 1 });
  await db.collection("admins").insertOne({ _id: "primary", email: "m1@example.com" });

  await ensureLegacyGroup(db, new Date("2026-12-02T00:00:00.000Z"));
  const legacyGroup = await db.collection("groups").findOne({ _id: "legacy-dsa-group" });
  assert.equal(legacyGroup.groupStartDate, "2026-08-01");
  assert.deepEqual(legacyGroup.breaks, []);
  assert.equal(legacyGroup.memberCount, 8);

  const gm = await db.collection("groupMembers").findOne({ groupId: "legacy-dsa-group", userId: "m2" });
  assert.equal(gm.joinedDate, "2026-08-01");
  assert.equal(resolveMemberStartDate(gm, legacyGroup), "2026-08-01");
});
