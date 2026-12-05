"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");

const { createBattleService } = require("../games/battle/battle-service");
const { createGamesRouter } = require("../games-routes");
const { scoreBattleSubmission } = require("../games/battle/scoring");
const { chargeBattleEntryFee, refundBattleEntryFee } = require("../games/shared/wallet-adapter");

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
      async findOne(filter = {}) {
        return docs.find(d => matches(d, filter)) || null;
      },
      async insertOne(doc) {
        docs.push({ ...doc });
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

function requestJson(server, method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body !== null ? JSON.stringify(body) : null;
    const req = http.request({
      hostname: "127.0.0.1",
      port: addr.port,
      path: reqPath,
      method,
      headers: {
        ...(payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
        ...headers
      }
    }, res => {
      let raw = "";
      res.on("data", c => { raw += c; });
      res.on("end", () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(raw || "{}") }); }
        catch { resolve({ status: res.statusCode, body: raw }); }
      });
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test("DSA Games sidebar, Hub UI, and Battle Left(AI)/Right(User) positioning are wired", () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const scriptJs = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const battleUiJs = fs.readFileSync(path.join(__dirname, "..", "games", "battle", "battle-ui.js"), "utf8");

  assert.equal(indexHtml.includes('data-target="games"'), true);
  assert.equal(indexHtml.includes("DSA Games"), true);
  assert.equal(indexHtml.includes('id="gamesPage"'), true);
  assert.equal(scriptJs.includes('games: { title: "DSA Games", id: "gamesPage" }'), true);

  // server.js must mount static /games BEFORE the /games/*path SPA shell fallback
  const serverJs = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  const staticGamesIdx = serverJs.indexOf('app.use("/games", express.static(');
  const spaGamesIdx = serverJs.indexOf('app.get(["/games", "/games/*path"]');
  assert.ok(staticGamesIdx > 0 && spaGamesIdx > staticGamesIdx, "Static /games middleware must precede /games SPA fallback");

  // Left = AI (Player B), Right = User (Player A)
  const leftIdx = battleUiJs.indexOf('id="dsaBattleLeftSide"');
  const rightIdx = battleUiJs.indexOf('id="dsaBattleRightSide"');
  assert.ok(leftIdx > 0 && rightIdx > leftIdx);
  assert.equal(battleUiJs.includes("dsaBattleAiLockedPanel"), true);
});

