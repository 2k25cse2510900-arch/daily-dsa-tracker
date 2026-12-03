"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");

const {
  ensureProfile,
  saveAppearance,
  purchase
} = require("../characterverse-profiles");
const { createLearningCoachProgressRouter } = require("../learning-coach-progress-routes");
const { createGroupRouter } = require("../group-routes");
const { createAdminSessionOptions, SESSION_MAX_AGE_MS } = require("../session-config");

function createInMemoryCollection(initial = []) {
  const docs = initial.map(d => ({ ...d }));
  const getPath = (obj, key) => key.split(".").reduce((cur, p) => (cur == null ? undefined : cur[p]), obj);
  const matches = (doc, filter = {}) => {
    for (const [k, v] of Object.entries(filter)) {
      const actual = k.includes(".") ? getPath(doc, k) : doc[k];
      if (v && typeof v === "object" && "$in" in v) {
        if (!v.$in.includes(actual)) return false;
      } else if (v && typeof v === "object" && "$exists" in v) {
        if (Boolean(v.$exists) !== (actual !== undefined)) return false;
      } else if (v && typeof v === "object" && "$gte" in v) {
        if (!(Number(actual) >= Number(v.$gte))) return false;
      } else if (v && typeof v === "object" && "$ne" in v) {
        if (Array.isArray(actual) ? actual.includes(v.$ne) : actual === v.$ne) return false;
      } else if (actual !== v) {
        return false;
      }
    }
    return true;
  };
  return {
    _docs: docs,
    async findOne(filter = {}) {
      return docs.find(d => matches(d, filter)) || null;
    },
    find(filter = {}) {
      const list = docs.filter(d => matches(d, filter));
      return {
        sort() { return this; },
        limit(n) { list.splice(n); return this; },
        async toArray() { return list.map(d => ({ ...d })); }
      };
    },
    async insertOne(doc) {
      docs.push({ ...doc });
      return { insertedId: doc._id };
    },
    async updateOne(filter, update, opts = {}) {
      let idx = docs.findIndex(d => matches(d, filter));
      if (idx === -1) {
        if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0 };
        const created = { _id: filter._id, ...(update.$setOnInsert || {}) };
        docs.push(created);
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
      if (update.$addToSet) {
        for (const [k, val] of Object.entries(update.$addToSet)) {
          const parts = k.split(".");
          let cur = target;
          for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]] = cur[parts[i]] || {};
          const leaf = parts[parts.length - 1];
          const arr = Array.isArray(cur[leaf]) ? cur[leaf] : (cur[leaf] = []);
          if (!arr.includes(val)) arr.push(val);
        }
      }
      if (update.$pull) {
        for (const [k, val] of Object.entries(update.$pull)) {
          if (Array.isArray(target[k])) target[k] = target[k].filter(x => x !== val);
        }
      }
      return { matchedCount: 1, modifiedCount: 1 };
    },
    async findOneAndUpdate(filter, update) {
      const res = await this.updateOne(filter, update);
      if (!res.matchedCount) return null;
      return this.findOne(filter);
    },
    async deleteOne(filter) {
      const idx = docs.findIndex(d => matches(d, filter));
      if (idx === -1) return { deletedCount: 0 };
      docs.splice(idx, 1);
      return { deletedCount: 1 };
    }
  };
}

