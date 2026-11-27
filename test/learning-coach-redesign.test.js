"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const express = require("express");

async function callRoute(app, method, urlPath, body = null) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}${urlPath}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, body: json };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const {
  EMPTY_NOTES_MESSAGE,
  CONCEPT_LEARNING_CATALOG,
  getConceptCatalogEntry,
  listConceptCatalog
} = require("../learning-content-catalog");
const {
  MASTERY_LEVELS,
  detectConceptsForProblem,
  calculateConceptMastery,
  aggregateRecurringMistakes,
  buildStudentLearningProfile
} = require("../personalized-learning-engine");
const { createAiCodeMentorService } = require("../ai-code-mentor");
const { createAiCodeMentorRouter } = require("../ai-code-mentor-routes");

function createTestDb() {
  const store = {};
  const matches = (doc, query = {}) =>
    Object.entries(query).every(([k, v]) => {
      if (k === "$lt") return true;
      return doc[k] === v;
    });

  const wrap = (map) => ({
    async findOne(query = {}) {
      for (const doc of map.values()) {
        if (matches(doc, query)) return doc;
      }
      return null;
    },
    find(query = {}) {
      const list = Array.from(map.values()).filter((doc) => matches(doc, query));
      const cursor = {
        sort() { return cursor; },
        limit(n) { return { ...cursor, async toArray() { return list.slice(0, n); } }; },
        async toArray() { return list; }
      };
      return cursor;
    },
    async insertOne(doc) {
      map.set(String(doc._id || Math.random()), doc);
      return { insertedId: doc._id };
    },
    async updateOne(filter, update, opts = {}) {
      let existing = await this.findOne(filter);
      if (!existing && opts.upsert) {
        existing = { ...(filter || {}), ...(update.$setOnInsert || {}), ...(update.$set || {}) };
        map.set(String(existing._id || Math.random()), existing);
        return { upsertedCount: 1, matchedCount: 0 };
      }
      if (existing && update.$set) {
        Object.assign(existing, update.$set);
      }
      return { matchedCount: existing ? 1 : 0, upsertedCount: 0 };
    },
    async deleteOne(filter) {
      for (const [k, doc] of map.entries()) {
        if (matches(doc, filter)) {
          map.delete(k);
          return { deletedCount: 1 };
        }
      }
      return { deletedCount: 0 };
    },
    async countDocuments(query = {}) {
      return Array.from(map.values()).filter((doc) => matches(doc, query)).length;
    }
  });

  return {
    collection: (name) => {
      if (!store[name]) store[name] = new Map();
      return wrap(store[name]);
    }
  };
}

function createTextCapableMockProvider({ configured = true, replyText = "Pointers start at opposite ends and eliminate half the search space each step." } = {}) {
  if (!configured) {
    return {
      providerName: "local",
      model: "local-v1",
      async analyze() {
        return { provider: "local", analysis: { correctnessStatus: "correct", mistakeDiagnosis: { hasMistake: false } } };
      }
    };
  }
  return {
    providerName: "gemini",
    model: "gemini-3.1-flash-lite",
    async analyze() {
      return { provider: "gemini", model: "gemini-3.1-flash-lite", analysis: { correctnessStatus: "correct", mistakeDiagnosis: { hasMistake: false } } };
    },
    async generateText({ systemPrompt, userPrompt }) {
      assert.ok(systemPrompt.includes("patient"), "Should use student-friendly system prompt");
      assert.ok(userPrompt.includes("Active Concept:"), "Should pass active concept context");
      return { text: replyText, provider: "gemini", model: "gemini-3.1-flash-lite" };
    }
  };
}

