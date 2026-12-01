"use strict";

const { MAX_WEEKS } = require("./tracker-calendar");
const {
  DEFAULT_TIMEZONE,
  normalizeTimeZone,
  currentDateInTimeZone,
  addIsoDays,
  dateForWeekSlotIso,
  isWorkingDayIso,
  isDateOnBreakForModule,
  isDateEligibleForMember,
  resolveGroupStartDate,
  resolveMemberStartDate
} = require("./group-schedule");

const XP_VALUES = Object.freeze({
  daily: 25,
  concept: 40,
  badgeBronze: 50,
  badgeSilver: 100,
  badgeGold: 200
});

const BADGE_CATALOG = Object.freeze([
  {
    id: "first-step",
    name: "First Step",
    tier: "bronze",
    icon: "🔥",
    description: "Completed your first verified daily DSA task.",
    condition: "1+ verified daily task"
  },
  {
    id: "streak-7",
    name: "7-Day Streak",
    tier: "bronze",
    icon: "⚡",
    description: "Maintained a 7-day eligible DSA streak.",
    condition: "7+ day streak"
  },
  {
    id: "streak-14",
    name: "14-Day Streak",
    tier: "silver",
    icon: "🛡️",
    description: "Maintained a 14-day eligible DSA streak.",
    condition: "14+ day streak"
  },
  {
    id: "streak-30",
    name: "30-Day Streak",
    tier: "gold",
    icon: "👑",
    description: "Maintained a 30-day eligible DSA streak.",
    condition: "30+ day streak"
  },
  {
    id: "half-century",
    name: "50 Club",
    tier: "silver",
    icon: "⚔️",
    description: "Completed 50+ verified DSA tasks.",
    condition: "50+ total DSA tasks"
  },
  {
    id: "century-club",
    name: "Century Club",
    tier: "gold",
    icon: "🏆",
    description: "Completed 100+ verified DSA tasks.",
    condition: "100+ total DSA tasks"
  },
  {
    id: "golden-month",
    name: "Golden Month",
    tier: "gold",
    icon: "🌟",
    description: "Achieved 100% completion across a finished calendar month.",
    condition: "100% in a completed month"
  },
  {
    id: "concept-apprentice",
    name: "Concept Builder",
    tier: "bronze",
    icon: "📘",
    description: "Completed 5+ verified weekly concepts.",
    condition: "5+ weekly concepts"
  },
  {
    id: "concept-master",
    name: "Concept Master",
    tier: "gold",
    icon: "💎",
    description: "Completed 15+ verified weekly concepts.",
    condition: "15+ weekly concepts"
  }
]);

function xpRequiredForLevel(level) {
  return Math.max(100, Number(level || 1) * 100);
}

function computeLevelFromXp(totalXp = 0) {
  let remaining = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 1;
  while (remaining >= xpRequiredForLevel(level)) {
    remaining -= xpRequiredForLevel(level);
    level += 1;
  }
  const nextLevelXp = xpRequiredForLevel(level);
  return {
    level,
    totalXp: Math.max(0, Math.floor(Number(totalXp) || 0)),
    currentLevelXp: remaining,
    nextLevelXp,
    progressPercent: Math.min(100, Math.round((remaining / nextLevelXp) * 100))
  };
}

