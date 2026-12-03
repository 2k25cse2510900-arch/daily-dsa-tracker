"use strict";

const crypto = require("node:crypto");
const {
  LIMITS,
  normalizeExecutionLanguage,
  executeCodeSnippet,
  compareOutputs
} = require("../../code-execution-engine");
const { selectMatchProblems, getProblemById, sanitizeProblemForActiveRound } = require("./problem-bank");
const { scoreBattleSubmission, explainEfficiencyComparison } = require("./scoring");
const { normalizeDifficulty, getAiProgressSnapshot, getAiSubmissionForProblem } = require("./ai-opponent");
const { loadPlayerCharacterAppearance, getAiOpponentAppearance } = require("../shared/character-adapter");
const { getBattleEntryFee, chargeBattleEntryFee, refundBattleEntryFee } = require("../shared/wallet-adapter");

const DEFAULT_ROUND_DURATION_MS = 5 * 60 * 1000;
const BATTLE_LANGUAGES = Object.freeze(["python3", "javascript", "java", "cpp"]);

function normalizeBattleLanguage(lang) {
  const norm = normalizeExecutionLanguage(lang);
  return BATTLE_LANGUAGES.includes(norm) ? norm : "python3";
}

function createDefaultRunner(provider = null) {
  return async ({ sourceCode, language, cases }) => {
    const started = Date.now();
    const results = [];
    let passedCount = 0;
    for (let i = 0; i < cases.length; i++) {
      const tc = cases[i];
      const exec = await executeCodeSnippet({
        sourceCode,
        language,
        customInput: tc.input,
        customExpectedOutput: tc.expectedOutput,
        provider,
        timeoutMs: LIMITS.DEFAULT_TIMEOUT_MS
      });
      if (exec?.status === "unavailable") {
        const err = new Error(exec.stderr || "Code execution sandbox is unavailable.");
        err.status = 503;
        err.code = "EXECUTION_SANDBOX_UNAVAILABLE";
        throw err;
      }
      const cmp = compareOutputs(exec?.stdout ?? exec?.actualOutput ?? "", tc.expectedOutput);
      const passed = Boolean(exec?.passed || cmp?.matches === true);
      if (passed) passedCount += 1;
      results.push({
        index: i + 1,
        passed,
        status: exec?.status || (passed ? "passed" : "wrong_answer"),
        actualOutput: String(exec?.stdout ?? exec?.actualOutput ?? "").trim().slice(0, 400),
        expectedOutput: String(tc.expectedOutput).trim().slice(0, 400),
        error: exec?.stderr ? String(exec.stderr).slice(0, 400) : null
      });
    }
    const elapsed = Math.max(1, Date.now() - started);
    return {
      passedCount,
      totalCount: cases.length,
      avgRuntimeMs: Math.round(elapsed / Math.max(1, cases.length)),
      results
    };
  };
}

function sanitizeMatchForClient(matchDoc, now = new Date()) {
  if (!matchDoc) return null;
  const activeIdx = matchDoc.currentRoundIndex || 0;
  const rounds = (matchDoc.rounds || []).map((r, idx) => {
    const problem = getProblemById(r.problemId);
    const isRevealed = r.status === "revealed";
    const aiProgress = isRevealed
      ? { difficulty: matchDoc.difficulty, progressPercent: 100, status: "Submitted & Revealed", submitted: true }
      : getAiProgressSnapshot({ difficulty: matchDoc.difficulty, startedAt: r.startedAt || matchDoc.createdAt, now });

    // CRITICAL HIDDEN-CODE RULE:
    // Opponent's code, hidden test cases, and reference solutions MUST NOT be
    // included in the payload before r.status === "revealed".
    return {
      roundNumber: idx + 1,
      status: r.status,
      startedAt: r.startedAt,
      endsAt: r.endsAt,
      problem: sanitizeProblemForActiveRound(problem),
      aiProgress,
      userSubmission: r.userSubmission || null,
      aiSubmission: isRevealed ? r.aiSubmission : null,
      efficiencyExplanation: isRevealed ? r.efficiencyExplanation : null,
      winner: isRevealed ? r.winner : null
    };
  });

  const userTotalScore = rounds.reduce((s, r) => s + (r.userSubmission?.score?.totalPoints || 0), 0);
  const aiTotalScore = rounds.reduce((s, r) => s + (r.aiSubmission?.score?.totalPoints || 0), 0);

  return {
    id: matchDoc._id,
    mode: "ai",
    status: matchDoc.status,
    difficulty: matchDoc.difficulty,
    language: matchDoc.language,
    entryFee: matchDoc.entryFee || 0,
    roundDurationMs: matchDoc.roundDurationMs || DEFAULT_ROUND_DURATION_MS,
    currentRoundIndex: activeIdx,
    playerA: matchDoc.playerA,
    playerB: matchDoc.playerB,
    userTotalScore,
    aiTotalScore,
    matchWinner: matchDoc.status === "completed"
      ? (userTotalScore > aiTotalScore ? "user" : aiTotalScore > userTotalScore ? "ai" : "draw")
      : null,
    rounds,
    createdAt: matchDoc.createdAt,
    completedAt: matchDoc.completedAt || null
  };
}