test("Catalog exposes 19 Java DSA topics cleanly without fabricated written notes and attaches approved videos only to mapped topics", () => {
  const list = listConceptCatalog();
  assert.equal(list.length, 19);
  const videoTopicIds = new Set(["binary-search", "hashmap", "linked-lists", "stack", "queue", "trees", "dfs-bfs", "heaps-priority-queues"]);
  for (const item of list) {
    assert.equal(item.hasNotes, false, `${item.id} should not ship fake notes`);
    assert.equal(item.contentStatus, "awaiting_notes");
    assert.equal(item.emptyNotesMessage, EMPTY_NOTES_MESSAGE);
    if (videoTopicIds.has(item.id)) {
      assert.equal(item.hasVideos, true, `${item.id} should include approved video metadata`);
      assert.ok(Array.isArray(item.videos) && item.videos.length >= 1);
      for (const vid of item.videos) {
        assert.match(vid.url, /^\/learning-videos\/.+\.mp4$/);
        assert.equal(vid.brandLabel, "DSAverse");
      }
    } else {
      assert.equal(item.hasVideos, false, `${item.id} without approved video should not attach unrelated videos`);
      assert.deepEqual(item.videos, []);
    }
    assert.ok(Array.isArray(item.practiceProblems) && item.practiceProblems.length >= 1);
  }
});

test("Anti-inflation: solving 1 problem never grants Proficient, Strong, or 100%", () => {
  const reviews = [
    {
      problemSlug: "two-sum",
      problemTitle: "Two Sum",
      createdAt: "2026-11-25T10:00:00Z",
      analysis: {
        correctnessStatus: "correct",
        concepts: ["Arrays & Hashing"],
        mistakeDiagnosis: { hasMistake: false }
      }
    }
  ];
  const executions = [{ problemSlug: "two-sum", status: "passed", createdAt: "2026-11-25T10:02:00Z" }];
  const mastery = calculateConceptMastery({ reviews, executions, submissions: [], now: new Date("2026-11-26T10:00:00Z") });
  const ah = mastery["arrays-hashing"];

  assert.equal(ah.solvedCount, 1);
  assert.ok(ah.score < 65, `1 solved problem must not reach Proficient/Strong (got ${ah.score})`);
  assert.notEqual(ah.level, MASTERY_LEVELS.STRONG);
  assert.notEqual(ah.level, MASTERY_LEVELS.PROFICIENT);
  assert.equal(ah.stages.practiced, true);
  assert.equal(ah.stages.understands, false);
  assert.equal(ah.stages.mastered, false);
});

test("Unclassified unknown problems do not artificially inflate arrays-hashing", () => {
  const concepts = detectConceptsForProblem({
    problemTitle: "Custom Unseen Logic Puzzle",
    problemSlug: "custom-unseen-logic-puzzle"
  });
  assert.ok(!concepts.includes("arrays-hashing"), "Unknown puzzle should not inflate arrays-hashing");
  assert.ok(concepts.includes("general-dsa"));
});

test("Mistake aggregation supports explanation/counterexample/suggestion fields and maps conceptId", () => {
  const result = aggregateRecurringMistakes({
    reviews: [
      {
        problemSlug: "binary-search",
        problemTitle: "Binary Search",
        createdAt: "2026-11-20T10:00:00Z",
        analysis: {
          concepts: ["Binary Search"],
          mistakeDiagnosis: {
            hasMistake: true,
            title: "Off-by-one boundary",
            explanation: "Loop exits early when left === right.",
            counterexample: "nums=[5], target=5",
            suggestion: "Use while (left <= right)."
          }
        }
      }
    ]
  });

  assert.equal(result.allMistakes.length, 1);
  assert.equal(result.allMistakes[0].conceptId, "binary-search");
  assert.equal(result.allMistakes[0].counterExample, "nums=[5], target=5");
  assert.equal(result.allMistakes[0].suggestedFix, "Use while (left <= right).");
});

