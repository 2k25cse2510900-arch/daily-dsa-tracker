"use strict";

(function exposeActivityDate(root) {
  const BOUNDARY_MINUTES = 5 * 60 + 30;

  function effectiveActivityDate(timestampSeconds, timeZone = "Asia/Kolkata") {
    if (!Number.isFinite(timestampSeconds)) throw new TypeError("A finite Unix timestamp in seconds is required.");
    const activityDayInstant = new Date((timestampSeconds - BOUNDARY_MINUTES * 60) * 1000);
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(activityDayInstant);
    const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function addActivityDays(date, amount) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(amount)) throw new TypeError("An ISO activity date and integer day offset are required.");
    const value = new Date(`${date}T00:00:00.000Z`);
    if (!Number.isFinite(value.getTime()) || value.toISOString().slice(0, 10) !== date) throw new TypeError("A valid ISO activity date is required.");
    value.setUTCDate(value.getUTCDate() + amount);
    return value.toISOString().slice(0, 10);
  }

  function nextActivityBoundaryMs(nowSeconds = Date.now() / 1000) {
    const nextDate = addActivityDays(effectiveActivityDate(nowSeconds), 1);
    // Asia/Kolkata is UTC+05:30, so its 05:30 boundary is 00:00 UTC.
    return Date.parse(`${nextDate}T00:00:00.000Z`);
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { effectiveActivityDate, addActivityDays, nextActivityBoundaryMs, BOUNDARY_MINUTES };
  else Object.assign(root, { effectiveActivityDate, addActivityDays, nextActivityBoundaryMs });

  // Apply persisted or OS-preferred theme synchronously before CSS/body paint to prevent FOUC.
  if (typeof document !== "undefined" && document.documentElement) {
    const THEME_KEY = "dsaverse_theme";
    const resolveTheme = () => {
      try {
        const saved = typeof localStorage !== "undefined" ? localStorage.getItem(THEME_KEY) : null;
        if (saved === "dark" || saved === "light") return saved;
      } catch (_) {}
      return "dark";
    };
    const applyTheme = (theme, persist = false) => {
      const next = theme === "light" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      document.documentElement.style.colorScheme = next;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", next === "dark" ? "#0D0C0B" : "#F6F2EA");
      if (persist) {
        try {
          if (typeof localStorage !== "undefined") localStorage.setItem(THEME_KEY, next);
        } catch (_) {}
      }
      document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
        btn.setAttribute("aria-pressed", String(next === "dark"));
        btn.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
        btn.setAttribute("title", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
      });
      return next;
    };
    applyTheme(resolveTheme(), false);
    root.dsaTheme = {
      get: () => document.documentElement.getAttribute("data-theme") || resolveTheme(),
      set: (theme) => applyTheme(theme, true),
      toggle: () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark", true),
      syncButtons: () => applyTheme(document.documentElement.getAttribute("data-theme") || resolveTheme(), false)
    };
  }
})(globalThis);
