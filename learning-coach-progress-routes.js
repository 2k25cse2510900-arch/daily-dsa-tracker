"use strict";

const express = require("express");
const { DSA_FUNDAMENTALS_SHEET } = require("./learning-coach-fundamentals-data");
const { DSA_ARRAYS_SHEET } = require("./learning-coach-arrays-data");
const { DSA_STRINGS_SHEET } = require("./learning-coach-strings-data");

const TOPIC_TRACKABLE_SETS = {
  "programming-fundamentals": new Set(DSA_FUNDAMENTALS_SHEET.trackableIds),
  arrays: new Set(DSA_ARRAYS_SHEET.trackableIds),
  strings: new Set(DSA_STRINGS_SHEET.trackableIds)
};

function sanitizeCompletedIds(topicId, ids) {
  const validSet = TOPIC_TRACKABLE_SETS[topicId];
  if (!validSet || !Array.isArray(ids)) return [];
  const seen = new Set();
  for (const id of ids) {
    if (typeof id === "string" && validSet.has(id)) {
      seen.add(id);
    }
  }
  return Array.from(seen);
}

function buildTopicSummary(topicId, rawIds) {
  const validSet = TOPIC_TRACKABLE_SETS[topicId];
  const completedIds = sanitizeCompletedIds(topicId, rawIds);
  const totalCount = validSet ? validSet.size : 0;
  const completedCount = completedIds.length;
  return {
    topicId,
    completedIds,
    completedCount,
    totalCount,
    percent: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
  };
}

function createLearningCoachProgressRouter({ getDb, memberOnly }) {
  const router = express.Router();

  router.get("/progress", memberOnly, async (req, res) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ error: "Database unavailable." });

      const userId = req.member.id;
      const docs = await db.collection("learningCoachProgress").find({ userId }).toArray();
      const byTopic = new Map(docs.map((d) => [d.topicId, d.completedIds]));

      const fundSummary = buildTopicSummary("programming-fundamentals", byTopic.get("programming-fundamentals") || []);
      const arraysSummary = buildTopicSummary("arrays", byTopic.get("arrays") || []);
      const stringsSummary = buildTopicSummary("strings", byTopic.get("strings") || []);
      const totalCompleted = fundSummary.completedCount + arraysSummary.completedCount + stringsSummary.completedCount;
      const totalItems = fundSummary.totalCount + arraysSummary.totalCount + stringsSummary.totalCount;
      return res.json({
        userId,
        topics: {
          "programming-fundamentals": fundSummary,
          arrays: arraysSummary,
          strings: stringsSummary
        },
        overall: {
          completedCount: totalCompleted,
          totalCount: totalItems,
          percent: totalItems > 0 ? Math.round((totalCompleted / totalItems) * 100) : 0
        }
      });
    } catch {
      return res.status(500).json({ error: "Could not load Learning Coach progress." });
    }
  });

  router.put("/progress/:topicId/items/:itemId", memberOnly, async (req, res) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ error: "Database unavailable." });

      const topicId = String(req.params.topicId || "").trim();
      const itemId = String(req.params.itemId || "").trim();
      const validSet = TOPIC_TRACKABLE_SETS[topicId];
      if (!validSet) {
        return res.status(404).json({ error: "Topic is not enabled for progress tracking." });
      }
      if (!validSet.has(itemId)) {
        return res.status(400).json({ error: "Invalid Learning Coach item identifier." });
      }
      if (typeof req.body?.completed !== "boolean") {
        return res.status(400).json({ error: "Field 'completed' must be a boolean." });
      }

      const userId = req.member.id;
      const docId = `${userId}:${topicId}`;
      const col = db.collection("learningCoachProgress");
      const now = new Date();

      const updateOp = req.body.completed
        ? {
            $addToSet: { completedIds: itemId },
            $set: { userId, topicId, updatedAt: now },
            $setOnInsert: { createdAt: now }
          }
        : {
            $pull: { completedIds: itemId },
            $set: { userId, topicId, updatedAt: now },
            $setOnInsert: { createdAt: now }
          };

      await col.updateOne({ _id: docId }, updateOp, { upsert: true });
      const docs = await col.find({ userId }).toArray();
      const byTopic = new Map(docs.map((d) => [d.topicId, d.completedIds]));
      const fundSummary = buildTopicSummary("programming-fundamentals", byTopic.get("programming-fundamentals") || []);
      const arraysSummary = buildTopicSummary("arrays", byTopic.get("arrays") || []);
      const stringsSummary = buildTopicSummary("strings", byTopic.get("strings") || []);
      const summary = topicId === "programming-fundamentals" ? fundSummary : topicId === "strings" ? stringsSummary : arraysSummary;
      const totalCompleted = fundSummary.completedCount + arraysSummary.completedCount + stringsSummary.completedCount;
      const totalItems = fundSummary.totalCount + arraysSummary.totalCount + stringsSummary.totalCount;
      return res.json({
        ok: true,
        ...summary,
        overall: {
          completedCount: totalCompleted,
          totalCount: totalItems,
          percent: totalItems > 0 ? Math.round((totalCompleted / totalItems) * 100) : 0
        }
      });
    } catch {
      return res.status(500).json({ error: "Could not update Learning Coach progress." });
    }
  });

  return router;
}

module.exports = {
  createLearningCoachProgressRouter,
  TOPIC_TRACKABLE_SETS,
  buildTopicSummary
};
