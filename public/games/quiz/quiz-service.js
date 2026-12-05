"use strict";

const crypto = require("node:crypto");
const {
  QUIZ_DIFFICULTIES,
  QUIZ_TOPICS,
  QUIZ_TYPES,
  QUIZ_TYPE_LABELS,
  normalizeEnum
} = require("./question-validation");
const { loadPlayerCharacterAppearance } = require("../shared/character-adapter");
const { getQuizEntryFee, chargeQuizEntryFee, refundQuizEntryFee } = require("../shared/wallet-adapter");

const DEFAULT_QUESTION_COUNT = 10;
const DEFAULT_TIME_PER_QUESTION_SEC = 30;
const POINTS_PER_CORRECT = 10;

function secureShuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function selectBalancedQuestions(pool, count, recentQuestionIds = new Set()) {
  const freshPool = pool.filter(q => !recentQuestionIds.has(q._id));
  const preferred = freshPool.length >= count ? freshPool : [...freshPool, ...pool.filter(q => recentQuestionIds.has(q._id))];

  const buckets = new Map();
  for (const t of QUIZ_TYPES) buckets.set(t, []);
  for (const q of secureShuffle(preferred)) {
    const key = buckets.has(q.type) ? q.type : QUIZ_TYPES[0];
    buckets.get(key).push(q);
  }

  const selected = [];
  const selectedIds = new Set();
  const typesOrder = secureShuffle(QUIZ_TYPES);

  // Round-robin across the 6 question types to balance formats
  let progressed = true;
  while (selected.length < count && progressed) {
    progressed = false;
    for (const t of typesOrder) {
      if (selected.length >= count) break;
      const list = buckets.get(t);
      while (list.length > 0) {
        const candidate = list.shift();
        if (!selectedIds.has(candidate._id)) {
          selected.push(candidate);
          selectedIds.add(candidate._id);
          progressed = true;
          break;
        }
      }
    }
  }
  return secureShuffle(selected);
}

function buildPerformanceSummary({ score, accuracy }) {
  if (score >= 90) return "Outstanding mastery! Your algorithmic intuition and complexity reasoning are razor sharp.";
  if (score >= 70) return `Strong run (${accuracy}% accuracy)! Review any missed nuances below to push for a perfect 100.`;
  if (score >= 50) return "Solid effort! Check the step-by-step explanations below to strengthen your pattern recognition.";
  return "Good warm-up! Use the full answer review below to turn tricky concepts into strengths.";
}

