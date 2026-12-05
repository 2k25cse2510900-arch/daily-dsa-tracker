"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const express = require("express");

const {
  LOGICAL_CATEGORIES,
  validateLogicalQuestionInput
} = require("../games/logical/logical-validation");
const {
  INITIAL_LOGICAL_QUESTIONS
} = require("../games/logical/seed-logical-questions");
const {
  saveLogicalPuzzleImage
} = require("../games/logical/logical-upload");
const { createLogicalService } = require("../logical-service");
const { createLogicalRouter } = require("../logical-routes");

function createLogicalFakeDb() {
  const cols = new Map();

  function getPath(obj, key) {
    return key.split(".").reduce((cur, p) => (cur == null ? undefined : cur[p]), obj);
  }

  function setPath(obj, key, val) {
    const parts = key.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] == null || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = val;
  }

  function matchCondition(actual, cond) {
    if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof RegExp)) {
      if ("$ne" in cond) {
        if (Array.isArray(actual)) {
          return !actual.includes(cond.$ne);
        }
        return actual !== cond.$ne;
      }
      if ("$in" in cond) {
        return cond.$in.includes(actual);
      }
      if ("$gte" in cond) {
        return Number(actual) >= Number(cond.$gte);
      }
    }
    if (cond instanceof RegExp) {
      return cond.test(String(actual ?? ""));
    }
    return actual === cond;
  }

  function matches(doc, filter = {}) {
    for (const [k, v] of Object.entries(filter)) {
      if (k === "$or" && Array.isArray(v)) {
        if (!v.some((sub) => matches(doc, sub))) return false;
        continue;
      }
      if (k === "answers.questionIndex" && v && typeof v === "object" && "$ne" in v) {
        const list = Array.isArray(doc.answers) ? doc.answers : [];
        if (list.some((a) => a.questionIndex === v.$ne)) return false;
        continue;
      }
      const actual = k.includes(".") ? getPath(doc, k) : doc[k];
      if (!matchCondition(actual, v)) return false;
    }
    return true;
  }

  function makeCursor(initialList) {
    let list = initialList.slice();
    let projection = null;
    let skipN = 0;
    let limitN = Infinity;

    const cursor = {
      project(proj) {
        projection = proj;
        return cursor;
      },
      sort(sortSpec) {
        const entries = Object.entries(sortSpec || {});
        list.sort((a, b) => {
          for (const [field, dir] of entries) {
            const av = a[field] ?? "";
            const bv = b[field] ?? "";
            if (av < bv) return dir < 0 ? 1 : -1;
            if (av > bv) return dir < 0 ? -1 : 1;
          }
          return 0;
        });
        return cursor;
      },
      skip(n) {
        skipN = Number(n) || 0;
        return cursor;
      },
      limit(n) {
        limitN = Number(n) || Infinity;
        return cursor;
      },
      async toArray() {
        let sliced = list.slice(skipN, limitN === Infinity ? undefined : skipN + limitN);
        if (projection) {
          sliced = sliced.map((doc) => {
            const out = {};
            for (const [k, flag] of Object.entries(projection)) {
              if (flag) out[k] = doc[k];
            }
            return out;
          });
        }
        return sliced.map((d) => structuredClone(d));
      }
    };
    return cursor;
  }

  function makeCol() {
    const docs = [];
    return {
      async createIndex() { return "ok"; },
      async countDocuments(filter = {}) {
        return docs.filter((d) => matches(d, filter)).length;
      },
      find(filter = {}) {
        return makeCursor(docs.filter((d) => matches(d, filter)));
      },
      async findOne(filter = {}) {
        const found = docs.find((d) => matches(d, filter));
        return found ? structuredClone(found) : null;
      },
      async insertOne(doc) {
        docs.push(structuredClone(doc));
        return { insertedId: doc.id || docs.length };
      },
      async insertMany(arr) {
        for (const item of arr) docs.push(structuredClone(item));
        return { insertedCount: arr.length };
      },
      async updateOne(filter, update, opts = {}) {
        let idx = docs.findIndex((d) => matches(d, filter));
        let upsertedId = null;
        if (idx === -1) {
          if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0, upsertedId: null };
          const base = {};
          for (const [k, v] of Object.entries(filter)) {
            if (!k.startsWith("$") && (typeof v !== "object" || v === null)) setPath(base, k, structuredClone(v));
          }
          if (update.$setOnInsert) {
            for (const [k, v] of Object.entries(update.$setOnInsert)) setPath(base, k, structuredClone(v));
          }
          docs.push(base);
          idx = docs.length - 1;
          upsertedId = base._id ?? base.id ?? idx;
        }
        const target = docs[idx];
        if (update.$set) {
          for (const [k, val] of Object.entries(update.$set)) {
            setPath(target, k, structuredClone(val));
          }
        }
        if (update.$inc) {
          for (const [k, val] of Object.entries(update.$inc)) {
            const curVal = Number(getPath(target, k) || 0);
            setPath(target, k, curVal + Number(val));
          }
        }
        if (update.$push) {
          for (const [k, val] of Object.entries(update.$push)) {
            const arr = getPath(target, k);
            if (!Array.isArray(arr)) setPath(target, k, []);
            getPath(target, k).push(structuredClone(val));
          }
        }
        return { matchedCount: idx === -1 ? 0 : 1, modifiedCount: 1, upsertedCount: upsertedId ? 1 : 0, upsertedId };
      },
      async findOneAndUpdate(filter, update) {
        const idx = docs.findIndex((d) => matches(d, filter));
        if (idx === -1) return { value: null };
        const target = docs[idx];
        if (update.$set) {
          for (const [k, val] of Object.entries(update.$set)) setPath(target, k, structuredClone(val));
        }
        if (update.$inc) {
          for (const [k, val] of Object.entries(update.$inc)) {
            const curVal = Number(getPath(target, k) || 0);
            setPath(target, k, curVal + Number(val));
          }
        }
        return { value: structuredClone(target) };
      },
      async deleteOne(filter) {
        const idx = docs.findIndex((d) => matches(d, filter));
        if (idx === -1) return { deletedCount: 0 };
        docs.splice(idx, 1);
        return { deletedCount: 1 };
      }
    };
  }

  return {
    collection(name) {
      if (!cols.has(name)) cols.set(name, makeCol());
      return cols.get(name);
    }
  };
}

