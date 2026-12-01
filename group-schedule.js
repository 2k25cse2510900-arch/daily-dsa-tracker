"use strict";

const crypto = require("node:crypto");
const { MAX_WEEKS, WEEK_ONE_MONDAY } = require("./tracker-calendar");

const DEFAULT_TIMEZONE = "Asia/Kolkata";
const VALID_BREAK_TYPES = new Set(["exam", "holiday", "custom"]);
const VALID_BREAK_MODULES = new Set(["daily", "concepts", "report"]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const LEGACY_EXAM_BREAK = Object.freeze({
  id: "legacy-exam-break",
  name: "Exam Break",
  type: "exam",
  startDate: "2026-10-29",
  endDate: "2026-12-13",
  timezone: DEFAULT_TIMEZONE,
  affectedModules: ["daily", "concepts", "report"]
});

function isValidIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidTimeZone(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: value.trim() });
    return true;
  } catch {
    return false;
  }
}

function normalizeTimeZone(value, fallback = DEFAULT_TIMEZONE) {
  if (typeof value === "string" && isValidTimeZone(value)) return value.trim();
  return fallback;
}

function currentDateInTimeZone(timeZone = DEFAULT_TIMEZONE, now = new Date()) {
  const tz = normalizeTimeZone(timeZone, DEFAULT_TIMEZONE);
  const instant = now instanceof Date ? now : new Date(now);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(instant);
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function normalizeBreakInput(input = {}, groupTimeZone = DEFAULT_TIMEZONE, existingId = null) {
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 60) {
    return { error: "Break name must be between 2 and 60 characters." };
  }
  const type = typeof input.type === "string" && VALID_BREAK_TYPES.has(input.type.trim().toLowerCase())
    ? input.type.trim().toLowerCase()
    : "custom";
  const startDate = typeof input.startDate === "string" ? input.startDate.trim() : "";
  const endDate = typeof input.endDate === "string" ? input.endDate.trim() : "";
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return { error: "Provide valid start and end dates (YYYY-MM-DD)." };
  }
  if (endDate < startDate) {
    return { error: "End date must be on or after the start date." };
  }
  const timezone = input.timezone !== undefined && input.timezone !== null && String(input.timezone).trim() !== ""
    ? (isValidTimeZone(input.timezone) ? String(input.timezone).trim() : null)
    : normalizeTimeZone(groupTimeZone, DEFAULT_TIMEZONE);
  if (!timezone) {
    return { error: "Choose a valid IANA timezone (e.g. Asia/Kolkata, America/New_York)." };
  }
  const rawModules = Array.isArray(input.affectedModules) ? input.affectedModules : ["daily", "concepts", "report"];
  const affectedModules = [...new Set(
    rawModules
      .map(m => (typeof m === "string" ? m.trim().toLowerCase() : ""))
      .filter(m => VALID_BREAK_MODULES.has(m))
  )];
  if (!affectedModules.length) {
    return { error: "Select at least one affected module (Daily Submission, Weekly Concept, or Weekly Report)." };
  }
  return {
    value: {
      id: existingId || `brk-${crypto.randomUUID()}`,
      name,
      type,
      startDate,
      endDate,
      timezone,
      affectedModules
    }
  };
}

const ISO_MONTH_RE = /^\d{4}-\d{2}$/;
const LEGACY_GROUP_START_DATE = "2026-08-01";

function isValidYearMonth(value) {
  if (typeof value !== "string" || !ISO_MONTH_RE.test(value)) return false;
  const [y, m] = value.split("-").map(Number);
  return Number.isInteger(y) && Number.isInteger(m) && m >= 1 && m <= 12;
}

