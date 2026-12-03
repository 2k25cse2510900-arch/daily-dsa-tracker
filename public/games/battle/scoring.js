"use strict";

/**
 * Server-authoritative scoring for DSA Battle (100 points max per round):
 * - Correctness & test cases: 60
 * - Algorithmic efficiency:   20
 * - Runtime performance:      10
 * - Completion speed:         10
 */
function estimateAlgorithmicEfficiency({ problem, sourceCode = "", correctnessRatio = 0 }) {
  if (correctnessRatio <= 0) {
    return { points: 0, label: "Unverified (0/20)", reason: "Correctness must pass at least one test case to earn efficiency points." };
  }
  const code = String(sourceCode || "");
  const expectedTime = String(problem?.expectedComplexity?.time || "O(n)");
  const nestedLoopPattern = /(for|while)[^\n]*[\s\S]{0,180}(for|while)/;
  const usesRecursion = /\b(def|function|int|void|vector)\s+(\w+)[\s\S]*\b\2\s*\(/.test(code);
  const hasNestedLoops = nestedLoopPattern.test(code);

  let baseEfficiency = 18;
  let label = expectedTime;
  let reason = problem?.expectedComplexity?.note || "Clean single-pass or optimal structure.";

  if (expectedTime === "O(n)" && hasNestedLoops && !/while\s+l\s*<\s*r/.test(code)) {
    baseEfficiency = 10;
    label = "Sub-optimal (nested loop)";
    reason = `Nested iteration detected where ${expectedTime} is achievable.`;
  } else if (expectedTime === "O(log n)" && /(for|while)/.test(code) && !/\/\s*2|>>\s*1|mid/.test(code)) {
    baseEfficiency = 10;
    label = "Linear scan O(n)";
    reason = "Linear scan used instead of O(log n) binary search.";
  } else if (usesRecursion && !/lru_cache|memo|dp/.test(code)) {
    baseEfficiency = 13;
    label = "Recursive (extra call stack)";
    reason = "Uses recursion without explicit memoization/iterative O(1) space.";
  } else if (correctnessRatio === 1) {
    baseEfficiency = 20;
  }

  const points = Math.round(baseEfficiency * correctnessRatio);
  return { points, label, reason };
}

function scoreBattleSubmission({
  problem,
  passedCount = 0,
  totalCount = 0,
  sourceCode = "",
  avgRuntimeMs = 150,
  elapsedMs = 60000,
  roundDurationMs = 300000
}) {
  const safeTotal = Math.max(1, Number(totalCount) || 1);
  const safePassed = Math.max(0, Math.min(safeTotal, Number(passedCount) || 0));
  const correctnessRatio = safePassed / safeTotal;

  // 1. Correctness (60 pts)
  const correctnessPoints = Math.round(correctnessRatio * 60);

  // 2. Algorithmic efficiency (20 pts, scaled by correctness)
  const efficiency = estimateAlgorithmicEfficiency({ problem, sourceCode, correctnessRatio });

  // 3. Runtime performance (10 pts, gated by correctness so wrong code gets 0)
  let runtimePoints = 0;
  if (correctnessRatio > 0) {
    const ms = Math.max(1, Number(avgRuntimeMs) || 100);
    const rawRuntime = ms <= 80 ? 10 : ms <= 250 ? 8 : ms <= 800 ? 6 : 4;
    runtimePoints = Math.round(rawRuntime * correctnessRatio);
  }

  // 4. Completion speed (10 pts, strictly gated by full or partial correctness)
  let speedPoints = 0;
  if (correctnessRatio > 0) {
    const safeDur = Math.max(1000, Number(roundDurationMs) || 300000);
    const clampedElapsed = Math.max(0, Math.min(safeDur, Number(elapsedMs) || safeDur));
    const timeRemainingRatio = 1 - (clampedElapsed / safeDur);
    // Speed can never outweigh correctness: scaled by correctnessRatio^2
    speedPoints = Math.round(10 * Math.max(0.2, timeRemainingRatio) * (correctnessRatio * correctnessRatio));
  }

  const totalPoints = correctnessPoints + efficiency.points + runtimePoints + speedPoints;
  return {
    correctnessPoints,
    efficiencyPoints: efficiency.points,
    efficiencyLabel: efficiency.label,
    efficiencyReason: efficiency.reason,
    runtimePoints,
    speedPoints,
    totalPoints,
    passedCount: safePassed,
    totalCount: safeTotal
  };
}

function explainEfficiencyComparison(problem, userScore, aiScore) {
  const expected = problem?.expectedComplexity
    ? `Target complexity: ${problem.expectedComplexity.time} time, ${problem.expectedComplexity.space} space.`
    : "";
  if ((userScore?.passedCount || 0) > (aiScore?.passedCount || 0)) {
    return `You passed more test cases (${userScore.passedCount}/${userScore.totalCount} vs ${aiScore.passedCount}/${aiScore.totalCount}). ${expected}`.trim();
  }
  if ((aiScore?.passedCount || 0) > (userScore?.passedCount || 0)) {
    return `AI Opponent passed more test cases (${aiScore.passedCount}/${aiScore.totalCount} vs ${userScore.passedCount}/${userScore.totalCount}). ${expected}`.trim();
  }
  if ((userScore?.efficiencyPoints || 0) > (aiScore?.efficiencyPoints || 0)) {
    return `Your solution achieved higher algorithmic efficiency (${userScore.efficiencyLabel} vs ${aiScore.efficiencyLabel}). ${expected}`.trim();
  }
  if ((aiScore?.efficiencyPoints || 0) > (userScore?.efficiencyPoints || 0)) {
    return `AI Opponent used a more optimal approach (${aiScore.efficiencyLabel} vs ${userScore.efficiencyLabel}). ${expected}`.trim();
  }
  return `Both solutions matched in correctness and efficiency (${userScore.efficiencyLabel}). ${expected}`.trim();
}

module.exports = {
  scoreBattleSubmission,
  estimateAlgorithmicEfficiency,
  explainEfficiencyComparison
};
