"use strict";

const express = require("express");

function createMemoryRouter({ memberOnly, getDb, memoryServiceFor }) {
  const router = express.Router();

  router.get("/hub", memberOnly, async (req, res) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ error: "Memory Sharpening service is temporarily unavailable." });
      const svc = memoryServiceFor();
      const [personalBest, cupPersonalBest] = await Promise.all([
        svc.getPersonalBest({ userId: req.member.id }),
        svc.getCupPersonalBest ? svc.getCupPersonalBest({ userId: req.member.id }) : Promise.resolve(null)
      ]);
      res.json({
        personalBest,
        cupPersonalBest,
        modes: [
          {
            id: "number-rush",
            title: "NUMBER RUSH",
            subtitle: "Circular 1–50 Focus Challenge",
            description: "Find numbers 01 to 50 in ascending order while the circular board rotates.",
            ctaLabel: "PLAY NUMBER RUSH",
            status: "playable",
            badge: "PLAYABLE NOW",
            durationSec: 60,
            entryFee: 0
          },
          {
            id: "find-the-ball",
            title: "FIND THE BALL",
            subtitle: "3D Cup Tracking · Easy, Medium & Hard",
            description: "Track the hidden ball beneath shuffling cups across 1, 2, or 3 independent rows.",
            ctaLabel: "PLAY FIND THE BALL",
            status: "playable",
            badge: "PLAYABLE NOW",
            difficulties: ["Easy", "Medium", "Hard"],
            entryFee: 0
          }
        ]
      });
    } catch {
      res.status(503).json({ error: "Could not load Memory Sharpening hub." });
    }
  });

  router.get("/number-rush/active", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().getActiveNumberRush({ userId: req.member.id });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not check active Number Rush attempt." });
    }
  });

  router.post("/number-rush/attempts", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().startNumberRush({
        userId: req.member.id,
        userName: req.member.name,
        idempotencyKey: req.body?.idempotencyKey
      });
      res.status(201).json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not start Number Rush." });
    }
  });

  router.post("/number-rush/attempts/:attemptId/begin", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().beginNumberRush({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not begin Number Rush timer." });
    }
  });

  router.get("/number-rush/attempts/:attemptId", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().getNumberRush({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load Number Rush attempt." });
    }
  });

  router.post("/number-rush/attempts/:attemptId/select", memberOnly, async (req, res) => {
    try {
      const result = await memoryServiceFor().selectNumber({
        attemptId: req.params.attemptId,
        userId: req.member.id,
        value: req.body?.value
      });
      res.json(result);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not record selection.", code: err?.code });
    }
  });

  router.post("/number-rush/attempts/:attemptId/timeout", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().timeoutNumberRush({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not finalize timeout.", code: err?.code });
    }
  });

  router.post("/number-rush/attempts/:attemptId/cancel", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().cancelNumberRush({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not cancel Number Rush." });
    }
  });

  // Find the Ball (Cup Tracking) Routes
  router.get("/find-the-ball/active", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().getActiveCupAttempt({ userId: req.member.id });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not check active Find the Ball attempt." });
    }
  });

  router.post("/find-the-ball/attempts", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().startCupAttempt({
        userId: req.member.id,
        userName: req.member.name,
        difficulty: req.body?.difficulty,
        idempotencyKey: req.body?.idempotencyKey
      });
      res.status(201).json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not start Find the Ball." });
    }
  });

  router.post("/find-the-ball/attempts/:attemptId/begin", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().beginCupAttempt({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not begin Find the Ball." });
    }
  });

  router.get("/find-the-ball/attempts/:attemptId", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().getCupAttempt({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load Find the Ball attempt." });
    }
  });

  router.post("/find-the-ball/attempts/:attemptId/select", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().selectCup({
        attemptId: req.params.attemptId,
        userId: req.member.id,
        rowId: req.body?.rowId,
        selectedSlot: req.body?.selectedSlot
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not record cup selection.", code: err?.code });
    }
  });

  router.post("/find-the-ball/attempts/:attemptId/timeout", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().timeoutCupAttempt({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not finalize timeout.", code: err?.code });
    }
  });

  router.post("/find-the-ball/attempts/:attemptId/cancel", memberOnly, async (req, res) => {
    try {
      const attempt = await memoryServiceFor().cancelCupAttempt({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not cancel Find the Ball." });
    }
  });

  return router;
}

module.exports = { createMemoryRouter };
