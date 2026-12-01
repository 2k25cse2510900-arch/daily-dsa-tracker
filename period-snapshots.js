"use strict";

const { MAX_WEEKS } = require("./tracker-calendar");
const { applyEligibleDenseRanksBy } = require("./ranking");
const { scoreMemberWeek, scoreMemberMonth } = require("./scoring");
const {
  DEFAULT_TIMEZONE,
  normalizeTimeZone,
  currentDateInTimeZone,
  monthBounds,
  addMonths,
  listMonthsBetween,
  monthDisplayLabel,
  dateForWeekSlotIso,
  resolveGroupStartDate,
  getPhaseForDate
} = require("./group-schedule");

const VALID_STATUSES = new Set(["blank", "done", "absent"]);

function normalizeGroupMemberRecord(m) {
  return {
    id: m.userId || m.id,
    name: m.displayName || m.name || "Member",
    role: m.role === "owner" ? "Leader" : (m.role || "Member"),
    rawRole: m.role || "member",
    joinedAt: m.joinedAt || null,
    joinedDate: m.joinedDate || null,
    legacy: Boolean(m.legacy)
  };
}

function buildWeeklyLeaderboardRows({ weekNumber, group, groupMembers, groupDoc }) {
  const members = (groupMembers || []).map(normalizeGroupMemberRecord);
  const savedWeek = groupDoc?.weeks?.[String(weekNumber)] || { daily: {}, concepts: {} };
  const dailyFor = id => Array.from({ length: 6 }, (_, i) => VALID_STATUSES.has(savedWeek.daily?.[id]?.[i]) ? savedWeek.daily[id][i] : "blank");
  const conceptsFor = id => Array.from({ length: 2 }, (_, i) => VALID_STATUSES.has(savedWeek.concepts?.[id]?.[i]) ? savedWeek.concepts[id][i] : "blank");

  const rows = members.map(member => {
    const scored = scoreMemberWeek({
      weekNumber,
      daily: dailyFor(member.id),
      concepts: conceptsFor(member.id),
      group,
      member
    });
    return {
      ...member,
      ...scored
    };
  }).sort((a, b) =>
    (b.eligible ? b.percent : -1) - (a.eligible ? a.percent : -1) ||
    b.score - a.score ||
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );

  applyEligibleDenseRanksBy(rows, 75, "percent", row => row.eligible);
  return rows;
}

function buildMonthlyLeaderboardRows({ yearMonth, group, groupMembers, groupDoc, upToDateIso = null, todayIso = null }) {
  const members = (groupMembers || []).map(normalizeGroupMemberRecord);
  const weeks = groupDoc?.weeks || {};

  const rows = members.map(member => {
    const summary = scoreMemberMonth({
      yearMonth,
      weeks,
      group,
      member,
      upToDateIso,
      todayIso
    });
    return {
      id: member.id,
      name: member.name,
      role: member.role,
      rawRole: member.rawRole,
      joinedAt: member.joinedAt,
      memberStartDate: summary.memberStartDate,
      eligibleDays: summary.eligibleDays,
      completedDays: summary.completedDays,
      missedDays: summary.missedDays,
      pendingDays: summary.pendingDays,
      conceptsCompleted: summary.conceptsCompleted,
      conceptsPossible: summary.conceptsPossible,
      completionRate: summary.completionRate,
      score: summary.totalScore,
      possible: summary.totalPossible,
      percent: summary.completionRate ?? 0,
      overallPercent: summary.overallPercent,
      eligible: summary.eligibleDays > 0
    };
  }).sort((a, b) =>
    (b.completionRate ?? -1) - (a.completionRate ?? -1) ||
    b.completedDays - a.completedDays ||
    b.conceptsCompleted - a.conceptsCompleted ||
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );

  applyEligibleDenseRanksBy(rows, 75, "completionRate", row => row.eligibleDays > 0);
  return rows;
}

async function loadGroupDocForSnapshots(db, groupId) {
  if (groupId === "legacy-dsa-group") {
    return (await db.collection("dashboard").findOne({ _id: "legacy-dsa-group" }))
      || (await db.collection("dashboard").findOne({ _id: "shared" }))
      || { _id: groupId, weeks: {} };
  }
  return (await db.collection("dashboard").findOne({ _id: groupId })) || { _id: groupId, weeks: {} };
}

async function finalizeWeeklySnapshot(db, { group, groupMembers, groupDoc, weekNumber, finalizedBy = "scheduler", now = new Date() }) {
  const groupId = group._id || group.id;
  const _id = `${groupId}:${weekNumber}`;
  const rows = buildWeeklyLeaderboardRows({ weekNumber, group, groupMembers, groupDoc });
  const doc = {
    _id,
    groupId,
    weekNumber,
    weekStart: dateForWeekSlotIso(weekNumber, 0),
    weekEnd: dateForWeekSlotIso(weekNumber, 6),
    timezone: normalizeTimeZone(group.timezone, DEFAULT_TIMEZONE),
    finalizedAt: now,
    finalizedBy,
    participants: rows.length,
    qualified: rows.filter(r => r.qualified).length,
    highest: rows.length ? Math.max(...rows.map(r => r.score)) : 0,
    members: rows
  };
  const result = await db.collection("weeklySnapshots").updateOne(
    { _id },
    { $setOnInsert: doc },
    { upsert: true }
  );
  return { inserted: Boolean(result.upsertedId), snapshot: await db.collection("weeklySnapshots").findOne({ _id }) };
}