function monthBounds(yearMonth) {
  if (!isValidYearMonth(yearMonth)) return null;
  const [year, month] = yearMonth.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  return {
    yearMonth,
    year,
    month,
    daysInMonth,
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${String(daysInMonth).padStart(2, "0")}`
  };
}

function addMonths(yearMonth, delta) {
  if (!isValidYearMonth(yearMonth)) return null;
  const [year, month] = yearMonth.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1 + Number(delta || 0), 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function listMonthsBetween(startYm, endYm) {
  if (!isValidYearMonth(startYm) || !isValidYearMonth(endYm) || startYm > endYm) return [];
  const result = [];
  let cursor = startYm;
  while (cursor <= endYm && result.length < 120) {
    result.push(cursor);
    cursor = addMonths(cursor, 1);
  }
  return result;
}

function monthDisplayLabel(yearMonth) {
  if (!isValidYearMonth(yearMonth)) return yearMonth || "";
  const [year, month] = yearMonth.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });
}

function isLegacyGroupObject(group) {
  return Boolean(group && (group.legacy || group._id === "legacy-dsa-group" || group.id === "legacy-dsa-group"));
}

function resolveGroupStartDate(group) {
  if (group && isValidIsoDate(group.groupStartDate)) return group.groupStartDate;
  if (!group || isLegacyGroupObject(group)) return LEGACY_GROUP_START_DATE;
  const tz = normalizeTimeZone(group?.timezone, DEFAULT_TIMEZONE);
  if (group?.createdAt) {
    const parsed = group.createdAt instanceof Date ? group.createdAt : new Date(group.createdAt);
    if (Number.isFinite(parsed.getTime())) {
      return currentDateInTimeZone(tz, parsed);
    }
  }
  return LEGACY_GROUP_START_DATE;
}

function resolveMemberStartDate(member, group, now = new Date()) {
  const groupStart = resolveGroupStartDate(group, now);
  if (!member) return groupStart;
  if (isValidIsoDate(member.joinedDate)) {
    return member.joinedDate > groupStart ? member.joinedDate : groupStart;
  }
  const tz = normalizeTimeZone(group?.timezone, DEFAULT_TIMEZONE);
  if (member.joinedAt) {
    const parsed = member.joinedAt instanceof Date ? member.joinedAt : new Date(member.joinedAt);
    if (Number.isFinite(parsed.getTime())) {
      const joinedDate = currentDateInTimeZone(tz, parsed);
      // Legacy members migrated without historical timestamps start with the legacy group start date.
      if (isLegacyGroupObject(group) && member.legacy === true && joinedDate > LEGACY_GROUP_START_DATE) {
        return groupStart;
      }
      return joinedDate > groupStart ? joinedDate : groupStart;
    }
  }
  return groupStart;
}

function groupBreaksList(group) {
  if (!group) return [];
  return Array.isArray(group.breaks) ? group.breaks : [];
}

function classifyBreakStatus(brk, now = new Date(), groupTimeZone = DEFAULT_TIMEZONE) {
  const tz = normalizeTimeZone(brk?.timezone, normalizeTimeZone(groupTimeZone, DEFAULT_TIMEZONE));
  const today = currentDateInTimeZone(tz, now);
  if (today < brk.startDate) return "upcoming";
  if (today > brk.endDate) return "completed";
  return "active";
}

function decorateBreak(brk, now = new Date(), groupTimeZone = DEFAULT_TIMEZONE) {
  const tz = normalizeTimeZone(brk?.timezone, normalizeTimeZone(groupTimeZone, DEFAULT_TIMEZONE));
  const status = classifyBreakStatus(brk, now, tz);
  return {
    id: brk.id,
    name: brk.name,
    type: brk.type || "custom",
    startDate: brk.startDate,
    endDate: brk.endDate,
    timezone: tz,
    affectedModules: Array.isArray(brk.affectedModules) ? brk.affectedModules : ["daily", "concepts", "report"],
    status,
    todayInTimezone: currentDateInTimeZone(tz, now),
    createdAt: brk.createdAt || null,
    updatedAt: brk.updatedAt || null
  };
}

function getActiveBreakForModule(group, moduleName, now = new Date(), explicitDate = null) {
  if (!group) return null;
  const groupTz = normalizeTimeZone(group.timezone, DEFAULT_TIMEZONE);
  const breaks = groupBreaksList(group);
  for (const brk of breaks) {
    const modules = Array.isArray(brk.affectedModules) ? brk.affectedModules : [];
    if (!modules.includes(moduleName)) continue;
    const tz = normalizeTimeZone(brk.timezone, groupTz);
    const checkDate = explicitDate && isValidIsoDate(explicitDate) ? explicitDate : currentDateInTimeZone(tz, now);
    if (checkDate >= brk.startDate && checkDate <= brk.endDate) {
      return decorateBreak(brk, now, groupTz);
    }
  }
  return null;
}

function dateForWeekSlotIso(weekNumber, slotIndex) {
  return new Date(WEEK_ONE_MONDAY + ((weekNumber - 1) * 7 + slotIndex) * 86400000).toISOString().slice(0, 10);
}

function addIsoDays(dateIso, days) {
  if (!isValidIsoDate(dateIso)) return null;
  const parsed = new Date(`${dateIso}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + Number(days || 0));
  return parsed.toISOString().slice(0, 10);
}