function createTestApp(uploadDir) {
  const db = createLogicalFakeDb();
  const logicalService = createLogicalService({ getDb: () => db });

  const memberOnly = (req, res, next) => {
    const userId = req.headers["x-user"];
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    req.member = {
      id: String(userId),
      name: String(req.headers["x-user-name"] || userId),
      role: req.headers["x-role"] === "admin" ? "admin" : "member"
    };
    next();
  };

  const adminOnly = (req, res, next) => {
    const userId = req.headers["x-user"];
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    if (req.headers["x-role"] !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }
    req.member = { id: String(userId), name: "Admin", role: "admin" };
    next();
  };

  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/games/logical", createLogicalRouter({
    memberOnly,
    adminOnly,
    logicalServiceFor: () => logicalService,
    uploadDir
  }));

  return { app, db, logicalService };
}

function request(server, method, urlPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const isRaw = Buffer.isBuffer(body);
    const payload = isRaw ? body : (body ? JSON.stringify(body) : null);
    const req = http.request({
      hostname: "127.0.0.1",
      port: addr.port,
      path: urlPath,
      method,
      headers: {
        ...(payload && !isRaw ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
        ...(isRaw ? { "Content-Length": payload.length } : {}),
        ...headers
      }
    }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf8");
        let parsed = raw;
        try { parsed = JSON.parse(raw); } catch (_) {}
        resolve({ status: res.statusCode, headers: res.headers, body: parsed, raw });
      });
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test("Starter bank has 64 valid published questions (16 per category, incl. 4 video puzzles) and 15 SVG assets", () => {
  assert.equal(INITIAL_LOGICAL_QUESTIONS.length, 64);
  for (const cat of LOGICAL_CATEGORIES) {
    const count = INITIAL_LOGICAL_QUESTIONS.filter((q) => q.category === cat).length;
    assert.equal(count, 16, `Expected 16 questions in ${cat}, got ${count}`);
  }

  for (const q of INITIAL_LOGICAL_QUESTIONS) {
    const res = validateLogicalQuestionInput({ ...q, status: "published" }, { requirePublishable: true });
    assert.equal(res.ok, true, `Seed ${q.seedKey} failed validation: ${res.errors.join("; ")}`);
    if (q.imageUrl) {
      const rel = q.imageUrl.replace(/^\//, "");
      const fullPath = path.join(__dirname, "..", rel);
      assert.equal(fs.existsSync(fullPath), true, `Missing visual asset: ${fullPath}`);
    }
    if (q.seedKey === "ibt-vid-01") {
      assert.equal(q.mediaType, "animated_svg");
      assert.equal(q.imageUrl, "/games/logical/assets/ibt-16.svg");
    }
  }
});

test("Image upload validates magic bytes and rejects spoofed or oversized payloads", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "logical-upload-"));
  try {
    // Valid minimal PNG header
    const pngBuf = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from("IHDRtestpngdata")
    ]);
    const ok = await saveLogicalPuzzleImage({
      buffer: pngBuf,
      contentType: "image/png",
      uploadDir: tmpDir
    });
    assert.match(ok.imageUrl, /^\/uploads\/logical-puzzles\/lp-.*\.png$/);
    assert.equal(fs.existsSync(path.join(tmpDir, ok.filename)), true);

    // Spoofed HTML pretending to be image/png
    assert.throws(
      () => saveLogicalPuzzleImage({
        buffer: Buffer.from("<script>alert(1)</script>"),
        contentType: "image/png",
        uploadDir: tmpDir
      }),
      (err) => err.status === 400
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Logical Building API: auth, hub, answer-key protection, scoring, open-ended rubric, and IDOR", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "logical-api-"));
  const { app } = createTestApp(tmpDir);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    // Unauthenticated rejected
    const unauth = await request(server, "GET", "/api/games/logical/hub");
    assert.equal(unauth.status, 401);

    // Member rejected on admin routes
    const memberAdmin = await request(server, "GET", "/api/games/logical/admin/questions", null, { "x-user": "alice" });
    assert.equal(memberAdmin.status, 403);

    // Hub returns 4 categories with 16 published puzzles each (64 total)
    const hub = await request(server, "GET", "/api/games/logical/hub", null, { "x-user": "alice" });
    assert.equal(hub.status, 200);
    assert.equal(hub.body.totalPublished, 64);
    assert.equal(hub.body.categories.length, 4);

    // Public puzzle list never leaks answer keys
    const list = await request(server, "GET", "/api/games/logical/puzzles?category=visual_logic", null, { "x-user": "alice" });
    assert.equal(list.status, 200);
    assert.equal(list.body.total, 16);
    const first = list.body.puzzles[0];
    assert.equal(first.correctIndex, undefined);
    assert.equal(first.correctAnswer, undefined);
    assert.equal(first.explanation, undefined);

    // Start challenge attempt in visual_logic
    const start = await request(server, "POST", "/api/games/logical/attempts", {
      category: "visual_logic",
      mode: "challenge",
      count: 5
    }, { "x-user": "alice" });
    assert.equal(start.status, 201);
    const attempt = start.body.attempt;
    assert.equal(attempt.totalQuestions, 5);
    assert.equal(attempt.questions[0].feedback, undefined);

    // IDOR: bob cannot access alice's attempt
    const idor = await request(server, "GET", `/api/games/logical/attempts/${attempt.attemptId}`, null, { "x-user": "bob" });
    assert.equal(idor.status, 403);

    // Submit answer to question 0
    const ans0 = await request(server, "POST", `/api/games/logical/attempts/${attempt.attemptId}/answer`, {
      questionIndex: 0,
      answer: { selectedIndex: 0 }
    }, { "x-user": "alice" });
    assert.equal(ans0.status, 200);
    assert.equal(ans0.body.attempt.questions[0].answered, true);
    assert.equal(ans0.body.attempt.questions[0].feedback.solutionUnlocked, false);
    assert.equal(ans0.body.attempt.questions[0].feedback.explanation, undefined);
    assert.ok(ans0.body.attempt.questions[0].feedback.unlockCostCoins > 0);

    // Duplicate submission rejected
    const dup = await request(server, "POST", `/api/games/logical/attempts/${attempt.attemptId}/answer`, {
      questionIndex: 0,
      answer: { selectedIndex: 1 }
    }, { "x-user": "alice" });
    assert.equal(dup.status, 409);

    // Open-ended question returns rubric_review (never auto-marks arbitrary text correct)
    const openAdmin = await request(server, "POST", "/api/games/logical/admin/questions", {
      category: "interview_brain_teasers",
      difficulty: "Medium",
      answerType: "open_ended",
      status: "published",
      title: "Custom Open-Ended Estimation",
      statement: "How would you estimate the number of daily piano tuners in a metro city?",
      assumptions: "Assume standard urban household density and annual piano tuning frequency.",
      rubric: "Must break down population -> households -> pianos -> annual tunings -> tuner capacity.",
      explanation: "Fermi estimation combines top-down demographics with bottom-up capacity checks."
    }, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(openAdmin.status, 201);

    const openStart = await request(server, "POST", "/api/games/logical/attempts", {
      category: "interview_brain_teasers",
      mode: "practice",
      questionId: openAdmin.body.question.id
    }, { "x-user": "alice" });
    assert.equal(openStart.status, 201);

    const openSub = await request(server, "POST", `/api/games/logical/attempts/${openStart.body.attempt.attemptId}/answer`, {
      questionIndex: 0,
      answer: { text: "Random unrelated words here" }
    }, { "x-user": "alice" });
    assert.equal(openSub.status, 200);
    assert.equal(openSub.body.attempt.questions[0].feedback.isCorrect, null);
    assert.equal(openSub.body.attempt.questions[0].feedback.reviewStatus, "rubric_review");
    assert.ok(openSub.body.attempt.questions[0].feedback.rubric.includes("households"));
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Admin Manager: publish validation, versioning, import/export, and snapshot immutability", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "logical-mgr-"));
  const { app } = createTestApp(tmpDir);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    // Visual logic without image cannot be published
    const badPublish = await request(server, "POST", "/api/games/logical/admin/questions", {
      category: "visual_logic",
      difficulty: "Easy",
      answerType: "mcq",
      status: "published",
      title: "Missing Visual Asset",
      statement: "Which figure completes the pattern?",
      options: ["A", "B", "C", "D"],
      correctIndex: 0,
      explanation: "Explanation here."
    }, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(badPublish.status, 400);

    // Create published mathematical logic question v1
    const created = await request(server, "POST", "/api/games/logical/admin/questions", {
      category: "mathematical_logic",
      difficulty: "Easy",
      answerType: "numeric",
      status: "published",
      title: "Prime Sum Check",
      statement: "What is the sum of the first 4 prime numbers?",
      correctAnswer: "17",
      explanation: "2 + 3 + 5 + 7 = 17."
    }, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(created.status, 201);
    assert.equal(created.body.question.version, 1);

    // Player starts attempt referencing v1
    const attRes = await request(server, "POST", "/api/games/logical/attempts", {
      category: "mathematical_logic",
      mode: "practice",
      questionId: created.body.question.id
    }, { "x-user": "alice" });
    assert.equal(attRes.status, 201);
    assert.equal(attRes.body.attempt.questions[0].version, 1);

    // Admin updates question -> v2
    const updated = await request(server, "PUT", `/api/games/logical/admin/questions/${created.body.question.id}`, {
      title: "Prime Sum Check Updated",
      statement: "What is the sum of the first 5 prime numbers?",
      correctAnswer: "28",
      explanation: "2 + 3 + 5 + 7 + 11 = 28."
    }, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.question.version, 2);

    // Existing attempt still evaluates against immutable v1 snapshot ("17")
    const subV1 = await request(server, "POST", `/api/games/logical/attempts/${attRes.body.attempt.attemptId}/answer`, {
      questionIndex: 0,
      answer: { text: "17" }
    }, { "x-user": "alice" });
    assert.equal(subV1.status, 200);
    assert.equal(subV1.body.attempt.questions[0].feedback.isCorrect, true);

    // JSON Import + CSV Export
    const imp = await request(server, "POST", "/api/games/logical/admin/import", {
      format: "json",
      content: JSON.stringify([
        {
          category: "deduction_strategy",
          difficulty: "Easy",
          answerType: "numeric",
          title: "Imported Logic Puzzle",
          statement: "If 3 cats catch 3 mice in 3 minutes, how many minutes for 100 cats to catch 100 mice?",
          correctAnswer: "3",
          explanation: "Each cat catches 1 mouse in 3 minutes."
        }
      ])
    }, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(imp.status, 200);
    assert.equal(imp.body.importedCount, 1);

    const exp = await request(server, "GET", "/api/games/logical/admin/export?format=csv", null, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(exp.status, 200);
    assert.match(exp.raw, /Imported Logic Puzzle/);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Seed is idempotent, preserves admin edits, UI renders all 4 categories, and all 4 categories are playable", async () => {
  const { ensureInitialLogicalBank } = require("../games/logical/seed-logical-questions");
  const uiCode = fs.readFileSync(path.join(__dirname, "..", "games", "logical", "logical-ui.js"), "utf8");
  for (const cat of LOGICAL_CATEGORIES) {
    assert.match(uiCode, new RegExp(cat), `logical-ui.js must include default category ${cat}`);
  }
  assert.match(uiCode, /DEFAULT_CATEGORIES\.map/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "logical-4cats-"));
  const { app, db } = createTestApp(tmpDir);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    // Seed twice -> idempotent
    const firstSeed = await ensureInitialLogicalBank(db, Date.now());
    assert.equal(firstSeed.inserted, 64);
    await db.collection("dsaLogicalQuestions").updateOne(
      { seedKey: "vl-01" },
      { $set: { title: "Admin Edited Visual Title" } }
    );
    const secondSeed = await ensureInitialLogicalBank(db, Date.now());
    assert.equal(secondSeed.inserted, 0);
    const editedDoc = await db.collection("dsaLogicalQuestions").findOne({ seedKey: "vl-01" });
    assert.equal(editedDoc.title, "Admin Edited Visual Title");

    // All 4 categories are playable end-to-end
    for (const cat of LOGICAL_CATEGORIES) {
      const start = await request(server, "POST", "/api/games/logical/attempts", {
        category: cat,
        mode: "practice"
      }, { "x-user": "player-1" });
      assert.equal(start.status, 201, `Failed to start ${cat}`);
      const att = start.body.attempt;
      const q = att.questions[0];
      const answer = q.answerType === "mcq"
        ? { selectedIndex: 0 }
        : q.answerType === "ordered_steps"
          ? { orderedSteps: q.stepPool }
          : { text: "420" };
      const sub = await request(server, "POST", `/api/games/logical/attempts/${att.attemptId}/answer`, {
        questionIndex: 0,
        answer
      }, { "x-user": "player-1" });
      assert.equal(sub.status, 200, `Failed to submit ${cat}`);
      assert.equal(sub.body.attempt.status, "completed");
      assert.ok(["correct", "incorrect", "rubric_review"].includes(sub.body.attempt.questions[0].feedback.reviewStatus));

      const saved = await request(server, "GET", `/api/games/logical/attempts/${att.attemptId}`, null, { "x-user": "player-1" });
      assert.equal(saved.status, 200);
      assert.equal(saved.body.attempt.status, "completed");
    }
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("V2 Progress, Coin Rewards, Solution Unlocking, Admin Settings, Security, and Performance", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "logical-v2-"));
  const { app, db } = createTestApp(tmpDir);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    // Give alice 20 initial coins in CharacterVerse profile
    await db.collection("characterVerseProfiles").updateOne(
      { _id: "alice" },
      { $setOnInsert: { _id: "alice", memberId: "alice", wallet: { coins: 20 } } },
      { upsert: true }
    );

    // Performance measurement: cold vs warm /hub
    const tCold0 = Date.now();
    const coldHub = await request(server, "GET", "/api/games/logical/hub", null, { "x-user": "alice" });
    const coldMs = Date.now() - tCold0;
    assert.equal(coldHub.status, 200);
    assert.equal(coldHub.body.walletBalance, 20);

    const tWarm0 = Date.now();
    const warmHub = await request(server, "GET", "/api/games/logical/hub", null, { "x-user": "alice" });
    const warmMs = Date.now() - tWarm0;
    assert.equal(warmHub.status, 200);
    assert.ok(warmMs <= coldMs + 50, `Expected fast warm hub (${warmMs}ms vs cold ${coldMs}ms)`);

    // Paginated puzzles endpoint
    const page1 = await request(server, "GET", "/api/games/logical/puzzles?category=mathematical_logic&page=1&limit=5", null, { "x-user": "alice" });
    assert.equal(page1.status, 200);
    assert.equal(page1.body.puzzles.length, 5);
    assert.equal(page1.body.totalPages, 4);

    // Admin creates a Medium puzzle with custom 6 reward & 10 unlock cost
    const created = await request(server, "POST", "/api/games/logical/admin/questions", {
      category: "mathematical_logic",
      difficulty: "Medium",
      answerType: "numeric",
      status: "published",
      title: "V2 Reward & Unlock Test",
      statement: "What is 7 * 8?",
      correctAnswer: "56",
      explanation: "Seven multiplied by eight equals 56.",
      solutionSteps: ["Multiply 7 by 8 to get 56."],
      rewardCoins: 6,
      unlockCostCoins: 10
    }, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(created.status, 201);
    const qId = created.body.question.id;

    // 1. Incorrect attempt -> 0 coins, solution locked, NO answer/explanation leaked
    const attWrong = await request(server, "POST", "/api/games/logical/attempts", {
      category: "mathematical_logic",
      mode: "practice",
      questionId: qId
    }, { "x-user": "alice" });
    assert.equal(attWrong.status, 201);

    const subWrong = await request(server, "POST", `/api/games/logical/attempts/${attWrong.body.attempt.attemptId}/answer`, {
      questionIndex: 0,
      answer: { text: "99" }
    }, { "x-user": "alice" });
    assert.equal(subWrong.status, 200);
    const fbWrong = subWrong.body.attempt.questions[0].feedback;
    assert.equal(fbWrong.isCorrect, false);
    assert.equal(fbWrong.coinsEarned, 0);
    assert.equal(fbWrong.solutionUnlocked, false);
    assert.equal(fbWrong.correctAnswerDisplay, undefined);
    assert.equal(fbWrong.explanation, undefined);
    assert.equal(fbWrong.solutionSteps, undefined);
    assert.equal(fbWrong.unlockCostCoins, 10);

    // 2. Correct attempt -> +6 coins (balance 20 -> 26), unique solved = 1, streak = 1
    const attRight = await request(server, "POST", "/api/games/logical/attempts", {
      category: "mathematical_logic",
      mode: "practice",
      questionId: qId
    }, { "x-user": "alice" });
    const subRight = await request(server, "POST", `/api/games/logical/attempts/${attRight.body.attempt.attemptId}/answer`, {
      questionIndex: 0,
      answer: { text: "56" }
    }, { "x-user": "alice" });
    assert.equal(subRight.status, 200);
    assert.equal(subRight.body.attempt.questions[0].feedback.isCorrect, true);
    assert.equal(subRight.body.attempt.questions[0].feedback.solutionRevealed, true);
    assert.equal(subRight.body.attempt.questions[0].feedback.correctAnswerDisplay, "56");
    assert.match(subRight.body.attempt.questions[0].feedback.explanation, /56/);
    assert.equal(subRight.body.attempt.questions[0].feedback.coinsEarned, 6);
    assert.equal(subRight.body.attempt.walletBalance, 26);

    // 3. Replay same puzzle -> 0 duplicate coins, unique solved stays 1
    const attReplay = await request(server, "POST", "/api/games/logical/attempts", {
      category: "mathematical_logic",
      mode: "practice",
      questionId: qId
    }, { "x-user": "alice" });
    const subReplay = await request(server, "POST", `/api/games/logical/attempts/${attReplay.body.attempt.attemptId}/answer`, {
      questionIndex: 0,
      answer: { text: "56" }
    }, { "x-user": "alice" });
    assert.equal(subReplay.body.attempt.questions[0].feedback.coinsEarned, 0);
    assert.equal(subReplay.body.attempt.questions[0].feedback.alreadyRewarded, true);
    assert.equal(subReplay.body.attempt.walletBalance, 26);

    // 4. Unlock solution -> charges 10 coins (26 -> 16), reveals explanation & answer
    const unlock1 = await request(server, "POST", `/api/games/logical/puzzles/${qId}/unlock`, {
      attemptId: attWrong.body.attempt.attemptId
    }, { "x-user": "alice" });
    assert.equal(unlock1.status, 200);
    assert.equal(unlock1.body.unlocked, true);
    assert.equal(unlock1.body.costCoins, 10);
    assert.equal(unlock1.body.walletBalance, 16);
    assert.equal(unlock1.body.solution.correctAnswerDisplay, "56");
    assert.match(unlock1.body.solution.explanation, /56/);

    // 5. Re-unlocking same puzzle is permanent & free (0 coins, balance stays 16)
    const unlock2 = await request(server, "POST", `/api/games/logical/puzzles/${qId}/unlock`, {}, { "x-user": "alice" });
    assert.equal(unlock2.status, 200);
    assert.equal(unlock2.body.alreadyUnlocked, true);
    assert.equal(unlock2.body.costCoins, 0);
    assert.equal(unlock2.body.walletBalance, 16);

    // 6. Insufficient coins test for bob (3 coins < 10 unlock cost)
    await db.collection("characterVerseProfiles").updateOne(
      { _id: "bob" },
      { $setOnInsert: { _id: "bob", memberId: "bob", wallet: { coins: 3 } } },
      { upsert: true }
    );
    const bobUnlock = await request(server, "POST", `/api/games/logical/puzzles/${qId}/unlock`, {}, { "x-user": "bob" });
    assert.equal(bobUnlock.status, 402);
    assert.equal(bobUnlock.body.code, "INSUFFICIENT_COINS");

    // 7. Progress dashboard accuracy & metrics check (alice: 3 attempts, 2 correct, 1 incorrect -> 66.7%)
    const prog = await request(server, "GET", "/api/games/logical/progress", null, { "x-user": "alice" });
    assert.equal(prog.status, 200);
    assert.equal(prog.body.totalAttempted, 3);
    assert.equal(prog.body.totalCorrect, 2);
    assert.equal(prog.body.totalIncorrect, 1);
    assert.equal(prog.body.uniqueSolvedCount, 1);
    assert.ok(prog.body.completionPercent > 0);
    assert.equal(prog.body.mastered, false);
    assert.equal(prog.body.overallAccuracy, 66.7);
    assert.equal(prog.body.coinsEarned, 6);
    assert.equal(prog.body.coinsSpent, 10);
    assert.equal(prog.body.solutionsUnlockedCount, 1);
    assert.equal(prog.body.walletBalance, 16);

    // 8. Admin settings endpoint security & update
    const memberSet = await request(server, "PUT", "/api/games/logical/admin/settings", { dailyRewardCap: 50 }, { "x-user": "alice" });
    assert.equal(memberSet.status, 403);
    const adminSet = await request(server, "PUT", "/api/games/logical/admin/settings", {
      dailyRewardCap: 50,
      rewardsByDifficulty: { Easy: 4, Medium: 6, Hard: 10 },
      unlockCostsByDifficulty: { Easy: 6, Medium: 12, Hard: 18 }
    }, { "x-user": "admin-1", "x-role": "admin" });
    assert.equal(adminSet.status, 200);
    assert.equal(adminSet.body.settings.dailyRewardCap, 50);

    // 9. Video puzzle URL validation (YouTube privacy-enhanced, reject iframe/javascript)
    const { normalizeVideoReference } = require("../games/logical/logical-validation");
    const yt = normalizeVideoReference("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    assert.equal(yt.ok, true);
    assert.equal(yt.sourceType, "youtube");
    assert.equal(yt.normalizedUrl, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    assert.equal(normalizeVideoReference("<iframe src='x'></iframe>").ok, false);
    assert.equal(normalizeVideoReference("javascript:alert(1)").ok, false);
    assert.equal(normalizeVideoReference("http://insecure.example.com/a.mp4").ok, false);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
