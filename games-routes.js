"use strict";

const express = require("express");
const { getBattleEntryFee, getQuizEntryFee, getMemberWalletBalance } = require("./games/shared/wallet-adapter");
const { loadPlayerCharacterAppearance } = require("./games/shared/character-adapter");
const { QUIZ_TOPICS, QUIZ_DIFFICULTIES } = require("./games/quiz/question-validation");

function createGamesRouter({ memberOnly, getDb, battleServiceFor, isAdminSession = null }) {
  const router = express.Router();

  router.get("/hub", memberOnly, async (req, res) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ error: "Games service is temporarily unavailable." });
      const [wallet, character] = await Promise.all([
        getMemberWalletBalance(db, req.member.id),
        loadPlayerCharacterAppearance(db, req.member.id)
      ]);
      const execAvail = await battleServiceFor().getExecutionAvailability();
      res.json({
        coins: wallet.coins,
        entryFee: getBattleEntryFee(),
        executionAvailable: execAvail.available,
        executionReason: execAvail.reason,
        isAdmin: typeof isAdminSession === "function" ? Boolean(isAdminSession(req)) : false,
        character,
        games: [
          {
            id: "dsa-battle",
            title: "DSA Battle",
            subtitle: "Player vs AI · 3-Round Coding Arena",
            description: "Compete head-to-head against an AI opponent across 3 timed DSA rounds. Write optimal code while opponent code stays locked until reveal.",
            status: "playable",
            phaseLabel: "Playable · Phase 1",
            difficulties: ["Easy", "Medium", "Hard"],
            rounds: 3,
            roundDurationMinutes: 5,
            entryFee: getBattleEntryFee()
          },
          {
            id: "dsa-quiz",
            title: "DSA Quiz",
            subtitle: "Phase 2 · Bright Day Mode · 10-Question Blitz",
            description: "Challenge your mind across 6 DSA question formats: Complexity, Output Prediction, Algorithm & Data Structure Selection, Reasoning, and Code Analysis.",
            status: "playable",
            phaseLabel: "Playable · Phase 2",
            difficulties: QUIZ_DIFFICULTIES,
            topics: QUIZ_TOPICS,
            questionCount: 10,
            timePerQuestionSec: 30,
            maxScore: 100,
            entryFee: getQuizEntryFee()
          },
          {
            id: "memory-sharpening",
            title: "Memory Sharpening",
            subtitle: "Phase 3 · Number Rush & Find the Ball",
            description: "Sharpen visual scanning and working memory. Play both Number Rush (1–50) and Find the Ball (3D cup tracking) now.",
            status: "playable",
            phaseLabel: "Playable · Phase 3"
          },
          {
            id: "logical-building",
            title: "Logical Building",
            subtitle: "Phase 4 · Visual, Interview, Math & Deduction",
            description: "Train structured reasoning across Visual Logic Puzzles, Interview Brain Teasers, Mathematical & Number Logic, and Deduction & Strategy.",
            status: "playable",
            phaseLabel: "Playable · Phase 4"
          }
        ]
      });
    } catch {
      res.status(503).json({ error: "Could not load DSA Games hub." });
    }
  });

  router.post("/battle/matches", memberOnly, async (req, res) => {
    try {
      const service = battleServiceFor();
      const match = await service.createMatch({
        userId: req.member.id,
        userName: req.member.name,
        difficulty: req.body?.difficulty,
        language: req.body?.language,
        idempotencyKey: req.body?.idempotencyKey
      });
      res.status(201).json({ match });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not start DSA Battle match.", code: err?.code });
    }
  });

  router.get("/battle/matches/:matchId", memberOnly, async (req, res) => {
    try {
      const match = await battleServiceFor().getMatch({ matchId: req.params.matchId, userId: req.member.id });
      res.json({ match });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load battle match." });
    }
  });

  router.post("/battle/matches/:matchId/run", memberOnly, async (req, res) => {
    try {
      const result = await battleServiceFor().runSampleTests({
        matchId: req.params.matchId,
        userId: req.member.id,
        language: req.body?.language,
        sourceCode: req.body?.sourceCode
      });
      res.json(result);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not execute sample tests." });
    }
  });

  router.post("/battle/matches/:matchId/submit", memberOnly, async (req, res) => {
    try {
      const match = await battleServiceFor().submitRound({
        matchId: req.params.matchId,
        userId: req.member.id,
        language: req.body?.language,
        sourceCode: req.body?.sourceCode
      });
      res.json({ match });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not submit round.", code: err?.code });
    }
  });

  router.post("/battle/matches/:matchId/timeout", memberOnly, async (req, res) => {
    try {
      const match = await battleServiceFor().finalizeTimeoutRound({
        matchId: req.params.matchId,
        userId: req.member.id,
        language: req.body?.language,
        sourceCode: req.body?.sourceCode
      });
      res.json({ match });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not finalize timed-out round.", code: err?.code });
    }
  });

  router.post("/battle/matches/:matchId/next", memberOnly, async (req, res) => {
    try {
      const match = await battleServiceFor().advanceToNextRound({
        matchId: req.params.matchId,
        userId: req.member.id
      });
      res.json({ match });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not advance round." });
    }
  });

  return router;
}

module.exports = { createGamesRouter };
