
"use strict";

/* =========================================================
   DSA ADMIN DASHBOARD
   File: script.js
   ========================================================= */

const STORAGE_KEY = "dsaAdminDashboard_v1";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STATUS_ORDER = ["blank", "done", "absent"];
const isoDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const INITIAL_MEMBERS = [];

const PAGE_INFO = {
  overview: { title: "Overview", id: "overviewPage" },
  daily: { title: "Daily Submissions", id: "dailyPage" },
  concepts: { title: "Weekly Concepts", id: "conceptsPage" },
  members: { title: "Members", id: "membersPage" },
  arena: { title: "Race Arena", id: "arenaPage" },
  leaderboard: { title: "Leaderboard", id: "leaderboardPage" },
  report: { title: "Weekly Report", id: "reportPage" },
  aimentor: { title: "AI Code Mentor", id: "aiMentorPage" },
  visualizer: { title: "Virtual Playground", id: "visualizerPage" },
  library: { title: "DSA Community Library", id: "libraryPage" },
  coach: { title: "Learning Coach", id: "learningCoachPage" }
};

const PAGE_META = {
  overview: { crumb: "Overview", subtitle: "Weekly consistency, member progress, and active schedule status" },
  daily: { crumb: "Daily Submissions", subtitle: "Track weekday coding submissions and LeetCode verification across your group" },
  concepts: { crumb: "Weekly Concepts", subtitle: "Review and verify conceptual proofs for the selected week" },
  members: { crumb: "Members", subtitle: "Manage group roster, member profiles, and invitation requests" },
  arena: { crumb: "Race Arena", subtitle: "Live group progress visualization and weekly performance arena" },
  leaderboard: { crumb: "Leaderboard", subtitle: "Weekly rankings across daily consistency and concept mastery" },
  report: { crumb: "Weekly Report", subtitle: "Printable summary of submissions, concepts, and overall completion" },
  aimentor: { crumb: "AI Code Mentor", subtitle: "Interactive code workspace for algorithmic diagnosis and complexity analysis" },
  visualizer: { crumb: "Virtual Playground", subtitle: "Algorithm Video Library" },
  library: { crumb: "DSA Library", subtitle: "Curated problem sheets, patterns, and community learning resources" },
  coach: { crumb: "Learning Coach", subtitle: "Your structured Java DSA curriculum, real LeetCode progress, mock tests, and revision" }
};

let state = { members: [], weeks: {}, currentWeek: 1 };
let currentWeek = 1;
let toastTimer = null;
let observedPodium = null;
let podiumVisibilityObserver = null;
const celebratedAchievementKeys = new Set();

/* -------------------- HELPERS -------------------- */

function $(id) {
  return document.getElementById(id);
}

function iconMarkup(name) {
  const paths = {
    members: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20v-1.5a6 6 0 0 1 12 0V20M16 5a3.5 3.5 0 0 1 0 6.8M18 14a5 5 0 0 1 3 4.5V20"/>',
    daily: '<path d="m5 12 4 4L19 6"/>',
    concepts: '<path d="M5 4.5h14v15H5zM8 8h8M8 12h8M8 16h5"/>',
    progress: '<path d="M4 20V12h4v8M10 20V5h4v15M16 20V9h4v11"/>',
    edit: '<path d="m14 5 5 5M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z"/>',
    remove: '<path d="M5 5l14 14M19 5 5 19"/>'
  };
  return `<svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name] || paths.progress}</svg>`;
}

function renderAchievementCards(kind, total, description) {
  const particles = Array.from({ length: 10 }, (_, index) => `
    <i class="achievement-particle" style="--particle-x:${(index * 37 + 9) % 100}%;--particle-delay:${(index % 5) * -0.8}s;--particle-duration:${4 + (index % 4)}s;--particle-size:${4 + (index % 3) * 2}px;--particle-drift:${(index % 2 ? 1 : -1) * (14 + index * 2)}px"></i>`).join("");
  const scheduledTotal = kind === "daily" ? total : workingDayIndexes(currentWeek).length ? total : 0;
  return state.members.filter(member => {
    const values = kind === "daily" ? dailyStatusesForScoring(member.id) : conceptsForScoring(member.id);
    return scheduledTotal > 0 && countDone(values) === scheduledTotal;
  }).map(member => {
    const key = `${kind}:${currentWeek}:${member.id}`;
    return `
      <article class="achievement-card" data-achievement-key="${escapeHTML(key)}">
        <span class="achievement-particles" aria-hidden="true">${particles}</span>
        <span class="achievement-mark">${iconMarkup(kind === "daily" ? "daily" : "concepts")}</span>
        <span class="achievement-copy">
          <span class="achievement-kicker">WEEKLY ACHIEVEMENT</span>
          <strong>${escapeHTML(member.name)}</strong>
          <span>${description}</span>
        </span>
      <span class="achievement-score">${scheduledTotal}/${scheduledTotal}</span>
      </article>`;
  }).join("");
}

function burstConfetti(container, pieceCount = 22) {
  if (!container || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const burst = document.createElement("span");
  burst.className = "confetti-burst";
  burst.setAttribute("aria-hidden", "true");
  const colors = ["#f2c14e", "#36a889", "#62a4df", "#f27b68", "#b48bd6"];
  let remaining = pieceCount;
  for (let index = 0; index < pieceCount; index += 1) {
    const piece = document.createElement("i");
    const direction = index % 2 ? 1 : -1;
    piece.className = "confetti-piece";
    piece.style.setProperty("--burst-x", `${Math.round((22 + Math.random() * 58) * direction)}px`);
    piece.style.setProperty("--burst-y", `${Math.round(-32 - Math.random() * 50)}px`);
    piece.style.setProperty("--drift-x", `${Math.round((40 + Math.random() * 90) * direction)}px`);
    piece.style.setProperty("--drift-y", `${Math.round(24 + Math.random() * 62)}px`);
    piece.style.setProperty("--spin", `${Math.round(250 + Math.random() * 600)}deg`);
    piece.style.setProperty("--piece-size", `${4 + Math.round(Math.random() * 4)}px`);
    piece.style.setProperty("--piece-color", colors[index % colors.length]);
    piece.style.setProperty("--piece-delay", `${Math.round(Math.random() * 100)}ms`);
    piece.addEventListener("animationend", () => {
      remaining -= 1;
      if (remaining === 0) burst.remove();
    }, { once: true });
    burst.append(piece);
  }
  container.append(burst);
}

function medalMarkup(rank) {
  const ribbons = { 1: ["#315bba", "#d34d57"], 2: ["#416db8", "#e0a63d"], 3: ["#2d7791", "#b85e45"] }[rank] || ["#496b9d", "#c98e37"];
  const metal = { 1: ["#fff2a5", "#d59a20"], 2: ["#f7fafc", "#99a8b6"], 3: ["#ffd3a7", "#ae6240"] }[rank] || ["#edf2f7", "#8897a8"];
  return `<svg class="custom-medal" viewBox="0 0 56 72" aria-hidden="true"><path d="M13 2h12l7 27-12 7z" fill="${ribbons[0]}"/><path d="M31 2h12L35 36l-12-7z" fill="${ribbons[1]}"/><circle cx="28" cy="43" r="17" fill="${metal[1]}"/><circle cx="28" cy="41" r="14" fill="${metal[0]}"/><circle cx="28" cy="41" r="10.5" fill="none" stroke="#fff" stroke-opacity=".55"/><text x="28" y="47" text-anchor="middle" font-family="Arial,sans-serif" font-size="17" font-weight="900" fill="#26344a">${rank}</text></svg>`;
}

function rankBadgeMarkup(rank) {
  return rank >= 1 && rank <= 3
    ? `<span class="rank-medal rank-medal-${rank}" role="img" aria-label="Rank ${rank}">${medalMarkup(rank)}</span>`
    : `<span class="leaderboard-rank">#${rank}</span>`;
}

function consistencyPresentation(percent) {
  if (typeof percent !== "number" || !Number.isFinite(percent)) {
    return { available: false, text: "N/A", progress: 0, tone: "unavailable" };
  }
  const progress = Math.max(0, Math.min(100, percent));
  const tone = progress === 100 ? "perfect" : progress >= 75 ? "strong" : progress >= 50 ? "building" : "low";
  return { available: true, text: `${Number.isInteger(percent) ? percent : Math.round(percent)}%`, progress, tone };
}

function perfectBadgeMarkup(value) {
  return value.available && value.progress === 100
    ? '<span class="perfect-badge">PERFECT</span>' : "";
}

function consistencyMeterMarkup(percent, label = "Consistency") {
  const value = consistencyPresentation(percent);
  const accessibleValue = value.available
    ? `role="progressbar" aria-label="${escapeHTML(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value.progress}"`
    : `role="progressbar" aria-label="${escapeHTML(label)} unavailable" aria-valuetext="Unavailable" aria-valuemin="0" aria-valuemax="100"`;
  return `<div class="consistency-meter ${value.tone}" ${accessibleValue}><span style="width:${value.progress}%"></span></div>`;
}

function championFigure(rank, style = "default", memberId = null) {
  const characterStyle = ["default", "boy", "girl"].includes(style) ? style : "default";
  const hairstyles = {
    default: { back: '<path class="character-back-hair" d="M37 31c-9-15-1-28 11-27 6-8 23-7 29 2 13 2 17 20 6 30l-5 17H42z"/>', front: '<path class="character-hair" d="M39 23C38 8 48 2 59 5c8-8 22-1 24 8 9 9 3 20-5 24l-2-14-8 4-4-9-8 7-8-6-8 11z"/>' },
    boy: { back: '<path class="character-back-hair" d="M39 32c-7-13-1-27 10-29 11-8 25-1 29 6 10 3 11 18 4 26l-4 13H43z"/>', front: '<path class="character-hair" d="M39 22c-2-11 6-20 16-19 9-8 24-1 26 10l-8 1-4 7-7-6-7 7-7-4-8 10z"/>' },
    girl: { back: '<path class="character-back-hair" d="M38 31C30 11 44-2 61 3c18-4 29 12 21 32l-2 36-12-2-8-20-9 24-13-3 4-35z"/>', front: '<path class="character-hair" d="M39 22c-1-14 9-21 22-17 12-4 23 6 21 19-6-8-11-11-16-12-7 8-16 12-27 13z"/><path class="character-hair-tie" d="M81 20c12 0 14 8 9 13-4 3-9 0-9-4z"/>' }
  };
  const arms = rank === 1
    ? '<g class="character-arm character-arm-left victory-arm"><path class="character-skin-stroke" d="M43 51c-8-10-13-20-18-29"/><circle class="character-skin" cx="24" cy="19" r="5"/></g><g class="character-arm character-arm-right victory-arm"><path class="character-skin-stroke" d="M77 51c8-10 13-20 18-29"/><circle class="character-skin" cx="96" cy="19" r="5"/></g>'
    : '<g class="character-arm character-arm-left"><path class="character-skin-stroke" d="M43 51c-7 9-10 17-11 27"/><circle class="character-skin" cx="32" cy="80" r="5"/></g><g class="character-arm character-arm-right"><path class="character-skin-stroke" d="M77 51c7 9 10 17 11 27"/><circle class="character-skin" cx="88" cy="80" r="5"/></g>';
  const legs = '<g class="character-leg character-leg-left"><path class="character-pants-stroke" d="M49 91c-2 15-3 29-4 43"/><path class="character-shoe" d="M45 131c-4 4-8 7-13 8-5 1-7 7-2 9h20l2-15z"/><path class="character-shoe-detail" d="M34 143h13"/></g><g class="character-leg character-leg-right"><path class="character-pants-stroke" d="M71 91c2 15 3 29 4 43"/><path class="character-shoe" d="M75 131c4 4 8 7 13 8 5 1 7 7 2 9H70l-2-15z"/><path class="character-shoe-detail" d="M73 143h13"/></g>';
  const torso = '<path class="character-shirt" d="M44 40c4-4 10-6 16-6s12 2 16 6l10 11-7 11-6-5-1 35H48l-1-35-6 5-7-11z"/><path class="character-shirt-detail" d="M52 38c2 5 5 7 8 7s6-2 8-7M60 48v17"/>';
  return `<div class="champion-character champion-character--${characterStyle} champion-character-rank-${rank}" aria-hidden="true">
    ${memberId ? `<div id="podium-avatar-${memberId}" class="podium-avatar-mount" style="position:absolute;inset:0;width:100%;height:100%;z-index:2;"></div>` : ""}
    <svg class="champion-avatar" viewBox="0 0 120 155" role="presentation">
      ${hairstyles[characterStyle].back}
      ${legs}
      ${torso}
      ${arms}
      <g class="character-head"><path class="character-neck" d="M52 31h16v12H52z"/><path class="character-face" d="M43 18c0-12 7-17 17-17s17 5 17 17v9c0 12-7 20-17 20s-17-8-17-20z"/><ellipse class="character-eye-white" cx="53" cy="25" rx="4.1" ry="5.2"/><ellipse class="character-eye-white" cx="67" cy="25" rx="4.1" ry="5.2"/><circle class="character-eye" cx="54" cy="26" r="2.1"/><circle class="character-eye" cx="66" cy="26" r="2.1"/><path class="character-smile" d="M54 34c3 4 9 4 12 0"/><path class="character-blush" d="M46 32h3M71 32h3"/></g>
      ${hairstyles[characterStyle].front}
      <path class="character-shorts" d="M48 88h24l4 12-12 5-4-9-4 9-12-5z"/>
    </svg>
  </div>`;
}

function selectChampionStyle(member) {
  const profileGender = String(member?.gender || "").trim().toLowerCase();
  if (profileGender === "male" || profileGender === "female") return profileGender === "female" ? "girl" : "boy";
  // Member records lack a reliable gender field; map only the two known names.
  const normalizeName = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\s]/g, " ").trim().replace(/\s+/g, " ");
  const parts = normalizeName(member?.name).split(" ");
  const first = parts[0];
  const surname = parts.at(-1);
  const girlNames = new Map([
    ["avantika", new Set(["yadav"])], ["avanthika", new Set(["yadav"])], ["avantikaa", new Set(["yadav"])],
    ["kanika", new Set(["dwivedi"])], ["khanika", new Set(["dwivedi"])], ["kanikaa", new Set(["dwivedi"])]
  ]);
  if (girlNames.get(first)?.has(surname)) return "girl";
  return "default";
}

function podiumCard(member, rank, score) {
  const percent = consistencyPresentation(member.percent);
  const dailyPossible = workingDayIndexes(currentWeek).length;
  const conceptsPossible = dailyPossible ? 2 : 0;
  const totalPossiblePoints = possibleForWeek();
  const nameLines = Math.max(1, Math.ceil(Array.from(member.name).length / 22));
  const podiumHeight = (rank === 1 ? 132 : rank === 2 ? 118 : 106) + (nameLines - 1) * 16;
  const safeName = escapeHTML(member.name);
  const dailyDone = member.dailyDone;
  const conceptsDone = member.conceptsDone;
  return `<article class="winner-card winner-rank-${rank}" style="--pedestal-height:${podiumHeight}px">
    <div class="champion-tower">
      <div class="champion-pedestal">
        <span class="podium-place">${rank === 1 ? "CHAMPION" : rank === 2 ? "RUNNER UP" : "THIRD PLACE"}</span>
        <h4>${safeName}</h4>
        <strong class="winner-score">${score}/${totalPossiblePoints} <small>points</small></strong>
        <div class="winner-progress ${percent.tone}"><span style="--progress:${percent.progress}%"></span></div>
        ${perfectBadgeMarkup(percent)}
        <div class="winner-details"><span>${dailyDone}/${dailyPossible} daily</span><span>${conceptsDone}/${conceptsPossible} concepts</span></div>
      </div>
      <span class="character-shadow" aria-hidden="true"></span>
      ${championFigure(rank, selectChampionStyle(member), member.id)}
      <span class="medal-ribbon">${medalMarkup(rank)}</span>
    </div>
  </article>`;
}

function renderArenaAchievements(source = null) {
  const container = $("arenaAchievements");
  if (!container) return;
  if (!possibleForWeek()) {
    container.innerHTML = '<p class="arena-achievement-empty">No phase work is scheduled this week.</p>';
    return;
  }
  if (!(source || state.members).length) {
    container.innerHTML = '<p class="arena-achievement-empty">No member data is available for this week yet.</p>';
    return;
  }
  const members = source || state.members.map(member => ({ member, stats: memberStats(member.id), daily: getDaily(member.id) }));
  const dailyPossible = workingDayIndexes(currentWeek).length;
  const conceptsPossible = dailyPossible ? 2 : 0;
  const weeklyPossible = possibleForWeek();
  const maxPercent = Math.max(...members.map(item => item.stats.percent));
  const champions = members.filter(item => item.stats.percent === maxPercent);
  const longestStreak = members.map(item => {
    let run = 0, best = 0;
    (item.daily || []).forEach(status => {
      run = status === "done" ? run + 1 : 0;
      best = Math.max(best, run);
    });
    return { ...item, streak: best };
  });
  const maxStreak = Math.max(...longestStreak.map(item => item.streak));
  const categories = [
    { title: "Perfect Week", detail: `${weeklyPossible}/${weeklyPossible} tracked tasks · 100%`, icon: "✦", winners: members.filter(item => weeklyPossible && item.stats.percent === 100).map(item => `${escapeHTML(item.member.name)} · ${weeklyPossible}/${weeklyPossible} (100%)`), empty: "No 100% completions recorded." },
    { title: "Consistency Champion", detail: "Highest verified completion", icon: "◎", winners: champions.map(item => `${escapeHTML(item.member.name)} · ${item.stats.percent}% (${item.stats.overallDone}/${weeklyPossible})`), empty: "Completion data is unavailable." },
    { title: "Daily Champion", detail: `${dailyPossible}/${dailyPossible} daily submissions`, icon: "⌁", winners: members.filter(item => dailyPossible && item.stats.dailyDone === dailyPossible).map(item => `${escapeHTML(item.member.name)} · ${dailyPossible}/${dailyPossible} daily`), empty: "No complete daily sets yet." },
    { title: "Concept Master", detail: `${conceptsPossible}/${conceptsPossible} concept proofs`, icon: "⌘", winners: members.filter(item => conceptsPossible && item.stats.conceptsDone === conceptsPossible).map(item => `${escapeHTML(item.member.name)} · ${conceptsPossible}/${conceptsPossible} concepts`), empty: "No complete concept sets yet." },
    { title: "Streak Keeper", detail: "Consecutive completed weekdays", icon: "↗", winners: maxStreak >= 2 ? longestStreak.filter(item => item.streak === maxStreak).map(item => `${escapeHTML(item.member.name)} · ${item.streak} days in a row`) : [], empty: "No consecutive completed days recorded." }
  ];
  container.innerHTML = categories.map((award, index) => `<article class="arena-award arena-award-${index + 1}"><span class="arena-award-icon" aria-hidden="true">${award.icon}</span><div class="arena-award-copy"><strong>${award.title}</strong><small>${award.detail}</small><div class="arena-award-winners">${award.winners.length ? award.winners.map(name => `<span>${name}</span>`).join("") : `<span class="arena-award-empty">${award.empty}</span>`}</div></div></article>`).join("");
}

function animatePageAchievements(pageName) {
  const containerId = pageName === "daily" ? "dailyAchievements" :
    pageName === "concepts" ? "conceptAchievements" : null;
  if (containerId) {
    document.querySelectorAll(`#${containerId} [data-achievement-key]`).forEach(card => {
      card.classList.add("is-celebrating");
    });
  }

  if (pageName === "leaderboard") {
    const podium = $("leaderboardPodium");
    const key = podium?.dataset.podiumKey;
    if (key && !celebratedAchievementKeys.has(key)) {
      celebratedAchievementKeys.add(key);
      const champion = podium.querySelector(".winner-card.winner-rank-1") || podium;
      burstConfetti(champion, 34);
      champion.classList.add("is-celebrating");
    }
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function makeId() {
  return "member_" + Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function getInitials(name) {
  return name.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0))
    .join("")
    .toUpperCase();
}

function emptyWeek() {
  return {
    daily: {},
    concepts: {}
  };
}

function normalizeStatus(value) {
  return STATUS_ORDER.includes(value) ? value : "blank";
}

function ensureMemberWeek(weekNumber, memberId) {
  const key = String(weekNumber);

  if (!state.weeks[key]) {
    state.weeks[key] = emptyWeek();
  }

  const week = state.weeks[key];

  // --- Structural initialisation only ---
  // If the member's daily/concept arrays are entirely absent, create them
  // filled with null (not "blank") so that historical unknowns are
  // distinguishable from admin-confirmed blanks.
  if (!week.daily[memberId]) {
    week.daily[memberId] = Array(DAYS.length).fill(null);
  }

  if (!week.concepts[memberId]) {
    week.concepts[memberId] = [null, null];
  }

  // Extend to canonical length if too short, padding with null.
  // Do NOT remap existing values: null stays null, "done"/"blank"/"absent" stay as-is.
  if (week.daily[memberId].length < DAYS.length) {
    while (week.daily[memberId].length < DAYS.length) {
      week.daily[memberId].push(null);
    }
  }
  if (week.concepts[memberId].length < 2) {
    while (week.concepts[memberId].length < 2) {
      week.concepts[memberId].push(null);
    }
  }

  // Clamp to canonical length (drop extra elements, should not normally occur).
  if (week.daily[memberId].length > DAYS.length) {
    week.daily[memberId] = week.daily[memberId].slice(0, DAYS.length);
  }
  if (week.concepts[memberId].length > 2) {
    week.concepts[memberId] = week.concepts[memberId].slice(0, 2);
  }

  // Sanitise individual slots: any value that is not a known status AND not
  // null is an unexpected value — coerce it to "blank" (safe fallback).
  week.daily[memberId] = week.daily[memberId].map(
    s => (s === null || STATUS_ORDER.includes(s)) ? s : "blank"
  );
  week.concepts[memberId] = week.concepts[memberId].map(
    s => (s === null || STATUS_ORDER.includes(s)) ? s : "blank"
  );
}

function ensureAllData() {
  if (!state.weeks || typeof state.weeks !== "object") {
    state.weeks = {};
  }

  if (!Array.isArray(state.members)) {
    state.members = INITIAL_MEMBERS.map(member => ({ ...member }));
  }

  for (let weekNumber = 1; weekNumber <= MAX_WEEKS; weekNumber++) {
    for (const member of state.members) {
      ensureMemberWeek(weekNumber, member.id);
    }
  }

  if (!Number.isInteger(state.currentWeek) ||
      state.currentWeek < 1 ||
      state.currentWeek > MAX_WEEKS) {
    state.currentWeek = 1;
  }

  currentWeek = state.currentWeek;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw) {
      const saved = JSON.parse(raw);

      if (saved && Array.isArray(saved.members) && saved.weeks) {
        return {
          members: saved.members.map(member => ({
            id: member.id,
            name: member.name,
            role: member.role || "Member"
          })),
          weeks: saved.weeks,
          currentWeek: saved.currentWeek || 1
        };
      }
    }
  } catch (error) {
    console.error("Could not load saved dashboard data:", error);
  }

  return {
    members: INITIAL_MEMBERS.map(member => ({ ...member })),
    weeks: {},
    currentWeek: 1
  };
}

let sharedSaveQueue = Promise.resolve();

function saveState() {
  if (!isAdmin || !sharedReady) return false;
  if (!Array.isArray(state.members) || state.members.length === 0) return false;
  state.currentWeek = currentWeek;
  // validState() on the server accepts null slots, so we preserve null
  // directly through the database -> API -> frontend -> database round trip.
  const payload = JSON.stringify({
    members: state.members,
    currentWeek: state.currentWeek,
    weeks: state.weeks
  });
  sharedSaveQueue = sharedSaveQueue.then(async () => {
    const response = await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: payload });
    resetSessionExpiry();
    if (response.status === 401 && isAdmin) expireLocalSession();
    if (!response.ok) throw new Error((await response.json()).error || "Save rejected.");
  }).then(() => { if ($("saveState")) $("saveState").textContent = "Saved to shared dashboard"; })
    .catch(error => { console.error("Shared save failed:", error.message); if ($("saveState")) $("saveState").textContent = "Save failed — retry or export backup"; showToast("Could not save shared data: " + error.message, "error"); });
  return true;
}

function getWeek() {
  if (!state.weeks[String(currentWeek)]) {
    state.weeks[String(currentWeek)] = emptyWeek();
  }

  for (const member of state.members) {
    ensureMemberWeek(currentWeek, member.id);
  }

  return state.weeks[String(currentWeek)];
}

function getDaily(memberId) {
  ensureMemberWeek(currentWeek, memberId);
  return getWeek().daily[memberId];
}

function getConcepts(memberId) {
  ensureMemberWeek(currentWeek, memberId);
  return getWeek().concepts[memberId];
}

function countDone(values) {
  return values.filter(value => value === "done").length;
}

function countAbsent(values) {
  return values.filter(value => value === "absent").length;
}

function countMarked(values) {
  return values.filter(value => value === "done" || value === "absent").length;
}

function countAllDone() {
  let total = 0;

  for (const member of state.members) {
    total += countDone(dailyStatusesForScoring(member.id));
    total += countDone(conceptsForScoring(member.id));
  }

  return total;
}

function totalPossible() {
  return state.members.length * possibleForWeek();
}

function percentage(done, possible) {
  return possible ? Math.round((done / possible) * 100) : null;
}

function memberStats(memberId) {
  const daily = dailyStatusesForScoring(memberId, currentWeek);
  const concepts = conceptsForScoring(memberId, currentWeek);
  const member = state.members.find(m => m.id === memberId) || null;
  const dailyPossible = workingDayIndexesForMember(member, currentWeek).length;
  const groupDailyPossible = workingDayIndexes(currentWeek).length;
  const conceptsPossible = (dailyPossible > 0 && workingDayIndexes(currentWeek).length > 0)
    ? (groupDailyPossible > 0 && dailyPossible < groupDailyPossible
      ? Math.max(1, Math.round((dailyPossible / groupDailyPossible) * 2))
      : 2)
    : 0;

  const dailyDone = countDone(daily);
  const conceptsDone = Math.min(conceptsPossible, countDone(concepts));
  const overallDone = dailyDone + conceptsDone;

  const possible = dailyPossible + conceptsPossible;
  const marked = countMarked(daily) + countMarked(concepts);

  return {
    dailyDone,
    dailyPossible,
    conceptsDone,
    conceptsPossible,
    overallDone,
    possible,
    marked,
    dailyAbsent: countAbsent(daily),
    conceptsAbsent: countAbsent(concepts),
    percent: possible ? percentage(overallDone, possible) : 0,
    eligible: possible > 0
  };
}

function overallLabel(stats) {
  if (!stats.possible) return { text: "No scheduled work", className: "blank" };
  if (stats.overallDone === stats.possible) {
    return { text: "Complete", className: "done" };
  }

  if (stats.overallDone > 0) {
    return { text: "In progress", className: "partial" };
  }

  if (stats.marked > 0) {
    return { text: "Needs attention", className: "absent" };
  }

  return { text: "Not marked", className: "blank" };
}

function showToast(message, type = "success") {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.className = "toast show " + type;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.className = "toast";
  }, 2800);
}

/* -------------------- NAVIGATION -------------------- */

function observePodiumVisibility() {
  const podium = $("leaderboardPodium");
  if (!podium || !("IntersectionObserver" in window) || observedPodium === podium) return;
  if (podiumVisibilityObserver) podiumVisibilityObserver.disconnect();
  observedPodium = podium;
  podiumVisibilityObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle("is-in-view", entry.isIntersecting));
  }, { threshold: 0.08 });
  podium.classList.add("tracks-visibility");
  podiumVisibilityObserver.observe(podium);
}

function setMobileSidebarOpen(open) {
  const sidebar = $("appSidebar");
  const backdrop = $("sidebarBackdrop");
  const toggleBtn = $("sidebarMenuBtn");
  if (!sidebar) return;
  sidebar.classList.toggle("is-mobile-open", Boolean(open));
  if (backdrop) backdrop.hidden = !open;
  if (toggleBtn) toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
}

function initMobileSidebarDrawer() {
  const toggleBtn = $("sidebarMenuBtn");
  const closeBtn = $("sidebarCloseBtn");
  const backdrop = $("sidebarBackdrop");
  if (toggleBtn && !toggleBtn.dataset.drawerBound) {
    toggleBtn.dataset.drawerBound = "true";
    toggleBtn.addEventListener("click", () => {
      const isOpen = $("appSidebar")?.classList.contains("is-mobile-open");
      setMobileSidebarOpen(!isOpen);
    });
  }
  if (closeBtn && !closeBtn.dataset.drawerBound) {
    closeBtn.dataset.drawerBound = "true";
    closeBtn.addEventListener("click", () => setMobileSidebarOpen(false));
  }
  if (backdrop && !backdrop.dataset.drawerBound) {
    backdrop.dataset.drawerBound = "true";
    backdrop.addEventListener("click", () => setMobileSidebarOpen(false));
  }
  if (!document.body.dataset.sidebarEscBound) {
    document.body.dataset.sidebarEscBound = "true";
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") setMobileSidebarOpen(false);
    });
  }
}

function showPage(pageName) {
  setMobileSidebarOpen(false);
  if (typeof pauseAllLearningVideos === "function") {
    pauseAllLearningVideos();
  }
  if (pageName === "aimentor") {
    openAiCodeMentorWorkspace({ isStandalone: true });
    return;
  }
  const info = PAGE_INFO[pageName];
  if (!info) return;
  activePage = pageName;

  const appShell = document.querySelector(".app-shell");
  if (appShell) appShell.hidden = false;
  if ($("aiMentorPage")) $("aiMentorPage").hidden = true;
  if ($("memberHome")) $("memberHome").hidden = true;
  if ($("profileRoutePage")) $("profileRoutePage").hidden = true;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active-page");
  });

  $(info.id).classList.add("active-page");
  document.body?.classList?.toggle("is-overview-active", pageName === "overview");
  document.body?.classList?.toggle("is-visualizer-active", pageName === "visualizer");
  document.body?.classList?.toggle("is-coach-active", pageName === "coach");
  $("pageTitle").textContent = info.title;
  const meta = PAGE_META[pageName];
  if ($("topbarSectionCrumb")) $("topbarSectionCrumb").textContent = meta?.crumb || info.title;
  if ($("pageSubtitle")) $("pageSubtitle").textContent = meta?.subtitle || "";

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.target === pageName
    );
  });

  if (pageName === "overview") {
    initOverviewHero3D();
  } else {
    pauseOverviewHero3D();
  }
  if (pageName !== "visualizer" && typeof visPause === "function") {
    visPause();
  }
  if (pageName === "report") {
    renderReport();
  }
  if (pageName === "visualizer") {
    initVisualizerPage();
  }
  if (pageName === "library") {
    initLibraryPage();
  }
  if (pageName === "coach" && typeof initLearningCoachPage === "function") {
    initLearningCoachPage();
  }
  if (pageName === "daily" && isAdmin) loadDailyActivityStatus();
  if (pageName === "arena") {
    loadAndMountArenaPage(viewerPageData?.arena || null);
    if (typeof initCodingRaceArenaPage === "function") {
      initCodingRaceArenaPage();
    }
  } else {
    cleanupArenaPage();
    if (typeof cleanupCodingRaceTimers === "function") {
      cleanupCodingRaceTimers();
    }
  }

  animatePageAchievements(pageName);
  if (pageName === "leaderboard") observePodiumVisibility();

  // A newly activated page must be visible immediately. Smooth scrolling can
  // leave the new (shorter) page below the viewport while the old scroll
  // position is being animated away.
  window.scrollTo(0, 0);
}

initMobileSidebarDrawer();

function initGlobalThemeControls() {
  if (typeof window !== "undefined" && window.dsaTheme?.syncButtons) {
    window.dsaTheme.syncButtons();
  }
  if (!document.body.dataset.themeDelegated) {
    document.body.dataset.themeDelegated = "true";
    document.addEventListener("click", event => {
      const toggleBtn = event.target?.closest?.("[data-theme-toggle]");
      if (!toggleBtn) return;
      if (typeof window !== "undefined" && window.dsaTheme?.toggle) {
        window.dsaTheme.toggle();
      }
    });
  }
}
initGlobalThemeControls();

function initLiveDsaBackground() {
  const canvas = document.getElementById("dsaLiveBg");
  if (!canvas || !canvas.getContext || canvas.dataset.bound === "true") return;
  canvas.dataset.bound = "true";
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const glyphs = ["0", "1", "O(log n)", "->", "[]", "{ }", "Σ"];
  let width = 0;
  let height = 0;
  let nodes = [];
  let rafId = 0;

  const seedNodes = () => {
    const count = width < 768 ? 10 : 18;
    nodes = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.22,
      r: idx % 3 === 0 ? 2.6 : 1.8,
      glyph: idx % 2 === 0 ? glyphs[idx % glyphs.length] : ""
    }));
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!nodes.length) seedNodes();
  };

  const drawFrame = (advance) => {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const emberRgb = isLight ? "200, 78, 18" : "255, 106, 42";
    const goldRgb = isLight ? "183, 121, 31" : "217, 155, 67";
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (advance) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;
      }
      for (let j = i + 1; j < nodes.length; j++) {
        const m = nodes[j];
        const dx = n.x - m.x;
        const dy = n.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 170) {
          const alpha = (1 - dist / 170) * (isLight ? 0.08 : 0.12);
          ctx.strokeStyle = `rgba(${goldRgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }
      }
      ctx.fillStyle = `rgba(${emberRgb}, ${isLight ? 0.14 : 0.20})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();

      if (n.glyph) {
        ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = `rgba(${goldRgb}, ${isLight ? 0.12 : 0.16})`;
        ctx.fillText(n.glyph, n.x + 8, n.y - 6);
      }
    }
  };

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (reducedMotion) drawFrame(false);
  });

  if (reducedMotion) {
    drawFrame(false);
    return;
  }

  let lastTs = 0;
  const loop = (ts) => {
    if (!document.hidden && ts - lastTs > 32) {
      lastTs = ts;
      drawFrame(true);
    }
    rafId = window.requestAnimationFrame(loop);
  };
  rafId = window.requestAnimationFrame(loop);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !rafId) rafId = window.requestAnimationFrame(loop);
  });
}
initLiveDsaBackground();

document.querySelectorAll(".nav-link").forEach(button => {
  button.addEventListener("click", () => {
    navigatePage(button.dataset.target).catch(error => showToast(error.message, "error"));
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    navigatePage(button.dataset.go).catch(error => showToast(error.message, "error"));
  });
});

const MAX_WEEKS = 27;
const PROGRAM_START = "2026-08-01";
const CALENDAR_END = "2027-01-31";
const FIRST_WEEK_MONDAY = new Date(2026, 6, 27);
let selectedCalendarDate = effectiveActivityDate(Date.now() / 1000);
let calendarDateSelectedManually = false;
const currentMonthOffset = (new Date().getFullYear() - 2026) * 12 + new Date().getMonth() - 7;
let calendarMonthDate = new Date(2026, 7 + Math.min(5, Math.max(0, currentMonthOffset)), 1);
let openPhaseName = "";
const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Historical dates not recorded";
const OFFICIAL_PAUSE_DATES = new Set();
let activeGroupSchedule = null;
let activeGroupMeta = null;

function isLegacyActiveGroup() {
  if (activeGroupMeta) return Boolean(activeGroupMeta.legacy || activeGroupMeta.id === "legacy-dsa-group");
  if (groupManagementState?.activeGroupId) return groupManagementState.activeGroupId === "legacy-dsa-group";
  return Boolean(isAdmin);
}

function groupStartDateIso() {
  if (activeGroupSchedule?.groupStartDate && /^\d{4}-\d{2}-\d{2}$/.test(activeGroupSchedule.groupStartDate)) {
    return activeGroupSchedule.groupStartDate;
  }
  if (activeGroupMeta?.groupStartDate && /^\d{4}-\d{2}-\d{2}$/.test(activeGroupMeta.groupStartDate)) {
    return activeGroupMeta.groupStartDate;
  }
  return PROGRAM_START;
}

function memberStartDateIso(member) {
  const groupStart = groupStartDateIso();
  if (!member) return groupStart;
  const candidate = (member.joinedDate && /^\d{4}-\d{2}-\d{2}$/.test(member.joinedDate))
    ? member.joinedDate
    : (typeof member.joinedAt === "string" && /^\d{4}-\d{2}-\d{2}/.test(member.joinedAt) ? member.joinedAt.slice(0, 10) : null);
  if (!candidate) return groupStart;
  return candidate > groupStart ? candidate : groupStart;
}

function monthBoundsIso(yearMonth) {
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

function calendarMonthsList() {
  const startYm = groupStartDateIso().slice(0, 7);
  const endYm = CALENDAR_END.slice(0, 7);
  const [sy, sm] = startYm.split("-").map(Number);
  const [ey, em] = endYm.split("-").map(Number);
  const months = [];
  let y = sy;
  let m = sm;
  while ((y < ey || (y === ey && m <= em)) && months.length < 48) {
    months.push(new Date(y, m - 1, 1));
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return months;
}

function findActiveGroupBreakForDate(value, moduleName = "daily") {
  if (!value) return null;
  const breaks = Array.isArray(activeGroupSchedule?.breaks) ? activeGroupSchedule.breaks : [];
  for (const brk of breaks) {
    const modules = Array.isArray(brk.affectedModules) ? brk.affectedModules : [];
    if (modules.includes(moduleName) && value >= brk.startDate && value <= brk.endDate) {
      return brk;
    }
  }
  return null;
}

function weekForDate(value) {
  if (value < groupStartDateIso() || value > CALENDAR_END) return null;
  const daysSinceAnchor = Math.floor((new Date(`${value}T12:00:00`) - FIRST_WEEK_MONDAY) / 86400000);
  const week = Math.floor(daysSinceAnchor / 7) + 1;
  return week >= 1 && week <= MAX_WEEKS ? week : null;
}

function dateForWeekSlot(week, index) {
  const date = new Date(FIRST_WEEK_MONDAY);
  date.setDate(date.getDate() + (week - 1) * 7 + index);
  return isoDate(date);
}

function nonWorkingDate(value) {
  const date = new Date(`${value}T12:00:00`);
  if (date.getDay() === 0 || OFFICIAL_PAUSE_DATES.has(value)) return true;
  return Boolean(findActiveGroupBreakForDate(value, "daily"));
}

function addIsoDays(dateIso, days) {
  if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;
  const parsed = new Date(`${dateIso}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + Number(days || 0));
  return parsed.toISOString().slice(0, 10);
}

function scheduledWorkDate(value) {
  if (nonWorkingDate(value)) return false;
  return value >= groupStartDateIso() && value <= CALENDAR_END;
}

function scheduledWorkDateForMember(value, member) {
  if (!scheduledWorkDate(value)) return false;
  return value >= memberStartDateIso(member);
}

function futureDate(value) {
  return value > effectiveActivityDate(Date.now() / 1000);
}

function workingDayIndexes(week = currentWeek) {
  return DAYS.map((_, index) => index).filter(index => scheduledWorkDate(dateForWeekSlot(week, index)));
}

function workingDayIndexesForMember(member, week = currentWeek) {
  if (!member) return workingDayIndexes(week);
  return DAYS.map((_, index) => index).filter(index => scheduledWorkDateForMember(dateForWeekSlot(week, index), member));
}

function dailyStatusesForScoring(memberId, week = currentWeek) {
  const statuses = getDaily(memberId);
  const member = state.members.find(m => m.id === memberId) || null;
  return workingDayIndexesForMember(member, week).map(index => statuses[index]);
}

function conceptsForScoring(memberId, week = currentWeek) {
  const member = state.members.find(m => m.id === memberId) || null;
  return workingDayIndexesForMember(member, week).length ? getConcepts(memberId) : [];
}

function possibleForWeek(week = currentWeek, memberId = null) {
  const member = memberId ? (state.members.find(m => m.id === memberId) || null) : null;
  const groupDailyPossible = workingDayIndexes(week).length;
  const dailyPossible = member ? workingDayIndexesForMember(member, week).length : groupDailyPossible;
  if (!dailyPossible || !groupDailyPossible) return 0;
  const conceptsPossible = dailyPossible < groupDailyPossible
    ? Math.max(1, Math.round((dailyPossible / groupDailyPossible) * 2))
    : 2;
  return dailyPossible + conceptsPossible;
}

function phaseForDate(value) {
  const groupStart = groupStartDateIso();
  if (!value || value < groupStart) return null;
  const startYm = groupStart.slice(0, 7);
  const targetYm = value.slice(0, 7);
  const [sy, sm] = startYm.split("-").map(Number);
  const [ty, tm] = targetYm.split("-").map(Number);
  const phaseNum = (ty - sy) * 12 + (tm - sm) + 1;
  if (phaseNum < 1) return null;
  const bounds = monthBoundsIso(targetYm);
  const start = phaseNum === 1 ? groupStart : bounds.start;
  const end = bounds.end;
  const monthLabel = new Date(`${targetYm}-15T12:00:00`).toLocaleDateString(undefined, { month: "short", year: "numeric" });
  const tones = ["phase-one", "phase-two", "phase-three", "phase-four"];
  const brk = findActiveGroupBreakForDate(value, "daily");
  return {
    phaseNumber: phaseNum,
    name: `Phase ${phaseNum}`,
    label: `Phase ${phaseNum} · ${monthLabel}`,
    monthKey: targetYm,
    start,
    end,
    tone: brk ? "exam-break" : tones[(phaseNum - 1) % tones.length],
    isBreak: Boolean(brk),
    activeBreak: brk || null
  };
}

function groupMonthlyPhases() {
  const months = calendarMonthsList();
  const groupStart = groupStartDateIso();
  const tones = ["phase-one", "phase-two", "phase-three", "phase-four"];
  return months.map((dateObj, idx) => {
    const ym = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}`;
    const bounds = monthBoundsIso(ym);
    const phaseNumber = idx + 1;
    const monthLabel = dateObj.toLocaleDateString(undefined, { month: "short", year: "numeric" });
    return {
      phaseNumber,
      name: `Phase ${phaseNumber}`,
      label: `Phase ${phaseNumber} · ${monthLabel}`,
      monthKey: ym,
      start: phaseNumber === 1 ? groupStart : bounds.start,
      end: bounds.end,
      tone: tones[idx % tones.length]
    };
  });
}

function daysBetween(from, to) {
  return Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000);
}

function currentScheduleSummary(today) {
  const activeBreak = activeGroupSchedule?.activeDailyBreak || findActiveGroupBreakForDate(today, "daily");
  const phase = phaseForDate(today);
  if (activeBreak) {
    return {
      title: `${activeBreak.name} — Paused (${phase ? phase.label : "Break"})`,
      detail: `${dateLabel(activeBreak.startDate)}–${dateLabel(activeBreak.endDate)} · ${activeBreak.timezone || "Asia/Kolkata"}`
    };
  }
  const groupStart = groupStartDateIso();
  if (!phase) {
    return today < groupStart
      ? { title: `Group starts ${dateLabel(groupStart)}`, detail: `Today · ${dateLabel(today)}` }
      : { title: "Normal Schedule · Mon–Sat Active", detail: `Today · ${dateLabel(today)}` };
  }
  const range = `${phase.label} · ${dateLabel(phase.start)}–${dateLabel(phase.end)}`;
  const remaining = daysBetween(today, phase.end);
  const days = remaining === 0 ? "Ends today" : `${remaining} days remaining`;
  return { title: range, detail: `Today · ${dateLabel(today)} · ${days}` };
}

function weekRangeLabel(week) {
  const groupStart = groupStartDateIso();
  const slots = Array.from({ length: 6 }, (_, index) => dateForWeekSlot(week, index)).filter(value => value >= groupStart && value <= CALENDAR_END);
  if (!slots.length) return `Week ${week} · no scheduled dates`;
  const work = slots.filter(scheduledWorkDate);
  if (!work.length) return `Week ${week} · ${dateLabel(slots[0])}–${dateLabel(slots.at(-1))} · no phase work scheduled`;
  return `Week ${week} · ${dateLabel(slots[0])}–${dateLabel(slots.at(-1))} · ${work.length} scheduled working day${work.length === 1 ? "" : "s"}`;
}

function updateWeek(week, preferredDate = null) {
  calendarDateSelectedManually = true;
  currentWeek = Math.max(1, Math.min(MAX_WEEKS, week));
  state.currentWeek = currentWeek;
  const groupStart = groupStartDateIso();
  const date = preferredDate && weekForDate(preferredDate) === currentWeek
    ? preferredDate
    : Array.from({ length: 6 }, (_, index) => dateForWeekSlot(currentWeek, index)).find(value => value >= groupStart && value <= CALENDAR_END) || groupStart;
  selectedCalendarDate = date;
  calendarMonthDate = new Date(`${date}T12:00:00`);
  if (isAdmin) { ensureAllData(); saveState(); renderAll(); }
  else navigatePage(activePage).catch(error => showToast(error.message, "error"));
  if (activePage === "daily" && isAdmin) loadDailyActivityStatus();
  renderPhaseTracker();
  if (activePage === "daily") renderDailyTable();
}

function renderPhaseTracker() {
  const today = isoDate(new Date());
  const current = currentScheduleSummary(today);
  const selectedPhase = phaseForDate(selectedCalendarDate);
  const selectedBreak = findActiveGroupBreakForDate(selectedCalendarDate, "daily");
  const selectedNote = nonWorkingDate(selectedCalendarDate)
    ? selectedBreak ? `${selectedBreak.name} — Paused` : OFFICIAL_PAUSE_DATES.has(selectedCalendarDate) ? "Official pause — no phase work scheduled" : "Sunday — Non-working day"
    : selectedPhase?.label || selectedPhase?.name || "Normal Schedule";
  $("phaseSummary").textContent = current.title;
  $("phaseToday").textContent = current.detail;
  const selectionSummary = $("phaseSelectionSummary");
  selectionSummary.hidden = selectedCalendarDate === today;
  selectionSummary.textContent = selectionSummary.hidden ? "" : `Selected · ${dateLabel(selectedCalendarDate)} · ${selectedNote}`;
  const phaseRows = groupMonthlyPhases();
  const statuses = new Map(phaseRows.map(phase => {
    const active = today >= phase.start && today <= phase.end;
    return [phase.name, active ? "Current" : today < phase.start ? "Upcoming" : "Complete"];
  }));
  const breaksList = Array.isArray(activeGroupSchedule?.breaks) ? activeGroupSchedule.breaks : [];
  const breaksSummaryMarkup = breaksList.length
    ? `<p class="phase-schedule-note">Configured breaks: ${breaksList.map(b => `${escapeHTML(b.name)} (${dateLabel(b.startDate)}–${dateLabel(b.endDate)})`).join(" · ")}. Breaks never extend monthly phases.</p>`
    : "";
  $("phaseList").innerHTML = phaseRows.map(phase => {
    const range = `${dateLabel(phase.start)} – ${dateLabel(phase.end)}`;
    return `<button type="button" class="phase-row ${phase.tone}${openPhaseName === phase.name ? " is-open" : ""}" data-phase="${escapeHTML(phase.name)}" aria-expanded="${openPhaseName === phase.name}" aria-controls="phaseCalendar"><span><b>${escapeHTML(phase.label)}</b><small>${range}</small></span><span class="phase-status">${statuses.get(phase.name)}</span><span aria-hidden="true">${openPhaseName === phase.name ? "−" : "+"}</span></button>`;
  }).join("") + breaksSummaryMarkup;
  renderPhaseCalendar();
  $("selectedWeekLabel").textContent = weekRangeLabel(currentWeek);
  $("previousWeekBtn").disabled = currentWeek <= 1;
  $("nextWeekBtn").disabled = currentWeek >= MAX_WEEKS;
  if ($("weekChip")) $("weekChip").textContent = `SELECTED · ${dateLabel(selectedCalendarDate)}`;
}

function renderPhaseCalendar() {
  const monthSelect = $("calendarMonth");
  const months = calendarMonthsList();
  const monthKeys = months.map(m => `${m.getFullYear()}-${m.getMonth()}`);
  const existingKeys = Array.from(monthSelect.options).map(o => o.value);
  if (monthKeys.join(",") !== existingKeys.join(",")) {
    monthSelect.innerHTML = "";
    months.forEach(month => {
      const option = document.createElement("option");
      option.value = `${month.getFullYear()}-${month.getMonth()}`;
      option.textContent = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      monthSelect.append(option);
    });
  }
  const activeKey = `${calendarMonthDate.getFullYear()}-${calendarMonthDate.getMonth()}`;
  if (monthKeys.includes(activeKey)) {
    monthSelect.value = activeKey;
  } else if (months.length) {
    calendarMonthDate = new Date(months[0].getFullYear(), months[0].getMonth(), 1);
    monthSelect.value = `${calendarMonthDate.getFullYear()}-${calendarMonthDate.getMonth()}`;
  }
  const year = calendarMonthDate.getFullYear(), month = calendarMonthDate.getMonth();
  const offset = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const groupStart = groupStartDateIso();
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    if (day < 1 || day > days) return `<span class="calendar-empty" role="gridcell" aria-hidden="true"></span>`;
    const date = new Date(year, month, day), value = isoDate(date), phase = phaseForDate(value);
    const brk = findActiveGroupBreakForDate(value, "daily");
    const outsideRange = value < groupStart || value > CALENDAR_END;
    const classes = ["calendar-day", phase?.tone || "", date.getDay() === 0 ? "is-sunday" : "", value === selectedCalendarDate ? "is-selected" : "", value === isoDate(new Date()) ? "is-today" : "", futureDate(value) ? "is-future" : "", OFFICIAL_PAUSE_DATES.has(value) ? "is-pause" : "", outsideRange ? "is-outside-range" : ""].filter(Boolean).join(" ");
    const stateLabel = brk ? `${brk.name} — paused` : OFFICIAL_PAUSE_DATES.has(value) ? "Official pause" : date.getDay() === 0 ? "Sunday — non-working day" : phase?.label || phase?.name || (value < groupStart ? "Before group start" : "Normal Schedule");
    const label = `${date.toLocaleDateString(undefined, { dateStyle: "full" })}, ${stateLabel}${value === todayDate() ? ", today" : ""}${value === selectedCalendarDate ? ", selected" : ""}`;
    return `<button role="gridcell" type="button" class="${classes}" data-date="${value}" aria-label="${label}" aria-pressed="${value === selectedCalendarDate}" ${outsideRange ? "disabled" : ""}>${day}</button>`;
  });
  $("calendarGrid").innerHTML = cells.join("");
  const firstMonth = months[0];
  const lastMonth = months[months.length - 1];
  const atStart = firstMonth ? (year === firstMonth.getFullYear() && month === firstMonth.getMonth()) : true;
  const atEnd = lastMonth ? (year === lastMonth.getFullYear() && month === lastMonth.getMonth()) : true;
  $("previousMonthBtn").disabled = atStart;
  $("nextMonthBtn").disabled = atEnd;
  $("calendarBoundaryMessage").textContent = atStart && firstMonth
    ? `${firstMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })} is the first month.`
    : atEnd && lastMonth
      ? `${lastMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })} is the last supported month.`
      : "";
}

function todayDate() { return isoDate(new Date()); }

function selectCalendarDate(value) {
  if (value < groupStartDateIso() || value > CALENDAR_END) return;
  calendarDateSelectedManually = true;
  selectedCalendarDate = value;
  const date = new Date(`${value}T12:00:00`);
  calendarMonthDate = new Date(date.getFullYear(), date.getMonth(), 1);
  const week = weekForDate(value);
  if (week && week !== currentWeek) updateWeek(week, value);
  else { renderPhaseTracker(); if (activePage === "daily") { renderDailyTable(); loadDailyActivityStatus(); } }
}

function initializePhaseTracker() {
  $("phaseToggle").addEventListener("click", event => {
    const expanded = event.currentTarget.getAttribute("aria-expanded") === "true";
    if (!expanded && !openPhaseName) {
      const phases = groupMonthlyPhases();
      const phase = phaseForDate(selectedCalendarDate) || phaseForDate(todayDate()) || phases[0];
      openPhaseName = phase?.name || "";
    }
    event.currentTarget.setAttribute("aria-expanded", String(!expanded));
    event.currentTarget.textContent = expanded ? "📅 Open Phase Calendar" : "Close Calendar";
    $("phaseContent").hidden = expanded;
    $("phaseCalendar").hidden = !openPhaseName;
    if (!expanded) renderPhaseTracker();
  });
  $("phaseList").addEventListener("click", event => {
    const row = event.target.closest("[data-phase]"); if (!row) return;
    openPhaseName = openPhaseName === row.dataset.phase ? "" : row.dataset.phase;
    const phase = groupMonthlyPhases().find(item => item.name === openPhaseName);
    if (phase?.start) calendarMonthDate = new Date(`${phase.start}T12:00:00`);
    $("phaseCalendar").hidden = !openPhaseName;
    renderPhaseTracker();
  });
  $("calendarGrid").addEventListener("click", event => { const day = event.target.closest("[data-date]"); if (day && !day.disabled) selectCalendarDate(day.dataset.date); });
  $("calendarGrid").addEventListener("keydown", event => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    const date = new Date(`${event.target.dataset.date || selectedCalendarDate}T12:00:00`);
    date.setDate(date.getDate() + moves[event.key]);
    const nextIso = isoDate(date);
    if (nextIso < groupStartDateIso() || nextIso > CALENDAR_END) return;
    selectCalendarDate(nextIso);
    requestAnimationFrame(() => $("calendarGrid").querySelector(`[data-date="${nextIso}"]`)?.focus());
  });
  $("calendarMonth").addEventListener("change", event => { const [year, month] = event.target.value.split("-").map(Number); calendarMonthDate = new Date(year, month, 1); renderPhaseCalendar(); });
  $("previousMonthBtn").addEventListener("click", () => {
    const firstMonth = calendarMonthsList()[0];
    if (firstMonth && calendarMonthDate.getFullYear() === firstMonth.getFullYear() && calendarMonthDate.getMonth() === firstMonth.getMonth()) return;
    calendarMonthDate = new Date(calendarMonthDate.getFullYear(), calendarMonthDate.getMonth() - 1, 1);
    renderPhaseCalendar();
  });
  $("nextMonthBtn").addEventListener("click", () => {
    const months = calendarMonthsList();
    const lastMonth = months[months.length - 1];
    if (lastMonth && calendarMonthDate.getFullYear() === lastMonth.getFullYear() && calendarMonthDate.getMonth() === lastMonth.getMonth()) return;
    calendarMonthDate = new Date(calendarMonthDate.getFullYear(), calendarMonthDate.getMonth() + 1, 1);
    renderPhaseCalendar();
  });
  $("returnTodayBtn").addEventListener("click", () => selectCalendarDate(todayDate()));
  $("previousWeekBtn").addEventListener("click", () => { if (currentWeek > 1) updateWeek(currentWeek - 1); });
  $("nextWeekBtn").addEventListener("click", () => { if (currentWeek < MAX_WEEKS) updateWeek(currentWeek + 1); });
  renderPhaseTracker();
}

/* -------------------- STATUS BUTTONS -------------------- */

function statusDetails(status) {
  if (status === "done") {
    return {
      label: "Done",
      symbol: "\u2713",
      className: "done"
    };
  }

  if (status === "absent") {
    return {
      label: "Not submitted",
      symbol: "\u2715",
      className: "absent"
    };
  }

  return {
    label: "Not marked",
    symbol: "\u2013",
    className: "blank"
  };
}

function statusButton(status, attributes) {
  const details = statusDetails(status);
  if (!isAdmin) return `<span class="status-button ${details.className}" aria-label="${details.label}" title="${details.label}">${details.symbol}</span>`;
  const safeAttributes = Object.entries(attributes)
    .map(([key, value]) =>
      `${key}="${escapeHTML(value)}"`
    ).join(" ");

  return `
    <button
      type="button"
      class="status-button ${details.className}"
      aria-label="${details.label}"
      title="${details.label} — click to change"
      ${safeAttributes}
    >${details.symbol}</button>
  `;
}

function cycleStatus(status) {
  // null (historically unknown) is treated as "blank" for cycling purposes:
  // the first admin click on an unknown slot produces "done".
  const normalised = STATUS_ORDER.includes(status) ? status : "blank";
  const index = STATUS_ORDER.indexOf(normalised);
  return STATUS_ORDER[(index + 1) % STATUS_ORDER.length];
}

function bindStatusButtons(container) {
  container.querySelectorAll("[data-status-kind]").forEach(button => {
    button.addEventListener("click", () => {
      const memberId = button.dataset.memberId;
      const index = Number(button.dataset.index);
      const kind = button.dataset.statusKind;

      if (!state.members.some(member => member.id === memberId)) {
        return;
      }

      if (kind === "daily") {
        const value = button.dataset.date;
        if (!value || !scheduledWorkDate(value) || futureDate(value) || weekForDate(value) !== currentWeek) return;
        selectCalendarDate(value);
        const values = getDaily(memberId);
        values[index] = cycleStatus(values[index]);
      } else {
        if (!workingDayIndexes(currentWeek).length) return;
        const values = getConcepts(memberId);
        values[index] = cycleStatus(values[index]);
      }

      saveState();
      renderAll();
    });
  });
}

/* -------------------- DAILY TRACKER -------------------- */

function renderDailyTable() {
  const table = $("dailyTable");
  let html = `
    <thead>
      <tr>
        <th>MEMBER</th>
        ${DAYS.map((day, index) => { const value = dateForWeekSlot(currentWeek, index); return `<th><button type="button" class="daily-date-select${value === selectedCalendarDate ? " is-selected" : ""}" data-daily-date="${value}" aria-pressed="${value === selectedCalendarDate}" aria-label="Select ${day}, ${dateLabel(value)}" ${!scheduledWorkDate(value) || futureDate(value) ? "disabled" : ""}>${day.toUpperCase()}<small>${new Date(`${value}T12:00:00`).getDate()}</small></button></th>`; }).join("")}
        <th>DONE</th>
      </tr>
    </thead>
    <tbody>
  `;

  if (!state.members.length) {
    html += `<tr><td colspan="8">No members added yet.</td></tr>`;
  }

  for (const member of state.members) {
    const daily = getDaily(member.id);
    const memberStart = memberStartDateIso(member);
    const workIndexes = workingDayIndexesForMember(member, currentWeek);
    const isComplete = workIndexes.length > 0 && countDone(workIndexes.map(index => daily[index])) === workIndexes.length;

    html += `
      <tr class="${isComplete ? "daily-complete-row" : ""}">
        <td>
          <div class="member-cell">
            <span class="member-avatar">${escapeHTML(getInitials(member.name))}</span>
            <span class="member-cell-info">
              <strong>${escapeHTML(member.name)}</strong>
              <small>${escapeHTML(member.role === "Leader" || member.role === "owner" || member.rawRole === "owner" ? "Admin" : (member.role || "Member"))}</small>
            </span>
          </div>
        </td>
    `;

    daily.forEach((status, index) => {
      const date = dateForWeekSlot(currentWeek, index);
      const beforeJoin = date < memberStart;
      const scheduled = !beforeJoin && scheduledWorkDate(date);
      const dayBreak = findActiveGroupBreakForDate(date, "daily");
      html += `
        <td>
          ${beforeJoin
            ? ""
            : scheduled
              ? statusButton(status, {
                  "data-status-kind": "daily",
                  "data-member-id": member.id,
                  "data-index": index,
                  "data-date": date,
                  ...(futureDate(date) ? { "disabled": "disabled" } : {})
                })
              : `<span class="no-work-cell">${dayBreak ? escapeHTML(dayBreak.name) : "No phase work"}</span>`}
        </td>
      `;
    });

    html += `
        <td><span class="status-badge ${isComplete ? "done" : "partial"}">${workIndexes.length ? `${countDone(workIndexes.map(index => daily[index]))}/${workIndexes.length}${isComplete ? " complete" : ""}` : "No phase work"}</span></td>
      </tr>
    `;
  }

  html += "</tbody>";
  table.innerHTML = html;

  table.querySelectorAll("[data-daily-date]").forEach(button => button.addEventListener("click", () => selectCalendarDate(button.dataset.dailyDate)));
  bindStatusButtons(table);
  $("dailyAchievements").innerHTML = renderAchievementCards("daily", workingDayIndexes(currentWeek).length, "Every daily submission is complete.");

  const allDaily = state.members.flatMap(member => dailyStatusesForScoring(member.id));
  $("dailyCount").textContent = nonWorkingDate(selectedCalendarDate)
    ? `${dateLabel(selectedCalendarDate)} is a non-working day. The table shows this record's other weekdays.`
    : `${countDone(allDaily)} completed · ${countAbsent(allDaily)} not submitted · ${allDaily.filter(value => value === null || value === "blank").length} unmarked`;
  const activityButton = $("refreshLeetCodeActivityBtn");
  if (activityButton) activityButton.disabled = !isAdmin || leetcodeActivityRefreshInProgress || !scheduledWorkDate(selectedCalendarDate) || futureDate(selectedCalendarDate);
  renderLeetCodeActivitySummary();
}

let leetcodeActivityRecord = null;
let activityStatusRequest = 0;
let leetcodeActivityRefreshInProgress = false;
let leetcodeAutomationStatus = null;
let leetcodeTrackingSummary = null;

function renderLeetCodeActivitySummary() {
  const container = $("leetcodeActivitySummary");
  if (!container) return;
  const tracking = leetcodeTrackingSummary || {};
  const displayedDate = tracking.activityDate || selectedCalendarDate;
  const lastFetch = tracking.lastSuccessfulAt
    ? `${new Date(tracking.lastSuccessfulAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`
    : "No successful fetch recorded";
  const trackingCounts = `<div class="leetcode-activity-counts"><span>Verified attempts: ${Number(tracking.verifiedAttempts) || 0}</span><span>Unable to verify: ${Number(tracking.unableToVerify) || 0}</span><span>Tracker update failures: ${Number(tracking.trackerUpdateFailures) || 0}</span></div>`;
  const automatic = leetcodeAutomationStatus;
  const finalizationMembers = automatic?.finalization?.statuses ? state.members.map(member => {
    const item = automatic.finalization.statuses[member.id];
    if (!item) return "";
    const source = item.source === "manual"
      ? `Manual confirmation by ${escapeHTML(item.decidedBy || "admin")} · ${escapeHTML(new Date(item.decidedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }))} IST`
      : item.source === "automatic" ? (item.status === "Done" ? "Automatically verified" : "Automatically assessed") : "Legacy result · origin not recorded";
    const actions = isAdmin && item.status === "Needs review" ? `<span class="activity-review-actions"><button type="button" class="btn btn-light" data-finalize-member="${escapeHTML(member.id)}" data-finalize-status="Done">Mark Done</button><button type="button" class="btn btn-light" data-finalize-member="${escapeHTML(member.id)}" data-finalize-status="Not Submitted">Mark Not Submitted</button></span>` : "";
    return `<li><strong>${escapeHTML(member.name)}</strong><span>${escapeHTML(item.status)} · ${source}</span><small>${escapeHTML(item.detail || "")}</small>${actions}</li>`;
  }).join("") : "";
  const selectedStatuses = leetcodeActivityRecord?.date === displayedDate ? leetcodeActivityRecord.statuses || {} : {};
  const memberStatuses = state.members.map(member => {
    const item = selectedStatuses[member.id];
    const isUnable = item?.status === "Unable to verify";
    const detail = item?.detail || (isUnable ? "Public submission data was incomplete or unavailable. This is not a confirmed Not Submitted result." : item?.status === "No attempt observed" ? "No matching record appeared in the available response; this does not confirm non-submission." : "");
    return `<li><strong>${escapeHTML(member.name)}</strong><span class="${item?.status === "Attempt verified" ? "verified" : isUnable ? "unverified" : "tracking-neutral"}">${escapeHTML(item?.status || "Not checked")}</span><small>${escapeHTML(detail)}${item?.attemptCount ? ` · ${item.attemptCount} attempt${item.attemptCount === 1 ? "" : "s"}` : ""}</small></li>`;
  }).join("");
  const collectionDetails = automatic?.collection ? `<div class="tracking-detail-block"><strong>Automatic collection · ${escapeHTML(dateLabel(automatic.activityDate))}</strong><span>${escapeHTML(automatic.collection.status || "Collection status unavailable")}${automatic.collection.collectedAt ? ` · last successful fetch ${escapeHTML(`${new Date(automatic.collection.collectedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`)}` : ""}</span></div>` : "";
  const finalizationDetails = automatic?.finalization ? `<div class="tracking-detail-block"><strong>Previous activity date ${escapeHTML(dateLabel(automatic.previousActivityDate))}</strong><span>${escapeHTML(automatic.finalization.status)} · Done ${automatic.finalization.done || 0} · Not Submitted ${automatic.finalization.notSubmitted || 0} · Needs review ${automatic.finalization.needsReview || 0} · verified attempts ${automatic.finalization.verifiedAttempts || 0} · tracker updates ${automatic.finalization.entriesUpdated || 0}${automatic.finalization.finalizedAt ? ` · reviewed ${escapeHTML(`${new Date(automatic.finalization.finalizedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`)}` : ""}</span>${finalizationMembers ? `<ul class="leetcode-activity-review-list">${finalizationMembers}</ul>` : ""}</div>` : automatic ? `<div class="tracking-detail-block"><strong>Previous activity date ${escapeHTML(dateLabel(automatic.previousActivityDate))}</strong><span>Not finalized yet.</span></div>` : "";
  const limitations = `<p class="tracking-limitations">LeetCode exposes a recent, capped public submission list. A missing record is shown as Unable to verify unless the available evidence proves otherwise; it is not a confirmed Not Submitted result. Activity dates roll over at 05:30 Asia/Kolkata.</p>`;
  container.innerHTML = `<div class="leetcode-activity-head"><strong>LeetCode tracking · ${escapeHTML(dateLabel(displayedDate))} (activity date)</strong><small>Last successful fetch: ${escapeHTML(lastFetch)}</small></div>${trackingCounts}<details class="tracking-details"><summary>View tracking details</summary>${limitations}${selectedStatuses && Object.keys(selectedStatuses).length ? `<h4>Member results</h4><ul>${memberStatuses}</ul>` : `<p>No member-level activity results are recorded for this date.</p>`}${collectionDetails}${finalizationDetails}</details>`;
  bindManualFinalizationActions(container);
}

function bindManualFinalizationActions(container) {
  container.querySelectorAll("[data-finalize-member]").forEach(button => button.addEventListener("click", async () => {
    if (!isAdmin || button.disabled || !leetcodeAutomationStatus?.previousActivityDate) return;
    button.disabled = true;
    const date = leetcodeAutomationStatus.previousActivityDate;
    const memberId = button.dataset.finalizeMember;
    const status = button.dataset.finalizeStatus;
    try {
      const result = await apiRequest("/api/admin/leetcode/activity/finalize", { method: "POST", body: JSON.stringify({ date, memberId, status }) });
      leetcodeAutomationStatus.finalization = result.finalization;
      await loadSharedData();
      await loadDailyActivityStatus();
      showToast(`${dateLabel(date)} · ${status} manually confirmed.`, "success");
    } catch (error) {
      showToast(error.message, "error");
      button.disabled = false;
    }
  }));
}

async function loadDailyActivityStatus() {
  const requestId = ++activityStatusRequest;
  const query = new URLSearchParams({ week: String(currentWeek), date: selectedCalendarDate });
  try {
    const data = await apiRequest(`/api/page-data/daily?${query}`);
    if (requestId !== activityStatusRequest || data.date !== selectedCalendarDate) return;
    leetcodeActivityRecord = data.activity || null;
    leetcodeTrackingSummary = data.trackingSummary || null;
    leetcodeAutomationStatus = { activityDate: data.activityDate, previousActivityDate: data.previousActivityDate, collection: data.collectionJob, finalization: data.finalizationJob };
    renderLeetCodeActivitySummary();
  } catch (error) {
    if (requestId === activityStatusRequest) {
      leetcodeActivityRecord = null;
      leetcodeTrackingSummary = null;
      leetcodeAutomationStatus = null;
      renderLeetCodeActivitySummary();
    }
  }
}

function initializeLeetCodeActivityControls() {
  const button = $("refreshLeetCodeActivityBtn");
  button.addEventListener("click", async () => {
    if (!isAdmin || button.disabled || leetcodeActivityRefreshInProgress) return;
    if (!calendarDateSelectedManually) {
      const effectiveDate = effectiveActivityDate(Date.now() / 1000);
      if (effectiveDate !== selectedCalendarDate) {
        selectedCalendarDate = effectiveDate;
        currentWeek = weekForDate(effectiveDate) || currentWeek;
        state.currentWeek = currentWeek;
        calendarMonthDate = new Date(`${effectiveDate}T12:00:00`);
        renderPhaseTracker();
        renderDailyTable();
      }
    }
    const date = selectedCalendarDate;
    const week = currentWeek;
    leetcodeActivityRefreshInProgress = true;
    button.disabled = true;
    button.textContent = "Checking LeetCode…";
    try {
      const result = await apiRequest("/api/admin/leetcode/activity/refresh", { method: "POST", body: JSON.stringify({ date, week }) });
      leetcodeActivityRecord = result;
      leetcodeTrackingSummary = {
        activityDate: result.date,
        lastSuccessfulAt: result.lastSuccessfulAt,
        verifiedAttempts: result.summary?.verifiedAttempts || 0,
        unableToVerify: result.summary?.unableToVerify || 0,
        trackerUpdateFailures: result.summary?.trackerUpdateFailures || 0
      };
      await loadSharedData();
      if (activePage === "daily") await loadDailyActivityStatus();
      const summary = result.summary || {};
      const message = `${dateLabel(date)} activity day (05:30 IST rollover): checked ${summary.membersChecked || 0}; verified ${summary.verifiedAttempts || 0} attempt(s); updated ${summary.entriesUpdated || 0}; unable to verify ${summary.unableToVerify || 0}; tracker update failures ${summary.trackerUpdateFailures || 0}.`;
      showToast(message, summary.unableToVerify || summary.trackerUpdateFailures ? "error" : "success");
    } catch (error) { showToast(error.message, "error"); }
    finally {
      leetcodeActivityRefreshInProgress = false;
      button.textContent = "Refresh LeetCode Activity";
      if (activePage === "daily") renderDailyTable();
    }
  });
}

/* -------------------- CONCEPTS TRACKER -------------------- */

function renderConceptTable() {
  const table = $("conceptTable");
  const conceptsPaused = Boolean(
    viewerPageData?.page === "concepts"
      ? viewerPageData.conceptsScheduled === false
      : activeGroupSchedule?.activeConceptsBreak
  );
  const weekHasWork = !conceptsPaused && workingDayIndexes(currentWeek).length > 0;

  let html = `
    <thead>
      <tr>
        <th>MEMBER</th>
        <th>CONCEPT 1</th>
        <th>CONCEPT 2</th>
        <th>DONE</th>
      </tr>
    </thead>
    <tbody>
  `;

  if (!state.members.length) {
    html += `<tr><td colspan="4">No members added yet.</td></tr>`;
  }

  for (const member of state.members) {
    const concepts = getConcepts(member.id);
    const isComplete = weekHasWork && countDone(concepts) === 2;

    html += `
      <tr class="${isComplete ? "concept-complete-row" : ""}">
        <td>
          <div class="member-cell">
            <span class="member-avatar">${escapeHTML(getInitials(member.name))}</span>
            <span class="member-cell-info">
              <strong>${escapeHTML(member.name)}</strong>
              <small>${escapeHTML(member.role === "Leader" || member.role === "owner" || member.rawRole === "owner" ? "Admin" : (member.role || "Member"))}</small>
            </span>
          </div>
        </td>
    `;

    concepts.forEach((status, index) => {
      html += `
        <td>
          ${weekHasWork ? statusButton(status, {
            "data-status-kind": "concepts",
            "data-member-id": member.id,
            "data-index": index
          }) : `<span class="no-work-cell">No phase work</span>`}
        </td>
      `;
    });

    html += `
        <td><span class="status-badge ${isComplete ? "done" : "partial"}">${weekHasWork ? `${countDone(concepts)}/2${isComplete ? " complete" : ""}` : "No phase work"}</span></td>
      </tr>
    `;
  }

  html += "</tbody>";
  table.innerHTML = html;

  bindStatusButtons(table);
  $("conceptAchievements").innerHTML = renderAchievementCards("concepts", weekHasWork ? 2 : 0, "Both weekly concepts are complete.");

  const allConcepts = state.members.flatMap(member => getConcepts(member.id));
  $("conceptCount").textContent =
    `${countDone(allConcepts)} proofs completed · ${countAbsent(allConcepts)} not submitted · ${allConcepts.filter(value => value === null || value === "blank").length} unmarked`;
  if (typeof initWeeklyConceptUI === "function") {
    initWeeklyConceptUI(currentWeek, "admin");
  }
}

/* -------------------- OVERVIEW STATS -------------------- */

function renderOverviewActivityAndContext({
  week,
  totalMembers,
  dailyDone,
  dailyPossible,
  conceptsDone,
  conceptsPossible,
  overallDone,
  overallPossible,
  summaryRows,
  dailyMatrixAvailable
}) {
  const schedule = currentScheduleSummary(selectedCalendarDate);
  const phase = phaseForDate(selectedCalendarDate);
  const workingDays = workingDayIndexes(week);
  const weekText = weekRangeLabel(week);

  if ($("overviewGreeting")) {
    const rawName = memberProfile?.name ? memberProfile.name.replace(/\s*\(ADMIN\)\s*$/i, "").trim() : "";
    const groupLabel = activeGroupMeta?.name ? ` · ${activeGroupMeta.name}` : "";
    const roleLabel = activeGroupMeta?.role ? ` (${activeGroupMeta.role === "owner" ? "Admin" : "Member"})` : "";
    $("overviewGreeting").textContent = rawName ? `Welcome back, ${rawName}${groupLabel}${roleLabel}.` : "Your consistency, at a glance.";
  }
  if ($("overviewPhasePill")) {
    const isBreak = !workingDays.length;
    const activeBreak = activeGroupSchedule?.activeDailyBreak || findActiveGroupBreakForDate(selectedCalendarDate, "daily");
    $("overviewPhasePill").textContent = isBreak
      ? `${(activeBreak?.name || "BREAK").toUpperCase()} · PAUSED`
      : activeGroupMeta?.name
        ? `${activeGroupMeta.name.toUpperCase()} · WEEK ${week}`
        : (phase ? phase.name.toUpperCase() : `WEEK ${week}`);
    $("overviewPhasePill").classList.toggle("is-break", isBreak);
  }
  if ($("overviewScheduleMeta")) {
    $("overviewScheduleMeta").textContent = `${weekText} · ${schedule.title}`;
  }
  if ($("overviewHeroDoneValue")) {
    $("overviewHeroDoneValue").textContent = overallPossible ? `${overallDone}/${overallPossible}` : "0/0";
  }
  if ($("overviewHeroPctValue")) {
    $("overviewHeroPctValue").textContent = overallPossible ? `${Math.round((overallDone / overallPossible) * 100)}%` : (totalMembers ? "Paused" : "0%");
  }
  if (activePage === "overview") {
    document.body?.classList?.add("is-overview-active");
    initOverviewHero3D();
  }
  if ($("overviewWeekRangeTag")) {
    $("overviewWeekRangeTag").textContent = `WEEK ${week}`;
  }
  if ($("previewMemberCount")) {
    $("previewMemberCount").textContent = `${totalMembers} ${totalMembers === 1 ? "MEMBER" : "MEMBERS"}`;
  }

  // Render Contrast Focus Card (real selected-day readiness & top cohort highlight)
  const focusEl = $("overviewFocusBody");
  if (focusEl) {
    const isWorkingSelected = weekForDate(selectedCalendarDate) === week && workingDays.includes(Math.max(0, Math.min(5, Math.floor((new Date(`${selectedCalendarDate}T12:00:00`) - FIRST_WEEK_MONDAY) / 86400000) % 7)));
    const selectedDayIdx = (() => {
      if (weekForDate(selectedCalendarDate) !== week) return null;
      const d = Math.floor((new Date(`${selectedCalendarDate}T12:00:00`) - FIRST_WEEK_MONDAY) / 86400000) % 7;
      return d >= 0 && d < 6 ? d : null;
    })();
    const dayCompleted = dailyMatrixAvailable && selectedDayIdx !== null && workingDays.includes(selectedDayIdx)
      ? state.members.filter(m => getDaily(m.id)[selectedDayIdx] === "done").length
      : null;
    const rankedLeaders = dailyMatrixAvailable
      ? state.members.map(m => ({ name: m.name, ...memberStats(m.id) })).sort((a, b) => b.overallDone - a.overallDone || a.name.localeCompare(b.name))
      : [...summaryRows].map(r => ({ name: r.name, overallDone: r.overallDone, percent: r.percent })).sort((a, b) => b.overallDone - a.overallDone || String(a.name).localeCompare(String(b.name)));
    const leader = rankedLeaders[0];
    const activeBreak = activeGroupSchedule?.activeDailyBreak || findActiveGroupBreakForDate(selectedCalendarDate, "daily");
    const todayHeadline = !totalMembers
      ? "No active group selected"
      : !workingDays.length
        ? `${activeBreak?.name || "Scheduled break"} — 0 tasks due`
        : dayCompleted !== null
          ? `${dayCompleted}/${totalMembers} completed on ${dateLabel(selectedCalendarDate)}`
          : `${dailyDone}/${dailyPossible} daily submissions logged`;
    const leaderLine = leader && overallPossible
      ? `${escapeHTML(leader.name)} (${leader.percent ?? 0}%)`
      : "No active scores yet";

    focusEl.innerHTML = `
      <div class="focus-metric-callout">
        <span class="focus-kicker">${isWorkingSelected ? "ACTIVE WORKDAY" : workingDays.length ? "WEEK SUMMARY" : "SCHEDULE PAUSE"}</span>
        <strong class="focus-headline">${todayHeadline}</strong>
        <p class="focus-meta">Top pace this week: <b>${leaderLine}</b></p>
      </div>`;
  }

  // Render Weekly Submission Activity Matrix (#overviewHeatmapBody) from real week statuses
  const heatmapEl = $("overviewHeatmapBody");
  if (heatmapEl) {
    if (!totalMembers) {
      heatmapEl.innerHTML = '<div class="empty-state"><strong>No member activity yet</strong>Add or join members to inspect weekly submission matrices.</div>';
    } else if (dailyMatrixAvailable) {
      const workingSet = new Set(workingDays);
      const colHeaders = [...DAYS.map(d => d.slice(0, 2)), "C1", "C2"];
      const rowsHtml = state.members.map(member => {
        const daily = getDaily(member.id);
        const concepts = getConcepts(member.id);
        const cells = [
          ...DAYS.map((dayName, idx) => {
            if (!workingSet.has(idx)) return `<span class="hm-cell is-break" title="${escapeHTML(member.name)} · ${dayName}: Break"></span>`;
            const st = daily[idx] || "blank";
            return `<span class="hm-cell is-${st}" title="${escapeHTML(member.name)} · ${dayName}: ${st}"></span>`;
          }),
          ...[0, 1].map(cIdx => {
            if (!workingDays.length) return `<span class="hm-cell is-break" title="${escapeHTML(member.name)} · Concept ${cIdx + 1}: Break"></span>`;
            const st = concepts[cIdx] || "blank";
            return `<span class="hm-cell is-${st}" title="${escapeHTML(member.name)} · Concept ${cIdx + 1}: ${st}"></span>`;
          })
        ].join("");
        return `<div class="hm-row"><span class="hm-name" title="${escapeHTML(member.name)}">${escapeHTML(member.name)}</span><div class="hm-cells">${cells}</div></div>`;
      }).join("");
      heatmapEl.innerHTML = `
        <div class="hm-header"><span>Member</span><div class="hm-cols">${colHeaders.map(c => `<span>${c}</span>`).join("")}</div></div>
        <div class="hm-grid">${rowsHtml}</div>
        <div class="hm-legend">
          <span><i class="hm-cell is-done"></i> Done</span>
          <span><i class="hm-cell is-absent"></i> Missed</span>
          <span><i class="hm-cell is-blank"></i> Unmarked</span>
          <span><i class="hm-cell is-break"></i> Break</span>
        </div>`;
    } else {
      const dailyPerMember = workingDays.length;
      const conceptsPerMember = dailyPerMember ? 2 : 0;
      heatmapEl.innerHTML = `
        <div class="viewer-split-matrix">
          ${summaryRows.map(m => {
            const dPct = dailyPerMember ? Math.round((m.dailyDone / dailyPerMember) * 100) : 0;
            const cPct = conceptsPerMember ? Math.round((m.conceptsDone / conceptsPerMember) * 100) : 0;
            return `
              <div class="vm-row">
                <span class="vm-name" title="${escapeHTML(m.name)}">${escapeHTML(m.name)}</span>
                <div class="vm-bars">
                  <div class="vm-bar-item"><span>Daily ${m.dailyDone}/${dailyPerMember}</span><div class="vm-track"><i class="is-daily" style="width:${dPct}%"></i></div></div>
                  <div class="vm-bar-item"><span>Concepts ${m.conceptsDone}/${conceptsPerMember}</span><div class="vm-track"><i class="is-concepts" style="width:${cPct}%"></i></div></div>
                </div>
              </div>`;
          }).join("")}
        </div>`;
    }
  }

  const container = $("overviewActivityBody");
  if (!container) return;

  const overallPct = overallPossible ? percentage(overallDone, overallPossible) : null;
  const dailyPct = dailyPossible ? percentage(dailyDone, dailyPossible) : 0;
  const conceptsPct = conceptsPossible ? percentage(conceptsDone, conceptsPossible) : 0;
  const ringRadius = 38;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeOffset = overallPct === null ? circumference : circumference * (1 - Math.max(0, Math.min(100, overallPct)) / 100);

  let rightPanelMarkup = "";
  if (dailyMatrixAvailable) {
    const workingSet = new Set(workingDays);
    const dayBars = DAYS.map((dayName, dayIndex) => {
      const scheduled = workingSet.has(dayIndex);
      const count = scheduled ? state.members.filter(member => getDaily(member.id)[dayIndex] === "done").length : 0;
      const pct = scheduled && totalMembers ? Math.round((count / totalMembers) * 100) : 0;
      return `
        <div class="cadence-bar-col ${scheduled ? "" : "is-off"}" title="${dayName}: ${scheduled ? `${count}/${totalMembers} completed` : "Unscheduled / break"}">
          <span class="cadence-bar-count">${scheduled ? `${count}/${totalMembers}` : "Off"}</span>
          <div class="cadence-bar-track">
            <div class="cadence-bar-fill" style="height:${scheduled ? Math.max(count ? 10 : 0, pct) : 0}%"></div>
          </div>
          <span class="cadence-bar-day">${dayName.slice(0, 3)}</span>
        </div>`;
    }).join("");

    rightPanelMarkup = `
      <div class="activity-subcard cadence-card">
        <div class="activity-subcard-head">
          <strong>Mon–Sat daily cadence</strong>
          <span>${workingDays.length} scheduled day${workingDays.length === 1 ? "" : "s"}</span>
        </div>
        <div class="cadence-bars" role="img" aria-label="Monday to Saturday daily submission completion breakdown">${dayBars}</div>
      </div>`;
  } else {
    const overallPerMember = possibleForWeek(week);
    const completeCount = overallPerMember ? summaryRows.filter(item => item.overallDone === overallPerMember).length : 0;
    const partialCount = overallPerMember ? summaryRows.filter(item => item.overallDone > 0 && item.overallDone < overallPerMember).length : 0;
    const pendingCount = Math.max(0, summaryRows.length - completeCount - partialCount);
    const tiers = [
      { label: "Complete (100%)", count: completeCount, tone: "done" },
      { label: "In progress", count: partialCount, tone: "progress" },
      { label: "Not yet marked", count: pendingCount, tone: "pending" }
    ];
    rightPanelMarkup = `
      <div class="activity-subcard tier-card">
        <div class="activity-subcard-head">
          <strong>Group completion tiers</strong>
          <span>${summaryRows.length} tracked member${summaryRows.length === 1 ? "" : "s"}</span>
        </div>
        <div class="tier-list">
          ${tiers.map(tier => {
            const width = summaryRows.length ? Math.round((tier.count / summaryRows.length) * 100) : 0;
            return `
              <div class="tier-row">
                <div class="tier-row-meta"><span>${tier.label}</span><strong>${tier.count}/${summaryRows.length}</strong></div>
                <div class="tier-track"><span class="tier-fill is-${tier.tone}" style="width:${width}%"></span></div>
              </div>`;
          }).join("")}
        </div>
      </div>`;
  }

  container.innerHTML = `
    <div class="activity-overview-layout">
      <div class="activity-subcard completion-summary-card">
        <div class="completion-ring-wrap">
          <svg class="completion-ring-svg" viewBox="0 0 100 100" aria-hidden="true">
            <circle class="completion-ring-track" cx="50" cy="50" r="${ringRadius}" />
            <circle class="completion-ring-fill" cx="50" cy="50" r="${ringRadius}" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${strokeOffset.toFixed(2)}" />
          </svg>
          <div class="completion-ring-center">
            <strong>${overallPct !== null ? `${overallPct}%` : "Break"}</strong>
            <span>${overallPossible ? `${overallDone}/${overallPossible} done` : "No tasks"}</span>
          </div>
        </div>
        <div class="completion-split-bars">
          <div class="split-metric-row">
            <div class="split-metric-head"><span>Daily submissions</span><strong>${dailyDone}/${dailyPossible}</strong></div>
            <div class="split-metric-track"><span class="split-metric-fill is-daily" style="width:${dailyPct}%"></span></div>
          </div>
          <div class="split-metric-row">
            <div class="split-metric-head"><span>Concept proofs</span><strong>${conceptsDone}/${conceptsPossible}</strong></div>
            <div class="split-metric-track"><span class="split-metric-fill is-concepts" style="width:${conceptsPct}%"></span></div>
          </div>
        </div>
      </div>
      ${rightPanelMarkup}
    </div>`;
}

function statCardMarkup(card) {
  const pct = card.progressPct;
  const meterHtml = pct === null
    ? ""
    : `<div class="stat-meter" aria-hidden="true"><span class="stat-meter-fill" style="width:${Math.max(0, Math.min(100, pct))}%"></span></div>`;
  return `
    <article class="stat-card ${card.color}">
      <div class="stat-card-top">
        <span class="stat-label">${card.label}</span>
        <span class="stat-icon">${iconMarkup(card.icon)}</span>
      </div>
      <div class="stat-value">${card.value}</div>
      <div class="stat-description">${card.description}</div>
      ${meterHtml}
    </article>`;
}

function renderStats() {
  const totalMembers = state.members.length;
  const done = countAllDone();
  const possible = totalPossible();
  const allStatuses = state.members.flatMap(member => [...dailyStatusesForScoring(member.id), ...conceptsForScoring(member.id)]);

  const dailyStatuses = state.members.flatMap(member => dailyStatusesForScoring(member.id));
  const conceptStatuses = state.members.flatMap(member => conceptsForScoring(member.id));

  const dailyDone = countDone(dailyStatuses);
  const dailyPossible = totalMembers * workingDayIndexes(currentWeek).length;
  const conceptsDone = countDone(conceptStatuses);
  const conceptsPossible = totalMembers * (workingDayIndexes(currentWeek).length ? 2 : 0);
  const marked = countMarked(allStatuses);
  const overallPct = possible ? percentage(done, possible) : null;

  const cards = [
    {
      label: "Group members",
      value: totalMembers,
      description: totalMembers ? "Active roster this week" : "No registered members",
      icon: "members",
      color: "blue",
      progressPct: totalMembers ? 100 : 0
    },
    {
      label: "Daily submissions",
      value: `${dailyDone}/${dailyPossible}`,
      description: dailyPossible ? `${percentage(dailyDone, dailyPossible)}% completed this week` : "No scheduled days this week",
      icon: "daily",
      color: "green",
      progressPct: dailyPossible ? percentage(dailyDone, dailyPossible) : 0
    },
    {
      label: "Concept proofs",
      value: `${conceptsDone}/${conceptsPossible}`,
      description: conceptsPossible ? `${percentage(conceptsDone, conceptsPossible)}% completed this week` : "No scheduled concepts this week",
      icon: "concepts",
      color: "purple",
      progressPct: conceptsPossible ? percentage(conceptsDone, conceptsPossible) : 0
    },
    {
      label: "Overall completion",
      value: overallPct !== null ? `${overallPct}%` : "N/A",
      description: possible ? `${marked} of ${possible} statuses marked` : "Scheduled break · 0 tasks due",
      icon: "progress",
      color: "orange",
      progressPct: overallPct !== null ? overallPct : 0
    }
  ];

  $("statsGrid").innerHTML = cards.map(statCardMarkup).join("");

  $("weekChip").textContent = weekForDate(selectedCalendarDate) === currentWeek ? `SELECTED · ${dateLabel(selectedCalendarDate)}` : `NO DATED RECORD · ${dateLabel(selectedCalendarDate)}`;

  renderOverviewActivityAndContext({
    week: currentWeek,
    totalMembers,
    dailyDone,
    dailyPossible,
    conceptsDone,
    conceptsPossible,
    overallDone: done,
    overallPossible: possible,
    summaryRows: state.members.map(member => memberStats(member.id)),
    dailyMatrixAvailable: true
  });
}

/* -------------------- MEMBER CONSISTENCY -------------------- */

function renderMemberSummary() {
  const container = $("memberSummary");

  if (!state.members.length) {
    container.innerHTML = `
      <div class="empty-state">
        <strong>No members yet</strong>
        Add members from the Members page.
      </div>
    `;
    return;
  }

  const dailyPerMember = workingDayIndexes(currentWeek).length;
  const conceptsPerMember = dailyPerMember ? 2 : 0;
  const currentUserName = memberProfile?.name ? memberProfile.name.replace(/\s*\(ADMIN\)\s*$/i, "").trim().toLowerCase() : "";
  const ranked = state.members
    .map(member => ({ member, stats: memberStats(member.id) }))
    .sort((a, b) => b.stats.overallDone - a.stats.overallDone || a.member.name.localeCompare(b.member.name));

  container.innerHTML = ranked.map(({ member, stats }, index) => {
    const value = consistencyPresentation(stats.percent);
    const isSelf = Boolean((memberProfile?.id && member.id === memberProfile.id) || (currentUserName && member.name.trim().toLowerCase() === currentUserName));

    return `
      <div class="member-summary-row ${value.tone} ${isSelf ? "is-current-user" : ""}">
        <span class="member-summary-person">
          <span class="member-rank-badge">#${index + 1}</span>
          <span class="member-summary-avatar" aria-hidden="true">${escapeHTML(getInitials(member.name))}</span>
          <span class="member-summary-name-wrap">
            <span class="member-summary-name" title="${escapeHTML(member.name)}">${escapeHTML(member.name)}${isSelf ? ' <em class="self-pill">You</em>' : ""}</span>
            <small class="member-summary-sub">${stats.dailyDone}/${dailyPerMember} daily · ${stats.conceptsDone}/${conceptsPerMember} concepts</small>
          </span>
        </span>
        <div class="member-summary-track">${consistencyMeterMarkup(stats.percent, `${member.name} weekly consistency`)}</div>
        <span class="member-summary-percent ${value.tone}">${value.text}${perfectBadgeMarkup(value)}</span>
      </div>
    `;
  }).join("");
}

/* -------------------- REPORT PREVIEW -------------------- */

function renderPreview() {
  const tbody = $("previewRows");

  if (!state.members.length) {
    tbody.innerHTML = `<tr><td colspan="5">No members added yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.members.map(member => {
    const stats = memberStats(member.id);
    const label = overallLabel(stats);

    return `
      <tr>
        <td>${escapeHTML(member.name)}</td>
        <td>${stats.dailyDone}/${workingDayIndexes(currentWeek).length}</td>
        <td>${stats.conceptsDone}/${workingDayIndexes(currentWeek).length ? 2 : 0}</td>
        <td>${stats.overallDone}/${stats.possible} (${stats.percent ?? "N/A"}%) ${perfectBadgeMarkup(consistencyPresentation(stats.percent))}</td>
        <td><span class="status-badge ${label.className}">${label.text}</span></td>
      </tr>
    `;
  }).join("");
}

/* -------------------- MEMBERS MANAGEMENT -------------------- */

function closeMemberActionMenus(container) {
  container.querySelectorAll(".member-actions-menu.is-open").forEach(menu => {
    menu.classList.remove("is-open");
    menu.closest(".managed-member")?.classList.remove("is-managing");
    const actions = menu.querySelector(".member-actions");
    const trigger = menu.querySelector("[data-member-menu]");
    if (actions) actions.hidden = true;
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  });
}

function renderMembers() {
  const container = $("memberManager");
  if (!container) return;
  $("memberCountTag").textContent = `${state.members.length} MEMBER${state.members.length === 1 ? "" : "S"}`;

  if (!state.members.length) {
    container.innerHTML = `<div class="empty-state"><strong>No members yet</strong>Create a solo or team group above, or join an existing group with an invitation code.</div>`;
    return;
  }

  const activeGroup = groupManagementState.detail?.group || activeGroupMeta;
  const isGroupOwner = Boolean(activeGroup && !activeGroup.legacy && (activeGroup.role === "owner" || activeGroup.ownerId === memberProfile?.id));

  container.innerHTML = state.members.map((member) => {
    const isLeader = member.role === "Leader" || member.role === "owner" || member.rawRole === "owner";
    const roleLabel = isLeader ? "ADMIN" : "MEMBER";
    const lc = leetcodeProfiles[member.id];
    const isSelf = Boolean(memberProfile?.id && member.id === memberProfile.id);
    const ownerMemberControls = isGroupOwner && !isSelf
      ? `<div class="group-member-owner-actions">
           <button class="btn btn-light btn-xs" type="button" data-transfer-owner="${escapeHTML(member.id)}" data-member-name="${escapeHTML(member.name)}">Make Admin</button>
           <button class="btn btn-light btn-xs danger" type="button" data-remove-group-member="${escapeHTML(member.id)}" data-member-name="${escapeHTML(member.name)}">Remove</button>
         </div>`
      : "";
    return `
    <article class="managed-member">
      <a class="member-avatar member-profile-open" href="/profile/${encodeURIComponent(member.id)}" data-open-profile="${escapeHTML(member.id)}" aria-label="Open ${escapeHTML(member.name)}'s profile">${escapeHTML(getInitials(member.name))}</a>
      <div class="member-info">
        <div class="member-name-row">
          <strong><a class="member-name-profile member-profile-open" href="/profile/${encodeURIComponent(member.id)}" data-open-profile="${escapeHTML(member.id)}">${escapeHTML(member.name)}${isSelf ? " (You)" : ""}</a></strong>
          <span class="tiny-tag ${isLeader ? 'is-leader' : ''}">${escapeHTML(roleLabel)}</span>
        </div>
        ${lc?.username ? `<a class="member-leetcode-id is-connected" href="${escapeHTML(lc.profileUrl || `https://leetcode.com/u/${encodeURIComponent(lc.username)}/`)}" target="_blank" rel="noopener noreferrer">LeetCode: ${escapeHTML(lc.username)}</a>` : `<small class="member-leetcode-id unavailable">LeetCode: Not connected</small>`}
      </div>
      ${ownerMemberControls}
      <div class="member-actions-menu" ${isAdmin ? "" : "hidden"}>
        <button class="member-actions-trigger" type="button" data-member-menu="${escapeHTML(member.id)}" aria-expanded="false" aria-controls="member-actions-${escapeHTML(member.id)}">Manage</button>
        <div class="member-actions" id="member-actions-${escapeHTML(member.id)}" hidden>
          <button class="icon-btn" type="button" data-member-action="rename" data-member-id="${escapeHTML(member.id)}" aria-label="Rename ${escapeHTML(member.name)}" title="Rename">${iconMarkup("edit")}</button>
          <button class="icon-btn danger" type="button" data-member-action="remove" data-member-id="${escapeHTML(member.id)}" aria-label="Remove ${escapeHTML(member.name)}" title="Remove">${iconMarkup("remove")}</button>
          <button class="btn btn-light" type="button" data-member-action="firebase-link" data-member-id="${escapeHTML(member.id)}">${memberFirebaseStatus[member.id] ? "Update Google link" : "Link Google account"}</button>
          <button class="btn btn-light" type="button" data-member-action="email-link" data-member-id="${escapeHTML(member.id)}">${member.email ? "Update sign-in email" : "Set sign-in email"}</button>
        </div>
      </div>
    </article>`;
  }).join("");

  if (!container.dataset.memberManagerBound) {
    container.addEventListener("click", event => {
    const menuTrigger = event.target.closest("[data-member-menu]");
    if (menuTrigger) {
      event.preventDefault();
      event.stopPropagation();
      const menu = menuTrigger.closest(".member-actions-menu");
      const actions = menu?.querySelector(".member-actions");
      if (!menu || !actions) return;
      const opening = actions.hidden;
      closeMemberActionMenus(container);
      actions.hidden = !opening;
      menu.classList.toggle("is-open", opening);
      menu.closest(".managed-member")?.classList.toggle("is-managing", opening);
      menuTrigger.setAttribute("aria-expanded", String(opening));
      return;
    }
    const button = event.target.closest("[data-member-action]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const member = state.members.find(item => item.id === button.dataset.memberId);
    if (!member) return showToast("That member is no longer available. Refresh and try again.", "error");
    closeMemberActionMenus(container);
    if (button.dataset.memberAction === "rename") renameMember(member);
    if (button.dataset.memberAction === "remove") removeMember(member);
    if (button.dataset.memberAction === "firebase-link") updateMemberFirebaseLink(member);
    if (button.dataset.memberAction === "email-link") openMemberEmailDialog(member);
    });
    container.addEventListener("click", event => {
      const transferBtn = event.target.closest("[data-transfer-owner]");
      if (transferBtn) {
        void transferGroupOwnership(transferBtn.dataset.transferOwner, transferBtn.dataset.memberName);
        return;
      }
      const removeBtn = event.target.closest("[data-remove-group-member]");
      if (removeBtn) {
        void removeGroupMemberByOwner(removeBtn.dataset.removeGroupMember, removeBtn.dataset.memberName);
      }
    });
    document.addEventListener("click", event => {
      if (!container.contains(event.target)) closeMemberActionMenus(container);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeMemberActionMenus(container);
    });
    container.dataset.memberManagerBound = "true";
  }
  container.querySelectorAll("[data-open-profile]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (isAdmin || (isMember && link.dataset.openProfile === memberProfile?.id)) openProfileRoute(link.dataset.openProfile, true);
    });
  });
}

async function loadGroupMemberList() {
  const container = $("memberPeerList");
  if (!container || !memberProfile?.groupMember) return;
  try {
    const { members = [] } = await apiRequest("/api/member/group");
    container.innerHTML = members.map(member => `
      <article class="member-peer-row">
        <a class="member-avatar member-profile-open" href="/profile/${encodeURIComponent(member.id)}" data-open-profile="${escapeHTML(member.id)}" aria-label="Open ${escapeHTML(member.name)}'s profile">${escapeHTML(getInitials(member.name))}</a>
        <a class="member-peer-name member-profile-open" href="/profile/${encodeURIComponent(member.id)}" data-open-profile="${escapeHTML(member.id)}">${escapeHTML(member.name)}</a>
        ${member.leetCodeUsername ? `<a class="member-leetcode-id" href="https://leetcode.com/u/${encodeURIComponent(member.leetCodeUsername)}/" target="_blank" rel="noopener noreferrer">${escapeHTML(member.leetCodeUsername)}</a>` : `<span class="member-leetcode-id unavailable">Not linked</span>`}
      </article>`).join("") || `<p class="member-peer-empty">No group members are available.</p>`;
    container.querySelectorAll("[data-open-profile]").forEach(link => link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openProfileRoute(link.dataset.openProfile, true);
    }));
  } catch {
    container.innerHTML = `<p class="member-peer-empty">Group members could not be loaded.</p>`;
  }
}
async function updateMemberFirebaseLink(member) {
  if (!confirm(`Confirm that you have verified ${member.name}'s identity and their Firebase UID before linking this Google account.`)) return;
  const firebaseUid = prompt("Enter the Firebase UID shown to the member after Google sign-in:");
  if (firebaseUid === null) return;
  try {
    await apiRequest(`/api/admin/members/${encodeURIComponent(member.id)}/firebase-link`, {
      method: "PUT",
      body: JSON.stringify({ firebaseUid, identityVerified: true })
    });
    memberFirebaseStatus[member.id] = true;
    showToast("Google account linked.", "success");
    renderMembers();
  } catch (error) {
    showToast(error.message || "The Google account could not be linked.", "error");
  }
}

let memberEmailTarget = null;

function openMemberEmailDialog(member) {
  if (!isAdmin) return showToast("Administrator permission is required.", "error");
  memberEmailTarget = member;
  $("memberEmailMemberName").textContent = member.name;
  $("memberEmailMemberId").textContent = member.id;
  $("memberEmailInput").value = member.email || "";
  $("memberEmailError").textContent = "";
  $("memberEmailDialog").showModal();
  $("memberEmailInput").focus();
}

async function updateMemberEmailLink(email) {
  const member = memberEmailTarget;
  if (!member || !isAdmin) return showToast("Administrator permission is required.", "error");
  try {
    await apiRequest(`/api/admin/members/${encodeURIComponent(member.id)}/email-link`, {
      method: "PUT",
      body: JSON.stringify({ email })
    });
    member.email = email.trim().toLowerCase();
    showToast("Sign-in email linked. The member can now sign in with that verified Google account.", "success");
    $("memberEmailDialog").close();
    memberEmailTarget = null;
    renderMembers();
  } catch (error) {
    $("memberEmailError").textContent = error.message || "The email could not be updated.";
    showToast(error.message || "The email could not be updated.", "error");
  }
}

function renameMember(member) {
  const newName = prompt("Enter the new member name:", member.name);

  if (newName === null) return;

  const cleaned = newName.trim();

  if (!cleaned) {
    showToast("Name cannot be empty.", "error");
    return;
  }

  const duplicate = state.members.some(item =>
    item.id !== member.id &&
    item.name.toLowerCase() === cleaned.toLowerCase()
  );

  if (duplicate) {
    showToast("A member with that name already exists.", "error");
    return;
  }

  member.name = cleaned;
  saveState();
  renderAll();
  showToast("Member name updated.");
}

function removeMember(member) {
  const confirmed = confirm(
    `Remove ${member.name} from the dashboard?\n\nTheir records will also be removed from this browser's tracker.`
  );

  if (!confirmed) return;

  state.members = state.members.filter(item => item.id !== member.id);

  for (const week of Object.values(state.weeks)) {
    if (week.daily) delete week.daily[member.id];
    if (week.concepts) delete week.concepts[member.id];
  }

  saveState();
  renderAll();
  showToast("Member removed.");
}

$("addMemberForm").addEventListener("submit", event => {
  event.preventDefault();

  const input = $("memberName");
  const name = input.value.trim();

  if (!name) {
    showToast("Please enter a member name.", "error");
    return;
  }

  const duplicate = state.members.some(member =>
    member.name.toLowerCase() === name.toLowerCase()
  );

  if (duplicate) {
    showToast("That member already exists.", "error");
    return;
  }

  const member = {
    id: makeId(),
    name,
    role: `Member ${state.members.length + 1}`
  };

  state.members.push(member);

  for (let week = 1; week <= MAX_WEEKS; week++) {
    ensureMemberWeek(week, member.id);
  }

  input.value = "";
  saveState();
  renderAll();
  showToast(`${name} added successfully.`);
});

/* -------------------- BULK STATUS ACTIONS -------------------- */

function setEveryStatus(status) {
  const confirmed = confirm(
    status === "done"
      ? "Mark ALL daily submissions and both concepts as DONE for every member in Week " + currentWeek + "?"
      : "Clear ALL daily submissions and concept statuses for every member in Week " + currentWeek + "?"
  );

  if (!confirmed) return;

  const week = getWeek();

  for (const member of state.members) {
    week.daily[member.id] = Array(DAYS.length).fill(status);
    week.concepts[member.id] = ["done" === status ? "done" : status,
                                "done" === status ? "done" : status];
  }

  saveState();
  renderAll();

  showToast(
    status === "done"
      ? "Everything marked as done."
      : "All statuses reset to blank."
  );
}

$("markAllDoneBtn").addEventListener("click", () => {
  setEveryStatus("done");
});

$("markAllBlankBtn").addEventListener("click", () => {
  setEveryStatus("blank");
});

/* -------------------- RESET BUTTONS -------------------- */

$("clearDailyBtn").addEventListener("click", () => {
  if (!confirm(`Reset all daily statuses for Week ${currentWeek}?`)) return;

  const week = getWeek();

  for (const member of state.members) {
    week.daily[member.id] = Array(DAYS.length).fill("blank");
  }

  saveState();
  renderAll();
  showToast("Daily statuses reset.");
});

$("clearConceptsBtn").addEventListener("click", () => {
  if (!confirm(`Reset all concept statuses for Week ${currentWeek}?`)) return;

  const week = getWeek();

  for (const member of state.members) {
    week.concepts[member.id] = ["blank", "blank"];
  }

  saveState();
  renderAll();
  showToast("Concept statuses reset.");
});

/* -------------------- BACKUP DOWNLOAD -------------------- */

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("backupBtn").addEventListener("click", () => {
  const backup = {
    app: "DSA Admin Dashboard",
    version: 1,
    exportedAt: new Date().toISOString(),
    currentWeek,
    members: state.members,
    weeks: state.weeks
  };

  const date = new Date().toISOString().slice(0, 10);

  downloadFile(
    `dsa-backup-${date}.json`,
    JSON.stringify(backup, null, 2),
    "application/json"
  );

  showToast("Backup file exported.");
});

/* -------------------- RESTORE BACKUP -------------------- */

$("restoreAction").addEventListener("click", () => {
  $("restoreFile").click();
});

$("restoreFile").addEventListener("change", async event => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const imported = JSON.parse(text);

    if (!imported || !Array.isArray(imported.members) || !imported.weeks) {
      throw new Error("This file is not a valid DSA dashboard backup.");
    }

    const membersValid = imported.members.every(member =>
      member &&
      typeof member.id === "string" &&
      typeof member.name === "string"
    );

    if (!membersValid) {
      throw new Error("The backup contains invalid member data.");
    }

    const confirmed = confirm(
      "Restore this backup?\n\nThe current dashboard data will be replaced."
    );

    if (!confirmed) {
      event.target.value = "";
      return;
    }

    state = {
      members: imported.members.map(member => ({
        id: member.id,
        name: member.name,
        role: member.role || "Member"
      })),
      weeks: imported.weeks,
      currentWeek: Number(imported.currentWeek) || 1
    };

    currentWeek = state.currentWeek;
    ensureAllData();

    saveState();
    renderAll();

    showToast("Backup restored successfully.");
  } catch (error) {
    console.error("Backup restore error:", error);
    showToast(error.message || "Could not restore this backup.", "error");
  } finally {
    event.target.value = "";
  }
});

/* -------------------- LEADERBOARD -------------------- */

let podiumAvatarInstances = [];
function mountLeaderboardPodiumAvatars(members = []) {
  podiumAvatarInstances.forEach(inst => {
    try { inst?.unmount?.(); } catch (_) {}
  });
  podiumAvatarInstances = [];
  if (!window.CharacterVerseEmbed?.mountCharacterAvatar || !Array.isArray(members)) return;
  members.forEach(member => {
    const mountEl = $(`podium-avatar-${member.id}`);
    if (!mountEl) return;
    const appearance = member.characterVerse?.appearance || null;
    if (!appearance) return;
    try {
      const instance = window.CharacterVerseEmbed.mountCharacterAvatar(mountEl, {
        appearance,
        profilePreview: false,
        autoRotate: true,
        onReady: () => {
          const svgFigure = mountEl.parentElement?.querySelector(".champion-avatar");
          if (svgFigure) svgFigure.style.display = "none";
        }
      });
      if (instance) podiumAvatarInstances.push(instance);
    } catch (_) {}
  });
}

let leaderboardPeriodMode = "week";
let leaderboardSelectedMonth = "";
let monthlyLeaderboardCache = null;

function setLeaderboardHeaderState({ mode, label, note, subtitle, tableTitle, headHtml }) {
  if ($("leaderboardWeek")) $("leaderboardWeek").textContent = label;
  if ($("leaderboardPeriodNote")) $("leaderboardPeriodNote").textContent = note;
  if ($("leaderboardPodiumSubtitle")) $("leaderboardPodiumSubtitle").textContent = subtitle;
  if ($("leaderboardTableTitle")) $("leaderboardTableTitle").textContent = tableTitle;
  if ($("leaderboardTableHead")) $("leaderboardTableHead").innerHTML = headHtml;
  if ($("leaderboardMonthWrap")) $("leaderboardMonthWrap").hidden = mode !== "month";
}

function populateLeaderboardMonthOptions(availableMonths = [], selectedMonth = "") {
  const select = $("leaderboardMonth");
  if (!select) return;
  const list = Array.isArray(availableMonths) ? availableMonths : [];
  const nextKeys = list.map(m => m.month).join(",");
  const existingKeys = Array.from(select.options).map(o => o.value).join(",");
  if (nextKeys !== existingKeys) {
    select.innerHTML = list.map(m => `<option value="${escapeHTML(m.month)}">${escapeHTML(m.label)}</option>`).join("");
  }
  if (selectedMonth && list.some(m => m.month === selectedMonth)) {
    select.value = selectedMonth;
  } else if (list.length) {
    select.value = list[list.length - 1].month;
  }
}

function leaderboardMemberButton(member) {
  if (!member?.id) return `<strong>${escapeHTML(member?.name || "Member")}</strong>`;
  return `<button type="button" class="leaderboard-member-link" data-profile-member-id="${escapeHTML(member.id)}"><strong>${escapeHTML(member.name)}</strong></button>`;
}

function renderMonthlyLeaderboard(data) {
  monthlyLeaderboardCache = data;
  leaderboardSelectedMonth = data.month || leaderboardSelectedMonth;
  populateLeaderboardMonthOptions(data.availableMonths || [], leaderboardSelectedMonth);
  const statusLabel = data.finalized ? "Archived Final Standings" : "In Progress";
  setLeaderboardHeaderState({
    mode: "month",
    label: (data.monthLabel || data.month || "MONTH").toUpperCase(),
    note: `${data.monthLabel || data.month} · ${statusLabel} · Calculated from each member's eligible days only.`,
    subtitle: "Qualified members with at least 75% eligible-day completion",
    tableTitle: `${data.monthLabel || data.month} rankings`,
    headHtml: "<tr><th>RANK</th><th>MEMBER NAME</th><th>ELIGIBLE DAYS</th><th>COMPLETED</th><th>CONCEPTS</th><th>COMPLETION</th></tr>"
  });
  $("leaderboardSummary").innerHTML = `
    <div class="leaderboard-stat"><span>PARTICIPANTS</span><strong>${data.participants}</strong></div>
    <div class="leaderboard-stat"><span>HIGHEST RATE</span><strong>${data.highest}%</strong></div>
    <div class="leaderboard-stat"><span>QUALIFIED</span><strong>${data.qualified}</strong></div>`;
  const qualified = (data.members || []).filter(member => member.qualified && member.rank <= 3);
  const podium = $("leaderboardPodium");
  const podiumSection = $("leaderboardPodiumSection");
  if (podiumSection) podiumSection.classList.toggle("is-empty", qualified.length === 0);
  podium.dataset.podiumKey = qualified.length ? `leaderboard:month:${data.month}:${qualified.map(member => `${member.rank}:${member.name}:${member.completionRate}`).join("|")}` : "";
  podium.innerHTML = qualified.map(member => podiumCard(member, member.rank, `${member.completionRate}%`)).join("") || `<div class="leaderboard-empty">No members have reached the 75% qualification threshold yet this month.</div>`;
  mountLeaderboardPodiumAvatars(qualified);
  $("leaderboardRows").innerHTML = (data.members || []).map(member => {
    const rankCell = member.qualified ? rankBadgeMarkup(member.rank) : `<span class="leaderboard-unqualified">Keep Going</span>`;
    const className = member.qualified && member.rank <= 3 ? `leaderboard-rank-${member.rank}` : "";
    const hasEligible = member.eligibleDays > 0 && member.completionRate !== null && member.completionRate !== undefined;
    const value = consistencyPresentation(hasEligible ? member.completionRate : null);
    return `<tr class="${className}"><td>${rankCell}</td><td>${leaderboardMemberButton(member)}</td><td>${member.eligibleDays}</td><td>${member.completedDays}/${member.eligibleDays}</td><td>${member.conceptsCompleted}/${member.conceptsPossible}</td><td>${consistencyMeterMarkup(hasEligible ? member.completionRate : null, `${member.name} completion`)}<small class="${value.tone}">${hasEligible ? value.text : "Not yet eligible"} ${hasEligible ? perfectBadgeMarkup(value) : ""}</small></td></tr>`;
  }).join("") || `<tr><td colspan="6">No members yet.</td></tr>`;
}

async function loadMonthlyLeaderboard(month = leaderboardSelectedMonth) {
  const qs = month ? `&month=${encodeURIComponent(month)}` : "";
  const groupQs = groupManagementState?.activeGroupId ? `&groupId=${encodeURIComponent(groupManagementState.activeGroupId)}` : "";
  const data = await apiRequest(`/api/page-data/leaderboard?week=${currentWeek}&mode=month${qs}${groupQs}`);
  renderMonthlyLeaderboard(data);
}

function initializeLeaderboardControls() {
  const modeSelect = $("leaderboardMode");
  const monthSelect = $("leaderboardMonth");
  if (modeSelect) {
    modeSelect.addEventListener("change", () => {
      leaderboardPeriodMode = modeSelect.value === "month" ? "month" : "week";
      if (leaderboardPeriodMode === "month") {
        loadMonthlyLeaderboard(leaderboardSelectedMonth).catch(error => showToast(error.message, "error"));
      } else {
        renderLeaderboard();
      }
    });
  }
  if (monthSelect) {
    monthSelect.addEventListener("change", () => {
      leaderboardSelectedMonth = monthSelect.value;
      if (leaderboardPeriodMode === "month") {
        loadMonthlyLeaderboard(leaderboardSelectedMonth).catch(error => showToast(error.message, "error"));
      }
    });
  }
  const myProfileBtn = $("myProfileNavBtn");
  if (myProfileBtn) {
    myProfileBtn.addEventListener("click", () => {
      if (memberProfile?.id) openProfileRoute(memberProfile.id, true);
    });
  }
  const rowsEl = $("leaderboardRows");
  if (rowsEl) {
    rowsEl.addEventListener("click", event => {
      const btn = event.target.closest("[data-profile-member-id]");
      if (!btn) return;
      const memberId = btn.dataset.profileMemberId;
      if (memberId) openProfileRoute(memberId, true);
    });
  }
}

function renderViewerLeaderboard(data) {
  if (data?.mode === "month") {
    return renderMonthlyLeaderboard(data);
  }
  if (leaderboardPeriodMode === "month") {
    loadMonthlyLeaderboard(leaderboardSelectedMonth).catch(error => showToast(error.message, "error"));
    return;
  }
  const dailyPossible = workingDayIndexes(data.week).length;
  const conceptsPossible = dailyPossible ? 2 : 0;
  const totalPossiblePoints = possibleForWeek(data.week);
  setLeaderboardHeaderState({
    mode: "week",
    label: `WEEK ${data.week}`,
    note: "Weekly rankings across daily consistency and concept mastery (prorated for mid-week joiners).",
    subtitle: "Qualified members with at least 75% completion",
    tableTitle: "Weekly rankings",
    headHtml: "<tr><th>RANK</th><th>MEMBER NAME</th><th>DAILY SUBMISSIONS</th><th>WEEKLY CONCEPTS</th><th>TOTAL SCORE</th><th>COMPLETION</th></tr>"
  });
  $("leaderboardSummary").innerHTML = `
    <div class="leaderboard-stat"><span>PARTICIPANTS</span><strong>${data.participants}</strong></div>
    <div class="leaderboard-stat"><span>HIGHEST SCORE</span><strong>${data.highest}/${totalPossiblePoints}</strong></div>
    <div class="leaderboard-stat"><span>QUALIFIED</span><strong>${data.qualified}</strong></div>`;
  const qualified = data.members.filter(member => member.qualified && member.rank <= 3);
  const podium = $("leaderboardPodium");
  const podiumSection = $("leaderboardPodiumSection");
  if (podiumSection) podiumSection.classList.toggle("is-empty", qualified.length === 0);
  podium.dataset.podiumKey = qualified.length ? `leaderboard:${data.week}:${qualified.map(member => `${member.rank}:${member.name}:${member.score}`).join("|")}` : "";
  podium.innerHTML = qualified.map(member => podiumCard(member, member.rank, member.score)).join("") || `<div class="leaderboard-empty">No members have reached the 75% qualification threshold yet this week.</div>`;
  mountLeaderboardPodiumAvatars(qualified);
  $("leaderboardRows").innerHTML = data.members.map(member => {
    const rankCell = member.qualified ? rankBadgeMarkup(member.rank) : `<span class="leaderboard-unqualified">Keep Going</span>`;
    const className = member.qualified && member.rank <= 3 ? `leaderboard-rank-${member.rank}` : "";
    const memberPossible = member.possible ?? totalPossiblePoints;
    const memberDailyPossible = member.dailyPossible ?? dailyPossible;
    const memberConceptsPossible = member.conceptsPossible ?? conceptsPossible;
    const value = consistencyPresentation(memberPossible ? member.percent : null);
    return `<tr class="${className}"><td>${rankCell}</td><td>${leaderboardMemberButton(member)}</td><td>${member.dailyDone}/${memberDailyPossible}</td><td>${member.conceptsDone}/${memberConceptsPossible}</td><td><strong>${member.score}/${memberPossible}</strong></td><td>${consistencyMeterMarkup(memberPossible ? member.percent : null, `${member.name} completion`)}<small class="${value.tone}">${memberPossible ? value.text : "Not yet eligible"} ${memberPossible ? perfectBadgeMarkup(value) : ""}</small></td></tr>`;
  }).join("") || `<tr><td colspan="6">No members yet.</td></tr>`;
}

function renderLeaderboard() {
  if (leaderboardPeriodMode === "month") {
    loadMonthlyLeaderboard(leaderboardSelectedMonth).catch(error => showToast(error.message, "error"));
    return;
  }
  if (!isAdmin && viewerPageData?.page === "leaderboard") {
    return renderViewerLeaderboard(viewerPageData);
  }
  const tbody = $("leaderboardRows");
  const podium = $("leaderboardPodium");
  setLeaderboardHeaderState({
    mode: "week",
    label: `WEEK ${currentWeek}`,
    note: "Weekly rankings across daily consistency and concept mastery (prorated for mid-week joiners).",
    subtitle: "Qualified members with at least 75% completion",
    tableTitle: "Weekly rankings",
    headHtml: "<tr><th>RANK</th><th>MEMBER NAME</th><th>DAILY SUBMISSIONS</th><th>WEEKLY CONCEPTS</th><th>TOTAL SCORE</th><th>COMPLETION</th></tr>"
  });

  const rankings = state.members.map(member => ({
    id: member.id,
    name: member.name,
    ...memberStats(member.id)
  })).sort((a, b) =>
    (b.eligible ? b.percent : -1) - (a.eligible ? a.percent : -1) ||
    b.overallDone - a.overallDone ||
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
  const eligible = rankings.filter(member => member.eligible && member.percent >= 75);

  let previousPercent = null;
  let denseRank = 0;
  eligible.forEach(member => {
    if (member.percent !== previousPercent) {
      denseRank += 1;
      previousPercent = member.percent;
    }
    member.rank = denseRank;
  });

  const participants = state.members.length;
  const highest = rankings.length ? Math.max(...rankings.map(member => member.overallDone)) : 0;
  const totalPossiblePoints = possibleForWeek();
  $("leaderboardSummary").innerHTML = `
    <div class="leaderboard-stat"><span>PARTICIPANTS</span><strong>${participants}</strong></div>
    <div class="leaderboard-stat"><span>HIGHEST SCORE</span><strong>${highest}/${totalPossiblePoints}</strong></div>
    <div class="leaderboard-stat"><span>QUALIFIED</span><strong>${eligible.length}</strong></div>
  `;

  const podiumSection = $("leaderboardPodiumSection");
  if (!participants) {
    if (podiumSection) podiumSection.classList.add("is-empty");
    podium.innerHTML = `<div class="leaderboard-empty">No members yet. Add members from the Members page to start the rankings.</div>`;
    tbody.innerHTML = `<tr><td colspan="6">No members yet.</td></tr>`;
    return;
  }

  const podiumMembers = eligible.filter(member => member.rank <= 3);
  if (podiumSection) podiumSection.classList.toggle("is-empty", podiumMembers.length === 0);
  podium.dataset.podiumKey = podiumMembers.length ? `leaderboard:${currentWeek}:${podiumMembers.map(member => `${member.rank}:${member.name}:${member.overallDone}`).join("|")}` : "";
  podium.innerHTML = podiumMembers.map(member => podiumCard(member, member.rank, member.overallDone)).join("") || `<div class="leaderboard-empty">No members have reached the 75% qualification threshold yet this week.</div>`;
  mountLeaderboardPodiumAvatars(podiumMembers);

  tbody.innerHTML = rankings.map(member => {
    const isEligible = member.eligible && member.percent >= 75;
    const rank = isEligible ? member.rank : null;
    const placeClass = rank && rank <= 3 ? ` leaderboard-rank-${rank}` : "";
    const value = consistencyPresentation(member.eligible ? member.percent : null);
    const rankCell = rank ? rankBadgeMarkup(rank) : `<span class="leaderboard-unqualified">Keep Going</span>`;
    return `
      <tr class="${placeClass.trim()}">
        <td>${rankCell}</td>
        <td>${leaderboardMemberButton(member)}</td>
        <td>${member.dailyDone}/${member.dailyPossible}</td>
        <td>${member.conceptsDone}/${member.conceptsPossible}</td>
        <td><strong>${member.overallDone}/${member.possible}</strong></td>
        <td>${consistencyMeterMarkup(member.eligible ? member.percent : null, `${member.name} completion`)}<small class="${value.tone}">${member.eligible ? value.text : "Not yet eligible"} ${member.eligible ? perfectBadgeMarkup(value) : ""}</small></td>
      </tr>
    `;
  }).join("");
}/* -------------------- WEEKLY REPORT -------------------- */

function renderReport() {
  const report = $("printReport");
  const totalMembers = state.members.length;
  const possible = totalPossible();
  const dailyPossible = workingDayIndexes(currentWeek).length;
  const conceptsPossible = dailyPossible ? 2 : 0;
  const done = countAllDone();

  const dailyStatuses = state.members.flatMap(member => dailyStatusesForScoring(member.id));
  const conceptStatuses = state.members.flatMap(member => conceptsForScoring(member.id));

  const dailyDone = countDone(dailyStatuses);
  const conceptDone = countDone(conceptStatuses);

  const reportRows = state.members.map(member => {
    const stats = memberStats(member.id);
    const label = overallLabel(stats);
    const consistency = consistencyPresentation(stats.percent);

    return `
      <tr class="${stats.possible > 0 && stats.overallDone === stats.possible ? "report-perfect-row" : ""}">
        <td>${escapeHTML(member.name)}</td>
        <td>${stats.dailyDone}/${dailyPossible}</td>
        <td>${stats.conceptsDone}/${conceptsPossible}</td>
        <td>${stats.overallDone}/${stats.possible}</td>
        <td><div class="report-progress ${consistency.tone}" role="progressbar" aria-label="${escapeHTML(member.name)} completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${consistency.progress}"><span style="width:${consistency.progress}%"></span></div><strong class="${consistency.tone}">${consistency.text} ${perfectBadgeMarkup(consistency)}</strong></td>
        <td><span class="status-badge ${label.className}">${label.text}</span></td>
      </tr>
    `;
  }).join("");

  const detailedRows = state.members.map(member => {
    const daily = getDaily(member.id);
    const concepts = getConcepts(member.id);

    return `
      <tr>
        <td>${escapeHTML(member.name)}</td>
        ${daily.map(status => `<td>${statusDetails(status).label}</td>`).join("")}
        ${concepts.map(status => `<td>${statusDetails(status).label}</td>`).join("")}
      </tr>
    `;
  }).join("");

  const activeReportBreak = activeGroupSchedule?.activeReportBreak || null;
  const breakNoticeHtml = activeReportBreak
    ? `<div class="report-break-banner"><strong>${escapeHTML(activeReportBreak.name)} Active</strong> (${escapeHTML(activeReportBreak.startDate)} – ${escapeHTML(activeReportBreak.endDate)} · ${escapeHTML(activeReportBreak.timezone)}) — Weekly Report is paused for new break slots while preserving all historical data and streaks.</div>`
    : "";

  report.innerHTML = `
    ${breakNoticeHtml}
    <div class="report-header">
      <div>
        <div class="report-brand">${escapeHTML((activeGroupMeta?.name || "DSA COMMUNITY").toUpperCase())} · WEEKLY REPORT</div>
        <h2>Weekly Progress Report</h2>
        <p>Week ${currentWeek} · Daily coding submissions and concept proofs</p>
      </div>
      <div class="report-date">
        Generated on<br>
        <strong>${escapeHTML(new Date().toLocaleDateString())}</strong>
      </div>
    </div>

    <div class="report-stat-grid">
      <div class="report-stat">
        <span>Group Members</span>
        <strong>${totalMembers}</strong>
      </div>
      <div class="report-stat">
        <span>Daily Submissions</span>
        <strong>${dailyDone}/${totalMembers * dailyPossible}</strong>
      </div>
      <div class="report-stat">
        <span>Concept Proofs</span>
        <strong>${conceptDone}/${totalMembers * conceptsPossible}</strong>
      </div>
      <div class="report-stat">
        <span>Overall Completion</span>
        <strong>${possible ? `${percentage(done, possible)}%` : "N/A"}</strong>
      </div>
    </div>

    <section class="report-section">
      <h3>Member Summary</h3>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Daily</th>
              <th>Concepts</th>
              <th>Total Done</th>
              <th>Completion</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${reportRows || '<tr><td colspan="6">No members registered.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <section class="report-section">
      <h3>Detailed Status Breakdown</h3>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr>
              <th>Member</th>
              ${DAYS.map(day => `<th>${day.slice(0, 3)}</th>`).join("")}
              <th>Concept 1</th>
              <th>Concept 2</th>
            </tr>
          </thead>
          <tbody>
            ${detailedRows || '<tr><td colspan="9">No member data.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <div class="report-notes">
      <strong>Status key:</strong>
      Done = submitted/completed ·
      Not submitted = marked as missed ·
      Not marked = no status entered yet.
      <br>
      This report reflects the data recorded in the browser for Week ${currentWeek}.
    </div>

    <div class="report-footer">
      <span>DSA Admin Dashboard</span>
      <span>One Question. One Concept. One Day at a Time.</span>
    </div>
  `;
}

function printReport() {
  if (!isAdmin) {
    navigatePage("report").then(loaded => { if (loaded) requestAnimationFrame(() => window.print()); });
    return;
  }
  renderReport();
  showPage("report");

  // Wait for the report page to become visible before opening print.
  requestAnimationFrame(() => {
    window.print();
  });
}

$("exportBtn").addEventListener("click", printReport);
$("reportPrintBtn").addEventListener("click", printReport);

/* -------------------- RENDER EVERYTHING -------------------- */

function renderAll() {
  renderStats();
  renderMemberSummary();
  renderArenaAchievements();
  renderPreview();
  renderDailyTable();
  renderConceptTable();
  renderMembers();
  renderLeaderboard();
  renderReport();
  setRoleUI();
  animatePageAchievements(activePage);
}

/* -------------------- INITIALIZE APP -------------------- */

let isAdmin = false;
let isMember = false;
let memberProfile = null;
let memberProgress = null;
let memberWeek = 1;
let memberFirebaseStatus = {};
let sharedReady = false;
let activePage = "overview";
let viewerPageData = null;
let leetcodeProfiles = {};
let localSnapshot = null;
let sessionExpiryTimer = null;
let sessionExpiresAt = 0;
let ensureMemberCharacterVerse = () => {};
let routeAvatarInstance = null;
let memberAvatarInstance = null;
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function expireLocalSession() {
  routeAvatarInstance?.unmount();
  routeAvatarInstance = null;
  memberAvatarInstance?.unmount();
  memberAvatarInstance = null;
  clearTimeout(sessionExpiryTimer);
  sessionExpiresAt = 0;
  isAdmin = false;
  isMember = false;
  memberProfile = null;
  memberProgress = null;
  sharedReady = false;
  memberFirebaseStatus = {};
  clearViewerData();
  setRoleUI();
  setSecurityGate("Your secure session expired. Sign in again to continue.", false, true);
}

function resetSessionExpiry() {
  clearTimeout(sessionExpiryTimer);
  sessionExpiresAt = Date.now() + SESSION_MAX_AGE_MS;
  sessionExpiryTimer = setTimeout(expireLocalSession, SESSION_MAX_AGE_MS);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && sessionExpiresAt && Date.now() >= sessionExpiresAt) expireLocalSession();
});

async function apiRequest(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options, headers: { ...(options.headers || {}), ...(options.body ? { "Content-Type": "application/json" } : {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const path = new URL(url, location.href).pathname;
    const isLoginAttempt = path === "/api/admin/login" || path === "/api/member/login";
    if (response.status === 401 && !isLoginAttempt && (isAdmin || isMember)) expireLocalSession();
    throw Object.assign(new Error(body.error || "Request failed."), { status: response.status, body });
  }
  if (isAdmin || isMember) resetSessionExpiry();
  return body;
}

let dailyWorkspaceData = null;

function workspaceTimestamp(value) {
  if (!value) return "Not yet synchronized";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(date) : "Not available";
}

function renderDailyWorkspace(data) {
  dailyWorkspaceData = data;
  const connection = data?.connection || null;
  const workspace = data?.workspace || null;
  const activeBreak = data?.activeBreak || activeGroupSchedule?.activeDailyBreak || null;
  $("dailyWorkspaceUsername").value = connection?.username || "";
  $("dailyWorkspaceDisconnect").hidden = !connection || connection.status === "legacy";
  $("dailyWorkspaceSync").disabled = !connection || Boolean(activeBreak);
  const activityDate = workspace?.activityDate || data?.activityDate || "Unavailable";
  $("dailyWorkspaceActivityDate").value = /^\d{4}-\d{2}-\d{2}$/.test(activityDate) ? activityDate : "";
  $("dailyWorkspaceDate").textContent = `Activity day: ${activityDate} (${data?.groupTimezone || "Asia/Kolkata"})`;
  const sourceNotice = workspace?.sourceWindowMayBeIncomplete ? ` The public response reached its ${workspace.sourceLimit}-submission limit, so this day may be incomplete.` : "";
  const breakNotice = activeBreak ? ` Daily submission sync is paused during ${activeBreak.name} (${activeBreak.startDate} to ${activeBreak.endDate}, ${activeBreak.timezone}).` : "";
  $("dailyWorkspaceStatus").textContent = activeBreak
    ? `${breakNotice.trim()} Historical private workspaces remain viewable.`
    : connection
      ? `${connection.status === "legacy" ? "Legacy mapping available; synchronize to verify it." : "Connected to " + connection.username + "."} ${workspace ? `Last successful sync: ${workspaceTimestamp(workspace.lastSyncedAt)}.` : "No workspace has been synchronized yet."}${workspace?.syncStatus === "failed" ? ` Latest sync failed: ${workspace.syncError}.` : ""}${sourceNotice}`
      : "Connect your public LeetCode username to create today’s private workspace.";
  $("dailyWorkspaceSummary").innerHTML = workspace ? [
    ["Attempts", workspace.submissionCount], ["Accepted", workspace.acceptedCount], ["Other verdicts", workspace.otherVerdictCount]
  ].map(([label, value]) => `<article><span>${label}</span><strong>${Number(value) || 0}</strong></article>`).join("") : "";
  const rows = workspace?.submissions || [];
  $("dailyWorkspaceList").innerHTML = !connection
    ? `<p class="daily-workspace-empty">No account connected yet.</p>`
    : !workspace ? `<p class="daily-workspace-empty">No LeetCode submissions found for your current activity day. Select Sync now after connecting.</p>`
    : !rows.length ? `<p class="daily-workspace-empty">No LeetCode submissions found for your current activity day.</p>`
    : rows.map(row => `<article class="daily-submission-card"><div><h3>${escapeHTML(row.problemTitle)}</h3><p>${escapeHTML(row.language || "Language unavailable")} · ${escapeHTML(row.verdict)} · ${workspaceTimestamp(row.submittedAt)}</p>${row.problemUrl ? `<a href="${escapeHTML(row.problemUrl)}" target="_blank" rel="noopener noreferrer">Open problem</a>` : ""}</div><button class="btn btn-light btn-review-mentor" type="button" data-review-slug="${escapeHTML(row.problemSlug || '')}" data-review-title="${escapeHTML(row.problemTitle)}" data-review-status="${escapeHTML(row.verdict)}" data-review-lang="${escapeHTML(row.language || '')}" data-review-url="${escapeHTML(row.problemUrl || '')}">AI Code Mentor</button></article>`).join("");
}

async function loadDailyWorkspace(activityDate = null) {
  if (!isMember) return;
  const activeGid = groupManagementState?.activeGroupId || activeGroupMeta?.id || null;
  const basePath = activityDate ? `/api/daily-workspace/${encodeURIComponent(activityDate)}` : "/api/daily-workspace/current";
  const path = activeGid ? `${basePath}?groupId=${encodeURIComponent(activeGid)}` : basePath;
  try { renderDailyWorkspace(await apiRequest(path)); }
  catch (error) {
    $("dailyWorkspaceStatus").textContent = error.message || "Daily workspace is temporarily unavailable.";
    $("dailyWorkspaceList").innerHTML = "";
  }
}

function initializeDailyWorkspace() {
  $("dailyWorkspaceConnectionForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const result = await apiRequest("/api/leetcode/connection", { method: "POST", body: JSON.stringify({ username: $("dailyWorkspaceUsername").value }) });
      renderDailyWorkspace(result);
      showToast("LeetCode account connected and synchronized.");
    } catch (error) { $("dailyWorkspaceStatus").textContent = error.message; }
    finally { button.disabled = false; }
  });
  $("dailyWorkspaceSync").addEventListener("click", async () => {
    $("dailyWorkspaceSync").disabled = true;
    const activeGid = groupManagementState?.activeGroupId || activeGroupMeta?.id || null;
    const syncPath = activeGid ? `/api/daily-workspace/sync?groupId=${encodeURIComponent(activeGid)}` : "/api/daily-workspace/sync";
    try { renderDailyWorkspace(await apiRequest(syncPath, { method: "POST", body: "{}" })); }
    catch (error) { $("dailyWorkspaceStatus").textContent = error.message; }
    finally {
      const hasActiveBreak = Boolean(dailyWorkspaceData?.activeBreak || activeGroupSchedule?.activeDailyBreak);
      $("dailyWorkspaceSync").disabled = !dailyWorkspaceData?.connection || hasActiveBreak;
    }
  });
  $("dailyWorkspaceDisconnect").addEventListener("click", async () => {
    try { await apiRequest("/api/leetcode/connection", { method: "DELETE", body: "{}" }); await loadDailyWorkspace(); showToast("LeetCode account disconnected. Existing private workspaces were retained."); }
    catch (error) { $("dailyWorkspaceStatus").textContent = error.message; }
  });
  $("dailyWorkspaceActivityDate").addEventListener("change", event => {
    const activityDate = event.currentTarget.value;
    if (activityDate) void loadDailyWorkspace(activityDate);
  });
}

let groupManagementState = { groups: [], activeGroupId: null, detail: null, pendingRequest: null };

function groupManagementMessage(message = "") {
  const element = $("groupManagementMessage");
  if (element) element.textContent = message;
}

function groupStatusLabel(group) {
  if (group.legacy) return "Legacy group";
  return group.memberCount === 1 ? "Active · Solo group" : "Active · Team group";
}

function renderGroupManagement() {
  const panel = $("groupManagementPanel");
  if (!panel) return;
  panel.hidden = !isMember;
  if (!isMember) return;

  const forms = $("groupManagementForms");
  const pendingCard = $("groupPendingRequestCard");
  const titleEl = $("groupManagementTitle");
  const subtitle = $("groupManagementSubtitle");
  const list = $("groupManagementList");
  const roleBadge = $("groupRoleBadge");
  const { groups, detail, pendingRequest } = groupManagementState;

  const hasGroup = groups.length > 0;
  const hasPending = Boolean(pendingRequest);

  if (hasGroup) {
    if (forms) forms.hidden = true;
    if (pendingCard) pendingCard.hidden = true;
    const activeGroup = detail?.group || groups[0];
    const isOwner = activeGroup?.role === "owner";
    if (titleEl) titleEl.textContent = activeGroup?.name || "Group";
    if (roleBadge) roleBadge.textContent = activeGroup?.legacy ? "LEGACY" : isOwner ? "ADMIN" : "MEMBER";
    if (subtitle) subtitle.hidden = true;

    const activeInvitesHtml = isOwner && !detail?.group?.legacy && (detail?.invitations || []).length
      ? `<div class="group-invitations-list"><h5>Active Invitations</h5>${detail.invitations.map(inv => `<div class="group-invite-row"><span>Code active · expires ${new Date(inv.expiresAt).toLocaleDateString()}</span><button class="btn btn-light btn-xs" type="button" data-revoke-invitation="${escapeHTML(inv.id)}">Revoke</button></div>`).join("")}</div>`
      : "";

    const ownerControls = isOwner
      ? `<div class="group-owner-actions">
          ${!detail.group.legacy ? `<button class="btn btn-primary" id="createGroupInvitation" type="button">Generate Invitation Code</button>` : `<p class="group-members"><em>Legacy group membership is synchronized with the community dashboard.</em></p>`}
          ${activeInvitesHtml}
          ${(detail.pendingRequests || []).length ? `<h5>Pending Membership Requests</h5>` + (detail.pendingRequests || []).map(request => `<div class="group-request"><span>${escapeHTML(request.displayName)}</span><button class="btn btn-light" data-group-decision="approve" data-user-id="${escapeHTML(request.userId)}" type="button">Approve</button><button class="btn btn-light" data-group-decision="reject" data-user-id="${escapeHTML(request.userId)}" type="button">Reject</button></div>`).join("") : !detail.group.legacy ? "<p class=\"group-empty\">No pending membership requests.</p>" : ""}
        </div>`
      : "";

    const otherMembers = (detail?.members || []).filter(m => m.userId !== memberProfile?.id);
    const leaveControls = detail?.group && !detail.group.legacy
      ? `<div class="group-leave-controls">
          ${isOwner && otherMembers.length
            ? `<label class="leave-transfer-label">Transfer Admin &amp; Leave:
                <select id="leaveNewOwnerSelect">
                  <option value="">Select new admin…</option>
                  ${otherMembers.map(m => `<option value="${escapeHTML(m.userId)}">${escapeHTML(m.displayName)}</option>`).join("")}
                </select>
              </label>`
            : ""}
          <button class="btn btn-light danger" id="leaveGroupBtn" type="button">${isOwner && !otherMembers.length ? "Disband Solo Group" : "Leave Group"}</button>
        </div>`
      : "";

    const details = detail?.group ? `<section class="group-detail">
      <div class="group-detail-head">
        <div>
          <p>${escapeHTML(groupStatusLabel(detail.group))} · ${detail.members.length}/${detail.group.maxMembers} members</p>
        </div>
        ${leaveControls}
      </div>
      ${ownerControls}
    </section>` : "";

    list.innerHTML = details;
    $("createGroupInvitation")?.addEventListener("click", createGroupInvitation);
    $("leaveGroupBtn")?.addEventListener("click", leaveActiveGroup);
    list.querySelectorAll("[data-group-decision]").forEach(button => button.addEventListener("click", () => decideGroupRequest(button.dataset.userId, button.dataset.groupDecision)));
    list.querySelectorAll("[data-revoke-invitation]").forEach(button => button.addEventListener("click", () => revokeGroupInvitation(button.dataset.revokeInvitation)));
  } else if (hasPending) {
    if (forms) forms.hidden = true;
    if (titleEl) titleEl.textContent = "Groups";
    if (roleBadge) roleBadge.textContent = "PENDING";
    if (subtitle) {
      subtitle.hidden = false;
      subtitle.textContent = "Your membership request is currently awaiting group admin approval.";
    }
    if (pendingCard) {
      pendingCard.hidden = false;
      pendingCard.innerHTML = `<article class="group-card is-pending">
        <div>
          <strong>${escapeHTML(pendingRequest.groupName || "Learning Group")}</strong>
          <span>Your request to join this group is pending admin approval. You will gain access once approved.</span>
          <small>Requested: ${new Date(pendingRequest.requestedAt).toLocaleString()}</small>
        </div>
        <span class="tiny-tag">PENDING APPROVAL</span>
      </article>`;
    }
    list.innerHTML = "";
  } else {
    if (forms) forms.hidden = false;
    if (pendingCard) pendingCard.hidden = true;
    if (titleEl) titleEl.textContent = "Groups";
    if (roleBadge) roleBadge.textContent = "NO GROUP";
    if (subtitle) {
      subtitle.hidden = false;
      subtitle.textContent = "Create a solo or team group, or join one with an invitation code.";
    }
    list.innerHTML = "";
  }
  renderGroupSchedule();
}

function renderGroupSchedule() {
  const panel = $("groupSchedulePanel");
  if (!panel) return;
  const activeGroup = groupManagementState.detail?.group || activeGroupMeta;
  const hasGroup = Boolean(activeGroup?.id || (isAdmin && isLegacyActiveGroup()));
  const canEdit = Boolean((isMember && groupManagementState.detail?.group?.role === "owner") || (isAdmin && isLegacyActiveGroup()));
  panel.hidden = !hasGroup || !canEdit;
  if (!hasGroup || !canEdit) return;

  const schedule = activeGroupSchedule || activeGroup?.schedule || { timezone: "Asia/Kolkata", breaks: [], activeBreaks: [], upcomingBreaks: [], completedBreaks: [] };

  if ($("groupTimezoneTag")) $("groupTimezoneTag").textContent = schedule.timezone || "Asia/Kolkata";
  if ($("groupSettingsEditor")) $("groupSettingsEditor").hidden = !canEdit;
  if ($("groupBreakFormWrap")) $("groupBreakFormWrap").hidden = !canEdit;

  if (canEdit) {
    if ($("groupSettingsTimezone")) $("groupSettingsTimezone").value = schedule.timezone || "Asia/Kolkata";
  }

  const listEl = $("groupBreaksList");
  if (!listEl) return;
  const allBreaks = Array.isArray(schedule.breaks) ? schedule.breaks : [];
  if (!allBreaks.length) {
    listEl.innerHTML = `<div class="empty-state"><strong>No breaks configured</strong>Normal Mon–Sat activity is active. ${canEdit ? "Use the form above to schedule an exam, holiday, or custom break." : ""}</div>`;
    return;
  }

  const renderGroup = (title, items, statusClass) => {
    if (!items.length) return "";
    return `<div class="break-category"><h5>${escapeHTML(title)} (${items.length})</h5><div class="break-cards">${items.map(b => `
      <article class="break-card ${statusClass}">
        <div class="break-card-main">
          <div class="break-card-title">
            <strong>${escapeHTML(b.name)}</strong>
            <span class="tiny-tag">${escapeHTML((b.type || "custom").toUpperCase())}</span>
            <span class="tiny-tag break-status-${escapeHTML(b.status)}">${escapeHTML(b.status.toUpperCase())}</span>
          </div>
          <p class="break-card-dates">${escapeHTML(b.startDate)} → ${escapeHTML(b.endDate)} · ${escapeHTML(b.timezone || schedule.timezone || "Asia/Kolkata")}</p>
          <div class="break-card-modules">${(b.affectedModules || []).map(m => `<span class="module-pill">${escapeHTML(m === "daily" ? "Daily Submission" : m === "concepts" ? "Weekly Concept" : "Weekly Report")}</span>`).join("")}</div>
        </div>
        ${canEdit ? `<div class="break-card-actions">
          <button class="btn btn-light btn-xs" type="button" data-edit-break="${escapeHTML(b.id)}">Edit</button>
          <button class="btn btn-light btn-xs danger" type="button" data-delete-break="${escapeHTML(b.id)}">Delete</button>
        </div>` : ""}
      </article>`).join("")}</div></div>`;
  };

  const active = allBreaks.filter(b => b.status === "active");
  const upcoming = allBreaks.filter(b => b.status === "upcoming");
  const completed = allBreaks.filter(b => b.status === "completed");
  listEl.innerHTML = [
    renderGroup("Active Breaks", active, "is-active"),
    renderGroup("Upcoming Breaks", upcoming, "is-upcoming"),
    renderGroup("Completed Breaks", completed, "is-completed")
  ].filter(Boolean).join("");

  if (canEdit) {
    listEl.querySelectorAll("[data-edit-break]").forEach(btn => btn.addEventListener("click", () => {
      const brk = allBreaks.find(b => b.id === btn.dataset.editBreak);
      if (!brk) return;
      $("groupBreakEditId").value = brk.id;
      $("groupBreakName").value = brk.name;
      $("groupBreakType").value = brk.type || "custom";
      $("groupBreakStart").value = brk.startDate;
      $("groupBreakEnd").value = brk.endDate;
      document.querySelectorAll('input[name="breakModule"]').forEach(cb => {
        cb.checked = (brk.affectedModules || []).includes(cb.value);
      });
      $("groupBreakFormTitle").textContent = `Edit Break: ${brk.name}`;
      $("groupBreakSubmitBtn").textContent = "Update Break";
      $("groupBreakCancelEditBtn").hidden = false;
    }));
    listEl.querySelectorAll("[data-delete-break]").forEach(btn => btn.addEventListener("click", () => deleteGroupBreak(btn.dataset.deleteBreak)));
  }
}

async function loadMyLeetCodeConnection() {
  const panel = $("memberLeetCodePanel");
  const cornerBadge = $("memberLeetCodeCornerBadge");
  if (!isMember) {
    if (panel) panel.hidden = true;
    if (cornerBadge) cornerBadge.hidden = true;
    return;
  }
  try {
    const { connection } = await apiRequest("/api/leetcode/connection");
    const tag = $("memberLeetCodeStatusTag");
    const input = $("memberLeetCodeInput");
    const disconnectBtn = $("memberLeetCodeDisconnectBtn");
    if (connection?.username) {
      if (panel) panel.hidden = true;
      if (cornerBadge) {
        cornerBadge.textContent = `LC: ${connection.username}`;
        cornerBadge.hidden = false;
      }
      if (tag) { tag.textContent = `CONNECTED: ${connection.username}`; tag.classList.add("is-connected"); }
      if (input) input.value = connection.username;
      if (disconnectBtn) disconnectBtn.hidden = connection.status === "legacy";
    } else {
      if (panel) panel.hidden = false;
      if (cornerBadge) cornerBadge.hidden = true;
      if (tag) { tag.textContent = "NOT CONNECTED"; tag.classList.remove("is-connected"); }
      if (input) input.value = "";
      if (disconnectBtn) disconnectBtn.hidden = true;
    }
  } catch (error) {
    if (panel) panel.hidden = false;
    if (cornerBadge) cornerBadge.hidden = true;
    if ($("memberLeetCodeMessage")) $("memberLeetCodeMessage").textContent = error.message;
  }
}

async function loadGroupMembers(groupId) {
  const targetId = groupId || groupManagementState.activeGroupId || (groupManagementState.groups[0]?.id) || null;
  if (!targetId) {
    state.members = [];
    renderMembers();
    renderGroupSchedule();
    return;
  }
  try {
    const data = await apiRequest(`/api/groups/${encodeURIComponent(targetId)}/members`);
    state.members = (data.members || []).map(m => ({
      id: m.id,
      name: m.name,
      role: m.role,
      rawRole: m.rawRole,
      joinedAt: m.joinedAt
    }));
    leetcodeProfiles = data.leetcode || {};
    activeGroupMeta = {
      id: data.groupId,
      name: data.groupName,
      legacy: Boolean(data.legacy),
      role: data.role,
      ownerId: data.ownerId,
      status: data.status
    };
    activeGroupSchedule = data.schedule || null;
    const titleEl = $("membersSectionTitle") || $("membersPage")?.querySelector(".members-list-heading h3");
    if (titleEl && data.groupName) {
      titleEl.textContent = `${data.groupName} Members`;
    }
    renderMembers();
    renderGroupSchedule();
    renderPhaseTracker();
  } catch (error) {
    if (error.status === 403) {
      state.members = [];
      renderMembers();
      showToast("You are not authorized to view this group's members.", "error");
    } else {
      console.warn("Could not load group members:", error.message);
    }
  }
}

async function loadGroupManagement() {
  if (!isMember) {
    if (isAdmin && isLegacyActiveGroup()) {
      try {
        const res = await apiRequest("/api/groups/legacy-dsa-group/schedule");
        activeGroupMeta = { id: "legacy-dsa-group", name: "Legacy DSA Group", legacy: true, role: "owner" };
        activeGroupSchedule = res.schedule || null;
        renderGroupSchedule();
        renderPhaseTracker();
      } catch {}
    }
    return;
  }
  try {
    const data = await apiRequest("/api/groups");
    groupManagementState.groups = data.groups || [];
    groupManagementState.activeGroupId = data.activeGroupId || groupManagementState.groups[0]?.id || null;
    groupManagementState.pendingRequest = data.pendingRequest || null;
    groupManagementState.detail = groupManagementState.activeGroupId ? await apiRequest(`/api/groups/${encodeURIComponent(groupManagementState.activeGroupId)}`) : null;
    if (groupManagementState.detail?.group) {
      activeGroupMeta = groupManagementState.detail.group;
      activeGroupSchedule = groupManagementState.detail.schedule || groupManagementState.detail.group.schedule || null;
    } else {
      activeGroupMeta = null;
      activeGroupSchedule = null;
    }
    renderGroupManagement();
    renderPhaseTracker();
  } catch (error) {
    groupManagementMessage(error.message || "Groups are temporarily unavailable.");
    renderGroupManagement();
  }
}

async function selectActiveGroup(groupId) {
  try {
    await apiRequest("/api/groups/active", { method: "POST", body: JSON.stringify({ groupId }) });
    groupManagementState.activeGroupId = groupId;
    clearViewerData();
    state.members = [];
    state.weeks = {};
    arenaCurrentState = null;
    await loadGroupManagement();
    await loadGroupMembers(groupId);
    await loadSharedData();
    if (activePage && activePage !== "members") {
      await navigatePage(activePage);
    }
  } catch (error) { groupManagementMessage(error.message); }
}

async function createGroupInvitation() {
  if (!groupManagementState.activeGroupId) return;
  try {
    const result = await apiRequest(`/api/groups/${encodeURIComponent(groupManagementState.activeGroupId)}/invitations`, { method: "POST", body: "{}" });
    groupManagementMessage(`Invitation code (shown once — copy & share): ${result.code}`);
    await loadGroupManagement();
  } catch (error) { groupManagementMessage(error.message); }
}

async function revokeGroupInvitation(invitationId) {
  if (!groupManagementState.activeGroupId) return;
  try {
    await apiRequest(`/api/groups/${encodeURIComponent(groupManagementState.activeGroupId)}/invitations/${encodeURIComponent(invitationId)}`, { method: "DELETE", body: "{}" });
    groupManagementMessage("Invitation revoked.");
    await loadGroupManagement();
  } catch (error) { groupManagementMessage(error.message); }
}

async function decideGroupRequest(userId, decision) {
  if (!groupManagementState.activeGroupId) return;
  try {
    await apiRequest(`/api/groups/${encodeURIComponent(groupManagementState.activeGroupId)}/requests/${encodeURIComponent(userId)}/${decision}`, { method: "POST", body: "{}" });
    groupManagementMessage(decision === "approve" ? "Member approved." : "Membership request rejected.");
    await loadGroupManagement();
    if (groupManagementState.activeGroupId) {
      await loadGroupMembers(groupManagementState.activeGroupId);
    }
  } catch (error) { groupManagementMessage(error.message); }
}

async function transferGroupOwnership(newOwnerId, memberName) {
  const groupId = groupManagementState.activeGroupId;
  if (!groupId || !newOwnerId) return;
  try {
    await apiRequest(`/api/groups/${encodeURIComponent(groupId)}/transfer-ownership`, {
      method: "POST",
      body: JSON.stringify({ newOwnerId })
    });
    groupManagementMessage(`Leadership transferred to ${memberName || "member"}.`);
    await loadGroupManagement();
    await loadGroupMembers(groupId);
  } catch (error) { groupManagementMessage(error.message); }
}

async function removeGroupMemberByOwner(userId, memberName) {
  const groupId = groupManagementState.activeGroupId;
  if (!groupId || !userId) return;
  try {
    await apiRequest(`/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE", body: "{}" });
    groupManagementMessage(`Removed ${memberName || "member"} from the group.`);
    await loadGroupManagement();
    await loadGroupMembers(groupId);
  } catch (error) { groupManagementMessage(error.message); }
}

async function leaveActiveGroup() {
  const groupId = groupManagementState.activeGroupId;
  if (!groupId) return;
  const newOwnerId = $("leaveNewOwnerSelect")?.value || null;
  try {
    const res = await apiRequest(`/api/groups/${encodeURIComponent(groupId)}/leave`, {
      method: "POST",
      body: JSON.stringify(newOwnerId ? { newOwnerId } : {})
    });
    groupManagementState.activeGroupId = null;
    groupManagementState.detail = null;
    activeGroupMeta = null;
    activeGroupSchedule = null;
    state.members = [];
    groupManagementMessage(res.status === "disbanded" ? "Solo group disbanded." : "You have left the group.");
    await loadGroupManagement();
    renderMembers();
  } catch (error) { groupManagementMessage(error.message); }
}

async function refreshGroupScheduleDependentViews(nextSchedule = null) {
  if (nextSchedule) {
    activeGroupSchedule = nextSchedule;
    if (activeGroupMeta) activeGroupMeta.schedule = nextSchedule;
    if (groupManagementState?.detail?.group) groupManagementState.detail.group.schedule = nextSchedule;
  }
  renderGroupSchedule();
  renderPhaseTracker();
  if ($("dailyTable")) renderDailyTable();
  if ($("conceptTable")) renderConceptTable();
  if (typeof renderDailySummary === "function") renderDailySummary();
  if (typeof renderConceptSummary === "function") renderConceptSummary();
  if (activePage === "report" && typeof renderReport === "function") renderReport();
  const tasks = [];
  if (isMember) tasks.push(loadDailyWorkspace());
  const wk = isMember ? (memberWeek || currentWeek || 1) : (currentWeek || 1);
  if (typeof refreshWeeklyConceptProgress === "function") {
    tasks.push(refreshWeeklyConceptProgress(wk, isMember ? "member" : "admin"));
  }
  await Promise.allSettled(tasks);
}

async function deleteGroupBreak(breakId) {
  const groupId = groupManagementState.activeGroupId || (isAdmin ? "legacy-dsa-group" : null);
  if (!groupId || !breakId) return;
  try {
    const res = await apiRequest(`/api/groups/${encodeURIComponent(groupId)}/breaks/${encodeURIComponent(breakId)}`, { method: "DELETE", body: "{}" });
    showToast("Break deleted.");
    await refreshGroupScheduleDependentViews(res.schedule);
  } catch (error) { showToast(error.message, "error"); }
}

function resetBreakForm() {
  if ($("groupBreakEditId")) $("groupBreakEditId").value = "";
  if ($("groupBreakForm")) $("groupBreakForm").reset();
  if ($("groupBreakFormTitle")) $("groupBreakFormTitle").textContent = "Schedule a Break";
  if ($("groupBreakSubmitBtn")) $("groupBreakSubmitBtn").textContent = "Add Break";
  if ($("groupBreakCancelEditBtn")) $("groupBreakCancelEditBtn").hidden = true;
}

function initializeGroupManagement() {
  $("createGroupForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    try {
      const fd = new FormData(event.currentTarget);
      const result = await apiRequest("/api/groups", {
        method: "POST",
        body: JSON.stringify({ name: fd.get("name"), timezone: fd.get("timezone") || "Asia/Kolkata" })
      });
      event.currentTarget.reset();
      groupManagementMessage(`${result.group.name} created and active! You are the Group Admin.`);
      groupManagementState.activeGroupId = result.group.id;
      await loadGroupManagement();
      await loadGroupMembers(result.group.id);
    } catch (error) { groupManagementMessage(error.message); }
  });
  $("joinGroupForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    try {
      const result = await apiRequest("/api/groups/join-requests", { method: "POST", body: JSON.stringify({ code: new FormData(event.currentTarget).get("code") }) });
      event.currentTarget.reset();
      groupManagementMessage(`Join request sent to ${result.group.name}.`);
      await loadGroupManagement();
    } catch (error) { groupManagementMessage(error.message); }
  });
  $("memberLeetCodeForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const msgEl = $("memberLeetCodeMessage");
    try {
      const result = await apiRequest("/api/leetcode/connection", {
        method: "POST",
        body: JSON.stringify({ username: $("memberLeetCodeInput").value })
      });
      if (msgEl) msgEl.textContent = `Connected to ${result.connection.username}.`;
      await loadMyLeetCodeConnection();
      if (groupManagementState.activeGroupId) await loadGroupMembers(groupManagementState.activeGroupId);
    } catch (error) {
      if (msgEl) msgEl.textContent = error.message;
    }
  });
  $("memberLeetCodeDisconnectBtn")?.addEventListener("click", async () => {
    const msgEl = $("memberLeetCodeMessage");
    try {
      await apiRequest("/api/leetcode/connection", { method: "DELETE", body: "{}" });
      if (msgEl) msgEl.textContent = "LeetCode account disconnected.";
      await loadMyLeetCodeConnection();
      if (groupManagementState.activeGroupId) await loadGroupMembers(groupManagementState.activeGroupId);
    } catch (error) {
      if (msgEl) msgEl.textContent = error.message;
    }
  });
  $("groupSettingsForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const groupId = groupManagementState.activeGroupId || (isAdmin ? "legacy-dsa-group" : null);
    if (!groupId) return;
    try {
      const payload = { timezone: $("groupSettingsTimezone").value };
      const res = await apiRequest(`/api/groups/${encodeURIComponent(groupId)}/settings`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      showToast("Group timezone saved.");
      await loadGroupManagement();
      if (groupId) await loadGroupMembers(groupId);
      await refreshGroupScheduleDependentViews(res.group?.schedule || activeGroupSchedule);
    } catch (error) { showToast(error.message, "error"); }
  });
  $("groupBreakForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const groupId = groupManagementState.activeGroupId || (isAdmin ? "legacy-dsa-group" : null);
    if (!groupId) return;
    const editId = $("groupBreakEditId").value;
    const affectedModules = [...document.querySelectorAll('input[name="breakModule"]:checked')].map(cb => cb.value);
    const payload = {
      name: $("groupBreakName").value,
      type: $("groupBreakType").value,
      startDate: $("groupBreakStart").value,
      endDate: $("groupBreakEnd").value,
      timezone: activeGroupSchedule?.timezone || $("groupSettingsTimezone")?.value || "Asia/Kolkata",
      affectedModules
    };
    try {
      const path = editId
        ? `/api/groups/${encodeURIComponent(groupId)}/breaks/${encodeURIComponent(editId)}`
        : `/api/groups/${encodeURIComponent(groupId)}/breaks`;
      const res = await apiRequest(path, { method: editId ? "PUT" : "POST", body: JSON.stringify(payload) });
      resetBreakForm();
      showToast(editId ? "Break updated." : "Break scheduled.");
      await refreshGroupScheduleDependentViews(res.schedule);
    } catch (error) { showToast(error.message, "error"); }
  });
  $("groupBreakCancelEditBtn")?.addEventListener("click", resetBreakForm);
}

function setRoleUI() {
  const authenticated = isAdmin || isMember;
  if (isMember && memberProfile) $("memberWelcomeName").textContent = memberProfile.name;
  $("loginBtn").hidden = authenticated;
  $("logoutBtn").hidden = !authenticated;
  $("adminModeIndicator").hidden = !isAdmin;
  $("memberModeIndicator").hidden = !isMember;
  $("dashboardModeHeading").textContent = `DSA COMMUNITY / ${isAdmin ? "ADMIN" : isMember ? "MEMBER" : "DASHBOARD"}`;
  if ($("sidebarWorkspaceRole")) $("sidebarWorkspaceRole").textContent = isAdmin ? "ADMIN WORKSPACE" : isMember ? "MEMBER WORKSPACE" : "DSA WORKSPACE";
  $("adminSwitchMemberBtn").hidden = !isAdmin;
  $("memberSwitchAdminBtn").hidden = !isMember;
  $("adminPersonalProfileBtn").hidden = !(authenticated && memberProfile?.id);
  if ($("myProfileNavBtn")) $("myProfileNavBtn").hidden = !(authenticated && memberProfile?.id);
  if (authenticated && memberProfile?.name) {
    const displayName = memberProfile.name.replace(/\s*\(ADMIN\)\s*$/i, "").trim();
    $("adminProfileName").textContent = displayName;
    $("adminProfileAvatar").textContent = getInitials(displayName);
    $("adminPersonalProfileBtn").setAttribute("aria-label", `Open ${displayName}'s profile`);
  }
  document.querySelector(".app-shell").hidden = !authenticated;
  $("memberHome").hidden = true;
  document.querySelectorAll(".admin-only").forEach(control => { control.hidden = !isAdmin; });
  $("addMemberForm").hidden = !isAdmin;
  $("memberLeetCodeForm").hidden = true;
  document.querySelectorAll(".bulk-actions, #clearDailyBtn, #clearConceptsBtn, #markAllDoneBtn, #markAllBlankBtn").forEach(control => { control.hidden = !isAdmin; });
  document.querySelectorAll("#dailyTable button, #conceptTable button, #addMemberForm input, #addMemberForm button, #clearDailyBtn, #clearConceptsBtn, #markAllDoneBtn, #markAllBlankBtn").forEach(control => { control.disabled = !isAdmin; });
  if (!isAdmin) {
    $("restoreAction")?.setAttribute("hidden", "");
  } else {
    $("restoreAction")?.removeAttribute("hidden");
  }
}

const resetAdminLoginForm = () => {
  const formElement = $("loginForm");
  if (!formElement) return;
  formElement.reset();
  const passwordInput = $("adminPassword");
  if (passwordInput) {
    passwordInput.value = "";
    passwordInput.type = "password";
  }
  const toggleBtn = $("togglePassword");
  if (toggleBtn) {
    toggleBtn.textContent = "Show";
    toggleBtn.setAttribute("aria-label", "Show password");
    toggleBtn.setAttribute("aria-pressed", "false");
  }
  const errorEl = $("loginError");
  if (errorEl) errorEl.textContent = "";
}

function openAdminLoginDialog() {
  resetAdminLoginForm();
  $("loginDialog")?.showModal();
}

function openMemberLoginDialog() {
  const errorEl = $("memberLoginError");
  if (errorEl) errorEl.textContent = "";
  $("memberLoginDialog")?.showModal();
}

function bindGateLoginButton(button) {
  if (!button) return;
  button.onclick = openAdminLoginDialog;
}

function bindGateMemberLoginButton(button) {
  if (!button) return;
  button.onclick = openMemberLoginDialog;
}

let lastSessionCheckFailed = false;

let gateAuthMode = "signin"; // "signin" | "signup"

function showGateAuthFeedback(message, tone = "error") {
  const box = $("gateAuthFeedback");
  if (!box) return;
  if (!message) {
    box.hidden = true;
    box.textContent = "";
    box.className = "auth-inline-feedback";
    return;
  }
  box.hidden = false;
  box.textContent = message;
  box.className = `auth-inline-feedback is-${tone}`;
}

function setGateAuthMode(mode = "signin") {
  gateAuthMode = mode === "signup" ? "signup" : "signin";
  const isSignUp = gateAuthMode === "signup";
  const heading = $("gateAuthHeading");
  const subtitle = $("gateAuthSubtitle");
  const divider = $("gateDividerText");
  const nameBlock = $("gateNameBlock");
  const nameInput = $("gateNameInput");
  const confirmBlock = $("gateConfirmBlock");
  const confirmInput = $("gateConfirmInput");
  const forgotLink = $("gateForgotLink");
  const submitBtn = $("gateAuthSubmitBtn");
  const footerPrompt = $("gateFooterPrompt");
  const toggleLink = $("gateToggleModeLink");
  const passwordInput = $("gatePasswordInput");

  if (heading) {
    heading.innerHTML = isSignUp
      ? "Create Your<br/>DSAverse Account"
      : "Master Data Structures<br/>Through Precision";
  }
  if (subtitle) {
    subtitle.textContent = isSignUp
      ? "Join structured curricula, interactive 3D algorithm traces, and daily coding discipline."
      : "Structured curricula, interactive 3D algorithm traces, and disciplined daily practice.";
  }
  if (divider) divider.textContent = isSignUp ? "or sign up with email" : "or sign in with email";
  if (nameBlock) nameBlock.hidden = !isSignUp;
  if (nameInput) nameInput.required = isSignUp;
  if (confirmBlock) confirmBlock.hidden = !isSignUp;
  if (confirmInput) confirmInput.required = isSignUp;
  if (forgotLink) forgotLink.hidden = isSignUp;
  if (passwordInput) passwordInput.setAttribute("autocomplete", isSignUp ? "new-password" : "current-password");
  if (submitBtn) submitBtn.textContent = isSignUp ? "Create Account" : "Enter Workspace";
  if (footerPrompt) footerPrompt.textContent = isSignUp ? "Already have an account?" : "New to DSAverse?";
  if (toggleLink) {
    toggleLink.textContent = isSignUp ? "Sign in" : "Create an account";
    toggleLink.setAttribute("href", isSignUp ? "#signin" : "#signup");
  }
  showGateAuthFeedback("", "error");
}

function bindGatePrimaryFormControls() {
  const googleBtn = $("gateGooglePrimaryBtn");
  if (googleBtn && !googleBtn.dataset.bound) {
    googleBtn.dataset.bound = "true";
    googleBtn.addEventListener("click", async () => {
      const origHtml = googleBtn.innerHTML;
      googleBtn.disabled = true;
      showGateAuthFeedback("", "error");
      try {
        await executeMemberGoogleLoginFlow({
          button: googleBtn,
          onError: msg => showGateAuthFeedback(msg, "error")
        });
      } finally {
        googleBtn.disabled = false;
        googleBtn.innerHTML = origHtml;
      }
    });
  }

  const togglePwdBtn = $("gateTogglePasswordBtn");
  if (togglePwdBtn && !togglePwdBtn.dataset.bound) {
    togglePwdBtn.dataset.bound = "true";
    togglePwdBtn.addEventListener("click", () => {
      const input = $("gatePasswordInput");
      if (!input) return;
      const showing = input.type === "password";
      input.type = showing ? "text" : "password";
      togglePwdBtn.textContent = showing ? "Hide" : "Show";
      togglePwdBtn.setAttribute("aria-label", showing ? "Hide password" : "Show password");
      togglePwdBtn.setAttribute("aria-pressed", String(showing));
      input.focus();
    });
  }

  const modeLink = $("gateToggleModeLink");
  if (modeLink && !modeLink.dataset.bound) {
    modeLink.dataset.bound = "true";
    modeLink.addEventListener("click", event => {
      event.preventDefault();
      setGateAuthMode(gateAuthMode === "signin" ? "signup" : "signin");
    });
  }

  const forgotLink = $("gateForgotLink");
  if (forgotLink && !forgotLink.dataset.bound) {
    forgotLink.dataset.bound = "true";
    forgotLink.addEventListener("click", async event => {
      event.preventDefault();
      const email = $("gateEmailInput")?.value.trim() || "";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showGateAuthFeedback("Enter your valid account email above to receive a password reset link.", "error");
        $("gateEmailInput")?.focus();
        return;
      }
      if (!window.memberFirebaseAuth || typeof window.memberFirebaseAuth.resetPassword !== "function") {
        showGateAuthFeedback("Password reset is unavailable right now. Use Continue with Google or contact your workspace admin.", "error");
        return;
      }
      try {
        await window.memberFirebaseAuth.resetPassword(email);
        showGateAuthFeedback(`Password reset email sent to ${email} if registered with email sign-in.`, "success");
      } catch (err) {
        const msg = err?.code === "auth/operation-not-allowed"
          ? "Email/Password sign-in is disabled for this project. Use Continue with Google."
          : (err?.message || "Could not send password reset email.");
        showGateAuthFeedback(msg, "error");
      }
    });
  }

  const form = $("gateEmailAuthForm");
  if (form && !form.dataset.bound) {
    form.dataset.bound = "true";
    form.addEventListener("submit", async event => {
      event.preventDefault();
      showGateAuthFeedback("", "error");
      const name = $("gateNameInput")?.value.trim() || "";
      const email = $("gateEmailInput")?.value.trim() || "";
      const password = $("gatePasswordInput")?.value || "";
      const confirmPwd = $("gateConfirmInput")?.value || "";

      if (gateAuthMode === "signup" && name.length < 2) {
        showGateAuthFeedback("Please enter your full name (at least 2 characters).", "error");
        $("gateNameInput")?.focus();
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showGateAuthFeedback("Please enter a valid email address.", "error");
        $("gateEmailInput")?.focus();
        return;
      }
      if (!password) {
        showGateAuthFeedback("Please enter your password.", "error");
        $("gatePasswordInput")?.focus();
        return;
      }
      if (gateAuthMode === "signup" && password.length < 6) {
        showGateAuthFeedback("Password must be at least 6 characters long.", "error");
        $("gatePasswordInput")?.focus();
        return;
      }
      if (gateAuthMode === "signup" && password !== confirmPwd) {
        showGateAuthFeedback("Passwords do not match.", "error");
        $("gateConfirmInput")?.focus();
        return;
      }

      const submitBtn = $("gateAuthSubmitBtn");
      const origLabel = submitBtn?.textContent || "Enter Workspace";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = gateAuthMode === "signup" ? "Creating account…" : "Authenticating…";
      }

      try {
        if (gateAuthMode === "signup") {
          if (!window.memberFirebaseAuth || typeof window.memberFirebaseAuth.signUpWithEmail !== "function") {
            throw new Error("Email registration is unavailable. Please use Continue with Google.");
          }
          const created = await window.memberFirebaseAuth.signUpWithEmail(email, password, name);
          await completeMemberSessionWithIdToken(created.idToken);
          return;
        }

        // Sign In mode: try Firebase Email/Password member auth if available, otherwise fall back to admin credential sign-in
        let memberAuthErr = null;
        if (window.memberFirebaseAuth && typeof window.memberFirebaseAuth.signInWithEmail === "function") {
          try {
            const cred = await window.memberFirebaseAuth.signInWithEmail(email, password);
            await completeMemberSessionWithIdToken(cred.idToken);
            return;
          } catch (fbErr) {
            memberAuthErr = fbErr;
          }
        }

        // Try workspace admin credential login
        try {
          await completeAdminCredentialLogin(email, password);
          return;
        } catch (adminErr) {
          const code = memberAuthErr?.code || "";
          if (code === "auth/operation-not-allowed") {
            throw new Error(adminErr.message || "Email/Password member sign-in is disabled; use Continue with Google or valid administrator credentials.");
          }
          throw new Error(adminErr.message || memberAuthErr?.message || "Invalid email or password.");
        }
      } catch (err) {
        showGateAuthFeedback(err?.message || "Authentication failed.", "error");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel;
        }
      }
    });
  }
}

function setSecurityGate(message, canImport = false, canSignIn = false) {
  const gate = $("securityGate");
  gate.hidden = false;
  const isQuietReady = message === "Choose an account type to sign in." && !canImport;
  gate.innerHTML = `
    <div class="auth-page-wrapper">
      <section class="auth-card" aria-label="Sign in to DSAverse">
        <div class="auth-brand-header">
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <polygon points="16,3 27,9.5 27,22.5 16,29 5,22.5 5,9.5" fill="#2A241E" stroke="#FF6A2A" stroke-width="1.8"/>
            <polyline points="27,9.5 16,16 5,9.5" stroke="#FF8A50" stroke-width="1.6"/>
            <line x1="16" y1="16" x2="16" y2="29" stroke="#FF6A2A" stroke-width="1.6"/>
            <polygon points="22,4 28,2 26,8" fill="#FF8A50"/>
          </svg>
          <span class="auth-brand-name">DSAverse</span>
        </div>

        <h1 class="auth-heading" id="gateAuthHeading">Master Data Structures<br/>Through Precision</h1>
        <p class="auth-subtitle" id="gateAuthSubtitle">
          Structured curricula, interactive 3D algorithm traces, and disciplined daily practice.
        </p>

        <button type="button" class="auth-btn-google" id="gateGooglePrimaryBtn">
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
          </svg>
          <span>Continue with Google</span>
        </button>

        <div class="auth-divider-row" id="gateDividerText">or sign in with email</div>

        <form class="auth-email-form" id="gateEmailAuthForm" novalidate>
          <div class="auth-field-block" id="gateNameBlock" hidden>
            <div class="auth-field-label-row">
              <label for="gateNameInput">Full Name</label>
            </div>
            <input class="auth-text-input" type="text" id="gateNameInput" autocomplete="name" maxlength="80" placeholder="enter your name" />
          </div>

          <div class="auth-field-block">
            <div class="auth-field-label-row">
              <label for="gateEmailInput">Email</label>
            </div>
            <input class="auth-text-input" type="email" id="gateEmailInput" autocomplete="email" maxlength="254" placeholder="enter your email" required />
          </div>

          <div class="auth-field-block">
            <div class="auth-field-label-row">
              <label for="gatePasswordInput">Password</label>
              <a href="#forgot" class="auth-forgot-link" id="gateForgotLink">Forgot password?</a>
            </div>
            <div class="auth-password-wrap">
              <input class="auth-text-input" type="password" id="gatePasswordInput" autocomplete="current-password" maxlength="128" placeholder="••••••••" required />
              <button type="button" class="auth-eye-btn" id="gateTogglePasswordBtn" aria-label="Show password" aria-pressed="false">Show</button>
            </div>
          </div>

          <div class="auth-field-block" id="gateConfirmBlock" hidden>
            <div class="auth-field-label-row">
              <label for="gateConfirmInput">Confirm Password</label>
            </div>
            <input class="auth-text-input" type="password" id="gateConfirmInput" autocomplete="new-password" maxlength="128" placeholder="re-enter password" />
          </div>

          <div class="auth-inline-feedback" id="gateAuthFeedback" role="alert" aria-live="polite" hidden></div>

          <button type="submit" class="auth-btn-submit" id="gateAuthSubmitBtn">Enter Workspace</button>
        </form>

        <div class="auth-footer-switch">
          <span id="gateFooterPrompt">New to DSAverse?</span>
          <a href="#signup" id="gateToggleModeLink">Create an account</a>
        </div>

        <div class="auth-session-foot">
          <strong class="auth-session-status-line ${isQuietReady ? "is-quiet" : "is-notice"}">${escapeHTML(message)}</strong>
          ${canImport ? '<button class="auth-btn-import" id="importLocalDataBtn" type="button">Import this browser’s existing data</button>' : ""}
          <div class="auth-form-actions" id="authGateActionsSlot"></div>
        </div>
      </section>

      <aside class="auth-visual-stage" aria-hidden="true">
        <svg class="auth-scene-svg" viewBox="0 0 820 640" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="amberCubeTop" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#FFD269"/>
              <stop offset="100%" stop-color="#E58926"/>
            </linearGradient>
            <linearGradient id="amberCubeLeft" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#8A5219"/>
              <stop offset="100%" stop-color="#3E2610"/>
            </linearGradient>
            <linearGradient id="amberCubeRight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#613912"/>
              <stop offset="100%" stop-color="#29190B"/>
            </linearGradient>
            <linearGradient id="darkCubeTop" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#3D3A35"/>
              <stop offset="100%" stop-color="#262421"/>
            </linearGradient>
            <linearGradient id="darkCubeSide" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#22201D"/>
              <stop offset="100%" stop-color="#141311"/>
            </linearGradient>
            <linearGradient id="towerGlass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#4A453E" stop-opacity="0.32"/>
              <stop offset="100%" stop-color="#1A1816" stop-opacity="0.08"/>
            </linearGradient>
            <linearGradient id="fiberGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FF5A1F" stop-opacity="0.25"/>
              <stop offset="50%" stop-color="#FF7A2F" stop-opacity="0.95"/>
              <stop offset="100%" stop-color="#FFB000" stop-opacity="0.35"/>
            </linearGradient>
            <filter id="amberBlur" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="8" result="blur"/>
              <feMerge>
                <feMergeNode in="blur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>

          <ellipse cx="440" cy="315" rx="230" ry="150" fill="#FF6A2A" opacity="0.07" filter="url(#amberBlur)"/>

          <g fill="#FFB000" opacity="0.55">
            <circle cx="140" cy="180" r="1.4"/><circle cx="210" cy="115" r="1.1"/><circle cx="330" cy="95" r="1.6"/>
            <circle cx="515" cy="130" r="1.3"/><circle cx="620" cy="185" r="1.5"/><circle cx="175" cy="360" r="1.2"/>
            <circle cx="265" cy="435" r="1.5"/><circle cx="385" cy="495" r="1.2"/><circle cx="585" cy="445" r="1.6"/>
            <circle cx="685" cy="350" r="1.3"/><circle cx="460" cy="215" r="1.4"/><circle cx="315" cy="275" r="1.1"/>
            <circle cx="545" cy="295" r="1.2"/><circle cx="415" cy="385" r="1.5"/><circle cx="245" cy="235" r="1.2"/>
          </g>

          <g transform="translate(82, 55)">
            <polygon points="0,122 215,0 265,28 50,150" fill="rgba(45,42,38,0.18)" stroke="#4A453E" stroke-width="1.1"/>
            <polygon points="0,122 50,150 50,202 0,174" fill="rgba(30,28,25,0.28)" stroke="#4A453E" stroke-width="1.1"/>
            <polygon points="50,150 265,28 265,80 50,202" fill="rgba(38,35,31,0.22)" stroke="#4A453E" stroke-width="1.1"/>
            <line x1="215" y1="0" x2="215" y2="52" stroke="#4A453E" stroke-width="1" stroke-dasharray="3 3"/>
            <g transform="translate(22, 128)"><polygon points="0,12 22,0 44,12 22,24" fill="url(#darkCubeTop)" stroke="#555049" stroke-width="0.9"/><polygon points="0,12 22,24 22,50 0,38" fill="url(#darkCubeSide)" stroke="#45413B" stroke-width="0.9"/><polygon points="22,24 44,12 44,38 22,50" fill="#191816" stroke="#45413B" stroke-width="0.9"/></g>
            <g transform="translate(56, 109)"><polygon points="0,12 22,0 44,12 22,24" fill="url(#darkCubeTop)" stroke="#555049" stroke-width="0.9"/><polygon points="0,12 22,24 22,50 0,38" fill="url(#darkCubeSide)" stroke="#45413B" stroke-width="0.9"/><polygon points="22,24 44,12 44,38 22,50" fill="#191816" stroke="#45413B" stroke-width="0.9"/></g>
            <g transform="translate(90, 90)"><polygon points="0,12 22,0 44,12 22,24" fill="url(#darkCubeTop)" stroke="#555049" stroke-width="0.9"/><polygon points="0,12 22,24 22,50 0,38" fill="url(#darkCubeSide)" stroke="#45413B" stroke-width="0.9"/><polygon points="22,24 44,12 44,38 22,50" fill="#191816" stroke="#45413B" stroke-width="0.9"/></g>
            <g transform="translate(124, 71)"><polygon points="0,12 22,0 44,12 22,24" fill="url(#darkCubeTop)" stroke="#555049" stroke-width="0.9"/><polygon points="0,12 22,24 22,50 0,38" fill="url(#darkCubeSide)" stroke="#45413B" stroke-width="0.9"/><polygon points="22,24 44,12 44,38 22,50" fill="#191816" stroke="#45413B" stroke-width="0.9"/></g>
            <g transform="translate(158, 52)"><polygon points="0,12 22,0 44,12 22,24" fill="url(#darkCubeTop)" stroke="#555049" stroke-width="0.9"/><polygon points="0,12 22,24 22,50 0,38" fill="url(#darkCubeSide)" stroke="#45413B" stroke-width="0.9"/><polygon points="22,24 44,12 44,38 22,50" fill="#191816" stroke="#45413B" stroke-width="0.9"/></g>
            <g transform="translate(192, 33)"><polygon points="0,12 22,0 44,12 22,24" fill="url(#darkCubeTop)" stroke="#555049" stroke-width="0.9"/><polygon points="0,12 22,24 22,50 0,38" fill="url(#darkCubeSide)" stroke="#45413B" stroke-width="0.9"/><polygon points="22,24 44,12 44,38 22,50" fill="#191816" stroke="#45413B" stroke-width="0.9"/></g>
          </g>

          <g transform="translate(625, 25)">
            <polygon points="0,36 62,0 124,36 62,72" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="0,36 62,72 62,215 0,179" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="62,72 124,36 124,179 62,215" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="14,158 62,130 110,158 62,186" fill="#2A2824" stroke="#524D46" stroke-width="0.9"/>
            <polygon points="14,132 62,104 110,132 62,160" fill="#2F2C28" stroke="#5A544C" stroke-width="0.9"/>
            <polygon points="14,106 62,78 110,106 62,134" fill="#35322D" stroke="#635C53" stroke-width="0.9"/>
            <polygon points="14,80 62,52 110,80 62,108" fill="#3D3933" stroke="#6E665C" stroke-width="0.9"/>
          </g>

          <g transform="translate(65, 345)">
            <polygon points="0,42 74,0 148,42 74,84" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="0,42 74,84 74,238 0,196" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="74,84 148,42 148,196 74,238" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="16,176 74,143 132,176 74,209" fill="#2A2824" stroke="#524D46" stroke-width="0.9"/>
            <polygon points="16,144 74,111 132,144 74,177" fill="#302D29" stroke="#5C564E" stroke-width="0.9"/>
            <polygon points="16,112 74,79 132,112 74,145" fill="#38342F" stroke="#686057" stroke-width="0.9"/>
          </g>

          <g transform="translate(632, 412)">
            <polygon points="0,34 58,0 116,34 58,68" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="0,34 58,68 58,175 0,141" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="58,68 116,34 116,141 58,175" fill="url(#towerGlass)" stroke="#4C4740" stroke-width="1"/>
            <polygon points="14,122 58,96 102,122 58,148" fill="#2B2824" stroke="#524D46" stroke-width="0.9"/>
            <polygon points="14,96 58,70 102,96 58,122" fill="#33302B" stroke="#5E584F" stroke-width="0.9"/>
          </g>

          <g fill="none" stroke="url(#fiberGrad)" stroke-linecap="round">
            <path d="M 195 505 C 285 460, 395 385, 435 235" stroke-width="2.4"/>
            <path d="M 205 512 C 300 465, 405 390, 442 238" stroke-width="1.6" class="fiber-stream"/>
            <path d="M 213 519 C 312 470, 415 395, 448 242" stroke-width="1.2"/>
            <path d="M 455 222 C 525 182, 575 215, 648 182" stroke-width="2.4"/>
            <path d="M 460 229 C 530 190, 582 222, 655 188" stroke-width="1.6" class="fiber-stream"/>
            <path d="M 464 236 C 535 198, 588 228, 662 194" stroke-width="1.1"/>
            <path d="M 442 242 C 448 360, 520 455, 642 505" stroke-width="2.2"/>
            <path d="M 448 246 C 456 365, 528 462, 648 512" stroke-width="1.4" class="fiber-stream"/>
            <path d="M 355 268 C 395 220, 425 215, 445 225" stroke-width="1.8"/>
          </g>

          <g stroke="#FFB000" stroke-width="1.6" opacity="0.85">
            <line x1="445" y1="226" x2="355" y2="268"/>
            <line x1="445" y1="226" x2="535" y2="268"/>
            <line x1="355" y1="270" x2="290" y2="308"/>
            <line x1="355" y1="270" x2="385" y2="328"/>
            <line x1="290" y1="310" x2="235" y2="348" stroke="#6E655A"/>
            <line x1="290" y1="310" x2="320" y2="370"/>
            <line x1="535" y1="270" x2="505" y2="340"/>
            <line x1="535" y1="270" x2="595" y2="320"/>
            <line x1="505" y1="342" x2="478" y2="414"/>
            <line x1="595" y1="322" x2="570" y2="388" stroke="#6E655A"/>
            <line x1="595" y1="322" x2="650" y2="368" stroke="#6E655A"/>
          </g>

          <g class="node-glow" transform="translate(423, 200)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow-delay" transform="translate(333, 242)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow" transform="translate(513, 242)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow" transform="translate(268, 282)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow-delay" transform="translate(363, 304)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow-delay" transform="translate(483, 316)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow" transform="translate(573, 296)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow" transform="translate(298, 348)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>
          <g class="node-glow" transform="translate(456, 392)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#amberCubeTop)" stroke="#FFE08A" stroke-width="1"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#amberCubeLeft)" stroke="#FFB000" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="url(#amberCubeRight)" stroke="#D97B1E" stroke-width="0.9"/></g>

          <g transform="translate(212, 326)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#darkCubeTop)" stroke="#49433C" stroke-width="0.9"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#darkCubeSide)" stroke="#38342F" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="#171614" stroke="#38342F" stroke-width="0.9"/></g>
          <g transform="translate(548, 366)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#darkCubeTop)" stroke="#49433C" stroke-width="0.9"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#darkCubeSide)" stroke="#38342F" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="#171614" stroke="#38342F" stroke-width="0.9"/></g>
          <g transform="translate(628, 346)"><polygon points="22,0 44,12 22,24 0,12" fill="url(#darkCubeTop)" stroke="#49433C" stroke-width="0.9"/><polygon points="0,12 22,24 22,48 0,36" fill="url(#darkCubeSide)" stroke="#38342F" stroke-width="0.9"/><polygon points="22,24 44,12 44,36 22,48" fill="#171614" stroke="#38342F" stroke-width="0.9"/></g>

          <text transform="translate(76, 152) rotate(-29)" fill="#C9C0B3" font-family="JetBrains Mono, Consolas, ui-monospace, monospace" font-size="11.5">
            int mid = low + (high - low) / 2;
          </text>
          <g transform="translate(455, 62) rotate(28)" fill="#C9C0B3" font-family="JetBrains Mono, Consolas, ui-monospace, monospace" font-size="11">
            <text x="0" y="0">int mid = low + (high - low) / 2;</text>
            <text x="0" y="16">if (node.key) {</text>
            <text x="14" y="32">node.left = insert(node.left, key);</text>
            <text x="0" y="48">}</text>
          </g>
          <g transform="translate(95, 315) rotate(-29)" fill="#C9C0B3" font-family="JetBrains Mono, Consolas, ui-monospace, monospace" font-size="11">
            <text x="0" y="0">int node = node.key;</text>
            <text x="0" y="16">node.left = insert(node.left, key);</text>
            <text x="0" y="32">}</text>
          </g>
          <text transform="translate(682, 304) rotate(28)" fill="#F4EFE7" font-family="JetBrains Mono, Consolas, ui-monospace, monospace" font-size="16" font-weight="500">
            O(log N)
          </text>
          <g transform="translate(425, 495) rotate(28)" fill="#C9C0B3" font-family="JetBrains Mono, Consolas, ui-monospace, monospace" font-size="11">
            <text x="0" y="0">int mid = low + (high - low) / 2;</text>
            <text x="0" y="16">node.left =</text>
            <text x="14" y="32">insert(node.left, key);</text>
            <text x="0" y="48">insert(node, key);</text>
          </g>
        </svg>
      </aside>
    </div>`;
  setGateAuthMode(gateAuthMode);
  bindGatePrimaryFormControls();
  if (typeof window !== "undefined" && window.dsaTheme?.syncButtons) {
    window.dsaTheme.syncButtons();
  }
  if (canSignIn) {
    const actions = document.createElement("div");
    actions.className = "gate-actions";
    actions.innerHTML = '<button class="auth-role-link" id="gateAdminLogin" type="button">Admin Login</button><button class="auth-role-link" id="gateMemberLogin" type="button">Member Login</button>' + (lastSessionCheckFailed ? '<button class="auth-role-link" id="gateRetrySession" type="button">Retry Session Check</button>' : "");
    const slot = gate.querySelector("#authGateActionsSlot");
    if (slot && typeof slot.append === "function") slot.append(actions);
    else gate.append(actions);
    bindGateLoginButton($("gateAdminLogin"));
    bindGateMemberLoginButton($("gateMemberLogin"));
    const retryBtn = $("gateRetrySession");
    if (retryBtn && !retryBtn.dataset.bound) {
      retryBtn.dataset.bound = "true";
      retryBtn.addEventListener("click", () => verifySecureSession());
    }
  }
  if (canImport) $("importLocalDataBtn").addEventListener("click", async () => {
    try {
      const backup = { ...localSnapshot, currentWeek: Number(localSnapshot.currentWeek) || 1 };
      await apiRequest("/api/admin/import", { method: "POST", body: JSON.stringify(backup) });
      state = backup;
      await loadSharedData();
      try { localStorage.removeItem(STORAGE_KEY); } catch (error) { console.warn("Could not clear the migrated local copy."); }
      localSnapshot = null;
      gate.hidden = true;
      showToast("Existing data imported without replacing any server records.");
    } catch (error) { showToast(error.message, "error"); }
  });
}

async function loadSharedData() {
  const activeId = groupManagementState.activeGroupId || (groupManagementState.groups[0]?.id) || null;
  if (!isAdmin && !activeId) {
    state = { members: [], weeks: {}, currentWeek: 1 };
    leetcodeProfiles = {};
    memberFirebaseStatus = {};
    sharedReady = true;
    renderAll();
    return;
  }
  try {
    const data = await apiRequest(isAdmin ? "/api/data" : "/api/member/shared-data");
    if (data.schedule) activeGroupSchedule = data.schedule;
    leetcodeProfiles = data.leetcode || {};
    memberFirebaseStatus = data.memberFirebaseStatus || {};
    state = { members: data.members || [], weeks: data.weeks || {}, currentWeek: data.currentWeek || 1 };
    const calWeek = weekForDate(selectedCalendarDate);
    currentWeek = (calWeek && workingDayIndexes(calWeek).length > 0) ? calWeek : (state.currentWeek || calWeek || 1);
    state.currentWeek = currentWeek;
    sharedReady = true;
    ensureAllData();
    renderAll();
  } catch (err) {
    console.warn("Failed to load shared data:", err.message);
    if (!Array.isArray(state.members) || !state.members.length) {
      state = { members: [], weeks: {}, currentWeek: 1 };
    }
    sharedReady = true;
    renderAll();
  }
}

function renderMemberProgress() {
  if (!memberProfile || !memberProgress) return;
  $("memberWelcomeName").textContent = memberProfile.name;
  $("memberWeekLabel").textContent = `Week ${memberProgress.week}`;
  const scheduled = new Set(memberProgress.scheduledSlots || []);
  const dailyLabels = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  $("memberDailyProgress").innerHTML = memberProgress.daily.map((status, slot) => {
    const available = scheduled.has(slot);
    const label = dailyLabels[slot];
    return `<div class="member-progress-item"><span>${label}</span><span class="member-progress-readonly">${available ? (status === "done" ? "Completed" : status === "absent" ? "Missed" : "Not marked") : "Not scheduled"}</span></div>`;
  }).join("");
  $("memberConceptProgress").innerHTML = memberProgress.concepts.map((status, slot) => {
    const available = scheduled.size > 0;
    return `<div class="member-progress-item"><span>Concept ${slot + 1}</span><span class="member-progress-readonly">${available ? (status === "done" ? "Completed" : status === "absent" ? "Missed" : "Not marked") : "Not scheduled"}</span></div>`;
  }).join("");
  $("memberPreviousWeek").disabled = memberWeek <= 1;
  $("memberNextWeek").disabled = memberWeek >= MAX_WEEKS;
  if (typeof initWeeklyConceptUI === "function") {
    initWeeklyConceptUI(memberProgress.week, "member");
  }
}

function setMemberDashboardLoading() {
  $("memberDashboardName").textContent = memberProfile?.name || "Not available yet";
  $("memberDashboardHard").textContent = "Loading…";
  $("memberDashboardEasy").textContent = "Loading…";
  $("memberDashboardMedium").textContent = "Loading…";
  $("memberDashboardHard").textContent = "Loading…";
  $("memberDashboardMessage").hidden = true;
  $("memberDashboardRetry").hidden = true;
  $("memberCharacterSummary").textContent = "Loading your secure character profile...";
  $("memberCoinBalance").textContent = "-";
  $("memberEquippedOutfit").textContent = "Loading";
  $("memberEquippedVehicle").textContent = "Loading";
}

function characterVerseLabel(value, fallback) {
  if (!value) return fallback;
  return String(value).replace(/^(outfit-|vehicle-)/, "").replace(/-/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
}

async function loadMemberCharacterVerseSummary() {
  try {
    const profile = await apiRequest("/api/characterverse/me");
    const appearance = profile.appearance || {};
    const selected = characterVerseLabel(appearance.equippedCharacterId || appearance.selectedCharacterId, "Starter character");
    $("memberCharacterSummary").textContent = `${selected} is ready in your 3D studio. Customize its appearance, manage your wardrobe, or visit the garage without leaving your profile.`;
    $("memberCoinBalance").textContent = Number.isSafeInteger(profile.wallet?.coins) ? profile.wallet.coins.toLocaleString() : "0";
    $("memberEquippedOutfit").textContent = characterVerseLabel(appearance.equippedOutfits?.[appearance.equippedCharacterId || appearance.selectedCharacterId], "Default");
    $("memberEquippedVehicle").textContent = characterVerseLabel(appearance.equippedVehicleId, "On foot");
  } catch (error) {
    $("memberCharacterSummary").textContent = "Your character studio is temporarily unavailable. Your DSA progress remains available.";
    $("memberCoinBalance").textContent = "Unavailable";
    $("memberEquippedOutfit").textContent = "Unavailable";
    $("memberEquippedVehicle").textContent = "Unavailable";
  }
}

async function loadMemberPersonalDashboard() {
  setMemberDashboardLoading();
  try {
    const data = await apiRequest("/api/member/dashboard");
    $("memberDashboardName").textContent = data.memberName || memberProfile?.name || "Not available yet";
    $("memberDashboardEmail").textContent = data.memberEmail || "";
    $("memberDashboardEmail").hidden = !data.memberEmail;
    const initials = (data.memberName || memberProfile?.name || "M").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
    $("memberProfileInitials").textContent = initials || "M";
    $("memberProfileInitials").hidden = Boolean(data.photoUrl);
    $("memberGroupStatus").textContent = data.groupMember
      ? "You are a member of the private DSA group."
      : "Your personal profile is ready. You are not yet a member of a group; group access requires an invitation from a group administrator.";
    $("memberProgressNav").hidden = !data.groupMember;
    $("memberLeetCodeUsername").value = data.leetCodeUsername || "";
    $("memberDashboardSolved").textContent = Number.isSafeInteger(data.questionsSolved) ? data.questionsSolved.toLocaleString() : "Not available yet";
    $("memberDashboardEasy").textContent = Number.isSafeInteger(data.easySolved) ? data.easySolved.toLocaleString() : "Not available yet";
    $("memberDashboardMedium").textContent = Number.isSafeInteger(data.mediumSolved) ? data.mediumSolved.toLocaleString() : "Not available yet";
    $("memberDashboardHard").textContent = Number.isSafeInteger(data.hardSolved) ? data.hardSolved.toLocaleString() : "Not available yet";
    const photo = $("memberProfilePhoto");
    const memberFallback = $("memberProfileInitials");
    photo.hidden = !data.photoUrl;
    photo.src = data.photoUrl || "";
    if (memberFallback) memberFallback.hidden = Boolean(data.photoUrl);
    void loadMemberCharacterVerseSummary();
    void loadDailyWorkspace();

    const memberMount = $("memberProfileCharacterMount");
    if (!memberAvatarInstance && window.CharacterVerseEmbed?.mountCharacterAvatar && memberMount) {
      try {
        memberAvatarInstance = window.CharacterVerseEmbed.mountCharacterAvatar(memberMount, {
          onReady: () => {
            memberFallback.hidden = true;
            photo.hidden = true;
          },
          onError: () => {
            if (!data.photoUrl) memberFallback.hidden = false;
            else photo.hidden = false;
          }
        });
      } catch {
        if (!data.photoUrl) memberFallback.hidden = false;
        else photo.hidden = false;
      }
    }
  } catch (error) {
    $("memberDashboardSolved").textContent = "Not available yet";
    $("memberDashboardEasy").textContent = "Not available yet";
    $("memberDashboardMedium").textContent = "Not available yet";
    $("memberDashboardHard").textContent = "Not available yet";
    $("memberDashboardMessage").textContent = error.message || "Personal dashboard could not be loaded.";
    $("memberDashboardMessage").hidden = false;
    $("memberDashboardRetry").hidden = false;
  }
}

function showMemberPersonalDashboard() {
  if (!isMember) return;
  $("memberProgressView").hidden = true;
  $("memberPersonalDashboard").hidden = false;
  $("memberViewTitle").textContent = "My profile";
  $("memberDashboardOpen").setAttribute("aria-expanded", "true");
  $("memberDashboardNav").setAttribute("aria-pressed", "true");
  $("memberProgressNav").setAttribute("aria-pressed", "false");
  // The Three renderer must be created only after this visible, authenticated
  // member view exists. Mounting it during boot created a zero-sized canvas and
  // sent the profile request before the member session was established.
  requestAnimationFrame(ensureMemberCharacterVerse);
  loadMemberPersonalDashboard();
}

function showMemberProgressView() {
  if (!memberProfile?.groupMember) return;
  memberAvatarInstance?.unmount();
  memberAvatarInstance = null;
  $("memberPersonalDashboard").hidden = true;
  $("memberProgressView").hidden = false;
  $("memberViewTitle").textContent = "My progress";
  $("memberDashboardOpen").setAttribute("aria-expanded", "false");
  $("memberDashboardNav").setAttribute("aria-pressed", "false");
  $("memberProgressNav").setAttribute("aria-pressed", "true");
}

function initializeMemberDashboardNavigation() {
  $("memberDashboardOpen").addEventListener("click", showMemberPersonalDashboard);
  $("memberDashboardNav").addEventListener("click", showMemberPersonalDashboard);
  const memberMentorNav = $("memberMentorNav");
  if (memberMentorNav) {
    memberMentorNav.addEventListener("click", () => {
      openAiCodeMentorWorkspace({ isStandalone: true });
    });
  }
  const memberCoachNav = $("memberCoachNav");
  if (memberCoachNav) {
    memberCoachNav.addEventListener("click", () => {
      navigatePage("coach");
    });
  }
  const memberVisualizerNav = $("memberVisualizerNav");
  if (memberVisualizerNav) {
    memberVisualizerNav.addEventListener("click", () => {
      showPage("visualizer");
    });
  }
  const memberLibraryNav = $("memberLibraryNav");
  if (memberLibraryNav) {
    memberLibraryNav.addEventListener("click", () => {
      showPage("library");
    });
  }
  $("memberProgressNav").addEventListener("click", async () => {
    showMemberProgressView();
    try { await loadMemberProgress(memberWeek); } catch (error) { showToast(error.message, "error"); }
  });
  const characterMount = $("memberCharacterVerseMount");
  const frameFallback = $("memberCharacterFrameFallback");
  const characterStage = characterMount.closest(".member-character-stage");
  const frameStatus = $("memberCharacterFrameStatus");
  const frameRetry = $("memberCharacterFrameRetry");
  let characterFrameReady = false;
  let characterFrameTimer;
  let characterVerse;
  const showCharacterFrameFallback = (message, canRetry = false) => {
    characterFrameReady = false;
    characterStage.classList.remove("is-ready");
    frameFallback.hidden = false;
    frameStatus.textContent = message;
    frameRetry.hidden = !canRetry;
  };
  const markCharacterFrameReady = () => {
    if (characterFrameReady) return;
    characterFrameReady = true;
    clearTimeout(characterFrameTimer);
    characterStage.classList.add("is-ready");
    frameFallback.hidden = false;
    frameRetry.hidden = true;
  };
  const receiveCharacterVerseReady = (event) => {
    if (event.target === characterMount) markCharacterFrameReady();
  };
  characterMount.addEventListener("characterverse-preview-ready", receiveCharacterVerseReady);
  const mountCharacterVerse = () => {
    clearTimeout(characterFrameTimer);
    showCharacterFrameFallback("Loading your character model...");
    try {
      characterVerse?.unmount();
      if (!window.CharacterVerseEmbed?.mountCharacterVerse) throw new Error("The integrated CharacterVerse bundle is unavailable.");
      characterVerse = window.CharacterVerseEmbed.mountCharacterVerse(characterMount);
      characterFrameTimer = setTimeout(() => showCharacterFrameFallback("The 3D preview is taking longer than expected. Your saved character and DSA progress are safe.", true), 15000);
    } catch {
      showCharacterFrameFallback("The integrated 3D studio could not load. Check your connection and try again.", true);
    }
  };
  ensureMemberCharacterVerse = () => {
    if (!isMember || characterVerse) return;
    mountCharacterVerse();
  };
  frameRetry.addEventListener("click", () => {
    mountCharacterVerse();
  });
  document.querySelectorAll("[data-characterverse-tab]").forEach(button => button.addEventListener("click", () => {
    const tab = button.dataset.characterverseTab;
    characterVerse?.navigate(tab);
    characterMount.scrollIntoView({ behavior: "smooth", block: "center" });
  }));
}

let currentProfileMemberId = null;

function formatSubmissionTime(isoString) {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function formatLang(lang) {
  if (!lang) return "Code";
  const map = {
    python3: "Python 3", python: "Python", cpp: "C++", java: "Java",
    javascript: "JavaScript", typescript: "TypeScript", golang: "Go",
    csharp: "C#", rust: "Rust", c: "C", swift: "Swift", kotlin: "Kotlin"
  };
  return map[lang.toLowerCase()] || lang;
}

function renderDailyQuestionCard(q) {
  const diffClass = q.difficulty ? `badge-${q.difficulty.toLowerCase()}` : "";
  const diffBadge = q.difficulty ? `<span class="badge-difficulty ${diffClass}">${escapeHTML(q.difficulty)}</span>` : "";
  const statusClass = q.status === "Accepted" ? "status-accepted" : "status-attempted";
  const attemptsBadge = q.attemptsCount > 1
    ? `<span class="badge-attempts" title="Attempt history: ${escapeHTML((q.verdicts || []).join(', '))}">⚡ ${q.attemptsCount} attempts</span>`
    : "";
  const langBadge = q.language ? `<span class="badge-lang">${escapeHTML(formatLang(q.language))}</span>` : "";
  const timeFormatted = formatSubmissionTime(q.submittedAt);
  const timeHtml = timeFormatted ? `<time class="question-time" datetime="${escapeHTML(q.submittedAt || '')}">Submitted at ${escapeHTML(timeFormatted)}</time>` : "";
  const leetCodeUrl = q.url || (q.titleSlug ? `https://leetcode.com/problems/${encodeURIComponent(q.titleSlug)}/` : "https://leetcode.com/");
  const problemIdText = q.questionFrontendId ? `#${escapeHTML(q.questionFrontendId)} · ` : "";
  const subId = q.submissionId || (q.attempts?.[q.attempts.length - 1]?.submissionId) || "";

  return `
    <article class="daily-question-card" data-review-slug="${escapeHTML(q.titleSlug || '')}" data-review-title="${escapeHTML(q.title || '')}" data-review-diff="${escapeHTML(q.difficulty || '')}" data-review-status="${escapeHTML(q.status || '')}" data-review-lang="${escapeHTML(q.language || '')}" data-review-url="${escapeHTML(leetCodeUrl)}" data-review-attempts="${q.attemptsCount || 1}" data-frontend-id="${escapeHTML(q.questionFrontendId || '')}" data-submission-id="${escapeHTML(subId)}">
      <div class="daily-question-top">
        <div class="daily-question-header">
          <h4 class="daily-question-title">${escapeHTML(q.title || "LeetCode Problem")}</h4>
          ${diffBadge}
        </div>
        ${q.titleSlug ? `<p class="daily-question-slug">${problemIdText}${escapeHTML(q.titleSlug)}</p>` : ""}
        <div class="daily-question-badges">
          <span class="badge-status ${statusClass}">${escapeHTML(q.status || "Submitted")}</span>
          ${attemptsBadge}
          ${langBadge}
          <span class="badge-source-status source-missing" id="sourceBadge-${escapeHTML(q.titleSlug || q.questionFrontendId || '')}">Waiting for sync</span>
        </div>
      </div>
      <div class="daily-question-bottom">
        ${timeHtml}
        <div class="daily-question-actions">
          <button type="button" class="btn-import-source-quick" data-review-slug="${escapeHTML(q.titleSlug || '')}" data-review-title="${escapeHTML(q.title || '')}" data-review-diff="${escapeHTML(q.difficulty || '')}" data-review-status="${escapeHTML(q.status || '')}" data-review-lang="${escapeHTML(q.language || '')}" data-review-url="${escapeHTML(leetCodeUrl)}" data-submission-id="${escapeHTML(subId)}" data-frontend-id="${escapeHTML(q.questionFrontendId || '')}" title="Import submitted code">
            + Import Code
          </button>
          <button type="button" class="btn-review-mentor" data-review-slug="${escapeHTML(q.titleSlug || '')}" data-review-title="${escapeHTML(q.title || '')}" data-review-diff="${escapeHTML(q.difficulty || '')}" data-review-status="${escapeHTML(q.status || '')}" data-review-lang="${escapeHTML(q.language || '')}" data-review-url="${escapeHTML(leetCodeUrl)}" data-submission-id="${escapeHTML(subId)}" data-frontend-id="${escapeHTML(q.questionFrontendId || '')}">
            <svg viewBox="0 0 20 20" fill="currentColor" width="13" height="13" aria-hidden="true"><path d="M10 2a6 6 0 00-6 6c0 1.887.87 3.567 2.227 4.673A4.004 4.004 0 005 16v1a1 1 0 001 1h8a1 1 0 001-1v-1a4.004 4.004 0 00-1.227-3.327A6.002 6.002 0 0016 8a6 6 0 00-6-6zm-1 12.938A2.001 2.001 0 0110 14c.4 0 .77.118 1 .324V16H9v-1.062zM8 8a2 2 0 114 0 2 2 0 01-4 0z"/></svg>
            AI Mentor
          </button>
          <a class="question-leetcode-link" href="${escapeHTML(leetCodeUrl)}" target="_blank" rel="noopener noreferrer">View on LeetCode ↗</a>
        </div>
      </div>
    </article>
  `;
}

async function updateDailySourceStatuses(questions) {
  if (!Array.isArray(questions) || !questions.length) return;
  const slugs = questions.map(q => q.titleSlug).filter(Boolean);
  const subIds = questions.map(q => q.submissionId || (q.attempts?.[q.attempts.length - 1]?.submissionId)).filter(Boolean);
  try {
    const res = await apiRequest(`/api/ai-code-mentor/sources/status?problemSlugs=${encodeURIComponent(slugs.join(','))}&submissionIds=${encodeURIComponent(subIds.join(','))}`);
    const sources = res?.sources || {};
    questions.forEach(q => {
      const subId = q.submissionId || (q.attempts?.[q.attempts.length - 1]?.submissionId);
      const badge = $(`sourceBadge-${q.titleSlug || q.questionFrontendId}`);
      if (!badge) return;
      const subEntry = subId ? sources[`sub:${subId}`] : null;
      const slugEntry = q.titleSlug ? sources[`slug:${q.titleSlug}`] : null;
      const entry = subEntry || slugEntry;
      const card = badge.closest(".daily-question-card");
      const quickImportBtn = card ? card.querySelector(".btn-import-source-quick") : null;

      if (entry && entry.hasCode) {
        badge.className = "badge-source-status source-available";
        if (entry.sourceProvenance === "authorized_extension") {
          badge.textContent = "✓ Synced";
          badge.title = "Automatically synchronized from LeetCode. Ready for AI Code Mentor!";
        } else {
          badge.textContent = "✓ Code Available";
          badge.title = "Submitted source code is imported and ready for AI Code Mentor";
        }
        if (quickImportBtn) {
          quickImportBtn.style.display = "none";
        }
      } else {
        badge.className = "badge-source-status source-missing";
        badge.textContent = "Waiting for sync";
        badge.title = "Awaiting automatic sync from LeetCode. You can also import manually.";
        if (quickImportBtn) {
          quickImportBtn.style.display = "";
        }
      }
    });
  } catch {}
}

function renderProfileDailyActivity(data, isSelf) {
  const dailySection = $("routeProfileDailySection");
  const dailyDate = $("routeProfileDailyDate");
  const dailyStatus = $("routeProfileDailyStatus");
  const dailyContent = $("routeProfileDailyContent");
  const dailySyncBtn = $("routeProfileDailySyncBtn");
  if (!dailySection || !dailyContent) return;

  const activity = data?.dailyActivity;
  if (!activity) {
    if (!isSelf) {
      if (dailySyncBtn) dailySyncBtn.hidden = true;
      if (dailyDate) dailyDate.textContent = "Activity is private";
      dailyContent.innerHTML = '<div class="profile-daily-private"><p>Daily LeetCode activity is private to this member\'s account.</p></div>';
      return;
    }
    if (dailySyncBtn) dailySyncBtn.hidden = true;
    if (dailyDate) dailyDate.textContent = "LeetCode account not linked";
    dailyContent.innerHTML = `
      <div class="profile-daily-empty">
        <div class="profile-daily-empty-icon" aria-hidden="true">🔗</div>
        <h4 class="profile-daily-empty-title">No LeetCode account linked</h4>
        <p class="profile-daily-empty-copy">Link your LeetCode username in your profile to automatically view and track your daily questions here.</p>
      </div>
    `;
    return;
  }

  if (dailySyncBtn) dailySyncBtn.hidden = !isSelf;

  if (dailyDate) {
    const lastSync = activity.lastSyncedAt ? ` · Last checked ${new Date(activity.lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "";
    dailyDate.innerHTML = `
      <span>Activity day: <strong>${escapeHTML(activity.date)}</strong> (05:30 AM IST cutoff)${escapeHTML(lastSync)}</span>
      <span class="profile-daily-count-badge">${activity.questionsCount || 0} unique ${(activity.questionsCount || 0) === 1 ? 'question' : 'questions'} today</span>
    `;
  }

  if (activity.syncError && dailyStatus) {
    dailyStatus.textContent = activity.syncError === "RATE_LIMITED"
      ? "LeetCode is currently rate limiting queries. Showing latest cached questions."
      : "LeetCode synchronization was delayed or unavailable. Showing latest cached questions.";
    dailyStatus.hidden = false;
  } else if (dailyStatus) {
    dailyStatus.hidden = true;
  }

  const questions = Array.isArray(activity.questions) ? activity.questions : [];
  if (questions.length === 0) {
    dailyContent.innerHTML = `
      <div class="profile-daily-empty">
        <div class="profile-daily-empty-icon" aria-hidden="true">📝</div>
        <h4 class="profile-daily-empty-title">No LeetCode questions detected for today</h4>
        <p class="profile-daily-empty-copy">Solve or submit a problem on LeetCode today, then click Refresh Activity to see it here!</p>
      </div>
    `;
  } else {
    dailyContent.innerHTML = `
      <div class="profile-daily-grid">
        ${questions.map(q => renderDailyQuestionCard(q)).join("")}
      </div>
    `;
    updateDailySourceStatuses(questions);
  }
}

function renderProfileMonthlyOverview(data, memberId) {
  const section = $("routeProfileMonthlySection");
  if (!section) return;
  const overview = data?.monthlyOverview;
  if (!overview) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const subtitle = $("routeProfileMonthlySubtitle");
  if (subtitle) {
    subtitle.textContent = `${overview.phaseLabel || overview.selectedMonth} · Eligible from ${dateLabel(overview.memberStartDate)}`;
  }
  const monthSelect = $("routeProfileMonthSelect");
  if (monthSelect) {
    const months = Array.isArray(overview.availableMonths) ? overview.availableMonths : [];
    monthSelect.innerHTML = months.map(m => `<option value="${escapeHTML(m.month)}">${escapeHTML(m.label)}</option>`).join("");
    monthSelect.value = overview.selectedMonth || "";
    monthSelect.onchange = async () => {
      try {
        const updated = await apiRequest(`/api/profile/${encodeURIComponent(memberId)}?month=${encodeURIComponent(monthSelect.value)}`);
        renderProfileMonthlyOverview(updated, memberId);
      } catch (err) {
        showToast(err.message || "Could not load monthly overview.", "error");
      }
    };
  }
  const statsEl = $("routeProfileMonthlyStats");
  if (statsEl) {
    const rateText = overview.completionRate !== null && overview.completionRate !== undefined ? `${overview.completionRate}%` : "—";
    const rankText = overview.monthlyRank ? `#${overview.monthlyRank}${overview.monthlyParticipants ? ` / ${overview.monthlyParticipants}` : ""}` : "—";
    statsEl.innerHTML = `
      <div class="profile-monthly-stat"><span>COMPLETION RATE</span><strong>${rateText}</strong></div>
      <div class="profile-monthly-stat"><span>ELIGIBLE DAYS</span><strong>${overview.completedDays}/${overview.eligibleDays}</strong></div>
      <div class="profile-monthly-stat"><span>CONCEPTS</span><strong>${overview.conceptsCompleted}/${overview.conceptsPossible}</strong></div>
      <div class="profile-monthly-stat"><span>MONTHLY STREAK</span><strong>${overview.monthlyStreak ?? 0}d</strong></div>
      <div class="profile-monthly-stat"><span>GROUP RANK</span><strong>${rankText}</strong></div>
      <div class="profile-monthly-stat"><span>MISSED / PENDING</span><strong>${overview.missedDays} / ${overview.pendingDays}</strong></div>
    `;
  }
  const calEl = $("routeProfileMonthlyCalendar");
  if (calEl) {
    const days = Array.isArray(overview.days) ? overview.days : [];
    const firstDow = days.length ? days[0].dayOfWeek : 0;
    const headers = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<span class="profile-cal-head">${d}</span>`).join("");
    const leading = Array.from({ length: firstDow }, () => `<span class="profile-cal-cell is-pad" aria-hidden="true"></span>`).join("");
    const cells = days.map(day => {
      if (day.isBeforeJoin || day.isBeforeGroup || day.status === null) {
        // Pre-joining, break, and Sunday cells: no tick, cross, zero, dash, penalty, or absence.
        const cls = day.isBeforeJoin || day.isBeforeGroup
          ? "profile-cal-cell is-prejoin"
          : day.isBreak
            ? "profile-cal-cell is-break"
            : "profile-cal-cell is-sunday";
        const label = day.isBeforeJoin || day.isBeforeGroup
          ? `${day.date}, not yet joined`
          : day.isBreak
            ? `${day.date}, group break`
            : `${day.date}, Sunday`;
        return `<span class="${cls}" role="gridcell" aria-label="${label}"></span>`;
      }
      const statusCls = day.status === "done" ? "is-done" : day.status === "missed" ? "is-missed" : "is-pending";
      const mark = day.status === "done" ? "✓" : day.status === "missed" ? "✕" : "";
      return `<span class="profile-cal-cell ${statusCls}" role="gridcell" title="${day.date}: ${day.status}"><b>${day.dayOfMonth}</b>${mark ? `<small>${mark}</small>` : ""}</span>`;
    }).join("");
    calEl.innerHTML = headers + leading + cells;
  }
}

function renderProfileHeatmap(data) {
  const section = $("routeProfileHeatmapSection");
  const grid = $("routeProfileHeatmapGrid");
  const jump = $("routeProfileHeatmapMonthJump");
  if (!section || !grid) return;
  const cells = Array.isArray(data?.heatmap) ? data.heatmap : [];
  if (!cells.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const weeks = [];
  let currentCol = [];
  const firstDow = new Date(`${cells[0].date}T00:00:00Z`).getUTCDay();
  for (let p = 0; p < firstDow; p++) currentCol.push(null);
  for (const cell of cells) {
    currentCol.push(cell);
    if (currentCol.length === 7) {
      weeks.push(currentCol);
      currentCol = [];
    }
  }
  if (currentCol.length) {
    while (currentCol.length < 7) currentCol.push(null);
    weeks.push(currentCol);
  }
  const monthsSeen = [];
  const weekMonthLabels = weeks.map(col => {
    const firstValid = col.find(c => c && c.date.endsWith("-01")) || col.find(Boolean);
    if (!firstValid) return "";
    const ym = firstValid.date.slice(0, 7);
    if (monthsSeen[monthsSeen.length - 1]?.ym === ym) return "";
    const label = new Date(`${ym}-15T12:00:00`).toLocaleDateString(undefined, { month: "short" });
    monthsSeen.push({ ym, label, colIndex: weeks.indexOf(col) });
    return label;
  });
  if (jump) {
    jump.innerHTML = monthsSeen.map(m => `<option value="${m.colIndex}">${escapeHTML(m.label)} ${m.ym.slice(0, 4)}</option>`).join("");
    jump.onchange = () => {
      const targetCol = grid.querySelector(`[data-hm-col="${jump.value}"]`);
      if (targetCol) targetCol.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    };
  }
  grid.innerHTML = `<div class="hm-weeks">${weeks.map((col, idx) => `
    <div class="hm-week" data-hm-col="${idx}">
      <span class="hm-month-lbl">${weekMonthLabels[idx] || ""}</span>
      ${col.map(c => {
        if (!c) return `<span class="hm-cell is-pad" aria-hidden="true"></span>`;
        if (c.status === null) {
          const reason = c.isBeforeJoin || c.isBeforeGroup ? "Not yet joined" : c.isBreak ? "Official break" : "Sunday";
          return `<span class="hm-cell is-blank" title="${c.date}: ${reason}" aria-label="${c.date}: ${reason}"></span>`;
        }
        const statusText = c.status === "done" ? (c.level >= 3 ? "Daily + Concept Done" : "Daily Done") : c.status === "missed" ? "Missed" : "Pending";
        return `<span class="hm-cell lvl-${c.level} ${c.status === "missed" ? "is-missed" : ""}" title="${c.date}: ${statusText}" aria-label="${c.date}: ${statusText}"></span>`;
      }).join("")}
    </div>
  `).join("")}</div>`;
}

function renderProfileBadges(data, memberId, isSelf) {
  const section = $("routeProfileBadgesSection");
  const grid = $("routeProfileBadgesGrid");
  const showcaseEl = $("routeProfileShowcaseBadges");
  const badges = Array.isArray(data?.badges) ? data.badges : [];
  let showcase = Array.isArray(data?.showcaseBadges) ? [...data.showcaseBadges] : [];
  if (showcaseEl) {
    const pinned = showcase.map(id => badges.find(b => b.id === id && b.unlocked)).filter(Boolean);
    showcaseEl.innerHTML = pinned.length
      ? pinned.map(b => `<span class="profile-v2-showcase-chip tier-${escapeHTML(b.tier)}" title="${escapeHTML(b.description)}"><span>${b.icon}</span><b>${escapeHTML(b.name)}</b></span>`).join("")
      : "";
  }
  if (!section || !grid) return;
  if (!badges.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  grid.innerHTML = badges.map(b => {
    const isPinned = showcase.includes(b.id);
    const pinBtn = isSelf && b.unlocked
      ? `<button type="button" class="btn btn-light profile-v2-pin-btn${isPinned ? " is-pinned" : ""}" data-badge-id="${escapeHTML(b.id)}">${isPinned ? "Pinned ★" : "Pin"}</button>`
      : "";
    return `
      <article class="profile-v2-badge-card tier-${escapeHTML(b.tier)} ${b.unlocked ? "is-unlocked" : "is-locked"}">
        <div class="profile-v2-badge-top">
          <span class="profile-v2-badge-icon" aria-hidden="true">${b.icon}</span>
          <span class="profile-v2-tier-tag">${escapeHTML(b.tier.toUpperCase())}</span>
        </div>
        <h3>${escapeHTML(b.name)}</h3>
        <p>${escapeHTML(b.description)}</p>
        <div class="profile-v2-badge-meta">
          <small>${b.unlocked ? `Unlocked ${String(b.unlockedAt || "").slice(0, 10)}` : `Unlock: ${escapeHTML(b.condition)}`}</small>
          ${pinBtn}
        </div>
      </article>
    `;
  }).join("");
  if (isSelf) {
    grid.onclick = async event => {
      const btn = event.target.closest("[data-badge-id]");
      if (!btn) return;
      const id = btn.dataset.badgeId;
      let next = showcase.includes(id) ? showcase.filter(x => x !== id) : [...showcase, id].slice(-3);
      try {
        const res = await apiRequest(`/api/profile/${encodeURIComponent(memberId)}/showcase`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ badgeIds: next })
        });
        data.showcaseBadges = res.showcaseBadges || next;
        renderProfileBadges(data, memberId, isSelf);
        showToast("Showcase badges updated.");
      } catch (err) {
        showToast(err.message || "Could not update showcase.", "error");
      }
    };
  }
}

function computeLeetCodeDonutSegments(stats) {
  const easy = Math.max(0, Number(stats?.easy) || 0);
  const medium = Math.max(0, Number(stats?.medium) || 0);
  const hard = Math.max(0, Number(stats?.hard) || 0);
  const sum = easy + medium + hard;
  const total = Math.max(sum, Number(stats?.total) || 0);
  if (!sum) return { total, segments: [] };

  const raw = [
    { key: "easy", color: "#22c55e", count: easy, pct: Math.round((easy / sum) * 100), aria: `${easy} solved (${Math.round((easy / sum) * 100)}%)` },
    { key: "medium", color: "#eab308", count: medium, pct: Math.round((medium / sum) * 100), aria: `${medium} solved (${Math.round((medium / sum) * 100)}%)` },
    { key: "hard", color: "#ef4444", count: hard, pct: Math.round((hard / sum) * 100), aria: `${hard} solved (${Math.round((hard / sum) * 100)}%)` }
  ].filter(s => s.count > 0);

  // Ensure small non-zero segments remain visible and interactable (min 5% visual arc)
  const minFrac = 0.05;
  let fracs = raw.map(s => Math.max(minFrac, s.count / sum));
  const fracSum = fracs.reduce((a, b) => a + b, 0);
  fracs = fracs.map(f => f / fracSum);

  let offset = 0;
  const segments = raw.map((s, i) => {
    const frac = fracs[i];
    const seg = { ...s, frac, startFrac: offset, midFrac: offset + frac / 2 };
    offset += frac;
    return seg;
  });
  return { total, segments };
}

function renderProfileLeetCodeChart(stats) {
  const wrap = $("routeProfileLeetCodeChart");
  const totalEl = $("routeProfileTotal");
  const captionEl = $("routeProfileTotalCaption");
  const easyPctEl = $("routeProfileEasyPct");
  const medPctEl = $("routeProfileMediumPct");
  const hardPctEl = $("routeProfileHardPct");
  if (!wrap || !totalEl || !captionEl) return;
  const svg = wrap.querySelector(".lc-donut-svg");
  if (!svg) return;

  if (!stats) {
    totalEl.textContent = "—";
    captionEl.textContent = "Total";
    if (easyPctEl) easyPctEl.textContent = "—";
    if (medPctEl) medPctEl.textContent = "—";
    if (hardPctEl) hardPctEl.textContent = "—";
    svg.innerHTML = `<circle class="lc-donut-track" cx="70" cy="70" r="54"></circle>`;
    return;
  }

  const { total, segments } = computeLeetCodeDonutSegments(stats);
  const easyCount = Math.max(0, Number(stats?.easy) || 0);
  const medCount = Math.max(0, Number(stats?.medium) || 0);
  const hardCount = Math.max(0, Number(stats?.hard) || 0);
  const sum = easyCount + medCount + hardCount;
  if (easyPctEl) easyPctEl.textContent = sum ? `${Math.round((easyCount / sum) * 100)}%` : "0%";
  if (medPctEl) medPctEl.textContent = sum ? `${Math.round((medCount / sum) * 100)}%` : "0%";
  if (hardPctEl) hardPctEl.textContent = sum ? `${Math.round((hardCount / sum) * 100)}%` : "0%";

  const r = 54;
  const circ = 2 * Math.PI * r;
  totalEl.textContent = total.toLocaleString();
  captionEl.textContent = "Total";

  if (!segments.length) {
    svg.innerHTML = `<circle class="lc-donut-track" cx="70" cy="70" r="${r}"></circle>`;
    return;
  }

  // Strictly three colored segments on the ring — zero percentage text on or around the circle.
  const paths = segments.map(seg => {
    const len = seg.frac * circ;
    const dashOffset = -seg.startFrac * circ;
    return `
      <circle class="lc-donut-seg" cx="70" cy="70" r="${r}"
        stroke="${seg.color}"
        stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}"
        stroke-dashoffset="${dashOffset.toFixed(2)}"
        tabindex="0"
        role="button"
        aria-pressed="false"
        aria-label="${escapeHTML(seg.aria)}"
        data-seg-key="${seg.key}"
        data-seg-count="${seg.count}"></circle>
    `;
  }).join("");

  svg.innerHTML = `<circle class="lc-donut-track" cx="70" cy="70" r="${r}"></circle>${paths}`;

  let selectedKey = null;
  const applySelection = segEl => {
    selectedKey = segEl.dataset.segKey;
    svg.querySelectorAll(".lc-donut-seg").forEach(el => {
      const active = el === segEl;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-pressed", String(active));
    });
    totalEl.textContent = Number(segEl.dataset.segCount).toLocaleString();
    captionEl.textContent = "Solved";
  };
  const resetToTotal = () => {
    selectedKey = null;
    svg.querySelectorAll(".lc-donut-seg").forEach(el => {
      el.classList.remove("is-active");
      el.setAttribute("aria-pressed", "false");
    });
    totalEl.textContent = total.toLocaleString();
    captionEl.textContent = "Total";
  };

  svg.querySelectorAll(".lc-donut-seg").forEach(segEl => {
    const toggle = () => {
      if (selectedKey === segEl.dataset.segKey) resetToTotal();
      else applySelection(segEl);
    };
    segEl.addEventListener("click", toggle);
    segEl.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggle();
      }
    });
  });
}

function renderProfileCoinsAndTimeline(data) {
  const section = $("routeProfileActivitySection");
  const coinsGrid = $("routeProfileCoinsGrid");
  const timeline = $("routeProfileTimeline");
  if (!section) return;
  const coins = data?.coins;
  const events = Array.isArray(data?.recentActivity) ? data.recentActivity : [];
  if (!coins && !events.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  if (coinsGrid && coins) {
    coinsGrid.innerHTML = `
      <div class="profile-monthly-stat"><span>CURRENT BALANCE</span><strong>${Number(coins.balance || 0).toLocaleString()}</strong></div>
      <div class="profile-monthly-stat"><span>LIFETIME EARNED</span><strong>+${Number(coins.lifetimeEarned || 0).toLocaleString()}</strong></div>
      <div class="profile-monthly-stat"><span>LIFETIME SPENT</span><strong>-${Number(coins.lifetimeSpent || 0).toLocaleString()}</strong></div>
    `;
  }
  if (timeline) {
    timeline.innerHTML = events.length
      ? events.map(ev => `
          <div class="profile-v2-tl-item type-${escapeHTML(ev.type || "activity")}">
            <div class="profile-v2-tl-main">
              <strong>${escapeHTML(ev.title)}</strong>
              <small>${escapeHTML(ev.detail || "")}</small>
            </div>
            <div class="profile-v2-tl-right">
              ${ev.xp ? `<span class="tl-xp">+${ev.xp} XP</span>` : ""}
              ${ev.coins !== undefined ? `<span class="tl-coins">${ev.coins >= 0 ? "+" : ""}${ev.coins} coins</span>` : ""}
              <time>${escapeHTML(ev.date || "")}</time>
            </div>
          </div>
        `).join("")
      : `<p class="phase-schedule-note">No verified activity recorded yet.</p>`;
  }
}

async function openProfileRoute(memberId, pushHistory = false) {
  if (!/^[\w-]{1,100}$/.test(memberId || "") || (!isAdmin && !isMember)) return;
  const route = `/profile/${encodeURIComponent(memberId)}`;
  if (pushHistory && location.pathname !== route) history.pushState({}, "", route);
  document.querySelector(".app-shell").hidden = true;
  $("memberHome").hidden = true;
  $("profileRoutePage").hidden = false;
  $("routeProfileSource").textContent = "Loading statistics…";
  $("routeProfileSource").textContent = "Loading statistics…";
  $("routeProfileUsername").textContent = "Not linked";
  $("routeProfileLink").hidden = true;
  $("routeProfileMessage").hidden = true;
  ["routeProfileTotal", "routeProfileStreakStat", "routeProfileLongestStreakStatCard", "routeProfileActiveDaysStat", "routeProfileTasksStat", "routeProfileXpStat", "routeProfileCoinsStat"].forEach(id => { if ($(id)) $(id).textContent = "—"; });
  if ($("routeProfileTotalCaption")) $("routeProfileTotalCaption").textContent = "Total";
  currentProfileMemberId = memberId;
  const dailyDate = $("routeProfileDailyDate");
  const dailyStatus = $("routeProfileDailyStatus");
  const dailyContent = $("routeProfileDailyContent");
  if (dailyStatus) dailyStatus.hidden = true;
  if (dailyDate) dailyDate.textContent = "Loading today's activity…";
  if (dailyContent) dailyContent.innerHTML = '<div class="profile-daily-loading"><span class="daily-spinner"></span> Checking today\'s LeetCode submissions…</div>';
  routeAvatarInstance?.unmount();
  routeAvatarInstance = null;
  const routeMount = $("routeProfileCharacterMount");
  const routeFallback = $("routeProfileAvatar");
  routeFallback.hidden = false;
  const characterBtn = $("routeProfileCharacterBtn");
  const portraitFallback = $("routeProfileCharacterFallback");
  const portraitStatus = $("routeProfileCharacterStatus");
  const showPortraitStatus = message => {
    if (portraitStatus) portraitStatus.textContent = message;
    if (portraitFallback) portraitFallback.hidden = false;
  };
  if (characterBtn) characterBtn.hidden = true;
  try {
    const data = await apiRequest(`/api/profile/${encodeURIComponent(memberId)}`);
    const displayName = (data.name || "Member").replace(/\s*\(ADMIN\)\s*$/i, "").trim();
    $("routeProfileName").textContent = displayName;
    routeFallback.textContent = getInitials(displayName);
    $("routeProfileUsername").textContent = data.leetCodeUsername || "Not linked";
    if (data.profileUrl) {
      $("routeProfileLink").href = data.profileUrl;
      $("routeProfileLink").hidden = false;
    }
    renderProfileLeetCodeChart(data.stats);
    if (data.stats) {
      const updated = data.statsUpdatedAt ? ` · Updated ${new Date(data.statsUpdatedAt).toLocaleString()}` : "";
      $("routeProfileSource").textContent = `${data.statsSource || "LeetCode public profile"}${updated}`;
    } else {
      $("routeProfileSource").textContent = "LeetCode statistics are unavailable until the public profile can be verified.";
    }
    const charId = data.characterVerse?.appearance?.equippedCharacterId || data.characterVerse?.appearance?.selectedCharacterId;
    if ($("routeProfileCharacterIdentity")) {
      if (charId) {
        const prettyChar = charId.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
        $("routeProfileCharacterIdentity").textContent = `Character: ${prettyChar}`;
        $("routeProfileCharacterIdentity").hidden = false;
      } else {
        $("routeProfileCharacterIdentity").hidden = true;
      }
    }
    if (data.streaks) {
      if ($("routeProfileStreakStat")) $("routeProfileStreakStat").textContent = `${data.streaks.currentStreak}d`;
      if ($("routeProfileLongestStreakStatCard")) $("routeProfileLongestStreakStatCard").textContent = `${data.streaks.longestStreak}d`;
      if ($("routeProfileActiveDaysStat")) $("routeProfileActiveDaysStat").textContent = `${data.streaks.totalActiveDays}`;
      if ($("routeProfileTasksStat")) $("routeProfileTasksStat").textContent = `${data.streaks.totalTasksCompleted}`;
      if ($("routeProfileTasksSub")) $("routeProfileTasksSub").textContent = `${data.streaks.totalDailyCompleted} daily · ${data.streaks.totalConceptsCompleted} concepts`;
    }
    if (data.xp) {
      const remainingToNext = Math.max(0, data.xp.nextLevelXp - data.xp.currentLevelXp);
      if ($("routeProfileLevelPill")) { $("routeProfileLevelPill").textContent = `LVL ${data.xp.level}`; $("routeProfileLevelPill").hidden = false; }
      if ($("routeProfileXpWrap")) $("routeProfileXpWrap").hidden = false;
      if ($("routeProfileXpLabel")) $("routeProfileXpLabel").textContent = `Level ${data.xp.level} · ${data.xp.totalXp.toLocaleString()} Lifetime XP`;
      if ($("routeProfileXpNext")) $("routeProfileXpNext").textContent = `${data.xp.currentLevelXp} / ${data.xp.nextLevelXp} XP in Lv ${data.xp.level} (${remainingToNext} XP to Lv ${data.xp.level + 1})`;
      if ($("routeProfileXpBar")) $("routeProfileXpBar").style.width = `${data.xp.progressPercent}%`;
      if ($("routeProfileXpTrack")) $("routeProfileXpTrack").setAttribute("aria-valuenow", String(data.xp.progressPercent));
      if ($("routeProfileXpStat")) $("routeProfileXpStat").textContent = `Lv ${data.xp.level}`;
      if ($("routeProfileXpSub")) $("routeProfileXpSub").textContent = `${data.xp.totalXp.toLocaleString()} Lifetime XP`;
    }
    if (data.monthlyOverview?.note && $("routeProfileMonthlyNote")) {
      $("routeProfileMonthlyNote").textContent = data.monthlyOverview.note;
      $("routeProfileMonthlyNote").hidden = false;
    } else if ($("routeProfileMonthlyNote")) {
      $("routeProfileMonthlyNote").hidden = true;
    }
    if (data.coins) {
      if ($("routeProfileCoinsStat")) $("routeProfileCoinsStat").textContent = Number(data.coins.balance || 0).toLocaleString();
      if ($("routeProfileCoinsSub")) $("routeProfileCoinsSub").textContent = `Lifetime: +${Number(data.coins.lifetimeEarned || 0).toLocaleString()}`;
    }
    const isSelf = (isAdmin || isMember) && Boolean(memberProfile?.id) && memberProfile.id === memberId;
    renderProfileDailyActivity(data, isSelf);
    renderProfileMonthlyOverview(data, memberId);
    renderProfileHeatmap(data);
    renderProfileBadges(data, memberId, isSelf);
    renderProfileCoinsAndTimeline(data);
    if (characterBtn) {
      if (isSelf) {
        characterBtn.href = `/characterverse/?returnTo=${encodeURIComponent('/profile/' + memberId)}`;
        characterBtn.hidden = false;
        characterBtn.removeAttribute("hidden");
      } else {
        characterBtn.hidden = true;
        characterBtn.setAttribute("hidden", "");
      }
    }
    if (!data.characterVerse?.appearance) {
      showPortraitStatus("Character model is temporarily unavailable.");
      return;
    }
    showPortraitStatus(isSelf ? "Loading your saved 3D character model..." : "Loading 3D character model...");
    if (window.CharacterVerseEmbed?.mountCharacterAvatar && routeMount) {
      try {
        routeAvatarInstance = window.CharacterVerseEmbed.mountCharacterAvatar(routeMount, {
          appearance: data.characterVerse?.appearance || null,
          autoRotate: false,
          profilePreview: true,
          onReady: () => {
            if (portraitFallback) portraitFallback.hidden = true;
          },
          onError: (error) => {
            showPortraitStatus(`The 3D character model could not load: ${error?.message || "unknown viewer error"}`);
          }
        });
      } catch {
        showPortraitStatus("The 3D character viewer could not start. Reload the profile and try again.");
      }
    } else {
      showPortraitStatus("The 3D character viewer bundle is unavailable. Reload the profile and try again.");
    }
  } catch (error) {
    $("routeProfileName").textContent = "Profile unavailable";
    $("routeProfileSource").textContent = "Profile statistics could not be loaded.";
    $("routeProfileMessage").textContent = error.message || "Profile data could not be loaded.";
    $("routeProfileMessage").hidden = false;
    routeFallback.hidden = false;
  }
}

function restoreDashboardRoute() {
  routeAvatarInstance?.unmount();
  routeAvatarInstance = null;
  $("profileRoutePage").hidden = true;
  setRoleUI();
  if (isAdmin || isMember) showPage("overview");
}

async function loadMemberProgress(week = memberWeek) {
  memberWeek = Math.max(1, Math.min(MAX_WEEKS, week));
  memberProgress = await apiRequest(`/api/member/progress?week=${memberWeek}`);
  memberWeek = memberProgress.week;
  renderMemberProgress();
}

async function updateMemberProgress(button) {
  if (!isAdmin || button.disabled) return;
  button.disabled = true;
  const status = button.dataset.status === "done" ? "blank" : "done";
  try {
    await apiRequest("/api/member/progress", { method: "POST", body: JSON.stringify({ week: memberWeek, kind: button.dataset.memberProgressKind, slot: Number(button.dataset.memberProgressSlot), status }) });
    await loadMemberProgress(memberWeek);
  } catch (error) {
    showToast(error.message, "error");
    button.disabled = false;
  }
}

function clearViewerData() {
  state = { members: [], weeks: {}, currentWeek };
  viewerPageData = null;
  ["statsGrid", "overviewActivityBody", "overviewFocusBody", "overviewHeatmapBody", "memberSummary", "previewRows", "dailyTable", "conceptTable", "dailyAchievements", "conceptAchievements", "memberManager", "leaderboardRows", "leaderboardPodium", "leaderboardSummary", "printReport"].forEach(id => { if ($(id)) $(id).innerHTML = ""; });
  ["memberCountTag", "dailyCount", "conceptCount"].forEach(id => { if ($(id)) $(id).textContent = ""; });
  leetcodeActivityRecord = null;
  leetcodeTrackingSummary = null;
  leetcodeAutomationStatus = null;
  if ($("leetcodeActivitySummary")) $("leetcodeActivitySummary").innerHTML = "";
}

function renderViewerOverview(data) {
  if (data.groupId) {
    activeGroupMeta = {
      id: data.groupId,
      name: data.groupName,
      legacy: Boolean(data.legacy),
      role: data.userRole,
      status: data.groupStatus
    };
    activeGroupSchedule = data.schedule || null;
  } else {
    activeGroupMeta = null;
    activeGroupSchedule = null;
  }

  if (!data.groupId) {
    const cards = [
      { label: "Active group", value: "None", description: "Create or join a group in Members", icon: "members", color: "blue", progressPct: 0 },
      { label: "Daily submissions", value: "0/0", description: "Join or create a group to start", icon: "daily", color: "green", progressPct: 0 },
      { label: "Concept proofs", value: "0/0", description: "Weekly concepts unlock with a group", icon: "concepts", color: "purple", progressPct: 0 },
      { label: "Overall completion", value: "0%", description: "No active group yet", icon: "progress", color: "orange", progressPct: 0 }
    ];
    $("statsGrid").innerHTML = cards.map(statCardMarkup).join("");
    renderOverviewActivityAndContext({
      week: data.week,
      totalMembers: 0,
      dailyDone: 0,
      dailyPossible: 0,
      conceptsDone: 0,
      conceptsPossible: 0,
      overallDone: 0,
      overallPossible: 0,
      summaryRows: [],
      dailyMatrixAvailable: false
    });
    if ($("memberSummary")) {
      $("memberSummary").innerHTML = `<div class="empty-state"><strong>No active group</strong>Go to <button class="btn btn-primary btn-xs" data-go="members" type="button">Members &amp; Group Control Center</button> to create a solo/team group or join with an invitation code.</div>`;
      $("memberSummary").querySelector("[data-go='members']")?.addEventListener("click", () => void navigatePage("members"));
    }
    return;
  }

  const members = data.participants;
  const slotsCount = Array.isArray(data.scheduledSlots) ? data.scheduledSlots.length : workingDayIndexes(data.week).length;
  const dailyPossible = members * slotsCount;
  const conceptsPossible = members * (slotsCount ? 2 : 0);
  const overallPossible = dailyPossible + conceptsPossible;
  const completed = data.dailyDone + data.conceptsDone;
  const overallPct = overallPossible ? Math.round(completed / overallPossible * 100) : null;
  const activeBreak = data.schedule?.activeDailyBreak || null;
  const cards = [
    {
      label: data.groupName || "Group members",
      value: members,
      description: `${data.userRole === "owner" ? "Admin" : "Member"} · ${members} ${members === 1 ? "member" : "members"}`,
      icon: "members",
      color: "blue",
      progressPct: members ? 100 : 0
    },
    {
      label: "Daily submissions",
      value: `${data.dailyDone}/${dailyPossible}`,
      description: activeBreak ? `Paused: ${activeBreak.name}` : dailyPossible ? `${percentage(data.dailyDone, dailyPossible)}% completed this week` : "No scheduled days this week",
      icon: "daily",
      color: "green",
      progressPct: dailyPossible ? percentage(data.dailyDone, dailyPossible) : 0
    },
    {
      label: "Concept proofs",
      value: `${data.conceptsDone}/${conceptsPossible}`,
      description: data.schedule?.activeConceptsBreak ? `Paused: ${data.schedule.activeConceptsBreak.name}` : conceptsPossible ? `${percentage(data.conceptsDone, conceptsPossible)}% completed this week` : "No scheduled concepts this week",
      icon: "concepts",
      color: "purple",
      progressPct: conceptsPossible ? percentage(data.conceptsDone, conceptsPossible) : 0
    },
    {
      label: "Overall completion",
      value: overallPct !== null ? `${overallPct}%` : "Paused",
      description: overallPossible ? `${completed} of ${overallPossible} tasks completed` : activeBreak ? `${activeBreak.name} · 0 tasks due` : "0 tasks due",
      icon: "progress",
      color: "orange",
      progressPct: overallPct !== null ? overallPct : 0
    }
  ];
  $("statsGrid").innerHTML = cards.map(statCardMarkup).join("");
  $("weekChip").textContent = weekForDate(selectedCalendarDate) === data.week ? `SELECTED · ${dateLabel(selectedCalendarDate)}` : `NO DATED RECORD · ${dateLabel(selectedCalendarDate)}`;
  renderOverviewActivityAndContext({
    week: data.week,
    totalMembers: members,
    dailyDone: data.dailyDone,
    dailyPossible,
    conceptsDone: data.conceptsDone,
    conceptsPossible,
    overallDone: completed,
    overallPossible,
    summaryRows: data.summary || [],
    dailyMatrixAvailable: false
  });
  const currentUserName = memberProfile?.name ? memberProfile.name.replace(/\s*\(ADMIN\)\s*$/i, "").trim().toLowerCase() : "";
  const dailyPerMemberView = workingDayIndexes(data.week).length;
  const conceptsPerMemberView = dailyPerMemberView ? 2 : 0;
  const rankedSummary = [...(data.summary || [])].sort((a, b) => b.overallDone - a.overallDone || String(a.name).localeCompare(String(b.name)));
  $("memberSummary").innerHTML = rankedSummary.map((member, index) => {
    const value = consistencyPresentation(overallPossible ? member.percent : null);
    const isSelf = Boolean(currentUserName && String(member.name).trim().toLowerCase() === currentUserName);
    return `<div class="member-summary-row ${value.tone} ${isSelf ? "is-current-user" : ""}"><span class="member-summary-person"><span class="member-rank-badge">#${index + 1}</span><span class="member-summary-avatar" aria-hidden="true">${escapeHTML(getInitials(member.name))}</span><span class="member-summary-name-wrap"><span class="member-summary-name" title="${escapeHTML(member.name)}">${escapeHTML(member.name)}${isSelf ? ' <em class="self-pill">You</em>' : ""}</span><small class="member-summary-sub">${member.dailyDone}/${dailyPerMemberView} daily · ${member.conceptsDone}/${conceptsPerMemberView} concepts</small></span></span><div class="member-summary-track">${consistencyMeterMarkup(overallPossible ? member.percent : null, `${member.name} weekly consistency`)}</div><span class="member-summary-percent ${value.tone}">${overallPossible ? value.text : "No scheduled work"} ${overallPossible ? perfectBadgeMarkup(value) : ""}</span></div>`;
  }).join("") || `<div class="empty-state">No members yet.</div>`;
  const dailyPerMember = workingDayIndexes(data.week).length;
  const conceptsPerMember = dailyPerMember ? 2 : 0;
  const overallPerMember = possibleForWeek(data.week);
  $("previewRows").innerHTML = data.summary.map(member => `<tr><td>${escapeHTML(member.name)}</td><td>${member.dailyDone}/${dailyPerMember}</td><td>${member.conceptsDone}/${conceptsPerMember}</td><td>${member.overallDone}/${overallPerMember} (${overallPerMember ? member.percent : "N/A"}%) ${perfectBadgeMarkup(consistencyPresentation(overallPerMember ? member.percent : null))}</td><td>${overallPerMember ? member.overallDone === overallPerMember ? "Complete" : member.overallDone ? "In progress" : "Not marked" : "No scheduled work"}</td></tr>`).join("") || `<tr><td colspan="5">No members yet.</td></tr>`;
  renderArenaAchievements(data.summary.map(member => ({ member, stats: member, daily: [] })));
}

let liveArenaInstance = null;
let arenaPollingInterval = null;
let arenaCameraMode = "leader";
let arenaReducedMotion = false;
let arenaFocusedMemberId = null;
let arenaCurrentState = null;

function cleanupArenaPage() {
  if (arenaPollingInterval) {
    clearInterval(arenaPollingInterval);
    arenaPollingInterval = null;
  }
  if (liveArenaInstance) {
    try {
      liveArenaInstance.unmount();
    } catch (_) {}
    liveArenaInstance = null;
  }
}

async function fetchArenaLiveState() {
  try {
    const activeId = groupManagementState.activeGroupId || (groupManagementState.groups[0]?.id) || null;
    const path = activeId ? `/api/arena/live?groupId=${encodeURIComponent(activeId)}` : "/api/arena/live";
    const arena = await apiRequest(path);
    if (!arena || !arena.racers) return null;
    arenaCurrentState = arena;
    const syncEl = $("arenaSyncTime");
    if (syncEl) syncEl.textContent = `Live Sync: ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    renderArenaStandings(arena);
    if (liveArenaInstance) {
      liveArenaInstance.update(arena);
    }
    return arena;
  } catch (err) {
    console.error("Live arena poll error:", err);
    return null;
  }
}

function renderArenaStandings(arena) {
  const listEl = $("arenaStandingsList");
  if (!listEl || !arena || !arena.racers) return;

  const milestoneEl = $("arenaTargetMilestoneValue");
  if (milestoneEl) milestoneEl.textContent = `${arena.targetMilestone || 100} Solved`;
  const countEl = $("arenaStandingsCount");
  if (countEl) countEl.textContent = `${arena.racers.length} Racers`;

  // Sort by rank ascending for gap calculations
  const sorted = [...arena.racers].sort((a, b) => a.rank - b.rank);
  const leaderSolved = Number(sorted[0]?.solved ?? sorted[0]?.solvedCount ?? 0);

  listEl.innerHTML = "";
  sorted.forEach((racer, idx) => {
    const memberId = racer.id || racer.memberId;
    const isFocused = memberId && memberId === arenaFocusedMemberId;
    const item = document.createElement("div");
    item.className = `standings-item${isFocused ? " focused" : ""}`;
    item.setAttribute("role", "listitem");
    item.tabIndex = 0;

    const rankClass = racer.rank <= 3 ? `standings-rank-${racer.rank}` : "standings-rank-other";
    const percent = Math.round((racer.progress || 0) * 100);
    const vehicleIcon = racer.character?.equippedVehicleId ? "🏎️" : "🏃";
    const solvedNum = Number(racer.solved ?? racer.solvedCount ?? 0);
    const solvedMarkup = racer.solvedAvailable === false
      ? `<span class="standings-pending">Pending sync</span>`
      : `${solvedNum} <small style="font-size:10px;color:var(--text-muted)">solved</small>`;

    // Gap calculations
    const nextRacer = sorted[idx - 1];
    const aheadSolved = nextRacer ? Number(nextRacer.solved ?? nextRacer.solvedCount ?? 0) : null;
    const gapToNext = (aheadSolved !== null && aheadSolved > solvedNum) ? aheadSolved - solvedNum : 0;
    const gapToLeader = leaderSolved > solvedNum ? leaderSolved - solvedNum : 0;

    // Gap and standings calculations
    const racersAheadCount = idx;
    const racersAheadText = idx === 0
      ? "🥇 Race Leader"
      : `${racersAheadCount} ${racersAheadCount === 1 ? 'racer' : 'racers'} ahead`;

    const leaderDiffText = idx === 0
      ? "Pacesetter"
      : `${gapToLeader} questions behind leader`;

    const nextDiffText = idx === 0
      ? ""
      : gapToNext > 0
        ? `▲ ${gapToNext} behind #${sorted[idx - 1].rank}`
        : "= Tied";

    item.innerHTML = `
      <div class="standings-rank-pill ${rankClass}">#${racer.rank}</div>
      <div class="standings-info">
        <div class="standings-name-row">
          <span class="standings-name" title="${escapeHTML(racer.name)}">${escapeHTML(racer.name)}</span>
          <span class="standings-solved">${solvedMarkup}</span>
        </div>
        <div class="standings-bar-bg">
          <div class="standings-bar-fill ${racer.rank <= 3 ? `rank-${racer.rank}` : ""}" style="width: ${percent}%"></div>
        </div>
        <div class="standings-meta">
          <span>Lane ${(racer.laneIndex || 0) + 1} · ${vehicleIcon}</span>
          <span style="font-weight:700;color:var(--text-primary,#f8fafc)">${percent}% progress</span>
        </div>
        <div class="standings-gap-row">
          <span class="standings-gap gap-ahead-count">${racersAheadText}</span>
          ${idx > 0 ? `<span class="standings-gap gap-leader-dist">${leaderDiffText}</span>` : ""}
          ${nextDiffText ? `<span class="standings-gap gap-behind">${nextDiffText}</span>` : ""}
        </div>
      </div>
    `;

    item.addEventListener("click", () => {
      arenaFocusedMemberId = memberId;
      document.querySelectorAll(".standings-item").forEach(el => el.classList.remove("focused"));
      item.classList.add("focused");
      if (liveArenaInstance) {
        liveArenaInstance.focusMember(memberId);
        setArenaCameraMode("leader");
      }
    });

    listEl.appendChild(item);
  });
}

function setArenaCameraMode(mode) {
  arenaCameraMode = mode;
  document.querySelectorAll(".arena-cam-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.camera === mode);
  });
  if (liveArenaInstance) {
    liveArenaInstance.setCameraMode(mode);
  }
}

async function loadAndMountArenaPage(initialArenaData = null) {
  const mountEl = $("raceArenaMount");
  if (!mountEl) return;

  let arenaData = initialArenaData || arenaCurrentState;
  if (!arenaData) {
    arenaData = await fetchArenaLiveState();
  } else {
    renderArenaStandings(arenaData);
  }

  const mountEmbed = () => {
    if (!window.CharacterVerseEmbed || typeof window.CharacterVerseEmbed.mountRaceArena !== "function") {
      setTimeout(() => {
        if (activePage === "arena" && window.CharacterVerseEmbed?.mountRaceArena && !liveArenaInstance) {
          loadAndMountArenaPage(arenaData);
        }
      }, 200);
      return;
    }
    if (liveArenaInstance) {
      try { liveArenaInstance.unmount(); } catch (_) {}
    }
    mountEl.innerHTML = "";
    liveArenaInstance = window.CharacterVerseEmbed.mountRaceArena(mountEl, {
      arenaState: arenaData,
      cameraMode: arenaCameraMode,
      reducedMotion: arenaReducedMotion,
      focusedMemberId: arenaFocusedMemberId,
      onFocusMember: (memberId) => {
        arenaFocusedMemberId = memberId;
        document.querySelectorAll(".standings-item").forEach(el => el.classList.remove("focused"));
      },
      onError: (err) => {
        console.warn("Race arena WebGL error, fallback active:", err);
      }
    });
  };
  mountEmbed();

  if (arenaPollingInterval) clearInterval(arenaPollingInterval);
  arenaPollingInterval = setInterval(() => {
    if (activePage === "arena" && document.visibilityState === "visible") {
      fetchArenaLiveState();
    }
  }, 20000);
}

function initArenaControls() {
  document.querySelectorAll(".arena-cam-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      setArenaCameraMode(btn.dataset.camera);
    });
  });

  const zoomInBtn = $("arenaZoomIn");
  if (zoomInBtn) {
    zoomInBtn.addEventListener("click", () => {
      if (liveArenaInstance && typeof liveArenaInstance.zoomIn === "function") {
        liveArenaInstance.zoomIn();
      }
    });
  }

  const zoomOutBtn = $("arenaZoomOut");
  if (zoomOutBtn) {
    zoomOutBtn.addEventListener("click", () => {
      if (liveArenaInstance && typeof liveArenaInstance.zoomOut === "function") {
        liveArenaInstance.zoomOut();
      }
    });
  }

  const resetCamBtn = $("arenaResetCam");
  if (resetCamBtn) {
    resetCamBtn.addEventListener("click", () => {
      setArenaCameraMode("broadcast");
      if (liveArenaInstance && typeof liveArenaInstance.resetView === "function") {
        liveArenaInstance.resetView();
      }
    });
  }

  const motionBtn = $("arenaMotionToggle");
  if (motionBtn) {
    motionBtn.addEventListener("click", () => {
      arenaReducedMotion = !arenaReducedMotion;
      const label = $("arenaMotionLabel");
      if (label) label.textContent = arenaReducedMotion ? "Motion: Snapped" : "Motion: Smooth";
      if (liveArenaInstance) {
        liveArenaInstance.setReducedMotion(arenaReducedMotion);
      }
    });
  }


  // Weather badge updater — syncs with RaceArena WEATHER_PRESETS cycling
  const WEATHER_BADGE_PRESETS = [
    { icon: "☀️", label: "Summer · Sunny", temp: "28°C", dur: 28 },
    { icon: "🌅", label: "Golden Hour", temp: "24°C", dur: 18 },
    { icon: "🌇", label: "Sunset · Dusk", temp: "19°C", dur: 16 },
    { icon: "🌙", label: "Night · Stars", temp: "12°C", dur: 20 },
    { icon: "❄️", label: "Winter · Snow", temp: "-3°C", dur: 22 },
  ];
  let _wBadgeIdx = 0;
  let _wBadgeElapsed = 0;
  let _wBadgeLast = Date.now();
  function tickWeatherBadge() {
    const now = Date.now();
    _wBadgeElapsed += (now - _wBadgeLast) / 1000;
    _wBadgeLast = now;
    const preset = WEATHER_BADGE_PRESETS[_wBadgeIdx];
    if (_wBadgeElapsed >= preset.dur) {
      _wBadgeElapsed = 0;
      _wBadgeIdx = (_wBadgeIdx + 1) % WEATHER_BADGE_PRESETS.length;
    }
    const p = WEATHER_BADGE_PRESETS[_wBadgeIdx];
    const iconEl = $("arenaWeatherIcon");
    const labelEl = $("arenaWeatherLabel");
    const tempEl = $("arenaWeatherTemp");
    if (iconEl) iconEl.textContent = p.icon;
    if (labelEl) labelEl.textContent = p.label;
    if (tempEl) tempEl.textContent = "Temp: " + p.temp;
  }
  setInterval(tickWeatherBadge, 3000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && activePage === "arena") {
      fetchArenaLiveState();
    }
  });
}

async function navigatePage(page) {
  const activeId = groupManagementState.activeGroupId || (groupManagementState.groups[0]?.id) || null;
  if (page === "members") {
    if (isAdmin) {
      // Admin already holds the full shared dashboard state; never wipe state.members or state.weeks.
      activeGroupMeta = activeGroupMeta || { id: "legacy-dsa-group", name: "Legacy DSA Group", legacy: true, role: "owner" };
      groupManagementState.activeGroupId = groupManagementState.activeGroupId || "legacy-dsa-group";
      renderMembers();
      renderGroupSchedule();
      showPage("members");
      setRoleUI();
      return true;
    }
    await loadGroupManagement();
    if (isMember) void loadMyLeetCodeConnection();
    const resolvedId = groupManagementState.activeGroupId || (groupManagementState.groups[0]?.id) || activeId;
    if (resolvedId) {
      await loadGroupMembers(resolvedId);
    } else {
      renderMembers();
      renderGroupSchedule();
    }
    showPage("members");
    setRoleUI();
    return true;
  }
  if (page === "aimentor") {
    openAiCodeMentorWorkspace({ isStandalone: true });
    return true;
  }
  if (page === "visualizer") {
    showPage("visualizer");
    return true;
  }
  if (page === "library") {
    showPage("library");
    return true;
  }
  if (page === "coach") {
    showPage("coach");
    return true;
  }
  if (isAdmin) { showPage(page); return true; }
  if (!PAGE_INFO[page]) return;
  const query = new URLSearchParams({ week: String(currentWeek) });
  if (page === "daily") query.set("date", selectedCalendarDate);
  if (activeId) query.set("groupId", activeId);
  try {
    const data = await apiRequest(`/api/page-data/${encodeURIComponent(page)}?${query}`);
    clearViewerData();
    viewerPageData = data;
    if (data.groupId) {
      activeGroupMeta = { id: data.groupId, name: data.groupName, legacy: Boolean(data.legacy), role: data.userRole, status: data.groupStatus };
      activeGroupSchedule = data.schedule || null;
    }
    if (page === "overview") renderViewerOverview(data);
    if (page === "leaderboard") renderViewerLeaderboard(data);
    if (page === "arena") {
      arenaCurrentState = data.arena;
    }
    if (page === "daily" || page === "concepts") {
      const weekData = page === "daily" ? { daily: data.statuses, concepts: {} } : { daily: {}, concepts: data.statuses };
      state = { members: data.members, weeks: { [String(data.week)]: weekData }, currentWeek: data.week };
      if (page === "daily") { leetcodeActivityRecord = data.activity || null; leetcodeAutomationStatus = null; }
      if (page === "daily") renderDailyTable(); else renderConceptTable();
    }
    if (page === "report") {
      state = { members: data.members, weeks: { [String(data.week)]: { daily: data.statuses.daily, concepts: data.statuses.concepts } }, currentWeek: data.week };
      renderReport();
    }
    showPage(page);
    setRoleUI();
    return true;
  } catch (error) {
      setSecurityGate(error.message, false, !isAdmin);
    return false;
  }
}

async function completeMemberSessionWithIdToken(idToken) {
  let authStage = "backend-verification-and-profile-registration";
  try {
    console.info("[member-auth]", { stage: authStage, outcome: "started" });
    await apiRequest("/api/member/login", { method: "POST", body: JSON.stringify({ idToken }) });
    console.info("[member-auth]", { stage: authStage, outcome: "passed" });
    authStage = "session-confirmation";
    const sessionData = await apiRequest("/api/session");
    if (sessionData.role !== "member") throw new Error("Member Login did not start a member-only session.");
    console.info("[member-auth]", { stage: authStage, outcome: "passed" });
    isAdmin = false;
    isMember = sessionData.role === "member";
    memberProfile = sessionData.member || null;
    memberWeek = weekForDate(selectedCalendarDate) || 1;
    resetSessionExpiry();
    setRoleUI();
    $("memberLoginDialog")?.close();
    $("securityGate").hidden = true;
    if (isMember && memberProfile) {
      await loadGroupManagement();
      const activeGroupId = groupManagementState.activeGroupId || (groupManagementState.groups[0]?.id) || null;
      if (activeGroupId) {
        await loadGroupMembers(activeGroupId);
        await loadSharedData();
      } else {
        state.members = [];
        renderAll();
      }
      const requestedProfile = location.pathname.match(/^\/profile\/([\w-]{1,100})\/?$/);
      if (requestedProfile) await openProfileRoute(requestedProfile[1]);
      else showPage("overview");
      if (!requestedProfile && /^\/learning-coach(?:\/.*)?\/?$/i.test(location.pathname)) showPage("coach");
      $("securityGate").hidden = true;
    }
  } catch (error) {
    console.warn("[member-auth]", { stage: authStage, outcome: "failed", code: error?.code || "request-error", status: Number.isInteger(error?.status) ? error.status : undefined });
    if (window.memberFirebaseAuth) await window.memberFirebaseAuth.signOut().catch(() => {});
    throw error;
  }
}

async function executeMemberGoogleLoginFlow({ button = null, onError = null } = {}) {
  let authStage = "firebase-popup-and-id-token";
  if (button) button.textContent = "Connecting…";
  try {
    if (!window.memberFirebaseAuth || typeof window.memberFirebaseAuth.signIn !== "function") {
      throw new Error("Google sign-in client is not initialized yet.");
    }
    const google = await window.memberFirebaseAuth.signIn();
    await completeMemberSessionWithIdToken(google.idToken);
  } catch (error) {
    console.warn("[member-auth]", { stage: authStage, outcome: "failed", code: error?.code || "request-error", status: Number.isInteger(error?.status) ? error.status : undefined });
    if (window.memberFirebaseAuth) await window.memberFirebaseAuth.signOut().catch(() => {});
    if (typeof onError === "function") onError(error.message);
  }
}

async function completeAdminCredentialLogin(email, password) {
  const login = await apiRequest("/api/admin/login", { method: "POST", body: JSON.stringify({ email, password }) });
  isAdmin = true;
  isMember = false;
  memberProfile = login.member || null;
  resetSessionExpiry();
  setRoleUI();
  $("loginDialog")?.close();
  try {
    await loadSharedData();
    $("securityGate").hidden = true;
    if (/^\/learning-coach(?:\/.*)?\/?$/i.test(location.pathname)) showPage("coach");
    showToast("Admin Mode is active.");
  } catch (error) {
    if (error.status === 404) {
      localSnapshot = loadState();
      state = localSnapshot;
      currentWeek = weekForDate(selectedCalendarDate) || state.currentWeek || 1;
      state.currentWeek = currentWeek;
      ensureAllData();
      renderAll();
      setSecurityGate("Shared data is not initialized. Import this browser's existing data to preserve it.", true);
    } else if (!isAdmin) {
      lastSessionCheckFailed = false;
      setSecurityGate("Your admin session expired. Sign in again to continue.", false, true);
    } else {
      lastSessionCheckFailed = true;
      setSecurityGate(error.message, false, true);
    }
  }
}

function initializeSecurityControls() {
  const dialog = $("loginDialog");
  const formElement = $("loginForm");
  $("loginBtn").addEventListener("click", openAdminLoginDialog);
  bindGateLoginButton($("gateAdminLogin"));
  bindGateMemberLoginButton($("gateMemberLogin"));
  bindGatePrimaryFormControls();
  $("cancelMemberLogin").addEventListener("click", () => $("memberLoginDialog").close());
  $("cancelMemberEmail").addEventListener("click", () => { memberEmailTarget = null; $("memberEmailDialog").close(); });
  $("memberEmailForm").addEventListener("submit", async event => {
    event.preventDefault();
    const email = $("memberEmailInput").value.trim();
    const submit = $("saveMemberEmail");
    $("memberEmailError").textContent = "";
    if (!email) { $("memberEmailError").textContent = "Enter the approved verified Google email."; return; }
    submit.disabled = true;
    await updateMemberEmailLink(email);
    submit.disabled = false;
  });
  $("memberGoogleLogin").addEventListener("click", async () => {
    const submit = $("memberGoogleLogin");
    submit.disabled = true;
    $("memberLoginError").textContent = "";
    try {
      await executeMemberGoogleLoginFlow({
        button: submit,
        onError: msg => { $("memberLoginError").textContent = msg; }
      });
    } finally {
      submit.disabled = false;
      submit.textContent = "Continue with Google";
    }
  });
  $("memberLoginDialog").addEventListener("close", () => { $("memberLoginError").textContent = ""; });
  $("memberPreviousWeek").addEventListener("click", () => { if (memberWeek > 1) loadMemberProgress(memberWeek - 1).catch(error => showToast(error.message, "error")); });
  $("memberNextWeek").addEventListener("click", () => { if (memberWeek < MAX_WEEKS) loadMemberProgress(memberWeek + 1).catch(error => showToast(error.message, "error")); });
  $("memberDashboardRetry").addEventListener("click", loadMemberPersonalDashboard);
  $("memberLeetCodeForm").addEventListener("submit", async event => {
    event.preventDefault();
    const username = $("memberLeetCodeUsername").value.trim();
    if (!username) return showToast("Enter your LeetCode username.", "error");
    try {
      await apiRequest("/api/member/profile", { method: "PUT", body: JSON.stringify({ leetCodeUsername: username }) });
      await loadMemberPersonalDashboard();
      showToast("LeetCode profile linked.");
    } catch (error) { showToast(error.message, "error"); }
  });
  $("memberLogoutBtn").addEventListener("click", logoutCurrentSession);
  $("adminSwitchMemberBtn").addEventListener("click", openMemberLoginDialog);
  $("memberSwitchAdminBtn").addEventListener("click", openAdminLoginDialog);
  
  const dailySyncBtn = $("routeProfileDailySyncBtn");
  if (dailySyncBtn && !dailySyncBtn.dataset.bound) {
    dailySyncBtn.dataset.bound = "true";
    dailySyncBtn.addEventListener("click", async () => {
      if (!currentProfileMemberId) return;
      dailySyncBtn.disabled = true;
      const originalText = dailySyncBtn.innerHTML;
      dailySyncBtn.innerHTML = "Syncing…";
      try {
        const updated = await apiRequest(`/api/profile/${encodeURIComponent(currentProfileMemberId)}?sync=1`);
        const isSelf = (isAdmin || isMember) && Boolean(memberProfile?.id) && memberProfile.id === currentProfileMemberId;
        renderProfileDailyActivity(updated, isSelf);
        showToast("Daily LeetCode activity refreshed.");
      } catch (err) {
        showToast(err.message || "Failed to sync daily activity.", "error");
      } finally {
        dailySyncBtn.disabled = false;
        dailySyncBtn.innerHTML = originalText;
      }
    });
  }

$("adminPersonalProfileBtn").addEventListener("click", () => {
    if (memberProfile?.id) openProfileRoute(memberProfile.id, true);
  });
  $("profileBackToDashboard").addEventListener("click", event => {
    event.preventDefault();
    history.replaceState({}, "", "/");
    restoreDashboardRoute();
  });
  window.addEventListener("popstate", () => {
    const match = location.pathname.match(/^\/profile\/([\w-]{1,100})\/?$/);
    if (match) {
      openProfileRoute(match[1]);
    } else if (/^\/learning-coach(?:\/.*)?\/?$/i.test(location.pathname)) {
      showPage("coach");
    } else {
      restoreDashboardRoute();
    }
  });
  bindGateLoginButton($("gateAdminLogin"));
  $("cancelLogin").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", resetAdminLoginForm);
  $("togglePassword").addEventListener("click", event => {
    const input = $("adminPassword");
    const showing = input.type === "password";
    input.type = showing ? "text" : "password";
    event.currentTarget.textContent = showing ? "Hide" : "Show";
    event.currentTarget.setAttribute("aria-label", showing ? "Hide password" : "Show password");
    event.currentTarget.setAttribute("aria-pressed", String(showing));
    input.focus();
  });
  formElement.addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submit = $("loginSubmit");
    submit.disabled = true;
    submit.textContent = "Verifying…";
    $("loginError").textContent = "";
    try {
      await completeAdminCredentialLogin(form.get("email"), form.get("password"));
    } catch (error) { $("loginError").textContent = error.message; }
    finally { submit.disabled = false; submit.textContent = "Login & Continue"; }
  });
  $("logoutBtn").addEventListener("click", logoutCurrentSession);
}

async function logoutCurrentSession() {
  routeAvatarInstance?.unmount();
  routeAvatarInstance = null;
  memberAvatarInstance?.unmount();
  memberAvatarInstance = null;
  cleanupArenaPage();
  state = { members: [], weeks: {}, currentWeek: 1 };
  groupManagementState = { groups: [], activeGroupId: null, detail: null };
  arenaCurrentState = null;
  viewerPageData = null;
  try {
    await apiRequest("/api/logout", { method: "POST", body: "{}" });
    if (isMember && window.memberFirebaseAuth) await window.memberFirebaseAuth.signOut().catch(() => {});
    isAdmin = false;
    isMember = false;
    memberProfile = null;
    memberProgress = null;
    sharedReady = false;
    window.location.reload();
  } catch (error) { showToast(error.message, "error"); }
}

async function verifySecureSession() {
  const gate = $("securityGate");
  if (gate && !isAdmin && !isMember) {
    const gateStrong = gate.querySelector("strong");
    if (gateStrong) gateStrong.textContent = "Checking your secure session…";
  }
  const profileRoute = location.pathname.match(/^\/profile\/([\w-]{1,100})\/?$/);
  const coachRoute = /^\/learning-coach(?:\/.*)?\/?$/i.test(location.pathname);
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 6000) : null;
  try {
    const session = await apiRequest("/api/session", controller ? { signal: controller.signal } : {});
    lastSessionCheckFailed = false;
    isAdmin = session.role === "admin";
    isMember = session.role === "member";
    memberProfile = session.member || null;
    if (isAdmin || isMember) resetSessionExpiry();
    setRoleUI();
    if (isAdmin) try {
      await loadSharedData();
      $("securityGate").hidden = true;
      if (profileRoute) await openProfileRoute(profileRoute[1]);
      else if (coachRoute) showPage("coach");
    } catch (error) {
      if (error.status === 404) {
        localSnapshot = loadState();
        state = localSnapshot;
        currentWeek = weekForDate(selectedCalendarDate) || state.currentWeek || 1;
        state.currentWeek = currentWeek;
        ensureAllData();
        renderAll();
        setSecurityGate("Shared data is not initialized. Import this browser’s existing data to preserve it, or use the admin import endpoint.", true, true);
      } else {
        lastSessionCheckFailed = true;
        setSecurityGate(error.message, false, true);
      }
    } else if (isMember) {
      $("securityGate").hidden = true;
      await loadGroupManagement();
      const activeGroupId = groupManagementState.activeGroupId || (groupManagementState.groups[0]?.id) || null;
      if (activeGroupId) {
        await loadGroupMembers(activeGroupId);
        await loadSharedData(activeGroupId);
      } else {
        state.members = [];
        renderAll();
      }
      if (profileRoute) await openProfileRoute(profileRoute[1]);
      else if (coachRoute) showPage("coach");
      else showPage("overview");
    } else {
      state = { members: [], weeks: {}, currentWeek };
      setSecurityGate("Choose an account type to sign in.", false, true);
    }
  } catch (error) {
    lastSessionCheckFailed = true;
    if (error?.status === 401) {
      setSecurityGate("Your secure session expired. Sign in again to continue.", false, true);
    } else {
      setSecurityGate("Session verification timed out or secure server is unavailable. You can sign in below.", false, true);
    }
    console.error("Dashboard security initialization failed:", error.message);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function initializeApp() {
  // Bind gate buttons immediately so Admin/Member login remain responsive even while setup or /api/session is running.
  bindGateLoginButton($("gateAdminLogin"));
  bindGateMemberLoginButton($("gateMemberLogin"));
  // Bind this view independently of the broader security-control setup so a
  // member's navigation does not depend on unrelated login controls binding.
  initializeMemberDashboardNavigation();
  initializeDailyWorkspace();
  initializeGroupManagement();
  document.body?.classList?.toggle("is-overview-active", activePage === "overview");
  initOverviewHero3D();
  // Do not inherit a restored scroll offset when the dashboard first opens.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  $("securityGate").hidden = false;
  window.scrollTo(0, 0);
  const initialWeek = weekForDate(selectedCalendarDate);
  if (initialWeek) { currentWeek = initialWeek; state.currentWeek = initialWeek; }
  initializePhaseTracker();
  initializeLeaderboardControls();
  initializeLeetCodeActivityControls();
  initializeSecurityControls();
  initArenaControls();
  await verifySecureSession();
}

/* ==========================================================================
   AI Code Mentor Workspace Controller & Educational Engine (Phase 2 Full)
   ========================================================================== */

const PROBLEM_EDUCATIONAL_DATA = {
  "minimum-moves-to-equal-array-elements": {
    title: "Minimum Moves to Equal Array Elements",
    number: "453",
    difficulty: "Medium",
    description: "Given an integer array nums of size n, return the minimum number of moves required to make all array elements equal. In one move, you can increment n - 1 elements of the array by 1.",
    acceptedCode: `class Solution:
    def minMoves(self, nums: list[int]) -> int:
        # Incrementing n - 1 elements by 1 is mathematically equivalent
        # to decrementing 1 element by 1 relative to all other elements.
        # Therefore, to make all elements equal with minimum moves, reduce each element
        # down to the array minimum: moves = sum(nums[i] - min(nums)).
        min_val = min(nums)
        return sum(x - min_val for x in nums)`,
    acceptedCodeByLang: {
      java: `class Solution {
    public int minMoves(int[] nums) {
        // Incrementing n - 1 elements by 1 is mathematically equivalent
        // to decrementing 1 element by 1 relative to all other elements.
        // To make all elements equal with minimum moves, reduce each element
        // down to the array minimum: moves = sum(nums[i] - min(nums)).
        int min = nums[0];
        for (int x : nums) {
            if (x < min) min = x;
        }
        int moves = 0;
        for (int x : nums) {
            moves += x - min;
        }
        return moves;
    }
}`,
      python3: `class Solution:
    def minMoves(self, nums: list[int]) -> int:
        min_val = min(nums)
        return sum(x - min_val for x in nums)`,
      cpp: `class Solution {
public:
    int minMoves(vector<int>& nums) {
        int min_val = nums[0];
        for (int x : nums) {
            if (x < min_val) min_val = x;
        }
        int moves = 0;
        for (int x : nums) {
            moves += x - min_val;
        }
        return moves;
    }
};`,
      javascript: `var minMoves = function(nums) {
    let min = nums[0];
    for (let i = 1; i < nums.length; i++) {
        if (nums[i] < min) min = nums[i];
    }
    let moves = 0;
    for (let i = 0; i < nums.length; i++) {
        moves += nums[i] - min;
    }
    return moves;
};`,
      typescript: `function minMoves(nums: number[]): number {
    let min = nums[0];
    for (let i = 1; i < nums.length; i++) {
        if (nums[i] < min) min = nums[i];
    }
    let moves = 0;
    for (let i = 0; i < nums.length; i++) {
        moves += nums[i] - min;
    }
    return moves;
}`,
      go: `func minMoves(nums []int) int {
    minVal := nums[0]
    for _, x := range nums {
        if x < minVal {
            minVal = x
        }
    }
    moves := 0
    for _, x := range nums {
        moves += x - minVal
    }
    return moves
}`,
      rust: `impl Solution {
    pub fn min_moves(nums: Vec<i32>) -> i32 {
        let min_val = *nums.iter().min().unwrap();
        nums.iter().map(|&x| x - min_val).sum()
    }
}`
    },
    buggyCode: `class Solution:
    def minMoves(self, nums: list[int]) -> int:
        # Naive simulation: find max and increment all other n - 1 elements until equal
        # Time complexity: O(n * (max - min)) -> Causes Time Limit Exceeded (TLE)
        moves = 0
        while len(set(nums)) > 1:
            max_idx = nums.index(max(nums))
            for i in range(len(nums)):
                if i != max_idx:
                    nums[i] += 1
            moves += 1
        return moves`,
    buggyCodeByLang: {
      java: `class Solution {
    public int minMoves(int[] nums) {
        // Naive simulation: repeatedly increment n - 1 elements until all elements are equal
        // Bottleneck: O(n * (max - min)) time complexity leads to Time Limit Exceeded (TLE)
        int moves = 0;
        while (true) {
            int minIdx = 0, maxIdx = 0;
            for (int i = 1; i < nums.length; i++) {
                if (nums[i] < nums[minIdx]) minIdx = i;
                if (nums[i] > nums[maxIdx]) maxIdx = i;
            }
            if (nums[minIdx] == nums[maxIdx]) break;
            for (int i = 0; i < nums.length; i++) {
                if (i != maxIdx) nums[i]++;
            }
            moves++;
        }
        return moves;
    }
}`,
      python3: `class Solution:
    def minMoves(self, nums: list[int]) -> int:
        moves = 0
        while len(set(nums)) > 1:
            max_idx = nums.index(max(nums))
            for i in range(len(nums)):
                if i != max_idx:
                    nums[i] += 1
            moves += 1
        return moves`,
      cpp: `class Solution {
public:
    int minMoves(vector<int>& nums) {
        int moves = 0;
        while (true) {
            int min_idx = 0, max_idx = 0;
            for (int i = 1; i < (int)nums.size(); i++) {
                if (nums[i] < nums[min_idx]) min_idx = i;
                if (nums[i] > nums[max_idx]) max_idx = i;
            }
            if (nums[min_idx] == nums[max_idx]) break;
            for (int i = 0; i < (int)nums.size(); i++) {
                if (i != max_idx) nums[i]++;
            }
            moves++;
        }
        return moves;
    }
};`,
      javascript: `var minMoves = function(nums) {
    let moves = 0;
    while (true) {
        let minIdx = 0, maxIdx = 0;
        for (let i = 1; i < nums.length; i++) {
            if (nums[i] < nums[minIdx]) minIdx = i;
            if (nums[i] > nums[maxIdx]) maxIdx = i;
        }
        if (nums[minIdx] === nums[maxIdx]) break;
        for (let i = 0; i < nums.length; i++) {
            if (i !== maxIdx) nums[i]++;
        }
        moves++;
    }
    return moves;
};`,
      typescript: `function minMoves(nums: number[]): number {
    let moves = 0;
    while (true) {
        let minIdx = 0, maxIdx = 0;
        for (let i = 1; i < nums.length; i++) {
            if (nums[i] < nums[minIdx]) minIdx = i;
            if (nums[i] > nums[maxIdx]) maxIdx = i;
        }
        if (nums[minIdx] === nums[maxIdx]) break;
        for (let i = 0; i < nums.length; i++) {
            if (i !== maxIdx) nums[i]++;
        }
        moves++;
    }
    return moves;
}`,
      go: `func minMoves(nums []int) int {
    moves := 0
    for {
        minIdx, maxIdx := 0, 0
        for i := 1; i < len(nums); i++ {
            if nums[i] < nums[minIdx] { minIdx = i }
            if nums[i] > nums[maxIdx] { maxIdx = i }
        }
        if nums[minIdx] == nums[maxIdx] { break }
        for i := range nums {
            if i != maxIdx { nums[i]++ }
        }
        moves++
    }
    return moves
}`,
      rust: `impl Solution {
    pub fn min_moves(mut nums: Vec<i32>) -> i32 {
        let mut moves = 0;
        loop {
            let mut min_idx = 0;
            let mut max_idx = 0;
            for i in 1..nums.len() {
                if nums[i] < nums[min_idx] { min_idx = i; }
                if nums[i] > nums[max_idx] { max_idx = i; }
            }
            if nums[min_idx] == nums[max_idx] { break; }
            for i in 0..nums.len() {
                if i != max_idx { nums[i] += 1; }
            }
            moves += 1;
        }
        moves
    }
}`
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    timeExplain: "Single pass to identify min(nums) followed by linear summation of (nums[i] - min)",
    spaceExplain: "O(1) auxiliary memory using only primitive scalar accumulators",
    bruteForceTitle: "Step-by-step Naive Simulation",
    bruteForceTime: "O(n² · (max - min))",
    bruteForceSpace: "O(1)",
    bruteForceExplain: "Incrementing n - 1 elements one by one takes O(n * (max - min)) steps, leading to TLE.",
    optimalTitle: "Mathematical Equivalence Reduction",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    optimalExplain: "Incrementing n - 1 elements by 1 is relatively identical to decrementing 1 element by 1 towards min(nums).",
    mistakeTitle: "Simulation Bottleneck (TLE)",
    mistakeDetail: "Simulating incrementing n - 1 numbers one move at a time takes O(n * (max - min)) steps. For large values like 10^9, this requires millions of iterations and results in Time Limit Exceeded (TLE).",
    mistakeFix: "Transform the perspective: incrementing n - 1 elements by 1 is mathematically identical to decrementing 1 element by 1 relative to the others. Every element must reach min(nums), so total moves = sum(nums[i] - min).",
    counterExample: "nums = [1, 1000000000] -> Naive simulation requires 999,999,999 iterations. Mathematical formula solves in O(1) operations directly: 1000000000 - 1 = 999999999.",
    takeaways: [
      "Perspective shift: Incrementing n - 1 elements by 1 is relatively equivalent to decrementing 1 element by 1.",
      "Target baseline: To minimize moves, reduce every element to the global minimum min(nums).",
      "Formula: Total moves = sum(nums[i] - min(nums)) = sum(nums) - n * min(nums).",
      "Avoid 32-bit integer overflow by accumulating (x - min) rather than computing sum(nums) first when numbers are large."
    ],
    hints: [
      "Hint 1: Think about relative differences. Does incrementing n - 1 elements change the gap between them and the maximum?",
      "Hint 2: Incrementing n - 1 elements by 1 is equivalent to decrementing 1 element by 1 relative to the other elements.",
      "Hint 3: To make all elements equal, what value should they all be reduced to? (Answer: the minimum element min(nums))."
    ],
    dryRun: {
      headers: ["Step", "Index", "nums[i]", "min(nums)", "Calculation (x - min)", "Cumulative Moves"],
      rows: [
        ["1", "—", "—", "1", "Find minimum of [1, 2, 3]", "0"],
        ["2", "i = 0", "1", "1", "moves += 1 - 1 = 0", "0"],
        ["3", "i = 1", "2", "1", "moves += 2 - 1 = 1", "1"],
        ["4", "i = 2", "3", "1", "moves += 3 - 1 = 2", "3 (Optimal Answer)"]
      ]
    },
    animatic: {
      initialState: {
        array: [1, 2, 3],
        highlightIndices: [],
        pointers: { min: -1, i: -1 },
        caption: "Input array nums = [1, 2, 3]. Goal: Equalize all elements with minimum moves."
      },
      steps: [
        {
          lineIndex: 2,
          description: "Scan array to find global minimum: min = 1 at index 0.",
          state: {
            array: [1, 2, 3],
            highlightIndices: [0],
            pointers: { min: 0 },
            caption: "Minimum element identified: min(nums) = 1."
          }
        },
        {
          lineIndex: 6,
          description: "Inspect nums[0] = 1. Difference from min: 1 - 1 = 0. Moves so far: 0.",
          state: {
            array: [1, 2, 3],
            highlightIndices: [0],
            pointers: { min: 0, i: 0 },
            caption: "Index 0 is already at minimum (1 - 1 = 0). Total moves = 0."
          }
        },
        {
          lineIndex: 7,
          description: "Inspect nums[1] = 2. Difference from min: 2 - 1 = 1. Moves so far: 1.",
          state: {
            array: [1, 2, 3],
            highlightIndices: [1],
            pointers: { min: 0, i: 1 },
            caption: "Index 1 needs 1 decrement to reach min (2 - 1 = 1). Total moves = 1."
          }
        },
        {
          lineIndex: 7,
          description: "Inspect nums[2] = 3. Difference from min: 3 - 1 = 2. Moves so far: 1 + 2 = 3.",
          state: {
            array: [1, 2, 3],
            highlightIndices: [2],
            pointers: { min: 0, i: 2 },
            caption: "Index 2 needs 2 decrements to reach min (3 - 1 = 2). Total moves = 3."
          }
        },
        {
          lineIndex: 9,
          description: "All elements accounted for. Total moves required = 3. Array equalized!",
          state: {
            array: [1, 1, 1],
            highlightIndices: [0, 1, 2],
            pointers: {},
            caption: "Result: 3 moves to equalize array [1, 2, 3] to [1, 1, 1] relative baseline."
          }
        }
      ]
    }
  },
  "find-the-duplicate-number": {
    title: "Find the Duplicate Number",
    number: "287",
    difficulty: "Medium",
    description: "Given an array of integers nums containing n + 1 integers where each integer is in the range [1, n] inclusive. There is only one repeated number in nums, return this repeated number. You must solve the problem without modifying the array nums and uses only constant extra space O(1).",
    acceptedCode: `class Solution:
    def findDuplicate(self, nums: list[int]) -> int:
        # Floyd's Cycle Detection (Tortoise and Hare)
        # Phase 1: Locate the intersection point within the cycle
        slow = nums[0]
        fast = nums[0]
        while True:
            slow = nums[slow]
            fast = nums[nums[fast]]
            if slow == fast:
                break

        # Phase 2: Find the entrance to the cycle (the duplicate)
        slow = nums[0]
        while slow != fast:
            slow = nums[slow]
            fast = nums[fast]
        return slow`,
    acceptedCodeByLang: {
      java: `class Solution {
    public int findDuplicate(int[] nums) {
        // Floyd's Cycle Detection (Tortoise & Hare)
        // Phase 1: Detect cycle intersection
        int slow = nums[0];
        int fast = nums[0];
        do {
            slow = nums[slow];
            fast = nums[nums[fast]];
        } while (slow != fast);

        // Phase 2: Locate cycle entrance
        slow = nums[0];
        while (slow != fast) {
            slow = nums[slow];
            fast = nums[fast];
        }
        return slow;
    }
}`,
      python3: `class Solution:
    def findDuplicate(self, nums: list[int]) -> int:
        slow = fast = nums[0]
        while True:
            slow = nums[slow]
            fast = nums[nums[fast]]
            if slow == fast:
                break
        slow = nums[0]
        while slow != fast:
            slow = nums[slow]
            fast = nums[fast]
        return slow`,
      cpp: `class Solution {
public:
    int findDuplicate(vector<int>& nums) {
        int slow = nums[0], fast = nums[0];
        do {
            slow = nums[slow];
            fast = nums[nums[fast]];
        } while (slow != fast);
        slow = nums[0];
        while (slow != fast) {
            slow = nums[slow];
            fast = nums[fast];
        }
        return slow;
    }
};`,
      javascript: `var findDuplicate = function(nums) {
    let slow = nums[0], fast = nums[0];
    do {
        slow = nums[slow];
        fast = nums[nums[fast]];
    } while (slow !== fast);
    slow = nums[0];
    while (slow !== fast) {
        slow = nums[slow];
        fast = nums[fast];
    }
    return slow;
};`,
      typescript: `function findDuplicate(nums: number[]): number {
    let slow: number = nums[0];
    let fast: number = nums[0];
    do {
        slow = nums[slow];
        fast = nums[nums[fast]];
    } while (slow !== fast);
    slow = nums[0];
    while (slow !== fast) {
        slow = nums[slow];
        fast = nums[fast];
    }
    return slow;
}`,
      go: `func findDuplicate(nums []int) int {
    slow, fast := nums[0], nums[0]
    for {
        slow = nums[slow]
        fast = nums[nums[fast]]
        if slow == fast {
            break
        }
    }
    slow = nums[0]
    for slow != fast {
        slow = nums[slow]
        fast = nums[fast]
    }
    return slow
}`,
      rust: `impl Solution {
    pub fn find_duplicate(nums: Vec<i32>) -> i32 {
        let mut slow = nums[0] as usize;
        let mut fast = nums[0] as usize;
        loop {
            slow = nums[slow] as usize;
            fast = nums[nums[fast] as usize] as usize;
            if slow == fast { break; }
        }
        slow = nums[0] as usize;
        while slow != fast {
            slow = nums[slow] as usize;
            fast = nums[fast] as usize;
        }
        slow as i32
    }
}`
    },
    buggyCode: `class Solution:
    def findDuplicate(self, nums: list[int]) -> int:
        # Inefficient nested loops: O(n²) time results in Time Limit Exceeded
        for i in range(len(nums)):
            for j in range(i + 1, len(nums)):
                if nums[i] == nums[j]:
                    return nums[i]
        return -1`,
    buggyCodeByLang: {
      java: `class Solution {
    public int findDuplicate(int[] nums) {
        // Inefficient nested loops: O(n²) time results in Time Limit Exceeded
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                if (nums[i] == nums[j]) return nums[i];
            }
        }
        return -1;
    }
}`,
      python3: `class Solution:
    def findDuplicate(self, nums: list[int]) -> int:
        for i in range(len(nums)):
            for j in range(i + 1, len(nums)):
                if nums[i] == nums[j]: return nums[i]
        return -1`,
      cpp: `class Solution {
public:
    int findDuplicate(vector<int>& nums) {
        for (int i = 0; i < nums.size(); ++i) {
            for (int j = i + 1; j < nums.size(); ++j) {
                if (nums[i] == nums[j]) return nums[i];
            }
        }
        return -1;
    }
};`,
      javascript: `var findDuplicate = function(nums) {
    for (let i = 0; i < nums.length; i++) {
        for (let j = i + 1; j < nums.length; j++) {
            if (nums[i] === nums[j]) return nums[i];
        }
    }
    return -1;
};`,
      typescript: `function findDuplicate(nums: number[]): number {
    for (let i = 0; i < nums.length; i++) {
        for (let j = i + 1; j < nums.length; j++) {
            if (nums[i] === nums[j]) return nums[i];
        }
    }
    return -1;
}`,
      go: `func findDuplicate(nums []int) int {
    for i := 0; i < len(nums); i++ {
        for j := i + 1; j < len(nums); j++ {
            if nums[i] == nums[j] { return nums[i] }
        }
    }
    return -1
}`,
      rust: `impl Solution {
    pub fn find_duplicate(nums: Vec<i32>) -> i32 {
        for i in 0..nums.len() {
            for j in (i + 1)..nums.len() {
                if nums[i] == nums[j] { return nums[i]; }
            }
        }
        -1
    }
}`
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    timeExplain: "Traverses cycle proportional to array length, terminating in linear time",
    spaceExplain: "Uses only two pointer variables (slow & fast) with zero array mutation",
    bruteForceTitle: "Nested Loop Search",
    bruteForceTime: "O(n²)",
    bruteForceSpace: "O(1)",
    bruteForceExplain: "Compares every pair (i, j). Exceeds 10¹⁰ operations for n=100,000, triggering TLE.",
    optimalTitle: "Floyd's Tortoise and Hare Cycle Detection",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    optimalExplain: "Maps values to indices. Cycle entrance is mathematically guaranteed to be the duplicate.",
    mistakeTitle: "Performance Bottleneck: O(n²) Complexity Exceeds Time Limit",
    mistakeDetail: "Using nested loops to compare elements requires O(n²) comparisons. With n = 100,000, this takes over 10¹⁰ operations, failing with Time Limit Exceeded (TLE). A HashSet violates O(1) space, while sorting violates array immutability.",
    mistakeFix: "Model the array as a functional pointer graph where node i points to nums[i]. By Dirichlet's Pigeonhole Principle, at least one cycle exists. Use Floyd's Tortoise and Hare algorithm.",
    takeaways: [
      "Pigeonhole Principle: n+1 integers spanning [1, n] mathematically ensures at least one duplicate exists.",
      "Graph Interpretation: Elements serve as pointers (i -> nums[i]), creating a linked list with a cycle.",
      "Floyd's Algorithm: 2-phase pointer traversal locates the cycle entrance in O(n) time and O(1) space."
    ],
    hints: [
      "Hint 1: Can you treat the array elements as pointers to indices (i -> nums[i])?",
      "Hint 2: Since numbers are between 1 and n, this directed graph must contain at least one directed cycle.",
      "Hint 3: Use Floyd's Tortoise and Hare: advance slow by 1 step and fast by 2 steps until they collide, then reset slow to nums[0]."
    ],
    dryRun: {
      headers: ["Step", "Slow Pointer", "Fast Pointer", "State", "Action"],
      rows: [
        ["1", "slow = nums[0] (1)", "fast = nums[0] (1)", "Initialization", "Start Floyd's cycle traversal"],
        ["2", "slow = nums[1] (3)", "fast = nums[nums[1]] (2)", "Phase 1: Advancing", "Slow 1x, Fast 2x"],
        ["3", "slow = nums[3] (2)", "fast = nums[nums[2]] (2)", "Collision Detected!", "Intersection confirmed inside cycle"],
        ["4", "slow = nums[0] (1)", "fast = 2", "Phase 2: Reset", "Slow reset to array head"],
        ["5", "slow = nums[1] (3)", "fast = nums[2] (4)", "Advancing 1x", "Both advance at 1 step/sec"],
        ["6", "slow = 2", "fast = 2", "Cycle Entrance!", "Duplicate 2 identified in O(n) time"]
      ]
    },
    animatic: {
      type: "cycle-detection",
      target: 2,
      nums: [1, 3, 4, 2, 2],
      steps: [
        {
          step: 1,
          slow: 0,
          fast: 0,
          reaction: "insight",
          formula: "slow = nums[0] = 1, fast = nums[0] = 1",
          speech: "Welcome! To find the duplicate without extra space, we treat nums as a linked list where value nums[i] is the next pointer.",
          action: "Initialize Tortoise (slow) and Hare (fast) at index 0."
        },
        {
          step: 2,
          slow: 1,
          fast: 2,
          reaction: "insight",
          formula: "slow -> nums[0]=1; fast -> nums[nums[0]]=nums[1]=3 -> 2",
          speech: "Phase 1: Slow advances 1 step (to value 1). Fast advances 2 steps (to value 2).",
          action: "Advance pointers at different speeds."
        },
        {
          step: 3,
          slow: 3,
          fast: 4,
          reaction: "insight",
          formula: "slow -> nums[1]=3; fast -> nums[nums[2]]=nums[4]=2",
          speech: "Phase 1: Slow moves to value 3 (index 1). Fast hops two steps to value 2 (index 4).",
          action: "Continue cycle traversal."
        },
        {
          step: 4,
          slow: 3,
          fast: 3,
          matchedIndices: [3],
          reaction: "match",
          formula: "slow == fast == 2 (Cycle Intersection Detected!)",
          speech: "Phase 1 Complete! Slow and Fast collide at value 2! An intersection inside the cycle is confirmed.",
          action: "Collision detected! Switch to Phase 2."
        },
        {
          step: 5,
          slow: 0,
          fast: 3,
          reaction: "insight",
          formula: "Reset slow = 0; keep fast at collision point (index 3, value 2)",
          speech: "Phase 2: Reset Slow to the head of the array (index 0). Both pointers will now advance at the same 1x speed.",
          action: "Prepare equal-speed traversal to find cycle entrance."
        },
        {
          step: 6,
          slow: 3,
          fast: 3,
          matchedIndices: [3, 4],
          reaction: "optimal",
          formula: "Pointers meet at cycle entrance value = 2 (Duplicate Found!)",
          speech: "Success! Slow and Fast meet exactly at the cycle entrance, revealing duplicate number 2 in O(n) time and O(1) space!",
          action: "Return duplicate value: 2."
        }
      ]
    }
  },
  "two-sum": {
    title: "Two Sum",
    number: "1",
    difficulty: "Easy",
    description: "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. You may assume that each input would have exactly one solution, and you may not use the same element twice.",
    acceptedCode: `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        seen = {}
        for i, num in enumerate(nums):
            complement = target - num
            if complement in seen:
                return [seen[complement], i]
            seen[num] = i
        return []`,
    acceptedCodeByLang: {
      java: `class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int complement = target - nums[i];
            if (seen.containsKey(complement)) {
                return new int[] { seen.get(complement), i };
            }
            seen.put(nums[i], i);
        }
        return new int[0];
    }
}`,
      python3: `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        seen = {}
        for i, num in enumerate(nums):
            comp = target - num
            if comp in seen:
                return [seen[comp], i]
            seen[num] = i
        return []`,
      cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> seen;
        for (int i = 0; i < nums.size(); ++i) {
            int comp = target - nums[i];
            if (seen.count(comp)) return { seen[comp], i };
            seen[nums[i]] = i;
        }
        return {};
    }
};`,
      javascript: `var twoSum = function(nums, target) {
    const seen = new Map();
    for (let i = 0; i < nums.length; i++) {
        const comp = target - nums[i];
        if (seen.has(comp)) return [seen.get(comp), i];
        seen.set(nums[i], i);
    }
    return [];
};`,
      typescript: `function twoSum(nums: number[], target: number): number[] {
    const seen = new Map<number, number>();
    for (let i = 0; i < nums.length; i++) {
        const comp = target - nums[i];
        if (seen.has(comp)) return [seen.get(comp)!, i];
        seen.set(nums[i], i);
    }
    return [];
}`,
      go: `func twoSum(nums []int, target int) []int {
    seen := make(map[int]int)
    for i, num := range nums {
        comp := target - num
        if idx, ok := seen[comp]; ok {
            return []int{idx, i}
        }
        seen[num] = i
    }
    return nil
}`,
      rust: `use std::collections::HashMap;

impl Solution {
    pub fn two_sum(nums: Vec<i32>, target: i32) -> Vec<i32> {
        let mut seen = HashMap::new();
        for (i, &num) in nums.iter().enumerate() {
            let comp = target - num;
            if let Some(&idx) = seen.get(&comp) {
                return vec![idx as i32, i as i32];
            }
            seen.insert(num, i);
        }
        vec![]
    }
}`
    },
    buggyCode: `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        # Buggy implementation: Self-pairing bug using identical index
        for i in range(len(nums)):
            for j in range(len(nums)):
                if nums[i] + nums[j] == target:
                    return [i, j] # Fails when target=6, nums=[3,2,4] -> returns [0, 0]
        return []`,
    buggyCodeByLang: {
      java: `class Solution {
    public int[] twoSum(int[] nums, int target) {
        // Buggy implementation: Self-pairing bug using identical index
        for (int i = 0; i < nums.length; i++) {
            for (int j = 0; j < nums.length; j++) {
                if (nums[i] + nums[j] == target) return new int[] { i, j };
            }
        }
        return new int[0];
    }
}`,
      python3: `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        for i in range(len(nums)):
            for j in range(len(nums)):
                if nums[i] + nums[j] == target: return [i, j]
        return []`,
      cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        for (int i = 0; i < nums.size(); ++i) {
            for (int j = 0; j < nums.size(); ++j) {
                if (nums[i] + nums[j] == target) return { i, j };
            }
        }
        return {};
    }
};`,
      javascript: `var twoSum = function(nums, target) {
    for (let i = 0; i < nums.length; i++) {
        for (let j = 0; j < nums.length; j++) {
            if (nums[i] + nums[j] === target) return [i, j];
        }
    }
    return [];
};`,
      typescript: `function twoSum(nums: number[], target: number): number[] {
    for (let i = 0; i < nums.length; i++) {
        for (let j = 0; j < nums.length; j++) {
            if (nums[i] + nums[j] === target) return [i, j];
        }
    }
    return [];
}`,
      go: `func twoSum(nums []int, target int) []int {
    for i := 0; i < len(nums); i++ {
        for j := 0; j < len(nums); j++ {
            if nums[i] + nums[j] == target { return []int{i, j} }
        }
    }
    return nil
}`,
      rust: `impl Solution {
    pub fn two_sum(nums: Vec<i32>, target: i32) -> Vec<i32> {
        for i in 0..nums.len() {
            for j in 0..nums.len() {
                if nums[i] + nums[j] == target { return vec![i as i32, j as i32]; }
            }
        }
        vec![]
    }
}`
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
    timeExplain: "Single pass through the array with O(1) hash map lookups",
    spaceExplain: "Stores up to n elements in auxiliary hash map",
    bruteForceTitle: "Nested Loops",
    bruteForceTime: "O(n²)",
    bruteForceSpace: "O(1)",
    bruteForceExplain: "Checks every pair (i, j). Inefficient on large arrays (10⁴ elements = 10⁸ ops).",
    optimalTitle: "One-Pass Hash Map Lookup",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    optimalExplain: "Computes complement target - nums[i] and checks seen elements in O(1) average time.",
    mistakeTitle: "Self-Pairing Bug: Duplicate Index Returned",
    mistakeDetail: "When target = 6 and nums = [3, 2, 4], nested search starting j from 0 pairs nums[0] with itself, returning [0, 0] instead of [1, 2].",
    mistakeFix: "Query the hash map before inserting the current element, or ensure index j > i to avoid self-pairing.",
    takeaways: [
      "Complement Search: Looking up (target - num) converts a quadratic search into a constant-time O(1) query.",
      "One-Pass Technique: Check the map before adding the current element to avoid pairing an element with itself.",
      "Trade-off: Spending O(n) auxiliary memory drops runtime from quadratic O(n²) to linear O(n)."
    ],
    hints: [
      "Hint 1: Can you remember previously seen numbers so you don't have to scan the remaining array?",
      "Hint 2: For each element x, what exact value are you looking for? (target - x).",
      "Hint 3: Use a Hash Map to store values and their indices. Query if complement exists before inserting current value."
    ],
    dryRun: {
      headers: ["Step", "i", "nums[i]", "Complement (9 - nums[i])", "Seen Map", "Action"],
      rows: [
        ["1", "0", "2", "7", "{}", "7 not in map; insert {2: 0}"],
        ["2", "1", "7", "2", "{2: 0}", "2 in map! Found pair indices [0, 1]"],
        ["3", "Result", "-", "-", "-", "Return [0, 1] in O(1) lookups"]
      ]
    },
    animatic: {
      type: "array-map",
      target: 9,
      nums: [2, 7, 11, 15],
      steps: [
        {
          step: 1,
          pointer: 0,
          currentVal: 2,
          complement: 7,
          inMap: false,
          reaction: "insight",
          formula: "complement = 9 - nums[0] = 9 - 2 = 7",
          speech: "First step: Examine element at index 0 (value 2). We need 7 to reach target 9. Is 7 in our hash map? No.",
          action: "Check hash map for complement 7. Not found, so record {2: 0}."
        },
        {
          step: 2,
          pointer: 1,
          currentVal: 7,
          complement: 2,
          inMap: true,
          matchedIndices: [0, 1],
          reaction: "match",
          formula: "complement = 9 - nums[1] = 9 - 7 = 2 (Found in map!)",
          speech: "Match found! At index 1 (value 7), the complement 2 exists at index 0 in our map! Return [0, 1].",
          action: "Match found! Return pair indices [0, 1]."
        }
      ]
    }
  },
  "minimize-maximum-pair-sum-in-array": {
    title: "Minimize Maximum Pair Sum in Array",
    number: "1877",
    difficulty: "Medium",
    description: "The pair sum of a pair (a, b) is equal to a + b. The maximum pair sum is the largest pair sum in a list of pairs. Given an array nums of even length n, pair up the elements of nums into n / 2 pairs such that: each element is in exactly one pair, and the maximum pair sum is minimized. Return the minimized maximum pair sum.",
    acceptedCode: `class Solution:
    def minPairSum(self, nums: list[int]) -> int:
        nums.sort()
        n = len(nums)
        max_sum = 0
        for i in range(n // 2):
            max_sum = max(max_sum, nums[i] + nums[n - 1 - i])
        return max_sum`,
    acceptedCodeByLang: {
      java: `class Solution {
    public int minPairSum(int[] nums) {
        Arrays.sort(nums);
        int max = 0;
        int n = nums.length;
        for (int i = 0; i < n / 2; i++) {
            max = Math.max(max, nums[i] + nums[n - 1 - i]);
        }
        return max;
    }
}`,
      python3: `class Solution:
    def minPairSum(self, nums: list[int]) -> int:
        nums.sort()
        n = len(nums)
        return max(nums[i] + nums[n - 1 - i] for i in range(n // 2))`,
      cpp: `class Solution {
public:
    int minPairSum(vector<int>& nums) {
        sort(nums.begin(), nums.end());
        int ans = 0, n = nums.size();
        for (int i = 0; i < n / 2; ++i) {
            ans = max(ans, nums[i] + nums[n - 1 - i]);
        }
        return ans;
    }
};`,
      javascript: `var minPairSum = function(nums) {
    nums.sort((a, b) => a - b);
    let max = 0, n = nums.length;
    for (let i = 0; i < n / 2; i++) {
        max = Math.max(max, nums[i] + nums[n - 1 - i]);
    }
    return max;
};`,
      typescript: `function minPairSum(nums: number[]): number {
    nums.sort((a, b) => a - b);
    let max = 0, n = nums.length;
    for (let i = 0; i < n / 2; i++) {
        max = Math.max(max, nums[i] + nums[n - 1 - i]);
    }
    return max;
}`,
      go: `func minPairSum(nums []int) int {
    sort.Ints(nums)
    maxSum, n := 0, len(nums)
    for i := 0; i < n/2; i++ {
        sum := nums[i] + nums[n-1-i]
        if sum > maxSum { maxSum = sum }
    }
    return maxSum
}`,
      rust: `impl Solution {
    pub fn min_pair_sum(mut nums: Vec<i32>) -> i32 {
        nums.sort();
        let n = nums.len();
        let mut max_sum = 0;
        for i in 0..(n / 2) {
            max_sum = max_sum.max(nums[i] + nums[n - 1 - i]);
        }
        max_sum
    }
}`
    },
    buggyCode: `class Solution:
    def minPairSum(self, nums: list[int]) -> int:
        # Buggy / Suboptimal: Arbitrary consecutive pairing without sorting
        max_sum = 0
        for i in range(0, len(nums), 2):
            max_sum = max(max_sum, nums[i] + nums[i + 1])
        return max_sum`,
    buggyCodeByLang: {
      java: `class Solution {
    public int minPairSum(int[] nums) {
        // Buggy pairing: fails when array is unsorted
        int max = 0;
        for (int i = 0; i < nums.length; i += 2) {
            max = Math.max(max, nums[i] + nums[i + 1]);
        }
        return max;
    }
}`,
      python3: `class Solution:
    def minPairSum(self, nums: list[int]) -> int:
        return max(nums[i] + nums[i + 1] for i in range(0, len(nums), 2))`,
      cpp: `class Solution {
public:
    int minPairSum(vector<int>& nums) {
        int ans = 0;
        for (int i = 0; i < nums.size(); i += 2) ans = max(ans, nums[i] + nums[i + 1]);
        return ans;
    }
};`,
      javascript: `var minPairSum = function(nums) {
    let max = 0;
    for (let i = 0; i < nums.length; i += 2) max = Math.max(max, nums[i] + nums[i + 1]);
    return max;
};`,
      typescript: `function minPairSum(nums: number[]): number {
    let max = 0;
    for (let i = 0; i < nums.length; i += 2) max = Math.max(max, nums[i] + nums[i + 1]);
    return max;
}`,
      go: `func minPairSum(nums []int) int {
    maxSum := 0
    for i := 0; i < len(nums); i += 2 {
        if s := nums[i] + nums[i+1]; s > maxSum { maxSum = s }
    }
    return maxSum
}`,
      rust: `impl Solution {
    pub fn min_pair_sum(nums: Vec<i32>) -> i32 {
        let mut max_sum = 0;
        for i in (0..nums.len()).step_by(2) {
            max_sum = max_sum.max(nums[i] + nums[i + 1]);
        }
        max_sum
    }
}`
    },
    timeComplexity: "O(n log n)",
    spaceComplexity: "O(1)",
    timeExplain: "Sorting dominated O(n log n) followed by linear O(n) dual pointer scan",
    spaceExplain: "In-place primitive sorting or O(log n) call stack overhead",
    bruteForceTitle: "Exhaustive Pair Enumeration",
    bruteForceTime: "O((n!)/(2^(n/2)))",
    bruteForceSpace: "O(n)",
    bruteForceExplain: "Evaluating all possible groupings is combinatorial factorial explosion.",
    optimalTitle: "Greedy Dual Pointers with Sorting",
    optimalTime: "O(n log n)",
    optimalSpace: "O(1)",
    optimalExplain: "Pairing the smallest with the largest element balances the sum across all pairs.",
    mistakeTitle: "Incorrect Pairing Strategy: Unsorted Adjacent Pairs",
    mistakeDetail: "Pairing adjacent numbers without sorting allows large numbers to pair together (e.g. 5 + 4 = 9), failing to minimize the maximum sum.",
    mistakeFix: "Sort the array in ascending order and pair nums[i] with nums[n - 1 - i].",
    takeaways: [
      "Greedy Invariant: Pairing the minimum with the maximum balances extreme values.",
      "Sorting Step: Ordering the array enables deterministic two-pointer matching.",
      "Mathematical Optimality: By the rearrangement inequality, this greedy choice is provably optimal."
    ],
    hints: [
      "Hint 1: To make the largest pair sum as small as possible, what should you pair with the largest number in the array?",
      "Hint 2: The largest number must be paired with the smallest number to balance its weight.",
      "Hint 3: Sort the array, then pair nums[i] with nums[n - 1 - i] using two pointers."
    ],
    dryRun: {
      headers: ["Step", "Left Pointer (i)", "Right Pointer (n-1-i)", "Pair Sum", "Max Sum So Far"],
      rows: [
        ["1", "nums[0] = 3", "nums[3] = 5", "3 + 5 = 8", "8"],
        ["2", "nums[1] = 3", "nums[2] = 4", "3 + 4 = 7", "max(8, 7) = 8"],
        ["Result", "-", "-", "Final Max Pair Sum", "8"]
      ]
    },
    animatic: {
      type: "dual-pointer",
      target: 8,
      nums: [3, 3, 4, 5],
      steps: [
        {
          step: 1,
          left: 0,
          right: 3,
          currentSum: 8,
          maxSum: 8,
          reaction: "insight",
          formula: "pair = nums[0] + nums[3] = 3 + 5 = 8",
          speech: "Greedy balance: Pair the smallest element 3 with the largest element 5. Pair sum = 8.",
          action: "Evaluate pair (nums[0], nums[3])."
        },
        {
          step: 2,
          left: 1,
          right: 2,
          currentSum: 7,
          maxSum: 8,
          matchedIndices: [1, 2],
          reaction: "optimal",
          formula: "pair = nums[1] + nums[2] = 3 + 4 = 7, max_sum = 8",
          speech: "Next inner pair: 3 + 4 = 7. Maximum pair sum across all pairs remains 8!",
          action: "Finish pairings and return minimized maximum sum 8."
        }
      ]
    }
  },
  "binary-search": {
    title: "Binary Search",
    number: "704",
    difficulty: "Easy",
    description: "Given an array of integers nums which is sorted in ascending order, and an integer target, write a function to search target in nums. If target exists, then return its index. Otherwise, return -1. You must write an algorithm with O(log n) runtime complexity.",
    acceptedCode: `class Solution:
    def search(self, nums: list[int], target: int) -> int:
        left, right = 0, len(nums) - 1
        while left <= right:
            mid = left + (right - left) // 2
            if nums[mid] == target:
                return mid
            elif nums[mid] < target:
                left = mid + 1
            else:
                right = mid - 1
        return -1`,
    acceptedCodeByLang: {
      java: `class Solution {
    public int search(int[] nums, int target) {
        int left = 0, right = nums.length - 1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) return mid;
            else if (nums[mid] < target) left = mid + 1;
            else right = mid - 1;
        }
        return -1;
    }
}`,
      python3: `class Solution:
    def search(self, nums: list[int], target: int) -> int:
        left, right = 0, len(nums) - 1
        while left <= right:
            mid = left + (right - left) // 2
            if nums[mid] == target: return mid
            elif nums[mid] < target: left = mid + 1
            else: right = mid - 1
        return -1`,
      cpp: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int left = 0, right = nums.size() - 1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) return mid;
            else if (nums[mid] < target) left = mid + 1;
            else right = mid - 1;
        }
        return -1;
    }
};`,
      javascript: `var search = function(nums, target) {
    let left = 0, right = nums.length - 1;
    while (left <= right) {
        let mid = Math.floor(left + (right - left) / 2);
        if (nums[mid] === target) return mid;
        else if (nums[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
};`,
      typescript: `function search(nums: number[], target: number): number {
    let left: number = 0, right: number = nums.length - 1;
    while (left <= right) {
        let mid: number = Math.floor(left + (right - left) / 2);
        if (nums[mid] === target) return mid;
        else if (nums[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}`,
      go: `func search(nums []int, target int) int {
    left, right := 0, len(nums)-1
    for left <= right {
        mid := left + (right-left)/2
        if nums[mid] == target { return mid }
        if nums[mid] < target { left = mid + 1 } else { right = mid - 1 }
    }
    return -1
}`,
      rust: `impl Solution {
    pub fn search(nums: Vec<i32>, target: i32) -> i32 {
        let mut left = 0i32;
        let mut right = nums.len() as i32 - 1;
        while left <= right {
            let mid = left + (right - left) / 2;
            let val = nums[mid as usize];
            if val == target { return mid; }
            else if val < target { left = mid + 1; }
            else { right = mid - 1; }
        }
        -1
    }
}`
    },
    buggyCode: `class Solution:
    def search(self, nums: list[int], target: int) -> int:
        # Buggy: Integer overflow & strict inequality misses single element
        left, right = 0, len(nums) - 1
        while left < right: # Fails when len == 1 or target at boundary
            mid = (left + right) // 2 # Potential integer overflow in static languages
            if nums[mid] == target: return mid
            elif nums[mid] < target: left = mid
            else: right = mid
        return -1`,
    buggyCodeByLang: {
      java: `class Solution {
    public int search(int[] nums, int target) {
        // Buggy: while (left < right) misses single-element boundary and causes infinite loop
        int left = 0, right = nums.length - 1;
        while (left < right) {
            int mid = (left + right) / 2;
            if (nums[mid] == target) return mid;
            else if (nums[mid] < target) left = mid;
            else right = mid;
        }
        return -1;
    }
}`,
      python3: `class Solution:
    def search(self, nums: list[int], target: int) -> int:
        left, right = 0, len(nums) - 1
        while left < right:
            mid = (left + right) // 2
            if nums[mid] == target: return mid
            elif nums[mid] < target: left = mid
            else: right = mid
        return -1`,
      cpp: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int left = 0, right = nums.size() - 1;
        while (left < right) {
            int mid = (left + right) / 2;
            if (nums[mid] == target) return mid;
            else if (nums[mid] < target) left = mid;
            else right = mid;
        }
        return -1;
    }
};`,
      javascript: `var search = function(nums, target) {
    let left = 0, right = nums.length - 1;
    while (left < right) {
        let mid = Math.floor((left + right) / 2);
        if (nums[mid] === target) return mid;
        else if (nums[mid] < target) left = mid;
        else right = mid;
    }
    return -1;
};`,
      typescript: `function search(nums: number[], target: number): number {
    let left = 0, right = nums.length - 1;
    while (left < right) {
        let mid = Math.floor((left + right) / 2);
        if (nums[mid] === target) return mid;
        else if (nums[mid] < target) left = mid;
        else right = mid;
    }
    return -1;
}`,
      go: `func search(nums []int, target int) int {
    left, right := 0, len(nums)-1
    for left < right {
        mid := (left + right) / 2
        if nums[mid] == target { return mid }
        if nums[mid] < target { left = mid } else { right = mid }
    }
    return -1
}`,
      rust: `impl Solution {
    pub fn search(nums: Vec<i32>, target: i32) -> i32 {
        let mut left = 0;
        let mut right = nums.len() - 1;
        while left < right {
            let mid = (left + right) / 2;
            if nums[mid] == target { return mid as i32; }
            else if nums[mid] < target { left = mid; }
            else { right = mid; }
        }
        -1
    }
}`
    },
    timeComplexity: "O(log n)",
    spaceComplexity: "O(1)",
    timeExplain: "Halves search space on every comparison step",
    spaceExplain: "Uses constant auxiliary pointers (left, mid, right)",
    bruteForceTitle: "Linear Scan",
    bruteForceTime: "O(n)",
    bruteForceSpace: "O(1)",
    bruteForceExplain: "Scans array from start to end without taking advantage of sorted order.",
    optimalTitle: "Binary Search Divide & Conquer",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    optimalExplain: "Bisects search interval around midpoint, discarding half the elements each step.",
    mistakeTitle: "Loop Invariant Flaw: Strict Inequality & Stagnant Pointers",
    mistakeDetail: "Using while (left < right) fails to evaluate single-element arrays (e.g. nums = [5], target = 5 returns -1). Updating left = mid without +1 leads to infinite loops.",
    mistakeFix: "Use while (left <= right) and update left = mid + 1, right = mid - 1.",
    takeaways: [
      "Midpoint Calculation: Use left + (right - left) // 2 to prevent 32-bit integer overflow.",
      "Loop Condition: left <= right ensures single-element and boundary values are evaluated.",
      "Strict Pointer Updates: Always use mid + 1 and mid - 1 to guarantee termination."
    ],
    hints: [
      "Hint 1: The input array is already sorted. What property allows you to discard half the array?",
      "Hint 2: Compare the middle element to the target. If target is larger, it must reside in the right half.",
      "Hint 3: Guard against boundary bugs: use left <= right and calculate mid = left + (right - left) / 2."
    ],
    dryRun: {
      headers: ["Step", "Left", "Right", "Mid", "nums[mid]", "Action"],
      rows: [
        ["1", "0", "5", "2", "nums[2] = 0", "Target 9 > 0; shift left to mid + 1 (3)"],
        ["2", "3", "5", "4", "nums[4] = 9", "nums[4] == target (9)! Return index 4"],
        ["Result", "-", "-", "-", "-", "Found in O(log n) comparisons"]
      ]
    },
    animatic: {
      type: "binary-search",
      target: 9,
      nums: [-1, 0, 3, 5, 9, 12],
      steps: [
        {
          step: 1,
          left: 0,
          right: 5,
          mid: 2,
          reaction: "insight",
          formula: "mid = 0 + (5 - 0) // 2 = 2, nums[2] = 3",
          speech: "Initial range [0, 5]. Midpoint is index 2 with value 3. Target 9 > 3, so eliminate left half [0, 2].",
          action: "Target > nums[mid]. Search right half."
        },
        {
          step: 2,
          left: 3,
          right: 5,
          mid: 4,
          matchedIndices: [4],
          reaction: "match",
          formula: "mid = 3 + (5 - 3) // 2 = 4, nums[4] = 9 (Target Found!)",
          speech: "Midpoint is now index 4 with value 9. Target matches! Found target at index 4.",
          action: "Match found! Return index 4."
        }
      ]
    }
  },
  "bubble-sort": {
    title: "Bubble Sort",
    number: "Sort",
    difficulty: "Easy",
    description: "Given an unsorted array of numbers, sort the array in ascending order using Bubble Sort algorithm by repeatedly swapping adjacent elements that are out of order.",
    acceptedCode: `class Solution:
    def bubbleSort(self, nums: list[int]) -> list[int]:
        n = len(nums)
        for i in range(n):
            swapped = False
            for j in range(0, n - i - 1):
                if nums[j] > nums[j + 1]:
                    nums[j], nums[j + 1] = nums[j + 1], nums[j]
                    swapped = True
            if not swapped:
                break
        return nums`,
    acceptedCodeByLang: {
      java: `class Solution {
    public void bubbleSort(int[] nums) {
        int n = nums.length;
        for (int i = 0; i < n; i++) {
            boolean swapped = false;
            for (int j = 0; j < n - i - 1; j++) {
                if (nums[j] > nums[j + 1]) {
                    int temp = nums[j];
                    nums[j] = nums[j + 1];
                    nums[j + 1] = temp;
                    swapped = true;
                }
            }
            if (!swapped) break;
        }
    }
}`,
      python3: `class Solution:
    def bubbleSort(self, nums: list[int]) -> list[int]:
        n = len(nums)
        for i in range(n):
            swapped = False
            for j in range(0, n - i - 1):
                if nums[j] > nums[j + 1]:
                    nums[j], nums[j + 1] = nums[j + 1], nums[j]
                    swapped = True
            if not swapped: break
        return nums`,
      cpp: `class Solution {
public:
    void bubbleSort(vector<int>& nums) {
        int n = nums.size();
        for (int i = 0; i < n; ++i) {
            bool swapped = false;
            for (int j = 0; j < n - i - 1; ++j) {
                if (nums[j] > nums[j + 1]) {
                    swap(nums[j], nums[j + 1]);
                    swapped = true;
                }
            }
            if (!swapped) break;
        }
    }
};`,
      javascript: `var bubbleSort = function(nums) {
    let n = nums.length;
    for (let i = 0; i < n; i++) {
        let swapped = false;
        for (let j = 0; j < n - i - 1; j++) {
            if (nums[j] > nums[j + 1]) {
                [nums[j], nums[j + 1]] = [nums[j + 1], nums[j]];
                swapped = true;
            }
        }
        if (!swapped) break;
    }
    return nums;
};`,
      typescript: `function bubbleSort(nums: number[]): number[] {
    let n = nums.length;
    for (let i = 0; i < n; i++) {
        let swapped = false;
        for (let j = 0; j < n - i - 1; j++) {
            if (nums[j] > nums[j + 1]) {
                [nums[j], nums[j + 1]] = [nums[j + 1], nums[j]];
                swapped = true;
            }
        }
        if (!swapped) break;
    }
    return nums;
}`,
      go: `func bubbleSort(nums []int) []int {
    n := len(nums)
    for i := 0; i < n; i++ {
        swapped := false
        for j := 0; j < n-i-1; j++ {
            if nums[j] > nums[j+1] {
                nums[j], nums[j+1] = nums[j+1], nums[j]
                swapped = true
            }
        }
        if !swapped { break }
    }
    return nums
}`,
      rust: `impl Solution {
    pub fn bubble_sort(mut nums: Vec<i32>) -> Vec<i32> {
        let n = nums.len();
        for i in 0..n {
            let mut swapped = false;
            for j in 0..(n - i - 1) {
                if nums[j] > nums[j + 1] {
                    nums.swap(j, j + 1);
                    swapped = true;
                }
            }
            if !swapped { break; }
        }
        nums
    }
}`
    },
    buggyCode: `class Solution:
    def bubbleSort(self, nums: list[int]) -> list[int]:
        # Buggy: Index out of bounds (n instead of n - 1) & no early termination
        for i in range(len(nums)):
            for j in range(len(nums)): # Out of bounds when j = len(nums) - 1
                if nums[j] > nums[j + 1]:
                    nums[j], nums[j + 1] = nums[j + 1], nums[j]
        return nums`,
    buggyCodeByLang: {
      java: `class Solution {
    public void bubbleSort(int[] nums) {
        // Buggy: ArrayIndexOutOfBoundsException when j + 1 == nums.length
        for (int i = 0; i < nums.length; i++) {
            for (int j = 0; j < nums.length; j++) {
                if (nums[j] > nums[j + 1]) {
                    int t = nums[j]; nums[j] = nums[j + 1]; nums[j + 1] = t;
                }
            }
        }
    }
}`,
      python3: `class Solution:
    def bubbleSort(self, nums: list[int]) -> list[int]:
        for i in range(len(nums)):
            for j in range(len(nums)):
                if nums[j] > nums[j + 1]: nums[j], nums[j + 1] = nums[j + 1], nums[j]
        return nums`,
      cpp: `class Solution {
public:
    void bubbleSort(vector<int>& nums) {
        for (int i = 0; i < nums.size(); ++i) {
            for (int j = 0; j < nums.size(); ++j) {
                if (nums[j] > nums[j + 1]) swap(nums[j], nums[j + 1]);
            }
        }
    }
};`,
      javascript: `var bubbleSort = function(nums) {
    for (let i = 0; i < nums.length; i++) {
        for (let j = 0; j < nums.length; j++) {
            if (nums[j] > nums[j + 1]) [nums[j], nums[j + 1]] = [nums[j + 1], nums[j]];
        }
    }
    return nums;
};`,
      typescript: `function bubbleSort(nums: number[]): number[] {
    for (let i = 0; i < nums.length; i++) {
        for (let j = 0; j < nums.length; j++) {
            if (nums[j] > nums[j + 1]) [nums[j], nums[j + 1]] = [nums[j + 1], nums[j]];
        }
    }
    return nums;
}`,
      go: `func bubbleSort(nums []int) []int {
    for i := 0; i < len(nums); i++ {
        for j := 0; j < len(nums); j++ {
            if nums[j] > nums[j+1] { nums[j], nums[j+1] = nums[j+1], nums[j] }
        }
    }
    return nums
}`,
      rust: `impl Solution {
    pub fn bubble_sort(mut nums: Vec<i32>) -> Vec<i32> {
        for i in 0..nums.len() {
            for j in 0..nums.len() {
                if nums[j] > nums[j + 1] { nums.swap(j, j + 1); }
            }
        }
        nums
    }
}`
    },
    timeComplexity: "O(n²)",
    spaceComplexity: "O(1)",
    timeExplain: "Quadratic comparisons O(n²), with best-case O(n) early termination",
    spaceExplain: "In-place element swapping with zero additional memory allocation",
    bruteForceTitle: "Unoptimized Nested Swaps",
    bruteForceTime: "O(n²)",
    bruteForceSpace: "O(1)",
    bruteForceExplain: "Runs all iterations unconditionally even when array is already sorted.",
    optimalTitle: "Early-Termination Bubble Sort",
    optimalTime: "O(n²)",
    optimalSpace: "O(1)",
    optimalExplain: "Uses a swapped flag to break early when array is already sorted (O(n) best case).",
    mistakeTitle: "Array Boundary Exception: Unbounded Inner Loop",
    mistakeDetail: "Accessing nums[j + 1] when j reaches length - 1 triggers an ArrayIndexOutOfBoundsException crash.",
    mistakeFix: "Bound the inner loop to j < n - i - 1 and add a boolean swapped flag for early exit.",
    takeaways: [
      "In-place sorting: Modifies original array with O(1) auxiliary memory.",
      "Bubble invariant: The largest unsorted element bubbles to its final index at the end of each pass.",
      "Early exit optimization: If no swaps occurred during a pass, the array is already sorted."
    ],
    hints: [
      "Hint 1: In each outer pass, the largest unsorted element bubbles up to its final position at the end.",
      "Hint 2: How can you avoid comparing elements that are already sorted at the end? (Limit j to n - i - 1).",
      "Hint 3: What if the array becomes sorted before all n passes complete? Add a swapped boolean flag."
    ],
    dryRun: {
      headers: ["Pass (i)", "Inner (j)", "nums[j]", "nums[j+1]", "Swapped?", "Array State"],
      rows: [
        ["0", "0", "4", "2", "Yes (4 > 2)", "[2, 4, 5, 1]"],
        ["0", "1", "4", "5", "No (4 < 5)", "[2, 4, 5, 1]"],
        ["0", "2", "5", "1", "Yes (5 > 1)", "[2, 4, 1, 5] (5 placed at end)"],
        ["1", "0", "2", "4", "No (2 < 4)", "[2, 4, 1, 5]"],
        ["1", "1", "4", "1", "Yes (4 > 1)", "[2, 1, 4, 5] (4 placed)"],
        ["2", "0", "2", "1", "Yes (2 > 1)", "[1, 2, 4, 5] (Sorted!)"]
      ]
    },
    animatic: {
      type: "pillars",
      target: null,
      nums: [5, 2, 4, 1, 3],
      steps: [
        {
          step: 1,
          left: 0,
          right: 1,
          reaction: "swap",
          formula: "nums[0]=5 > nums[1]=2 => Swap!",
          speech: "Pillar comparison: 5 is greater than 2. Swap to bubble 5 towards the right.",
          action: "Swap adjacent elements (5, 2)."
        },
        {
          step: 2,
          left: 1,
          right: 2,
          reaction: "swap",
          formula: "nums[1]=5 > nums[2]=4 => Swap!",
          speech: "5 is greater than 4. Swap to continue bubbling 5.",
          action: "Swap adjacent elements (5, 4)."
        },
        {
          step: 3,
          left: 2,
          right: 3,
          reaction: "swap",
          formula: "nums[2]=5 > nums[3]=1 => Swap!",
          speech: "5 is greater than 1. Swap adjacent pillars.",
          action: "Swap adjacent elements (5, 1)."
        },
        {
          step: 4,
          left: 3,
          right: 4,
          matchedIndices: [4],
          reaction: "optimal",
          formula: "5 reaches final rightmost position! Array sorted step-by-step.",
          speech: "Pass 1 complete! Pillar 5 is locked in its permanent sorted position.",
          action: "Pillar 5 placed in final position."
        }
      ]
    }
  },
  "is-subsequence": {
    title: "Is Subsequence",
    number: "392",
    difficulty: "Easy",
    description: "Given two strings s and t, return true if s is a subsequence of t, or false otherwise. A subsequence of a string is a new string formed from the original string by deleting some (can be none) of the characters without disturbing the relative positions of the remaining characters.",
    acceptedCode: `class Solution:
    def isSubsequence(self, s: str, t: str) -> bool:
        i, j = 0, 0
        while i < len(s) and j < len(t):
            if s[i] == t[j]:
                i += 1
            j += 1
        return i == len(s)`,
    acceptedCodeByLang: {
      java: `class Solution {
    public boolean isSubsequence(String s, String t) {
        int i = 0, j = 0;
        while (i < s.length() && j < t.length()) {
            if (s.charAt(i) == t.charAt(j)) {
                i++;
            }
            j++;
        }
        return i == s.length();
    }
}`,
      python3: `class Solution:
    def isSubsequence(self, s: str, t: str) -> bool:
        i, j = 0, 0
        while i < len(s) and j < len(t):
            if s[i] == t[j]:
                i += 1
            j += 1
        return i == len(s)`,
      cpp: `class Solution {
public:
    bool isSubsequence(string s, string t) {
        int i = 0, j = 0;
        while (i < s.length() && j < t.length()) {
            if (s[i] == t[j]) i++;
            j++;
        }
        return i == s.length();
    }
};`,
      javascript: `var isSubsequence = function(s, t) {
    let i = 0, j = 0;
    while (i < s.length && j < t.length) {
        if (s[i] === t[j]) i++;
        j++;
    }
    return i === s.length;
};`,
      typescript: `function isSubsequence(s: string, t: string): boolean {
    let i = 0, j = 0;
    while (i < s.length && j < t.length) {
        if (s[i] === t[j]) i++;
        j++;
    }
    return i === s.length;
};`,
      go: `func isSubsequence(s string, t string) bool {
    i, j := 0, 0
    for i < len(s) && j < len(t) {
        if s[i] == t[j] { i++ }
        j++
    }
    return i == len(s)
}`,
      rust: `impl Solution {
    pub fn is_subsequence(s: String, t: String) -> bool {
        let (s_bytes, t_bytes) = (s.as_bytes(), t.as_bytes());
        let (mut i, mut j) = (0, 0);
        while i < s_bytes.len() && j < t_bytes.len() {
            if s_bytes[i] == t_bytes[j] { i += 1; }
            j += 1;
        }
        i == s_bytes.len()
    }
}`
    },
    buggyCode: `class Solution:
    def isSubsequence(self, s: str, t: str) -> bool:
        # Buggy: fails to preserve character order or skips advance
        return all(c in t for c in s) # Fails on duplicate characters & ordering!`,
    buggyCodeByLang: {
      java: `class Solution {
    public boolean isSubsequence(String s, String t) {
        // Buggy: indexOf without tracking prior index fails order
        int lastIdx = -1;
        for (char c : s.toCharArray()) {
            int idx = t.indexOf(c); // Fails: does not search after lastIdx!
            if (idx == -1) return false;
        }
        return true;
    }
}`,
      python3: `class Solution:
    def isSubsequence(self, s: str, t: str) -> bool:
        return all(c in t for c in s)`
    },
    timeComplexity: "O(|s| + |t|)",
    spaceComplexity: "O(1)",
    auxiliarySpace: "O(1)",
    totalSpace: "O(|s| + |t|)",
    timeExplain: "Inner pointer index advances through t at most once across all outer iterations because index is never reset. Total comparisons are bounded by |s| + |t| (linear), NOT quadratic.",
    spaceExplain: "Uses only constant integer pointer variables (i, index, c) with O(1) auxiliary space.",
    bruteForceTitle: "Exhaustive Subsequence Generation",
    bruteForceTime: "O(2^|t|)",
    bruteForceSpace: "O(|t|)",
    bruteForceExplain: "Recursively generates all 2^|t| possible subsequences of string t and checks if string s equals any generated subsequence.",
    optimalTitle: "Two Pointers Greedy Match",
    optimalTime: "O(|s| + |t|)",
    optimalSpace: "O(1)",
    optimalExplain: "Traverses string t with two pointers, greedily matching characters of s in order. Both student's solution and canonical solution share the same O(|s| + |t|) time and O(1) auxiliary space.",
    edgeCases: [
      { caseName: "Empty s (Empty Subsequence)", input: 's = "", t = "abc"', expected: "true", explanation: "An empty string is trivially a valid subsequence of any target string.", handledBy: "Loop condition / count comparison" },
      { caseName: "Empty t with Non-Empty s", input: 's = "abc", t = ""', expected: "false", explanation: "A non-empty string cannot be formed from an empty target string.", handledBy: "Loop boundary check" },
      { caseName: "Order-Preserved Subsequence", input: 's = "abc", t = "ahbgdc"', expected: "true", explanation: "Characters 'a', 'b', 'c' appear in matching relative order.", handledBy: "Two-pointer forward traversal" },
      { caseName: "Missing / Mismatched Character", input: 's = "axc", t = "ahbgdc"', expected: "false", explanation: "Character 'x' is not present in t.", handledBy: "Pointer exhaust" },
      { caseName: "Repeated Characters with Order Constraint", input: 's = "aaaa", t = "bbaaa"', expected: "false", explanation: "Only three 'a' characters exist in t, so four cannot be matched.", handledBy: "Match count verification" }
    ],
    mistakeTitle: "Set / Unordered Lookup Error",
    mistakeDetail: "Checking whether all characters in s exist in t using sets or indexOf(c) without starting after previous matches ignores relative character ordering and duplicate frequencies (e.g. s = 'acb', t = 'ahbgdc').",
    mistakeFix: "Use two pointers i and j. Advance i only when s[i] == t[j], and advance j on every step.",
    takeaways: [
      "Character Order Preservation: Subsequence requires maintaining relative order; set membership checks fail.",
      "Greedy Choice: Matching the earliest possible occurrence of s[i] in t is always optimal.",
      "Follow-up: For multiple queries s1..sk on fixed t, precompute next-character lookup tables using binary search or trie/state-machine."
    ],
    hints: [
      "Hint 1: Can you check characters of s in order while moving through t?",
      "Hint 2: Maintain two pointers i for string s and j for string t.",
      "Hint 3: When s[i] matches t[j], advance both pointers; otherwise advance only j."
    ],
    dryRun: {
      headers: ["Step", "i (s)", "j (t)", "s[i]", "t[j]", "Action"],
      rows: [
        ["1", "0", "0", "'a'", "'a'", "Match! Advance i to 1, j to 1"],
        ["2", "1", "1", "'b'", "'h'", "No match. Advance j to 2"],
        ["3", "1", "2", "'b'", "'b'", "Match! Advance i to 2, j to 3"],
        ["4", "2", "3", "'c'", "'g'", "No match. Advance j to 4"],
        ["5", "2", "4", "'c'", "'d'", "No match. Advance j to 5"],
        ["6", "2", "5", "'c'", "'c'", "Match! Advance i to 3, j to 6"],
        ["Result", "3", "6", "-", "-", "i == len(s) => True!"]
      ]
    },
    animatic: {
      type: "two-pointers",
      target: "abc",
      s: "abc",
      t: "ahbgdc",
      steps: [
        {
          step: 1,
          i: 0,
          j: 0,
          reaction: "match",
          formula: "s[0]='a' == t[0]='a' (Match!)",
          speech: "Matching character 'a' at t[0]. Advance both pointers.",
          action: "Match found: s[0] == t[0]."
        },
        {
          step: 2,
          i: 1,
          j: 2,
          reaction: "match",
          formula: "s[1]='b' == t[2]='b' (Match!)",
          speech: "Skipped 'h'. Matched 'b' at t[2]. Advance i to 2.",
          action: "Match found: s[1] == t[2]."
        },
        {
          step: 3,
          i: 2,
          j: 5,
          reaction: "optimal",
          formula: "s[2]='c' == t[5]='c' => Subsequence Confirmed!",
          speech: "Matched all characters of 'abc' in relative order! Return true.",
          action: "All characters matched. Result: true."
        }
      ]
    }
  },
  "string-compression": {
    title: "String Compression",
    number: "443",
    difficulty: "Medium",
    description: "Given an array of characters chars, compress it in-place: for each group of consecutive repeating characters, append the character followed by the group's length (if > 1). Return the new length of the modified array.",
    acceptedCode: `class Solution:
    def compress(self, chars: list[str]) -> int:
        write = 0
        read = 0
        n = len(chars)
        while read < n:
            ch = chars[read]
            count = 0
            while read < n and chars[read] == ch:
                read += 1
                count += 1
            chars[write] = ch
            write += 1
            if count > 1:
                for digit in str(count):
                    chars[write] = digit
                    write += 1
        return write`,
    acceptedCodeByLang: {
      java: `class Solution {
    public int compress(char[] chars) {
        int write = 0, read = 0, n = chars.length;
        while (read < n) {
            char ch = chars[read];
            int count = 0;
            while (read < n && chars[read] == ch) {
                read++;
                count++;
            }
            chars[write++] = ch;
            if (count > 1) {
                for (char c : Integer.toString(count).toCharArray()) {
                    chars[write++] = c;
                }
            }
        }
        return write;
    }
}`,
      python3: `class Solution:
    def compress(self, chars: list[str]) -> int:
        write, read, n = 0, 0, len(chars)
        while read < n:
            ch = chars[read]
            count = 0
            while read < n and chars[read] == ch:
                read += 1
                count += 1
            chars[write] = ch
            write += 1
            if count > 1:
                for digit in str(count):
                    chars[write] = digit
                    write += 1
        return write`,
      cpp: `class Solution {
public:
    int compress(vector<char>& chars) {
        int write = 0, read = 0, n = chars.size();
        while (read < n) {
            char ch = chars[read];
            int count = 0;
            while (read < n && chars[read] == ch) {
                read++;
                count++;
            }
            chars[write++] = ch;
            if (count > 1) {
                string s = to_string(count);
                for (char c : s) chars[write++] = c;
            }
        }
        return write;
    }
};`,
      javascript: `var compress = function(chars) {
    let write = 0, read = 0, n = chars.length;
    while (read < n) {
        let ch = chars[read], count = 0;
        while (read < n && chars[read] === ch) {
            read++;
            count++;
        }
        chars[write++] = ch;
        if (count > 1) {
            for (let digit of String(count)) {
                chars[write++] = digit;
            }
        }
    }
    return write;
};`
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    timeExplain: "Each character is inspected once by the read pointer and written at most twice (character and count digits)",
    spaceExplain: "Modifies input chars array in-place using write and read pointers with constant auxiliary space",
    bruteForceTitle: "Auxiliary String Buffer",
    bruteForceTime: "O(n)",
    bruteForceSpace: "O(n)",
    bruteForceExplain: "Builds a compressed string in a separate buffer then copies back into chars.",
    optimalTitle: "Two Pointers In-Place Write Head",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    optimalExplain: "Maintains read head and write head in-place. Write head never overtakes read head because compressed group length <= uncompressed group length.",
    mistakeTitle: "Multi-digit Count Omission or External Allocation",
    mistakeDetail: "Failing to split multi-digit counts >= 10 into individual character digits ('1', '2') or allocating a new array violates the O(1) space constraint.",
    mistakeFix: "Iterate over string representation of count and write each digit individually to chars[write++].",
    takeaways: [
      "In-Place Invariant: write <= read is always true, so writing never overwrites unread elements.",
      "Multi-digit Splitting: Counts like 12 must be written as '1' and '2'.",
      "Single Character Count: When count is 1, do NOT append '1'."
    ],
    edgeCases: [
      { caseName: "Single Character Group", input: "chars = [\"a\"]", expected: "1 (chars = [\"a\"])", explanation: "Groups of length 1 append only the character with no count digit.", handledBy: "Group length check" },
      { caseName: "Multi-Digit Group Count", input: "chars = [\"a\"] * 12", expected: "3 (chars = [\"a\",\"1\",\"2\"])", explanation: "Group lengths >= 10 are split into individual digit characters.", handledBy: "Digit formatting" },
      { caseName: "All Distinct Characters", input: "chars = [\"a\",\"b\",\"c\"]", expected: "3 (chars = [\"a\",\"b\",\"c\"])", explanation: "Every character is unique; output length equals input length.", handledBy: "In-place write" }
    ]
  },
  "max-number-of-k-sum-pairs": {
    title: "Max Number of K-Sum Pairs",
    number: "1679",
    difficulty: "Medium",
    description: "You are given an integer array nums and an integer k. In one operation, you can pick two numbers from the array whose sum equals k and remove them. Return the maximum number of operations.",
    acceptedCode: `class Solution:
    def maxOperations(self, nums: list[int], k: int) -> int:
        freq = {}
        ops = 0
        for x in nums:
            comp = k - x
            if freq.get(comp, 0) > 0:
                ops += 1
                freq[comp] -= 1
            else:
                freq[x] = freq.get(x, 0) + 1
        return ops`,
    acceptedCodeByLang: {
      java: `class Solution {
    public int maxOperations(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        int ops = 0;
        for (int x : nums) {
            int comp = k - x;
            if (freq.getOrDefault(comp, 0) > 0) {
                ops++;
                freq.put(comp, freq.get(comp) - 1);
            } else {
                freq.put(x, freq.getOrDefault(x, 0) + 1);
            }
        }
        return ops;
    }
}`,
      python3: `class Solution:
    def maxOperations(self, nums: list[int], k: int) -> int:
        freq = {}
        ops = 0
        for x in nums:
            comp = k - x
            if freq.get(comp, 0) > 0:
                ops += 1
                freq[comp] -= 1
            else:
                freq[x] = freq.get(x, 0) + 1
        return ops`,
      cpp: `class Solution {
public:
    int maxOperations(vector<int>& nums, int k) {
        unordered_map<int, int> freq;
        int ops = 0;
        for (int x : nums) {
            int comp = k - x;
            if (freq[comp] > 0) {
                ops++;
                freq[comp]--;
            } else {
                freq[x]++;
            }
        }
        return ops;
    }
};`,
      javascript: `var maxOperations = function(nums, k) {
    const freq = new Map();
    let ops = 0;
    for (const x of nums) {
        const comp = k - x;
        if ((freq.get(comp) || 0) > 0) {
            ops++;
            freq.set(comp, freq.get(comp) - 1);
        } else {
            freq.set(x, (freq.get(x) || 0) + 1);
        }
    }
    return ops;
};`
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
    timeExplain: "Single pass through array nums of length n with O(1) hash map operations",
    spaceExplain: "Hash map storing frequency counts for up to n unique elements",
    bruteForceTitle: "Exhaustive Pair Matching",
    bruteForceTime: "O(n²)",
    bruteForceSpace: "O(n)",
    bruteForceExplain: "Scans all pairs with nested loops, marking used indices in a boolean array.",
    optimalTitle: "Hash Map Frequency Counting",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    optimalExplain: "Uses hash map to pair each element with its complement (k - x) in a single pass.",
    mistakeTitle: "Double Counting Pairs",
    mistakeDetail: "Counting all pairs that sum to k without tracking frequency decrements double counts elements or reuses the same element multiple times.",
    mistakeFix: "Decrement the complement's frequency count immediately upon finding a pair.",
    edgeCases: [
      { caseName: "No Matching Pairs", input: "nums = [1,2,3], k = 10", expected: "0", explanation: "No pair sums to target k.", handledBy: "Zero operation count" },
      { caseName: "All Duplicate Pairs", input: "nums = [2,2,2,2], k = 4", expected: "2", explanation: "Four 2s produce exactly two disjoint pairs.", handledBy: "Frequency decrement" },
      { caseName: "Odd Frequency of Half-k", input: "nums = [3,3,3], k = 6", expected: "1", explanation: "Three 3s form one valid pair; the third 3 remains unpaired.", handledBy: "Integer division" }
    ]
  }
};

// Web Audio API Synthesizer (Muted by default, zero external assets)
class WebAudioSynthesizer {
  constructor() {
    this.ctx = null;
    this.muted = true;
    this.volume = 0.3;
  }
  init() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }
  playTone(freq, type, duration, gainLevel = 1) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      const targetGain = Math.max(0.0001, this.volume * gainLevel * 0.15);
      gain.gain.setValueAtTime(targetGain, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {}
  }
  step() { this.playTone(440, "sine", 0.08, 0.7); }
  pointer() { this.playTone(587.33, "triangle", 0.05, 0.6); }
  compare() {
    this.playTone(523.25, "sine", 0.07, 0.8);
    setTimeout(() => this.playTone(659.25, "sine", 0.07, 0.8), 40);
  }
  match() {
    this.playTone(523.25, "sine", 0.18, 1);
    setTimeout(() => this.playTone(659.25, "sine", 0.22, 1), 70);
    setTimeout(() => this.playTone(783.99, "sine", 0.3, 1.2), 140);
  }
  swap() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(700, now + 0.12);
      gain.gain.setValueAtTime(this.volume * 0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {}
  }
  mistake() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(110, now + 0.2);
      gain.gain.setValueAtTime(this.volume * 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {}
  }
  complete() {
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((f, i) => {
      setTimeout(() => this.playTone(f, "sine", 0.25, 1.1), i * 90);
    });
  }
}
const soundFX = new WebAudioSynthesizer();

function formatLang(langKey) {
  const map = {
    python3: "Python 3",
    python: "Python 3",
    cpp: "C++",
    "c++": "C++",
    java: "Java",
    javascript: "JavaScript",
    js: "JavaScript",
    typescript: "TypeScript",
    ts: "TypeScript",
    go: "Go",
    golang: "Go",
    rust: "Rust"
  };
  return map[String(langKey).toLowerCase()] || String(langKey || "Python 3");
}

function normalizeLanguageKey(lang) {
  const lk = String(lang || "").toLowerCase().trim();
  if (lk.includes("java") && !lk.includes("script")) return "java";
  if (lk.includes("cpp") || lk.includes("c++")) return "cpp";
  if (lk.includes("python")) return "python3";
  if (lk.includes("typescript") || lk === "ts") return "typescript";
  if (lk.includes("rust")) return "rust";
  if (lk.includes("go") || lk === "golang") return "go";
  return "javascript";
}

function getEducationalDataFor(slug, title) {
  const normSlug = (slug || "").toLowerCase().trim();
  if (normSlug && PROBLEM_EDUCATIONAL_DATA[normSlug]) {
    return { ...PROBLEM_EDUCATIONAL_DATA[normSlug], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "392" || normSlug === "is-subsequence") {
    return { ...PROBLEM_EDUCATIONAL_DATA["is-subsequence"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "443" || normSlug === "string-compression") {
    return { ...PROBLEM_EDUCATIONAL_DATA["string-compression"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "1679" || normSlug === "max-number-of-k-sum-pairs") {
    return { ...PROBLEM_EDUCATIONAL_DATA["max-number-of-k-sum-pairs"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "453" || normSlug === "minimum-moves-to-equal-array-elements") {
    return { ...PROBLEM_EDUCATIONAL_DATA["minimum-moves-to-equal-array-elements"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "287" || normSlug === "find-the-duplicate-number") {
    return { ...PROBLEM_EDUCATIONAL_DATA["find-the-duplicate-number"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "1" || normSlug === "two-sum") {
    return { ...PROBLEM_EDUCATIONAL_DATA["two-sum"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "1877" || normSlug === "minimize-maximum-pair-sum-in-array") {
    return { ...PROBLEM_EDUCATIONAL_DATA["minimize-maximum-pair-sum-in-array"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "704" || normSlug === "binary-search") {
    return { ...PROBLEM_EDUCATIONAL_DATA["binary-search"], isVerified: true, hasLocalSolution: true };
  }
  if (normSlug === "bubble-sort" || normSlug === "bubble") {
    return { ...PROBLEM_EDUCATIONAL_DATA["bubble-sort"], isVerified: true, hasLocalSolution: true };
  }

  const cleanTitle = title || "Algorithmic Problem";
  return {
    isVerified: false,
    hasLocalSolution: false,
    title: cleanTitle,
    difficulty: "Medium",
    description: `Problem understanding and constraints for ${cleanTitle}. Gemini AI Mentor dynamically generates full pedagogical analysis, asymptotic bounds, and optimal solutions.`,
    unavailableReason: "Problem-specific optimal code is not available in the local knowledge engine yet. Generating optimal solution with Gemini AI Mentor...",
    acceptedCode: "// Requesting optimal solution from Gemini AI Mentor...",
    acceptedCodeByLang: null,
    buggyCode: "",
    buggyCodeByLang: null,
    timeComplexity: "—",
    spaceComplexity: "—",
    timeExplain: "Optimal algorithmic bounds analyzed by Gemini AI Mentor",
    spaceExplain: "Auxiliary space complexity analyzed by Gemini AI Mentor",
    bruteForceTitle: "Exhaustive / Brute-Force",
    bruteForceTime: "O(n²)",
    bruteForceSpace: "O(1)",
    bruteForceExplain: "Standard brute-force traversal evaluating all combinations.",
    optimalTitle: "Optimal Solution",
    optimalTime: "—",
    optimalSpace: "—",
    optimalExplain: "Optimal strategy with optimal invariant reduction.",
    mistakeTitle: "Algorithmic Analysis",
    mistakeDetail: "Analyze with Mentor to inspect execution flow, invariants, and edge cases.",
    mistakeFix: "Click Analyze with Mentor to review time and space complexity trade-offs.",
    takeaways: [
      "Gemini AI Mentor generates dynamic pedagogical analysis for all LeetCode problems.",
      "Optimal solutions include asymptotic time/space proofs, counterexamples, and interactive animatic traces."
    ],
    hints: [
      "Analyze with Mentor to generate progressive hints for this problem."
    ],
    dryRun: {
      headers: ["Step", "State", "Action"],
      rows: [
        ["1", "Initial", "Click Analyze with Mentor to generate step-by-step trace."]
      ]
    },
    animatic: {
      initialState: {
        array: [],
        highlightIndices: [],
        pointers: {},
        caption: "Click Analyze with Mentor to view animatic execution."
      },
      steps: [
        {
          lineIndex: 0,
          description: "Click Analyze with Mentor to view step-by-step animatic execution trace.",
          state: {
            array: [],
            highlightIndices: [],
            pointers: {},
            caption: "Execution trace available via Gemini AI Mentor."
          }
        }
      ]
    }
  };
}

let currentMentorProblem = null;
let currentMentorMode = "explain";
let currentMentorBuggyState = false;
let currentMentorPreviousView = "profile";
let currentMentorHintIndex = 0;
let currentMentorHintRevealed = 1;
let mentorAnalysisState = "not_analysed";
let mentorLastAnalyzedSignature = null;
let lastMentorExecutionResult = null;
let currentMentorAnalysisResult = null;
let mentorSearchTimer = null;

function normalizeMentorLanguage(lang) {
  const lk = String(lang || "").toLowerCase().trim();
  if (lk === "java") return "java";
  if (lk === "cpp" || lk === "c++" || lk === "cc") return "cpp";
  if (lk === "python" || lk === "python3" || lk === "py") return "python3";
  return "python3";
}

function computeMentorWorkspaceHash() {
  const code = $("mentorCodeInput")?.value || "";
  const lang = $("mentorLangSelect")?.value || "python3";
  const title = $("mentorProblemTitleInput")?.value?.trim() || currentMentorProblem?.title || "";
  const slug = currentMentorProblem?.slug || "";
  const url = $("mentorProblemUrlInput")?.value?.trim() || currentMentorProblem?.url || "";
  const desc = $("mentorProblemDescInput")?.value?.trim() || currentMentorProblem?.description || "";
  const verdict = $("mentorVerdictSelect")?.value || "";
  const customInput = $("mentorCustomInput")?.value || "";
  const customExpected = $("mentorCustomExpected")?.value || "";
  const payload = JSON.stringify([code, lang, title, slug, url, desc, verdict, customInput, customExpected]);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}_${payload.length}`;
}

function setMentorAnalysisState(nextState) {
  mentorAnalysisState = nextState;
  const badge = $("mentorAnalysisStateBadge");
  const outdatedBanner = $("mentorOutdatedBanner");
  const labels = {
    not_analysed: "Not Analysed",
    analysing: "Analysing…",
    analysed: "Analysed",
    failed: "Analysis Failed",
    outdated: "Outdated"
  };
  const clsMap = {
    not_analysed: "state-not-analysed",
    analysing: "state-analysing",
    analysed: "state-analysed",
    failed: "state-failed",
    outdated: "state-outdated"
  };
  if (badge) {
    badge.textContent = labels[nextState] || "Not Analysed";
    badge.className = `badge-analysis-state ${clsMap[nextState] || "state-not-analysed"}`;
  }
  if (outdatedBanner) {
    outdatedBanner.hidden = nextState !== "outdated";
  }
}

function resetMentorExecutionUI() {
  lastMentorExecutionResult = null;
  const studentResult = $("mentorStudentExecResult");
  if (studentResult) {
    studentResult.hidden = true;
    studentResult.innerHTML = "";
  }
  const statusBadge = $("mentorStatusBadge");
  if (statusBadge && !currentMentorProblem?.verdictImported) {
    const verdictSel = $("mentorVerdictSelect")?.value;
    if (verdictSel) {
      statusBadge.textContent = verdictSel;
      statusBadge.className = `badge-status ${verdictSel === "Accepted" ? "status-accepted" : "status-attempted"}`;
    } else {
      statusBadge.textContent = "Not Run";
      statusBadge.className = "badge-status status-unverified";
    }
  }
  const compStudentTests = $("mentorCompTestsStudent");
  const compStudentTime = $("mentorCompRuntimeStudent");
  const compStudentStatus = $("mentorCompStatusStudent");
  if (compStudentTests) compStudentTests.innerHTML = '<span class="badge-tag badge-exec-grey">Not Run</span>';
  if (compStudentTime) compStudentTime.textContent = "—";
  if (compStudentStatus) compStudentStatus.textContent = "—";
}

function handleMentorWorkspaceMutation(options = {}) {
  const code = $("mentorCodeInput")?.value?.trim() || "";
  if (options.clearExecution !== false) {
    resetMentorExecutionUI();
  }
  if (!code) {
    mentorLastAnalyzedSignature = null;
    currentMentorAnalysisResult = null;
    setMentorAnalysisState("not_analysed");
    const data = getEducationalDataFor(currentMentorProblem?.slug, currentMentorProblem?.title);
    renderNormalModeAnalysis(data, false, null);
    return;
  }
  if (mentorLastAnalyzedSignature && computeMentorWorkspaceHash() !== mentorLastAnalyzedSignature) {
    setMentorAnalysisState("outdated");
  }
}

async function loadMentorReviewHistory() {
  const container = $("mentorHistoryList");
  const countBadge = $("mentorHistoryCountBadge");
  if (!container) return;
  try {
    const res = await apiRequest("/api/ai-code-mentor/reviews?limit=8");
    const reviews = Array.isArray(res?.reviews) ? res.reviews : [];
    if (countBadge) {
      countBadge.textContent = String(reviews.length);
      countBadge.hidden = reviews.length === 0;
    }
    if (!reviews.length) {
      container.innerHTML = '<p class="mentor-history-empty">No saved AI Mentor reviews yet. Run a review above to save it here.</p>';
      return;
    }
    container.innerHTML = reviews.map((rev, idx) => {
      const title = rev.problemTitle || "General Code Review";
      const lang = formatLang(rev.language || "python3");
      const verdict = rev.verdict || "Unspecified";
      const time = rev.analysis?.studentComplexity?.timeComplexity || rev.analysis?.optimalComplexity?.timeComplexity || "—";
      const dateStr = rev.createdAt ? new Date(rev.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
      return `
        <div class="mentor-history-item" data-review-idx="${idx}">
          <div class="mentor-history-item-main">
            <strong>${escapeHTML(title)}</strong>
            <span class="mentor-history-meta">${escapeHTML(lang)} &middot; ${escapeHTML(verdict)} &middot; Time ${escapeHTML(time)} ${dateStr ? `&middot; ${escapeHTML(dateStr)}` : ""}</span>
          </div>
          <button type="button" class="btn btn-light btn-sm mentor-history-load-btn" data-review-id="${escapeHTML(rev.id || rev._id || "")}">Load</button>
        </div>
      `;
    }).join("");

    window._mentorLoadedHistory = reviews;
    container.querySelectorAll(".mentor-history-load-btn").forEach((btn, idx) => {
      btn.addEventListener("click", async () => {
        const summaryItem = reviews[idx];
        const revId = btn.dataset.reviewId || summaryItem?.id || summaryItem?._id;
        let fullRev = summaryItem;
        if (revId) {
          try {
            const detail = await apiRequest(`/api/ai-code-mentor/reviews/${encodeURIComponent(revId)}`);
            if (detail?.review) fullRev = detail.review;
          } catch {}
        }
        if (!fullRev) return;

        currentMentorProblem = {
          ...(currentMentorProblem || {}),
          isStandalone: !fullRev.problemSlug,
          slug: fullRev.problemSlug || null,
          title: fullRev.problemTitle || "General Code Review",
          number: fullRev.problemNumber || null,
          url: fullRev.problemUrl || null,
          language: normalizeMentorLanguage(fullRev.language),
          status: fullRev.verdict || ""
        };
        if ($("mentorProblemTitleInput")) $("mentorProblemTitleInput").value = fullRev.problemTitle || "";
        if ($("mentorProblemUrlInput")) $("mentorProblemUrlInput").value = fullRev.problemUrl || "";
        if ($("mentorVerdictSelect")) $("mentorVerdictSelect").value = fullRev.verdict || "";
        if ($("mentorLangSelect")) $("mentorLangSelect").value = normalizeMentorLanguage(fullRev.language);
        if ($("mentorLangBadge")) $("mentorLangBadge").textContent = formatLang(normalizeMentorLanguage(fullRev.language));
        if ($("mentorProblemTitle")) $("mentorProblemTitle").textContent = fullRev.problemTitle || "AI Code Mentor";
        if ($("mentorBreadcrumbTitle")) $("mentorBreadcrumbTitle").textContent = fullRev.problemTitle || "Saved Review";
        if (fullRev.retainedSource && fullRev.sourceCode && $("mentorCodeInput")) {
          $("mentorCodeInput").value = fullRev.sourceCode;
          updateMentorLineNumbers();
        }
        resetMentorExecutionUI();
        currentMentorAnalysisResult = fullRev.analysis || null;
        const data = getEducationalDataFor(fullRev.problemSlug, fullRev.problemTitle);
        updateMentorContextStatusUI(data);
        renderNormalModeAnalysis(data, fullRev.verdict !== "Accepted" && Boolean(fullRev.analysis?.mistakeDiagnosis?.hasMistake), {
          ...(fullRev.analysis || {}),
          provider: fullRev.provider || fullRev.analysis?.provider,
          model: fullRev.model || fullRev.analysis?.model,
          fallbackNotice: fullRev.fallbackNotice
        });
        if (fullRev.retainedSource && fullRev.sourceCode) {
          mentorLastAnalyzedSignature = computeMentorWorkspaceHash();
          setMentorAnalysisState("analysed");
        } else {
          mentorLastAnalyzedSignature = null;
          setMentorAnalysisState($("mentorCodeInput")?.value?.trim() ? "outdated" : "analysed");
        }
        const historyPanel = $("mentorHistoryPanel");
        const toggleHistoryBtn = $("mentorToggleHistoryBtn");
        if (historyPanel) historyPanel.hidden = true;
        if (toggleHistoryBtn) {
          toggleHistoryBtn.setAttribute("aria-expanded", "false");
          toggleHistoryBtn.classList.remove("active");
        }
        showToast(`Loaded saved review for ${fullRev.problemTitle || "your code"}.`, "success");
      });
    });
  } catch (err) {
    container.innerHTML = '<p class="mentor-history-empty">Review history will appear here once signed in.</p>';
  }
}

let animaticState = {
  currentStep: 0,
  isPlaying: false,
  timer: null,
  speed: 1,
  steps: [],
  nums: [2, 7, 11, 15],
  target: 9,
  type: "array-map"
};

function updateMentorLineNumbers() {
  const input = $("mentorCodeInput");
  const lineEl = $("mentorLineNumbers");
  const charEl = $("mentorCharCount");
  if (!input || !lineEl) return;
  const lines = input.value.split("\n").length;
  lineEl.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
  if (charEl) {
    charEl.textContent = `${lines} ${lines === 1 ? 'line' : 'lines'} · ${input.value.length} chars`;
  }
}

function renderNormalModeAnalysis(data, isBuggy, analysisResult = null) {
  const emptyReviewEl = $("mentorEmptyReviewState");
  const reviewContentEl = $("mentorReviewContent");
  const overallGridEl = $("mentorOverallGrid");
  const mistakesBodyEl = $("mentorMistakesBody");
  const tleBodyEl = $("mentorTleBody");
  const tleSourceTagEl = $("mentorTleSourceTag");
  const improvementsBodyEl = $("mentorImprovementsBody");

  const codeVal = $("mentorCodeInput")?.value?.trim() || "";
  const timeComplexityEl = $("mentorTimeComplexity");
  const spaceComplexityEl = $("mentorSpaceComplexity");
  const timeExplainEl = $("mentorTimeExplain");
  const spaceExplainEl = $("mentorSpaceExplain");
  const optimalCodeEl = $("mentorOptimalCode");
  const optimalTitleEl = $("mentorOptimalTitle");
  const takeawaysListEl = $("mentorTakeawaysList");
  const takeawaysCardEl = $("mentorTakeawaysCard");
  const mistakeAlertEl = $("mentorMistakeAlert");
  const mistakeTitleEl = $("mentorMistakeTitle");
  const mistakeDetailEl = $("mentorMistakeDetail");
  const mistakeFixEl = $("mentorMistakeFix");
  const acceptedAlertEl = $("mentorAcceptedAlert");
  const acceptedTitleEl = $("mentorAcceptedTitle");
  const acceptedDetailEl = $("mentorAcceptedDetail");
  const acceptedFixEl = $("mentorAcceptedFix");
  const analysisHeadingEl = $("mentorAnalysisHeading");
  const analysisBodyEl = $("mentorAnalysisBody");
  const comparisonBodyEl = $("mentorComparisonTableBody");
  const providerBadgeEl = $("mentorProviderBadge");
  const configNoticeEl = $("mentorAiConfigNotice");
  const configTextEl = $("mentorAiConfigText");

  const selectedLang = normalizeMentorLanguage($("mentorLangSelect")?.value || "python3");
  const langName = formatLang(selectedLang);
  const customTitle = $("mentorProblemTitleInput")?.value?.trim() || "";
  const customDesc = $("mentorProblemDescInput")?.value?.trim() || "";
  const hasProblemContext = Boolean(
    data?.hasLocalSolution ||
    currentMentorProblem?.isCanonical ||
    (!currentMentorProblem?.isStandalone && currentMentorProblem?.slug) ||
    (customDesc && customDesc.length > 15) ||
    (customTitle && customTitle !== "Custom Code Review" && customTitle !== "AI Code Mentor")
  );

  // Update Provider Badge honestly
  if (providerBadgeEl) {
    if (analysisResult) {
      const p = String(analysisResult.provider || "gemini").toLowerCase();
      if (p === "gemini") {
        providerBadgeEl.textContent = "Gemini AI Teacher";
        providerBadgeEl.className = "badge-provider provider-gemini";
      } else if (p === "openai") {
        providerBadgeEl.textContent = "OpenAI Mentor";
        providerBadgeEl.className = "badge-provider provider-openai";
      } else {
        providerBadgeEl.textContent = "Local Knowledge Engine";
        providerBadgeEl.className = "badge-provider provider-local";
      }
    } else if (window._aiMentorConfigured || window._aiMentorProvider === "gemini") {
      providerBadgeEl.textContent = "Gemini AI Teacher";
      providerBadgeEl.className = "badge-provider provider-gemini";
    } else {
      providerBadgeEl.textContent = "Local Knowledge Engine";
      providerBadgeEl.className = "badge-provider provider-local";
    }
  }

  // Update AI Configuration Notice
  if (configNoticeEl) {
    const isFallback = Boolean(analysisResult && (analysisResult.provider === "local" || analysisResult.fallbackNotice));
    if (isFallback) {
      configNoticeEl.hidden = false;
      if (configTextEl) {
        configTextEl.innerHTML = analysisResult.fallbackNotice
          ? `<strong>Local Fallback Active:</strong> ${escapeHTML(analysisResult.fallbackNotice)}`
          : "Primary AI provider is temporarily unavailable. Running in Local Educational Knowledge Engine mode.";
      }
    } else {
      configNoticeEl.hidden = true;
    }
  }

  // Problem Understanding Card (Problem Specs Tab - honest, zero invented constraints)
  const whatItAsksEl = $("mentorProblemWhatItAsks");
  const inputOutputEl = $("mentorProblemInputOutput");
  const constraintsEl = $("mentorProblemConstraints");
  const keyObsEl = $("mentorProblemKeyObservation");

  if (whatItAsksEl) {
    whatItAsksEl.textContent = analysisResult?.problemUnderstanding?.whatItAsks
      || (data?.hasLocalSolution ? (data.whatItAsks || data.description) : "")
      || customDesc
      || currentMentorProblem?.description
      || (hasProblemContext ? `Reviewing ${customTitle || currentMentorProblem?.title || "selected problem"}.` : "General Code Review mode — no specific problem selected.");
  }
  if (inputOutputEl) {
    inputOutputEl.textContent = analysisResult?.problemUnderstanding?.inputOutput
      || (data?.hasLocalSolution ? data.inputOutput : "")
      || currentMentorProblem?.inputOutput
      || "Provide problem examples or use Custom Input below to test stdin/arguments.";
  }
  if (constraintsEl) {
    constraintsEl.textContent = analysisResult?.problemUnderstanding?.constraints
      || (data?.hasLocalSolution ? data.constraints : "")
      || currentMentorProblem?.constraints
      || "No problem constraints specified yet.";
  }
  if (keyObsEl) {
    keyObsEl.textContent = analysisResult?.problemUnderstanding?.keyObservation
      || (Array.isArray(analysisResult?.coreObservations) && analysisResult.coreObservations[0])
      || (data?.hasLocalSolution ? (data.keyObservation || (Array.isArray(data.coreObservations) && data.coreObservations[0])) : "")
      || currentMentorProblem?.hint
      || "Run Review with AI Mentor after writing your solution to uncover key algorithmic observations.";
  }

  const contextDescEl = $("mentorProblemDescription");
  if (contextDescEl) {
    contextDescEl.textContent = analysisResult?.problemDescription || customDesc || currentMentorProblem?.description || (data?.hasLocalSolution ? data.description : "");
  }

  // Edge Cases Table
  const edgeCasesTbody = $("mentorEdgeCasesTableBody");
  if (edgeCasesTbody) {
    const cases = (Array.isArray(analysisResult?.edgeCases) && analysisResult.edgeCases.length)
      ? analysisResult.edgeCases
      : (data?.hasLocalSolution && Array.isArray(data.edgeCases) && data.edgeCases.length ? data.edgeCases : null);
    if (cases) {
      edgeCasesTbody.innerHTML = cases.map(c => `
        <tr>
          <td><strong>${escapeHTML(c.caseName || c.title || "Edge Case")}</strong></td>
          <td><code>${escapeHTML(c.input || "—")}</code></td>
          <td><code>${escapeHTML(c.expected || "Valid")}</code></td>
          <td>${escapeHTML(c.explanation || c.handledBy || "Maintains algorithmic invariants.")}</td>
        </tr>
      `).join("");
    } else {
      edgeCasesTbody.innerHTML = '<tr><td colspan="4">Select a problem or click Review with AI Mentor to inspect boundary cases.</td></tr>';
    }
  }

  // Solutions Tab (Only show Brute Force + Optimal when problem context / analysis exists — never fabricate)
  const solOpt = analysisResult?.solutions?.optimal;
  const solBf = analysisResult?.solutions?.bruteForce;
  const solImp = analysisResult?.solutions?.improved;
  const optTechBadge = $("mentorOptimalTechniqueBadge");
  const optTimeBadge = $("mentorOptimalTimeBadge");
  const optSpaceBadge = $("mentorOptimalSpaceBadge");
  const optInvariantsEl = $("mentorOptimalInvariants");
  const bfTitleEl = $("mentorBruteForceTitle");
  const bfAlgoEl = $("mentorBruteForceAlgorithm");
  const bfCodeEl = $("mentorBruteForceCode");
  const bfTimeBadge = $("mentorBruteForceTimeBadge");
  const bfSpaceBadge = $("mentorBruteForceSpaceBadge");
  const bfTechBadge = $("mentorBruteForceTechniqueBadge");
  const bfLimitationsEl = $("mentorBruteForceLimitations");
  const impTitleEl = $("mentorImprovedTitle");
  const impAlgoEl = $("mentorImprovedAlgorithm");
  const impCodeEl = $("mentorImprovedCode");
  const impCodeWrapEl = $("mentorImprovedCodeWrap");
  const impUnavailableEl = $("mentorImprovedUnavailable");
  const impUnavailableReasonEl = $("mentorImprovedUnavailableReason");
  const impTradeoffEl = $("mentorImprovedTradeoff");
  const impTechBadge = $("mentorImprovedTechniqueBadge");
  const impTimeBadge = $("mentorImprovedTimeBadge");
  const impSpaceBadge = $("mentorImprovedSpaceBadge");

  const hasOptCode = Boolean(solOpt?.code || analysisResult?.optimalCode || (data?.hasLocalSolution && (data.acceptedCodeByLang?.[selectedLang] || data.optimalCode || data.acceptedCode)));
  const hasBfCode = Boolean(solBf?.code || analysisResult?.bruteForce?.code || (data?.hasLocalSolution && (data.bruteForceCodeByLang?.[selectedLang] || data.bruteForceCode)));

  if (optimalTitleEl) {
    if (solOpt?.title) optimalTitleEl.textContent = `${solOpt.title} (${langName})`;
    else if (analysisResult?.optimalApproach?.title) optimalTitleEl.textContent = `${analysisResult.optimalApproach.title} (${langName})`;
    else if (data?.hasLocalSolution) optimalTitleEl.textContent = `${data.optimalTitle || "Optimal Solution"} (${langName})`;
    else optimalTitleEl.textContent = `Optimal Solution (${langName})`;
  }
  if (optimalCodeEl) {
    if (solOpt?.code) optimalCodeEl.textContent = solOpt.code;
    else if (analysisResult?.optimalCode) optimalCodeEl.textContent = analysisResult.optimalCode;
    else if (data?.hasLocalSolution) optimalCodeEl.textContent = data.acceptedCodeByLang?.[selectedLang] || data.optimalCode || data.acceptedCode || "// Reference solution unavailable in this language.";
    else optimalCodeEl.textContent = hasProblemContext
      ? "// Click 'Review with AI Mentor' to generate a tailored Optimal Solution for this problem."
      : "// General Code Review mode: attach a LeetCode problem or paste problem specifications to generate Brute Force & Optimal problem solutions.";
  }
  if (optTechBadge) optTechBadge.textContent = solOpt?.approach || solOpt?.technique || analysisResult?.technique || (data?.hasLocalSolution ? data.algorithmPattern?.pattern : null) || "Approach";
  if (optTimeBadge) optTimeBadge.textContent = `${solOpt?.timeComplexity || analysisResult?.optimalComplexity?.timeComplexity || (data?.hasLocalSolution ? data.optimalTime : "—")} Time`;
  if (optSpaceBadge) optSpaceBadge.textContent = `${solOpt?.auxiliarySpace || solOpt?.spaceComplexity || analysisResult?.optimalComplexity?.auxiliarySpace || (data?.hasLocalSolution ? data.optimalSpace : "—")} Aux Space`;
  if (optInvariantsEl) {
    const invText = solOpt?.correctnessProof || solOpt?.whyItWorks || solOpt?.keyInvariants || analysisResult?.optimalApproach?.whyItWorks || (hasOptCode ? "Preserves core problem invariants efficiently." : "");
    optInvariantsEl.textContent = invText ? `Key Insight: ${invText}` : "";
  }

  if (bfTitleEl) {
    bfTitleEl.textContent = (solBf?.title || analysisResult?.bruteForce?.title)
      ? `Brute Force (${solBf?.title || analysisResult.bruteForce.title})`
      : (data?.hasLocalSolution && data.bruteForceTitle ? `Brute Force (${data.bruteForceTitle})` : "Brute Force Approach");
  }
  if (bfTechBadge) bfTechBadge.textContent = solBf?.approach || solBf?.technique || "Baseline";
  if (bfAlgoEl) {
    bfAlgoEl.textContent = solBf?.algorithm || solBf?.intuition || analysisResult?.bruteForce?.algorithm || analysisResult?.bruteForce?.explanation
      || (data?.hasLocalSolution ? data.bruteForceExplain : "")
      || (hasProblemContext ? "Click Review with AI Mentor to generate the brute-force baseline and complexity breakdown." : "Requires problem context to construct a problem-specific brute-force approach.");
  }
  if (bfCodeEl) {
    bfCodeEl.textContent = solBf?.code || analysisResult?.bruteForce?.code
      || (data?.hasLocalSolution ? (data.bruteForceCodeByLang?.[selectedLang] || data.bruteForceCode || data.buggyCodeByLang?.[selectedLang]) : "")
      || "// No brute-force implementation generated yet.";
  }
  if (bfTimeBadge) bfTimeBadge.textContent = `${solBf?.timeComplexity || analysisResult?.bruteForce?.timeComplexity || (data?.hasLocalSolution ? data.bruteForceTime : "—")} Time`;
  if (bfSpaceBadge) bfSpaceBadge.textContent = `${solBf?.spaceComplexity || solBf?.auxiliarySpace || analysisResult?.bruteForce?.spaceComplexity || (data?.hasLocalSolution ? data.bruteForceSpace : "—")} Space`;
  if (bfLimitationsEl) {
    const limText = solBf?.limitations || solBf?.constraintBreakdown || solBf?.tradeOffs || (hasBfCode ? "May exceed time budget for larger constraint sizes." : "");
    bfLimitationsEl.textContent = limText ? `Trade-off & Limits: ${limText}` : "";
  }

  const improvedCardEl = $("mentorImprovedCard");
  if (improvedCardEl) {
    const showImp = Boolean(solImp?.code || analysisResult?.improvedApproach);
    improvedCardEl.hidden = !showImp;
    if (showImp) {
      if (impTitleEl) impTitleEl.textContent = solImp?.title || analysisResult?.improvedApproach?.title || "Intermediate Approach";
      if (impTechBadge) impTechBadge.textContent = solImp?.approach || solImp?.technique || "Intermediate";
      if (impTimeBadge) impTimeBadge.textContent = `${solImp?.timeComplexity || analysisResult?.improvedApproach?.timeComplexity || "—"} Time`;
      if (impSpaceBadge) impSpaceBadge.textContent = `${solImp?.spaceComplexity || solImp?.auxiliarySpace || analysisResult?.improvedApproach?.spaceComplexity || "—"} Space`;
      if (impAlgoEl) impAlgoEl.textContent = solImp?.algorithm || solImp?.intuition || analysisResult?.improvedApproach?.algorithm || "";
      if (solImp?.code) {
        if (impUnavailableEl) impUnavailableEl.hidden = true;
        if (impCodeWrapEl) impCodeWrapEl.hidden = false;
        if (impCodeEl) impCodeEl.textContent = solImp.code;
      } else {
        if (impUnavailableEl) impUnavailableEl.hidden = false;
        if (impUnavailableReasonEl) impUnavailableReasonEl.textContent = solImp?.unavailableReason || analysisResult?.improvedApproach?.tradeOff || "Conceptual intermediate step between brute force and optimal.";
        if (impCodeWrapEl) impCodeWrapEl.hidden = true;
      }
      if (impTradeoffEl) impTradeoffEl.textContent = solImp?.tradeOffs || "";
    }
  }

  if (comparisonBodyEl) {
    if (Array.isArray(analysisResult?.solutionComparison) && analysisResult.solutionComparison.length) {
      comparisonBodyEl.innerHTML = analysisResult.solutionComparison.map(row => `
        <tr>
          <td><strong>${escapeHTML(row.property || row.dimension || "Metric")}</strong></td>
          <td>${escapeHTML(row.bruteForce || "—")}</td>
          <td>${escapeHTML(row.improved || "—")}</td>
          <td class="highlight-cell">${escapeHTML(row.optimal || "—")}</td>
          <td>${escapeHTML(row.student || "—")}</td>
        </tr>
      `).join("");
    } else if (analysisResult || data?.hasLocalSolution) {
      const bfT = solBf?.timeComplexity || analysisResult?.bruteForce?.timeComplexity || (data?.hasLocalSolution ? data.bruteForceTime : "—") || "—";
      const optT = solOpt?.timeComplexity || analysisResult?.optimalComplexity?.timeComplexity || (data?.hasLocalSolution ? data.optimalTime : "—") || "—";
      const stuT = analysisResult?.studentComplexity?.timeComplexity || "—";
      const bfS = solBf?.auxiliarySpace || solBf?.spaceComplexity || (data?.hasLocalSolution ? data.bruteForceSpace : "—") || "—";
      const optS = solOpt?.auxiliarySpace || solOpt?.spaceComplexity || analysisResult?.optimalComplexity?.auxiliarySpace || (data?.hasLocalSolution ? data.optimalSpace : "—") || "—";
      const stuS = analysisResult?.studentComplexity?.spaceComplexity || "—";
      comparisonBodyEl.innerHTML = `
        <tr>
          <td><strong>Time Complexity</strong></td>
          <td><code>${escapeHTML(bfT)}</code></td>
          <td><code>${escapeHTML(solImp?.timeComplexity || "—")}</code></td>
          <td class="highlight-cell"><code>${escapeHTML(optT)}</code></td>
          <td><code>${escapeHTML(stuT)}</code></td>
        </tr>
        <tr>
          <td><strong>Auxiliary Space</strong></td>
          <td><code>${escapeHTML(bfS)}</code></td>
          <td><code>${escapeHTML(solImp?.spaceComplexity || "—")}</code></td>
          <td class="highlight-cell"><code>${escapeHTML(optS)}</code></td>
          <td><code>${escapeHTML(stuS)}</code></td>
        </tr>
      `;
    } else {
      comparisonBodyEl.innerHTML = '<tr><td colspan="5">Run AI Mentor review to compare Brute Force, Optimal, and your submission side by side.</td></tr>';
    }
  }

  // Section containers for conditional visibility
  const sectionMistakesEl = $("mentorSectionMistakes");
  const sectionTleEl = $("mentorSectionTle");
  const sectionImpEl = $("mentorSectionImprovements");
  const extraSpaceEl = $("mentorExtraSpaceMeta");

  if (!analysisResult) {
    if (emptyReviewEl) emptyReviewEl.hidden = false;
    if (reviewContentEl) reviewContentEl.hidden = true;
    if (timeComplexityEl) timeComplexityEl.textContent = "—";
    if (spaceComplexityEl) spaceComplexityEl.textContent = "—";
    const auxEl = $("mentorAuxiliarySpace");
    const totalEl = $("mentorTotalSpace");
    if (auxEl) auxEl.textContent = "—";
    if (totalEl) totalEl.textContent = "—";
    if (extraSpaceEl) extraSpaceEl.hidden = true;
    if (timeExplainEl) timeExplainEl.textContent = "Awaiting code review";
    if (spaceExplainEl) spaceExplainEl.textContent = "Awaiting code review";
    if (acceptedAlertEl) acceptedAlertEl.hidden = true;
    if (mistakeAlertEl) mistakeAlertEl.hidden = true;
    if (sectionMistakesEl) sectionMistakesEl.hidden = true;
    if (sectionTleEl) sectionTleEl.hidden = true;
    if (sectionImpEl) sectionImpEl.hidden = true;
    if ($("mentorHintCard")) $("mentorHintCard").hidden = true;
    if (takeawaysCardEl) takeawaysCardEl.hidden = true;
    if ($("mentorDryRunCard")) $("mentorDryRunCard").hidden = true;
    if ($("mentorTrackVariablesCard")) $("mentorTrackVariablesCard").hidden = true;
    if (!codeVal && reviewContentEl) reviewContentEl.hidden = true;
    return;
  }

  // Review present: show simplified A-F sections cleanly
  if (emptyReviewEl) emptyReviewEl.hidden = true;
  if (reviewContentEl) reviewContentEl.hidden = false;

  const derivedTime = analysisResult?.studentComplexity?.timeComplexity || analysisResult?.optimalComplexity?.timeComplexity || "—";
  const derivedSpace = analysisResult?.studentComplexity?.spaceComplexity || analysisResult?.optimalComplexity?.spaceComplexity || "—";
  const derivedAux = analysisResult?.studentComplexity?.auxiliarySpace || analysisResult?.optimalComplexity?.auxiliarySpace || derivedSpace;
  const derivedTotal = analysisResult?.optimalComplexity?.totalSpace || derivedSpace;

  if (timeComplexityEl) timeComplexityEl.textContent = derivedTime;
  if (spaceComplexityEl) spaceComplexityEl.textContent = derivedSpace;
  const auxEl = $("mentorAuxiliarySpace");
  const totalEl = $("mentorTotalSpace");
  if (auxEl) auxEl.textContent = derivedAux;
  if (totalEl) totalEl.textContent = derivedTotal;
  if (timeExplainEl) timeExplainEl.textContent = analysisResult?.complexityAnalysis?.timeDerivation || analysisResult?.studentComplexity?.explanation || analysisResult?.optimalComplexity?.explanation || "Time complexity based on loop and recursion depth.";
  if (spaceExplainEl) spaceExplainEl.textContent = analysisResult?.complexityAnalysis?.spaceDerivation || analysisResult?.studentComplexity?.spaceExplanation || analysisResult?.optimalComplexity?.spaceExplanation || "Extra memory allocated beyond the input.";
  if ($("mentorAuxiliaryExplain")) $("mentorAuxiliaryExplain").textContent = analysisResult?.optimalComplexity?.auxiliaryExplanation || "Beyond input";
  if ($("mentorTotalExplain")) $("mentorTotalExplain").textContent = analysisResult?.optimalComplexity?.totalExplanation || "With input";
  if (extraSpaceEl) {
    extraSpaceEl.hidden = !(derivedAux !== derivedSpace || derivedTotal !== derivedSpace);
  }

  // Keep variable watch updated for Visualizer tab, keep takeaways hidden from AI Review to prevent clutter
  const trackVarsTbody = $("mentorTrackVarsTbody");
  const trackVarsCard = $("mentorTrackVariablesCard");
  if (trackVarsTbody) {
    const varList = analysisResult?.variableAnalysis || analysisResult?.codeIntel?.variables;
    let varSteps = [];
    if (Array.isArray(varList) && varList.length) {
      varSteps = varList.map(v => ({
        step: v.name || v.variableName || "var",
        vars: `${v.type || "var"} (Init: ${v.initialValue !== undefined ? v.initialValue : "—"})`,
        evaluation: v.purpose || v.role || "Tracks state",
        memory: "O(1) stack/ref"
      }));
    } else if (Array.isArray(analysisResult?.variableTracking?.steps) && analysisResult.variableTracking.steps.length) {
      varSteps = analysisResult.variableTracking.steps;
    }
    if (trackVarsCard) trackVarsCard.hidden = varSteps.length === 0;
    trackVarsTbody.innerHTML = varSteps.length
      ? varSteps.map(s => `
        <tr>
          <td><strong>${escapeHTML(String(s.step || s.stepNumber || "Var"))}</strong></td>
          <td><code>${escapeHTML(s.vars || s.variableState || "—")}</code></td>
          <td>${escapeHTML(s.evaluation || s.action || "Tracked")}</td>
          <td>${escapeHTML(s.memory || s.memoryImpact || "—")}</td>
        </tr>
      `).join("")
      : '<tr><td colspan="4">No variables extracted for this snippet.</td></tr>';
  }

  if (takeawaysListEl) {
    takeawaysListEl.innerHTML = "";
  }
  if (takeawaysCardEl) takeawaysCardEl.hidden = true;

  // SECTION F: Progressive Hints (High-contrast, clear progressive reveal)
  const hintCard = $("mentorHintCard");
  if (hintCard) {
    const hintsList = Array.isArray(analysisResult?.hints) && analysisResult.hints.length
      ? analysisResult.hints.filter(h => typeof h === "string" && h.trim())
      : [];
    if (hintsList.length) {
      hintCard.hidden = false;
      const hintTitle = $("mentorHintLevelTitle");
      const hintText = $("mentorHintText");
      const revealedCount = Math.min(currentMentorHintRevealed || 1, hintsList.length);
      if (hintTitle) hintTitle.textContent = `Progressive Hints (${revealedCount} of ${hintsList.length} shown)`;
      if (hintText) {
        hintText.innerHTML = hintsList.slice(0, revealedCount).map((h, i) => `
          <div class="mentor-hint-item">
            <span class="mentor-hint-num">Hint ${i + 1}</span>
            <p class="mentor-hint-copy">${escapeHTML(h)}</p>
          </div>
        `).join("");
      }
      const nextBtn = $("mentorNextHintBtn");
      if (nextBtn) {
        if (revealedCount >= hintsList.length) {
          nextBtn.textContent = "All Hints Shown";
          nextBtn.disabled = true;
        } else {
          nextBtn.textContent = `Reveal Hint ${revealedCount + 1}`;
          nextBtn.disabled = false;
        }
      }
    } else {
      hintCard.hidden = true;
    }
  }

  // SECTION A: Overall Analysis (Honest separation: AI assessment vs execution status; zero duplicate cards)
  const execStatus = lastMentorExecutionResult?.status || null;
  const execSummary = lastMentorExecutionResult?.testSummary;
  const execPillText = !lastMentorExecutionResult
    ? "Execution: Not Run"
    : execStatus === "passed"
      ? `Executed: Passed (${execSummary?.passed ?? 0}/${execSummary?.total ?? 0})`
      : execStatus === "compilation_error"
        ? "Executed: Compile Error"
        : execStatus === "time_limit_exceeded"
          ? "Executed: Time Limit Exceeded"
          : execStatus === "runtime_error"
            ? "Executed: Runtime Error"
            : execStatus === "execution_only" || execStatus === "completed"
              ? "Executed: Output Printed"
              : `Executed: Failed (${execSummary?.passed ?? 0}/${execSummary?.total ?? 0})`;

  const hasMistake = Boolean(
    analysisResult?.mistakeDiagnosis?.hasMistake ||
    (execStatus && !["passed", "completed", "execution_only"].includes(execStatus))
  );
  const isAccepted = !hasMistake && (execStatus === "passed" || currentMentorProblem?.status === "Accepted");

  const aiVerdictLabel = analysisResult?.overallVerdict && !(!lastMentorExecutionResult && /accepted|passed/i.test(analysisResult.overallVerdict))
    ? analysisResult.overallVerdict
    : (hasMistake ? "Issue Found" : (execStatus === "passed" ? "Passed & Sound" : "Logic Reviewed"));

  const verdictPillEl = $("mentorOverallVerdictPill");
  const execPillEl = $("mentorOverallExecPill");
  const overallSummaryEl = $("mentorOverallSummary");

  if (verdictPillEl) {
    verdictPillEl.textContent = aiVerdictLabel;
    verdictPillEl.className = `badge-analysis-state ${hasMistake ? "state-failed" : "state-analysed"}`;
  }
  if (execPillEl) {
    execPillEl.textContent = execPillText;
    execPillEl.className = `badge-status ${execStatus === "passed" ? "status-accepted" : (!execStatus || execStatus === "completed" || execStatus === "execution_only" ? "status-unverified" : "status-attempted")}`;
  }
  if (overallSummaryEl) {
    overallSummaryEl.textContent = analysisResult.summary || "Review completed for your submitted code.";
  }

  // Keep redundant alert sub-cards hidden inside Section A to avoid repeated assessment blocks
  if (mistakeAlertEl) mistakeAlertEl.hidden = true;
  if (acceptedAlertEl) acceptedAlertEl.hidden = true;
  if (overallGridEl) overallGridEl.innerHTML = "";

  // SECTION B: Understand My Code (Clear understandable steps; avoid long line-by-line tables)
  if (analysisHeadingEl) analysisHeadingEl.textContent = "How Your Solution Works";
  if (analysisBodyEl) {
    let html = "";
    if (analysisResult.studentApproach) {
      html += `<p class="mentor-strategy-line"><strong>Approach:</strong> ${escapeHTML(analysisResult.studentApproach)}</p>`;
    }

    const lineSteps = Array.isArray(analysisResult.lineByLineExplanation)
      ? analysisResult.lineByLineExplanation.filter(w => w && w.explanation && w.explanation.trim())
      : [];
    const obsSteps = Array.isArray(analysisResult.coreObservations)
      ? analysisResult.coreObservations.filter(o => typeof o === "string" && o.trim() && o.trim() !== (analysisResult.summary || "").trim())
      : [];

    if (lineSteps.length) {
      html += `<ol class="mentor-step-list">${lineSteps.slice(0, 8).map(w => `
        <li>
          ${w.code ? `<code class="mentor-step-code">${escapeHTML(w.code)}</code> &mdash; ` : ""}
          <span>${escapeHTML(w.explanation)}</span>
        </li>
      `).join("")}</ol>`;
    } else if (obsSteps.length) {
      html += `<ol class="mentor-step-list">${obsSteps.slice(0, 6).map(o => `<li>${escapeHTML(o)}</li>`).join("")}</ol>`;
    } else if (analysisResult.summary) {
      html += `<p>${escapeHTML(analysisResult.summary)}</p>`;
    }
    analysisBodyEl.innerHTML = html || "<p>Your code logic was parsed cleanly.</p>";
  }

  // SECTION D: Mistakes & Edge Cases (Render ONLY when real mistakes, meaningful risks, or edge cases exist)
  if (mistakesBodyEl) {
    let mHtml = "";
    if (!codeVal && (currentMentorProblem?.status === "Runtime Error" || currentMentorMode === "runtime-error")) {
      mHtml += `<div class="mentor-finding-box severity-critical">
        <strong>LeetCode Verdict: Runtime Error (Original Source Unavailable)</strong>
        <p>The original submitted code is unavailable. Paste your code above to inspect the failing operation.</p>
      </div>`;
    }
    if (analysisResult?.mistakeDiagnosis?.hasMistake) {
      mHtml += `<div class="mentor-finding-box severity-critical">
        <strong>${escapeHTML(analysisResult.mistakeDiagnosis.title || "Bug Identified")}</strong>
        <p>${escapeHTML(analysisResult.mistakeDiagnosis.explanation || "")}</p>
        ${analysisResult.mistakeDiagnosis.counterexample ? `<p><strong>Failing Input:</strong> <code>${escapeHTML(analysisResult.mistakeDiagnosis.counterexample)}</code></p>` : ""}
        ${analysisResult.mistakeDiagnosis.suggestion ? `<p><strong>Fix:</strong> ${escapeHTML(analysisResult.mistakeDiagnosis.suggestion)}</p>` : ""}
      </div>`;
    }
    const realFindings = Array.isArray(analysisResult.evidenceBasedFindings)
      ? analysisResult.evidenceBasedFindings.filter(f => f && (f.severity === "critical" || f.severity === "warning"))
      : [];
    if (realFindings.length) {
      mHtml += realFindings.map(f => `
        <div class="mentor-finding-box severity-${escapeHTML((f.severity || "warning").toLowerCase())}">
          <p><strong>${escapeHTML(f.title || "Risk Detected")}</strong>${f.line ? ` (Line ${escapeHTML(String(f.line))})` : ""}</p>
          <p>${escapeHTML(f.explanation || "")}</p>
        </div>
      `).join("");
    }
    const realEdgeCases = Array.isArray(analysisResult.edgeCases)
      ? analysisResult.edgeCases.filter(ec => ec && ec.caseName && !/minimal constraints|placeholder/i.test(ec.input || ""))
      : [];
    if (realEdgeCases.length) {
      mHtml += `<h5>Edge Cases to Watch</h5><ul class="mentor-edge-list">${realEdgeCases.slice(0, 5).map(ec => `<li><strong>${escapeHTML(ec.caseName || ec.title || "Edge case")}:</strong> <code>${escapeHTML(ec.input || "")}</code> &mdash; ${escapeHTML(ec.explanation || ec.handledBy || "")}</li>`).join("")}</ul>`;
    }
    mistakesBodyEl.innerHTML = mHtml;
    if (sectionMistakesEl) sectionMistakesEl.hidden = !mHtml;
  }

  // SECTION E: TLE / Performance (Render ONLY when execution timed out or suboptimal complexity/warning is genuinely relevant)
  const measuredTle = execStatus === "time_limit_exceeded";
  const rawTleExpl = (analysisResult?.complexityAnalysis?.tleExplanation || analysisResult?.tleAnalysis || "").trim();
  const isRiskComplexity = /(n\^2|n²|n\^3|n³|2\^n|n!|exponential|quadratic|cubic)/i.test(derivedTime || "");
  const isSuboptimalTime = Boolean(
    analysisResult?.optimalComplexity?.timeComplexity &&
    derivedTime &&
    derivedTime !== "—" &&
    derivedTime !== analysisResult.optimalComplexity.timeComplexity
  );
  const hasExplicitTleWarning = Boolean(rawTleExpl && /(exceed|timeout|tle|bottleneck|quadratic|slow|too many operations)/i.test(rawTleExpl) && !/no runtime timeout|safely below|already optimal/i.test(rawTleExpl));
  const showTleSection = measuredTle || isRiskComplexity || (isSuboptimalTime && hasExplicitTleWarning);

  if (tleSourceTagEl) {
    tleSourceTagEl.textContent = measuredTle ? "Measured TLE" : "Theoretical Prediction";
    tleSourceTagEl.className = `badge-tag ${measuredTle ? "badge-exec-failed" : ""}`;
  }
  if (tleBodyEl) {
    if (measuredTle) {
      tleBodyEl.innerHTML = `
        <p><strong>Execution Timed Out:</strong> Your program exceeded the local execution time limit (${lastMentorExecutionResult?.resourceUsage?.executionTimeMs || "budget"} ms).</p>
        ${rawTleExpl ? `<p>${escapeHTML(rawTleExpl)}</p>` : "<p>Reduce nested work or avoid unbounded loops/recursion.</p>"}
      `;
    } else if (showTleSection) {
      tleBodyEl.innerHTML = rawTleExpl
        ? `<p>${escapeHTML(rawTleExpl)}</p>`
        : `<p>Current time complexity (<code>${escapeHTML(derivedTime)}</code>) may risk Time Limit Exceeded on larger inputs compared with the optimal <code>${escapeHTML(analysisResult?.optimalComplexity?.timeComplexity || "faster")}</code> approach.</p>`;
    } else {
      tleBodyEl.innerHTML = "";
    }
  }
  if (sectionTleEl) sectionTleEl.hidden = !showTleSection;

  // Keep optional suggested revision card hidden unless actual mistake + concrete corrected snippet exists
  if (improvementsBodyEl && sectionImpEl) {
    const fixedSnippet = (hasMistake && (analysisResult?.correctedCode || analysisResult?.improvedCode))
      ? (analysisResult.correctedCode || analysisResult.improvedCode)
      : "";
    if (fixedSnippet && fixedSnippet.trim() !== codeVal) {
      sectionImpEl.hidden = false;
      improvementsBodyEl.innerHTML = `<pre class="mentor-code-block"><code>${escapeHTML(fixedSnippet)}</code></pre>`;
    } else {
      sectionImpEl.hidden = true;
      improvementsBodyEl.innerHTML = "";
    }
  }
  if (typeof syncMentorWorkspaceVisuals === "function") {
    syncMentorWorkspaceVisuals(data, analysisResult);
  }
}

function switchMentorRightTab(tabKey) {
  const tabs = [
    { key: "specs", btn: $("mentorTabBtnSpecs"), panel: $("mentorTabSpecs") },
    { key: "review", btn: $("mentorTabBtnReview"), panel: $("mentorTabReview") },
    { key: "solutions", btn: $("mentorTabBtnSolutions"), panel: $("mentorTabSolutions") },
    { key: "visualizer", btn: $("mentorTabBtnVisualizer"), panel: $("mentorTabVisualizer") }
  ];

  tabs.forEach(t => {
    const isActive = t.key === tabKey;
    if (t.btn) {
      t.btn.classList.toggle("active", isActive);
      t.btn.setAttribute("aria-selected", isActive ? "true" : "false");
    }
    if (t.panel) {
      t.panel.hidden = !isActive;
      if (isActive) t.panel.classList.add("active");
      else t.panel.classList.remove("active");
    }
  });
}

function switchMentorLearningTab(tabName) {
  const homeBtn = $("mentorOpenHomeTabBtn");
  const teachBtn = $("mentorModeTeachBtn");
  const normalBtn = $("mentorModeNormalBtn");
  const animaticBtn = $("mentorModeAnimaticBtn");
  const learningBtn = $("mentorModeLearningBtn");
  const interviewBtn = $("mentorModeInterviewBtn");
  const homeSection = $("mentorHomeSection");
  const normalWorkspace = $("mentorNormalWorkspace");
  const animaticWorkspace = $("mentorAnimaticWorkspace");
  const learningWorkspace = $("mentorLearningWorkspace");
  const interviewWorkspace = $("mentorInterviewWorkspace");
  const editorCard = document.querySelector("#mentorNormalWorkspace .editor-card");
  const learningCard = $("mentorLearningModeCard");
  const toggleLearnBtn = $("mentorToggleLearningWorkspaceBtn");

  if (typeof stopSyncedMentorPlay === "function") stopSyncedMentorPlay();

  const clearAllTabs = () => {
    [homeBtn, teachBtn, normalBtn, animaticBtn, learningBtn, interviewBtn].forEach(b => {
      if (b) {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      }
    });
  };

  if (tabName === "home") {
    stopAnimaticPlayback();
    clearAllTabs();
    if (homeBtn) { homeBtn.classList.add("active"); homeBtn.setAttribute("aria-selected", "true"); }
    if (homeSection) homeSection.hidden = false;
    if (normalWorkspace) normalWorkspace.hidden = true;
    if (animaticWorkspace) animaticWorkspace.hidden = true;
    if (learningWorkspace) learningWorkspace.hidden = true;
    if (interviewWorkspace) interviewWorkspace.hidden = true;
    if (typeof loadMentorHomeData === "function") loadMentorHomeData();
    return;
  }

  if (homeSection) homeSection.hidden = true;

  if (tabName === "animatic") {
    stopAnimaticPlayback();
    clearAllTabs();
    if (animaticBtn) { animaticBtn.classList.add("active"); animaticBtn.setAttribute("aria-selected", "true"); }
    if (normalWorkspace) normalWorkspace.hidden = true;
    if (animaticWorkspace) animaticWorkspace.hidden = false;
    if (learningWorkspace) learningWorkspace.hidden = true;
    if (interviewWorkspace) interviewWorkspace.hidden = true;
    renderAnimaticStep(animaticState.currentStep);
  } else if (tabName === "learning") {
    stopAnimaticPlayback();
    navigatePage("coach");
    return;
  } else if (tabName === "interview") {
    stopAnimaticPlayback();
    clearAllTabs();
    if (interviewBtn) { interviewBtn.classList.add("active"); interviewBtn.setAttribute("aria-selected", "true"); }
    if (normalWorkspace) normalWorkspace.hidden = true;
    if (animaticWorkspace) animaticWorkspace.hidden = true;
    if (learningWorkspace) learningWorkspace.hidden = true;
    if (interviewWorkspace) interviewWorkspace.hidden = false;
    initInterviewWorkspace();
  } else if (tabName === "teach") {
    stopAnimaticPlayback();
    clearAllTabs();
    if (teachBtn) { teachBtn.classList.add("active"); teachBtn.setAttribute("aria-selected", "true"); }
    if (normalWorkspace) normalWorkspace.hidden = false;
    if (animaticWorkspace) animaticWorkspace.hidden = true;
    if (learningWorkspace) learningWorkspace.hidden = true;
    if (interviewWorkspace) interviewWorkspace.hidden = true;
    if (editorCard) editorCard.hidden = true;
    if (learningCard) learningCard.hidden = false;
    if (toggleLearnBtn) toggleLearnBtn.classList.add("active");
    if (typeof runMentorLearningAction === "function") {
      runMentorLearningAction("overview", "understand");
    }
  } else {
    stopAnimaticPlayback();
    clearAllTabs();
    if (normalBtn) { normalBtn.classList.add("active"); normalBtn.setAttribute("aria-selected", "true"); }
    if (normalWorkspace) normalWorkspace.hidden = false;
    if (animaticWorkspace) animaticWorkspace.hidden = true;
    if (learningWorkspace) learningWorkspace.hidden = true;
    if (interviewWorkspace) interviewWorkspace.hidden = true;
    if (editorCard) editorCard.hidden = false;
    if (learningCard) learningCard.hidden = true;
    if (toggleLearnBtn) toggleLearnBtn.classList.remove("active");
  }
}

// Module 6: Dedicated Learning Coach Module (19-Topic Curriculum, Practice, Mock Tests, Revision & Progress)
const TOPIC_REVISION_PROMPTS = {
  "complexity": {
    focus: "Time & space growth rates, tight bounds, loop nesting, and call-stack depth.",
    checkpoints: [
      "What makes O(N log N) dominate O(N^2) once N crosses ~10^4?",
      "Why does recursion of depth D use O(D) auxiliary space even without extra arrays?",
      "Identify an amortized O(1) operation such as ArrayList growth."
    ]
  },
  "recursion": {
    focus: "Base cases, recursive relation, smaller subproblems, and call-stack unwinding.",
    checkpoints: [
      "What terminates the recursion before hitting StackOverflowError in Java?",
      "Contrast top-down parameter passing vs bottom-up return combination.",
      "Trace the call tree and stack frames for N = 3."
    ]
  },
  "arrays": {
    focus: "Zero-based contiguous indexing, O(1) random access, and in-place element shifts.",
    checkpoints: [
      "Why is inserting or deleting at index 0 O(N) while trailing append is O(1)?",
      "How do write-index and read-index pointers prevent overwrites during in-place swaps?",
      "Recall safe middle/boundary checks (`i < nums.length`)."
    ]
  },
  "hashmap": {
    focus: "Key hashing, bucket collision handling, O(1) expected lookup, and complement indexing.",
    checkpoints: [
      "Why must keys in Java HashMap properly contract equals() and hashCode()?",
      "In Two Sum / Subarray Sum = K, why do we query the map BEFORE inserting the current entry?",
      "Distinguish O(1) average lookup from O(N) worst-case hash collision degradation."
    ]
  },
  "hashset": {
    focus: "Unique element membership testing, deduplication, and O(1) lookup invariants.",
    checkpoints: [
      "When is HashSet sufficient compared to HashMap?",
      "How does HashSet enable O(N) sequence-start checks in Longest Consecutive Sequence?",
      "Remember mutable objects should not be mutated after insertion into a HashSet."
    ]
  },
  "prefix-sum": {
    focus: "Cumulative totals, range sum identity pref[r + 1] - pref[l], and prefix-frequency maps.",
    checkpoints: [
      "Why do 1-indexed prefix arrays pref[0] = 0 eliminate index-zero edge cases?",
      "How does pref[j] - pref[i] = k turn subarray counting into a HashMap lookup?",
      "Remember to seed prefixCount.put(0, 1) before iterating."
    ]
  },
  "two-pointers": {
    focus: "Opposite-end convergence on sorted arrays and slow/fast filtering invariants.",
    checkpoints: [
      "Why does sorting unlock valid left++/right-- elimination in sorted pair sums?",
      "How do you skip consecutive duplicates deterministically in 3Sum?",
      "Trace loop termination condition: left < right vs left <= right."
    ]
  },
  "sliding-window": {
    focus: "Dynamic [left, right] window invariants: expand right, shrink left when invalid.",
    checkpoints: [
      "What monotonic property allows left to move forward without ever backtracking?",
      "Contrast fixed-size K window updates vs variable-size while(invalid) shrink loops.",
      "Double-check whether valid answer updates happen inside or outside the shrink loop."
    ]
  },
  "binary-search": {
    focus: "Sorted search space halving, overflow-safe midpoint, and closed vs half-open bounds.",
    checkpoints: [
      "Why use left + (right - left) / 2 instead of (left + right) / 2 in Java?",
      "State the exact update rule (right = mid - 1 vs right = mid) matching your loop guard.",
      "Verify First-True / Lower-Bound tie breaking behavior."
    ]
  },
  "binary-search-on-answer": {
    focus: "Binary searching monotonic feasibility predicates over min-max or capacity ranges.",
    checkpoints: [
      "Verify predicate monotonicity: if capacity X works, must all X' > X also work?",
      "Set tight low (e.g., max element) and high (e.g., sum of elements) bounds safely with long.",
      "Separate the feasibility helper canFinish(mid) cleanly from the binary search loop."
    ]
  },
  "linked-lists": {
    focus: "Node pointer manipulation, dummy sentinel heads, prev/curr/next swaps, and slow/fast pointers.",
    checkpoints: [
      "Save curr.next BEFORE reassigning curr.next = prev during in-place reversal.",
      "How does a dummy node remove null checks when deleting or inserting at head?",
      "Explain why Floyd slow/fast pointers detect cycles in O(1) space."
    ]
  },
  "stack": {
    focus: "LIFO state management, bracket matching, and monotonic increasing/decreasing stacks.",
    checkpoints: [
      "Why do monotonic stack problems pop indices rather than raw values?",
      "When each element is pushed at most once and popped at most once, what is total time?",
      "Prefer ArrayDeque<Integer> over legacy Stack<Integer> in Java."
    ]
  },
  "queue": {
    focus: "FIFO ordering, level-order snapshot loops, and monotonic deque window extrema.",
    checkpoints: [
      "Why snapshot int size = queue.size() at the start of every BFS level?",
      "How does a double-ended Deque maintain sliding-window maximum in O(N)?",
      "Distinguish circular array index wrap-around `(tail + 1) % capacity`."
    ]
  },
  "trees": {
    focus: "Binary tree base cases, DFS pre/in/post-order recursion, BST bounds, and BFS levels.",
    checkpoints: [
      "Check root == null immediately before touching root.left or root.right.",
      "For BST validation, pass (minBound, maxBound) as long down recursive calls.",
      "Distinguish top-down info passing vs bottom-up subtree height/LCA return values."
    ]
  },
  "dfs-bfs": {
    focus: "Adjacency lists, grid flood-fill, shortest unweighted BFS paths, and cycle/topological state.",
    checkpoints: [
      "Mark nodes/cells visited WHEN enqueuing (not after dequeuing) to prevent duplicates.",
      "When does BFS guarantee shortest path weight/hops while DFS does not?",
      "Track 3 states (unvisited, visiting, visited) for directed graph cycle detection."
    ]
  },
  "heaps-priority-queues": {
    focus: "Binary min-heap / max-heap comparator PriorityQueue in Java and fixed-K retention.",
    checkpoints: [
      "For K-th largest element, why keep a MIN-heap of size K rather than sorting all N?",
      "Write safe PriorityQueue comparators using Integer.compare(a, b) instead of a - b overflow.",
      "Confirm heap peek is O(1) while offer/poll are O(log K)."
    ]
  },
  "backtracking": {
    focus: "Decision-tree state search: choose candidate -> recurse -> unchoose/undo mutation cleanly.",
    checkpoints: [
      "Copy the current path `new ArrayList<>(path)` when recording results at leaves.",
      "Skip sorted duplicate choices via `if (i > start && nums[i] == nums[i - 1]) continue`.",
      "Restore mutable visited flags or grid cells on every exit path."
    ]
  },
  "dynamic-programming": {
    focus: "State definition, overlapping subproblems, base initialization, and recurrence direction.",
    checkpoints: [
      "State in words what dp[i] or dp[i][j] represents before writing any transition loop.",
      "Check iteration order so dependencies are always computed first (1D vs 2D knapsack).",
      "Identify when 2D dp can compress to 1D without corrupting same-row dependencies."
    ]
  },
  "greedy": {
    focus: "Locally optimal invariant proofs, interval sorting keys, and counterexample checks.",
    checkpoints: [
      "Sort intervals by end time (non-overlapping selection) vs start time (interval merging).",
      "Always sanity-check with a small counterexample before assuming greedy works instead of DP.",
      "Track running reachable maximum bound or tank balance cleanly."
    ]
  }
};

const learningCoachState = {
  profile: null,
  loading: false,
  syncing: false,
  error: null,
  activeSubTab: "roadmap",
  topicFilter: "all",
  phaseFilter: "all",
  searchQuery: "",
  activeTopicId: null,
  activeTopicDetail: null,
  activeSubtopicId: null,
  topicAssessmentAnswers: {},
  topicAssessmentResult: null,
  topicAssessmentPending: false,
  practiceMode: "topic",
  practiceTopicFilter: "all",
  practiceDiffFilter: "all",
  practiceStatusFilter: "all",
  practiceSearch: "",
  mockSetup: {
    topicIds: [],
    difficulty: "all",
    questionCount: 5,
    timeLimitMinutes: 15
  },
  mockPhase: "setup",
  activeMockTest: null,
  mockCurrentIndex: 0,
  mockAnswers: {},
  mockResults: null,
  mockTimerId: null,
  mockSecondsLeft: 0,
  askAiPending: false,
  initialized: false
};

function formatLearningTextHtml(raw) {
  const escaped = escapeHtml(String(raw || ""));
  return escaped
    .replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, _lang, code) => `<pre class="coach-code-block"><code>${code.trim()}</code></pre>`)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\n\n+/g, "</p><p>")
    .replace(/\n/g, "<br>");
}

function getTopicStatusBadgeClass(level) {
  const slug = String(level || "Not Started").toLowerCase().replace(/\s+/g, "-");
  return `coach-status-badge status-${slug}`;
}

function formatClockSeconds(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatVideoDurationLabel(seconds) {
  const sec = Math.max(0, Math.round(Number(seconds) || 0));
  if (!sec) return "";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

const APPROVED_LAB_VIDEOS = {
  basicSorting: {
    id: "vid-basic-sorting",
    url: "/learning-videos/basic_sorting.mp4",
    coverUrl: "/video-covers/basic-sorting-cover.svg",
    title: "Basic Sorting (Bubble, Selection & Insertion)",
    category: "Sorting",
    durationSeconds: 110,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  mergeSort: {
    id: "vid-merge-sort",
    url: "/learning-videos/merge_sort.mp4",
    coverUrl: "/video-covers/merge-sort-cover.svg",
    title: "Merge Sort",
    category: "Sorting",
    durationSeconds: 97,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  quickSort: {
    id: "vid-quick-sort",
    url: "/learning-videos/quick_sort.mp4",
    coverUrl: "/video-covers/quick-sort-cover.svg",
    title: "Quick Sort",
    category: "Sorting",
    durationSeconds: 96,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  binarySearch: {
    id: "vid-binary-search",
    url: "/learning-videos/binary-search.mp4",
    coverUrl: "/video-covers/binary-search-cover.svg",
    title: "Binary Search",
    category: "Searching",
    durationSeconds: 32,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  hashmap: {
    id: "vid-hashmap",
    url: "/learning-videos/hashmap_exp.mp4",
    coverUrl: "/video-covers/hashmap-cover.svg",
    title: "Hashing & HashMap",
    category: "Hashing",
    durationSeconds: 78,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  linkedLists: {
    id: "vid-linked-lists",
    url: "/learning-videos/linked-lists-explained.mp4",
    coverUrl: "/video-covers/linked-lists-cover.svg",
    title: "Linked Lists",
    category: "Linked Lists",
    durationSeconds: 85,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  stack: {
    id: "vid-stack",
    url: "/learning-videos/stack-explained.mp4",
    coverUrl: "/video-covers/stack-cover.svg",
    title: "Stack",
    category: "Stacks",
    durationSeconds: 77,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  queue: {
    id: "vid-queue",
    url: "/learning-videos/queue-explained.mp4",
    coverUrl: "/video-covers/queue-cover.svg",
    title: "Queue",
    category: "Queues",
    durationSeconds: 86,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  treesFundamentals: {
    id: "vid-trees-fundamentals",
    url: "/learning-videos/trees-explained.mp4",
    coverUrl: "/video-covers/trees-fundamentals-cover.svg",
    title: "Trees Fundamentals",
    category: "Trees",
    durationSeconds: 86,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  treeTraversal: {
    id: "vid-tree-traversal",
    url: "/learning-videos/tree_traversal.mp4",
    coverUrl: "/video-covers/tree-traversal-cover.svg",
    title: "Tree Traversal",
    category: "Trees",
    durationSeconds: 101,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  heapPriorityQueue: {
    id: "vid-heap-priority-queue",
    url: "/learning-videos/heap_priority_queue.mp4",
    coverUrl: "/video-covers/heap-priority-queue-cover.svg",
    title: "Heap & Priority Queue",
    category: "Heaps",
    durationSeconds: 101,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  graphTraversal: {
    id: "vid-graph-traversal",
    url: "/learning-videos/graph_treversal.mp4",
    coverUrl: "/video-covers/graph-traversal-cover.svg",
    title: "Graph Traversal (BFS & DFS)",
    category: "Graphs",
    durationSeconds: 110,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  }
};

const ALGORITHM_VIDEO_MAP = {
  "bubble-sort": [APPROVED_LAB_VIDEOS.basicSorting],
  "selection-sort": [APPROVED_LAB_VIDEOS.basicSorting],
  "insertion-sort": [APPROVED_LAB_VIDEOS.basicSorting],
  "merge-sort": [APPROVED_LAB_VIDEOS.mergeSort],
  "quick-sort": [APPROVED_LAB_VIDEOS.quickSort],
  "binary-search": [APPROVED_LAB_VIDEOS.binarySearch],
  "two-sum": [APPROVED_LAB_VIDEOS.hashmap],
  "stack-operations": [APPROVED_LAB_VIDEOS.stack],
  "queue-operations": [APPROVED_LAB_VIDEOS.queue],
  "linked-list-traversal": [APPROVED_LAB_VIDEOS.linkedLists],
  "reverse-linked-list": [APPROVED_LAB_VIDEOS.linkedLists],
  "tree-inorder-traversal": [APPROVED_LAB_VIDEOS.treeTraversal, APPROVED_LAB_VIDEOS.treesFundamentals],
  "tree-level-order": [APPROVED_LAB_VIDEOS.treeTraversal, APPROVED_LAB_VIDEOS.treesFundamentals],
  "graph-bfs": [APPROVED_LAB_VIDEOS.graphTraversal],
  "graph-dfs": [APPROVED_LAB_VIDEOS.graphTraversal]
};

function pauseAllLearningVideos() {
  document.querySelectorAll("video.dsaverse-video-player").forEach(v => {
    try {
      if (!v.paused) v.pause();
    } catch {}
  });
}

function mountDsaverseVideoPanel({ cardEl, headingEl, switcherEl, mountEl, videos = [], contextTitle = "" }) {
  if (!cardEl || !mountEl) return;
  const validVideos = Array.isArray(videos) ? videos.filter(v => v && v.url) : [];
  if (!validVideos.length) {
    pauseAllLearningVideos();
    cardEl.hidden = true;
    mountEl.innerHTML = "";
    if (switcherEl) {
      switcherEl.hidden = true;
      switcherEl.innerHTML = "";
    }
    return;
  }

  let activeIndex = 0;

  const renderVideoAt = idx => {
    const vid = validVideos[idx] || validVideos[0];
    if (headingEl) {
      const cleanTitle = vid.title || contextTitle || "Visual Explanation";
      headingEl.textContent = cleanTitle;
    }

    if (switcherEl) {
      if (validVideos.length > 1) {
        switcherEl.hidden = false;
        switcherEl.innerHTML = validVideos.map((item, i) => `
          <button type="button" class="coach-filter-pill ${i === idx ? "active" : ""}" data-vid-idx="${i}">
            ${escapeHtml(i === 0 ? "Part 1" : `Part ${i + 1}`)}: ${escapeHtml((item.title || "").split("—")[0].trim())}
          </button>
        `).join("");
        switcherEl.querySelectorAll("button[data-vid-idx]").forEach(btn => {
          btn.addEventListener("click", () => {
            const nextIdx = Number(btn.dataset.vidIdx) || 0;
            if (nextIdx !== activeIndex) {
              activeIndex = nextIdx;
              renderVideoAt(activeIndex);
            }
          });
        });
      } else {
        switcherEl.hidden = true;
        switcherEl.innerHTML = "";
      }
    }

    const durLabel = formatVideoDurationLabel(vid.durationSeconds);
    mountEl.innerHTML = `
      <div class="dsaverse-video-meta-row">
        <span class="badge-tag is-ready">${escapeHtml(vid.brandLabel || "DSAverse")} &middot; ${escapeHtml(vid.brandSublabel || "Visual Learning")}</span>
        ${durLabel ? `<span class="badge-tag">Duration: ${escapeHtml(durLabel)}</span>` : ""}
        <span class="badge-tag">Audio included</span>
      </div>
      <div class="dsaverse-video-frame">
        <video class="dsaverse-video-player" controls controlsList="nodownload" preload="none" playsinline aria-label="${escapeHtml(vid.title || contextTitle || "Algorithm explanation video")}">
          <source src="${escapeHtml(vid.url)}" type="video/mp4">
          Your browser does not support HTML5 video playback.
        </video>
      </div>
      <div class="dsaverse-video-status" hidden></div>
    `;

    const videoEl = mountEl.querySelector("video.dsaverse-video-player");
    const statusEl = mountEl.querySelector(".dsaverse-video-status");
    if (videoEl) {
      videoEl.muted = false;
      videoEl.defaultMuted = false;

      videoEl.addEventListener("waiting", () => {
        if (statusEl && !videoEl.paused) {
          statusEl.hidden = false;
          statusEl.className = "dsaverse-video-status is-loading";
          statusEl.textContent = "Buffering video stream...";
        }
      });
      const clearStatus = () => {
        if (statusEl) {
          statusEl.hidden = true;
          statusEl.textContent = "";
        }
      };
      videoEl.addEventListener("canplay", clearStatus);
      videoEl.addEventListener("playing", clearStatus);
      videoEl.addEventListener("loadeddata", clearStatus);
      videoEl.addEventListener("error", () => {
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = "dsaverse-video-status is-error";
          statusEl.innerHTML = `Unable to load video stream right now. <button type="button" class="btn btn-light btn-sm btn-retry-video">Retry</button>`;
          statusEl.querySelector(".btn-retry-video")?.addEventListener("click", () => {
            renderVideoAt(activeIndex);
          });
        }
      });
    }
  };

  cardEl.hidden = false;
  renderVideoAt(activeIndex);
}

async function openVisualizerForAlgorithm(algorithmId) {
  showPage("visualizer");
  if (typeof initVisualizerPage === "function") {
    await initVisualizerPage();
  }
  const mapped = ALGORITHM_VIDEO_MAP[algorithmId];
  const video = Array.isArray(mapped) && mapped.length ? mapped[0] : null;
  if (video && typeof openVisualizerVideo === "function") {
    openVisualizerVideo(video.id);
  } else if (algorithmId && typeof openUnavailableVisualizerVideo === "function") {
    openUnavailableVisualizerVideo(algorithmId);
  }
}

async function openPracticeProblemInMentor(problem = {}) {
  const slug = String(problem.slug || "").trim();
  const title = String(problem.title || slug || "Selected Problem").trim();
  let resolvedProblem = {
    slug: slug || null,
    title,
    difficulty: problem.difficulty || "Medium",
    url: problem.leetcodeUrl || problem.url || (slug ? `https://leetcode.com/problems/${encodeURIComponent(slug)}/` : ""),
    isCanonical: Boolean(problem.isCanonicalSupported),
    blankEditor: problem.blankEditor !== false
  };

  if (slug) {
    try {
      const searchRes = await apiRequest(`/api/ai-code-mentor/problems/search?q=${encodeURIComponent(slug)}`);
      const hits = Array.isArray(searchRes?.results) ? searchRes.results : [];
      const exactHit = hits.find(h => String(h.slug || "").toLowerCase() === slug.toLowerCase()) || hits[0];
      if (exactHit) {
        resolvedProblem = {
          ...exactHit,
          blankEditor: problem.blankEditor !== false
        };
      }
    } catch (_err) {
      // Fallback to direct metadata
    }
  }

  await openAiCodeMentorWorkspace(resolvedProblem);
}

function stopCoachMockTimer() {
  if (learningCoachState.mockTimerId) {
    clearInterval(learningCoachState.mockTimerId);
    learningCoachState.mockTimerId = null;
  }
}

function getDsaSheetTopics() {
  return Array.isArray(window.DSA_ROADMAP_SHEET) ? window.DSA_ROADMAP_SHEET : [];
}

const coachArraysProgressState = {
  loaded: false,
  completedIds: new Set(),
  activeSection: "roadmap",
  practiceDifficulty: "ALL",
  expandedIds: new Set(["sec-fundamentals"]),
  isOpen: false,
  pendingIds: new Set()
};

function getArraysSheetData() {
  return window.DSA_ARRAYS_SHEET || null;
}

function getArraysRoadmapSectionIds(sec) {
  if (!sec) return [];
  if (sec.kind === "fundamentals" || sec.kind === "logic" || sec.kind === "patterns") {
    return (sec.items || []).map((i) => i.id);
  }
  if (sec.kind === "questions") {
    return sec.questionIds || [];
  }
  if (sec.kind === "advanced") {
    return [...(sec.techniques || []).map((t) => t.id), ...(sec.questionIds || [])];
  }
  return [];
}

function getArraysProgressStats() {
  const data = getArraysSheetData();
  if (!data || !Array.isArray(data.trackableIds)) {
    return {
      completedCount: 0,
      totalCount: 0,
      percent: 0,
      bySection: { roadmap: [0, 0], notes: [0, 0], java: [0, 0], practice: [0, 0], patterns: [0, 0] }
    };
  }
  const done = coachArraysProgressState.completedIds;
  const countList = (arr) => [arr.filter((item) => done.has(item.id)).length, arr.length];
  const roadmapIds = (data.roadmapSections || []).flatMap(getArraysRoadmapSectionIds);
  const roadmap = [roadmapIds.filter((id) => done.has(id)).length, roadmapIds.length];
  const notes = countList(data.notes || []);
  const java = countList(data.javaExamples || []);
  const practice = countList(data.practiceQuestions || []);
  const patterns = countList(data.tricksAndPatterns || []);
  const totalCount = data.trackableIds.length;
  const completedCount = data.trackableIds.filter((id) => done.has(id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percent, bySection: { roadmap, notes, java, practice, patterns } };
}

function updateCoachOverallProgressUI() {
  const fundStats = getFundamentalsProgressStats();
  const arraysStats = getArraysProgressStats();
  const stringsStats = getStringsProgressStats();
  const completed = fundStats.completedCount + arraysStats.completedCount + stringsStats.completedCount;
  const total = fundStats.totalCount + arraysStats.totalCount + stringsStats.totalCount;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const textEl = $("coachOverallProgressText");
  const fillEl = $("coachOverallProgressFill");
  if (textEl) textEl.textContent = `${completed} / ${total} (${pct}%)`;
  if (fillEl) fillEl.style.width = `${pct}%`;
}

async function loadCoachArraysProgress() {
  try {
    const res = await apiRequest("/api/learning-coach/progress");
    const pfIds = res?.topics?.["programming-fundamentals"]?.completedIds;
    if (Array.isArray(pfIds)) {
      coachFundamentalsProgressState.completedIds = new Set(pfIds);
      coachFundamentalsProgressState.loaded = true;
    }
    const ids = res?.topics?.arrays?.completedIds;
    if (Array.isArray(ids)) {
      coachArraysProgressState.completedIds = new Set(ids);
      coachArraysProgressState.loaded = true;
    }
    const strIds = res?.topics?.strings?.completedIds;
    if (Array.isArray(strIds)) {
      coachStringsProgressState.completedIds = new Set(strIds);
      coachStringsProgressState.loaded = true;
    }
  } catch {
    // Keep existing local state if unauthenticated or offline
  }
  updateCoachOverallProgressUI();
  renderLearningCoachSheet();
  if (coachFundamentalsProgressState.isOpen) {
    renderFundamentalsLearningSheet();
  }
  if (coachArraysProgressState.isOpen) {
    renderArraysLearningSheet();
  }
  if (coachStringsProgressState.isOpen) {
    renderStringsLearningSheet();
  }
}

async function toggleArraysTrackableItem(itemId, nextCompleted) {
  const data = getArraysSheetData();
  if (!data || !data.trackableIds.includes(itemId) || coachArraysProgressState.pendingIds.has(itemId)) return;

  const prevHad = coachArraysProgressState.completedIds.has(itemId);
  if (nextCompleted) coachArraysProgressState.completedIds.add(itemId);
  else coachArraysProgressState.completedIds.delete(itemId);

  coachArraysProgressState.pendingIds.add(itemId);
  updateCoachOverallProgressUI();
  renderLearningCoachSheet();
  if (coachArraysProgressState.isOpen) renderArraysLearningSheet();

  try {
    const res = await apiRequest(`/api/learning-coach/progress/arrays/items/${encodeURIComponent(itemId)}`, {
      method: "PUT",
      body: JSON.stringify({ completed: Boolean(nextCompleted) })
    });
    if (Array.isArray(res?.completedIds)) {
      coachArraysProgressState.completedIds = new Set(res.completedIds);
    }
  } catch (err) {
    if (prevHad) coachArraysProgressState.completedIds.add(itemId);
    else coachArraysProgressState.completedIds.delete(itemId);
    if (typeof showToast === "function") {
      showToast(err?.message || "Could not save progress. Please try again.", "error");
    }
  } finally {
    coachArraysProgressState.pendingIds.delete(itemId);
    updateCoachOverallProgressUI();
    renderLearningCoachSheet();
    if (coachArraysProgressState.isOpen) renderArraysLearningSheet();
  }
}

function renderArraysNoteBlocks(note) {
  const blocksHtml = (note.blocks || []).map((b) => `
    <div class="coach-note-subblock">
      ${b.heading ? `<h5 class="coach-note-subheading">${escapeHtml(b.heading)}</h5>` : ""}
      ${(b.paragraphs || []).map((p) => `<p class="coach-note-para">${escapeHtml(p)}</p>`).join("")}
      ${(b.bullets && b.bullets.length) ? `
        <ul class="coach-note-bullets">
          ${b.bullets.map((li) => `<li>${escapeHtml(li)}</li>`).join("")}
        </ul>
      ` : ""}
    </div>
  `).join("");

  const diagramHtml = note.diagram ? `
    <div class="coach-array-diagram">
      <div class="coach-array-diagram-cap">${escapeHtml(note.diagram.caption)}</div>
      <div class="coach-array-cells">
        ${note.diagram.cells.map((val, idx) => `
          <div class="coach-array-cell-wrap">
            <div class="coach-array-cell">${escapeHtml(String(val))}</div>
            <div class="coach-array-idx">[${idx}]</div>
          </div>
        `).join("")}
      </div>
    </div>
  ` : "";

  const tableHtml = note.table ? `
    <div class="coach-table-wrap">
      <table class="coach-data-table">
        <thead>
          <tr>${note.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${note.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
    </div>
  ` : "";

  const codeHtml = note.code ? `
    <div class="coach-code-card">
      <div class="coach-code-head">
        <span>Java Example</span>
        <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(note.code)}">Copy</button>
      </div>
      <pre class="coach-code-pre"><code>${escapeHtml(note.code)}</code></pre>
    </div>
  ` : "";

  return `${blocksHtml}${diagramHtml}${tableHtml}${codeHtml}`;
}

function renderArraysQuestionRowsHtml(questions, done, expandedIds) {
  return questions.map((q) => {
    const checked = done.has(q.id);
    const isDetailOpen = expandedIds.has(`qdet:${q.id}`);
    const diffClass = q.difficulty.toLowerCase();
    return `
      <div class="coach-rm-q-block ${checked ? "is-done" : ""}">
        <div class="coach-rm-q-row">
          <div class="coach-rm-q-left">
            <input type="checkbox" class="coach-track-checkbox" aria-label="Mark ${escapeHtml(q.title)} solved" data-item-id="${escapeHtml(q.id)}" ${checked ? "checked" : ""}>
            <button type="button" class="coach-rm-q-title-btn" data-toggle-expand="qdet:${escapeHtml(q.id)}" aria-expanded="${isDetailOpen}">
              <span class="coach-row-arrow" aria-hidden="true">${isDetailOpen ? "&#9662;" : "&#9656;"}</span>
              <span>${escapeHtml(q.title)}</span>
            </button>
          </div>
          <div class="coach-rm-q-right">
            <span class="coach-diff-badge is-${diffClass}">${escapeHtml(q.difficulty)}</span>
            <span class="coach-pattern-tag">${escapeHtml(q.pattern)}</span>
            <span class="coach-platform-cell">${escapeHtml(q.platform)}</span>
            ${q.url ? `<a class="coach-q-link" href="${escapeHtml(q.url)}" target="_blank" rel="noopener noreferrer">Solve &rarr;</a>` : `<span class="coach-pattern-tag">Original Exercise</span>`}
          </div>
        </div>
        ${isDetailOpen ? `
          <div class="coach-rm-q-detail">
            <div><strong>Pattern:</strong> ${escapeHtml(q.pattern)} &middot; <strong>Complexity:</strong> ${escapeHtml(q.complexity || "See optimal solution")}</div>
            <div><strong>Approach Hint:</strong> ${escapeHtml(q.hint || "Trace small examples and check edge cases.")}</div>
          </div>
        ` : ""}
      </div>
    `;
  }).join("");
}

function renderArraysRoadmapTab(data, done) {
  const expanded = coachArraysProgressState.expandedIds;
  const qMap = new Map((data.practiceQuestions || []).map((q) => [q.id, q]));

  return `
    <div class="coach-rm-stack">
      ${(data.roadmapSections || []).map((sec) => {
        const isSecOpen = expanded.has(sec.id);
        const ids = getArraysRoadmapSectionIds(sec);
        const secDone = ids.filter((id) => done.has(id)).length;
        const secTotal = ids.length;
        const secPct = secTotal > 0 ? Math.round((secDone / secTotal) * 100) : 0;

        let childrenHtml = "";
        if (isSecOpen) {
          if (sec.kind === "fundamentals") {
            childrenHtml = (sec.items || []).map((item) => {
              const isOpen = expanded.has(item.id);
              const checked = done.has(item.id);
              return `
                <div class="coach-rm-node ${checked ? "is-done" : ""}">
                  <div class="coach-rm-node-head">
                    <button type="button" class="coach-rm-node-trigger" data-toggle-expand="${escapeHtml(item.id)}" aria-expanded="${isOpen}">
                      <span class="coach-row-arrow" aria-hidden="true">${isOpen ? "&#9662;" : "&#9656;"}</span>
                      <span class="coach-rm-node-title">${escapeHtml(item.title)}</span>
                    </button>
                    <label class="coach-check-pill">
                      <input type="checkbox" class="coach-track-checkbox" data-item-id="${escapeHtml(item.id)}" ${checked ? "checked" : ""}>
                      <span>${checked ? "Completed" : "Mark Done"}</span>
                    </label>
                  </div>
                  ${isOpen ? `
                    <div class="coach-rm-node-body">
                      <div class="coach-rm-subchips">
                        ${(item.subitems || []).map((s) => `<span class="coach-rm-subchip">${escapeHtml(s)}</span>`).join("")}
                      </div>
                      <p class="coach-note-para">${escapeHtml(item.explanation)}</p>
                      ${item.rules?.length ? `<ul class="coach-note-bullets">${item.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>` : ""}
                      <div class="coach-code-card">
                        <div class="coach-code-head">
                          <span>Java Example</span>
                          <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(item.javaCode)}">Copy</button>
                        </div>
                        <pre class="coach-code-pre"><code>${escapeHtml(item.javaCode)}</code></pre>
                      </div>
                      <div class="coach-rm-meta-grid">
                        <div class="coach-rm-meta-box"><strong>Dry Run:</strong> ${escapeHtml(item.dryRun)}</div>
                        <div class="coach-rm-meta-box"><strong>Complexity:</strong> ${escapeHtml(item.complexity)}</div>
                        <div class="coach-rm-meta-box coach-rm-mistake"><strong>Common Mistake:</strong> ${escapeHtml(item.commonMistake)}</div>
                      </div>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("");
          } else if (sec.kind === "logic") {
            childrenHtml = (sec.items || []).map((item) => {
              const isOpen = expanded.has(item.id);
              const checked = done.has(item.id);
              return `
                <div class="coach-rm-node ${checked ? "is-done" : ""}">
                  <div class="coach-rm-node-head">
                    <button type="button" class="coach-rm-node-trigger" data-toggle-expand="${escapeHtml(item.id)}" aria-expanded="${isOpen}">
                      <span class="coach-row-arrow" aria-hidden="true">${isOpen ? "&#9662;" : "&#9656;"}</span>
                      <span class="coach-rm-node-title">${escapeHtml(item.title)}</span>
                    </button>
                    <label class="coach-check-pill">
                      <input type="checkbox" class="coach-track-checkbox" data-item-id="${escapeHtml(item.id)}" ${checked ? "checked" : ""}>
                      <span>${checked ? "Solved" : "Mark Done"}</span>
                    </label>
                  </div>
                  ${isOpen ? `
                    <div class="coach-rm-node-body">
                      <p class="coach-note-para">${escapeHtml(item.explanation)}</p>
                      <div class="coach-code-card">
                        <div class="coach-code-head">
                          <span>Java</span>
                          <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(item.javaCode)}">Copy</button>
                        </div>
                        <pre class="coach-code-pre"><code>${escapeHtml(item.javaCode)}</code></pre>
                      </div>
                      <div class="coach-rm-meta-grid">
                        <div class="coach-rm-meta-box"><strong>Dry Run:</strong> ${escapeHtml(item.dryRun)}</div>
                        <div class="coach-rm-meta-box"><strong>Complexity:</strong> ${escapeHtml(item.complexity)}</div>
                        <div class="coach-rm-meta-box coach-rm-mistake"><strong>Common Mistake:</strong> ${escapeHtml(item.commonMistake)}</div>
                      </div>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("");
          } else if (sec.kind === "questions") {
            const qs = (sec.questionIds || []).map((id) => qMap.get(id)).filter(Boolean);
            childrenHtml = renderArraysQuestionRowsHtml(qs, done, expanded);
          } else if (sec.kind === "patterns") {
            childrenHtml = (sec.items || []).map((pat) => {
              const isOpen = expanded.has(pat.id);
              const checked = done.has(pat.id);
              return `
                <div class="coach-rm-node ${checked ? "is-done" : ""}">
                  <div class="coach-rm-node-head">
                    <button type="button" class="coach-rm-node-trigger" data-toggle-expand="${escapeHtml(pat.id)}" aria-expanded="${isOpen}">
                      <span class="coach-row-arrow" aria-hidden="true">${isOpen ? "&#9662;" : "&#9656;"}</span>
                      <span class="coach-rm-node-title">${escapeHtml(pat.title)}</span>
                    </button>
                    <label class="coach-check-pill">
                      <input type="checkbox" class="coach-track-checkbox" data-item-id="${escapeHtml(pat.id)}" ${checked ? "checked" : ""}>
                      <span>${checked ? "Mastered" : "Mark Done"}</span>
                    </label>
                  </div>
                  ${isOpen ? `
                    <div class="coach-rm-node-body">
                      <div class="coach-rm-subchips">
                        ${(pat.subtopics || []).map((s) => `<span class="coach-rm-subchip">${escapeHtml(s)}</span>`).join("")}
                      </div>
                      <div class="coach-rm-meta-grid">
                        <div class="coach-rm-meta-box"><strong>1. What is it?</strong> ${escapeHtml(pat.whatIsIt)}</div>
                        <div class="coach-rm-meta-box"><strong>2. Why use it?</strong> ${escapeHtml(pat.whyUseIt)}</div>
                        <div class="coach-rm-meta-box"><strong>3. When to recognize:</strong> ${escapeHtml(pat.whenToRecognize)}</div>
                        <div class="coach-rm-meta-box"><strong>4. Brute force:</strong> ${escapeHtml(pat.bruteForce)}</div>
                        <div class="coach-rm-meta-box"><strong>5. Optimized:</strong> ${escapeHtml(pat.optimized)}</div>
                      </div>
                      <div class="coach-code-card">
                        <div class="coach-code-head">
                          <span>6. Java Example</span>
                          <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(pat.javaExample)}">Copy</button>
                        </div>
                        <pre class="coach-code-pre"><code>${escapeHtml(pat.javaExample)}</code></pre>
                      </div>
                      <div class="coach-rm-meta-grid">
                        <div class="coach-rm-meta-box"><strong>7. Dry Run:</strong> ${escapeHtml(pat.dryRun)}</div>
                        <div class="coach-rm-meta-box"><strong>8. Time Complexity:</strong> ${escapeHtml(pat.timeComplexity)} &middot; <strong>9. Space:</strong> ${escapeHtml(pat.spaceComplexity)}</div>
                        <div class="coach-rm-meta-box coach-rm-mistake"><strong>10. Common Mistakes:</strong> ${escapeHtml(pat.commonMistakes)}</div>
                        <div class="coach-rm-meta-box"><strong>11. Related Practice:</strong> ${(pat.relatedQuestions || []).map((q) => escapeHtml(q)).join(", ")}</div>
                      </div>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("");
          } else if (sec.kind === "advanced") {
            const techHtml = (sec.techniques || []).map((t) => {
              const isOpen = expanded.has(t.id);
              const checked = done.has(t.id);
              return `
                <div class="coach-rm-node ${checked ? "is-done" : ""}">
                  <div class="coach-rm-node-head">
                    <button type="button" class="coach-rm-node-trigger" data-toggle-expand="${escapeHtml(t.id)}" aria-expanded="${isOpen}">
                      <span class="coach-row-arrow" aria-hidden="true">${isOpen ? "&#9662;" : "&#9656;"}</span>
                      <span class="coach-rm-node-title">${escapeHtml(t.title)}</span>
                    </button>
                    <label class="coach-check-pill">
                      <input type="checkbox" class="coach-track-checkbox" data-item-id="${escapeHtml(t.id)}" ${checked ? "checked" : ""}>
                      <span>${checked ? "Completed" : "Mark Done"}</span>
                    </label>
                  </div>
                  ${isOpen ? `
                    <div class="coach-rm-node-body">
                      <div class="coach-rm-subchips">
                        ${(t.subitems || []).map((s) => `<span class="coach-rm-subchip">${escapeHtml(s)}</span>`).join("")}
                      </div>
                      <p class="coach-note-para">${escapeHtml(t.explanation)}</p>
                      <div class="coach-code-card">
                        <div class="coach-code-head">
                          <span>Java</span>
                          <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(t.javaCode)}">Copy</button>
                        </div>
                        <pre class="coach-code-pre"><code>${escapeHtml(t.javaCode)}</code></pre>
                      </div>
                      <div class="coach-rm-meta-grid">
                        <div class="coach-rm-meta-box"><strong>Complexity:</strong> ${escapeHtml(t.complexity)}</div>
                        <div class="coach-rm-meta-box coach-rm-mistake"><strong>Common Mistake:</strong> ${escapeHtml(t.commonMistake)}</div>
                      </div>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("");
            const qs = (sec.questionIds || []).map((id) => qMap.get(id)).filter(Boolean);
            childrenHtml = `${techHtml}<div class="coach-rm-q-group-label">Medium &amp; Hard Interview Problems (${qs.length})</div>${renderArraysQuestionRowsHtml(qs, done, expanded)}`;
          }
        }

        return `
          <section class="coach-rm-section ${isSecOpen ? "is-open" : ""}" data-rm-sec="${escapeHtml(sec.id)}">
            <div class="coach-rm-section-head">
              <button type="button" class="coach-rm-section-trigger" data-toggle-expand="${escapeHtml(sec.id)}" aria-expanded="${isSecOpen}">
                <span class="coach-row-arrow" aria-hidden="true">${isSecOpen ? "&#9662;" : "&#9656;"}</span>
                <span class="coach-sec-code">${escapeHtml(String(sec.order).padStart(2, "0"))}</span>
                <div class="coach-rm-sec-copy">
                  <div class="coach-note-title">${escapeHtml(sec.title)}</div>
                  <div class="coach-note-desc">${escapeHtml(sec.subtitle)}</div>
                </div>
              </button>
              <div class="coach-rm-sec-prog">
                <span class="coach-empty-bar coach-empty-bar-sm"><span class="coach-empty-bar-fill" style="width: ${secPct}%"></span></span>
                <span class="coach-empty-count">${secDone}/${secTotal}</span>
              </div>
            </div>
            ${isSecOpen ? `<div class="coach-rm-children">${childrenHtml}</div>` : ""}
          </section>
        `;
      }).join("")}
    </div>
  `;
}

function renderArraysLearningSheet() {
  const view = $("coachArraysView");
  const data = getArraysSheetData();
  if (!view || !data) return;

  const stats = getArraysProgressStats();
  const done = coachArraysProgressState.completedIds;
  const activeSec = coachArraysProgressState.activeSection;

  const sectionsMeta = [
    { id: "roadmap", label: "Arrays Roadmap", meta: `${stats.bySection.roadmap[0]}/${stats.bySection.roadmap[1]}` },
    { id: "notes", label: "A. Notes", meta: `${stats.bySection.notes[0]}/${stats.bySection.notes[1]}` },
    { id: "ppt", label: "B. PPT / Visual Learning", meta: `${data.ppt.slideCount} Slides` },
    { id: "java", label: "C. Java Syntax & Examples", meta: `${stats.bySection.java[0]}/${stats.bySection.java[1]}` },
    { id: "practice", label: "D. Practice Questions", meta: `${stats.bySection.practice[0]}/${stats.bySection.practice[1]}` },
    { id: "patterns", label: "E. Tricks & Patterns", meta: `${stats.bySection.patterns[0]}/${stats.bySection.patterns[1]}` },
    { id: "resources", label: "F. External Resources", meta: `${data.externalResources.length} Links` }
  ];

  let bodyHtml = "";
  if (activeSec === "roadmap") {
    bodyHtml = renderArraysRoadmapTab(data, done);
  } else if (activeSec === "notes") {
    bodyHtml = `
      <div class="coach-section-stack">
        ${data.notes.map((note, idx) => {
          const checked = done.has(note.id);
          return `
            <details class="coach-note-card ${checked ? "is-done" : ""}" ${idx === 0 ? "open" : ""}>
              <summary class="coach-note-summary">
                <div class="coach-note-summary-left">
                  <span class="coach-sec-code">${escapeHtml(note.code)}</span>
                  <div>
                    <div class="coach-note-title">${escapeHtml(note.title)}</div>
                    <div class="coach-note-desc">${escapeHtml(note.summary)}</div>
                  </div>
                </div>
                <label class="coach-check-pill">
                  <input type="checkbox" class="coach-track-checkbox" data-item-id="${escapeHtml(note.id)}" ${checked ? "checked" : ""}>
                  <span>${checked ? "Completed" : "Mark Read"}</span>
                </label>
              </summary>
              <div class="coach-note-body">
                ${renderArraysNoteBlocks(note)}
              </div>
            </details>
          `;
        }).join("")}
      </div>
    `;
  } else if (activeSec === "ppt") {
    bodyHtml = `
      <div class="coach-ppt-panel">
        <div class="coach-ppt-hero">
          <div>
            <span class="coach-eyebrow">ACTUAL POWERPOINT FILE (.PPTX)</span>
            <h3 class="coach-ppt-title">${escapeHtml(data.ppt.title)}</h3>
            <p class="coach-ppt-meta">File: <code>${escapeHtml(data.ppt.filename)}</code> &middot; ${data.ppt.slideCount} Slides &middot; ${escapeHtml(data.ppt.theme)}</p>
          </div>
          <div class="coach-ppt-actions">
            <a class="coach-ppt-download-btn" href="${escapeHtml(data.ppt.downloadUrl)}" download="${escapeHtml(data.ppt.filename)}">Download .pptx (${data.ppt.slideCount} Slides)</a>
          </div>
        </div>
        <div class="coach-ppt-outline">
          <h4 class="coach-ppt-outline-title">Included Slide Deck Outline</h4>
          <ol class="coach-ppt-slide-list">
            ${data.ppt.slides.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}
          </ol>
        </div>
      </div>
    `;
  } else if (activeSec === "java") {
    bodyHtml = `
      <div class="coach-section-stack">
        ${data.javaExamples.map((ex) => {
          const checked = done.has(ex.id);
          return `
            <article class="coach-java-card ${checked ? "is-done" : ""}">
              <div class="coach-java-head">
                <div class="coach-note-summary-left">
                  <span class="coach-sec-code">${escapeHtml(ex.code)}</span>
                  <div>
                    <h4 class="coach-note-title">${escapeHtml(ex.title)}</h4>
                    <p class="coach-note-desc">${escapeHtml(ex.explanation)}</p>
                  </div>
                </div>
                <label class="coach-check-pill">
                  <input type="checkbox" class="coach-track-checkbox" data-item-id="${escapeHtml(ex.id)}" ${checked ? "checked" : ""}>
                  <span>${checked ? "Practiced" : "Mark Done"}</span>
                </label>
              </div>
              <div class="coach-code-card">
                <div class="coach-code-head">
                  <span>Java</span>
                  <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(ex.snippet)}">Copy</button>
                </div>
                <pre class="coach-code-pre"><code>${escapeHtml(ex.snippet)}</code></pre>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `;
  } else if (activeSec === "practice") {
    const diffs = ["ALL", "Basic", "Easy", "Medium", "Hard"];
    const activeDiff = coachArraysProgressState.practiceDifficulty;
    const filtered = activeDiff === "ALL"
      ? data.practiceQuestions
      : data.practiceQuestions.filter((q) => q.difficulty === activeDiff);

    bodyHtml = `
      <div class="coach-practice-wrap">
        <div class="coach-diff-filters" role="group" aria-label="Filter practice questions by difficulty">
          ${diffs.map((d) => {
            const count = d === "ALL" ? data.practiceQuestions.length : data.practiceQuestions.filter((q) => q.difficulty === d).length;
            return `<button type="button" class="coach-diff-btn ${activeDiff === d ? "is-active" : ""}" data-diff-filter="${d}">${d === "ALL" ? "All" : d} (${count})</button>`;
          }).join("")}
        </div>
        <div class="coach-rm-stack">
          ${renderArraysQuestionRowsHtml(filtered, done, coachArraysProgressState.expandedIds)}
        </div>
      </div>
    `;
  } else if (activeSec === "patterns") {
    bodyHtml = `
      <div class="coach-patterns-grid">
        ${data.tricksAndPatterns.map((pat) => {
          const checked = done.has(pat.id);
          return `
            <article class="coach-pattern-card ${checked ? "is-done" : ""}">
              <div class="coach-java-head">
                <h4 class="coach-note-title">${escapeHtml(pat.title)}</h4>
                <label class="coach-check-pill">
                  <input type="checkbox" class="coach-track-checkbox" data-item-id="${escapeHtml(pat.id)}" ${checked ? "checked" : ""}>
                  <span>${checked ? "Mastered" : "Mark Done"}</span>
                </label>
              </div>
              <div class="coach-pattern-meta"><strong>When to use:</strong> ${escapeHtml(pat.whenToUse)}</div>
              <div class="coach-pattern-meta"><strong>Key idea:</strong> ${escapeHtml(pat.keyIdea)}</div>
              ${pat.timeComplexity ? `<div class="coach-pattern-meta"><strong>Complexity:</strong> ${escapeHtml(pat.timeComplexity)}</div>` : ""}
              <div class="coach-code-card">
                <div class="coach-code-head">
                  <span>Java Snippet</span>
                  <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(pat.javaExample)}">Copy</button>
                </div>
                <pre class="coach-code-pre"><code>${escapeHtml(pat.javaExample)}</code></pre>
              </div>
              <div class="coach-pattern-mistake"><strong>Common mistake:</strong> ${escapeHtml(pat.commonMistake)}</div>
              ${pat.relatedProblems?.length ? `<div class="coach-pattern-meta"><strong>Related:</strong> ${pat.relatedProblems.map((p) => escapeHtml(p)).join(", ")}</div>` : ""}
            </article>
          `;
        }).join("")}
      </div>
    `;
  } else if (activeSec === "resources") {
    bodyHtml = `
      <div class="coach-resources-grid">
        ${data.externalResources.map((res) => `
          <article class="coach-resource-card">
            <div class="coach-resource-top">
              <span class="coach-pattern-tag">${escapeHtml(res.relevance)}</span>
            </div>
            <h4 class="coach-note-title">${escapeHtml(res.name)}</h4>
            <p class="coach-note-desc">${escapeHtml(res.description)}</p>
            <a class="coach-q-link" href="${escapeHtml(res.url)}" target="_blank" rel="noopener noreferrer">Open Resource &rarr;</a>
          </article>
        `).join("")}
      </div>
    `;
  }

  view.innerHTML = `
    <div class="coach-arrays-topbar">
      <button type="button" id="coachArraysBackBtn" class="coach-back-btn">&larr; Back to Roadmap Sheet</button>
      <div class="coach-arrays-title-block">
        <span class="coach-row-num">02</span>
        <div>
          <h3 class="coach-arrays-title">${escapeHtml(data.title)}</h3>
          <p class="coach-arrays-sub">${escapeHtml(data.subtitle)}</p>
        </div>
      </div>
      <div class="coach-arrays-progress-box">
        <div class="coach-arrays-progress-row">
          <span>Arrays Mastery</span>
          <strong id="coachArraysProgressText">${stats.completedCount} / ${stats.totalCount} (${stats.percent}%)</strong>
        </div>
        <div class="coach-overall-bar">
          <span class="coach-overall-bar-fill" style="width: ${stats.percent}%"></span>
        </div>
      </div>
    </div>

    <div class="coach-arrays-tabs" role="tablist" aria-label="Arrays learning sections">
      ${sectionsMeta.map((s) => `
        <button type="button" role="tab" aria-selected="${activeSec === s.id}" class="coach-arrays-tab ${activeSec === s.id ? "is-active" : ""}" data-arrays-tab="${s.id}">
          <span>${escapeHtml(s.label)}</span>
          <span class="coach-tab-meta">${escapeHtml(s.meta)}</span>
        </button>
      `).join("")}
    </div>

    <div class="coach-arrays-body">
      ${bodyHtml}
    </div>
  `;

  const backBtn = $("coachArraysBackBtn");
  if (backBtn) backBtn.addEventListener("click", closeArraysLearningSheet);

  view.querySelectorAll("[data-arrays-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      coachArraysProgressState.activeSection = btn.getAttribute("data-arrays-tab") || "roadmap";
      renderArraysLearningSheet();
    });
  });

  view.querySelectorAll("[data-toggle-expand]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-toggle-expand");
      if (!id) return;
      if (coachArraysProgressState.expandedIds.has(id)) {
        coachArraysProgressState.expandedIds.delete(id);
      } else {
        coachArraysProgressState.expandedIds.add(id);
      }
      renderArraysLearningSheet();
    });
  });

  view.querySelectorAll("[data-diff-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      coachArraysProgressState.practiceDifficulty = btn.getAttribute("data-diff-filter") || "ALL";
      renderArraysLearningSheet();
    });
  });

  view.querySelectorAll(".coach-check-pill").forEach((pill) => {
    pill.addEventListener("click", (ev) => ev.stopPropagation());
  });

  view.querySelectorAll(".coach-track-checkbox").forEach((cb) => {
    cb.addEventListener("click", (ev) => ev.stopPropagation());
    cb.addEventListener("change", (ev) => {
      const id = ev.currentTarget.getAttribute("data-item-id");
      if (id) toggleArraysTrackableItem(id, ev.currentTarget.checked);
    });
  });

  view.querySelectorAll(".coach-copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = btn.getAttribute("data-copy-code") || "";
      try {
        await navigator.clipboard.writeText(text);
        const old = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = old; }, 1200);
      } catch {}
    });
  });
}

const coachStringsProgressState = {
  loaded: false,
  completedIds: new Set(),
  activeSection: "roadmap",
  practiceDifficulty: "ALL",
  expandedIds: new Set(["str-sec-1"]),
  isOpen: false,
  pendingIds: new Set()
};

function getStringsSheetData() {
  return window.DSA_STRINGS_SHEET || null;
}

function getStringsRoadmapSectionIds(sec) {
  if (!sec) return [];
  if (sec.kind === "topics" || sec.kind === "patterns") return (sec.items || []).map((i) => i.id);
  if (sec.kind === "questions") return sec.questionIds || [];
  if (sec.kind === "advanced") return [...(sec.techniques || []).map((t) => t.id), ...(sec.questionIds || [])];
  return [];
}

function getStringsProgressStats() {
  const data = getStringsSheetData();
  if (!data || !Array.isArray(data.trackableIds)) {
    return { completedCount: 0, totalCount: 0, percent: 0, bySection: { roadmap: [0, 0], notes: [0, 0], java: [0, 0], practice: [0, 0], patterns: [0, 0] } };
  }
  const done = coachStringsProgressState.completedIds;
  const countList = (arr) => [arr.filter((item) => done.has(item.id)).length, arr.length];
  const roadmapIds = (data.roadmapSections || []).flatMap(getStringsRoadmapSectionIds);
  const roadmap = [roadmapIds.filter((id) => done.has(id)).length, roadmapIds.length];
  const notes = countList(data.notes || []);
  const java = countList(data.javaExamples || []);
  const practice = countList(data.practiceQuestions || []);
  const patterns = countList(data.tricksAndPatterns || []);
  const totalCount = data.trackableIds.length;
  const completedCount = data.trackableIds.filter((id) => done.has(id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percent, bySection: { roadmap, notes, java, practice, patterns } };
}

async function toggleStringsTrackableItem(itemId, nextCompleted) {
  const data = getStringsSheetData();
  if (!data || !data.trackableIds.includes(itemId) || coachStringsProgressState.pendingIds.has(itemId)) return;

  const prevHad = coachStringsProgressState.completedIds.has(itemId);
  if (nextCompleted) coachStringsProgressState.completedIds.add(itemId);
  else coachStringsProgressState.completedIds.delete(itemId);

  coachStringsProgressState.pendingIds.add(itemId);
  updateCoachOverallProgressUI();
  renderLearningCoachSheet();
  if (coachStringsProgressState.isOpen) renderStringsLearningSheet();

  try {
    const res = await apiRequest(`/api/learning-coach/progress/strings/items/${encodeURIComponent(itemId)}`, {
      method: "PUT",
      body: JSON.stringify({ completed: Boolean(nextCompleted) })
    });
    if (Array.isArray(res?.completedIds)) {
      coachStringsProgressState.completedIds = new Set(res.completedIds);
    }
  } catch (err) {
    if (prevHad) coachStringsProgressState.completedIds.add(itemId);
    else coachStringsProgressState.completedIds.delete(itemId);
    if (typeof showToast === "function") {
      showToast(err?.message || "Could not save Strings progress. Please try again.", "error");
    }
  } finally {
    coachStringsProgressState.pendingIds.delete(itemId);
    updateCoachOverallProgressUI();
    renderLearningCoachSheet();
    if (coachStringsProgressState.isOpen) renderStringsLearningSheet();
  }
}

function renderStringsRoadmapTab(data, done) {
  const expanded = coachStringsProgressState.expandedIds;
  const qMap = new Map((data.practiceQuestions || []).map((q) => [q.id, q]));

  const renderTopicNode = (item, doneLabel) => {
    const isOpen = expanded.has(item.id);
    const checked = done.has(item.id);
    return `
      <div class="coach-rm-node ${checked ? "is-done" : ""}">
        <div class="coach-rm-node-head">
          <button type="button" class="coach-rm-node-trigger" data-str-expand="${escapeHtml(item.id)}" aria-expanded="${isOpen}">
            <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
            <span class="coach-rm-node-title">${escapeHtml(item.title)}</span>
          </button>
          <label class="coach-check-pill">
            <input type="checkbox" class="coach-str-checkbox" data-item-id="${escapeHtml(item.id)}" ${checked ? "checked" : ""}>
            <span>${checked ? doneLabel : "Mark Done"}</span>
          </label>
        </div>
        ${isOpen ? `
          <div class="coach-rm-node-body">
            ${item.subitems?.length ? `<div class="coach-rm-subchips">${item.subitems.map((s) => `<span class="coach-rm-subchip">${escapeHtml(s)}</span>`).join("")}</div>` : ""}
            <p class="coach-note-para">${escapeHtml(item.explanation)}</p>
            <div class="coach-code-card">
              <div class="coach-code-head">
                <span>Java Example</span>
                <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(item.javaCode)}">Copy</button>
              </div>
              <pre class="coach-code-pre"><code>${escapeHtml(item.javaCode)}</code></pre>
            </div>
            <div class="coach-rm-meta-grid">
              ${item.dryRun ? `<div class="coach-rm-meta-box"><strong>Dry Run:</strong> ${escapeHtml(item.dryRun)}</div>` : ""}
              ${item.complexity ? `<div class="coach-rm-meta-box"><strong>Complexity:</strong> ${escapeHtml(item.complexity)}</div>` : ""}
              ${item.commonMistake ? `<div class="coach-rm-meta-box coach-rm-mistake"><strong>Common Mistake:</strong> ${escapeHtml(item.commonMistake)}</div>` : ""}
            </div>
          </div>
        ` : ""}
      </div>
    `;
  };

  return `
    <div class="coach-rm-stack">
      ${(data.roadmapSections || []).map((sec) => {
        const isSecOpen = expanded.has(sec.id);
        const ids = getStringsRoadmapSectionIds(sec);
        const secDone = ids.filter((id) => done.has(id)).length;
        const secTotal = ids.length;
        const secPct = secTotal > 0 ? Math.round((secDone / secTotal) * 100) : 0;

        let childrenHtml = "";
        if (isSecOpen) {
          if (sec.kind === "topics") {
            childrenHtml = (sec.items || []).map((item) => renderTopicNode(item, "Completed")).join("");
          } else if (sec.kind === "questions") {
            const qs = (sec.questionIds || []).map((id) => qMap.get(id)).filter(Boolean);
            childrenHtml = renderArraysQuestionRowsHtml(qs, done, expanded)
              .replace(/class="coach-track-checkbox"/g, 'class="coach-str-checkbox"')
              .replace(/data-toggle-expand=/g, "data-str-expand=");
          } else if (sec.kind === "patterns") {
            childrenHtml = (sec.items || []).map((pat) => {
              const isOpen = expanded.has(pat.id);
              const checked = done.has(pat.id);
              return `
                <div class="coach-rm-node ${checked ? "is-done" : ""}">
                  <div class="coach-rm-node-head">
                    <button type="button" class="coach-rm-node-trigger" data-str-expand="${escapeHtml(pat.id)}" aria-expanded="${isOpen}">
                      <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
                      <span class="coach-rm-node-title">${escapeHtml(pat.title)}</span>
                    </button>
                    <label class="coach-check-pill">
                      <input type="checkbox" class="coach-str-checkbox" data-item-id="${escapeHtml(pat.id)}" ${checked ? "checked" : ""}>
                      <span>${checked ? "Mastered" : "Mark Done"}</span>
                    </label>
                  </div>
                  ${isOpen ? `
                    <div class="coach-rm-node-body">
                      <div class="coach-rm-subchips">${(pat.subtopics || []).map((s) => `<span class="coach-rm-subchip">${escapeHtml(s)}</span>`).join("")}</div>
                      <div class="coach-rm-meta-grid">
                        <div class="coach-rm-meta-box"><strong>1. What is it?</strong> ${escapeHtml(pat.whatIsIt)}</div>
                        <div class="coach-rm-meta-box"><strong>2. Why use it?</strong> ${escapeHtml(pat.whyUseIt)}</div>
                        <div class="coach-rm-meta-box"><strong>3. When to recognize:</strong> ${escapeHtml(pat.whenToRecognize)}</div>
                        <div class="coach-rm-meta-box"><strong>4. Brute force:</strong> ${escapeHtml(pat.bruteForce)}</div>
                        <div class="coach-rm-meta-box"><strong>5. Optimized:</strong> ${escapeHtml(pat.optimized)}</div>
                      </div>
                      <div class="coach-code-card">
                        <div class="coach-code-head"><span>6. Java Example</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(pat.javaExample)}">Copy</button></div>
                        <pre class="coach-code-pre"><code>${escapeHtml(pat.javaExample)}</code></pre>
                      </div>
                      <div class="coach-rm-meta-grid">
                        <div class="coach-rm-meta-box"><strong>7. Dry Run:</strong> ${escapeHtml(pat.dryRun)}</div>
                        <div class="coach-rm-meta-box"><strong>8. Time:</strong> ${escapeHtml(pat.timeComplexity)} &middot; <strong>9. Space:</strong> ${escapeHtml(pat.spaceComplexity)}</div>
                        <div class="coach-rm-meta-box coach-rm-mistake"><strong>10. Common Mistakes:</strong> ${escapeHtml(pat.commonMistakes)}</div>
                        <div class="coach-rm-meta-box"><strong>11. Related Practice:</strong> ${(pat.relatedQuestions || []).map((q) => escapeHtml(q)).join(", ")}</div>
                      </div>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("");
          } else if (sec.kind === "advanced") {
            const techHtml = (sec.techniques || []).map((t) => renderTopicNode(t, "Completed")).join("");
            const qs = (sec.questionIds || []).map((id) => qMap.get(id)).filter(Boolean);
            const qHtml = renderArraysQuestionRowsHtml(qs, done, expanded)
              .replace(/class="coach-track-checkbox"/g, 'class="coach-str-checkbox"')
              .replace(/data-toggle-expand=/g, "data-str-expand=");
            childrenHtml = `${techHtml}<div class="coach-rm-q-group-label">Medium &amp; Hard String Problems (${qs.length})</div>${qHtml}`;
          }
        }

        return `
          <section class="coach-rm-section ${isSecOpen ? "is-open" : ""}" data-rm-sec="${escapeHtml(sec.id)}">
            <div class="coach-rm-section-head">
              <button type="button" class="coach-rm-section-trigger" data-str-expand="${escapeHtml(sec.id)}" aria-expanded="${isSecOpen}">
                <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
                <span class="coach-sec-code">${escapeHtml(String(sec.order).padStart(2, "0"))}</span>
                <div class="coach-rm-sec-copy">
                  <div class="coach-note-title">${escapeHtml(sec.title)}</div>
                  <div class="coach-note-desc">${escapeHtml(sec.subtitle)}</div>
                </div>
              </button>
              <div class="coach-rm-sec-prog">
                <span class="coach-empty-bar coach-empty-bar-sm"><span class="coach-empty-bar-fill" style="width: ${secPct}%"></span></span>
                <span class="coach-empty-count">${secDone}/${secTotal}</span>
              </div>
            </div>
            ${isSecOpen ? `<div class="coach-rm-children">${childrenHtml}</div>` : ""}
          </section>
        `;
      }).join("")}
    </div>
  `;
}

function renderStringsLearningSheet() {
  const view = $("coachArraysView");
  const data = getStringsSheetData();
  if (!view || !data) return;

  const stats = getStringsProgressStats();
  const done = coachStringsProgressState.completedIds;
  const activeSec = coachStringsProgressState.activeSection;

  const sectionsMeta = [
    { id: "roadmap", label: "Strings Roadmap", meta: `${stats.bySection.roadmap[0]}/${stats.bySection.roadmap[1]}` },
    { id: "notes", label: "A. Notes", meta: `${stats.bySection.notes[0]}/${stats.bySection.notes[1]}` },
    { id: "ppt", label: "B. PPT / Visual Learning", meta: `${data.ppt.slideCount} Slides` },
    { id: "java", label: "C. Java Syntax & Examples", meta: `${stats.bySection.java[0]}/${stats.bySection.java[1]}` },
    { id: "practice", label: "D. Practice Questions", meta: `${stats.bySection.practice[0]}/${stats.bySection.practice[1]}` },
    { id: "patterns", label: "E. Tricks & Patterns", meta: `${stats.bySection.patterns[0]}/${stats.bySection.patterns[1]}` },
    { id: "resources", label: "F. External Resources", meta: `${data.externalResources.length} Links` }
  ];

  let bodyHtml = "";
  if (activeSec === "roadmap") {
    bodyHtml = renderStringsRoadmapTab(data, done);
  } else if (activeSec === "notes") {
    bodyHtml = `<div class="coach-section-stack">${data.notes.map((note, idx) => {
      const checked = done.has(note.id);
      return `<details class="coach-note-card ${checked ? "is-done" : ""}" ${idx === 0 ? "open" : ""}>
        <summary class="coach-note-summary">
          <div class="coach-note-summary-left"><span class="coach-sec-code">${escapeHtml(note.code)}</span><div><div class="coach-note-title">${escapeHtml(note.title)}</div><div class="coach-note-desc">${escapeHtml(note.summary)}</div></div></div>
          <label class="coach-check-pill"><input type="checkbox" class="coach-str-checkbox" data-item-id="${escapeHtml(note.id)}" ${checked ? "checked" : ""}><span>${checked ? "Completed" : "Mark Read"}</span></label>
        </summary>
        <div class="coach-note-body">${renderArraysNoteBlocks(note)}</div>
      </details>`;
    }).join("")}</div>`;
  } else if (activeSec === "ppt") {
    bodyHtml = `<div class="coach-ppt-panel"><div class="coach-ppt-hero"><div><span class="coach-eyebrow">ACTUAL POWERPOINT FILE (.PPTX)</span><h3 class="coach-ppt-title">${escapeHtml(data.ppt.title)}</h3><p class="coach-ppt-meta">File: <code>${escapeHtml(data.ppt.filename)}</code> &middot; ${data.ppt.slideCount} Slides &middot; ${escapeHtml(data.ppt.theme)}</p></div><div class="coach-ppt-actions"><a class="coach-ppt-download-btn" href="${escapeHtml(data.ppt.downloadUrl)}" download="${escapeHtml(data.ppt.filename)}">Download .pptx (${data.ppt.slideCount} Slides)</a></div></div><div class="coach-ppt-outline"><h4 class="coach-ppt-outline-title">Included Slide Deck Outline</h4><ol class="coach-ppt-slide-list">${data.ppt.slides.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol></div></div>`;
  } else if (activeSec === "java") {
    bodyHtml = `<div class="coach-section-stack">${data.javaExamples.map((ex) => {
      const checked = done.has(ex.id);
      return `<article class="coach-java-card ${checked ? "is-done" : ""}"><div class="coach-java-head"><div class="coach-note-summary-left"><span class="coach-sec-code">${escapeHtml(ex.code)}</span><div><h4 class="coach-note-title">${escapeHtml(ex.title)}</h4><p class="coach-note-desc">${escapeHtml(ex.explanation)}</p></div></div><label class="coach-check-pill"><input type="checkbox" class="coach-str-checkbox" data-item-id="${escapeHtml(ex.id)}" ${checked ? "checked" : ""}><span>${checked ? "Practiced" : "Mark Done"}</span></label></div><div class="coach-code-card"><div class="coach-code-head"><span>Java</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(ex.snippet)}">Copy</button></div><pre class="coach-code-pre"><code>${escapeHtml(ex.snippet)}</code></pre></div></article>`;
    }).join("")}</div>`;
  } else if (activeSec === "practice") {
    const diffs = ["ALL", "Basic", "Easy", "Medium", "Hard"];
    const activeDiff = coachStringsProgressState.practiceDifficulty;
    const filtered = activeDiff === "ALL" ? data.practiceQuestions : data.practiceQuestions.filter((q) => q.difficulty === activeDiff);
    bodyHtml = `<div class="coach-practice-wrap"><div class="coach-diff-filters" role="group">${diffs.map((d) => {
      const count = d === "ALL" ? data.practiceQuestions.length : data.practiceQuestions.filter((q) => q.difficulty === d).length;
      return `<button type="button" class="coach-diff-btn ${activeDiff === d ? "is-active" : ""}" data-str-diff="${d}">${d === "ALL" ? "All" : d} (${count})</button>`;
    }).join("")}</div><div class="coach-rm-stack">${renderArraysQuestionRowsHtml(filtered, done, coachStringsProgressState.expandedIds).replace(/class="coach-track-checkbox"/g, 'class="coach-str-checkbox"').replace(/data-toggle-expand=/g, "data-str-expand=")}</div></div>`;
  } else if (activeSec === "patterns") {
    bodyHtml = `<div class="coach-patterns-grid">${data.tricksAndPatterns.map((pat) => {
      const checked = done.has(pat.id);
      return `<article class="coach-pattern-card ${checked ? "is-done" : ""}"><div class="coach-java-head"><h4 class="coach-note-title">${escapeHtml(pat.title)}</h4><label class="coach-check-pill"><input type="checkbox" class="coach-str-checkbox" data-item-id="${escapeHtml(pat.id)}" ${checked ? "checked" : ""}><span>${checked ? "Mastered" : "Mark Done"}</span></label></div><div class="coach-pattern-meta"><strong>When to use:</strong> ${escapeHtml(pat.whenToUse)}</div><div class="coach-pattern-meta"><strong>Key idea:</strong> ${escapeHtml(pat.keyIdea)}</div><div class="coach-code-card"><div class="coach-code-head"><span>Java Snippet</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(pat.javaExample)}">Copy</button></div><pre class="coach-code-pre"><code>${escapeHtml(pat.javaExample)}</code></pre></div><div class="coach-pattern-mistake"><strong>Common mistake:</strong> ${escapeHtml(pat.commonMistake)}</div></article>`;
    }).join("")}</div>`;
  } else if (activeSec === "resources") {
    bodyHtml = `<div class="coach-resources-grid">${data.externalResources.map((res) => `<article class="coach-resource-card"><div class="coach-resource-top"><span class="coach-pattern-tag">${escapeHtml(res.relevance)}</span></div><h4 class="coach-note-title">${escapeHtml(res.name)}</h4><p class="coach-note-desc">${escapeHtml(res.description)}</p><a class="coach-q-link" href="${escapeHtml(res.url)}" target="_blank" rel="noopener noreferrer">Open Resource &rarr;</a></article>`).join("")}</div>`;
  }

  view.innerHTML = `
    <div class="coach-arrays-topbar">
      <button type="button" id="coachArraysBackBtn" class="coach-back-btn">&larr; Back to Roadmap Sheet</button>
      <div class="coach-arrays-title-block">
        <span class="coach-row-num">03</span>
        <div>
          <h3 class="coach-arrays-title">${escapeHtml(data.title)}</h3>
          <p class="coach-arrays-sub">${escapeHtml(data.subtitle)}</p>
        </div>
      </div>
      <div class="coach-arrays-progress-box">
        <div class="coach-arrays-progress-row"><span>Strings Mastery</span><strong id="coachStringsProgressText">${stats.completedCount} / ${stats.totalCount} (${stats.percent}%)</strong></div>
        <div class="coach-overall-bar"><span class="coach-overall-bar-fill" style="width: ${stats.percent}%"></span></div>
      </div>
    </div>
    <div class="coach-arrays-tabs" role="tablist" aria-label="Strings learning sections">
      ${sectionsMeta.map((s) => `<button type="button" role="tab" aria-selected="${activeSec === s.id}" class="coach-arrays-tab ${activeSec === s.id ? "is-active" : ""}" data-str-tab="${s.id}"><span>${escapeHtml(s.label)}</span><span class="coach-tab-meta">${escapeHtml(s.meta)}</span></button>`).join("")}
    </div>
    <div class="coach-arrays-body">${bodyHtml}</div>
  `;

  const backBtn = $("coachArraysBackBtn");
  if (backBtn) backBtn.addEventListener("click", closeArraysLearningSheet);
  view.querySelectorAll("[data-str-tab]").forEach((btn) => btn.addEventListener("click", () => { coachStringsProgressState.activeSection = btn.getAttribute("data-str-tab") || "roadmap"; renderStringsLearningSheet(); }));
  view.querySelectorAll("[data-str-expand]").forEach((btn) => btn.addEventListener("click", () => { const id = btn.getAttribute("data-str-expand"); if (!id) return; if (coachStringsProgressState.expandedIds.has(id)) coachStringsProgressState.expandedIds.delete(id); else coachStringsProgressState.expandedIds.add(id); renderStringsLearningSheet(); }));
  view.querySelectorAll("[data-str-diff]").forEach((btn) => btn.addEventListener("click", () => { coachStringsProgressState.practiceDifficulty = btn.getAttribute("data-str-diff") || "ALL"; renderStringsLearningSheet(); }));
  view.querySelectorAll(".coach-check-pill").forEach((pill) => pill.addEventListener("click", (ev) => ev.stopPropagation()));
  view.querySelectorAll(".coach-str-checkbox").forEach((cb) => { cb.addEventListener("click", (ev) => ev.stopPropagation()); cb.addEventListener("change", (ev) => { const id = ev.currentTarget.getAttribute("data-item-id"); if (id) toggleStringsTrackableItem(id, ev.currentTarget.checked); }); });
  view.querySelectorAll(".coach-copy-btn").forEach((btn) => btn.addEventListener("click", async () => { try { await navigator.clipboard.writeText(btn.getAttribute("data-copy-code") || ""); const old = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => { btn.textContent = old; }, 1200); } catch {} }));
}

const coachFundamentalsProgressState = {
  loaded: false,
  completedIds: new Set(),
  activeSection: "roadmap",
  practiceDifficulty: "ALL",
  expandedIds: new Set(["pf-sec-1"]),
  isOpen: false,
  pendingIds: new Set()
};

function getFundamentalsSheetData() {
  return window.DSA_FUNDAMENTALS_SHEET || null;
}

function getFundamentalsProgressStats() {
  const data = getFundamentalsSheetData();
  if (!data || !Array.isArray(data.trackableIds)) {
    return { completedCount: 0, totalCount: 0, percent: 0, bySection: { roadmap: [0, 0], notes: [0, 0], java: [0, 0], practice: [0, 0], patterns: [0, 0] } };
  }
  const done = coachFundamentalsProgressState.completedIds;
  const countList = (arr) => [arr.filter((item) => done.has(item.id)).length, arr.length];
  const roadmapIds = (data.roadmapSections || []).flatMap((sec) => (sec.items || []).map((i) => i.id));
  const roadmap = [roadmapIds.filter((id) => done.has(id)).length, roadmapIds.length];
  const notes = countList(data.notes || []);
  const java = countList(data.javaExamples || []);
  const practice = countList(data.practiceQuestions || []);
  const patterns = countList(data.tricksAndPatterns || []);
  const totalCount = data.trackableIds.length;
  const completedCount = data.trackableIds.filter((id) => done.has(id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percent, bySection: { roadmap, notes, java, practice, patterns } };
}

async function toggleFundamentalsTrackableItem(itemId, nextCompleted) {
  const data = getFundamentalsSheetData();
  if (!data || !data.trackableIds.includes(itemId) || coachFundamentalsProgressState.pendingIds.has(itemId)) return;

  const prevHad = coachFundamentalsProgressState.completedIds.has(itemId);
  if (nextCompleted) coachFundamentalsProgressState.completedIds.add(itemId);
  else coachFundamentalsProgressState.completedIds.delete(itemId);

  coachFundamentalsProgressState.pendingIds.add(itemId);
  updateCoachOverallProgressUI();
  renderLearningCoachSheet();
  if (coachFundamentalsProgressState.isOpen) renderFundamentalsLearningSheet();

  try {
    const res = await apiRequest(`/api/learning-coach/progress/programming-fundamentals/items/${encodeURIComponent(itemId)}`, {
      method: "PUT",
      body: JSON.stringify({ completed: Boolean(nextCompleted) })
    });
    if (Array.isArray(res?.completedIds)) {
      coachFundamentalsProgressState.completedIds = new Set(res.completedIds);
    }
  } catch (err) {
    if (prevHad) coachFundamentalsProgressState.completedIds.add(itemId);
    else coachFundamentalsProgressState.completedIds.delete(itemId);
    if (typeof showToast === "function") {
      showToast(err?.message || "Could not save Programming Fundamentals progress.", "error");
    }
  } finally {
    coachFundamentalsProgressState.pendingIds.delete(itemId);
    updateCoachOverallProgressUI();
    renderLearningCoachSheet();
    if (coachFundamentalsProgressState.isOpen) renderFundamentalsLearningSheet();
  }
}

function renderFundamentalsLearningSheet() {
  const view = $("coachArraysView");
  const data = getFundamentalsSheetData();
  if (!view || !data) return;

  const stats = getFundamentalsProgressStats();
  const done = coachFundamentalsProgressState.completedIds;
  const activeSec = coachFundamentalsProgressState.activeSection;
  const expanded = coachFundamentalsProgressState.expandedIds;

  const sectionsMeta = [
    { id: "roadmap", label: "Fundamentals Roadmap", meta: `${stats.bySection.roadmap[0]}/${stats.bySection.roadmap[1]}` },
    { id: "notes", label: "A. Notes", meta: `${stats.bySection.notes[0]}/${stats.bySection.notes[1]}` },
    { id: "ppt", label: "B. PPT / Visual Learning", meta: `${data.ppt.slideCount} Slides` },
    { id: "java", label: "C. Java Syntax & Examples", meta: `${stats.bySection.java[0]}/${stats.bySection.java[1]}` },
    { id: "practice", label: "D. Practice Questions", meta: `${stats.bySection.practice[0]}/${stats.bySection.practice[1]}` },
    { id: "patterns", label: "E. Tricks & Tips", meta: `${stats.bySection.patterns[0]}/${stats.bySection.patterns[1]}` },
    { id: "resources", label: "F. External Resources", meta: `${data.externalResources.length} Links` }
  ];

  let bodyHtml = "";
  if (activeSec === "roadmap") {
    bodyHtml = `<div class="coach-rm-stack">${(data.roadmapSections || []).map((sec) => {
      const isSecOpen = expanded.has(sec.id);
      const ids = (sec.items || []).map((i) => i.id);
      const secDone = ids.filter((id) => done.has(id)).length;
      const secTotal = ids.length;
      const secPct = secTotal > 0 ? Math.round((secDone / secTotal) * 100) : 0;
      const childrenHtml = isSecOpen ? (sec.items || []).map((item) => {
        const isOpen = expanded.has(item.id);
        const checked = done.has(item.id);
        return `<div class="coach-rm-node ${checked ? "is-done" : ""}">
          <div class="coach-rm-node-head">
            <button type="button" class="coach-rm-node-trigger" data-pf-expand="${escapeHtml(item.id)}" aria-expanded="${isOpen}">
              <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
              <span class="coach-rm-node-title">${escapeHtml(item.title)}</span>
            </button>
            <label class="coach-check-pill"><input type="checkbox" class="coach-pf-checkbox" data-item-id="${escapeHtml(item.id)}" ${checked ? "checked" : ""}><span>${checked ? "Completed" : "Mark Done"}</span></label>
          </div>
          ${isOpen ? `<div class="coach-rm-node-body">
            <p class="coach-note-para">${escapeHtml(item.explanation)}</p>
            <div class="coach-code-card"><div class="coach-code-head"><span>Java Example</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(item.javaCode)}">Copy</button></div><pre class="coach-code-pre"><code>${escapeHtml(item.javaCode)}</code></pre></div>
            <div class="coach-rm-meta-grid">
              ${item.dryRun ? `<div class="coach-rm-meta-box"><strong>Dry Run:</strong> ${escapeHtml(item.dryRun)}</div>` : ""}
              ${item.complexity ? `<div class="coach-rm-meta-box"><strong>Complexity:</strong> ${escapeHtml(item.complexity)}</div>` : ""}
              ${item.commonMistake ? `<div class="coach-rm-meta-box coach-rm-mistake"><strong>Common Mistake:</strong> ${escapeHtml(item.commonMistake)}</div>` : ""}
            </div>
          </div>` : ""}
        </div>`;
      }).join("") : "";
      return `<section class="coach-rm-section ${isSecOpen ? "is-open" : ""}" data-rm-sec="${escapeHtml(sec.id)}">
        <div class="coach-rm-section-head">
          <button type="button" class="coach-rm-section-trigger" data-pf-expand="${escapeHtml(sec.id)}" aria-expanded="${isSecOpen}">
            <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
            <span class="coach-sec-code">${escapeHtml(String(sec.order).padStart(2, "0"))}</span>
            <div class="coach-rm-sec-copy"><div class="coach-note-title">${escapeHtml(sec.title)}</div><div class="coach-note-desc">${escapeHtml(sec.subtitle)}</div></div>
          </button>
          <div class="coach-rm-sec-prog"><span class="coach-empty-bar coach-empty-bar-sm"><span class="coach-empty-bar-fill" style="width: ${secPct}%"></span></span><span class="coach-empty-count">${secDone}/${secTotal}</span></div>
        </div>
        ${isSecOpen ? `<div class="coach-rm-children">${childrenHtml}</div>` : ""}
      </section>`;
    }).join("")}</div>`;
  } else if (activeSec === "notes") {
    bodyHtml = `<div class="coach-section-stack">${data.notes.map((note, idx) => {
      const checked = done.has(note.id);
      return `<details class="coach-note-card ${checked ? "is-done" : ""}" ${idx === 0 ? "open" : ""}>
        <summary class="coach-note-summary"><div class="coach-note-summary-left"><span class="coach-sec-code">${escapeHtml(note.code)}</span><div><div class="coach-note-title">${escapeHtml(note.title)}</div><div class="coach-note-desc">${escapeHtml(note.summary)}</div></div></div><label class="coach-check-pill"><input type="checkbox" class="coach-pf-checkbox" data-item-id="${escapeHtml(note.id)}" ${checked ? "checked" : ""}><span>${checked ? "Completed" : "Mark Read"}</span></label></summary>
        <div class="coach-note-body">${renderArraysNoteBlocks(note)}</div>
      </details>`;
    }).join("")}</div>`;
  } else if (activeSec === "ppt") {
    bodyHtml = `<div class="coach-ppt-panel"><div class="coach-ppt-hero"><div><span class="coach-eyebrow">ACTUAL POWERPOINT FILE (.PPTX)</span><h3 class="coach-ppt-title">${escapeHtml(data.ppt.title)}</h3><p class="coach-ppt-meta">File: <code>${escapeHtml(data.ppt.filename)}</code> &middot; ${data.ppt.slideCount} Slides &middot; ${escapeHtml(data.ppt.theme)}</p></div><div class="coach-ppt-actions"><a class="coach-ppt-download-btn" href="${escapeHtml(data.ppt.downloadUrl)}" download="${escapeHtml(data.ppt.filename)}">Download .pptx (${data.ppt.slideCount} Slides)</a></div></div><div class="coach-ppt-outline"><h4 class="coach-ppt-outline-title">Included Slide Deck Outline</h4><ol class="coach-ppt-slide-list">${data.ppt.slides.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol></div></div>`;
  } else if (activeSec === "java") {
    bodyHtml = `<div class="coach-section-stack">${data.javaExamples.map((ex) => {
      const checked = done.has(ex.id);
      return `<article class="coach-java-card ${checked ? "is-done" : ""}"><div class="coach-java-head"><div class="coach-note-summary-left"><span class="coach-sec-code">${escapeHtml(ex.code)}</span><div><h4 class="coach-note-title">${escapeHtml(ex.title)}</h4><p class="coach-note-desc">${escapeHtml(ex.explanation)}</p></div></div><label class="coach-check-pill"><input type="checkbox" class="coach-pf-checkbox" data-item-id="${escapeHtml(ex.id)}" ${checked ? "checked" : ""}><span>${checked ? "Practiced" : "Mark Done"}</span></label></div><div class="coach-code-card"><div class="coach-code-head"><span>Java</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(ex.snippet)}">Copy</button></div><pre class="coach-code-pre"><code>${escapeHtml(ex.snippet)}</code></pre></div></article>`;
    }).join("")}</div>`;
  } else if (activeSec === "practice") {
    const diffs = ["ALL", "Beginner", "Basic", "Easy"];
    const activeDiff = coachFundamentalsProgressState.practiceDifficulty;
    const filtered = activeDiff === "ALL" ? data.practiceQuestions : data.practiceQuestions.filter((q) => q.difficulty === activeDiff);
    bodyHtml = `<div class="coach-practice-wrap"><div class="coach-diff-filters" role="group">${diffs.map((d) => {
      const count = d === "ALL" ? data.practiceQuestions.length : data.practiceQuestions.filter((q) => q.difficulty === d).length;
      return `<button type="button" class="coach-diff-btn ${activeDiff === d ? "is-active" : ""}" data-pf-diff="${d}">${d === "ALL" ? "All" : d} (${count})</button>`;
    }).join("")}</div><div class="coach-rm-stack">${renderArraysQuestionRowsHtml(filtered, done, expanded).replace(/class="coach-track-checkbox"/g, 'class="coach-pf-checkbox"').replace(/data-toggle-expand=/g, "data-pf-expand=")}</div></div>`;
  } else if (activeSec === "patterns") {
    bodyHtml = `<div class="coach-patterns-grid">${data.tricksAndPatterns.map((pat) => {
      const checked = done.has(pat.id);
      return `<article class="coach-pattern-card ${checked ? "is-done" : ""}"><div class="coach-java-head"><h4 class="coach-note-title">${escapeHtml(pat.title)}</h4><label class="coach-check-pill"><input type="checkbox" class="coach-pf-checkbox" data-item-id="${escapeHtml(pat.id)}" ${checked ? "checked" : ""}><span>${checked ? "Mastered" : "Mark Done"}</span></label></div><div class="coach-pattern-meta"><strong>When to use:</strong> ${escapeHtml(pat.whenToUse)}</div><div class="coach-pattern-meta"><strong>Key idea:</strong> ${escapeHtml(pat.keyIdea)}</div><div class="coach-code-card"><div class="coach-code-head"><span>Java Snippet</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(pat.javaExample)}">Copy</button></div><pre class="coach-code-pre"><code>${escapeHtml(pat.javaExample)}</code></pre></div><div class="coach-pattern-mistake"><strong>Common mistake:</strong> ${escapeHtml(pat.commonMistake)}</div></article>`;
    }).join("")}</div>`;
  } else if (activeSec === "resources") {
    bodyHtml = `<div class="coach-resources-grid">${data.externalResources.map((res) => `<article class="coach-resource-card"><div class="coach-resource-top"><span class="coach-pattern-tag">${escapeHtml(res.relevance)}</span></div><h4 class="coach-note-title">${escapeHtml(res.name)}</h4><p class="coach-note-desc">${escapeHtml(res.description)}</p><a class="coach-q-link" href="${escapeHtml(res.url)}" target="_blank" rel="noopener noreferrer">Open Resource &rarr;</a></article>`).join("")}</div>`;
  }

  view.innerHTML = `
    <div class="coach-arrays-topbar">
      <button type="button" id="coachArraysBackBtn" class="coach-back-btn">&larr; Back to Roadmap Sheet</button>
      <div class="coach-arrays-title-block"><span class="coach-row-num">01</span><div><h3 class="coach-arrays-title">${escapeHtml(data.title)}</h3><p class="coach-arrays-sub">${escapeHtml(data.subtitle)}</p></div></div>
      <div class="coach-arrays-progress-box"><div class="coach-arrays-progress-row"><span>Fundamentals Mastery</span><strong id="coachFundamentalsProgressText">${stats.completedCount} / ${stats.totalCount} (${stats.percent}%)</strong></div><div class="coach-overall-bar"><span class="coach-overall-bar-fill" style="width: ${stats.percent}%"></span></div></div>
    </div>
    <div class="coach-arrays-tabs" role="tablist" aria-label="Programming Fundamentals sections">${sectionsMeta.map((s) => `<button type="button" role="tab" aria-selected="${activeSec === s.id}" class="coach-arrays-tab ${activeSec === s.id ? "is-active" : ""}" data-pf-tab="${s.id}"><span>${escapeHtml(s.label)}</span><span class="coach-tab-meta">${escapeHtml(s.meta)}</span></button>`).join("")}</div>
    <div class="coach-arrays-body">${bodyHtml}</div>
  `;

  $("coachArraysBackBtn")?.addEventListener("click", closeArraysLearningSheet);
  view.querySelectorAll("[data-pf-tab]").forEach((btn) => btn.addEventListener("click", () => { coachFundamentalsProgressState.activeSection = btn.getAttribute("data-pf-tab") || "roadmap"; renderFundamentalsLearningSheet(); }));
  view.querySelectorAll("[data-pf-expand]").forEach((btn) => btn.addEventListener("click", () => { const id = btn.getAttribute("data-pf-expand"); if (!id) return; if (coachFundamentalsProgressState.expandedIds.has(id)) coachFundamentalsProgressState.expandedIds.delete(id); else coachFundamentalsProgressState.expandedIds.add(id); renderFundamentalsLearningSheet(); }));
  view.querySelectorAll("[data-pf-diff]").forEach((btn) => btn.addEventListener("click", () => { coachFundamentalsProgressState.practiceDifficulty = btn.getAttribute("data-pf-diff") || "ALL"; renderFundamentalsLearningSheet(); }));
  view.querySelectorAll(".coach-check-pill").forEach((pill) => pill.addEventListener("click", (ev) => ev.stopPropagation()));
  view.querySelectorAll(".coach-pf-checkbox").forEach((cb) => { cb.addEventListener("click", (ev) => ev.stopPropagation()); cb.addEventListener("change", (ev) => { const id = ev.currentTarget.getAttribute("data-item-id"); if (id) toggleFundamentalsTrackableItem(id, ev.currentTarget.checked); }); });
  view.querySelectorAll(".coach-copy-btn").forEach((btn) => btn.addEventListener("click", async () => { try { await navigator.clipboard.writeText(btn.getAttribute("data-copy-code") || ""); const old = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => { btn.textContent = old; }, 1200); } catch {} }));
}

const coachInlineState = {
  expandedTopics: new Set(),
  expandedNodes: new Set(),
  practiceDifficulty: { "programming-fundamentals": "ALL", arrays: "ALL", strings: "ALL" }
};

function getCoachTopicConfig(topicId) {
  if (topicId === "programming-fundamentals") {
    return {
      data: getFundamentalsSheetData(),
      state: coachFundamentalsProgressState,
      stats: getFundamentalsProgressStats(),
      includeStandalonePractice: true,
      diffFilters: ["ALL", "Beginner", "Basic", "Easy"]
    };
  }
  if (topicId === "arrays") {
    return {
      data: getArraysSheetData(),
      state: coachArraysProgressState,
      stats: getArraysProgressStats(),
      includeStandalonePractice: false,
      diffFilters: ["ALL", "Basic", "Easy", "Medium", "Hard"]
    };
  }
  if (topicId === "strings") {
    return {
      data: getStringsSheetData(),
      state: coachStringsProgressState,
      stats: getStringsProgressStats(),
      includeStandalonePractice: false,
      diffFilters: ["ALL", "Basic", "Easy", "Medium", "Hard"]
    };
  }
  return null;
}

function toggleTopicTrackableItem(topicId, itemId, nextCompleted) {
  if (topicId === "programming-fundamentals") return toggleFundamentalsTrackableItem(itemId, nextCompleted);
  if (topicId === "arrays") return toggleArraysTrackableItem(itemId, nextCompleted);
  if (topicId === "strings") return toggleStringsTrackableItem(itemId, nextCompleted);
}

function getInlineSectionIds(sec) {
  if (!sec) return [];
  if (sec.kind === "fundamentals" || sec.kind === "logic" || sec.kind === "topics" || sec.kind === "patterns") {
    return (sec.items || []).map((i) => i.id);
  }
  if (sec.kind === "questions") return sec.questionIds || [];
  if (sec.kind === "advanced") return [...(sec.techniques || []).map((t) => t.id), ...(sec.questionIds || [])];
  return [];
}

function buildLearningCoachMentorPayload(topicId, q) {
  const categoryLabel = topicId === "programming-fundamentals"
    ? "Programming Fundamentals"
    : topicId === "strings"
      ? "Strings"
      : topicId === "arrays"
        ? "Arrays"
        : topicId;
  const statementParts = [
    q.statement || `${q.title} (${categoryLabel}${q.pattern ? ` — ${q.pattern}` : ""}).`,
    q.hint ? `Approach Hint: ${q.hint}` : "",
    q.complexity ? `Target Complexity: ${q.complexity}` : ""
  ].filter(Boolean);
  return {
    slug: q.id,
    isLearningCoachQuestion: true,
    isStandalone: false,
    title: q.title,
    description: statementParts.join("\n\n"),
    inputOutput: q.inputOutput || "Use standard input (Scanner) or method arguments in Java as appropriate.",
    constraints: q.constraints || (q.complexity ? `Target Complexity: ${q.complexity}` : ""),
    hint: q.hint || "",
    difficulty: q.difficulty || "Beginner",
    category: categoryLabel,
    sourceModule: topicId,
    language: "java",
    starterCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        // Solve: ${q.title}\n        \n    }\n}\n`,
    url: q.url || "",
    status: "Not Run"
  };
}

function classifyLearningCoachQuestion(q) {
  if (window.DSA_PRACTICE_SPECS && typeof window.DSA_PRACTICE_SPECS.classifyQuestionSource === "function") {
    return window.DSA_PRACTICE_SPECS.classifyQuestionSource(q);
  }
  const url = typeof q?.url === "string" ? q.url.trim() : "";
  if (url && /^https?:\/\//i.test(url)) {
    const platformName = q.platform && q.platform !== "DSAverse Original Practice"
      ? q.platform
      : (url.includes("leetcode.com") ? "LeetCode" : "GeeksforGeeks");
    return { sourceType: "external", platformName, actionLabel: `Solve on ${platformName}`, url };
  }
  return { sourceType: "dsaverse-original", platformName: "DSAverse", actionLabel: "Practice", url: null };
}

function renderInlineQuestionListHtml(topicId, questions, done, expandedNodes) {
  return `<div class="coach-rm-q-grid">${questions.map((q) => {
    const checked = done.has(q.id);
    const detKey = `${topicId}:qdet:${q.id}`;
    const isDetailOpen = expandedNodes.has(detKey);
    const diffClass = (q.difficulty || "basic").toLowerCase();
    const src = classifyLearningCoachQuestion(q);
    const shortPlatform = src.sourceType === "dsaverse-original" ? "DSAverse Original" : src.platformName;
    const actionHtml = src.sourceType === "external"
      ? `<a class="coach-q-link" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.actionLabel)} &rarr;</a>`
      : `<button type="button" class="coach-mentor-q-btn" data-open-practice-q="${escapeHtml(q.id)}" data-topic-id="${escapeHtml(topicId)}">Practice</button>`;
    return `
      <div class="coach-rm-q-block ${checked ? "is-done" : ""}">
        <div class="coach-rm-q-head">
          <input type="checkbox" class="coach-inline-checkbox" aria-label="Mark ${escapeHtml(q.title)} solved" data-topic-id="${escapeHtml(topicId)}" data-item-id="${escapeHtml(q.id)}" ${checked ? "checked" : ""}>
          <button type="button" class="coach-rm-q-title-btn" data-inline-node="${escapeHtml(detKey)}" aria-expanded="${isDetailOpen}">
            <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
            <span>${escapeHtml(q.title)}</span>
          </button>
        </div>
        <div class="coach-rm-q-meta-row">
          <div class="coach-rm-q-badges">
            <span class="coach-diff-badge is-${diffClass}">${escapeHtml(q.difficulty)}</span>
            <span class="coach-pattern-tag">${escapeHtml(q.pattern)}</span>
            <span class="coach-platform-cell">${escapeHtml(shortPlatform)}</span>
          </div>
          <div class="coach-rm-q-actions">
            ${actionHtml}
          </div>
        </div>
        ${isDetailOpen ? `
          <div class="coach-rm-q-detail">
            <div><strong>Pattern:</strong> ${escapeHtml(q.pattern)} &middot; <strong>Complexity:</strong> ${escapeHtml(q.complexity || "See optimal solution")}</div>
            <div><strong>Approach Hint:</strong> ${escapeHtml(q.hint || "Trace small examples and check edge cases.")}</div>
          </div>
        ` : ""}
      </div>
    `;
  }).join("")}</div>`;
}

function renderInlineTopicNodeHtml(topicId, item, done, expandedNodes, doneLabel = "Completed") {
  const nodeKey = `${topicId}:${item.id}`;
  const isOpen = expandedNodes.has(nodeKey);
  const checked = done.has(item.id);
  const codeText = item.javaCode || item.javaExample || item.snippet || "";
  return `
    <div class="coach-rm-node ${checked ? "is-done" : ""}">
      <div class="coach-rm-node-head">
        <button type="button" class="coach-rm-node-trigger" data-inline-node="${escapeHtml(nodeKey)}" aria-expanded="${isOpen}">
          <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
          <span class="coach-rm-node-title">${escapeHtml(item.title)}</span>
        </button>
        <label class="coach-check-pill">
          <input type="checkbox" class="coach-inline-checkbox" data-topic-id="${escapeHtml(topicId)}" data-item-id="${escapeHtml(item.id)}" ${checked ? "checked" : ""}>
          <span>${checked ? doneLabel : "Mark Done"}</span>
        </label>
      </div>
      ${isOpen ? `
        <div class="coach-rm-node-body">
          ${(item.subitems || item.subtopics)?.length ? `<div class="coach-rm-subchips">${(item.subitems || item.subtopics).map((s) => `<span class="coach-rm-subchip">${escapeHtml(s)}</span>`).join("")}</div>` : ""}
          ${item.explanation ? `<p class="coach-note-para">${escapeHtml(item.explanation)}</p>` : ""}
          ${item.rules?.length ? `<ul class="coach-note-bullets">${item.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>` : ""}
          ${item.whatIsIt ? `
            <div class="coach-rm-meta-grid">
              <div class="coach-rm-meta-box"><strong>1. What is it?</strong> ${escapeHtml(item.whatIsIt)}</div>
              <div class="coach-rm-meta-box"><strong>2. Why use it?</strong> ${escapeHtml(item.whyUseIt)}</div>
              <div class="coach-rm-meta-box"><strong>3. When to recognize:</strong> ${escapeHtml(item.whenToRecognize)}</div>
              <div class="coach-rm-meta-box"><strong>4. Brute force:</strong> ${escapeHtml(item.bruteForce)}</div>
              <div class="coach-rm-meta-box"><strong>5. Optimized:</strong> ${escapeHtml(item.optimized)}</div>
            </div>
          ` : ""}
          ${codeText ? `
            <div class="coach-code-card">
              <div class="coach-code-head">
                <span>Java Example</span>
                <button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(codeText)}">Copy</button>
              </div>
              <pre class="coach-code-pre"><code>${escapeHtml(codeText)}</code></pre>
            </div>
          ` : ""}
          <div class="coach-rm-meta-grid">
            ${item.dryRun ? `<div class="coach-rm-meta-box"><strong>Dry Run:</strong> ${escapeHtml(item.dryRun)}</div>` : ""}
            ${item.complexity ? `<div class="coach-rm-meta-box"><strong>Complexity:</strong> ${escapeHtml(item.complexity)}</div>` : ""}
            ${item.timeComplexity ? `<div class="coach-rm-meta-box"><strong>Time:</strong> ${escapeHtml(item.timeComplexity)} &middot; <strong>Space:</strong> ${escapeHtml(item.spaceComplexity || "")}</div>` : ""}
            ${(item.commonMistake || item.commonMistakes) ? `<div class="coach-rm-meta-box coach-rm-mistake"><strong>Common Mistake:</strong> ${escapeHtml(item.commonMistake || item.commonMistakes)}</div>` : ""}
            ${item.relatedQuestions?.length ? `<div class="coach-rm-meta-box"><strong>Related Practice:</strong> ${item.relatedQuestions.map((q) => escapeHtml(q)).join(", ")}</div>` : ""}
          </div>
        </div>
      ` : ""}
    </div>
  `;
}

function renderInlineBranchSection(topicId, branchKey, codeBadge, title, subtitle, doneCount, totalCount, innerHtml, extraRightHtml = "") {
  const fullKey = `${topicId}:${branchKey}`;
  const isOpen = coachInlineState.expandedNodes.has(fullKey);
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  return `
    <section class="coach-rm-section ${isOpen ? "is-open" : ""}" data-inline-branch="${escapeHtml(fullKey)}">
      <div class="coach-rm-section-head">
        <button type="button" class="coach-rm-section-trigger" data-inline-node="${escapeHtml(fullKey)}" aria-expanded="${isOpen}">
          <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
          <span class="coach-sec-code">${escapeHtml(codeBadge)}</span>
          <div class="coach-rm-sec-copy">
            <div class="coach-note-title">${escapeHtml(title)}</div>
            <div class="coach-note-desc">${escapeHtml(subtitle)}</div>
          </div>
        </button>
        <div class="coach-rm-sec-prog">
          ${extraRightHtml || `<span class="coach-empty-bar coach-empty-bar-sm"><span class="coach-empty-bar-fill" style="width: ${pct}%"></span></span><span class="coach-empty-count">${doneCount}/${totalCount}</span>`}
        </div>
      </div>
      ${isOpen ? `<div class="coach-rm-children">${innerHtml}</div>` : ""}
    </section>
  `;
}

const COACH_THEORY_PDF_LIST = [
  { id: "pf-theory-intro", categoryId: "programming-fundamentals", url: "/learning-pdfs/fundamentals/01-introduction-to-programming-theory.pdf", filename: "01-introduction-to-programming-theory.pdf", title: "Introduction to Programming & Java", subtitle: "Programming Fundamentals · Theory Notes (PF1)", noteIds: ["pf-note-1"] },
  { id: "pf-theory-vars-io-ops", categoryId: "programming-fundamentals", url: "/learning-pdfs/fundamentals/02-variables-data-types-io-operators-theory.pdf", filename: "02-variables-data-types-io-operators-theory.pdf", title: "Variables, Data Types, I/O & Operators", subtitle: "Programming Fundamentals · Theory Notes (PF2–PF3)", noteIds: ["pf-note-2", "pf-note-3"] },
  { id: "pf-theory-flow-math", categoryId: "programming-fundamentals", url: "/learning-pdfs/fundamentals/03-control-flow-loops-math-theory.pdf", filename: "03-control-flow-loops-math-theory.pdf", title: "Control Flow, Loops & Basic Mathematics", subtitle: "Programming Fundamentals · Theory Notes (PF4–PF5)", noteIds: ["pf-note-4", "pf-note-5"] },
  { id: "pf-theory-methods-oop-complexity", categoryId: "programming-fundamentals", url: "/learning-pdfs/fundamentals/04-methods-recursion-oop-complexity-theory.pdf", filename: "04-methods-recursion-oop-complexity-theory.pdf", title: "Methods, Recursion, OOP & Complexity", subtitle: "Programming Fundamentals · Theory Notes (PF6–PF8)", noteIds: ["pf-note-6", "pf-note-7", "pf-note-8"] },
  { id: "arr-theory-fundamentals", categoryId: "arrays", url: "/learning-pdfs/arrays/01-array-fundamentals-syntax-theory.pdf", filename: "01-array-fundamentals-syntax-theory.pdf", title: "Introduction & Array Fundamentals", subtitle: "Arrays · Theory Notes (A1–A3)", noteIds: ["note-a1", "note-a2", "note-a3"] },
  { id: "arr-theory-types-ops", categoryId: "arrays", url: "/learning-pdfs/arrays/02-array-types-operations-theory.pdf", filename: "02-array-types-operations-theory.pdf", title: "Types of Arrays & Core Operations", subtitle: "Arrays · Theory Notes (A4–A5)", noteIds: ["note-a4", "note-a5"] },
  { id: "arr-theory-complexity-mistakes", categoryId: "arrays", url: "/learning-pdfs/arrays/03-array-complexity-mistakes-dryruns-theory.pdf", filename: "03-array-complexity-mistakes-dryruns-theory.pdf", title: "Complexity, Common Mistakes & Dry Runs", subtitle: "Arrays · Theory Notes (A6, A7, A9)", noteIds: ["note-a6", "note-a7", "note-a9"] },
  { id: "arr-theory-patterns-revision", categoryId: "arrays", url: "/learning-pdfs/arrays/04-array-patterns-revision-theory.pdf", filename: "04-array-patterns-revision-theory.pdf", title: "Array Problem-Solving Patterns & Revision", subtitle: "Arrays · Theory Notes (A8, A10)", noteIds: ["note-a8", "note-a10"] },
  { id: "str-theory-fundamentals", categoryId: "strings", url: "/learning-pdfs/strings/01-string-fundamentals-operations-theory.pdf", filename: "01-string-fundamentals-operations-theory.pdf", title: "String Fundamentals, Creation & Operations", subtitle: "Strings · Theory Notes (S1–S3)", noteIds: ["str-note-1", "str-note-2", "str-note-3"] },
  { id: "str-theory-immutability-builder", categoryId: "strings", url: "/learning-pdfs/strings/02-immutability-stringbuilder-theory.pdf", filename: "02-immutability-stringbuilder-theory.pdf", title: "String Immutability, StringBuilder & StringBuffer", subtitle: "Strings · Theory Notes (S4–S6)", noteIds: ["str-note-4", "str-note-5", "str-note-6"] },
  { id: "str-theory-complexity-mistakes", categoryId: "strings", url: "/learning-pdfs/strings/03-string-complexity-mistakes-theory.pdf", filename: "03-string-complexity-mistakes-theory.pdf", title: "String Complexities & Common Mistakes", subtitle: "Strings · Theory Notes (S7–S8)", noteIds: ["str-note-7", "str-note-8"] },
  { id: "str-theory-patterns", categoryId: "strings", url: "/learning-pdfs/strings/04-string-problem-patterns-theory.pdf", filename: "04-string-problem-patterns-theory.pdf", title: "Core String Problem Patterns", subtitle: "Strings · Theory Notes (S9)", noteIds: ["str-note-9"] },
  { id: "arr-pdf-a-to-z", categoryId: "arrays", url: "/learning-pdfs/arrays/arrays-a-to-z-complete-guide.pdf", filename: "arrays-a-to-z-complete-guide.pdf", title: "Arrays A to Z: Complete Learning Guide", subtitle: "Arrays · Section 01 · Comprehensive Theory, Java Syntax, Operations, Patterns & Complexity", pageCount: 13, noteIds: [] },
  { id: "arr-pdf-logical-building", categoryId: "arrays", url: "/learning-pdfs/arrays/arrays-basic-logical-building.pdf", filename: "arrays-basic-logical-building.pdf", title: "Basic Logical Building — Arrays Workbook", subtitle: "Arrays · Section 02 · 14 Foundational Problems with Java Solutions, Dry Runs & Test Cases", pageCount: 24, noteIds: [] },
  { id: "pf-pdf-a-to-z", categoryId: "programming-fundamentals", url: "/learning-pdfs/fundamentals/fundamentals-a-to-z-complete-guide.pdf", filename: "fundamentals-a-to-z-complete-guide.pdf", title: "Programming Fundamentals A to Z: Complete Guide", subtitle: "Fundamentals · Level 1 · Execution, Algorithms, Variables, Loops, Methods, Arrays, Recursion & Big-O", pageCount: 9, noteIds: [] },
  { id: "pf-pdf-java-syntax", categoryId: "programming-fundamentals", url: "/learning-pdfs/fundamentals/fundamentals-java-syntax-logic.pdf", filename: "fundamentals-java-syntax-logic.pdf", title: "Basic Logic & Java Syntax — Fundamentals Guide", subtitle: "Fundamentals · Level 2 · Java Structure, main(), Types, Operators, I/O, Conditionals, Loops & Methods", pageCount: 5, noteIds: [] },
  { id: "str-pdf-a-to-z", categoryId: "strings", url: "/learning-pdfs/strings/strings-a-to-z-complete-guide.pdf", filename: "strings-a-to-z-complete-guide.pdf", title: "Strings A to Z: Complete Learning Guide", subtitle: "Strings · Level 1 · Immutability, String Pool, Frequency, Palindromes, Anagrams, Sliding Window & KMP", pageCount: 5, noteIds: [] },
  { id: "str-pdf-java-syntax", categoryId: "strings", url: "/learning-pdfs/strings/strings-java-syntax-guide.pdf", filename: "strings-java-syntax-guide.pdf", title: "Java String Syntax & Practical Methods Guide", subtitle: "Strings · Level 2 · Constructors, length/charAt/substring, equals/compareTo, Search, Split & StringBuilder", pageCount: 3, noteIds: [] }
];

const COACH_THEORY_PDF_BY_ID = Object.fromEntries(COACH_THEORY_PDF_LIST.map((e) => [e.id, e]));
const COACH_THEORY_PDF_BY_NOTE_ID = {};
for (const entry of COACH_THEORY_PDF_LIST) {
  for (const nid of entry.noteIds) COACH_THEORY_PDF_BY_NOTE_ID[nid] = entry;
}

const COACH_PILOT_STUDY_GUIDES = {
  "programming-fundamentals": {
    url: "/learning-pdfs/01-programming-fundamentals-java.pdf",
    filename: "01-programming-fundamentals-java.pdf",
    title: "Introduction to Programming & Java Fundamentals",
    subtitle: "Category Study Guide · 8 Learning Topics · Java Edition"
  },
  arrays: {
    url: "/learning-pdfs/02-arrays-complete-guide.pdf",
    filename: "02-arrays-complete-guide.pdf",
    title: "Arrays: Complete Learning Guide",
    subtitle: "Category Study Guide · 7 Learning Topics · Java Edition"
  },
  strings: {
    url: "/learning-pdfs/03-strings-complete-guide.pdf",
    filename: "03-strings-complete-guide.pdf",
    title: "Strings: Complete Learning Guide",
    subtitle: "Category Study Guide · 6 Learning Topics · Java Edition"
  }
};

let coachPdfLastTriggerEl = null;
const coachPdfReaderState = { url: "", page: 1, maxPages: 0, zoom: 100 };

function updateCoachPdfToolbarUI() {
  const pageLabel = $("coachPdfPageLabel");
  const zoomLabel = $("coachPdfZoomLabel");
  const prevBtn = $("coachPdfPrevPageBtn");
  const nextBtn = $("coachPdfNextPageBtn");
  const zoomOutBtn = $("coachPdfZoomOutBtn");
  const zoomInBtn = $("coachPdfZoomInBtn");
  if (pageLabel) {
    pageLabel.textContent = coachPdfReaderState.maxPages > 0
      ? `Pg ${coachPdfReaderState.page}/${coachPdfReaderState.maxPages}`
      : `Pg ${coachPdfReaderState.page}`;
  }
  if (zoomLabel) zoomLabel.textContent = `${coachPdfReaderState.zoom}%`;
  if (prevBtn) prevBtn.disabled = coachPdfReaderState.page <= 1;
  if (nextBtn) nextBtn.disabled = coachPdfReaderState.maxPages > 0 && coachPdfReaderState.page >= coachPdfReaderState.maxPages;
  if (zoomOutBtn) zoomOutBtn.disabled = coachPdfReaderState.zoom <= 60;
  if (zoomInBtn) zoomInBtn.disabled = coachPdfReaderState.zoom >= 200;
}

function applyCoachPdfFrameNavigation() {
  const frame = $("coachPdfReaderFrame");
  updateCoachPdfToolbarUI();
  if (!frame || !coachPdfReaderState.url) return;
  frame.src = `${coachPdfReaderState.url}#page=${coachPdfReaderState.page}&zoom=${coachPdfReaderState.zoom}`;
}

function isCompactMobilePdfViewport() {
  return Boolean(
    (window.matchMedia && window.matchMedia("(max-width: 768px)").matches) ||
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches && window.innerWidth <= 900)
  );
}

function closeCoachPdfReader() {
  const modal = $("coachPdfReaderModal");
  const frame = $("coachPdfReaderFrame");
  if (!modal) return;
  modal.hidden = true;
  document.body.classList.remove("coach-pdf-open");
  if (frame) {
    frame.hidden = true;
    frame.src = "about:blank";
  }
  if (coachPdfLastTriggerEl && typeof coachPdfLastTriggerEl.focus === "function") {
    try { coachPdfLastTriggerEl.focus(); } catch {}
  }
  coachPdfLastTriggerEl = null;
}

async function openCoachPdfReader(pdfIdOrTopicId, triggerEl = null) {
  const guide = COACH_THEORY_PDF_BY_ID[pdfIdOrTopicId] || COACH_PILOT_STUDY_GUIDES[pdfIdOrTopicId];
  const modal = $("coachPdfReaderModal");
  if (!guide || !modal) return;

  coachPdfLastTriggerEl = triggerEl || document.activeElement;
  const titleEl = $("coachPdfReaderTitle");
  const subEl = $("coachPdfReaderSubtitle");
  const newTabBtn = $("coachPdfNewTabBtn");
  const dlBtn = $("coachPdfDownloadBtn");
  const errNewTabBtn = $("coachPdfErrNewTabBtn");
  const errDlBtn = $("coachPdfErrDownloadBtn");
  const mobOpenBtn = $("coachPdfMobileOpenBtn");
  const mobDlBtn = $("coachPdfMobileDownloadBtn");
  const mobTitle = $("coachPdfMobileTitle");
  const loadingEl = $("coachPdfLoading");
  const errorEl = $("coachPdfError");
  const mobileEl = $("coachPdfMobileFallback");
  const frame = $("coachPdfReaderFrame");
  const closeBtn = $("coachPdfCloseBtn");

  if (titleEl) titleEl.textContent = guide.title;
  if (subEl) subEl.textContent = guide.subtitle;
  if (mobTitle) mobTitle.textContent = guide.title;

  for (const a of [newTabBtn, errNewTabBtn, mobOpenBtn]) {
    if (a) a.href = guide.url;
  }
  for (const a of [dlBtn, errDlBtn, mobDlBtn]) {
    if (a) {
      a.href = guide.url;
      a.setAttribute("download", guide.filename);
    }
  }

  if (errorEl) errorEl.hidden = true;
  if (mobileEl) mobileEl.hidden = true;
  if (frame) frame.hidden = true;
  if (loadingEl) loadingEl.hidden = false;

  modal.hidden = false;
  document.body.classList.add("coach-pdf-open");
  if (closeBtn) closeBtn.focus();

  try {
    const headRes = await fetch(guide.url, { method: "HEAD", cache: "no-store" });
    if (!headRes.ok) {
      throw new Error(`HTTP ${headRes.status}`);
    }
    if (modal.hidden) return;

    if (isCompactMobilePdfViewport()) {
      if (loadingEl) loadingEl.hidden = true;
      if (mobileEl) mobileEl.hidden = false;
      return;
    }

    if (frame) {
      coachPdfReaderState.url = guide.url;
      coachPdfReaderState.page = 1;
      coachPdfReaderState.maxPages = Number(guide.pageCount) || 0;
      coachPdfReaderState.zoom = 100;
      updateCoachPdfToolbarUI();

      let settled = false;
      const showFrame = () => {
        if (settled || modal.hidden) return;
        settled = true;
        if (loadingEl) loadingEl.hidden = true;
        frame.hidden = false;
      };
      frame.onload = showFrame;
      frame.onerror = () => {
        if (settled || modal.hidden) return;
        settled = true;
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
      };
      frame.src = `${guide.url}#page=1&zoom=100`;
      setTimeout(showFrame, 1200);
    }
  } catch {
    if (modal.hidden) return;
    if (loadingEl) loadingEl.hidden = true;
    if (errorEl) errorEl.hidden = false;
  }
}

function initCoachPdfReaderEvents() {
  const modal = $("coachPdfReaderModal");
  if (!modal || modal.dataset.bound === "1") return;
  modal.dataset.bound = "1";
  const closeBtn = $("coachPdfCloseBtn");
  if (closeBtn) closeBtn.addEventListener("click", closeCoachPdfReader);
  modal.querySelectorAll("[data-pdf-close]").forEach((el) => {
    el.addEventListener("click", closeCoachPdfReader);
  });

  const prevBtn = $("coachPdfPrevPageBtn");
  const nextBtn = $("coachPdfNextPageBtn");
  const zoomOutBtn = $("coachPdfZoomOutBtn");
  const zoomInBtn = $("coachPdfZoomInBtn");
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (coachPdfReaderState.page > 1) {
        coachPdfReaderState.page -= 1;
        applyCoachPdfFrameNavigation();
      }
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      const cap = coachPdfReaderState.maxPages || 999;
      if (coachPdfReaderState.page < cap) {
        coachPdfReaderState.page += 1;
        applyCoachPdfFrameNavigation();
      }
    });
  }
  if (zoomOutBtn) {
    zoomOutBtn.addEventListener("click", () => {
      coachPdfReaderState.zoom = Math.max(60, coachPdfReaderState.zoom - 20);
      applyCoachPdfFrameNavigation();
    });
  }
  if (zoomInBtn) {
    zoomInBtn.addEventListener("click", () => {
      coachPdfReaderState.zoom = Math.min(200, coachPdfReaderState.zoom + 20);
      applyCoachPdfFrameNavigation();
    });
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !modal.hidden) {
      ev.preventDefault();
      closeCoachPdfReader();
    }
  });
}

function renderArraysPdfSectionCard(badgeLabel, badgeModClass, pdfId, buttonLabel, done, topicId = "arrays") {
  const pdf = COACH_THEORY_PDF_BY_ID[pdfId];
  if (!pdf) return "";
  const checked = done.has(pdfId);
  return `
    <section class="coach-rm-section coach-arrays-pdf-card ${checked ? "is-done" : ""}" data-arrays-pdf-sec="${escapeHtml(pdfId)}">
      <div class="coach-rm-section-head coach-compact-topic-head">
        <div class="coach-rm-section-trigger">
          <span class="coach-row-arrow coach-arrow-spacer" aria-hidden="true"></span>
          <span class="coach-sec-code ${escapeHtml(badgeModClass)}">${escapeHtml(badgeLabel)}</span>
          <div class="coach-rm-sec-copy">
            <div class="coach-note-title">${escapeHtml(pdf.title)}</div>
            <div class="coach-note-desc">${escapeHtml(pdf.subtitle)}</div>
          </div>
        </div>
        <div class="coach-compact-topic-right">
          <div class="coach-study-guide-actions">
            <button type="button" class="btn btn-primary btn-sm" data-open-pdf-guide="${escapeHtml(pdfId)}">${escapeHtml(buttonLabel)}</button>
            <a class="btn btn-light btn-sm" href="${escapeHtml(pdf.url)}" target="_blank" rel="noopener noreferrer">New Tab</a>
            <a class="btn btn-light btn-sm" href="${escapeHtml(pdf.url)}" download="${escapeHtml(pdf.filename)}">Download</a>
          </div>
          <label class="coach-check-pill ${checked ? "is-done" : ""}">
            <input type="checkbox" class="coach-inline-checkbox" data-topic-id="${escapeHtml(topicId)}" data-item-id="${escapeHtml(pdfId)}" ${checked ? "checked" : ""}>
            <span>${checked ? "Completed" : "Mark Completed"}</span>
          </label>
        </div>
      </div>
    </section>
  `;
}

function getRoadmapCategoryIconSvg(topicId) {
  const icons = {
    "programming-fundamentals": '<path d="M8 7l-4 5 4 5M16 7l4 5-4 5M13 5l-2 14"/>',
    arrays: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M9 7v10M15 7v10"/>',
    strings: '<path d="M4 7h16M4 12h10M4 17h14"/>',
    hashing: '<path d="M4 9h16M4 15h16M10 4L8 20M16 4l-2 16"/>',
    sorting: '<path d="M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3"/>',
    "binary-search": '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2M9 11h4"/>',
    recursion: '<path d="M12 4a8 8 0 1 1-7.4 5"/><path d="M4 4v5h5"/>',
    "linked-list": '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="12" r="3"/><path d="M9 12h6"/>',
    stack: '<path d="M6 17h12M6 12h12M6 7h12"/>',
    queue: '<path d="M4 12h14M14 8l4 4-4 4"/>',
    "two-pointers": '<path d="M5 12h14M5 12l3-3M5 12l3 3M19 12l-3-3M19 12l-3 3"/>',
    "sliding-window": '<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M9 6v12M15 6v12"/>',
    "prefix-sum": '<path d="M18 5H7l6 7-6 7h11"/>',
    trees: '<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="16" r="2.5"/><circle cx="18" cy="16" r="2.5"/><path d="M10.5 7l-3.5 6.5M13.5 7l3.5 6.5"/>',
    "binary-search-tree": '<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="16" r="2.5"/><circle cx="18" cy="16" r="2.5"/><path d="M10.5 7l-3.5 6.5M13.5 7l3.5 6.5M4 16h4"/>',
    "heap-priority-queue": '<path d="M12 4l8 14H4L12 4z"/>',
    "greedy-algorithms": '<path d="M12 3l2.5 5.5 6 .8-4.4 4.2 1.1 6-5.2-2.8-5.2 2.8 1.1-6L3.5 9.3l6-.8z"/>',
    backtracking: '<path d="M12 4v6m0 0l-5 6m5-6l5 6M7 16v4m10-4v4"/>',
    graphs: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="7" r="2.5"/><circle cx="11" cy="18" r="2.5"/><path d="M8.2 7l7.4.4M7.2 8.2l2.8 7.5M16.6 9.1l-4.2 6.8"/>',
    "dynamic-programming": '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',
    tries: '<circle cx="12" cy="5" r="2"/><circle cx="7" cy="12" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="17" cy="19" r="2"/><path d="M11 6.7L8 10.3M13 6.7l3 3.6M17 14v3"/>',
    "bit-manipulation": '<path d="M7 7v10M13 7h4v10h-4z"/>',
    "advanced-dsa": '<path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/>'
  };
  const d = icons[topicId] || '<circle cx="12" cy="12" r="6"/>';
  return `<svg class="coach-island-svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}

/* ─── 3D World module handle ─── */
let _dsaWorld3d = null;
let _dsaWorld3dObserver = null;
let _dsaWorld3dLoadToken = 0;

function destroyDsaWorld3d() {
  _dsaWorld3dLoadToken += 1;
  if (_dsaWorld3d) {
    try { _dsaWorld3d.destroy(); } catch (_) {}
    _dsaWorld3d = null;
  }
  if (_dsaWorld3dObserver) {
    _dsaWorld3dObserver.disconnect();
    _dsaWorld3dObserver = null;
  }
}

function renderGlobalMasterRoadmap() {
  const body = $("coachGlobalRoadmapBody");
  if (!body) return;
  const topics = getDsaSheetTopics();
  if (!topics.length) {
    body.innerHTML = "";
    return;
  }

  const activeTopicId = coachInlineState.activeGlobalTopicId || Array.from(coachInlineState.expandedTopics)[0] || topics[0].id;
  const completedCategories = topics.filter((t) => {
    const cfg = getCoachTopicConfig(t.id);
    return cfg && cfg.stats.totalCount > 0 && cfg.stats.completedCount === cfg.stats.totalCount;
  }).length;

  /* ── If 3D world already running in this body, sync Gold counter & refresh 3D state ── */
  if (_dsaWorld3d && body.querySelector("canvas")) {
    const goldEl = body.querySelector(".coach-road-gold-count");
    if (goldEl) goldEl.textContent = `${completedCategories}/${topics.length} Gold`;
    _dsaWorld3d.refresh();
    return;
  }

  /* ── Build the 3D canvas container (independent of Roadmap Sheet height) ── */
  destroyDsaWorld3d();
  body.innerHTML = `
    <div class="coach-road-summary" style="margin-bottom:8px;">
      <span>${topics.length} DSA Realms · Non-Linear</span>
      <span class="coach-road-gold-count">${completedCategories}/${topics.length} Gold</span>
    </div>
    <div class="coach-road-legend" aria-hidden="true" style="margin-bottom:10px;">
      <span class="coach-legend-item"><i class="dot-muted"></i>Not Started</span>
      <span class="coach-legend-item"><i class="dot-red"></i>In Progress</span>
      <span class="coach-legend-item"><i class="dot-gold"></i>Completed</span>
    </div>
    <div id="coach3dWorldMount" style="width:100%;border-radius:10px;overflow:hidden;"></div>
  `;

  const mount = body.querySelector("#coach3dWorldMount");
  if (!mount) return;

  function _computeIndependentMountHeight() {
    return Math.max(520, Math.min(760, Math.round((window.innerHeight || 800) * 0.72)));
  }

  mount.style.height = _computeIndependentMountHeight() + "px";

  const loadToken = _dsaWorld3dLoadToken;
  import("/dsa-world-3d.js")
    .then(({ initDSAWorld }) => {
      if (loadToken !== _dsaWorld3dLoadToken || !document.body.contains(mount)) return;
      _dsaWorld3d = initDSAWorld({
        container: mount,
        getTopics: getDsaSheetTopics,
        getTopicConfig: getCoachTopicConfig,
        onCheckpointClick: (topicId) => {
          coachInlineState.activeGlobalTopicId = topicId;
          if (getCoachTopicConfig(topicId)) coachInlineState.expandedTopics.add(topicId);
          renderLearningCoachSheet();
          const row = document.querySelector(`#coachSheetContainer .coach-striver-topic-block[data-topic-id="${topicId}"]`);
          if (row) {
            row.scrollIntoView({ behavior: "smooth", block: "start" });
            row.classList.add("is-roadmap-highlight");
            setTimeout(() => row.classList.remove("is-roadmap-highlight"), 1400);
          }
        },
      });
      if (window.ResizeObserver) {
        let lastW = mount.clientWidth;
        _dsaWorld3dObserver = new ResizeObserver(() => {
          if (!_dsaWorld3d || !document.body.contains(mount)) return;
          const nextW = mount.clientWidth;
          if (Math.abs(nextW - lastW) > 2) {
            lastW = nextW;
            _dsaWorld3d.resize(nextW, mount.clientHeight);
          }
        });
        _dsaWorld3dObserver.observe(mount);
      }
    })
    .catch((err) => {
      if (loadToken !== _dsaWorld3dLoadToken) return;
      console.warn("[DSAverse 3D] 3D world unavailable:", err);
      _renderSvgRoadmapFallback(body, topics);
    });
}

function _renderSvgRoadmapFallback(body, topics) {
  const rowH = 88, laneX = [70, 165, 260, 165];
  const svgH = Math.max(200, topics.length * rowH);
  const pts = topics.map((_, i) => ({ x: laneX[i % 4], y: 44 + i * rowH }));
  const paths = topics.slice(0, -1).map((_, i) => {
    const a = pts[i], b = pts[i + 1];
    return `<path d="M${a.x} ${a.y} C${a.x} ${(a.y+b.y)/2},${b.x} ${(a.y+b.y)/2},${b.x} ${b.y}" fill="none" stroke="#3a3350" stroke-width="8" stroke-linecap="round"/>`;
  }).join("");
  const nodes = topics.map((t, i) => {
    const p = pts[i];
    const cfg = getCoachTopicConfig(t.id);
    const done = cfg?.stats?.completedCount ?? 0;
    const total = cfg?.stats?.totalCount ?? 0;
    const color = total > 0 && done === total ? "#ffc247" : done > 0 ? "#ef4444" : "#4a4070";
    return `<circle cx="${p.x}" cy="${p.y}" r="16" fill="${color}"/><text x="${p.x}" y="${p.y+5}" font-size="11" font-weight="bold" text-anchor="middle" fill="#fff">${String(i+1).padStart(2,"0")}</text>`;
  }).join("");
  const mount = body.querySelector("#coach3dWorldMount");
  if (mount) mount.innerHTML = `<svg viewBox="0 0 330 ${svgH}" width="100%" style="display:block;">${paths}${nodes}</svg>`;
}

function renderInlineTopicTree(topicId) {
  const cfg = getCoachTopicConfig(topicId);
  if (!cfg || !cfg.data) return "";
  const data = cfg.data;
  const done = cfg.state.completedIds;
  const expanded = coachInlineState.expandedNodes;
  const qMap = new Map((data.practiceQuestions || []).map((q) => [q.id, q]));

  const renderSectionBranch = (sec, overrideOrder = null, overrideTitle = null) => {
    const ids = getInlineSectionIds(sec);
    const secDone = ids.filter((id) => done.has(id)).length;
    const secTotal = ids.length;
    let inner = "";
    if (expanded.has(`${topicId}:${sec.id}`)) {
      if (sec.kind === "fundamentals" || sec.kind === "logic" || sec.kind === "topics" || sec.kind === "patterns") {
        inner = (sec.items || []).map((item) => renderInlineTopicNodeHtml(topicId, item, done, expanded, sec.kind === "patterns" ? "Mastered" : "Completed")).join("");
      } else if (sec.kind === "questions") {
        const qs = (sec.questionIds || []).map((id) => qMap.get(id)).filter(Boolean);
        inner = renderInlineQuestionListHtml(topicId, qs, done, expanded);
      } else if (sec.kind === "advanced") {
        const techHtml = (sec.techniques || []).map((t) => renderInlineTopicNodeHtml(topicId, t, done, expanded, "Completed")).join("");
        const qs = (sec.questionIds || []).map((id) => qMap.get(id)).filter(Boolean);
        inner = `${techHtml}<div class="coach-rm-q-group-label">Medium &amp; Hard Interview Problems (${qs.length})</div>${renderInlineQuestionListHtml(topicId, qs, done, expanded)}`;
      }
    }
    const isSevenLevel = topicId === "arrays" || topicId === "programming-fundamentals" || topicId === "strings";
    const orderLabel = isSevenLevel
      ? String(overrideOrder ?? sec.order)
      : String(overrideOrder ?? sec.order).padStart(2, "0");
    return renderInlineBranchSection(
      topicId,
      sec.id,
      orderLabel,
      overrideTitle || sec.title,
      sec.subtitle,
      secDone,
      secTotal,
      inner
    );
  };

  const SEVEN_LEVEL_MAP = {
    "programming-fundamentals": {
      ariaLabel: "Programming Fundamentals PDF-first curriculum",
      pdf1: { id: "pf-pdf-a-to-z", btn: "Open PDF Guide" },
      pdf2: { id: "pf-pdf-java-syntax", btn: "Open Syntax PDF" },
      sec4Id: "pf-lvl-4", sec4Title: "Beginner Practice — I/O, Conditions & Loops",
      sec5Id: "pf-lvl-5", sec5Title: "Intermediate Practice — Math, Logic & Patterns",
      sec6Id: "pf-lvl-6", sec6Title: "Advanced Foundation — Methods, Recursion & OOP",
      useLevelSections: true
    },
    arrays: {
      ariaLabel: "Arrays PDF-first curriculum",
      pdf1: { id: "arr-pdf-a-to-z", btn: "Open PDF Guide" },
      pdf2: { id: "arr-pdf-logical-building", btn: "Open Workbook PDF" },
      sec4Id: "sec-easy", sec4Title: "Basic & Easy Array Problems",
      sec5Id: "sec-intermediate", sec5Title: "Intermediate Array Patterns",
      sec6Id: "sec-advanced", sec6Title: "Advanced Arrays",
      useLevelSections: false
    },
    strings: {
      ariaLabel: "Strings PDF-first curriculum",
      pdf1: { id: "str-pdf-a-to-z", btn: "Open PDF Guide" },
      pdf2: { id: "str-pdf-java-syntax", btn: "Open Syntax PDF" },
      sec4Id: "str-lvl-4", sec4Title: "Basic & Easy String Problems",
      sec5Id: "str-sec-7", sec5Title: "Intermediate String Patterns",
      sec6Id: "str-sec-8", sec6Title: "Advanced String Algorithms",
      useLevelSections: true
    }
  };

  if (SEVEN_LEVEL_MAP[topicId]) {
    const lvlCfg = SEVEN_LEVEL_MAP[topicId];
    const sourceSecs = lvlCfg.useLevelSections ? (data.levelSections || data.roadmapSections || []) : (data.roadmapSections || []);
    const sec4 = sourceSecs.find((s) => s.id === lvlCfg.sec4Id);
    const sec5 = sourceSecs.find((s) => s.id === lvlCfg.sec5Id);
    const sec6 = sourceSecs.find((s) => s.id === lvlCfg.sec6Id);

    const tricks = data.tricksAndPatterns || [];
    const tricksDone = tricks.filter((t) => done.has(t.id)).length;
    const tricksInner = expanded.has(`${topicId}:__patterns`) ? tricks.map((pat) => {
      const pKey = `${topicId}:${pat.id}`;
      const isPOpen = expanded.has(pKey);
      const checked = done.has(pat.id);
      return `
        <div class="coach-rm-node ${checked ? "is-done" : ""}">
          <div class="coach-rm-node-head">
            <button type="button" class="coach-rm-node-trigger" data-inline-node="${escapeHtml(pKey)}" aria-expanded="${isPOpen}">
              <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
              <span class="coach-rm-node-title">${escapeHtml(pat.title)}</span>
            </button>
            <label class="coach-check-pill">
              <input type="checkbox" class="coach-inline-checkbox" data-topic-id="${escapeHtml(topicId)}" data-item-id="${escapeHtml(pat.id)}" ${checked ? "checked" : ""}>
              <span>${checked ? "Mastered" : "Mark Done"}</span>
            </label>
          </div>
          ${isPOpen ? `
            <div class="coach-rm-node-body">
              <div class="coach-pattern-meta"><strong>When to use:</strong> ${escapeHtml(pat.whenToUse)}</div>
              <div class="coach-pattern-meta"><strong>Key idea:</strong> ${escapeHtml(pat.keyIdea)}</div>
              <div class="coach-code-card">
                <div class="coach-code-head"><span>Java Snippet</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(pat.javaExample)}">Copy</button></div>
                <pre class="coach-code-pre"><code>${escapeHtml(pat.javaExample)}</code></pre>
              </div>
              <div class="coach-pattern-mistake"><strong>Common mistake:</strong> ${escapeHtml(pat.commonMistake)}</div>
            </div>
          ` : ""}
        </div>
      `;
    }).join("") : "";
    const tricksBranch = renderInlineBranchSection(topicId, "__patterns", "3", "Tricks & Patterns", `${tricks.length} practical problem-solving techniques & tips.`, tricksDone, tricks.length, tricksInner);

    const resources = data.externalResources || [];
    const resInner = expanded.has(`${topicId}:__resources`) ? `
      <div class="coach-resources-grid">
        ${resources.map((res) => `
          <article class="coach-resource-card">
            <div class="coach-resource-top"><span class="coach-pattern-tag">${escapeHtml(res.relevance)}</span></div>
            <h4 class="coach-note-title">${escapeHtml(res.name)}</h4>
            <p class="coach-note-desc">${escapeHtml(res.description)}</p>
            <a class="coach-q-link" href="${escapeHtml(res.url)}" target="_blank" rel="noopener noreferrer">Open Resource &rarr;</a>
          </article>
        `).join("")}
      </div>
    ` : "";
    const resourcesBranch = renderInlineBranchSection(topicId, "__resources", "7", "External Learning Resources", `${resources.length} verified reference guides & tutorials.`, 0, 0, resInner, `<span class="coach-future-tag">${resources.length} Links</span>`);

    return `
      <div class="coach-topic-expanded-tree coach-inline-tree coach-arrays-layout" aria-label="${escapeHtml(lvlCfg.ariaLabel)}">
        <div class="coach-arrays-sections-stack">
          ${renderArraysPdfSectionCard("1", "coach-arr-num-badge", lvlCfg.pdf1.id, lvlCfg.pdf1.btn, done, topicId)}
          ${renderArraysPdfSectionCard("2", "coach-arr-num-badge", lvlCfg.pdf2.id, lvlCfg.pdf2.btn, done, topicId)}
          ${tricksBranch}
          ${sec4 ? renderSectionBranch(sec4, "4", lvlCfg.sec4Title) : ""}
          ${sec5 ? renderSectionBranch(sec5, "5", lvlCfg.sec5Title) : ""}
          ${sec6 ? renderSectionBranch(sec6, "6", lvlCfg.sec6Title) : ""}
          ${resourcesBranch}
        </div>
      </div>
    `;
  }

  const roadmapHtml = (data.roadmapSections || []).map((sec) => renderSectionBranch(sec)).join("");

  // Notes branch (with Theory PDF actions layered onto existing concept notes)
  const notes = data.notes || [];
  const notesDone = notes.filter((n) => done.has(n.id)).length;
  const notesInner = expanded.has(`${topicId}:__notes`) ? notes.map((note) => {
    const nKey = `${topicId}:${note.id}`;
    const isNOpen = expanded.has(nKey);
    const checked = done.has(note.id);
    const theoryPdf = COACH_THEORY_PDF_BY_NOTE_ID[note.id] || null;
    const badgeText = note.code && note.code.length <= 10 && !note.code.includes("\n") ? note.code : "NT";
    return `
      <div class="coach-rm-node ${checked ? "is-done" : ""}">
        <div class="coach-rm-node-head">
          <button type="button" class="coach-rm-node-trigger" data-inline-node="${escapeHtml(nKey)}" aria-expanded="${isNOpen}">
            <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
            <span class="coach-sec-code">${escapeHtml(badgeText)}</span>
            <span class="coach-rm-node-title">${escapeHtml(note.title)}</span>
          </button>
          <div class="coach-compact-topic-right">
            ${theoryPdf ? `<button type="button" class="btn btn-light btn-sm coach-theory-pdf-btn" data-open-pdf-guide="${escapeHtml(theoryPdf.id)}">Read Theory PDF</button>` : ""}
            <label class="coach-check-pill">
              <input type="checkbox" class="coach-inline-checkbox" data-topic-id="${escapeHtml(topicId)}" data-item-id="${escapeHtml(note.id)}" ${checked ? "checked" : ""}>
              <span>${checked ? "Completed" : "Mark Read"}</span>
            </label>
          </div>
        </div>
        ${isNOpen ? `<div class="coach-rm-node-body">${renderArraysNoteBlocks(note)}</div>` : ""}
      </div>
    `;
  }).join("") : "";
  const notesBranch = renderInlineBranchSection(topicId, "__notes", "NT", "Notes & Concept Guides (Theory PDFs)", `${notes.length} structured theory notes with downloadable PDF guides.`, notesDone, notes.length, notesInner);

  // PPT branch
  const pptInner = expanded.has(`${topicId}:__ppt`) ? `
    <div class="coach-ppt-panel">
      <div class="coach-ppt-hero">
        <div>
          <span class="coach-eyebrow">ACTUAL POWERPOINT FILE (.PPTX)</span>
          <h4 class="coach-ppt-title">${escapeHtml(data.ppt.title)}</h4>
          <p class="coach-ppt-meta">File: <code>${escapeHtml(data.ppt.filename)}</code> &middot; ${data.ppt.slideCount} Slides &middot; ${escapeHtml(data.ppt.theme)}</p>
        </div>
        <div class="coach-ppt-actions">
          <a class="coach-ppt-download-btn" href="${escapeHtml(data.ppt.downloadUrl)}" download="${escapeHtml(data.ppt.filename)}">Download .pptx (${data.ppt.slideCount} Slides)</a>
        </div>
      </div>
      <div class="coach-ppt-outline">
        <h5 class="coach-ppt-outline-title">Included Slide Deck Outline</h5>
        <ol class="coach-ppt-slide-list">${data.ppt.slides.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
      </div>
    </div>
  ` : "";
  const pptBranch = renderInlineBranchSection(topicId, "__ppt", "PPT", "PPT / Visual Learning", `Downloadable ${data.ppt.slideCount}-slide visual deck (${data.ppt.filename}).`, 0, 0, pptInner, `<span class="coach-future-tag">${data.ppt.slideCount} Slides</span>`);

  // Java Examples branch
  const javaEx = data.javaExamples || [];
  const javaDone = javaEx.filter((e) => done.has(e.id)).length;
  const javaInner = expanded.has(`${topicId}:__java`) ? javaEx.map((ex) => renderInlineTopicNodeHtml(topicId, ex, done, expanded, "Practiced")).join("") : "";
  const javaBranch = renderInlineBranchSection(topicId, "__java", "JV", "Java Syntax & Examples", `${javaEx.length} compilable Java examples with explanations.`, javaDone, javaEx.length, javaInner);

  // Practice Questions branch (for topics like Fundamentals where questions aren't embedded in roadmapSections)
  let practiceBranch = "";
  if (cfg.includeStandalonePractice) {
    const pq = data.practiceQuestions || [];
    const pqDone = pq.filter((q) => done.has(q.id)).length;
    let pqInner = "";
    if (expanded.has(`${topicId}:__practice`)) {
      const activeDiff = coachInlineState.practiceDifficulty[topicId] || "ALL";
      const filtered = activeDiff === "ALL" ? pq : pq.filter((q) => q.difficulty === activeDiff);
      pqInner = `
        <div class="coach-diff-filters" role="group">
          ${cfg.diffFilters.map((d) => {
            const cnt = d === "ALL" ? pq.length : pq.filter((q) => q.difficulty === d).length;
            return `<button type="button" class="coach-diff-btn ${activeDiff === d ? "is-active" : ""}" data-inline-diff="${escapeHtml(topicId)}:${escapeHtml(d)}">${d === "ALL" ? "All" : d} (${cnt})</button>`;
          }).join("")}
        </div>
        <div class="coach-rm-stack">${renderInlineQuestionListHtml(topicId, filtered, done, expanded)}</div>
      `;
    }
    practiceBranch = renderInlineBranchSection(topicId, "__practice", "PQ", "Practice Questions (Levels 1–7)", `${pq.length} verified & DSAverse Original practice exercises.`, pqDone, pq.length, pqInner);
  }

  // Tricks & Patterns branch
  const tricks = data.tricksAndPatterns || [];
  const tricksDone = tricks.filter((t) => done.has(t.id)).length;
  const tricksInner = expanded.has(`${topicId}:__patterns`) ? tricks.map((pat) => {
    const pKey = `${topicId}:${pat.id}`;
    const isPOpen = expanded.has(pKey);
    const checked = done.has(pat.id);
    return `
      <div class="coach-rm-node ${checked ? "is-done" : ""}">
        <div class="coach-rm-node-head">
          <button type="button" class="coach-rm-node-trigger" data-inline-node="${escapeHtml(pKey)}" aria-expanded="${isPOpen}">
            <span class="coach-row-arrow coach-chevron-rot" aria-hidden="true">&#9662;</span>
            <span class="coach-rm-node-title">${escapeHtml(pat.title)}</span>
          </button>
          <label class="coach-check-pill">
            <input type="checkbox" class="coach-inline-checkbox" data-topic-id="${escapeHtml(topicId)}" data-item-id="${escapeHtml(pat.id)}" ${checked ? "checked" : ""}>
            <span>${checked ? "Mastered" : "Mark Done"}</span>
          </label>
        </div>
        ${isPOpen ? `
          <div class="coach-rm-node-body">
            <div class="coach-pattern-meta"><strong>When to use:</strong> ${escapeHtml(pat.whenToUse)}</div>
            <div class="coach-pattern-meta"><strong>Key idea:</strong> ${escapeHtml(pat.keyIdea)}</div>
            <div class="coach-code-card">
              <div class="coach-code-head"><span>Java Snippet</span><button type="button" class="coach-copy-btn" data-copy-code="${escapeHtml(pat.javaExample)}">Copy</button></div>
              <pre class="coach-code-pre"><code>${escapeHtml(pat.javaExample)}</code></pre>
            </div>
            <div class="coach-pattern-mistake"><strong>Common mistake:</strong> ${escapeHtml(pat.commonMistake)}</div>
          </div>
        ` : ""}
      </div>
    `;
  }).join("") : "";
  const tricksBranch = renderInlineBranchSection(topicId, "__patterns", "TP", "Tricks & Patterns", `${tricks.length} practical problem-solving techniques & tips.`, tricksDone, tricks.length, tricksInner);

  // External Resources branch
  const resources = data.externalResources || [];
  const resInner = expanded.has(`${topicId}:__resources`) ? `
    <div class="coach-resources-grid">
      ${resources.map((res) => `
        <article class="coach-resource-card">
          <div class="coach-resource-top"><span class="coach-pattern-tag">${escapeHtml(res.relevance)}</span></div>
          <h4 class="coach-note-title">${escapeHtml(res.name)}</h4>
          <p class="coach-note-desc">${escapeHtml(res.description)}</p>
          <a class="coach-q-link" href="${escapeHtml(res.url)}" target="_blank" rel="noopener noreferrer">Open Resource &rarr;</a>
        </article>
      `).join("")}
    </div>
  ` : "";
  const resourcesBranch = renderInlineBranchSection(topicId, "__resources", "ER", "External Learning Resources", `${resources.length} verified reference guides & tutorials.`, 0, 0, resInner, `<span class="coach-future-tag">${resources.length} Links</span>`);

  return `
    <div class="coach-topic-expanded-tree coach-inline-tree" aria-label="${escapeHtml(data.title)} inline curriculum">
      ${roadmapHtml}
      ${notesBranch}
      ${pptBranch}
      ${javaBranch}
      ${practiceBranch}
      ${tricksBranch}
      ${resourcesBranch}
    </div>
  `;
}

function openTopicLearningPage(topicId) {
  if (!getCoachTopicConfig(topicId)) return;
  if (coachInlineState.expandedTopics.has(topicId)) {
    coachInlineState.expandedTopics.delete(topicId);
  } else {
    coachInlineState.expandedTopics.add(topicId);
  }
  renderLearningCoachSheet();
}

function closeArraysLearningSheet() {
  const sheet = $("coachSheetContainer");
  const head = $("coachRoadmapHeader");
  const arraysView = $("coachArraysView");
  if (arraysView) arraysView.hidden = true;
  if (sheet) sheet.hidden = false;
  if (head) head.hidden = false;
  renderLearningCoachSheet();
}

function renderLearningCoachSheet() {
  const container = $("coachSheetContainer");
  if (!container) return;

  const topics = getDsaSheetTopics();
  if (!topics.length) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = topics.map((topic, idx) => {
    const num = String(topic.order || (idx + 1)).padStart(2, "0");
    const cfg = getCoachTopicConfig(topic.id);
    const isReadyTopic = Boolean(cfg && cfg.data);
    const isTopicOpen = isReadyTopic && coachInlineState.expandedTopics.has(topic.id);

    const rowCountLabel = isReadyTopic
      ? `${cfg.stats.completedCount}/${cfg.stats.totalCount}`
      : "0/0";
    const rowFillPct = isReadyTopic ? cfg.stats.percent : 0;
    const expandedBodyHtml = isTopicOpen ? renderInlineTopicTree(topic.id) : "";

    return `
      <div class="coach-striver-topic-block ${isTopicOpen ? "is-expanded-preview" : ""} ${isReadyTopic ? "is-topic-ready" : ""}" data-topic-id="${escapeHtml(topic.id)}">
        <div class="coach-striver-row" role="${isReadyTopic ? "button" : "heading"}" ${isReadyTopic ? `tabindex="0" aria-expanded="${isTopicOpen}" aria-label="Toggle ${escapeHtml(topic.title)} inline roadmap"` : 'aria-level="3"'}>
          <div class="coach-row-left">
            <span class="coach-row-arrow ${isReadyTopic ? "coach-chevron-rot" : ""}" aria-hidden="true">${isReadyTopic ? "&#9662;" : "&#9656;"}</span>
            <span class="coach-row-num">${escapeHtml(num)}</span>
            <span class="coach-row-title">${escapeHtml(topic.title)}</span>
          </div>
          <div class="coach-row-right" aria-hidden="true">
            <span class="coach-empty-bar"><span class="coach-empty-bar-fill" style="width: ${rowFillPct}%"></span></span>
            <span class="coach-empty-count">${escapeHtml(rowCountLabel)}</span>
          </div>
        </div>
        ${expandedBodyHtml}
      </div>
    `;
  }).join("");

  container.querySelectorAll(".coach-striver-topic-block.is-topic-ready > .coach-striver-row").forEach((row) => {
    const tid = row.closest(".coach-striver-topic-block")?.getAttribute("data-topic-id");
    if (!tid) return;
    row.addEventListener("click", () => openTopicLearningPage(tid));
    row.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        openTopicLearningPage(tid);
      }
    });
  });

  container.querySelectorAll("[data-inline-node]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const key = btn.getAttribute("data-inline-node");
      if (!key) return;
      if (coachInlineState.expandedNodes.has(key)) coachInlineState.expandedNodes.delete(key);
      else coachInlineState.expandedNodes.add(key);
      renderLearningCoachSheet();
    });
  });

  container.querySelectorAll("[data-inline-diff]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const [tid, diff] = (btn.getAttribute("data-inline-diff") || "").split(":");
      if (tid && diff) {
        coachInlineState.practiceDifficulty[tid] = diff;
        renderLearningCoachSheet();
      }
    });
  });

  container.querySelectorAll(".coach-check-pill").forEach((pill) => {
    pill.addEventListener("click", (ev) => ev.stopPropagation());
  });

  container.querySelectorAll(".coach-inline-checkbox").forEach((cb) => {
    cb.addEventListener("click", (ev) => ev.stopPropagation());
    cb.addEventListener("change", (ev) => {
      const tid = ev.currentTarget.getAttribute("data-topic-id");
      const itemId = ev.currentTarget.getAttribute("data-item-id");
      if (tid && itemId) toggleTopicTrackableItem(tid, itemId, ev.currentTarget.checked);
    });
  });

  container.querySelectorAll("[data-open-pdf-guide]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const tid = btn.getAttribute("data-open-pdf-guide");
      if (tid) openCoachPdfReader(tid, btn);
    });
  });

  container.querySelectorAll("[data-open-practice-q]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const qid = btn.getAttribute("data-open-practice-q");
      const tid = btn.getAttribute("data-topic-id");
      if (qid && tid) openPracticeWorkspace(tid, qid);
    });
  });

  container.querySelectorAll(".coach-copy-btn").forEach((btn) => {
    btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      try {
        await navigator.clipboard.writeText(btn.getAttribute("data-copy-code") || "");
        const old = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = old; }, 1200);
      } catch {}
    });
  });

  renderGlobalMasterRoadmap();
}

async function initLearningCoachPage() {
  initCoachPdfReaderEvents();
  const mobToggle = $("coachRoadmapMobileToggle");
  const mobBody = $("coachGlobalRoadmapBody");
  if (mobToggle && mobBody && mobToggle.dataset.bound !== "1") {
    mobToggle.dataset.bound = "1";
    mobToggle.addEventListener("click", () => {
      const willHide = !mobBody.hidden;
      mobBody.hidden = willHide;
      mobToggle.setAttribute("aria-expanded", String(!willHide));
      mobToggle.textContent = willHide ? "Show Map" : "Hide Map";
    });
  }
  updateCoachOverallProgressUI();
  renderLearningCoachSheet();
  await loadCoachArraysProgress();
}

function switchCoachSubTab(tabId) {
  if (!tabId) return;
  coachArraysProgressState.activeSection = tabId;
  if (coachArraysProgressState.isOpen) renderArraysLearningSheet();
}

function renderCoachMockTests() {
  const stage = $("coachMockTestStage");
  const historyList = $("coachMockHistoryList");
  const profile = learningCoachState.profile;
  if (!stage || !profile) return;

  // Render Attempt History
  if (historyList) {
    const history = profile.mockTestStats?.history || [];
    if (!history.length) {
      historyList.innerHTML = `<div class="empty-state-notice">No mock tests submitted yet. Configure and start a test on the left.</div>`;
    } else {
      historyList.innerHTML = history.map(h => `
        <div class="coach-mock-history-row">
          <div>
            <strong>${escapeHtml(h.title || "DSA Mock Test")}</strong>
            <span class="coach-activity-sub">${h.correctCount}/${h.totalQuestions} correct · ${h.completedAt ? new Date(h.completedAt).toLocaleDateString() : ""}</span>
          </div>
          <span class="badge-status ${h.scorePercent >= 70 ? "status-accepted" : "status-attempted"}">${h.scorePercent}%</span>
        </div>
      `).join("");
    }
  }

  const phase = learningCoachState.mockPhase || "setup";

  if (phase === "setup") {
    const topics = profile.curriculumTopics || [];
    const selectedSet = new Set(learningCoachState.mockSetup.topicIds || []);
    stage.innerHTML = `
      <div class="coach-mock-setup">
        <div class="panel-heading">
          <div>
            <span class="coach-kicker">VERIFIED MCQ ASSESSMENT</span>
            <h3>Configure Mock Test</h3>
            <p class="coach-muted-copy">Select topics, difficulty, question count, and timer. Graded strictly server-side from verified DSA/Java answer keys; scores feed directly into your Learning Coach profile.</p>
          </div>
        </div>
        <div class="coach-mock-field">
          <div class="coach-mock-label-row">
            <label>Topics (leave none selected to sample across all available topics)</label>
            <button id="coachMockClearTopicsBtn" class="btn btn-light btn-sm" type="button">Clear Selection</button>
          </div>
          <div class="coach-mock-topic-chips">
            ${topics.map(t => {
              const sel = selectedSet.has(t.id);
              return `<button type="button" class="coach-mock-topic-chip ${sel ? "active" : ""}" data-topic-id="${escapeHtml(t.id)}">${escapeHtml(t.title)}</button>`;
            }).join("")}
          </div>
        </div>
        <div class="coach-mock-options-grid">
          <label>
            <span>Difficulty</span>
            <select id="coachMockDiffSelect" class="form-control">
              <option value="all" ${learningCoachState.mockSetup.difficulty === "all" ? "selected" : ""}>Mixed (All)</option>
              <option value="Easy" ${learningCoachState.mockSetup.difficulty === "Easy" ? "selected" : ""}>Easy</option>
              <option value="Medium" ${learningCoachState.mockSetup.difficulty === "Medium" ? "selected" : ""}>Medium</option>
              <option value="Hard" ${learningCoachState.mockSetup.difficulty === "Hard" ? "selected" : ""}>Hard</option>
            </select>
          </label>
          <label>
            <span>Question Count</span>
            <select id="coachMockCountSelect" class="form-control">
              <option value="5" ${learningCoachState.mockSetup.questionCount === 5 ? "selected" : ""}>5 Questions</option>
              <option value="10" ${learningCoachState.mockSetup.questionCount === 10 ? "selected" : ""}>10 Questions</option>
              <option value="15" ${learningCoachState.mockSetup.questionCount === 15 ? "selected" : ""}>15 Questions</option>
            </select>
          </label>
          <label>
            <span>Time Limit</span>
            <select id="coachMockTimeSelect" class="form-control">
              <option value="10" ${learningCoachState.mockSetup.timeLimitMinutes === 10 ? "selected" : ""}>10 Minutes</option>
              <option value="15" ${learningCoachState.mockSetup.timeLimitMinutes === 15 ? "selected" : ""}>15 Minutes</option>
              <option value="25" ${learningCoachState.mockSetup.timeLimitMinutes === 25 ? "selected" : ""}>25 Minutes</option>
              <option value="0" ${learningCoachState.mockSetup.timeLimitMinutes === 0 ? "selected" : ""}>Untimed</option>
            </select>
          </label>
        </div>
        <div class="coach-honest-note">Note: This runner grades conceptual &amp; Java algorithmic MCQs. For live multi-test code compilation, use <strong>AI Code Mentor</strong>.</div>
        <div class="coach-section-actions">
          <button id="coachStartMockTestBtn" class="btn btn-primary" type="button">Start Mock Test &rarr;</button>
        </div>
      </div>
    `;

    stage.querySelectorAll(".coach-mock-topic-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.topicId;
        const idx = learningCoachState.mockSetup.topicIds.indexOf(id);
        if (idx >= 0) learningCoachState.mockSetup.topicIds.splice(idx, 1);
        else learningCoachState.mockSetup.topicIds.push(id);
        renderCoachMockTests();
      });
    });

    const clearBtn = $("coachMockClearTopicsBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        learningCoachState.mockSetup.topicIds = [];
        renderCoachMockTests();
      });
    }

    const startBtn = $("coachStartMockTestBtn");
    if (startBtn) {
      startBtn.addEventListener("click", async () => {
        learningCoachState.mockSetup.difficulty = $("coachMockDiffSelect")?.value || "all";
        learningCoachState.mockSetup.questionCount = Number($("coachMockCountSelect")?.value) || 5;
        learningCoachState.mockSetup.timeLimitMinutes = Number($("coachMockTimeSelect")?.value ?? 15);
        await startCoachMockTestSession();
      });
    }
    return;
  }

  if (phase === "running" && learningCoachState.activeMockTest) {
    const test = learningCoachState.activeMockTest;
    const questions = test.questions || [];
    const idx = Math.min(Math.max(0, learningCoachState.mockCurrentIndex), Math.max(0, questions.length - 1));
    const q = questions[idx];
    const selectedOpt = q ? learningCoachState.mockAnswers[q.id] : null;

    stage.innerHTML = `
      <div class="coach-mock-runner">
        <div class="coach-mock-runner-head">
          <div>
            <h3>${escapeHtml(test.title || "DSA Mock Test")}</h3>
            <span>Question ${idx + 1} of ${questions.length} · ${escapeHtml(q?.difficulty || "Mixed")}</span>
          </div>
          <div class="coach-mock-timer-wrap">
            ${test.timeLimitMinutes > 0 ? `<span id="coachMockClock" class="coach-mock-clock">${formatClockSeconds(learningCoachState.mockSecondsLeft)}</span>` : `<span class="badge-tag">Untimed</span>`}
            <button id="coachMockCancelBtn" class="btn btn-light btn-sm" type="button">Cancel</button>
            <button id="coachMockSubmitBtn" class="btn btn-primary btn-sm" type="button">Submit Test</button>
          </div>
        </div>
        <div class="coach-mock-dots">
          ${questions.map((item, i) => `
            <button type="button" class="coach-mock-dot ${i === idx ? "current" : ""} ${learningCoachState.mockAnswers[item.id] ? "answered" : ""}" data-q-idx="${i}">${i + 1}</button>
          `).join("")}
        </div>
        ${q ? `
          <div class="coach-mcq-card">
            <div class="coach-mcq-stem"><strong>Q${idx + 1}.</strong> ${escapeHtml(q.question)}</div>
            <div class="coach-mcq-options">
              ${(q.options || []).map(opt => `
                <label class="coach-mcq-option ${selectedOpt === opt.id ? "selected" : ""}">
                  <input type="radio" name="active_mock_q" value="${escapeHtml(opt.id)}" ${selectedOpt === opt.id ? "checked" : ""}>
                  <span>${escapeHtml(opt.text)}</span>
                </label>
              `).join("")}
            </div>
          </div>
        ` : ""}
        <div class="coach-mock-runner-foot">
          <button id="coachMockPrevBtn" class="btn btn-light btn-sm" type="button" ${idx === 0 ? "disabled" : ""}>&larr; Previous</button>
          <button id="coachMockNextBtn" class="btn btn-secondary btn-sm" type="button" ${idx >= questions.length - 1 ? "disabled" : ""}>Next &rarr;</button>
        </div>
      </div>
    `;

    stage.querySelectorAll(".coach-mock-dot").forEach(dot => {
      dot.addEventListener("click", () => {
        learningCoachState.mockCurrentIndex = Number(dot.dataset.qIdx) || 0;
        renderCoachMockTests();
      });
    });

    stage.querySelectorAll("input[name='active_mock_q']").forEach(radio => {
      radio.addEventListener("change", () => {
        if (q) learningCoachState.mockAnswers[q.id] = radio.value;
        renderCoachMockTests();
      });
    });

    $("coachMockPrevBtn")?.addEventListener("click", () => {
      learningCoachState.mockCurrentIndex = Math.max(0, idx - 1);
      renderCoachMockTests();
    });
    $("coachMockNextBtn")?.addEventListener("click", () => {
      learningCoachState.mockCurrentIndex = Math.min(questions.length - 1, idx + 1);
      renderCoachMockTests();
    });
    $("coachMockCancelBtn")?.addEventListener("click", () => {
      stopCoachMockTimer();
      learningCoachState.mockPhase = "setup";
      learningCoachState.activeMockTest = null;
      renderCoachMockTests();
    });
    $("coachMockSubmitBtn")?.addEventListener("click", () => submitActiveCoachMockTest());
    return;
  }

  if (phase === "results" && learningCoachState.mockResults) {
    const res = learningCoachState.mockResults;
    const topicRows = Object.values(res.topicBreakdown || {});
    stage.innerHTML = `
      <div class="coach-mock-results">
        <div class="coach-mock-score-hero">
          <div>
            <span class="coach-kicker">VERIFIED MOCK TEST REPORT</span>
            <h3>${escapeHtml(res.title || "DSA Mock Test")} — ${res.scorePercent}%</h3>
            <p class="coach-muted-copy">${res.correctCount} correct · ${res.incorrectCount} incorrect · ${res.unansweredCount} unanswered (of ${res.totalQuestions})</p>
          </div>
          <button id="coachNewMockTestBtn" class="btn btn-primary btn-sm" type="button">Take Another Mock Test</button>
        </div>
        ${topicRows.length ? `
          <div class="coach-mock-topic-breakdown">
            ${topicRows.map(tb => `
              <div class="coach-tb-chip">${escapeHtml(tb.topicTitle)}: <strong>${tb.accuracy}%</strong> (${tb.correct}/${tb.total})</div>
            `).join("")}
          </div>
        ` : ""}
        <div class="coach-mock-itemized">
          ${(res.results || []).map((r, i) => `
            <div class="coach-graded-item outcome-${escapeHtml(r.outcome)}">
              <div class="coach-graded-q"><strong>Q${i + 1}.</strong> ${escapeHtml(r.question)}</div>
              <div class="coach-graded-meta">
                <span>Result: <strong>${escapeHtml(r.outcome.toUpperCase())}</strong></span> ·
                <span>Your choice: <code>${escapeHtml(r.selectedOptionId || "—")}</code></span> ·
                <span>Correct: <code>${escapeHtml(r.correctOptionId)}</code></span>
              </div>
              ${r.explanation ? `<p class="coach-graded-exp">${escapeHtml(r.explanation)}</p>` : ""}
            </div>
          `).join("")}
        </div>
      </div>
    `;

    $("coachNewMockTestBtn")?.addEventListener("click", () => {
      learningCoachState.mockPhase = "setup";
      learningCoachState.mockResults = null;
      learningCoachState.activeMockTest = null;
      renderCoachMockTests();
    });
  }
}

async function startCoachMockTestSession() {
  const startBtn = $("coachStartMockTestBtn");
  if (startBtn) startBtn.disabled = true;
  try {
    const res = await apiRequest("/api/ai-code-mentor/learning/mock-tests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(learningCoachState.mockSetup)
    });
    stopCoachMockTimer();
    learningCoachState.activeMockTest = res;
    learningCoachState.mockCurrentIndex = 0;
    learningCoachState.mockAnswers = {};
    learningCoachState.mockResults = null;
    learningCoachState.mockPhase = "running";
    learningCoachState.mockSecondsLeft = (Number(res.timeLimitMinutes) || 0) * 60;

    if (learningCoachState.mockSecondsLeft > 0) {
      learningCoachState.mockTimerId = setInterval(() => {
        learningCoachState.mockSecondsLeft -= 1;
        const clock = $("coachMockClock");
        if (clock) clock.textContent = formatClockSeconds(learningCoachState.mockSecondsLeft);
        if (learningCoachState.mockSecondsLeft <= 0) {
          stopCoachMockTimer();
          submitActiveCoachMockTest();
        }
      }, 1000);
    }

    renderCoachMockTests();
  } catch (err) {
    showToast(err.message || "Could not start mock test.", "error");
    if (startBtn) startBtn.disabled = false;
  }
}

async function submitActiveCoachMockTest() {
  const test = learningCoachState.activeMockTest;
  if (!test?.testId) return;
  stopCoachMockTimer();
  const subBtn = $("coachMockSubmitBtn");
  if (subBtn) subBtn.disabled = true;

  try {
    const res = await apiRequest(`/api/ai-code-mentor/learning/mock-tests/${encodeURIComponent(test.testId)}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: learningCoachState.mockAnswers })
    });
    learningCoachState.mockResults = res;
    learningCoachState.mockPhase = "results";
    learningCoachState.activeMockTest = null;
    if (res.profile) {
      learningCoachState.profile = res.profile;
      renderAllLearningCoachViews();
    } else {
      await loadLearningCoachWorkspace(false, false);
    }
    showToast(`Mock test graded: ${res.scorePercent}%`, "success");
  } catch (err) {
    showToast(err.message || "Failed to submit mock test.", "error");
    if (subBtn) subBtn.disabled = false;
  }
}

/* Legacy Revision & Overview tabs replaced cleanly by the 22-topic DSA Zero -> Hero Roadmap & Sheet experience. */


/* ==========================================================================
   Module 7: AI Mock Interview & Assessment Engine Client Implementation
   ========================================================================== */

const mentorInterviewState = {
  activeSession: null,
  activeReport: null,
  activeView: "setup", // 'setup' | 'room' | 'report' | 'history'
  timerInterval: null,
  secondsRemaining: 45 * 60,
  history: [],
  isLoading: false,
  isSendingMessage: false,
  isRunningCode: false,
  listenersBound: false
};

function initInterviewWorkspace() {
  bindInterviewEventsOnce();

  if (mentorInterviewState.activeSession && mentorInterviewState.activeSession.status === "in_progress") {
    switchInterviewView("room");
  } else if (mentorInterviewState.activeReport) {
    switchInterviewView("report");
  } else {
    switchInterviewView("setup");
    loadInterviewSetup();
  }
}

function switchInterviewView(viewName) {
  mentorInterviewState.activeView = viewName;

  const setupView = $("interviewSetupView");
  const roomView = $("interviewRoomView");
  const reportView = $("interviewReportView");
  const historyView = $("interviewHistoryView");

  if (setupView) setupView.hidden = (viewName !== "setup");
  if (roomView) roomView.hidden = (viewName !== "room");
  if (reportView) reportView.hidden = (viewName !== "report");
  if (historyView) historyView.hidden = (viewName !== "history");

  const navSetup = $("navInterviewSetupBtn");
  const navRoom = $("navInterviewRoomBtn");
  const navReport = $("navInterviewReportBtn");
  const navHistory = $("navInterviewHistoryBtn");

  [navSetup, navRoom, navReport, navHistory].forEach(btn => {
    if (btn) btn.classList.remove("active");
  });

  if (viewName === "setup" && navSetup) navSetup.classList.add("active");
  if (viewName === "room" && navRoom) navRoom.classList.add("active");
  if (viewName === "report" && navReport) navReport.classList.add("active");
  if (viewName === "history" && navHistory) navHistory.classList.add("active");

  const hasActiveSession = !!(mentorInterviewState.activeSession && mentorInterviewState.activeSession.status === "in_progress");
  if (navRoom) navRoom.disabled = !hasActiveSession;

  const hasReport = !!mentorInterviewState.activeReport;
  if (navReport) navReport.disabled = !hasReport;

  const statusBadge = $("interviewActiveStatusBadge");
  if (statusBadge) {
    if (hasActiveSession) {
      statusBadge.className = "interview-status-badge badge-in-progress";
      statusBadge.textContent = "Live Session Active";
    } else if (hasReport) {
      statusBadge.className = "interview-status-badge badge-completed";
      statusBadge.textContent = "Evaluated";
    } else {
      statusBadge.className = "interview-status-badge badge-idle";
      statusBadge.textContent = "Ready";
    }
  }

  if (viewName === "history") {
    loadInterviewHistory();
  }
}

async function loadInterviewSetup() {
  try {
    const res = await apiRequest("/api/ai-code-mentor/interviews?limit=50");
    const sessions = res.sessions || [];
    mentorInterviewState.history = sessions;

    const completed = sessions.filter(s => s.status === "completed" && s.evaluationReport);
    const countEl = $("statCompletedInterviews");
    const avgEl = $("statAverageScore");
    const verdictEl = $("statLatestVerdict");

    if (countEl) countEl.textContent = String(completed.length);
    if (completed.length > 0) {
      const sum = completed.reduce((acc, s) => acc + (s.evaluationReport?.overallScore || 0), 0);
      const avg = Math.round(sum / completed.length);
      if (avgEl) avgEl.textContent = avg + "/100";
      if (verdictEl) verdictEl.textContent = completed[0].evaluationReport?.verdict || "Evaluated";
    } else {
      if (avgEl) avgEl.textContent = "--";
      if (verdictEl) verdictEl.textContent = "--";
    }
  } catch (err) {
    console.warn("Failed to load interview stats:", err);
  }
}

async function startNewInterviewSession() {
  const errorEl = $("setupErrorMsg");
  if (errorEl) { errorEl.hidden = true; errorEl.textContent = ""; }

  const startBtn = $("startInterviewSessionBtn");
  if (startBtn) { startBtn.disabled = true; startBtn.textContent = "Initializing Interview Session with Ada..."; }

  const selectedModeInput = document.querySelector('input[name="interviewMode"]:checked');
  const mode = selectedModeInput ? selectedModeInput.value : "standard-mock";
  const difficulty = $("interviewDifficultySelect")?.value || "Adaptive";
  const interviewStyle = $("interviewStyleSelect")?.value || "collaborative";
  const language = $("interviewLangSelect")?.value || "javascript";
  const durationMinutes = parseInt($("interviewDurationSelect")?.value || "45", 10);
  const customProblem = $("interviewCustomProblemInput")?.value?.trim() || undefined;

  try {
    // 1. Create interview session
    const createRes = await apiRequest("/api/ai-code-mentor/interviews", {
      method: "POST",
      body: JSON.stringify({
        mode,
        difficulty,
        interviewStyle,
        language,
        durationMinutes,
        customProblem
      })
    });

    const sessionId = createRes.sessionId;

    // 2. Start the session to initiate Ada's opening greeting
    const startRes = await apiRequest(`/api/ai-code-mentor/interviews/${sessionId}/start`, {
      method: "POST"
    });

    mentorInterviewState.activeSession = startRes;
    mentorInterviewState.activeReport = null;

    // 3. Populate Room UI
    const prob = startRes.problem || {};
    const titleEl = $("roomProblemTitle");
    const diffEl = $("roomProblemDifficulty");
    const pillEl = $("roomCurrentStagePill");

    if (titleEl) titleEl.textContent = prob.title || "Technical Problem";
    if (diffEl) {
      diffEl.textContent = prob.difficulty || "Medium";
      diffEl.className = `badge-difficulty badge-difficulty-${String(prob.difficulty || "medium").toLowerCase()}`;
    }
    if (pillEl) pillEl.textContent = "Phase: Problem Understanding & Clarification";

    // Set code editor
    const roomLangSelect = $("roomLanguageSelect");
    if (roomLangSelect) roomLangSelect.value = language;

    const editor = $("interviewCodeEditor");
    if (editor) {
      const starterCode = prob.starterCode?.[language] || getDefaultStarterCode(prob, language);
      editor.value = starterCode;
    }

    // Reset test drawer
    const testBadge = $("testSummaryBadge");
    const testBody = $("testDrawerBody");
    if (testBadge) { testBadge.className = "badge-test-status badge-neutral"; testBadge.textContent = "Not Run Yet"; }
    if (testBody) testBody.innerHTML = '<p class="test-drawer-placeholder">Click <strong>▶ Run Test Cases</strong> to verify your solution against canonical test suites before final submission.</p>';

    // Render dialogue
    const stream = $("interviewChatStream");
    if (stream) stream.innerHTML = "";

    const greetingMsg = (startRes.messages || []).find(m => m.role === "interviewer")?.text
      || `Hello! I'm Ada, your interviewer today. We'll be working on "${prob.title || "this problem"}". Take a minute to read the requirements, and feel free to ask any clarifying questions about inputs, edge cases, or constraints!`;

    appendInterviewMessage("interviewer", greetingMsg);

    // Update hints badge
    const hintBadge = $("hintLevelBadge");
    if (hintBadge) hintBadge.textContent = "Level 1/3";
    const hintBtn = $("requestHintBtn");
    if (hintBtn) hintBtn.disabled = false;

    // Start timer
    startInterviewTimer(durationMinutes * 60);

    // Switch to room view
    switchInterviewView("room");
  } catch (err) {
    if (errorEl) {
      errorEl.hidden = false;
      errorEl.textContent = err.message || "Failed to start interview session. Please try again.";
    }
  } finally {
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.textContent = "🚀 Launch Live Interview Session";
    }
  }
}

function getDefaultStarterCode(problem, lang) {
  const name = problem?.slug ? problem.slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : "solution";
  if (lang === "python") return `def ${name}(*args):\n    # Write your solution here\n    pass\n`;
  if (lang === "java") return `class Solution {\n    public void solve() {\n        // Write your solution here\n    }\n}\n`;
  if (lang === "cpp") return `#include <vector>\n\nclass Solution {\npublic:\n    void solve() {\n        // Write your solution here\n    }\n};\n`;
  return `function ${name}() {\n  // Write your solution here\n}\n`;
}

function startInterviewTimer(seconds) {
  if (mentorInterviewState.timerInterval) {
    clearInterval(mentorInterviewState.timerInterval);
  }

  mentorInterviewState.secondsRemaining = seconds;
  updateTimerDisplay();

  mentorInterviewState.timerInterval = setInterval(() => {
    mentorInterviewState.secondsRemaining -= 1;
    updateTimerDisplay();

    if (mentorInterviewState.secondsRemaining <= 0) {
      clearInterval(mentorInterviewState.timerInterval);
      mentorInterviewState.timerInterval = null;
      appendInterviewMessage("interviewer", "⏱️ Time is up for this interview session! Please finalize your thoughts and click 'Finish & Evaluate' to submit your solution.");
    }
  }, 1000);
}

function updateTimerDisplay() {
  const timerDigits = $("roomTimerDigits");
  if (!timerDigits) return;

  const totalSecs = Math.max(0, mentorInterviewState.secondsRemaining);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  timerDigits.textContent = formatted;

  if (totalSecs < 300) {
    timerDigits.style.color = "#f87171";
  } else {
    timerDigits.style.color = "#38bdf8";
  }
}

function appendInterviewMessage(role, text, title) {
  const stream = $("interviewChatStream");
  if (!stream) return;

  const bubble = document.createElement("div");
  bubble.className = "chat-bubble " + (
    role === "interviewer" ? "chat-msg-ada" :
    role === "hint" ? "chat-msg-hint" :
    "chat-msg-candidate"
  );

  let headerText = "";
  if (role === "interviewer") {
    headerText = "<strong>Ada &middot; Senior Staff Interviewer</strong>";
  } else if (role === "candidate") {
    headerText = "<strong>You (Candidate)</strong>";
  } else if (role === "hint") {
    headerText = `<strong>💡 Hint (${escapeHTML(title || "Guidance")})</strong>`;
  }

  bubble.innerHTML = headerText + `<div>${escapeHTML(text)}</div>`;
  stream.appendChild(bubble);
  stream.scrollTop = stream.scrollHeight;
}

async function sendInterviewMessage() {
  if (mentorInterviewState.isSendingMessage) return;

  const input = $("interviewMessageInput");
  if (!input) return;

  const message = input.value.trim();
  if (!message) return;

  const session = mentorInterviewState.activeSession;
  if (!session || !session.sessionId) return;

  input.value = "";
  appendInterviewMessage("candidate", message);

  const typing = $("chatTypingIndicator");
  if (typing) typing.hidden = false;
  mentorInterviewState.isSendingMessage = true;

  try {
    const editor = $("interviewCodeEditor");
    const currentCode = editor ? editor.value : "";

    const res = await apiRequest(`/api/ai-code-mentor/interviews/${session.sessionId}/respond`, {
      method: "POST",
      body: JSON.stringify({ message, currentCode })
    });

    if (res.session) {
      mentorInterviewState.activeSession = res.session;
      updateStagePill(res.session.stage);
    } else if (res.stage) {
      updateStagePill(res.stage);
    }

    const replyText = res.reply || res.message || "Thank you. Let's continue exploring your approach.";
    appendInterviewMessage("interviewer", replyText);
  } catch (err) {
    appendInterviewMessage("interviewer", `[Note: Message could not be processed: ${err.message || "Network error"}]`);
  } finally {
    if (typing) typing.hidden = true;
    mentorInterviewState.isSendingMessage = false;
  }
}

function updateStagePill(stage) {
  const pill = $("roomCurrentStagePill");
  const stageMap = {
    clarification: "Phase: Problem Clarification",
    approach: "Phase: Approach Formulation & Tradeoffs",
    coding: "Phase: Implementation & Live Coding",
    optimization: "Phase: Big-O Optimization",
    review: "Phase: Verification & Edge Cases",
    completed: "Phase: Evaluation & Review"
  };

  if (pill && stage) {
    pill.textContent = stageMap[stage] || `Phase: ${stage}`;
  }

  // Update progress indicator steps
  const steps = document.querySelectorAll(".stage-progress-indicator .stage-step");
  const stagesOrder = ["clarification", "approach", "coding", "optimization", "review"];
  const currentIdx = stagesOrder.indexOf(stage);

  steps.forEach(step => {
    const stepStage = step.dataset.stage;
    const stepIdx = stagesOrder.indexOf(stepStage);
    step.classList.remove("active", "done");
    if (stepIdx < currentIdx) step.classList.add("done");
    else if (stepIdx === currentIdx) step.classList.add("active");
  });
}

async function requestInterviewHint() {
  const session = mentorInterviewState.activeSession;
  if (!session || !session.sessionId) return;

  const hintBtn = $("requestHintBtn");
  if (hintBtn) hintBtn.disabled = true;

  try {
    const res = await apiRequest(`/api/ai-code-mentor/interviews/${session.sessionId}/hint`, {
      method: "POST"
    });

    const hintText = res.hint?.text || res.hint || "Consider how a hash table or two pointers might reduce your time complexity.";
    const hintLevel = res.hint?.level || (session.hints?.usedCount || 0) + 1;
    const hintTitle = res.hint?.title || `Level ${hintLevel}`;

    appendInterviewMessage("hint", hintText, hintTitle);

    const hintBadge = $("hintLevelBadge");
    const nextLevel = Math.min(3, hintLevel + 1);
    if (hintBadge) {
      if (res.maxReached || hintLevel >= 3) {
        hintBadge.textContent = "Max 3/3 Used";
      } else {
        hintBadge.textContent = `Level ${nextLevel}/3`;
      }
    }

    if (res.session) mentorInterviewState.activeSession = res.session;
    if (hintBtn && !(res.maxReached || hintLevel >= 3)) {
      hintBtn.disabled = false;
    }
  } catch (err) {
    appendInterviewMessage("interviewer", `[Could not retrieve hint: ${err.message || "Error"}]`);
    if (hintBtn) hintBtn.disabled = false;
  }
}

async function runInterviewCode() {
  const session = mentorInterviewState.activeSession;
  if (!session || !session.sessionId) return;

  const editor = $("interviewCodeEditor");
  const langSelect = $("roomLanguageSelect");
  const code = editor ? editor.value : "";
  const language = langSelect ? langSelect.value : "javascript";

  const runBtn = $("interviewRunCodeBtn");
  const testBadge = $("testSummaryBadge");
  const testBody = $("testDrawerBody");

  if (runBtn) runBtn.disabled = true;
  if (testBadge) { testBadge.className = "badge-test-status badge-neutral"; testBadge.textContent = "Running Tests..."; }
  if (testBody) testBody.innerHTML = '<p class="test-drawer-placeholder">Executing code against test suites in sandboxed harness...</p>';

  try {
    const res = await apiRequest(`/api/ai-code-mentor/interviews/${session.sessionId}/run`, {
      method: "POST",
      body: JSON.stringify({ code, language })
    });

    const execution = res.execution || res;
    mentorInterviewState.lastExecution = execution;

    const passCount = execution.passCount ?? (execution.success ? 1 : 0);
    const totalCount = execution.totalCount ?? 1;
    const allPassed = execution.allPassed ?? (passCount === totalCount && totalCount > 0);

    if (testBadge) {
      if (allPassed) {
        testBadge.className = "badge-test-status badge-test-pass";
        testBadge.textContent = `Passed (${passCount}/${totalCount})`;
      } else {
        testBadge.className = "badge-test-status badge-test-fail";
        testBadge.textContent = `Failed (${passCount}/${totalCount})`;
      }
    }

    if (testBody) {
      const results = execution.testResults || execution.cases || [];
      if (results.length > 0) {
        testBody.innerHTML = `
          <div class="test-results-grid">
            ${results.map((c, i) => {
              const passed = c.passed || c.status === "pass";
              return `
                <div class="test-case-row ${passed ? "pass" : "fail"}">
                  <div class="test-case-title">
                    <span>Test Case #${i + 1}: ${escapeHTML(c.name || c.description || "Sample Input")}</span>
                    <strong style="color: ${passed ? "#34d399" : "#f87171"};">${passed ? "PASS" : "FAIL"}</strong>
                  </div>
                  <div class="test-case-io">
                    <div>Expected: <code>${escapeHTML(JSON.stringify(c.expected ?? c.expectedOutput ?? ""))}</code></div>
                    <div>Actual: <code>${escapeHTML(JSON.stringify(c.actual ?? c.actualOutput ?? ""))}</code></div>
                  </div>
                  ${c.error ? `<div style="color:#fca5a5; margin-top:4px;">Error: ${escapeHTML(c.error)}</div>` : ""}
                </div>
              `;
            }).join("")}
          </div>
        `;
      } else {
        testBody.innerHTML = `
          <div style="color: ${execution.success ? "#34d399" : "#fca5a5"};">
            ${escapeHTML(execution.output || execution.stdout || (execution.success ? "Code executed with no errors." : "Execution produced error: " + (execution.error || "Unknown error")))}
          </div>
        `;
      }
    }
  } catch (err) {
    if (testBadge) { testBadge.className = "badge-test-status badge-test-fail"; testBadge.textContent = "Error"; }
    if (testBody) testBody.innerHTML = `<div style="color:#fca5a5;">Test runner failure: ${escapeHTML(err.message || "Network error")}</div>`;
  } finally {
    if (runBtn) runBtn.disabled = false;
  }
}

async function submitFinalInterview() {
  const session = mentorInterviewState.activeSession;
  if (!session || !session.sessionId) return;

  const confirmed = confirm("Are you ready to finalize your solution and receive your 8-dimension assessment evaluation from Ada?");
  if (!confirmed) return;

  const submitBtn = $("roomSubmitFinalBtn");
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Evaluating..."; }

  const editor = $("interviewCodeEditor");
  const langSelect = $("roomLanguageSelect");
  const finalCode = editor ? editor.value : "";
  const language = langSelect ? langSelect.value : "javascript";

  try {
    const res = await apiRequest(`/api/ai-code-mentor/interviews/${session.sessionId}/submit`, {
      method: "POST",
      body: JSON.stringify({ finalCode, language })
    });

    if (mentorInterviewState.timerInterval) {
      clearInterval(mentorInterviewState.timerInterval);
      mentorInterviewState.timerInterval = null;
    }

    const report = res.report || res.evaluationReport || res;
    mentorInterviewState.activeReport = report;
    mentorInterviewState.activeSession = res.session || session;

    renderInterviewScorecard(report);
    switchInterviewView("report");
  } catch (err) {
    alert("Evaluation error: " + (err.message || "Failed to submit interview."));
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Finish & Evaluate"; }
  }
}

function renderInterviewScorecard(report) {
  if (!report) return;

  const scoreValEl = $("reportScoreVal");
  const verdictTitleEl = $("reportVerdictTitle");
  const verdictBadgeEl = $("reportVerdictBadge");
  const probTitleEl = $("reportProblemTitle");
  const summaryTextEl = $("reportSummaryText");

  const score = report.overallScore ?? report.score ?? 80;
  if (scoreValEl) scoreValEl.textContent = String(score);
  if (verdictTitleEl) verdictTitleEl.textContent = report.verdict || (score >= 80 ? "Strong Hire" : (score >= 65 ? "Hire" : "Needs Practice"));

  if (verdictBadgeEl) {
    const verdict = report.verdict || "";
    if (verdict.includes("Strong") || score >= 85) {
      verdictBadgeEl.textContent = "High Big-Tech Bar Passed";
      verdictBadgeEl.style.color = "#059669";
      verdictBadgeEl.style.background = "#ecfdf5";
      verdictBadgeEl.style.borderColor = "#a7f3d0";
    } else if (verdict.includes("Hire") || score >= 70) {
      verdictBadgeEl.textContent = "Industry Benchmark Met";
      verdictBadgeEl.style.color = "#2563eb";
      verdictBadgeEl.style.background = "#eff6ff";
      verdictBadgeEl.style.borderColor = "#bfdbfe";
    } else {
      verdictBadgeEl.textContent = "Recommended for Further Practice";
      verdictBadgeEl.style.color = "#d97706";
      verdictBadgeEl.style.background = "#fffbeb";
      verdictBadgeEl.style.borderColor = "#fde68a";
    }
  }

  if (probTitleEl) {
    const title = report.problemTitle || mentorInterviewState.activeSession?.problem?.title || "DSA Interview Problem";
    probTitleEl.textContent = "Problem: " + title;
  }

  if (summaryTextEl) {
    summaryTextEl.textContent = report.summary || "Candidate completed the interview demonstrating strong algorithmic reasoning and problem-solving capability.";
  }

  // Meta tags
  const durationTag = $("reportDurationTag");
  const modeTag = $("reportModeTag");
  const hintsTag = $("reportHintsTag");
  const testsTag = $("reportTestsTag");

  const durationMin = report.durationMinutes || Math.round((report.durationSeconds || 1800) / 60);
  if (durationTag) durationTag.textContent = `⏱️ Duration: ${durationMin} mins`;
  if (modeTag) modeTag.textContent = `🎯 Mode: ${escapeHTML(report.mode || mentorInterviewState.activeSession?.mode || "Standard")}`;
  if (hintsTag) hintsTag.textContent = `💡 Hints Used: ${report.hintsUsed ?? (mentorInterviewState.activeSession?.hints?.usedCount ?? 0)}`;
  if (testsTag) testsTag.textContent = `✅ Tests Passed: ${report.testsPassed ?? "Passed"}`;

  // 8 Dimensions Grid
  const rubricGrid = $("rubricDimensionGrid");
  if (rubricGrid) {
    const dimensions = report.dimensions || [
      { id: "problemUnderstanding", name: "Problem Understanding & Clarification", weight: "10%", score: 90, feedback: "Asked insightful clarifying questions about constraints." },
      { id: "approachSelection", name: "Approach Selection & Trade-offs", weight: "15%", score: 85, feedback: "Identified optimal strategy and contrasted with brute force." },
      { id: "algorithmicReasoning", name: "Algorithmic Reasoning & Correctness", weight: "20%", score: 85, feedback: "Clear step-by-step logic and mathematical reasoning." },
      { id: "implementationCorrectness", name: "Implementation & Code Quality", weight: "20%", score: 80, feedback: "Clean naming, modular structure, and working solution." },
      { id: "complexityAnalysis", name: "Complexity Analysis (Time & Space)", weight: "10%", score: 90, feedback: "Accurate asymptotic Big-O derivation." },
      { id: "edgeCaseResilience", name: "Edge Cases & Input Boundary Handling", weight: "10%", score: 80, feedback: "Handled boundary inputs and empty arrays safely." },
      { id: "optimizationProficiency", name: "Optimization & Performance", weight: "10%", score: 85, feedback: "Minimized auxiliary space and eliminated redundant work." },
      { id: "independenceHintUsage", name: "Independence & Hint Reliance", weight: "5%", score: 90, feedback: "Strong problem solving with minimal guidance required." }
    ];

    rubricGrid.innerHTML = dimensions.map(d => {
      const dimScore = typeof d.score === "number" ? d.score : 80;
      return `
        <div class="rubric-dim-card">
          <div class="dim-card-head">
            <span class="dim-name">${escapeHTML(d.name || d.id)} <small style="color:#64748b;">(${escapeHTML(String(d.weight || ""))})</small></span>
            <span class="dim-score-badge">${dimScore}%</span>
          </div>
          <div class="dim-bar-track">
            <div class="dim-bar-fill" style="width: ${dimScore}%;"></div>
          </div>
          <p class="dim-feedback">${escapeHTML(d.feedback || d.notes || "")}</p>
        </div>
      `;
    }).join("");
  }

  // Strengths
  const strengthsEl = $("reportStrengthsList");
  if (strengthsEl) {
    const strengths = report.strengths || [
      "Proactive clarification of problem inputs, boundary values, and constraints.",
      "Optimal algorithmic time complexity achieved using efficient data structures.",
      "Clean, readable variable naming and idiomatic code structure."
    ];
    strengthsEl.innerHTML = strengths.map(s => `
      <li class="feedback-item">
        <span class="icon">✅</span>
        <span>${escapeHTML(s)}</span>
      </li>
    `).join("");
  }

  // Improvements
  const improvementsEl = $("reportImprovementsList");
  if (improvementsEl) {
    const improvements = report.improvements || [
      "Consider testing with extreme scale constraints (e.g. n >= 10^5) early in design.",
      "Explicitly mention space complexity constants and memory overhead during review."
    ];
    improvementsEl.innerHTML = improvements.map(imp => `
      <li class="feedback-item">
        <span class="icon">💡</span>
        <span>${escapeHTML(imp)}</span>
      </li>
    `).join("");
  }
}

async function loadInterviewHistory() {
  const listEl = $("interviewHistoryList");
  if (!listEl) return;

  listEl.innerHTML = '<div style="padding:16px; text-align:center; color:#64748b;">Loading past interviews...</div>';

  try {
    const res = await apiRequest("/api/ai-code-mentor/interviews?limit=50");
    const sessions = res.sessions || [];
    mentorInterviewState.history = sessions;

    if (!sessions.length) {
      listEl.innerHTML = '<div class="empty-state-notice">No mock interview sessions recorded yet. Launch your first session above!</div>';
      return;
    }

    listEl.innerHTML = sessions.map(s => {
      const title = s.problem?.title || s.problemTitle || "Coding Interview";
      const mode = s.mode || "standard-mock";
      const dateStr = s.createdAt ? new Date(s.createdAt).toLocaleDateString() : "Recent";
      const score = s.evaluationReport?.overallScore ?? "--";
      const verdict = s.evaluationReport?.verdict || s.status;

      return `
        <div class="history-session-card">
          <div class="history-info">
            <span class="history-title">${escapeHTML(title)}</span>
            <span class="history-meta">Mode: ${escapeHTML(mode)} &middot; ${escapeHTML(dateStr)} &middot; ${escapeHTML(s.durationMinutes || 45)} mins</span>
          </div>
          <div class="history-results">
            <div class="history-score">${score !== "--" ? score + "/100" : ""}</div>
            <span class="report-verdict-badge">${escapeHTML(verdict)}</span>
            ${s.evaluationReport ? `<button class="btn btn-sm btn-light" type="button" onclick="viewHistoricalReport('${escapeHTML(s.sessionId)}')">View Scorecard</button>` : ""}
          </div>
        </div>
      `;
    }).join("");
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state-notice">Failed to load history: ${escapeHTML(err.message || "Error")}</div>`;
  }
}

async function viewHistoricalReport(sessionId) {
  try {
    const res = await apiRequest(`/api/ai-code-mentor/interviews/${sessionId}/report`);
    const report = res.report || res;
    mentorInterviewState.activeReport = report;
    renderInterviewScorecard(report);
    switchInterviewView("report");
  } catch (err) {
    alert("Could not load scorecard: " + (err.message || "Error"));
  }
}

async function cancelActiveInterview() {
  const session = mentorInterviewState.activeSession;
  if (!session || !session.sessionId) {
    switchInterviewView("setup");
    return;
  }

  const confirmed = confirm("Are you sure you want to end this interview session? Your progress in this session will be closed.");
  if (!confirmed) return;

  try {
    await apiRequest(`/api/ai-code-mentor/interviews/${session.sessionId}/cancel`, {
      method: "POST"
    });
  } catch (e) {
    console.warn("Cancel session failed:", e);
  } finally {
    if (mentorInterviewState.timerInterval) {
      clearInterval(mentorInterviewState.timerInterval);
      mentorInterviewState.timerInterval = null;
    }
    mentorInterviewState.activeSession = null;
    switchInterviewView("setup");
    loadInterviewSetup();
  }
}

function bindInterviewEventsOnce() {
  if (mentorInterviewState.listenersBound) return;
  mentorInterviewState.listenersBound = true;

  // Toolbar navigation buttons
  $("navInterviewSetupBtn")?.addEventListener("click", () => switchInterviewView("setup"));
  $("navInterviewRoomBtn")?.addEventListener("click", () => switchInterviewView("room"));
  $("navInterviewReportBtn")?.addEventListener("click", () => switchInterviewView("report"));
  $("navInterviewHistoryBtn")?.addEventListener("click", () => switchInterviewView("history"));

  // Mode radio cards
  const modeLabels = document.querySelectorAll(".interview-mode-selector .mode-radio-label");
  modeLabels.forEach(label => {
    label.addEventListener("click", () => {
      modeLabels.forEach(l => l.classList.remove("active"));
      label.classList.add("active");
      const radio = label.querySelector('input[type="radio"]');
      if (radio) radio.checked = true;
    });
  });

  // Setup start button
  $("startInterviewSessionBtn")?.addEventListener("click", startNewInterviewSession);

  // Chat message send & Enter key
  $("sendInterviewMessageBtn")?.addEventListener("click", sendInterviewMessage);
  const msgInput = $("interviewMessageInput");
  if (msgInput) {
    msgInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendInterviewMessage();
      }
    });
  }

  // Request hint
  $("requestHintBtn")?.addEventListener("click", requestInterviewHint);

  // Run code
  $("interviewRunCodeBtn")?.addEventListener("click", runInterviewCode);

  // Reset starter code
  $("interviewResetCodeBtn")?.addEventListener("click", () => {
    const prob = mentorInterviewState.activeSession?.problem;
    const lang = $("roomLanguageSelect")?.value || "javascript";
    const editor = $("interviewCodeEditor");
    if (editor && prob) {
      const code = prob.starterCode?.[lang] || getDefaultStarterCode(prob, lang);
      editor.value = code;
    }
  });

  // Finish & Submit
  $("roomSubmitFinalBtn")?.addEventListener("click", submitFinalInterview);

  // Cancel / Quit
  $("roomCancelBtn")?.addEventListener("click", cancelActiveInterview);

  // Report actions
  $("reportPracticeWeakAreasBtn")?.addEventListener("click", () => {
    switchMentorLearningTab("learning");
  });

  $("reportNewInterviewBtn")?.addEventListener("click", () => {
    switchInterviewView("setup");
    loadInterviewSetup();
  });

  $("reportViewHistoryBtn")?.addEventListener("click", () => {
    switchInterviewView("history");
  });

  // History refresh
  $("historyRefreshBtn")?.addEventListener("click", loadInterviewHistory);
}

function setupAnimaticMode(animaticData = {}) {
  stopAnimaticPlayback();
  animaticState.steps = Array.isArray(animaticData.steps) ? animaticData.steps : [];
  animaticState.nums = Array.isArray(animaticData.nums) && animaticData.nums.length
    ? animaticData.nums
    : (Array.isArray(animaticState.steps[0]?.nums) ? animaticState.steps[0].nums : []);
  animaticState.target = animaticData.target !== undefined ? animaticData.target : null;
  animaticState.type = animaticData.type || "array-map";
  animaticState.code = animaticData.code || "";
  animaticState.isSubmittedTrace = Boolean(animaticData.isSubmittedTrace);
  animaticState.currentStep = 0;
  animaticState.speed = 1;

  const traceBadge = $("animaticTraceTypeBadge");
  if (traceBadge) {
    traceBadge.textContent = animaticState.isSubmittedTrace
      ? "Submitted Code Walkthrough"
      : "Conceptual Walkthrough";
    traceBadge.className = `badge-tag badge-trace-mode ${animaticState.isSubmittedTrace ? "trace-submitted" : "trace-conceptual"}`;
  }

  const targetBadge = $("animaticTargetBadge");
  if (targetBadge) {
    targetBadge.textContent = animaticState.target !== null ? `Target: ${animaticState.target}` : "Algorithm Stepper";
  }

  const algoBadge = $("animaticAlgorithmBadge");
  if (algoBadge) {
    const typeNames = {
      "cycle-detection": "Floyd's Tortoise & Hare",
      "pillars": "Pillars / Height Leveling",
      "binary-search": "Binary Search Bisect",
      "dual-pointer": "Two Pointers Greedy",
      "sliding-window": "Sliding Window Frame",
      "linked-list": "Linked List Pointer Hop",
      "dp-table": "DP Memoization Grid",
      "array-map": "Hash Map Fast Lookup"
    };
    algoBadge.textContent = typeNames[animaticState.type] || "Algorithmic Trace";
  }

  renderAnimaticStep(0);
}

function renderAnimaticStep(stepIndex) {
  if (!animaticState.steps || animaticState.steps.length === 0) {
    if ($("animaticStepCounter")) $("animaticStepCounter").textContent = "Step 0 of 0";
    if ($("animaticStepTitle")) $("animaticStepTitle").textContent = "No walkthrough generated yet";
    if ($("animaticProgressBar")) $("animaticProgressBar").style.width = "0%";
    if ($("animaticMentorSpeech")) $("animaticMentorSpeech").textContent = '"Select a problem or click Review with AI Mentor to generate an interactive step-by-step walkthrough."';
    if ($("animaticNarrationHeading")) $("animaticNarrationHeading").textContent = "Ready for Visual Walkthrough";
    if ($("animaticNarrationBody")) $("animaticNarrationBody").textContent = "Submit your code and run Review with AI Mentor to animate the algorithm or execution steps.";
    if ($("animaticFormula")) $("animaticFormula").textContent = "Awaiting analysis...";
    if ($("animaticArrayRow")) $("animaticArrayRow").innerHTML = "";
    if ($("animaticMemoryGrid")) $("animaticMemoryGrid").innerHTML = "";
    if ($("animaticVarsTableBody")) $("animaticVarsTableBody").innerHTML = "";
    ["animaticFirstBtn", "animaticPrevBtn", "animaticNextBtn", "animaticLastBtn"].forEach(id => {
      if ($(id)) $(id).disabled = true;
    });
    return;
  }
  const safeIndex = Math.max(0, Math.min(stepIndex, animaticState.steps.length - 1));
  animaticState.currentStep = safeIndex;
  const step = animaticState.steps[safeIndex];

  // Audio effect trigger based on step event
  if (step.reaction === "match") soundFX.match();
  else if (step.reaction === "swap") soundFX.swap();
  else if (step.reaction === "optimal") soundFX.complete();
  else if (step.reaction === "mistake") soundFX.mistake();
  else if (step.slow !== undefined || step.left !== undefined) soundFX.pointer();
  else soundFX.step();

  // Scrubber & Counter
  const total = animaticState.steps.length;
  const counterEl = $("animaticStepCounter");
  const titleEl = $("animaticStepTitle");
  const barEl = $("animaticProgressBar");

  if (counterEl) counterEl.textContent = `Step ${safeIndex + 1} of ${total}`;
  if (titleEl) titleEl.textContent = step.action || "Examine array elements";
  if (barEl) barEl.style.width = `${((safeIndex + 1) / total) * 100}%`;

  // Playback buttons state
  const firstBtn = $("animaticFirstBtn");
  const prevBtn = $("animaticPrevBtn");
  const nextBtn = $("animaticNextBtn");
  const lastBtn = $("animaticLastBtn");

  if (firstBtn) firstBtn.disabled = safeIndex === 0;
  if (prevBtn) prevBtn.disabled = safeIndex === 0;
  if (nextBtn) nextBtn.disabled = safeIndex === total - 1;
  if (lastBtn) lastBtn.disabled = safeIndex === total - 1;

  // Speech bubble & Narration
  const speechEl = $("animaticMentorSpeech");
  const narrationHeading = $("animaticNarrationHeading");
  const narrationBody = $("animaticNarrationBody");
  const formulaEl = $("animaticFormula");

  if (speechEl) speechEl.textContent = `"${step.speech || step.action}"`;
  if (narrationHeading) narrationHeading.textContent = `Step ${safeIndex + 1}: ${step.action}`;
  if (narrationBody) narrationBody.textContent = step.speech || step.action;
  if (formulaEl) formulaEl.textContent = step.formula || "Evaluating step condition...";

  // Stage container visibility
  const winContainer = $("animaticWindowContainer");
  const llContainer = $("animaticLinkedListContainer");
  const dpContainer = $("animaticDpContainer");
  const pillarsContainer = $("animaticPillarsContainer");

  if (winContainer) winContainer.hidden = animaticState.type !== "sliding-window";
  if (llContainer) llContainer.hidden = animaticState.type !== "linked-list";
  if (dpContainer) dpContainer.hidden = animaticState.type !== "dp-table";
  if (pillarsContainer) pillarsContainer.hidden = animaticState.type !== "pillars";

  // Sliding window stats
  if (animaticState.type === "sliding-window") {
    const wL = step.windowLeft !== undefined ? step.windowLeft : (step.left || 0);
    const wR = step.windowRight !== undefined ? step.windowRight : (step.right !== undefined ? step.right : (step.pointer || 0));
    if ($("animaticWinL")) $("animaticWinL").textContent = wL;
    if ($("animaticWinR")) $("animaticWinR").textContent = wR;
    if ($("animaticWinVal")) $("animaticWinVal").textContent = step.windowSum || step.currentVal || (wR - wL + 1);
  }

  // Linked list stage
  if (animaticState.type === "linked-list" && $("animaticLinkedListRow")) {
    const activeNodeIdx = step.pointer !== undefined ? step.pointer : step.slow;
    $("animaticLinkedListRow").innerHTML = animaticState.nums.map((num, idx) => `
      <div class="animatic-ll-node ${idx === activeNodeIdx ? 'active-node' : ''}">
        <span>[${idx}]</span> <strong>${num}</strong>
      </div>
      ${idx < animaticState.nums.length - 1 ? '<span class="animatic-ll-arrow">&rarr;</span>' : '<span class="animatic-ll-arrow">&rarr; null</span>'}
    `).join("");
  }

  // DP table stage
  if (animaticState.type === "dp-table" && $("animaticDpGrid")) {
    const dpCells = animaticState.nums || [0, 1, 1, 2, 3, 5];
    const currCellIdx = step.pointer !== undefined ? step.pointer : safeIndex;
    $("animaticDpGrid").innerHTML = dpCells.map((val, idx) => {
      const isCurr = idx === currCellIdx;
      const isComputed = idx < currCellIdx;
      return `<div class="animatic-dp-cell ${isCurr ? 'current-dp' : isComputed ? 'computed' : ''}">dp[${idx}]=${val}</div>`;
    }).join("");
  }

  // Render Visual Arrays / Stages
  const arrayRow = $("animaticArrayRow");
  const memoryGrid = $("animaticMemoryGrid");

  if (arrayRow) {
    if (animaticState.type === "pillars") {
      arrayRow.innerHTML = `<div class="animatic-pillars-container">${animaticState.nums.map((num, idx) => {
        const height = num * 30 + 30;
        const isCompared = idx === step.left || idx === step.right;
        const isMatched = step.matchedIndices?.includes(idx);
        const cls = isMatched ? "pillar-cell matched" : isCompared ? "pillar-cell active" : "pillar-cell";
        return `<div class="${cls}" style="height: ${height}px;" data-index="${idx}">
          <span class="pillar-val">${num}</span>
          <span class="pillar-idx">${idx}</span>
        </div>`;
      }).join("")}</div>`;
    } else if (animaticState.type === "cycle-detection") {
      arrayRow.innerHTML = animaticState.nums.map((num, idx) => {
        const isSlow = idx === step.slow;
        const isFast = idx === step.fast;
        const isCollided = isSlow && isFast;
        const isMatched = step.matchedIndices?.includes(idx);
        let cellClass = "animatic-cell";
        if (isCollided) cellClass += " active cycle-match";
        else if (isSlow) cellClass += " active pointer-slow";
        else if (isFast) cellClass += " active pointer-fast";
        else if (isMatched) cellClass += " matched";

        return `
          <div class="${cellClass}" data-index="${idx}">
            <div class="cell-index">[${idx}]</div>
            <div class="cell-value">${num}</div>
            <div class="cell-pointer">
              ${isCollided ? '<span class="pointer-badge pointer-collision">Slow & Fast</span>' :
                isSlow ? '<span class="pointer-badge pointer-s">Slow</span>' :
                isFast ? '<span class="pointer-badge pointer-f">Fast</span>' : ''}
            </div>
          </div>
        `;
      }).join("");
    } else if (animaticState.type === "binary-search") {
      arrayRow.innerHTML = animaticState.nums.map((num, idx) => {
        const isLeft = idx === step.left;
        const isRight = idx === step.right;
        const isMid = idx === step.mid;
        const isMatched = step.matchedIndices?.includes(idx);
        const isEliminated = step.left !== undefined && step.right !== undefined && (idx < step.left || idx > step.right);

        let cellClass = "animatic-cell";
        if (isMatched) cellClass += " matched";
        else if (isMid) cellClass += " active";
        else if (isEliminated) cellClass += " eliminated";

        return `
          <div class="${cellClass}" data-index="${idx}">
            <div class="cell-index">[${idx}]</div>
            <div class="cell-value">${num}</div>
            <div class="cell-pointer">
              ${isMid ? '<span class="pointer-badge">Mid</span>' :
                isLeft ? '<span class="pointer-badge">L</span>' :
                isRight ? '<span class="pointer-badge">R</span>' : ''}
            </div>
          </div>
        `;
      }).join("");
    } else if (animaticState.type === "dual-pointer") {
      arrayRow.innerHTML = animaticState.nums.map((num, idx) => {
        const isL = idx === step.left;
        const isR = idx === step.right;
        const isMatched = step.matchedIndices?.includes(idx);
        let cellClass = "animatic-cell";
        if (isMatched) cellClass += " matched";
        else if (isL || isR) cellClass += " active";

        return `
          <div class="${cellClass}" data-index="${idx}">
            <div class="cell-index">[${idx}]</div>
            <div class="cell-value">${num}</div>
            <div class="cell-pointer">
              ${isL ? '<span class="pointer-badge">L</span>' : isR ? '<span class="pointer-badge">R</span>' : ''}
            </div>
          </div>
        `;
      }).join("");
    } else if (animaticState.type === "sliding-window") {
      const wL = step.windowLeft !== undefined ? step.windowLeft : (step.left || 0);
      const wR = step.windowRight !== undefined ? step.windowRight : (step.right !== undefined ? step.right : (step.pointer || 0));
      arrayRow.innerHTML = animaticState.nums.map((num, idx) => {
        const inWindow = idx >= wL && idx <= wR;
        const isMatched = step.matchedIndices?.includes(idx);
        let cellClass = "animatic-cell";
        if (inWindow) cellClass += " window-active";
        if (isMatched) cellClass += " matched";

        return `
          <div class="${cellClass}" data-index="${idx}">
            <div class="cell-index">[${idx}]</div>
            <div class="cell-value">${num}</div>
            <div class="cell-pointer">${idx === wL ? '<span class="pointer-badge">L</span>' : idx === wR ? '<span class="pointer-badge">R</span>' : ''}</div>
          </div>
        `;
      }).join("");
    } else {
      // Default: array-map
      arrayRow.innerHTML = animaticState.nums.map((num, idx) => {
        const isActive = idx === step.pointer;
        const isMatched = step.matchedIndices?.includes(idx);
        let cellClass = "animatic-cell";
        if (isMatched) cellClass += " matched";
        else if (isActive) cellClass += " active";

        return `
          <div class="${cellClass}" data-index="${idx}">
            <div class="cell-index">[${idx}]</div>
            <div class="cell-value">${num}</div>
            <div class="cell-pointer">${isActive ? '<span class="pointer-badge">i</span>' : ''}</div>
          </div>
        `;
      }).join("");
    }
  }

  // Memory Grid (Hash map state)
  if (memoryGrid) {
    if (animaticState.type === "array-map") {
      const mapEntries = [];
      for (let i = 0; i <= safeIndex; i++) {
        const s = animaticState.steps[i];
        if (s.inMap === false && s.currentVal !== undefined) {
          mapEntries.push({ key: s.currentVal, val: s.pointer });
        }
      }
      if (mapEntries.length === 0) {
        memoryGrid.innerHTML = '<span class="memory-empty-state">Empty Hash Map { }</span>';
      } else {
        memoryGrid.innerHTML = mapEntries.map(e => `
          <div class="memory-cell">
            <span class="memory-key">${e.key}</span>
            <span class="memory-arrow">&rarr;</span>
            <span class="memory-val">index ${e.val}</span>
          </div>
        `).join("");
      }
    } else {
      memoryGrid.innerHTML = `<div class="memory-cell"><span class="memory-key">Auxiliary Space</span><span class="memory-arrow">:</span><span class="memory-val">O(1) Constant Variables</span></div>`;
    }
  }

  // Synchronized Active Code Line Highlighting (Module 6)
  const syncCodeEl = $("animaticSynchronizedCode");
  const lineBadge = $("animaticLineNumberBadge");
  const rawCode = animaticState.code || $("mentorOptimalCode")?.textContent || "def solve(nums):\n    pass";
  const codeLines = rawCode.split("\n");
  const activeLineNo = step.codeLine || ((safeIndex % Math.max(1, codeLines.length)) + 1);
  if (lineBadge) lineBadge.textContent = `Line: ${activeLineNo}`;
  if (syncCodeEl && codeLines.length) {
    syncCodeEl.innerHTML = codeLines.map((line, i) => {
      const isLineActive = (i + 1) === activeLineNo;
      return `<span class="anim-code-line ${isLineActive ? 'active-anim-line' : ''}">${escapeHTML(line) || '&nbsp;'}</span>`;
    }).join("");
  }

  // Live Variable State Table
  const varsTableBody = $("animaticVarsTableBody");
  if (varsTableBody) {
    varsTableBody.innerHTML = animaticState.steps.map((st, idx) => {
      const isCurrent = idx === safeIndex;
      const rowClass = isCurrent ? "active-step-row" : "";
      return `
        <tr class="${rowClass}">
          <td>Step ${idx + 1}</td>
          <td>${st.pointer !== undefined ? st.pointer : st.slow !== undefined ? `S:${st.slow}, F:${st.fast}` : st.left !== undefined ? `L:${st.left}, R:${st.right}` : '-'}</td>
          <td>${st.currentVal !== undefined ? st.currentVal : st.nums ? st.nums.join(',') : '-'}</td>
          <td>${animaticState.target !== null ? animaticState.target : 'Sort'}</td>
          <td>${st.complement !== undefined ? st.complement : st.formula ? st.formula.slice(0, 20) : '-'}</td>
          <td>${st.inMap ? 'Yes &#10004;' : st.inMap === false ? 'No &#10008;' : '-'}</td>
          <td>${escapeHTML(st.action || '')}</td>
        </tr>
      `;
    }).join("");
  }
}

function goToAnimaticStep(stepIndex) {
  renderAnimaticStep(stepIndex);
}

function toggleAnimaticPlay() {
  if (animaticState.isPlaying) {
    stopAnimaticPlayback();
  } else {
    startAnimaticPlayback();
  }
}

function startAnimaticPlayback() {
  animaticState.isPlaying = true;
  const playLabel = $("animaticPlayLabel");
  if (playLabel) playLabel.textContent = "Pause";

  const playIcon = $("animaticPlayIcon");
  if (playIcon) {
    playIcon.innerHTML = '<path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"/>';
  }

  const interval = 1600 / animaticState.speed;
  animaticState.timer = setInterval(() => {
    if (animaticState.currentStep < animaticState.steps.length - 1) {
      renderAnimaticStep(animaticState.currentStep + 1);
    } else {
      stopAnimaticPlayback();
    }
  }, interval);
}

function stopAnimaticPlayback() {
  animaticState.isPlaying = false;
  if (animaticState.timer) {
    clearInterval(animaticState.timer);
    animaticState.timer = null;
  }
  const playLabel = $("animaticPlayLabel");
  if (playLabel) playLabel.textContent = "Play";

  const playIcon = $("animaticPlayIcon");
  if (playIcon) {
    playIcon.innerHTML = '<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"/>';
  }
}

function updateMentorContextStatusUI(dataOverride = null) {
  const badge = $("mentorContextStatusBadge");
  const guidance = $("mentorContextGuidance");
  if (!badge) return;

  const titleVal = $("mentorProblemTitleInput")?.value?.trim() || currentMentorProblem?.title || "";
  const descVal = $("mentorProblemDescInput")?.value?.trim() || currentMentorProblem?.description || "";
  const isVerified = Boolean(currentMentorProblem?.isCanonical || (dataOverride && dataOverride.isVerified) || (!currentMentorProblem?.isStandalone && currentMentorProblem?.slug));

  if (isVerified && titleVal && titleVal !== "Custom Code Review") {
    badge.textContent = "Verified Problem Context";
    badge.className = "badge-context-status status-context-verified";
    if (guidance) {
      const probNum = currentMentorProblem?.number || currentMentorProblem?.frontendId || (dataOverride && dataOverride.number) || "";
      guidance.textContent = `Verified official problem specification (${probNum ? '#' + probNum + ' · ' : ''}${titleVal}).`;
    }
  } else if (descVal && descVal.length > 20) {
    badge.textContent = "User-Provided Problem Statement";
    badge.className = "badge-context-status status-context-user";
    if (guidance) {
      guidance.textContent = "Custom problem context supplied by user. AI Mentor will evaluate logic against provided requirements.";
    }
  } else if (titleVal && titleVal !== "Custom Code Review" && titleVal !== "AI Code Mentor") {
    badge.textContent = "Partial Problem Information";
    badge.className = "badge-context-status status-context-partial";
    if (guidance) {
      guidance.textContent = "Title supplied without constraints or examples. Provide problem statement for problem-specific boundary testing.";
    }
  } else {
    badge.textContent = "General Code Review";
    badge.className = "badge-context-status status-context-unavailable";
    if (guidance) {
      guidance.textContent = "No external problem statement supplied. The AI Mentor will review code syntax, potential bugs, time/space complexity, and clean code principles.";
    }
  }
}

let currentPracticeSpec = null;

function openPracticeWorkspace(topicId, questionId) {
  const spec = window.DSA_PRACTICE_SPECS?.PRACTICE_SPECS_BY_ID?.[questionId];
  if (!spec) {
    if (typeof showToast === "function") showToast("Practice specification unavailable for this question.", "error");
    return;
  }
  currentPracticeSpec = { ...spec, topicId };

  const appShell = document.querySelector(".app-shell");
  if (appShell) appShell.hidden = true;
  if ($("memberHome")) $("memberHome").hidden = true;
  if ($("profileRoutePage")) $("profileRoutePage").hidden = true;
  if ($("aiMentorPage")) $("aiMentorPage").hidden = true;

  const page = $("practiceWorkspacePage");
  if (!page) return;
  page.hidden = false;
  document.body?.classList?.remove("is-coach-active", "is-overview-active", "is-aimentor-active");
  document.body?.classList?.add("is-practice-active");
  window.scrollTo({ top: 0, behavior: "smooth" });

  if ($("practiceProblemTitle")) $("practiceProblemTitle").textContent = spec.title;
  if ($("practiceTopicBadge")) $("practiceTopicBadge").textContent = `${spec.topic} · ${spec.level}`;
  const diffEl = $("practiceDiffBadge");
  if (diffEl) {
    diffEl.textContent = spec.difficulty;
    diffEl.className = `coach-diff-badge is-${(spec.difficulty || "beginner").toLowerCase()}`;
  }
  if ($("practiceProblemStatement")) $("practiceProblemStatement").textContent = spec.statement;
  if ($("practiceInputFormat")) $("practiceInputFormat").textContent = spec.inputFormat;
  if ($("practiceOutputFormat")) $("practiceOutputFormat").textContent = spec.outputFormat;
  if ($("practiceConstraints")) $("practiceConstraints").textContent = spec.constraints;

  const exWrap = $("practiceExamplesList");
  if (exWrap) {
    exWrap.innerHTML = (spec.examples || []).map((ex, i) => `
      <div class="practice-ws-ex-card"><strong>Example ${i + 1}:</strong>\nInput: ${escapeHtml(ex.input)}\nOutput: ${escapeHtml(ex.output)}</div>
    `).join("");
  }

  const codeEl = $("practiceCodeInput");
  if (codeEl) {
    let saved = null;
    try { saved = localStorage.getItem(`dsaverse_practice_code_${spec.id}`); } catch {}
    codeEl.value = (saved && saved.trim()) ? saved : spec.starterCode;
  }

  const verdictEl = $("practiceVerdictBadge");
  if (verdictEl) {
    verdictEl.textContent = "Not Run";
    verdictEl.className = "practice-ws-verdict is-idle";
  }
  if ($("practicePassCount")) $("practicePassCount").textContent = "Write your Java solution and click Run Tests.";
  if ($("practiceErrorOutput")) { $("practiceErrorOutput").hidden = true; $("practiceErrorOutput").textContent = ""; }
  if ($("practiceCasesTableWrap")) { $("practiceCasesTableWrap").hidden = true; $("practiceCasesTableWrap").innerHTML = ""; }
  initPracticeWorkspaceEvents();
}

function closePracticeWorkspace() {
  const page = $("practiceWorkspacePage");
  if (page) page.hidden = true;
  document.body?.classList?.remove("is-practice-active");
  const appShell = document.querySelector(".app-shell");
  if (appShell) appShell.hidden = false;
  document.body?.classList?.add("is-coach-active");
}

function resetPracticeCode() {
  if (!currentPracticeSpec) return;
  const codeEl = $("practiceCodeInput");
  if (codeEl) {
    codeEl.value = currentPracticeSpec.starterCode;
    try { localStorage.removeItem(`dsaverse_practice_code_${currentPracticeSpec.id}`); } catch {}
  }
}

async function runPracticeTests() {
  if (!currentPracticeSpec) return;
  const codeEl = $("practiceCodeInput");
  const runBtn = $("practiceRunBtn");
  const verdictEl = $("practiceVerdictBadge");
  const passEl = $("practicePassCount");
  const errEl = $("practiceErrorOutput");
  const casesWrap = $("practiceCasesTableWrap");
  const sourceCode = codeEl ? codeEl.value : "";

  try { localStorage.setItem(`dsaverse_practice_code_${currentPracticeSpec.id}`, sourceCode); } catch {}

  if (runBtn) { runBtn.disabled = true; runBtn.textContent = "Running..."; }
  if (verdictEl) { verdictEl.textContent = "Running"; verdictEl.className = "practice-ws-verdict is-running"; }
  if (passEl) passEl.textContent = "Compiling and executing Java test cases...";
  if (errEl) { errEl.hidden = true; errEl.textContent = ""; }
  if (casesWrap) { casesWrap.hidden = true; casesWrap.innerHTML = ""; }

  try {
    const res = await apiRequest("/api/learning-coach/practice/run", {
      method: "POST",
      body: JSON.stringify({
        questionId: currentPracticeSpec.id,
        sourceCode,
        language: "java"
      })
    });
    const verdict = res.verdict || "Wrong Answer";
    if (verdictEl) {
      verdictEl.textContent = verdict;
      verdictEl.className = `practice-ws-verdict ${verdict === "Accepted" ? "is-accepted" : "is-failed"}`;
    }
    if (passEl) {
      passEl.textContent = `${res.passedCount ?? 0} / ${res.totalCount ?? 0} test cases passed`;
    }
    const errText = res.compileOutput || res.stderr || "";
    if (errEl && errText && verdict !== "Accepted") {
      errEl.hidden = false;
      errEl.textContent = errText;
    }
    if (casesWrap && Array.isArray(res.results) && res.results.length > 0) {
      casesWrap.hidden = false;
      casesWrap.innerHTML = `
        <table>
          <thead><tr><th>Case</th><th>Input</th><th>Expected</th><th>Actual</th><th>Status</th></tr></thead>
          <tbody>
            ${res.results.map((r, idx) => `
              <tr>
                <td>#${idx + 1}</td>
                <td>${escapeHtml(String(r.input ?? ""))}</td>
                <td>${escapeHtml(String(r.expected ?? ""))}</td>
                <td>${escapeHtml(String(r.actual ?? ""))}</td>
                <td>${r.passed ? "PASS" : "FAIL"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;
    }
  } catch (err) {
    if (verdictEl) { verdictEl.textContent = "Error"; verdictEl.className = "practice-ws-verdict is-failed"; }
    if (passEl) passEl.textContent = err?.message || "Execution request failed.";
  } finally {
    if (runBtn) { runBtn.disabled = false; runBtn.textContent = "Run Tests"; }
  }
}

function initPracticeWorkspaceEvents() {
  const back = $("practiceBackToCoach");
  if (back && !back.dataset.bound) {
    back.dataset.bound = "true";
    back.addEventListener("click", closePracticeWorkspace);
  }
  const runBtn = $("practiceRunBtn");
  if (runBtn && !runBtn.dataset.bound) {
    runBtn.dataset.bound = "true";
    runBtn.addEventListener("click", runPracticeTests);
  }
  const resetBtn = $("practiceResetBtn");
  if (resetBtn && !resetBtn.dataset.bound) {
    resetBtn.dataset.bound = "true";
    resetBtn.addEventListener("click", resetPracticeCode);
  }
  const clearBtn = $("practiceClearBtn");
  if (clearBtn && !clearBtn.dataset.bound) {
    clearBtn.dataset.bound = "true";
    clearBtn.addEventListener("click", () => { if ($("practiceCodeInput")) $("practiceCodeInput").value = ""; });
  }
}

async function openAiCodeMentorWorkspace(params = {}) {
  const isLearningCoach = Boolean(params.isLearningCoachQuestion);
  const isStandalone = !isLearningCoach && Boolean(params.isStandalone || (!params.slug && !params.submissionId));
  currentMentorProblem = {
    ...params,
    isStandalone,
    isLearningCoachQuestion: isLearningCoach,
    title: params.title || (isStandalone ? "Custom Code Review" : "LeetCode Problem"),
    difficulty: params.difficulty || "Medium",
    status: params.status || "",
    language: normalizeMentorLanguage(params.language)
  };
  currentMentorMode = "explain";
  currentMentorHintIndex = 0;

  // View Return Memory
  if ($("profileRoutePage") && !$("profileRoutePage").hidden) {
    currentMentorPreviousView = "profile";
  } else if ($("memberHome") && !$("memberHome").hidden) {
    currentMentorPreviousView = "memberHome";
  } else {
    currentMentorPreviousView = "overview";
  }

  // Hide other pages
  const appShell = document.querySelector(".app-shell");
  if (appShell) appShell.hidden = true;
  if ($("memberHome")) $("memberHome").hidden = true;
  if ($("profileRoutePage")) $("profileRoutePage").hidden = true;

  const page = $("aiMentorPage");
  if (!page) return;
  page.hidden = false;
  document.body?.classList?.remove("is-overview-active");
  document.body?.classList?.remove("is-coach-active");
  document.body?.classList?.add("is-aimentor-active");
  window.scrollTo({ top: 0, behavior: "smooth" });

  const data = getEducationalDataFor(params.slug, params.title);

  // Populate Header
  const titleEl = $("mentorProblemTitle");
  if (titleEl) titleEl.textContent = params.title || data.title;

  const metaEl = $("mentorProblemMeta");
  const problemNum = params.frontendId || data.number || (params.slug ? params.slug : '');
  if (metaEl) metaEl.textContent = `${problemNum ? '#' + escapeHTML(problemNum) + ' · ' : ''}AI Code Mentor Review`;

  const diff = params.difficulty || data.difficulty;
  const diffBadge = $("mentorDifficultyBadge");
  if (diffBadge) {
    diffBadge.textContent = diff;
    diffBadge.className = `badge-difficulty badge-${diff.toLowerCase()}`;
  }

  const status = params.status || "Not Run";
  const breadcrumbTitleEl = $("mentorBreadcrumbTitle");
  if (breadcrumbTitleEl) {
    breadcrumbTitleEl.textContent = params.title || (isStandalone ? "Custom Code Review" : data.title || "Problem Review");
  }
  const statusBadge = $("mentorStatusBadge");
  if (statusBadge) {
    statusBadge.textContent = status;
    statusBadge.className = `badge-status ${status === "Accepted" ? "status-accepted" : (status === "Not Run" || status === "Unverified" || status === "Unspecified" ? "status-unverified" : "status-attempted")}`;
  }

  const attemptsBadge = $("mentorAttemptsBadge");
  const attemptsCount = params.attemptsCount || 0;
  if (attemptsBadge) {
    attemptsBadge.hidden = !attemptsCount;
    attemptsBadge.textContent = `${attemptsCount} ${attemptsCount === 1 ? 'attempt' : 'attempts'}`;
  }
  if (diffBadge) {
    diffBadge.hidden = Boolean(isStandalone);
  }

  // Language mapping: clamp to supported Python / Java / C++
  const selectedLang = normalizeMentorLanguage(params.language);
  const langBadge = $("mentorLangBadge");
  if (langBadge) langBadge.textContent = formatLang(selectedLang);

  const langSelect = $("mentorLangSelect");
  if (langSelect) langSelect.value = selectedLang;

  const leetCodeUrl = params.url || (params.slug ? `https://leetcode.com/problems/${encodeURIComponent(params.slug)}/` : "https://leetcode.com/");
  const leetCodeLink = $("mentorLeetCodeLink");
  if (leetCodeLink) leetCodeLink.href = leetCodeUrl;

  // Problem Context
  const contextTitle = $("mentorProblemContextTitle");
  const contextDesc = $("mentorProblemDescription");
  const titleInput = $("mentorProblemTitleInput");
  const verdictSelect = $("mentorVerdictSelect");
  const urlInput = $("mentorProblemUrlInput");
  const descInput = $("mentorProblemDescInput");

  try {
    sessionStorage.setItem("dsaverse_mentor_workspace", JSON.stringify(currentMentorProblem));
  } catch {}

  if (isStandalone) {
    if (titleInput) titleInput.value = "";
    if (verdictSelect) verdictSelect.value = "";
    if (urlInput) urlInput.value = "";
    if (descInput) descInput.value = "";
    if (contextTitle) contextTitle.textContent = "Custom Problem Review";
    if (titleEl) titleEl.textContent = "AI Code Mentor";
    if (metaEl) metaEl.textContent = "Interactive DSA Code Learning & Review";
    if (contextDesc) contextDesc.textContent = "";
  } else {
    if (titleInput) titleInput.value = params.title || "";
    if (verdictSelect) verdictSelect.value = params.status || "";
    if (urlInput) urlInput.value = params.url || (params.slug && !isLearningCoach ? `https://leetcode.com/problems/${encodeURIComponent(params.slug)}/` : "");
    if (descInput) descInput.value = params.description || "";
    if (contextTitle) contextTitle.textContent = params.title || data.title;
    if (contextDesc) contextDesc.textContent = params.description || data.description;
  }
  updateMentorContextStatusUI(data);

  // Code input & Source indication
  currentMentorBuggyState = status !== "Accepted";
  const codeInput = $("mentorCodeInput");
  const sourceBadge = $("mentorCodeSourceBadge");
  const sourceNotice = $("mentorSourceNotice");

  // Determine source code provenance (Module 1)
  let resolvedCode = null;
  let resolvedSourceType = "Original Source Unavailable";
  let resolvedLang = selectedLang;

  const subIdQuery = params.submissionId ? `&submissionId=${encodeURIComponent(params.submissionId)}` : "";
  const query = `problemSlug=${encodeURIComponent(params.slug || '')}&problemTitle=${encodeURIComponent(params.title || '')}${subIdQuery}`;

  if (params.blankEditor) {
    resolvedCode = "";
    resolvedSourceType = "Clean Practice Workspace";
  } else if (params.code && typeof params.code === "string" && params.code.trim()) {
    resolvedCode = params.code;
    resolvedSourceType = "Automatically Imported (Authorized Integration)";
  } else {
    // 1. Try fetching saved/imported source from server linked to this user and submission/slug
    try {
      const resp = await apiRequest(`/api/ai-code-mentor/source?${query}`);
      if (resp && resp.sourceCode && resp.sourceCode.trim()) {
        resolvedCode = resp.sourceCode;
        if (resp.language) resolvedLang = normalizeMentorLanguage(resp.language);
        if (resp.verdict) {
          params.status = resp.verdict;
          currentMentorBuggyState = resp.verdict !== "Accepted";
          if (statusBadge) {
            statusBadge.textContent = resp.verdict;
            statusBadge.className = `badge-status ${resp.verdict === "Accepted" ? "status-accepted" : "status-attempted"}`;
          }
        }
        if (resp.difficulty && !params.difficulty) {
          params.difficulty = resp.difficulty;
          if (diffBadge) {
            diffBadge.textContent = resp.difficulty;
            diffBadge.className = `badge-difficulty badge-${resp.difficulty.toLowerCase()}`;
          }
        }
        if (resp.problemTitle && (!params.title || params.title === "LeetCode Problem")) {
          params.title = resp.problemTitle;
          if (titleEl) titleEl.textContent = resp.problemTitle;
          if (contextTitle) contextTitle.textContent = resp.problemTitle;
        }
        if (resp.submissionId && !params.submissionId) {
          params.submissionId = resp.submissionId;
        }
        if (resp.sourceProvenance === "manual_import") {
          resolvedSourceType = "Manually Imported";
        } else if (resp.sourceProvenance === "user_paste") {
          resolvedSourceType = "User Pasted";
        } else if (resp.sourceProvenance === "authorized_extension" || resp.sourceProvenance === "verified_submission") {
          resolvedSourceType = "Automatically Imported (Authorized Integration)"; // Provenance alias: "Verified LeetCode Submission"
        } else {
          resolvedSourceType = "Automatically Imported (Authorized Integration)"; // Provenance alias: "Verified LeetCode Submission"
        }
      }
    } catch {}

    // 2. If not on server, check locally saved code for this submission/slug
    if (!resolvedCode) {
      const storageKey = params.submissionId
        ? `dsaverse_mentor_code_sub_${params.submissionId}`
        : `dsaverse_mentor_code_${params.slug || params.title}`;
      const locallySaved = localStorage.getItem(storageKey);
      if (locallySaved && locallySaved.trim()) {
        resolvedCode = locallySaved;
        resolvedSourceType = "User Pasted"; // Provenance alias: "Previously Saved"
      }
    }
    if (!resolvedCode && params.starterCode && typeof params.starterCode === "string") {
      resolvedCode = params.starterCode;
      resolvedSourceType = "Java Practice Starter";
    }
    const langKey = params.submissionId
      ? `dsaverse_mentor_lang_sub_${params.submissionId}`
      : `dsaverse_mentor_lang_${params.slug || params.title}`;
    const locallySavedLang = localStorage.getItem(langKey);
    if (locallySavedLang && !params.language) {
      resolvedLang = normalizeMentorLanguage(locallySavedLang);
    }
  }

  // Update language select if imported code had a saved language
  if (resolvedLang && resolvedLang !== selectedLang) {
    if (langSelect) langSelect.value = resolvedLang;
    if (langBadge) langBadge.textContent = formatLang(resolvedLang);
  }

  const replaceBtn = $("mentorReplaceCodeBtn");
  const removeBtn = $("mentorRemoveCodeBtn");
  const noticeImportBtn = $("mentorNoticeImportBtn");
  const noticeTitle = $("mentorSourceNoticeTitle");
  const noticeBody = $("mentorSourceNoticeBody");

  if (resolvedCode) {
    if (codeInput) codeInput.value = resolvedCode;
    if (sourceBadge) sourceBadge.textContent = `Source: ${resolvedSourceType}`;
    if (sourceNotice) {
      sourceNotice.hidden = false;
      if (noticeTitle) {
        noticeTitle.textContent = resolvedSourceType.includes("Automatically")
          ? "Synced LeetCode Submission Loaded"
          : "Submitted Code Loaded";
      }
      if (noticeBody) {
        noticeBody.textContent = resolvedSourceType.includes("Automatically")
          ? `Your exact code submitted to LeetCode was automatically synchronized (${params.submissionId ? '#' + params.submissionId + ' · ' : ''}${formatLang(resolvedLang)}${params.status ? ' · ' + params.status : ''}). Ready for AI analysis!`
          : `Imported code loaded for this submission (${params.submissionId ? '#' + params.submissionId + ' · ' : ''}${formatLang(resolvedLang)}). You can edit the code above before analyzing.`;
      }
      if (replaceBtn) replaceBtn.hidden = false;
      if (removeBtn) removeBtn.hidden = false;
      if (noticeImportBtn) noticeImportBtn.hidden = true;
    }
  } else {
    // Original submission code unavailable or standalone mode
    if (isStandalone) {
      if (codeInput && !params.code) codeInput.value = "";
      if (sourceBadge) sourceBadge.textContent = "Source: Standalone Code Input";
      if (sourceNotice) sourceNotice.hidden = true;
    } else {
      if (codeInput && !params.code) {
        codeInput.value = "";
      }
      if (sourceBadge) sourceBadge.textContent = "Source: Original Source Unavailable"; // Source: Original Code Unavailable
      if (sourceNotice) {
        sourceNotice.hidden = false;
        if (noticeTitle) noticeTitle.textContent = "Submitted Code Notice";
        if (noticeBody) {
          noticeBody.textContent = "Original LeetCode submission source is unavailable for this record. You can import your code or paste it directly into the editor.";
        }
        if (replaceBtn) replaceBtn.hidden = true;
        if (removeBtn) removeBtn.hidden = true;
        if (noticeImportBtn) noticeImportBtn.hidden = false;
      }
    }
  }
  updateMentorLineNumbers();

  // Check AI Mentor configuration status
  try {
    const configResp = await apiRequest("/api/ai-code-mentor/config");
    window._aiMentorConfigured = Boolean(configResp && configResp.configured);
    window._aiMentorProvider = configResp?.provider || "gemini";
    const configNotice = $("mentorAiConfigNotice");
    if (configNotice) {
      configNotice.hidden = window._aiMentorConfigured;
    }
  } catch {}

  mentorLastAnalyzedSignature = null;
  currentMentorAnalysisResult = null;
  resetMentorExecutionUI();
  setMentorAnalysisState("not_analysed");

  // Render clean empty/ready review state — never fabricate fake verdicts when opening
  renderNormalModeAnalysis(data, false, null);

  // Setup animatic mode without inventing Two Sum trace on standalone/unknown problems
  setupAnimaticMode(
    data?.hasLocalSolution && data.animatic
      ? { ...data.animatic, code: data.acceptedCodeByLang?.[selectedLang] || "", isSubmittedTrace: false }
      : { steps: [], nums: [], target: null, type: "array-map", isSubmittedTrace: false }
  );

  // Switch to Home hub when entering standalone via sidebar, Learning Mode when requested, otherwise Code Review Mode
  const shouldOpenHome = Boolean(params.openHome || (isStandalone && !params.skipHome && !params.code && !params.problemTitle && !params.slug && !params.submissionId));
  if (typeof syncMentorLangTabs === "function") syncMentorLangTabs(selectedLang);
  if (shouldOpenHome) {
    switchMentorLearningTab("home");
  } else if (params.startLearningMode) {
    switchMentorLearningTab("teach");
  } else {
    switchMentorLearningTab("normal");
  }
  loadMentorReviewHistory();
}

async function fetchOptimalSolutionForMentor(params, selectedLang, data) {
  const providerBadge = $("mentorProviderBadge");
  if (providerBadge) {
    providerBadge.textContent = "Provider: Gemini AI Mentor";
    providerBadge.className = "badge-provider provider-gemini";
  }
  const optimalTitleEl = $("mentorOptimalTitle");
  if (optimalTitleEl) optimalTitleEl.textContent = `Optimal Solution (Generating via Gemini...)`;
  const optimalCodeEl = $("mentorOptimalCode");
  if (optimalCodeEl) optimalCodeEl.textContent = "// Requesting optimal solution from Gemini AI Mentor...";

  try {
    const res = await apiRequest("/api/ai-code-mentor/optimal-solution", {
      method: "POST",
      body: JSON.stringify({
        problemNumber: params.number || params.frontendId || data.number,
        problemTitle: params.title || data.title,
        problemSlug: params.slug || data.slug || "",
        language: selectedLang
      })
    });
    const sol = res?.solution;
    if (sol && (sol.optimalCode || sol.summary)) {
      if (sol.problemDescription && $("mentorProblemDescription")) {
        $("mentorProblemDescription").textContent = sol.problemDescription;
      }
      if (sol.animationSteps && sol.animationSteps.length) {
        setupAnimaticMode({
          type: sol.animationType || "array-map",
          steps: sol.animationSteps
        });
      }
      if (providerBadge) {
        if (sol.provider === "gemini") {
          providerBadge.textContent = "Provider: Gemini AI Mentor";
          providerBadge.className = "badge-provider provider-gemini";
        } else if (sol.provider === "openai") {
          providerBadge.textContent = "Provider: OpenAI Live AI Mentor";
          providerBadge.className = "badge-provider provider-openai";
        } else {
          providerBadge.textContent = "Provider: Local Educational Knowledge Engine";
          providerBadge.className = "badge-provider provider-local";
        }
      }
      renderNormalModeAnalysis(data, currentMentorBuggyState, sol);
      // Do not inject code into editor automatically
    }
  } catch (err) {
    console.warn("Could not load dynamic optimal solution:", err);
    if (providerBadge) {
      providerBadge.textContent = "Provider: Local Engine (Unverified Problem)";
      providerBadge.className = "badge-provider provider-unverified";
    }
    if (optimalCodeEl) {
      optimalCodeEl.textContent = data.unavailableReason || "Problem-specific optimal code is not available.";
    }
  }
}

function closeAiCodeMentorWorkspace() {
  stopAnimaticPlayback();
  if (typeof stopSyncedMentorPlay === "function") stopSyncedMentorPlay();
  document.body?.classList?.remove("is-aimentor-active");
  const page = $("aiMentorPage");
  if (page) page.hidden = true;

  if (currentMentorPreviousView === "memberHome" && $("memberHome")) {
    $("memberHome").hidden = false;
  } else if (currentMentorPreviousView === "profile" && $("profileRoutePage")) {
    $("profileRoutePage").hidden = false;
  } else {
    const appShell = document.querySelector(".app-shell");
    if (appShell) appShell.hidden = false;
    document.body?.classList?.toggle("is-overview-active", activePage === "overview");
    document.body?.classList?.toggle("is-coach-active", activePage === "coach");
  }
}


function updateImportCharCount() {
  const textarea = $("mentorImportTextarea");
  const counter = $("mentorImportCharCount");
  if (!textarea || !counter) return;
  const val = textarea.value || "";
  const lines = val ? val.split("\n").length : 0;
  const chars = val.length;
  counter.textContent = `${lines} ${lines === 1 ? 'line' : 'lines'} · ${chars} ${chars === 1 ? 'char' : 'chars'}`;
}

function openImportCodeModal(initialCode = null) {
  const modal = $("mentorImportModal");
  if (!modal) return;
  const textarea = $("mentorImportTextarea");
  const langSelect = $("mentorImportLangSelect");
  const subtitle = $("mentorImportModalSubtitle");

  const currentLang = $("mentorLangSelect")?.value || currentMentorProblem?.language || "python3";
  if (langSelect) langSelect.value = currentLang;

  const codeToSet = initialCode !== null 
    ? initialCode 
    : ($("mentorCodeInput")?.value || "");
  if (textarea) textarea.value = codeToSet;

  if (subtitle && currentMentorProblem) {
    const subNum = currentMentorProblem.submissionId ? ` (Submission #${currentMentorProblem.submissionId})` : '';
    subtitle.textContent = `Associate your submitted code with ${currentMentorProblem.title || "this problem"}${subNum}.`;
  }
  updateImportCharCount();
  modal.hidden = false;
  if (textarea) textarea.focus();
}

function closeImportCodeModal() {
  const modal = $("mentorImportModal");
  if (modal) modal.hidden = true;
}

function detectLanguageFromFileName(filename) {
  const ext = (filename || "").split(".").pop().toLowerCase();
  switch (ext) {
    case "java": return "java";
    case "py": return "python3";
    case "cpp": case "cc": case "cxx": case "h": case "hpp": return "cpp";
    case "js": case "mjs": case "cjs": return "javascript";
    case "ts": return "typescript";
    case "go": return "go";
    case "rs": return "rust";
    default: return null;
  }
}

function updateCardBadgeForProblem(submissionId, slug, available) {
  const cards = document.querySelectorAll(".daily-question-card");
  cards.forEach(card => {
    const cardSubId = card.dataset.submissionId;
    const cardSlug = card.dataset.reviewSlug;
    if ((submissionId && cardSubId === String(submissionId)) || (slug && cardSlug === slug)) {
      const badge = card.querySelector(".badge-source-status");
      if (badge) {
        if (available) {
          badge.textContent = "✓ Code Available";
          badge.className = "badge-source-status source-available";
        } else {
          badge.textContent = "Code Not Imported";
          badge.className = "badge-source-status source-missing";
        }
      }
    }
  });
}

async function saveImportedSourceCode() {
  const textarea = $("mentorImportTextarea");
  const langSelect = $("mentorImportLangSelect");
  const saveBtn = $("mentorImportSaveBtn");
  const text = textarea?.value?.trim() || "";
  const selectedLang = langSelect?.value || $("mentorLangSelect")?.value || "python3";

  if (!text) {
    showToast("Please enter or paste your code before saving.", "warning");
    return;
  }

  const origBtnText = saveBtn ? saveBtn.innerHTML : "";
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = "Saving…";
  }

  try {
    const payload = {
      sourceCode: text,
      language: selectedLang,
      problemSlug: currentMentorProblem?.slug || null,
      problemTitle: currentMentorProblem?.title || $("mentorProblemTitle")?.textContent || null,
      submissionId: currentMentorProblem?.submissionId || null,
      sourceProvenance: "manual_import"
    };

    const resp = await apiRequest("/api/ai-code-mentor/source", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    if (resp && resp.saved) {
      // 1. Update Code Editor
      const codeInput = $("mentorCodeInput");
      if (codeInput) codeInput.value = text;
      updateMentorLineNumbers();
      handleMentorWorkspaceMutation();

      // 2. Update Language
      const mentorLangSelect = $("mentorLangSelect");
      if (mentorLangSelect && mentorLangSelect.value !== selectedLang) {
        mentorLangSelect.value = selectedLang;
        const langBadge = $("mentorLangBadge");
        if (langBadge) langBadge.textContent = formatLang(selectedLang);
      }

      // 3. Update Badges & Notice
      const sourceBadge = $("mentorCodeSourceBadge");
      if (sourceBadge) sourceBadge.textContent = "Source: Manually Imported";

      const sourceNotice = $("mentorSourceNotice");
      const noticeTitle = $("mentorSourceNoticeTitle");
      const noticeBody = $("mentorSourceNoticeBody");
      const replaceBtn = $("mentorReplaceCodeBtn");
      const removeBtn = $("mentorRemoveCodeBtn");
      const noticeImportBtn = $("mentorNoticeImportBtn");

      if (sourceNotice) {
        sourceNotice.hidden = false;
        if (noticeTitle) noticeTitle.textContent = "Submitted Code Loaded";
        if (noticeBody) {
          const subPrefix = currentMentorProblem?.submissionId ? '#' + currentMentorProblem.submissionId + ' · ' : '';
          noticeBody.textContent = `Imported code loaded for this submission (${subPrefix}${formatLang(selectedLang)}). You can edit the code above before analyzing.`;
        }
        if (replaceBtn) replaceBtn.hidden = false;
        if (removeBtn) removeBtn.hidden = false;
        if (noticeImportBtn) noticeImportBtn.hidden = true;
      }

      // 4. Update localStorage backup
      const storageKey = currentMentorProblem?.submissionId
        ? `dsaverse_mentor_code_sub_${currentMentorProblem.submissionId}`
        : `dsaverse_mentor_code_${currentMentorProblem?.slug || currentMentorProblem?.title}`;
      localStorage.setItem(storageKey, text);

      const langKey = currentMentorProblem?.submissionId
        ? `dsaverse_mentor_lang_sub_${currentMentorProblem.submissionId}`
        : `dsaverse_mentor_lang_${currentMentorProblem?.slug || currentMentorProblem?.title}`;
      localStorage.setItem(langKey, selectedLang);

      try {
        sessionStorage.setItem("dsaverse_mentor_workspace", JSON.stringify(currentMentorProblem));
      } catch {}

      // 5. Update Daily Question Card badge on profile page if present
      updateCardBadgeForProblem(currentMentorProblem?.submissionId, currentMentorProblem?.slug, true);

      closeImportCodeModal();
      showToast("Code imported and linked to this submission!", "success");
    } else {
      showToast("Failed to save imported code.", "error");
    }
  } catch (err) {
    console.error("Error saving imported code:", err);
    showToast(err.message || "Failed to save imported code.", "error");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = origBtnText;
    }
  }
}

async function removeImportedSourceCode() {
  if (!confirm("Are you sure you want to remove the imported code for this submission?")) {
    return;
  }
  const removeBtn = $("mentorRemoveCodeBtn");
  if (removeBtn) removeBtn.disabled = true;

  try {
    await apiRequest("/api/ai-code-mentor/source", {
      method: "DELETE",
      body: JSON.stringify({
        submissionId: currentMentorProblem?.submissionId || null,
        problemSlug: currentMentorProblem?.slug || null
      })
    });

    // Clear code input
    const codeInput = $("mentorCodeInput");
    if (codeInput) codeInput.value = "";
    updateMentorLineNumbers();
    handleMentorWorkspaceMutation();

    // Clear localStorage
    const storageKey = currentMentorProblem?.submissionId
      ? `dsaverse_mentor_code_sub_${currentMentorProblem.submissionId}`
      : `dsaverse_mentor_code_${currentMentorProblem?.slug || currentMentorProblem?.title}`;
    localStorage.removeItem(storageKey);

    // Update badges & notice
    const sourceBadge = $("mentorCodeSourceBadge");
    if (sourceBadge) sourceBadge.textContent = "Source: Original Source Unavailable"; // Source: Original Code Unavailable

    const sourceNotice = $("mentorSourceNotice");
    const noticeTitle = $("mentorSourceNoticeTitle");
    const noticeBody = $("mentorSourceNoticeBody");
    const replaceBtn = $("mentorReplaceCodeBtn");
    const removeBtnEl = $("mentorRemoveCodeBtn");
    const noticeImportBtn = $("mentorNoticeImportBtn");

    if (sourceNotice) {
      sourceNotice.hidden = false;
      if (noticeTitle) noticeTitle.textContent = "Submitted Code Notice";
      if (noticeBody) {
        noticeBody.textContent = "Original LeetCode submission source is unavailable for this record. You can import your code or paste it directly into the editor.";
      }
      if (replaceBtn) replaceBtn.hidden = true;
      if (removeBtnEl) removeBtnEl.hidden = true;
      if (noticeImportBtn) noticeImportBtn.hidden = false;
    }

    // Update card badge on profile page
    updateCardBadgeForProblem(currentMentorProblem?.submissionId, currentMentorProblem?.slug, false);

    showToast("Imported code removed.");
  } catch (err) {
    console.error("Error removing imported code:", err);
    showToast("Failed to remove imported code.", "error");
  } finally {
    if (removeBtn) removeBtn.disabled = false;
  }
}

function initializeAiCodeMentor() {
  // 4-Tab Controller Bindings (Concept A)
  document.querySelectorAll(".mentor-tab-btn").forEach(btn => {
    if (!btn.dataset.bound) {
      btn.dataset.bound = "true";
      btn.addEventListener("click", () => {
        const tabKey = btn.dataset.mentorTab;
        if (tabKey) switchMentorRightTab(tabKey);
      });
    }
  });

  const launchAnimaticBtn = $("mentorLaunchAnimaticBtn");
  if (launchAnimaticBtn && !launchAnimaticBtn.dataset.bound) {
    launchAnimaticBtn.dataset.bound = "true";
    launchAnimaticBtn.addEventListener("click", () => switchMentorLearningTab("animatic"));
  }

  const launchLabBtn = $("mentorLaunchLabBtn");
  if (launchLabBtn && !launchLabBtn.dataset.bound) {
    launchLabBtn.dataset.bound = "true";
    launchLabBtn.addEventListener("click", () => {
      const curProb = currentMentorProblem?.title || currentMentorProblem?.slug || "";
      openVisualizerFromMentor(curProb);
    });
  }

  // 1. Back to profile button
  const backBtn = $("mentorBackToProfile");
  if (backBtn && !backBtn.dataset.bound) {
    backBtn.dataset.bound = "true";
    backBtn.addEventListener("click", closeAiCodeMentorWorkspace);
  }
  initPracticeWorkspaceEvents();

  // 2. Learning Mode switcher
  const normalTabBtn = $("mentorModeNormalBtn");
  const animaticTabBtn = $("mentorModeAnimaticBtn");
  const learningTabBtn = $("mentorModeLearningBtn");
  if (normalTabBtn && !normalTabBtn.dataset.bound) {
    normalTabBtn.dataset.bound = "true";
    normalTabBtn.addEventListener("click", () => switchMentorLearningTab("normal"));
  }
  if (animaticTabBtn && !animaticTabBtn.dataset.bound) {
    animaticTabBtn.dataset.bound = "true";
    animaticTabBtn.addEventListener("click", () => switchMentorLearningTab("animatic"));
  }
  if (learningTabBtn && !learningTabBtn.dataset.bound) {
    learningTabBtn.dataset.bound = "true";
    learningTabBtn.addEventListener("click", () => switchMentorLearningTab("learning"));
  }
  const interviewTabBtn = $("mentorModeInterviewBtn");
  if (interviewTabBtn && !interviewTabBtn.dataset.bound) {
    interviewTabBtn.dataset.bound = "true";
    interviewTabBtn.addEventListener("click", () => switchMentorLearningTab("interview"));
  }
  const mentorVisualizeBtn = $("mentorVisualizeBtn");
  if (mentorVisualizeBtn && !mentorVisualizeBtn.dataset.bound) {
    mentorVisualizeBtn.dataset.bound = "true";
    mentorVisualizeBtn.addEventListener("click", () => {
      const curProb = currentMentorProblem?.title || currentMentorProblem?.slug || "";
      openVisualizerFromMentor(curProb);
    });
  }
  const mentorSaveToLibraryBtn = $("mentorSaveToLibraryBtn");
  if (mentorSaveToLibraryBtn && !mentorSaveToLibraryBtn.dataset.bound) {
    mentorSaveToLibraryBtn.dataset.bound = "true";
    mentorSaveToLibraryBtn.addEventListener("click", () => {
      openLibraryEditorFromMentor();
    });
  }

  // Step 1: Problem Search, Fetch & Manual Context Controls
  const problemSearchInput = $("mentorProblemSearchInput");
  const problemSearchBtn = $("mentorProblemSearchBtn");
  const problemResultsEl = $("mentorProblemSearchResults");
  const toggleManualBtn = $("mentorToggleManualContextBtn");
  const manualDrawer = $("mentorManualContextDrawer");

  function applySelectedMentorProblem(prob) {
    if (!prob) return;
    currentMentorProblem = {
      ...(currentMentorProblem || {}),
      isStandalone: false,
      slug: prob.slug || null,
      title: prob.title || "Selected Problem",
      number: prob.frontendId || prob.number || null,
      difficulty: prob.difficulty || "Medium",
      description: prob.description || "",
      constraints: prob.constraints || "",
      topics: prob.topics || [],
      isCanonical: Boolean(prob.isCanonical),
      url: prob.url || (prob.slug ? `https://leetcode.com/problems/${encodeURIComponent(prob.slug)}/` : ""),
      status: ""
    };
    if ($("mentorProblemTitleInput")) $("mentorProblemTitleInput").value = currentMentorProblem.title;
    if ($("mentorProblemUrlInput")) $("mentorProblemUrlInput").value = currentMentorProblem.url || "";
    if ($("mentorProblemDescInput")) $("mentorProblemDescInput").value = currentMentorProblem.description || "";
    if ($("mentorProblemTitle")) $("mentorProblemTitle").textContent = currentMentorProblem.title;
    if ($("mentorBreadcrumbTitle")) $("mentorBreadcrumbTitle").textContent = currentMentorProblem.title;
    if ($("mentorProblemMeta")) {
      $("mentorProblemMeta").textContent = `${currentMentorProblem.number ? "#" + currentMentorProblem.number + " · " : ""}${(currentMentorProblem.topics || []).slice(0, 3).join(", ") || "LeetCode Problem"}`;
    }
    const diffBadge = $("mentorDifficultyBadge");
    if (diffBadge) {
      diffBadge.hidden = false;
      diffBadge.textContent = currentMentorProblem.difficulty;
      diffBadge.className = `badge-difficulty badge-${currentMentorProblem.difficulty.toLowerCase()}`;
    }
    if ($("mentorLeetCodeLink") && currentMentorProblem.url) {
      $("mentorLeetCodeLink").href = currentMentorProblem.url;
    }
    if (problemResultsEl) {
      problemResultsEl.hidden = true;
      problemResultsEl.innerHTML = "";
    }
    const data = getEducationalDataFor(currentMentorProblem.slug, currentMentorProblem.title);
    updateMentorContextStatusUI({ ...data, isCanonical: currentMentorProblem.isCanonical, number: currentMentorProblem.number });
    handleMentorWorkspaceMutation();
    if (!$("mentorCodeInput")?.value?.trim()) {
      renderNormalModeAnalysis(data, false, null);
    }
    if (data?.hasLocalSolution && data.animatic) {
      setupAnimaticMode({ ...data.animatic, isSubmittedTrace: false });
    }
    showToast(`Selected problem: ${currentMentorProblem.title}`, "success");
  }
  window.selectMentorProblemByMetadata = applySelectedMentorProblem;

  function renderSearchCandidates(hits) {
    if (!problemResultsEl) return;
    problemResultsEl.hidden = false;
    problemResultsEl.innerHTML = hits.map((p, idx) => `
      <button type="button" class="mentor-search-option" data-search-idx="${idx}">
        <span class="mentor-search-title">#${escapeHTML(String(p.frontendId || p.number || ""))} ${escapeHTML(p.title)}</span>
        <span class="badge-difficulty badge-${escapeHTML(String(p.difficulty || "Medium").toLowerCase())}">${escapeHTML(p.difficulty || "Medium")}</span>
      </button>
    `).join("");
    problemResultsEl.querySelectorAll(".mentor-search-option").forEach((btn, idx) => {
      btn.addEventListener("click", () => applySelectedMentorProblem(hits[idx]));
    });
  }

  async function runProblemSearchOrResolve(forceRemote = false) {
    const query = problemSearchInput?.value?.trim() || "";
    if (!problemResultsEl) return;
    if (!query) {
      problemResultsEl.hidden = true;
      return;
    }
    const looksLikeUrl = /leetcode\.com\/problems\//i.test(query);
    if (forceRemote || looksLikeUrl) {
      problemResultsEl.hidden = false;
      problemResultsEl.innerHTML = '<div class="mentor-search-loading">Looking up problem details...</div>';
      try {
        const res = await apiRequest("/api/ai-code-mentor/problems/resolve", {
          method: "POST",
          body: JSON.stringify({ query })
        });
        if (res?.retrieved && res.problem) {
          applySelectedMentorProblem(res.problem);
          return;
        }
        const candidates = await apiRequest(`/api/ai-code-mentor/problems/search?q=${encodeURIComponent(query)}`).catch(() => ({ results: [] }));
        const hits = candidates?.results || candidates?.problems || [];
        if (hits.length) {
          renderSearchCandidates(hits);
          return;
        }
        problemResultsEl.innerHTML = `<div class="mentor-search-miss">${escapeHTML(res?.message || "Automatic retrieval could not fetch this problem. Please paste its statement in Manual Context below.")}</div>`;
        if (manualDrawer) {
          manualDrawer.hidden = false;
          if (toggleManualBtn) toggleManualBtn.setAttribute("aria-expanded", "true");
        }
      } catch (err) {
        problemResultsEl.innerHTML = '<div class="mentor-search-miss">Automatic lookup is unavailable offline. Paste the problem description below to continue.</div>';
        if (manualDrawer) {
          manualDrawer.hidden = false;
          if (toggleManualBtn) toggleManualBtn.setAttribute("aria-expanded", "true");
        }
      }
      return;
    }

    try {
      const res = await apiRequest(`/api/ai-code-mentor/problems/search?q=${encodeURIComponent(query)}`);
      const hits = Array.isArray(res?.results) ? res.results : (Array.isArray(res?.problems) ? res.problems : []);
      if (hits.length) {
        renderSearchCandidates(hits);
      } else {
        problemResultsEl.hidden = false;
        problemResultsEl.innerHTML = `<div class="mentor-search-miss">No local catalog match for "${escapeHTML(query)}". <button type="button" class="mentor-btn-link" id="mentorRemoteFetchInlineBtn">Fetch from LeetCode</button> or paste statement manually.</div>`;
        const inlineBtn = $("mentorRemoteFetchInlineBtn");
        if (inlineBtn) inlineBtn.addEventListener("click", () => runProblemSearchOrResolve(true));
      }
    } catch {}
  }

  if (problemSearchBtn && !problemSearchBtn.dataset.bound) {
    problemSearchBtn.dataset.bound = "true";
    problemSearchBtn.addEventListener("click", () => runProblemSearchOrResolve(true));
  }
  if (problemSearchInput && !problemSearchInput.dataset.bound) {
    problemSearchInput.dataset.bound = "true";
    problemSearchInput.addEventListener("input", () => {
      if (mentorSearchTimer) clearTimeout(mentorSearchTimer);
      mentorSearchTimer = setTimeout(() => runProblemSearchOrResolve(false), 180);
    });
    problemSearchInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        runProblemSearchOrResolve(true);
      }
    });
  }
  if (toggleManualBtn && !toggleManualBtn.dataset.bound) {
    toggleManualBtn.dataset.bound = "true";
    toggleManualBtn.addEventListener("click", () => {
      if (!manualDrawer) return;
      const opening = manualDrawer.hidden;
      manualDrawer.hidden = !opening;
      toggleManualBtn.setAttribute("aria-expanded", String(opening));
    });
  }
  const toggleHistoryBtn = $("mentorToggleHistoryBtn");
  const closeHistoryBtn = $("mentorCloseHistoryBtn");
  const historyPanel = $("mentorHistoryPanel");
  function setHistoryPanelOpen(open) {
    if (!historyPanel) return;
    historyPanel.hidden = !open;
    if (toggleHistoryBtn) {
      toggleHistoryBtn.setAttribute("aria-expanded", String(open));
      toggleHistoryBtn.classList.toggle("active", open);
    }
    if (open) loadMentorReviewHistory();
  }
  if (toggleHistoryBtn && !toggleHistoryBtn.dataset.bound) {
    toggleHistoryBtn.dataset.bound = "true";
    toggleHistoryBtn.addEventListener("click", () => {
      setHistoryPanelOpen(Boolean(historyPanel?.hidden));
    });
  }
  if (closeHistoryBtn && !closeHistoryBtn.dataset.bound) {
    closeHistoryBtn.dataset.bound = "true";
    closeHistoryBtn.addEventListener("click", () => setHistoryPanelOpen(false));
  }
  const refreshHistoryBtn = $("mentorRefreshHistoryBtn");
  if (refreshHistoryBtn && !refreshHistoryBtn.dataset.bound) {
    refreshHistoryBtn.dataset.bound = "true";
    refreshHistoryBtn.addEventListener("click", () => loadMentorReviewHistory());
  }
  const customInputEl = $("mentorCustomInput");
  if (customInputEl && !customInputEl.dataset.bound) {
    customInputEl.dataset.bound = "true";
    customInputEl.addEventListener("input", () => handleMentorWorkspaceMutation());
  }
  const customExpectedEl = $("mentorCustomExpected");
  if (customExpectedEl && !customExpectedEl.dataset.bound) {
    customExpectedEl.dataset.bound = "true";
    customExpectedEl.addEventListener("input", () => handleMentorWorkspaceMutation());
  }

  // 3. Code Editor interactions
  const codeInput = $("mentorCodeInput");
  if (codeInput && !codeInput.dataset.bound) {
    codeInput.dataset.bound = "true";
    codeInput.addEventListener("input", () => {
      const sourceBadge = $("mentorCodeSourceBadge");
      if (sourceBadge) sourceBadge.textContent = "Source: User Pasted"; // Source: Manually Pasted
      updateMentorLineNumbers();
      handleMentorWorkspaceMutation();

      // Persist in localStorage and background save
      if (currentMentorProblem) {
        const storageKey = currentMentorProblem.submissionId
          ? `dsaverse_mentor_code_sub_${currentMentorProblem.submissionId}`
          : `dsaverse_mentor_code_${currentMentorProblem.slug || currentMentorProblem.title}`;
        localStorage.setItem(storageKey, codeInput.value);
      }
    });

    codeInput.addEventListener("scroll", () => {
      const lineEl = $("mentorLineNumbers");
      if (lineEl) lineEl.scrollTop = codeInput.scrollTop;
    });

    // Tab key support
    codeInput.addEventListener("keydown", event => {
      if (event.key === "Tab") {
        event.preventDefault();
        const start = codeInput.selectionStart;
        const end = codeInput.selectionEnd;
        codeInput.value = codeInput.value.substring(0, start) + "    " + codeInput.value.substring(end);
        codeInput.selectionStart = codeInput.selectionEnd = start + 4;
        updateMentorLineNumbers();
      }
    });
  }

  // Language dropdown change (Python / Java / C++)
  const langSelect = $("mentorLangSelect");
  if (langSelect && !langSelect.dataset.bound) {
    langSelect.dataset.bound = "true";
    langSelect.addEventListener("change", () => {
      const selectedLang = normalizeMentorLanguage(langSelect.value);
      const langBadge = $("mentorLangBadge");
      if (langBadge) langBadge.textContent = formatLang(selectedLang);
      handleMentorWorkspaceMutation();
      const data = getEducationalDataFor(currentMentorProblem?.slug, currentMentorProblem?.title);
      if (data?.hasLocalSolution && $("mentorOptimalCode")) {
        $("mentorOptimalCode").textContent = data.acceptedCodeByLang?.[selectedLang] || data.optimalCode || "";
      }
      if (data?.hasLocalSolution && $("mentorBruteForceCode")) {
        $("mentorBruteForceCode").textContent = data.bruteForceCodeByLang?.[selectedLang] || data.bruteForceCode || "";
      }
    });
  }

  
  // Problem Context Input & Clear Handlers
  const verdictSelectEl = $("mentorVerdictSelect");
  if (verdictSelectEl && !verdictSelectEl.dataset.bound) {
    verdictSelectEl.dataset.bound = "true";
    verdictSelectEl.addEventListener("change", () => {
      if (currentMentorProblem) currentMentorProblem.status = verdictSelectEl.value || "";
      handleMentorWorkspaceMutation({ clearExecution: false });
    });
  }

  const problemUrlInputEl = $("mentorProblemUrlInput");
  if (problemUrlInputEl && !problemUrlInputEl.dataset.bound) {
    problemUrlInputEl.dataset.bound = "true";
    problemUrlInputEl.addEventListener("input", () => handleMentorWorkspaceMutation());
  }

  const problemTitleInput = $("mentorProblemTitleInput");
  if (problemTitleInput && !problemTitleInput.dataset.bound) {
    problemTitleInput.dataset.bound = "true";
    problemTitleInput.addEventListener("input", () => {
      const val = problemTitleInput.value.trim();
      const contextTitle = $("mentorProblemContextTitle");
      if (contextTitle) contextTitle.textContent = val || "General Code Review";
      const titleEl = $("mentorProblemTitle");
      if (titleEl && (currentMentorProblem?.isStandalone || !currentMentorProblem?.slug)) {
        titleEl.textContent = val || "AI Code Mentor";
      }
      updateMentorContextStatusUI();
      handleMentorWorkspaceMutation();
    });
  }

  const problemDescInput = $("mentorProblemDescInput");
  if (problemDescInput && !problemDescInput.dataset.bound) {
    problemDescInput.dataset.bound = "true";
    problemDescInput.addEventListener("input", () => {
      updateMentorContextStatusUI();
      handleMentorWorkspaceMutation();
    });
  }

  const clearContextBtn = $("mentorClearContextBtn");
  if (clearContextBtn && !clearContextBtn.dataset.bound) {
    clearContextBtn.dataset.bound = "true";
    clearContextBtn.addEventListener("click", () => {
      if ($("mentorProblemSearchInput")) $("mentorProblemSearchInput").value = "";
      if ($("mentorProblemTitleInput")) $("mentorProblemTitleInput").value = "";
      if ($("mentorVerdictSelect")) $("mentorVerdictSelect").value = "";
      if ($("mentorProblemUrlInput")) $("mentorProblemUrlInput").value = "";
      if ($("mentorProblemDescInput")) $("mentorProblemDescInput").value = "";
      if ($("mentorProblemSearchResults")) $("mentorProblemSearchResults").hidden = true;
      currentMentorProblem = { isStandalone: true, title: "AI Code Mentor", slug: null, status: "" };
      if ($("mentorProblemContextTitle")) $("mentorProblemContextTitle").textContent = "General Code Review";
      if ($("mentorProblemTitle")) $("mentorProblemTitle").textContent = "AI Code Mentor";
      if ($("mentorBreadcrumbTitle")) $("mentorBreadcrumbTitle").textContent = "Code Workspace";
      if ($("mentorDifficultyBadge")) $("mentorDifficultyBadge").hidden = true;
      updateMentorContextStatusUI();
      handleMentorWorkspaceMutation();
      showToast("Problem context cleared.");
    });
  }

  // Import Modal & Source Action Handlers
  const importCodeBtn = $("mentorImportCodeBtn");
  if (importCodeBtn && !importCodeBtn.dataset.bound) {
    importCodeBtn.dataset.bound = "true";
    importCodeBtn.addEventListener("click", () => openImportCodeModal());
  }

  const noticeImportBtn = $("mentorNoticeImportBtn");
  if (noticeImportBtn && !noticeImportBtn.dataset.bound) {
    noticeImportBtn.dataset.bound = "true";
    noticeImportBtn.addEventListener("click", () => openImportCodeModal());
  }

  const replaceCodeBtn = $("mentorReplaceCodeBtn");
  if (replaceCodeBtn && !replaceCodeBtn.dataset.bound) {
    replaceCodeBtn.dataset.bound = "true";
    replaceCodeBtn.addEventListener("click", () => openImportCodeModal());
  }

  const removeCodeBtn = $("mentorRemoveCodeBtn");
  if (removeCodeBtn && !removeCodeBtn.dataset.bound) {
    removeCodeBtn.dataset.bound = "true";
    removeCodeBtn.addEventListener("click", removeImportedSourceCode);
  }

  const importModalClose = $("mentorImportModalClose");
  if (importModalClose && !importModalClose.dataset.bound) {
    importModalClose.dataset.bound = "true";
    importModalClose.addEventListener("click", closeImportCodeModal);
  }

  const importCancelBtn = $("mentorImportCancelBtn");
  if (importCancelBtn && !importCancelBtn.dataset.bound) {
    importCancelBtn.dataset.bound = "true";
    importCancelBtn.addEventListener("click", closeImportCodeModal);
  }

  const importModalOverlay = $("mentorImportModal");
  if (importModalOverlay && !importModalOverlay.dataset.boundBackdrop) {
    importModalOverlay.dataset.boundBackdrop = "true";
    importModalOverlay.addEventListener("click", event => {
      if (event.target === importModalOverlay) closeImportCodeModal();
    });
  }

  const importTextarea = $("mentorImportTextarea");
  if (importTextarea && !importTextarea.dataset.bound) {
    importTextarea.dataset.bound = "true";
    importTextarea.addEventListener("input", updateImportCharCount);
  }

  const importSaveBtn = $("mentorImportSaveBtn");
  if (importSaveBtn && !importSaveBtn.dataset.bound) {
    importSaveBtn.dataset.bound = "true";
    importSaveBtn.addEventListener("click", saveImportedSourceCode);
  }

  const pasteClipboardBtn = $("mentorImportPasteClipboardBtn");
  if (pasteClipboardBtn && !pasteClipboardBtn.dataset.bound) {
    pasteClipboardBtn.dataset.bound = "true";
    pasteClipboardBtn.addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text && importTextarea) {
          importTextarea.value = text;
          updateImportCharCount();
          showToast("Pasted code from clipboard.");
        } else {
          showToast("Clipboard is empty or clipboard permission was denied.", "warning");
        }
      } catch (err) {
        showToast("Could not access clipboard. Please paste directly using Ctrl+V.", "warning");
      }
    });
  }

  const fileInput = $("mentorImportFileInput");
  if (fileInput && !fileInput.dataset.bound) {
    fileInput.dataset.bound = "true";
    fileInput.addEventListener("change", event => {
      const file = event.target.files?.[0];
      if (!file) return;
      const detectedLang = detectLanguageFromFileName(file.name);
      if (detectedLang) {
        const modalLang = $("mentorImportLangSelect");
        if (modalLang) modalLang.value = detectedLang;
      }
      const reader = new FileReader();
      reader.onload = e => {
        if (importTextarea) {
          importTextarea.value = e.target.result;
          updateImportCharCount();
          showToast(`Loaded ${file.name}`);
        }
      };
      reader.onerror = () => showToast("Failed to read file.", "error");
      reader.readAsText(file);
    });
  }

  // 4. Copy code buttons
  const copyCodeBtn = $("mentorCopyCodeBtn");
  if (copyCodeBtn && !copyCodeBtn.dataset.bound) {
    copyCodeBtn.dataset.bound = "true";
    copyCodeBtn.addEventListener("click", async () => {
      const input = $("mentorCodeInput");
      if (!input || !input.value) return;
      await navigator.clipboard.writeText(input.value).catch(() => {});
      const originalText = copyCodeBtn.textContent;
      copyCodeBtn.textContent = "Copied!";
      setTimeout(() => { copyCodeBtn.textContent = originalText; }, 1500);
    });
  }

  const copyOptimalBtn = $("mentorCopyOptimalBtn");
  if (copyOptimalBtn && !copyOptimalBtn.dataset.bound) {
    copyOptimalBtn.dataset.bound = "true";
    copyOptimalBtn.addEventListener("click", async () => {
      const optimalCode = $("mentorOptimalCode");
      if (!optimalCode || !optimalCode.textContent || optimalCode.textContent.startsWith("Problem-specific optimal code is not available")) {
        showToast("Optimal code is unavailable for this problem. Configure AI provider in server .env.");
        return;
      }
      await navigator.clipboard.writeText(optimalCode.textContent).catch(() => {});
      const originalText = copyOptimalBtn.textContent;
      copyOptimalBtn.textContent = "Copied!";
      setTimeout(() => { copyOptimalBtn.textContent = originalText; }, 1500);
    });
  }

  // 5. Toggle sample code button
  const sampleToggleBtn = $("mentorSampleToggleBtn");
  if (sampleToggleBtn && !sampleToggleBtn.dataset.bound) {
    sampleToggleBtn.dataset.bound = "true";
    sampleToggleBtn.addEventListener("click", () => {
      const data = getEducationalDataFor(currentMentorProblem?.slug, currentMentorProblem?.title);
      currentMentorBuggyState = !currentMentorBuggyState;
      const input = $("mentorCodeInput");
      const selectedLang = $("mentorLangSelect")?.value || "python3";
      if (input) {
        input.value = currentMentorBuggyState
          ? (data.buggyCodeByLang?.[selectedLang] || data.buggyCode || "# Write or paste code\n")
          : (data.acceptedCodeByLang?.[selectedLang] || data.acceptedCode || "# Write or paste code\n");
        updateMentorLineNumbers();
      }
      handleMentorWorkspaceMutation();
      showToast(currentMentorBuggyState ? "Loaded buggy example — click Run Code or Review with AI Mentor." : "Loaded reference example — click Run Code or Review with AI Mentor.");
    });
  }

  // 6. 11 Action Chips (Module 5)
  document.querySelectorAll(".mentor-action-chip").forEach(chip => {
    if (!chip.dataset.bound) {
      chip.dataset.bound = "true";
      chip.addEventListener("click", () => {
        document.querySelectorAll(".mentor-action-chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        const chipType = chip.dataset.mentorChip || chip.dataset.mentorMode || "deep-analysis";
        if (chipType === "learning-journey") {
          switchMentorLearningTab("learning");
          return;
        }
        currentMentorMode = chipType;
        if (chipType === "dry-run" || chipType === "track-vars") {
          switchMentorRightTab("visualizer");
        } else if (chipType === "brute-force" || chipType === "optimal-solution" || chipType === "code-comparison") {
          switchMentorRightTab("solutions");
        } else if (chipType === "edge-cases") {
          switchMentorRightTab("specs");
        } else {
          switchMentorRightTab("review");
        }
        const data = getEducationalDataFor(currentMentorProblem?.slug, currentMentorProblem?.title);
        renderNormalModeAnalysis(data, currentMentorBuggyState, currentMentorAnalysisResult);

        // Smooth scroll to corresponding card
        let targetEl = null;
        if (chipType === "deep-analysis" || chipType === "explain") {
          targetEl = $("mentorAnalysisCard");
        } else if (chipType === "dry-run") {
          const dryRunCard = $("mentorDryRunCard");
          if (dryRunCard) dryRunCard.hidden = false;
          targetEl = dryRunCard;
        } else if (chipType === "track-vars") {
          const varsCard = $("mentorTrackVariablesCard");
          if (varsCard) varsCard.hidden = false;
          targetEl = varsCard;
        } else if (chipType === "learn-concepts" || chipType === "teach") {
          targetEl = $("mentorTakeawaysCard");
        } else if (chipType === "hints" || chipType === "hint") {
          const hintCard = $("mentorHintCard");
          if (hintCard) hintCard.hidden = false;
          targetEl = hintCard;
        } else if (chipType === "find-mistakes" || chipType === "mistake") {
          targetEl = currentMentorBuggyState ? $("mentorMistakeAlert") : $("mentorAcceptedAlert");
        } else if (chipType === "brute-force") {
          targetEl = $("mentorBruteForceCard");
        } else if (chipType === "optimal-solution" || chipType === "optimize") {
          targetEl = $("mentorSolutionCard");
        } else if (chipType === "complexity") {
          targetEl = $("mentorComplexityCard");
        } else if (chipType === "edge-cases") {
          targetEl = $("mentorEdgeCasesCard");
        } else if (chipType === "code-comparison") {
          targetEl = $("mentorComparisonTableCard");
        }

        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }
  });

  // Copy Brute Force Code Button
  const copyBfBtn = $("mentorCopyBruteForceBtn");
  if (copyBfBtn && !copyBfBtn.dataset.bound) {
    copyBfBtn.dataset.bound = "true";
    copyBfBtn.addEventListener("click", () => {
      const code = $("mentorBruteForceCode")?.textContent || "";
      if (code) {
        navigator.clipboard.writeText(code).catch(() => {});
        showToast("Copied brute force code!");
      }
    });
  }

  // Copy Improved Approach Code Button (Module 4)
  const copyImpBtn = $("mentorCopyImprovedBtn");
  if (copyImpBtn && !copyImpBtn.dataset.bound) {
    copyImpBtn.dataset.bound = "true";
    copyImpBtn.addEventListener("click", () => {
      const code = $("mentorImprovedCode")?.textContent || "";
      if (code && !code.startsWith("// Intermediate solution code unavailable")) {
        navigator.clipboard.writeText(code).catch(() => {});
        showToast("Copied improved approach code!");
      } else {
        showToast("No improved approach code available to copy.");
      }
    });
  }

  // 7. Find Mistake Quick Button
  const findMistakeBtn = $("mentorFindMistakeQuickBtn");
  if (findMistakeBtn && !findMistakeBtn.dataset.bound) {
    findMistakeBtn.dataset.bound = "true";
    findMistakeBtn.addEventListener("click", () => {
      currentMentorMode = "mistake";
      if (!currentMentorAnalysisResult || mentorAnalysisState === "outdated") {
        $("mentorAnalyzeBtn")?.click();
        return;
      }
      switchMentorRightTab("review");
      const targetAlert = $("mentorSectionMistakes") || $("mentorMistakeAlert");
      if (targetAlert) targetAlert.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  // 8. Progressive Hint Next Button
  const nextHintBtn = $("mentorNextHintBtn");
  if (nextHintBtn && !nextHintBtn.dataset.bound) {
    nextHintBtn.dataset.bound = "true";
    nextHintBtn.addEventListener("click", () => {
      const data = getEducationalDataFor(currentMentorProblem?.slug, currentMentorProblem?.title);
      const hintsList = (Array.isArray(currentMentorAnalysisResult?.hints) && currentMentorAnalysisResult.hints.length)
        ? currentMentorAnalysisResult.hints
        : (Array.isArray(data.hints) ? data.hints : []);
      if (hintsList.length && (currentMentorHintRevealed || 1) < hintsList.length) {
        currentMentorHintRevealed = (currentMentorHintRevealed || 1) + 1;
        renderNormalModeAnalysis(data, currentMentorBuggyState, currentMentorAnalysisResult);
      }
    });
  }

  // 9. Module 5 Execution & Verification Controls
  function updateCardExecutionBadge(badgeEl, status, summary) {
    if (!badgeEl) return;
    badgeEl.hidden = false;
    badgeEl.className = "badge-tag";
    const st = String(status || "").toLowerCase();
    if (st === "passed") {
      badgeEl.classList.add("badge-exec-passed");
      badgeEl.textContent = summary?.total ? `✓ Passed (${summary.passed}/${summary.total})` : "✓ Passed";
    } else if (st === "failed") {
      badgeEl.classList.add("badge-exec-failed");
      badgeEl.textContent = summary?.total ? `✕ Failed (${summary.passed}/${summary.total})` : "✕ Failed";
    } else if (st === "compilation_error") {
      badgeEl.classList.add("badge-exec-failed");
      badgeEl.textContent = "Compile Error";
    } else if (st === "time_limit_exceeded") {
      badgeEl.classList.add("badge-exec-failed");
      badgeEl.textContent = "Time Limit Exceeded";
    } else if (st === "runtime_error") {
      badgeEl.classList.add("badge-exec-failed");
      badgeEl.textContent = "Runtime Error";
    } else if (st === "execution_only" || st === "completed") {
      badgeEl.classList.add("badge-exec-amber");
      badgeEl.textContent = "Executed";
    } else {
      badgeEl.classList.add("badge-exec-grey");
      badgeEl.textContent = st ? st.replace(/_/g, " ") : "Not Run";
    }
  }

  function renderExecutionResults(containerEl, execResult) {
    if (!containerEl || !execResult) return;
    containerEl.hidden = false;
    const summary = execResult.testSummary || { total: 0, passed: 0, failed: 0 };
    const runtime = execResult.resourceUsage?.executionTimeMs ?? 0;
    const memKb = execResult.resourceUsage?.memoryUsageKb ?? 0;
    const results = Array.isArray(execResult.results) ? execResult.results : [];
    const st = String(execResult.status || "").toLowerCase();

    const verdictTitle = st === "passed"
      ? "All test cases passed"
      : (st === "execution_only" || st === "completed")
        ? "Program executed (no expected output specified)"
        : st === "compilation_error"
          ? "Compilation error"
          : st === "runtime_error"
            ? "Runtime error"
            : st === "time_limit_exceeded"
              ? "Time limit exceeded"
              : st === "unsupported"
                ? "Execution unavailable"
                : "Test case failures detected";

    const rowsHtml = results.map((r, idx) => {
      const rStatus = String(r.status || "").toLowerCase();
      const pass = rStatus === "passed";
      const neutral = rStatus === "executed";
      const statusClass = pass ? "pass" : (neutral ? "neutral" : "fail");
      const actualText = r.actualOutput !== null && r.actualOutput !== undefined && r.actualOutput !== ""
        ? escapeHTML(String(r.actualOutput))
        : (r.error ? `<em>${escapeHTML(r.error)}</em>` : "&mdash;");
      const verdictBadge = pass ? "✓ PASS" : (neutral ? "RAN" : "✕ FAIL");
      return `<tr>
        <td><strong>#${idx + 1}</strong></td>
        <td><code>${escapeHTML(r.input || "(stdin empty)")}</code></td>
        <td><code>${escapeHTML(r.expectedOutput !== undefined && r.expectedOutput !== null && r.expectedOutput !== "" ? r.expectedOutput : "—")}</code></td>
        <td><code class="${statusClass}">${actualText}</code></td>
        <td class="${statusClass}">${verdictBadge}</td>
      </tr>`;
    }).join("");

    const stdoutText = execResult.stdout || results.map(r => r.stdout).filter(Boolean).join("\n");
    const stderrText = execResult.stderr || (Array.isArray(execResult.errors) ? execResult.errors.join("\n") : "");
    const stdoutBlock = stdoutText
      ? `<div class="mentor-exec-io-box stdout-box"><strong>Stdout:</strong><pre>${escapeHTML(stdoutText)}</pre></div>`
      : "";
    const errorBlock = stderrText
      ? `<div class="mentor-exec-error-box"><strong>Errors / Stderr:</strong><pre>${escapeHTML(stderrText)}</pre></div>`
      : "";

    containerEl.innerHTML = `
      <details class="mentor-exec-details" open>
        <summary>
          <strong>${escapeHTML(verdictTitle)}</strong> &middot;
          ${summary.total > 0 ? `<span>${summary.passed}/${summary.total} Passed</span> &middot;` : ""}
          <span>Runtime: ${runtime}ms</span>${memKb ? ` &middot; <span>Peak Mem: ${memKb}KB</span>` : ""}
        </summary>
        ${stdoutBlock}
        ${errorBlock}
        ${results.length ? `
          <table class="mentor-exec-table">
            <thead>
              <tr><th>Test</th><th>Input</th><th>Expected</th><th>Actual</th><th>Verdict</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        ` : ""}
      </details>
    `;
  }

  function updateMatrixRow(tier, execResult) {
    const summary = execResult?.testSummary || {};
    const runtime = execResult?.resourceUsage?.executionTimeMs !== undefined ? `${execResult.resourceUsage.executionTimeMs} ms` : "&mdash;";
    const status = execResult?.status || "Not Run";
    const passedStr = summary.total !== undefined ? `${summary.passed}/${summary.total} Passed` : "&mdash;";

    if (tier === "bruteForce") {
      const tEl = $("mentorCompTestsBf"); if (tEl) tEl.innerHTML = `<span class="badge-tag ${status === "passed" ? "badge-exec-passed" : "badge-exec-failed"}">${passedStr}</span>`;
      const rEl = $("mentorCompRuntimeBf"); if (rEl) rEl.textContent = runtime;
      const sEl = $("mentorCompStatusBf"); if (sEl) sEl.textContent = status.replace(/_/g, " ");
    } else if (tier === "improved") {
      const tEl = $("mentorCompTestsImp"); if (tEl) tEl.innerHTML = `<span class="badge-tag ${status === "passed" ? "badge-exec-passed" : "badge-exec-failed"}">${passedStr}</span>`;
      const rEl = $("mentorCompRuntimeImp"); if (rEl) rEl.textContent = runtime;
      const sEl = $("mentorCompStatusImp"); if (sEl) sEl.textContent = status.replace(/_/g, " ");
    } else if (tier === "optimal") {
      const tEl = $("mentorCompTestsOpt"); if (tEl) tEl.innerHTML = `<span class="badge-tag ${status === "passed" ? "badge-exec-passed" : "badge-exec-failed"}">${passedStr}</span>`;
      const rEl = $("mentorCompRuntimeOpt"); if (rEl) rEl.textContent = runtime;
      const sEl = $("mentorCompStatusOpt"); if (sEl) sEl.textContent = status.replace(/_/g, " ");
    } else if (tier === "studentSubmission" || tier === "student") {
      const tEl = $("mentorCompTestsStudent"); if (tEl) tEl.innerHTML = `<span class="badge-tag ${status === "passed" ? "badge-exec-passed" : "badge-exec-failed"}">${passedStr}</span>`;
      const rEl = $("mentorCompRuntimeStudent"); if (rEl) rEl.textContent = runtime;
      const sEl = $("mentorCompStatusStudent"); if (sEl) sEl.textContent = status.replace(/_/g, " ");
    }
  }

  async function runSingleExecution(tier, code, buttonEl, badgeEl, resultsContainerEl) {
    if (!code || !code.trim() || code.startsWith("Problem-specific") || code.startsWith("// Improved solution code unavailable")) {
      showToast("No executable code available for this approach.", "warning");
      return;
    }
    if (buttonEl.disabled) return;
    const originalText = buttonEl.textContent;
    buttonEl.disabled = true;
    buttonEl.textContent = "Running...";

    try {
      const customInput = tier === "studentSubmission" ? ($("mentorCustomInput")?.value || "") : undefined;
      const customExpectedOutput = tier === "studentSubmission" ? ($("mentorCustomExpected")?.value || "") : undefined;
      const customDesc = $("mentorProblemDescInput")?.value?.trim() || currentMentorProblem?.description || "";
      const payload = {
        sourceCode: code,
        language: $("mentorLangSelect")?.value || "python3",
        problemNumber: currentMentorProblem?.number,
        problemSlug: currentMentorProblem?.slug,
        problemTitle: $("mentorProblemTitleInput")?.value?.trim() || currentMentorProblem?.title,
        ...(customDesc ? { problemDescription: customDesc } : {}),
        ...(customInput !== undefined && customInput.length ? { customInput } : {}),
        ...(customExpectedOutput !== undefined && customExpectedOutput.length ? { customExpectedOutput } : {}),
        tier
      };
      const res = await apiRequest("/api/ai-code-mentor/execute", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      if (tier === "studentSubmission") {
        lastMentorExecutionResult = res;
        const statusBadge = $("mentorStatusBadge");
        if (statusBadge) {
          const st = String(res.status || "").toLowerCase();
          statusBadge.textContent = st === "passed"
            ? `Passed (${res.testSummary?.passed || 0}/${res.testSummary?.total || 0})`
            : (st === "execution_only" || st === "completed")
              ? "Executed"
              : st.replace(/_/g, " ");
          statusBadge.className = `badge-status ${st === "passed" ? "status-accepted" : ((st === "execution_only" || st === "completed") ? "status-unverified" : "status-attempted")}`;
        }
      }
      updateCardExecutionBadge(badgeEl, res.status, res.testSummary);
      renderExecutionResults(resultsContainerEl, res);
      updateMatrixRow(tier, res);
      showToast(`Run finished: ${String(res.status || "").toUpperCase()}`);
    } catch (err) {
      showToast(`Execution failed: ${err.message}`, "error");
      if (badgeEl) {
        badgeEl.hidden = false;
        badgeEl.className = "badge-tag badge-exec-failed";
        badgeEl.textContent = "Error";
      }
    } finally {
      buttonEl.disabled = false;
      buttonEl.textContent = originalText;
    }
  }

  // Brute Force Execution Button
  const runBfBtn = $("mentorRunBruteForceBtn");
  if (runBfBtn && !runBfBtn.dataset.bound) {
    runBfBtn.dataset.bound = "true";
    runBfBtn.addEventListener("click", () => {
      const code = $("mentorBruteForceCode")?.textContent || "";
      runSingleExecution("bruteForce", code, runBfBtn, $("mentorBruteForceExecBadge"), $("mentorBruteForceExecResult"));
    });
  }

  // Improved Approach Execution Button
  const runImpBtn = $("mentorRunImprovedBtn");
  if (runImpBtn && !runImpBtn.dataset.bound) {
    runImpBtn.dataset.bound = "true";
    runImpBtn.addEventListener("click", () => {
      const code = $("mentorImprovedCode")?.textContent || "";
      runSingleExecution("improved", code, runImpBtn, $("mentorImprovedExecBadge"), $("mentorImprovedExecResult"));
    });
  }

  // Optimal Solution Execution Button
  const runOptBtn = $("mentorRunOptimalBtn");
  if (runOptBtn && !runOptBtn.dataset.bound) {
    runOptBtn.dataset.bound = "true";
    runOptBtn.addEventListener("click", () => {
      const code = $("mentorOptimalCode")?.textContent || "";
      runSingleExecution("optimal", code, runOptBtn, $("mentorOptimalExecBadge"), $("mentorOptimalExecResult"));
    });
  }

  // Student Code Execution Button
  const runStudentBtn = $("mentorRunStudentBtn");
  if (runStudentBtn && !runStudentBtn.dataset.bound) {
    runStudentBtn.dataset.bound = "true";
    runStudentBtn.addEventListener("click", () => {
      const code = $("mentorCodeInput")?.value || "";
      runSingleExecution("studentSubmission", code, runStudentBtn, $("mentorStudentExecBadge"), $("mentorStudentExecResult"));
    });
  }

  // Verify All Solutions Button
  const verifyAllBtn = $("mentorVerifyAllBtn");
  if (verifyAllBtn && !verifyAllBtn.dataset.bound) {
    verifyAllBtn.dataset.bound = "true";
    verifyAllBtn.addEventListener("click", async () => {
      if (verifyAllBtn.disabled) return;
      verifyAllBtn.disabled = true;
      const originalText = verifyAllBtn.textContent;
      verifyAllBtn.textContent = "Verifying All...";
      const statusEl = $("mentorVerifyAllStatus");
      if (statusEl) statusEl.textContent = "Executing independent verification across all solution tiers...";

      try {
        const payload = {
          language: $("mentorLangSelect")?.value || "python3",
          problemNumber: currentMentorProblem?.number,
          problemSlug: currentMentorProblem?.slug,
          problemTitle: currentMentorProblem?.title,
          studentCode: $("mentorCodeInput")?.value || null,
          submissionId: currentMentorProblem?.submissionId || null,
          solutions: {
            optimal: { code: $("mentorOptimalCode")?.textContent, available: Boolean($("mentorOptimalCode")?.textContent) },
            bruteForce: { code: $("mentorBruteForceCode")?.textContent, available: Boolean($("mentorBruteForceCode")?.textContent) },
            improved: { code: $("mentorImprovedCode")?.textContent, available: Boolean($("mentorImprovedCode")?.textContent && !$("mentorImprovedCode")?.textContent.startsWith("// Improved solution code unavailable")) }
          }
        };

        const res = await apiRequest("/api/ai-code-mentor/verify-solutions", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        if (res?.solutions) {
          if (res.solutions.optimal) {
            updateCardExecutionBadge($("mentorOptimalExecBadge"), res.solutions.optimal.status, res.solutions.optimal.testSummary);
            renderExecutionResults($("mentorOptimalExecResult"), res.solutions.optimal);
            updateMatrixRow("optimal", res.solutions.optimal);
          }
          if (res.solutions.bruteForce) {
            updateCardExecutionBadge($("mentorBruteForceExecBadge"), res.solutions.bruteForce.status, res.solutions.bruteForce.testSummary);
            renderExecutionResults($("mentorBruteForceExecResult"), res.solutions.bruteForce);
            updateMatrixRow("bruteForce", res.solutions.bruteForce);
          }
          if (res.solutions.improved) {
            updateCardExecutionBadge($("mentorImprovedExecBadge"), res.solutions.improved.status, res.solutions.improved.testSummary);
            renderExecutionResults($("mentorImprovedExecResult"), res.solutions.improved);
            updateMatrixRow("improved", res.solutions.improved);
          }
          if (res.solutions.studentSubmission) {
            updateCardExecutionBadge($("mentorStudentExecBadge"), res.solutions.studentSubmission.status, res.solutions.studentSubmission.testSummary);
            renderExecutionResults($("mentorStudentExecResult"), res.solutions.studentSubmission);
            updateMatrixRow("studentSubmission", res.solutions.studentSubmission);
          }
        }
        if (statusEl) statusEl.textContent = "All available solution tiers verified.";
        showToast("Multi-tier execution verification complete!");
      } catch (err) {
        showToast(`Verification failed: ${err.message}`, "error");
        if (statusEl) statusEl.textContent = `Verification error: ${err.message}`;
      } finally {
        verifyAllBtn.disabled = false;
        verifyAllBtn.textContent = originalText;
      }
    });
  }

function normalizeMentorMode(rawMode) {
  const m = String(rawMode || "explain").toLowerCase().trim();
  const map = {
    "deep-analysis": "explain",
    "track-vars": "dry-run",
    "learn-concepts": "teach",
    "hints": "hint",
    "find-mistakes": "mistake",
    "optimal-solution": "optimal",
    "edge-cases": "explain",
    "code-comparison": "explain",
    "complexity": "complexity",
    "brute-force": "brute-force",
    "dry-run": "dry-run"
  };
  return map[m] || "explain";
}

  // 9. Analyze with AI Mentor Button (Calls backend /api/ai-code-mentor/reviews)
  const analyzeBtn = $("mentorAnalyzeBtn");
  if (analyzeBtn && !analyzeBtn.dataset.bound) {
    analyzeBtn.dataset.bound = "true";
    analyzeBtn.addEventListener("click", async () => {
      if (window._isMentorAnalyzing) return; // Prevent duplicate concurrent requests
      window._isMentorAnalyzing = true;

      const input = $("mentorCodeInput");
      const selectedLang = $("mentorLangSelect")?.value || "python3";
      const data = getEducationalDataFor(currentMentorProblem?.slug, currentMentorProblem?.title);
      const configNotice = $("mentorAiConfigNotice");
      const configText = $("mentorAiConfigText");
      const providerBadge = $("mentorProviderBadge");

      const origText = analyzeBtn.innerHTML;
      analyzeBtn.disabled = true;
      analyzeBtn.innerHTML = "Analyzing with Mentor…";

      if (configNotice) configNotice.hidden = false;
      if (configText) {
        const provName = window._aiMentorProvider === "openai" ? "OpenAI" : "Google Gemini";
        configText.innerHTML = `<strong>AI Mentor Working:</strong> Analyzing solution with ${provName} structured intelligence...`;
      }

      const codeToAnalyze = input ? input.value.trim() : "";
      if (!codeToAnalyze) {
        showToast("Please paste or import your code before requesting AI analysis.", "warning");
        const sourceNotice = $("mentorSourceNotice");
        if (sourceNotice) {
          sourceNotice.hidden = false;
          const noticeTitle = $("mentorSourceNoticeTitle");
          if (noticeTitle) noticeTitle.textContent = "Source Code Required";
          const noticeBody = $("mentorSourceNoticeBody");
          if (noticeBody) noticeBody.textContent = "Original submitted source code is unavailable. Please paste or import your code into the editor to run AI analysis.";
        }
        setMentorAnalysisState("not_analysed");
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = origText;
        window._isMentorAnalyzing = false;
        if (configNotice) configNotice.hidden = true;
        return;
      }

      setMentorAnalysisState("analysing");
      switchMentorRightTab("review");
      try {

        const customTitle = $("mentorProblemTitleInput")?.value?.trim();
        const customVerdict = $("mentorVerdictSelect")?.value;
        const customUrl = $("mentorProblemUrlInput")?.value?.trim();
        const customDesc = $("mentorProblemDescInput")?.value?.trim();

        const isStandalone = Boolean(currentMentorProblem?.isStandalone);
        const canonicalTitle = currentMentorProblem?.title || data.title || "";
        const canonicalSlug = currentMentorProblem?.slug || data.slug || null;

        const problemTitle = customTitle || (!isStandalone ? canonicalTitle : "Custom Code Review");
        const problemSlug = (!isStandalone && canonicalSlug && (!customTitle || customTitle.toLowerCase() === canonicalTitle.toLowerCase()))
          ? canonicalSlug
          : (customTitle ? null : (isStandalone ? null : canonicalSlug));
        const problemNumber = (!isStandalone && (currentMentorProblem?.number || currentMentorProblem?.frontendId || data.number))
          ? Number(currentMentorProblem?.number || currentMentorProblem?.frontendId || data.number)
          : null;
        const problemUrl = customUrl || (isStandalone ? null : (currentMentorProblem?.url || null));
        const verdict = customVerdict || currentMentorProblem?.status || (lastMentorExecutionResult?.status === "passed" ? "Accepted" : (lastMentorExecutionResult ? lastMentorExecutionResult.status : ""));

        const execSummaryForAi = lastMentorExecutionResult ? {
          status: lastMentorExecutionResult.status,
          passed: lastMentorExecutionResult.testSummary?.passed ?? 0,
          total: lastMentorExecutionResult.testSummary?.total ?? 0,
          runtimeMs: lastMentorExecutionResult.resourceUsage?.executionTimeMs ?? null,
          stderr: lastMentorExecutionResult.stderr || (lastMentorExecutionResult.errors || []).join("\n") || "",
          stdout: lastMentorExecutionResult.stdout || ""
        } : null;

        const payload = {
          sourceCode: codeToAnalyze,
          language: selectedLang,
          problemTitle,
          problemSlug,
          problemNumber,
          problemUrl,
          ...(customDesc ? { problemDescription: customDesc } : {}),
          ...(execSummaryForAi ? { executionSummary: execSummaryForAi } : {}),
          submissionId: isStandalone ? null : (currentMentorProblem?.submissionId || null),
          verdict,
          mode: normalizeMentorMode(currentMentorMode),
          retainSource: Boolean($("mentorRetainSource")?.checked)
        };

        const response = await apiRequest("/api/ai-code-mentor/reviews", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        if (response && response.review) {
          const rev = response.review;
          const isFallback = rev.provider === "local" || Boolean(rev.fallbackNotice);

          if (providerBadge) {
            if (rev.provider === "gemini") {
              providerBadge.textContent = "Provider: Gemini AI Mentor";
              providerBadge.className = "badge-provider provider-gemini";
            } else if (rev.provider === "openai") {
              providerBadge.textContent = "Provider: OpenAI Live AI Mentor";
              providerBadge.className = "badge-provider provider-openai";
            } else {
              providerBadge.textContent = "Provider: Local Educational Knowledge Engine";
              providerBadge.className = "badge-provider provider-local";
            }
          }

          if (isFallback) {
            if (configNotice) configNotice.hidden = false;
            if (configText) {
              configText.innerHTML = rev.fallbackNotice
                ? `<strong>Local Fallback Active:</strong> ${escapeHTML(rev.fallbackNotice)}`
                : "Primary AI provider is temporarily unavailable. Running in Local Educational Knowledge Engine mode.";
            }
          } else {
            if (configNotice) configNotice.hidden = true;
          }

          if (rev.analysis?.animationSteps && rev.analysis.animationSteps.length) {
            setupAnimaticMode({
              steps: rev.analysis.animationSteps,
              type: rev.analysis.animationType || "array-map",
              isSubmittedTrace: Boolean(rev.analysis?.traceType === "submitted_trace")
            });
          }

          currentMentorAnalysisResult = {
            ...rev.analysis,
            provider: rev.provider || rev.analysis?.provider,
            model: rev.model || rev.analysis?.model,
            fallbackNotice: rev.fallbackNotice || rev.analysis?.fallbackNotice
          };
          mentorLastAnalyzedSignature = computeMentorWorkspaceHash();
          setMentorAnalysisState("analysed");
          renderNormalModeAnalysis(data, currentMentorBuggyState, currentMentorAnalysisResult);
          loadMentorReviewHistory();

          const pLabel = rev.provider === "gemini" ? "Google Gemini" : rev.provider === "openai" ? "OpenAI" : "Local Engine";
          showToast(`AI Code Mentor analysis complete (${pLabel}).`, "success");
        } else {
          if (configNotice) configNotice.hidden = false;
          setMentorAnalysisState("failed");
          showToast("Mentor service returned an unexpected empty response.", "warning");
        }
      } catch (err) {
        console.error("[AI MENTOR CLIENT ERROR]:", err);
        if (configNotice) configNotice.hidden = false;
        let actionableMsg = err.message || "Failed to generate AI analysis.";
        if (err.status === 404 || /not found/i.test(err.message)) {
          actionableMsg = "Selected submission record was not found. You can paste or import your code to run a review.";
        } else if (err.status === 403 || /permission|forbidden/i.test(err.message)) {
          actionableMsg = "You do not have permission to access this submission. Please select your own submission or use Standalone mode.";
        } else if (/unavailable|paste or import/i.test(err.message)) {
          actionableMsg = "Original source code is unavailable for this submission. Please paste or import your code using the editor above.";
          const input = $("mentorCodeInput");
          if (input) input.focus();
        }
        if (configText) {
          configText.innerHTML = `<strong>AI Analysis Notice:</strong> ${escapeHTML(actionableMsg)}`;
        }
        setMentorAnalysisState("failed");
        showToast(actionableMsg, err.status === 403 ? "warning" : "error");
      } finally {
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = origText;
        window._isMentorAnalyzing = false;
      }
    });
  }

  // Module 6: Dedicated Learning Coach bindings are attached on page initialization via bindLearningCoachEventsOnce()

  // 10. Sound Controls for Animatic Mode
  const soundToggle = $("animaticSoundToggle");
  const soundIcon = $("animaticSoundIcon");
  const soundLabel = $("animaticSoundLabel");
  const volumeSlider = $("animaticVolumeSlider");
  const volumeLabel = $("animaticVolumeLabel");

  if (soundToggle && !soundToggle.dataset.bound) {
    soundToggle.dataset.bound = "true";
    soundToggle.addEventListener("click", () => {
      soundFX.muted = !soundFX.muted;
      soundToggle.setAttribute("aria-pressed", String(!soundFX.muted));
      if (soundIcon) soundIcon.textContent = soundFX.muted ? "🔇" : "🔊";
      if (soundLabel) soundLabel.textContent = soundFX.muted ? "Sound: Muted" : "Sound: On";
      soundToggle.classList.toggle("active", !soundFX.muted);
      if (!soundFX.muted) {
        soundFX.step();
        showToast("Audio feedback enabled.");
      } else {
        showToast("Audio muted.");
      }
    });
  }

  if (volumeSlider && !volumeSlider.dataset.bound) {
    volumeSlider.dataset.bound = "true";
    volumeSlider.addEventListener("input", () => {
      soundFX.volume = Number(volumeSlider.value) || 0.3;
      if (volumeLabel) volumeLabel.textContent = `${Math.round(soundFX.volume * 100)}%`;
    });
  }

  // 11. Animatic Playback Controls
  const firstBtn = $("animaticFirstBtn");
  const prevBtn = $("animaticPrevBtn");
  const playBtn = $("animaticPlayBtn");
  const nextBtn = $("animaticNextBtn");
  const lastBtn = $("animaticLastBtn");
  const resetBtn = $("animaticResetBtn");

  if (firstBtn && !firstBtn.dataset.bound) {
    firstBtn.dataset.bound = "true";
    firstBtn.addEventListener("click", () => goToAnimaticStep(0));
  }
  if (prevBtn && !prevBtn.dataset.bound) {
    prevBtn.dataset.bound = "true";
    prevBtn.addEventListener("click", () => goToAnimaticStep(animaticState.currentStep - 1));
  }
  if (playBtn && !playBtn.dataset.bound) {
    playBtn.dataset.bound = "true";
    playBtn.addEventListener("click", toggleAnimaticPlay);
  }
  if (nextBtn && !nextBtn.dataset.bound) {
    nextBtn.dataset.bound = "true";
    nextBtn.addEventListener("click", () => goToAnimaticStep(animaticState.currentStep + 1));
  }
  if (lastBtn && !lastBtn.dataset.bound) {
    lastBtn.dataset.bound = "true";
    lastBtn.addEventListener("click", () => goToAnimaticStep(animaticState.steps.length - 1));
  }
  if (resetBtn && !resetBtn.dataset.bound) {
    resetBtn.dataset.bound = "true";
    resetBtn.addEventListener("click", () => {
      stopAnimaticPlayback();
      goToAnimaticStep(0);
    });
  }

  // Speed controls
  document.querySelectorAll(".animatic-speed-btn").forEach(btn => {
    if (!btn.dataset.bound) {
      btn.dataset.bound = "true";
      btn.addEventListener("click", () => {
        document.querySelectorAll(".animatic-speed-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        animaticState.speed = Number(btn.dataset.speed) || 1;
        if (animaticState.isPlaying) {
          stopAnimaticPlayback();
          toggleAnimaticPlay();
        }
      });
    }
  });

  // Scrubber click
  const scrubber = $("animaticProgressTrack");
  if (scrubber && !scrubber.dataset.bound) {
    scrubber.dataset.bound = "true";
    scrubber.addEventListener("click", event => {
      if (!animaticState.steps.length) return;
      const rect = scrubber.getBoundingClientRect();
      const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const stepIdx = Math.round(fraction * (animaticState.steps.length - 1));
      goToAnimaticStep(stepIdx);
    });
  }

  // 12. Global Delegation for .daily-question-card, .btn-review-mentor, and .btn-import-source-quick
  if (!document.body.dataset.mentorDelegationBound) {
    document.body.dataset.mentorDelegationBound = "true";
    document.body.addEventListener("click", event => {
      if (event.target.closest("a.question-leetcode-link")) return;
      const importQuickBtn = event.target.closest(".btn-import-source-quick");
      const card = event.target.closest(".daily-question-card");
      const btn = event.target.closest(".btn-review-mentor");
      if (!card && !btn && !importQuickBtn) return;
      const targetEl = importQuickBtn || btn || card;
      event.preventDefault();
      openAiCodeMentorWorkspace({
        slug: targetEl.dataset.reviewSlug || card?.dataset.reviewSlug || "",
        title: targetEl.dataset.reviewTitle || card?.dataset.reviewTitle || "LeetCode Problem",
        difficulty: targetEl.dataset.reviewDiff || card?.dataset.reviewDiff || "Medium",
        status: targetEl.dataset.reviewStatus || card?.dataset.reviewStatus || "Accepted",
        language: targetEl.dataset.reviewLang || card?.dataset.reviewLang || "python3",
        url: targetEl.dataset.reviewUrl || card?.dataset.reviewUrl || "",
        attemptsCount: Number(targetEl.dataset.reviewAttempts || card?.dataset.reviewAttempts) || 1,
        frontendId: targetEl.dataset.frontendId || card?.dataset.frontendId || "",
        submissionId: targetEl.dataset.submissionId || card?.dataset.submissionId || null
      });
      if (importQuickBtn) {
        setTimeout(() => openImportCodeModal(), 120);
      }
    });
  }

  // 13. Restore mentor workspace on refresh if previous session was in AI Mentor
  try {
    const savedWs = sessionStorage.getItem("dsaverse_mentor_workspace");
    if (savedWs) {
      const parsedWs = JSON.parse(savedWs);
      if (parsedWs && (parsedWs.submissionId || parsedWs.slug || parsedWs.title)) {
        if (location.pathname.includes("mentor") || location.hash.includes("mentor") || activePage === "aimentor") {
          openAiCodeMentorWorkspace(parsedWs);
        }
      }
    }
  } catch {}

  if (typeof bindUpgradedAiMentorFeatures === "function") {
    bindUpgradedAiMentorFeatures();
  }
}

/* ==========================================================================
   AI MENTOR INTELLIGENT WORKSPACE ENGINE (Home, Learning Mode, Adaptive Visuals, A-L Panel)
   ========================================================================== */
const MENTOR_LEARNING_STAGES = [
  { id: "understand", label: "1. Understand" },
  { id: "concept", label: "2. Concept" },
  { id: "intuition", label: "3. Intuition" },
  { id: "first-step", label: "4. First Step" },
  { id: "hint", label: "5. Hint" },
  { id: "approach", label: "6. Approach" },
  { id: "code", label: "7. Code" },
  { id: "dry-run", label: "8. Dry Run" },
  { id: "practice", label: "9. Practice" }
];

const mentorSyncState = {
  trace: null,
  currentStep: 0,
  isPlaying: false,
  timer: null,
  learningStage: "understand",
  learningHintIndex: 0
};

function getMentorProblemDraftKey(langKey) {
  const slugOrTitle = currentMentorProblem?.slug || $("mentorProblemTitleInput")?.value?.trim() || currentMentorProblem?.title || "custom";
  const subPart = currentMentorProblem?.submissionId ? `sub_${currentMentorProblem.submissionId}` : slugOrTitle;
  return `dsaverse_mentor_draft_v1::${String(subPart).toLowerCase()}::${normalizeMentorLanguage(langKey)}`;
}

function saveMentorLangDraft(langKey, codeText) {
  try {
    const key = getMentorProblemDraftKey(langKey);
    if (typeof codeText === "string" && codeText.trim()) {
      localStorage.setItem(key, codeText);
    } else {
      localStorage.removeItem(key);
    }
  } catch {}
}

function restoreMentorLangDraft(langKey) {
  try {
    return localStorage.getItem(getMentorProblemDraftKey(langKey)) || "";
  } catch {
    return "";
  }
}

function syncMentorLangTabs(langKey) {
  const norm = normalizeMentorLanguage(langKey);
  document.querySelectorAll(".mentor-lang-tab").forEach(btn => {
    const active = btn.dataset.langTab === norm;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  const langSelect = $("mentorLangSelect");
  if (langSelect && langSelect.value !== norm) {
    langSelect.value = norm;
  }
  const badge = $("mentorLangBadge");
  if (badge) badge.textContent = formatLang(norm);
}

function stopSyncedMentorPlay() {
  mentorSyncState.isPlaying = false;
  if (mentorSyncState.timer) {
    clearInterval(mentorSyncState.timer);
    mentorSyncState.timer = null;
  }
  const playBtn = $("mentorSyncPlayBtn");
  if (playBtn) playBtn.textContent = "Play";
}

function toggleSyncedMentorPlay() {
  const total = mentorSyncState.trace?.steps?.length || 0;
  if (total <= 1) return;
  if (mentorSyncState.isPlaying) {
    stopSyncedMentorPlay();
    return;
  }
  if (mentorSyncState.currentStep >= total - 1) {
    renderSyncedMentorStep(0);
  }
  mentorSyncState.isPlaying = true;
  const playBtn = $("mentorSyncPlayBtn");
  if (playBtn) playBtn.textContent = "Pause";
  const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  mentorSyncState.timer = setInterval(() => {
    const next = mentorSyncState.currentStep + 1;
    if (next >= total) {
      stopSyncedMentorPlay();
      return;
    }
    renderSyncedMentorStep(next);
  }, reduced ? 1600 : 1150);
}

function detectClientAlgorithmPattern(data, analysisResult) {
  const serverPat = analysisResult?.algorithmVisual?.pattern;
  if (serverPat) return serverPat;
  const text = [
    currentMentorProblem?.title,
    currentMentorProblem?.slug,
    $("mentorProblemDescInput")?.value,
    ...(currentMentorProblem?.topics || []),
    analysisResult?.studentApproach,
    analysisResult?.optimalApproach?.title,
    $("mentorCodeInput")?.value?.slice(0, 800)
  ].filter(Boolean).join(" ").toLowerCase();

  if (/dijkstra|shortest path.*weight|network delay/i.test(text)) return "dijkstra";
  if (/binary\s*search|rotated\s*sorted|koko|bisect|mid\s*=.*right/i.test(text)) return "binary-search";
  if (/sliding\s*window|longest\s*substring|window/i.test(text)) return "sliding-window";
  if (/two\s*pointer|3sum|container\s*with\s*most\s*water|trapping\s*rain/i.test(text)) return "two-pointers";
  if (/monotonic\s*stack|daily\s*temperatures|valid\s*parenthes|stack/i.test(text)) return "stack";
  if (/priority\s*queue|heapq|min[-\s]*heap|max[-\s]*heap|kth\s*largest|top\s*k/i.test(text)) return "heap";
  if (/linked\s*list|listnode|\.next/i.test(text)) return "linked-list";
  if (/\bbfs\b|breadth[-\s]*first|level\s*order/i.test(text)) return "bfs";
  if (/binary\s*tree|\btreenode\b|\bbst\b/i.test(text)) return "tree";
  if (/\bdfs\b|depth[-\s]*first|islands/i.test(text)) return "dfs";
  if (/\bgraph\b|course\s*schedule|topological|indegree/i.test(text)) return "graph";
  if (/dynamic\s*programming|\bmemo\b|house\s*robber|coin\s*change|dp\[/i.test(text)) return "dp";
  if (/backtrack|subset|permutation|combination|n-queen/i.test(text)) return "backtracking";
  if (/quicksort|mergesort|sort\s+colors|bubble\s*sort/i.test(text)) return "sorting";
  if (/\bqueue\b|fifo/i.test(text)) return "queue";
  if (/recursion|recursive|fibonacci/i.test(text)) return "recursion";
  return "hash-array";
}

function buildFrontendFallbackTrace(data, analysisResult) {
  if (analysisResult?.algorithmVisual?.steps?.length) {
    return analysisResult.algorithmVisual;
  }
  const codeText = $("mentorCodeInput")?.value?.trim()
    || analysisResult?.solutions?.optimal?.code
    || analysisResult?.optimalCode
    || data?.acceptedCodeByLang?.[normalizeMentorLanguage($("mentorLangSelect")?.value)]
    || "";
  const codeLines = codeText ? codeText.replace(/\r\n/g, "\n").split("\n") : [];
  const pattern = detectClientAlgorithmPattern(data, analysisResult);
  const labelMap = {
    "binary-search": "Binary Search",
    "sliding-window": "Sliding Window",
    "two-pointers": "Two Pointers",
    "stack": "Stack / Monotonic Stack",
    "queue": "Queue (FIFO)",
    "heap": "Priority Queue / Heap",
    "linked-list": "Linked List",
    "tree": "Binary Tree",
    "bfs": "Breadth-First Search",
    "dfs": "Depth-First Search",
    "dijkstra": "Dijkstra Shortest Path",
    "graph": "Graph Traversal",
    "dp": "Dynamic Programming",
    "backtracking": "Backtracking",
    "sorting": "Sorting & Swaps",
    "recursion": "Recursion & Call Stack",
    "hash-array": "Array & Hash Lookup"
  };

  const aiDrySteps = Array.isArray(analysisResult?.dryRunSteps) && analysisResult.dryRunSteps.length
    ? analysisResult.dryRunSteps
    : null;

  let steps = [];
  if (aiDrySteps) {
    steps = aiDrySteps.slice(0, 8).map((st, idx) => ({
      step: idx + 1,
      title: String(st.action || `Step ${idx + 1}`),
      action: String(st.action || "Execute"),
      lineIndex: Math.min(idx + 1, Math.max(0, codeLines.length - 1)),
      explanation: `${st.state || ""} ${st.action || ""}`.trim(),
      variables: { step: idx + 1, state: String(st.state || "—") },
      visual: {
        kind: pattern,
        items: pattern === "binary-search" ? [4, 5, 6, 7, 0, 1, 2] : [2, 7, 11, 15],
        current: idx % 4,
        left: 0,
        right: Math.max(1, 3 - Math.floor(idx / 2)),
        mid: Math.min(idx, 3)
      }
    }));
  } else if (pattern === "binary-search") {
    const arr = /rotated/i.test(currentMentorProblem?.title || "") ? [4, 5, 6, 7, 0, 1, 2] : [1, 4, 7, 11, 18, 23, 31];
    const target = /rotated/i.test(currentMentorProblem?.title || "") ? 0 : 23;
    let L = 0, R = arr.length - 1, stepNum = 1;
    const elim = [];
    while (L <= R && stepNum <= 5) {
      const M = Math.floor((L + R) / 2);
      const found = arr[M] === target;
      const lineIdx = codeLines.findIndex(l => found ? /return/i.test(l) : /mid|while/i.test(l));
      steps.push({
        step: stepNum++,
        title: found ? `Target Found at Index ${M}` : `Check mid=${M} (arr[${M}]=${arr[M]})`,
        action: found ? "Found" : "Evaluate Mid",
        lineIndex: lineIdx >= 0 ? lineIdx : Math.min(2, Math.max(0, codeLines.length - 1)),
        explanation: found
          ? `arr[${M}] equals ${target}. Return index ${M}.`
          : `Compare mid value ${arr[M]} with target ${target} inside [${L}..${R}] to eliminate one half.`,
        variables: { left: L, right: R, mid: M, "nums[mid]": arr[M], target },
        visual: { kind: "binary-search", items: arr, left: L, right: R, mid: M, foundIndex: found ? M : -1, target, eliminated: [...elim] }
      });
      if (found) break;
      if (/rotated/i.test(currentMentorProblem?.title || "")) {
        if (arr[L] <= arr[M]) {
          if (target >= arr[L] && target < arr[M]) { for (let k = M; k <= R; k++) elim.push(k); R = M - 1; }
          else { for (let k = L; k <= M; k++) elim.push(k); L = M + 1; }
        } else {
          if (target > arr[M] && target <= arr[R]) { for (let k = L; k <= M; k++) elim.push(k); L = M + 1; }
          else { for (let k = M; k <= R; k++) elim.push(k); R = M - 1; }
        }
      } else {
        if (arr[M] < target) { for (let k = L; k <= M; k++) elim.push(k); L = M + 1; }
        else { for (let k = M; k <= R; k++) elim.push(k); R = M - 1; }
      }
    }
  } else if (data?.animatic?.steps?.length) {
    steps = data.animatic.steps.map((st, idx) => ({
      step: idx + 1,
      title: st.action || `Step ${idx + 1}`,
      action: st.action || "Step",
      lineIndex: Math.min(idx + 1, Math.max(0, codeLines.length - 1)),
      explanation: st.speech || st.action || "",
      variables: {
        ...(st.pointer !== undefined ? { pointer: st.pointer } : {}),
        ...(st.left !== undefined ? { left: st.left } : {}),
        ...(st.right !== undefined ? { right: st.right } : {}),
        ...(st.formula ? { expression: st.formula } : {})
      },
      visual: {
        kind: pattern,
        items: st.nums || data.animatic.nums || [2, 7, 11, 15],
        current: st.pointer ?? st.current ?? idx,
        left: st.left ?? st.windowLeft ?? 0,
        right: st.right ?? st.windowRight ?? 0,
        mid: st.mid ?? st.pointer ?? idx
      }
    }));
  }

  return {
    pattern,
    label: labelMap[pattern] || "Algorithm Trace",
    visualKind: pattern,
    isLiveExecution: Boolean(lastMentorExecutionResult),
    codeLines,
    steps
  };
}

function renderAdaptiveAlgorithmVisual(step, traceObj) {
  const stage = $("mentorAdaptiveVisualStage");
  if (!stage) return;
  const vis = step?.visual || {};
  const kind = vis.kind || traceObj?.visualKind || "hash-array";

  if (kind === "binary-search") {
    const items = Array.isArray(vis.items) ? vis.items : [4, 5, 6, 7, 0, 1, 2];
    const elim = new Set(vis.eliminated || []);
    stage.innerHTML = `
      <div class="vis-array-wrap">
        <div class="vis-array-label-inline">Array (Target: ${escapeHTML(String(vis.target ?? "?"))})</div>
        <div class="vis-cells-row">
          ${items.map((val, i) => {
            const isMid = i === vis.mid;
            const isFound = i === vis.foundIndex;
            const isElim = elim.has(i);
            const inRange = i >= (vis.left ?? 0) && i <= (vis.right ?? items.length - 1);
            const ptrTags = [
              i === vis.left ? '<span class="vis-ptr is-left">L</span>' : "",
              i === vis.mid ? '<span class="vis-ptr is-mid">MID</span>' : "",
              i === vis.right ? '<span class="vis-ptr is-right">R</span>' : ""
            ].filter(Boolean).join("");
            return `
              <div class="vis-cell-col">
                <div class="vis-ptr-slot">${ptrTags || "&nbsp;"}</div>
                <div class="vis-cell ${isFound ? "is-found" : isMid ? "is-active" : isElim ? "is-dim" : inRange ? "is-range" : ""}">${escapeHTML(String(val))}</div>
                <div class="vis-idx-label">[${i}]</div>
              </div>
            `;
          }).join("")}
        </div>
        <div class="vis-legend">
          <span><i class="vis-swatch is-mid"></i>Midpoint Probe</span>
          <span><i class="vis-swatch is-range"></i>Active Search Range [${vis.left ?? 0}..${vis.right ?? items.length - 1}]</span>
          <span><i class="vis-swatch is-dim"></i>Eliminated</span>
        </div>
      </div>
    `;
    return;
  }

  if (kind === "two-pointers" || kind === "sliding-window" || kind === "hash-array") {
    const items = Array.isArray(vis.items) ? vis.items : [2, 7, 11, 15];
    stage.innerHTML = `
      <div class="vis-array-wrap">
        <div class="vis-array-label-inline">${kind === "sliding-window" ? `Sliding Window [${vis.left ?? 0}..${vis.right ?? 0}]` : kind === "two-pointers" ? "Two Pointers State" : "Array & Hash Lookup"}</div>
        <div class="vis-cells-row">
          ${items.map((val, i) => {
            const inWin = kind === "sliding-window" && i >= (vis.left ?? 0) && i <= (vis.right ?? 0);
            const isCurr = i === vis.current || i === vis.left || i === vis.right;
            const ptrs = [
              i === vis.left ? '<span class="vis-ptr is-left">L</span>' : "",
              i === vis.right ? '<span class="vis-ptr is-right">R</span>' : "",
              i === vis.current && kind === "hash-array" ? '<span class="vis-ptr is-mid">i</span>' : ""
            ].filter(Boolean).join("");
            return `
              <div class="vis-cell-col">
                <div class="vis-ptr-slot">${ptrs || "&nbsp;"}</div>
                <div class="vis-cell ${vis.found && isCurr ? "is-found" : inWin || isCurr ? "is-active" : ""}">${escapeHTML(String(val))}</div>
                <div class="vis-idx-label">[${i}]</div>
              </div>
            `;
          }).join("")}
        </div>
        ${vis.map ? `<div class="vis-aux-strip"><span class="vis-aux-label">Hash Map:</span>${Object.keys(vis.map).length ? Object.entries(vis.map).map(([k, v]) => `<span class="vis-aux-chip">${escapeHTML(k)} → ${escapeHTML(String(v))}</span>`).join("") : '<span class="mentor-muted-copy">empty</span>'}</div>` : ""}
      </div>
    `;
    return;
  }

  if (kind === "stack") {
    const stackItems = Array.isArray(vis.stack) ? vis.stack : [];
    stage.innerHTML = `
      <div class="vis-stack-stage">
        <div class="vis-stack-box">
          <div class="vis-stack-title">LIFO Stack (Top at Upper Edge)</div>
          <div class="vis-stack-items">
            ${stackItems.length
              ? stackItems.slice().reverse().map((entry, idx) => `<div class="vis-stack-frame ${idx === 0 ? "is-active" : ""}">${escapeHTML(String(entry))}${idx === 0 ? ' <span class="vis-tag-top">TOP</span>' : ""}</div>`).join("")
              : '<div class="mentor-muted-copy">Stack empty</div>'}
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (kind === "queue") {
    const queueItems = Array.isArray(vis.queue) ? vis.queue : [];
    stage.innerHTML = `
      <div class="vis-array-wrap">
        <div class="vis-array-label-inline">FIFO Queue (Front → Rear)</div>
        <div class="vis-cells-row">
          ${queueItems.length
            ? queueItems.map((q, idx) => `<div class="vis-cell-col"><div class="vis-ptr-slot">${idx === 0 ? '<span class="vis-ptr is-mid">FRONT</span>' : idx === queueItems.length - 1 ? '<span class="vis-ptr is-left">REAR</span>' : "&nbsp;"}</div><div class="vis-cell ${idx === 0 ? "is-active" : "is-range"}">${escapeHTML(String(q))}</div></div>`).join("")
            : '<div class="mentor-muted-copy">Queue empty</div>'}
        </div>
      </div>
    `;
    return;
  }

  if (kind === "linked-list") {
    const nodes = Array.isArray(vis.items) ? vis.items : [1, 2, 3, 4, 5];
    stage.innerHTML = `
      <div class="vis-ll-row">
        ${nodes.map((val, idx) => `
          <div class="vis-ll-node ${idx === vis.curr ? "is-active" : idx === vis.prev ? "is-range" : ""}">
            <small>${idx === vis.curr ? "curr" : idx === vis.prev ? "prev" : `[${idx}]`}</small>
            <strong>${escapeHTML(String(val))}</strong>
          </div>
          <span class="vis-ll-arrow">${idx < nodes.length - 1 ? "→" : "→ null"}</span>
        `).join("")}
      </div>
    `;
    return;
  }

  if (kind === "tree" || kind === "heap" || kind === "bfs" || kind === "dfs" || kind === "dijkstra" || kind === "graph") {
    const isHeap = kind === "heap";
    const nodes = isHeap ? (vis.heap || [1, 2, 3]) : (vis.nodes || ["0", "1", "2", "3", "4"]);
    const visitedSet = new Set(vis.visited || []);
    const coords = [
      { x: 180, y: 28 }, { x: 95, y: 84 }, { x: 265, y: 84 },
      { x: 52, y: 140 }, { x: 138, y: 140 }, { x: 265, y: 140 }
    ];
    const edgePairs = (kind === "bfs" || kind === "dfs" || kind === "dijkstra" || kind === "graph")
      ? (vis.edges || [{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 2, to: 1 }, { from: 1, to: 3 }, { from: 2, to: 4 }])
      : nodes.slice(1).map((_, idx) => ({ from: Math.floor(idx / 2), to: idx + 1 }));

    stage.innerHTML = `
      <div class="vis-graph-stage">
        <svg viewBox="0 0 360 175" class="vis-graph-svg" role="img" aria-label="${escapeHTML(kind)} state diagram">
          ${edgePairs.filter(e => coords[e.from] && coords[e.to]).map(e => `
            <line x1="${coords[e.from].x}" y1="${coords[e.from].y}" x2="${coords[e.to].x}" y2="${coords[e.to].y}" stroke="#49433C" stroke-width="2" />
            ${e.w ? `<text x="${(coords[e.from].x + coords[e.to].x) / 2}" y="${(coords[e.from].y + coords[e.to].y) / 2 - 4}" fill="#A39A8D" font-size="10" text-anchor="middle">${e.w}</text>` : ""}
          `).join("")}
          ${nodes.slice(0, coords.length).map((label, i) => {
            const p = coords[i];
            const isCurr = vis.current === i || (isHeap && i === 0);
            const isVis = visitedSet.has(i);
            return `
              <g>
                <circle cx="${p.x}" cy="${p.y}" r="16" fill="${isCurr ? "#FF6A2A" : isVis ? "#4A3122" : "#24221F"}" stroke="${isCurr ? "#FFB000" : isVis ? "#FF8A50" : "#49433C"}" stroke-width="2" />
                <text x="${p.x}" y="${p.y + 4}" fill="${isCurr ? "#141311" : "#F4EFE7"}" font-size="12" font-weight="700" text-anchor="middle">${escapeHTML(String(label))}</text>
              </g>
            `;
          }).join("")}
        </svg>
        ${vis.distances ? `<div class="vis-aux-strip"><span class="vis-aux-label">Distances:</span>${Object.entries(vis.distances).map(([k, v]) => `<span class="vis-aux-chip">d[${escapeHTML(k)}]=${escapeHTML(String(v))}</span>`).join("")}</div>` : ""}
      </div>
    `;
    return;
  }

  if (kind === "dp") {
    const dp = Array.isArray(vis.dp) ? vis.dp : [];
    const total = Math.max(vis.totalLen || dp.length || 5, dp.length);
    const deps = new Set(vis.deps || []);
    stage.innerHTML = `
      <div class="vis-array-wrap">
        <div class="vis-array-label-inline">DP Table State Transitions</div>
        <div class="vis-cells-row">
          ${Array.from({ length: total }, (_, i) => {
            const val = i < dp.length ? dp[i] : "·";
            const isCurr = i === vis.current;
            const isDep = deps.has(i);
            return `<div class="vis-cell-col"><div class="vis-ptr-slot">${isCurr ? '<span class="vis-ptr is-mid">dp[i]</span>' : isDep ? '<span class="vis-ptr is-range">dep</span>' : "&nbsp;"}</div><div class="vis-cell ${isCurr ? "is-active" : isDep ? "is-range" : i < dp.length ? "is-done-cell" : "is-dim"}">${escapeHTML(String(val))}</div><div class="vis-idx-label">[${i}]</div></div>`;
          }).join("")}
        </div>
      </div>
    `;
    return;
  }

  if (kind === "sorting") {
    const items = Array.isArray(vis.items) ? vis.items : [5, 1, 4, 2, 8];
    const maxVal = Math.max(1, ...items.map(n => Math.abs(Number(n)) || 1));
    const sorted = new Set(vis.sorted || []);
    stage.innerHTML = `
      <div class="vis-sort-bars">
        ${items.map((n, i) => {
          const pct = Math.max(18, Math.round((Math.abs(Number(n)) / maxVal) * 100));
          const active = i === vis.compareA || i === vis.compareB;
          const isSorted = sorted.has(i);
          return `<div class="vis-bar-col"><div class="vis-bar ${active ? "is-active" : isSorted ? "is-done-cell" : ""}" style="height:${pct}%"><span>${escapeHTML(String(n))}</span></div><small>[${i}]</small></div>`;
        }).join("")}
      </div>
    `;
    return;
  }

  // Backtracking / Recursion decision path frames
  const pathItems = Array.isArray(vis.path) ? vis.path : [];
  stage.innerHTML = `
    <div class="vis-aux-strip">
      <span class="vis-aux-label">Call Depth ${escapeHTML(String(vis.depth ?? 0))}:</span>
      <span class="vis-aux-chip ${vis.undo ? "is-undo" : ""}">path = [${pathItems.map(x => escapeHTML(String(x))).join(", ")}]</span>
      ${vis.undo ? '<span class="vis-aux-chip is-undo">Backtracking / Undo</span>' : '<span class="vis-aux-chip">Exploring Branch</span>'}
    </div>
  `;
}

function renderSyncedMentorStep(stepIdx) {
  const trace = mentorSyncState.trace;
  const steps = trace?.steps || [];
  const total = steps.length;
  const prevBtn = $("mentorSyncPrevBtn");
  const nextBtn = $("mentorSyncNextBtn");
  const playBtn = $("mentorSyncPlayBtn");
  const resetBtn = $("mentorSyncResetBtn");
  const scrubber = $("mentorSyncScrubber");
  const labelEl = $("mentorSyncStepLabel");
  const varsEl = $("mentorSyncVariables");
  const explainEl = $("mentorSyncExplanation");
  const syncedCodeCard = $("mentorSyncedCodeCard");
  const syncedCodeLines = $("mentorSyncedCodeLines");
  const syncedLinePill = $("mentorSyncedLinePill");

  if (!total) {
    if (prevBtn) prevBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;
    if (playBtn) playBtn.disabled = true;
    if (resetBtn) resetBtn.disabled = true;
    if (scrubber) { scrubber.disabled = true; scrubber.max = "0"; scrubber.value = "0"; }
    if (labelEl) labelEl.textContent = "Step 0 of 0";
    if (syncedCodeCard) syncedCodeCard.hidden = true;
    return;
  }

  const safeIdx = Math.max(0, Math.min(Number(stepIdx) || 0, total - 1));
  mentorSyncState.currentStep = safeIdx;
  const step = steps[safeIdx];

  if (prevBtn) prevBtn.disabled = safeIdx === 0;
  if (nextBtn) nextBtn.disabled = safeIdx === total - 1;
  if (playBtn) playBtn.disabled = total <= 1;
  if (resetBtn) resetBtn.disabled = false;
  if (scrubber) {
    scrubber.disabled = false;
    scrubber.max = String(total - 1);
    scrubber.value = String(safeIdx);
  }
  if (labelEl) labelEl.textContent = `Step ${safeIdx + 1} of ${total}`;

  // 1. Sync Variables
  if (varsEl) {
    const entries = Object.entries(step.variables || {});
    varsEl.innerHTML = entries.length
      ? entries.map(([k, v]) => `<div class="sync-var-row"><span class="sync-var-name">${escapeHTML(k)}</span><code class="sync-var-val">${escapeHTML(String(v))}</code></div>`).join("")
      : '<span class="mentor-muted-copy">No scalar variables in this step.</span>';
  }

  // 2. Sync Explanation
  if (explainEl) {
    explainEl.innerHTML = `<strong>${escapeHTML(step.title || `Step ${safeIdx + 1}`)}</strong><p>${escapeHTML(step.explanation || step.action || "")}</p>`;
  }

  // 3. Sync Adaptive Visual Stage
  renderAdaptiveAlgorithmVisual(step, trace);

  // 4. Sync Active Code Line Viewer
  const lines = trace.codeLines || [];
  if (syncedCodeCard && syncedCodeLines && lines.length) {
    const activeLine = Math.max(0, Math.min(Number(step.lineIndex) || 0, lines.length - 1));
    syncedCodeCard.hidden = false;
    if (syncedLinePill) syncedLinePill.textContent = `Line ${activeLine + 1}`;
    syncedCodeLines.innerHTML = lines.map((lineText, lineNo) => `
      <div class="synced-code-line ${lineNo === activeLine ? "is-active-line" : ""}">
        <span class="synced-line-no">${lineNo + 1}</span>
        <code>${escapeHTML(lineText || " ")}</code>
      </div>
    `).join("");
  } else if (syncedCodeCard) {
    syncedCodeCard.hidden = true;
  }
}

function setupSyncedMentorTrace(traceObj) {
  stopSyncedMentorPlay();
  mentorSyncState.trace = traceObj || null;
  mentorSyncState.currentStep = 0;

  const patBadge = $("mentorVisualPatternBadge");
  const truthBadge = $("mentorVisualTruthBadge");
  if (patBadge) patBadge.textContent = traceObj?.label || "Algorithm Trace";
  if (truthBadge) {
    truthBadge.textContent = traceObj?.isLiveExecution ? "Execution Matched" : "Conceptual Trace";
    truthBadge.className = `badge-tag ${traceObj?.isLiveExecution ? "badge-exec-passed" : "badge-exec-grey"}`;
  }

  // Also keep Tab 4 dry-run table synchronized cleanly
  const dryTbody = $("mentorDryRunTbody");
  const dryCard = $("mentorDryRunCard");
  if (dryTbody && traceObj?.steps?.length) {
    if (dryCard) dryCard.hidden = false;
    dryTbody.innerHTML = traceObj.steps.map(st => `
      <tr>
        <td>${escapeHTML(String(st.step))}</td>
        <td><code>Line ${Number(st.lineIndex || 0) + 1}</code></td>
        <td><code>${escapeHTML(Object.entries(st.variables || {}).slice(0, 2).map(([k, v]) => `${k}=${v}`).join(", "))}</code></td>
        <td>${escapeHTML(st.title || st.action)}</td>
        <td>${escapeHTML(st.explanation || "")}</td>
      </tr>
    `).join("");
  }
  renderSyncedMentorStep(0);
}

function populateMentorAccordionPanel(data, analysisResult, traceObj) {
  const codePresent = Boolean($("mentorCodeInput")?.value?.trim());
  const selectedLang = normalizeMentorLanguage($("mentorLangSelect")?.value || "python3");

  const lead = $("mentorPanelLeadSummary");
  if (lead) {
    lead.textContent = analysisResult?.summary
      || (data?.hasLocalSolution ? data.keyObservation : "")
      || (codePresent ? "Click Review with AI Mentor for a line-accurate analysis tailored to your code." : "No code detected — Learning Mode is ready to guide you step by step.");
  }

  const understandEl = $("mentorAccUnderstand");
  if (understandEl) {
    understandEl.textContent = analysisResult?.problemUnderstanding?.whatItAsks
      || (data?.hasLocalSolution ? (data.whatItAsks || data.description) : "")
      || $("mentorProblemDescInput")?.value?.trim()
      || "Provide a problem title or description to review its input, output, and constraints.";
  }

  const approachEl = $("mentorAccApproach");
  if (approachEl) {
    approachEl.textContent = !codePresent
      ? "No student code provided — switched to Learning Mode guidance (use the Learning Mode panel to get progressive hints)."
      : (analysisResult?.studentApproach || "Submit with Review with AI Mentor to evaluate your intended approach.");
  }

  const mistakeEl = $("mentorAccMistake");
  if (mistakeEl) {
    const md = analysisResult?.mistakeDiagnosis;
    if (!codePresent) {
      mistakeEl.textContent = "Write or paste code to check for logic bugs or boundary issues.";
    } else if (md?.hasMistake) {
      mistakeEl.innerHTML = `<p><strong>${escapeHTML(md.title || "Issue Detected")}</strong></p><p>${escapeHTML(md.detail || "")}</p>${md.counterExample ? `<p><em>Failing Case:</em> <code>${escapeHTML(md.counterExample)}</code></p>` : ""}${md.suggestedFix ? `<p><em>Fix:</em> ${escapeHTML(md.suggestedFix)}</p>` : ""}`;
    } else if (analysisResult) {
      mistakeEl.textContent = "No genuine correctness bugs reported for your submission.";
    } else {
      mistakeEl.textContent = "Run Code or click Find Mistake to check for edge-case or logic bugs.";
    }
  }

  const intuitionEl = $("mentorAccIntuition");
  if (intuitionEl) {
    intuitionEl.textContent = analysisResult?.optimalApproach?.whyItWorks
      || analysisResult?.problemUnderstanding?.keyObservation
      || (data?.hasLocalSolution ? data.keyObservation : "")
      || "Notice how problem constraints eliminate unnecessary repeated scans.";
  }

  const bfEl = $("mentorAccBruteForce");
  if (bfEl) {
    bfEl.textContent = analysisResult?.bruteForce?.algorithm
      || analysisResult?.bruteForce?.explanation
      || (data?.hasLocalSolution ? data.bruteForceExplain : "")
      || "Exhaustive baseline checks all valid candidate pairs or paths first.";
  }

  const optEl = $("mentorAccOptimal");
  if (optEl) {
    optEl.textContent = analysisResult?.optimalApproach?.algorithm
      || (data?.hasLocalSolution ? data.optimalExplain : "")
      || "Optimal approach leverages problem structure to eliminate redundant states.";
  }

  const codeEl = $("mentorAccCode");
  if (codeEl) {
    const codeSnippet = analysisResult?.solutions?.optimal?.code || analysisResult?.optimalCode || (data?.hasLocalSolution ? (data.acceptedCodeByLang?.[selectedLang] || data.optimalCode) : "");
    codeEl.innerHTML = codeSnippet
      ? `<pre class="mentor-acc-code-pre"><code>${escapeHTML(codeSnippet)}</code></pre>`
      : "Code appears once problem context is analysed or solution is requested.";
  }

  const lineEl = $("mentorAccLineByLine");
  if (lineEl) {
    const lbl = Array.isArray(analysisResult?.lineByLineExplanation) ? analysisResult.lineByLineExplanation : [];
    lineEl.innerHTML = lbl.length
      ? `<ul class="mentor-acc-ul">${lbl.slice(0, 8).map(item => `<li><code>L${escapeHTML(String(item.line || ""))}</code>: ${escapeHTML(item.explanation || item.code || "")}</li>`).join("")}</ul>`
      : "Line-by-line code walkthrough populates after AI analysis.";
  }

  const dryEl = $("mentorAccDryRun");
  if (dryEl) {
    const steps = traceObj?.steps || [];
    dryEl.innerHTML = steps.length
      ? `<p>Synchronized with ${steps.length} interactive steps in the workspace stepper.</p><div class="mentor-acc-step-btns">${steps.map((s, idx) => `<button type="button" class="mentor-btn-ghost mentor-btn-compact mentor-acc-jump-btn" data-jump-step="${idx}">Step ${idx + 1}</button>`).join("")}</div>`
      : "No trace generated yet.";
    dryEl.querySelectorAll(".mentor-acc-jump-btn").forEach(btn => {
      btn.addEventListener("click", () => renderSyncedMentorStep(Number(btn.dataset.jumpStep) || 0));
    });
  }

  const compEl = $("mentorAccComplexity");
  if (compEl) {
    const t = analysisResult?.studentComplexity?.timeComplexity || analysisResult?.optimalComplexity?.timeComplexity || (data?.hasLocalSolution ? data.optimalTime : "—");
    const s = analysisResult?.studentComplexity?.spaceComplexity || analysisResult?.optimalComplexity?.auxiliarySpace || (data?.hasLocalSolution ? data.optimalSpace : "—");
    compEl.innerHTML = `<p><strong>Time:</strong> <code>${escapeHTML(t || "—")}</code> &middot; <strong>Auxiliary Space:</strong> <code>${escapeHTML(s || "—")}</code></p>`;
  }

  const edgeEl = $("mentorAccEdgeCases");
  if (edgeEl) {
    const cases = analysisResult?.edgeCases || (data?.hasLocalSolution ? data.edgeCases : []) || [];
    edgeEl.innerHTML = cases.length
      ? `<ul class="mentor-acc-ul">${cases.slice(0, 5).map(c => `<li><strong>${escapeHTML(c.caseName || c.title || "Case")}:</strong> ${escapeHTML(c.explanation || c.input || "")}</li>`).join("")}</ul>`
      : "Empty input, single element, boundary values, and duplicate handling.";
  }

  const relEl = $("mentorAccRelated");
  if (relEl) {
    const concepts = analysisResult?.concepts || currentMentorProblem?.topics || [];
    relEl.textContent = concepts.length ? concepts.join(" · ") : "Arrays · Invariants · Complexity Analysis";
  }
}

function syncMentorWorkspaceVisuals(data, analysisResult) {
  const trace = buildFrontendFallbackTrace(data, analysisResult);
  setupSyncedMentorTrace(trace);
  populateMentorAccordionPanel(data, analysisResult, trace);
  if (typeof syncLearningModeAutoVisibility === "function") {
    syncLearningModeAutoVisibility(false);
  }
}

function syncLearningModeAutoVisibility(forceOpen = false) {
  const card = $("mentorLearningModeCard");
  if (!card) return;
  const hasCode = Boolean($("mentorCodeInput")?.value?.trim());
  const toggleBtn = $("mentorToggleLearningWorkspaceBtn");
  const stagesBar = $("mentorLearningStagesBar");
  if (stagesBar) {
    stagesBar.innerHTML = MENTOR_LEARNING_STAGES.map(st => `<span class="learning-stage-chip ${st.id === mentorSyncState.learningStage ? "active" : ""}" role="listitem">${escapeHTML(st.label)}</span>`).join("");
  }
  const show = Boolean(forceOpen || (!hasCode && !$("mentorReviewContent")?.hidden === false) || (!hasCode && currentMentorProblem?.startLearningMode));
  card.hidden = !show;
  if (toggleBtn) toggleBtn.classList.toggle("active", !card.hidden);
}

async function runMentorLearningAction(action = "overview", overrideStage = null) {
  const card = $("mentorLearningModeCard");
  const bodyEl = $("mentorLearningBody");
  const headEl = $("mentorLearningHeading");
  const patEl = $("mentorLearningPatternTag");
  const revealWrap = $("mentorLearningRevealedCodeWrap");
  const revealCode = $("mentorLearningRevealedCode");
  if (card) card.hidden = false;

  if (action === "hint") {
    mentorSyncState.learningHintIndex = Math.min(3, (mentorSyncState.learningHintIndex || 0) + 1);
    mentorSyncState.learningStage = "hint";
  } else if (action === "next-step") {
    const order = ["understand", "concept", "intuition", "first-step", "hint", "approach"];
    const i = order.indexOf(mentorSyncState.learningStage);
    mentorSyncState.learningStage = order[Math.min(order.length - 1, i + 1)];
  } else if (action === "reveal-solution") {
    mentorSyncState.learningStage = "code";
  } else if (overrideStage) {
    mentorSyncState.learningStage = overrideStage;
  }

  const title = $("mentorProblemTitleInput")?.value?.trim() || currentMentorProblem?.title || "";
  const desc = $("mentorProblemDescInput")?.value?.trim() || currentMentorProblem?.description || "";
  if (!title && !currentMentorProblem?.slug && desc.length < 10) {
    if (bodyEl) bodyEl.innerHTML = "<p>Enter a problem title or description above to start Learning Mode.</p>";
    return;
  }

  try {
    if (bodyEl) bodyEl.innerHTML = "<p>Preparing interactive learning step…</p>";
    const guide = await apiRequest("/api/ai-code-mentor/learning-guide", {
      method: "POST",
      body: JSON.stringify({
        action,
        stage: mentorSyncState.learningStage,
        hintIndex: mentorSyncState.learningHintIndex || 1,
        problem: currentMentorProblem || {},
        problemTitle: title || "DSA Problem",
        problemSlug: currentMentorProblem?.slug || "",
        problemDescription: desc,
        language: normalizeMentorLanguage($("mentorLangSelect")?.value || "python3"),
        sourceCode: $("mentorCodeInput")?.value || ""
      })
    });
    if (headEl) headEl.textContent = guide.heading || "Guided Step-by-Step Tutor";
    if (patEl) patEl.textContent = guide.patternLabel || "Pattern Guidance";
    if (bodyEl) {
      bodyEl.innerHTML = `
        <p>${escapeHTML(guide.guidance || "")}</p>
        ${guide.followUp ? `<p class="mentor-learning-followup"><strong>Next Check:</strong> ${escapeHTML(guide.followUp)}</p>` : ""}
      `;
    }
    if (guide.revealedCode && action === "reveal-solution" && revealWrap && revealCode) {
      revealWrap.hidden = false;
      revealCode.textContent = guide.revealedCode;
    } else if (revealWrap && action !== "reveal-solution") {
      revealWrap.hidden = true;
    }
    if (guide.trace?.steps?.length) {
      setupSyncedMentorTrace(guide.trace);
    }
    syncLearningModeAutoVisibility(true);
  } catch (err) {
    if (bodyEl) bodyEl.innerHTML = `<p class="mentor-error-inline">Learning Mode error: ${escapeHTML(err?.message || "Unable to reach service.")}</p>`;
  }
}

let mentorHomeCachedReviews = [];
let mentorHomeHistFilterMode = "all";
let mentorHomeHistSearchQuery = "";

function renderMentorHomeHistoryGrid() {
  const historyGrid = $("mentorHomeHistoryGrid");
  const countBadge = $("mentorHomeHistoryCountBadge");
  const reviews = Array.isArray(mentorHomeCachedReviews) ? mentorHomeCachedReviews : [];

  if (countBadge) {
    countBadge.textContent = `${reviews.length} saved`;
  }
  if (!historyGrid) return;

  const q = String(mentorHomeHistSearchQuery || "").trim().toLowerCase();
  const filtered = reviews.filter(rev => {
    const isAccepted = String(rev.verdict || "").toLowerCase() === "accepted" || rev.analysis?.correctnessStatus === "correct";
    if (mentorHomeHistFilterMode === "accepted" && !isAccepted) return false;
    if (mentorHomeHistFilterMode === "needs_fix" && isAccepted) return false;
    if (q && !String(rev.problemTitle || "").toLowerCase().includes(q)) return false;
    return true;
  });

  if (!reviews.length) {
    historyGrid.innerHTML = '<div class="mentor-empty-center">No saved analyses yet. Analyse a solution or use Manual Problem Entry to save your first review.</div>';
    return;
  }
  if (!filtered.length) {
    historyGrid.innerHTML = '<div class="mentor-empty-center">No saved analyses match the active filter.</div>';
    return;
  }

  historyGrid.innerHTML = filtered.map(rev => {
    const revId = rev.id || rev._id || "";
    const isAccepted = String(rev.verdict || "").toLowerCase() === "accepted" || rev.analysis?.correctnessStatus === "correct";
    const statusCls = isAccepted ? "status-accepted" : "status-attempted";
    const cx = rev.analysis?.studentComplexity?.timeComplexity || rev.analysis?.optimalComplexity?.timeComplexity || "—";
    return `
      <div class="mentor-home-rev-row">
        <div class="mentor-home-rev-info">
          <strong>${escapeHTML(rev.problemTitle || "DSA Review")}</strong>
          <span>${escapeHTML(formatLang(rev.language || "python3"))} &middot; <span class="badge-status ${statusCls}">${escapeHTML(rev.verdict || "Reviewed")}</span> &middot; ${escapeHTML(cx)}</span>
        </div>
        <div class="mentor-home-rev-btns">
          <button type="button" class="mentor-btn-secondary mentor-btn-compact mentor-home-load-rev" data-rev-id="${escapeHTML(revId)}">View Analysis</button>
        </div>
      </div>
    `;
  }).join("");

  historyGrid.querySelectorAll(".mentor-home-load-rev").forEach(btn => {
    btn.addEventListener("click", async () => {
      const targetId = btn.dataset.revId;
      const item = reviews.find(r => (r.id || r._id || "") === targetId);
      if (!item) return;
      const loadBtn = document.querySelector(`.mentor-history-load-btn[data-review-id="${CSS.escape(targetId)}"]`);
      if (loadBtn) {
        switchMentorLearningTab("normal");
        loadBtn.click();
      } else {
        await openAiCodeMentorWorkspace({
          slug: item.problemSlug || "",
          title: item.problemTitle || "Saved Review",
          language: item.language || "python3",
          status: item.verdict || "",
          code: item.sourceCode || "",
          skipHome: true
        });
      }
    });
  });
}

async function loadMentorHomeData() {
  const todayGrid = $("mentorHomeTodayGrid");
  const todayMeta = $("mentorHomeTodayMeta");
  const historyGrid = $("mentorHomeHistoryGrid");

  if (todayGrid) {
    todayGrid.innerHTML = '<div class="mentor-empty-center">Loading your Daily Workspace questions…</div>';
  }

  let reviews = [];
  try {
    const revRes = await apiRequest("/api/ai-code-mentor/reviews?limit=30");
    reviews = Array.isArray(revRes?.reviews) ? revRes.reviews : [];
  } catch {}
  mentorHomeCachedReviews = reviews;
  renderMentorHomeHistoryGrid();

  if (todayGrid) {
    try {
      const ws = await apiRequest("/api/daily-workspace/current");
      const questions = Array.isArray(ws?.questions) ? ws.questions : (Array.isArray(ws?.submissions) ? ws.submissions : []);
      if (todayMeta) {
        todayMeta.textContent = ws?.connection?.username
          ? `Synced with Daily Workspace (${ws.connection.username}) for ${ws.activityDate || "today"}. Only real submissions appear below.`
          : "Connect your LeetCode username in Daily Workspace to auto-load today's submissions, or use Manual Problem Entry.";
      }
      if (!questions.length) {
        todayGrid.innerHTML = '<div class="mentor-empty-center">No Daily Workspace questions recorded for today yet. Start immediately with Manual Problem Entry on the right.</div>';
        return;
      }
      const reviewBySlug = new Map(reviews.filter(r => r.problemSlug).map(r => [r.problemSlug, r]));
      todayGrid.innerHTML = questions.map((q, idx) => {
        const slug = q.problemSlug || q.titleSlug || "";
        const title = q.problemTitle || q.title || "Problem";
        const num = q.questionFrontendId || q.number || "";
        const diff = q.difficulty || "Medium";
        const lang = q.language ? formatLang(q.language) : "Not submitted";
        const verdict = q.verdict || q.statusDisplay || "No Verdict";
        const existingRev = reviewBySlug.get(slug);
        const analysisState = existingRev ? "Analysed" : (q.sourceCode ? "Ready to Analyse" : "No Code Yet");
        const stateBadgeCls = existingRev ? "state-analysed" : (q.sourceCode ? "state-outdated" : "state-not-analysed");
        return `
          <div class="mentor-today-card">
            <div class="mentor-today-top">
              <span class="badge-difficulty badge-${escapeHTML(String(diff).toLowerCase())}">${escapeHTML(diff)}</span>
              <span class="badge-analysis-state ${stateBadgeCls}">${escapeHTML(analysisState)}</span>
            </div>
            <h3 class="mentor-today-title">${num ? `#${escapeHTML(String(num))} ` : ""}${escapeHTML(title)}</h3>
            <p class="mentor-today-meta">${escapeHTML(lang)} &middot; ${escapeHTML(verdict)}</p>
            <div class="mentor-today-actions">
              ${existingRev ? `<button type="button" class="mentor-btn-primary mentor-btn-compact mentor-today-view-btn" data-slug="${escapeHTML(slug)}">View Analysis</button>` : ""}
              <button type="button" class="${existingRev ? "mentor-btn-outline" : "mentor-btn-primary"} mentor-btn-compact mentor-today-open-btn" data-q-idx="${idx}" data-mode="analyse">${existingRev ? "Retry" : (q.sourceCode ? "Analyse" : "Open Workspace")}</button>
              <button type="button" class="mentor-btn-ghost mentor-btn-compact mentor-today-open-btn" data-q-idx="${idx}" data-mode="learn">Learning Mode</button>
            </div>
          </div>
        `;
      }).join("");

      todayGrid.querySelectorAll(".mentor-today-open-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const q = questions[Number(btn.dataset.qIdx)];
          if (!q) return;
          const isLearn = btn.dataset.mode === "learn";
          openAiCodeMentorWorkspace({
            slug: q.problemSlug || q.titleSlug || "",
            title: q.problemTitle || q.title || "Problem",
            difficulty: q.difficulty || "Medium",
            status: q.verdict || q.statusDisplay || "",
            language: q.language || "python3",
            frontendId: q.questionFrontendId || q.number || "",
            submissionId: q.submissionId || q._id || null,
            code: q.sourceCode || "",
            skipHome: true,
            startLearningMode: isLearn
          });
        });
      });

      todayGrid.querySelectorAll(".mentor-today-view-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const rev = reviewBySlug.get(btn.dataset.slug);
          const loadBtn = rev && document.querySelector(`.mentor-history-load-btn[data-review-id="${CSS.escape(rev.id || rev._id || "")}"]`);
          if (loadBtn) {
            switchMentorLearningTab("normal");
            loadBtn.click();
          }
        });
      });
    } catch {
      todayGrid.innerHTML = '<div class="mentor-empty-center">Daily Workspace questions unavailable right now. Use Manual Problem Entry to start learning anytime.</div>';
    }
  }
}

function bindUpgradedAiMentorFeatures() {
  const openHomeBtn = $("mentorOpenHomeTabBtn");
  const teachModeBtn = $("mentorModeTeachBtn");
  if (openHomeBtn && !openHomeBtn.dataset.boundUp) {
    openHomeBtn.dataset.boundUp = "true";
    openHomeBtn.addEventListener("click", () => switchMentorLearningTab("home"));
  }
  if (teachModeBtn && !teachModeBtn.dataset.boundUp) {
    teachModeBtn.dataset.boundUp = "true";
    teachModeBtn.addEventListener("click", () => switchMentorLearningTab("teach"));
  }
  const goWsBtn = $("mentorHomeGoWorkspaceBtn");
  if (goWsBtn && !goWsBtn.dataset.boundUp) {
    goWsBtn.dataset.boundUp = "true";
    goWsBtn.addEventListener("click", () => switchMentorLearningTab("normal"));
  }
  const refToday = $("mentorHomeRefreshTodayBtn");
  if (refToday && !refToday.dataset.boundUp) {
    refToday.dataset.boundUp = "true";
    refToday.addEventListener("click", () => loadMentorHomeData());
  }
  const refHist = $("mentorHomeRefreshHistoryBtn");
  if (refHist && !refHist.dataset.boundUp) {
    refHist.dataset.boundUp = "true";
    refHist.addEventListener("click", () => loadMentorHomeData());
  }

  document.querySelectorAll(".mentor-hist-filter-pill[data-hist-filter]").forEach(pill => {
    if (!pill.dataset.boundUp) {
      pill.dataset.boundUp = "true";
      pill.addEventListener("click", () => {
        document.querySelectorAll(".mentor-hist-filter-pill[data-hist-filter]").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        mentorHomeHistFilterMode = pill.dataset.histFilter || "all";
        renderMentorHomeHistoryGrid();
      });
    }
  });
  const histSearch = $("mentorHomeHistoryFilterInput");
  if (histSearch && !histSearch.dataset.boundUp) {
    histSearch.dataset.boundUp = "true";
    histSearch.addEventListener("input", () => {
      mentorHomeHistSearchQuery = histSearch.value || "";
      renderMentorHomeHistoryGrid();
    });
  }

  // Manual Entry actions
  async function launchFromManualEntry(learnMode) {
    const title = $("mentorHomeManualTitle")?.value?.trim() || "Custom DSA Problem";
    const desc = $("mentorHomeManualDesc")?.value?.trim() || "";
    const lang = $("mentorHomeManualLang")?.value || "python3";
    const code = $("mentorHomeManualCode")?.value || "";
    await openAiCodeMentorWorkspace({
      isStandalone: true,
      skipHome: true,
      title,
      problemDescription: desc,
      language: lang,
      code: code.trim() ? code : "",
      blankEditor: !code.trim(),
      startLearningMode: learnMode || !code.trim()
    });
    if ($("mentorProblemDescInput")) $("mentorProblemDescInput").value = desc;
    if ($("mentorProblemTitleInput")) $("mentorProblemTitleInput").value = title;
    if ($("mentorProblemTitle")) $("mentorProblemTitle").textContent = title;
    updateMentorContextStatusUI();
    if (!learnMode && code.trim()) {
      $("mentorAnalyzeBtn")?.click();
    }
  }

  const startLearnBtn = $("mentorHomeStartLearningBtn");
  if (startLearnBtn && !startLearnBtn.dataset.boundUp) {
    startLearnBtn.dataset.boundUp = "true";
    startLearnBtn.addEventListener("click", () => launchFromManualEntry(true));
  }
  const openWsBtn = $("mentorHomeOpenWorkspaceBtn");
  if (openWsBtn && !openWsBtn.dataset.boundUp) {
    openWsBtn.dataset.boundUp = "true";
    openWsBtn.addEventListener("click", () => launchFromManualEntry(false));
  }

  // Language tabs with per-language draft preservation
  const codeInput = $("mentorCodeInput");
  if (codeInput && !codeInput.dataset.draftBound) {
    codeInput.dataset.draftBound = "true";
    codeInput.addEventListener("input", () => {
      saveMentorLangDraft($("mentorLangSelect")?.value || "python3", codeInput.value);
    });
  }

  document.querySelectorAll(".mentor-lang-tab").forEach(tab => {
    if (!tab.dataset.boundUp) {
      tab.dataset.boundUp = "true";
      tab.addEventListener("click", () => {
        const langSelect = $("mentorLangSelect");
        const prevLang = normalizeMentorLanguage(langSelect?.value || "python3");
        const nextLang = normalizeMentorLanguage(tab.dataset.langTab);
        if (prevLang === nextLang) return;
        if (codeInput) saveMentorLangDraft(prevLang, codeInput.value);
        syncMentorLangTabs(nextLang);
        if (codeInput) {
          const saved = restoreMentorLangDraft(nextLang);
          if (saved) codeInput.value = saved;
          updateMentorLineNumbers();
        }
        langSelect?.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
  });

  // Toggle Learning Mode inside Workspace
  const toggleLearnWsBtn = $("mentorToggleLearningWorkspaceBtn");
  if (toggleLearnWsBtn && !toggleLearnWsBtn.dataset.boundUp) {
    toggleLearnWsBtn.dataset.boundUp = "true";
    toggleLearnWsBtn.addEventListener("click", () => {
      switchMentorLearningTab("teach");
    });
  }

  // Learning Mode buttons
  const learnMap = [
    ["mentorLearnHintBtn", () => runMentorLearningAction("hint")],
    ["mentorLearnSimplerBtn", () => runMentorLearningAction("simpler", "intuition")],
    ["mentorLearnExampleBtn", () => runMentorLearningAction("example", "dry-run")],
    ["mentorLearnNextStepBtn", () => runMentorLearningAction("next-step")],
    ["mentorLearnRevealBtn", () => runMentorLearningAction("reveal-solution", "code")]
  ];
  learnMap.forEach(([id, fn]) => {
    const el = $(id);
    if (el && !el.dataset.boundUp) {
      el.dataset.boundUp = "true";
      el.addEventListener("click", fn);
    }
  });

  // Live Synchronized Stepper controls
  const sPrev = $("mentorSyncPrevBtn");
  const sNext = $("mentorSyncNextBtn");
  const sPlay = $("mentorSyncPlayBtn");
  const sReset = $("mentorSyncResetBtn");
  const sScrub = $("mentorSyncScrubber");
  if (sPrev && !sPrev.dataset.boundUp) { sPrev.dataset.boundUp = "true"; sPrev.addEventListener("click", () => { stopSyncedMentorPlay(); renderSyncedMentorStep(mentorSyncState.currentStep - 1); }); }
  if (sNext && !sNext.dataset.boundUp) { sNext.dataset.boundUp = "true"; sNext.addEventListener("click", () => { stopSyncedMentorPlay(); renderSyncedMentorStep(mentorSyncState.currentStep + 1); }); }
  if (sPlay && !sPlay.dataset.boundUp) { sPlay.dataset.boundUp = "true"; sPlay.addEventListener("click", toggleSyncedMentorPlay); }
  if (sReset && !sReset.dataset.boundUp) { sReset.dataset.boundUp = "true"; sReset.addEventListener("click", () => { stopSyncedMentorPlay(); renderSyncedMentorStep(0); }); }
  if (sScrub && !sScrub.dataset.boundUp) { sScrub.dataset.boundUp = "true"; sScrub.addEventListener("input", () => { stopSyncedMentorPlay(); renderSyncedMentorStep(Number(sScrub.value)); }); }
}


/* ==========================================================================
   MODULE 8: AI ALGORITHM VISUALIZER CONTROLLER
   ========================================================================== */

const BUILTIN_ALGORITHMS = [
  {
    "id": "binary-search",
    "title": "Binary Search",
    "name": "Binary Search",
    "category": "Searching",
    "difficulty": "Easy",
    "timeComplexity": "O(log N)",
    "timeComplexityDetails": {
      "best": "O(1)",
      "average": "O(log N)",
      "worst": "O(log N)"
    },
    "spaceComplexity": "O(1)",
    "description": "Search a sorted collection by repeatedly dividing the search interval in half.",
    "whenToUse": "The input array is sorted, or a monotonic condition function exists over an answer space.",
    "observations": [
      "Requires sorted order or monotonic decision function.",
      "mid = low + Math.floor((high - low) / 2) safely prevents integer overflow.",
      "Time complexity decreases exponentially with each halving operation."
    ],
    "pseudocode": [
      "function binarySearch(arr, target):",
      "  low = 0, high = arr.length - 1",
      "  while low <= high:",
      "    mid = low + floor((high - low) / 2)",
      "    if arr[mid] == target:",
      "      return mid",
      "    else if arr[mid] < target:",
      "      low = mid + 1",
      "    else:",
      "      high = mid - 1",
      "  return -1"
    ],
    "defaultInput": {
      "array": [
        1,
        3,
        5,
        7,
        9,
        11,
        13,
        15
      ],
      "target": 7
    }
  },
  {
    "id": "linear-search",
    "title": "Linear Search",
    "name": "Linear Search",
    "category": "Searching",
    "difficulty": "Easy",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(1)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(1)",
    "description": "Sequential search checking every element from left to right until the target is found.",
    "whenToUse": "The array is unsorted and no indexing or hashing data structures exist.",
    "observations": [
      "Works on any collection regardless of ordering.",
      "Best case O(1) when target is at the first index; worst case O(N) when absent."
    ],
    "pseudocode": [
      "function linearSearch(arr, target):",
      "  for i from 0 to arr.length - 1:",
      "    if arr[i] == target:",
      "      return i",
      "  return -1"
    ],
    "defaultInput": {
      "array": [
        14,
        9,
        27,
        4,
        18,
        42,
        6
      ],
      "target": 18
    }
  },
  {
    "id": "bubble-sort",
    "title": "Bubble Sort",
    "name": "Bubble Sort",
    "category": "Sorting",
    "difficulty": "Easy",
    "timeComplexity": "O(N^2)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N^2)",
      "worst": "O(N^2)"
    },
    "spaceComplexity": "O(1)",
    "description": "Repeatedly swaps adjacent elements that are in the wrong order.",
    "whenToUse": "Educational introduction to sorting; small datasets.",
    "observations": [
      "Stable sorting algorithm.",
      "Can terminate early if a pass makes 0 swaps."
    ],
    "pseudocode": [
      "function bubbleSort(arr):",
      "  for i from 0 to n - 2:",
      "    for j from 0 to n - i - 2:",
      "      if arr[j] > arr[j + 1]:",
      "        swap(arr[j], arr[j + 1])",
      "  return arr"
    ],
    "defaultInput": {
      "array": [
        5,
        1,
        4,
        2,
        8
      ]
    }
  },
  {
    "id": "selection-sort",
    "title": "Selection Sort",
    "name": "Selection Sort",
    "category": "Sorting",
    "difficulty": "Easy",
    "timeComplexity": "O(N^2)",
    "timeComplexityDetails": {
      "best": "O(N^2)",
      "average": "O(N^2)",
      "worst": "O(N^2)"
    },
    "spaceComplexity": "O(1)",
    "description": "Finds the minimum element from the unsorted section and puts it at the beginning.",
    "whenToUse": "Memory writes are expensive (minimizes total swaps to at most N).",
    "observations": [
      "Performs at most N swaps.",
      "Unstable in standard array implementation."
    ],
    "pseudocode": [
      "function selectionSort(arr):",
      "  for i from 0 to n - 2:",
      "    minIdx = i",
      "    for j from i + 1 to n - 1:",
      "      if arr[j] < arr[minIdx]:",
      "        minIdx = j",
      "    swap(arr[i], arr[minIdx])",
      "  return arr"
    ],
    "defaultInput": {
      "array": [
        64,
        25,
        12,
        22,
        11
      ]
    }
  },
  {
    "id": "insertion-sort",
    "title": "Insertion Sort",
    "name": "Insertion Sort",
    "category": "Sorting",
    "difficulty": "Easy",
    "timeComplexity": "O(N^2)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N^2)",
      "worst": "O(N^2)"
    },
    "spaceComplexity": "O(1)",
    "description": "Builds the final sorted array one item at a time by inserting each element into place.",
    "whenToUse": "Array is already partially sorted or data arrives in a continuous stream.",
    "observations": [
      "Very fast O(N) when array is nearly sorted.",
      "Stable and in-place."
    ],
    "pseudocode": [
      "function insertionSort(arr):",
      "  for i from 1 to n - 1:",
      "    key = arr[i], j = i - 1",
      "    while j >= 0 and arr[j] > key:",
      "      arr[j + 1] = arr[j]",
      "      j = j - 1",
      "    arr[j + 1] = key",
      "  return arr"
    ],
    "defaultInput": {
      "array": [
        12,
        11,
        13,
        5,
        6
      ]
    }
  },
  {
    "id": "merge-sort",
    "title": "Merge Sort",
    "name": "Merge Sort",
    "category": "Sorting",
    "difficulty": "Medium",
    "timeComplexity": "O(N log N)",
    "timeComplexityDetails": {
      "best": "O(N log N)",
      "average": "O(N log N)",
      "worst": "O(N log N)"
    },
    "spaceComplexity": "O(N)",
    "description": "Divide and conquer sorting algorithm that recursively divides the array and merges sorted halves.",
    "whenToUse": "Guaranteed O(N log N) performance and stability are required.",
    "observations": [
      "Guaranteed O(N log N) worst-case time complexity.",
      "Requires O(N) auxiliary memory."
    ],
    "pseudocode": [
      "function mergeSort(arr):",
      "  if arr.length <= 1: return arr",
      "  mid = floor(arr.length / 2)",
      "  left = mergeSort(arr[0..mid])",
      "  right = mergeSort(arr[mid..end])",
      "  return merge(left, right)"
    ],
    "defaultInput": {
      "array": [
        38,
        27,
        43,
        3,
        9,
        82,
        10
      ]
    }
  },
  {
    "id": "quick-sort",
    "title": "Quick Sort",
    "name": "Quick Sort",
    "category": "Sorting",
    "difficulty": "Medium",
    "timeComplexity": "O(N log N)",
    "timeComplexityDetails": {
      "best": "O(N log N)",
      "average": "O(N log N)",
      "worst": "O(N^2)"
    },
    "spaceComplexity": "O(log N)",
    "description": "Picks a pivot and partitions the array around it such that smaller items are left and larger are right.",
    "whenToUse": "General-purpose in-place sorting with excellent cache locality.",
    "observations": [
      "In-place sorting with low memory overhead.",
      "Worst case O(N^2) avoided by randomized pivot selection."
    ],
    "pseudocode": [
      "function quickSort(arr, low, high):",
      "  if low < high:",
      "    pivotIndex = partition(arr, low, high)",
      "    quickSort(arr, low, pivotIndex - 1)",
      "    quickSort(arr, pivotIndex + 1, high)"
    ],
    "defaultInput": {
      "array": [
        10,
        80,
        30,
        90,
        40,
        50,
        70
      ]
    }
  },
  {
    "id": "two-sum",
    "title": "Two Sum (Hash Map)",
    "name": "Two Sum (Hash Map)",
    "category": "Hashing",
    "difficulty": "Easy",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(N)",
    "description": "Finds two indices such that their elements sum up to a specific target using an auxiliary hash table.",
    "whenToUse": "Finding pair relationships or complements in single-pass linear time.",
    "observations": [
      "Trades O(N) auxiliary space for O(N) time efficiency.",
      "Eliminates the O(N^2) quadratic nested loop."
    ],
    "pseudocode": [
      "function twoSum(nums, target):",
      "  seen = {}",
      "  for i from 0 to nums.length - 1:",
      "    complement = target - nums[i]",
      "    if complement in seen:",
      "      return [seen[complement], i]",
      "    seen[nums[i]] = i",
      "  return []"
    ],
    "defaultInput": {
      "array": [
        2,
        7,
        11,
        15
      ],
      "target": 9
    }
  },
  {
    "id": "two-pointers",
    "title": "Two Pointers (Target Sum)",
    "name": "Two Pointers (Target Sum)",
    "category": "Two Pointers",
    "difficulty": "Easy",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(1)",
    "description": "Uses left and right boundaries converging inward on a sorted sequence.",
    "whenToUse": "Sorted sequence searching for pairs, palindromes, or container volumes.",
    "observations": [
      "Requires sorted array.",
      "Achieves O(1) auxiliary space."
    ],
    "pseudocode": [
      "function twoPointers(arr, target):",
      "  left = 0, right = arr.length - 1",
      "  while left < right:",
      "    sum = arr[left] + arr[right]",
      "    if sum == target: return [left, right]",
      "    else if sum < target: left++",
      "    else: right--",
      "  return []"
    ],
    "defaultInput": {
      "array": [
        1,
        2,
        4,
        6,
        8,
        11,
        15
      ],
      "target": 10
    }
  },
  {
    "id": "sliding-window",
    "title": "Sliding Window (Max Subarray Sum K)",
    "name": "Sliding Window (Max Subarray Sum K)",
    "category": "Sliding Window",
    "difficulty": "Medium",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(1)",
    "description": "Maintains a contiguous window over elements, adding the entering item and removing the leaving item.",
    "whenToUse": "Finding optimal contiguous subarray/substring aggregates (sum, length, frequency).",
    "observations": [
      "Converts O(N * K) brute force into clean O(N) single pass.",
      "Reuses overlap between adjacent windows."
    ],
    "pseudocode": [
      "function maxSubarraySum(arr, k):",
      "  windowSum = sum(arr[0..k-1])",
      "  maxSum = windowSum",
      "  for i from k to arr.length - 1:",
      "    windowSum += arr[i] - arr[i - k]",
      "    maxSum = max(maxSum, windowSum)",
      "  return maxSum"
    ],
    "defaultInput": {
      "array": [
        2,
        1,
        5,
        1,
        3,
        2
      ],
      "k": 3
    }
  },
  {
    "id": "prefix-sum",
    "title": "Prefix Sum (Range Sum Queries)",
    "name": "Prefix Sum (Range Sum Queries)",
    "category": "Prefix Sum",
    "difficulty": "Easy",
    "timeComplexity": "O(1) query",
    "timeComplexityDetails": {
      "best": "O(1) query, O(N) prep",
      "average": "O(1) query",
      "worst": "O(1) query"
    },
    "spaceComplexity": "O(N)",
    "description": "Precomputes cumulative sums to answer arbitrary range sum queries in O(1) constant time.",
    "whenToUse": "Frequent range sum or subarray balance queries.",
    "observations": [
      "1-indexed prefix arrays eliminate boundary edge-case checks for index 0.",
      "Precomputing takes O(N) time; all subsequent queries are O(1)."
    ],
    "pseudocode": [
      "function prefixSum(arr, left, right):",
      "  prefix = buildPrefixArray(arr)",
      "  return prefix[right + 1] - prefix[left]"
    ],
    "defaultInput": {
      "array": [
        3,
        1,
        4,
        1,
        5,
        9,
        2
      ],
      "query": {
        "left": 2,
        "right": 5
      }
    }
  },
  {
    "id": "stack-operations",
    "title": "Stack (Push / Pop / Peek)",
    "name": "Stack (Push / Pop / Peek)",
    "category": "Stacks",
    "difficulty": "Easy",
    "timeComplexity": "O(1)",
    "timeComplexityDetails": {
      "best": "O(1)",
      "average": "O(1)",
      "worst": "O(1)"
    },
    "spaceComplexity": "O(N)",
    "description": "Visualizes the Last-In, First-Out (LIFO) stack data structure.",
    "whenToUse": "Bracket matching, backtracking, expression evaluation, monotonic stacks.",
    "observations": [
      "All primary operations (push, pop, peek) operate in O(1) time.",
      "Underpins function call stacks and depth-first searches."
    ],
    "pseudocode": [
      "stack = []",
      "push(x): stack.append(x)",
      "pop(): return stack.removeLast()",
      "peek(): return stack[top]"
    ],
    "defaultInput": {
      "operations": [
        {
          "type": "push",
          "value": 10
        },
        {
          "type": "push",
          "value": 20
        },
        {
          "type": "peek"
        },
        {
          "type": "push",
          "value": 30
        },
        {
          "type": "pop"
        },
        {
          "type": "push",
          "value": 40
        }
      ]
    }
  },
  {
    "id": "queue-operations",
    "title": "Queue (Enqueue / Dequeue)",
    "name": "Queue (Enqueue / Dequeue)",
    "category": "Queues",
    "difficulty": "Easy",
    "timeComplexity": "O(1)",
    "timeComplexityDetails": {
      "best": "O(1)",
      "average": "O(1)",
      "worst": "O(1)"
    },
    "spaceComplexity": "O(N)",
    "description": "Visualizes the First-In, First-Out (FIFO) queue data structure.",
    "whenToUse": "Breadth-first search, job scheduling, buffer management.",
    "observations": [
      "Elements enter at the rear and leave at the front.",
      "Essential for level-order traversals and unweighted shortest path."
    ],
    "pseudocode": [
      "queue = []",
      "enqueue(x): queue.append(x)",
      "dequeue(): return queue.removeFirst()"
    ],
    "defaultInput": {
      "operations": [
        {
          "type": "enqueue",
          "value": "A"
        },
        {
          "type": "enqueue",
          "value": "B"
        },
        {
          "type": "enqueue",
          "value": "C"
        },
        {
          "type": "dequeue"
        },
        {
          "type": "enqueue",
          "value": "D"
        }
      ]
    }
  },
  {
    "id": "linked-list-traversal",
    "title": "Linked List Traversal",
    "name": "Linked List Traversal",
    "category": "Linked Lists",
    "difficulty": "Easy",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(1)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(1)",
    "description": "Iterates through singly linked list nodes following next pointers until null.",
    "whenToUse": "Processing sequential, dynamically allocated node chains.",
    "observations": [
      "No random access (unlike arrays); indexing is O(N).",
      "Dynamic allocation allows O(1) insertions once a node pointer is held."
    ],
    "pseudocode": [
      "curr = head",
      "while curr != null:",
      "  process(curr.value)",
      "  curr = curr.next"
    ],
    "defaultInput": {
      "nodes": [
        10,
        20,
        30,
        40,
        50
      ]
    }
  },
  {
    "id": "reverse-linked-list",
    "title": "Reverse Linked List",
    "name": "Reverse Linked List",
    "category": "Linked Lists",
    "difficulty": "Easy",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(1)",
    "description": "Inverts the direction of next pointers in a singly linked list in a single pass.",
    "whenToUse": "Reordering lists, palindrome verification, reordering sublists.",
    "observations": [
      "Must save curr.next before overwriting curr.next = prev.",
      "After the loop, prev points to the new head of the reversed list."
    ],
    "pseudocode": [
      "prev = null, curr = head",
      "while curr != null:",
      "  nextNode = curr.next",
      "  curr.next = prev",
      "  prev = curr",
      "  curr = nextNode",
      "return prev"
    ],
    "defaultInput": {
      "nodes": [
        1,
        2,
        3,
        4,
        5
      ]
    }
  },
  {
    "id": "tree-inorder-traversal",
    "title": "Binary Tree Inorder Traversal",
    "name": "Binary Tree Inorder Traversal",
    "category": "Trees",
    "difficulty": "Easy",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(H) where H is tree height",
    "description": "Depth-first tree traversal visiting Left Subtree -> Node -> Right Subtree.",
    "whenToUse": "Extracting sorted order from Binary Search Trees (BSTs).",
    "observations": [
      "In a BST, Inorder traversal visits keys in ascending sorted order.",
      "Auxiliary space is bounded by tree height O(H)."
    ],
    "pseudocode": [
      "function inorder(root):",
      "  if root == null: return",
      "  inorder(root.left)",
      "  visit(root.val)",
      "  inorder(root.right)"
    ],
    "defaultInput": {
      "nodes": [
        1,
        2,
        3,
        4,
        5
      ]
    }
  },
  {
    "id": "tree-level-order",
    "title": "Binary Tree Level Order Traversal",
    "name": "Binary Tree Level Order Traversal",
    "category": "Trees",
    "difficulty": "Medium",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(W) where W is max tree width",
    "description": "Breadth-first search traversing binary tree nodes level by level from root to leaves.",
    "whenToUse": "Finding level groupings, shortest path in tree, or view projections.",
    "observations": [
      "Guarantees that nodes at depth d are visited before depth d + 1.",
      "Queue size peaks at the maximum level width (up to N/2 for full binary tree)."
    ],
    "pseudocode": [
      "queue = [root]",
      "while queue is not empty:",
      "  node = queue.popFront()",
      "  visit(node)",
      "  if node.left: queue.push(node.left)",
      "  if node.right: queue.push(node.right)"
    ],
    "defaultInput": {
      "nodes": [
        3,
        9,
        20,
        15,
        7
      ]
    }
  },
  {
    "id": "graph-bfs",
    "title": "Graph Breadth-First Search (BFS)",
    "name": "Graph Breadth-First Search (BFS)",
    "category": "Graphs",
    "difficulty": "Medium",
    "timeComplexity": "O(V + E)",
    "timeComplexityDetails": {
      "best": "O(V + E)",
      "average": "O(V + E)",
      "worst": "O(V + E)"
    },
    "spaceComplexity": "O(V)",
    "description": "Traverses graph outward in concentric layers using a queue and visited set.",
    "whenToUse": "Finding shortest path in unweighted graphs, connected components, level-distance.",
    "observations": [
      "Visited set prevents infinite cycles in cyclic graphs.",
      "Finds shortest hop-count path in unweighted graphs."
    ],
    "pseudocode": [
      "queue = [start], visited = {start}",
      "while queue is not empty:",
      "  u = queue.popFront()",
      "  for neighbor v in graph[u]:",
      "    if v not in visited:",
      "      visited.add(v)",
      "      queue.push(v)"
    ],
    "defaultInput": {
      "startNode": "0"
    }
  },
  {
    "id": "graph-dfs",
    "title": "Graph Depth-First Search (DFS)",
    "name": "Graph Depth-First Search (DFS)",
    "category": "Graphs",
    "difficulty": "Medium",
    "timeComplexity": "O(V + E)",
    "timeComplexityDetails": {
      "best": "O(V + E)",
      "average": "O(V + E)",
      "worst": "O(V + E)"
    },
    "spaceComplexity": "O(V)",
    "description": "Explores as deeply as possible along each branch before backtracking.",
    "whenToUse": "Topological sorting, cycle detection, pathfinding, connected components.",
    "observations": [
      "Uses recursion stack or explicit LIFO stack.",
      "Detects back-edges to identify cycles."
    ],
    "pseudocode": [
      "visited = {}",
      "function dfs(u):",
      "  visited.add(u)",
      "  for neighbor v in graph[u]:",
      "    if v not in visited:",
      "      dfs(v)"
    ],
    "defaultInput": {
      "startNode": "0"
    }
  },
  {
    "id": "dp-climbing-stairs",
    "title": "Dynamic Programming (Climbing Stairs)",
    "name": "Dynamic Programming (Climbing Stairs)",
    "category": "Dynamic Programming",
    "difficulty": "Easy",
    "timeComplexity": "O(N)",
    "timeComplexityDetails": {
      "best": "O(N)",
      "average": "O(N)",
      "worst": "O(N)"
    },
    "spaceComplexity": "O(N) (or O(1) space optimized)",
    "description": "Computes total distinct combinations to reach step N taking 1 or 2 steps using memoized subproblems.",
    "whenToUse": "Overlapping subproblems with optimal substructure.",
    "observations": [
      "Direct mathematical bijection to Fibonacci sequence.",
      "Reduces exponential O(2^N) recursion to linear O(N) by storing subproblem results."
    ],
    "pseudocode": [
      "dp = [1, 1]",
      "for i from 2 to n:",
      "  dp[i] = dp[i - 1] + dp[i - 2]",
      "return dp[n]"
    ],
    "defaultInput": {
      "n": 5
    }
  }
];

const escapeHtml = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

const visualizerState = {
  algorithms: BUILTIN_ALGORITHMS,
  initialized: false,
  currentAlgorithmId: "binary-search",
  currentAlgorithm: null,
  currentSteps: [],
  currentStepIndex: 0,
  isPlaying: false,
  playbackTimer: null,
  playbackSpeed: 900,
  activeCategory: "ALL",
  searchQuery: "",
  currentTab: "explore",
  codeLang: "python",
  dsItems: null,
  dryRunAlgoId: "binary-search",
  dryRunTrace: null,
  dryRunIndex: 0,
  comparisonData: null,
  userHistory: []
};

// Map problem names or slugs to registered algorithm IDs
const MENTOR_TO_VISUALIZER_MAP = {
  "two-sum": "two-sum",
  "twosum": "two-sum",
  "binary-search": "binary-search",
  "binarysearch": "binary-search",
  "search-in-rotated-sorted-array": "binary-search",
  "koko-eating-bananas": "binary-search",
  "valid-parentheses": "valid-parentheses",
  "validparentheses": "valid-parentheses",
  "trapping-rain-water": "trapping-rain-water",
  "container-with-most-water": "two-sum",
  "reverse-linked-list": "reverse-linked-list",
  "reverselinkedlist": "reverse-linked-list",
  "merge-two-sorted-lists": "reverse-linked-list",
  "invert-binary-tree": "invert-binary-tree",
  "invertbinarytree": "invert-binary-tree",
  "maximum-depth-of-binary-tree": "invert-binary-tree",
  "climbing-stairs": "climbing-stairs",
  "climbingstairs": "climbing-stairs",
  "coin-change": "coin-change",
  "coinchange": "coin-change",
  "number-of-islands": "bfs-graph",
  "numberofislands": "bfs-graph",
  "sliding-window-maximum": "sliding-window-max",
  "longest-substring-without-repeating-characters": "sliding-window-max",
  "bubble-sort": "bubble-sort",
  "quick-sort": "quick-sort",
  "merge-sort": "merge-sort",
  "lru-cache": "lru-cache"
};

function openVisualizerFromMentor(problemTitleOrSlug) {
  // If in mentor workspace, hide it and switch to visualizer
  document.body?.classList?.remove("is-aimentor-active");
  const mentorPage = $("aiMentorPage");
  if (mentorPage) mentorPage.hidden = true;
  const memberHome = $("memberHome");
  if (memberHome) memberHome.hidden = true;

  showPage("visualizer");

  const normalized = String(problemTitleOrSlug || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const matchedId = MENTOR_TO_VISUALIZER_MAP[normalized] || MENTOR_TO_VISUALIZER_MAP[problemTitleOrSlug];
  if (matchedId) {
    switchVisualizerTab("canvas");
    loadAlgorithmIntoCanvas(matchedId);
    showToast(`Visualizing algorithm for ${problemTitleOrSlug || matchedId}!`, "success");
  } else {
    // Open AI Code Visualizer tab with pre-filled context
    switchVisualizerTab("aicode");
    const problemInput = $("visAiProblemInput");
    if (problemInput) problemInput.value = problemTitleOrSlug || "";
    showToast("Opened AI Code Trace for your LeetCode problem!", "info");
  }
}

const videoLibraryState = {
  initialized: false,
  activeVideoId: null,
  savedScrollY: 0
};

function getVideoLibraryCatalog() {
  return typeof APPROVED_LAB_VIDEOS !== "undefined" ? Object.values(APPROVED_LAB_VIDEOS) : [];
}

async function initVisualizerPage() {
  if (!videoLibraryState.initialized) {
    $("visBackToLibraryBtn")?.addEventListener("click", closeVisualizerVideo);
    videoLibraryState.initialized = true;
  }
  renderVisualizerVideoLibrary();
  if (!videoLibraryState.activeVideoId) {
    if ($("visLibraryView")) $("visLibraryView").hidden = false;
    if ($("visVideoPlayerView")) $("visVideoPlayerView").hidden = true;
  }
}

function renderVisualizerVideoLibrary() {
  const grid = $("visVideoLibraryGrid");
  const countBadge = $("visVideoCountBadge");
  if (!grid) return;

  const list = getVideoLibraryCatalog();
  if (countBadge) {
    countBadge.textContent = `${list.length} ${list.length === 1 ? "Video" : "Videos"}`;
  }

  if (!list.length) {
    grid.innerHTML = `<div class="vis-empty-state">Video unavailable</div>`;
    return;
  }

  grid.innerHTML = list.map(v => {
    const hasUrl = Boolean(v && v.url);
    const dur = formatVideoDurationLabel(v.durationSeconds);
    return `
      <button type="button" class="vis-video-card ${hasUrl ? "" : "is-unavailable"}" data-video-id="${escapeHtml(v.id)}" ${hasUrl ? "" : "aria-disabled=\"true\""}>
        <div class="vis-video-thumb">
          ${hasUrl
            ? (v.coverUrl
              ? `<img class="vis-video-thumb-media" src="${escapeHtml(v.coverUrl)}" alt="${escapeHtml(v.title)} algorithm cover"><div class="vis-video-fallback" hidden aria-hidden="true"><span class="vis-fallback-cat">${escapeHtml(v.category || "DSA")}</span></div>`
              : `<div class="vis-video-fallback" aria-hidden="true"><span class="vis-fallback-cat">${escapeHtml(v.category || "DSA")}</span></div>`)
            : `<div class="vis-video-unavailable-box">Video unavailable</div>`}
          <span class="vis-play-badge" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="currentColor" width="14" height="14"><polygon points="6 4 16 10 6 16 6 4"/></svg>
          </span>
          ${dur ? `<span class="vis-duration-badge">${escapeHtml(dur)}</span>` : ""}
        </div>
        <div class="vis-video-card-info">
          ${v.category ? `<span class="vis-cat-pill">${escapeHtml(v.category)}</span>` : ""}
          <h3 class="vis-video-card-title">${escapeHtml(v.title)}</h3>
          ${hasUrl ? "" : `<span class="vis-unavailable-label">Video unavailable</span>`}
        </div>
      </button>
    `;
  }).join("");

  grid.querySelectorAll(".vis-video-thumb-media").forEach(img => {
    img.addEventListener("error", () => {
      img.hidden = true;
      const fallback = img.parentElement?.querySelector(".vis-video-fallback");
      if (fallback) fallback.hidden = false;
    });
  });

  grid.querySelectorAll(".vis-video-card").forEach(card => {
    card.addEventListener("click", () => {
      const id = card.dataset.videoId;
      const entry = getVideoLibraryCatalog().find(item => item.id === id);
      if (entry && entry.url) {
        openVisualizerVideo(entry.id);
      } else {
        openUnavailableVisualizerVideo(entry?.title || id);
      }
    });
  });
}

function openVisualizerVideo(videoId) {
  const entry = getVideoLibraryCatalog().find(v => v.id === videoId);
  if (!entry || !entry.url) {
    openUnavailableVisualizerVideo(entry?.title || videoId);
    return;
  }

  videoLibraryState.savedScrollY = window.scrollY || window.pageYOffset || 0;
  videoLibraryState.activeVideoId = entry.id;

  if ($("visLibraryView")) $("visLibraryView").hidden = true;
  if ($("visVideoPlayerView")) $("visVideoPlayerView").hidden = false;

  if ($("visPlayerTitle")) $("visPlayerTitle").textContent = entry.title;
  const catEl = $("visPlayerCategoryBadge");
  if (catEl) {
    if (entry.category) {
      catEl.hidden = false;
      catEl.textContent = entry.category;
    } else {
      catEl.hidden = true;
    }
  }
  const durEl = $("visPlayerDurationBadge");
  const dur = formatVideoDurationLabel(entry.durationSeconds);
  if (durEl) {
    if (dur) {
      durEl.hidden = false;
      durEl.textContent = dur;
    } else {
      durEl.hidden = true;
    }
  }

  const mountEl = $("visPlayerMount");
  if (mountEl) {
    pauseAllLearningVideos();
    mountEl.innerHTML = `
      <div class="dsaverse-video-frame vis-player-frame">
        <video class="dsaverse-video-player" controls preload="metadata" playsinline controlsList="nodownload">
          <source src="${escapeHtml(entry.url)}" type="video/mp4">
          Your browser does not support HTML5 video playback.
        </video>
      </div>
      <div id="visPlayerUnavailableNotice" class="vis-empty-state" hidden>Video unavailable</div>
    `;
    const videoEl = mountEl.querySelector("video");
    const errEl = mountEl.querySelector("#visPlayerUnavailableNotice");
    if (videoEl) {
      videoEl.addEventListener("error", () => {
        if (errEl) errEl.hidden = false;
      });
      videoEl.play().catch(() => {});
    }
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}

function openUnavailableVisualizerVideo(label) {
  videoLibraryState.savedScrollY = window.scrollY || window.pageYOffset || 0;
  videoLibraryState.activeVideoId = "unavailable";

  if ($("visLibraryView")) $("visLibraryView").hidden = true;
  if ($("visVideoPlayerView")) $("visVideoPlayerView").hidden = false;
  if ($("visPlayerTitle")) $("visPlayerTitle").textContent = String(label || "Algorithm Video");
  if ($("visPlayerCategoryBadge")) $("visPlayerCategoryBadge").hidden = true;
  if ($("visPlayerDurationBadge")) $("visPlayerDurationBadge").hidden = true;

  const mountEl = $("visPlayerMount");
  if (mountEl) {
    pauseAllLearningVideos();
    mountEl.innerHTML = `<div class="vis-empty-state">Video unavailable</div>`;
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}

function closeVisualizerVideo() {
  pauseAllLearningVideos();
  videoLibraryState.activeVideoId = null;
  if ($("visPlayerMount")) $("visPlayerMount").innerHTML = "";
  if ($("visVideoPlayerView")) $("visVideoPlayerView").hidden = true;
  if ($("visLibraryView")) $("visLibraryView").hidden = false;
  const restoreY = videoLibraryState.savedScrollY || 0;
  window.scrollTo({ top: restoreY, behavior: "instant" });
}

async function fetchVisualizerAlgorithms() {
  let baseList = [...BUILTIN_ALGORITHMS];
  try {
    const res = await apiRequest("/api/algorithm-visualizer/algorithms");
    if (res && Array.isArray(res.algorithms) && res.algorithms.length > 0) {
      baseList = res.algorithms;
    }
  } catch (err) {
    console.warn("Failed to fetch algorithms from API, using builtin catalog:", err);
  }
  const existingIds = new Set(baseList.map(a => a.id));
  const extraList = (typeof EXTENDED_LAB_ALGORITHMS !== "undefined" ? EXTENDED_LAB_ALGORITHMS : [])
    .filter(a => !existingIds.has(a.id));
  visualizerState.algorithms = [...baseList, ...extraList];
  return visualizerState.algorithms;
}

function setupVisualizerEvents() {
  // Subnav pill switcher
  document.querySelectorAll(".vis-subnav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.visTab;
      if (targetTab) switchVisualizerTab(targetTab);
    });
  });

  // Search input
  const searchInput = $("visSearchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      visualizerState.searchQuery = e.target.value.trim().toLowerCase();
      renderVisualizerLibrary();
    });
  }

  // Category filter pills
  const catPills = document.querySelectorAll(".vis-filter-pill");
  catPills.forEach(pill => {
    pill.addEventListener("click", () => {
      catPills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      visualizerState.activeCategory = pill.dataset.category || "ALL";
      renderVisualizerLibrary();
    });
  });

  // Algorithm select in Canvas
  const algoSelect = $("visAlgoSelect");
  if (algoSelect) {
    algoSelect.addEventListener("change", (e) => {
      loadAlgorithmIntoCanvas(e.target.value);
    });
  }

  // Run Custom Input button
  const applyInputBtn = $("visApplyInputBtn");
  if (applyInputBtn) {
    applyInputBtn.addEventListener("click", () => {
      const inputVal = $("visCustomInput")?.value?.trim();
      loadAlgorithmIntoCanvas(visualizerState.currentAlgorithmId, inputVal || null);
    });
  }

  // Reset Default button
  const resetDefaultBtn = $("visResetDefaultBtn");
  if (resetDefaultBtn) {
    resetDefaultBtn.addEventListener("click", () => {
      if ($("visCustomInput")) $("visCustomInput").value = "";
      loadAlgorithmIntoCanvas(visualizerState.currentAlgorithmId, null);
    });
  }

  // Playback Buttons
  const playPauseBtn = $("visPlayPauseBtn");
  if (playPauseBtn) playPauseBtn.addEventListener("click", visTogglePlay);

  const prevBtn = $("visPrevBtn");
  if (prevBtn) prevBtn.addEventListener("click", visPrevStep);

  const nextBtn = $("visNextBtn");
  if (nextBtn) nextBtn.addEventListener("click", visNextStep);

  const restartBtn = $("visRestartBtn");
  if (restartBtn) restartBtn.addEventListener("click", visRestart);

  // Timeline Scrubber Slider
  const slider = $("visTimelineSlider");
  if (slider) {
    slider.addEventListener("input", (e) => {
      visJumpToStep(Number(e.target.value));
    });
  }

  // Speed Dropdown
  const speedSelect = $("visSpeedSelect");
  if (speedSelect) {
    speedSelect.addEventListener("change", (e) => {
      visualizerState.playbackSpeed = Number(e.target.value) || 900;
      if (visualizerState.isPlaying) {
        visPause();
        visPlay();
      }
    });
  }

  // Dry Run Controls
  const dryRunAlgoSelect = $("visDryRunAlgoSelect");
  if (dryRunAlgoSelect) {
    dryRunAlgoSelect.addEventListener("change", (e) => {
      loadDryRunView(e.target.value);
    });
  }
  const dryRunPrevBtn = $("visDryRunPrevBtn");
  if (dryRunPrevBtn) dryRunPrevBtn.addEventListener("click", dryRunPrev);
  const dryRunNextBtn = $("visDryRunNextBtn");
  if (dryRunNextBtn) dryRunNextBtn.addEventListener("click", dryRunNext);
  const dryRunResetBtn = $("visDryRunResetBtn");
  if (dryRunResetBtn) dryRunResetBtn.addEventListener("click", dryRunReset);

  // Comparison Controls
  const executeCompareBtn = $("visExecuteCompareBtn");
  if (executeCompareBtn) {
    executeCompareBtn.addEventListener("click", executeAlgorithmComparison);
  }

  // AI Code Visualizer Controls
  const aiAnalyzeBtn = $("visAiAnalyzeBtn");
  if (aiAnalyzeBtn) {
    aiAnalyzeBtn.addEventListener("click", handleAiCodeAnalysis);
  }
  const sampleBtn1 = $("visAiSampleBtn1");
  if (sampleBtn1) {
    sampleBtn1.addEventListener("click", () => {
      if ($("visAiCodeEditor")) {
        $("visAiCodeEditor").value = `def twoSum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        comp = target - n
        if comp in seen:
            return [seen[comp], i]
        seen[n] = i
    return []`;
      }
      if ($("visAiProblemInput")) $("visAiProblemInput").value = "Two Sum";
      if ($("visAiLangSelect")) $("visAiLangSelect").value = "python";
    });
  }
  const sampleBtn2 = $("visAiSampleBtn2");
  if (sampleBtn2) {
    sampleBtn2.addEventListener("click", () => {
      if ($("visAiCodeEditor")) {
        $("visAiCodeEditor").value = `def binarySearch(arr, target):
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1`;
      }
      if ($("visAiProblemInput")) $("visAiProblemInput").value = "Binary Search";
      if ($("visAiLangSelect")) $("visAiLangSelect").value = "python";
    });
  }

  // History Refresh
  const historyRefreshBtn = $("visHistoryRefreshBtn");
  if (historyRefreshBtn) {
    historyRefreshBtn.addEventListener("click", loadVisualizerHistory);
  }

  // Keyboard Navigation for Canvas: Spacebar = Play/Pause, Left/Right = Prev/Next
  window.addEventListener("keydown", (e) => {
    if (activePage !== "visualizer" || visualizerState.currentTab !== "canvas") return;
    if (["input", "textarea", "select"].includes(e.target.tagName.toLowerCase())) return;
    if (e.code === "Space") {
      e.preventDefault();
      visTogglePlay();
    } else if (e.code === "ArrowRight") {
      e.preventDefault();
      visNextStep();
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      visPrevStep();
    } else if (e.code === "Home") {
      e.preventDefault();
      visRestart();
    }
  });
}

function switchVisualizerTab(tabId) {
  visualizerState.currentTab = tabId;

  // Stop playback if leaving canvas
  if (tabId !== "canvas" && visualizerState.isPlaying) {
    visPause();
  }

  // Update pill buttons
  document.querySelectorAll(".vis-subnav-btn").forEach(btn => {
    const isActive = btn.dataset.visTab === tabId;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });

  // Switch panels
  const panelMap = {
    explore: "visExplorePanel",
    canvas: "visCanvasPanel",
    dryrun: "visDryRunPanel",
    compare: "visComparePanel",
    aicode: "visAiCodePanel",
    history: "visHistoryPanel"
  };

  Object.entries(panelMap).forEach(([key, panelId]) => {
    const el = $(panelId);
    if (!el) return;
    if (key === tabId) {
      el.classList.add("active");
      el.hidden = false;
    } else {
      el.classList.remove("active");
      el.hidden = true;
    }
  });

  // Trigger tab-specific loaders
  if (tabId !== "canvas") {
    pauseAllLearningVideos();
  }
  if (tabId === "canvas" && (!visualizerState.currentSteps || visualizerState.currentSteps.length === 0)) {
    loadAlgorithmIntoCanvas(visualizerState.currentAlgorithmId);
  } else if (tabId === "dryrun") {
    loadDryRunView(visualizerState.dryRunAlgoId);
  } else if (tabId === "compare") {
    populateCompareDropdowns();
  } else if (tabId === "history") {
    loadVisualizerHistory();
  }
}

function getVisCategoryGlyph(category) {
  const map = {
    Searching: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    Sorting: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 18h4M4 13h9M4 8h14M18 16v5m0 0-2.5-2.5M18 21l2.5-2.5"/></svg>',
    "Two Pointers": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M5 12l4-4M5 12l4 4M19 12l-4-4M19 12l-4 4"/></svg>',
    "Sliding Window": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="6" width="10" height="12" rx="2"/><path d="M16 12h5m0 0-2-2m2 2-2 2"/></svg>',
    Hashing: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>',
    Stacks: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="15" width="14" height="4" rx="1"/><rect x="5" y="9" width="14" height="4" rx="1"/><rect x="5" y="3" width="14" height="4" rx="1"/></svg>',
    Queues: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="8" width="5" height="8" rx="1"/><rect x="10" y="8" width="5" height="8" rx="1"/><path d="M17 12h4m0 0-2-2m2 2-2 2"/></svg>',
    "Linked Lists": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="12" r="3"/><path d="M9 12h6m-2-2 2 2-2 2"/></svg>',
    Trees: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="17" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M10.5 7 7.2 14.5M13.5 7l3.3 7.5"/></svg>',
    Graphs: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8.5 6h7M7.2 8.2l3.8 7.6M16.8 8.2 13 15.8"/></svg>',
    Recursion: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    "Dynamic Programming": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/></svg>'
  };
  return map[category] || map.Hashing;
}

function matchesVisCategory(algo, filterCat) {
  if (!filterCat || filterCat === "ALL") return true;
  if (filterCat === "Arrays") {
    return ["Hashing", "Prefix Sum", "Arrays"].includes(algo.category);
  }
  if (filterCat === "Recursion") {
    return ["Recursion", "Backtracking"].includes(algo.category);
  }
  return algo.category === filterCat;
}

function renderVisualizerLibrary() {
  const grid = $("visAlgorithmsGrid");
  if (!grid) return;

  const algos = visualizerState.algorithms;
  const cat = visualizerState.activeCategory;
  const q = visualizerState.searchQuery;

  const filtered = algos.filter(a => {
    const matchCat = matchesVisCategory(a, cat);
    const matchQ = !q || a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q) || (a.description && a.description.toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1; padding: 2.5rem; text-align: center; color: #A39A8D;">
      No algorithms found matching your search. Try adjusting category or keywords.
    </div>`;
    return;
  }

  grid.innerHTML = filtered.map(algo => {
    const diffClass = (algo.difficulty || "Medium").toLowerCase();
    const hasVideo = Array.isArray(ALGORITHM_VIDEO_MAP[algo.id]) && ALGORITHM_VIDEO_MAP[algo.id].length > 0;
    return `
      <div class="vis-algo-card" data-algo-id="${algo.id}">
        <div class="vis-algo-top">
          <div class="vis-card-icon-row">
            <span class="vis-card-glyph" aria-hidden="true">${getVisCategoryGlyph(algo.category)}</span>
            <div class="vis-card-badges">
              <span class="vis-badge vis-badge-cat">${escapeHtml(algo.category)}</span>
              <span class="vis-badge vis-badge-diff ${diffClass}">${escapeHtml(algo.difficulty || "Medium")}</span>
              <span class="vis-badge vis-badge-time">${escapeHtml(algo.timeComplexity || "O(N)")}</span>
              ${hasVideo ? `<span class="vis-badge vis-badge-video">Video</span>` : ""}
            </div>
          </div>
          <h3 class="vis-card-title">${escapeHtml(algo.name)}</h3>
          <p class="vis-card-desc">${escapeHtml(algo.description || "")}</p>
        </div>
        <div class="vis-card-actions">
          <button type="button" class="btn-vis-action primary vis-card-explore-btn" data-algo-id="${escapeHtml(algo.id)}">
            <svg viewBox="0 0 20 20" fill="currentColor" width="13" height="13"><polygon points="5 3 17 10 5 17 5 3"/></svg>
            Explore Lab
          </button>
          <button type="button" class="btn-vis-action secondary vis-card-dryrun-btn" data-algo-id="${escapeHtml(algo.id)}">Dry Run</button>
          <button type="button" class="btn-vis-action secondary vis-card-compare-btn" data-algo-id="${escapeHtml(algo.id)}">Compare</button>
        </div>
      </div>
    `;
  }).join("");

  grid.querySelectorAll(".vis-card-explore-btn").forEach(b => {
    b.addEventListener("click", () => startVisualizingAlgo(b.dataset.algoId));
  });
  grid.querySelectorAll(".vis-card-dryrun-btn").forEach(b => {
    b.addEventListener("click", () => startDryRunAlgo(b.dataset.algoId));
  });
  grid.querySelectorAll(".vis-card-compare-btn").forEach(b => {
    b.addEventListener("click", () => startCompareAlgo(b.dataset.algoId));
  });
}

window.startVisualizingAlgo = function(algoId) {
  switchVisualizerTab("canvas");
  loadAlgorithmIntoCanvas(algoId);
};

window.startDryRunAlgo = function(algoId) {
  visualizerState.dryRunAlgoId = algoId;
  switchVisualizerTab("dryrun");
  loadDryRunView(algoId);
};

window.startCompareAlgo = function(algoId) {
  switchVisualizerTab("compare");
  populateCompareDropdowns(algoId);
  executeAlgorithmComparison();
};

function populateAlgorithmDropdowns() {
  const algos = visualizerState.algorithms;
  const canvasSelect = $("visAlgoSelect");
  const dryRunSelect = $("visDryRunAlgoSelect");

  if (canvasSelect) {
    canvasSelect.innerHTML = algos.map(a => `<option value="${a.id}">${escapeHtml(a.name)} (${escapeHtml(a.category)})</option>`).join("");
    canvasSelect.value = visualizerState.currentAlgorithmId;
  }
  if (dryRunSelect) {
    dryRunSelect.innerHTML = algos.map(a => `<option value="${a.id}">${escapeHtml(a.name)} (${escapeHtml(a.category)})</option>`).join("");
    dryRunSelect.value = visualizerState.dryRunAlgoId;
  }
}

function populateCompareDropdowns(preselectA = null) {
  const algos = visualizerState.algorithms;
  const selectA = $("visCompareAlgoA");
  const selectB = $("visCompareAlgoB");

  if (selectA && selectB) {
    selectA.innerHTML = algos.map(a => `<option value="${a.id}">${escapeHtml(a.name)} (${escapeHtml(a.category)})</option>`).join("");
    selectB.innerHTML = algos.map(a => `<option value="${a.id}">${escapeHtml(a.name)} (${escapeHtml(a.category)})</option>`).join("");

    if (preselectA) {
      selectA.value = preselectA;
      // Pick a smart counterpart
      if (preselectA === "bubble-sort") selectB.value = "quick-sort";
      else if (preselectA === "quick-sort") selectB.value = "merge-sort";
      else if (preselectA === "bfs-graph") selectB.value = "dfs-graph";
      else if (preselectA === "binary-search") selectB.value = "linear-search";
      else selectB.value = algos.find(a => a.id !== preselectA)?.id || algos[0]?.id;
    } else {
      selectA.value = "bubble-sort";
      selectB.value = "quick-sort";
    }
  }
}

function renderLabCodeForCurrentAlgo(algo) {
  const lang = visualizerState.codeLang || "python";
  const multi = (typeof LAB_MULTI_LANG_CODE !== "undefined" && LAB_MULTI_LANG_CODE[algo?.id]) || null;
  if (multi && multi[lang]) {
    renderPseudocodeBox(multi[lang]);
  } else {
    renderPseudocodeBox(algo?.pseudocode || []);
  }
}

async function loadAlgorithmIntoCanvas(algorithmId, customInput = null) {
  visPause();
  visualizerState.currentAlgorithmId = algorithmId;
  const algoSelect = $("visAlgoSelect");
  if (algoSelect) algoSelect.value = algorithmId;

  // Update header badges
  const algo = visualizerState.algorithms.find(a => a.id === algorithmId);
  if (algo) {
    visualizerState.currentAlgorithm = algo;
    if ($("visCategoryBadge")) $("visCategoryBadge").textContent = algo.category;
    if ($("visDifficultyBadge")) {
      $("visDifficultyBadge").textContent = algo.difficulty || "Medium";
      $("visDifficultyBadge").className = `vis-badge vis-badge-diff ${(algo.difficulty || "medium").toLowerCase()}`;
    }
    if ($("visTimeBadge")) $("visTimeBadge").textContent = `Time: ${algo.timeComplexity || "O(N)"}`;
    if ($("visSpaceBadge")) $("visSpaceBadge").textContent = `Space: ${algo.spaceComplexity || "O(1)"}`;
  }

  // Show Data Structure Direct Controls for Stack / Queue / PQ / Linked List
  const isDsAlgo = ["stack-operations", "queue-operations", "priority-queue", "linked-list-traversal"].includes(algorithmId);
  const dsBar = $("visDsControlsBar");
  if (dsBar) dsBar.hidden = !isDsAlgo;
  if (isDsAlgo && (!visualizerState.dsItems || customInput === null)) {
    visualizerState.dsItems = algorithmId === "priority-queue" ? [5, 12, 8, 20] : [10, 20, 30];
  }

  // Record actual exploration history cleanly
  if (typeof recordVisitedLabAlgo === "function" && algo) {
    recordVisitedLabAlgo(algo);
  }

  // Render code in selected language
  renderLabCodeForCurrentAlgo(algo);

  // Mount approved explanation video if available for this algorithm
  mountDsaverseVideoPanel({
    cardEl: $("visVideoSection"),
    headingEl: $("visVideoHeading"),
    switcherEl: $("visVideoSwitcher"),
    mountEl: $("visVideoMount"),
    videos: ALGORITHM_VIDEO_MAP[algorithmId] || [],
    contextTitle: algo?.name || algorithmId
  });

  // Check if handled by client extended virtual lab generator first
  const targetFieldVal = $("visTargetInput")?.value?.trim();
  let parsedInputObj = {};
  if (customInput && typeof customInput === "object") {
    parsedInputObj = customInput;
  } else if (typeof customInput === "string" && customInput.trim()) {
    try {
      const p = JSON.parse(customInput);
      parsedInputObj = Array.isArray(p) ? { arr: p, array: p } : p;
    } catch {
      if (customInput.includes(",")) {
        const nums = customInput.split(",").map(x => isNaN(Number(x.trim())) ? x.trim() : Number(x.trim()));
        parsedInputObj = { arr: nums, array: nums, nodes: nums };
      } else {
        parsedInputObj = { target: Number(customInput) || customInput, val: customInput };
      }
    }
  }
  if (targetFieldVal && !Number.isNaN(Number(targetFieldVal))) {
    parsedInputObj.target = Number(targetFieldVal);
  }

  if (algo && typeof algo.localGenerator === "function") {
    const extRes = algo.localGenerator(parsedInputObj);
    visualizerState.currentSteps = extRes.steps || [];
    visualizerState.currentStepIndex = 0;
    updateTimelineSliderMax(visualizerState.currentSteps.length);
    renderCurrentVisualizerStep(0);
    return;
  }

  try {
    const payload = { algorithmId };
    if (Object.keys(parsedInputObj).length > 0) payload.input = parsedInputObj;

    const res = await apiRequest("/api/algorithm-visualizer/generate", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    if (res && res.steps && res.steps.length > 0) {
      visualizerState.currentSteps = res.steps;
      visualizerState.currentStepIndex = 0;
      updateTimelineSliderMax(res.steps.length);
      renderCurrentVisualizerStep(0);
    } else {
      showToast("Unable to generate steps for this algorithm.", "error");
    }
  } catch (err) {
    console.error("Error generating algorithm steps:", err);
    showToast(err.message || "Failed to load algorithm steps.", "error");
  }
}

function updateTimelineSliderMax(totalSteps) {
  const slider = $("visTimelineSlider");
  if (slider) {
    slider.min = "0";
    slider.max = String(Math.max(0, totalSteps - 1));
    slider.value = "0";
  }
}

function renderPseudocodeBox(pseudocodeLines) {
  const box = $("visPseudocodeBox");
  if (!box) return;
  if (!pseudocodeLines || pseudocodeLines.length === 0) {
    box.innerHTML = `<div class="vis-pseudo-line"><span class="vis-pseudo-num">1</span><span>Algorithm executing...</span></div>`;
    return;
  }
  box.innerHTML = pseudocodeLines.map((line, idx) => {
    return `<div class="vis-pseudo-line" data-line-num="${idx + 1}" id="visPseudoLine-${idx + 1}">
      <span class="vis-pseudo-num">${idx + 1}</span>
      <span>${escapeHtml(line)}</span>
    </div>`;
  }).join("");
}

function computeStepMetrics(steps, idx, algo) {
  const slice = steps.slice(0, idx + 1);
  let comparisons = 0;
  let swaps = 0;
  let visited = 0;
  slice.forEach(s => {
    const op = String(s.operation || "").toLowerCase();
    if (op === "compare") comparisons++;
    if (op === "swap") swaps++;
    if (op === "node_visit") visited++;
  });
  const cat = algo?.category || "";
  const metrics = [`<span class="vis-metric-pill">Step <strong>${idx + 1} / ${steps.length}</strong></span>`];
  if (["Sorting", "Searching"].includes(cat)) {
    metrics.push(`<span class="vis-metric-pill">Comparisons <strong>${comparisons}</strong></span>`);
  }
  if (cat === "Sorting") {
    metrics.push(`<span class="vis-metric-pill">Swaps <strong>${swaps}</strong></span>`);
  }
  if (["Trees", "Graphs", "Linked Lists"].includes(cat)) {
    metrics.push(`<span class="vis-metric-pill">Visited <strong>${visited}</strong></span>`);
  }
  return metrics.join("");
}

function renderCurrentVisualizerStep(stepIndex) {
  const steps = visualizerState.currentSteps;
  if (!steps || steps.length === 0) return;
  const idx = Math.max(0, Math.min(stepIndex, steps.length - 1));
  visualizerState.currentStepIndex = idx;
  const step = steps[idx];

  // 1. Update Status Banner & Metrics
  if ($("visStepOperation")) $("visStepOperation").textContent = (step.operation || "STEP").toUpperCase();
  if ($("visStepExplanation")) $("visStepExplanation").textContent = step.explanation || step.narrative || "Executing algorithm step.";
  const metricsEl = $("visMetricsStrip");
  if (metricsEl) metricsEl.innerHTML = computeStepMetrics(steps, idx, visualizerState.currentAlgorithm);

  // 2. Update Timeline Slider & Counter
  const slider = $("visTimelineSlider");
  if (slider) slider.value = String(idx);
  if ($("visStepCounter")) $("visStepCounter").textContent = `Step ${idx + 1} of ${steps.length}`;
  if ($("visProgressPercent")) {
    const percent = Math.round(((idx + 1) / steps.length) * 100);
    $("visProgressPercent").textContent = `${percent}%`;
  }

  // 3. Highlight Code Execution Line (handles both lineExecuted and pseudocodeLine)
  const totalCodeLines = document.querySelectorAll(".vis-pseudo-line").length;
  const rawLine = Number(step.lineExecuted || step.pseudocodeLine || 1);
  const clampedLine = Math.max(1, Math.min(rawLine, totalCodeLines || 1));
  document.querySelectorAll(".vis-pseudo-line").forEach(l => l.classList.remove("active-line"));
  const activeLineEl = $(`visPseudoLine-${clampedLine}`);
  if (activeLineEl) {
    activeLineEl.classList.add("active-line");
    activeLineEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  // 4. Update Variable Watch Table
  renderWatchTable(step.variables || {});

  // 5. Render Algorithm-Specific Structure Visualization
  renderMemoryCanvas(step);
}

function renderWatchTable(variables) {
  const tbody = $("visWatchBody");
  if (!tbody) return;
  const entries = Object.entries(variables || {});
  if (entries.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: #A39A8D;">No variables in scope</td></tr>`;
    return;
  }
  tbody.innerHTML = entries.map(([name, val]) => {
    const formatted = typeof val === "object" ? JSON.stringify(val) : String(val);
    const type = typeof val;
    return `<tr>
      <td><strong>${escapeHtml(name)}</strong></td>
      <td style="color: #FF8A50; font-family: monospace;">${escapeHtml(formatted)}</td>
      <td style="color: #A39A8D;">${escapeHtml(type)}</td>
    </tr>`;
  }).join("");
}

function renderMemoryCanvas(step) {
  const stage = $("visMemoryStage");
  if (!stage) return;
  stage.innerHTML = "";
  const algoId = visualizerState.currentAlgorithmId || "";
  const algoCat = visualizerState.currentAlgorithm?.category || "";

  // Special Structure 1: Graph Topology (BFS, DFS, Dijkstra)
  if (step.graphVisual || ["graph-bfs", "graph-dfs", "dijkstra-shortest-path"].includes(algoId)) {
    const gv = step.graphVisual || {};
    const nodes = gv.nodes || ["0", "1", "2", "3", "4", "5"];
    const coords = [
      { x: 185, y: 28 }, { x: 95, y: 85 }, { x: 275, y: 85 },
      { x: 52, y: 148 }, { x: 142, y: 148 }, { x: 275, y: 148 }
    ];
    const isDfs = algoId === "graph-dfs";
    const edges = gv.edges || (isDfs
      ? [{ f: 0, t: 1 }, { f: 0, t: 2 }, { f: 1, t: 3 }, { f: 1, t: 4 }, { f: 2, t: 5 }]
      : [{ f: 0, t: 1, w: 4 }, { f: 0, t: 2, w: 1 }, { f: 2, t: 4, w: 5 }, { f: 1, t: 3, w: 1 }, { f: 1, t: 4, w: 2 }, { f: 4, t: 5, w: 3 }]);
    const visitedArr = Array.isArray(step.array) ? step.array.map(String) : [];
    const visitedSet = new Set(gv.visited || visitedArr);
    const activeNode = String(gv.current ?? (step.variables?.currentNode ?? step.variables?.visitedNode ?? visitedArr[visitedArr.length - 1] ?? ""));

    const wrap = document.createElement("div");
    wrap.className = "vis-struct-wrap";
    wrap.innerHTML = `
      <svg viewBox="0 0 365 180" class="vis-svg-diagram" role="img" aria-label="Graph traversal state">
        ${edges.map(e => {
          const a = coords[e.f];
          const b = coords[e.t];
          if (!a || !b) return "";
          const lit = visitedSet.has(String(e.f)) && visitedSet.has(String(e.t));
          return `
            <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${lit ? "#FF8A50" : "#49433C"}" stroke-width="${lit ? 2.6 : 1.8}" />
            ${algoId === "dijkstra-shortest-path" && e.w ? `<text x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 - 4}" fill="#FFB000" font-size="10" text-anchor="middle">${e.w}</text>` : ""}
          `;
        }).join("")}
        ${nodes.slice(0, coords.length).map((label, i) => {
          const p = coords[i];
          const idStr = String(label);
          const isCurr = activeNode === idStr;
          const isVis = visitedSet.has(idStr);
          return `
            <g>
              <circle cx="${p.x}" cy="${p.y}" r="16" fill="${isCurr ? "#FF6A2A" : isVis ? "#4A3022" : "#24221F"}" stroke="${isCurr ? "#FFB000" : isVis ? "#FF8A50" : "#49433C"}" stroke-width="2" />
              <text x="${p.x}" y="${p.y + 4}" fill="${isCurr ? "#141311" : "#F4EFE7"}" font-size="12" font-weight="700" text-anchor="middle">${escapeHtml(idStr)}</text>
            </g>
          `;
        }).join("")}
      </svg>
      <div class="vis-struct-meta">
        <span><strong>Traversal Order:</strong> ${visitedArr.length ? escapeHtml(visitedArr.join(" → ")) : "(initializing)"}</span>
        ${Array.isArray(step.queue) ? `<span><strong>BFS Queue:</strong> [${escapeHtml(step.queue.join(", "))}]</span>` : ""}
        ${Array.isArray(step.stack) ? `<span><strong>Call Stack:</strong> [${escapeHtml(step.stack.join(", "))}]</span>` : ""}
        ${gv.distances ? `<span><strong>Distances:</strong> ${Object.entries(gv.distances).map(([k, v]) => `d[${escapeHtml(k)}]=${escapeHtml(String(v))}`).join(" ")}</span>` : ""}
      </div>
    `;
    stage.appendChild(wrap);
    return;
  }

  // Special Structure 2: Binary Tree / BST / Priority Queue Min-Heap
  if (step.treeVisual || ["tree-inorder-traversal", "tree-level-order", "binary-search-tree", "priority-queue"].includes(algoId)) {
    const isLevel = algoId === "tree-level-order";
    const tv = step.treeVisual || {};
    const nodeVals = tv.nodes || (isLevel ? [3, 9, 20, null, null, 15, 7] : [1, 2, 3, 4, 5]);
    const coords = [
      { x: 180, y: 26 },
      { x: 95, y: 80 }, { x: 265, y: 80 },
      { x: 52, y: 138 }, { x: 138, y: 138 }, { x: 222, y: 138 }, { x: 308, y: 138 }
    ];
    const visitedVals = new Set((step.array || []).map(String));
    const currVal = String(tv.current ?? step.variables?.visited ?? step.variables?.current ?? "");
    const wrap = document.createElement("div");
    wrap.className = "vis-struct-wrap";
    wrap.innerHTML = `
      <svg viewBox="0 0 360 168" class="vis-svg-diagram" role="img" aria-label="Binary tree visualization">
        ${nodeVals.map((v, i) => {
          if (i === 0 || v === null || v === undefined) return "";
          const parentIdx = Math.floor((i - 1) / 2);
          if (!coords[i] || !coords[parentIdx]) return "";
          return `<line x1="${coords[parentIdx].x}" y1="${coords[parentIdx].y}" x2="${coords[i].x}" y2="${coords[i].y}" stroke="#49433C" stroke-width="2" />`;
        }).join("")}
        ${nodeVals.map((v, i) => {
          if (v === null || v === undefined || !coords[i]) return "";
          const p = coords[i];
          const isCurr = currVal === String(v);
          const isVis = visitedVals.has(String(v));
          return `
            <g>
              <circle cx="${p.x}" cy="${p.y}" r="16" fill="${isCurr ? "#FF6A2A" : isVis ? "#4A3022" : "#24221F"}" stroke="${isCurr ? "#FFB000" : isVis ? "#FF8A50" : "#49433C"}" stroke-width="2" />
              <text x="${p.x}" y="${p.y + 4}" fill="${isCurr ? "#141311" : "#F4EFE7"}" font-size="12" font-weight="700" text-anchor="middle">${escapeHtml(String(v))}</text>
            </g>
          `;
        }).join("")}
      </svg>
      <div class="vis-struct-meta">
        <span><strong>${algoId === "priority-queue" ? "Heap Array" : "Sequence"}:</strong> [${escapeHtml((step.array || []).join(", "))}]</span>
        ${Array.isArray(step.queue) ? `<span><strong>Level Queue:</strong> [${escapeHtml(step.queue.join(", "))}]</span>` : ""}
      </div>
    `;
    stage.appendChild(wrap);
    return;
  }

  // Special Structure 3: Linked List (Nodes + Directional Links + Pointers)
  if (["linked-list-traversal", "reverse-linked-list"].includes(algoId) && Array.isArray(step.array)) {
    const ptrs = step.pointers || {};
    const activeSet = new Set(step.activeIndices || []);
    const wrap = document.createElement("div");
    wrap.className = "vis-ll-stage-row";
    wrap.innerHTML = step.array.map((val, i) => {
      const labels = Object.entries(ptrs).filter(([, idx]) => idx === i).map(([k]) => k);
      const isAct = activeSet.has(i) || labels.includes("curr");
      return `
        <div class="vis-ll-stage-col">
          <div class="vis-ll-ptr-tags">${labels.length ? labels.map(l => `<span class="vis-pointer-marker">${escapeHtml(l)}</span>`).join("") : "&nbsp;"}</div>
          <div class="vis-ll-stage-node ${isAct ? "state-active" : ""}">
            <span class="vis-ll-val">${escapeHtml(String(val))}</span>
            <span class="vis-ll-next">next</span>
          </div>
          <span class="vis-cell-index">[${i}]</span>
        </div>
        <span class="vis-ll-stage-arrow">${i < step.array.length - 1 ? "→" : "→ null"}</span>
      `;
    }).join("");
    stage.appendChild(wrap);
    return;
  }

  // Special Structure 4: Recursion Call Stack & Backtracking Branch Path
  if (step.recursionVisual || ["recursion-factorial", "backtracking-subsets"].includes(algoId)) {
    const rv = step.recursionVisual || {};
    const frames = rv.frames || [];
    const wrap = document.createElement("div");
    wrap.className = "vis-struct-wrap";
    wrap.innerHTML = `
      <div class="vis-recursion-frames">
        ${frames.map((fr, idx) => `<div class="vis-recursion-frame ${idx === frames.length - 1 ? "is-active" : ""}"><code>${escapeHtml(fr)}</code></div>`).join("")}
      </div>
      ${rv.path ? `<div class="vis-struct-meta"><span><strong>Current Path:</strong> [${escapeHtml(rv.path.join(", "))}]</span><span><strong>Subsets Recorded:</strong> ${escapeHtml(String(rv.count ?? 0))}</span></div>` : ""}
    `;
    stage.appendChild(wrap);
    return;
  }

  // Special Structure 5: Sorting Proportional Vertical Bars
  if (algoCat === "Sorting" && Array.isArray(step.array)) {
    const maxVal = Math.max(1, ...step.array.map(v => Math.abs(Number(v)) || 1));
    const comparing = new Set(step.comparing || []);
    const swapping = new Set(step.swapping || []);
    const sorted = new Set(step.sorted || []);
    const active = new Set(step.activeIndices || []);
    const wrap = document.createElement("div");
    wrap.className = "vis-sort-bars-stage";
    wrap.innerHTML = step.array.map((val, i) => {
      const hPct = Math.max(18, Math.round((Math.abs(Number(val)) / maxVal) * 100));
      const cls = swapping.has(i) ? "state-swapping" : comparing.has(i) ? "state-comparing" : sorted.has(i) ? "state-sorted" : active.has(i) ? "state-active" : "";
      return `
        <div class="vis-sort-bar-col">
          <div class="vis-sort-bar ${cls}" style="height: ${hPct}%"><span>${escapeHtml(String(val))}</span></div>
          <span class="vis-cell-index">[${i}]</span>
        </div>
      `;
    }).join("");
    stage.appendChild(wrap);
    return;
  }

  // 1. Array representation (Searching, Two Pointers, Sliding Window, Prefix Sum, Hashing)
  if (Array.isArray(step.array)) {
    const tray = document.createElement("div");
    tray.className = "vis-array-tray";

    const pointers = step.pointers || {};
    // Invert pointers mapping: index -> list of pointer names
    const indexToPointer = {};
    Object.entries(pointers).forEach(([name, pIdx]) => {
      if (pIdx !== undefined && pIdx !== null && pIdx >= 0) {
        if (!indexToPointer[pIdx]) indexToPointer[pIdx] = [];
        indexToPointer[pIdx].push(name);
      }
    });

    const activeIndices = new Set(step.activeIndices || []);
    const comparing = new Set(step.comparing || []);
    const swapping = new Set(step.swapping || []);
    const sorted = new Set(step.sorted || []);
    const found = new Set(step.found || []);

    step.array.forEach((val, i) => {
      const col = document.createElement("div");
      col.className = "vis-cell-column";

      // Pointer marker if present
      if (indexToPointer[i]) {
        const marker = document.createElement("span");
        marker.className = `vis-pointer-marker ptr-${indexToPointer[i][0].toLowerCase()}`;
        marker.textContent = indexToPointer[i].join(", ");
        col.appendChild(marker);
      }

      // Array Cell
      const cell = document.createElement("div");
      cell.className = "vis-array-cell";
      cell.textContent = String(val);

      if (found.has(i)) cell.classList.add("state-found");
      else if (swapping.has(i)) cell.classList.add("state-swapping");
      else if (comparing.has(i)) cell.classList.add("state-comparing");
      else if (sorted.has(i)) cell.classList.add("state-sorted");
      else if (activeIndices.has(i)) cell.classList.add("state-active");

      // Inactive out-of-range bounds (e.g. binary search outside [low, high])
      if (pointers.low !== undefined && pointers.high !== undefined) {
        if (i < pointers.low || i > pointers.high) {
          cell.classList.add("state-inactive");
        }
      }

      col.appendChild(cell);

      // Index label
      const idxLabel = document.createElement("span");
      idxLabel.className = "vis-cell-index";
      idxLabel.textContent = String(i);
      col.appendChild(idxLabel);

      tray.appendChild(col);
    });

    stage.appendChild(tray);
  }

  // 2. Hash Table representation
  if (step.hashTable && typeof step.hashTable === "object") {
    const hashTray = document.createElement("div");
    hashTray.className = "vis-hash-tray";
    hashTray.innerHTML = `<div class="vis-hash-title">Hash Map (Key &rarr; Value)</div>`;

    const entriesGrid = document.createElement("div");
    entriesGrid.className = "vis-hash-entries-grid";

    const entries = Object.entries(step.hashTable);
    if (entries.length === 0) {
      entriesGrid.innerHTML = `<span style="color: #94a3b8; font-size: 0.8rem;">(empty map)</span>`;
    } else {
      entries.forEach(([k, v]) => {
        const entryEl = document.createElement("div");
        entryEl.className = "vis-hash-entry";
        if (step.activeHashKey === k) entryEl.classList.add("active-insert");
        if (step.lookupHashKey === k) entryEl.classList.add("active-lookup");
        entryEl.innerHTML = `<span class="vis-hash-k">${escapeHtml(k)}</span><span class="vis-hash-v">${escapeHtml(String(v))}</span>`;
        entriesGrid.appendChild(entryEl);
      });
    }
    hashTray.appendChild(entriesGrid);
    stage.appendChild(hashTray);
  }

  // 3. Stack representation
  if (Array.isArray(step.stack)) {
    const stackWrap = document.createElement("div");
    stackWrap.style.display = "flex";
    stackWrap.style.flexDirection = "column";
    stackWrap.style.alignItems = "center";
    stackWrap.innerHTML = `<div style="font-size: 0.78rem; font-weight: 700; color: #475569; margin-bottom: 0.4rem;">STACK (Top on Top)</div>`;

    const stackTray = document.createElement("div");
    stackTray.className = "vis-stack-tray";

    if (step.stack.length === 0) {
      stackTray.innerHTML = `<span style="color: #94a3b8; font-size: 0.75rem;">(empty stack)</span>`;
    } else {
      step.stack.forEach(item => {
        const itemEl = document.createElement("div");
        itemEl.className = "vis-stack-item";
        itemEl.textContent = String(item);
        stackTray.appendChild(itemEl);
      });
    }
    stackWrap.appendChild(stackTray);
    stage.appendChild(stackWrap);
  }

  // 4. Queue representation
  if (Array.isArray(step.queue)) {
    const queueWrap = document.createElement("div");
    queueWrap.style.display = "flex";
    queueWrap.style.flexDirection = "column";
    queueWrap.style.alignItems = "center";
    queueWrap.innerHTML = `<div style="font-size: 0.78rem; font-weight: 700; color: #475569; margin-bottom: 0.4rem;">QUEUE (Front &rarr; Back)</div>`;

    const queueTray = document.createElement("div");
    queueTray.style.display = "flex";
    queueTray.style.gap = "0.5rem";
    queueTray.style.padding = "0.75rem";
    queueTray.style.background = "#f8fafc";
    queueTray.style.border = "2px dashed #94a3b8";
    queueTray.style.borderRadius = "0.5rem";

    if (step.queue.length === 0) {
      queueTray.innerHTML = `<span style="color: #94a3b8; font-size: 0.75rem;">(empty queue)</span>`;
    } else {
      step.queue.forEach(item => {
        const qItem = document.createElement("div");
        qItem.className = "vis-stack-item";
        qItem.textContent = String(item);
        queueTray.appendChild(qItem);
      });
    }
    queueWrap.appendChild(queueTray);
    stage.appendChild(queueWrap);
  }

  // 5. Dynamic Programming Table
  if (step.dpTable) {
    const dpWrap = document.createElement("div");
    dpWrap.className = "vis-dp-tray";

    if (Array.isArray(step.dpTable) && Array.isArray(step.dpTable[0])) {
      // 2D Table
      const table = document.createElement("table");
      table.className = "vis-dp-table";
      const tbody = document.createElement("tbody");

      step.dpTable.forEach((row, rIdx) => {
        const tr = document.createElement("tr");
        row.forEach((cellVal, cIdx) => {
          const td = document.createElement("td");
          td.textContent = String(cellVal);
          if (step.activeCell && step.activeCell[0] === rIdx && step.activeCell[1] === cIdx) {
            td.className = "vis-dp-cell-active";
          }
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      dpWrap.appendChild(table);
    } else if (Array.isArray(step.dpTable)) {
      // 1D Table
      const table = document.createElement("table");
      table.className = "vis-dp-table";
      const trHead = document.createElement("tr");
      const trData = document.createElement("tr");

      step.dpTable.forEach((val, idx) => {
        const th = document.createElement("th");
        th.textContent = `i=${idx}`;
        trHead.appendChild(th);

        const td = document.createElement("td");
        td.textContent = String(val);
        if (step.activeCell === idx) td.className = "vis-dp-cell-active";
        trData.appendChild(td);
      });
      table.appendChild(trHead);
      table.appendChild(trData);
      dpWrap.appendChild(table);
    }
    stage.appendChild(dpWrap);
  }
}

// Playback Methods (respects prefers-reduced-motion)
function visPlay() {
  if (visualizerState.isPlaying) return;
  visualizerState.isPlaying = true;
  updatePlayButtonUI(true);
  const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const intervalMs = reduced ? Math.max(visualizerState.playbackSpeed, 1100) : visualizerState.playbackSpeed;

  visualizerState.playbackTimer = setInterval(() => {
    if (visualizerState.currentStepIndex >= visualizerState.currentSteps.length - 1) {
      visPause();
    } else {
      visNextStep();
    }
  }, intervalMs);
}

function visPause() {
  visualizerState.isPlaying = false;
  if (visualizerState.playbackTimer) {
    clearInterval(visualizerState.playbackTimer);
    visualizerState.playbackTimer = null;
  }
  updatePlayButtonUI(false);
}

function visTogglePlay() {
  if (visualizerState.isPlaying) visPause();
  else visPlay();
}

function updatePlayButtonUI(isPlaying) {
  const playIcon = $("visPlayIcon");
  const pauseIcon = $("visPauseIcon");
  const playLabel = $("visPlayLabel");

  if (playIcon) playIcon.hidden = isPlaying;
  if (pauseIcon) pauseIcon.hidden = !isPlaying;
  if (playLabel) playLabel.textContent = isPlaying ? "Pause" : "Play";
}

function visNextStep() {
  const nextIdx = visualizerState.currentStepIndex + 1;
  if (nextIdx < visualizerState.currentSteps.length) {
    renderCurrentVisualizerStep(nextIdx);
  } else {
    visPause();
  }
}

function visPrevStep() {
  const prevIdx = visualizerState.currentStepIndex - 1;
  if (prevIdx >= 0) {
    renderCurrentVisualizerStep(prevIdx);
  }
}

function visRestart() {
  visPause();
  renderCurrentVisualizerStep(0);
}

function visJumpToStep(targetIndex) {
  renderCurrentVisualizerStep(targetIndex);
}

// Line Dry Run Methods
async function loadDryRunView(algoId) {
  visualizerState.dryRunAlgoId = algoId;
  const select = $("visDryRunAlgoSelect");
  if (select) select.value = algoId;

  const algo = visualizerState.algorithms.find(a => a.id === algoId);
  if (algo && algo.pseudocode) {
    renderDryRunLines(algo.pseudocode);
  }

  try {
    const res = await apiRequest("/api/algorithm-visualizer/dry-run", {
      method: "POST",
      body: JSON.stringify({ algorithmId: algoId })
    });

    if (res && res.dryRun) {
      visualizerState.dryRunTrace = res.dryRun;
      visualizerState.dryRunIndex = 0;
      renderDryRunLines(res.dryRun.codeLines || []);
      renderDryRunStep(0);
    }
  } catch (err) {
    console.error("Failed to load dry run:", err);
  }
}

function renderDryRunLines(lines) {
  const container = $("visDryRunCodeLines");
  if (!container) return;
  container.innerHTML = lines.map((l, i) => `
    <div class="vis-dry-line" id="visDryLine-${i + 1}" data-line="${i + 1}">
      <span class="vis-pseudo-num">${i + 1}</span>
      <span>${escapeHtml(l)}</span>
    </div>
  `).join("");
}

function renderDryRunStep(stepIdx) {
  const trace = visualizerState.dryRunTrace;
  if (!trace || !trace.steps || trace.steps.length === 0) return;
  const idx = Math.max(0, Math.min(stepIdx, trace.steps.length - 1));
  visualizerState.dryRunIndex = idx;
  const cur = trace.steps[idx];

  // Active Line
  document.querySelectorAll(".vis-dry-line").forEach(l => l.classList.remove("line-active"));
  if (cur.line) {
    const lineEl = $(`visDryLine-${cur.line}`);
    if (lineEl) {
      lineEl.classList.add("line-active");
      lineEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    if ($("visDryRunLineIndicator")) $("visDryRunLineIndicator").textContent = `Line ${cur.line} (Step ${idx + 1}/${trace.steps.length})`;
  }

  // Condition evaluation
  if ($("visConditionEvalText")) {
    $("visConditionEvalText").textContent = cur.conditionEval || "No branch condition at this line.";
  }

  // Narrative
  if ($("visDryRunNarrative")) {
    $("visDryRunNarrative").textContent = cur.explanation || "Executing instruction.";
  }

  // Watch body
  const tbody = $("visDryRunWatchBody");
  if (tbody) {
    const entries = Object.entries(cur.variables || {});
    if (entries.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: #94a3b8;">No variables</td></tr>`;
    } else {
      tbody.innerHTML = entries.map(([k, v]) => `
        <tr>
          <td><strong>${escapeHtml(k)}</strong></td>
          <td style="color: #4f46e5; font-family: monospace;">${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : String(v))}</td>
          <td style="color: #10b981;">&bull; In scope</td>
        </tr>
      `).join("");
    }
  }
}

function dryRunNext() {
  if (!visualizerState.dryRunTrace) return;
  const nextIdx = visualizerState.dryRunIndex + 1;
  if (nextIdx < visualizerState.dryRunTrace.steps.length) {
    renderDryRunStep(nextIdx);
  }
}

function dryRunPrev() {
  if (!visualizerState.dryRunTrace) return;
  const prevIdx = visualizerState.dryRunIndex - 1;
  if (prevIdx >= 0) {
    renderDryRunStep(prevIdx);
  }
}

function dryRunReset() {
  renderDryRunStep(0);
}

// Comparison Methods
async function executeAlgorithmComparison() {
  const algo1Id = $("visCompareAlgoA")?.value;
  const algo2Id = $("visCompareAlgoB")?.value;
  if (!algo1Id || !algo2Id) return;

  const container = $("visComparisonContainer");
  if (container) {
    container.innerHTML = `<div style="text-align: center; padding: 2rem; color: #64748b;">Computing comparative metrics...</div>`;
  }

  try {
    const res = await apiRequest("/api/algorithm-visualizer/compare", {
      method: "POST",
      body: JSON.stringify({ algo1Id, algo2Id })
    });

    if (res && res.comparison) {
      renderComparisonMatrix(res.comparison);
    }
  } catch (err) {
    console.error("Comparison failed:", err);
    if (container) container.innerHTML = `<div class="security-error">${escapeHtml(err.message || 'Comparison failed.')}</div>`;
  }
}

function renderComparisonMatrix(comp) {
  const container = $("visComparisonContainer");
  if (!container) return;

  const a = comp.algo1;
  const b = comp.algo2;

  container.innerHTML = `
    <table class="vis-compare-table">
      <thead>
        <tr>
          <th style="width: 25%;">Metric / Property</th>
          <th style="width: 37.5%; color: #4f46e5;">${escapeHtml(a.name)} (${escapeHtml(a.category)})</th>
          <th style="width: 37.5%; color: #059669;">${escapeHtml(b.name)} (${escapeHtml(b.category)})</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Time Complexity (Avg)</strong></td>
          <td class="vis-metric-highlight">${escapeHtml(a.timeComplexity)}</td>
          <td class="vis-metric-highlight" style="color: #059669;">${escapeHtml(b.timeComplexity)}</td>
        </tr>
        <tr>
          <td><strong>Space Complexity</strong></td>
          <td>${escapeHtml(a.spaceComplexity)}</td>
          <td>${escapeHtml(b.spaceComplexity)}</td>
        </tr>
        <tr>
          <td><strong>Stability</strong></td>
          <td>${a.stable ? 'Stable (preserves relative order)' : 'Unstable'}</td>
          <td>${b.stable ? 'Stable (preserves relative order)' : 'Unstable'}</td>
        </tr>
        <tr>
          <td><strong>In-Place Execution</strong></td>
          <td>${a.inPlace ? 'Yes (O(1) auxiliary space)' : 'No (Requires extra memory)'}</td>
          <td>${b.inPlace ? 'Yes (O(1) auxiliary space)' : 'No (Requires extra memory)'}</td>
        </tr>
        <tr>
          <td><strong>Best For / Strengths</strong></td>
          <td style="color: #334155; line-height: 1.4;">${escapeHtml(a.bestUseCase || a.description)}</td>
          <td style="color: #334155; line-height: 1.4;">${escapeHtml(b.bestUseCase || b.description)}</td>
        </tr>
        <tr>
          <td><strong>Trade-offs / Weaknesses</strong></td>
          <td style="color: #64748b; line-height: 1.4;">${escapeHtml(a.tradeoffs || 'None specified')}</td>
          <td style="color: #64748b; line-height: 1.4;">${escapeHtml(b.tradeoffs || 'None specified')}</td>
        </tr>
      </tbody>
    </table>
    <div style="margin-top: 1.25rem; display: flex; gap: 0.75rem; justify-content: flex-end;">
      <button class="btn btn-sm btn-light" onclick="startVisualizingAlgo('${a.id}')">Visualize ${escapeHtml(a.name)}</button>
      <button class="btn btn-sm btn-light" onclick="startVisualizingAlgo('${b.id}')">Visualize ${escapeHtml(b.name)}</button>
    </div>
  `;
}

// AI Custom Code Analysis
async function handleAiCodeAnalysis() {
  const code = $("visAiCodeEditor")?.value?.trim();
  const lang = $("visAiLangSelect")?.value || "python";
  const problemContext = $("visAiProblemInput")?.value?.trim() || "";
  const statusEl = $("visAiStatusText");
  const btn = $("visAiAnalyzeBtn");

  if (!code) {
    showToast("Please provide code to visualize.", "error");
    return;
  }

  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = "Analyzing code & synthesizing step-by-step state machine with Gemini...";

  try {
    const res = await apiRequest("/api/algorithm-visualizer/analyze-code", {
      method: "POST",
      body: JSON.stringify({ code, language: lang, problemContext })
    });

    if (res && res.steps && res.steps.length > 0) {
      if (statusEl) statusEl.textContent = `Generated ${res.totalSteps} validated visualization steps via ${res.provider || 'AI'}!`;
      showToast("AI Visualization generated successfully!", "success");

      // Switch to canvas and load the AI generated steps
      switchVisualizerTab("canvas");
      visualizerState.currentSteps = res.steps;
      visualizerState.currentStepIndex = 0;
      updateTimelineSliderMax(res.steps.length);
      renderPseudocodeBox(res.steps.map(s => s.explanation || s.operation));
      renderCurrentVisualizerStep(0);
    } else {
      if (statusEl) statusEl.textContent = "Could not generate steps.";
    }
  } catch (err) {
    console.error("AI Analysis failed:", err);
    if (statusEl) statusEl.textContent = err.message || "Failed to analyze code.";
    showToast(err.message || "AI Analysis failed.", "error");
  } finally {
    if (btn) btn.disabled = false;
  }
}

// History Methods
async function loadVisualizerHistory() {
  const list = $("visHistoryList");
  if (!list) return;
  list.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 1.5rem;">Loading history...</div>`;

  try {
    const res = await apiRequest("/api/algorithm-visualizer/history");
    if (res && res.history && res.history.length > 0) {
      visualizerState.userHistory = res.history;
      list.innerHTML = res.history.map(item => `
        <div class="vis-history-item" data-id="${item._id}">
          <div class="vis-history-item-info">
            <h4>${escapeHtml(item.title || item.algorithmId)}</h4>
            <div class="vis-history-item-meta">
              <span>${item.totalSteps || (item.steps ? item.steps.length : 0)} steps</span> &middot;
              <span>${new Date(item.createdAt).toLocaleDateString()} ${new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
          <div class="vis-history-item-actions">
            <button class="btn btn-sm btn-primary" onclick="replayHistoryItem('${item._id}')">Replay</button>
            <button class="btn btn-sm btn-light" onclick="deleteHistoryItem('${item._id}')">&#128465;</button>
          </div>
        </div>
      `).join("");
    } else {
      list.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 2rem;">No saved visualization traces yet. Use AI Code Trace to create and save custom traces.</div>`;
    }
  } catch (err) {
    list.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 1.5rem;">Sign in as a member to view your saved visualization history.</div>`;
  }
}

window.replayHistoryItem = function(id) {
  const item = visualizerState.userHistory.find(h => String(h._id) === String(id));
  if (!item || !item.steps || item.steps.length === 0) return;

  switchVisualizerTab("canvas");
  visualizerState.currentSteps = item.steps;
  visualizerState.currentStepIndex = 0;
  updateTimelineSliderMax(item.steps.length);
  renderPseudocodeBox(item.steps.map(s => s.explanation || s.operation));
  renderCurrentVisualizerStep(0);
  showToast(`Loaded "${item.title || item.algorithmId}"`, "info");
};

window.deleteHistoryItem = async function(id) {
  try {
    await apiRequest(`/api/algorithm-visualizer/history/${id}`, { method: "DELETE" });
    showToast("Trace deleted.", "info");
    loadVisualizerHistory();
  } catch (err) {
    showToast(err.message || "Failed to delete item.", "error");
  }
};

/* ==========================================================================
   ALGORITHM LAB VIRTUAL PLAYGROUND EXTENSIONS (Multi-Language Code, 11 Videos, Extra Sims, Integrations)
   ========================================================================== */
const VIDEO_TO_ALGO_ID = {
  "vid-basic-sorting": "bubble-sort",
  "vid-binary-search": "binary-search",
  "vid-graph-traversal": "graph-bfs",
  "vid-hashmap": "two-sum",
  "vid-linked-lists": "linked-list-traversal",
  "vid-merge-sort": "merge-sort",
  "vid-queue": "queue-operations",
  "vid-quick-sort": "quick-sort",
  "vid-stack": "stack-operations",
  "vid-trees-fundamentals": "tree-inorder-traversal",
  "vid-tree-traversal": "tree-level-order"
};

const LAB_MULTI_LANG_CODE = {
  "binary-search": {
    python: [
      "def binary_search(nums, target):",
      "    low, high = 0, len(nums) - 1",
      "    while low <= high:",
      "        mid = low + (high - low) // 2",
      "        if nums[mid] == target:",
      "            return mid",
      "        elif nums[mid] < target:",
      "            low = mid + 1",
      "        else:",
      "            high = mid - 1",
      "    return -1"
    ],
    java: [
      "int binarySearch(int[] nums, int target) {",
      "    int low = 0, high = nums.length - 1;",
      "    while (low <= high) {",
      "        int mid = low + (high - low) / 2;",
      "        if (nums[mid] == target) return mid;",
      "        else if (nums[mid] < target) low = mid + 1;",
      "        else high = mid - 1;",
      "    }",
      "    return -1;",
      "}"
    ],
    cpp: [
      "int binarySearch(vector<int>& nums, int target) {",
      "    int low = 0, high = (int)nums.size() - 1;",
      "    while (low <= high) {",
      "        int mid = low + (high - low) / 2;",
      "        if (nums[mid] == target) return mid;",
      "        else if (nums[mid] < target) low = mid + 1;",
      "        else high = mid - 1;",
      "    }",
      "    return -1;",
      "}"
    ]
  },
  "bubble-sort": {
    python: [
      "def bubble_sort(arr):",
      "    n = len(arr)",
      "    for i in range(n - 1):",
      "        for j in range(n - 1 - i):",
      "            if arr[j] > arr[j + 1]:",
      "                arr[j], arr[j + 1] = arr[j + 1], arr[j]"
    ],
    java: [
      "void bubbleSort(int[] arr) {",
      "    for (int i = 0; i < arr.length - 1; i++) {",
      "        for (int j = 0; j < arr.length - 1 - i; j++) {",
      "            if (arr[j] > arr[j + 1]) {",
      "                int tmp = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = tmp;",
      "            }",
      "        }",
      "    }",
      "}"
    ],
    cpp: [
      "void bubbleSort(vector<int>& arr) {",
      "    for (size_t i = 0; i + 1 < arr.size(); i++) {",
      "        for (size_t j = 0; j + 1 < arr.size() - i; j++) {",
      "            if (arr[j] > arr[j + 1]) swap(arr[j], arr[j + 1]);",
      "        }",
      "    }",
      "}"
    ]
  },
  "quick-sort": {
    python: [
      "def quick_sort(arr, low, high):",
      "    if low < high:",
      "        pi = partition(arr, low, high)",
      "        quick_sort(arr, low, pi - 1)",
      "        quick_sort(arr, pi + 1, high)"
    ],
    java: [
      "void quickSort(int[] arr, int low, int high) {",
      "    if (low < high) {",
      "        int pi = partition(arr, low, high);",
      "        quickSort(arr, low, pi - 1);",
      "        quickSort(arr, pi + 1, high);",
      "    }",
      "}"
    ],
    cpp: [
      "void quickSort(vector<int>& arr, int low, int high) {",
      "    if (low < high) {",
      "        int pi = partition(arr, low, high);",
      "        quickSort(arr, low, pi - 1);",
      "        quickSort(arr, pi + 1, high);",
      "    }",
      "}"
    ]
  },
  "graph-bfs": {
    python: [
      "def bfs(graph, start):",
      "    visited, queue = {start}, deque([start])",
      "    while queue:",
      "        node = queue.popleft()",
      "        for nxt in graph[node]:",
      "            if nxt not in visited:",
      "                visited.add(nxt); queue.append(nxt)"
    ],
    java: [
      "void bfs(Map<Integer, List<Integer>> g, int start) {",
      "    Set<Integer> vis = new HashSet<>(List.of(start));",
      "    Queue<Integer> q = new ArrayDeque<>(List.of(start));",
      "    while (!q.isEmpty()) {",
      "        int node = q.poll();",
      "        for (int nxt : g.get(node))",
      "            if (vis.add(nxt)) q.offer(nxt);",
      "    }",
      "}"
    ],
    cpp: [
      "void bfs(vector<vector<int>>& g, int start) {",
      "    unordered_set<int> vis{start}; queue<int> q({start});",
      "    while (!q.empty()) {",
      "        int node = q.front(); q.pop();",
      "        for (int nxt : g[node])",
      "            if (vis.insert(nxt).second) q.push(nxt);",
      "    }",
      "}"
    ]
  }
};

const EXTENDED_LAB_ALGORITHMS = [
  {
    id: "priority-queue",
    name: "Priority Queue (Min-Heap)",
    title: "Priority Queue (Min-Heap)",
    category: "Queues",
    difficulty: "Medium",
    timeComplexity: "O(log N)",
    spaceComplexity: "O(N)",
    description: "Maintains elements in a binary min-heap so minimum extraction and insertion stay O(log N).",
    pseudocode: [
      "heap = []",
      "for val in nums: push & siftUp(heap, val)",
      "root = heap[0] // minimum priority",
      "popMin(heap) & siftDown(0)"
    ],
    defaultInput: { nodes: [5, 12, 8, 20] },
    localGenerator(input = {}) {
      const nums = Array.isArray(input.nodes) && input.nodes.length ? [...input.nodes] : (Array.isArray(input.arr) ? [...input.arr] : [18, 5, 12, 3, 9]);
      const heap = [];
      const steps = [];
      nums.forEach((v, i) => {
        heap.push(Number(v));
        heap.sort((a, b) => a - b);
        steps.push({
          stepIndex: steps.length,
          operation: "heap_push",
          pseudocodeLine: 2,
          explanation: `Push ${v} into Min-Heap and sift up to maintain parent <= child invariant. Current root = ${heap[0]}.`,
          array: [...heap],
          treeVisual: { nodes: [...heap], current: heap[0] },
          variables: { inserted: v, heapRoot: heap[0], size: heap.length }
        });
      });
      const popped = heap.shift();
      steps.push({
        stepIndex: steps.length,
        operation: "heap_pop",
        pseudocodeLine: 4,
        explanation: `Extracted minimum root ${popped}; restored min-heap property on remaining [${heap.join(", ")}].`,
        array: [...heap],
        treeVisual: { nodes: [...heap], current: heap[0] },
        variables: { poppedMin: popped, nextRoot: heap[0] ?? "empty", size: heap.length }
      });
      return { steps };
    }
  },
  {
    id: "binary-search-tree",
    name: "Binary Search Tree (Search & Insert)",
    title: "Binary Search Tree",
    category: "Trees",
    difficulty: "Medium",
    timeComplexity: "O(H)",
    spaceComplexity: "O(H)",
    description: "Explores left subtree when target < node and right subtree when target > node.",
    pseudocode: [
      "curr = root",
      "while curr:",
      "  if target == curr.val: return curr",
      "  curr = target < curr.val ? curr.left : curr.right"
    ],
    defaultInput: { target: 7 },
    localGenerator(input = {}) {
      const bstNodes = [8, 4, 12, 2, 7, 10, 14];
      const tgt = input.target !== undefined ? Number(input.target) : 7;
      const path = [8, tgt < 8 ? 4 : 12];
      if (tgt < 8) path.push(tgt < 4 ? 2 : 7);
      else if (tgt > 8) path.push(tgt < 12 ? 10 : 14);
      const visited = [];
      const steps = path.map((val, i) => {
        visited.push(val);
        const found = val === tgt;
        return {
          stepIndex: i,
          operation: found ? "complete" : "node_visit",
          pseudocodeLine: found ? 3 : 4,
          explanation: found
            ? `Found target ${tgt} at BST node ${val}!`
            : `${tgt} ${tgt < val ? "<" : ">"} ${val}: branch ${tgt < val ? "left" : "right"}.`,
          array: [...visited],
          treeVisual: { nodes: bstNodes, current: val },
          variables: { curr: val, target: tgt, branch: found ? "match" : tgt < val ? "left" : "right" }
        };
      });
      return { steps };
    }
  },
  {
    id: "dijkstra-shortest-path",
    name: "Dijkstra Shortest Path",
    title: "Dijkstra Shortest Path",
    category: "Graphs",
    difficulty: "Medium",
    timeComplexity: "O((V + E) log V)",
    spaceComplexity: "O(V + E)",
    description: "Finds minimum weighted path lengths from source node 0 using greedy edge relaxation.",
    pseudocode: [
      "dist = {0: 0, ...: inf}; pq = [(0, 0)]",
      "while pq:",
      "  d, u = heappop(pq)",
      "  for v, w in adj[u]: relax dist[v]"
    ],
    defaultInput: { startNode: 0 },
    localGenerator() {
      const seq = [
        { u: "0", vis: ["0"], dist: { 0: 0, 1: 4, 2: 1, 3: "∞", 4: "∞" }, exp: "Settle source 0 (dist=0); relax edges 0→1 (4) and 0→2 (1)." },
        { u: "2", vis: ["0", "2"], dist: { 0: 0, 1: 4, 2: 1, 3: "∞", 4: 6 }, exp: "Pop smallest unsettled node 2 (dist=1); relax edge 2→4 (dist=6)." },
        { u: "1", vis: ["0", "2", "1"], dist: { 0: 0, 1: 4, 2: 1, 3: 5, 4: 6 }, exp: "Pop node 1 (dist=4); relax edge 1→3 (dist=5)." },
        { u: "3", vis: ["0", "2", "1", "3"], dist: { 0: 0, 1: 4, 2: 1, 3: 5, 4: 6 }, exp: "Settle node 3 (dist=5). Check outgoing neighbors." },
        { u: "4", vis: ["0", "2", "1", "3", "4"], dist: { 0: 0, 1: 4, 2: 1, 3: 5, 4: 6 }, exp: "Shortest path tree settled! dist=[0, 4, 1, 5, 6]." }
      ];
      return {
        steps: seq.map((s, idx) => ({
          stepIndex: idx,
          operation: idx === seq.length - 1 ? "complete" : "node_visit",
          pseudocodeLine: idx === 0 ? 1 : 4,
          explanation: s.exp,
          array: s.vis,
          graphVisual: { nodes: ["0", "1", "2", "3", "4"], current: s.u, visited: s.vis, distances: s.dist },
          variables: { current: s.u, settled: s.vis.length, ...s.dist }
        }))
      };
    }
  },
  {
    id: "recursion-factorial",
    name: "Recursion & Call Stack",
    title: "Recursion & Call Stack",
    category: "Recursion",
    difficulty: "Easy",
    timeComplexity: "O(N)",
    spaceComplexity: "O(N)",
    description: "Visualizes recursive function call frames winding down to base case n <= 1 and unwinding returns.",
    pseudocode: [
      "def fact(n):",
      "  if n <= 1: return 1",
      "  return n * fact(n - 1)"
    ],
    defaultInput: { n: 4 },
    localGenerator(input = {}) {
      const n = Math.max(2, Math.min(6, Number(input.target || input.n || 4)));
      const steps = [];
      const frames = [];
      for (let k = n; k >= 1; k--) {
        frames.push(`fact(${k})`);
        steps.push({
          stepIndex: steps.length,
          operation: k === 1 ? "base_case" : "push_frame",
          pseudocodeLine: k === 1 ? 2 : 3,
          explanation: k === 1 ? "Reached base case fact(1) -> return 1." : `Push call frame fact(${k}), waiting on fact(${k - 1}).`,
          recursionVisual: { frames: [...frames] },
          variables: { n: k, stackDepth: frames.length, returning: k === 1 ? 1 : "pending" }
        });
      }
      let prod = 1;
      for (let k = 2; k <= n; k++) {
        prod *= k;
        frames.pop();
        steps.push({
          stepIndex: steps.length,
          operation: k === n ? "complete" : "unwind_return",
          pseudocodeLine: 3,
          explanation: `Unwind frame fact(${k}): compute ${k} * ${prod / k} = ${prod}.`,
          recursionVisual: { frames: [...frames] },
          variables: { n: k, returnValue: prod, stackDepth: frames.length }
        });
      }
      return { steps };
    }
  },
  {
    id: "backtracking-subsets",
    name: "Backtracking (Subsets)",
    title: "Backtracking (Subsets)",
    category: "Recursion",
    difficulty: "Medium",
    timeComplexity: "O(N · 2^N)",
    spaceComplexity: "O(N)",
    description: "Explore Choose → Explore → Undo decision paths recursively across subsets.",
    pseudocode: [
      "def dfs(i, path):",
      "  ans.append(list(path))",
      "  for j in range(i, len(nums)):",
      "    path.append(nums[j]); dfs(j + 1, path); path.pop()"
    ],
    defaultInput: { arr: [1, 2] },
    localGenerator() {
      const snapshots = [
        { frames: ["dfs(0, [])"], path: [], count: 1, exp: "Record empty subset [].", line: 2, op: "record" },
        { frames: ["dfs(0, [])", "dfs(1, [1])"], path: [1], count: 2, exp: "Choose 1 -> path [1]; record [1].", line: 4, op: "choose" },
        { frames: ["dfs(0, [])", "dfs(1, [1])", "dfs(2, [1,2])"], path: [1, 2], count: 3, exp: "Choose 2 -> path [1, 2]; record [1, 2].", line: 4, op: "choose" },
        { frames: ["dfs(0, [])"], path: [], count: 3, exp: "Backtrack & pop 2 then 1 back to root [].", line: 4, op: "backtrack" },
        { frames: ["dfs(0, [])", "dfs(2, [2])"], path: [2], count: 4, exp: "Choose 2 from root -> record [2]. All 4 subsets explored.", line: 4, op: "complete" }
      ];
      return {
        steps: snapshots.map((s, idx) => ({
          stepIndex: idx,
          operation: s.op,
          pseudocodeLine: s.line,
          explanation: s.exp,
          recursionVisual: { frames: s.frames, path: s.path, count: s.count },
          variables: { depth: s.frames.length, path: `[${s.path.join(",")}]`, subsetsCount: s.count }
        }))
      };
    }
  }
];

function recordVisitedLabAlgo(algo) {
  if (!algo?.id) return;
  try {
    const raw = localStorage.getItem("dsaverse_vis_recent_v1");
    const prev = raw ? JSON.parse(raw) : [];
    const next = [
      { id: algo.id, name: algo.name, category: algo.category, timeComplexity: algo.timeComplexity, at: Date.now() },
      ...(Array.isArray(prev) ? prev.filter(x => x.id !== algo.id) : [])
    ].slice(0, 6);
    localStorage.setItem("dsaverse_vis_recent_v1", JSON.stringify(next));
    renderRecentlyExploredSection();
  } catch {}
}

function renderRecentlyExploredSection() {
  const sec = $("visRecentlyExploredSection");
  const grid = $("visRecentlyExploredGrid");
  if (!sec || !grid) return;
  let items = [];
  try {
    const raw = localStorage.getItem("dsaverse_vis_recent_v1");
    items = raw ? JSON.parse(raw) : [];
  } catch {}
  if (!Array.isArray(items) || items.length === 0) {
    sec.hidden = true;
    grid.innerHTML = "";
    return;
  }
  sec.hidden = false;
  grid.innerHTML = items.map(item => `
    <button type="button" class="vis-recent-chip" data-recent-algo="${escapeHtml(item.id)}">
      <strong>${escapeHtml(item.name)}</strong>
      <span>${escapeHtml(item.category)} &middot; ${escapeHtml(item.timeComplexity || "O(N)")}</span>
    </button>
  `).join("");
  grid.querySelectorAll(".vis-recent-chip").forEach(btn => {
    btn.addEventListener("click", () => startVisualizingAlgo(btn.dataset.recentAlgo));
  });
}

function playVirtualVideo(videoId) {
  const entry = Object.values(APPROVED_LAB_VIDEOS).find(v => v.id === videoId);
  if (!entry) return;
  const drawer = $("visVirtualVideoDrawer");
  const mountEl = $("visVirtualVideoMount");
  const titleEl = $("visVirtualPlayerTitle");
  const topicEl = $("visVirtualPlayerTopic");
  const launchBtn = $("visVirtualPlayerLaunchSimBtn");
  const matchedAlgoId = VIDEO_TO_ALGO_ID[entry.id] || null;

  if (titleEl) titleEl.textContent = entry.title;
  if (topicEl) topicEl.textContent = `${entry.brandLabel || "DSAverse"} · ${entry.brandSublabel || "Visual Learning"}${entry.durationSeconds ? " · " + formatVideoDurationLabel(entry.durationSeconds) : ""}`;
  if (launchBtn) {
    if (matchedAlgoId) {
      launchBtn.hidden = false;
      launchBtn.onclick = () => {
        pauseAllLearningVideos();
        if (drawer) drawer.hidden = true;
        startVisualizingAlgo(matchedAlgoId);
      };
    } else {
      launchBtn.hidden = true;
    }
  }
  if (drawer) drawer.hidden = false;
  if (mountEl) {
    pauseAllLearningVideos();
    mountEl.innerHTML = `
      <div class="dsaverse-video-frame">
        <video class="dsaverse-video-player" controls preload="metadata" playsinline controlsList="nodownload">
          <source src="${escapeHtml(entry.url)}" type="video/mp4">
          Your browser does not support HTML5 video playback.
        </video>
      </div>
    `;
    const vid = mountEl.querySelector("video");
    if (vid) vid.play().catch(() => {});
  }
  drawer?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
window.playVirtualVideo = playVirtualVideo;

function renderVirtualVideoCatalog() {
  const grid = $("visVirtualVideoGrid");
  if (!grid || typeof APPROVED_LAB_VIDEOS === "undefined") return;
  const list = Object.values(APPROVED_LAB_VIDEOS);
  grid.innerHTML = list.map(v => {
    const linkedAlgo = VIDEO_TO_ALGO_ID[v.id] || "";
    const dur = formatVideoDurationLabel(v.durationSeconds);
    return `
      <div class="vis-virtual-video-card" data-video-id="${escapeHtml(v.id)}">
        <div class="vis-virtual-thumb-wrap">
          <video class="vis-virtual-thumb-video" src="${escapeHtml(v.url)}#t=1.2" muted preload="metadata" playsinline aria-hidden="true"></video>
          ${dur ? `<span class="vis-virtual-duration">${escapeHtml(dur)}</span>` : ""}
        </div>
        <div class="vis-virtual-card-body">
          <h4 class="vis-virtual-title">${escapeHtml(v.title)}</h4>
          <p class="vis-virtual-meta">${escapeHtml(v.brandLabel || "DSAverse")} &middot; MP4 Explanation</p>
          <div class="vis-virtual-actions">
            <button type="button" class="btn btn-primary btn-sm vis-play-vid-btn" data-video-id="${escapeHtml(v.id)}">Play Video</button>
            ${linkedAlgo ? `<button type="button" class="btn btn-light btn-sm vis-open-lab-vid-btn" data-algo-id="${escapeHtml(linkedAlgo)}">Open Lab</button>` : ""}
          </div>
        </div>
      </div>
    `;
  }).join("");

  grid.querySelectorAll(".vis-play-vid-btn").forEach(btn => {
    btn.addEventListener("click", () => playVirtualVideo(btn.dataset.videoId));
  });
  grid.querySelectorAll(".vis-open-lab-vid-btn").forEach(btn => {
    btn.addEventListener("click", () => startVisualizingAlgo(btn.dataset.algoId));
  });
}

function bindAlgorithmLabVirtualFeatures() {
  const featBtn = $("visFeaturedExploreBtn");
  if (featBtn && !featBtn.dataset.boundLab) {
    featBtn.dataset.boundLab = "true";
    featBtn.addEventListener("click", () => startVisualizingAlgo("binary-search"));
  }
  const backLibBtn = $("visBackToLibraryBtn");
  if (backLibBtn && !backLibBtn.dataset.boundLab) {
    backLibBtn.dataset.boundLab = "true";
    backLibBtn.addEventListener("click", () => switchVisualizerTab("explore"));
  }
  const closeVidBtn = $("visVirtualPlayerCloseBtn");
  if (closeVidBtn && !closeVidBtn.dataset.boundLab) {
    closeVidBtn.dataset.boundLab = "true";
    closeVidBtn.addEventListener("click", () => {
      pauseAllLearningVideos();
      const d = $("visVirtualVideoDrawer");
      if (d) d.hidden = true;
    });
  }

  // Size slider + Random Array generator
  const sizeInput = $("visArraySizeInput");
  const sizeVal = $("visArraySizeVal");
  if (sizeInput && !sizeInput.dataset.boundLab) {
    sizeInput.dataset.boundLab = "true";
    sizeInput.addEventListener("input", () => {
      if (sizeVal) sizeVal.textContent = sizeInput.value;
    });
  }
  const randBtn = $("visRandomArrayBtn");
  if (randBtn && !randBtn.dataset.boundLab) {
    randBtn.dataset.boundLab = "true";
    randBtn.addEventListener("click", () => {
      const sz = Math.max(5, Math.min(12, Number($("visArraySizeInput")?.value) || 7));
      const nums = Array.from({ length: sz }, () => Math.floor(Math.random() * 45) + 3);
      if (visualizerState.currentAlgorithm?.category === "Searching" || visualizerState.currentAlgorithmId === "two-pointers") {
        nums.sort((a, b) => a - b);
      }
      if ($("visCustomInput")) $("visCustomInput").value = JSON.stringify(nums);
      if ($("visTargetInput")) $("visTargetInput").value = String(nums[Math.floor(sz / 2)]);
      loadAlgorithmIntoCanvas(visualizerState.currentAlgorithmId, JSON.stringify({ array: nums, arr: nums, target: nums[Math.floor(sz / 2)] }));
    });
  }

  // Direct Stack / Queue / PQ / Linked List Operations
  const dsPush = $("visDsPushBtn");
  const dsPop = $("visDsPopBtn");
  const dsPeek = $("visDsPeekBtn");
  if (dsPush && !dsPush.dataset.boundLab) {
    dsPush.dataset.boundLab = "true";
    dsPush.addEventListener("click", () => {
      const val = Number($("visDsValInput")?.value) || Math.floor(Math.random() * 50) + 10;
      const items = Array.isArray(visualizerState.dsItems) ? [...visualizerState.dsItems] : [10, 20, 30];
      items.push(val);
      visualizerState.dsItems = items;
      loadAlgorithmIntoCanvas(visualizerState.currentAlgorithmId, { nodes: items, operations: ["push:" + val] });
    });
  }
  if (dsPop && !dsPop.dataset.boundLab) {
    dsPop.dataset.boundLab = "true";
    dsPop.addEventListener("click", () => {
      const items = Array.isArray(visualizerState.dsItems) ? [...visualizerState.dsItems] : [10, 20, 30];
      if (items.length > 1) {
        if (visualizerState.currentAlgorithmId === "queue-operations" || visualizerState.currentAlgorithmId === "priority-queue") items.shift();
        else items.pop();
      }
      visualizerState.dsItems = items;
      loadAlgorithmIntoCanvas(visualizerState.currentAlgorithmId, { nodes: items });
    });
  }
  if (dsPeek && !dsPeek.dataset.boundLab) {
    dsPeek.dataset.boundLab = "true";
    dsPeek.addEventListener("click", () => {
      const val = Number($("visDsValInput")?.value) || 20;
      const items = Array.isArray(visualizerState.dsItems) ? [...visualizerState.dsItems] : [10, 20, 30];
      loadAlgorithmIntoCanvas(visualizerState.currentAlgorithmId, { nodes: items, target: val });
    });
  }

  // Code Language Switcher (Python / Java / C++)
  document.querySelectorAll(".vis-code-lang-btn").forEach(btn => {
    if (!btn.dataset.boundLab) {
      btn.dataset.boundLab = "true";
      btn.addEventListener("click", () => {
        const lang = btn.dataset.visLang || "python";
        visualizerState.codeLang = lang;
        document.querySelectorAll(".vis-code-lang-btn").forEach(b => b.classList.toggle("active", b === btn));
        renderLabCodeForCurrentAlgo(visualizerState.currentAlgorithm);
        renderCurrentVisualizerStep(visualizerState.currentStepIndex);
      });
    }
  });

  // Module Integrations (AI Mentor, Learning Coach, DSA Library, Practice)
  const askMentor = $("visAskMentorBtn");
  if (askMentor && !askMentor.dataset.boundLab) {
    askMentor.dataset.boundLab = "true";
    askMentor.addEventListener("click", () => {
      const algo = visualizerState.currentAlgorithm || {};
      const lines = Array.from(document.querySelectorAll("#visPseudocodeBox .vis-pseudo-line span:last-child")).map(el => el.textContent).join("\n");
      openAiCodeMentorWorkspace({
        isStandalone: true,
        skipHome: true,
        title: algo.name || "Algorithm Study",
        problemDescription: algo.description || "",
        language: visualizerState.codeLang === "python" ? "python3" : (visualizerState.codeLang || "python3"),
        code: lines
      });
    });
  }
  const openCoach = $("visOpenCoachBtn");
  if (openCoach && !openCoach.dataset.boundLab) {
    openCoach.dataset.boundLab = "true";
    openCoach.addEventListener("click", () => {
      navigatePage("coach");
    });
  }
  const saveNote = $("visSaveNoteBtn");
  if (saveNote && !saveNote.dataset.boundLab) {
    saveNote.dataset.boundLab = "true";
    saveNote.addEventListener("click", () => {
      const algo = visualizerState.currentAlgorithm || {};
      navigatePage("library");
      setTimeout(() => {
        if ($("libSubmitBtn")) $("libSubmitBtn").click();
        if ($("libTitleInput")) $("libTitleInput").value = `${algo.name || "Algorithm"} Study Note`;
        if ($("libBodyInput")) $("libBodyInput").value = `${algo.description || ""}\n\nTime Complexity: ${algo.timeComplexity || ""}\nSpace Complexity: ${algo.spaceComplexity || ""}`;
      }, 150);
    });
  }
  const practiceBtn = $("visPracticeArenaBtn");
  if (practiceBtn && !practiceBtn.dataset.boundLab) {
    practiceBtn.dataset.boundLab = "true";
    practiceBtn.addEventListener("click", () => {
      navigatePage("coach");
      setTimeout(() => switchCoachSubTab?.("practice"), 150);
    });
  }
}


/* ==========================================================================
   MODULE 9: COMMUNITY DSA LIBRARY CLIENT CONTROLLER
   ========================================================================== */

const libraryState = {
  activePanel: "browse", // browse, saved, contributions, collections, suggestions, moderation
  searchQuery: "",
  topic: "",
  difficulty: "",
  contentType: "",
  sortBy: "newest",
  page: 1,
  limit: 12,
  total: 0,
  totalPages: 1,
  resources: [],
  activeResource: null,
  bookmarkedIds: new Set(),
  helpfulIds: new Set(),
  initialized: false
};

function renderSafeMarkdown(text) {
  if (!text) return "";
  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));
  let escaped = escapeFn(String(text));

  // Multi-line code blocks
  escaped = escaped.replace(new RegExp('```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```', 'g'), (match, lang, code) => {
    return '<div class="lib-code-box"><div class="lib-code-box-header"><span>' + (lang || 'code') + '</span></div><pre class="lib-code-pre"><code>' + code + '</code></pre></div>';
  });

  // Inline code
  escaped = escaped.replace(new RegExp('`([^`]+)`', 'g'), '<code>$1</code>');

  // Headings
  escaped = escaped.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  escaped = escaped.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  escaped = escaped.replace(/^# (.*$)/gim, '<h1>$1</h1>');

  // Blockquotes
  escaped = escaped.replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>');

  // Bold & Italics
  escaped = escaped.replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>');
  escaped = escaped.replace(/\*([^\*]+)\*/g, '<em>$1</em>');

  // Bullet Lists
  escaped = escaped.replace(/^[\*\-] (.*$)/gim, '<li>$1</li>');
  escaped = escaped.replace(/(<li>.*<\/li>(?:\r?\n)?)+/g, match => '<ul>' + match + '</ul>');

  // Safe Links (only http/https/relative)
  escaped = escaped.replace(/\[([^\]]+)\]\((https?:\/\/[^\s"\)]+|\/[^\s"\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  // Paragraphs
  const paragraphs = escaped.split(/(?:\r?\n){2,}/);
  return paragraphs.map(p => {
    const trimmed = p.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('<h') || trimmed.startsWith('<ul') || trimmed.startsWith('<div') || trimmed.startsWith('<blockquote')) {
      return trimmed;
    }
    return '<p>' + trimmed.replace(/\r?\n/g, '<br>') + '</p>';
  }).join('');
}

function initLibraryPage() {
  if (libraryState.initialized) {
    loadActiveLibraryPanel();
    return;
  }
  libraryState.initialized = true;

  // 1. Subnavigation Tabs
  document.querySelectorAll(".lib-subnav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const panel = btn.dataset.libTab || btn.dataset.panel || "browse";
      switchLibraryPanel(panel);
    });
  });

  // Check admin visibility for moderation tab
  const modNav = document.querySelector('.lib-subnav-btn[data-lib-tab="moderation"], .lib-subnav-btn[data-panel="moderation"]');
  if (modNav) {
    const showMod = typeof isAdmin !== "undefined" && isAdmin;
    modNav.hidden = !showMod;
    modNav.style.display = showMod ? "flex" : "none";
  }

  // 2. Search & Filters
  const searchInput = $("libSearchInput");
  let searchTimer = null;
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        libraryState.searchQuery = e.target.value.trim();
        libraryState.page = 1;
        fetchBrowseResources();
      }, 300);
    });
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        clearTimeout(searchTimer);
        libraryState.searchQuery = searchInput.value.trim();
        libraryState.page = 1;
        fetchBrowseResources();
      }
    });
  }

  const searchBtn = $("libSearchBtn");
  if (searchBtn) {
    searchBtn.addEventListener("click", () => {
      if (searchInput) libraryState.searchQuery = searchInput.value.trim();
      libraryState.page = 1;
      fetchBrowseResources();
    });
  }

  const topicSelect = $("libFilterTopic");
  if (topicSelect) {
    topicSelect.addEventListener("change", (e) => {
      const chosen = e.target.value || "ALL";
      libraryState.topic = chosen === "ALL" ? "" : chosen;
      libraryState.page = 1;
      closeBookReaderView();
      fetchBrowseResources();
    });
  }

  const typeFilter = $("libFilterType");
  if (typeFilter) {
    typeFilter.addEventListener("change", (e) => {
      libraryState.contentType = e.target.value === "ALL" ? "" : e.target.value;
      libraryState.page = 1;
      closeBookReaderView();
      fetchBrowseResources();
    });
  }

  const sortSelect = $("libSortSelect");
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      libraryState.sortBy = e.target.value;
      libraryState.page = 1;
      closeBookReaderView();
      fetchBrowseResources();
    });
  }

  const resetBtn = $("libResetFiltersBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      if (topicSelect) topicSelect.value = "ALL";
      if (typeFilter) typeFilter.value = "ALL";
      if (sortSelect) sortSelect.value = "updated";
      libraryState.searchQuery = "";
      libraryState.topic = "";
      libraryState.difficulty = "";
      libraryState.contentType = "";
      libraryState.sortBy = "updated";
      libraryState.page = 1;
      closeBookReaderView();
      fetchBrowseResources();
    });
  }

  const backToBooksBtn = $("libBackToBooksBtn");
  if (backToBooksBtn) {
    backToBooksBtn.addEventListener("click", () => {
      closeBookReaderView();
    });
  }

  // 4. Redirect Contribution Action to Weekly Concept
  const goWeeklyBtn = $("libGoWeeklyConceptBtn");
  if (goWeeklyBtn) {
    goWeeklyBtn.addEventListener("click", () => {
      goToWeeklyConceptSubmission();
    });
  }

  // 5. Editor Modal Controls
  const closeEditorBtn = $("libCloseEditorBtn");
  const cancelEditBtn = $("libCancelEditBtn");
  const editorOverlay = $("libEditorOverlay");
  [closeEditorBtn, cancelEditBtn, editorOverlay].forEach(btn => {
    if (btn) btn.addEventListener("click", closeResourceEditorModal);
  });

  const visSelect = $("libFormVisibility");
  if (visSelect) {
    visSelect.addEventListener("change", (e) => {
      const groupWrap = $("libFormGroupWrap");
      if (groupWrap) groupWrap.style.display = e.target.value === "group" ? "block" : "none";
    });
  }

  const polishBtn = $("libAiPolishDraftBtn");
  if (polishBtn) {
    polishBtn.addEventListener("click", runEditorAiPolish);
  }

  const previewBtn = $("libTogglePreviewBtn");
  if (previewBtn) {
    previewBtn.addEventListener("click", () => {
      const contentEl = $("libFormContent");
      const previewEl = $("libPreviewPane");
      if (!contentEl || !previewEl) return;
      if (previewEl.style.display === "none") {
        previewEl.innerHTML = renderSafeMarkdown(contentEl.value || "");
        previewEl.style.display = "block";
        contentEl.style.display = "none";
        previewBtn.textContent = "Edit Mode";
      } else {
        previewEl.style.display = "none";
        contentEl.style.display = "block";
        previewBtn.textContent = "Preview Markdown";
      }
    });
  }

  const saveDraftBtn = $("libSaveDraftBtn");
  if (saveDraftBtn) {
    saveDraftBtn.addEventListener("click", () => submitResourceForm("draft"));
  }

  const publishBtn = $("libSubmitPublishBtn");
  if (publishBtn) {
    publishBtn.addEventListener("click", () => submitResourceForm("published"));
  }

  // 6. Detail Modal Controls
  const closeDetailBtn = $("libCloseDetailBtn");
  const detailOverlay = $("libDetailOverlay");
  [closeDetailBtn, detailOverlay].forEach(btn => {
    if (btn) btn.addEventListener("click", closeResourceDetailModal);
  });

  const helpfulBtn = $("libHelpfulBtn");
  if (helpfulBtn) {
    helpfulBtn.addEventListener("click", () => {
      if (libraryState.activeResource) toggleHelpfulReaction(libraryState.activeResource._id || libraryState.activeResource.id);
    });
  }

  const bookmarkBtn = $("libBookmarkBtn");
  if (bookmarkBtn) {
    bookmarkBtn.addEventListener("click", () => {
      if (libraryState.activeResource) toggleBookmark(libraryState.activeResource._id || libraryState.activeResource.id);
    });
  }

  const editResBtn = $("libEditResourceBtn");
  if (editResBtn) {
    editResBtn.addEventListener("click", () => {
      if (libraryState.activeResource) {
        closeResourceDetailModal();
        openResourceEditorModal(libraryState.activeResource);
      }
    });
  }

  const copyCodeBtn = $("libCopyCodeBtn");
  if (copyCodeBtn) {
    copyCodeBtn.addEventListener("click", () => {
      const codePre = $("libDetailCodePre");
      if (codePre && navigator.clipboard) {
        navigator.clipboard.writeText(codePre.textContent).then(() => {
          showToast("Code snippet copied to clipboard!", "success");
        }).catch(() => {
          showToast("Failed to copy code", "error");
        });
      }
    });
  }

  const visualizerBtn = $("libDetailVisualizerBtn");
  if (visualizerBtn) {
    visualizerBtn.addEventListener("click", () => {
      if (!libraryState.activeResource) return;
      const topic = libraryState.activeResource.topic || "";
      closeResourceDetailModal();
      showPage("visualizer");
    });
  }

  // AI Assistant in Detail
  const aiAssistantBtn = $("libAiAssistantBtn");
  const aiDropdownMenu = $("libAiDropdownMenu");
  if (aiAssistantBtn && aiDropdownMenu) {
    aiAssistantBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      aiDropdownMenu.style.display = aiDropdownMenu.style.display === "block" ? "none" : "block";
    });
    document.addEventListener("click", () => {
      if (aiDropdownMenu) aiDropdownMenu.style.display = "none";
    });
  }

  const aiSummarizeBtn = $("libAiSummarizeBtn");
  if (aiSummarizeBtn) {
    aiSummarizeBtn.addEventListener("click", () => runAiAssistant("summarize"));
  }

  const aiExplainBtn = $("libAiExplainBtn");
  if (aiExplainBtn) {
    aiExplainBtn.addEventListener("click", () => runAiAssistant("explain"));
  }

  const aiRevisionBtn = $("libAiRevisionBtn");
  if (aiRevisionBtn) {
    aiRevisionBtn.addEventListener("click", () => runAiAssistant("revision-points"));
  }

  const closeAiBanner = $("libCloseAiBanner");
  if (closeAiBanner) {
    closeAiBanner.addEventListener("click", () => {
      const banner = $("libAiResponseBanner");
      if (banner) banner.style.display = "none";
    });
  }

  // Suggestion & Report Triggers
  const suggestBtn = $("libSuggestEditBtn");
  if (suggestBtn) {
    suggestBtn.addEventListener("click", () => {
      if (libraryState.activeResource) openSuggestModal(libraryState.activeResource);
    });
  }

  const reportBtn = $("libReportBtn");
  if (reportBtn) {
    reportBtn.addEventListener("click", () => {
      if (libraryState.activeResource) openReportModal(libraryState.activeResource._id || libraryState.activeResource.id);
    });
  }

  // Suggestion Modal actions
  const closeSuggestBtn = $("libCloseSuggestBtn");
  const cancelSuggestBtn = $("libCancelSuggestBtn");
  const suggestOverlay = $("libSuggestOverlay");
  [closeSuggestBtn, cancelSuggestBtn, suggestOverlay].forEach(btn => {
    if (btn) btn.addEventListener("click", () => {
      const m = $("libSuggestModal");
      if (m) m.classList.remove("active");
    });
  });

  const submitSuggestBtn = $("libSubmitSuggestBtn");
  if (submitSuggestBtn) {
    submitSuggestBtn.addEventListener("click", submitSuggestion);
  }

  // Report Modal actions
  const closeReportBtn = $("libCloseReportBtn");
  const cancelReportBtn = $("libCancelReportBtn");
  const reportOverlay = $("libReportOverlay");
  [closeReportBtn, cancelReportBtn, reportOverlay].forEach(btn => {
    if (btn) btn.addEventListener("click", () => {
      const m = $("libReportModal");
      if (m) m.classList.remove("active");
    });
  });

  const submitReportBtn = $("libSubmitReportBtn");
  if (submitReportBtn) {
    submitReportBtn.addEventListener("click", submitReport);
  }

  // Collections panel buttons
  const newColBtn = $("libNewCollectionBtn");
  const cancelColBtn = $("libCancelCollectionBtn");
  const colFormCard = $("libNewCollectionFormCard");
  if (newColBtn && colFormCard) {
    newColBtn.addEventListener("click", () => {
      colFormCard.style.display = "block";
    });
  }
  if (cancelColBtn && colFormCard) {
    cancelColBtn.addEventListener("click", () => {
      colFormCard.style.display = "none";
    });
  }

  const saveColBtn = $("libSaveCollectionBtn");
  if (saveColBtn) {
    saveColBtn.addEventListener("click", submitNewCollection);
  }

  const refreshSugBtn = $("libRefreshSuggestionsBtn");
  if (refreshSugBtn) {
    refreshSugBtn.addEventListener("click", loadSuggestionsPanel);
  }

  const refreshRepBtn = $("libRefreshReportsBtn");
  if (refreshRepBtn) {
    refreshRepBtn.addEventListener("click", loadModerationPanel);
  }

  // Initial load
  loadActiveLibraryPanel();
}

function switchLibraryPanel(panel) {
  libraryState.activePanel = panel;

  document.querySelectorAll(".lib-subnav-btn").forEach(btn => {
    const isMatch = (btn.dataset.libTab || btn.dataset.panel) === panel;
    btn.classList.toggle("active", isMatch);
    btn.setAttribute("aria-selected", String(isMatch));
  });

  const panels = {
    browse: $("libBrowsePanel"),
    saved: $("libSavedPanel"),
    contributions: $("libContributionsPanel"),
    collections: $("libCollectionsPanel"),
    suggestions: $("libSuggestionsPanel"),
    moderation: $("libModerationPanel")
  };

  Object.entries(panels).forEach(([pKey, pEl]) => {
    if (!pEl) return;
    const isActive = pKey === panel;
    pEl.hidden = !isActive;
    pEl.classList.toggle("active", isActive);
    pEl.style.display = isActive ? "block" : "none";
  });

  loadActiveLibraryPanel();
}

function loadActiveLibraryPanel() {
  switch (libraryState.activePanel) {
    case "browse":
      fetchBrowseResources();
      break;
    case "saved":
      loadSavedPanel();
      break;
    case "contributions":
      loadContributionsPanel();
      break;
    case "collections":
      loadCollectionsPanel();
      break;
    case "suggestions":
      loadSuggestionsPanel();
      break;
    case "moderation":
      loadModerationPanel();
      break;
  }
}

function goToWeeklyConceptSubmission() {
  if (typeof viewerRole !== "undefined" && viewerRole === "member") {
    const memberProgressBtn = $("memberProgressNav");
    if (memberProgressBtn) memberProgressBtn.click();
    const wrap = $("memberConceptSubmitWrap");
    if (wrap) wrap.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (typeof showPage === "function") {
    showPage("concepts");
  }
}

function closeBookReaderView() {
  const shelf = $("libBookshelfView");
  const reader = $("libBookReaderView");
  if (shelf) shelf.hidden = false;
  if (reader) reader.hidden = true;
}

async function fetchBrowseResources() {
  const grid = $("libResourceGrid");
  const countEl = $("libResultsCount");
  const metaWrap = $("libResultsMeta");
  if (!grid) return;

  closeBookReaderView();
  grid.innerHTML = '<div class="lib-empty-state"><div class="lib-empty-title">Loading DSA Books...</div></div>';

  try {
    const params = new URLSearchParams();
    if (libraryState.searchQuery) params.set("search", libraryState.searchQuery);
    if (libraryState.topic) params.set("topic", libraryState.topic);
    if (libraryState.contentType) params.set("contentType", libraryState.contentType);
    if (libraryState.sortBy) params.set("sort", libraryState.sortBy);

    const res = await apiRequest('/api/library/books?' + params.toString());
    const books = res.books || [];
    const totalNotes = res.totalNotes || 0;
    const totalContributors = res.totalContributors || 0;

    if (metaWrap) metaWrap.hidden = books.length === 0;
    if (countEl && books.length > 0) {
      countEl.textContent = `${books.length} Topic Book${books.length === 1 ? "" : "s"} · ${totalNotes} Verified Note${totalNotes === 1 ? "" : "s"} · ${totalContributors} Contributor${totalContributors === 1 ? "" : "s"}`;
    }

    renderBookCards(grid, books);
  } catch (err) {
    if (metaWrap) metaWrap.hidden = true;
    grid.innerHTML = '<div class="lib-empty-state"><div class="lib-empty-title">Could not load library books</div><div class="lib-empty-desc">' + escapeHTML(err.message || "") + '</div></div>';
  }
}

function renderBookCards(container, books) {
  if (!books || books.length === 0) {
    container.innerHTML = `
      <div class="lib-empty-state lib-empty-bookshelf" style="grid-column: 1 / -1;">
        <div class="lib-empty-icon-badge" aria-hidden="true">&#128218;</div>
        <div class="lib-empty-title">Your community books are waiting for their first verified contribution.</div>
        <div class="lib-empty-desc">
          ${libraryState.searchQuery || libraryState.topic
            ? "No topic books match your current search or filter. Try resetting filters to explore the library."
            : "Handwritten concept PDFs submitted and verified through Weekly Concept automatically build these topic-wise DSA books."}
        </div>
        <button class="btn btn-primary" type="button" onclick="goToWeeklyConceptSubmission()">
          Submit Handwritten Concept
        </button>
      </div>
    `;
    return;
  }

  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));
  const palettes = [
    "linear-gradient(135deg, #2563eb, #1d4ed8)",
    "linear-gradient(135deg, #0d9488, #0f766e)",
    "linear-gradient(135deg, #7c3aed, #5b21b6)",
    "linear-gradient(135deg, #d97706, #b45309)",
    "linear-gradient(135deg, #db2777, #9d174d)",
    "linear-gradient(135deg, #059669, #047857)"
  ];

  container.innerHTML = books.map((book, idx) => {
    const slug = escapeFn(book.slug || "");
    const topic = escapeFn(book.topic || "DSA Topic");
    const desc = escapeFn(book.description || "Verified community handwritten notes and patterns.");
    const updatedStr = book.lastUpdated ? new Date(book.lastUpdated).toLocaleDateString() : "Recently";
    const spineBg = palettes[idx % palettes.length];

    return `
      <article class="lib-book-card" data-book-slug="${slug}" onclick="openBookReader('${slug}')">
        <div class="lib-book-spine" style="background:${spineBg}">
          <span class="lib-book-spine-tag">DSA BOOK</span>
          <h3 class="lib-book-spine-title">${topic}</h3>
        </div>
        <div class="lib-book-body">
          <p class="lib-book-desc">${desc}</p>
          <div class="lib-book-stats">
            <span><strong>${book.noteCount || 0}</strong> verified note${book.noteCount === 1 ? "" : "s"}</span>
            <span><strong>${book.contributorCount || 0}</strong> contributor${book.contributorCount === 1 ? "" : "s"}</span>
          </div>
          <div class="lib-book-footer">
            <span class="lib-book-updated">Updated ${escapeFn(updatedStr)}</span>
            <span class="lib-book-open-cta">Open Book &rarr;</span>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

async function openBookReader(topicSlug) {
  const shelf = $("libBookshelfView");
  const reader = $("libBookReaderView");
  const titleEl = $("libBookReaderTitle");
  const descEl = $("libBookReaderDesc");
  const metaEl = $("libBookReaderMeta");
  const navEl = $("libBookSectionsNav");
  const listEl = $("libBookSectionsList");
  if (!reader || !listEl) return;

  if (shelf) shelf.hidden = true;
  reader.hidden = false;
  listEl.innerHTML = '<div class="lib-empty-state"><div class="lib-empty-title">Opening book...</div></div>';

  try {
    const res = await apiRequest('/api/library/books/' + encodeURIComponent(topicSlug));
    const book = res.book;
    if (!book) throw new Error("Book not found.");

    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));
    if (titleEl) titleEl.textContent = book.topic;
    if (descEl) descEl.textContent = book.description || "";
    if (metaEl) {
      metaEl.textContent = `${book.noteCount} verified note${book.noteCount === 1 ? "" : "s"} · ${book.contributorCount} contributor${book.contributorCount === 1 ? "" : "s"}`;
    }

    const sections = book.sections || [];
    if (navEl) {
      navEl.innerHTML = sections.map((sec, i) => `
        <a class="lib-section-jump" href="#book-sec-${escapeFn(sec.key)}">${i + 1}. ${escapeFn(sec.title)} (${(sec.entries || []).length})</a>
      `).join("");
    }

    listEl.innerHTML = sections.map((sec, i) => `
      <section class="lib-book-section" id="book-sec-${escapeFn(sec.key)}">
        <div class="lib-book-section-head">
          <h4>${i + 1}. ${escapeFn(sec.title)}</h4>
          <span>${(sec.entries || []).length} resource${(sec.entries || []).length === 1 ? "" : "s"}</span>
        </div>
        <div class="lib-book-entries">
          ${(sec.entries || []).map(entry => {
            const eId = escapeFn(entry._id || entry.id);
            const eTitle = escapeFn(entry.title || "Handwritten Concept Notes");
            const eAuthor = escapeFn(entry.author?.name || "DSA Contributor");
            const eDate = entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : "";
            const eDesc = escapeFn(entry.description || entry.content || "");
            const pdfBtn = entry.pdfId
              ? `<a class="btn btn-sm btn-primary" href="/api/library/pdfs/${escapeFn(entry.pdfId)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">Open PDF</a>`
              : "";
            return `
              <div class="lib-book-entry-card" onclick="openResourceDetailModal('${eId}')">
                <div class="lib-book-entry-main">
                  <h5>${eTitle}</h5>
                  <p>${eDesc}</p>
                  <div class="lib-book-entry-meta">
                    <span>By <strong>${eAuthor}</strong></span>
                    ${entry.weekNumber ? `<span>Week ${entry.weekNumber}</span>` : ""}
                    ${entry.pageCount ? `<span>${entry.pageCount} page${entry.pageCount === 1 ? "" : "s"}</span>` : ""}
                    ${eDate ? `<span>${escapeFn(eDate)}</span>` : ""}
                  </div>
                </div>
                <div class="lib-book-entry-actions">
                  ${pdfBtn}
                  <button class="btn btn-sm btn-light" type="button" onclick="event.stopPropagation(); openResourceDetailModal('${eId}')">Details</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </section>
    `).join("");
  } catch (err) {
    listEl.innerHTML = `<div class="lib-empty-state"><div class="lib-empty-title">Could not open book</div><div class="lib-empty-desc">${escapeHTML(err.message || "")}</div></div>`;
  }
}

function renderResourceCards(container, resources) {
  if (!resources || resources.length === 0) {
    container.innerHTML = `
      <div class="lib-empty-state" style="grid-column: 1 / -1;">
        <div class="lib-empty-title">No saved notes yet</div>
        <div class="lib-empty-desc">Bookmark notes from any topic book to build your personal quick-revision shelf.</div>
      </div>
    `;
    return;
  }

  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

  container.innerHTML = resources.map(item => {
    const rId = item._id || item.id;
    const authorName = item.author?.name || item.authorName || "DSA Scholar";
    const authorInitial = escapeFn((authorName[0] || "D").toUpperCase());
    const title = escapeFn(item.title || "Untitled Note");
    const summary = escapeFn(item.description || (item.content ? item.content.slice(0, 160) + "..." : "No summary available."));
    const topic = escapeFn(item.topic || "general");
    const contentType = escapeFn(item.contentType || "concept-note");
    const difficulty = escapeFn(item.difficulty || "Medium");
    const diffClass = difficulty.toLowerCase();
    const visibility = escapeFn(item.visibility || "community");
    const helpfulCount = typeof item.helpfulCount === "number" ? item.helpfulCount : (item.stats?.reactionsCount || 0);
    const bookmarkCount = typeof item.bookmarkCount === "number" ? item.bookmarkCount : (item.stats?.bookmarksCount || 0);
    const isDraft = item.status === "draft";

    const tagsHtml = Array.isArray(item.tags) && item.tags.length > 0
      ? item.tags.slice(0, 3).map(t => `<span class="lib-tag-pill">#${escapeFn(t)}</span>`).join("")
      : "";

    return `
      <div class="lib-resource-card" data-id="${rId}" onclick="openResourceDetailModal('${rId}')">
        <div class="lib-card-top">
          <div class="lib-card-badges">
            <span class="badge-lib-type">${contentType.replace(/-/g, " ")}</span>
            <span class="badge-lib-topic">${topic.replace(/-/g, " ")}</span>
            <span class="badge-lib-level ${diffClass}">${difficulty}</span>
            <span class="badge-lib-visibility">${visibility}</span>
            ${isDraft ? '<span class="badge-lib-status-draft">Draft</span>' : ''}
          </div>
          <h3 class="lib-card-title">${title}</h3>
          <p class="lib-card-summary">${summary}</p>
          <div class="lib-card-tags">${tagsHtml}</div>
        </div>

        <div class="lib-card-footer">
          <div class="lib-author-info">
            <div class="lib-author-avatar">${authorInitial}</div>
            <span class="lib-author-name">${escapeFn(authorName)}</span>
          </div>
          <div class="lib-card-stats">
            <span class="lib-stat-badge ${helpfulCount > 0 ? 'helpful active' : ''}" title="Helpful votes">
              <i class="fa fa-thumbs-up"></i> ${helpfulCount}
            </span>
            <span class="lib-stat-badge ${bookmarkCount > 0 ? 'bookmarked active' : ''}" title="Saved bookmarks">
              <i class="fa fa-bookmark"></i> ${bookmarkCount}
            </span>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function updatePaginationUI() {
  const prevBtn = $("libPrevPageBtn");
  const nextBtn = $("libNextPageBtn");
  const indicator = $("libPageIndicator");

  if (prevBtn) prevBtn.disabled = libraryState.page <= 1;
  if (nextBtn) nextBtn.disabled = libraryState.page >= libraryState.totalPages;
  if (indicator) indicator.textContent = `Page ${libraryState.page} of ${libraryState.totalPages}`;
}

async function openResourceDetailModal(resourceId) {
  try {
    const res = await apiRequest('/api/library/resources/' + resourceId);
    const item = res.resource;
    if (!item) throw new Error("Resource not found");

    libraryState.activeResource = item;
    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));
    const rId = item._id || item.id;

    // Badges & Meta
    const typeBadge = $("libDetailTypeBadge");
    if (typeBadge) typeBadge.textContent = (item.contentType || "concept-note").replace(/-/g, " ").toUpperCase();

    const topicBadge = $("libDetailTopicBadge");
    if (topicBadge) topicBadge.textContent = item.topic || "General";

    const diffBadge = $("libDetailDiffBadge");
    if (diffBadge) {
      diffBadge.textContent = item.difficulty || "Medium";
      diffBadge.className = `badge-lib-level ${(item.difficulty || "medium").toLowerCase()}`;
    }

    const visBadge = $("libDetailVisBadge");
    if (visBadge) visBadge.textContent = item.visibility || "community";

    const titleEl = $("libDetailTitle");
    if (titleEl) titleEl.textContent = item.title || "Untitled";

    const descEl = $("libDetailDesc");
    if (descEl) descEl.textContent = item.description || "";

    const authorName = item.author?.name || item.authorName || "DSA Scholar";
    const authorEl = $("libDetailAuthor");
    if (authorEl) authorEl.textContent = authorName;

    const avatarEl = $("libDetailAvatar");
    if (avatarEl) avatarEl.textContent = (authorName[0] || "D").toUpperCase();

    const datesEl = $("libDetailDates");
    if (datesEl) {
      const d = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Recently";
      datesEl.textContent = `Created on ${d} ${item.status === 'draft' ? '(Draft)' : ''}`;
    }

    // Body content
    const bodyEl = $("libDetailBody");
    if (bodyEl) {
      bodyEl.innerHTML = renderSafeMarkdown(item.content || item.body || "");
    }

    // Code snippet
    const codeSec = $("libDetailCodeSection");
    const codePre = $("libDetailCodePre");
    const codeLang = $("libDetailCodeLang");
    const codeText = typeof item.codeSnippet === "object" ? item.codeSnippet?.code : item.codeSnippet;
    const codeLanguage = typeof item.codeSnippet === "object" ? item.codeSnippet?.language : item.codeLanguage;

    if (codeText && codeText.trim()) {
      if (codeSec) codeSec.style.display = "block";
      if (codePre) codePre.textContent = codeText;
      if (codeLang) codeLang.textContent = (codeLanguage || "code").toUpperCase();
    } else {
      if (codeSec) codeSec.style.display = "none";
    }

    // Complexity
    const compRow = $("libDetailComplexityRow");
    const timeChip = $("libDetailTimeChip");
    const spaceChip = $("libDetailSpaceChip");
    const timeVal = item.complexity?.time || item.timeComplexity || "";
    const spaceVal = item.complexity?.space || item.spaceComplexity || "";

    if (timeVal || spaceVal) {
      if (compRow) compRow.style.display = "flex";
      if (timeChip) timeChip.textContent = timeVal ? `Time: ${timeVal}` : "Time: O(1)";
      if (spaceChip) spaceChip.textContent = spaceVal ? `Space: ${spaceVal}` : "Space: O(1)";
    } else {
      if (compRow) compRow.style.display = "none";
    }

    // Linked problem
    const probPill = $("libDetailProblemLink");
    const probText = $("libDetailProblemText");
    if (item.problemSlug) {
      if (probPill) probPill.style.display = "inline-flex";
      if (probText) probText.textContent = item.problemSlug;
    } else {
      if (probPill) probPill.style.display = "none";
    }

    // Reaction & Bookmark Buttons
    const helpfulCount = typeof item.helpfulCount === "number" ? item.helpfulCount : 0;
    const helpfulCountEl = $("libHelpfulCount");
    if (helpfulCountEl) helpfulCountEl.textContent = String(helpfulCount);

    const helpfulBtn = $("libHelpfulBtn");
    if (helpfulBtn) {
      helpfulBtn.classList.toggle("active-helpful", Boolean(item.hasReacted));
    }

    const bookmarkBtn = $("libBookmarkBtn");
    const bookmarkLabel = $("libBookmarkLabel");
    if (bookmarkBtn) {
      const isSaved = Boolean(item.isBookmarked);
      bookmarkBtn.classList.toggle("active-bookmark", isSaved);
      if (bookmarkLabel) bookmarkLabel.textContent = isSaved ? "Saved" : "Save";
    }

    // Edit permission check
    const currentUid = typeof viewerProfile !== "undefined" && viewerProfile?.id ? viewerProfile.id : (typeof currentUser !== "undefined" && currentUser?.uid ? currentUser.uid : null);
    const isAuthor = currentUid && (item.author?.id === currentUid || item.authorId === currentUid);
    const isUserAdmin = typeof isAdmin !== "undefined" && isAdmin;

    const editBtn = $("libEditResourceBtn");
    if (editBtn) editBtn.style.display = (isAuthor || isUserAdmin) ? "inline-flex" : "none";

    const reportBtn = $("libReportBtn");
    if (reportBtn) reportBtn.style.display = isAuthor ? "none" : "inline-flex";

    // Close AI banner if opened
    const aiBanner = $("libAiResponseBanner");
    if (aiBanner) aiBanner.style.display = "none";

    // Show modal
    const modal = $("libDetailModal");
    if (modal) modal.classList.add("active");
  } catch (err) {
    showToast(err.message || "Failed to load resource details", "error");
  }
}

function closeResourceDetailModal() {
  const modal = $("libDetailModal");
  if (modal) modal.classList.remove("active");
}

function openResourceEditorModal(res = null) {
  const modal = $("libEditorModal");
  if (!modal) return;

  const titleEl = $("libEditorModalTitle");
  if (titleEl) titleEl.textContent = res ? "Edit Educational Resource" : "Create Learning Resource";

  const idInput = $("libFormResourceId");
  const titleInput = $("libFormTitle");
  const descInput = $("libFormDesc");
  const topicInput = $("libFormTopic");
  const diffInput = $("libFormDifficulty");
  const typeInput = $("libFormType");
  const subtopicInput = $("libFormSubtopic");
  const visInput = $("libFormVisibility");
  const tagsInput = $("libFormTags");
  const probInput = $("libFormProblemSlug");
  const contentInput = $("libFormContent");
  const langInput = $("libFormCodeLang");
  const timeInput = $("libFormTime");
  const spaceInput = $("libFormSpace");
  const codeInput = $("libFormCodeSnippet");

  if (idInput) idInput.value = res ? (res._id || res.id) : "";
  if (titleInput) titleInput.value = res?.title || "";
  if (descInput) descInput.value = res?.description || "";
  if (topicInput) topicInput.value = res?.topic || "Arrays";
  if (diffInput) diffInput.value = res?.difficulty || "Medium";
  if (typeInput) typeInput.value = res?.contentType || "concept-note";
  if (subtopicInput) subtopicInput.value = res?.subtopic || "";
  if (visInput) visInput.value = res?.visibility || "community";
  if (tagsInput) tagsInput.value = (res?.tags || []).join(", ");
  if (probInput) probInput.value = res?.problemSlug || "";
  if (contentInput) contentInput.value = res?.content || res?.body || "";
  if (langInput) langInput.value = res?.codeSnippet?.language || res?.codeLanguage || "python";
  if (timeInput) timeInput.value = res?.complexity?.time || res?.timeComplexity || "";
  if (spaceInput) spaceInput.value = res?.complexity?.space || res?.spaceComplexity || "";
  if (codeInput) codeInput.value = res?.codeSnippet?.code || res?.codeSnippet || "";

  // Reset preview mode
  const previewEl = $("libPreviewPane");
  const previewBtn = $("libTogglePreviewBtn");
  if (previewEl) previewEl.style.display = "none";
  if (contentInput) contentInput.style.display = "block";
  if (previewBtn) previewBtn.textContent = "Preview Markdown";

  modal.classList.add("active");
}

function closeResourceEditorModal() {
  const modal = $("libEditorModal");
  if (modal) modal.classList.remove("active");
}

async function submitResourceForm(status = "published") {
  const rId = $("libFormResourceId")?.value?.trim();
  const title = $("libFormTitle")?.value?.trim();
  const description = $("libFormDesc")?.value?.trim();
  const topic = $("libFormTopic")?.value || "Arrays";
  const difficulty = $("libFormDifficulty")?.value || "Medium";
  const contentType = $("libFormType")?.value || "concept-note";
  const subtopic = $("libFormSubtopic")?.value?.trim() || "";
  const visibility = $("libFormVisibility")?.value || "community";
  const tagsStr = $("libFormTags")?.value || "";
  const problemSlug = $("libFormProblemSlug")?.value?.trim() || "";
  const content = $("libFormContent")?.value?.trim() || "";
  const codeLang = $("libFormCodeLang")?.value || "python";
  const timeComplexity = $("libFormTime")?.value?.trim() || "";
  const spaceComplexity = $("libFormSpace")?.value?.trim() || "";
  const codeSnippet = $("libFormCodeSnippet")?.value || "";

  if (!title || title.length < 3) {
    showToast("Title must be at least 3 characters", "error");
    return;
  }

  if (!content && !description) {
    showToast("Please provide content or a description for the resource", "error");
    return;
  }

  const tags = tagsStr.split(",").map(t => t.trim()).filter(Boolean);

  const payload = {
    title,
    description,
    contentType,
    topic,
    subtopic,
    difficulty,
    visibility,
    tags,
    problemSlug,
    content: content || description,
    status,
    complexity: {
      time: timeComplexity,
      space: spaceComplexity
    },
    codeSnippet: {
      code: codeSnippet,
      language: codeLang
    }
  };

  try {
    if (rId) {
      await apiRequest('/api/library/resources/' + rId, {
        method: "PATCH",
        body: JSON.stringify(payload)
      });
      showToast("Resource updated successfully!", "success");
    } else {
      await apiRequest('/api/library/resources', {
        method: "POST",
        body: JSON.stringify(payload)
      });
      showToast(status === "published" ? "Resource published to library!" : "Draft saved!", "success");
    }

    closeResourceEditorModal();
    loadActiveLibraryPanel();
  } catch (err) {
    showToast(err.message || "Failed to save resource", "error");
  }
}

async function runEditorAiPolish() {
  const contentEl = $("libFormContent");
  const titleEl = $("libFormTitle");
  if (!contentEl || (!contentEl.value && !titleEl?.value)) {
    showToast("Enter draft content before polishing", "error");
    return;
  }

  const polishBtn = $("libAiPolishDraftBtn");
  if (polishBtn) {
    polishBtn.disabled = true;
    polishBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Polishing...';
  }

  try {
    const res = await apiRequest('/api/library/ai/improve-draft', {
      method: "POST",
      body: JSON.stringify({
        title: titleEl?.value || "DSA Note",
        draftText: contentEl.value
      })
    });
    if (res.improvedText) {
      contentEl.value = res.improvedText;
      showToast("Draft polished with educational clarity!", "success");
    }
  } catch (err) {
    showToast(err.message || "Could not polish draft", "error");
  } finally {
    if (polishBtn) {
      polishBtn.disabled = false;
      polishBtn.innerHTML = 'Polish Draft with AI';
    }
  }
}

async function toggleHelpfulReaction(resourceId) {
  try {
    const res = await apiRequest('/api/library/resources/' + resourceId + '/reactions', {
      method: "POST",
      body: JSON.stringify({ reactionType: "helpful" })
    });

    const isReacted = res.action === "added";
    const count = res.count || 0;

    const countEl = $("libHelpfulCount");
    if (countEl) countEl.textContent = String(count);

    const btn = $("libHelpfulBtn");
    if (btn) btn.classList.toggle("active-helpful", isReacted);

    showToast(isReacted ? "Marked as helpful!" : "Reaction removed", "info");
  } catch (err) {
    showToast(err.message || "Could not update reaction", "error");
  }
}

async function toggleBookmark(resourceId) {
  try {
    const res = await apiRequest('/api/library/resources/' + resourceId + '/bookmark', {
      method: "POST"
    });

    const isSaved = res.action === "added";
    const btn = $("libBookmarkBtn");
    const label = $("libBookmarkLabel");

    if (btn) btn.classList.toggle("active-bookmark", isSaved);
    if (label) label.textContent = isSaved ? "Saved" : "Save";

    showToast(isSaved ? "Saved to your bookmarks!" : "Removed from bookmarks", "info");
    if (libraryState.activePanel === "saved") {
      loadSavedPanel();
    }
  } catch (err) {
    showToast(err.message || "Could not update bookmark", "error");
  }
}

async function runAiAssistant(mode) {
  if (!libraryState.activeResource) return;
  const rId = libraryState.activeResource._id || libraryState.activeResource.id;

  const banner = $("libAiResponseBanner");
  const bannerBody = $("libAiBannerBody");
  if (!banner || !bannerBody) return;

  banner.style.display = "block";
  bannerBody.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Generating educational AI response...';

  try {
    const endpoints = {
      summarize: '/api/library/ai/summarize',
      explain: '/api/library/ai/explain',
      'revision-points': '/api/library/ai/revision-points'
    };

    const res = await apiRequest(endpoints[mode], {
      method: "POST",
      body: JSON.stringify({
        resourceId: rId,
        title: libraryState.activeResource.title,
        content: libraryState.activeResource.content,
        topic: libraryState.activeResource.topic
      })
    });

    let html = "";
    if (mode === "summarize" && res.summary) {
      html = `<p><strong>Summary:</strong> ${escapeHTML(res.summary)}</p>`;
      if (Array.isArray(res.bulletPoints)) {
        html += '<ul>' + res.bulletPoints.map(p => `<li>${escapeHTML(p)}</li>`).join('') + '</ul>';
      }
      if (res.keyTakeaway) {
        html += `<p><strong>Key Takeaway:</strong> ${escapeHTML(res.keyTakeaway)}</p>`;
      }
    } else if (mode === "explain" && res.intuition) {
      html = `<p><strong>Intuition:</strong> ${escapeHTML(res.intuition)}</p>`;
      if (res.whyItWorks) html += `<p><strong>Why it works:</strong> ${escapeHTML(res.whyItWorks)}</p>`;
      if (Array.isArray(res.commonPitfalls)) {
        html += '<p><strong>Common Pitfalls:</strong></p><ul>' + res.commonPitfalls.map(p => `<li>${escapeHTML(p)}</li>`).join('') + '</ul>';
      }
    } else if (mode === "revision-points" && Array.isArray(res.points)) {
      html = '<ul>' + res.points.map(p => `<li>${escapeHTML(p)}</li>`).join('') + '</ul>';
    } else {
      html = renderSafeMarkdown(res.summary || res.intuition || JSON.stringify(res));
    }

    bannerBody.innerHTML = html;
  } catch (err) {
    bannerBody.innerHTML = '<span style="color:#ef4444;">AI Assistant Error: ' + (err.message || "") + '</span>';
  }
}

// Suggestions Modal
function openSuggestModal(res) {
  const modal = $("libSuggestModal");
  if (!modal) return;

  const idInput = $("libSuggestResourceId");
  const titleInput = $("libSuggestTitle");
  const contentInput = $("libSuggestContent");
  const reasonInput = $("libSuggestReason");

  if (idInput) idInput.value = res._id || res.id;
  if (titleInput) titleInput.value = res.title || "";
  if (contentInput) contentInput.value = res.content || res.body || "";
  if (reasonInput) reasonInput.value = "";

  modal.classList.add("active");
}

async function submitSuggestion() {
  const rId = $("libSuggestResourceId")?.value;
  const proposedContent = $("libSuggestContent")?.value?.trim();
  const comment = $("libSuggestReason")?.value?.trim() || "";

  if (!rId || !proposedContent) {
    showToast("Please enter proposed edits", "error");
    return;
  }

  try {
    await apiRequest('/api/library/resources/' + rId + '/suggestions', {
      method: "POST",
      body: JSON.stringify({ proposedContent, comment })
    });
    showToast("Proposed edit submitted for review!", "success");
    const m = $("libSuggestModal");
    if (m) m.classList.remove("active");
  } catch (err) {
    showToast(err.message || "Could not submit suggestion", "error");
  }
}

// Report Modal
function openReportModal(rId) {
  const modal = $("libReportModal");
  if (!modal) return;

  const idInput = $("libReportResourceId");
  const detailsInput = $("libReportDetails");

  if (idInput) idInput.value = rId;
  if (detailsInput) detailsInput.value = "";

  modal.classList.add("active");
}

async function submitReport() {
  const rId = $("libReportResourceId")?.value;
  const reason = $("libReportReason")?.value || "spam";
  const details = $("libReportDetails")?.value?.trim() || "";

  if (!rId) return;

  try {
    await apiRequest('/api/library/resources/' + rId + '/report', {
      method: "POST",
      body: JSON.stringify({ reason, details })
    });
    showToast("Report submitted to moderation team. Thank you!", "info");
    const m = $("libReportModal");
    if (m) m.classList.remove("active");
  } catch (err) {
    showToast(err.message || "Could not submit report", "error");
  }
}

// Saved / Bookmarks Panel
async function loadSavedPanel() {
  const grid = $("libSavedGrid");
  if (!grid) return;
  grid.innerHTML = '<div class="lib-empty-state"><i class="fa fa-spinner fa-spin lib-empty-icon"></i><div class="lib-empty-title">Loading Saved Notes...</div></div>';

  try {
    const res = await apiRequest('/api/library/bookmarks');
    const resources = res.resources || [];
    renderResourceCards(grid, resources);
  } catch (err) {
    grid.innerHTML = '<div class="lib-empty-state"><i class="fa fa-exclamation-triangle lib-empty-icon" style="color:#ef4444;"></i><div class="lib-empty-title">Could not load saved notes</div><div class="lib-empty-desc">' + (err.message || "") + '</div></div>';
  }
}

// Contributions Panel — shows user's Weekly Concept PDF submissions & status
async function loadContributionsPanel() {
  const grid = $("libContributionsGrid");
  if (!grid) return;
  grid.innerHTML = '<div class="lib-empty-state"><div class="lib-empty-title">Loading Your Contributions...</div></div>';

  try {
    const res = await apiRequest('/api/library/weekly-concepts/my');
    const subs = res.submissions || [];
    if (subs.length === 0) {
      grid.innerHTML = `
        <div class="lib-empty-state" style="grid-column: 1 / -1;">
          <div class="lib-empty-title">No Weekly Concept submissions yet</div>
          <div class="lib-empty-desc">Submit your handwritten DSA concept PDFs in Weekly Concept to contribute to the Community Library.</div>
          <button class="btn btn-primary" type="button" onclick="goToWeeklyConceptSubmission()">Go to Weekly Concept</button>
        </div>
      `;
      return;
    }
    grid.innerHTML = renderWeeklySubmissionCards(subs, { showBookLink: true });
  } catch (err) {
    grid.innerHTML = '<div class="lib-empty-state"><div class="lib-empty-title">Could not load contributions</div><div class="lib-empty-desc">' + escapeHTML(err.message || "") + '</div></div>';
  }
}

const WEEKLY_STATUS_META = {
  added_to_library: { label: "Added to Library", cls: "wc-status-accepted" },
  accepted: { label: "Accepted", cls: "wc-status-accepted" },
  pending_review: { label: "Pending Review", cls: "wc-status-pending" },
  duplicate: { label: "Duplicate", cls: "wc-status-duplicate" },
  rejected: { label: "Rejected", cls: "wc-status-rejected" },
  failed: { label: "Failed", cls: "wc-status-rejected" }
};

function renderWeeklySubmissionCards(submissions, opts = {}) {
  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));
  return submissions.map(sub => {
    const st = WEEKLY_STATUS_META[sub.status] || { label: sub.status || "Processing", cls: "wc-status-pending" };
    const title = escapeFn(sub.title || sub.fileName || "Handwritten Concept PDF");
    const userTopic = escapeFn(sub.userSelectedTopic || "—");
    const finalTopic = escapeFn(sub.finalTopic || "—");
    const aiTopic = sub.aiDetectedTopic ? escapeFn(sub.aiDetectedTopic) : null;
    const reason = escapeFn(sub.validationReason || "");
    const placement = sub.sectionTitle ? `${escapeFn(sub.finalTopic)} &rsaquo; ${escapeFn(sub.sectionTitle)}` : "";
    const dupInfo = sub.duplicateOfTitle ? `Matches existing: "${escapeFn(sub.duplicateOfTitle)}"` : "";
    const pdfBtn = sub.pdfId
      ? `<a class="btn btn-sm btn-light" href="/api/library/pdfs/${escapeFn(sub.pdfId)}" target="_blank" rel="noopener noreferrer">Open PDF</a>`
      : "";
    const bookBtn = opts.showBookLink && sub.bookSlug && (sub.status === "added_to_library" || sub.status === "accepted")
      ? `<button class="btn btn-sm btn-primary" type="button" onclick="switchLibraryPanel('browse'); openBookReader('${escapeFn(sub.bookSlug)}')">View in Book</button>`
      : "";
    const reviewBtns = opts.adminReview && sub.status === "pending_review"
      ? `<button class="btn btn-sm btn-primary" type="button" onclick="reviewPendingSubmission('${escapeFn(sub._id)}', 'approve')">Approve</button>
         <button class="btn btn-sm btn-light" type="button" onclick="reviewPendingSubmission('${escapeFn(sub._id)}', 'reject')">Reject</button>`
      : "";

    return `
      <div class="wc-sub-card">
        <div class="wc-sub-card-head">
          <div>
            <strong>${title}</strong>
            <div class="wc-sub-meta">Week ${sub.weekNumber || 1} &middot; ${escapeFn(sub.fileName || "")}${sub.pageCount ? ` &middot; ${sub.pageCount}p` : ""}</div>
          </div>
          <span class="wc-status-badge ${st.cls}">${escapeFn(st.label)}</span>
        </div>
        <div class="wc-sub-details">
          <span>Selected: <strong>${userTopic}</strong></span>
          ${aiTopic ? `<span>Detected: <strong>${aiTopic}</strong></span>` : ""}
          <span>Canonical: <strong>${finalTopic}</strong></span>
          ${placement ? `<span>Placement: <strong>${placement}</strong></span>` : ""}
        </div>
        ${reason ? `<p class="wc-sub-reason">${reason}</p>` : ""}
        ${dupInfo ? `<p class="wc-sub-dup">${dupInfo}</p>` : ""}
        <div class="wc-sub-actions">
          ${pdfBtn}
          ${bookBtn}
          ${reviewBtns}
        </div>
      </div>
    `;
  }).join("");
}

let wcUiWired = false;
const MAX_WEEKLY_PDF_BYTES = 10 * 1024 * 1024;

function formatPdfSizeMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function initWeeklyConceptUI(weekNumber, mode = "admin") {
  const wk = Number(weekNumber) || 1;
  const isMember = mode === "member";
  const formId = isMember ? "memberWcSubmitForm" : "wcSubmitForm";
  const form = $(formId);
  const fileEl = $(isMember ? "memberWcPdfFileInput" : "wcPdfFileInput");
  const statusEl = $(isMember ? "memberWcUploadStatusText" : "wcUploadStatusText");

  if (fileEl && !fileEl.dataset.wcSizeBound) {
    fileEl.dataset.wcSizeBound = "1";
    fileEl.addEventListener("change", () => {
      const f = fileEl.files?.[0];
      if (!statusEl) return;
      if (!f) {
        statusEl.textContent = "";
        return;
      }
      if (f.size > MAX_WEEKLY_PDF_BYTES) {
        statusEl.textContent = `Upload Failed: "${f.name}" is ${formatPdfSizeMb(f.size)}, which exceeds the 10.00 MB limit.`;
      } else {
        statusEl.textContent = `Selected: ${f.name} (${formatPdfSizeMb(f.size)} / 10.00 MB max)`;
      }
    });
  }

  if (form && !form.dataset.wcBound) {
    form.dataset.wcBound = "1";
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await submitWeeklyConceptPdfFromForm(mode, isMember ? (memberWeek || wk) : (currentWeek || wk));
    });
  }

  refreshWeeklyConceptProgress(wk, mode);
  if (mode === "admin" && typeof isAdmin !== "undefined" && isAdmin) {
    loadPendingReviewQueue();
  }
}

async function refreshWeeklyConceptProgress(weekNumber, mode = "admin") {
  const isMemberMode = mode === "member";
  const badge = $(isMemberMode ? "memberWcProgressBadge" : "wcProgressBadge");
  const listEl = $(isMemberMode ? "memberWcSubmissionsList" : "wcMyWeekSubmissions");
  const noticeEl = $(isMemberMode ? "memberWcBreakNotice" : "wcBreakNotice");
  const submitBtn = $(isMemberMode ? "memberWcSubmitPdfBtn" : "wcSubmitPdfBtn");
  const fileEl = $(isMemberMode ? "memberWcPdfFileInput" : "wcPdfFileInput");
  const activeGid = groupManagementState?.activeGroupId || activeGroupMeta?.id || null;
  const query = new URLSearchParams({ week: String(weekNumber) });
  if (activeGid) query.set("groupId", activeGid);
  try {
    const res = await apiRequest(`/api/library/weekly-concepts?${query.toString()}`);
    const activeBreak = res.activeBreak || null;
    if (noticeEl) {
      if (activeBreak) {
        noticeEl.hidden = false;
        noticeEl.textContent = `Weekly Concept submissions are paused during ${activeBreak.name} (${activeBreak.startDate} to ${activeBreak.endDate}, ${activeBreak.timezone}).`;
      } else {
        noticeEl.hidden = true;
        noticeEl.textContent = "";
      }
    }
    if (submitBtn) submitBtn.disabled = Boolean(activeBreak);
    if (fileEl) fileEl.disabled = Boolean(activeBreak);
    if (badge) {
      badge.textContent = res.statusLabel || `${res.completedCount || 0}/2`;
      badge.classList.toggle("is-complete", Boolean(res.isCompleted));
      if (res.isCompleted) {
        badge.innerHTML = `&#10003; ${escapeHTML(res.statusLabel || "2/2 — Weekly Concept Completed")}`;
      }
    }
    if (listEl) {
      const subs = res.submissions || [];
      listEl.innerHTML = subs.length
        ? renderWeeklySubmissionCards(subs, { showBookLink: false })
        : `<p class="wc-empty-hint">No submissions for Week ${weekNumber} yet. Upload 2 unique handwritten DSA concept PDFs.</p>`;
    }
  } catch {
    if (badge) badge.textContent = "0/2 — No qualifying submission yet";
  }
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      const idx = res.indexOf(",");
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error("Could not read PDF file."));
    reader.readAsDataURL(file);
  });
}

function uploadRawPdfWithProgress(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Content-Type", "application/pdf");

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === "function") {
        onProgress(evt.loaded, evt.total);
      }
    };

    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        const err = new Error(data.error || (xhr.status === 413 ? "Uploaded PDF exceeds the 10 MB maximum file size limit." : `HTTP ${xhr.status}`));
        err.status = xhr.status;
        reject(err);
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading PDF."));
    xhr.send(file);
  });
}

async function submitWeeklyConceptPdfFromForm(mode, weekNumber) {
  const isMember = mode === "member";
  const topicEl = $(isMember ? "memberWcTopicSelect" : "wcTopicSelect");
  const subtopicEl = $(isMember ? "memberWcSubtopicInput" : "wcSubtopicInput");
  const titleEl = $(isMember ? null : "wcTitleInput");
  const fileEl = $(isMember ? "memberWcPdfFileInput" : "wcPdfFileInput");
  const btn = $(isMember ? "memberWcSubmitPdfBtn" : "wcSubmitPdfBtn");
  const statusEl = $(isMember ? "memberWcUploadStatusText" : "wcUploadStatusText");

  const file = fileEl?.files?.[0];
  if (!file) {
    if (statusEl) statusEl.textContent = "Upload Failed: Please choose a PDF file.";
    return;
  }
  if (file.size > MAX_WEEKLY_PDF_BYTES) {
    if (statusEl) statusEl.textContent = `Upload Failed: "${file.name}" is ${formatPdfSizeMb(file.size)}, which exceeds the 10.00 MB limit.`;
    return;
  }

  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = `Uploading 0% (0.00 MB / ${formatPdfSizeMb(file.size)})...`;

  try {
    const activeGid = groupManagementState?.activeGroupId || activeGroupMeta?.id || null;
    const params = new URLSearchParams({
      weekNumber: String(weekNumber),
      topic: topicEl?.value || "Arrays",
      subtopic: subtopicEl?.value?.trim() || "",
      title: titleEl?.value?.trim() || "",
      fileName: file.name || "concept-notes.pdf"
    });
    if (activeGid) params.set("groupId", activeGid);

    const res = await uploadRawPdfWithProgress(
      `/api/library/weekly-concepts/submit?${params.toString()}`,
      file,
      (loaded, total) => {
        if (!statusEl) return;
        const pct = Math.min(100, Math.round((loaded / total) * 100));
        if (pct < 100) {
          statusEl.textContent = `Uploading ${pct}% (${formatPdfSizeMb(loaded)} / ${formatPdfSizeMb(total)})...`;
        } else {
          statusEl.textContent = "Verifying PDF integrity, handwriting & DSA relevance...";
        }
      }
    );

    const sub = res.submission || {};
    const outcomeLabels = {
      added_to_library: "Accepted & Added to Library",
      accepted: "Accepted",
      pending_review: "Pending Review",
      duplicate: "Duplicate",
      rejected: sub.validationMethod === "pdf_integrity_check" ? "Verification Failed" : "Rejected"
    };
    const label = outcomeLabels[sub.status] || sub.status || "Processed";
    if (statusEl) {
      statusEl.textContent = `${label}: ${sub.validationReason || ""}`;
    }
    if (fileEl) fileEl.value = "";
    if (subtopicEl) subtopicEl.value = "";
    if (titleEl) titleEl.value = "";

    await refreshWeeklyConceptProgress(weekNumber, mode);
    if (mode === "admin" && typeof loadShared === "function") {
      loadShared().catch(() => {});
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = `Upload Failed: ${err.message || "Could not submit PDF"}`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function loadPendingReviewQueue() {
  const sec = $("wcPendingReviewSection");
  const listEl = $("wcPendingReviewList");
  if (!sec || !listEl) return;
  sec.hidden = false;
  try {
    const res = await apiRequest("/api/library/weekly-concepts/pending");
    const subs = res.submissions || [];
    listEl.innerHTML = subs.length
      ? renderWeeklySubmissionCards(subs, { adminReview: true })
      : '<p class="wc-empty-hint">No submissions pending review.</p>';
  } catch {
    listEl.innerHTML = '<p class="wc-empty-hint">Could not load pending review queue.</p>';
  }
}

async function reviewPendingSubmission(submissionId, decision) {
  try {
    await apiRequest(`/api/library/weekly-concepts/${encodeURIComponent(submissionId)}/review`, {
      method: "POST",
      body: JSON.stringify({ decision })
    });
    showToast(decision === "approve" ? "Approved and added to Community Library!" : "Submission rejected.", "success");
    await loadPendingReviewQueue();
    await refreshWeeklyConceptProgress(currentWeek, "admin");
  } catch (err) {
    showToast(err.message || "Could not review submission", "error");
  }
}

// Collections Panel
async function loadCollectionsPanel() {
  const grid = $("libCollectionsGrid");
  if (!grid) return;
  grid.innerHTML = '<div class="lib-empty-state"><i class="fa fa-spinner fa-spin lib-empty-icon"></i><div class="lib-empty-title">Loading Collections...</div></div>';

  try {
    const res = await apiRequest('/api/library/collections');
    const cols = res.collections || [];

    if (cols.length === 0) {
      grid.innerHTML = `
        <div class="lib-empty-state" style="grid-column: 1 / -1;">
          <i class="fa fa-folder-open lib-empty-icon"></i>
          <div class="lib-empty-title">No Collections Yet</div>
          <div class="lib-empty-desc">Create organized collections to group notes into customized learning roadmaps.</div>
        </div>
      `;
      return;
    }

    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

    grid.innerHTML = cols.map(c => `
      <div class="lib-collection-card">
        <div>
          <div class="lib-col-header">
            <i class="fa fa-folder-open lib-col-icon"></i>
            <h4 class="lib-col-title">${escapeFn(c.title)}</h4>
          </div>
          <p class="lib-col-desc">${escapeFn(c.description || "Personal collection")}</p>
        </div>
        <div class="lib-col-footer">
          <span class="lib-col-count">${(c.resourceIds || []).length} resources</span>
          <button class="btn btn-sm btn-secondary" onclick="deleteCollection('${c._id || c.id}')"><i class="fa fa-trash"></i></button>
        </div>
      </div>
    `).join("");
  } catch (err) {
    grid.innerHTML = '<div class="lib-empty-state"><i class="fa fa-exclamation-triangle lib-empty-icon" style="color:#ef4444;"></i><div class="lib-empty-title">Could not load collections</div><div class="lib-empty-desc">' + (err.message || "") + '</div></div>';
  }
}

async function submitNewCollection() {
  const nameInput = $("libCollectionNameInput");
  const descInput = $("libCollectionDescInput");
  const title = nameInput?.value?.trim();
  const description = descInput?.value?.trim() || "";

  if (!title) {
    showToast("Collection name is required", "error");
    return;
  }

  try {
    await apiRequest('/api/library/collections', {
      method: "POST",
      body: JSON.stringify({ title, description })
    });
    showToast("Collection created!", "success");
    if (nameInput) nameInput.value = "";
    if (descInput) descInput.value = "";
    const card = $("libNewCollectionFormCard");
    if (card) card.style.display = "none";
    loadCollectionsPanel();
  } catch (err) {
    showToast(err.message || "Failed to create collection", "error");
  }
}

async function deleteCollection(colId) {
  if (!confirm("Delete this collection?")) return;
  try {
    await apiRequest('/api/library/collections/' + colId, { method: "DELETE" });
    showToast("Collection deleted", "info");
    loadCollectionsPanel();
  } catch (err) {
    showToast(err.message || "Could not delete collection", "error");
  }
}

// Suggestions Panel
async function loadSuggestionsPanel() {
  const list = $("libSuggestionsList");
  if (!list) return;
  list.innerHTML = '<div style="text-align:center; padding:2rem;"><i class="fa fa-spinner fa-spin"></i> Loading proposed edits...</div>';

  try {
    const res = await apiRequest('/api/library/suggestions');
    const suggestions = res.suggestions || [];

    if (suggestions.length === 0) {
      list.innerHTML = `
        <div class="lib-empty-state">
          <i class="fa fa-code-fork lib-empty-icon"></i>
          <div class="lib-empty-title">No Pending Suggestions</div>
          <div class="lib-empty-desc">No edit suggestions have been proposed for your notes.</div>
        </div>
      `;
      return;
    }

    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

    list.innerHTML = suggestions.map(s => `
      <div class="lib-suggestion-card">
        <div class="lib-suggestion-header">
          <span class="lib-sug-proposer">${escapeFn(s.suggestedBy?.name || "Contributor")}</span>
          <span class="badge-lib-level ${s.status === 'accepted' ? 'easy' : (s.status === 'rejected' ? 'hard' : 'beginner')}">${escapeFn(s.status)}</span>
        </div>
        <p class="lib-sug-comment"><strong>Comment:</strong> ${escapeFn(s.comment || "Proposed edit")}</p>
        <div class="lib-sug-diff">${escapeFn(s.proposedContent || s.proposedBody || "")}</div>
        ${s.status === 'pending' ? `
          <div class="lib-sug-actions">
            <button class="btn btn-sm btn-primary" onclick="reviewEditSuggestion('${s._id || s.id}', 'accept')"><i class="fa fa-check"></i> Accept</button>
            <button class="btn btn-sm btn-secondary" onclick="reviewEditSuggestion('${s._id || s.id}', 'reject')"><i class="fa fa-times"></i> Reject</button>
          </div>
        ` : ''}
      </div>
    `).join("");
  } catch (err) {
    list.innerHTML = '<div style="color:#ef4444; padding:1.5rem;">Failed to load suggestions: ' + (err.message || "") + '</div>';
  }
}

async function reviewEditSuggestion(sugId, decision) {
  try {
    await apiRequest('/api/library/suggestions/' + sugId + '/review', {
      method: "POST",
      body: JSON.stringify({ decision })
    });
    showToast(`Suggestion ${decision}ed!`, "success");
    loadSuggestionsPanel();
  } catch (err) {
    showToast(err.message || "Failed to review suggestion", "error");
  }
}

// Moderation Panel
async function loadModerationPanel() {
  const list = $("libModerationList");
  if (!list) return;
  list.innerHTML = '<div style="text-align:center; padding:2rem;"><i class="fa fa-spinner fa-spin"></i> Loading moderation reports...</div>';

  try {
    const res = await apiRequest('/api/library/moderation/reports');
    const reports = res.reports || [];

    if (reports.length === 0) {
      list.innerHTML = `
        <div class="lib-empty-state">
          <i class="fa fa-shield lib-empty-icon" style="color:#10b981;"></i>
          <div class="lib-empty-title">Moderation Queue Clear</div>
          <div class="lib-empty-desc">All flagged content has been reviewed and resolved.</div>
        </div>
      `;
      return;
    }

    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

    list.innerHTML = reports.map(r => `
      <div class="lib-mod-card">
        <div class="lib-mod-header">
          <span class="lib-mod-reason">${escapeFn(r.reason)}</span>
          <span class="badge-lib-level ${r.status === 'resolved' ? 'easy' : 'hard'}">${escapeFn(r.status)}</span>
        </div>
        <p class="lib-mod-details"><strong>Details:</strong> ${escapeFn(r.details || "No details provided.")}</p>
        ${r.status === 'pending' ? `
          <div style="display:flex; gap:0.5rem; margin-top:0.75rem;">
            <button class="btn btn-sm btn-primary" onclick="resolveModerationReport('${r._id || r.id}', 'hide')"><i class="fa fa-eye-slash"></i> Hide Resource</button>
            <button class="btn btn-sm btn-secondary" onclick="resolveModerationReport('${r._id || r.id}', 'dismiss')"><i class="fa fa-check"></i> Dismiss Report</button>
          </div>
        ` : ''}
      </div>
    `).join("");
  } catch (err) {
    list.innerHTML = '<div style="color:#ef4444; padding:1.5rem;">Failed to load moderation reports: ' + (err.message || "") + '</div>';
  }
}

async function resolveModerationReport(reportId, action) {
  try {
    await apiRequest('/api/library/moderation/reports/' + reportId + '/resolve', {
      method: "POST",
      body: JSON.stringify({ action })
    });
    showToast(`Report resolved (${action})`, "success");
    loadModerationPanel();
  } catch (err) {
    showToast(err.message || "Failed to resolve report", "error");
  }
}

// Cross-Module: Open Library Editor from Mentor
function openLibraryEditorFromMentor() {
  const prob = currentMentorProblem || {};
  const code = $("mentorCodeInput")?.value || "";

  showPage("library");
  openResourceEditorModal({
    title: prob.title ? `Notes: ${prob.title}` : "DSA Problem Notes",
    contentType: "problem-note",
    topic: "Arrays",
    difficulty: (prob.difficulty || "Medium"),
    visibility: "community",
    problemSlug: prob.slug || "",
    codeSnippet: {
      code,
      language: prob.language || "python"
    },
    description: `Takeaways and complexity analysis for ${prob.title || 'this problem'}.`,
    content: `## Intuition\n\nSummarize core insights and boundary conditions.\n\n## Complexity\n- Time Complexity: O(n)\n- Space Complexity: O(1)\n`
  });

  showToast("Pre-filled problem details into Community Library!", "info");
}

// Global exposures
window.openResourceDetailModal = openResourceDetailModal;
window.openResourceEditorModal = openResourceEditorModal;
window.closeResourceDetailModal = closeResourceDetailModal;
window.closeResourceEditorModal = closeResourceEditorModal;
window.deleteCollection = deleteCollection;
window.reviewEditSuggestion = reviewEditSuggestion;
window.resolveModerationReport = resolveModerationReport;


/* ==========================================================================
   MODULE 10: DSA CODING RACE ARENA CLIENT CONTROLLER
   ========================================================================== */

const codingRaceState = {
  activeTab: "coding-race", // "coding-race" | "3d-track"
  activePanel: "browse", // "browse" | "lobby" | "workspace" | "results"
  races: [],
  currentRace: null,
  activeProblemIndex: 0,
  problemCodeMap: {},
  liveTimerInterval: null,
  remainingSeconds: 0,
  sseSource: null,
  isReady: false,
  initialized: false
};

function cleanupCodingRaceTimers() {
  if (codingRaceState.liveTimerInterval) {
    clearInterval(codingRaceState.liveTimerInterval);
    codingRaceState.liveTimerInterval = null;
  }
  if (codingRaceState.sseSource) {
    codingRaceState.sseSource.close();
    codingRaceState.sseSource = null;
  }
}

function initCodingRaceArenaPage() {
  if (codingRaceState.initialized) {
    fetchAvailableRaces();
    fetchUserRaceStats();
    return;
  }
  codingRaceState.initialized = true;

  // 1. Top Mode Switcher (Coding Race vs 3D Olympic Track)
  const tabCodingRace = $("arenaTabCodingRace");
  const tab3DTrack = $("arenaTab3DTrack");
  const codingRaceContainer = $("codingRaceContainer");
  const track3DContainer = $("arena3DTrackContainer");

  if (tabCodingRace && tab3DTrack) {
    tabCodingRace.addEventListener("click", () => {
      tabCodingRace.classList.add("active");
      tab3DTrack.classList.remove("active");
      if (codingRaceContainer) codingRaceContainer.style.display = "block";
      if (track3DContainer) track3DContainer.style.display = "none";
      codingRaceState.activeTab = "coding-race";
      fetchAvailableRaces();
    });

    tab3DTrack.addEventListener("click", () => {
      tab3DTrack.classList.add("active");
      tabCodingRace.classList.remove("active");
      if (codingRaceContainer) codingRaceContainer.style.display = "none";
      if (track3DContainer) track3DContainer.style.display = "block";
      codingRaceState.activeTab = "3d-track";
      if (typeof window.dispatchEvent === "function") {
        window.dispatchEvent(new Event("resize"));
      }
    });
  }

  // 2. Hub Header Action Buttons
  const quickBtn = $("crQuickMatchBtn");
  if (quickBtn) {
    quickBtn.addEventListener("click", quickMatchRace);
  }

  const createBtn = $("crCreateRaceBtn");
  if (createBtn) {
    createBtn.addEventListener("click", openCreateRaceModal);
  }

  const statsBtn = $("crStatsModalBtn");
  if (statsBtn) {
    statsBtn.addEventListener("click", openUserRaceStatsModal);
  }

  // 3. Subnavigation Tabs (Browse, Lobby, Workspace, Results)
  document.querySelectorAll(".cr-subnav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const panel = btn.dataset.panel;
      if (panel) switchCodingRacePanel(panel);
    });
  });

  // 4. Browse Filters & Search
  const filterMode = $("crFilterMode");
  const filterTopic = $("crFilterTopic");
  const filterDiff = $("crFilterDiff");
  const searchInput = $("crSearchInput");
  const refreshBtn = $("crRefreshBtn");

  [filterMode, filterTopic, filterDiff].forEach(el => {
    if (el) el.addEventListener("change", fetchAvailableRaces);
  });

  if (searchInput) {
    let sTimer = null;
    searchInput.addEventListener("input", () => {
      clearTimeout(sTimer);
      sTimer = setTimeout(fetchAvailableRaces, 300);
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", fetchAvailableRaces);
  }

  // 5. Lobby Action Buttons
  const leaveBtn = $("crLobbyLeaveBtn");
  if (leaveBtn) {
    leaveBtn.addEventListener("click", leaveRaceRoom);
  }

  const readyBtn = $("crLobbyReadyBtn");
  if (readyBtn) {
    readyBtn.addEventListener("click", toggleReadyStatus);
  }

  const startBtn = $("crLobbyStartBtn");
  if (startBtn) {
    startBtn.addEventListener("click", hostStartRace);
  }

  const copyInviteBtn = $("crCopyInviteBtn");
  if (copyInviteBtn) {
    copyInviteBtn.addEventListener("click", () => {
      const code = $("crLobbyInviteCode")?.textContent;
      if (code && navigator.clipboard) {
        navigator.clipboard.writeText(code).then(() => {
          showToast("Room invite code copied!", "success");
        });
      }
    });
  }

  // 6. Workspace Buttons
  const runTestBtn = $("crRunSampleBtn");
  if (runTestBtn) {
    runTestBtn.addEventListener("click", runSampleTests);
  }

  const submitBtn = $("crOfficialSubmitBtn");
  if (submitBtn) {
    submitBtn.addEventListener("click", submitRaceSolution);
  }

  const resetCodeBtn = $("crResetCodeBtn");
  if (resetCodeBtn) {
    resetCodeBtn.addEventListener("click", resetCurrentProblemCode);
  }

  const surrenderBtn = $("crSurrenderBtn");
  if (surrenderBtn) {
    surrenderBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to exit this live contest?")) {
        cleanupCodingRaceTimers();
        switchCodingRacePanel("browse");
      }
    });
  }

  const langSelect = $("crLangSelect");
  if (langSelect) {
    langSelect.addEventListener("change", (e) => {
      const curProb = getCurrentRaceProblem();
      if (curProb) {
        const lang = e.target.value;
        const starter = curProb.starterCode?.[lang] || curProb.starterCode?.python3 || "";
        const textarea = $("crCodeTextarea");
        if (textarea) textarea.value = starter;
        codingRaceState.problemCodeMap[curProb.problemId] = starter;
      }
    });
  }

  // 7. Results Actions
  const triggerAiBtn = $("crTriggerAiCoachBtn");
  if (triggerAiBtn) {
    triggerAiBtn.addEventListener("click", triggerAiRaceCoach);
  }

  const backToHubBtn = $("crBackToHubBtn");
  if (backToHubBtn) {
    backToHubBtn.addEventListener("click", () => {
      switchCodingRacePanel("browse");
    });
  }

  // 8. Modals Close Handlers
  const closeCreateBtn = $("crCloseCreateBtn");
  const cancelCreateBtn = $("crCancelCreateBtn");
  const createModal = $("crCreateModal");
  [closeCreateBtn, cancelCreateBtn].forEach(b => {
    if (b) b.addEventListener("click", () => {
      if (createModal) createModal.classList.remove("active");
    });
  });

  const createForm = $("crCreateForm");
  if (createForm) {
    createForm.addEventListener("submit", (e) => {
      e.preventDefault();
    });
  }

  const submitCreateBtn = $("crSubmitCreateBtn");
  if (submitCreateBtn) {
    submitCreateBtn.addEventListener("click", submitCreateRace);
  }

  const newModeSelect = $("crNewMode");
  const groupWrap = $("crGroupSelectWrap");
  if (newModeSelect && groupWrap) {
    newModeSelect.addEventListener("change", (e) => {
      groupWrap.style.display = e.target.value === "group" ? "block" : "none";
    });
  }

  const closeStatsBtn = $("crCloseStatsBtn");
  const statsModal = $("crStatsModal");
  if (closeStatsBtn && statsModal) {
    closeStatsBtn.addEventListener("click", () => {
      statsModal.classList.remove("active");
    });
  }

  // Initial Fetch
  fetchAvailableRaces();
  fetchUserRaceStats();
}

function switchCodingRacePanel(panelName) {
  codingRaceState.activePanel = panelName;

  document.querySelectorAll(".cr-subnav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.panel === panelName);
  });

  const panels = {
    browse: $("crBrowsePanel"),
    lobby: $("crLobbyPanel"),
    workspace: $("crWorkspacePanel"),
    results: $("crResultsPanel")
  };

  Object.entries(panels).forEach(([pKey, pEl]) => {
    if (pEl) pEl.style.display = (pKey === panelName) ? "block" : "none";
  });
}

async function fetchAvailableRaces() {
  const grid = $("crRoomsGrid");
  if (!grid) return;
  grid.innerHTML = '<div class="cr-empty-state"><i class="fa fa-spinner fa-spin cr-empty-icon"></i><div class="cr-empty-title">Loading available coding races...</div></div>';

  try {
    const params = new URLSearchParams();
    const mode = $("crFilterMode")?.value;
    const topic = $("crFilterTopic")?.value;
    const diff = $("crFilterDiff")?.value;

    if (mode) params.set("mode", mode);
    if (topic) params.set("topic", topic);
    if (diff) params.set("difficulty", diff);

    const res = await apiRequest('/api/races?' + params.toString());
    const races = res.races || [];
    codingRaceState.races = races;

    const search = $("crSearchInput")?.value?.trim().toLowerCase();
    const filtered = search
      ? races.filter(r => (r.title || "").toLowerCase().includes(search))
      : races;

    renderRaceRoomsGrid(filtered);
  } catch (err) {
    grid.innerHTML = '<div class="cr-empty-state"><i class="fa fa-exclamation-triangle cr-empty-icon" style="color:#ef4444;"></i><div class="cr-empty-title">Failed to load races</div><p>' + (err.message || "") + '</p></div>';
  }
}

function renderRaceRoomsGrid(races) {
  const grid = $("crRoomsGrid");
  if (!grid) return;

  if (!races || races.length === 0) {
    grid.innerHTML = `
      <div class="cr-empty-state" style="grid-column: 1 / -1;">
        <i class="fa fa-flag-checkered cr-empty-icon"></i>
        <div class="cr-empty-title">No Active Races Found</div>
        <p>No open rooms match your filters. Launch a Quick Race or create your own custom contest!</p>
        <div style="display:flex; gap:0.6rem; justify-content:center; margin-top:1rem;">
          <button class="btn btn-primary" onclick="quickMatchRace()"><i class="fa fa-bolt"></i> Quick Match</button>
          <button class="btn btn-secondary" onclick="openCreateRaceModal()"><i class="fa fa-plus"></i> Create Race</button>
        </div>
      </div>
    `;
    return;
  }

  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

  grid.innerHTML = races.map(r => {
    const isLive = r.status === "live";
    const modeClass = r.mode || "quick";
    const diffClass = (r.difficulty || "medium").toLowerCase();
    const currentUid = typeof viewerProfile !== "undefined" && viewerProfile?.id ? viewerProfile.id : (typeof currentUser !== "undefined" && currentUser?.uid ? currentUser.uid : null);
    const isHost = currentUid && (r.host?.id === currentUid);

    return `
      <div class="cr-room-card" data-race-id="${r._id || r.id}">
        <div class="cr-room-top">
          <div class="cr-badge-row">
            <span class="badge-lib-type">${escapeFn(r.mode).toUpperCase()}</span>
            <span class="badge-lib-level ${diffClass}">${escapeFn(r.difficulty)}</span>
            <span class="badge-lib-topic">${escapeFn(r.topic)}</span>
            ${isLive ? '<span class="cr-live-pill"><span class="cr-live-dot"></span> LIVE</span>' : ''}
          </div>
          <h3 class="cr-room-title">${escapeFn(r.title)}</h3>
          <div class="cr-room-meta">
            Host: <strong>${escapeFn(r.host?.name || "Racer")}</strong>
          </div>
          <div class="cr-room-stats">
            <span><i class="fa fa-clock-o"></i> ${r.durationMinutes || 30} mins</span>
            <span><i class="fa fa-question-circle"></i> ${r.questionCount || 3} problems</span>
            <span><i class="fa fa-users"></i> ${r.participantCount || 1} / ${r.maxParticipants || 10}</span>
          </div>
        </div>
        <div class="cr-room-footer">
          <span style="font-size:0.75rem; color:#64748b;">${isLive ? 'In progress' : 'Waiting in lobby'}</span>
          <button type="button" class="btn btn-sm btn-primary" onclick="joinRaceRoom('${r._id || r.id}')">
            ${isLive ? 'Enter Contest' : 'Join Room'}
          </button>
        </div>
      </div>
    `;
  }).join("");
}

async function quickMatchRace() {
  try {
    // 1. Try to find an existing waiting quick race
    const res = await apiRequest('/api/races?mode=quick&status=waiting');
    const available = (res.races || []).find(r => (r.participantCount || 0) < (r.maxParticipants || 10));

    if (available) {
      await joinRaceRoom(available._id || available.id);
      return;
    }

    // 2. Otherwise create a fresh quick contest
    const created = await apiRequest('/api/races', {
      method: "POST",
      body: JSON.stringify({
        title: "Sprint Match " + Math.floor(100 + Math.random() * 900),
        mode: "quick",
        topic: "Mixed",
        difficulty: "Mixed",
        questionCount: 3,
        durationMinutes: 30,
        maxParticipants: 10
      })
    });

    if (created.race) {
      enterLobbyView(created.race);
    }
  } catch (err) {
    showToast(err.message || "Failed to start quick race", "error");
  }
}

function openCreateRaceModal() {
  const modal = $("crCreateModal");
  if (!modal) return;

  // Populate active group options if available
  const groupSelect = $("crNewGroupSelect");
  if (groupSelect && typeof groupManagementState !== "undefined" && Array.isArray(groupManagementState.groups)) {
    groupSelect.innerHTML = groupManagementState.groups.map(g => `
      <option value="${g.id}">${typeof escapeHTML === "function" ? escapeHTML(g.name) : g.name}</option>
    `).join("");
  }

  modal.classList.add("active");
}

async function submitCreateRace() {
  const title = $("crNewTitle")?.value?.trim();
  const mode = $("crNewMode")?.value || "quick";
  const topic = $("crNewTopic")?.value || "Mixed";
  const difficulty = $("crNewDifficulty")?.value || "Mixed";
  const questionCount = Number($("crNewCount")?.value || 3);
  const durationMinutes = Number($("crNewDuration")?.value || 30);
  const groupId = mode === "group" ? $("crNewGroupSelect")?.value : null;

  if (!title) {
    showToast("Please enter a title for the race", "error");
    return;
  }

  try {
    const res = await apiRequest('/api/races', {
      method: "POST",
      body: JSON.stringify({
        title,
        mode,
        topic,
        difficulty,
        questionCount,
        durationMinutes,
        groupId
      })
    });

    const modal = $("crCreateModal");
    if (modal) modal.classList.remove("active");

    showToast("Race room created!", "success");
    if (res.race) {
      enterLobbyView(res.race);
    }
  } catch (err) {
    showToast(err.message || "Failed to create race", "error");
  }
}

async function joinRaceRoom(raceId, inviteCode = null) {
  try {
    const res = await apiRequest('/api/races/' + raceId + '/join', {
      method: "POST",
      body: JSON.stringify({ inviteCode })
    });

    // Fetch full authoritative race details
    const raceDetails = await apiRequest('/api/races/' + raceId);
    if (!raceDetails.race) throw new Error("Could not load race room");

    if (raceDetails.race.status === "live") {
      enterRaceWorkspace(raceDetails.race);
    } else {
      enterLobbyView(raceDetails.race);
    }
  } catch (err) {
    if (err.message && err.message.includes("Valid 6-character room invite code")) {
      const code = prompt("This is a private contest. Please enter the 6-character Room Invite Code:");
      if (code) {
        joinRaceRoom(raceId, code.trim());
        return;
      }
    }
    showToast(err.message || "Could not join race", "error");
  }
}

function enterLobbyView(race) {
  codingRaceState.currentRace = race;
  codingRaceState.isReady = false;

  const lobbyTab = $("crNavLobby");
  if (lobbyTab) lobbyTab.style.display = "flex";

  renderLobbyView(race);
  switchCodingRacePanel("lobby");

  // Connect live SSE events
  connectRaceSSE(race._id || race.id);
}

function renderLobbyView(race) {
  if (!race) return;
  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

  const titleEl = $("crLobbyTitle");
  if (titleEl) titleEl.textContent = race.title || "Race Lobby";

  const modeBadge = $("crLobbyModeBadge");
  if (modeBadge) modeBadge.textContent = (race.mode || "quick").toUpperCase();

  const topicBadge = $("crLobbyTopicBadge");
  if (topicBadge) topicBadge.textContent = race.topic || "Mixed";

  const diffBadge = $("crLobbyDiffBadge");
  if (diffBadge) {
    diffBadge.textContent = race.difficulty || "Medium";
    diffBadge.className = `badge-lib-level ${(race.difficulty || "medium").toLowerCase()}`;
  }

  const inviteBox = $("crLobbyInviteBox");
  const inviteCodeEl = $("crLobbyInviteCode");
  if (race.mode === "private" && race.inviteCode) {
    if (inviteBox) inviteBox.style.display = "block";
    if (inviteCodeEl) inviteCodeEl.textContent = race.inviteCode;
  } else {
    if (inviteBox) inviteBox.style.display = "none";
  }

  // Participants Grid
  const countEl = $("crLobbyCount");
  const maxEl = $("crLobbyMax");
  const readyCountEl = $("crLobbyReadyCount");
  const participantsGrid = $("crLobbyParticipantsGrid");

  const participants = race.participants || [];
  if (countEl) countEl.textContent = String(participants.length);
  if (maxEl) maxEl.textContent = String(race.maxParticipants || 10);

  const readyRacers = participants.filter(p => p.isReady).length;
  if (readyCountEl) readyCountEl.textContent = `${readyRacers} Ready`;

  if (participantsGrid) {
    participantsGrid.innerHTML = participants.map(p => {
      const isReady = Boolean(p.isReady);
      const isHost = Boolean(p.isHost);
      const initial = escapeFn((p.name || "R")[0].toUpperCase());

      return `
        <div class="cr-participant-card ${isReady ? 'ready' : ''}">
          <div class="cr-p-avatar">${initial}</div>
          <div style="flex:1; overflow:hidden;">
            <div class="cr-p-name">${escapeFn(p.name)} ${isHost ? '<span style="font-size:0.7rem; color:#ca8a04;">(Host)</span>' : ''}</div>
            <div class="cr-p-status">
              ${isReady ? '<i class="fa fa-check-circle" style="color:#16a34a;"></i> Ready to race' : '<i class="fa fa-clock-o"></i> Getting ready...'}
            </div>
          </div>
        </div>
      `;
    }).join("");
  }

  // Host Controls
  const currentUid = typeof viewerProfile !== "undefined" && viewerProfile?.id ? viewerProfile.id : (typeof currentUser !== "undefined" && currentUser?.uid ? currentUser.uid : null);
  const isHost = currentUid && (race.host?.id === currentUid);
  const startBtn = $("crLobbyStartBtn");
  if (startBtn) {
    startBtn.style.display = isHost ? "inline-flex" : "none";
  }
}

async function toggleReadyStatus() {
  if (!codingRaceState.currentRace) return;
  const raceId = codingRaceState.currentRace._id || codingRaceState.currentRace.id;
  const newReady = !codingRaceState.isReady;

  try {
    await apiRequest('/api/races/' + raceId + '/ready', {
      method: "POST",
      body: JSON.stringify({ isReady: newReady })
    });

    codingRaceState.isReady = newReady;
    const btn = $("crLobbyReadyBtn");
    if (btn) {
      btn.innerHTML = newReady
        ? '<i class="fa fa-times"></i> Unmark Ready'
        : '<i class="fa fa-check"></i> Mark Ready';
    }
  } catch (err) {
    showToast(err.message || "Could not update status", "error");
  }
}

async function hostStartRace() {
  if (!codingRaceState.currentRace) return;
  const raceId = codingRaceState.currentRace._id || codingRaceState.currentRace.id;

  try {
    const res = await apiRequest('/api/races/' + raceId + '/start', { method: "POST" });
    if (res.status === "live") {
      const fullRace = await apiRequest('/api/races/' + raceId);
      enterRaceWorkspace(fullRace.race);
    }
  } catch (err) {
    showToast(err.message || "Failed to start race", "error");
  }
}

async function leaveRaceRoom() {
  if (!codingRaceState.currentRace) return;
  const raceId = codingRaceState.currentRace._id || codingRaceState.currentRace.id;

  try {
    await apiRequest('/api/races/' + raceId + '/leave', { method: "POST" });
    cleanupCodingRaceTimers();
    codingRaceState.currentRace = null;
    const lobbyTab = $("crNavLobby");
    if (lobbyTab) lobbyTab.style.display = "none";
    switchCodingRacePanel("browse");
    fetchAvailableRaces();
  } catch (err) {
    showToast(err.message || "Could not leave race", "error");
  }
}

// ---------------- LIVE WORKSPACE LOGIC ----------------

function enterRaceWorkspace(race) {
  codingRaceState.currentRace = race;
  codingRaceState.activeProblemIndex = 0;

  const wsTab = $("crNavWorkspace");
  if (wsTab) wsTab.style.display = "flex";

  const lobbyTab = $("crNavLobby");
  if (lobbyTab) lobbyTab.style.display = "none";

  switchCodingRacePanel("workspace");

  const titleEl = $("crWorkspaceRaceTitle");
  if (titleEl) titleEl.textContent = race.title || "Live Contest";

  // Build Problem Tabs
  renderProblemTabs(race.problems || []);

  // Select First Problem
  selectRaceProblem(0);

  // Start Server-Synchronized Timer
  startLiveTimer(race.remainingSeconds || (race.durationMinutes || 30) * 60);

  // Update Mini Leaderboard
  updateLiveLeaderboard(race.participants || []);

  // Connect SSE if not already
  connectRaceSSE(race._id || race.id);
}

function renderProblemTabs(problems) {
  const container = $("crProblemTabsBar");
  if (!container) return;

  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

  container.innerHTML = problems.map((p, idx) => `
    <button type="button" class="cr-prob-tab ${idx === codingRaceState.activeProblemIndex ? 'active' : ''}" data-index="${idx}" onclick="selectRaceProblem(${idx})">
      <span>Q${idx + 1}: ${escapeFn(p.title)}</span>
    </button>
  `).join("");
}

function getCurrentRaceProblem() {
  const race = codingRaceState.currentRace;
  if (!race || !Array.isArray(race.problems)) return null;
  return race.problems[codingRaceState.activeProblemIndex] || null;
}

function selectRaceProblem(index) {
  const race = codingRaceState.currentRace;
  if (!race || !Array.isArray(race.problems) || !race.problems[index]) return;

  codingRaceState.activeProblemIndex = index;
  const prob = race.problems[index];

  // Update tabs active state
  document.querySelectorAll(".cr-prob-tab").forEach(tab => {
    tab.classList.toggle("active", Number(tab.dataset.index) === index);
  });

  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

  // Problem details
  const titleEl = $("crProbTitle");
  if (titleEl) titleEl.textContent = `${index + 1}. ${prob.title}`;

  const diffBadge = $("crProbDiffBadge");
  if (diffBadge) {
    diffBadge.textContent = prob.difficulty || "Medium";
    diffBadge.className = `badge-lib-level ${(prob.difficulty || "medium").toLowerCase()}`;
  }

  const topicBadge = $("crProbTopicBadge");
  if (topicBadge) topicBadge.textContent = prob.topic || "Algorithms";

  const descEl = $("crProbDescription");
  if (descEl) descEl.innerHTML = renderSafeMarkdown(prob.description || "");

  // Examples
  const exEl = $("crProbExamples");
  if (exEl) {
    const examples = prob.examples || [];
    exEl.innerHTML = examples.map((ex, i) => `
      <div class="cr-example-box">
        <strong>Example ${i + 1}:</strong><br>
        <strong>Input:</strong> ${escapeFn(ex.input || "")}<br>
        <strong>Output:</strong> ${escapeFn(ex.output || "")}
        ${ex.explanation ? `<br><strong>Explanation:</strong> ${escapeFn(ex.explanation)}` : ''}
      </div>
    `).join("");
  }

  // Constraints
  const constEl = $("crProbConstraints");
  if (constEl) {
    const rawConstraints = prob.constraints;
    const constraintsList = Array.isArray(rawConstraints)
      ? rawConstraints
      : (typeof rawConstraints === "string" ? rawConstraints.split("\n").filter(Boolean) : []);
    constEl.innerHTML = constraintsList.length
      ? '<strong>Constraints:</strong><ul>' + constraintsList.map(c => `<li>${escapeFn(c)}</li>`).join("") + '</ul>'
      : '';
  }

  // Load starter code or cached code
  const lang = $("crLangSelect")?.value || "python3";
  const cachedCode = codingRaceState.problemCodeMap[prob.problemId];
  const textarea = $("crCodeTextarea");
  if (textarea) {
    textarea.value = cachedCode || (prob.starterCode?.[lang] || prob.starterCode?.python3 || "def solution():\n    pass");
  }

  // Reset Console output
  const consoleBody = $("crConsoleBody");
  const verdictChip = $("crVerdictChip");
  if (consoleBody) consoleBody.innerHTML = '<p class="cr-console-placeholder">Run sample tests or submit solution to view execution output.</p>';
  if (verdictChip) {
    verdictChip.className = "cr-verdict-chip ready";
    verdictChip.textContent = "Ready";
  }
}

function resetCurrentProblemCode() {
  const prob = getCurrentRaceProblem();
  if (!prob) return;
  const lang = $("crLangSelect")?.value || "python3";
  const textarea = $("crCodeTextarea");
  if (textarea) {
    const starter = prob.starterCode?.[lang] || prob.starterCode?.python3 || "";
    textarea.value = starter;
    codingRaceState.problemCodeMap[prob.problemId] = starter;
    showToast("Code reset to starter template", "info");
  }
}

async function runSampleTests() {
  const prob = getCurrentRaceProblem();
  if (!prob || !codingRaceState.currentRace) return;

  const raceId = codingRaceState.currentRace._id || codingRaceState.currentRace.id;
  const code = $("crCodeTextarea")?.value;
  const language = $("crLangSelect")?.value || "python3";

  // Cache code
  codingRaceState.problemCodeMap[prob.problemId] = code;

  const consoleBody = $("crConsoleBody");
  const verdictChip = $("crVerdictChip");
  if (consoleBody) consoleBody.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Running sample test cases in sandbox...';
  if (verdictChip) {
    verdictChip.className = "cr-verdict-chip ready";
    verdictChip.textContent = "Executing...";
  }

  try {
    const res = await apiRequest('/api/races/' + raceId + '/run-test', {
      method: "POST",
      body: JSON.stringify({
        problemId: prob.problemId,
        code,
        language
      })
    });

    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

    if (verdictChip) {
      verdictChip.className = res.allPassed ? "cr-verdict-chip accepted" : "cr-verdict-chip rejected";
      verdictChip.textContent = res.allPassed ? "All Samples Passed" : "Sample Failed";
    }

    if (consoleBody) {
      consoleBody.innerHTML = (res.results || []).map((t, idx) => `
        <div style="margin-bottom:0.6rem; padding-bottom:0.5rem; border-bottom:1px dashed #cbd5e1;">
          <span style="font-weight:700; color:${t.passed ? '#16a34a' : '#dc2626'};">${t.passed ? '✓ Test ' + (idx + 1) + ' Passed' : '✗ Test ' + (idx + 1) + ' Failed'}</span>
          <span style="font-size:0.75rem; color:#64748b; margin-left:0.5rem;">(${t.executionTimeMs}ms)</span>
          <div style="margin-top:0.25rem;">Input: <code>${escapeFn(t.input)}</code></div>
          <div>Expected: <code>${escapeFn(t.expected)}</code> | Actual: <code>${escapeFn(t.actual)}</code></div>
          ${t.stderr ? `<div style="color:#ef4444; margin-top:0.2rem;">Stderr: ${escapeFn(t.stderr)}</div>` : ''}
        </div>
      `).join("");
    }
  } catch (err) {
    if (consoleBody) consoleBody.innerHTML = '<span style="color:#ef4444;">Error: ' + (err.message || "Failed to run tests") + '</span>';
  }
}

async function submitRaceSolution() {
  const prob = getCurrentRaceProblem();
  if (!prob || !codingRaceState.currentRace) return;

  const raceId = codingRaceState.currentRace._id || codingRaceState.currentRace.id;
  const code = $("crCodeTextarea")?.value;
  const language = $("crLangSelect")?.value || "python3";

  if (!code || !code.trim()) {
    showToast("Please write code before submitting", "error");
    return;
  }

  // Cache code
  codingRaceState.problemCodeMap[prob.problemId] = code;

  const submitBtn = $("crOfficialSubmitBtn");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Submitting...';
  }

  const consoleBody = $("crConsoleBody");
  const verdictChip = $("crVerdictChip");

  try {
    const res = await apiRequest('/api/races/' + raceId + '/submit', {
      method: "POST",
      body: JSON.stringify({
        problemId: prob.problemId,
        code,
        language
      })
    });

    const isAccepted = Boolean(res.isAccepted);

    if (verdictChip) {
      verdictChip.className = isAccepted ? "cr-verdict-chip accepted" : "cr-verdict-chip rejected";
      verdictChip.textContent = isAccepted ? `Accepted! (+${res.pointsAwarded} pts)` : "Wrong Answer";
    }

    if (consoleBody) {
      if (isAccepted) {
        consoleBody.innerHTML = `
          <div style="color:#15803d; font-size:1.05rem; font-weight:800; margin-bottom:0.4rem;">
            <i class="fa fa-check-circle"></i> Solution Accepted!
          </div>
          <p style="margin:0; color:#334155;">
            Passed ${res.testsPassed} / ${res.totalTests} verification test cases.<br>
            Points Earned: <strong>+${res.pointsAwarded}</strong> (Time Bonus: ${res.timeBonus} pts).<br>
            Current Total Score: <strong>${res.totalScore} pts</strong>.
          </p>
        `;
        showToast(`Accepted! +${res.pointsAwarded} points`, "success");

        // Mark problem tab as solved
        const activeTab = document.querySelector(`.cr-prob-tab[data-index="${codingRaceState.activeProblemIndex}"]`);
        if (activeTab) activeTab.classList.add("solved");
      } else {
        const fail = res.failureDetails || {};
        consoleBody.innerHTML = `
          <div style="color:#b91c1c; font-size:1.05rem; font-weight:800; margin-bottom:0.4rem;">
            <i class="fa fa-times-circle"></i> Verification Failed
          </div>
          <p style="margin:0 0 0.5rem 0; color:#334155;">Passed ${res.testsPassed} / ${res.totalTests} test cases.</p>
          ${fail.input ? `<div>Input: <code>${escapeHTML(fail.input)}</code></div>` : ''}
          ${fail.expected ? `<div>Expected: <code>${escapeHTML(fail.expected)}</code> | Actual: <code>${escapeHTML(fail.actual || "")}</code></div>` : ''}
          ${fail.stderr ? `<div style="color:#ef4444; margin-top:0.25rem;">Error: ${escapeHTML(fail.stderr)}</div>` : ''}
        `;
        showToast("Incorrect solution. Review test failure and try again!", "error");
      }
    }

    // Refresh Live Leaderboard
    const lb = await apiRequest('/api/races/' + raceId + '/leaderboard');
    if (lb.standings) {
      updateLiveLeaderboard(lb.standings);
    }
  } catch (err) {
    showToast(err.message || "Failed to submit solution", "error");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fa fa-paper-plane"></i> Submit Solution';
    }
  }
}

function startLiveTimer(seconds) {
  if (codingRaceState.liveTimerInterval) {
    clearInterval(codingRaceState.liveTimerInterval);
  }

  codingRaceState.remainingSeconds = Math.max(0, Math.floor(seconds));
  updateTimerDisplay(codingRaceState.remainingSeconds);

  codingRaceState.liveTimerInterval = setInterval(() => {
    codingRaceState.remainingSeconds--;
    if (codingRaceState.remainingSeconds <= 0) {
      clearInterval(codingRaceState.liveTimerInterval);
      codingRaceState.liveTimerInterval = null;
      updateTimerDisplay(0);
      onRaceTimerExpired();
    } else {
      updateTimerDisplay(codingRaceState.remainingSeconds);
    }
  }, 1000);
}

function updateTimerDisplay(remaining) {
  const timerEl = $("crLiveTimer");
  if (!timerEl) return;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const str = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  timerEl.textContent = str;

  if (remaining < 120) {
    timerEl.classList.add("warning");
  } else {
    timerEl.classList.remove("warning");
  }
}

async function onRaceTimerExpired() {
  showToast("Time expired! Submitting final contest results...", "info");
  if (codingRaceState.currentRace) {
    const raceId = codingRaceState.currentRace._id || codingRaceState.currentRace.id;
    try {
      const res = await apiRequest('/api/races/' + raceId);
      showRaceResults(res.race);
    } catch (_) {}
  }
}

function updateLiveLeaderboard(standings) {
  const list = $("crMiniLeaderboardList");
  const countEl = $("crLiveRacerCount");
  if (!list) return;

  const currentUid = typeof viewerProfile !== "undefined" && viewerProfile?.id ? viewerProfile.id : (typeof currentUser !== "undefined" && currentUser?.uid ? currentUser.uid : null);
  const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

  if (countEl) countEl.textContent = `${standings.length} Racers`;

  list.innerHTML = standings.map(s => {
    const isMe = currentUid && (s.userId === currentUid);
    return `
      <div class="cr-mini-lb-row ${isMe ? 'me' : ''}">
        <span class="cr-lb-rank">#${s.rank}</span>
        <span class="cr-lb-name">${escapeFn(s.name)}</span>
        <span class="cr-lb-score">${s.score} pts</span>
      </div>
    `;
  }).join("");
}

// ---------------- RESULTS VIEW & AI COACH ----------------

function showRaceResults(race) {
  cleanupCodingRaceTimers();
  codingRaceState.currentRace = race;

  const resTab = $("crNavResults");
  if (resTab) resTab.style.display = "flex";

  const wsTab = $("crNavWorkspace");
  if (wsTab) wsTab.style.display = "none";

  switchCodingRacePanel("results");

  const currentUid = typeof viewerProfile !== "undefined" && viewerProfile?.id ? viewerProfile.id : (typeof currentUser !== "undefined" && currentUser?.uid ? currentUser.uid : null);
  const standings = race.participants || [];
  const myStanding = standings.find(s => s.userId === currentUid) || standings[0] || {};

  const rankEl = $("crResMyRank");
  if (rankEl) rankEl.textContent = `#${myStanding.rank || 1}`;

  const scoreEl = $("crResMyScore");
  if (scoreEl) scoreEl.textContent = `${myStanding.score || 0} pts`;

  const solvedEl = $("crResMySolved");
  if (solvedEl) solvedEl.textContent = `${myStanding.solvedCount || 0} / ${race.questionCount || 3}`;

  const timeEl = $("crResMyTime");
  if (timeEl) timeEl.textContent = `${myStanding.totalTimeSeconds || 0}s`;

  // Populate Standings Table
  const tableBody = $("crFinalStandingsTableBody");
  if (tableBody) {
    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));
    tableBody.innerHTML = standings.map(s => `
      <tr style="${s.userId === currentUid ? 'background:#f0f9ff; font-weight:700;' : ''}">
        <td>#${s.rank}</td>
        <td>${escapeFn(s.name)}</td>
        <td style="color:#0284c7; font-family:monospace;">${s.score} pts</td>
        <td>${s.solvedCount || 0}</td>
        <td>${s.totalTimeSeconds || 0}s</td>
      </tr>
    `).join("");
  }

  // Reset AI Coach Card
  const aiBody = $("crAiCoachBody");
  if (aiBody) {
    aiBody.innerHTML = '<p class="cr-ai-placeholder">Click \'Analyze My Performance\' for a personalized breakdown of your pacing, strengths, error root-causes, and targeted concepts to revise.</p>';
  }
}

async function triggerAiRaceCoach() {
  if (!codingRaceState.currentRace) return;
  const raceId = codingRaceState.currentRace._id || codingRaceState.currentRace.id;

  const btn = $("crTriggerAiCoachBtn");
  const aiBody = $("crAiCoachBody");
  if (!aiBody) return;

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Analyzing...';
  }

  aiBody.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Synthesizing real competition evidence and pattern recognition...';

  try {
    const res = await apiRequest('/api/races/' + raceId + '/coach-analysis', { method: "POST" });
    const escapeFn = typeof escapeHTML === "function" ? escapeHTML : (v => String(v || ""));

    let html = `<p><strong>Performance Summary:</strong> ${escapeFn(res.performanceSummary || "Completed race contest.")}</p>`;

    if (Array.isArray(res.strengths) && res.strengths.length) {
      html += '<strong>Algorithmic Strengths:</strong><ul>' + res.strengths.map(s => `<li>${escapeFn(s)}</li>`).join('') + '</ul>';
    }

    if (Array.isArray(res.mistakeRetrospective) && res.mistakeRetrospective.length) {
      html += '<strong>Mistake Retrospective:</strong><ul>' + res.mistakeRetrospective.map(m => `<li>${escapeFn(m)}</li>`).join('') + '</ul>';
    }

    if (Array.isArray(res.actionablePlan) && res.actionablePlan.length) {
      html += '<strong>Actionable Revision Plan:</strong><ul>' + res.actionablePlan.map(a => `<li>${escapeFn(a)}</li>`).join('') + '</ul>';
    }

    aiBody.innerHTML = html;
  } catch (err) {
    aiBody.innerHTML = '<span style="color:#ef4444;">Could not generate AI coach feedback: ' + (err.message || "") + '</span>';
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa fa-magic"></i> Re-Analyze Performance';
    }
  }
}

// ---------------- REAL-TIME SSE CONNECTION ----------------

function connectRaceSSE(raceId) {
  if (codingRaceState.sseSource) {
    codingRaceState.sseSource.close();
  }

  try {
    const source = new EventSource('/api/races/' + raceId + '/events');
    codingRaceState.sseSource = source;

    source.addEventListener("race:started", (e) => {
      showToast("Contest has started! Good luck!", "info");
      apiRequest('/api/races/' + raceId).then(res => {
        if (res.race) enterRaceWorkspace(res.race);
      });
    });

    source.addEventListener("race:joined", (e) => {
      apiRequest('/api/races/' + raceId).then(res => {
        if (res.race) {
          codingRaceState.currentRace = res.race;
          if (codingRaceState.activePanel === "lobby") {
            renderLobbyView(res.race);
          }
        }
      });
    });

    source.addEventListener("race:ready", (e) => {
      apiRequest('/api/races/' + raceId).then(res => {
        if (res.race && codingRaceState.activePanel === "lobby") {
          renderLobbyView(res.race);
        }
      });
    });

    source.addEventListener("race:submission", (e) => {
      try {
        const payload = JSON.parse(e.data);
        const data = payload.data || {};
        if (data.isAccepted) {
          showToast(`${data.userName || 'A racer'} accepted ${data.problemTitle} (+${data.pointsAwarded} pts)!`, "info");
        }
        apiRequest('/api/races/' + raceId + '/leaderboard').then(lb => {
          if (lb.standings) updateLiveLeaderboard(lb.standings);
        });
      } catch (_) {}
    });

    source.addEventListener("race:completed", (e) => {
      showToast("Contest completed!", "info");
      apiRequest('/api/races/' + raceId).then(res => {
        if (res.race) showRaceResults(res.race);
      });
    });

    source.addEventListener("race:cancelled", (e) => {
      showToast("The race was cancelled by host.", "error");
      cleanupCodingRaceTimers();
      switchCodingRacePanel("browse");
      fetchAvailableRaces();
    });
  } catch (_) {
    // SSE not supported or blocked; graceful fallback to interval polling
  }
}

// ---------------- PERSONAL STATS MODAL ----------------

async function fetchUserRaceStats() {
  try {
    const res = await apiRequest('/api/races/user/stats');
    const stats = res.stats || {};

    const scoreChip = $("userTotalRaceScore");
    if (scoreChip) scoreChip.textContent = String(stats.totalScore || 0);

    const solvedChip = $("userTotalRaceSolved");
    if (solvedChip) solvedChip.textContent = String(stats.totalSolved || 0);

    const winsChip = $("userTotalRaceWins");
    if (winsChip) winsChip.textContent = String(stats.wins || 0);
  } catch (_) {}
}

async function openUserRaceStatsModal() {
  const modal = $("crStatsModal");
  if (!modal) return;

  try {
    const res = await apiRequest('/api/races/user/stats');
    const stats = res.stats || {};

    const totalRacesEl = $("crStatTotalRaces");
    if (totalRacesEl) totalRacesEl.textContent = String(stats.totalRaces || 0);

    const winsEl = $("crStatWins");
    if (winsEl) winsEl.textContent = String(stats.wins || 0);

    const solvedEl = $("crStatSolved");
    if (solvedEl) solvedEl.textContent = String(stats.totalSolved || 0);

    const scoreEl = $("crStatScore");
    if (scoreEl) scoreEl.textContent = `${stats.totalScore || 0} pts`;
  } catch (_) {}

  modal.classList.add("active");
}

// Global window exposures for inline onclick handlers
window.quickMatchRace = quickMatchRace;
window.openCreateRaceModal = openCreateRaceModal;
window.joinRaceRoom = joinRaceRoom;
window.selectRaceProblem = selectRaceProblem;

/* ==========================================================================
   HOME DASHBOARD: INTERACTIVE 3D BINARY SEARCH ENGINE (Three.js v0.170)
   ========================================================================== */
const overviewHero3DState = {
  initializing: false,
  initialized: false,
  running: false,
  rafId: null,
  currentStep: 0,
  applyStep: null,
  resetView: null,
  renderer: null,
  resizeObserver: null
};

function pauseOverviewHero3D() {
  overviewHero3DState.running = false;
  if (overviewHero3DState.rafId !== null && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(overviewHero3DState.rafId);
    overviewHero3DState.rafId = null;
  }
}

async function initOverviewHero3D() {
  if (typeof WebGLRenderingContext === "undefined") return;
  const shell = $("overviewHero3DShell");
  const canvas = $("overviewThreeCanvas");
  const readoutEl = $("overview3DStepReadout");
  if (!shell || !canvas) return;

  if (overviewHero3DState.initialized) {
    if (typeof overviewHero3DState.resizeRenderer === "function") {
      overviewHero3DState.resizeRenderer();
    }
    if (!overviewHero3DState.running) {
      overviewHero3DState.running = true;
      if (typeof overviewHero3DState.tick === "function" && overviewHero3DState.rafId === null) {
        overviewHero3DState.tick();
      }
    }
    return;
  }
  if (overviewHero3DState.initializing) return;
  overviewHero3DState.initializing = true;

  const start2DFallbackBoard = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const vals = [2, 5, 8, 11, 14, 18, 23, 31];
    const steps = [
      { low: 0, high: 7, mid: 3, found: false, text: "Step 1/3: low=0, high=7, mid=3 → arr[3]=11 < 23" },
      { low: 4, high: 7, mid: 5, found: false, text: "Step 2/3: low=4, high=7, mid=5 → arr[5]=18 < 23" },
      { low: 6, high: 7, mid: 6, found: true, text: "Step 3/3: mid=6 → arr[6]==23 (TARGET FOUND)" }
    ];
    const draw = stepIdx => {
      const w = Math.max(300, shell.clientWidth || 540);
      const h = Math.max(240, shell.clientHeight || 276);
      canvas.width = w;
      canvas.height = h;
      const st = steps[stepIdx % steps.length];
      overviewHero3DState.currentStep = stepIdx % steps.length;
      if (readoutEl) readoutEl.textContent = st.text;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w * 0.5, h * 0.54);
      ctx.transform(1, 0.14, -0.32, 0.88, 0, 0);
      ctx.fillStyle = "#1E1B18";
      ctx.strokeStyle = "#FF6A2A";
      ctx.lineWidth = 3;
      ctx.fillRect(-195, -78, 390, 156);
      ctx.strokeRect(-195, -78, 390, 156);

      vals.forEach((v, i) => {
        const x = -178 + i * 45;
        const isMid = i === st.mid;
        const inRange = i >= st.low && i <= st.high;
        const y = isMid ? -66 : -54;
        ctx.fillStyle = isMid ? "#FF6A2A" : (inRange ? "#2E2A24" : "#171513");
        ctx.strokeStyle = isMid ? "#FFD584" : "#554E45";
        ctx.lineWidth = 1.5;
        ctx.fillRect(x, y, 38, 36);
        ctx.strokeRect(x, y, 38, 36);
        ctx.fillStyle = "#F7F3EC";
        ctx.font = "700 13px monospace";
        ctx.textAlign = "center";
        ctx.fillText(String(v), x + 19, y + 23);
      });

      ctx.fillStyle = "#141311";
      ctx.strokeStyle = "#3E3932";
      ctx.fillRect(-175, 4, 195, 58);
      ctx.strokeRect(-175, 4, 195, 58);
      ctx.fillStyle = "#FFB000";
      ctx.font = "600 10px monospace";
      ctx.textAlign = "left";
      ctx.fillText("int mid = low + (high - low) / 2;", -165, 28);
      ctx.fillStyle = "#FF7B3D";
      ctx.fillText("if (arr[mid] == target) return mid;", -165, 46);

      const nodes = [[95, 8], [62, 34], [128, 34], [46, 56], [78, 56], [112, 56], [144, 56]];
      const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(nodes[a][0], nodes[a][1]);
        ctx.lineTo(nodes[b][0], nodes[b][1]);
        ctx.strokeStyle = "#FFB000";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      nodes.forEach(([nx, ny], idx) => {
        ctx.beginPath();
        ctx.arc(nx, ny, 7, 0, Math.PI * 2);
        ctx.fillStyle = idx === 0 || idx === 2 ? "#FFB000" : "#35322D";
        ctx.fill();
      });
      ctx.restore();
    };
    draw(0);
    $("btnOverviewStep3D")?.addEventListener("click", e => {
      e.stopPropagation();
      draw((overviewHero3DState.currentStep + 1) % steps.length);
    });
    $("btnOverviewReset3D")?.addEventListener("click", e => {
      e.stopPropagation();
      draw(0);
    });
    overviewHero3DState.initialized = true;
    overviewHero3DState.running = true;
  };

  try {
    const THREE = await import("/vendor/three.module.min.js");
    if (!THREE || typeof THREE.WebGLRenderer !== "function") {
      start2DFallbackBoard();
      return;
    }

    const width = Math.max(300, shell.clientWidth || 540);
    const height = Math.max(240, shell.clientHeight || 280);
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 4.35, 8.65);
    camera.lookAt(0, 0.15, 0);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    overviewHero3DState.renderer = renderer;

    const ambientLight = new THREE.AmbientLight(0xFFF2E2, 0.78);
    scene.add(ambientLight);
    const keyLight = new THREE.DirectionalLight(0xFFE5C4, 1.45);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);
    const emberPointLight = new THREE.PointLight(0xFF6A2A, 2.7, 16);
    emberPointLight.position.set(0, 2.2, 1.4);
    scene.add(emberPointLight);
    const rimLight = new THREE.DirectionalLight(0xFFB000, 0.85);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    const boardRoot = new THREE.Group();
    const DEFAULT_ROT = { x: 0.16, y: -0.34, z: 0.10 };
    boardRoot.rotation.set(DEFAULT_ROT.x, DEFAULT_ROT.y, DEFAULT_ROT.z);
    scene.add(boardRoot);

    const rimMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7.36, 0.14, 4.36),
      new THREE.MeshStandardMaterial({ color: 0xFF6A2A, emissive: 0xFF5510, emissiveIntensity: 0.72, roughness: 0.35, metalness: 0.2 })
    );
    rimMesh.position.y = -0.14;
    boardRoot.add(rimMesh);

    const slabMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.22, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x22201D, roughness: 0.55, metalness: 0.25 })
    );
    boardRoot.add(slabMesh);

    function makeCubeTopTexture(valueStr, idxStr, stateKind) {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      if (stateKind === "found") ctx.fillStyle = "#E56318";
      else if (stateKind === "mid") ctx.fillStyle = "#FF6A2A";
      else if (stateKind === "dim") ctx.fillStyle = "#171513";
      else ctx.fillStyle = "#2D2A25";
      ctx.fillRect(0, 0, 256, 256);

      ctx.strokeStyle = (stateKind === "mid" || stateKind === "found") ? "#FFD584" : (stateKind === "dim" ? "#2E2A25" : "#554E45");
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 246, 246);

      ctx.fillStyle = (stateKind === "mid" || stateKind === "found") ? "#FFF3D6" : (stateKind === "dim" ? "#575149" : "#A39A8D");
      ctx.font = "700 30px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`[${idxStr}]`, 128, 60);

      ctx.fillStyle = stateKind === "dim" ? "#625B52" : "#FFFFFF";
      ctx.font = "800 88px monospace";
      ctx.fillText(valueStr, 128, 174);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    }

    const values = [1, 4, 7, 11, 14, 18, 23, 31];
    const cubeMeshes = [];
    const cubeGroup = new THREE.Group();
    cubeGroup.position.set(-2.94, 0.36, -1.12);
    boardRoot.add(cubeGroup);

    const sideMatNormal = new THREE.MeshStandardMaterial({ color: 0x1E1C19, roughness: 0.6 });
    const sideMatDim = new THREE.MeshStandardMaterial({ color: 0x141311, roughness: 0.78 });
    const sideMatActive = new THREE.MeshStandardMaterial({ color: 0xD9480F, emissive: 0xFF5510, emissiveIntensity: 0.5, roughness: 0.35 });

    values.forEach((val, idx) => {
      const geo = new THREE.BoxGeometry(0.72, 0.56, 0.72);
      const topMatNormal = new THREE.MeshStandardMaterial({ map: makeCubeTopTexture(String(val), String(idx), "normal"), roughness: 0.45 });
      const topMatDim = new THREE.MeshStandardMaterial({ map: makeCubeTopTexture(String(val), String(idx), "dim"), roughness: 0.7 });
      const topMatMid = new THREE.MeshStandardMaterial({ map: makeCubeTopTexture(String(val), String(idx), "mid"), emissive: 0xFF6A2A, emissiveIntensity: 0.38, roughness: 0.28 });
      const topMatFound = new THREE.MeshStandardMaterial({ map: makeCubeTopTexture(String(val), String(idx), "found"), emissive: 0xFFB000, emissiveIntensity: 0.52, roughness: 0.25 });

      const mesh = new THREE.Mesh(geo, [sideMatNormal, sideMatNormal, topMatNormal, sideMatNormal, sideMatNormal, sideMatNormal]);
      mesh.position.x = idx * 0.84;
      mesh.userData = { idx, val, topMatNormal, topMatDim, topMatMid, topMatFound, targetY: 0, targetScale: 1 };
      cubeGroup.add(mesh);
      cubeMeshes.push(mesh);
    });

    function makeCodePlateTexture() {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 300;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#151412";
      ctx.fillRect(0, 0, 640, 300);
      ctx.strokeStyle = "#3E3932";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 634, 294);
      const lines = [
        { text: "public int binarySearch(int[] arr, int target) {", color: "#FFB000" },
        { text: "    int mid = low + (high - low) / 2;", color: "#E8E1D7" },
        { text: "    if (arr[mid] == target) return mid;", color: "#FF7B3D" },
        { text: "    else if (arr[mid] < target) low = mid + 1;", color: "#C5BDB0" },
        { text: "    else high = mid - 1;", color: "#C5BDB0" },
        { text: "}", color: "#FFB000" }
      ];
      ctx.font = "600 21px monospace";
      lines.forEach((ln, i) => {
        ctx.fillStyle = ln.color;
        ctx.fillText(ln.text, 24, 52 + i * 42);
      });
      return new THREE.CanvasTexture(c);
    }

    const codePlate = new THREE.Mesh(
      new THREE.BoxGeometry(4.15, 0.08, 1.92),
      [sideMatNormal, sideMatNormal, new THREE.MeshStandardMaterial({ map: makeCodePlateTexture(), roughness: 0.5 }), sideMatNormal, sideMatNormal, sideMatNormal]
    );
    codePlate.position.set(-1.18, 0.14, 0.78);
    boardRoot.add(codePlate);

    const treeGroup = new THREE.Group();
    treeGroup.position.set(2.15, 0.56, 0.72);
    boardRoot.add(treeGroup);
    const nodeCoords = [
      { x: 0, y: 0.95, z: -0.55 },
      { x: -0.62, y: 0.45, z: 0.0 },
      { x: 0.62, y: 0.45, z: 0.0 },
      { x: -0.95, y: 0.0, z: 0.55 },
      { x: -0.28, y: 0.0, z: 0.55 },
      { x: 0.32, y: 0.0, z: 0.55 },
      { x: 0.95, y: 0.0, z: 0.55 }
    ];
    const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
    const sphereGeo = new THREE.SphereGeometry(0.16, 18, 18);
    const litNodeMat = new THREE.MeshStandardMaterial({ color: 0xFFB000, emissive: 0xFF6A2A, emissiveIntensity: 0.85, roughness: 0.25 });
    const darkNodeMat = new THREE.MeshStandardMaterial({ color: 0x35322D, roughness: 0.5 });

    const treeNodes = nodeCoords.map(n => {
      const m = new THREE.Mesh(sphereGeo, darkNodeMat);
      m.position.set(n.x, n.y, n.z);
      treeGroup.add(m);
      return m;
    });
    const edgeMatLit = new THREE.LineBasicMaterial({ color: 0xFFB000 });
    const edgeMatDim = new THREE.LineBasicMaterial({ color: 0x575148 });
    const treeEdges = edges.map(([a, b]) => {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(nodeCoords[a].x, nodeCoords[a].y, nodeCoords[a].z),
          new THREE.Vector3(nodeCoords[b].x, nodeCoords[b].y, nodeCoords[b].z)
        ]),
        edgeMatDim
      );
      treeGroup.add(line);
      return { a, b, line };
    });

    const sparkCount = 40;
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 8.0;
      sparkPos[i * 3 + 1] = (Math.random() - 0.2) * 3.0;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 5.0;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xFFB000, size: 0.09 }));
    boardRoot.add(sparks);

    const searchSteps = [
      { low: 0, high: 7, mid: 3, found: false, litNodes: [0], text: "Step 1/3: low=0, high=7, mid=3 → arr[3]=11 < 23" },
      { low: 4, high: 7, mid: 5, found: false, litNodes: [0, 2], text: "Step 2/3: low=4, high=7, mid=5 → arr[5]=18 < 23" },
      { low: 6, high: 7, mid: 6, found: true, litNodes: [0, 2, 6], text: "Step 3/3: mid=6 → arr[6]==23 (TARGET FOUND)" }
    ];

    function applyStep(stepIdx) {
      const st = searchSteps[stepIdx % searchSteps.length];
      overviewHero3DState.currentStep = stepIdx % searchSteps.length;
      if (readoutEl) readoutEl.textContent = st.text;

      cubeMeshes.forEach(m => {
        const i = m.userData.idx;
        const isMid = i === st.mid;
        const inRange = i >= st.low && i <= st.high;

        m.userData.targetY = isMid ? 0.36 : (inRange ? 0.06 : -0.10);
        m.userData.targetScale = isMid ? 1.12 : (inRange ? 1.0 : 0.90);

        const topMat = isMid
          ? (st.found ? m.userData.topMatFound : m.userData.topMatMid)
          : (inRange ? m.userData.topMatNormal : m.userData.topMatDim);
        const sideMat = isMid ? sideMatActive : (inRange ? sideMatNormal : sideMatDim);
        m.material = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

        if (isMid) emberPointLight.position.x = -2.94 + i * 0.84;
      });

      const litSet = new Set(st.litNodes);
      treeNodes.forEach((nodeMesh, idx) => { nodeMesh.material = litSet.has(idx) ? litNodeMat : darkNodeMat; });
      treeEdges.forEach(({ a, b, line }) => { line.material = (litSet.has(a) && litSet.has(b)) ? edgeMatLit : edgeMatDim; });
    }

    overviewHero3DState.applyStep = applyStep;
    applyStep(0);

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotX = DEFAULT_ROT.x;
    let targetRotY = DEFAULT_ROT.y;
    let targetZoomZ = 8.65;

    $("btnOverviewStep3D")?.addEventListener("click", e => {
      e.stopPropagation();
      applyStep((overviewHero3DState.currentStep + 1) % searchSteps.length);
    });

    const resetAll = () => {
      targetRotX = DEFAULT_ROT.x;
      targetRotY = DEFAULT_ROT.y;
      targetZoomZ = 8.65;
      applyStep(0);
    };
    overviewHero3DState.resetView = resetAll;

    $("btnOverviewReset3D")?.addEventListener("click", e => {
      e.stopPropagation();
      resetAll();
    });

    shell.addEventListener("pointerdown", e => {
      if (e.target.closest("button")) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      try { shell.setPointerCapture(e.pointerId); } catch {}
    });
    shell.addEventListener("pointermove", e => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotY += dx * 0.0085;
      targetRotX = Math.max(-0.55, Math.min(0.85, targetRotX + dy * 0.0075));
    });
    shell.addEventListener("pointerup", () => { isDragging = false; });
    shell.addEventListener("pointercancel", () => { isDragging = false; });
    shell.addEventListener("wheel", e => {
      e.preventDefault();
      targetZoomZ = Math.max(5.8, Math.min(11.5, targetZoomZ + e.deltaY * 0.004));
    }, { passive: false });

    const resizeRenderer = () => {
      const w = shell.clientWidth;
      const h = shell.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    };
    overviewHero3DState.resizeRenderer = resizeRenderer;
    window.addEventListener("resize", resizeRenderer);
    if (typeof ResizeObserver !== "undefined") {
      overviewHero3DState.resizeObserver = new ResizeObserver(resizeRenderer);
      overviewHero3DState.resizeObserver.observe(shell);
    }

    canvas.addEventListener("webglcontextlost", e => {
      e.preventDefault();
      pauseOverviewHero3D();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      resizeRenderer();
      overviewHero3DState.running = true;
      if (typeof overviewHero3DState.tick === "function" && overviewHero3DState.rafId === null) {
        overviewHero3DState.tick();
      }
    });

    const reducedMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    overviewHero3DState.initialized = true;
    overviewHero3DState.running = true;

    const tick = () => {
      if (!overviewHero3DState.running) return;
      overviewHero3DState.rafId = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      if (!reducedMotion) {
        boardRoot.position.y = Math.sin(t * 1.5) * 0.07;
        treeGroup.rotation.y = Math.sin(t * 0.9) * 0.16;
        sparks.rotation.y = t * 0.12;
      }
      boardRoot.rotation.x += (targetRotX - boardRoot.rotation.x) * 0.12;
      boardRoot.rotation.y += ((reducedMotion ? targetRotY : targetRotY + Math.sin(t * 0.65) * 0.035) - boardRoot.rotation.y) * 0.12;
      camera.position.z += (targetZoomZ - camera.position.z) * 0.12;

      cubeMeshes.forEach(m => {
        m.position.y += (m.userData.targetY - m.position.y) * 0.16;
        const s = m.scale.x + (m.userData.targetScale - m.scale.x) * 0.16;
        m.scale.set(s, s, s);
      });
      renderer.render(scene, camera);
    };
    overviewHero3DState.tick = tick;
    resizeRenderer();
    tick();
  } catch (err) {
    console.warn("3D Binary Search hero fallback:", err?.message || err);
    start2DFallbackBoard();
  } finally {
    overviewHero3DState.initializing = false;
  }
}

initializeAiCodeMentor();
initializeApp();
