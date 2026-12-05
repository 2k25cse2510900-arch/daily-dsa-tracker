"use strict";

const express = require("express");

function createMemoryRouter({ memberOnly, getDb, memoryServiceFor }) {
  const router = express.Router();

  router.get("/hub", memberOnly, async (req, res) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ error: "Memory Sharpening service is temporarily unavailable." });
      const personalBest = await memoryServiceFor().getPersonalBest({ userId: req.member.id });
      res.json({
        personalBest,
        modes: [
          {
            id: "number-rush",
            title: "Number Rush",
            subtitle: "Circular 1–50 Focus Challenge · Normal Mode",
            description: "Find numbers 01 to 50 in ascending order while the circular board rotates smoothly.",
            status: "playable",
            badge: "PLAYABLE NOW",
            durationSec: 60,
            entryFee: 0
          },
          {
            id: "cup-tracking",
            title: "Cup Tracking",
            subtitle: "Visual Working Memory · Coming Soon",
            description: "Track fast-moving shells and pinpoint the hidden token. Coming in Phase 3B.",
            status: "coming_soon",
            badge: "COMING SOON"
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

  return router;
}

module.exports = { createMemoryRouter };
