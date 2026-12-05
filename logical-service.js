"use strict";

const crypto = require("crypto");
const {
  LOGICAL_CATEGORIES,
  LOGICAL_CATEGORY_META,
  LOGICAL_DIFFICULTIES,
  LOGICAL_ANSWER_TYPES,
  LOGICAL_STATUSES,
  normalizeEnum,
  normalizeLogicalFingerprint,
  validateLogicalQuestionInput,
  parseLogicalImportPayload,
  toCsvLogicalQuestions
} = require("./games/logical/logical-validation");
const {
  ensureInitialLogicalBank
} = require("./games/logical/seed-logical-questions");
const {
  getMemberWalletBalance,
  creditLogicalSolveReward,
  chargeLogicalSolutionUnlock
} = require("./games/shared/wallet-adapter");

const DEFAULT_LOGICAL_SETTINGS = Object.freeze({
  _id: "logical_building_config",
  dailyRewardCap: 100,
  rewardsByDifficulty: { Easy: 10, Medium: 25, Hard: 50 },
  unlockCostsByDifficulty: { Easy: 5, Medium: 10, Hard: 15 }
});

const PUBLIC_META_CACHE_TTL_MS = 30 * 1000;

function httpError(status, message, extra = {}) {
  const err = new Error(message);
  err.status = status;
  Object.assign(err, extra);
  return err;
}

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function shuffleArray(items) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function difficultyPoints(difficulty) {
  if (difficulty === "Hard") return 200;
  if (difficulty === "Medium") return 150;
  return 100;
}

function resolveQuestionEconomics(questionDoc, settings = DEFAULT_LOGICAL_SETTINGS) {
  const diff = questionDoc?.difficulty || "Medium";
  const defaultReward = settings?.rewardsByDifficulty?.[diff] ?? DEFAULT_LOGICAL_SETTINGS.rewardsByDifficulty[diff] ?? 5;
  const defaultCost = settings?.unlockCostsByDifficulty?.[diff] ?? DEFAULT_LOGICAL_SETTINGS.unlockCostsByDifficulty[diff] ?? 10;
  const rewardCoins = Number.isInteger(questionDoc?.rewardCoins) && questionDoc.rewardCoins >= 0
    ? questionDoc.rewardCoins
    : defaultReward;
  const unlockCostCoins = Number.isInteger(questionDoc?.unlockCostCoins) && questionDoc.unlockCostCoins >= 0
    ? questionDoc.unlockCostCoins
    : defaultCost;
  return { rewardCoins, unlockCostCoins };
}

function formatCorrectAnswerDisplay(sol, answerType, options) {
  if (!sol) return "";
  if (answerType === "mcq") {
    const idx = Number(sol.correctIndex);
    return Array.isArray(options) && options[idx] != null ? options[idx] : String(idx);
  }
  if (answerType === "ordered_steps") {
    return Array.isArray(sol.correctOrder) ? sol.correctOrder.join(" -> ") : "";
  }
  if (answerType === "open_ended") {
    return sol.rubric || "";
  }
  return sol.correctAnswer || "";
}

function emptyCategoryProgress() {
  const byCategory = {};
  for (const cat of LOGICAL_CATEGORIES) {
    byCategory[cat] = {
      attempted: 0,
      correct: 0,
      incorrect: 0,
      accuracy: 0,
      uniqueSolved: 0,
      uniqueSolvedIds: [],
      byDifficulty: { Easy: 0, Medium: 0, Hard: 0 },
      bestScore: 0
    };
  }
  return byCategory;
}

function emptyProgressDoc(memberId) {
  return {
    _id: memberId,
    memberId,
    totalAttempted: 0,
    totalCorrect: 0,
    totalIncorrect: 0,
    overallAccuracy: 0,
    currentStreak: 0,
    longestStreak: 0,
    uniqueSolvedIds: [],
    uniqueSolvedCount: 0,
    coinsEarned: 0,
    coinsSpent: 0,
    solutionsUnlockedCount: 0,
    byCategory: emptyCategoryProgress(),
    recentHistory: [],
    updatedAt: null
  };
}

function sanitizePublicQuestion(doc, settings) {
  const econ = resolveQuestionEconomics(doc, settings);
  return {
    id: doc.id || doc._id,
    version: doc.version || 1,
    category: doc.category,
    subtype: doc.subtype || "",
    difficulty: doc.difficulty,
    title: doc.title,
    statement: doc.statement,
    assumptions: doc.assumptions || "",
    mediaType: doc.mediaType || (doc.videoUrl ? "video" : doc.imageUrl ? "image" : "none"),
    imageUrl: doc.imageUrl || "",
    imageAlt: doc.imageAlt || "",
    videoUrl: doc.videoUrl || "",
    videoSourceType: doc.videoSourceType || "",
    videoPosterUrl: doc.videoPosterUrl || "",
    videoDurationSec: doc.videoDurationSec ?? null,
    videoTranscript: doc.videoTranscript || "",
    allowReplay: doc.allowReplay !== false,
    maxReplays: doc.maxReplays ?? null,
    answerType: doc.answerType,
    options: Array.isArray(doc.options) ? doc.options.slice() : [],
    stepPool: doc.answerType === "ordered_steps" && Array.isArray(doc.correctOrder)
      ? shuffleArray(doc.correctOrder)
      : [],
    rewardCoins: econ.rewardCoins,
    unlockCostCoins: econ.unlockCostCoins
  };
}

function buildQuestionSnapshot(doc, settings) {
  const econ = resolveQuestionEconomics(doc, settings);
  const stepPool = doc.answerType === "ordered_steps" && Array.isArray(doc.correctOrder)
    ? shuffleArray(doc.correctOrder)
    : [];
  return {
    questionId: doc.id || doc._id,
    version: doc.version || 1,
    category: doc.category,
    subtype: doc.subtype || "",
    difficulty: doc.difficulty,
    title: doc.title,
    statement: doc.statement,
    assumptions: doc.assumptions || "",
    mediaType: doc.mediaType || (doc.videoUrl ? "video" : doc.imageUrl ? "image" : "none"),
    imageUrl: doc.imageUrl || "",
    imageAlt: doc.imageAlt || "",
    videoUrl: doc.videoUrl || "",
    videoSourceType: doc.videoSourceType || "",
    videoPosterUrl: doc.videoPosterUrl || "",
    videoDurationSec: doc.videoDurationSec ?? null,
    videoTranscript: doc.videoTranscript || "",
    allowReplay: doc.allowReplay !== false,
    maxReplays: doc.maxReplays ?? null,
    answerType: doc.answerType,
    options: Array.isArray(doc.options) ? doc.options.slice() : [],
    stepPool,
    rewardCoins: econ.rewardCoins,
    unlockCostCoins: econ.unlockCostCoins,
    solution: {
      correctIndex: doc.correctIndex ?? null,
      correctAnswer: doc.correctAnswer ?? null,
      acceptedAnswers: Array.isArray(doc.acceptedAnswers) ? doc.acceptedAnswers.slice() : [],
      correctOrder: Array.isArray(doc.correctOrder) ? doc.correctOrder.slice() : [],
      explanation: doc.explanation || "",
      solutionSteps: Array.isArray(doc.solutionSteps) ? doc.solutionSteps.slice() : [],
      rubric: doc.rubric || ""
    }
  };
}