test("Service aggregates leetcodeSubmissions + conceptActivity and exposes primaryRecommendation", async () => {
  const db = createTestDb();
  const service = createAiCodeMentorService({ db, provider: createTextCapableMockProvider() });

  await db.collection("leetcodeSubmissions").insertOne({
    _id: "lc-1",
    memberId: "student-1",
    titleSlug: "binary-search",
    title: "Binary Search",
    statusDisplay: "Accepted",
    activityDate: "2026-11-24"
  });

  const profile = await service.getLearningProfile({ id: "student-1" });
  assert.equal(profile.overview.totalProblemsAttempted, 1);
  assert.equal(profile.overview.totalProblemsSolved, 1);
  assert.equal(profile.overview.hasEnoughData, true);
  assert.equal(profile.conceptMastery["binary-search"].solvedCount, 1);
  assert.ok(profile.primaryRecommendation && profile.primaryRecommendation.conceptId);
});

test("getConceptDetail renders empty notes honestly and renders author notes/videos when provided", async () => {
  const db = createTestDb();
  const baseService = createAiCodeMentorService({ db, provider: createTextCapableMockProvider() });
  const detailEmpty = await baseService.getConceptDetail({ id: "u1" }, "two-pointers");

  assert.equal(detailEmpty.concept.id, "two-pointers");
  assert.equal(detailEmpty.content.hasNotes, false);
  assert.equal(detailEmpty.content.emptyNotesMessage, EMPTY_NOTES_MESSAGE);
  assert.deepEqual(detailEmpty.content.notes, []);

  // Custom author-supplied curriculum override (e.g. Java notes & worked examples added later)
  const authoredService = createAiCodeMentorService({
    db,
    provider: createTextCapableMockProvider(),
    conceptCatalog: {
      "two-pointers": {
        notes: [{ heading: "Core Invariant", body: "Move pointers inward monotonically.", codeSnippet: "int l = 0, r = n - 1;", language: "java" }],
        examples: [{ title: "Pair Sum in Sorted Array", summary: "Shrink left or right.", input: "[1,2,4,6], target=6", output: "[1,2]" }]
      }
    }
  });

  const detailAuthored = await authoredService.getConceptDetail({ id: "u1" }, "two-pointers");
  assert.equal(detailAuthored.content.hasNotes, true);
  assert.equal(detailAuthored.content.notes.length, 1);
  assert.equal(detailAuthored.content.examples.length, 1);
  assert.equal(detailAuthored.content.hasVideos, false);
  assert.deepEqual(detailAuthored.content.videos, []);
});

test("Ask AI routes respond honestly when unconfigured and work with live provider + enforce user isolation", async () => {
  const db = createTestDb();

  // Case A: Local/unconfigured AI
  const unconfiguredService = createAiCodeMentorService({
    db,
    provider: createTextCapableMockProvider({ configured: false })
  });
  const unconfApp = express();
  unconfApp.use(express.json());
  unconfApp.use("/api/ai-code-mentor", createAiCodeMentorRouter({
    memberOnly: (req, _res, next) => { req.member = { id: "alice" }; next(); },
    serviceFor: () => unconfiguredService,
    reviewRateLimit: (_req, _res, next) => next()
  }));

  const resUnconf = await callRoute(
    unconfApp,
    "POST",
    "/api/ai-code-mentor/learning/ask-ai",
    { conceptId: "two-pointers", question: "Why does this algorithm work?" }
  );

  assert.equal(resUnconf.status, 200);
  assert.equal(resUnconf.body.configured, false);
  assert.equal(resUnconf.body.answer, null);
  assert.ok(resUnconf.body.message.includes("unavailable"));

  // Case B: Configured live provider + cross-user isolation on concept progress
  const liveService = createAiCodeMentorService({
    db,
    provider: createTextCapableMockProvider({ configured: true })
  });
  await db.collection("aiCodeReviews").insertOne({
    userId: "alice",
    problemSlug: "is-subsequence",
    problemTitle: "Is Subsequence",
    createdAt: new Date("2026-11-25T12:00:00Z"),
    analysis: { correctnessStatus: "correct", concepts: ["Two Pointers"], mistakeDiagnosis: { hasMistake: false } }
  });

  let activeUser = { id: "alice" };
  const liveApp = express();
  liveApp.use(express.json());
  liveApp.use("/api/ai-code-mentor", createAiCodeMentorRouter({
    memberOnly: (req, _res, next) => { req.member = activeUser; next(); },
    serviceFor: () => liveService,
    reviewRateLimit: (_req, _res, next) => next()
  }));

  const resAsk = await callRoute(
    liveApp,
    "POST",
    "/api/ai-code-mentor/learning/ask-ai",
    { conceptId: "two-pointers", question: "Why does this algorithm work?" }
  );
  assert.equal(resAsk.status, 200);
  assert.equal(resAsk.body.configured, true);
  assert.ok(resAsk.body.answer.includes("opposite ends"));

  const aliceDetail = await callRoute(liveApp, "GET", "/api/ai-code-mentor/learning/concepts/two-pointers");
  assert.equal(aliceDetail.status, 200);
  assert.equal(aliceDetail.body.progress.solvedCount, 1);

  activeUser = { id: "bob" };
  const bobDetail = await callRoute(liveApp, "GET", "/api/ai-code-mentor/learning/concepts/two-pointers");
  assert.equal(bobDetail.status, 200);
  assert.equal(bobDetail.body.progress.solvedCount, 0);
  assert.equal(bobDetail.body.progress.attemptsCount, 0);
});

