"use strict";

const express = require("express");
const { DSA_FUNDAMENTALS_SHEET } = require("./learning-coach-fundamentals-data");
const { DSA_ARRAYS_SHEET } = require("./learning-coach-arrays-data");
const { DSA_STRINGS_SHEET } = require("./learning-coach-strings-data");
const { PRACTICE_SPECS_BY_ID } = require("./learning-coach-practice-specs");
const { executeCodeSnippet } = require("./code-execution-engine");
const { DSA_ROADMAP_SHEET } = require("./learning-coach-roadmap-data");
const { creditLearningCoachTopicReward } = require("./games/shared/wallet-adapter");

const TOPIC_ORDER_BY_ID = new Map(
  (Array.isArray(DSA_ROADMAP_SHEET) ? DSA_ROADMAP_SHEET : []).map(t => [t.id, t.order])
);

const TOPIC_TRACKABLE_SETS = {
  "programming-fundamentals": new Set(DSA_FUNDAMENTALS_SHEET.trackableIds),
  arrays: new Set(DSA_ARRAYS_SHEET.trackableIds),
  strings: new Set(DSA_STRINGS_SHEET.trackableIds)
};

const TOPIC_LEGACY_MAPS = {
  "programming-fundamentals": DSA_FUNDAMENTALS_SHEET.legacyToActiveMap || {},
  arrays: DSA_ARRAYS_SHEET.legacyToActiveMap || {},
  strings: DSA_STRINGS_SHEET.legacyToActiveMap || {}
};

function resolveTrackableItemId(topicId, itemId) {
  const validSet = TOPIC_TRACKABLE_SETS[topicId];
  if (!validSet || typeof itemId !== "string") return null;
  if (validSet.has(itemId)) return itemId;
  const legacyMap = TOPIC_LEGACY_MAPS[topicId];
  const mapped = legacyMap && Object.prototype.hasOwnProperty.call(legacyMap, itemId) ? legacyMap[itemId] : null;
  return mapped && validSet.has(mapped) ? mapped : null;
}

