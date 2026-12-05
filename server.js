"use strict";

require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const { MongoClient } = require("mongodb");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const { applyEligibleDenseRanks } = require("./ranking");
const { scoreWeek, scoreMemberMonth } = require("./scoring");
const {
  buildWeeklyLeaderboardRows,
  buildMonthlyLeaderboardRows,
  finalizeMonthlySnapshot,
  finalizeCompletedPeriodsForAllGroups
} = require("./period-snapshots");
const {
  computeProfileActivityAndStreaks,
  syncVerifiedXpAndBadges
} = require("./profile-v2");
const { safeMongoDiagnostic, safeMongoMessage } = require("./diagnostics");
const { createRequiredIndexes } = require("./mongo-indexes");
const { createAdminOnly, createAdminLoginHandler, createLogoutHandler } = require("./admin-auth");
const { validFirebaseUid, createMemberFirebaseLoginHandler, createMemberOnly } = require("./member-auth");
const { normalizeMemberEmail } = require("./member-allowlist");
const { approvedMemberForEmail, dashboardMemberMatchesApproved, approvedDashboardMemberForEmail, approvedIdentityConflictCategory } = require("./approved-member-mapping");
const { createMemberEmailLinkHandler } = require("./member-email-link");
const { requiredFirebaseClientConfig, createFirebaseTokenVerifier } = require("./firebase-auth");
const { createMongoRateLimit } = require("./mongo-rate-limit");
const { SESSION_TTL_SECONDS, createAdminSessionOptions } = require("./session-config");
const { sameOriginMutationOnly } = require("./request-security");
const { calculateTotalActiveDays, resolveTodayActivity, calculateTotalMemberPoints, publicSolvedStats, createMemberDashboardHandler } = require("./member-dashboard");
const { createPersonalProfileResolver } = require("./member-profiles");
const { publicProfile: publicCharacterVerseProfile, ensureProfile: ensureCharacterVerseProfile, saveAppearance: saveCharacterVerseAppearance, purchase: purchaseCharacterVerseItem } = require("./characterverse-profiles");
const { awardTrustedDaily, publicLedgerEntry } = require("./characterverse-rewards");
const { REFRESH_INTERVAL_MS, REQUEST_GAP_MS, RECENT_SUBMISSION_LIMIT, profileForMember, fetchProfile, fetchRecentSubmissions, inspectMemberActivity, effectiveActivityDate, trackerPosition, publicRecord } = require("./leetcode");
const { addActivityDays, nextActivityBoundaryMs } = require("./activity-date");
const { MAX_WEEKS, scheduledSlots } = require("./tracker-calendar");
const {
  DEFAULT_TIMEZONE,
  isValidYearMonth,
  normalizeTimeZone,
  currentDateInTimeZone,
  listMonthsBetween,
  monthDisplayLabel,
  resolveGroupStartDate,
  resolveMemberStartDate,
  scheduledSlotsForGroup,
  isConceptsScheduledForWeek,
  buildGroupScheduleSnapshot
} = require("./group-schedule");
const { persistSubmissionHistory, matchingActivitySubmissions, classifyFinalization, activityDatesToFinalize, manualFinalizationDecision, preserveFinalizationStatus, publicActivityRecord, ACTIVITY_LOCK_LEASE_MS, ACTIVITY_LOCK_HEARTBEAT_MS, acquireActivityLease, renewActivityLease, releaseActivityLease } = require("./activity-jobs");
const { buildRaceArenaState } = require("./arena-race");
const { createGroupRouter } = require("./group-routes");
const { createDailyWorkspaceService } = require("./daily-workspace");
const { createDailyWorkspaceRouter } = require("./daily-workspace-routes");
const { createAiCodeMentorService } = require("./ai-code-mentor");
const { createUnifiedMentorProvider } = require("./ai-code-mentor-provider");
const { createAiCodeMentorRouter } = require("./ai-code-mentor-routes");
const { createAlgorithmVisualizerService } = require("./algorithm-visualizer");
const { createAlgorithmVisualizerRouter } = require("./algorithm-visualizer-routes");
const { createCommunityLibraryService } = require("./community-library");
const { createCommunityLibraryRouter } = require("./community-library-routes");
const { createCodingRaceArenaService } = require("./coding-race-arena");
const { createCodingRaceArenaRouter } = require("./coding-race-arena-routes");
const { createLearningCoachProgressRouter } = require("./learning-coach-progress-routes");
const { createBattleService } = require("./games/battle/battle-service");
const { createGamesRouter } = require("./games-routes");
const { createExecutionProvider } = require("./code-execution-engine");
const { createQuestionBankService } = require("./games/quiz/question-bank");
const { createQuizService } = require("./games/quiz/quiz-service");
const { createQuizRouter } = require("./quiz-routes");
const { createMemoryService } = require("./memory-service");
const { createMemoryRouter } = require("./memory-routes");
const { createLogicalService } = require("./logical-service");
const { createLogicalRouter } = require("./logical-routes");
const { groupDailySubmissions, fetchLeetCodeQuestionDetail } = require("./daily-activity-helper");

const PAGES = ["overview", "daily", "concepts", "members", "arena", "report", "leaderboard", "visualizer", "library"];
const STATUSES = new Set(["blank", "done", "absent"]);
const PORT = Number(process.env.PORT) || 3000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const production = process.env.NODE_ENV === "production";
const app = express();
const mongo = createMongoClient();
let db;
let mongoConnectPromise;
let runtimeInitializationPromise;
let runtimeInitializationFailure;
let runtimeRetryAfter = 0;
let leetcodeRefreshPromise;
let leetcodeActivityCyclePromise;
let dailyWorkspaceSyncPromise;
let lastLeetcodeRefreshAt = 0;
const leetcodeActivityRefreshes = new Map();
const activityLockOwnerId = `${process.pid}:${crypto.randomUUID()}`;
const RUNTIME_RETRY_DELAY_MS = 5000;

function requireEnv(name) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
  return process.env[name];
}

function safeDiagnosticCode(error) {
  const candidate = error?.diagnosticCode ?? error?.code;
  if (typeof candidate === "string" && /^[A-Z][A-Z0-9_-]{0,39}$/.test(candidate)) return candidate;
  if (Number.isInteger(candidate)) return `MONGO_${candidate}`;
  if (typeof error?.name === "string" && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(error.name)) return error.name;
  return "UNKNOWN";
}

function logInitializationFailure(stage, error) {
  // Only fixed stage labels and sanitized error identifiers go to runtime logs.
  const fields = stage === "mongodb-connection"
    ? (error?.mongoDiagnostic || safeMongoDiagnostic(error))
    : { ...safeMongoDiagnostic(error), category: "initialization-error" };
  const indexOperation = error?.indexOperation;
  console.error("[dashboard-init] initialization failed", {
    stage, ...fields,
    message: safeMongoMessage(error),
    ...(indexOperation ? { indexOperation } : {})
  });
}

function createSessionSecret() {
  try {
    return requireEnv("SESSION_SECRET");
  } catch (error) {
    logInitializationFailure("configuration-validation", error);
    throw new Error("SESSION_SECRET is required.");
  }
}

function createMongoClient() {
  try {
    return new MongoClient(requireEnv("MONGODB_URI"), { maxPoolSize: 10, serverSelectionTimeoutMS: 10000 });
  } catch (error) {
    logInitializationFailure("configuration-validation", error);
    throw new Error("MONGODB_URI is missing or invalid.");
  }
}

function connectMongo() {
  if (!mongoConnectPromise) {
    mongoConnectPromise = mongo.connect().catch(error => {
      mongoConnectPromise = undefined;
      const failure = new Error("Could not connect to MongoDB. Check MONGODB_URI and database network access.");
      failure.mongoDiagnostic = safeMongoDiagnostic(error);
      throw failure;
    });
  }
  return mongoConnectPromise;
}

function initializeRuntime() {
  if (!runtimeInitializationPromise && runtimeInitializationFailure && Date.now() < runtimeRetryAfter) {
    return Promise.reject(runtimeInitializationFailure);
  }
  if (!runtimeInitializationPromise) {
    let stage = "configuration-validation";
    runtimeInitializationPromise = (async () => {
      const sessionSecret = requireEnv("SESSION_SECRET");
      if (sessionSecret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters.");
      if (/replace-with/i.test(sessionSecret)) throw new Error("Replace the example session secret with a private value before starting the server.");

      stage = "mongodb-connection";
      await connectMongo();
      db = mongo.db();
      stage = "mongodb-index-creation";
      await createRequiredIndexes(db);
      await dsaLogicalService.ensureSeeded().catch(err => {
        console.warn("[logical-building] startup seed warning:", err?.message || "seed deferred");
      });
      runtimeInitializationFailure = undefined;
      runtimeRetryAfter = 0;
    })().catch(error => {
      runtimeInitializationPromise = undefined;
      runtimeInitializationFailure = error;
      runtimeRetryAfter = Date.now() + RUNTIME_RETRY_DELAY_MS;
      logInitializationFailure(stage, error);
      throw error;
    });
  }
  return runtimeInitializationPromise;
}

function requireRuntime(req, res, next) {
  initializeRuntime().then(() => next()).catch(() => {
    if (!res.headersSent) res.status(503).json({ error: "Dashboard services are temporarily unavailable. Check server configuration and database connectivity." });
  });
}


function validState(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    !Array.isArray(value.members) || value.members.length > 500 ||
    !value.weeks || typeof value.weeks !== "object" || Array.isArray(value.weeks) ||
    !Number.isInteger(value.currentWeek) || value.currentWeek < 1 || value.currentWeek > MAX_WEEKS) return false;

  const ids = new Set();
  const names = new Set();
  for (const member of value.members) {
    if (!member || Object.keys(member).some(key => !["id", "name", "role", "email"].includes(key)) ||
      typeof member.id !== "string" || !/^[\w-]{1,100}$/.test(member.id) ||
      ids.has(member.id) || typeof member.name !== "string" || !member.name.trim() ||
      member.name.length > 60 || names.has(member.name.trim().toLocaleLowerCase()) ||
      typeof member.role !== "string" || member.role.length > 80 ||
      (member.email !== undefined && (normalizeMemberEmail(member.email) !== member.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member.email)))) return false;
    ids.add(member.id);
    names.add(member.name.trim().toLocaleLowerCase());
  }
  for (const [weekKey, week] of Object.entries(value.weeks)) {
    if (!/^(?:[1-9]|1[0-9]|2[0-7])$/.test(weekKey) || !week || typeof week !== "object" ||
      Object.keys(week).some(key => !["daily", "concepts"].includes(key)) ||
      !week.daily || typeof week.daily !== "object" || !week.concepts || typeof week.concepts !== "object") return false;
    for (const [id, values] of Object.entries(week.daily)) {
      if (!ids.has(id) || !Array.isArray(values) || values.length !== 6 || values.some(x => x !== null && !STATUSES.has(x))) return false;
    }
    for (const [id, values] of Object.entries(week.concepts)) {
      if (!ids.has(id) || !Array.isArray(values) || values.length !== 2 || values.some(x => x !== null && !STATUSES.has(x))) return false;
    }
  }
  return Object.keys(value).every(key => ["members", "weeks", "currentWeek"].includes(key));
}

function audit(req, action, affected) {
  db.collection("audit").insertOne({ at: new Date(), admin: req.session?.adminEmail || "system", action, affected }).catch(() => { });
}

function isAdminSession(req) {
  return req.session?.role === "admin" && typeof req.session?.adminEmail === "string";
}
const adminOnly = createAdminOnly(isAdminSession);
async function primaryAdminOnly(req, res, next) {
  try {
    const admin = await db.collection("admins").findOne({ _id: "primary", email: req.session.adminEmail }, { projection: { _id: 1 } });
    if (!admin) return res.status(403).json({ error: "Primary administrator permission required." });
    return next();
  } catch {
    return res.status(503).json({ error: "Administrator authorization is temporarily unavailable." });
  }
}
async function dashboardViewer(req, res, next) {
  if (isAdminSession(req)) return next();
  return memberOnly(req, res, next);
}

async function findDashboardMemberById(memberId) {
  const dashboard = await db.collection("dashboard").findOne({ _id: "shared" }, { projection: { members: 1 } });
  return dashboard?.members?.find(member => member.id === memberId) || null;
}

async function findDashboardMemberByEmail(email) {
  const normalizedEmail = normalizeMemberEmail(email);
  if (!normalizedEmail) return null;
  const dashboard = await db.collection("dashboard").findOne({ _id: "shared" }, { projection: { members: 1 } });
  return dashboard?.members?.find(member => normalizeMemberEmail(member.email) === normalizedEmail) || null;
}

function identityConflict(memberId, category) {
  // Do not include tokens, UIDs, emails, or request data in this diagnostic.
  console.warn("[member-auth] identity conflict", { category, memberId });
  const error = new Error("Identity mapping conflict.");
  error.status = 409;
  return error;
}

function missingApprovedMember() {
  const error = new Error("The approved account has no matching existing member record.");
  error.status = 404;
  return error;
}

async function findAndLinkApprovedGroupMember(email, firebaseUid, photoUrl) {
  const approved = approvedMemberForEmail(email);
  if (!approved) return null;
  const normalizedEmail = normalizeMemberEmail(email);
  const dashboard = await db.collection("dashboard").findOne({ _id: "shared" }, { projection: { members: 1 } });
  const member = approvedDashboardMemberForEmail(dashboard?.members || [], email);
  if (!member) throw missingApprovedMember();
  const emailMatches = (dashboard?.members || []).filter(candidate => normalizeMemberEmail(candidate.email) === normalizedEmail);
  const [otherEmailLink, linkByUid, existingLink] = await Promise.all([
    db.collection("memberAuthLinks").findOne({ email: normalizedEmail, _id: { $ne: member.id } }, { projection: { _id: 1 } }),
    db.collection("memberAuthLinks").findOne({ firebaseUid, deactivatedAt: { $exists: false } }, { projection: { _id: 1 } }),
    db.collection("memberAuthLinks").findOne({ _id: member.id })
  ]);
  const oldEmail = normalizeMemberEmail(member.email);
  const conflictCategory = approvedIdentityConflictCategory({ member, email: normalizedEmail, emailMatches, otherEmailLink, linkByUid, existingLink, firebaseUid });
  if (conflictCategory) throw identityConflict(member.id, conflictCategory);
  if (!oldEmail) {
    const linked = await db.collection("dashboard").updateOne({
      _id: "shared",
      members: { $elemMatch: { id: member.id, $or: [{ email: { $exists: false } }, { email: null }, { email: "" }] } }
    }, { $set: { "members.$.email": normalizedEmail, updatedAt: new Date() } });
    if (!linked.matchedCount) {
      const refreshed = await findDashboardMemberById(member.id);
      if (normalizeMemberEmail(refreshed?.email) !== normalizedEmail) throw identityConflict(member.id, "stored-email-mismatch");
    }
  }
  const now = new Date();
  const verifiedIdentity = { email: normalizedEmail, firebaseUid, lastVerifiedAt: now, linkedAt: existingLink?.linkedAt || now, sessionVersion: Number(existingLink?.sessionVersion) || 0 };
  if (typeof photoUrl === "string" && photoUrl) verifiedIdentity.photoUrl = photoUrl;
  try {
    await db.collection("memberAuthLinks").updateOne({ _id: member.id }, { $set: verifiedIdentity, $unset: { deactivatedAt: "" } }, { upsert: true });
  } catch (error) {
    if (error?.code === 11000) throw identityConflict(member.id, "duplicate-auth-link");
    throw error;
  }
  return { id: member.id, name: member.name, sessionVersion: verifiedIdentity.sessionVersion, created: false };
}

async function memberEmailIsAuthorized(email) {
  return Boolean(approvedMemberForEmail(email));
}