test("Daily IST submission metrics separate raw attempts vs unique solved & never show 0% pass when LeetCode Accepted exists", async () => {
  const db = createTestDb();
  const fixedNow = new Date("2026-11-26T10:00:00Z"); // 2026-11-26 15:30 IST
  const service = createAiCodeMentorService({
    db,
    provider: createTextCapableMockProvider(),
    now: () => fixedNow
  });

  // 2 raw attempts today on two-sum (1 failed + 1 accepted), 1 accepted yesterday
  await db.collection("leetcodeSubmissions").insertOne({
    _id: "s1",
    memberId: "u-ist",
    titleSlug: "two-sum",
    title: "Two Sum",
    statusDisplay: "Wrong Answer",
    activityDate: "2026-11-26",
    submittedAt: Math.floor(new Date("2026-11-26T04:00:00Z").getTime() / 1000)
  });
  await db.collection("leetcodeSubmissions").insertOne({
    _id: "s2",
    memberId: "u-ist",
    titleSlug: "two-sum",
    title: "Two Sum",
    statusDisplay: "Accepted",
    activityDate: "2026-11-26",
    submittedAt: Math.floor(new Date("2026-11-26T04:05:00Z").getTime() / 1000)
  });
  await db.collection("leetcodeSubmissions").insertOne({
    _id: "s3",
    memberId: "u-ist",
    titleSlug: "valid-parentheses",
    title: "Valid Parentheses",
    statusDisplay: "Accepted",
    activityDate: "2026-11-25",
    submittedAt: Math.floor(new Date("2026-11-25T10:00:00Z").getTime() / 1000)
  });

  const profile = await service.getLearningProfile({ id: "u-ist" });
  assert.equal(profile.dailyMetrics.todayActivityDate, "2026-11-26");
  assert.equal(profile.dailyMetrics.uniqueAttemptedToday, 1);
  assert.equal(profile.dailyMetrics.uniqueAcceptedToday, 1);
  assert.equal(profile.dailyMetrics.totalSubmissionAttempts, 3);
  assert.equal(profile.dailyMetrics.acceptedSubmissionAttempts, 2);
  assert.equal(profile.dailyMetrics.uniqueProblemsAttempted, 2);
  assert.equal(profile.dailyMetrics.uniqueProblemsSolved, 2);
  assert.equal(profile.dailyMetrics.submissionAcceptanceRate.percentage, 67);
  assert.equal(profile.dailyMetrics.hasExecutions, false);
  assert.equal(profile.dailyMetrics.executionPassRate, null);
});

