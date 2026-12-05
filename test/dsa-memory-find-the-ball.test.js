"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");

const { CUP_DIFFICULTY_CONFIG, applySwapsToSlots, generateCupGameConfig } = require("../games/memory/find-the-ball/cup-engine");
const { creditFindBallReward } = require("../games/shared/wallet-adapter");
const { createMemoryService } = require("../memory-service");
const { createMemoryRouter } = require("../memory-routes");

function createFakeDb(seed = {}) {
  const cols = new Map();
  const getPath = (obj, key) => key.split(".").reduce((cur, p) => (cur == null ? undefined : cur[p]), obj);
  const matches = (doc, filter = {}) => {
    for (const [k, v] of Object.entries(filter)) {
      const actual = k.includes(".") ? getPath(doc, k) : doc[k];
      if (actual !== v) return false;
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
  return { status: res.status, body: await res.json() };
}

test("Find the Ball difficulty configs match Easy (1x3), Medium (2x3), and Hard (3x3) with independent row tracks", () => {
  const easy = generateCupGameConfig("Easy");
  assert.equal(easy.rows.length, 1);
  assert.equal(easy.rows[0].cups.length, 3);
  assert.ok(easy.rows[0].swaps.length >= 4 && easy.rows[0].swaps.length <= 5);
  assert.equal(easy.config.previewMs, 2000);
  assert.equal(easy.config.overallTargetSec, 20);

  const med = generateCupGameConfig("Medium");
  assert.equal(med.rows.length, 2);
  assert.equal(med.rows[0].cups.length, 3);
  assert.equal(med.rows[1].cups.length, 3);
  assert.ok(med.rows[0].swaps.length >= 7 && med.rows[0].swaps.length <= 9);
  assert.ok(med.rows[1].swaps.length >= 7 && med.rows[1].swaps.length <= 9);
  assert.equal(med.config.previewMs, 1500);
  assert.equal(med.config.overallTargetSec, 18);

  const hard = generateCupGameConfig("Hard");
  assert.equal(hard.rows.length, 3);
  for (const r of hard.rows) {
    assert.equal(r.cups.length, 3);
    assert.ok(r.swaps.length >= 12 && r.swaps.length <= 15);
    // Verify cup identity & ball identity persist deterministically across swaps
    const replayed = applySwapsToSlots(r.cups, r.swaps);
    assert.deepEqual(replayed, r.finalSlots);
    const ballSlot = replayed.find(c => c.cupId === r.ballUnderCupId)?.slot;
    assert.equal(ballSlot, r.finalBallSlot);
  }
});

test("Find the Ball UI assets, 3D cup styling, animation cleanup, and index.html wiring", () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const memCss = fs.readFileSync(path.join(__dirname, "..", "games", "memory", "memory.css"), "utf8");
  const cupJs = fs.readFileSync(path.join(__dirname, "..", "games", "memory", "find-the-ball", "find-the-ball.js"), "utf8");

  assert.match(indexHtml, /\/games\/memory\/find-the-ball\/find-the-ball\.js/);
  assert.match(memCss, /\.dsa-cup-table/);
  assert.match(memCss, /\.dsa-cup-row-track/);
  assert.match(cupJs, /requestAnimationFrame/);
  assert.match(cupJs, /cancelAnimationFrame/);
  assert.match(cupJs, /easeInOutCubic/);
  assert.match(cupJs, /START \$\{selectedDifficulty\.toUpperCase\(\)\} CHALLENGE/);
  assert.match(cupJs, /cupIntroCancelBtn/);
  assert.match(cupJs, /cupIntroError/);
  assert.match(cupJs, /startInFlight/);
  assert.match(memCss, /\.dsa-cup-shell\s*\{[\s\S]*--mem-accent/);

  const hubJs = fs.readFileSync(path.join(__dirname, "..", "games", "memory", "memory-hub.js"), "utf8");
  assert.match(hubJs, /PLAY NUMBER RUSH/);
  assert.match(hubJs, /PLAY FIND THE BALL/);
  assert.match(hubJs, /numberRushPreviewSvg/);
  assert.match(hubJs, /findTheBallPreviewSvg/);
  assert.match(hubJs, /dsa-memory-card-btn/);
  assert.match(hubJs, /isLaunching/);

  // Cache-busting versioned URLs in index.html and no-cache headers in server.js for memory assets
  assert.match(indexHtml, /\/games\/memory\/memory\.css\?v=/);
  assert.match(indexHtml, /\/games\/memory\/memory-hub\.js\?v=/);
  const serverSource = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  assert.match(serverSource, /no-cache, must-revalidate/);
});

test("Find the Ball API: Easy/Medium/Hard gameplay, answer-key hiding, partial scoring, IDOR, and idempotent rewards", async () => {
  const prevReward = process.env.DSA_FIND_BALL_REWARD_COINS;
  process.env.DSA_FIND_BALL_REWARD_COINS = "20";
  try {
    let currentTime = new Date("2026-12-05T14:00:00.000Z");
    const db = createFakeDb({
      characterVerseProfiles: [
        { _id: "member-cup1", wallet: { coins: 50 } },
        { _id: "member-cup2", wallet: { coins: 50 } }
      ]
    });
    const memoryService = createMemoryService({ db, now: () => currentTime });

    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const uid = req.headers["x-user"] || "member-cup1";
      req.member = { id: uid, name: uid };
      next();
    });
    app.use("/api/games/memory", createMemoryRouter({
      memberOnly: (_req, _res, next) => next(),
      getDb: () => db,
      memoryServiceFor: () => memoryService
    }));

    const server = http.createServer(app);
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    try {
      // 1. Start & begin Medium (2 rows)
      const created = await requestJson(server, "POST", "/api/games/memory/find-the-ball/attempts", { difficulty: "Medium", idempotencyKey: "cup-med-001" }, { "x-user": "member-cup1" });
      assert.equal(created.status, 201);
      const aid = created.body.attempt.id;

      // IDOR check
      const idor = await requestJson(server, "GET", `/api/games/memory/find-the-ball/attempts/${aid}`, null, { "x-user": "member-cup2" });
      assert.equal(idor.status, 403);

      const begun = await requestJson(server, "POST", `/api/games/memory/find-the-ball/attempts/${aid}/begin`, {}, { "x-user": "member-cup1" });
      assert.equal(begun.status, 200);
      assert.equal(begun.body.attempt.status, "selection");
      assert.equal(begun.body.attempt.rows[0].finalBallSlot, undefined);
      assert.equal(begun.body.attempt.rows[0].finalSlots, undefined);

      // Polling getAttempt during selection does NOT expose previewBallCupId or finalBallSlot
      const polled = await requestJson(server, "GET", `/api/games/memory/find-the-ball/attempts/${aid}`, null, { "x-user": "member-cup1" });
      assert.equal(polled.body.attempt.rows[0].previewBallCupId, undefined);
      assert.equal(polled.body.attempt.rows[0].finalBallSlot, undefined);

      // Read authoritative answer from DB to test 1/2 partial score
      const raw = await db.collection("dsaCupTrackingAttempts").findOne({ _id: aid });
      const row1CorrectSlot = raw.rows[0].finalBallSlot;
      const row2WrongSlot = (raw.rows[1].finalBallSlot + 1) % 3;

      const s1 = await requestJson(server, "POST", `/api/games/memory/find-the-ball/attempts/${aid}/select`, { rowId: 1, selectedSlot: row1CorrectSlot }, { "x-user": "member-cup1" });
      assert.equal(s1.status, 200);
      assert.equal(s1.body.attempt.status, "selection");

      // Duplicate row 1 selection blocked with 409
      const dupRow1 = await requestJson(server, "POST", `/api/games/memory/find-the-ball/attempts/${aid}/select`, { rowId: 1, selectedSlot: row1CorrectSlot }, { "x-user": "member-cup1" });
      assert.equal(dupRow1.status, 409);

      const s2 = await requestJson(server, "POST", `/api/games/memory/find-the-ball/attempts/${aid}/select`, { rowId: 2, selectedSlot: row2WrongSlot }, { "x-user": "member-cup1" });
      assert.equal(s2.status, 200);
      assert.equal(s2.body.attempt.status, "completed");
      assert.equal(s2.body.attempt.correctRows, 1);
      assert.equal(s2.body.attempt.incorrectRows, 1);
      assert.equal(s2.body.attempt.points, 50);
      assert.equal(s2.body.attempt.accuracy, 50);
      assert.equal(s2.body.attempt.rewardCoins, 0); // partial does not trigger perfect reward

      // 2. Hard mode (3x3) perfect 3/3 -> awards 20 coins once
      const hard = await requestJson(server, "POST", "/api/games/memory/find-the-ball/attempts", { difficulty: "Hard", idempotencyKey: "cup-hard-001" }, { "x-user": "member-cup1" });
      const hid = hard.body.attempt.id;
      await requestJson(server, "POST", `/api/games/memory/find-the-ball/attempts/${hid}/begin`, {}, { "x-user": "member-cup1" });
      const rawHard = await db.collection("dsaCupTrackingAttempts").findOne({ _id: hid });

      for (const r of rawHard.rows) {
        await requestJson(server, "POST", `/api/games/memory/find-the-ball/attempts/${hid}/select`, { rowId: r.rowId, selectedSlot: r.finalBallSlot }, { "x-user": "member-cup1" });
      }
      const hardFinal = await requestJson(server, "GET", `/api/games/memory/find-the-ball/attempts/${hid}`, null, { "x-user": "member-cup1" });
      assert.equal(hardFinal.body.attempt.status, "completed");
      assert.equal(hardFinal.body.attempt.correctRows, 3);
      assert.equal(hardFinal.body.attempt.points, 100);
      assert.equal(hardFinal.body.attempt.rewardCoins, 30);

      // Concurrent duplicate reward calls never credit coins twice
      await Promise.all([
        creditFindBallReward(db, { memberId: "member-cup1", attemptId: hid, difficulty: "Hard" }),
        creditFindBallReward(db, { memberId: "member-cup1", attemptId: hid, difficulty: "Hard" })
      ]);
      const prof = await db.collection("characterVerseProfiles").findOne({ _id: "member-cup1" });
      assert.equal(prof.wallet.coins, 80); // 50 + 30 once
    } finally {
      server.closeAllConnections();
      await new Promise(r => server.close(r));
    }
  } finally {
    if (prevReward === undefined) delete process.env.DSA_FIND_BALL_REWARD_COINS;
    else process.env.DSA_FIND_BALL_REWARD_COINS = prevReward;
  }
});
