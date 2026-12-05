"use strict";

const crypto = require("node:crypto");

const CUP_DIFFICULTY_CONFIG = Object.freeze({
  Easy: {
    difficulty: "Easy",
    rows: 1,
    cupsPerRow: 3,
    totalCups: 3,
    balls: 1,
    minSwaps: 4,
    maxSwaps: 5,
    previewMs: 2000,
    overallTargetSec: 20,
    swapDurationMs: 780
  },
  Medium: {
    difficulty: "Medium",
    rows: 2,
    cupsPerRow: 3,
    totalCups: 6,
    balls: 2,
    minSwaps: 7,
    maxSwaps: 9,
    previewMs: 1500,
    overallTargetSec: 18,
    swapDurationMs: 650
  },
  Hard: {
    difficulty: "Hard",
    rows: 3,
    cupsPerRow: 3,
    totalCups: 9,
    balls: 3,
    minSwaps: 12,
    maxSwaps: 15,
    previewMs: 1000,
    overallTargetSec: 15,
    swapDurationMs: 540
  }
});

const ROW_CUP_LABELS = [
  ["A", "B", "C"],
  ["D", "E", "F"],
  ["G", "H", "I"]
];

const ALL_SLOT_PAIRS = [
  [0, 1],
  [1, 2],
  [0, 2]
];

function normalizeCupDifficulty(val) {
  const s = String(val || "").trim().toLowerCase();
  return ["Easy", "Medium", "Hard"].find(d => d.toLowerCase() === s) || "Easy";
}

function applySwapsToSlots(initialSlots, swaps) {
  const slots = initialSlots.map(item => ({ ...item }));
  for (const sw of swaps) {
    const aIdx = slots.findIndex(c => c.slot === sw.slotA);
    const bIdx = slots.findIndex(c => c.slot === sw.slotB);
    if (aIdx === -1 || bIdx === -1) continue;
    const tmp = slots[aIdx].slot;
    slots[aIdx].slot = slots[bIdx].slot;
    slots[bIdx].slot = tmp;
  }
  return slots;
}

function generateRowSwaps(swapCount, baseDurationMs) {
  const swaps = [];
  let prevPairKey = "";
  for (let i = 0; i < swapCount; i++) {
    const candidates = ALL_SLOT_PAIRS.filter(([a, b]) => `${a}-${b}` !== prevPairKey);
    const [slotA, slotB] = candidates[crypto.randomInt(0, candidates.length)];
    prevPairKey = `${slotA}-${slotB}`;
    const arcDir = crypto.randomInt(0, 2) === 0 ? 1 : -1;
    const jitter = crypto.randomInt(-25, 30);
    swaps.push({
      step: i + 1,
      slotA,
      slotB,
      arcDir,
      durationMs: Math.max(420, baseDurationMs + jitter)
    });
  }
  return swaps;
}

function generateCupGameConfig(difficulty = "Easy") {
  const diff = normalizeCupDifficulty(difficulty);
  const cfg = CUP_DIFFICULTY_CONFIG[diff];
  const rows = [];

  for (let r = 0; r < cfg.rows; r++) {
    const labels = ROW_CUP_LABELS[r];
    const initialSlots = labels.map((cupId, slot) => ({ cupId, slot }));
    const ballUnderCupId = labels[crypto.randomInt(0, labels.length)];
    const swapCount = cfg.minSwaps === cfg.maxSwaps
      ? cfg.minSwaps
      : crypto.randomInt(cfg.minSwaps, cfg.maxSwaps + 1);
    const rowSpeedOffset = r === 0 ? 0 : (r % 2 === 1 ? -20 : 20);
    const swaps = generateRowSwaps(swapCount, cfg.swapDurationMs + rowSpeedOffset);
    const finalSlots = applySwapsToSlots(initialSlots, swaps);
    const finalBallSlot = finalSlots.find(c => c.cupId === ballUnderCupId)?.slot ?? 0;

    rows.push({
      rowId: r + 1,
      cups: initialSlots,
      ballUnderCupId,
      swaps,
      finalSlots,
      finalBallSlot
    });
  }

  return {
    config: cfg,
    rows
  };
}

module.exports = {
  CUP_DIFFICULTY_CONFIG,
  normalizeCupDifficulty,
  applySwapsToSlots,
  generateCupGameConfig
};
