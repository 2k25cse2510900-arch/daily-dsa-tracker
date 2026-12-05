"use strict";

function calculateAccuracy(correctCount, mistakeCount) {
  const correct = Math.max(0, Number(correctCount) || 0);
  const mistakes = Math.max(0, Number(mistakeCount) || 0);
  const total = correct + mistakes;
  if (total === 0) return 0;
  return Math.round((correct / total) * 10000) / 100;
}

function isBetterPersonalBest(candidate, currentBest) {
  if (!candidate) return false;
  if (!currentBest) return true;
  if (candidate.status === "completed" && currentBest.status !== "completed") return true;
  if (candidate.status !== "completed" && currentBest.status === "completed") return false;
  if (candidate.status === "completed" && currentBest.status === "completed") {
    if (candidate.timeUsedMs !== currentBest.timeUsedMs) return candidate.timeUsedMs < currentBest.timeUsedMs;
    return candidate.accuracy > currentBest.accuracy;
  }
  if (candidate.completedCount !== currentBest.completedCount) {
    return candidate.completedCount > currentBest.completedCount;
  }
  return candidate.accuracy > currentBest.accuracy;
}

module.exports = {
  calculateAccuracy,
  isBetterPersonalBest
};
