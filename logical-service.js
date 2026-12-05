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

function sanitizePublicQuestion(doc) {
  return {
    id: doc.id,
    version: doc.version || 1,
    category: doc.category,
    subtype: doc.subtype || "",
    difficulty: doc.difficulty,
    title: doc.title,
    statement: doc.statement,
    assumptions: doc.assumptions || "",
    imageUrl: doc.imageUrl || "",
    imageAlt: doc.imageAlt || "",
    answerType: doc.answerType,
    options: Array.isArray(doc.options) ? doc.options.slice() : [],
    stepPool: doc.answerType === "ordered_steps" && Array.isArray(doc.correctOrder)
      ? shuffleArray(doc.correctOrder)
      : []
  };
}

function buildQuestionSnapshot(doc) {
  const stepPool = doc.answerType === "ordered_steps" && Array.isArray(doc.correctOrder)
    ? shuffleArray(doc.correctOrder)
    : [];
  return {
    questionId: doc.id,
    version: doc.version || 1,
    category: doc.category,
    subtype: doc.subtype || "",
    difficulty: doc.difficulty,
    title: doc.title,
    statement: doc.statement,
    assumptions: doc.assumptions || "",
    imageUrl: doc.imageUrl || "",
    imageAlt: doc.imageAlt || "",
    answerType: doc.answerType,
    options: Array.isArray(doc.options) ? doc.options.slice() : [],
    stepPool,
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

function sanitizeAttempt(doc) {
  if (!doc) return null;
  const answersByIdx = new Map();
  for (const ans of doc.answers || []) {
    answersByIdx.set(ans.questionIndex, ans);
  }
  const isCompleted = doc.status === "completed";

  const questions = (doc.questionSnapshots || []).map((snap, idx) => {
    const answered = answersByIdx.get(idx) || null;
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
      imageUrl: snap.imageUrl || "",
      imageAlt: snap.imageAlt || "",
      answerType: snap.answerType,
      options: Array.isArray(snap.options) ? snap.options.slice() : [],
      stepPool: Array.isArray(snap.stepPool) ? snap.stepPool.slice() : [],
      answered: Boolean(answered)
    };
    if (answered || isCompleted) {
      base.feedback = {
        submittedAnswer: answered ? answered.submittedAnswer : null,
        isCorrect: answered ? answered.isCorrect : null,
        reviewStatus: answered ? answered.reviewStatus : "unanswered",
        pointsAwarded: answered ? answered.pointsAwarded : 0,
        correctAnswerDisplay: formatCorrectAnswerDisplay(snap.solution, snap.answerType, snap.options),
        explanation: snap.solution?.explanation || "",
        solutionSteps: Array.isArray(snap.solution?.solutionSteps) ? snap.solution.solutionSteps.slice() : [],
        rubric: snap.solution?.rubric || ""
      };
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

  // open_ended: NEVER auto-mark arbitrary text as correct; return rubric review.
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

  async function getHubSummary({ userId } = {}) {
    const db = await requireReadyDb();
    const published = await db.collection("dsaLogicalQuestions")
      .find({ status: "published" })
      .project({ id: 1, category: 1, difficulty: 1 })
      .toArray();

    const solvedByCat = new Map();
    const attemptsByCat = new Map();
    if (userId) {
      const userAttempts = await db.collection("dsaLogicalAttempts")
        .find({ userId })
        .project({ category: 1, answers: 1, status: 1 })
        .toArray();
      for (const att of userAttempts) {
        attemptsByCat.set(att.category, (attemptsByCat.get(att.category) || 0) + 1);
        if (!solvedByCat.has(att.category)) solvedByCat.set(att.category, new Set());
        const set = solvedByCat.get(att.category);
        for (const ans of att.answers || []) {
          if (ans.isCorrect === true && ans.questionId) {
            set.add(ans.questionId);
          }
        }
      }
    }

    const categories = LOGICAL_CATEGORIES.map((catId) => {
      const meta = LOGICAL_CATEGORY_META[catId] || { id: catId, code: catId, title: catId, description: "" };
      const matching = published.filter((q) => q.category === meta.id);
      const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
      for (const q of matching) {
        if (byDifficulty[q.difficulty] != null) {
          byDifficulty[q.difficulty] += 1;
        }
      }
      return {
        ...meta,
        totalPublished: matching.length,
        byDifficulty,
        userSolved: solvedByCat.get(meta.id)?.size || 0,
        userAttempts: attemptsByCat.get(meta.id) || 0
      };
    });

    return {
      categories,
      totalPublished: published.length
    };
  }

  async function listPublishedPuzzles({ category, difficulty, search, page = 1, limit = 24 } = {}) {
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
    const total = await col.countDocuments(query);
    const rows = await col.find(query)
      .sort({ seedKey: 1, createdAt: 1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .toArray();

    return {
      puzzles: rows.map(sanitizePublicQuestion),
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

    const snapshots = selectedDocs.map(buildQuestionSnapshot);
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
      startedAt: timestamp,
      completedAt: null,
      updatedAt: timestamp
    };

    await db.collection("dsaLogicalAttempts").insertOne(doc);
    return sanitizeAttempt(doc);
  }

  async function getAttempt({ attemptId, userId }) {
    const db = await requireReadyDb();
    const doc = await db.collection("dsaLogicalAttempts").findOne({ attemptId: String(attemptId) });
    if (!doc) throw httpError(404, "Puzzle attempt not found.");
    if (doc.userId !== userId) {
      throw httpError(403, "You do not have permission to view this puzzle attempt.");
    }
    return sanitizeAttempt(doc);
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
    const timestamp = now();

    const answerEntry = {
      questionIndex: idx,
      questionId: snap.questionId,
      answerType: snap.answerType,
      submittedAnswer: evaluation.submittedAnswer,
      isCorrect: evaluation.isCorrect,
      reviewStatus: evaluation.reviewStatus,
      pointsAwarded: evaluation.pointsAwarded,
      answeredAt: timestamp
    };

    const nextAnswers = [...(doc.answers || []), answerEntry];
    const nextScore = nextAnswers.reduce((sum, a) => sum + (a.pointsAwarded || 0), 0);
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
          status: isNowComplete ? "completed" : "in_progress",
          completedAt: isNowComplete ? timestamp : null,
          updatedAt: timestamp
        }
      }
    );

    if (updateRes.matchedCount === 0) {
      throw httpError(409, "This puzzle has already been submitted.");
    }

    const updated = await attemptsCol.findOne({ attemptId: doc.attemptId });
    return sanitizeAttempt(updated);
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

  // ================= ADMIN QUESTION MANAGER =================

  async function getAdminStats() {
    const db = await requireReadyDb();
    const questions = await db.collection("dsaLogicalQuestions").find({}).toArray();
    const totalAttempts = await db.collection("dsaLogicalAttempts").countDocuments({});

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
      byAnswerType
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
    const total = await col.countDocuments(query);
    const items = await col.find(query)
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .toArray();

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
    return await col.findOne({ id: existing.id });
  }

  async function deleteQuestion({ id, hard = false, adminUser }) {
    const db = await requireReadyDb();
    const col = db.collection("dsaLogicalQuestions");
    const existing = await col.findOne({ id: String(id) });
    if (!existing) throw httpError(404, "Puzzle question not found.");

    if (hard) {
      await col.deleteOne({ id: existing.id });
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
    listPublishedPuzzles,
    startAttempt,
    getAttempt,
    submitAnswer,
    abandonAttempt,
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
  createLogicalService
};