async function findActiveMemberById(memberId, firebaseUid, sessionVersion = 0) {
  const [member, link] = await Promise.all([
    findDashboardMemberById(memberId),
    db.collection("memberAuthLinks").findOne({ _id: memberId }, { projection: { firebaseUid: 1, deactivatedAt: 1, sessionVersion: 1 } })
  ]);
  if (member && link?.firebaseUid === firebaseUid && !link.deactivatedAt && (Number(link.sessionVersion) || 0) === (Number(sessionVersion) || 0)) {
    return { id: member.id, name: member.name, email: member.email || link.email || null, role: member.role, photoUrl: link.photoUrl || null, leetCodeUsername: profileForMember(member)?.username || null, legacy: true, groupMember: true };
  }
  const profile = await db.collection("memberProfiles").findOne({ _id: memberId, firebaseUid, deactivatedAt: { $exists: false } });
  if (!profile || (Number(profile.sessionVersion) || 0) !== (Number(sessionVersion) || 0)) return null;
  const activeMembership = await db.collection("groupMembers").findOne({ userId: memberId, status: "approved" });
  return {
    id: profile._id,
    name: profile.displayName,
    email: profile.email || null,
    role: activeMembership?.role === "owner" ? "Leader" : "Member",
    photoUrl: profile.photoUrl || null,
    leetCodeUsername: profile.leetCodeUsername || null,
    legacy: false,
    groupMember: Boolean(activeMembership)
  };
}

async function findActiveAdminMemberById(memberId, adminEmail) {
  const member = await findDashboardMemberById(memberId);
  if (!member || normalizeMemberEmail(member.email) !== normalizeMemberEmail(adminEmail)) return null;
  return { id: member.id, name: member.name, email: member.email || null, role: member.role, photoUrl: null, leetCodeUsername: profileForMember(member)?.username || null, legacy: true, groupMember: true };
}

const memberOnly = createMemberOnly({ findActiveMemberById, findActiveAdminMemberById });
const mongoRateLimit = createMongoRateLimit({ getCollection: () => db.collection("rateLimits"), secret: process.env.SESSION_SECRET, windowMs: RATE_WINDOW_MS });
const memberLoginLimit = mongoRateLimit("member-login", 8);
const dailyWorkspaceSyncLimit = mongoRateLimit("daily-workspace-sync", 4);
const aiMentorReviewLimit = mongoRateLimit("ai-code-mentor-review", 6);
const codingRaceExecutionLimit = mongoRateLimit("coding-race-execution", 15);
const resolvePersonalProfile = createPersonalProfileResolver({ collection: { updateOne: (...args) => db.collection("memberProfiles").updateOne(...args), findOne: (...args) => db.collection("memberProfiles").findOne(...args) } });
const dailyWorkspaceService = () => createDailyWorkspaceService({ db, fetchProfile, fetchRecentSubmissions, currentActivityDate, lockOwnerId: activityLockOwnerId });
const aiMentorNumber = (name, fallback, min, max) => { const value = Number(process.env[name]); return Number.isInteger(value) && value >= min && value <= max ? value : fallback; };
const aiCodeMentorService = () => createAiCodeMentorService({ db, provider: createUnifiedMentorProvider({ env: process.env }), dailyQuota: aiMentorNumber("AI_MENTOR_DAILY_QUOTA", 10, 1, 100), reviewRetentionDays: aiMentorNumber("AI_MENTOR_REVIEW_RETENTION_DAYS", 180, 1, 3650), sourceRetentionDays: aiMentorNumber("AI_MENTOR_SOURCE_RETENTION_DAYS", 30, 1, 365), maxSourceChars: Math.min(40_000, aiMentorNumber("AI_MENTOR_MAX_INPUT_TOKENS", 10_000, 1_000, 10_000) * 4), maxDescriptionChars: 8_000 });
const algorithmVisualizerService = () => createAlgorithmVisualizerService({ db, provider: createUnifiedMentorProvider({ env: process.env }) });
const communityLibraryService = () => createCommunityLibraryService({ db, provider: createUnifiedMentorProvider({ env: process.env }) });
const sharedExecutionProvider = createExecutionProvider(process.env);
(() => {
  let sanitizedHost = null;
  if (sharedExecutionProvider?.apiUrl) {
    try { sanitizedHost = new URL(sharedExecutionProvider.apiUrl).host; } catch { sanitizedHost = "invalid-url"; }
  }
  console.log("[ExecutionProvider] initialized", {
    providerClass: sharedExecutionProvider?.constructor?.name || "unknown",
    hasJudge0ApiUrl: Boolean(process.env.JUDGE0_API_URL),
    hasJudge0ApiKey: Boolean(process.env.JUDGE0_API_KEY),
    hasJudge0AuthToken: Boolean(process.env.JUDGE0_AUTH_TOKEN),
    endpointHost: sanitizedHost
  });
})();

const codingRaceArenaService = () => createCodingRaceArenaService({
  db,
  provider: createUnifiedMentorProvider({ env: process.env }),
  executionProvider: sharedExecutionProvider
});

const dsaBattleService = () => createBattleService({
  db,
  executionProvider: sharedExecutionProvider
});

const dsaQuizQuestionBank = () => createQuestionBankService({ db });
const dsaQuizService = () => createQuizService({
  db,
  questionBank: dsaQuizQuestionBank()
});
const dsaMemoryService = () => createMemoryService({ db });
const dsaLogicalUploadDir = path.join(__dirname, "uploads", "logical-puzzles");
const dsaLogicalService = createLogicalService({ getDb: () => db });

