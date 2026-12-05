"use strict";

const express = require("express");
const { QUIZ_DIFFICULTIES, QUIZ_TOPICS, QUIZ_TYPES, QUIZ_TYPE_LABELS } = require("./games/quiz/question-validation");

function createQuizRouter({ memberOnly, adminOnly, getDb, quizServiceFor, questionBankFor }) {
  const router = express.Router();

  // Member Gameplay Routes
  router.get("/availability", memberOnly, async (req, res) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ error: "Quiz service is temporarily unavailable." });
      const avail = await questionBankFor().getPublicAvailability({
        difficulty: req.query.difficulty,
        mode: req.query.mode,
        topic: req.query.topic
      });
      res.json({
        ...avail,
        topics: QUIZ_TOPICS,
        difficulties: QUIZ_DIFFICULTIES,
        types: QUIZ_TYPES,
        typeLabels: QUIZ_TYPE_LABELS
      });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not check quiz availability." });
    }
  });

  router.get("/active", memberOnly, async (req, res) => {
    try {
      const attempt = await quizServiceFor().getActiveAttempt({ userId: req.member.id });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not check active quiz." });
    }
  });

  router.post("/attempts", memberOnly, async (req, res) => {
    try {
      const attempt = await quizServiceFor().startAttempt({
        userId: req.member.id,
        userName: req.member.name,
        difficulty: req.body?.difficulty,
        mode: req.body?.mode,
        topic: req.body?.topic,
        idempotencyKey: req.body?.idempotencyKey
      });
      res.status(201).json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not start DSA Quiz.", code: err?.code });
    }
  });

  router.get("/attempts/:attemptId", memberOnly, async (req, res) => {
    try {
      const attempt = await quizServiceFor().getAttempt({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load quiz attempt." });
    }
  });

  router.post("/attempts/:attemptId/answer", memberOnly, async (req, res) => {
    try {
      const attempt = await quizServiceFor().submitAnswer({
        attemptId: req.params.attemptId,
        userId: req.member.id,
        questionIndex: req.body?.questionIndex,
        selectedIndex: req.body?.selectedIndex
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not submit answer.", code: err?.code });
    }
  });

  router.post("/attempts/:attemptId/timeout", memberOnly, async (req, res) => {
    try {
      const attempt = await quizServiceFor().handleTimeout({
        attemptId: req.params.attemptId,
        userId: req.member.id,
        questionIndex: req.body?.questionIndex
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not process timeout.", code: err?.code });
    }
  });

  // Admin-Only Question Manager Routes
  router.get("/admin/stats", adminOnly, async (_req, res) => {
    try {
      const stats = await questionBankFor().getStats();
      res.json({
        ...stats,
        topics: QUIZ_TOPICS,
        difficulties: QUIZ_DIFFICULTIES,
        types: QUIZ_TYPES,
        typeLabels: QUIZ_TYPE_LABELS
      });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load question bank stats." });
    }
  });

  router.get("/admin/questions", adminOnly, async (req, res) => {
    try {
      const data = await questionBankFor().listQuestions({
        status: req.query.status,
        topic: req.query.topic,
        difficulty: req.query.difficulty,
        type: req.query.type,
        search: req.query.search,
        page: req.query.page,
        limit: req.query.limit
      });
      res.json(data);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not list questions." });
    }
  });

  router.post("/admin/questions", adminOnly, async (req, res) => {
    try {
      const question = await questionBankFor().createQuestion({
        input: req.body,
        adminEmail: req.session?.adminEmail || "admin"
      });
      res.status(201).json({ question });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not create question.", errors: err?.errors, code: err?.code });
    }
  });

  router.patch("/admin/questions/:id", adminOnly, async (req, res) => {
    try {
      const question = await questionBankFor().updateQuestion({
        questionId: req.params.id,
        input: req.body,
        adminEmail: req.session?.adminEmail || "admin"
      });
      res.json({ question });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not update question.", errors: err?.errors });
    }
  });

  router.post("/admin/questions/:id/status", adminOnly, async (req, res) => {
    try {
      const question = await questionBankFor().transitionStatus({
        questionId: req.params.id,
        status: req.body?.status,
        adminEmail: req.session?.adminEmail || "admin"
      });
      res.json({ question });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not change question status.", errors: err?.errors });
    }
  });

  router.post("/admin/import/preview", adminOnly, async (req, res) => {
    try {
      const preview = await questionBankFor().previewImport({
        format: req.body?.format,
        content: req.body?.content
      });
      res.json(preview);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not preview import." });
    }
  });

  router.post("/admin/import/commit", adminOnly, async (req, res) => {
    try {
      const result = await questionBankFor().commitImport({
        format: req.body?.format,
        content: req.body?.content,
        targetStatus: req.body?.targetStatus,
        adminEmail: req.session?.adminEmail || "admin"
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not import questions." });
    }
  });

  router.get("/admin/export", adminOnly, async (req, res) => {
    try {
      const exp = await questionBankFor().exportQuestions({
        format: req.query.format,
        status: req.query.status,
        topic: req.query.topic,
        difficulty: req.query.difficulty
      });
      res.setHeader("Content-Type", exp.contentType);
      res.setHeader("Content-Disposition", `attachment; filename="${exp.filename}"`);
      res.send(exp.body);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not export questions." });
    }
  });

  return router;
}

module.exports = { createQuizRouter };