function sanitizeAttempt(doc, unlockedSet = new Set(), walletBalance = null) {
  if (!doc) return null;
  const answersByIdx = new Map();
  for (const ans of doc.answers || []) {
    answersByIdx.set(ans.questionIndex, ans);
  }

  const questions = (doc.questionSnapshots || []).map((snap, idx) => {
    const answered = answersByIdx.get(idx) || null;
    const isUnlocked = unlockedSet.has(snap.questionId);
    const base = {
      questionIndex: idx,
      questionId: snap.questionId,
      version: snap.version,
      category: snap.category,
      subtype: snap.subtype,
      difficulty: snap.difficulty,
      title: snap.title,
      statement: snap.statement,
      assumptions: snap.assumptions || "",
      mediaType: snap.mediaType || (snap.videoUrl ? "video" : snap.imageUrl ? "image" : "none"),
      imageUrl: snap.imageUrl || "",
      imageAlt: snap.imageAlt || "",
      videoUrl: snap.videoUrl || "",
      videoSourceType: snap.videoSourceType || "",
      videoPosterUrl: snap.videoPosterUrl || "",
      videoDurationSec: snap.videoDurationSec ?? null,
      videoTranscript: snap.videoTranscript || "",
      allowReplay: snap.allowReplay !== false,
      maxReplays: snap.maxReplays ?? null,
      answerType: snap.answerType,
      options: Array.isArray(snap.options) ? snap.options.slice() : [],
      stepPool: Array.isArray(snap.stepPool) ? snap.stepPool.slice() : [],
      rewardCoins: snap.rewardCoins ?? 5,
      unlockCostCoins: snap.unlockCostCoins ?? 10,
      answered: Boolean(answered),
      solutionUnlocked: isUnlocked
    };

    if (answered) {
      const feedback = {
        submittedAnswer: answered.submittedAnswer,
        isCorrect: answered.isCorrect,
        reviewStatus: answered.reviewStatus,
        pointsAwarded: answered.pointsAwarded || 0,
        coinsEarned: answered.coinsEarned || 0,
        alreadyRewarded: Boolean(answered.alreadyRewarded),
        capReached: Boolean(answered.capReached),
        solutionUnlocked: isUnlocked,
        unlockCostCoins: snap.unlockCostCoins ?? 10
      };
      // STRICT SECURITY: Never leak solution before unlock on wrong answers; reveal immediately on correct answers or permanent unlock
      const canReveal = isUnlocked || answered.isCorrect === true;
      feedback.solutionRevealed = canReveal;
      if (canReveal) {
        feedback.correctAnswerDisplay = formatCorrectAnswerDisplay(snap.solution, snap.answerType, snap.options);
        feedback.explanation = snap.solution?.explanation || "";
        feedback.solutionSteps = Array.isArray(snap.solution?.solutionSteps) ? snap.solution.solutionSteps.slice() : [];
        feedback.rubric = snap.solution?.rubric || "";
      } else if (snap.answerType === "open_ended") {
        feedback.rubric = snap.solution?.rubric || "";
      }
      base.feedback = feedback;
    }
    return base;
  });

  return {
    attemptId: doc.attemptId,
    userId: doc.userId,
    userName: doc.userName,
    category: doc.category,
    difficulty: doc.difficulty,
    mode: doc.mode,
    status: doc.status,
    currentIndex: doc.currentIndex,
    totalQuestions: doc.totalQuestions,
    answeredCount: (doc.answers || []).length,
    score: doc.score || 0,
    correctCount: doc.correctCount || 0,
    evaluatedCount: doc.evaluatedCount || 0,
    accuracy: doc.accuracy || 0,
    coinsEarnedTotal: doc.coinsEarnedTotal || 0,
    walletBalance,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt || null,
    questions
  };
}

function evaluateSubmission(snap, rawAnswer) {
  const sol = snap.solution || {};
  const type = snap.answerType;

  if (type === "mcq") {
    const selectedIndex = Number(
      rawAnswer && typeof rawAnswer === "object" ? rawAnswer.selectedIndex : rawAnswer
    );
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= (snap.options || []).length) {
      throw httpError(400, "Please select a valid answer option.");
    }
    const isCorrect = selectedIndex === Number(sol.correctIndex);
    return {
      submittedAnswer: {
        selectedIndex,
        label: snap.options[selectedIndex]
      },
      isCorrect,
      reviewStatus: isCorrect ? "correct" : "incorrect",
      pointsAwarded: isCorrect ? difficultyPoints(snap.difficulty) : 0,
      isObjective: true
    };
  }

  if (type === "numeric") {
    const text = String(
      rawAnswer && typeof rawAnswer === "object" ? rawAnswer.text ?? rawAnswer.value ?? "" : rawAnswer ?? ""
    ).trim();
    if (!text) {
      throw httpError(400, "Please enter your numeric or short answer.");
    }
    const candidates = [sol.correctAnswer, ...(sol.acceptedAnswers || [])]
      .map((item) => String(item || "").trim())
      .filter(Boolean);

    const userNum = Number(text.replace(/,/g, ""));
    const isCorrect = candidates.some((cand) => {
      if (cand.toLowerCase() === text.toLowerCase()) return true;
      const candNum = Number(cand.replace(/,/g, ""));
      if (Number.isFinite(userNum) && Number.isFinite(candNum) && text !== "" && cand !== "") {
        return Math.abs(userNum - candNum) < 1e-6;
      }
      return false;
    });

    return {
      submittedAnswer: { text },
      isCorrect,
      reviewStatus: isCorrect ? "correct" : "incorrect",
      pointsAwarded: isCorrect ? difficultyPoints(snap.difficulty) : 0,
      isObjective: true
    };
  }

  if (type === "ordered_steps") {
    const submittedOrder = Array.isArray(rawAnswer?.orderedSteps)
      ? rawAnswer.orderedSteps.map((s) => String(s || "").trim())
      : Array.isArray(rawAnswer)
        ? rawAnswer.map((s) => String(s || "").trim())
        : null;
    const expected = Array.isArray(sol.correctOrder) ? sol.correctOrder : [];
    if (!submittedOrder || submittedOrder.length !== expected.length) {
      throw httpError(400, "Please arrange all steps before submitting.");
    }
    const isCorrect = submittedOrder.every(
      (step, idx) => step === String(expected[idx] || "").trim()
    );
    return {
      submittedAnswer: { orderedSteps: submittedOrder },
      isCorrect,
      reviewStatus: isCorrect ? "correct" : "incorrect",
      pointsAwarded: isCorrect ? difficultyPoints(snap.difficulty) : 0,
      isObjective: true
    };
  }

  // open_ended: NEVER auto-mark arbitrary text as correct and NEVER auto-award coins.
  const text = String(
    rawAnswer && typeof rawAnswer === "object" ? rawAnswer.text ?? "" : rawAnswer ?? ""
  ).trim();
  if (text.length < 3) {
    throw httpError(400, "Please write a brief explanation before checking against the rubric.");
  }
  return {
    submittedAnswer: { text },
    isCorrect: null,
    reviewStatus: "rubric_review",
    pointsAwarded: 0,
    isObjective: false
  };
}

