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
const { getBattleEntryFee, getBattleWinReward, chargeBattleEntryFee, refundBattleEntryFee, creditBattleWinReward } = require("../shared/wallet-adapter");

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
      if (exec?.status === "unsupported") {
        const err = new Error(exec.stderr || `Unsupported battle language: ${language}`);
        err.status = 400;
        err.code = "UNSUPPORTED_LANGUAGE";
        throw err;
      }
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
        compileOutput: exec?.compileOutput ? String(exec.compileOutput).slice(0, 600) : null,
        error: exec?.stderr ? String(exec.stderr).slice(0, 400) : null,
        executionTimeMs: Number(exec?.executionTimeMs) || 0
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
      pendingSubmission: r.status === "active" && r.acceptedSubmission
        ? {
            submissionId: r.acceptedSubmission.submissionId,
            language: r.acceptedSubmission.language,
            code: r.acceptedSubmission.code,
            acceptedAt: r.acceptedSubmission.acceptedAt,
            status: r.acceptedSubmission.status,
            lastError: r.acceptedSubmission.lastError || null
          }
        : null,
      userSubmission: r.userSubmission || null,
      aiSubmission: isRevealed ? r.aiSubmission : null,
      efficiencyExplanation: isRevealed ? r.efficiencyExplanation : null,
      evaluationStatus: isRevealed ? (r.evaluationStatus || null) : null,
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
    serverNow: new Date(now).toISOString(),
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

function checkExecutionAvailability({ executionProvider = null, evaluateRunner = null } = {}) {
  if (typeof evaluateRunner === "function") {
    return { available: true, provider: "custom", reason: null };
  }
  if (!executionProvider) {
    return { available: false, provider: "unavailable", reason: "Code execution provider is not initialized." };
  }
  if (executionProvider.name === "unavailable") {
    return {
      available: false,
      provider: "unavailable",
      reason: executionProvider.reason || "Remote code execution service is not configured for production."
    };
  }
  if (
    executionProvider.name === "judge0" &&
    executionProvider.apiUrl?.includes("rapidapi.com") &&
    !executionProvider.apiKey &&
    !executionProvider.authToken
  ) {
    return {
      available: false,
      provider: "unavailable",
      reason: "Judge0 execution provider is not configured. Provide JUDGE0_API_KEY in server environment."
    };
  }
  return { available: true, provider: executionProvider.name || "sandbox", reason: null };
}

