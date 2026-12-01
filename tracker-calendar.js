"use strict";

// The single authoritative tracker calendar. Slots 0–5 are Mon–Sat; Sunday
// is never a daily slot. Group-specific start dates and breaks are applied in group-schedule.js.
const MAX_WEEKS = 27;
const WEEK_ONE_MONDAY = Date.UTC(2026, 6, 27);
function scheduledSlots(weekNumber) {
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > MAX_WEEKS) return [];
  return [0, 1, 2, 3, 4, 5];
}
module.exports = { MAX_WEEKS, WEEK_ONE_MONDAY, scheduledSlots };