app.disable("x-powered-by");
app.set("trust proxy", (production || process.env.RENDER === "true") ? 1 : false);
app.use(helmet({ crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" }, contentSecurityPolicy: { directives: { "default-src": ["'self'"], "script-src": ["'self'", "https://www.gstatic.com", "https://apis.google.com"], "style-src": ["'self'", "'unsafe-inline'"], "img-src": ["'self'", "data:", "blob:"], "connect-src": ["'self'", "blob:", "https://identitytoolkit.googleapis.com", "https://securetoken.googleapis.com", "https://www.googleapis.com", "https://*.firebaseapp.com", "https://*.web.app"], "frame-src": ["'self'", "https://accounts.google.com", "https://*.firebaseapp.com", "https://*.web.app", "https://www.youtube-nocookie.com", "https://player.vimeo.com"], "media-src": ["'self'", "https:"], "object-src": ["'self'"], "frame-ancestors": ["'self'"] } } }));
app.use("/api/library/weekly-concepts/submit", express.raw({ type: "application/pdf", limit: "10500kb" }));
app.use("/api/library/weekly-concepts/submit", express.json({ limit: "15mb", strict: true }));
app.use(express.json({ limit: "1mb", strict: true }));
app.use("/api", (req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
// The public dashboard shell must not depend on either database readiness or
// session-store availability. It loads its protected data through /api.
const dashboardIndex = path.join(__dirname, "index.html");
function sendDashboardShell(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(dashboardIndex);
}
app.get(["/", "/index.html"], sendDashboardShell);
app.get(["/learning-coach", "/learning-coach/*path"], sendDashboardShell);
// Serve static /games/* assets BEFORE the /games SPA shell fallback so CSS/JS never return text/html.
app.use("/games", express.static(path.join(__dirname, "games"), {
  index: false,
  maxAge: production ? "1h" : 0,
  setHeaders: (res, filePath) => {
    if ((filePath.includes(`${path.sep}memory${path.sep}`) || filePath.includes(`${path.sep}logical${path.sep}`)) && (filePath.endsWith(".js") || filePath.endsWith(".css"))) {
      res.setHeader("Cache-Control", "no-cache, must-revalidate");
    }
  }
}));
app.use("/uploads/logical-puzzles", express.static(dsaLogicalUploadDir, {
  index: false,
  maxAge: production ? "7d" : 0,
  setHeaders: (res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
  }
}));
app.get(["/games", "/games/*path"], sendDashboardShell);
app.get("/profile/:memberId", (req, res) => {
  if (!/^[\w-]{1,100}$/.test(req.params.memberId)) return res.status(404).send("Profile not found.");
  return sendDashboardShell(req, res);
});
app.get("/style.css", (req, res) => res.sendFile(path.join(__dirname, "style.css")));
app.get("/favicon.ico", (_req, res) => {
  const icoPath = path.join(__dirname, "favicon.ico");
  if (fs.existsSync(icoPath)) return res.sendFile(icoPath);
  const publicIcoPath = path.join(__dirname, "public", "favicon.ico");
  if (fs.existsSync(publicIcoPath)) return res.sendFile(publicIcoPath);
  return res.status(204).end();
});
app.get("/activity-date.js", (req, res) => res.sendFile(path.join(__dirname, "activity-date.js")));
app.get("/firebase-client.js", (req, res) => res.sendFile(path.join(__dirname, "firebase-client.js")));
app.get("/learning-coach-roadmap-data.js", (req, res) => res.sendFile(path.join(__dirname, "learning-coach-roadmap-data.js")));
app.get("/learning-coach-fundamentals-data.js", (req, res) => res.sendFile(path.join(__dirname, "learning-coach-fundamentals-data.js")));
app.get("/learning-coach-arrays-data.js", (req, res) => res.sendFile(path.join(__dirname, "learning-coach-arrays-data.js")));
app.get("/learning-coach-strings-data.js", (req, res) => res.sendFile(path.join(__dirname, "learning-coach-strings-data.js")));
app.get("/learning-coach-practice-specs.js", (req, res) => res.sendFile(path.join(__dirname, "learning-coach-practice-specs.js")));
app.get("/script.js", (req, res) => res.sendFile(path.join(__dirname, "script.js")));
app.get("/dsa-world-3d.js", (req, res) => res.sendFile(path.join(__dirname, "public", "dsa-world-3d.js")));
app.get("/vendor/three.module.min.js", (_req, res, next) => {
  const builtPath = path.join(__dirname, "public", "vendor", "three.module.min.js");
  const localPath = path.join(__dirname, "characterverse", "node_modules", "three", "build", "three.module.min.js");
  const resolved = fs.existsSync(builtPath) ? builtPath : localPath;
  if (!fs.existsSync(resolved)) return next();
  res.type("application/javascript");
  return res.sendFile(resolved);
});
const FUNDAMENTALS_RESOURCE_FILES = new Set(["Programming_Fundamentals_Java.pptx"]);
app.get("/learning-resources/fundamentals/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!FUNDAMENTALS_RESOURCE_FILES.has(filename)) return next();
  const sourcePath = path.join(__dirname, "DSAverse_Learning_Library", "00_Programming_Fundamentals", filename);
  const publicPath = path.join(__dirname, "public", "learning-resources", "fundamentals", filename);
  const resolvedPath = fs.existsSync(sourcePath) ? sourcePath : publicPath;
  if (!fs.existsSync(resolvedPath)) return next();
  res.type("application/vnd.openxmlformats-officedocument.presentationml.presentation");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.sendFile(resolvedPath);
});
const ARRAYS_RESOURCE_FILES = new Set(["Arrays_Java_Learning.pptx"]);
app.get("/learning-resources/arrays/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!ARRAYS_RESOURCE_FILES.has(filename)) return next();
  const sourcePath = path.join(__dirname, "DSAverse_Learning_Library", "00_Arrays", filename);
  const publicPath = path.join(__dirname, "public", "learning-resources", "arrays", filename);
  const resolvedPath = fs.existsSync(sourcePath) ? sourcePath : publicPath;
  if (!fs.existsSync(resolvedPath)) return next();
  res.type("application/vnd.openxmlformats-officedocument.presentationml.presentation");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.sendFile(resolvedPath);
});
const STRINGS_RESOURCE_FILES = new Set(["Strings_Java_Learning.pptx"]);
app.get("/learning-resources/strings/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!STRINGS_RESOURCE_FILES.has(filename)) return next();
  const sourcePath = path.join(__dirname, "DSAverse_Learning_Library", "01_Strings", filename);
  const publicPath = path.join(__dirname, "public", "learning-resources", "strings", filename);
  const resolvedPath = fs.existsSync(sourcePath) ? sourcePath : publicPath;
  if (!fs.existsSync(resolvedPath)) return next();
  res.type("application/vnd.openxmlformats-officedocument.presentationml.presentation");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.sendFile(resolvedPath);
});
const HASHING_RESOURCE_FILES = new Set(["HashMap_CPP.pdf", "HashMap_Java.pdf", "HashMap_Python.pdf"]);
app.get("/learning-resources/hashing/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!HASHING_RESOURCE_FILES.has(filename)) return next();
  res.type("application/pdf");
  return res.sendFile(path.join(__dirname, "public", "learning-resources", "hashing", filename));
});
const TWO_POINTERS_RESOURCE_FILES = new Set(["TwoPointers_CPP.pdf", "TwoPointers_Java.pdf", "TwoPointers_Python.pdf"]);
app.get("/learning-resources/two-pointers/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!TWO_POINTERS_RESOURCE_FILES.has(filename)) return next();
  res.type("application/pdf");
  return res.sendFile(path.join(__dirname, "public", "learning-resources", "two-pointers", filename));
});
const LINKED_LISTS_RESOURCE_FILES = new Set(["LinkedList_CPP.pdf", "LinkedList_Java.pdf", "LinkedList_Python.pdf"]);
app.get("/learning-resources/linked-lists/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!LINKED_LISTS_RESOURCE_FILES.has(filename)) return next();
  res.type("application/pdf");
  return res.sendFile(path.join(__dirname, "public", "learning-resources", "linked-lists", filename));
});
const BINARY_SEARCH_RESOURCE_FILES = new Set(["BinarySearch_CPP.pdf", "BinarySearch_Java.pdf", "BinarySearch_Python.pdf"]);
app.get("/learning-resources/binary-search/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!BINARY_SEARCH_RESOURCE_FILES.has(filename)) return next();
  res.type("application/pdf");
  return res.sendFile(path.join(__dirname, "public", "learning-resources", "binary-search", filename));
});
const { THEORY_PDF_CATALOG } = require("./learning-coach-theory-pdfs");
const { ARRAYS_PDF_CATALOG } = require("./learning-coach-arrays-pdfs");
const { FUNDAMENTALS_STRINGS_PDF_CATALOG } = require("./learning-coach-fundamentals-strings-pdfs");
const PILOT_LEARNING_PDF_FILES = new Set([
  "01-programming-fundamentals-java.pdf",
  "02-arrays-complete-guide.pdf",
  "03-strings-complete-guide.pdf"
]);
const THEORY_PDF_ALLOWED_PATHS = new Set([
  ...THEORY_PDF_CATALOG.map((e) => `${e.folder}/${e.filename}`),
  ...ARRAYS_PDF_CATALOG.map((e) => `${e.folder}/${e.filename}`),
  ...FUNDAMENTALS_STRINGS_PDF_CATALOG.map((e) => `${e.folder}/${e.filename}`)
]);
app.get("/learning-pdfs/:folder/:filename", (req, res, next) => {
  const key = `${req.params.folder}/${req.params.filename}`;
  if (!THEORY_PDF_ALLOWED_PATHS.has(key)) return next();
  const pdfPath = path.join(__dirname, "public", "learning-pdfs", req.params.folder, req.params.filename);
  if (!fs.existsSync(pdfPath)) return next();
  res.type("application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${req.params.filename}"`);
  return res.sendFile(pdfPath);
});
app.get("/learning-pdfs/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!PILOT_LEARNING_PDF_FILES.has(filename)) return next();
  const pdfPath = path.join(__dirname, "public", "learning-pdfs", filename);
  if (!fs.existsSync(pdfPath)) return next();
  res.type("application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
  return res.sendFile(pdfPath);
});
const APPROVED_VIDEO_COVER_FILES = new Set([
  "basic-sorting-cover.svg",
  "merge-sort-cover.svg",
  "quick-sort-cover.svg",
  "binary-search-cover.svg",
  "hashmap-cover.svg",
  "linked-lists-cover.svg",
  "stack-cover.svg",
  "queue-cover.svg",
  "trees-fundamentals-cover.svg",
  "tree-traversal-cover.svg",
  "heap-priority-queue-cover.svg",
  "graph-traversal-cover.svg"
]);
app.get("/video-covers/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!APPROVED_VIDEO_COVER_FILES.has(filename)) return next();
  const sourcePath = path.join(__dirname, "video-covers", filename);
  const publicPath = path.join(__dirname, "public", "video-covers", filename);
  const resolvedPath = fs.existsSync(sourcePath) ? sourcePath : publicPath;
  if (!fs.existsSync(resolvedPath)) return next();
  res.type("image/svg+xml");
  return res.sendFile(resolvedPath);
});
const APPROVED_LEARNING_VIDEO_FILES = new Set([
  "basic_sorting.mp4",
  "binary-search.mp4",
  "graph_treversal.mp4",
  "hashmap_exp.mp4",
  "heap_priority_queue.mp4",
  "linked-lists-explained.mp4",
  "merge_sort.mp4",
  "queue-explained.mp4",
  "quick_sort.mp4",
  "stack-explained.mp4",
  "trees-explained.mp4",
  "tree_traversal.mp4"
]);
app.get("/learning-videos/:filename", (req, res, next) => {
  const filename = req.params.filename;
  if (!APPROVED_LEARNING_VIDEO_FILES.has(filename)) return next();
  const sourcePath = path.join(__dirname, "dsavideos", filename);
  const publicPath = path.join(__dirname, "public", "learning-videos", filename);
  const resolvedPath = fs.existsSync(sourcePath) ? sourcePath : publicPath;
  if (!fs.existsSync(resolvedPath)) return next();
  res.type("video/mp4");
  return res.sendFile(resolvedPath);
});
const characterVersePublicDir = path.join(__dirname, "public", "characterverse");
const characterVerseEmbedPublicDir = path.join(__dirname, "public", "characterverse-embed");
app.use("/characterverse", express.static(characterVersePublicDir, { index: false, maxAge: production ? "1h" : 0 }));
app.use("/characterverse-embed", express.static(characterVerseEmbedPublicDir, { index: false, maxAge: production ? "1h" : 0 }));

const sessionMiddleware = session(createAdminSessionOptions({
  secret: createSessionSecret(),
  store: MongoStore.create({ client: mongo, collectionName: "sessions", ttl: SESSION_TTL_SECONDS, autoRemove: "disabled" }),
  production
}));
const loginLimit = mongoRateLimit("admin-login", 8);
// Firebase client config depends only on public environment variables, not MongoDB or sessions.
app.get("/api/firebase-config", (req, res) => {
  const config = requiredFirebaseClientConfig();
  if (!config) return res.status(503).json({ error: "Google sign-in is not configured. Set FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID, and FIREBASE_APP_ID." });
  res.json(config);
});
// SameSite cookies help prevent CSRF; reject cross-origin state-changing requests too.
// Static dashboard documents are intentionally available during a dependency
// outage; their data requests remain readiness-gated below.
app.use("/api", requireRuntime);
app.use("/api", (req, res, next) => {
  sessionMiddleware(req, res, err => {
    if (!err) return next();
    if (typeof err.message === "string" && /unable to find the session to touch/i.test(err.message)) {
      return next();
    }
    console.error("[session] store error", { code: safeDiagnosticCode(err) });
    if (res.headersSent) return next(err);
    return res.status(503).json({ error: "Session service is temporarily unavailable. Please retry." });
  });
});
app.use("/api", sameOriginMutationOnly);
// Group data is additive and group-scoped. Existing dashboard endpoints remain
// unchanged until the later tracker migration explicitly moves them.
app.use("/api/groups", createGroupRouter({
  getDb: () => db,
  memberOnly,
  dashboardViewer,
  isAdminSession,
  invitationSecret: process.env.GROUP_INVITATION_SECRET || process.env.SESSION_SECRET,
  audit
}));
app.use("/api", createDailyWorkspaceRouter({
  memberOnly,
  serviceFor: dailyWorkspaceService,
  manualSyncLimit: dailyWorkspaceSyncLimit,
  getDb: () => db,
  audit
}));
app.use("/api/ai-code-mentor", createAiCodeMentorRouter({
  memberOnly,
  serviceFor: aiCodeMentorService,
  reviewRateLimit: aiMentorReviewLimit,
  audit
}));
app.use("/api/algorithm-visualizer", createAlgorithmVisualizerRouter({
  memberOnly,
  serviceFor: algorithmVisualizerService,
  analysisRateLimit: aiMentorReviewLimit,
  audit
}));
app.use("/api/library", createCommunityLibraryRouter({
  memberOnly,
  serviceFor: communityLibraryService,
  aiRateLimit: aiMentorReviewLimit,
  audit
}));
app.use("/api/races", createCodingRaceArenaRouter({
  memberOnly,
  serviceFor: codingRaceArenaService,
  executionRateLimit: codingRaceExecutionLimit,
  audit
}));
app.use("/api/learning-coach", createLearningCoachProgressRouter({
  getDb: () => db,
  memberOnly
}));
app.use("/api/games/logical", createLogicalRouter({
  memberOnly,
  adminOnly,
  logicalServiceFor: () => dsaLogicalService,
  uploadDir: dsaLogicalUploadDir
}));
app.use("/api/games/memory", createMemoryRouter({
  memberOnly,
  getDb: () => db,
  memoryServiceFor: dsaMemoryService
}));
app.use("/api/games/quiz", createQuizRouter({
  memberOnly,
  adminOnly,
  getDb: () => db,
  quizServiceFor: dsaQuizService,
  questionBankFor: dsaQuizQuestionBank
}));
app.use("/api/games", createGamesRouter({
  memberOnly,
  getDb: () => db,
  battleServiceFor: dsaBattleService,
  isAdminSession
}));

app.get("/api/session", async (req, res) => {
  if (isAdminSession(req)) {
    const member = await findActiveAdminMemberById(req.session.memberId, req.session.adminEmail);
    return res.json({ authenticated: true, role: "admin", member, pages: PAGES.map(page => ({ page, public: false })) });
  }
  if (req.session?.role === "member") {
    const member = await findActiveMemberById(req.session.memberId, req.session.firebaseUid, req.session.memberSessionVersion);
    if (member) return res.json({ authenticated: true, role: "member", member });
    req.session.destroy(() => { });
  }
  res.json({ authenticated: false, role: null, pages: PAGES.map(page => ({ page, public: false })) });
});

const adminLogin = createAdminLoginHandler({
  findAdmin: email => db.collection("admins").findOne({ _id: "primary", email }),
  comparePassword: (password, hash) => bcrypt.compare(password, hash),
  dummyPasswordHash: () => "$2a$12$C6UzMDM.H6dfI/f/IKcEe.7le6Q5D3e6WbJ5nG3DqR3u8YrlAnHpe",
  resolveMember: async email => findDashboardMemberByEmail(email)
});
app.post("/api/admin/login", loginLimit, adminLogin);

const memberLogin = createMemberFirebaseLoginHandler({
  verifyIdToken: createFirebaseTokenVerifier(),
  isAuthorizedEmail: memberEmailIsAuthorized,
  canRegister: () => process.env.MEMBER_SELF_REGISTRATION !== "false",
  logStage: (stage, outcome) => console.info("[member-auth]", { stage, outcome }),
  resolveMember: async ({ firebaseUid, email, displayName, photoUrl, groupAuthorized }) => {
    const normalizedEmail = normalizeMemberEmail(email);
    if (groupAuthorized) {
      const approvedMember = await findAndLinkApprovedGroupMember(email, firebaseUid, photoUrl);
      if (approvedMember) return approvedMember;
    }
    const link = await db.collection("memberAuthLinks").findOne({ firebaseUid, deactivatedAt: { $exists: false } });
    if (link) {
      if (link.email && normalizeMemberEmail(link.email) !== normalizedEmail) {
        const conflict = new Error("Firebase UID is already linked to another email.");
        conflict.status = 409;
        throw conflict;
      }
      const member = await findDashboardMemberById(link._id);
      if (!member) return null;
      const verifiedIdentity = { email: normalizedEmail, lastVerifiedAt: new Date() };
      if (typeof photoUrl === "string" && photoUrl) verifiedIdentity.photoUrl = photoUrl;
      await db.collection("memberAuthLinks").updateOne({ _id: link._id, firebaseUid }, { $set: verifiedIdentity });
      return { id: member.id, name: member.name, sessionVersion: link.sessionVersion, created: false };
    }
    const otherAuthLink = await db.collection("memberAuthLinks").findOne({ email: normalizedEmail, firebaseUid: { $ne: firebaseUid } });
    if (otherAuthLink) {
      const conflict = new Error("This email is already associated with another member account.");
      conflict.status = 409;
      throw conflict;
    }
    const otherProfile = await db.collection("memberProfiles").findOne({ email: normalizedEmail, firebaseUid: { $ne: firebaseUid }, deactivatedAt: { $exists: false } });
    if (otherProfile) {
      const conflict = new Error("This email is already associated with another personal account.");
      conflict.status = 409;
      throw conflict;
    }
    const existingProfileByUid = await db.collection("memberProfiles").findOne({ firebaseUid, deactivatedAt: { $exists: false } });
    if (existingProfileByUid && existingProfileByUid.email && normalizeMemberEmail(existingProfileByUid.email) !== normalizedEmail) {
      const conflict = new Error("Firebase UID is already associated with a different email.");
      conflict.status = 409;
      throw conflict;
    }
    const legacyMember = groupAuthorized ? await findDashboardMemberByEmail(email) : null;
    if (legacyMember) {
      const existingLink = await db.collection("memberAuthLinks").findOne({ _id: legacyMember.id });
      if (existingLink?.firebaseUid && existingLink.firebaseUid !== firebaseUid) return null;
      const now = new Date();
      const verifiedIdentity = { firebaseUid, email: normalizedEmail, lastVerifiedAt: now, linkedAt: existingLink?.linkedAt || now, sessionVersion: Number(existingLink?.sessionVersion) || 0 };
      if (typeof photoUrl === "string" && photoUrl) verifiedIdentity.photoUrl = photoUrl;
      await db.collection("memberAuthLinks").updateOne({ _id: legacyMember.id }, { $set: verifiedIdentity, $unset: { deactivatedAt: "" } }, { upsert: true });
      return { id: legacyMember.id, name: legacyMember.name, sessionVersion: verifiedIdentity.sessionVersion, created: false };
    }
    const id = `member-${crypto.createHash("sha256").update(firebaseUid).digest("hex").slice(0, 32)}`;
    const { profile, created } = await resolvePersonalProfile({ id, firebaseUid, email: normalizedEmail, displayName, photoUrl });
    return profile ? { id: profile._id, name: profile.displayName, sessionVersion: profile.sessionVersion, created } : null;
  }
});
app.post("/api/member/login", memberLoginLimit, memberLogin);

app.get("/api/profile/:memberId", async (req, res, next) => {
  if (isAdminSession(req)) return next();
  return memberOnly(req, res, next);
}, async (req, res) => {
  const memberId = req.params.memberId;
  if (!/^[\w-]{1,100}$/.test(memberId)) return res.status(400).json({ error: "Profile not found." });
  const isOwner = !isAdminSession(req) && req.member?.id === memberId;
  if (!isAdminSession(req) && !req.member?.id) return res.status(401).json({ error: "Authentication required." });
  let requesterGroupIds = [];
  if (!isAdminSession(req) && !isOwner) {
    const requesterMemberships = await db.collection("groupMembers").find(
      { userId: req.member.id, status: "approved" },
      { projection: { groupId: 1 } }
    ).toArray();
    requesterGroupIds = requesterMemberships.map(m => m.groupId).filter(Boolean);
    if (!requesterGroupIds.length) {
      return res.status(403).json({ error: "You can only view your own profile or a group member's public profile." });
    }
  }

  try {
    let member = await findDashboardMemberById(memberId);
    let personal = null;
    let groupMemberDoc = null;
    if (!member) {
      const groupFilter = !isAdminSession(req) && !isOwner
        ? { userId: memberId, status: "approved", groupId: { $in: requesterGroupIds } }
        : { userId: memberId, status: "approved" };
      groupMemberDoc = await db.collection("groupMembers").findOne(groupFilter);
      if (groupMemberDoc) {
        member = { id: memberId, name: groupMemberDoc.displayName || "Member" };
      }
    } else if (!isAdminSession(req) && !isOwner) {
      // Verify target shares at least one approved group with the requester (never trust groupMember flag globally).
      const sharedMembership = await db.collection("groupMembers").findOne({
        userId: memberId,
        status: "approved",
        groupId: { $in: requesterGroupIds }
      });
      if (!sharedMembership) member = null;
    }
    if (!member && isOwner) personal = await db.collection("memberProfiles").findOne({ _id: memberId, firebaseUid: req.session.firebaseUid, deactivatedAt: { $exists: false } });
    if (!isAdminSession(req) && !isOwner && !member) return res.status(403).json({ error: "You can only view group member profiles." });
    if (!member) {
      const personalFilter = isOwner
        ? { _id: memberId, firebaseUid: req.session.firebaseUid, deactivatedAt: { $exists: false } }
        : { _id: memberId, deactivatedAt: { $exists: false } };
      personal = await db.collection("memberProfiles").findOne(personalFilter);
    }
    if (!member && !personal) return res.status(404).json({ error: "Profile not found." });

    const [
      mergedLc,
      initialProfileRecord,
      cvDoc,
      ledgerRows,
      activeMembership,
      anyMembership
    ] = await Promise.all([
      loadMergedLeetCodeMap(db, [memberId]),
      db.collection("leetcodeProfiles").findOne(
        { _id: memberId },
        { projection: { username: 1, stats: 1, status: 1, lastFetchedAt: 1 } }
      ),
      ensureCharacterVerseProfile(db.collection("characterVerseProfiles"), memberId).catch(() => null),
      db.collection("characterVerseRewardLedger")
        .find({ memberId, status: "applied" })
        .sort({ appliedAt: -1, createdAt: -1 })
        .limit(100)
        .toArray()
        .catch(() => []),
      (req.session?.activeGroupId && (isAdminSession(req) || isOwner || requesterGroupIds.includes(req.session.activeGroupId)))
        ? db.collection("groupMembers").findOne({ groupId: req.session.activeGroupId, userId: memberId, status: "approved" }).catch(() => null)
        : Promise.resolve(null),
      db.collection("groupMembers").findOne(
        !isAdminSession(req) && !isOwner
          ? { userId: memberId, status: "approved", groupId: { $in: requesterGroupIds } }
          : { userId: memberId, status: "approved" }
      ).catch(() => null)
    ]);

    const mergedEntry = mergedLc.get(memberId);
    const username = mergedEntry?.username
      || (member ? profileForMember(member)?.username || null : null)
      || personal?.leetCodeUsername
      || null;

    let profileRecord = initialProfileRecord;
    if (profileRecord && username && profileRecord.username && profileRecord.username.toLowerCase() !== username.toLowerCase()) {
      profileRecord = null;
    }
    let rawStats = (profileRecord?.status === "Success" ? profileRecord.stats : null)
      || (mergedEntry?.stats || null);
    let stats = publicSolvedStats(rawStats);
    if (!stats && username) {
      try {
        const fetched = await fetchProfile(username);
        if (fetched?.status === "Success" && fetched.stats) {
          rawStats = fetched.stats;
          stats = publicSolvedStats(rawStats);
          if (stats) {
            const fetchedAt = new Date();
            await db.collection("leetcodeProfiles").updateOne(
              { _id: memberId },
              { $set: { _id: memberId, memberId, username, status: "Success", stats: fetched.stats, lastFetchedAt: fetchedAt } },
              { upsert: true }
            );
            profileRecord = { username, stats: fetched.stats, status: "Success", lastFetchedAt: fetchedAt };
          }
        }
      } catch { }
    }

    const isAdminOwner = isAdminSession(req) && (req.session?.memberId === memberId || (member && normalizeMemberEmail(member.email) === normalizeMemberEmail(req.session.adminEmail)));
    const canViewDaily = isOwner || isAdminOwner;

    let dailyActivity = null;
    if (canViewDaily) {
      const today = currentActivityDate();
      const user = req.member || { id: memberId, leetCodeUsername: username };
      const service = dailyWorkspaceService();
      const forceSync = req.query.sync === "1" || req.query.sync === "true" || req.query.refresh === "1";

      let workspaceData = null;
      try {
        if (forceSync && username) {
          try {
            await service.sync(user);
          } catch (syncErr) {
            console.warn("[profile-daily] force sync error", syncErr?.message);
          }
        }
        workspaceData = await service.workspaceFor(user, today);

        if (!workspaceData?.workspace && username && !forceSync) {
          try {
            await service.sync(user);
            workspaceData = await service.workspaceFor(user, today);
          } catch (syncErr) {
            console.warn("[profile-daily] initial sync error", syncErr?.message);
          }
        }
      } catch (wsErr) {
        console.warn("[profile-daily] workspace lookup error", wsErr?.message);
      }

      const submissionsList = [];
      if (workspaceData?.workspace?.submissions) {
        submissionsList.push(...workspaceData.workspace.submissions);
      }

      try {
        const persisted = await db.collection("leetcodeSubmissions").find({
          memberId,
          activityDate: today
        }).sort({ timestamp: -1 }).toArray();

        for (const row of persisted) {
          const id = row.submissionId || String(row.timestamp);
          const alreadyExists = submissionsList.some(s =>
            (s.submissionId && s.submissionId === id) ||
            (s.problemSlug && s.problemSlug === row.problemIdentifier && Math.abs(new Date(s.submittedAt).getTime() - new Date(row.submittedAt).getTime()) < 2000)
          );
          if (!alreadyExists) {
            submissionsList.push({
              id: row._id,
              submissionId: row.submissionId,
              problemTitle: row.title,
              problemSlug: row.problemIdentifier && /^[a-z0-9-]+$/.test(row.problemIdentifier) ? row.problemIdentifier : (row.titleSlug || null),
              problemUrl: row.problemIdentifier ? `https://leetcode.com/problems/${encodeURIComponent(row.problemIdentifier)}/` : null,
              language: row.language,
              verdict: row.verdict,
              submittedAt: row.submittedAt,
              difficulty: row.difficulty || null
            });
          }
        }
      } catch (dbErr) {
        console.warn("[profile-daily] leetcodeSubmissions query error", dbErr?.message);
      }

      const uniqueSlugs = [...new Set(submissionsList.map(s => s.problemSlug || s.titleSlug).filter(Boolean))];
      const detailsMap = {};
      await Promise.all(uniqueSlugs.map(async slug => {
        let detail = null;
        if (db) {
          try {
            detail = await db.collection("leetcodeProblems").findOne({ _id: slug });
          } catch { }
        }
        if (!detail) {
          detail = await fetchLeetCodeQuestionDetail(slug);
          if (detail && db) {
            try {
              await db.collection("leetcodeProblems").updateOne(
                { _id: slug },
                { $set: { _id: slug, ...detail, updatedAt: new Date() } },
                { upsert: true }
              );
            } catch { }
          }
        }
        if (detail) detailsMap[slug] = detail;
      }));

      const questions = groupDailySubmissions(submissionsList, detailsMap);

      dailyActivity = {
        date: today,
        timezone: "Asia/Kolkata",
        lastSyncedAt: workspaceData?.workspace?.lastSyncedAt || null,
        syncStatus: workspaceData?.workspace?.syncStatus || (username ? "ready" : "unlinked"),
        syncError: workspaceData?.workspace?.syncError || null,
        totalSubmissions: submissionsList.length,
        questionsCount: questions.length,
        acceptedCount: questions.filter(q => q.hasAccepted).length,
        questions
      };
    }

    let monthlyOverview = null;
    let streaks = null;
    let heatmap = [];
    let xpData = null;
    let badges = [];
    let showcaseBadges = [];
    let recentActivity = [];
    let profileGroup = null;
    let profileGroupDoc = null;
    let profileMemberRecord = null;

    try {
      const profileMembership = activeMembership || anyMembership;
      const profileGroupId = profileMembership?.groupId || (member ? "legacy-dsa-group" : null);
      if (profileGroupId) {
        const [foundGroup, foundGroupDoc] = await Promise.all([
          db.collection("groups").findOne({ _id: profileGroupId }),
          getGroupDashboardDocument(db, profileGroupId, [])
        ]);
        profileGroup = foundGroup;
        if (profileGroup) {
          const tz = normalizeTimeZone(profileGroup.timezone, DEFAULT_TIMEZONE);
          const todayInTz = currentDateInTimeZone(tz, new Date());
          const currentYm = todayInTz.slice(0, 7);
          profileMemberRecord = profileMembership
            ? {
              id: memberId,
              name: profileMembership.displayName || member?.name || "Member",
              joinedAt: profileMembership.joinedAt,
              joinedDate: profileMembership.joinedDate,
              legacy: Boolean(profileMembership.legacy)
            }
            : { id: memberId, name: member?.name || "Member", legacy: profileGroupId === "legacy-dsa-group" };
          const memberStartDate = resolveMemberStartDate(profileMemberRecord, profileGroup);
          const firstMonth = memberStartDate.slice(0, 7) <= currentYm ? memberStartDate.slice(0, 7) : currentYm;
          const availableMonths = listMonthsBetween(firstMonth, currentYm).map(ym => ({
            month: ym,
            label: monthDisplayLabel(ym)
          }));
          const requestedMonth = typeof req.query.month === "string" && isValidYearMonth(req.query.month) ? req.query.month : currentYm;
          const selectedMonth = availableMonths.some(m => m.month === requestedMonth) ? requestedMonth : currentYm;
          profileGroupDoc = foundGroupDoc;
          const summary = scoreMemberMonth({
            yearMonth: selectedMonth,
            weeks: profileGroupDoc?.weeks || {},
            group: profileGroup,
            member: profileMemberRecord,
            upToDateIso: selectedMonth === currentYm ? todayInTz : null,
            todayIso: todayInTz
          });

          // Monthly streak (longest consecutive eligible done run in selected month)
          let mRun = 0;
          let monthlyStreak = 0;
          for (const d of (summary?.days || [])) {
            if (!d.eligible) continue;
            if (d.status === "done") {
              mRun += 1;
              if (mRun > monthlyStreak) monthlyStreak = mRun;
            } else if (d.date < todayInTz) {
              mRun = 0;
            }
          }

          // Monthly rank (archived snapshot if past month, else live)
          let monthlyRank = null;
          let monthlyParticipants = null;
          try {
            if (selectedMonth < currentYm) {
              const snap = await db.collection("monthlySnapshots").findOne({ _id: `${profileGroupId}:${selectedMonth}` });
              if (snap?.members) {
                const row = snap.members.find(r => r.id === memberId);
                monthlyRank = row?.rank ?? null;
                monthlyParticipants = snap.participants ?? snap.members.length;
              }
            }
            if (monthlyParticipants === null) {
              const groupMembers = await db.collection("groupMembers").find({ groupId: profileGroupId, status: "approved" }).toArray();
              const mRows = buildMonthlyLeaderboardRows({
                yearMonth: selectedMonth,
                group: profileGroup,
                groupMembers,
                groupDoc: profileGroupDoc,
                upToDateIso: selectedMonth === currentYm ? todayInTz : null,
                todayIso: todayInTz
              });
              const row = mRows.find(r => r.id === memberId);
              monthlyRank = row?.rank ?? null;
              monthlyParticipants = mRows.length;
            }
          } catch { }

          monthlyOverview = {
            groupId: profileGroupId,
            groupName: (profileGroup.name && profileGroup.name.trim()) ? profileGroup.name.trim() : "DSA Group",
            timezone: tz,
            currentMonth: currentYm,
            selectedMonth,
            availableMonths,
            monthlyStreak,
            monthlyRank,
            monthlyParticipants,
            finalized: selectedMonth < currentYm,
            note: (summary?.completedDays === 0 && dailyActivity?.acceptedCount > 0)
              ? "Group daily tasks are finalized separately from raw LeetCode submissions."
              : null,
            ...summary
          };

          const activity = computeProfileActivityAndStreaks({
            memberId,
            group: profileGroup,
            member: profileMemberRecord,
            weeks: profileGroupDoc?.weeks || {},
            now: new Date()
          });
          streaks = {
            currentStreak: activity.currentStreak,
            longestStreak: activity.longestStreak,
            totalActiveDays: activity.totalActiveDays,
            totalDailyCompleted: activity.totalDailyCompleted,
            totalConceptsCompleted: activity.totalConceptsCompleted,
            totalTasksCompleted: activity.totalTasksCompleted
          };
          heatmap = activity.heatmap;

          let hasGoldenMonth = false;
          for (const m of availableMonths) {
            if (m.month >= currentYm) continue;
            const pastSummary = scoreMemberMonth({
              yearMonth: m.month,
              weeks: profileGroupDoc?.weeks || {},
              group: profileGroup,
              member: profileMemberRecord,
              todayIso: todayInTz
            });
            if (pastSummary && pastSummary.eligibleDays > 0 && pastSummary.completionRate === 100) {
              hasGoldenMonth = true;
              break;
            }
          }

          const synced = await syncVerifiedXpAndBadges(db, {
            memberId,
            activity,
            hasGoldenMonth,
            now: new Date()
          });
          xpData = synced.xp;
          badges = synced.badges;
          showcaseBadges = synced.showcaseBadges;

          for (const date of activity.completedDates.slice(-10)) {
            recentActivity.push({
              type: "daily",
              title: "Daily DSA Task Completed",
              detail: date,
              date,
              xp: 25
            });
          }
          for (const c of activity.conceptCompletions.slice(-6)) {
            recentActivity.push({
              type: "concept",
              title: `Weekly Concept Completed (Week ${c.weekNumber})`,
              detail: c.date,
              date: c.date,
              xp: 40
            });
          }
          for (const b of badges.filter(x => x.unlocked && x.unlockedAt)) {
            recentActivity.push({
              type: "badge",
              title: `Badge Unlocked: ${b.name}`,
              detail: `${b.tier.toUpperCase()} tier`,
              date: String(b.unlockedAt).slice(0, 10),
              xp: b.tier === "gold" ? 200 : b.tier === "silver" ? 100 : 50
            });
          }
        }
      }
    } catch { }

    let coins = {
      balance: cvDoc?.wallet?.coins ?? 0,
      lifetimeEarned: 0,
      lifetimeSpent: 0,
      transactions: []
    };
    try {
      let earned = 0;
      let spent = 0;
      for (const row of ledgerRows) {
        const amt = Number(row.amount) || 0;
        if (amt >= 0) earned += amt;
        else spent += Math.abs(amt);
      }
      coins = {
        balance: cvDoc?.wallet?.coins ?? 0,
        lifetimeEarned: earned,
        lifetimeSpent: spent,
        transactions: ledgerRows.slice(0, 12).map(publicLedgerEntry)
      };
      for (const tx of coins.transactions.slice(0, 8)) {
        const date = (tx.appliedAt || tx.createdAt) ? new Date(tx.appliedAt || tx.createdAt).toISOString().slice(0, 10) : null;
        if (date) {
          const categoryLabel = tx.category ? String(tx.category).replace(/-/g, " ") : "Wallet transaction";
          recentActivity.push({
            type: tx.amount >= 0 ? "coin-reward" : "coin-purchase",
            title: tx.reason || (tx.amount >= 0 ? "Coins Earned" : "Item Purchased"),
            detail: `${categoryLabel} · ${date}`,
            date,
            coins: tx.amount
          });
        }
      }
    } catch { }

    recentActivity.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    recentActivity = recentActivity.slice(0, 18);

    res.json({
      id: memberId,
      name: member?.name || personal?.displayName || "Member",
      email: isAdminSession(req) || isOwner ? member?.email || personal?.email || null : null,
      leetCodeUsername: username,
      profileUrl: username ? `https://leetcode.com/u/${encodeURIComponent(username)}/` : null,
      stats,
      statsSource: stats ? "LeetCode public profile" : null,
      statsUpdatedAt: stats ? profileRecord.lastFetchedAt || null : null,
      statsUnavailable: Boolean(username && !stats),
      characterVerse: cvDoc?.appearance ? { appearance: cvDoc.appearance } : null,
      dailyActivity,
      monthlyOverview,
      streaks,
      heatmap,
      xp: xpData,
      badges,
      showcaseBadges,
      coins,
      recentActivity
    });
  } catch {
    res.status(503).json({ error: "Profile data is temporarily unavailable." });
  }
});