test("DSA Battle: hidden AI code rule, 3-round flow, duplicate submit block, timeout, and IDOR protection", async () => {
  const db = createFakeDb({
    characterVerseProfiles: [
      {
        _id: "member-a",
        wallet: { coins: 200 },
        appearance: { selectedCharacterId: "superman", equippedCharacterId: "superman", outfitId: "default" },
        inventory: { characters: ["rogue-hooded", "superman"], outfits: ["default"], vehicles: [], upgrades: [] }
      }
    ]
  });

  let currentTime = new Date("2026-12-04T00:00:00Z");
  const battleService = createBattleService({
    db,
    now: () => currentTime,
    evaluateRunner: async ({ sourceCode, cases }) => ({
      passedCount: sourceCode.includes("WRONG") ? 0 : cases.length,
      totalCount: cases.length,
      avgRuntimeMs: 40,
      results: cases.map((c, i) => ({
        index: i + 1,
        passed: !sourceCode.includes("WRONG"),
        status: sourceCode.includes("WRONG") ? "wrong_answer" : "passed",
        actualOutput: sourceCode.includes("WRONG") ? "bad" : c.expectedOutput,
        expectedOutput: c.expectedOutput
      }))
    })
  });

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const uid = req.headers["x-user"] || "member-a";
    req.member = { id: uid, name: uid === "member-a" ? "Krish" : "Other" };
    next();
  });
  app.use("/api/games", createGamesRouter({
    memberOnly: (_req, _res, next) => next(),
    getDb: () => db,
    battleServiceFor: () => battleService
  }));

  const server = await new Promise(resolve => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    // 1. Hub loads user's equipped CharacterVerse character & 3 game cards
    const hub = await requestJson(server, "GET", "/api/games/hub", null, { "x-user": "member-a" });
    assert.equal(hub.status, 200);
    assert.equal(hub.body.coins, 200);
    assert.equal(hub.body.character.equippedCharacterId, "superman");
    assert.equal(hub.body.games.length, 4);
    assert.equal(hub.body.games[0].status, "playable");
    assert.equal(hub.body.games[1].status, "playable");
    assert.equal(hub.body.games[2].status, "playable");
    assert.equal(hub.body.games[2].id, "memory-sharpening");
    assert.equal(hub.body.games[3].status, "playable");
    assert.equal(hub.body.games[3].id, "logical-building");

    // 2. Start 3-round match
    const start = await requestJson(server, "POST", "/api/games/battle/matches", {
      difficulty: "Hard",
      language: "python3",
      idempotencyKey: "match-test-001"
    }, { "x-user": "member-a" });
    assert.equal(start.status, 201);
    const match = start.body.match;
    assert.equal(match.rounds.length, 3);
    assert.equal(match.playerA.appearance.equippedCharacterId, "superman");

    // CRITICAL HIDDEN-CODE RULE: AI submission & hidden cases must NOT exist in payload before reveal
    assert.equal(match.rounds[0].aiSubmission, null);
    assert.equal(match.rounds[0].problem.hiddenCases, undefined);
    assert.equal(match.rounds[0].problem.referenceSolutions, undefined);

    // 3. Another user cannot access member-a's match (403)
    const idor = await requestJson(server, "GET", `/api/games/battle/matches/${match.id}`, null, { "x-user": "member-b" });
    assert.equal(idor.status, 403);

    // 4. Sample run works while active
    const runRes = await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/run`, {
      language: "python3",
      sourceCode: "print('[0,1]')"
    }, { "x-user": "member-a" });
    assert.equal(runRes.status, 200);
    assert.equal(runRes.body.passedCount, 2);

    // 5. Timeout before endsAt is rejected (409)
    const earlyTimeout = await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/timeout`, {
      language: "python3",
      sourceCode: "print('[0,1]')"
    }, { "x-user": "member-a" });
    assert.equal(earlyTimeout.status, 409);

    // 6. Submit Round 1 -> reveals AI code & scores
    const sub1 = await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/submit`, {
      language: "python3",
      sourceCode: "def solve(nums, t):\n    seen = {}\n    return []"
    }, { "x-user": "member-a" });
    assert.equal(sub1.status, 200);
    assert.equal(sub1.body.match.rounds[0].status, "revealed");
    assert.ok(sub1.body.match.rounds[0].aiSubmission.code.length > 10);

    // Duplicate submit rejected (409)
    const dupSub = await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/submit`, {
      language: "python3",
      sourceCode: "print(1)"
    }, { "x-user": "member-a" });
    assert.equal(dupSub.status, 409);

    // 7. Advance to Round 2 and finalize via timeout after 5 minutes
    const next2 = await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/next`, {}, { "x-user": "member-a" });
    assert.equal(next2.status, 200);
    assert.equal(next2.body.match.currentRoundIndex, 1);

    currentTime = new Date(currentTime.getTime() + 6 * 60 * 1000);
    const timeout2 = await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/timeout`, {
      language: "python3",
      sourceCode: "WRONG"
    }, { "x-user": "member-a" });
    assert.equal(timeout2.status, 200);
    assert.equal(timeout2.body.match.rounds[1].status, "revealed");
    assert.equal(timeout2.body.match.rounds[1].userSubmission.score.totalPoints, 0);

    // 8. Advance to Round 3 & submit -> match completes
    await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/next`, {}, { "x-user": "member-a" });
    const sub3 = await requestJson(server, "POST", `/api/games/battle/matches/${match.id}/submit`, {
      language: "python3",
      sourceCode: "def solve(nums, t): return 0"
    }, { "x-user": "member-a" });
    assert.equal(sub3.status, 200);
    assert.equal(sub3.body.match.status, "completed");
    assert.ok(["user", "ai", "draw"].includes(sub3.body.match.matchWinner));
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test("DSA Battle scoring: correctness outweighs speed, wrong code gets 0", () => {
  const problem = { expectedComplexity: { time: "O(n)", space: "O(n)" } };
  const wrongFast = scoreBattleSubmission({ problem, passedCount: 0, totalCount: 5, sourceCode: "print(0)", elapsedMs: 1000, roundDurationMs: 300000 });
  const rightSlow = scoreBattleSubmission({ problem, passedCount: 5, totalCount: 5, sourceCode: "seen = {}", elapsedMs: 250000, roundDurationMs: 300000 });
  assert.equal(wrongFast.totalPoints, 0);
  assert.ok(rightSlow.totalPoints > 80);
});

test("DSA Battle wallet adapter: atomic debit, insufficient balance rejection, idempotency, and refund", async () => {
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-w", wallet: { coins: 50 } }]
  });

  const failDebit = await chargeBattleEntryFee(db, { memberId: "member-w", matchId: "battle-1", fee: 100 });
  assert.equal(failDebit.ok, false);
  assert.equal(failDebit.error, "INSUFFICIENT_COINS");

  const okDebit = await chargeBattleEntryFee(db, { memberId: "member-w", matchId: "battle-2", fee: 30 });
  assert.equal(okDebit.ok, true);
  assert.equal(okDebit.balance, 20);

  // Idempotent replay does not double-charge
  const replay = await chargeBattleEntryFee(db, { memberId: "member-w", matchId: "battle-2", fee: 30 });
  assert.equal(replay.ok, true);
  assert.equal(replay.idempotentReplay, true);

  const refund = await refundBattleEntryFee(db, { memberId: "member-w", matchId: "battle-2", fee: 30 });
  assert.equal(refund.ok, true);
  assert.equal(refund.balance, 50);
});

test("DSA Battle fails closed with 503 on preflight and does not deduct coins when production execution sandbox is unavailable", async () => {
  const { createExecutionProvider } = require("../code-execution-engine");
  const prodProvider = createExecutionProvider({ NODE_ENV: "production" });
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-prod", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  const service = createBattleService({ db, executionProvider: prodProvider });
  await assert.rejects(
    () => service.createMatch({ userId: "member-prod", userName: "ProdUser", difficulty: "Easy", language: "python3" }),
    err => err.status === 503 && err.code === "EXECUTION_SANDBOX_UNAVAILABLE"
  );
  const profile = await db.collection("characterVerseProfiles").findOne({ _id: "member-prod" });
  assert.equal(profile.wallet.coins, 100);
});

test("GET /api/games/hub reports executionAvailable: false when Judge0 is unconfigured", async () => {
  const { createExecutionProvider } = require("../code-execution-engine");
  const prodProvider = createExecutionProvider({ NODE_ENV: "production" });
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-hub", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  const service = createBattleService({ db, executionProvider: prodProvider });
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.member = { id: "member-hub", name: "HubUser" };
    next();
  });
  app.use("/api/games", createGamesRouter({
    memberOnly: (_req, _res, next) => next(),
    getDb: () => db,
    battleServiceFor: () => service
  }));
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const port = server.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/games/hub`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.executionAvailable, false);
    assert.ok(body.executionReason);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test("DSA Battle lazy timeout finalizes expired active round on GET match and marks empty code as NOT_SUBMITTED", async () => {
  let currentTime = new Date("2026-12-03T12:00:00.000Z");
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-lazy", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  const service = createBattleService({
    db,
    now: () => currentTime,
    evaluateRunner: async ({ cases }) => ({
      passedCount: cases.length,
      totalCount: cases.length,
      avgRuntimeMs: 30,
      results: cases.map((c, i) => ({ index: i + 1, passed: true, status: "passed", actualOutput: c.expectedOutput, expectedOutput: c.expectedOutput }))
    })
  });
  const match = await service.createMatch({ userId: "member-lazy", userName: "LazyUser", difficulty: "Easy", language: "python3" });
  currentTime = new Date(currentTime.getTime() + 6 * 60 * 1000);
  const fetched = await service.getMatch({ matchId: match.id, userId: "member-lazy" });
  assert.equal(fetched.rounds[0].status, "revealed");
  assert.equal(fetched.rounds[0].userSubmission.submissionStatus, "NOT_SUBMITTED");
  assert.equal(fetched.rounds[0].userSubmission.score.totalPoints, 0);
  assert.ok(fetched.serverNow);
});