test("Mock tests grade server-side, update Learning Coach topic accuracy, persist notes progress, and enforce user isolation", async () => {
  const db = createTestDb();
  const service = createAiCodeMentorService({ db, provider: createTextCapableMockProvider() });

  let activeUser = { id: "student-a" };
  const app = express();
  app.use(express.json());
  app.use("/api/ai-code-mentor", createAiCodeMentorRouter({
    memberOnly: (req, _res, next) => { req.member = activeUser; next(); },
    serviceFor: () => service,
    reviewRateLimit: (_req, _res, next) => next()
  }));

  // 1. Save notes progress for student-a on linked-lists
  const npRes = await callRoute(
    app,
    "POST",
    "/api/ai-code-mentor/learning/concepts/linked-lists/notes-progress",
    { sectionKey: "java_notes", completed: true }
  );
  assert.equal(npRes.status, 200);
  assert.ok(npRes.body.sectionsCompleted.includes("java_notes"));

  // 2. Start Mock Test on hashmap (does not leak correctOptionId)
  const startRes = await callRoute(
    app,
    "POST",
    "/api/ai-code-mentor/learning/mock-tests",
    { topicIds: ["hashmap"], difficulty: "all", questionCount: 5, timeLimitMinutes: 15 }
  );
  assert.equal(startRes.status, 201);
  assert.ok(startRes.body.testId);
  assert.ok(Array.isArray(startRes.body.questions) && startRes.body.questions.length >= 1);
  for (const q of startRes.body.questions) {
    assert.equal(q.correctOptionId, undefined, "Client mock payload must not expose answer key");
  }

  // 3. Student B cannot submit Student A's mock test
  activeUser = { id: "student-b" };
  const hijackRes = await callRoute(
    app,
    "POST",
    `/api/ai-code-mentor/learning/mock-tests/${encodeURIComponent(startRes.body.testId)}/submit`,
    { answers: {} }
  );
  assert.equal(hijackRes.status, 404);

  // 4. Student A submits mock test -> server grades & updates Learning Coach profile
  activeUser = { id: "student-a" };
  const answers = {};
  startRes.body.questions.forEach((q, idx) => {
    answers[q.id] = q.options[idx === 0 ? 0 : 1]?.id;
  });
  const submitRes = await callRoute(
    app,
    "POST",
    `/api/ai-code-mentor/learning/mock-tests/${encodeURIComponent(startRes.body.testId)}/submit`,
    { answers }
  );
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.body.status, "completed");
  assert.equal(submitRes.body.totalQuestions, startRes.body.questions.length);
  assert.equal(submitRes.body.profile.mockTestStats.totalTestsTaken, 1);

  const hashTopic = submitRes.body.profile.curriculumTopics.find(t => t.id === "hashmap");
  assert.equal(hashTopic.mockTestsTaken, 1);

  // 5. Completing revision on a topic never auto-marks it Mastered
  const revRes = await callRoute(
    app,
    "POST",
    "/api/ai-code-mentor/learning/revision/complete",
    { conceptId: "hashmap", outcome: "completed" }
  );
  assert.equal(revRes.status, 200);
  const afterRevProfile = await callRoute(app, "GET", "/api/ai-code-mentor/learning/profile");
  const hashAfter = afterRevProfile.body.curriculumTopics.find(t => t.id === "hashmap");
  assert.notEqual(hashAfter.level, "Mastered");
});

test("All 12 approved dsavideos files exist on disk and match catalog & visualizer references", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const { APPROVED_VIDEO_LIBRARY } = require("../learning-content-catalog");
  const root = path.resolve(__dirname, "..");
  const videos = Object.values(APPROVED_VIDEO_LIBRARY);
  assert.equal(videos.length, 12);
  for (const vid of videos) {
    const absPath = path.join(root, "dsavideos", vid.filename);
    assert.ok(fs.existsSync(absPath), `Approved video must exist on disk: ${vid.filename}`);
    assert.ok(fs.statSync(absPath).size > 10000, `Video must be non-empty: ${vid.filename}`);
  }
});