app.put("/api/profile/:memberId/showcase", async (req, res, next) => {
  if (isAdminSession(req)) return next();
  return memberOnly(req, res, next);
}, async (req, res) => {
  const memberId = req.params.memberId;
  if (!/^[\w-]{1,100}$/.test(memberId)) return res.status(400).json({ error: "Profile not found." });
  const isOwner = !isAdminSession(req) && req.member?.id === memberId;
  const member = isAdminSession(req) ? await findDashboardMemberById(memberId) : null;
  const isAdminOwner = isAdminSession(req) && (req.session?.memberId === memberId || (member && normalizeMemberEmail(member.email) === normalizeMemberEmail(req.session.adminEmail)));
  if (!isOwner && !isAdminOwner) return res.status(403).json({ error: "You can only customize your own badge showcase." });
  const badgeIds = Array.isArray(req.body?.badgeIds)
    ? [...new Set(req.body.badgeIds.filter(id => typeof id === "string" && /^[\w-]{1,60}$/.test(id)))].slice(0, 3)
    : null;
  if (!badgeIds) return res.status(400).json({ error: "Provide up to 3 valid badge IDs." });
  try {
    const xpProfile = await db.collection("memberXpProfiles").findOne({ _id: memberId });
    const unlocked = xpProfile?.unlockedBadges || {};
    const validIds = badgeIds.filter(id => Boolean(unlocked[id]));
    await db.collection("memberXpProfiles").updateOne(
      { _id: memberId },
      { $set: { showcaseBadges: validIds, updatedAt: new Date() } },
      { upsert: true }
    );
    return res.json({ showcaseBadges: validIds });
  } catch {
    return res.status(503).json({ error: "Could not save badge showcase." });
  }
});




app.put("/api/admin/members/:memberId/firebase-link", adminOnly, async (req, res) => {
  const memberId = req.params.memberId;
  const firebaseUid = req.body?.firebaseUid;
  if (!/^[\w-]{1,100}$/.test(memberId) || !validFirebaseUid(firebaseUid) || req.body?.identityVerified !== true) {
    return res.status(400).json({ error: "Confirm the member's identity and provide a valid Firebase UID." });
  }
  if (!await findDashboardMemberById(memberId)) return res.status(404).json({ error: "Member not found." });
  try {
    const existing = await db.collection("memberAuthLinks").findOne({ firebaseUid });
    if (existing && existing._id !== memberId) return res.status(409).json({ error: "This Google account is already linked to another member." });
    await db.collection("memberAuthLinks").updateOne({ _id: memberId }, {
      $set: { firebaseUid, linkedAt: new Date(), linkedBy: req.session.adminEmail },
      $unset: { deactivatedAt: "" },
      $inc: { sessionVersion: 1 }
    }, { upsert: true });
    audit(req, "member-firebase-linked", memberId);
    res.json({ ok: true });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: "This Google account is already linked to another member." });
    res.status(503).json({ error: "Member linking is temporarily unavailable." });
  }
});

const memberEmailLink = createMemberEmailLinkHandler({
  findDashboardMemberById,
  findDashboardMemberByEmail,
  findOtherAuthLinkByEmail: (email, memberId) => db.collection("memberAuthLinks").findOne({ email, _id: { $ne: memberId } }, { projection: { _id: 1 } }),
  updateDashboardMemberEmail: async (memberId, email) => {
    const result = await db.collection("dashboard").updateOne({ _id: "shared", "members.id": memberId }, { $set: { "members.$.email": email, updatedAt: new Date() } });
    return result.matchedCount > 0;
  },
  updateAuthLinkEmail: (memberId, email) => db.collection("memberAuthLinks").updateOne({ _id: memberId }, { $set: { email } }),
  audit
});
app.put("/api/admin/members/:memberId/email-link", adminOnly, primaryAdminOnly, memberEmailLink);