function createBattleService({ db, executionProvider = null, evaluateRunner = null, roundDurationMs = DEFAULT_ROUND_DURATION_MS, now = () => new Date() }) {
  const runner = evaluateRunner || createDefaultRunner(executionProvider);
  const matchesCol = () => db.collection("dsaBattleMatches");
  const roundFinalizeLocks = new Map();

  async function getExecutionAvailability(options = {}) {
    if (typeof evaluateRunner === "function") {
      return { available: true, configured: true, ready: true, provider: "custom", reason: null };
    }
    if (executionProvider && typeof executionProvider.checkReadiness === "function") {
      const readiness = await executionProvider.checkReadiness(options);
      return {
        available: Boolean(readiness?.ready),
        configured: Boolean(readiness?.configured),
        ready: Boolean(readiness?.ready),
        provider: readiness?.provider || executionProvider.name || "sandbox",
        reason: readiness?.reason || null
      };
    }
    const basic = checkExecutionAvailability({ executionProvider, evaluateRunner });
    return { ...basic, configured: basic.available, ready: basic.available };
  }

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

    const avail = await getExecutionAvailability();
    if (!avail.available) {
      const err = new Error(avail.reason || "Remote code execution service is not configured for production.");
      err.status = 503;
      err.code = "EXECUTION_SANDBOX_UNAVAILABLE";
      throw err;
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

  function hasActiveAcceptedSubmission(round, ts) {
    const refTime = round?.pendingSubmissionAt || (round?.acceptedSubmission?.status === "pending_evaluation" ? round?.acceptedSubmission?.acceptedAt : null);
    if (!refTime) return false;
    const pendingMs = new Date(refTime).getTime();
    if (!Number.isFinite(pendingMs)) return false;
    const endsMs = round.endsAt ? new Date(round.endsAt).getTime() : Infinity;
    const ageMs = ts.getTime() - pendingMs;
    return pendingMs <= endsMs && ageMs >= 0 && ageMs < 60000;
  }

  async function getMatch({ matchId, userId }) {
    const doc = await requireOwnedMatch(matchId, userId);
    const roundIdx = doc.currentRoundIndex || 0;
    const r = doc.rounds?.[roundIdx];
    const ts = now();
    if (r && r.status === "active" && r.endsAt && ts.getTime() >= new Date(r.endsAt).getTime() && !hasActiveAcceptedSubmission(r, ts)) {
      return finalizeTimeoutRound({
        matchId,
        userId,
        language: r.acceptedSubmission?.language || doc.language,
        sourceCode: r.acceptedSubmission?.code || ""
      });
    }
    return sanitizeMatchForClient(doc, ts);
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

  async function finalizeRoundInternal({ doc, roundIdx, language, sourceCode, timedOut = false, acceptedAt = null }) {
    const lockKey = `${doc._id}:${roundIdx}`;
    if (roundFinalizeLocks.has(lockKey)) {
      return roundFinalizeLocks.get(lockKey);
    }
    const task = (async () => {
      const freshDoc = await matchesCol().findOne({ _id: doc._id });
      const freshRound = freshDoc?.rounds?.[roundIdx];
      if (!freshDoc || !freshRound) {
        const err = new Error("Round not found.");
        err.status = 404;
        throw err;
      }
      if (freshRound.status === "revealed") {
        if (!timedOut) {
          const err = new Error("This round has already been finalized.");
          err.status = 409;
          err.code = "DUPLICATE_SUBMISSION";
          throw err;
        }
        return sanitizeMatchForClient(freshDoc, now());
      }

      const existingAccepted = freshRound.acceptedSubmission || null;
      const effectiveAcceptedAt = existingAccepted?.acceptedAt
        ? new Date(existingAccepted.acceptedAt)
        : (acceptedAt || now());
      const ts = effectiveAcceptedAt;

      if (timedOut && hasActiveAcceptedSubmission(freshRound, now())) {
        return sanitizeMatchForClient(freshDoc, now());
      }

      const cleanLang = normalizeBattleLanguage(
        (existingAccepted && timedOut ? existingAccepted.language : language) || existingAccepted?.language || freshDoc.language
      );
      const cleanCode = (existingAccepted && (timedOut || !String(sourceCode || "").trim()))
        ? String(existingAccepted.code || "")
        : (typeof sourceCode === "string" ? sourceCode : "");
      const hasCode = Boolean(cleanCode.trim());
      const submissionId = existingAccepted?.submissionId || (!timedOut && hasCode ? `sub-${crypto.randomUUID()}` : null);

      if (!timedOut) {
        const persistedAccepted = {
          submissionId,
          language: cleanLang,
          code: cleanCode,
          acceptedAt: ts,
          status: "pending_evaluation",
          lastError: null
        };
        const claimRes = await matchesCol().updateOne(
          { _id: freshDoc._id, [`rounds.${roundIdx}.status`]: "active" },
          {
            $set: {
              [`rounds.${roundIdx}.pendingSubmissionAt`]: now(),
              [`rounds.${roundIdx}.acceptedSubmission`]: persistedAccepted,
              updatedAt: now()
            }
          }
        );
        if (claimRes.matchedCount === 0) {
          const err = new Error("This round has already been finalized.");
          err.status = 409;
          err.code = "DUPLICATE_SUBMISSION";
          throw err;
        }
      }

      const problem = getProblemById(freshRound.problemId);
      const allCases = [...problem.sampleCases, ...problem.hiddenCases];
      const elapsedMs = Math.max(1000, ts.getTime() - new Date(freshRound.startedAt || freshDoc.createdAt).getTime());

      let userEval;
      let aiEval;
      let aiPlan = getAiSubmissionForProblem({
        problemId: problem.id,
        difficulty: freshDoc.difficulty,
        roundDurationMs: freshDoc.roundDurationMs
      });
      let evaluationStatus = "verified";

      try {
        if (!hasCode) {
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
        aiEval = await runner({ sourceCode: aiPlan.code, language: aiPlan.language, cases: allCases });
      } catch (evalErr) {
        if (!timedOut) {
          // Preserve acceptedSubmission (ID, code, language, acceptedAt) so the user can retry or recover after refresh.
          await matchesCol().updateOne(
            { _id: freshDoc._id, [`rounds.${roundIdx}.status`]: "active" },
            {
              $set: {
                [`rounds.${roundIdx}.pendingSubmissionAt`]: null,
                [`rounds.${roundIdx}.acceptedSubmission.status`]: "evaluation_failed_retryable",
                [`rounds.${roundIdx}.acceptedSubmission.lastError`]: String(evalErr?.message || "Evaluation service unavailable."),
                updatedAt: now()
              }
            }
          ).catch(() => {});
          throw evalErr;
        }
        // Round timer already expired and sandbox failed: finalize cleanly as technical_unavailable.
        evaluationStatus = "technical_unavailable";
        userEval = { passedCount: 0, totalCount: allCases.length, avgRuntimeMs: 0, results: [] };
        aiEval = { passedCount: 0, totalCount: allCases.length, avgRuntimeMs: 0, results: [] };
      }

      const userScore = evaluationStatus === "verified"
        ? scoreBattleSubmission({
            problem,
            passedCount: userEval.passedCount,
            totalCount: userEval.totalCount,
            sourceCode: cleanCode,
            avgRuntimeMs: userEval.avgRuntimeMs,
            elapsedMs,
            roundDurationMs: freshDoc.roundDurationMs
          })
        : { correctnessPoints: 0, efficiencyPoints: 0, efficiencyLabel: "Unavailable", efficiencyReason: "Evaluation sandbox unavailable.", runtimePoints: 0, speedPoints: 0, totalPoints: 0, passedCount: 0, totalCount: allCases.length };

      const aiScore = evaluationStatus === "verified"
        ? scoreBattleSubmission({
            problem,
            passedCount: aiEval.passedCount,
            totalCount: aiEval.totalCount,
            sourceCode: aiPlan.code,
            avgRuntimeMs: aiPlan.simulatedRuntimeMs || aiEval.avgRuntimeMs,
            elapsedMs: aiPlan.elapsedMs,
            roundDurationMs: freshDoc.roundDurationMs
          })
        : { correctnessPoints: 0, efficiencyPoints: 0, efficiencyLabel: "Unavailable", efficiencyReason: "Evaluation sandbox unavailable.", runtimePoints: 0, speedPoints: 0, totalPoints: 0, passedCount: 0, totalCount: allCases.length };

      const winner = evaluationStatus !== "verified"
        ? "cancelled"
        : (userScore.totalPoints > aiScore.totalPoints ? "user" : aiScore.totalPoints > userScore.totalPoints ? "ai" : "draw");
      const efficiencyExplanation = evaluationStatus !== "verified"
        ? "Code execution sandbox was unavailable during round finalization. No points awarded; any entry fee has been refunded."
        : explainEfficiencyComparison(problem, userScore, aiScore);

      const finalizeTs = now();
      const updatedRound = {
        ...freshRound,
        status: "revealed",
        evaluationStatus,
        pendingSubmissionAt: null,
        acceptedSubmission: null,
        revealedAt: finalizeTs,
        userSubmission: {
          submissionId,
          language: cleanLang,
          code: cleanCode,
          submissionStatus: (hasCode || Boolean(existingAccepted)) ? "SUBMITTED" : "NOT_SUBMITTED",
          submittedAt: ts,
          elapsedMs,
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

      const isLastRound = roundIdx >= freshDoc.rounds.length - 1;
      const nextStatus = isLastRound ? "completed" : "active";

      const writeRes = await matchesCol().updateOne(
        { _id: freshDoc._id, [`rounds.${roundIdx}.status`]: "active" },
        {
          $set: {
            [`rounds.${roundIdx}`]: updatedRound,
            status: nextStatus,
            updatedAt: finalizeTs,
            ...(isLastRound ? { completedAt: finalizeTs } : {})
          }
        }
      );

      if (writeRes.matchedCount === 0) {
        if (!timedOut) {
          const err = new Error("This round has already been finalized.");
          err.status = 409;
          err.code = "DUPLICATE_SUBMISSION";
          throw err;
        }
        const latestDoc = await matchesCol().findOne({ _id: freshDoc._id });
        return sanitizeMatchForClient(latestDoc, finalizeTs);
      }

      if (evaluationStatus === "technical_unavailable" && freshDoc.entryFee > 0) {
        await refundBattleEntryFee(db, { memberId: freshDoc.userId, matchId: freshDoc._id, fee: freshDoc.entryFee, now: finalizeTs }).catch(() => {});
      }

      const updatedDoc = await matchesCol().findOne({ _id: freshDoc._id });
      const sanitized = sanitizeMatchForClient(updatedDoc, finalizeTs);
      if (isLastRound && evaluationStatus === "verified" && sanitized.matchWinner === "user") {
        await creditBattleWinReward(db, {
          memberId: updatedDoc.userId,
          matchId: updatedDoc._id,
          coins: getBattleWinReward(),
          now: finalizeTs
        }).catch(() => {});
      }
      return sanitized;
    })().finally(() => {
      roundFinalizeLocks.delete(lockKey);
    });
    roundFinalizeLocks.set(lockKey, task);
    return task;
  }

  async function submitRound({ matchId, userId, language, sourceCode }) {
    const acceptedAt = now();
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
    return finalizeRoundInternal({ doc, roundIdx, language, sourceCode: cleanCode, timedOut: false, acceptedAt });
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
    getExecutionAvailability,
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