function sanitizeAttemptForClient(doc, now = new Date()) {
  if (!doc) return null;
  const isCompleted = doc.status === "completed";
  const questions = Array.isArray(doc.questions) ? doc.questions : [];
  const answers = Array.isArray(doc.answers) ? doc.answers : [];
  const idx = Math.min(Math.max(0, Number(doc.currentQuestionIndex) || 0), Math.max(0, questions.length - 1));
  const currentQ = !isCompleted && questions[idx] ? questions[idx] : null;

  const base = {
    id: doc._id,
    status: doc.status,
    difficulty: doc.difficulty,
    mode: doc.mode,
    topic: doc.topic || null,
    entryFee: doc.entryFee || 0,
    totalQuestions: questions.length,
    pointsPerQuestion: POINTS_PER_CORRECT,
    maxScore: questions.length * POINTS_PER_CORRECT,
    timePerQuestionSec: doc.timePerQuestionSec || DEFAULT_TIME_PER_QUESTION_SEC,
    currentQuestionIndex: isCompleted ? questions.length : idx,
    serverNow: new Date(now).toISOString(),
    questionStartedAt: !isCompleted && doc.questionStartedAt ? new Date(doc.questionStartedAt).toISOString() : null,
    questionEndsAt: !isCompleted && doc.questionEndsAt ? new Date(doc.questionEndsAt).toISOString() : null,
    player: doc.player,
    answersSummary: answers.map(a => ({
      questionIndex: a.questionIndex,
      locked: Boolean(a.locked),
      timedOut: Boolean(a.timedOut),
      selectedIndex: a.selectedIndex ?? null
    })),
    currentQuestion: currentQ
      ? {
          index: idx,
          questionNumber: idx + 1,
          questionId: currentQ.questionId,
          version: currentQ.version,
          type: currentQ.type,
          typeLabel: QUIZ_TYPE_LABELS[currentQ.type] || currentQ.type,
          topic: currentQ.topic,
          difficulty: currentQ.difficulty,
          language: currentQ.language || null,
          statement: currentQ.statement,
          codeSnippet: currentQ.codeSnippet || null,
          options: currentQ.options
          // CRITICAL: correctIndex and explanation are intentionally omitted during active quiz
        }
      : null,
    createdAt: doc.createdAt,
    completedAt: doc.completedAt || null
  };

  if (isCompleted) {
    base.score = doc.score;
    base.accuracy = doc.accuracy;
    base.correctCount = doc.correctCount;
    base.incorrectCount = doc.incorrectCount;
    base.unansweredCount = doc.unansweredCount;
    base.totalTimeMs = doc.totalTimeMs;
    base.topicBreakdown = doc.topicBreakdown || [];
    base.summaryMessage = doc.summaryMessage || "";
    base.review = questions.map((q, qIdx) => {
      const ans = answers[qIdx] || { selectedIndex: null, timedOut: true };
      const selectedIndex = Number.isInteger(ans.selectedIndex) ? ans.selectedIndex : null;
      const resultStatus = selectedIndex === null
        ? "unanswered"
        : selectedIndex === q.correctIndex
          ? "correct"
          : "incorrect";
      return {
        index: qIdx,
        questionNumber: qIdx + 1,
        questionId: q.questionId,
        version: q.version,
        type: q.type,
        typeLabel: QUIZ_TYPE_LABELS[q.type] || q.type,
        topic: q.topic,
        difficulty: q.difficulty,
        language: q.language || null,
        statement: q.statement,
        codeSnippet: q.codeSnippet || null,
        options: q.options,
        selectedIndex,
        correctIndex: q.correctIndex,
        status: resultStatus,
        timedOut: Boolean(ans.timedOut),
        explanation: q.explanation || "",
        pointsEarned: resultStatus === "correct" ? POINTS_PER_CORRECT : 0
      };
    });
  }

  return base;
}

