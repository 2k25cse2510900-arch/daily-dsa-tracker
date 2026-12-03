"use strict";

const { ensureProfile, publicProfile } = require("../../characterverse-profiles");

const AI_OPPONENT_APPEARANCES = Object.freeze({
  Easy: {
    name: "Rookie Bot",
    selectedCharacterId: "rogue-hooded",
    equippedCharacterId: "rogue-hooded",
    outfitId: "default",
    colorway: "emerald-shadow"
  },
  Medium: {
    name: "Knight Bot",
    selectedCharacterId: "knight",
    equippedCharacterId: "knight",
    outfitId: "default",
    colorway: "ember-gold"
  },
  Hard: {
    name: "Apex AI",
    selectedCharacterId: "nebula-nova",
    equippedCharacterId: "nebula-nova",
    outfitId: "default",
    colorway: "solar-gold"
  }
});

async function loadPlayerCharacterAppearance(db, memberId) {
  const profile = await ensureProfile(db.collection("characterVerseProfiles"), memberId);
  const pub = publicProfile(profile);
  return {
    appearance: pub.appearance,
    equippedCharacterId: pub.appearance?.equippedCharacterId || pub.appearance?.selectedCharacterId || "rogue-hooded",
    coins: Number(pub.wallet?.coins || 0)
  };
}

function getAiOpponentAppearance(difficulty = "Medium") {
  const key = ["Easy", "Medium", "Hard"].find(d => d.toLowerCase() === String(difficulty || "").toLowerCase()) || "Medium";
  const preset = AI_OPPONENT_APPEARANCES[key];
  return {
    name: preset.name,
    difficulty: key,
    appearance: {
      selectedCharacterId: preset.selectedCharacterId,
      equippedCharacterId: preset.equippedCharacterId,
      outfitId: preset.outfitId,
      colorway: preset.colorway
    }
  };
}

module.exports = {
  loadPlayerCharacterAppearance,
  getAiOpponentAppearance
};