app.post("/api/logout", createLogoutHandler({ secure: production }));

// The complete tracker is reserved for admins; viewer routes below return page projections.
app.get("/api/data", adminOnly, async (req, res) => {
  const document = await db.collection("dashboard").findOne({ _id: "shared" });
  if (!document) return res.status(404).json({ error: "Shared dashboard data has not been initialized. An admin must import the existing backup." });
  const legacyGroup = await db.collection("groups").findOne({ _id: "legacy-dsa-group" });
  const legacyGroupObj = legacyGroup || { _id: "legacy-dsa-group", legacy: true, timezone: "Asia/Kolkata", groupStartDate: "2026-08-01" };
  const schedule = buildGroupScheduleSnapshot(legacyGroupObj);
  const legacyMembers = await db.collection("groupMembers").find({ groupId: "legacy-dsa-group", status: "approved" }).toArray();
  const legacyMemberMap = new Map(legacyMembers.map(m => [m.userId, m]));
  const profiles = await db.collection("leetcodeProfiles").find({}).toArray();
  const cacheById = new Map(profiles.map(profile => [profile.memberId, profile]));
  const links = await db.collection("memberAuthLinks").find({ _id: { $in: document.members.map(member => member.id) } }, { projection: { deactivatedAt: 1 } }).toArray();
  const linkById = new Map(links.map(link => [link._id, link]));
  const memberFirebaseStatus = Object.fromEntries(document.members.map(member => [member.id, Boolean(linkById.get(member.id) && !linkById.get(member.id).deactivatedAt)]));
  const members = document.members.map(({ id, name, role, email }) => {
    const gm = legacyMemberMap.get(id);
    const joinedDate = gm ? resolveMemberStartDate(gm, legacyGroupObj) : schedule.groupStartDate;
    return {
      id,
      name,
      role,
      ...(email ? { email } : {}),
      joinedAt: gm?.joinedAt || null,
      joinedDate
    };
  });
  res.json({
    members, weeks: document.weeks, currentWeek: document.currentWeek, schedule, memberFirebaseStatus, leetcode: Object.fromEntries(document.members.map(member => {
      const profile = profileForMember(member);
      return profile ? [member.id, publicRecord(cacheById.get(member.id), profile, member.id)] : null;
    }).filter(Boolean))
  });
});

async function resolveAuthorizedGroupContext(req, db, { requiredRole = null, allowEmpty = false } = {}) {
  const isAdmin = isAdminSession(req);
  const isMember = (req.session?.role === "member" && typeof req.session.memberId === "string") || Boolean(req.member?.id);
  if (!isAdmin && !isMember) {
    const error = new Error("Authentication required.");
    error.status = 401;
    error.code = "AUTHENTICATION_REQUIRED";
    throw error;
  }

  const userId = req.member?.id || req.session?.memberId;
  let targetGroupId = req.query?.groupId || req.headers?.["x-group-id"] || req.session?.activeGroupId;

  if (!targetGroupId && userId) {
    const activeM = await db.collection("groupMembers").findOne({ userId, status: "approved" });
    if (activeM) {
      targetGroupId = activeM.groupId;
    } else if (isAdmin) {
      targetGroupId = "legacy-dsa-group";
    }
  }

  if (!targetGroupId) {
    if (allowEmpty) {
      return { groupId: null, group: null, membership: null, groupMembers: [] };
    }
    const error = new Error("Group membership required.");
    error.status = 403;
    error.code = "GROUP_MEMBERSHIP_REQUIRED";
    throw error;
  }

  let membership = null;
  if (!isAdmin) {
    membership = await db.collection("groupMembers").findOne({ groupId: targetGroupId, userId, status: "approved" });
    if (!membership) {
      const error = new Error("You are not an authorized member of this group.");
      error.status = 403;
      error.code = "GROUP_MEMBERSHIP_REQUIRED";
      throw error;
    }
    if (requiredRole === "owner" && membership.role !== "owner") {
      const error = new Error("Group owner permission required.");
      error.status = 403;
      error.code = "GROUP_OWNER_REQUIRED";
      throw error;
    }
  } else {
    membership = await db.collection("groupMembers").findOne({ groupId: targetGroupId, userId, status: "approved" })
      || { groupId: targetGroupId, userId, role: "owner", status: "approved" };
  }

  const group = await db.collection("groups").findOne({ _id: targetGroupId });
  if (!group) {
    const error = new Error("Group not found.");
    error.status = 404;
    error.code = "GROUP_NOT_FOUND";
    throw error;
  }

  const groupMembers = await db.collection("groupMembers")
    .find({ groupId: targetGroupId, status: "approved" })
    .sort({ joinedAt: 1 })
    .toArray();

  if (req.session) {
    req.session.activeGroupId = targetGroupId;
  }

  return { groupId: targetGroupId, group, membership, groupMembers };
}

async function getGroupDashboardDocument(db, groupId, groupMembers) {
  if (groupId === "legacy-dsa-group") {
    const doc = await db.collection("dashboard").findOne({ _id: "legacy-dsa-group" })
      || await db.collection("dashboard").findOne({ _id: "shared" });
    if (doc) return doc;
  } else {
    const doc = await db.collection("dashboard").findOne({ _id: groupId });
    if (doc) return doc;
  }
  const newDoc = {
    _id: groupId,
    groupId,
    currentWeek: 1,
    members: (groupMembers || []).map(m => ({
      id: m.userId,
      name: m.displayName,
      role: m.role === "owner" ? "Leader" : "Member"
    })),
    weeks: {},
    createdAt: new Date(),
    updatedAt: new Date()
  };
  try {
    await db.collection("dashboard").insertOne(newDoc);
  } catch (err) {
    if (err.code !== 11000) throw err;
  }
  return newDoc;
}

async function loadMergedLeetCodeMap(db, memberIds) {
  const map = new Map();
  if (!Array.isArray(memberIds) || !memberIds.length) return map;
  const [profiles, connections] = await Promise.all([
    db.collection("leetcodeProfiles").find({ _id: { $in: memberIds } }).toArray(),
    db.collection("leetcodeConnections").find({ _id: { $in: memberIds } }).toArray()
  ]);
  for (const p of profiles) {
    if (p?.username) {
      map.set(p._id, {
        username: p.username,
        profileUrl: `https://leetcode.com/u/${encodeURIComponent(p.username)}/`,
        stats: p.stats || null
      });
    }
  }
  for (const c of connections) {
    if (c?.connectionStatus === "active" && c.leetcodeUsername) {
      const existing = map.get(c._id);
      map.set(c._id, {
        username: c.leetcodeUsername,
        profileUrl: `https://leetcode.com/u/${encodeURIComponent(c.leetcodeUsername)}/`,
        stats: existing?.username?.toLowerCase() === c.leetcodeUsername.toLowerCase() ? (existing.stats || null) : null
      });
    } else if (c?.connectionStatus === "disconnected") {
      map.delete(c._id);
    }
  }
  return map;
}

app.get("/api/member/shared-data", memberOnly, async (req, res) => {
  try {
    const { groupId, group, membership, groupMembers } = await resolveAuthorizedGroupContext(req, db);
    const document = await getGroupDashboardDocument(db, groupId, groupMembers);
    const memberIds = groupMembers.map(m => m.userId);
    const mergedLc = await loadMergedLeetCodeMap(db, memberIds);
    const leetcode = Object.fromEntries([...mergedLc.entries()]);
    const groupDisplayName = (group.name && group.name.trim()) ? group.name.trim() : "Unnamed Group";
    res.json({
      groupId,
      groupName: groupDisplayName,
      legacy: Boolean(group.legacy),
      role: membership?.role || null,
      schedule: buildGroupScheduleSnapshot(group),
      members: document.members.map(({ id, name, role }) => ({ id, name, role })),
      weeks: document.weeks || {},
      currentWeek: document.currentWeek || 1,
      leetcode
    });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, code: error.code });
  }
});

app.get("/api/page-data/:page", dashboardViewer, async (req, res) => {
  const page = req.params.page;
  if (!PAGES.includes(page)) return res.status(404).json({ error: "Page not found." });
  const weekNumber = Number(req.query.week);
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > MAX_WEEKS) return res.status(400).json({ error: "Choose a valid week." });

  let groupCtx;
  try {
    groupCtx = await resolveAuthorizedGroupContext(req, db, { allowEmpty: true });
  } catch (err) {
    return res.status(err.status || 403).json({ error: err.message, code: err.code });
  }

  const { groupId, group, membership, groupMembers } = groupCtx;
  if (!groupId || !groupMembers.length) {
    return res.json({
      page,
      week: weekNumber,
      groupId: null,
      groupName: null,
      userRole: null,
      groupStatus: null,
      legacy: false,
      schedule: null,
      scheduledSlots: [0, 1, 2, 3, 4, 5],
      members: [],
      participants: 0,
      qualified: 0,
      highest: 0,
      statuses: page === "report" ? { daily: {}, concepts: {} } : {},
      leetcode: {},
      summary: [],
      arena: { racers: [], targetMilestone: 100 }
    });
  }

  const groupDoc = await getGroupDashboardDocument(db, groupId, groupMembers);
  const members = groupMembers.map(m => ({
    id: m.userId,
    name: m.displayName,
    role: m.role === "owner" ? "Leader" : "Member",
    rawRole: m.role,
    joinedAt: m.joinedAt,
    joinedDate: resolveMemberStartDate(m, group),
    legacy: Boolean(m.legacy)
  }));
  const memberIds = members.map(m => m.id);

  const savedWeek = groupDoc.weeks?.[String(weekNumber)] || { daily: {}, concepts: {} };
  const daily = id => Array.from({ length: 6 }, (_, i) => STATUSES.has(savedWeek.daily?.[id]?.[i]) ? savedWeek.daily[id][i] : "blank");
  const concepts = id => Array.from({ length: 2 }, (_, i) => STATUSES.has(savedWeek.concepts?.[id]?.[i]) ? savedWeek.concepts[id][i] : "blank");
  const schedule = buildGroupScheduleSnapshot(group);
  const workSlots = scheduledSlotsForGroup(weekNumber, group);
  const conceptsScheduled = isConceptsScheduledForWeek(weekNumber, group);
  const possible = workSlots.length + (conceptsScheduled ? 2 : 0);

  const rows = buildWeeklyLeaderboardRows({ weekNumber, group, groupMembers, groupDoc });

  const groupDisplayName = (group.name && group.name.trim()) ? group.name.trim() : "Unnamed Group";

  if (page === "daily") {
    const date = typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : null;
    const storedActivity = date ? await db.collection("leetcodeActivity").findOne({ _id: date }, { projection: { _id: 0 } }) : null;
    const activityDate = currentActivityDate();
    const previousActivityDate = addActivityDays(activityDate, -1);
    const [collectionJob, finalizationJob] = await Promise.all([
      db.collection("leetcodeActivityJobs").findOne({ _id: activityDate }, { projection: { _id: 0 } }),
      db.collection("leetcodeActivityJobs").findOne({ _id: previousActivityDate }, { projection: { _id: 0 } })
    ]);
    const isAdmin = isAdminSession(req);
    const currentCollection = date === activityDate ? collectionJob?.collection : null;
    const rawActivity = storedActivity || (currentCollection ? {
      date: activityDate,
      lastSuccessfulAt: currentCollection.collectedAt || null,
      summary: {
        membersChecked: currentCollection.membersChecked,
        verifiedAttempts: currentCollection.verifiedAttempts,
        unableToVerify: currentCollection.unableToVerify,
        trackerUpdateFailures: Object.values(currentCollection.statuses || {}).filter(item => item?.trackerUpdateFailed || (item?.status === "Attempt verified" && item.updated === false && /tracker update failed/i.test(item.detail || ""))).length
      },
      statuses: currentCollection.statuses || {}
    } : null);

    let scopedActivity = null;
    if (rawActivity) {
      const scopedStatuses = {};
      let verifiedCount = 0;
      let unableCount = 0;
      let failureCount = 0;
      for (const mId of memberIds) {
        if (rawActivity.statuses && rawActivity.statuses[mId]) {
          scopedStatuses[mId] = rawActivity.statuses[mId];
          if (rawActivity.statuses[mId].status === "Attempt verified") verifiedCount++;
          else if (rawActivity.statuses[mId].status === "Unable to verify") unableCount++;
          if (rawActivity.statuses[mId].trackerUpdateFailed) failureCount++;
        }
      }
      scopedActivity = {
        date: rawActivity.date,
        lastSuccessfulAt: rawActivity.lastSuccessfulAt,
        summary: {
          membersChecked: memberIds.length,
          verifiedAttempts: verifiedCount,
          unableToVerify: unableCount,
          trackerUpdateFailures: failureCount
        },
        statuses: scopedStatuses
      };
    }

    const safeSummary = publicActivityRecord(scopedActivity)?.summary || {};
    const trackingSummary = {
      activityDate: scopedActivity?.date || date || activityDate,
      lastSuccessfulAt: scopedActivity?.lastSuccessfulAt || null,
      verifiedAttempts: safeSummary.verifiedAttempts || 0,
      unableToVerify: safeSummary.unableToVerify || 0,
      trackerUpdateFailures: safeSummary.trackerUpdateFailures || 0
    };
    return res.json({
      page,
      groupId,
      groupName: groupDisplayName,
      legacy: Boolean(group.legacy),
      userRole: membership?.role || null,
      schedule,
      scheduledSlots: workSlots,
      week: weekNumber,
      date,
      activity: isAdmin ? scopedActivity : publicActivityRecord(scopedActivity),
      trackingSummary,
      activityDate,
      previousActivityDate,
      collectionJob: isAdmin ? collectionJob?.collection || null : null,
      finalizationJob: isAdmin ? finalizationJob?.finalization || null : null,
      members,
      statuses: Object.fromEntries(members.map(member => [member.id, daily(member.id)]))
    });
  }

  if (page === "concepts") {
    return res.json({
      page,
      groupId,
      groupName: groupDisplayName,
      legacy: Boolean(group.legacy),
      userRole: membership?.role || null,
      schedule,
      scheduledSlots: workSlots,
      conceptsScheduled,
      week: weekNumber,
      members,
      statuses: Object.fromEntries(members.map(member => [member.id, concepts(member.id)]))
    });
  }

  if (page === "members") {
    const mergedLc = await loadMergedLeetCodeMap(db, memberIds);
    const linkDocs = await db.collection("memberAuthLinks").find({ _id: { $in: memberIds } }, { projection: { deactivatedAt: 1 } }).toArray();
    const linkById = new Map(linkDocs.map(link => [link._id, link]));
    const pageMembers = groupMembers.map(m => ({
      id: m.userId,
      name: m.displayName,
      role: m.role === "owner" ? "Leader" : "Member",
      rawRole: m.role,
      joinedAt: m.joinedAt,
      ...(isAdminSession(req) ? { firebaseLinked: Boolean(linkById.get(m.userId) && !linkById.get(m.userId).deactivatedAt) } : {})
    }));
    return res.json({
      page,
      groupId,
      groupName: groupDisplayName,
      legacy: Boolean(group.legacy),
      userRole: membership?.role || null,
      schedule,
      members: pageMembers,
      leetcode: Object.fromEntries([...mergedLc.entries()])
    });
  }

  if (page === "leaderboard") {
    const cvDocs = await db.collection("characterVerseProfiles").find({ _id: { $in: memberIds } }).toArray();
    const cvMap = new Map(cvDocs.map(doc => [doc._id, doc]));
    const mode = req.query.mode === "month" ? "month" : "week";
    const tz = normalizeTimeZone(group.timezone, DEFAULT_TIMEZONE);
    const todayInTz = currentDateInTimeZone(tz, new Date());
    const currentYm = todayInTz.slice(0, 7);
    const groupStartDate = resolveGroupStartDate(group);
    const firstYm = groupStartDate.slice(0, 7) <= currentYm ? groupStartDate.slice(0, 7) : currentYm;
    const availableMonths = listMonthsBetween(firstYm, currentYm).map(ym => ({
      month: ym,
      label: monthDisplayLabel(ym)
    }));

    if (mode === "month") {
      const requestedMonth = typeof req.query.month === "string" && isValidYearMonth(req.query.month) ? req.query.month : currentYm;
      const targetMonth = availableMonths.some(m => m.month === requestedMonth) ? requestedMonth : currentYm;
      const isPastMonth = targetMonth < currentYm;
      let monthlyRows;
      let finalized = false;

      if (isPastMonth) {
        let snapshot = await db.collection("monthlySnapshots").findOne({ _id: `${groupId}:${targetMonth}` });
        if (!snapshot) {
          const fin = await finalizeMonthlySnapshot(db, {
            group,
            groupMembers,
            groupDoc,
            yearMonth: targetMonth,
            finalizedBy: "catch-up"
          });
          snapshot = fin?.snapshot || null;
        }
        monthlyRows = Array.isArray(snapshot?.members)
          ? snapshot.members
          : buildMonthlyLeaderboardRows({ yearMonth: targetMonth, group, groupMembers, groupDoc, todayIso: todayInTz });
        finalized = Boolean(snapshot);
      } else {
        monthlyRows = buildMonthlyLeaderboardRows({
          yearMonth: targetMonth,
          group,
          groupMembers,
          groupDoc,
          upToDateIso: todayInTz,
          todayIso: todayInTz
        });
      }

      const enrichedMonthlyRows = monthlyRows.map(row => ({
        ...row,
        characterVerse: cvMap.get(row.id)?.appearance ? { appearance: cvMap.get(row.id).appearance } : null
      }));

      return res.json({
        page,
        mode: "month",
        month: targetMonth,
        monthLabel: monthDisplayLabel(targetMonth),
        finalized,
        availableMonths,
        groupId,
        groupName: groupDisplayName,
        legacy: Boolean(group.legacy),
        userRole: membership?.role || null,
        schedule,
        scheduledSlots: workSlots,
        week: weekNumber,
        members: enrichedMonthlyRows,
        participants: enrichedMonthlyRows.length,
        qualified: enrichedMonthlyRows.filter(row => row.qualified).length,
        highest: enrichedMonthlyRows.length ? Math.max(...enrichedMonthlyRows.map(r => r.completionRate ?? 0)) : 0
      });
    }

    const enrichedRows = rows.map(row => ({
      ...row,
      characterVerse: cvMap.get(row.id)?.appearance ? { appearance: cvMap.get(row.id).appearance } : null
    }));
    return res.json({
      page,
      mode: "week",
      availableMonths,
      groupId,
      groupName: groupDisplayName,
      legacy: Boolean(group.legacy),
      userRole: membership?.role || null,
      schedule,
      scheduledSlots: workSlots,
      week: weekNumber,
      members: enrichedRows,
      participants: rows.length,
      qualified: rows.filter(row => row.qualified).length,
      highest: rows.length ? rows[0].score : 0
    });
  }

  if (page === "overview") {
    const summary = rows.map(row => ({ name: row.name, dailyDone: row.dailyDone, conceptsDone: row.conceptsDone, overallDone: row.score, percent: row.percent }));
    return res.json({
      page,
      groupId,
      groupName: groupDisplayName,
      groupStatus: group.status || "active",
      legacy: Boolean(group.legacy),
      userRole: membership?.role || null,
      schedule,
      scheduledSlots: workSlots,
      week: weekNumber,
      participants: rows.length,
      dailyDone: rows.reduce((n, row) => n + row.dailyDone, 0),
      conceptsDone: rows.reduce((n, row) => n + row.conceptsDone, 0),
      summary
    });
  }

  if (page === "arena") {
    const [mergedLc, cvDocs] = await Promise.all([
      loadMergedLeetCodeMap(db, memberIds),
      db.collection("characterVerseProfiles").find({ _id: { $in: memberIds } }).toArray()
    ]);
    const cvMap = new Map(cvDocs.map(doc => [doc._id, doc]));
    const groupRacers = members.map(m => ({
      id: m.id,
      name: m.name,
      leetCodeUsername: mergedLc.get(m.id)?.username || null
    }));
    const arena = buildRaceArenaState(groupRacers, mergedLc, cvMap);
    arena.groupId = groupId;
    arena.groupName = groupDisplayName;
    return res.json({
      page,
      groupId,
      groupName: groupDisplayName,
      legacy: Boolean(group.legacy),
      userRole: membership?.role || null,
      schedule,
      week: weekNumber,
      arena
    });
  }

  if (page === "report") {
    return res.json({
      page,
      groupId,
      groupName: groupDisplayName,
      legacy: Boolean(group.legacy),
      userRole: membership?.role || null,
      schedule,
      scheduledSlots: workSlots,
      week: weekNumber,
      members,
      statuses: {
        daily: Object.fromEntries(members.map(member => [member.id, daily(member.id)])),
        concepts: Object.fromEntries(members.map(member => [member.id, concepts(member.id)]))
      }
    });
  }
});

