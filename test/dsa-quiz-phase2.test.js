"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");

const { INITIAL_QUIZ_QUESTIONS } = require("../games/quiz/seed-questions");
const { QUIZ_TOPICS, QUIZ_TYPES, QUIZ_DIFFICULTIES, validateQuestionInput } = require("../games/quiz/question-validation");
const { createQuestionBankService } = require("../games/quiz/question-bank");
const { createQuizService } = require("../games/quiz/quiz-service");
const { createQuizRouter } = require("../quiz-routes");

function createFakeDb(seed = {}) {
  const cols = new Map();
  const getPath = (obj, key) => key.split(".").reduce((cur, p) => (cur == null ? undefined : cur[p]), obj);
  const matches = (doc, filter = {}) => {
    for (const [k, v] of Object.entries(filter)) {
      const actual = k.includes(".") ? getPath(doc, k) : doc[k];
      if (v && typeof v === "object" && "$gte" in v) {
        if (!(Number(actual) >= Number(v.$gte))) return false;
      } else if (actual !== v) {
        return false;
      }
    }
    return true;
  };
  const makeCol = (initial = []) => {
    const docs = initial.map(d => ({ ...d }));
    return {
      find(filter = {}) {
        const list = docs.filter(d => matches(d, filter)).map(d => structuredClone(d));
        return { toArray: async () => list };
      },
      async findOne(filter = {}) {
        const found = docs.find(d => matches(d, filter));
        return found ? structuredClone(found) : null;
      },
      async insertOne(doc) {
        docs.push(structuredClone(doc));
        return { insertedId: doc._id };
      },
      async updateOne(filter, update, opts = {}) {
        let idx = docs.findIndex(d => matches(d, filter));
        let upsertedId = null;
        if (idx === -1) {
          if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0, upsertedId: null };
          upsertedId = filter._id;
          docs.push({ _id: filter._id, ...(update.$setOnInsert || {}) });
          idx = docs.length - 1;
        }
        const target = docs[idx];
        if (update.$set) {
          for (const [k, val] of Object.entries(update.$set)) {
            if (k.includes(".")) {
              const parts = k.split(".");
              let cur = target;
              for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]] = cur[parts[i]] || {};
              cur[parts[parts.length - 1]] = val;
            } else {
              target[k] = val;
            }
          }
        }
        if (update.$inc) {
          for (const [k, val] of Object.entries(update.$inc)) {
            const parts = k.split(".");
            let cur = target;
            for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]] = cur[parts[i]] || {};
            cur[parts[parts.length - 1]] = (cur[parts[parts.length - 1]] || 0) + val;
          }
        }
        return { matchedCount: upsertedId ? 0 : 1, modifiedCount: 1, upsertedCount: upsertedId ? 1 : 0, upsertedId };
      },
      async findOneAndUpdate(filter, update) {
        const matched = await this.findOne(filter);
        if (!matched) return null;
        await this.updateOne({ _id: matched._id }, update);
        return this.findOne({ _id: matched._id });
      }
    };
  };
  for (const [name, list] of Object.entries(seed)) cols.set(name, makeCol(list));
  return {
    collection(name) {
      if (!cols.has(name)) cols.set(name, makeCol([]));
      return cols.get(name);
    }
  };
}