function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return 0;
  return Math.round((new Date(`${toIso}T00:00:00.000Z`) - new Date(`${fromIso}T00:00:00.000Z`)) / 86400000);
}

function weekAndSlotForDate(dateIso) {
  if (!isValidIsoDate(dateIso)) return null;
  const weekOneIso = new Date(WEEK_ONE_MONDAY).toISOString().slice(0, 10);
  const diffDays = daysBetweenIso(weekOneIso, dateIso);
  if (diffDays < 0) return null;
  const week = Math.floor(diffDays / 7) + 1;
  const slot = diffDays % 7;
  if (week < 1 || week > MAX_WEEKS) return null;
  return { week, slot };
}

function isWorkingDayIso(dateIso) {
  if (!isValidIsoDate(dateIso)) return false;
  return new Date(`${dateIso}T00:00:00.000Z`).getUTCDay() !== 0;
}

function getPhaseForDate(dateIso, group = null) {
  if (!isValidIsoDate(dateIso)) return null;
  const groupStartDate = resolveGroupStartDate(group);
  if (dateIso < groupStartDate) return null;

  const startYm = groupStartDate.slice(0, 7);
  const targetYm = dateIso.slice(0, 7);
  const [sy, sm] = startYm.split("-").map(Number);
  const [ty, tm] = targetYm.split("-").map(Number);
  const phaseNumber = (ty - sy) * 12 + (tm - sm) + 1;
  if (phaseNumber < 1) return null;

  const bounds = monthBounds(targetYm);
  const start = phaseNumber === 1 ? groupStartDate : bounds.start;
  const end = bounds.end;
  const monthLabel = monthDisplayLabel(targetYm);
  const activeBreak = getActiveBreakForModule(group, "daily", new Date(), dateIso);
  return {
    phaseNumber,
    name: `Phase ${phaseNumber}`,
    label: `Phase ${phaseNumber} · ${monthLabel}`,
    monthKey: targetYm,
    monthLabel,
    start,
    end,
    isBreak: Boolean(activeBreak),
    activeBreak: activeBreak || null
  };
}

function listGroupPhases(group = null, throughDateIso = null, now = new Date()) {
  const tz = normalizeTimeZone(group?.timezone, DEFAULT_TIMEZONE);
  const groupStartDate = resolveGroupStartDate(group, now);
  const todayIso = currentDateInTimeZone(tz, now);
  const maxIso = [groupStartDate, todayIso, isValidIsoDate(throughDateIso) ? throughDateIso : ""]
    .filter(Boolean)
    .sort()
    .at(-1);
  const months = listMonthsBetween(groupStartDate.slice(0, 7), maxIso.slice(0, 7));
  return months.map((ym, idx) => {
    const bounds = monthBounds(ym);
    const phaseNumber = idx + 1;
    const monthLabel = monthDisplayLabel(ym);
    return {
      phaseNumber,
      name: `Phase ${phaseNumber}`,
      label: `Phase ${phaseNumber} · ${monthLabel}`,
      monthKey: ym,
      monthLabel,
      start: phaseNumber === 1 ? groupStartDate : bounds.start,
      end: bounds.end
    };
  });
}