test("DSA Battle concurrent submit and timeout race produces a single finalization", async () => {
  let currentTime = new Date("2026-12-03T12:00:00.000Z");
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-race", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  const service = createBattleService({
    db,
    now: () => currentTime,
    evaluateRunner: async ({ cases }) => {
      await new Promise(r => setTimeout(r, 25));
      return {
        passedCount: cases.length,
        totalCount: cases.length,
        avgRuntimeMs: 30,
        results: cases.map((c, i) => ({ index: i + 1, passed: true, status: "passed", actualOutput: c.expectedOutput, expectedOutput: c.expectedOutput }))
      };
    }
  });
  const match = await service.createMatch({ userId: "member-race", userName: "RaceUser", difficulty: "Easy", language: "python3" });
  currentTime = new Date(currentTime.getTime() + 6 * 60 * 1000);
  const [r1, r2] = await Promise.all([
    service.submitRound({ matchId: match.id, userId: "member-race", language: "python3", sourceCode: "def solve(n, t): return [0,1]" }),
    service.finalizeTimeoutRound({ matchId: match.id, userId: "member-race", language: "python3", sourceCode: "" })
  ]);
  assert.equal(r1.rounds[0].status, "revealed");
  assert.equal(r2.rounds[0].status, "revealed");
  assert.equal(r1.rounds[0].winner, r2.rounds[0].winner);
  assert.equal(r1.rounds[0].userSubmission.submittedAt, r2.rounds[0].userSubmission.submittedAt);
});