function createFakeDb(seed = {}) {
  const cols = new Map();
  for (const [name, list] of Object.entries(seed)) {
    cols.set(name, createInMemoryCollection(list));
  }
  return {
    collection(name) {
      if (!cols.has(name)) cols.set(name, createInMemoryCollection([]));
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

test("CharacterVerse: two members have independent characters, purchases, and wallets", async () => {
  const profiles = createInMemoryCollection();
  const ledger = createInMemoryCollection();

  await ensureProfile(profiles, "member-a");
  await ensureProfile(profiles, "member-b");

  // Grant coins only to member-a, purchase superman + rocket, and equip superman
  await profiles.updateOne({ _id: "member-a" }, { $set: { "wallet.coins": 3000 } });
  const boughtChar = await purchase(profiles, "member-a", "character", "superman", new Date(), ledger);
  assert.equal(boughtChar.error, undefined);
  const aUpdated = await saveAppearance(profiles, "member-a", { selectedCharacterId: "superman", equippedCharacterId: "superman" });
  assert.equal(aUpdated.profile.appearance.selectedCharacterId, "superman");

  // Purchase for member-a must not affect member-b
  await purchase(profiles, "member-a", "vehicle", "rocket", new Date(), ledger);
  const bProfile = await profiles.findOne({ _id: "member-b" });
  assert.notEqual(bProfile.appearance.selectedCharacterId, "superman");
  assert.equal(bProfile.inventory.vehicles.includes("rocket"), false);
  assert.equal(bProfile.wallet.coins, 0);
});

test("Learning Coach: two members have completely independent progress", async () => {
  const db = createFakeDb();
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.member = { id: req.headers["x-test-member"] || "member-a", name: "Test" };
    next();
  });
  app.use("/api/learning-coach", createLearningCoachProgressRouter({
    getDb: () => db,
    memberOnly: (_req, _res, next) => next()
  }));

  const { DSA_ARRAYS_SHEET } = require("../learning-coach-arrays-data");
  const itemId = DSA_ARRAYS_SHEET.trackableIds[0];

  const server = await new Promise(resolve => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const putA = await requestJson(server, "PUT", `/api/learning-coach/progress/arrays/items/${encodeURIComponent(itemId)}`, { completed: true }, { "x-test-member": "member-a" });
    assert.equal(putA.status, 200);
    assert.equal(putA.body.completedCount, 1);

    const getB = await requestJson(server, "GET", "/api/learning-coach/progress", null, { "x-test-member": "member-b" });
    assert.equal(getB.status, 200);
    assert.equal(getB.body.userId, "member-b");
    assert.equal(getB.body.topics.arrays.completedCount, 0);
    assert.equal(getB.body.overall.completedCount, 0);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test("Groups & Admin-Only Breaks: Group A cannot read/modify Group B, and non-owner gets 403 on breaks", async () => {
  const groupAId = "group-11111111-1111-4111-8111-111111111111";
  const groupBId = "group-22222222-2222-4222-8222-222222222222";
  const db = createFakeDb({
    groups: [
      { _id: "legacy-dsa-group", legacy: true, name: "Legacy", timezone: "Asia/Kolkata", breaks: [] },
      { _id: groupAId, name: "Group A", ownerId: "owner-a", timezone: "Asia/Kolkata", breaks: [], memberCount: 2, status: "active" },
      { _id: groupBId, name: "Group B", ownerId: "owner-b", timezone: "Asia/Kolkata", breaks: [], memberCount: 1, status: "pending" }
    ],
    groupMembers: [
      { _id: "gm1", groupId: groupAId, userId: "owner-a", displayName: "Owner A", role: "owner", status: "approved" },
      { _id: "gm2", groupId: groupAId, userId: "member-a", displayName: "Member A", role: "member", status: "approved" },
      { _id: "gm3", groupId: groupBId, userId: "owner-b", displayName: "Owner B", role: "owner", status: "approved" }
    ]
  });

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const uid = req.headers["x-test-member"] || "owner-a";
    req.member = { id: uid, name: uid };
    req.session = { role: "member", memberId: uid };
    next();
  });
  app.use("/api/groups", createGroupRouter({
    getDb: () => db,
    memberOnly: (_req, _res, next) => next(),
    dashboardViewer: (_req, _res, next) => next(),
    isAdminSession: () => false,
    invitationSecret: "test-secret-0123456789abcdef0123456789"
  }));

  const server = await new Promise(resolve => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    // 1. Group A owner cannot read Group B members or schedule
    const crossRead = await requestJson(server, "GET", `/api/groups/${groupBId}/members`, null, { "x-test-member": "owner-a" });
    assert.equal(crossRead.status, 403);
    const crossSched = await requestJson(server, "GET", `/api/groups/${groupBId}/schedule`, null, { "x-test-member": "owner-a" });
    assert.equal(crossSched.status, 403);

    // 2. Ordinary member of Group A gets 403 when trying to create a break
    const memberBreak = await requestJson(server, "POST", `/api/groups/${groupAId}/breaks`, {
      name: "Unauthorized Break",
      type: "custom",
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      affectedModules: ["daily"]
    }, { "x-test-member": "member-a" });
    assert.equal(memberBreak.status, 403);

    // 3. Group A owner succeeds creating a break
    const ownerBreak = await requestJson(server, "POST", `/api/groups/${groupAId}/breaks`, {
      name: "Exam Break",
      type: "exam",
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      affectedModules: ["daily"]
    }, { "x-test-member": "owner-a" });
    assert.equal(ownerBreak.status, 201);
    assert.equal(ownerBreak.body.break.name, "Exam Break");

    // 4. Ordinary member gets 403 on update/delete of that break
    const breakId = ownerBreak.body.break.id;
    const memberEdit = await requestJson(server, "PUT", `/api/groups/${groupAId}/breaks/${breakId}`, {
      name: "Hacked",
      type: "custom",
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      affectedModules: ["daily"]
    }, { "x-test-member": "member-a" });
    assert.equal(memberEdit.status, 403);

    const memberDelete = await requestJson(server, "DELETE", `/api/groups/${groupAId}/breaks/${breakId}`, null, { "x-test-member": "member-a" });
    assert.equal(memberDelete.status, 403);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test("Profile IDOR fix, Google Auth persistence, and Learning Coach state reset are wired", () => {
  const serverJs = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  const scriptJs = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const firebaseClientJs = fs.readFileSync(path.join(__dirname, "..", "firebase-client.js"), "utf8");

  // 1. /api/profile/:memberId enforces requesterGroupIds and no longer has unfiltered duplicate groupMembers query
  const profileRoute = serverJs.slice(serverJs.indexOf('app.get("/api/profile/:memberId"'), serverJs.indexOf('app.put("/api/profile/:memberId/showcase"'));
  assert.equal(profileRoute.includes("groupId: { $in: requesterGroupIds }"), true);
  assert.equal(profileRoute.includes("Verify target shares at least one approved group"), true);

  // 2. Session cookies use persistent 7-day rolling HttpOnly config & Firebase uses browserLocalPersistence + authStateReady
  const opts = createAdminSessionOptions({ secret: "a".repeat(32), store: {}, production: true });
  assert.equal(opts.cookie.httpOnly, true);
  assert.equal(opts.cookie.secure, true);
  assert.equal(opts.cookie.sameSite, "lax");
  assert.equal(opts.cookie.maxAge, SESSION_MAX_AGE_MS);
  assert.equal(opts.rolling, true);
  assert.equal(firebaseClientJs.includes("browserLocalPersistence"), true);
  assert.equal(firebaseClientJs.includes("authStateReady"), true);

  // 3. Frontend handles transient 503/cold-start retries without false logout & resets Learning Coach state on account clear
  assert.equal(scriptJs.includes("if (!refreshed?.transient) expireLocalSession();"), true);
  assert.equal(scriptJs.includes("verifySecureSession(retryAttempt + 1)"), true);
  assert.equal(scriptJs.includes("coachArraysProgressState.loaded = false"), true);
});