function createLogicalService({ getDb, now = () => Date.now() } = {}) {
  const readyDbs = new WeakMap();
  const publicMetaCache = new WeakMap(); // db -> { expiresAt, data }

  function invalidatePublicCache(db) {
    if (db) publicMetaCache.delete(db);
  }

  async function requireReadyDb() {
    const db = typeof getDb === "function" ? getDb() : null;
    if (!db) {
      throw httpError(503, "Logical Building service is temporarily unavailable.");
    }
    let readyPromise = readyDbs.get(db);
    if (!readyPromise) {
      readyPromise = ensureInitialLogicalBank(db, now()).catch((err) => {
        readyDbs.delete(db);
        throw err;
      });
      readyDbs.set(db, readyPromise);
    }
    await readyPromise;
    return db;
  }

  async function getSettingsDoc(db) {
    const existing = await db.collection("dsaLogicalSettings").findOne({ _id: DEFAULT_LOGICAL_SETTINGS._id });
    if (!existing) {
      return structuredClone(DEFAULT_LOGICAL_SETTINGS);
    }
    const storedRewards = existing.rewardsByDifficulty || {};
    const isLegacyDefaults = storedRewards.Easy === 3 && storedRewards.Medium === 5 && storedRewards.Hard === 8;
    return {
      _id: DEFAULT_LOGICAL_SETTINGS._id,
      dailyRewardCap: Number.isInteger(existing.dailyRewardCap) ? existing.dailyRewardCap : DEFAULT_LOGICAL_SETTINGS.dailyRewardCap,
      rewardsByDifficulty: isLegacyDefaults
        ? { ...DEFAULT_LOGICAL_SETTINGS.rewardsByDifficulty }
        : {
            ...DEFAULT_LOGICAL_SETTINGS.rewardsByDifficulty,
            ...storedRewards
          },
      unlockCostsByDifficulty: {
        ...DEFAULT_LOGICAL_SETTINGS.unlockCostsByDifficulty,
        ...(existing.unlockCostsByDifficulty || {})
      },
      updatedAt: existing.updatedAt || null,
      updatedBy: existing.updatedBy || null
    };
  }

  async function getCachedPublicMeta(db) {
    const cached = publicMetaCache.get(db);
    const ts = now();
    if (cached && cached.expiresAt > ts) {
      return cached.data;
    }

    const [published, settings] = await Promise.all([
      db.collection("dsaLogicalQuestions")
        .find({ status: "published" })
        .project({ id: 1, _id: 1, category: 1, difficulty: 1 })
        .toArray(),
      getSettingsDoc(db)
    ]);

    const categoryMeta = LOGICAL_CATEGORIES.map((catId) => {
      const meta = LOGICAL_CATEGORY_META[catId] || { id: catId, code: catId, title: catId, description: "" };
      const matching = published.filter((q) => q.category === meta.id);
      const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
      for (const q of matching) {
        if (byDifficulty[q.difficulty] != null) byDifficulty[q.difficulty] += 1;
      }
      return {
        ...meta,
        totalPublished: matching.length,
        byDifficulty
      };
    });

    const data = {
      categoryMeta,
      totalPublished: published.length,
      settings
    };
    publicMetaCache.set(db, { expiresAt: ts + PUBLIC_META_CACHE_TTL_MS, data });
    return data;
  }

  async function getMemberUnlockedSet(db, memberId, questionIds = null) {
    if (!memberId) return new Set();
    const filter = { memberId };
    if (Array.isArray(questionIds) && questionIds.length > 0) {
      filter.questionId = { $in: questionIds };
    }
    const rows = await db.collection("dsaLogicalUnlocks")
      .find(filter)
      .project({ questionId: 1 })
      .toArray();
    return new Set(rows.map((r) => r.questionId));
  }

  async function getHubSummary({ userId } = {}) {
    const db = await requireReadyDb();
    const [publicMeta, progressDoc, wallet] = await Promise.all([
      getCachedPublicMeta(db),
      userId ? db.collection("dsaLogicalProgress").findOne({ _id: userId }) : Promise.resolve(null),
      userId ? getMemberWalletBalance(db, userId) : Promise.resolve({ coins: 0 })
    ]);

    const prog = progressDoc || emptyProgressDoc(userId || "");
    const categories = publicMeta.categoryMeta.map((cat) => {
      const catProg = prog.byCategory?.[cat.id] || {};
      return {
        ...cat,
        userSolved: catProg.uniqueSolved || 0,
        userAttempts: catProg.attempted || 0,
        userAccuracy: catProg.accuracy || 0,
        userDifficultySolved: catProg.byDifficulty || { Easy: 0, Medium: 0, Hard: 0 }
      };
    });

    return {
      categories,
      totalPublished: publicMeta.totalPublished,
      walletBalance: wallet?.coins ?? 0,
      settings: {
        dailyRewardCap: publicMeta.settings.dailyRewardCap,
        rewardsByDifficulty: publicMeta.settings.rewardsByDifficulty,
        unlockCostsByDifficulty: publicMeta.settings.unlockCostsByDifficulty
      },
      progressSummary: {
        totalAttempted: prog.totalAttempted || 0,
        totalCorrect: prog.totalCorrect || 0,
        totalIncorrect: prog.totalIncorrect || 0,
        overallAccuracy: prog.overallAccuracy || 0,
        currentStreak: prog.currentStreak || 0,
        longestStreak: prog.longestStreak || 0,
        uniqueSolvedCount: prog.uniqueSolvedCount || 0,
        totalPublished: publicMeta.totalPublished,
        completionPercent: publicMeta.totalPublished > 0
          ? Math.min(100, Math.round(((prog.uniqueSolvedCount || 0) / publicMeta.totalPublished) * 1000) / 10)
          : 0,
        mastered: publicMeta.totalPublished > 0 && (prog.uniqueSolvedCount || 0) >= publicMeta.totalPublished,
        coinsEarned: prog.coinsEarned || 0,
        coinsSpent: prog.coinsSpent || 0,
        solutionsUnlockedCount: prog.solutionsUnlockedCount || 0
      }
    };
  }

  async function getProgressDashboard({ userId, page = 1, limit = 15 } = {}) {
    const db = await requireReadyDb();
    const [publicMeta, progressDoc, wallet, activeAttempts] = await Promise.all([
      getCachedPublicMeta(db),
      db.collection("dsaLogicalProgress").findOne({ _id: userId }),
      getMemberWalletBalance(db, userId),
      db.collection("dsaLogicalAttempts")
        .find({ userId, status: "in_progress" })
        .project({ totalQuestions: 1, answers: 1 })
        .toArray()
    ]);

    const prog = progressDoc || emptyProgressDoc(userId);
    const totalUnanswered = activeAttempts.reduce(
      (sum, a) => sum + Math.max(0, (a.totalQuestions || 0) - (a.answers?.length || 0)),
      0
    );

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 15));
    const fullHistory = Array.isArray(prog.recentHistory) ? prog.recentHistory : [];
    const totalHistory = fullHistory.length;
    const historySlice = fullHistory.slice((safePage - 1) * safeLimit, safePage * safeLimit);

    const categories = publicMeta.categoryMeta.map((cat) => {
      const c = prog.byCategory?.[cat.id] || {};
      return {
        id: cat.id,
        code: cat.code,
        title: cat.title,
        totalPublished: cat.totalPublished,
        availableByDifficulty: cat.byDifficulty,
        attempted: c.attempted || 0,
        correct: c.correct || 0,
        incorrect: c.incorrect || 0,
        accuracy: c.accuracy || 0,
        uniqueSolved: c.uniqueSolved || 0,
        completedByDifficulty: c.byDifficulty || { Easy: 0, Medium: 0, Hard: 0 },
        bestScore: c.bestScore || 0
      };
    });

    return {
      memberId: userId,
      walletBalance: wallet?.coins ?? 0,
      totalAttempted: prog.totalAttempted || 0,
      totalCorrect: prog.totalCorrect || 0,
      totalIncorrect: prog.totalIncorrect || 0,
      totalUnanswered,
      overallAccuracy: prog.overallAccuracy || 0,
      currentStreak: prog.currentStreak || 0,
      longestStreak: prog.longestStreak || 0,
      uniqueSolvedCount: prog.uniqueSolvedCount || 0,
      totalPublished: publicMeta.totalPublished,
      completionPercent: publicMeta.totalPublished > 0
        ? Math.min(100, Math.round(((prog.uniqueSolvedCount || 0) / publicMeta.totalPublished) * 1000) / 10)
        : 0,
      mastered: publicMeta.totalPublished > 0 && (prog.uniqueSolvedCount || 0) >= publicMeta.totalPublished,
      coinsEarned: prog.coinsEarned || 0,
      coinsSpent: prog.coinsSpent || 0,
      solutionsUnlockedCount: prog.solutionsUnlockedCount || 0,
      categories,
      history: {
        items: historySlice,
        total: totalHistory,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(totalHistory / safeLimit))
      }
    };
  }

  async function listPublishedPuzzles({ category, difficulty, search, page = 1, limit = 24, userId = null } = {}) {
    const db = await requireReadyDb();
    const query = { status: "published" };

    if (category && category !== "All") {
      const cat = normalizeEnum(category, LOGICAL_CATEGORIES);
      if (!cat) throw httpError(400, "Invalid puzzle category.");
      query.category = cat;
    }
    if (difficulty && difficulty !== "All") {
      const diff = normalizeEnum(difficulty, LOGICAL_DIFFICULTIES);
      if (!diff) throw httpError(400, "Invalid difficulty filter.");
      query.difficulty = diff;
    }
    if (search && String(search).trim()) {
      const re = new RegExp(escapeRegex(String(search).trim()), "i");
      query.$or = [{ title: re }, { statement: re }, { subtype: re }];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 24));
    const col = db.collection("dsaLogicalQuestions");

    const [total, rows, settings, progressDoc] = await Promise.all([
      col.countDocuments(query),
      col.find(query)
        .sort({ seedKey: 1, createdAt: 1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .toArray(),
      getSettingsDoc(db),
      userId ? db.collection("dsaLogicalProgress").findOne({ _id: userId }) : Promise.resolve(null)
    ]);

    const solvedSet = new Set(progressDoc?.uniqueSolvedIds || []);
    const qIds = rows.map((r) => r.id || r._id);
    const unlockedSet = userId ? await getMemberUnlockedSet(db, userId, qIds) : new Set();

    return {
      puzzles: rows.map((doc) => {
        const p = sanitizePublicQuestion(doc, settings);
        p.solvedByMe = solvedSet.has(p.id);
        p.solutionUnlocked = unlockedSet.has(p.id);
        return p;
      }),
      total,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(total / safeLimit))
    };
  }

  async function startAttempt({
    userId,
    userName,
    category,
    difficulty = "All",
    mode = "practice",
    questionId = null,
    count = 10
  }) {
    const db = await requireReadyDb();
    const cat = normalizeEnum(category, LOGICAL_CATEGORIES);
    if (!cat) {
      throw httpError(400, "Please select a valid Logical Building category.");
    }
    const diff = difficulty === "All" || !difficulty ? "All" : normalizeEnum(difficulty, LOGICAL_DIFFICULTIES);
    if (!diff) {
      throw httpError(400, "Please select Easy, Medium, Hard, or All difficulties.");
    }
    const safeMode = mode === "challenge" ? "challenge" : "practice";

    const col = db.collection("dsaLogicalQuestions");
    const settings = await getSettingsDoc(db);
    let selectedDocs = [];

    if (questionId) {
      const one = await col.findOne({ id: String(questionId), status: "published" });
      if (!one) {
        throw httpError(404, "Published puzzle not found.");
      }
      if (one.category !== cat) {
        throw httpError(400, "Puzzle does not belong to the selected category.");
      }
      selectedDocs = [one];
    } else {
      const query = { status: "published", category: cat };
      if (diff !== "All") query.difficulty = diff;
      const pool = await col.find(query).toArray();
      if (pool.length === 0) {
        throw httpError(400, "No published puzzles available for this category and difficulty.");
      }
      const shuffled = shuffleArray(pool);
      const takeCount = safeMode === "practice"
        ? 1
        : Math.min(pool.length, Math.min(10, Math.max(1, Number(count) || 10)));
      selectedDocs = shuffled.slice(0, takeCount);
    }

    const snapshots = selectedDocs.map((d) => buildQuestionSnapshot(d, settings));
    const qIds = snapshots.map((s) => s.questionId);
    const [unlockedSet, wallet] = await Promise.all([
      getMemberUnlockedSet(db, userId, qIds),
      getMemberWalletBalance(db, userId)
    ]);

    const timestamp = now();
    const doc = {
      attemptId: `lg-${crypto.randomUUID()}`,
      userId,
      userName: userName || "Member",
      category: cat,
      difficulty: diff,
      mode: safeMode,
      status: "in_progress",
      currentIndex: 0,
      totalQuestions: snapshots.length,
      questionSnapshots: snapshots,
      answers: [],
      score: 0,
      correctCount: 0,
      evaluatedCount: 0,
      accuracy: 0,
      coinsEarnedTotal: 0,
      startedAt: timestamp,
      completedAt: null,
      updatedAt: timestamp
    };

    await db.collection("dsaLogicalAttempts").insertOne(doc);
    return sanitizeAttempt(doc, unlockedSet, wallet?.coins ?? 0);
  }

  async function getAttempt({ attemptId, userId }) {
    const db = await requireReadyDb();
    const doc = await db.collection("dsaLogicalAttempts").findOne({ attemptId: String(attemptId) });
    if (!doc) throw httpError(404, "Puzzle attempt not found.");
    if (doc.userId !== userId) {
      throw httpError(403, "You do not have permission to view this puzzle attempt.");
    }
    const qIds = (doc.questionSnapshots || []).map((s) => s.questionId);
    const [unlockedSet, wallet] = await Promise.all([
      getMemberUnlockedSet(db, userId, qIds),
      getMemberWalletBalance(db, userId)
    ]);
    return sanitizeAttempt(doc, unlockedSet, wallet?.coins ?? 0);
  }

  async function recordAttemptProgress(db, { userId, snap, evaluation, coinsEarned, newScore, timestamp, countsAsSolved = true }) {
    const progressCol = db.collection("dsaLogicalProgress");
    const existing = (await progressCol.findOne({ _id: userId })) || emptyProgressDoc(userId);
    const byCategory = existing.byCategory || emptyCategoryProgress();
    const catStats = byCategory[snap.category] || {
      attempted: 0,
      correct: 0,
      incorrect: 0,
      accuracy: 0,
      uniqueSolved: 0,
      uniqueSolvedIds: [],
      byDifficulty: { Easy: 0, Medium: 0, Hard: 0 },
      bestScore: 0
    };

    const uniqueGlobal = new Set(existing.uniqueSolvedIds || []);
    const uniqueCat = new Set(catStats.uniqueSolvedIds || []);
    let totalAttempted = existing.totalAttempted || 0;
    let totalCorrect = existing.totalCorrect || 0;
    let totalIncorrect = existing.totalIncorrect || 0;
    let currentStreak = existing.currentStreak || 0;
    let longestStreak = existing.longestStreak || 0;

    if (evaluation.isObjective) {
      totalAttempted += 1;
      catStats.attempted = (catStats.attempted || 0) + 1;

      if (evaluation.isCorrect && countsAsSolved) {
        totalCorrect += 1;
        catStats.correct = (catStats.correct || 0) + 1;
        currentStreak += 1;
        if (currentStreak > longestStreak) longestStreak = currentStreak;

        uniqueGlobal.add(snap.questionId);
        if (!uniqueCat.has(snap.questionId)) {
          uniqueCat.add(snap.questionId);
          catStats.byDifficulty = catStats.byDifficulty || { Easy: 0, Medium: 0, Hard: 0 };
          if (catStats.byDifficulty[snap.difficulty] != null) {
            catStats.byDifficulty[snap.difficulty] += 1;
          }
        }
      } else if (!evaluation.isCorrect) {
        totalIncorrect += 1;
        catStats.incorrect = (catStats.incorrect || 0) + 1;
        currentStreak = 0;
      }

      catStats.uniqueSolvedIds = Array.from(uniqueCat);
      catStats.uniqueSolved = catStats.uniqueSolvedIds.length;
      catStats.accuracy = catStats.attempted > 0
        ? Math.round((catStats.correct / catStats.attempted) * 1000) / 10
        : 0;
      catStats.bestScore = Math.max(catStats.bestScore || 0, newScore || 0);
    }

    byCategory[snap.category] = catStats;

    const historyEntry = {
      type: "attempt",
      questionId: snap.questionId,
      title: snap.title,
      category: snap.category,
      difficulty: snap.difficulty,
      status: evaluation.reviewStatus,
      coinsEarned: coinsEarned || 0,
      coinsSpent: 0,
      timestamp
    };

    const recentHistory = [historyEntry, ...(existing.recentHistory || [])].slice(0, 50);
    const overallAccuracy = totalAttempted > 0
      ? Math.round((totalCorrect / totalAttempted) * 1000) / 10
      : 0;

    const updatedProgress = {
      _id: userId,
      memberId: userId,
      totalAttempted,
      totalCorrect,
      totalIncorrect,
      overallAccuracy,
      currentStreak,
      longestStreak,
      uniqueSolvedIds: Array.from(uniqueGlobal),
      uniqueSolvedCount: uniqueGlobal.size,
      coinsEarned: (existing.coinsEarned || 0) + (coinsEarned || 0),
      coinsSpent: existing.coinsSpent || 0,
      solutionsUnlockedCount: existing.solutionsUnlockedCount || 0,
      byCategory,
      recentHistory,
      updatedAt: timestamp
    };

    await progressCol.updateOne(
      { _id: userId },
      { $set: updatedProgress },
      { upsert: true }
    );

    return updatedProgress;
  }

  async function submitAnswer({ attemptId, userId, questionIndex, answer }) {
    const db = await requireReadyDb();
    const attemptsCol = db.collection("dsaLogicalAttempts");
    const doc = await attemptsCol.findOne({ attemptId: String(attemptId) });
    if (!doc) throw httpError(404, "Puzzle attempt not found.");
    if (doc.userId !== userId) {
      throw httpError(403, "You do not have permission to submit to this puzzle attempt.");
    }
    if (doc.status === "completed") {
      throw httpError(409, "This puzzle attempt is already completed.");
    }
    if (doc.status === "abandoned") {
      throw httpError(409, "This puzzle attempt was abandoned.");
    }

    const idx = Number(questionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= doc.totalQuestions) {
      throw httpError(400, "Invalid puzzle index.");
    }
    if ((doc.answers || []).some((a) => a.questionIndex === idx)) {
      throw httpError(409, "This puzzle has already been answered.");
    }

    const snap = doc.questionSnapshots[idx];
    const evaluation = evaluateSubmission(snap, answer);
    const settings = await getSettingsDoc(db);
    const timestamp = now();

    let coinsEarned = 0;
    let alreadyRewarded = false;
    let capReached = false;
    let walletBalance = null;
    const solutionAlreadyUnlocked = Boolean(
      await db.collection("dsaLogicalUnlocks").findOne({ _id: `${userId}:${snap.questionId}` })
    );
    const countsAsSolved = evaluation.isCorrect === true && !solutionAlreadyUnlocked;

    if (countsAsSolved) {
      const rewardAmt = snap.rewardCoins ?? resolveQuestionEconomics(snap, settings).rewardCoins;
      const creditRes = await creditLogicalSolveReward(db, {
        memberId: userId,
        questionId: snap.questionId,
        attemptId: doc.attemptId,
        coins: rewardAmt,
        dailyCap: settings.dailyRewardCap,
        now: new Date(timestamp)
      });
      coinsEarned = creditRes.credited || 0;
      alreadyRewarded = Boolean(creditRes.alreadyRewarded);
      capReached = Boolean(creditRes.capReached);
      walletBalance = creditRes.balance;
    } else {
      const w = await getMemberWalletBalance(db, userId);
      walletBalance = w?.coins ?? 0;
    }

    const answerEntry = {
      questionIndex: idx,
      questionId: snap.questionId,
      answerType: snap.answerType,
      submittedAnswer: evaluation.submittedAnswer,
      isCorrect: evaluation.isCorrect,
      reviewStatus: evaluation.reviewStatus,
      pointsAwarded: countsAsSolved ? evaluation.pointsAwarded : 0,
      coinsEarned,
      alreadyRewarded,
      capReached,
      solutionUnlockedBeforeSubmit: solutionAlreadyUnlocked,
      answeredAt: timestamp
    };

    const nextAnswers = [...(doc.answers || []), answerEntry];
    const nextScore = nextAnswers.reduce((sum, a) => sum + (a.pointsAwarded || 0), 0);
    const nextCoinsTotal = nextAnswers.reduce((sum, a) => sum + (a.coinsEarned || 0), 0);
    const objectiveAnswers = nextAnswers.filter((a) => a.isCorrect !== null);
    const nextCorrect = objectiveAnswers.filter((a) => a.isCorrect === true).length;
    const nextEvaluated = objectiveAnswers.length;
    const nextAccuracy = nextEvaluated > 0 ? Math.round((nextCorrect / nextEvaluated) * 100) : 0;
    const isNowComplete = nextAnswers.length >= doc.totalQuestions;

    const updateRes = await attemptsCol.updateOne(
      {
        attemptId: doc.attemptId,
        status: "in_progress",
        "answers.questionIndex": { $ne: idx }
      },
      {
        $push: { answers: answerEntry },
        $set: {
          currentIndex: Math.min(doc.totalQuestions - 1, idx + 1),
          score: nextScore,
          correctCount: nextCorrect,
          evaluatedCount: nextEvaluated,
          accuracy: nextAccuracy,
          coinsEarnedTotal: nextCoinsTotal,
          status: isNowComplete ? "completed" : "in_progress",
          completedAt: isNowComplete ? timestamp : null,
          updatedAt: timestamp
        }
      }
    );

    if (updateRes.matchedCount === 0) {
      throw httpError(409, "This puzzle has already been submitted.");
    }

    await recordAttemptProgress(db, {
      userId,
      snap,
      evaluation,
      coinsEarned,
      newScore: nextScore,
      timestamp,
      countsAsSolved: !solutionAlreadyUnlocked
    });

    const qIds = (doc.questionSnapshots || []).map((s) => s.questionId);
    const [updated, unlockedSet] = await Promise.all([
      attemptsCol.findOne({ attemptId: doc.attemptId }),
      getMemberUnlockedSet(db, userId, qIds)
    ]);

    return sanitizeAttempt(updated, unlockedSet, walletBalance);
  }

  async function unlockSolution({ memberId, questionId, attemptId = null }) {
    const db = await requireReadyDb();
    const unlocksCol = db.collection("dsaLogicalUnlocks");
    const unlockDocId = `${memberId}:${questionId}`;

    let snapOrDoc = null;
    if (attemptId) {
      const att = await db.collection("dsaLogicalAttempts").findOne({ attemptId: String(attemptId) });
      if (!att) throw httpError(404, "Puzzle attempt not found.");
      if (att.userId !== memberId) throw httpError(403, "You do not have permission to unlock for this attempt.");
      snapOrDoc = (att.questionSnapshots || []).find((s) => s.questionId === questionId) || null;
    }
    if (!snapOrDoc) {
      const qDoc = await db.collection("dsaLogicalQuestions").findOne({ id: String(questionId) });
      if (!qDoc) throw httpError(404, "Puzzle not found.");
      const settings = await getSettingsDoc(db);
      snapOrDoc = buildQuestionSnapshot(qDoc, settings);
    }

    const solPayload = {
      correctAnswerDisplay: formatCorrectAnswerDisplay(snapOrDoc.solution, snapOrDoc.answerType, snapOrDoc.options),
      explanation: snapOrDoc.solution?.explanation || "",
      solutionSteps: Array.isArray(snapOrDoc.solution?.solutionSteps) ? snapOrDoc.solution.solutionSteps.slice() : [],
      rubric: snapOrDoc.solution?.rubric || ""
    };

    const existingUnlock = await unlocksCol.findOne({ _id: unlockDocId });
    if (existingUnlock) {
      const wallet = await getMemberWalletBalance(db, memberId);
      return {
        unlocked: true,
        alreadyUnlocked: true,
        costCoins: 0,
        walletBalance: wallet?.coins ?? 0,
        solution: solPayload
      };
    }

    const settings = await getSettingsDoc(db);
    const costCoins = snapOrDoc.unlockCostCoins ?? resolveQuestionEconomics(snapOrDoc, settings).unlockCostCoins;
    const timestamp = now();

    const chargeRes = await chargeLogicalSolutionUnlock(db, {
      memberId,
      questionId: snapOrDoc.questionId,
      cost: costCoins,
      now: new Date(timestamp)
    });

    if (!chargeRes.ok) {
      throw httpError(402, "Insufficient coins to unlock this solution.", {
        code: "INSUFFICIENT_COINS",
        balance: chargeRes.balance,
        required: chargeRes.required
      });
    }

    await unlocksCol.updateOne(
      { _id: unlockDocId },
      {
        $setOnInsert: {
          _id: unlockDocId,
          memberId,
          questionId: snapOrDoc.questionId,
          costCoins: chargeRes.charged || 0,
          transactionId: chargeRes.transactionId || null,
          unlockedAt: timestamp
        }
      },
      { upsert: true }
    );

    if (!chargeRes.alreadyUnlocked) {
      const progressCol = db.collection("dsaLogicalProgress");
      const existingProg = (await progressCol.findOne({ _id: memberId })) || emptyProgressDoc(memberId);
      const historyEntry = {
        type: "unlock",
        questionId: snapOrDoc.questionId,
        title: snapOrDoc.title,
        category: snapOrDoc.category,
        difficulty: snapOrDoc.difficulty,
        status: "solution_unlocked",
        coinsEarned: 0,
        coinsSpent: chargeRes.charged || 0,
        timestamp
      };
      await progressCol.updateOne(
        { _id: memberId },
        {
          $set: {
            memberId,
            coinsSpent: (existingProg.coinsSpent || 0) + (chargeRes.charged || 0),
            solutionsUnlockedCount: (existingProg.solutionsUnlockedCount || 0) + 1,
            recentHistory: [historyEntry, ...(existingProg.recentHistory || [])].slice(0, 50),
            updatedAt: timestamp
          }
        },
        { upsert: true }
      );
    }

    return {
      unlocked: true,
      alreadyUnlocked: Boolean(chargeRes.alreadyUnlocked),
      costCoins: chargeRes.charged || 0,
      walletBalance: chargeRes.balance,
      solution: solPayload
    };
  }

  async function abandonAttempt({ attemptId, userId }) {
    const db = await requireReadyDb();
    const attemptsCol = db.collection("dsaLogicalAttempts");
    const doc = await attemptsCol.findOne({ attemptId: String(attemptId) });
    if (!doc) throw httpError(404, "Puzzle attempt not found.");
    if (doc.userId !== userId) {
      throw httpError(403, "You do not have permission to modify this attempt.");
    }
    if (doc.status === "in_progress") {
      await attemptsCol.updateOne(
        { attemptId: doc.attemptId },
        { $set: { status: "abandoned", updatedAt: now() } }
      );
    }
    const updated = await attemptsCol.findOne({ attemptId: doc.attemptId });
    return sanitizeAttempt(updated);
  }

  // ================= ADMIN QUESTION MANAGER & SETTINGS =================

  async function getAdminSettings() {
    const db = await requireReadyDb();
    return getSettingsDoc(db);
  }

  async function updateAdminSettings({ raw = {}, adminUser }) {
    const db = await requireReadyDb();
    const current = await getSettingsDoc(db);

    const nextDailyCap = raw.dailyRewardCap !== undefined
      ? Number(raw.dailyRewardCap)
      : current.dailyRewardCap;
    if (!Number.isInteger(nextDailyCap) || nextDailyCap < 0 || nextDailyCap > 10000) {
      throw httpError(400, "Daily reward cap must be an integer between 0 and 10000.");
    }

    const nextRewards = { ...current.rewardsByDifficulty };
    const nextCosts = { ...current.unlockCostsByDifficulty };
    for (const diff of LOGICAL_DIFFICULTIES) {
      if (raw.rewardsByDifficulty?.[diff] !== undefined) {
        const val = Number(raw.rewardsByDifficulty[diff]);
        if (!Number.isInteger(val) || val < 0 || val > 500) {
          throw httpError(400, `Invalid reward coins for ${diff}.`);
        }
        nextRewards[diff] = val;
      }
      if (raw.unlockCostsByDifficulty?.[diff] !== undefined) {
        const val = Number(raw.unlockCostsByDifficulty[diff]);
        if (!Number.isInteger(val) || val < 0 || val > 500) {
          throw httpError(400, `Invalid unlock cost for ${diff}.`);
        }
        nextCosts[diff] = val;
      }
    }

    const timestamp = now();
    const doc = {
      _id: DEFAULT_LOGICAL_SETTINGS._id,
      dailyRewardCap: nextDailyCap,
      rewardsByDifficulty: nextRewards,
      unlockCostsByDifficulty: nextCosts,
      updatedAt: timestamp,
      updatedBy: adminUser?.id || "admin"
    };

    await db.collection("dsaLogicalSettings").updateOne(
      { _id: DEFAULT_LOGICAL_SETTINGS._id },
      { $set: doc },
      { upsert: true }
    );
    invalidatePublicCache(db);
    return doc;
  }

  async function getAdminStats() {
    const db = await requireReadyDb();
    const [questions, totalAttempts, settings] = await Promise.all([
      db.collection("dsaLogicalQuestions").find({}).toArray(),
      db.collection("dsaLogicalAttempts").countDocuments({}),
      getSettingsDoc(db)
    ]);

    const byStatus = { draft: 0, review: 0, published: 0, archived: 0 };
    const byCategory = {};
    for (const c of LOGICAL_CATEGORIES) byCategory[c] = { total: 0, published: 0 };
    const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
    const byAnswerType = { mcq: 0, numeric: 0, ordered_steps: 0, open_ended: 0 };

    for (const q of questions) {
      if (byStatus[q.status] != null) byStatus[q.status] += 1;
      if (byCategory[q.category]) {
        byCategory[q.category].total += 1;
        if (q.status === "published") byCategory[q.category].published += 1;
      }
      if (byDifficulty[q.difficulty] != null) byDifficulty[q.difficulty] += 1;
      if (byAnswerType[q.answerType] != null) byAnswerType[q.answerType] += 1;
    }

    return {
      totalQuestions: questions.length,
      totalAttempts,
      byStatus,
      byCategory,
      byDifficulty,
      byAnswerType,
      settings
    };
  }

  async function listAdminQuestions({
    category,
    difficulty,
    status,
    answerType,
    search,
    page = 1,
    limit = 20
  } = {}) {
    const db = await requireReadyDb();
    const query = {};
    if (category && category !== "All") query.category = normalizeEnum(category, LOGICAL_CATEGORIES) || category;
    if (difficulty && difficulty !== "All") query.difficulty = normalizeEnum(difficulty, LOGICAL_DIFFICULTIES) || difficulty;
    if (status && status !== "All") query.status = normalizeEnum(status, LOGICAL_STATUSES) || status;
    if (answerType && answerType !== "All") query.answerType = normalizeEnum(answerType, LOGICAL_ANSWER_TYPES) || answerType;
    if (search && String(search).trim()) {
      const re = new RegExp(escapeRegex(String(search).trim()), "i");
      query.$or = [{ title: re }, { statement: re }, { subtype: re }, { id: re }];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const col = db.collection("dsaLogicalQuestions");
    const [total, items] = await Promise.all([
      col.countDocuments(query),
      col.find(query)
        .sort({ updatedAt: -1, createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .toArray()
    ]);

    return {
      questions: items,
      total,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(total / safeLimit))
    };
  }

  async function getAdminQuestion({ id }) {
    const db = await requireReadyDb();
    const doc = await db.collection("dsaLogicalQuestions").findOne({ id: String(id) });
    if (!doc) throw httpError(404, "Puzzle question not found.");
    return doc;
  }

  async function createQuestion({ raw, adminUser }) {
    const db = await requireReadyDb();
    const requirePublishable = raw?.status === "published";
    const validation = validateLogicalQuestionInput(raw, { requirePublishable });
    if (!validation.ok) {
      throw httpError(400, validation.errors[0] || "Invalid puzzle question.", { errors: validation.errors });
    }

    const norm = validation.normalized;
    const col = db.collection("dsaLogicalQuestions");
    if (!raw?.allowDuplicate) {
      const existingDup = await col.findOne({
        fingerprint: norm.fingerprint,
        status: { $ne: "archived" }
      });
      if (existingDup) {
        throw httpError(409, "A puzzle with the same category and statement already exists.");
      }
    }

    const timestamp = now();
    const safeStatus = normalizeEnum(raw?.status, LOGICAL_STATUSES) || "draft";
    const doc = {
      id: `lq-${crypto.randomUUID()}`,
      ...norm,
      status: safeStatus,
      acceptedAnswers: Array.isArray(raw?.acceptedAnswers) ? raw.acceptedAnswers.map((s) => String(s || "").trim()).filter(Boolean) : [],
      correctOrder: Array.isArray(raw?.correctOrder) ? raw.correctOrder.map((s) => String(s || "").trim()).filter(Boolean) : [],
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      createdBy: adminUser?.id || "admin",
      updatedBy: adminUser?.id || "admin"
    };

    await col.insertOne(doc);
    invalidatePublicCache(db);
    return doc;
  }

  async function updateQuestion({ id, raw, adminUser }) {
    const db = await requireReadyDb();
    const col = db.collection("dsaLogicalQuestions");
    const existing = await col.findOne({ id: String(id) });
    if (!existing) throw httpError(404, "Puzzle question not found.");

    const merged = {
      ...existing,
      ...raw,
      id: existing.id
    };
    const validation = validateLogicalQuestionInput(merged, {
      requirePublishable: merged.status === "published"
    });
    if (!validation.ok) {
      throw httpError(400, validation.errors[0] || "Invalid puzzle update.", { errors: validation.errors });
    }

    const norm = validation.normalized;
    const dup = await col.findOne({
      id: { $ne: existing.id },
      fingerprint: norm.fingerprint,
      status: { $ne: "archived" }
    });
    if (dup && !raw?.allowDuplicate) {
      throw httpError(409, "Another active puzzle with the same category and statement already exists.");
    }

    const timestamp = now();
    const safeStatus = normalizeEnum(merged.status, LOGICAL_STATUSES) || existing.status || "draft";
    const updatedFields = {
      ...norm,
      status: safeStatus,
      acceptedAnswers: Array.isArray(merged.acceptedAnswers) ? merged.acceptedAnswers.map((s) => String(s || "").trim()).filter(Boolean) : (existing.acceptedAnswers || []),
      correctOrder: Array.isArray(merged.correctOrder) ? merged.correctOrder.map((s) => String(s || "").trim()).filter(Boolean) : (existing.correctOrder || []),
      version: (existing.version || 1) + 1,
      updatedAt: timestamp,
      updatedBy: adminUser?.id || "admin"
    };

    await col.updateOne({ id: existing.id }, { $set: updatedFields });
    invalidatePublicCache(db);
    return await col.findOne({ id: existing.id });
  }

  async function setQuestionStatus({ id, status, adminUser }) {
    const db = await requireReadyDb();
    const targetStatus = normalizeEnum(status, LOGICAL_STATUSES);
    if (!targetStatus) throw httpError(400, "Invalid target status.");

    const col = db.collection("dsaLogicalQuestions");
    const existing = await col.findOne({ id: String(id) });
    if (!existing) throw httpError(404, "Puzzle question not found.");

    if (targetStatus === "published") {
      const validation = validateLogicalQuestionInput(
        { ...existing, status: "published" },
        { requirePublishable: true }
      );
      if (!validation.ok) {
        throw httpError(400, `Cannot publish: ${validation.errors.join(" ")}`, { errors: validation.errors });
      }
    }

    const timestamp = now();
    await col.updateOne(
      { id: existing.id },
      {
        $set: {
          status: targetStatus,
          version: (existing.version || 1) + 1,
          updatedAt: timestamp,
          updatedBy: adminUser?.id || "admin"
        }
      }
    );
    invalidatePublicCache(db);
    return await col.findOne({ id: existing.id });
  }

  async function deleteQuestion({ id, hard = false, adminUser }) {
    const db = await requireReadyDb();
    const col = db.collection("dsaLogicalQuestions");
    const existing = await col.findOne({ id: String(id) });
    if (!existing) throw httpError(404, "Puzzle question not found.");

    if (hard) {
      await col.deleteOne({ id: existing.id });
      invalidatePublicCache(db);
      return { deleted: true, id: existing.id };
    }
    await col.updateOne(
      { id: existing.id },
      {
        $set: {
          status: "archived",
          version: (existing.version || 1) + 1,
          updatedAt: now(),
          updatedBy: adminUser?.id || "admin"
        }
      }
    );
    invalidatePublicCache(db);
    return await col.findOne({ id: existing.id });
  }

  async function importQuestions({ format = "json", content, adminUser }) {
    const db = await requireReadyDb();
    const parsed = parseLogicalImportPayload({ format, content });
    if (!parsed.ok) {
      throw httpError(400, parsed.error || "Invalid import payload.");
    }

    const col = db.collection("dsaLogicalQuestions");
    const existingFps = new Set(
      (await col.find({ status: { $ne: "archived" } }).project({ fingerprint: 1 }).toArray())
        .map((d) => d.fingerprint)
    );

    const docsToInsert = [];
    const skippedDuplicates = [...parsed.duplicates];
    const timestamp = now();

    for (const draft of parsed.validDrafts) {
      const fp = draft.fingerprint || normalizeLogicalFingerprint(draft.category, draft.statement);
      if (existingFps.has(fp)) {
        skippedDuplicates.push({ title: draft.title, reason: "Already exists in question bank." });
        continue;
      }
      existingFps.add(fp);
      docsToInsert.push({
        id: `lq-${crypto.randomUUID()}`,
        ...draft,
        status: "draft",
        version: 1,
        createdAt: timestamp,
        updatedAt: timestamp,
        createdBy: adminUser?.id || "admin",
        updatedBy: adminUser?.id || "admin"
      });
    }

    if (docsToInsert.length > 0) {
      await col.insertMany(docsToInsert);
      invalidatePublicCache(db);
    }

    return {
      importedCount: docsToInsert.length,
      skippedDuplicates,
      errors: parsed.errors,
      totalRows: parsed.totalRows
    };
  }

  async function exportQuestions({ format = "json", category, status } = {}) {
    const db = await requireReadyDb();
    const query = {};
    if (category && category !== "All") query.category = normalizeEnum(category, LOGICAL_CATEGORIES) || category;
    if (status && status !== "All") query.status = normalizeEnum(status, LOGICAL_STATUSES) || status;

    const items = await db.collection("dsaLogicalQuestions")
      .find(query)
      .sort({ category: 1, difficulty: 1, createdAt: 1 })
      .toArray();

    const safeFormat = String(format || "json").toLowerCase();
    if (safeFormat === "csv") {
      return {
        contentType: "text/csv; charset=utf-8",
        filename: "dsa-logical-questions.csv",
        body: toCsvLogicalQuestions(items)
      };
    }
    return {
      contentType: "application/json; charset=utf-8",
      filename: "dsa-logical-questions.json",
      body: JSON.stringify(items, null, 2)
    };
  }

  return {
    ensureSeeded: requireReadyDb,
    getHubSummary,
    getProgressDashboard,
    listPublishedPuzzles,
    startAttempt,
    getAttempt,
    submitAnswer,
    unlockSolution,
    abandonAttempt,
    getAdminSettings,
    updateAdminSettings,
    getAdminStats,
    listAdminQuestions,
    getAdminQuestion,
    createQuestion,
    updateQuestion,
    setQuestionStatus,
    deleteQuestion,
    importQuestions,
    exportQuestions
  };
}

module.exports = {
  createLogicalService,
  DEFAULT_LOGICAL_SETTINGS
};