async function finalizeMonthlySnapshot(db, { group, groupMembers, groupDoc, yearMonth, finalizedBy = "scheduler", now = new Date() }) {
  const groupId = group._id || group.id;
  const bounds = monthBounds(yearMonth);
  if (!bounds) return null;
  const _id = `${groupId}:${yearMonth}`;
  const tz = normalizeTimeZone(group.timezone, DEFAULT_TIMEZONE);
  const todayIso = currentDateInTimeZone(tz, now);
  const rows = buildMonthlyLeaderboardRows({
    yearMonth,
    group,
    groupMembers,
    groupDoc,
    upToDateIso: bounds.end,
    todayIso
  });
  const phase = getPhaseForDate(bounds.end, group);
  const doc = {
    _id,
    groupId,
    yearMonth,
    monthLabel: monthDisplayLabel(yearMonth),
    phaseNumber: phase?.phaseNumber || null,
    phaseLabel: phase?.label || monthDisplayLabel(yearMonth),
    monthStart: bounds.start,
    monthEnd: bounds.end,
    timezone: tz,
    finalizedAt: now,
    finalizedBy,
    participants: rows.length,
    qualified: rows.filter(r => r.qualified).length,
    highest: rows.length ? Math.max(...rows.map(r => r.completionRate ?? 0)) : 0,
    members: rows
  };
  const result = await db.collection("monthlySnapshots").updateOne(
    { _id },
    { $setOnInsert: doc },
    { upsert: true }
  );
  return { inserted: Boolean(result.upsertedId), snapshot: await db.collection("monthlySnapshots").findOne({ _id }) };
}

async function finalizeCompletedPeriodsForGroup(db, group, now = new Date(), finalizedBy = "scheduler") {
  const groupId = group?._id || group?.id;
  if (!groupId) return { weeksFinalized: 0, monthsFinalized: 0 };

  const tz = normalizeTimeZone(group.timezone, DEFAULT_TIMEZONE);
  const todayInTz = currentDateInTimeZone(tz, now);
  const groupStartDate = resolveGroupStartDate(group, now);

  const [groupMembers, groupDoc] = await Promise.all([
    db.collection("groupMembers").find({ groupId, status: "approved" }).sort({ joinedAt: 1 }).toArray(),
    loadGroupDocForSnapshots(db, groupId)
  ]);

  let weeksFinalized = 0;
  for (let weekNumber = 1; weekNumber <= MAX_WEEKS; weekNumber++) {
    const weekEnd = dateForWeekSlotIso(weekNumber, 6);
    if (weekEnd >= groupStartDate && weekEnd < todayInTz) {
      const res = await finalizeWeeklySnapshot(db, { group, groupMembers, groupDoc, weekNumber, finalizedBy, now });
      if (res?.inserted) weeksFinalized++;
    }
  }

  let monthsFinalized = 0;
  const startYm = groupStartDate.slice(0, 7);
  const lastCompletedYm = addMonths(todayInTz.slice(0, 7), -1);
  if (lastCompletedYm && startYm <= lastCompletedYm) {
    const completedMonths = listMonthsBetween(startYm, lastCompletedYm);
    for (const yearMonth of completedMonths) {
      const res = await finalizeMonthlySnapshot(db, { group, groupMembers, groupDoc, yearMonth, finalizedBy, now });
      if (res?.inserted) monthsFinalized++;
    }
  }

  return { weeksFinalized, monthsFinalized };
}

async function finalizeCompletedPeriodsForAllGroups(db, now = new Date(), finalizedBy = "scheduler") {
  if (!db) return { groupsChecked: 0, weeksFinalized: 0, monthsFinalized: 0 };
  const groups = await db.collection("groups").find({}).toArray();
  let weeksFinalized = 0;
  let monthsFinalized = 0;
  for (const group of groups) {
    const res = await finalizeCompletedPeriodsForGroup(db, group, now, finalizedBy);
    weeksFinalized += res.weeksFinalized;
    monthsFinalized += res.monthsFinalized;
  }
  return { groupsChecked: groups.length, weeksFinalized, monthsFinalized };
}

module.exports = {
  buildWeeklyLeaderboardRows,
  buildMonthlyLeaderboardRows,
  finalizeWeeklySnapshot,
  finalizeMonthlySnapshot,
  finalizeCompletedPeriodsForGroup,
  finalizeCompletedPeriodsForAllGroups
};