test("DSA Battle timeout refunds entry fee and marks technical_unavailable when sandbox fails after expiry", async () => {
  const prevFee = process.env.DSA_BATTLE_ENTRY_FEE;
  process.env.DSA_BATTLE_ENTRY_FEE = "25";
  try {
    let currentTime = new Date("2026-12-03T12:00:00.000Z");
    const db = createFakeDb({
      characterVerseProfiles: [{ _id: "member-tech", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
    });
    const service = createBattleService({
      db,
      now: () => currentTime,
      evaluateRunner: async () => {
        const err = new Error("Remote code execution service is not configured for production.");
        err.status = 503;
        err.code = "EXECUTION_SANDBOX_UNAVAILABLE";
        throw err;
      }
    });
    const match = await service.createMatch({ userId: "member-tech", userName: "TechUser", difficulty: "Easy", language: "python3" });
    const afterEntry = await db.collection("characterVerseProfiles").findOne({ _id: "member-tech" });
    assert.equal(afterEntry.wallet.coins, 75);

    currentTime = new Date(currentTime.getTime() + 6 * 60 * 1000);
    const finalized = await service.finalizeTimeoutRound({ matchId: match.id, userId: "member-tech", language: "python3", sourceCode: "" });
    assert.equal(finalized.rounds[0].status, "revealed");
    assert.equal(finalized.rounds[0].evaluationStatus, "technical_unavailable");
    assert.equal(finalized.rounds[0].winner, "cancelled");

    const afterRefund = await db.collection("characterVerseProfiles").findOne({ _id: "member-tech" });
    assert.equal(afterRefund.wallet.coins, 100);
  } finally {
    if (prevFee === undefined) delete process.env.DSA_BATTLE_ENTRY_FEE;
    else process.env.DSA_BATTLE_ENTRY_FEE = prevFee;
  }
});

test("Judge0 readiness distinguishes configured credentials from invalid auth, unreachable endpoint, timeout, API errors, and blocks match/coin deduction", async () => {
  const { createExecutionProvider } = require("../code-execution-engine");
  const prevFetch = global.fetch;
  const prevFee = process.env.DSA_BATTLE_ENTRY_FEE;
  process.env.DSA_BATTLE_ENTRY_FEE = "25";

  try {
    const scenarios = [
      {
        name: "invalid credentials 401",
        mockFetch: async () => ({ ok: false, status: 401, text: async () => "Unauthorized" }),
        expectReason: /401/
      },
      {
        name: "API 500 error",
        mockFetch: async () => ({ ok: false, status: 500, text: async () => "Internal Error" }),
        expectReason: /500/
      },
      {
        name: "unreachable endpoint",
        mockFetch: async () => { throw new Error("ECONNREFUSED"); },
        expectReason: /unreachable/i
      },
      {
        name: "readiness timeout",
        mockFetch: async () => {
          const err = new Error("Timed out");
          err.name = "TimeoutError";
          throw err;
        },
        expectReason: /timed out/i
      }
    ];

    for (const sc of scenarios) {
      global.fetch = sc.mockFetch;
      const provider = createExecutionProvider({ NODE_ENV: "production", JUDGE0_API_KEY: "test-key", JUDGE0_API_URL: "https://judge0.example.com" });
      const db = createFakeDb({
        characterVerseProfiles: [{ _id: "member-j0", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
      });
      const service = createBattleService({ db, executionProvider: provider });
      const avail = await service.getExecutionAvailability({ force: true });
      assert.equal(avail.available, false, sc.name);
      assert.equal(avail.configured, true, sc.name);
      assert.equal(avail.ready, false, sc.name);
      assert.match(avail.reason, sc.expectReason, sc.name);

      await assert.rejects(
        () => service.createMatch({ userId: "member-j0", userName: "J0User", difficulty: "Easy", language: "python3" }),
        err => err.status === 503 && err.code === "EXECUTION_SANDBOX_UNAVAILABLE"
      );
      const profile = await db.collection("characterVerseProfiles").findOne({ _id: "member-j0" });
      assert.equal(profile.wallet.coins, 100, `${sc.name} should not deduct coins`);
    }

    // Unsupported language throws 400 UNSUPPORTED_LANGUAGE from default runner
    const unsupportedProvider = {
      name: "judge0",
      async checkReadiness() { return { configured: true, ready: true, provider: "judge0", reason: null }; },
      async execute() { return { status: "unsupported", stderr: "Language 'ruby' is not supported." }; }
    };
    const db2 = createFakeDb({
      characterVerseProfiles: [{ _id: "member-j0-lang", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
    });
    const service2 = createBattleService({ db: db2, executionProvider: unsupportedProvider });
    const m2 = await service2.createMatch({ userId: "member-j0-lang", userName: "LangUser", difficulty: "Easy", language: "python3" });
    await assert.rejects(
      () => service2.runSampleTests({ matchId: m2.id, userId: "member-j0-lang", language: "python3", sourceCode: "print(1)" }),
      err => err.status === 400 && err.code === "UNSUPPORTED_LANGUAGE"
    );
  } finally {
    global.fetch = prevFetch;
    if (prevFee === undefined) delete process.env.DSA_BATTLE_ENTRY_FEE;
    else process.env.DSA_BATTLE_ENTRY_FEE = prevFee;
  }
});

test("Multi-instance timer/submission race: submission accepted before deadline stays valid even if Judge0 finishes after deadline", async () => {
  let currentTime = new Date("2026-12-03T12:00:00.000Z");
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-multi", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  let releaseEval;
  const evalGate = new Promise(resolve => { releaseEval = resolve; });

  // Two separate service instances sharing only MongoDB (no shared in-memory roundFinalizeLocks)
  const instanceA = createBattleService({
    db,
    now: () => currentTime,
    evaluateRunner: async ({ cases }) => {
      await evalGate;
      return {
        passedCount: cases.length,
        totalCount: cases.length,
        avgRuntimeMs: 25,
        results: cases.map((c, i) => ({ index: i + 1, passed: true, status: "passed", actualOutput: c.expectedOutput, expectedOutput: c.expectedOutput }))
      };
    }
  });
  const instanceB = createBattleService({
    db,
    now: () => currentTime,
    evaluateRunner: async ({ cases }) => ({
      passedCount: 0,
      totalCount: cases.length,
      avgRuntimeMs: 0,
      results: []
    })
  });

  const match = await instanceA.createMatch({ userId: "member-multi", userName: "MultiUser", difficulty: "Easy", language: "python3" });

  // Submit 1s before 5-minute deadline on Instance A
  currentTime = new Date(currentTime.getTime() + 5 * 60 * 1000 - 1000);
  const submitPromise = instanceA.submitRound({ matchId: match.id, userId: "member-multi", language: "python3", sourceCode: "def solve(n, t): return [0,1]" });

  // Advance clock past deadline while Judge0 is still running; Instance B polls getMatch & tries timeout
  await new Promise(r => setTimeout(r, 15));
  currentTime = new Date(currentTime.getTime() + 3000);
  const pollDuringEval = await instanceB.getMatch({ matchId: match.id, userId: "member-multi" });
  assert.equal(pollDuringEval.rounds[0].status, "active");

  // Judge0 finishes after deadline; Instance A's accepted submission wins cleanly
  releaseEval();
  const submitted = await submitPromise;
  assert.equal(submitted.rounds[0].status, "revealed");
  assert.equal(submitted.rounds[0].userSubmission.submissionStatus, "SUBMITTED");
  assert.ok(submitted.rounds[0].userSubmission.score.totalPoints > 0);
});

test("Sample tests run only visible examples without finalizing, exposing hidden tests, or awarding points", async () => {
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-sample", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  const seenCaseCounts = [];
  const service = createBattleService({
    db,
    evaluateRunner: async ({ cases }) => {
      seenCaseCounts.push(cases.length);
      return {
        passedCount: cases.length,
        totalCount: cases.length,
        avgRuntimeMs: 20,
        results: cases.map((c, i) => ({ index: i + 1, passed: true, status: "passed", actualOutput: c.expectedOutput, expectedOutput: c.expectedOutput }))
      };
    }
  });
  const match = await service.createMatch({ userId: "member-sample", userName: "SampleUser", difficulty: "Easy", language: "python3" });
  const sampleCount = match.rounds[0].problem.sampleCases.length;

  const sampleRes = await service.runSampleTests({ matchId: match.id, userId: "member-sample", language: "python3", sourceCode: "print(1)" });
  assert.equal(sampleRes.totalCount, sampleCount);
  assert.equal(seenCaseCounts[0], sampleCount);

  const afterSample = await service.getMatch({ matchId: match.id, userId: "member-sample" });
  assert.equal(afterSample.rounds[0].status, "active");
  assert.equal(afterSample.rounds[0].userSubmission, null);
  assert.equal(afterSample.rounds[0].aiSubmission, null);
  assert.equal(afterSample.userTotalScore, 0);

  const subRes = await service.submitRound({ matchId: match.id, userId: "member-sample", language: "python3", sourceCode: "print(1)" });
  assert.ok(seenCaseCounts[1] > sampleCount);
  assert.equal(subRes.rounds[0].status, "revealed");
  assert.ok(subRes.rounds[0].userSubmission.score.totalPoints > 0);
});

test("AI progress uses honest presentation-only status indicators", () => {
  const { getAiProgressSnapshot } = require("../games/battle/ai-opponent");
  const start = new Date("2026-12-03T12:00:00.000Z");
  const early = getAiProgressSnapshot({ difficulty: "Medium", startedAt: start, now: new Date(start.getTime() + 5000) });
  const mid = getAiProgressSnapshot({ difficulty: "Medium", startedAt: start, now: new Date(start.getTime() + 30000) });
  const done = getAiProgressSnapshot({ difficulty: "Medium", startedAt: start, now: new Date(start.getTime() + 120000) });
  assert.equal(early.simulated, true);
  assert.equal(early.status, "Simulated Opponent Active");
  assert.equal(mid.status, "Preparing Solution (Locked)");
  assert.equal(done.status, "Solution Locked Until Reveal");
});

test("Technical failure on active submit preserves round without fabricated score, and concurrent refunds never double-refund", async () => {
  const prevFee = process.env.DSA_BATTLE_ENTRY_FEE;
  process.env.DSA_BATTLE_ENTRY_FEE = "25";
  try {
    let shouldFail = true;
    const db = createFakeDb({
      characterVerseProfiles: [{ _id: "member-fail-active", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
    });
    const service = createBattleService({
      db,
      evaluateRunner: async ({ cases }) => {
        if (shouldFail) {
          const err = new Error("Judge0 temporary 503");
          err.status = 503;
          err.code = "EXECUTION_SANDBOX_UNAVAILABLE";
          throw err;
        }
        return {
          passedCount: cases.length,
          totalCount: cases.length,
          avgRuntimeMs: 25,
          results: cases.map((c, i) => ({ index: i + 1, passed: true, status: "passed", actualOutput: c.expectedOutput, expectedOutput: c.expectedOutput }))
        };
      }
    });

    const match = await service.createMatch({ userId: "member-fail-active", userName: "RecoverUser", difficulty: "Easy", language: "python3" });
    await assert.rejects(
      () => service.submitRound({ matchId: match.id, userId: "member-fail-active", language: "python3", sourceCode: "print(1)" }),
      err => err.status === 503
    );

    const stillActive = await service.getMatch({ matchId: match.id, userId: "member-fail-active" });
    assert.equal(stillActive.rounds[0].status, "active");
    assert.equal(stillActive.rounds[0].userSubmission, null);
    assert.equal(stillActive.userTotalScore, 0);

    // Retry succeeds once Judge0 recovers
    shouldFail = false;
    const recovered = await service.submitRound({ matchId: match.id, userId: "member-fail-active", language: "python3", sourceCode: "print(1)" });
    assert.equal(recovered.rounds[0].status, "revealed");
    assert.ok(recovered.rounds[0].userSubmission.score.totalPoints > 0);

    // Concurrent refunds on same matchId never double-refund
    await Promise.all([
      refundBattleEntryFee(db, { memberId: "member-fail-active", matchId: "battle-concurrent-refund", fee: 25 }),
      refundBattleEntryFee(db, { memberId: "member-fail-active", matchId: "battle-concurrent-refund", fee: 25 })
    ]);
    const prof = await db.collection("characterVerseProfiles").findOne({ _id: "member-fail-active" });
    assert.equal(prof.wallet.coins, 100); // 100 - 25 entry + 25 single refund = 100
  } finally {
    if (prevFee === undefined) delete process.env.DSA_BATTLE_ENTRY_FEE;
    else process.env.DSA_BATTLE_ENTRY_FEE = prevFee;
  }
});

test("Accepted submission durability: persists code/language/ID before evaluation, recovers after refresh, and never turns into NOT_SUBMITTED after deadline", async () => {
  let currentTime = new Date("2026-12-03T12:00:00.000Z");
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-dur", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  let shouldFail = true;
  const service = createBattleService({
    db,
    now: () => currentTime,
    evaluateRunner: async ({ cases }) => {
      if (shouldFail) {
        const err = new Error("Judge0 transient failure");
        err.status = 503;
        throw err;
      }
      return {
        passedCount: cases.length,
        totalCount: cases.length,
        avgRuntimeMs: 30,
        results: cases.map((c, i) => ({ index: i + 1, passed: true, status: "passed", actualOutput: c.expectedOutput, expectedOutput: c.expectedOutput }))
      };
    }
  });

  const match = await service.createMatch({ userId: "member-dur", userName: "DurUser", difficulty: "Easy", language: "python3" });
  currentTime = new Date(currentTime.getTime() + 4 * 60 * 1000);

  await assert.rejects(
    () => service.submitRound({ matchId: match.id, userId: "member-dur", language: "javascript", sourceCode: "function solve() { return [0, 1]; }" }),
    err => err.status === 503
  );

  // Browser refresh recovers persisted pendingSubmission with unique ID, code, language, and error state
  const refreshed = await service.getMatch({ matchId: match.id, userId: "member-dur" });
  assert.equal(refreshed.rounds[0].status, "active");
  assert.ok(refreshed.rounds[0].pendingSubmission);
  assert.match(refreshed.rounds[0].pendingSubmission.submissionId, /^sub-/);
  assert.equal(refreshed.rounds[0].pendingSubmission.language, "javascript");
  assert.equal(refreshed.rounds[0].pendingSubmission.code, "function solve() { return [0, 1]; }");
  assert.equal(refreshed.rounds[0].pendingSubmission.status, "evaluation_failed_retryable");

  // Even after round deadline passes, recovery evaluates the persisted accepted submission (never NOT_SUBMITTED)
  shouldFail = false;
  currentTime = new Date(currentTime.getTime() + 2 * 60 * 1000);
  const recovered = await service.getMatch({ matchId: match.id, userId: "member-dur" });
  assert.equal(recovered.rounds[0].status, "revealed");
  assert.equal(recovered.rounds[0].userSubmission.submissionStatus, "SUBMITTED");
  assert.equal(recovered.rounds[0].userSubmission.submissionId, refreshed.rounds[0].pendingSubmission.submissionId);
  assert.equal(recovered.rounds[0].userSubmission.language, "javascript");
  assert.ok(recovered.rounds[0].userSubmission.score.totalPoints > 0);
});

test("Wallet refund uses MongoDB transaction when db.client.startSession is available and preserves idempotency", async () => {
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-tx", wallet: { coins: 75 } }]
  });
  let txCount = 0;
  let endedCount = 0;
  db.client = {
    startSession() {
      return {
        async withTransaction(fn) {
          txCount += 1;
          return fn();
        },
        async endSession() {
          endedCount += 1;
        }
      };
    }
  };

  const r1 = await refundBattleEntryFee(db, { memberId: "member-tx", matchId: "battle-tx-1", fee: 25 });
  const r2 = await refundBattleEntryFee(db, { memberId: "member-tx", matchId: "battle-tx-1", fee: 25 });
  assert.equal(txCount, 2);
  assert.equal(endedCount, 2);
  assert.equal(r1.balance, 100);
  assert.equal(r2.idempotentReplay, true);
  assert.equal(r2.balance, 100);
});

test("Judge0 end-to-end readiness verifies /languages + test submission probe, handles async polling, and catches 429 quota", async () => {
  const { createExecutionProvider } = require("../code-execution-engine");
  const prevFetch = global.fetch;
  try {
    let pollCalls = 0;
    global.fetch = async (url) => {
      if (String(url).endsWith("/languages")) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 62 }, { id: 71 }, { id: 54 }, { id: 63 }]
        };
      }
      if (String(url).includes("/submissions?base64_encoded=false&wait=true")) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ token: "tok-123", status: { id: 1 } })
        };
      }
      if (String(url).includes("/submissions/tok-123")) {
        pollCalls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({ status: { id: 3 }, stdout: "ready\n", stderr: "", time: "0.01", memory: 1024, exit_code: 0 })
        };
      }
      return { ok: false, status: 404, text: async () => "Not Found" };
    };

    const provider = createExecutionProvider({ NODE_ENV: "production", JUDGE0_API_KEY: "valid-key", JUDGE0_API_URL: "https://judge0.example.com" });
    const ready = await provider.checkReadiness({ force: true });
    assert.equal(ready.ready, true);
    assert.equal(pollCalls, 1);

    // /languages 200 alone is NOT enough if submission fails with 429 quota
    global.fetch = async (url) => {
      if (String(url).endsWith("/languages")) {
        return { ok: true, status: 200, json: async () => [{ id: 62 }, { id: 71 }, { id: 54 }, { id: 63 }] };
      }
      return { ok: false, status: 429, text: async () => "Quota exceeded" };
    };
    const quotaFail = await provider.checkReadiness({ force: true });
    assert.equal(quotaFail.ready, false);
    assert.match(quotaFail.reason, /429/);
  } finally {
    global.fetch = prevFetch;
  }
});

