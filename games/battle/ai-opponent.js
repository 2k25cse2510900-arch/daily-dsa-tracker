"use strict";

const { getProblemById } = require("./problem-bank");

const STRATEGY_CONFIG = Object.freeze({
  Easy: {
    tierKey: "easy",
    simulatedSolveMs: 145000,
    simulatedRuntimeMs: 320,
    label: "Beginner Strategy"
  },
  Medium: {
    tierKey: "medium",
    simulatedSolveMs: 95000,
    simulatedRuntimeMs: 160,
    label: "Balanced Strategy"
  },
  Hard: {
    tierKey: "hard",
    simulatedSolveMs: 52000,
    simulatedRuntimeMs: 65,
    label: "Optimal Strategy"
  }
});

function normalizeDifficulty(value) {
  const match = ["Easy", "Medium", "Hard"].find(d => d.toLowerCase() === String(value || "").trim().toLowerCase());
  return match || "Medium";
}

function getAiProgressSnapshot({ difficulty = "Medium", startedAt, now = new Date() }) {
  const diff = normalizeDifficulty(difficulty);
  const cfg = STRATEGY_CONFIG[diff];
  const elapsedMs = Math.max(0, new Date(now).getTime() - new Date(startedAt).getTime());
  const pct = Math.min(100, Math.round((elapsedMs / cfg.simulatedSolveMs) * 100));
  const status = elapsedMs >= cfg.simulatedSolveMs
    ? "Solution Locked Until Reveal"
    : elapsedMs > 12000
      ? "Preparing Solution (Locked)"
      : "Simulated Opponent Active";
  return {
    difficulty: diff,
    strategyLabel: cfg.label,
    progressPercent: pct,
    status,
    submitted: elapsedMs >= cfg.simulatedSolveMs,
    simulated: true
  };
}

function getAiSubmissionForProblem({ problemId, difficulty = "Medium", roundDurationMs = 300000 }) {
  const diff = normalizeDifficulty(difficulty);
  const cfg = STRATEGY_CONFIG[diff];
  const problem = getProblemById(problemId);
  if (!problem) return null;
  const ref = problem.referenceSolutions?.[cfg.tierKey] || problem.referenceSolutions?.medium;
  return {
    language: ref.language || "python3",
    code: ref.code,
    complexityNote: ref.complexity || "",
    elapsedMs: Math.min(roundDurationMs, cfg.simulatedSolveMs),
    simulatedRuntimeMs: cfg.simulatedRuntimeMs
  };
}

module.exports = {
  STRATEGY_CONFIG,
  normalizeDifficulty,
  getAiProgressSnapshot,
  getAiSubmissionForProblem
};