function computeProfileActivityAndStreaks({
  memberId,
  group = null,
  member = null,
  weeks = {},
  now = new Date()
}) {
  const tz = normalizeTimeZone(group?.timezone, DEFAULT_TIMEZONE);
  const todayInTz = currentDateInTimeZone(tz, now);
  const groupStartDate = resolveGroupStartDate(group);
  const memberStartDate = resolveMemberStartDate(member, group);

  const dailyByDate = new Map();
  const completedDates = [];
  const conceptCompletions = [];
  let totalDailyCompleted = 0;
  let totalConceptsCompleted = 0;

  for (let weekNumber = 1; weekNumber <= MAX_WEEKS; weekNumber++) {
    const wk = weeks?.[String(weekNumber)];
    if (!wk) continue;
    const dailyArr = Array.isArray(wk.daily?.[memberId]) ? wk.daily[memberId] : [];
    for (let slot = 0; slot < 6; slot++) {
      const dateIso = dateForWeekSlotIso(weekNumber, slot);
      const status = dailyArr[slot];
      if (status === "done" || status === "absent" || status === "blank") {
        dailyByDate.set(dateIso, { status, weekNumber, slot });
      }
    }
    const conceptArr = Array.isArray(wk.concepts?.[memberId]) ? wk.concepts[memberId] : [];
    const weekSat = dateForWeekSlotIso(weekNumber, 5);
    for (let c = 0; c < 2; c++) {
      if (conceptArr[c] === "done" && weekSat >= memberStartDate) {
        totalConceptsCompleted += 1;
        conceptCompletions.push({ weekNumber, slot: c, date: weekSat });
      }
    }
  }

  let runningStreak = 0;
  let longestStreak = 0;
  let totalActiveDays = 0;

  if (memberStartDate <= todayInTz) {
    let cursor = memberStartDate;
    let safety = 0;
    while (cursor <= todayInTz && safety < 1500) {
      safety += 1;
      const eligible = isDateEligibleForMember(cursor, group, member);
      if (eligible) {
        const entry = dailyByDate.get(cursor);
        if (entry?.status === "done") {
          runningStreak += 1;
          if (runningStreak > longestStreak) longestStreak = runningStreak;
          totalActiveDays += 1;
          totalDailyCompleted += 1;
          completedDates.push(cursor);
        } else if (cursor < todayInTz) {
          // Past eligible day missed (either explicit "absent" or unmarked past deadline)
          runningStreak = 0;
        }
      }
      cursor = addIsoDays(cursor, 1);
    }
  }

  // Build 365-day heatmap ending todayInTz
  const heatmapStart = addIsoDays(todayInTz, -364);
  const heatmap = [];
  let hCursor = heatmapStart;
  for (let i = 0; i < 365 && hCursor; i++) {
    const isSunday = !isWorkingDayIso(hCursor);
    const isBreak = isDateOnBreakForModule(group, "daily", hCursor);
    const isBeforeGroup = hCursor < groupStartDate;
    const isBeforeJoin = hCursor < memberStartDate;
    const eligible = isDateEligibleForMember(hCursor, group, member);
    const entry = dailyByDate.get(hCursor);

    let status = null;
    let level = 0;
    if (eligible) {
      if (entry?.status === "done") {
        status = "done";
        const hasConcept = conceptCompletions.some(c => c.date === hCursor);
        level = hasConcept ? 3 : 2;
      } else if (entry?.status === "absent" || hCursor < todayInTz) {
        status = "missed";
        level = 0;
      } else {
        status = "pending";
        level = 0;
      }
    }

    heatmap.push({
      date: hCursor,
      status,
      level,
      isSunday,
      isBreak,
      isBeforeGroup,
      isBeforeJoin
    });
    hCursor = addIsoDays(hCursor, 1);
  }

  return {
    timezone: tz,
    todayInTz,
    groupStartDate,
    memberStartDate,
    currentStreak: runningStreak,
    longestStreak,
    totalActiveDays,
    totalDailyCompleted,
    totalConceptsCompleted,
    totalTasksCompleted: totalDailyCompleted + totalConceptsCompleted,
    completedDates,
    conceptCompletions,
    heatmap
  };
}

function evaluateBadges({
  totalActiveDays,
  totalTasksCompleted,
  totalConceptsCompleted,
  longestStreak,
  hasGoldenMonth,
  existingUnlockedMap = {}
}, nowIso = new Date().toISOString()) {
  const conditions = {
    "first-step": totalActiveDays >= 1,
    "streak-7": longestStreak >= 7,
    "streak-14": longestStreak >= 14,
    "streak-30": longestStreak >= 30,
    "half-century": totalTasksCompleted >= 50,
    "century-club": totalTasksCompleted >= 100,
    "golden-month": Boolean(hasGoldenMonth),
    "concept-apprentice": totalConceptsCompleted >= 5,
    "concept-master": totalConceptsCompleted >= 15
  };

  return BADGE_CATALOG.map(badge => {
    const previouslyUnlockedAt = existingUnlockedMap[badge.id] || null;
    const unlocked = Boolean(previouslyUnlockedAt || conditions[badge.id]);
    return {
      ...badge,
      unlocked,
      unlockedAt: previouslyUnlockedAt || (conditions[badge.id] ? nowIso : null)
    };
  });
}