test("server.js initializes sharedExecutionProvider once and supports OnlineCompiler X-Auth-Token, dynamic IDs (113/102/91/105), and async polling", async () => {
  const serverSource = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  assert.match(serverSource, /require\(["']\.\/code-execution-engine["']\)/);
  assert.match(serverSource, /const sharedExecutionProvider = createExecutionProvider\(process\.env\)/);
  assert.match(serverSource, /executionProvider:\s*sharedExecutionProvider/);

  const { createExecutionProvider } = require("../code-execution-engine");
  const prevFetch = global.fetch;
  const seenRequests = [];
  let pollCount = 0;
  try {
    global.fetch = async (url, opts = {}) => {
      seenRequests.push({
        url: String(url),
        headers: opts.headers || {},
        body: opts.body ? JSON.parse(opts.body) : null
      });
      if (String(url) === "https://api.onlinecompiler.io/api/judge0/languages") {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 113, name: "Python (3.14)" },
            { id: 105, name: "C++ (GCC 15)" },
            { id: 91, name: "Java (OpenJDK 25)" },
            { id: 102, name: "JavaScript (Node.js 24)" }
          ]
        };
      }
      if (String(url) === "https://api.onlinecompiler.io/api/judge0/submissions?base64_encoded=false&wait=true") {
        const body = opts.body ? JSON.parse(opts.body) : {};
        if (body.language_id === 113) {
          return { ok: true, status: 201, json: async () => ({ token: "oc-tok-1", status: { id: 1 } }) };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ status: { id: 3 }, stdout: "ok\n", stderr: "", time: "0.01", memory: 1024, exit_code: 0 })
        };
      }
      if (String(url) === "https://api.onlinecompiler.io/api/judge0/submissions/oc-tok-1?base64_encoded=false") {
        pollCount += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({ status: { id: 3 }, stdout: "ready\n", stderr: "", time: "0.01", memory: 1024, exit_code: 0 })
        };
      }
      return { ok: false, status: 404, text: async () => "Not Found" };
    };

    const provider = createExecutionProvider({
      NODE_ENV: "production",
      JUDGE0_API_URL: "https://api.onlinecompiler.io/api/judge0",
      JUDGE0_AUTH_TOKEN: "test-auth-token"
    });
    assert.equal(provider.constructor.name, "Judge0ExecutionProvider");

    const readiness = await provider.checkReadiness({ force: true });
    assert.equal(readiness.ready, true);
    assert.equal(readiness.configured, true);
    assert.equal(pollCount, 1);
    assert.equal(JSON.stringify(readiness).includes("test-auth-token"), false);

    assert.equal(seenRequests[0].url, "https://api.onlinecompiler.io/api/judge0/languages");
    assert.equal(seenRequests[0].headers["X-Auth-Token"], "test-auth-token");
    assert.equal(seenRequests[0].headers["X-RapidAPI-Key"], undefined);
    assert.equal(seenRequests[1].url, "https://api.onlinecompiler.io/api/judge0/submissions?base64_encoded=false&wait=true");
    assert.equal(seenRequests[1].body.language_id, 113);

    // Verify dynamic language mapping for JavaScript (102), Java (91), and C++ (105)
    const jsRes = await provider.execute({ wrappedCode: "console.log('ok')", language: "javascript" });
    const javaRes = await provider.execute({ wrappedCode: "class Main{}", language: "java" });
    const cppRes = await provider.execute({ wrappedCode: "int main(){return 0;}", language: "cpp" });
    assert.equal(jsRes.status, "completed");
    assert.equal(javaRes.status, "completed");
    assert.equal(cppRes.status, "completed");
    const submittedIds = seenRequests.filter(r => r.body).map(r => r.body.language_id);
    assert.deepEqual(submittedIds, [113, 102, 91, 105]);
  } finally {
    global.fetch = prevFetch;
  }
});
