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
        if (idx === -1) {
          if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0 };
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
        return { matchedCount: 1, modifiedCount: 1 };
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
    assert.equal(hub.body.games.length, 3);
    assert.equal(hub.body.games[0].status, "playable");
    assert.equal(hub.body.games[1].status, "coming_soon");
    assert.equal(hub.body.games[2].status, "coming_soon");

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

test("DSA Battle fails closed with 503 when production execution sandbox is unavailable", async () => {
  const { createExecutionProvider } = require("../code-execution-engine");
  const prodProvider = createExecutionProvider({ NODE_ENV: "production" });
  const db = createFakeDb({
    characterVerseProfiles: [{ _id: "member-prod", wallet: { coins: 100 }, appearance: { selectedCharacterId: "rogue-hooded", equippedCharacterId: "rogue-hooded" } }]
  });
  const service = createBattleService({ db, executionProvider: prodProvider });
  const match = await service.createMatch({ userId: "member-prod", userName: "ProdUser", difficulty: "Easy", language: "python3" });
  await assert.rejects(
    () => service.runSampleTests({ matchId: match.id, userId: "member-prod", language: "python3", sourceCode: "print(1)" }),
    err => err.status === 503 && err.code === "EXECUTION_SANDBOX_UNAVAILABLE"
  );
});
