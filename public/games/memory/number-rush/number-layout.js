"use strict";

const crypto = require("node:crypto");

const RING_CONFIG = Object.freeze([
  { ring: 1, count: 10, radiusPct: 21.0, phaseDeg: 0 },
  { ring: 2, count: 18, radiusPct: 33.5, phaseDeg: 10 },
  { ring: 3, count: 22, radiusPct: 45.5, phaseDeg: 8 }
]);

function secureShuffleNumbers(max = 50) {
  const nums = Array.from({ length: max }, (_, i) => i + 1);
  for (let i = nums.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  return nums;
}

/**
 * Generates a fresh, non-overlapping 3-ring circular layout for numbers 1..50.
 * Coordinates are percentage-based (0..100) inside a square circular board.
 */
function generateNumberRushLayout() {
  const shuffled = secureShuffleNumbers(50);
  const nodes = [];
  let cursor = 0;

  for (const cfg of RING_CONFIG) {
    for (let idx = 0; idx < cfg.count; idx++) {
      const value = shuffled[cursor++];
      const angleDeg = cfg.phaseDeg + (idx * 360) / cfg.count;
      const rad = (angleDeg * Math.PI) / 180;
      const xPct = Number((50 + cfg.radiusPct * Math.cos(rad)).toFixed(3));
      const yPct = Number((50 + cfg.radiusPct * Math.sin(rad)).toFixed(3));
      nodes.push({
        value,
        label: String(value).padStart(2, "0"),
        ring: cfg.ring,
        angleDeg: Number(angleDeg.toFixed(2)),
        xPct,
        yPct
      });
    }
  }

  return nodes;
}

module.exports = {
  RING_CONFIG,
  secureShuffleNumbers,
  generateNumberRushLayout
};