app.get("/api/arena/live", dashboardViewer, async (req, res) => {
  try {
    const { groupId, group, groupMembers } = await resolveAuthorizedGroupContext(req, db);
    const memberIds = groupMembers.map(m => m.userId);
    const [mergedLc, cvDocs] = await Promise.all([
      loadMergedLeetCodeMap(db, memberIds),
      db.collection("characterVerseProfiles").find({ _id: { $in: memberIds } }).toArray()
    ]);
    const cvMap = new Map(cvDocs.map(doc => [doc._id, doc]));
    const groupRacers = groupMembers.map(m => ({
      id: m.userId,
      name: m.displayName,
      leetCodeUsername: mergedLc.get(m.userId)?.username || null
    }));
    const arena = buildRaceArenaState(groupRacers, mergedLc, cvMap);
    arena.groupId = groupId;
    arena.groupName = (group.name && group.name.trim()) ? group.name.trim() : "Unnamed Group";
    res.json(arena);
  } catch (error) {
    res.status(error.status || 503).json({ error: error.message || "Race arena standings are temporarily unavailable." });
  }
});

app.post("/api/data", adminOnly, async (req, res) => {
  if (!validState(req.body)) return res.status(400).json({ error: "Dashboard data failed validation." });
  const targetGroupId = req.query.groupId || req.body?.groupId || "legacy-dsa-group";
  const group = await db.collection("groups").findOne({ _id: targetGroupId });
  if (!group) return res.status(404).json({ error: "Group not found." });
  const targetDocId = targetGroupId === "legacy-dsa-group" ? "shared" : targetGroupId;
  const dashboard = db.collection("dashboard");
  const previous = await dashboard.findOne({ _id: targetDocId });
  if (previous?.members?.length > 0 && req.body.members.length === 0) {
    return res.status(409).json({ error: "Refusing to overwrite existing group members with an empty list." });
  }
  const existingMembers = new Map((previous?.members || []).map(member => [member.id, member]));
  const incomingMembers = req.body.members.map(member => existingMembers.get(member.id)?.email ? { ...member, email: existingMembers.get(member.id).email } : member);
  const removedIds = [...existingMembers.keys()].filter(id => !incomingMembers.some(member => member.id === id));
  await dashboard.updateOne({ _id: targetDocId }, { $set: { members: incomingMembers, weeks: req.body.weeks, currentWeek: req.body.currentWeek, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  if (removedIds.length) await db.collection("memberAuthLinks").updateMany({ _id: { $in: removedIds } }, { $set: { deactivatedAt: new Date() }, $inc: { sessionVersion: 1 } });
  audit(req, "save-dashboard", targetDocId);
  res.json({ ok: true });
});

app.get("/api/member/progress", memberOnly, async (req, res) => {
  const weekNumber = Number(req.query.week);
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > MAX_WEEKS) return res.status(400).json({ error: "Choose a valid week." });
  try {
    const { groupId, group, groupMembers } = await resolveAuthorizedGroupContext(req, db);
    const dashboard = await getGroupDashboardDocument(db, groupId, groupMembers);
    const week = dashboard?.weeks?.[String(weekNumber)] || {};
    const daily = Array.from({ length: 6 }, (_, slot) => STATUSES.has(week.daily?.[req.member.id]?.[slot]) ? week.daily[req.member.id][slot] : "blank");
    const concepts = Array.from({ length: 2 }, (_, slot) => STATUSES.has(week.concepts?.[req.member.id]?.[slot]) ? week.concepts[req.member.id][slot] : "blank");
    const myMembership = groupMembers.find(m => m.userId === req.member.id);
    res.json({
      member: { id: req.member.id, name: req.member.name, role: myMembership?.role === "owner" ? "Leader" : "Member" },
      groupId,
      schedule: buildGroupScheduleSnapshot(group),
      week: weekNumber,
      daily,
      concepts,
      scheduledSlots: scheduledSlotsForGroup(weekNumber, group)
    });
  } catch (error) {
    res.status(error.status || 403).json({ error: error.message });
  }
});

app.get("/api/member/group", memberOnly, async (req, res) => {
  try {
    const { groupId, groupMembers } = await resolveAuthorizedGroupContext(req, db);
    const memberIds = groupMembers.map(m => m.userId);
    const mergedLc = await loadMergedLeetCodeMap(db, memberIds);
    const members = groupMembers.map(m => ({
      id: m.userId,
      name: m.displayName,
      role: m.role === "owner" ? "Leader" : "Member",
      leetCodeUsername: mergedLc.get(m.userId)?.username || null
    }));
    res.json({ groupId, members });
  } catch (error) {
    res.status(error.status || 403).json({ error: error.message });
  }
});

app.get("/api/member/dashboard", memberOnly, createMemberDashboardHandler({
  loadMemberDashboard: async (memberId, member) => {
    const username = member.leetCodeUsername || profileForMember(member)?.username || null;
    const profileRecord = username ? await db.collection("leetcodeProfiles").findOne({ _id: memberId, username }, { projection: { stats: 1, status: 1 } }) : null;
    return {
      leetCodeUsername: username,
      questionsSolved: profileRecord?.status === "Success" ? profileRecord.stats?.total : null,
      easySolved: profileRecord?.status === "Success" ? profileRecord.stats?.easy : null,
      mediumSolved: profileRecord?.status === "Success" ? profileRecord.stats?.medium : null,
      hardSolved: profileRecord?.status === "Success" ? profileRecord.stats?.hard : null
    };
  }
}));

// CharacterVerse always resolves the owner from the authenticated session.
// No route or request body may select another member's profile.
app.get("/api/characterverse/me", memberOnly, async (req, res) => {
  try {
    const profile = await ensureCharacterVerseProfile(db.collection("characterVerseProfiles"), req.member.id);
    res.json(publicCharacterVerseProfile(profile));
  } catch {
    res.status(503).json({ error: "CharacterVerse profile is temporarily unavailable." });
  }
});

app.get("/api/characterverse/me/rewards", memberOnly, async (req, res) => {
  try {
    const [profile, entries] = await Promise.all([
      ensureCharacterVerseProfile(db.collection("characterVerseProfiles"), req.member.id),
      db.collection("characterVerseRewardLedger").find({ memberId: req.member.id, status: "applied" }).sort({ appliedAt: -1, createdAt: -1 }).limit(100).toArray()
    ]);
    const history = entries.map(publicLedgerEntry);
    const totalEarned = entries.filter(entry => entry.transactionType === "reward").reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
    const totalSpent = entries.filter(entry => entry.transactionType === "purchase").reduce((sum, entry) => sum + Math.abs(Number(entry.amount) || 0), 0);
    res.json({ balance: profile.wallet?.coins ?? 0, totalEarned, totalSpent, history });
  } catch {
    res.status(503).json({ error: "CharacterVerse reward history is temporarily unavailable." });
  }
});

app.put("/api/characterverse/me/appearance", memberOnly, async (req, res) => {
  try {
    const result = await saveCharacterVerseAppearance(db.collection("characterVerseProfiles"), req.member.id, req.body);
    if (result.error) return res.status(400).json({ error: "Invalid CharacterVerse appearance update." });
    res.json(publicCharacterVerseProfile(result.profile));
  } catch {
    res.status(503).json({ error: "CharacterVerse appearance could not be saved." });
  }
});

app.post("/api/characterverse/me/purchases/:kind/:itemId", memberOnly, async (req, res) => {
  const { kind, itemId } = req.params;
  if (!["vehicle", "upgrade", "character", "outfit"].includes(kind) || !/^[a-z0-9-]{1,80}$/.test(itemId)) return res.status(400).json({ error: "Unknown CharacterVerse item." });
  try {
    const result = await purchaseCharacterVerseItem(db.collection("characterVerseProfiles"), req.member.id, kind, itemId, new Date(), db.collection("characterVerseRewardLedger"));
    if (result.error === "UNKNOWN_ITEM") return res.status(404).json({ error: "CharacterVerse item was not found." });
    if (result.error === "ALREADY_OWNED") return res.status(409).json({ error: "You already own this item." });
    if (result.error === "REQUIRES_VEHICLE") return res.status(409).json({ error: "Unlock the matching vehicle before its upgrade." });
    if (result.error === "INSUFFICIENT_COINS") return res.status(409).json({ error: "You do not have enough coins." });
    res.json(publicCharacterVerseProfile(result.profile));
  } catch {
    res.status(503).json({ error: "CharacterVerse purchase could not be completed." });
  }
});

app.put("/api/member/profile", memberOnly, (_req, res) => res.status(403).json({ error: "Member Mode is read-only." }));
app.post("/api/member/progress", memberOnly, (_req, res) => res.status(403).json({ error: "Member Mode is read-only." }));
async function refreshLeetCodeProfiles({ force = false } = {}) {
  if (leetcodeRefreshPromise) return leetcodeRefreshPromise;
  if (!force && Date.now() - lastLeetcodeRefreshAt < REFRESH_INTERVAL_MS) return { skipped: true };
  leetcodeRefreshPromise = (async () => {
    const locks = db.collection("jobLocks");
    const lockToken = crypto.randomUUID();
    const now = new Date();
    try {
      await locks.updateOne({ _id: "leetcode-refresh", $or: [{ expiresAt: { $lt: now } }, { expiresAt: { $exists: false } }] },
        { $set: { token: lockToken, expiresAt: new Date(Date.now() + 3 * 60 * 1000) } }, { upsert: true });
    } catch (error) {
      if (error.code === 11000) return { skipped: true, inProgress: true };
      throw error;
    }
    const acquired = await locks.findOne({ _id: "leetcode-refresh", token: lockToken });
    if (!acquired) return { skipped: true, inProgress: true };
    try {
      const document = await db.collection("dashboard").findOne({ _id: "shared" });
      if (!document) throw new Error("DASHBOARD_NOT_INITIALIZED");
      const profiles = document.members.map(member => ({ member, profile: profileForMember(member) })).filter(item => item.profile);
      const existing = new Map((await db.collection("leetcodeProfiles").find({}).toArray()).map(record => [record.memberId, record]));
      if (!force && profiles.length && profiles.every(({ member }) => {
        const fetched = existing.get(member.id)?.lastFetchedAt;
        return fetched && Date.now() - new Date(fetched).getTime() < REFRESH_INTERVAL_MS;
      })) return { skipped: true };
      lastLeetcodeRefreshAt = Date.now();
      const results = [];
      for (const { member, profile } of profiles) {
        try {
          const stats = await fetchProfile(profile.username);
          const record = { _id: member.id, memberId: member.id, username: profile.username, stats, status: "Success", lastFetchedAt: new Date(), error: null };
          await db.collection("leetcodeProfiles").replaceOne({ _id: member.id }, record, { upsert: true });
          results.push({ memberId: member.id, username: profile.username, status: "Success" });
        } catch (error) {
          const code = ["RATE_LIMITED", "PROFILE_UNAVAILABLE", "UPSTREAM_UNAVAILABLE", "INVALID_STATS", "UPSTREAM_ERROR"].includes(error.message) ? error.message : error.name === "AbortError" ? "TIMEOUT" : "UPSTREAM_UNAVAILABLE";
          await db.collection("leetcodeProfiles").updateOne({ _id: member.id }, { $set: { memberId: member.id, username: profile.username, status: "Unavailable", error: code }, $setOnInsert: { stats: null, lastFetchedAt: null } }, { upsert: true });
          results.push({ memberId: member.id, username: profile.username, status: "Unavailable", error: code });
        }
        if (results.length < profiles.length) await new Promise(resolve => setTimeout(resolve, REQUEST_GAP_MS));
      }
      return { refreshed: results.length, results };
    } finally {
      await locks.deleteOne({ _id: "leetcode-refresh", token: lockToken }).catch(() => { });
    }
  })().finally(() => { leetcodeRefreshPromise = null; });
  return leetcodeRefreshPromise;
}

app.post("/api/admin/leetcode/refresh", adminOnly, async (req, res) => {
  try {
    const result = await refreshLeetCodeProfiles({ force: true });
    res.json(result);
  } catch {
    res.status(503).json({ error: "LeetCode refresh could not complete." });
  }
});

// Persistent local servers refresh periodically. Vercel uses its configured Cron invocation.
app.get("/api/cron/leetcode-refresh", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.get("authorization") !== `Bearer ${secret}`) return res.status(401).json({ error: "Unauthorized." });
  try { res.json(await refreshLeetCodeProfiles()); }
  catch { res.status(503).json({ error: "Scheduled LeetCode refresh could not complete." }); }
});