function isDateOnBreakForModule(group, moduleName, dateIso) {
  if (!group || !isValidIsoDate(dateIso)) return false;
  const breaks = groupBreaksList(group);
  return breaks.some(brk => {
    const modules = Array.isArray(brk.affectedModules) ? brk.affectedModules : [];
    return modules.includes(moduleName) && dateIso >= brk.startDate && dateIso <= brk.endDate;
  });
}

function isDateEligibleForGroup(dateIso, group = null) {
  if (!isWorkingDayIso(dateIso)) return false;
  const groupStartDate = resolveGroupStartDate(group);
  if (dateIso < groupStartDate) return false;
  if (isDateOnBreakForModule(group, "daily", dateIso)) return false;
  return true;
}

function isDateEligibleForMember(dateIso, group = null, member = null) {
  if (!isDateEligibleForGroup(dateIso, group)) return false;
  const memberStartDate = resolveMemberStartDate(member, group);
  return dateIso >= memberStartDate;
}

function scheduledSlotsForGroup(weekNumber, group = null) {
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > MAX_WEEKS) return [];
  return Array.from({ length: 6 }, (_, index) => index).filter(index => {
    const date = dateForWeekSlotIso(weekNumber, index);
    return isDateEligibleForGroup(date, group);
  });
}

function scheduledSlotsForMemberWeek(weekNumber, group = null, member = null) {
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > MAX_WEEKS) return [];
  return Array.from({ length: 6 }, (_, index) => index).filter(index => {
    const date = dateForWeekSlotIso(weekNumber, index);
    return isDateEligibleForMember(date, group, member);
  });
}

function isConceptsScheduledForWeek(weekNumber, group = null) {
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > MAX_WEEKS) return false;
  if (scheduledSlotsForGroup(weekNumber, group).length === 0) return false;
  for (let index = 0; index < 7; index++) {
    const date = dateForWeekSlotIso(weekNumber, index);
    if (isDateOnBreakForModule(group, "concepts", date)) return false;
  }
  return true;
}

function buildGroupScheduleSnapshot(group, now = new Date()) {
  const timezone = normalizeTimeZone(group?.timezone, DEFAULT_TIMEZONE);
  const groupStartDate = resolveGroupStartDate(group, now);
  const todayInTimezone = currentDateInTimeZone(timezone, now);
  const rawBreaks = groupBreaksList(group);
  const breaks = rawBreaks
    .map(b => decorateBreak(b, now, timezone))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const phases = listGroupPhases(group, todayInTimezone, now);
  const currentPhase = getPhaseForDate(todayInTimezone, group);
  return {
    timezone,
    groupStartDate,
    todayInTimezone,
    currentPhase,
    phases,
    breaks,
    activeBreaks: breaks.filter(b => b.status === "active"),
    upcomingBreaks: breaks.filter(b => b.status === "upcoming"),
    completedBreaks: breaks.filter(b => b.status === "completed"),
    activeDailyBreak: getActiveBreakForModule(group, "daily", now),
    activeConceptsBreak: getActiveBreakForModule(group, "concepts", now),
    activeReportBreak: getActiveBreakForModule(group, "report", now)
  };
}

module.exports = {
  DEFAULT_TIMEZONE,
  LEGACY_GROUP_START_DATE,
  VALID_BREAK_TYPES,
  VALID_BREAK_MODULES,
  LEGACY_EXAM_BREAK,
  isValidIsoDate,
  isValidYearMonth,
  isValidTimeZone,
  normalizeTimeZone,
  currentDateInTimeZone,
  monthBounds,
  addMonths,
  listMonthsBetween,
  monthDisplayLabel,
  resolveGroupStartDate,
  resolveMemberStartDate,
  normalizeBreakInput,
  groupBreaksList,
  classifyBreakStatus,
  decorateBreak,
  getActiveBreakForModule,
  dateForWeekSlotIso,
  weekAndSlotForDate,
  addIsoDays,
  daysBetweenIso,
  isWorkingDayIso,
  getPhaseForDate,
  listGroupPhases,
  isDateOnBreakForModule,
  isDateEligibleForGroup,
  isDateEligibleForMember,
  scheduledSlotsForGroup,
  scheduledSlotsForMemberWeek,
  isConceptsScheduledForWeek,
  buildGroupScheduleSnapshot
};
