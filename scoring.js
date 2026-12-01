"use strict";

const { MAX_WEEKS } = require("./tracker-calendar");
const {
  DEFAULT_TIMEZONE,
  normalizeTimeZone,
  currentDateInTimeZone,
  monthBounds,
  addIsoDays,
  dateForWeekSlotIso,
  weekAndSlotForDate,
  isWorkingDayIso,
  isDateOnBreakForModule,
  isDateEligibleForMember,
  resolveGroupStartDate,
  resolveMemberStartDate,
  scheduledSlotsForGroup,
  scheduledSlotsForMemberWeek,
  isConceptsScheduledForWeek,
  getPhaseForDate
} = require("./group-schedule");

function scoreWeek(dailyStatuses, conceptStatuses, possible = 8) {
  const dailyDone = dailyStatuses.filter(status => status === "done").length;
  const conceptsDone = conceptStatuses.filter(status => status === "done").length;
  return {
    dailyDone,
    conceptsDone,
    score: dailyDone + conceptsDone,
    percent: possible ? Math.round((dailyDone + conceptsDone) / possible * 100) : 0
  };
}

function scoreMemberWeek({ weekNumber, daily = [], concepts = [], group = null, member = null }) {
  const groupWorkSlots = scheduledSlotsForGroup(weekNumber, group);
  const eligibleDailySlots = member
    ? scheduledSlotsForMemberWeek(weekNumber, group, member)
    : groupWorkSlots;
  const dailyPossible = eligibleDailySlots.length;
  const dailyDone = eligibleDailySlots.filter(idx => daily[idx] === "done").length;
  const dailyMissed = eligibleDailySlots.filter(idx => daily[idx] === "absent").length;
  const conceptsScheduled = isConceptsScheduledForWeek(weekNumber, group);

  let conceptsPossible = 0;
  if (conceptsScheduled && dailyPossible > 0) {
    conceptsPossible = groupWorkSlots.length > 0 && dailyPossible < groupWorkSlots.length
      ? Math.max(1, Math.round((dailyPossible / groupWorkSlots.length) * 2))
      : 2;
  }

  const conceptsDone = Math.min(
    conceptsPossible,
    (Array.isArray(concepts) ? concepts.slice(0, 2) : []).filter(status => status === "done").length
  );

  const possible = dailyPossible + conceptsPossible;
  const score = dailyDone + conceptsDone;
  const percent = possible > 0 ? Math.round((score / possible) * 100) : 0;
  const dailyPercent = dailyPossible > 0 ? Math.round((dailyDone / dailyPossible) * 100) : 0;

  return {
    dailyDone,
    dailyPossible,
    dailyMissed,
    conceptsDone,
    conceptsPossible,
    score,
    possible,
    percent,
    dailyPercent,
    eligible: possible > 0
  };
}

function scoreMemberMonth({ yearMonth, weeks = {}, group = null, member = null, upToDateIso = null, todayIso = null }) {
  const bounds = monthBounds(yearMonth);
  if (!bounds) return null;

  const tz = normalizeTimeZone(group?.timezone, DEFAULT_TIMEZONE);
  const effectiveToday = todayIso || currentDateInTimeZone(tz, new Date());
  const effectiveEnd = upToDateIso && upToDateIso < bounds.end ? upToDateIso : bounds.end;
  const groupStartDate = resolveGroupStartDate(group);
  const memberStartDate = resolveMemberStartDate(member, group);
  const phase = getPhaseForDate(bounds.start >= groupStartDate ? bounds.start : bounds.end, group);

  let eligibleDays = 0;
  let completedDays = 0;
  let missedDays = 0;
  let pendingDays = 0;
  const days = [];

  for (let day = 1; day <= bounds.daysInMonth; day++) {
    const dateIso = addIsoDays(bounds.start, day - 1);
    const weekPos = weekAndSlotForDate(dateIso);
    const rawStatus = (weekPos && weekPos.slot < 6 && member?.id)
      ? (weeks?.[String(weekPos.week)]?.daily?.[member.id]?.[weekPos.slot] ?? null)
      : null;

    const isSunday = !isWorkingDayIso(dateIso);
    const isBreak = isDateOnBreakForModule(group, "daily", dateIso);
    const isBeforeGroup = dateIso < groupStartDate;
    const isBeforeJoin = dateIso < memberStartDate;
    const isFuture = dateIso > effectiveToday;
    const eligibleOverall = isDateEligibleForMember(dateIso, group, member);
    const countedInRange = eligibleOverall && dateIso <= effectiveEnd;

    let status = null;
    if (eligibleOverall) {
      if (rawStatus === "done") status = "done";
      else if (rawStatus === "absent") status = "missed";
      else status = "pending";
    }

    if (countedInRange) {
      eligibleDays += 1;
      if (status === "done") completedDays += 1;
      else if (status === "missed") missedDays += 1;
      else pendingDays += 1;
    }

    days.push({
      date: dateIso,
      dayOfMonth: day,
      dayOfWeek: new Date(`${dateIso}T00:00:00.000Z`).getUTCDay(),
      status,
      eligible: eligibleOverall,
      isSunday,
      isBreak,
      isBeforeGroup,
      isBeforeJoin,
      isFuture
    });
  }

  let conceptsCompleted = 0;
  let conceptsPossible = 0;
  for (let weekNumber = 1; weekNumber <= MAX_WEEKS; weekNumber++) {
    const weekSat = dateForWeekSlotIso(weekNumber, 5);
    if (weekSat.slice(0, 7) !== yearMonth || weekSat > effectiveEnd) continue;
    if (!isConceptsScheduledForWeek(weekNumber, group)) continue;

    const groupSlots = scheduledSlotsForGroup(weekNumber, group);
    const memberSlots = member ? scheduledSlotsForMemberWeek(weekNumber, group, member) : groupSlots;
    if (!memberSlots.length) continue;

    const wkConceptsPossible = groupSlots.length > 0 && memberSlots.length < groupSlots.length
      ? Math.max(1, Math.round((memberSlots.length / groupSlots.length) * 2))
      : 2;
    const wkConcepts = member?.id && Array.isArray(weeks?.[String(weekNumber)]?.concepts?.[member.id])
      ? weeks[String(weekNumber)].concepts[member.id]
      : [];
    const wkConceptsDone = Math.min(
      wkConceptsPossible,
      wkConcepts.slice(0, 2).filter(s => s === "done").length
    );
    conceptsPossible += wkConceptsPossible;
    conceptsCompleted += wkConceptsDone;
  }

  const completionRate = eligibleDays > 0 ? Math.round((completedDays / eligibleDays) * 100) : null;
  const totalScore = completedDays + conceptsCompleted;
  const totalPossible = eligibleDays + conceptsPossible;
  const overallPercent = totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100) : null;

  return {
    yearMonth,
    phaseNumber: phase?.phaseNumber || null,
    phaseLabel: phase?.label || yearMonth,
    groupStartDate,
    memberStartDate,
    eligibleDays,
    completedDays,
    missedDays,
    pendingDays,
    conceptsCompleted,
    conceptsPossible,
    completionRate,
    totalScore,
    totalPossible,
    overallPercent,
    qualified: eligibleDays > 0 && completionRate >= 75,
    days
  };
}

module.exports = { scoreWeek, scoreMemberWeek, scoreMemberMonth };