app.get("/api/cron/leetcode-activity", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.get("authorization") !== `Bearer ${secret}`) return res.status(401).json({ error: "Unauthorized." });
  try {
    const cycleResult = await runLeetCodeActivityCycle();
    const periodResult = await finalizeCompletedPeriodsForAllGroups(db).catch(() => null);
    res.json({ ...cycleResult, periods: periodResult });
  }
  catch { res.status(503).json({ error: "Scheduled LeetCode activity collection could not complete." }); }
});

function currentActivityDate() {
  return effectiveActivityDate(Date.now() / 1000, "Asia/Kolkata");
}

async function setVerifiedDailyDone(memberId, week, slot, options) {
  const { groupId = "legacy-dsa-group", group = null } = options || {};
  const targetDocId = groupId && groupId !== "legacy-dsa-group" ? groupId : "shared";
  const scheduleFn = group ? (w => scheduledSlotsForGroup(w, group)) : scheduledSlots;
  const field = `weeks.${week}.daily.${memberId}`;
  for (let retry = 0; retry < 3; retry++) {
    const document = await db.collection("dashboard").findOne({ _id: targetDocId });
    if (!document) throw new Error("DASHBOARD_NOT_INITIALIZED");
    const saved = document.weeks?.[String(week)]?.daily?.[memberId];
    let current;
    if (Array.isArray(saved) && saved.length === 6 && saved.every(value => value === null || STATUSES.has(value))) current = saved;
    else if (saved === undefined) current = Array(6).fill(null);
    else throw new Error("INVALID_DAILY_TRACKER");
    if (current[slot] === "done") {
      await awardTrustedDaily({ db, memberId, week, slot, scheduledSlots: scheduleFn, groupId, ensureProfile: ensureCharacterVerseProfile });
      return false;
    }
    const updated = current.slice();
    updated[slot] = "done";
    const filter = saved === undefined ? { [field]: { $exists: false } } : { [field]: saved };
    const result = await db.collection("dashboard").updateOne({ _id: targetDocId, ...filter }, { $set: { [field]: updated, updatedAt: new Date() } });
    if (result.modifiedCount === 1) {
      await awardTrustedDaily({ db, memberId, week, slot, scheduledSlots: scheduleFn, groupId, ensureProfile: ensureCharacterVerseProfile });
      return true;
    }
  }
  throw new Error("DAILY_TRACKER_CHANGED_CONCURRENTLY");
}

async function setDailyAbsentIfBlank(memberId, week, slot) {
  const field = `weeks.${week}.daily.${memberId}`;
  for (let retry = 0; retry < 3; retry++) {
    const document = await db.collection("dashboard").findOne({ _id: "shared" });
    if (!document) throw new Error("DASHBOARD_NOT_INITIALIZED");
    const saved = document.weeks?.[String(week)]?.daily?.[memberId];
    let current;
    if (Array.isArray(saved) && saved.length === 6 && saved.every(value => value === null || STATUSES.has(value))) current = saved;
    else if (saved === undefined) current = Array(6).fill(null);
    else throw new Error("INVALID_DAILY_TRACKER");
    if (current[slot] !== "blank" && current[slot] !== null) return { updated: false, status: current[slot] };
    const updated = current.slice();
    updated[slot] = "absent";
    const filter = saved === undefined ? { [field]: { $exists: false } } : { [field]: saved };
    const result = await db.collection("dashboard").updateOne({ _id: "shared", ...filter }, { $set: { [field]: updated, updatedAt: new Date() } });
    if (result.modifiedCount === 1) return { updated: true, status: "absent" };
  }
  throw new Error("DAILY_TRACKER_CHANGED_CONCURRENTLY");
}

async function setDailyStatusExplicit(memberId, week, slot, status) {
  const field = `weeks.${week}.daily.${memberId}`;
  const trackerStatus = status === "Done" ? "done" : "absent";
  for (let retry = 0; retry < 3; retry++) {
    const document = await db.collection("dashboard").findOne({ _id: "shared" });
    if (!document) throw new Error("DASHBOARD_NOT_INITIALIZED");
    const saved = document.weeks?.[String(week)]?.daily?.[memberId];
    let current;
    if (Array.isArray(saved) && saved.length === 6 && saved.every(value => value === null || STATUSES.has(value))) current = saved;
    else if (saved === undefined) current = Array(6).fill(null);
    else throw new Error("INVALID_DAILY_TRACKER");
    if (current[slot] === trackerStatus) return false;
    const updated = current.slice();
    updated[slot] = trackerStatus;
    const filter = saved === undefined ? { [field]: { $exists: false } } : { [field]: saved };
    const result = await db.collection("dashboard").updateOne({ _id: "shared", ...filter }, { $set: { [field]: updated, updatedAt: new Date() } });
    if (result.modifiedCount === 1) return true;
  }
  throw new Error("DAILY_TRACKER_CHANGED_CONCURRENTLY");
}

async function acquireLeetCodeActivityLock(lockToken, operation, activityDate, operationId) {
  const lockId = "leetcode-activity";
  const log = (event, details = {}) => console.info("[leetcode-activity] lock", { event, ...details, operation, activityDate, operationId });
  const result = await acquireActivityLease(db.collection("jobLocks"), {
    lockId, token: lockToken, ownerId: activityLockOwnerId,
    leaseMs: ACTIVITY_LOCK_LEASE_MS,
    log
  });
  if (!result.acquired) return result;
  const lock = { ...result, lockToken, operation, activityDate, operationId, log };
  lock.heartbeatPending = Promise.resolve();
  lock.heartbeat = setInterval(() => {
    lock.heartbeatPending = lock.heartbeatPending.then(() => renewActivityLease(lock)).then(() => lock.log("lease-renewed", { lockId })).catch(error => console.error("[leetcode-activity] lock", {
      event: "heartbeat-failed", lockId, operation, activityDate, operationId, code: error.message === "ACTIVITY_LEASE_LOST" ? error.message : "LEASE_RENEWAL_FAILED"
    }));
  }, ACTIVITY_LOCK_HEARTBEAT_MS);
  lock.heartbeat.unref?.();
  return lock;
}

async function releaseLeetCodeActivityLock(lock) {
  clearInterval(lock.heartbeat);
  await lock.heartbeatPending;
  lock.log(lock.completed ? "completed" : "releasing", { lockId: lock.lockId });
  try {
    await releaseActivityLease(lock, lock.log);
  } catch (error) {
    console.error("[leetcode-activity] lock", { event: "release-failed", lockId: lock.lockId, operation: lock.operation, activityDate: lock.activityDate, operationId: lock.operationId, code: safeDiagnosticCode(error) });
  }
}

async function finalizeActivityDate(date, members, recentByMember) {
  const rawPosition = trackerPosition(date);
  const position = rawPosition && scheduledSlots(rawPosition.week).includes(rawPosition.slot) ? rawPosition : null;
  if (!position) {
    const result = { status: "Not scheduled", finalizedAt: new Date(), membersChecked: 0, verifiedAttempts: 0, done: 0, notSubmitted: 0, needsReview: 0, entriesUpdated: 0, statuses: {} };
    await db.collection("leetcodeActivityJobs").updateOne({ _id: date }, { $set: { date, finalization: result, updatedAt: new Date() } }, { upsert: true });
    return result;
  }
  const statuses = {};
  const priorFinalization = await db.collection("leetcodeActivityJobs").findOne({ _id: date }, { projection: { finalization: 1 } });
  const priorStatuses = priorFinalization?.finalization?.statuses || {};
  let done = 0;
  let notSubmitted = 0;
  let needsReview = 0;
  let verifiedAttempts = 0;
  let entriesUpdated = 0;
  for (const member of members) {
    const priorStatus = priorStatuses[member.id];
    if (preserveFinalizationStatus(priorStatus)) {
      statuses[member.id] = priorStatus;
      if (priorStatus.status === "Done") done++;
      else if (priorStatus.status === "Not Submitted") notSubmitted++;
      else needsReview++;
      verifiedAttempts += priorStatus.attemptCount || 0;
      continue;
    }
    const historyRows = await db.collection("leetcodeSubmissions").find({ memberId: member.id, activityDate: date }).toArray();
    const storedAttempts = matchingActivitySubmissions(historyRows, date);
    if (priorStatus?.source === "automatic" && priorStatus.status === "Not Submitted" && !storedAttempts.length) {
      statuses[member.id] = priorStatus;
      notSubmitted++;
      continue;
    }
    const profile = profileForMember(member);
    if (!profile && !storedAttempts.length) {
      statuses[member.id] = { status: "Needs review", source: "automatic", detail: "No LeetCode profile is mapped to this member." };
      needsReview++;
      continue;
    }
    const recent = recentByMember.get(member.id);
    const result = classifyFinalization({ historyRows, recentRows: recent?.rows, fetchSucceeded: recent?.succeeded, date, limit: RECENT_SUBMISSION_LIMIT });
    if (result.status === "Done") {
      verifiedAttempts += result.attempts.length;
      try {
        const updated = position ? await setVerifiedDailyDone(member.id, position.week, position.slot) : false;
        if (updated) entriesUpdated++;
        statuses[member.id] = { status: "Done", source: "automatic", attemptCount: result.attempts.length, updated };
        done++;
      } catch {
        statuses[member.id] = { status: "Needs review", source: "automatic", detail: "Attempt verified, but tracker update failed.", attemptCount: result.attempts.length };
        needsReview++;
      }
    } else if (result.status === "Not Submitted" && position) {
      try {
        const outcome = await setDailyAbsentIfBlank(member.id, position.week, position.slot);
        if (outcome.status === "done") {
          statuses[member.id] = { status: "Needs review", source: "automatic", detail: "Existing Done status was preserved because no matching attempt was found." };
          needsReview++;
        } else {
          statuses[member.id] = { status: "Not Submitted", source: "automatic", updated: outcome.updated };
          if (outcome.updated) entriesUpdated++;
          notSubmitted++;
        }
      } catch {
        statuses[member.id] = { status: "Needs review", source: "automatic", detail: "No attempt could be recorded in the tracker." };
        needsReview++;
      }
    } else {
      statuses[member.id] = { status: "Needs review", source: "automatic", detail: result.detail || "Submission data is incomplete." };
      needsReview++;
    }
  }
  const result = {
    status: needsReview ? "Needs review" : "Finalized",
    finalizedAt: new Date(), membersChecked: members.length,
    verifiedAttempts, done, notSubmitted, needsReview, entriesUpdated, statuses
  };
  await db.collection("leetcodeActivityJobs").updateOne({ _id: date }, { $set: { date, finalization: result, updatedAt: new Date() } }, { upsert: true });
  return result;
}

async function runLeetCodeActivityCycle() {
  if (leetcodeActivityCyclePromise) return leetcodeActivityCyclePromise;
  leetcodeActivityCyclePromise = (async () => {
    const lockToken = crypto.randomUUID();
    const activityDate = currentActivityDate();
    const operationId = crypto.randomUUID();
    const lock = await acquireLeetCodeActivityLock(lockToken, "scheduled-cycle", activityDate, operationId);
    if (!lock.acquired) return { skipped: true, inProgress: true, lockState: lock.reason, retryAfterSeconds: lock.retryAfterSeconds };
    const startedAt = Date.now();
    console.info("[leetcode-activity] cycle started", { activityDate });
    try {
      const dashboard = await db.collection("dashboard").findOne({ _id: "shared" });
      if (!dashboard) throw new Error("DASHBOARD_NOT_INITIALIZED");
      const now = new Date();
      const currentDate = currentActivityDate();
      const rawCurrentPosition = trackerPosition(currentDate);
      const currentPosition = rawCurrentPosition && scheduledSlots(rawCurrentPosition.week).includes(rawCurrentPosition.slot) ? rawCurrentPosition : null;
      const recentByMember = new Map();
      const currentStatuses = {};
      let membersChecked = 0;
      let verifiedAttempts = 0;
      let entriesUpdated = 0;
      let unableToVerify = 0;
      let successfulLookups = 0;
      const mapped = dashboard.members.map(member => ({ member, profile: profileForMember(member) }));
      for (const { member, profile } of mapped) {
        if (!profile) {
          unableToVerify++;
          currentStatuses[member.id] = { status: "Unable to verify", detail: "No LeetCode profile is mapped to this member." };
          continue;
        }
        membersChecked++;
        let rows;
        try {
          rows = await fetchRecentSubmissions(profile.username);
          recentByMember.set(member.id, { rows, succeeded: true });
          successfulLookups++;
        } catch (error) {
          recentByMember.set(member.id, { rows: null, succeeded: false });
          unableToVerify++;
          currentStatuses[member.id] = { status: "Unable to verify", detail: ["RATE_LIMITED", "PROFILE_UNAVAILABLE", "UPSTREAM_UNAVAILABLE", "INVALID_ACTIVITY", "UPSTREAM_ERROR"].includes(error.message) ? error.message : "UPSTREAM_UNAVAILABLE" };
          if (membersChecked < mapped.filter(item => item.profile).length) await new Promise(resolve => setTimeout(resolve, REQUEST_GAP_MS));
          continue;
        }
        let historySaveFailed = false;
        try { await persistSubmissionHistory(db.collection("leetcodeSubmissions"), member, profile.username, rows, now); }
        catch { historySaveFailed = true; }
        const attempts = rows.filter(row => effectiveActivityDate(row.timestamp) === currentDate);
        if (attempts.length && currentPosition) {
          try {
            const updated = await setVerifiedDailyDone(member.id, currentPosition.week, currentPosition.slot);
            if (updated) entriesUpdated++;
            verifiedAttempts += attempts.length;
            currentStatuses[member.id] = { status: "Attempt verified", attemptCount: attempts.length, updated, detail: historySaveFailed ? "Submission verified; history could not be saved." : undefined };
          } catch {
            verifiedAttempts += attempts.length;
            currentStatuses[member.id] = { status: "Attempt verified", attemptCount: attempts.length, updated: false, detail: "Tracker update failed." };
          }
        } else if (attempts.length) {
          verifiedAttempts += attempts.length;
          currentStatuses[member.id] = { status: "Attempt verified", attemptCount: attempts.length, updated: false, detail: "No scheduled tracker slot exists for this date." };
        } else {
          currentStatuses[member.id] = { status: "No attempt observed", detail: rows.length >= RECENT_SUBMISSION_LIMIT ? "Recent response reached its limit; older activity may be omitted." : "No submission appeared in the latest public response." };
        }
        if (membersChecked < mapped.filter(item => item.profile).length) await new Promise(resolve => setTimeout(resolve, REQUEST_GAP_MS));
      }
      const collectedAt = successfulLookups ? new Date() : null;
      const prior = await db.collection("leetcodeActivityJobs").findOne({ _id: currentDate });
      const collection = {
        status: successfulLookups ? (unableToVerify ? "Partial" : "Success") : "Unable to verify",
        collectedAt: collectedAt || prior?.collection?.collectedAt || null,
        lastAttemptAt: new Date(), membersChecked, verifiedAttempts, entriesUpdated, unableToVerify, statuses: currentStatuses
      };
      await db.collection("leetcodeActivityJobs").updateOne({ _id: currentDate }, { $set: { date: currentDate, collection, updatedAt: new Date() } }, { upsert: true });

      const cursor = await db.collection("leetcodeActivityJobs").findOne({ _id: "scheduler" });
      const dates = activityDatesToFinalize(cursor?.lastFinalizedDate || null, currentDate, 7);
      const yesterday = addActivityDays(currentDate, -1);
      if (!dates.includes(yesterday)) {
        const yesterdayDoc = await db.collection("leetcodeActivityJobs").findOne({ _id: yesterday }, { projection: { finalization: 1 } });
        if (yesterdayDoc?.finalization?.status === "Needs review") dates.push(yesterday);
      }
      let lastFinalizedDate = cursor?.lastFinalizedDate || null;
      for (const date of dates.sort()) {
        const existing = await db.collection("leetcodeActivityJobs").findOne({ _id: date }, { projection: { finalization: 1 } });
        if (existing?.finalization?.status === "Finalized") {
          if (!lastFinalizedDate || date > lastFinalizedDate) lastFinalizedDate = date;
          continue;
        }
        await finalizeActivityDate(date, dashboard.members, date === yesterday ? recentByMember : new Map());
        if (!lastFinalizedDate || date > lastFinalizedDate) lastFinalizedDate = date;
      }
      if (lastFinalizedDate) await db.collection("leetcodeActivityJobs").updateOne({ _id: "scheduler" }, { $set: { lastFinalizedDate, updatedAt: new Date() } }, { upsert: true });
      const result = { currentDate, collection, finalizedDates: dates };
      console.info("[leetcode-activity] cycle completed", { activityDate: currentDate, operationId, membersChecked, verifiedAttempts, entriesUpdated, unableToVerify, finalizedDates: dates.length, durationMs: Date.now() - startedAt });
      lock.completed = true;
      return result;
    } catch (error) {
      console.error("[leetcode-activity] cycle failed", { activityDate, code: safeDiagnosticCode(error), durationMs: Date.now() - startedAt });
      throw error;
    } finally {
      await releaseLeetCodeActivityLock(lock);
    }
  })().finally(() => { leetcodeActivityCyclePromise = null; });
  return leetcodeActivityCyclePromise;
}

