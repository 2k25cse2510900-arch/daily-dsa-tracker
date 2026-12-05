"use strict";

const express = require("express");
const {
  LOGICAL_CATEGORIES,
  LOGICAL_CATEGORY_META,
  LOGICAL_DIFFICULTIES,
  LOGICAL_ANSWER_TYPES,
  LOGICAL_STATUSES
} = require("./games/logical/logical-validation");
const { saveLogicalPuzzleImage } = require("./games/logical/logical-upload");

function createLogicalRouter({ memberOnly, adminOnly, logicalServiceFor, uploadDir }) {
  const router = express.Router();

  // ================= MEMBER GAMEPLAY ROUTES =================

  router.get("/hub", memberOnly, async (req, res) => {
    try {
      const summary = await logicalServiceFor().getHubSummary({
        userId: req.member?.id || null
      });
      res.json({
        ...summary,
        difficulties: LOGICAL_DIFFICULTIES,
        answerTypes: LOGICAL_ANSWER_TYPES
      });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load Logical Building hub." });
    }
  });

  router.get("/progress", memberOnly, async (req, res) => {
    try {
      const progress = await logicalServiceFor().getProgressDashboard({
        userId: req.member.id,
        page: req.query.page,
        limit: req.query.limit
      });
      res.json(progress);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load Logical Building progress." });
    }
  });

  router.get("/puzzles", memberOnly, async (req, res) => {
    try {
      const result = await logicalServiceFor().listPublishedPuzzles({
        category: req.query.category,
        difficulty: req.query.difficulty,
        search: req.query.search,
        page: req.query.page,
        limit: req.query.limit,
        userId: req.member.id
      });
      res.json(result);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load puzzles." });
    }
  });

  router.post("/puzzles/:questionId/unlock", memberOnly, async (req, res) => {
    try {
      const result = await logicalServiceFor().unlockSolution({
        memberId: req.member.id,
        questionId: req.params.questionId,
        attemptId: req.body?.attemptId || null
      });
      res.json(result);
    } catch (err) {
      res.status(err?.status || 503).json({
        error: err?.message || "Could not unlock solution.",
        code: err?.code,
        balance: err?.balance,
        required: err?.required
      });
    }
  });

  router.post("/attempts", memberOnly, async (req, res) => {
    try {
      const attempt = await logicalServiceFor().startAttempt({
        userId: req.member.id,
        userName: req.member.name,
        category: req.body?.category,
        difficulty: req.body?.difficulty || "All",
        mode: req.body?.mode || "practice",
        questionId: req.body?.questionId || null,
        count: req.body?.count
      });
      res.status(201).json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not start puzzle attempt." });
    }
  });

  router.get("/attempts/:attemptId", memberOnly, async (req, res) => {
    try {
      const attempt = await logicalServiceFor().getAttempt({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load puzzle attempt." });
    }
  });

  router.post("/attempts/:attemptId/answer", memberOnly, async (req, res) => {
    try {
      const attempt = await logicalServiceFor().submitAnswer({
        attemptId: req.params.attemptId,
        userId: req.member.id,
        questionIndex: req.body?.questionIndex,
        answer: req.body?.answer
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not submit puzzle answer." });
    }
  });

  router.post("/attempts/:attemptId/abandon", memberOnly, async (req, res) => {
    try {
      const attempt = await logicalServiceFor().abandonAttempt({
        attemptId: req.params.attemptId,
        userId: req.member.id
      });
      res.json({ attempt });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not abandon puzzle attempt." });
    }
  });

  // ================= ADMIN QUESTION MANAGER ROUTES =================

  router.get("/admin/settings", adminOnly, async (_req, res) => {
    try {
      const settings = await logicalServiceFor().getAdminSettings();
      res.json({ settings });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load Logical Building settings." });
    }
  });

  router.put("/admin/settings", adminOnly, async (req, res) => {
    try {
      const settings = await logicalServiceFor().updateAdminSettings({
        raw: req.body || {},
        adminUser: req.member
      });
      res.json({ settings });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not update Logical Building settings." });
    }
  });

  router.get("/admin/stats", adminOnly, async (_req, res) => {
    try {
      const stats = await logicalServiceFor().getAdminStats();
      res.json({
        ...stats,
        categories: LOGICAL_CATEGORY_META,
        difficulties: LOGICAL_DIFFICULTIES,
        answerTypes: LOGICAL_ANSWER_TYPES,
        statuses: LOGICAL_STATUSES
      });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load Logical Building stats." });
    }
  });

  router.get("/admin/questions", adminOnly, async (req, res) => {
    try {
      const data = await logicalServiceFor().listAdminQuestions({
        category: req.query.category,
        difficulty: req.query.difficulty,
        status: req.query.status,
        answerType: req.query.answerType,
        search: req.query.search,
        page: req.query.page,
        limit: req.query.limit
      });
      res.json(data);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not list logical questions." });
    }
  });

  router.get("/admin/questions/:id", adminOnly, async (req, res) => {
    try {
      const question = await logicalServiceFor().getAdminQuestion({ id: req.params.id });
      res.json({ question });
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not load logical question." });
    }
  });

  router.post("/admin/questions", adminOnly, async (req, res) => {
    try {
      const question = await logicalServiceFor().createQuestion({
        raw: req.body || {},
        adminUser: req.member
      });
      res.status(201).json({ question });
    } catch (err) {
      res.status(err?.status || 503).json({
        error: err?.message || "Could not create logical question.",
        errors: err?.errors
      });
    }
  });

  router.put("/admin/questions/:id", adminOnly, async (req, res) => {
    try {
      const question = await logicalServiceFor().updateQuestion({
        id: req.params.id,
        raw: req.body || {},
        adminUser: req.member
      });
      res.json({ question });
    } catch (err) {
      res.status(err?.status || 503).json({
        error: err?.message || "Could not update logical question.",
        errors: err?.errors
      });
    }
  });

  router.post("/admin/questions/:id/status", adminOnly, async (req, res) => {
    try {
      const question = await logicalServiceFor().setQuestionStatus({
        id: req.params.id,
        status: req.body?.status,
        adminUser: req.member
      });
      res.json({ question });
    } catch (err) {
      res.status(err?.status || 503).json({
        error: err?.message || "Could not update question status.",
        errors: err?.errors
      });
    }
  });

  router.delete("/admin/questions/:id", adminOnly, async (req, res) => {
    try {
      const result = await logicalServiceFor().deleteQuestion({
        id: req.params.id,
        hard: req.query.hard === "true",
        adminUser: req.member
      });
      res.json(result);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not delete question." });
    }
  });

  router.post(
    "/admin/upload-image",
    adminOnly,
    express.raw({
      type: ["image/png", "image/jpeg", "image/webp"],
      limit: "2100kb"
    }),
    async (req, res) => {
      try {
        const result = await saveLogicalPuzzleImage({
          buffer: req.body,
          contentType: req.headers["content-type"],
          uploadDir
        });
        res.status(201).json(result);
      } catch (err) {
        res.status(err?.status || 400).json({ error: err?.message || "Could not upload puzzle image." });
      }
    }
  );

  router.post("/admin/import", adminOnly, async (req, res) => {
    try {
      const result = await logicalServiceFor().importQuestions({
        format: req.body?.format || "json",
        content: req.body?.content,
        adminUser: req.member
      });
      res.json(result);
    } catch (err) {
      res.status(err?.status || 400).json({ error: err?.message || "Could not import questions." });
    }
  });

  router.get("/admin/export", adminOnly, async (req, res) => {
    try {
      const file = await logicalServiceFor().exportQuestions({
        format: req.query.format || "json",
        category: req.query.category,
        status: req.query.status
      });
      res.setHeader("Content-Type", file.contentType);
      res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
      res.send(file.body);
    } catch (err) {
      res.status(err?.status || 503).json({ error: err?.message || "Could not export questions." });
    }
  });

  return router;
}

module.exports = {
  createLogicalRouter,
  LOGICAL_CATEGORIES
};