function createBattleService({ db, executionProvider = null, evaluateRunner = null, roundDurationMs = DEFAULT_ROUND_DURATION_MS, now = () => new Date() }) {
  const runner = evaluateRunner || createDefaultRunner(executionProvider);
  const matchesCol = () => db.collection("dsaBattleMatches");

  async function requireOwnedMatch(matchId, userId) {
    if (!matchId || !/^battle-[a-z0-9-]{8,64}$/i.test(String(matchId))) {
      const err = new Error("Battle match not found.");
      err.status = 404;
      throw err;
    }
    const doc = await matchesCol().findOne({ _id: matchId });
    if (!doc) {
      const err = new Error("Battle match not found.");
      err.status = 404;
      throw err;
    }
    if (doc.userId !== userId) {
      const err = new Error("You do not have access to this battle match.");
      err.status = 403;
      throw err;
    }
    return doc;
  }

  async function createMatch({ userId, userName = "Challenger", difficulty = "Medium", language = "python3", idempotencyKey = null }) {
    const cleanDiff = normalizeDifficulty(difficulty);
    const cleanLang = normalizeBattleLanguage(language);
    const ts = now();
    const matchId = idempotencyKey && /^[a-z0-9-]{8,64}$/i.test(String(idempotencyKey))
      ? `battle-${String(idempotencyKey).toLowerCase()}`
      : `battle-${crypto.randomUUID()}`;

    const existing = await matchesCol().findOne({ _id: matchId });
    if (existing) {
      if (existing.userId !== userId) {
        const err = new Error("Forbidden match identifier.");
        err.status = 403;
        throw err;
      }
      return sanitizeMatchForClient(existing, ts);
    }

    const entryFee = getBattleEntryFee();
    const playerCharacter = await loadPlayerCharacterAppearance(db, userId);
    const aiOpponent = getAiOpponentAppearance(cleanDiff);

    const debit = await chargeBattleEntryFee(db, { memberId: userId, matchId, fee: entryFee, now: ts });
    if (!debit.ok) {
      const err = new Error(`Insufficient DSAverse Coins. Required: ${debit.required}, Balance: ${debit.balance}.`);
      err.status = 409;
      err.code = "INSUFFICIENT_COINS";
      throw err;
    }

    try {
      const selectedProblems = selectMatchProblems(cleanDiff, 3);
      const rounds = selectedProblems.map((p, idx) => ({
        roundNumber: idx + 1,
        problemId: p.id,
        status: idx === 0 ? "active" : "pending",
        startedAt: idx === 0 ? ts : null,
        endsAt: idx === 0 ? new Date(ts.getTime() + roundDurationMs) : null,
        userSubmission: null,
        aiSubmission: null,
        efficiencyExplanation: null,
        winner: null
      }));

      const matchDoc = {
        _id: matchId,
        userId,
        status: "active",
        difficulty: cleanDiff,
        language: cleanLang,
        entryFee,
        roundDurationMs,
        currentRoundIndex: 0,
        playerA: {
          id: userId,
          name: String(userName || "Challenger").slice(0, 60),
          role: "user",
          appearance: playerCharacter.appearance
        },
        playerB: {
          id: `ai:${cleanDiff.toLowerCase()}`,
          name: aiOpponent.name,
          role: "ai",
          difficulty: cleanDiff,
          appearance: aiOpponent.appearance
        },
        rounds,
        createdAt: ts,
        updatedAt: ts,
        completedAt: null
      };

      await matchesCol().insertOne(matchDoc);
      return sanitizeMatchForClient(matchDoc, ts);
    } catch (err) {
      await refundBattleEntryFee(db, { memberId: userId, matchId, fee: entryFee, now: new Date() }).catch(() => {});
      throw err;
    }
  }

  async function getMatch({ matchId, userId }) {
    const doc = await requireOwnedMatch(matchId, userId);
    return sanitizeMatchForClient(doc, now());
  }

  async function runSampleTests({ matchId, userId, language, sourceCode }) {
    const doc = await requireOwnedMatch(matchId, userId);
    const r = doc.rounds?.[doc.currentRoundIndex || 0];
    if (!r || r.status !== "active") {
      const err = new Error("The current round is not active.");
      err.status = 409;
      throw err;
    }
    const cleanCode = typeof sourceCode === "string" ? sourceCode : "";
    if (!cleanCode.trim() || Buffer.byteLength(cleanCode, "utf8") > LIMITS.MAX_SOURCE_BYTES) {
      const err = new Error("Source code must be non-empty and under 64 KB.");
      err.status = 400;
      throw err;
    }
    const problem = getProblemById(r.problemId);
    const cleanLang = normalizeBattleLanguage(language || doc.language);
    // Only visible sampleCases are executed here (hiddenCases stay server-only).
    const evalResult = await runner({ sourceCode: cleanCode, language: cleanLang, cases: problem.sampleCases });
    return { language: cleanLang, ...evalResult };
  }

  async function finalizeRoundInternal({ doc, roundIdx, language, sourceCode, timedOut = false }) {
    const ts = now();
    const r = doc.rounds[roundIdx];
    const problem = getProblemById(r.problemId);
    const allCases = [...problem.sampleCases, ...problem.hiddenCases];
    const cleanLang = normalizeBattleLanguage(language || doc.language);
    const cleanCode = typeof sourceCode === "string" ? sourceCode : "";
    const elapsedMs = Math.max(1000, ts.getTime() - new Date(r.startedAt || doc.createdAt).getTime());

    let userEval;
    if (!cleanCode.trim()) {
      userEval = {
        passedCount: 0,
        totalCount: allCases.length,
        avgRuntimeMs: 0,
        results: allCases.map((c, i) => ({
          index: i + 1,
          passed: false,
          status: timedOut ? "time_expired_empty" : "empty_submission",
          actualOutput: "",
          expectedOutput: c.expectedOutput,
          error: timedOut ? "Round timer expired before submission." : "Empty submission."
        }))
      };
    } else {
      userEval = await runner({ sourceCode: cleanCode, language: cleanLang, cases: allCases });
    }

    const userScore = scoreBattleSubmission({
      problem,
      passedCount: userEval.passedCount,
      totalCount: userEval.totalCount,
      sourceCode: cleanCode,
      avgRuntimeMs: userEval.avgRuntimeMs,
      elapsedMs,
      roundDurationMs: doc.roundDurationMs
    });

    const aiPlan = getAiSubmissionForProblem({
      problemId: problem.id,
      difficulty: doc.difficulty,
      roundDurationMs: doc.roundDurationMs
    });
    const aiEval = await runner({ sourceCode: aiPlan.code, language: aiPlan.language, cases: allCases });
    const aiScore = scoreBattleSubmission({
      problem,
      passedCount: aiEval.passedCount,
      totalCount: aiEval.totalCount,
      sourceCode: aiPlan.code,
      avgRuntimeMs: aiPlan.simulatedRuntimeMs || aiEval.avgRuntimeMs,
      elapsedMs: aiPlan.elapsedMs,
      roundDurationMs: doc.roundDurationMs
    });

    const winner = userScore.totalPoints > aiScore.totalPoints ? "user" : aiScore.totalPoints > userScore.totalPoints ? "ai" : "draw";
    const efficiencyExplanation = explainEfficiencyComparison(problem, userScore, aiScore);

    const updatedRound = {
      ...r,
      status: "revealed",
      revealedAt: ts,
      userSubmission: {
        language: cleanLang,
        code: cleanCode,
        submittedAt: ts,
        timedOut,
        passedCount: userEval.passedCount,
        totalCount: userEval.totalCount,
        avgRuntimeMs: userEval.avgRuntimeMs,
        testResults: userEval.results,
        score: userScore
      },
      aiSubmission: {
        language: aiPlan.language,
        code: aiPlan.code,
        complexityNote: aiPlan.complexityNote,
        passedCount: aiEval.passedCount,
        totalCount: aiEval.totalCount,
        avgRuntimeMs: aiPlan.simulatedRuntimeMs || aiEval.avgRuntimeMs,
        testResults: aiEval.results,
        score: aiScore
      },
      efficiencyExplanation,
      winner
    };

    const nextRounds = doc.rounds.map((item, i) => (i === roundIdx ? updatedRound : item));
    const isLastRound = roundIdx >= nextRounds.length - 1;
    const nextStatus = isLastRound ? "completed" : "active";

    await matchesCol().updateOne(
      { _id: doc._id },
      {
        $set: {
          rounds: nextRounds,
          status: nextStatus,
          updatedAt: ts,
          ...(isLastRound ? { completedAt: ts } : {})
        }
      }
    );

    const updatedDoc = await matchesCol().findOne({ _id: doc._id });
    return sanitizeMatchForClient(updatedDoc, ts);
  }

  async function submitRound({ matchId, userId, language, sourceCode }) {
    const doc = await requireOwnedMatch(matchId, userId);
    const roundIdx = doc.currentRoundIndex || 0;
    const r = doc.rounds?.[roundIdx];
    if (!r) {
      const err = new Error("Round not found.");
      err.status = 404;
      throw err;
    }
    if (r.status === "revealed") {
      const err = new Error("This round has already been finalized.");
      err.status = 409;
      err.code = "DUPLICATE_SUBMISSION";
      throw err;
    }
    const cleanCode = typeof sourceCode === "string" ? sourceCode : "";
    if (!cleanCode.trim() || Buffer.byteLength(cleanCode, "utf8") > LIMITS.MAX_SOURCE_BYTES) {
      const err = new Error("Source code must be non-empty and under 64 KB.");
      err.status = 400;
      throw err;
    }
    return finalizeRoundInternal({ doc, roundIdx, language, sourceCode: cleanCode, timedOut: false });
  }

  async function finalizeTimeoutRound({ matchId, userId, language, sourceCode = "" }) {
    const doc = await requireOwnedMatch(matchId, userId);
    const roundIdx = doc.currentRoundIndex || 0;
    const r = doc.rounds?.[roundIdx];
    if (!r) {
      const err = new Error("Round not found.");
      err.status = 404;
      throw err;
    }
    if (r.status === "revealed") {
      return sanitizeMatchForClient(doc, now());
    }
    const ts = now();
    if (r.endsAt && ts.getTime() + 1000 < new Date(r.endsAt).getTime()) {
      const err = new Error("Round timer has not expired yet.");
      err.status = 409;
      err.code = "ROUND_STILL_ACTIVE";
      throw err;
    }
    return finalizeRoundInternal({ doc, roundIdx, language, sourceCode, timedOut: true });
  }

  async function advanceToNextRound({ matchId, userId }) {
    const doc = await requireOwnedMatch(matchId, userId);
    const roundIdx = doc.currentRoundIndex || 0;
    const r = doc.rounds?.[roundIdx];
    if (!r || r.status !== "revealed") {
      const err = new Error("Complete the current round before advancing.");
      err.status = 409;
      throw err;
    }
    if (roundIdx >= doc.rounds.length - 1) {
      return sanitizeMatchForClient(doc, now());
    }
    const ts = now();
    const nextIdx = roundIdx + 1;
    const nextRounds = doc.rounds.map((item, i) => (
      i === nextIdx
        ? { ...item, status: "active", startedAt: ts, endsAt: new Date(ts.getTime() + doc.roundDurationMs) }
        : item
    ));
    await matchesCol().updateOne(
      { _id: doc._id },
      { $set: { currentRoundIndex: nextIdx, rounds: nextRounds, updatedAt: ts } }
    );
    const updatedDoc = await matchesCol().findOne({ _id: doc._id });
    return sanitizeMatchForClient(updatedDoc, ts);
  }

  return {
    createMatch,
    getMatch,
    runSampleTests,
    submitRound,
    finalizeTimeoutRound,
    advanceToNextRound
  };
}

module.exports = {
  DEFAULT_ROUND_DURATION_MS,
  BATTLE_LANGUAGES,
  normalizeBattleLanguage,
  sanitizeMatchForClient,
  createBattleService
};