function refreshLeetCodeActivity(date, position) {
  if (leetcodeActivityRefreshes.has(date)) {
    console.info("[leetcode-activity] lock", { event: "blocked-local-active", lockId: "leetcode-activity", operation: "manual-refresh", activityDate: date, operationId: crypto.randomUUID() });
    return Promise.resolve({ inProgress: true, lockState: "active", date });
  }
  const refresh = (async () => {
    const lockToken = crypto.randomUUID();
    const operationId = crypto.randomUUID();
    const lock = await acquireLeetCodeActivityLock(lockToken, "manual-refresh", date, operationId);
    if (!lock.acquired) return { inProgress: true, lockState: lock.reason, retryAfterSeconds: lock.retryAfterSeconds, date };
    try {
      const document = await db.collection("dashboard").findOne({ _id: "shared" });
      if (!document) throw new Error("DASHBOARD_NOT_INITIALIZED");
      const statuses = {};
      const mapped = document.members.map(member => ({ member, profile: profileForMember(member) }));
      let membersChecked = 0;
      let verifiedAttempts = 0;
      let membersWithAttempts = 0;
      let entriesUpdated = 0;
      let trackerUpdateFailures = 0;
      let unableToVerify = 0;
      let successfulLookups = 0;
      for (const { member, profile } of mapped) {
        if (!profile) {
          unableToVerify++;
          statuses[member.id] = { username: null, status: "Unable to verify", detail: "No LeetCode profile is mapped to this member." };
          continue;
        }
        membersChecked++;
        const checked = await inspectMemberActivity({
          fetchSubmissions: fetchRecentSubmissions, username: profile.username, date,
          markDone: () => setVerifiedDailyDone(member.id, position.week, position.slot),
          onSubmissions: rows => persistSubmissionHistory(db.collection("leetcodeSubmissions"), member, profile.username, rows)
        });
        if (checked.fetched) successfulLookups++;
        if (!checked.verified) {
          unableToVerify++;
          statuses[member.id] = { username: profile.username, status: checked.status, detail: checked.detail, recentRecords: checked.recentRecords ?? null };
        } else {
          membersWithAttempts++;
          verifiedAttempts += checked.attempts.length;
          if (checked.updated) entriesUpdated++;
          if (checked.trackerUpdateFailed) trackerUpdateFailures++;
          statuses[member.id] = {
            username: profile.username, status: checked.status,
            detail: checked.trackerUpdateFailed ? `${checked.detail}; tracker update failed` : checked.detail,
            attemptCount: checked.attempts.length, updated: checked.updated, trackerUpdateFailed: Boolean(checked.trackerUpdateFailed)
          };
        }
        if (membersChecked < mapped.filter(item => item.profile).length) await new Promise(resolve => setTimeout(resolve, REQUEST_GAP_MS));
      }
      const summary = { membersChecked, verifiedAttempts, membersWithAttempts, entriesUpdated, unableToVerify, trackerUpdateFailures };
      const refreshedAt = new Date();
      const prior = await db.collection("leetcodeActivity").findOne({ _id: date }, { projection: { lastSuccessfulAt: 1 } });
      const lastSuccessfulAt = successfulLookups ? refreshedAt : prior?.lastSuccessfulAt || null;
      const activityResult = { _id: date, date, week: position.week, slot: position.slot, refreshedAt, lastSuccessfulAt, summary, statuses, lockRecovered: Boolean(lock.recovered) };
      await db.collection("leetcodeActivity").replaceOne({ _id: date }, activityResult, { upsert: true });
      audit({ session: { adminEmail: "system" } }, "leetcode-activity-refresh", date);
      lock.completed = true;
      return activityResult;
    } finally {
      await releaseLeetCodeActivityLock(lock);
    }
  })().finally(() => leetcodeActivityRefreshes.delete(date));
  leetcodeActivityRefreshes.set(date, refresh);
  return refresh;
}

app.post("/api/admin/leetcode/activity/refresh", adminOnly, async (req, res) => {
  const date = req.body?.date;
  const position = trackerPosition(date);
  const requestedWeek = Number(req.body?.week);
  if (!position || position.week !== requestedWeek || date < "2026-08-01" || date > "2027-01-16" || date > currentActivityDate() || !scheduledSlots(position.week).includes(position.slot)) {
    return res.status(400).json({ error: "Choose a past or current scheduled tracker date and its matching week." });
  }
  try {
    const result = await refreshLeetCodeActivity(date, position);
    if (result.inProgress) return res.status(409).json({
      error: result.lockState === "active" ? "A LeetCode activity refresh is already running in this server process." : "A valid LeetCode activity lease is still in effect. Retry after the estimated wait.",
      code: result.lockState === "active" ? "ACTIVITY_REFRESH_ACTIVE" : "ACTIVITY_REFRESH_LEASE_VALID", date, retryAfterSeconds: result.retryAfterSeconds || null
    });
    res.json(result);
  } catch {
    console.error("[leetcode-activity] manual refresh failed", { date, code: "ACTIVITY_REFRESH_FAILED" });
    res.status(503).json({ error: "LeetCode activity could not be refreshed." });
  }
});

app.post("/api/admin/leetcode/activity/finalize", adminOnly, async (req, res) => {
  const { date, memberId, status } = req.body || {};
  const position = trackerPosition(date);
  if (!position || date < "2026-08-01" || date >= currentActivityDate() || !scheduledSlots(position.week).includes(position.slot) || !["Done", "Not Submitted"].includes(status) || typeof memberId !== "string") {
    return res.status(400).json({ error: "Choose a previous scheduled activity date, member, and manual status." });
  }
  const lockToken = crypto.randomUUID();
  const operationId = crypto.randomUUID();
  let lock;
  try {
    lock = await acquireLeetCodeActivityLock(lockToken, "manual-finalization", date, operationId);
    if (!lock.acquired) return res.status(409).json({ error: "A valid LeetCode activity lease is still in effect. Retry after the estimated wait.", code: "ACTIVITY_REFRESH_LEASE_VALID", retryAfterSeconds: lock.retryAfterSeconds || null });
    const dashboard = await db.collection("dashboard").findOne({ _id: "shared" });
    const member = dashboard?.members.find(item => item.id === memberId);
    if (!member) return res.status(404).json({ error: "Member not found." });
    const activityJob = await db.collection("leetcodeActivityJobs").findOne({ _id: date });
    const previousFinalization = activityJob?.finalization;
    if (!previousFinalization) return res.status(409).json({ error: "This activity date has not been automatically reviewed yet." });
    const existingAttempt = await db.collection("leetcodeSubmissions").findOne({ memberId, activityDate: date });
    const legacyActivity = await db.collection("leetcodeActivity").findOne({ _id: date });
    const legacyVerified = legacyActivity?.statuses?.[memberId]?.status === "Attempt verified";
    if (status === "Not Submitted" && (existingAttempt || legacyVerified)) return res.status(409).json({ error: "A verified LeetCode attempt exists for this date. The tracker cannot be marked Not Submitted." });
    const decidedAt = new Date();
    let decision;
    try { decision = manualFinalizationDecision(previousFinalization, memberId, status, req.session.adminEmail, decidedAt); }
    catch (error) {
      if (error.message === "VERIFIED_DONE_PROTECTED") return res.status(409).json({ error: "An automatically verified Done status is protected." });
      return res.status(409).json({ error: "This member does not currently need manual review." });
    }
    const trackerChanged = await setDailyStatusExplicit(memberId, position.week, position.slot, status);
    const statuses = { ...(previousFinalization.statuses || {}), [memberId]: { ...decision, updated: trackerChanged } };
    const all = Object.values(statuses);
    const done = all.filter(item => item.status === "Done").length;
    const notSubmitted = all.filter(item => item.status === "Not Submitted").length;
    const needsReview = all.filter(item => item.status === "Needs review").length;
    const finalization = {
      ...previousFinalization,
      status: needsReview ? "Needs review" : "Finalized",
      finalizedAt: decidedAt,
      manualReviewedAt: decidedAt,
      done, notSubmitted, needsReview,
      entriesUpdated: all.filter(item => item.updated).length,
      statuses,
      decisions: [...(previousFinalization.decisions || []), { memberId, status, actor: req.session.adminEmail, at: decidedAt }]
    };
    await db.collection("leetcodeActivityJobs").updateOne({ _id: date }, { $set: { date, finalization, updatedAt: decidedAt } });
    audit(req, "leetcode-activity-manual-finalization", `${date}:${memberId}:${status}`);
    console.info("[leetcode-activity] manual decision recorded", { activityDate: date, memberId, status, actor: req.session.adminEmail });
    lock.completed = true;
    res.json({ date, finalization });
  } catch {
    console.error("[leetcode-activity] manual decision failed", { activityDate: date, code: "MANUAL_FINALIZATION_FAILED" });
    res.status(503).json({ error: "The manual activity decision could not be saved." });
  } finally {
    if (lock?.acquired) await releaseLeetCodeActivityLock(lock);
  }
});

app.post("/api/admin/import", adminOnly, async (req, res) => {
  if (!validState(req.body)) return res.status(400).json({ error: "Backup data failed validation." });
  const importedMembers = req.body.members.map(({ id, name, role }) => ({ id, name, role }));
  const result = await db.collection("dashboard").updateOne({ _id: "shared" }, { $setOnInsert: { members: importedMembers, weeks: req.body.weeks, currentWeek: req.body.currentWeek, createdAt: new Date() } }, { upsert: true });
  if (!result.upsertedCount) return res.status(409).json({ error: "Shared data already exists. Use the authenticated admin save flow to update it." });
  audit(req, "import-initial-backup", "shared");
  res.status(201).json({ ok: true });
});

app.get("/api/admin/audit", adminOnly, async (req, res) => {
  const entries = await db.collection("audit").find({}, { projection: { _id: 0 } }).sort({ at: -1 }).limit(100).toArray();
  res.json(entries);
});

function startLeetCodeActivityScheduler() {
  const syncDailyWorkspaces = () => {
    if (dailyWorkspaceSyncPromise) return dailyWorkspaceSyncPromise;
    dailyWorkspaceSyncPromise = dailyWorkspaceService().syncActiveConnections({
      // Preserve the public-integration request spacing used by the existing
      // collector. Each individual workspace still acquires its own lease.
      onProgress: async () => new Promise(resolve => setTimeout(resolve, REQUEST_GAP_MS))
    }).catch(error => {
      console.error("[daily-workspace] scheduled sync failed", { code: safeDiagnosticCode(error) });
    }).finally(() => { dailyWorkspaceSyncPromise = null; });
    return dailyWorkspaceSyncPromise;
  };
  const collect = () => runLeetCodeActivityCycle()
    .catch(() => { })
    .then(() => finalizeCompletedPeriodsForAllGroups(db).catch(() => { }))
    .then(syncDailyWorkspaces)
    .catch(() => { });
  collect();
  setInterval(collect, 15 * 60 * 1000).unref();
  const scheduleBoundary = () => {
    const delay = Math.max(1, nextActivityBoundaryMs(Date.now() / 1000) - Date.now());
    const timer = setTimeout(() => { collect(); scheduleBoundary(); }, delay);
    timer.unref();
  };
  scheduleBoundary();
}

// CharacterVerse is a separately built client application. Its assets remain
// public, while its entry document and every data operation require a member
// session. The API remains the authorization boundary.
// Render deploys tracked source files, not ignored Vite output directories.
// `vercel-build` synchronizes those artifacts into public/ for every host.
app.get(["/characterverse", "/characterverse/"], requireRuntime, sessionMiddleware, memberOnly, (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(path.join(characterVersePublicDir, "index.html"));
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const isPdfSubmit = req.originalUrl && req.originalUrl.startsWith("/api/library/weekly-concepts/submit");
  const msg = error.status === 413
    ? (isPdfSubmit ? "Uploaded PDF exceeds the 10 MB maximum file size limit." : "Request too large.")
    : "Request could not be completed.";
  res.status(error.status || 500).json({ error: msg });
});

function startLocalServer() {
  let activitySchedulerStarted = false;
  const initializeBackgroundJobs = () => initializeRuntime().then(() => {
    refreshLeetCodeProfiles().catch(() => { });
    if (!process.env.VERCEL && !activitySchedulerStarted) {
      activitySchedulerStarted = true;
      startLeetCodeActivityScheduler();
    }
  }).catch(() => { });

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`DSA dashboard listening on port ${PORT}`);
    // Start background jobs only after successfully binding PORT so a duplicate
    // instance that fails with EADDRINUSE never acquires MongoDB job locks.
    initializeBackgroundJobs();
    if (!process.env.VERCEL) setInterval(() => {
      if (db) refreshLeetCodeProfiles().catch(() => { });
    }, REFRESH_INTERVAL_MS).unref();
    if (!process.env.VERCEL) setInterval(() => {
      if (!activitySchedulerStarted) initializeBackgroundJobs();
    }, 60 * 1000).unref();
  });
  server.on("error", err => {
    if (err && err.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is already in use by another DSA dashboard instance. Exiting.`);
    } else {
      console.error("DSA dashboard server failed to listen:", err?.message || err);
    }
    process.exit(1);
  });
  return server;
}

if (require.main === module) startLocalServer();

module.exports = app;