async function requestJson(server, method, urlPath, body = null, headers = {}) {
  const port = server.address().port;
  const res = await fetch(`http://127.0.0.1:${port}${urlPath}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json };
}

test("Initial 60-question DSA Quiz bank is valid, publishable, and covers all 12 topics, 3 difficulties, and 6 types", () => {
  assert.equal(INITIAL_QUIZ_QUESTIONS.length, 60);
  const topicsSeen = new Set();
  const typesSeen = new Set();
  const diffsSeen = new Set();

  for (const q of INITIAL_QUIZ_QUESTIONS) {
    const check = validateQuestionInput(q, { requirePublishable: true });
    assert.equal(check.ok, true, `${q.seedKey} failed validation: ${check.errors.join(", ")}`);
    topicsSeen.add(q.topic);
    typesSeen.add(q.type);
    diffsSeen.add(q.difficulty);
  }
  for (const t of QUIZ_TOPICS) assert.ok(topicsSeen.has(t), `Missing topic: ${t}`);
  for (const ty of QUIZ_TYPES) assert.ok(typesSeen.has(ty), `Missing type: ${ty}`);
  for (const d of QUIZ_DIFFICULTIES) assert.ok(diffsSeen.has(d), `Missing difficulty: ${d}`);
});

test("DSA Quiz Day Mode UI assets, CSS palette, and index.html wiring are configured", () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const quizCss = fs.readFileSync(path.join(__dirname, "..", "games", "quiz", "quiz.css"), "utf8");
  const quizUi = fs.readFileSync(path.join(__dirname, "..", "games", "quiz", "quiz-ui.js"), "utf8");

  assert.match(indexHtml, /\/games\/quiz\/quiz\.css/);
  assert.match(indexHtml, /\/games\/quiz\/quiz-ui\.js/);
  assert.match(indexHtml, /\/games\/quiz\/question-manager\.js/);

  for (const hex of ["#FFF8EC", "#36291D", "#E87932", "#FFC247", "#E8F5E9", "#FCE9E5", "#E8DCCE"]) {
    assert.ok(quizCss.includes(hex), `Expected Day Mode color ${hex} in quiz.css`);
  }
  assert.match(quizUi, /Challenge Your Mind\. Master DSA\./);
  assert.match(quizUi, /sessionStorage/);
});

test("Admin Question Manager: CRUD, versioning, publish validation, JSON/CSV import/export, and member 403 enforcement", async () => {
  const db = createFakeDb();
  const bank = createQuestionBankService({ db });
  const quizService = createQuizService({ db, questionBank: bank });

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.headers["x-role"] || "member";
    req.member = { id: "member-1", name: "Member" };
    req.session = role === "admin" ? { role: "admin", adminEmail: "admin@dsaverse.local" } : { role: "member" };
    next();
  });
  app.use("/api/games/quiz", createQuizRouter({
    memberOnly: (req, res, next) => req.member ? next() : res.status(401).json({ error: "Auth required" }),
    adminOnly: (req, res, next) => req.session?.role === "admin" ? next() : res.status(403).json({ error: "Admin required" }),
    getDb: () => db,
    quizServiceFor: () => quizService,
    questionBankFor: () => bank
  }));

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  try {
    // Member blocked from admin routes
    const memberStats = await requestJson(server, "GET", "/api/games/quiz/admin/stats", null, { "x-role": "member" });
    assert.equal(memberStats.status, 403);
    const memberCreate = await requestJson(server, "POST", "/api/games/quiz/admin/questions", { statement: "Test" }, { "x-role": "member" });
    assert.equal(memberCreate.status, 403);

    // Admin stats reflect 60 seeded published questions
    const adminStats = await requestJson(server, "GET", "/api/games/quiz/admin/stats", null, { "x-role": "admin" });
    assert.equal(adminStats.status, 200);
    assert.equal(adminStats.body.counts.published, 60);

    // Reject publishing invalid question (duplicate options & short explanation)
    const badPub = await requestJson(server, "POST", "/api/games/quiz/admin/questions", {
      type: "time_complexity",
      topic: "Arrays",
      difficulty: "Easy",
      statement: "What is the complexity of scanning an array?",
      options: ["O(n)", "O(n)", "O(1)", "O(log n)"],
      correctIndex: 0,
      explanation: "Short",
      status: "published"
    }, { "x-role": "admin" });
    assert.equal(badPub.status, 400);

    // Create draft, edit (increments version), publish, unpublish, archive
    const created = await requestJson(server, "POST", "/api/games/quiz/admin/questions", {
      type: "time_complexity",
      topic: "Arrays",
      difficulty: "Easy",
      statement: "What is the time complexity of finding the minimum in an unsorted array of n elements?",
      options: ["O(n)", "O(1)", "O(log n)", "O(n^2)"],
      correctIndex: 0,
      explanation: "Every element must be inspected at least once, taking O(n) time.",
      status: "draft"
    }, { "x-role": "admin" });
    assert.equal(created.status, 201);
    const qId = created.body.question._id;

    const updated = await requestJson(server, "PATCH", `/api/games/quiz/admin/questions/${qId}`, {
      statement: "What is the worst-case time complexity of finding the minimum in an unsorted array of n elements?"
    }, { "x-role": "admin" });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.question.version, 2);

    const pub = await requestJson(server, "POST", `/api/games/quiz/admin/questions/${qId}/status`, { status: "published" }, { "x-role": "admin" });
    assert.equal(pub.status, 200);
    assert.equal(pub.body.question.status, "published");

    const arch = await requestJson(server, "POST", `/api/games/quiz/admin/questions/${qId}/status`, { status: "archived" }, { "x-role": "admin" });
    assert.equal(arch.status, 200);
    assert.equal(arch.body.question.status, "archived");

    // JSON import preview + commit (never auto-publishes; stays draft/review)
    const importPayload = JSON.stringify([
      {
        type: "algorithm_selection",
        topic: "Graphs",
        difficulty: "Medium",
        statement: "Which algorithm finds connected components in an undirected graph?",
        options: ["DFS or BFS", "Binary Search", "Counting Sort", "Kadane's"],
        correctIndex: 0,
        explanation: "DFS or BFS traverses every reachable vertex in each component."
      },
      {
        type: "algorithm_selection",
        topic: "Graphs",
        difficulty: "Medium",
        statement: "Invalid row"
      }
    ]);
    const prev = await requestJson(server, "POST", "/api/games/quiz/admin/import/preview", { format: "json", content: importPayload }, { "x-role": "admin" });
    assert.equal(prev.status, 200);
    assert.equal(prev.body.readyCount, 1);
    assert.equal(prev.body.errorCount, 1);

    const comm = await requestJson(server, "POST", "/api/games/quiz/admin/import/commit", { format: "json", content: importPayload, targetStatus: "published" }, { "x-role": "admin" });
    assert.equal(comm.status, 201);
    assert.equal(comm.body.importedCount, 1);
    assert.equal(comm.body.statusAssigned, "draft"); // forced to draft, never auto-published

    // Export CSV
    const csvExp = await requestJson(server, "GET", "/api/games/quiz/admin/export?format=csv", null, { "x-role": "admin" });
    assert.equal(csvExp.status, 200);
    assert.match(String(csvExp.body), /statement,codeSnippet/);
  } finally {
    server.closeAllConnections();
    await new Promise(r => server.close(r));
  }
});

test("DSA Quiz gameplay: availability guard, answer-key hiding, timer timeout, duplicate block, IDOR, immutable snapshot, and wallet", async () => {
  const prevFee = process.env.DSA_QUIZ_ENTRY_FEE;
  process.env.DSA_QUIZ_ENTRY_FEE = "15";
  try {
    let currentTime = new Date("2026-12-05T10:00:00.000Z");
    const db = createFakeDb({
      characterVerseProfiles: [
        { _id: "member-q1", wallet: { coins: 100 }, appearance: { selectedCharacterId: "superman", equippedCharacterId: "superman" } },
        { _id: "member-q2", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }
      ]
    });
    const bank = createQuestionBankService({ db, now: () => currentTime });
    const quizService = createQuizService({ db, questionBank: bank, now: () => currentTime });

    // 1. Insufficient topic-specific published questions blocks start & charges 0 coins
    await assert.rejects(
      () => quizService.startAttempt({ userId: "member-q1", userName: "Q1", difficulty: "Easy", mode: "topic", topic: "Arrays" }),
      err => err.status === 409 && err.code === "INSUFFICIENT_QUESTIONS"
    );
    const profAfterBlocked = await db.collection("characterVerseProfiles").findOne({ _id: "member-q1" });
    assert.equal(profAfterBlocked.wallet.coins, 100);

    // 2. Start Mixed Medium quiz (20 Medium questions exist in seed) -> charges 15 coins
    const attempt = await quizService.startAttempt({
      userId: "member-q1",
      userName: "Q1",
      difficulty: "Medium",
      mode: "mixed",
      idempotencyKey: "quiz-run-001"
    });
    assert.equal(attempt.status, "active");
    assert.equal(attempt.totalQuestions, 10);
    assert.equal(attempt.player.appearance.equippedCharacterId, "superman");
    assert.equal(attempt.currentQuestion.correctIndex, undefined);
    assert.equal(attempt.currentQuestion.explanation, undefined);

    const profAfterStart = await db.collection("characterVerseProfiles").findOne({ _id: "member-q1" });
    assert.equal(profAfterStart.wallet.coins, 85);

    // 3. IDOR protection: member-q2 cannot read member-q1's attempt
    await assert.rejects(
      () => quizService.getAttempt({ attemptId: attempt.id, userId: "member-q2" }),
      err => err.status === 403
    );

    // 4. Editing a published question mid-quiz does NOT alter the attempt's immutable snapshot
    const q0Id = attempt.currentQuestion.questionId;
    const origStmt = attempt.currentQuestion.statement;
    await bank.updateQuestion({ questionId: q0Id, input: { statement: "Modified question statement after quiz started!" }, adminEmail: "admin" });
    const refreshedMid = await quizService.getAttempt({ attemptId: attempt.id, userId: "member-q1" });
    assert.equal(refreshedMid.currentQuestion.statement, origStmt);

    // 5. Look up stored correctIndex directly from DB to test exact scoring (answer first 8 correctly, let Q9 timeout, answer Q10 wrong)
    const rawAttempt = await db.collection("dsaQuizAttempts").findOne({ _id: attempt.id });
    let state = attempt;
    for (let i = 0; i < 8; i++) {
      const correctIdx = rawAttempt.questions[i].correctIndex;
      state = await quizService.submitAnswer({ attemptId: attempt.id, userId: "member-q1", questionIndex: i, selectedIndex: correctIdx });
      assert.equal(state.status, "active");
      assert.equal(state.review, undefined);
      assert.equal(state.currentQuestion.correctIndex, undefined);
    }

    // Duplicate/stale submission on Q0 returns 409
    await assert.rejects(
      () => quizService.submitAnswer({ attemptId: attempt.id, userId: "member-q1", questionIndex: 0, selectedIndex: 0 }),
      err => err.status === 409
    );

    // Advance clock 31s -> Q9 expires as unanswered via lazy timeout on getAttempt
    currentTime = new Date(currentTime.getTime() + 31000);
    state = await quizService.getAttempt({ attemptId: attempt.id, userId: "member-q1" });
    assert.equal(state.currentQuestionIndex, 9);
    assert.equal(state.answersSummary[8].timedOut, true);
    assert.equal(state.answersSummary[8].selectedIndex, null);

    // Answer Q10 incorrectly
    const q9Wrong = (rawAttempt.questions[9].correctIndex + 1) % 4;
    const finalRes = await quizService.submitAnswer({ attemptId: attempt.id, userId: "member-q1", questionIndex: 9, selectedIndex: q9Wrong });
    assert.equal(finalRes.status, "completed");
    assert.equal(finalRes.score, 80);
    assert.equal(finalRes.accuracy, 80);
    assert.equal(finalRes.correctCount, 8);
    assert.equal(finalRes.incorrectCount, 1);
    assert.equal(finalRes.unansweredCount, 1);
    assert.equal(finalRes.review.length, 10);
    assert.equal(finalRes.review[8].status, "unanswered");
    assert.equal(finalRes.review[9].status, "incorrect");
    assert.ok(finalRes.review[0].explanation.length > 0);
  } finally {
    if (prevFee === undefined) delete process.env.DSA_QUIZ_ENTRY_FEE;
    else process.env.DSA_QUIZ_ENTRY_FEE = prevFee;
  }
});