async function syncVerifiedXpAndBadges(db, {
  memberId,
  activity,
  hasGoldenMonth = false,
  now = new Date()
}) {
  if (!db || !memberId) {
    const badges = evaluateBadges({
      totalActiveDays: activity.totalActiveDays,
      totalTasksCompleted: activity.totalTasksCompleted,
      totalConceptsCompleted: activity.totalConceptsCompleted,
      longestStreak: activity.longestStreak,
      hasGoldenMonth
    }, now.toISOString());
    const rawXp = (activity.completedDates.length * XP_VALUES.daily) +
      (activity.conceptCompletions.length * XP_VALUES.concept) +
      badges.filter(b => b.unlocked).reduce((s, b) => s + (b.tier === "gold" ? XP_VALUES.badgeGold : b.tier === "silver" ? XP_VALUES.badgeSilver : XP_VALUES.badgeBronze), 0);
    return {
      xp: computeLevelFromXp(rawXp),
      badges,
      showcaseBadges: badges.filter(b => b.unlocked).slice(0, 3).map(b => b.id)
    };
  }

  const xpLedger = db.collection("memberXpLedger");
  const xpProfiles = db.collection("memberXpProfiles");
  const existingProfile = await xpProfiles.findOne({ _id: memberId });
  const existingUnlockedMap = existingProfile?.unlockedBadges || {};

  const badges = evaluateBadges({
    totalActiveDays: activity.totalActiveDays,
    totalTasksCompleted: activity.totalTasksCompleted,
    totalConceptsCompleted: activity.totalConceptsCompleted,
    longestStreak: activity.longestStreak,
    hasGoldenMonth,
    existingUnlockedMap
  }, now.toISOString());

  const eventsToInsert = [];
  for (const date of activity.completedDates) {
    eventsToInsert.push({
      _id: `xp:daily:${memberId}:${date}`,
      memberId,
      type: "daily",
      amount: XP_VALUES.daily,
      date,
      label: `Daily DSA completion (${date})`,
      createdAt: now
    });
  }
  for (const c of activity.conceptCompletions) {
    eventsToInsert.push({
      _id: `xp:concept:${memberId}:w${c.weekNumber}:s${c.slot}`,
      memberId,
      type: "concept",
      amount: XP_VALUES.concept,
      date: c.date,
      label: `Weekly concept completed (Week ${c.weekNumber})`,
      createdAt: now
    });
  }
  for (const badge of badges) {
    if (!badge.unlocked) continue;
    const amount = badge.tier === "gold"
      ? XP_VALUES.badgeGold
      : badge.tier === "silver"
        ? XP_VALUES.badgeSilver
        : XP_VALUES.badgeBronze;
    eventsToInsert.push({
      _id: `xp:badge:${memberId}:${badge.id}`,
      memberId,
      type: "badge",
      badgeId: badge.id,
      amount,
      date: (badge.unlockedAt || now.toISOString()).slice(0, 10),
      label: `Badge unlocked: ${badge.name}`,
      createdAt: now
    });
  }

  for (const ev of eventsToInsert) {
    await xpLedger.updateOne({ _id: ev._id }, { $setOnInsert: ev }, { upsert: true });
  }

  const allEvents = await xpLedger.find({ memberId }).toArray();
  const totalXp = allEvents.reduce((sum, ev) => sum + (Number(ev.amount) || 0), 0);
  const xp = computeLevelFromXp(totalXp);

  const unlockedMap = {};
  for (const b of badges) {
    if (b.unlocked) unlockedMap[b.id] = b.unlockedAt;
  }

  const unlockedIds = new Set(Object.keys(unlockedMap));
  const savedShowcase = Array.isArray(existingProfile?.showcaseBadges)
    ? existingProfile.showcaseBadges.filter(id => unlockedIds.has(id)).slice(0, 3)
    : [];
  const showcaseBadges = savedShowcase.length
    ? savedShowcase
    : badges.filter(b => b.unlocked).slice(0, 3).map(b => b.id);

  await xpProfiles.updateOne(
    { _id: memberId },
    {
      $set: {
        totalXp: xp.totalXp,
        level: xp.level,
        unlockedBadges: unlockedMap,
        showcaseBadges,
        updatedAt: now
      },
      $setOnInsert: { _id: memberId, createdAt: now }
    },
    { upsert: true }
  );

  return { xp, badges, showcaseBadges };
}

module.exports = {
  XP_VALUES,
  BADGE_CATALOG,
  xpRequiredForLevel,
  computeLevelFromXp,
  computeProfileActivityAndStreaks,
  evaluateBadges,
  syncVerifiedXpAndBadges
};