function createQuizService({
  db,
  questionBank,
  now = () => new Date(),
  questionCount = DEFAULT_QUESTION_COUNT,
  timePerQuestionSec = DEFAULT_TIME_PER_QUESTION_SEC
}) {
  const attemptsCol = () => db.collection("dsaQuizAttempts");
  const questionsCol = () => db.collection("dsaQuizQuestions");

  async function requireOwnedAttempt(attemptId, userId) {
    if (!attemptId || !/^quiz-[a-z0-9-]{8,64}$/i.test(String(attemptId))) {
      const err = new Error("Quiz attempt not found.");
      err.status = 404;
      throw err;
    }
    const doc = await attemptsCol().findOne({ _id: attemptId });
    if (!doc) {
      const err = new Error("Quiz attempt not found.");
      err.status = 404;
      throw err;
    }
    if (doc.userId !== userId) {
      const err = new Error("You do not have access to this quiz attempt.");
      err.status = 403;
      throw err;
    }
    return doc;
  }

  async function getActiveAttempt({ userId }) {
    const doc = await attemptsCol().findOne({ userId, status: "active" });
    if (!doc) return null;
    return advanceExpiredQuestions(doc);
  }

  function finalizePayload(questions, answers, createdAt, ts) {
    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    const topicMap = new Map();

    questions.forEach((q, i) => {
      const ans = answers[i] || { selectedIndex: null };
      const sel = Number.isInteger(ans.selectedIndex) ? ans.selectedIndex : null;
      const entry = topicMap.get(q.topic) || { topic: q.topic, total: 0, correct: 0 };
      entry.total += 1;
      if (sel === null) {
        unansweredCount += 1;
      } else if (sel === q.correctIndex) {
        correctCount += 1;
        entry.correct += 1;
      } else {
        incorrectCount += 1;
      }
      topicMap.set(q.topic, entry);
    });

    const total = Math.max(1, questions.length);
    const score = correctCount * POINTS_PER_CORRECT;
    const accuracy = Math.round((correctCount / total) * 100);
    const totalTimeMs = Math.max(1000, ts.getTime() - new Date(createdAt).getTime());
    const topicBreakdown = [...topicMap.values()].map(t => ({
      ...t,
      accuracy: Math.round((t.correct / Math.max(1, t.total)) * 100)
    }));

    return {
      status: "completed",
      score,
      accuracy,
      correctCount,
      incorrectCount,
      unansweredCount,
      totalTimeMs,
      topicBreakdown,
      summaryMessage: buildPerformanceSummary({ score, accuracy }),
      completedAt: ts
    };
  }

  async function advanceExpiredQuestions(doc) {
    if (!doc || doc.status !== "active") return sanitizeAttemptForClient(doc, now());
    let currentDoc = doc;
    const perQMs = (currentDoc.timePerQuestionSec || timePerQuestionSec) * 1000;
    const ts = now();

    // Advance through any question deadlines that have elapsed while disconnected/idle
    while (currentDoc.status === "active" && currentDoc.questionEndsAt && ts.getTime() >= new Date(currentDoc.questionEndsAt).getTime()) {
      const qIdx = currentDoc.currentQuestionIndex || 0;
      const nextAnswers = [...(currentDoc.answers || [])];
      if (!nextAnswers[qIdx]?.locked) {
        nextAnswers[qIdx] = {
          questionIndex: qIdx,
          selectedIndex: null,
          locked: true,
          timedOut: true,
          answeredAt: new Date(currentDoc.questionEndsAt)
        };
      }
      const nextIdx = qIdx + 1;
      const isDone = nextIdx >= currentDoc.questions.length;
      const prevEndMs = new Date(currentDoc.questionEndsAt).getTime();

      const updateFields = isDone
        ? {
            answers: nextAnswers,
            currentQuestionIndex: nextIdx,
            questionStartedAt: null,
            questionEndsAt: null,
            updatedAt: ts,
            ...finalizePayload(currentDoc.questions, nextAnswers, currentDoc.createdAt, ts)
          }
        : {
            answers: nextAnswers,
            currentQuestionIndex: nextIdx,
            questionStartedAt: new Date(prevEndMs),
            questionEndsAt: new Date(prevEndMs + perQMs),
            updatedAt: ts
          };

      const res = await attemptsCol().updateOne(
        { _id: currentDoc._id, status: "active", currentQuestionIndex: qIdx },
        { $set: updateFields }
      );
      currentDoc = await attemptsCol().findOne({ _id: currentDoc._id });
      if (!res?.matchedCount) break;
    }

    return sanitizeAttemptForClient(currentDoc, ts);
  }

  async function startAttempt({ userId, userName = "Challenger", difficulty = "Medium", mode = "mixed", topic = null, idempotencyKey = null }) {
    await questionBank.ensureSeeded();
    const cleanDiff = normalizeEnum(difficulty, QUIZ_DIFFICULTIES, "Medium");
    const cleanMode = String(mode || "mixed").trim().toLowerCase() === "topic" ? "topic" : "mixed";
    const cleanTopic = cleanMode === "topic" ? normalizeEnum(topic, QUIZ_TOPICS) : null;
    const ts = now();

    const attemptId = idempotencyKey && /^[a-z0-9-]{8,64}$/i.test(String(idempotencyKey))
      ? `quiz-${String(idempotencyKey).toLowerCase()}`
      : `quiz-${crypto.randomUUID()}`;

    const existingIdem = await attemptsCol().findOne({ _id: attemptId });
    if (existingIdem) {
      if (existingIdem.userId !== userId) {
        const err = new Error("Forbidden quiz identifier.");
        err.status = 403;
        throw err;
      }
      return sanitizeAttemptForClient(existingIdem, ts);
    }

    // Prevent simultaneous duplicate active quiz sessions for the same user
    const existingActive = await attemptsCol().findOne({ userId, status: "active" });
    if (existingActive) {
      const synced = await advanceExpiredQuestions(existingActive);
      if (synced.status === "active") {
        return synced;
      }
    }

    const avail = await questionBank.getPublicAvailability({
      difficulty: cleanDiff,
      mode: cleanMode,
      topic: cleanTopic,
      requiredCount: questionCount
    });
    if (!avail.available) {
      const err = new Error(avail.reason || "Insufficient published questions for this configuration.");
      err.status = 409;
      err.code = "INSUFFICIENT_QUESTIONS";
      throw err;
    }

    const filter = { status: "published", difficulty: cleanDiff };
    if (cleanMode === "topic") filter.topic = cleanTopic;
    const poolCursor = questionsCol().find(filter);
    const pool = typeof poolCursor.toArray === "function" ? await poolCursor.toArray() : [];

    // Avoid excessive repetition from recent attempts
    const recentCursor = attemptsCol().find({ userId });
    const recentAttempts = typeof recentCursor.toArray === "function" ? await recentCursor.toArray() : [];
    recentAttempts.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    const recentIds = new Set();
    for (const prev of recentAttempts.slice(0, 3)) {
      for (const pq of prev.questions || []) recentIds.add(pq.questionId);
    }

    const selected = selectBalancedQuestions(pool, questionCount, recentIds);
    const snapshots = selected.map(q => ({
      questionId: q._id,
      version: q.version || 1,
      type: q.type,
      topic: q.topic,
      difficulty: q.difficulty,
      language: q.language || null,
      statement: q.statement,
      codeSnippet: q.codeSnippet || null,
      options: [...q.options],
      correctIndex: q.correctIndex,
      explanation: q.explanation || ""
    }));

    const entryFee = getQuizEntryFee();
    const playerCharacter = await loadPlayerCharacterAppearance(db, userId);
    const debit = await chargeQuizEntryFee(db, { memberId: userId, attemptId, fee: entryFee, now: ts });
    if (!debit.ok) {
      const err = new Error(`Insufficient DSAverse Coins. Required: ${debit.required}, Balance: ${debit.balance}.`);
      err.status = 409;
      err.code = "INSUFFICIENT_COINS";
      throw err;
    }

    const perQMs = timePerQuestionSec * 1000;
    const doc = {
      _id: attemptId,
      userId,
      status: "active",
      difficulty: cleanDiff,
      mode: cleanMode,
      topic: cleanTopic,
      entryFee,
      timePerQuestionSec,
      currentQuestionIndex: 0,
      questionStartedAt: ts,
      questionEndsAt: new Date(ts.getTime() + perQMs),
      player: {
        userId,
        name: userName,
        appearance: playerCharacter.appearance
      },
      questions: snapshots,
      answers: [],
      createdAt: ts,
      updatedAt: ts,
      completedAt: null
    };

    try {
      await attemptsCol().insertOne(doc);
      return sanitizeAttemptForClient(doc, ts);
    } catch (err) {
      await refundQuizEntryFee(db, { memberId: userId, attemptId, fee: entryFee, now: new Date() }).catch(() => {});
      throw err;
    }
  }

  async function getAttempt({ attemptId, userId }) {
    const doc = await requireOwnedAttempt(attemptId, userId);
    return advanceExpiredQuestions(doc);
  }

  async function submitAnswer({ attemptId, userId, questionIndex, selectedIndex }) {
    const ts = now();
    const doc = await requireOwnedAttempt(attemptId, userId);
    if (doc.status !== "active") {
      const err = new Error("This quiz attempt has already been completed.");
      err.status = 409;
      err.code = "QUIZ_COMPLETED";
      throw err;
    }

    const qIdx = Number(questionIndex);
    if (!Number.isInteger(qIdx) || qIdx !== doc.currentQuestionIndex) {
      const err = new Error("Question is not active or has already been answered.");
      err.status = 409;
      err.code = "DUPLICATE_OR_STALE_ANSWER";
      throw err;
    }

    if (doc.answers?.[qIdx]?.locked) {
      const err = new Error("Answer for this question is already locked.");
      err.status = 409;
      err.code = "DUPLICATE_ANSWER";
      throw err;
    }

    // Server-authoritative deadline check (1000ms network grace)
    if (doc.questionEndsAt && ts.getTime() > new Date(doc.questionEndsAt).getTime() + 1000) {
      return advanceExpiredQuestions(doc);
    }

    const selIdx = Number(selectedIndex);
    if (!Number.isInteger(selIdx) || selIdx < 0 || selIdx > 3) {
      const err = new Error("selectedIndex must be 0, 1, 2, or 3.");
      err.status = 400;
      throw err;
    }

    const nextAnswers = [...(doc.answers || [])];
    nextAnswers[qIdx] = {
      questionIndex: qIdx,
      selectedIndex: selIdx,
      locked: true,
      timedOut: false,
      answeredAt: ts
    };

    const nextIdx = qIdx + 1;
    const isDone = nextIdx >= doc.questions.length;
    const perQMs = (doc.timePerQuestionSec || timePerQuestionSec) * 1000;

    const updateFields = isDone
      ? {
          answers: nextAnswers,
          currentQuestionIndex: nextIdx,
          questionStartedAt: null,
          questionEndsAt: null,
          updatedAt: ts,
          ...finalizePayload(doc.questions, nextAnswers, doc.createdAt, ts)
        }
      : {
          answers: nextAnswers,
          currentQuestionIndex: nextIdx,
          questionStartedAt: ts,
          questionEndsAt: new Date(ts.getTime() + perQMs),
          updatedAt: ts
        };

    const writeRes = await attemptsCol().updateOne(
      { _id: doc._id, status: "active", currentQuestionIndex: qIdx },
      { $set: updateFields }
    );
    if (!writeRes?.matchedCount) {
      const err = new Error("Question has already been finalized.");
      err.status = 409;
      err.code = "DUPLICATE_OR_STALE_ANSWER";
      throw err;
    }

    const updated = await attemptsCol().findOne({ _id: doc._id });
    return sanitizeAttemptForClient(updated, ts);
  }

  async function handleTimeout({ attemptId, userId, questionIndex }) {
    const doc = await requireOwnedAttempt(attemptId, userId);
    if (doc.status !== "active") {
      return sanitizeAttemptForClient(doc, now());
    }
    const ts = now();
    const qIdx = Number(questionIndex);
    if (Number.isInteger(qIdx) && qIdx !== doc.currentQuestionIndex) {
      return advanceExpiredQuestions(doc);
    }
    if (doc.questionEndsAt && ts.getTime() + 500 < new Date(doc.questionEndsAt).getTime()) {
      const err = new Error("Question timer has not expired yet.");
      err.status = 409;
      err.code = "QUESTION_STILL_ACTIVE";
      throw err;
    }
    return advanceExpiredQuestions(doc);
  }

  return {
    startAttempt,
    getActiveAttempt,
    getAttempt,
    submitAnswer,
    handleTimeout
  };
}

module.exports = {
  DEFAULT_QUESTION_COUNT,
  DEFAULT_TIME_PER_QUESTION_SEC,
  POINTS_PER_CORRECT,
  sanitizeAttemptForClient,
  createQuizService
};
