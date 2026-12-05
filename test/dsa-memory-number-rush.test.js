"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");

const { generateNumberRushLayout } = require("../games/memory/number-rush/number-layout");
const { calculateAccuracy } = require("../games/memory/number-rush/number-scoring");
const { createMemoryService } = require("../memory-service");
const { createMemoryRouter } = require("../memory-routes");

function createFakeDb(seed = {}) {
  const cols = new Map();
  const matches = (doc, filter = {}) => {
    for (const [k, v] of Object.entries(filter)) {
      if (doc[k] !== v) return false;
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
      async updateOne(filter, update) {
        const idx = docs.findIndex(d => matches(d, filter));
        if (idx === -1) return { matchedCount: 0, modifiedCount: 0 };
        const target = docs[idx];
        if (update.$set) Object.assign(target, update.$set);
        if (update.$inc) {
          for (const [k, v] of Object.entries(update.$inc)) {
            target[k] = (target[k] || 0) + v;
          }
        }
        return { matchedCount: 1, modifiedCount: 1 };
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

test("Number Rush board layout: 50 unique numbers, circular coordinates, no overlapping hit areas, and fresh randomization", () => {
  const layout1 = generateNumberRushLayout();
  const layout2 = generateNumberRushLayout();

  assert.equal(layout1.length, 50);
  const values = new Set(layout1.map(n => n.value));
  assert.equal(values.size, 50);
  for (let v = 1; v <= 50; v++) assert.ok(values.has(v), `Missing number ${v}`);

  // Different randomized arrangements across attempts
  assert.notDeepEqual(layout1.map(n => n.value), layout2.map(n => n.value));

  // Verify circular bounds & minimum center-to-center distance (no overlapping hit areas on 360px mobile board)
  const boardPx = 340;
  const hitDiameterPx = 30;
  for (let i = 0; i < layout1.length; i++) {
    const a = layout1[i];
    const distCenter = Math.hypot(a.xPct - 50, a.yPct - 50);
    assert.ok(distCenter >= 20 && distCenter <= 46, `Node ${a.value} outside circular rings: ${distCenter}`);
    for (let j = i + 1; j < layout1.length; j++) {
      const b = layout1[j];
      const distPx = (Math.hypot(a.xPct - b.xPct, a.yPct - b.yPct) / 100) * boardPx;
      assert.ok(distPx > hitDiameterPx, `Nodes ${a.value} and ${b.value} overlap at ${distPx.toFixed(1)}px`);
    }
  }
});

test("Number Rush UI, animation loop, Cup Tracking placeholder, and index.html wiring", () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const memCss = fs.readFileSync(path.join(__dirname, "..", "games", "memory", "memory.css"), "utf8");
  const nrJs = fs.readFileSync(path.join(__dirname, "..", "games", "memory", "number-rush", "number-rush.js"), "utf8");
  const hubJs = fs.readFileSync(path.join(__dirname, "..", "games", "memory", "memory-hub.js"), "utf8");

  assert.match(indexHtml, /\/games\/memory\/memory\.css/);
  assert.match(indexHtml, /\/games\/memory\/number-rush\/number-rush\.js/);
  assert.match(indexHtml, /\/games\/memory\/memory-hub\.js/);

  assert.match(memCss, /#FFF8EC/);
  assert.match(memCss, /prefers-reduced-motion/);
  assert.match(nrJs, /requestAnimationFrame/);
  assert.match(nrJs, /cancelAnimationFrame/);
  assert.match(nrJs, /window\.confirm/);
  assert.match(nrJs, /sessionStorage/);
  assert.match(hubJs, /MEMORY SHARPENING/);
  assert.match(hubJs, /Choose your memory challenge\./);
});

test("Number Rush accuracy formula matches 42 correct / 3 mistakes -> 93.33%", () => {
  assert.equal(calculateAccuracy(42, 3), 93.33);
  assert.equal(calculateAccuracy(50, 0), 100);
  assert.equal(calculateAccuracy(0, 0), 0);
});

test("Number Rush gameplay: sequential 1..50 completion, wrong/future rejections, timeout, IDOR, and personal best", async () => {
  let currentTime = new Date("2026-12-05T12:00:00.000Z");
  const db = createFakeDb();
  const memoryService = createMemoryService({ db, now: () => currentTime });

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const uid = req.headers["x-user"] || "member-nr1";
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
    // 1. Memory hub lists Number Rush (playable) and Cup Tracking (coming_soon)
    const hub = await requestJson(server, "GET", "/api/games/memory/hub", null, { "x-user": "member-nr1" });
    assert.equal(hub.status, 200);
    assert.equal(hub.body.modes[0].id, "number-rush");
    assert.equal(hub.body.modes[0].status, "playable");
    assert.equal(hub.body.modes[1].id, "find-the-ball");
    assert.equal(hub.body.modes[1].status, "playable");

    // 2. Start & begin attempt 1
    const created = await requestJson(server, "POST", "/api/games/memory/number-rush/attempts", { idempotencyKey: "nr-test-001" }, { "x-user": "member-nr1" });
    assert.equal(created.status, 201);
    assert.equal(created.body.attempt.status, "ready");
    const aid = created.body.attempt.id;

    // IDOR protection: member-nr2 cannot access member-nr1's attempt
    const idor = await requestJson(server, "GET", `/api/games/memory/number-rush/attempts/${aid}`, null, { "x-user": "member-nr2" });
    assert.equal(idor.status, 403);

    const begun = await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid}/begin`, {}, { "x-user": "member-nr1" });
    assert.equal(begun.status, 200);
    assert.equal(begun.body.attempt.status, "playing");

    // Future number (e.g. 2 when target is 1) is rejected as incorrect & increments mistakeCount without advancing target
    const futureClick = await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid}/select`, { value: 2 }, { "x-user": "member-nr1" });
    assert.equal(futureClick.status, 200);
    assert.equal(futureClick.body.outcome, "incorrect");
    assert.equal(futureClick.body.attempt.mistakeCount, 1);
    assert.equal(futureClick.body.attempt.currentTarget, 1);

    // Complete all 50 sequentially
    let lastRes = null;
    for (let n = 1; n <= 50; n++) {
      currentTime = new Date(currentTime.getTime() + 500);
      lastRes = await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid}/select`, { value: n }, { "x-user": "member-nr1" });
    }
    assert.equal(lastRes.body.outcome, "completed");
    assert.equal(lastRes.body.attempt.status, "completed");
    assert.equal(lastRes.body.attempt.completedCount, 50);
    assert.equal(lastRes.body.attempt.mistakeCount, 1);
    assert.equal(lastRes.body.attempt.timeUsedMs, 25000);
    assert.equal(lastRes.body.attempt.isPersonalBest, true);

    // No further selection allowed after completion
    const afterDone = await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid}/select`, { value: 50 }, { "x-user": "member-nr1" });
    assert.equal(afterDone.status, 409);

    // 3. Attempt 2: test timeout after 60s
    const a2 = await requestJson(server, "POST", "/api/games/memory/number-rush/attempts", { idempotencyKey: "nr-test-002" }, { "x-user": "member-nr1" });
    const aid2 = a2.body.attempt.id;
    await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid2}/begin`, {}, { "x-user": "member-nr1" });
    await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid2}/select`, { value: 1 }, { "x-user": "member-nr1" });

    currentTime = new Date(currentTime.getTime() + 61000);
    const timedOut = await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid2}/timeout`, {}, { "x-user": "member-nr1" });
    assert.equal(timedOut.status, 200);
    assert.equal(timedOut.body.attempt.status, "timed_out");
    assert.equal(timedOut.body.attempt.completedCount, 1);

    // Selection after timeout blocked
    const postTimeout = await requestJson(server, "POST", `/api/games/memory/number-rush/attempts/${aid2}/select`, { value: 2 }, { "x-user": "member-nr1" });
    assert.equal(postTimeout.status, 409);
  } finally {
    server.closeAllConnections();
    await new Promise(r => server.close(r));
  }
});