function sanitizeCompletedIds(topicId, ids) {
  if (!TOPIC_TRACKABLE_SETS[topicId] || !Array.isArray(ids)) return [];
  const seen = new Set();
  for (const id of ids) {
    const resolved = resolveTrackableItemId(topicId, id);
    if (resolved) {
      seen.add(resolved);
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
      const resolvedItemId = resolveTrackableItemId(topicId, itemId);
      if (!resolvedItemId) {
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
            $addToSet: { completedIds: resolvedItemId },
            $set: { userId, topicId, updatedAt: now },
            $setOnInsert: { createdAt: now }
          }
        : {
            $pull: { completedIds: resolvedItemId },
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
      let reward = null;
      if (req.body.completed === true && summary.totalCount > 0 && summary.completedCount === summary.totalCount) {
        const topicNumber = TOPIC_ORDER_BY_ID.get(topicId);
        if (topicNumber) {
          reward = await creditLearningCoachTopicReward(db, {
            memberId: userId,
            topicId,
            topicNumber,
            now
          }).catch(() => null);
        }
      }
      const totalCompleted = fundSummary.completedCount + arraysSummary.completedCount + stringsSummary.completedCount;
      const totalItems = fundSummary.totalCount + arraysSummary.totalCount + stringsSummary.totalCount;
      return res.json({
        ok: true,
        ...summary,
        ...(reward ? { reward } : {}),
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

  router.post("/practice/run", memberOnly, async (req, res) => {
    try {
      const questionId = typeof req.body?.questionId === "string" ? req.body.questionId.trim() : "";
      const sourceCode = typeof req.body?.sourceCode === "string" ? req.body.sourceCode : "";
      const language = typeof req.body?.language === "string" ? req.body.language.trim().toLowerCase() : "java";
      if (!questionId || !PRACTICE_SPECS_BY_ID[questionId]) {
        return res.status(404).json({ error: "Practice question specification not found." });
      }
      if (language !== "java") {
        return res.status(400).json({ error: "DSAverse Practice currently supports Java only." });
      }
      if (!sourceCode.trim()) {
        return res.status(400).json({ error: "Source code cannot be empty." });
      }
      const evaluation = await runPracticeEvaluation(PRACTICE_SPECS_BY_ID[questionId], sourceCode);
      return res.json(evaluation);
    } catch (err) {
      return res.status(500).json({ error: err?.message || "Practice execution failed." });
    }
  });

  return router;
}

async function runPracticeEvaluation(spec, sourceCode) {
  const totalCount = spec.testCases.length;
  if (spec.executionMode === "stdin") {
    const visibleResults = [];
    let passedCount = 0;
    let totalTimeMs = 0;
    for (const tc of spec.testCases) {
      const exec = await executeCodeSnippet({
        sourceCode,
        language: "java",
        customInput: tc.stdin || ""
      });
      totalTimeMs += exec.resourceUsage?.executionTimeMs || 0;
      if (exec.status === "compilation_error") {
        return {
          verdict: "Compilation Error",
          passedCount: 0,
          totalCount,
          compileOutput: exec.errors?.[0] || exec.stderr || "Compilation failed.",
          stderr: exec.stderr || "",
          executionTimeMs: totalTimeMs,
          results: []
        };
      }
      if (exec.status === "time_limit_exceeded") {
        return {
          verdict: "Time Limit Exceeded",
          passedCount,
          totalCount,
          compileOutput: "",
          stderr: exec.stderr || "Execution timed out.",
          executionTimeMs: totalTimeMs,
          results: visibleResults
        };
      }
      if (exec.status === "runtime_error" || exec.status === "unsupported" || exec.status === "unavailable") {
        return {
          verdict: exec.status === "runtime_error" ? "Runtime Error" : "Unavailable",
          passedCount,
          totalCount,
          compileOutput: "",
          stderr: exec.stderr || exec.reason || "Runtime error.",
          executionTimeMs: totalTimeMs,
          results: visibleResults
        };
      }
      const actual = String(exec.stdout || "").replace(/\r\n/g, "\n").trimEnd();
      const expected = String(tc.expectedOutput || "").replace(/\r\n/g, "\n").trimEnd();
      const passed = actual === expected;
      if (passed) passedCount++;
      if (tc.visible !== false || !passed) {
        visibleResults.push({
          id: tc.id,
          input: tc.visible === false ? "(Hidden Test Case)" : (tc.stdin || "(none)").trim(),
          expected: tc.visible === false ? "(Hidden)" : expected,
          actual: tc.visible === false ? (passed ? "Passed" : "Mismatch") : actual,
          passed
        });
      }
    }
    return {
      verdict: passedCount === totalCount ? "Accepted" : "Wrong Answer",
      passedCount,
      totalCount,
      compileOutput: "",
      stderr: "",
      executionTimeMs: totalTimeMs,
      results: visibleResults
    };
  }

  const exec = await executeCodeSnippet({
    sourceCode,
    language: "java",
    problem: {
      slug: spec.id,
      methodName: spec.methodName,
      testCases: spec.testCases.map((tc) => ({
        id: tc.id,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        hidden: tc.visible === false
      }))
    }
  });
  if (exec.status === "compilation_error") {
    return {
      verdict: "Compilation Error",
      passedCount: 0,
      totalCount,
      compileOutput: exec.errors?.[0] || exec.stderr || "Compilation failed.",
      stderr: exec.stderr || "",
      executionTimeMs: exec.resourceUsage?.executionTimeMs || 0,
      results: []
    };
  }
  if (exec.status === "time_limit_exceeded") {
    return {
      verdict: "Time Limit Exceeded",
      passedCount: 0,
      totalCount,
      compileOutput: "",
      stderr: exec.stderr || "Execution timed out.",
      executionTimeMs: exec.resourceUsage?.executionTimeMs || 0,
      results: []
    };
  }
  if (exec.status === "runtime_error" || exec.status === "unsupported" || exec.status === "unavailable") {
    return {
      verdict: exec.status === "runtime_error" ? "Runtime Error" : "Unavailable",
      passedCount: 0,
      totalCount,
      compileOutput: "",
      stderr: exec.stderr || exec.reason || "Runtime error.",
      executionTimeMs: exec.resourceUsage?.executionTimeMs || 0,
      results: []
    };
  }
  const passedCount = exec.testSummary?.passed ?? 0;
  const runtimeErrors = [];
  const results = (exec.results || []).map((r, idx) => {
    const tc = spec.testCases[idx];
    const isHidden = tc && tc.visible === false;
    const isPassed = r.status === "passed" || Boolean(r.passed);
    if (r.status === "runtime_error" || r.error) {
      runtimeErrors.push(r.error || "Runtime Error");
    }
    return {
      id: r.testCaseId || tc?.id || `tc${idx + 1}`,
      input: isHidden ? "(Hidden Test Case)" : (tc?.input || r.input || ""),
      expected: isHidden ? "(Hidden)" : (r.expectedOutput || tc?.expectedOutput || ""),
      actual: isHidden
        ? (isPassed ? "Passed" : (r.status === "runtime_error" ? "Runtime Error" : "Mismatch"))
        : (r.error ? `Runtime Error: ${r.error}` : (r.actualOutput ?? "")),
      passed: isPassed
    };
  });
  const hasRuntimeErr = runtimeErrors.length > 0 || (exec.results || []).some((r) => {
    const out = String(r.actualOutput || "");
    return out.startsWith("ERROR:") || /Exception:|Error:/.test(out);
  });
  return {
    verdict: hasRuntimeErr ? "Runtime Error" : (passedCount === totalCount ? "Accepted" : "Wrong Answer"),
    passedCount,
    totalCount,
    compileOutput: "",
    stderr: exec.stderr || runtimeErrors[0] || "",
    executionTimeMs: exec.resourceUsage?.executionTimeMs || 0,
    results
  };
}

module.exports = {
  createLearningCoachProgressRouter,
  TOPIC_TRACKABLE_SETS,
  buildTopicSummary,
  runPracticeEvaluation
};
