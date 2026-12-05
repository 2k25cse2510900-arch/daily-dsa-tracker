"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const http = require("node:http");

const {
  REWARDS,
  awardTrustedDaily
} = require("../characterverse-rewards");
const { ensureProfile } = require("../characterverse-profiles");
const { scheduledSlots } = require("../tracker-calendar");
const { scheduledSlotsForGroup } = require("../group-schedule");
const {
  getBattleEntryFee,
  getBattleWinReward,
  getLearningCoachTopicRewardCoins,
  getFindBallRewardCoins,
  creditLearningCoachTopicReward,
  creditNumberRushMilestones,
  creditFindBallReward,
  creditBattleWinReward,
  chargeBattleEntryFee,
  refundBattleEntryFee
} = require("../games/shared/wallet-adapter");
const { createBattleService } = require("../games/battle/battle-service");
const { createMemoryService } = require("../memory-service");
const { createLogicalService } = require("../logical-service");
const { createLearningCoachProgressRouter } = require("../learning-coach-progress-routes");
const { DSA_FUNDAMENTALS_SHEET } = require("../learning-coach-fundamentals-data");

function createFakeDb(seed = {}) {
  const cols = new Map();
  const getPath = (obj, key) => key.split(".").reduce((cur, p) => (cur == null ? undefined : cur[p]), obj);
  const setPath = (obj, key, val) => {
    const parts = key.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = val;
  };
  const matches = (doc, filter = {}) => {
    for (const [k, v] of Object.entries(filter)) {
      const actual = k.includes(".") ? getPath(doc, k) : doc[k];
      if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
        if ("$ne" in v) {
          if (Array.isArray(actual)) {
            if (actual.includes(v.$ne)) return false;
          } else if (actual === v.$ne) return false;
          continue;
        }
        if ("$gte" in v) {
          if (!(Number(actual) >= Number(v.$gte))) return false;
          continue;
        }
        if ("$in" in v) {
          if (!v.$in.includes(actual)) return false;
          continue;
        }
      }
      if (actual !== v) return false;
    }
    return true;
  };
  const makeCol = (initial = []) => {
    const docs = initial.map(d => structuredClone(d));
    const applyUpdate = (target, update) => {
      if (update.$set) {
        for (const [k, val] of Object.entries(update.$set)) {
          if (k.includes(".")) setPath(target, k, val);
          else target[k] = val;
        }
      }
      if (update.$inc) {
        for (const [k, val] of Object.entries(update.$inc)) {
          const curVal = k.includes(".") ? getPath(target, k) : target[k];
          const next = (Number(curVal) || 0) + val;
          if (k.includes(".")) setPath(target, k, next);
          else target[k] = next;
        }
      }
      if (update.$addToSet) {
        for (const [k, val] of Object.entries(update.$addToSet)) {
          const arr = Array.isArray(target[k]) ? target[k] : (target[k] = []);
          if (!arr.includes(val)) arr.push(val);
        }
      }
      if (update.$pull) {
        for (const [k, val] of Object.entries(update.$pull)) {
          if (Array.isArray(target[k])) target[k] = target[k].filter(x => x !== val);
        }
      }
      if (update.$push) {
        for (const [k, val] of Object.entries(update.$push)) {
          const arr = Array.isArray(target[k]) ? target[k] : (target[k] = []);
          arr.push(val);
        }
      }
    };
    return {
      find(filter = {}) {
        const list = docs.filter(d => matches(d, filter)).map(d => structuredClone(d));
        return {
          project() { return this; },
          sort() { return this; },
          limit(n) { return { toArray: async () => list.slice(0, n) }; },
          toArray: async () => list
        };
      },
      async findOne(filter = {}) {
        const found = docs.find(d => matches(d, filter));
        return found ? structuredClone(found) : null;
      },
      async insertOne(doc) {
        if (doc._id !== undefined && docs.some(d => d._id === doc._id)) {
          const err = new Error("Duplicate key");
          err.code = 11000;
          throw err;
        }
        docs.push(structuredClone(doc));
        return { insertedId: doc._id ?? null };
      },
      async insertMany(list) {
        for (const doc of list || []) {
          docs.push(structuredClone(doc));
        }
        return { insertedCount: (list || []).length };
      },
      async updateOne(filter, update, opts = {}) {
        let idx = docs.findIndex(d => matches(d, filter));
        let upsertedId = null;
        if (idx === -1) {
          if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0, upsertedId: null };
          const base = {};
          for (const [k, v] of Object.entries(filter)) {
            if (!k.includes(".") && (typeof v !== "object" || v === null)) base[k] = v;
          }
          if (update.$setOnInsert) Object.assign(base, structuredClone(update.$setOnInsert));
          docs.push(base);
          idx = docs.length - 1;
          upsertedId = base._id ?? filter._id ?? `doc-${idx}`;
        }
        applyUpdate(docs[idx], update);
        return { matchedCount: upsertedId ? 0 : 1, modifiedCount: 1, upsertedCount: upsertedId ? 1 : 0, upsertedId };
      },
      async findOneAndUpdate(filter, update, opts = {}) {
        let idx = docs.findIndex(d => matches(d, filter));
        if (idx === -1) {
          if (!opts.upsert) return null;
          await this.updateOne(filter, update, opts);
          idx = docs.findIndex(d => matches(d, { _id: filter._id }));
          return idx === -1 ? null : structuredClone(docs[idx]);
        }
        applyUpdate(docs[idx], update);
        return structuredClone(docs[idx]);
      },
      async deleteOne(filter) {
        const idx = docs.findIndex(d => matches(d, filter));
        if (idx === -1) return { deletedCount: 0 };
        docs.splice(idx, 1);
        return { deletedCount: 1 };
      },
      async countDocuments(filter = {}) {
        return docs.filter(d => matches(d, filter)).length;
      },
      async createIndex() {
        return "ok";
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

async function startServer(app) {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return server;
}

async function reqJson(server, method, urlPath, body = null, headers = {}) {
  const port = server.address().port;
  const res = await fetch(`http://127.0.0.1:${port}${urlPath}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    ...(body !== null ? { body: JSON.stringify(body) } : {})
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

test("1. Daily submissions (+5) & Perfect Week (+20) apply universally across groups without cross-group or role duplication", async () => {
  assert.equal(REWARDS.daily, 5);
  assert.equal(REWARDS.perfectWeek, 20);

  const groupA = { _id: "group-alpha", activeDays: [1, 2, 3, 4, 5, 6] };
  const groupB = { _id: "group-beta", activeDays: [1, 2, 3, 4, 5, 6] };
  const multiUser = "user-multi-1";
  const creatorUser = "user-creator-2";
  const newUser = "user-new-3";

  const db = createFakeDb({
    dashboard: [
      {
        _id: "group-alpha",
        weeks: {
          "2": {
            daily: {
              [multiUser]: ["done", "done", "done", "done", "done", "done"],
              [creatorUser]: ["done", "done", "done", "done", "done", "done"]
            }
          }
        }
      },
      {
        _id: "group-beta",
        weeks: {
          "2": {
            daily: {
              [multiUser]: ["done", "done", "done", "done", "done", "done"],
              [newUser]: ["done", "blank", "blank", "blank", "blank", "blank"]
            }
          }
        }
      }
    ]
  });

  // Multi-group user completes slot 0..5 in Group A AND replays same week/slots in Group B -> credited ONCE
  for (let slot = 0; slot < 6; slot++) {
    await awardTrustedDaily({
      db,
      memberId: multiUser,
      week: 2,
      slot,
      groupId: "group-alpha",
      scheduledSlots: w => scheduledSlotsForGroup(w, groupA),
      ensureProfile
    });
    await awardTrustedDaily({
      db,
      memberId: multiUser,
      week: 2,
      slot,
      groupId: "group-beta",
      scheduledSlots: w => scheduledSlotsForGroup(w, groupB),
      ensureProfile
    });
  }

  // Group creator gets identical reward (6*5 + 20 = 50), no role bonus
  for (let slot = 0; slot < 6; slot++) {
    await awardTrustedDaily({
      db,
      memberId: creatorUser,
      week: 2,
      slot,
      groupId: "group-alpha",
      scheduledSlots: w => scheduledSlotsForGroup(w, groupA),
      ensureProfile
    });
  }

  // Newly registered user completes 1 day in Group B -> 5 coins
  await awardTrustedDaily({
    db,
    memberId: newUser,
    week: 2,
    slot: 0,
    groupId: "group-beta",
    scheduledSlots: w => scheduledSlotsForGroup(w, groupB),
    ensureProfile
  });

  // Concurrent duplicate daily calls for slot 0 never double-credit
  await Promise.all([
    awardTrustedDaily({ db, memberId: newUser, week: 2, slot: 0, groupId: "group-beta", scheduledSlots: w => scheduledSlotsForGroup(w, groupB), ensureProfile }),
    awardTrustedDaily({ db, memberId: newUser, week: 2, slot: 0, groupId: "group-beta", scheduledSlots: w => scheduledSlotsForGroup(w, groupB), ensureProfile })
  ]);

  const pMulti = await db.collection("characterVerseProfiles").findOne({ _id: multiUser });
  const pCreator = await db.collection("characterVerseProfiles").findOne({ _id: creatorUser });
  const pNew = await db.collection("characterVerseProfiles").findOne({ _id: newUser });

  assert.equal(pMulti.wallet.coins, 50); // 6*5 + 20 once, NOT 100
  assert.equal(pCreator.wallet.coins, 50); // Same rules for creator
  assert.equal(pNew.wallet.coins, 5); // Same rules for new user, no duplicate
});

test("2. Learning Coach 23 progressive topic rewards (15 -> 235), genuine completion only, idempotent", async () => {
  for (let n = 1; n <= 23; n++) {
    assert.equal(getLearningCoachTopicRewardCoins(n), 15 + (n - 1) * 10);
  }
  assert.equal(getLearningCoachTopicRewardCoins(1), 15);
  assert.equal(getLearningCoachTopicRewardCoins(2), 25);
  assert.equal(getLearningCoachTopicRewardCoins(3), 35);
  assert.equal(getLearningCoachTopicRewardCoins(23), 235);
  assert.equal(getLearningCoachTopicRewardCoins(0), 0);
  assert.equal(getLearningCoachTopicRewardCoins(24), 0);

  const db = createFakeDb();
  const app = express();
  app.use(express.json());
  app.use("/api/learning-coach", createLearningCoachProgressRouter({
    getDb: () => db,
    memberOnly: (req, res, next) => {
      const uid = req.headers["x-user"];
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      req.member = { id: uid };
      next();
    }
  }));

  const server = await startServer(app);
  try {
    // Viewing/opening /progress never awards coins
    const viewRes = await reqJson(server, "GET", "/api/learning-coach/progress", null, { "x-user": "lc-user-1" });
    assert.equal(viewRes.status, 200);
    const profAfterView = await db.collection("characterVerseProfiles").findOne({ _id: "lc-user-1" });
    assert.equal(profAfterView?.wallet?.coins || 0, 0);

    // Completing all but last item of Topic 1 does NOT award coins
    const ids = DSA_FUNDAMENTALS_SHEET.trackableIds;
    for (let i = 0; i < ids.length - 1; i++) {
      const r = await reqJson(server, "PUT", `/api/learning-coach/progress/programming-fundamentals/items/${encodeURIComponent(ids[i])}`, { completed: true }, { "x-user": "lc-user-1" });
      assert.equal(r.status, 200);
    }
    const profMid = await db.collection("characterVerseProfiles").findOne({ _id: "lc-user-1" });
    assert.equal(profMid?.wallet?.coins || 0, 0);

    // Completing final item of Topic 1 awards exactly +15 coins
    const lastRes = await reqJson(server, "PUT", `/api/learning-coach/progress/programming-fundamentals/items/${encodeURIComponent(ids[ids.length - 1])}`, { completed: true }, { "x-user": "lc-user-1" });
    assert.equal(lastRes.status, 200);
    assert.equal(lastRes.body.reward?.credited, 15);

    // Re-toggling / replaying completion never awards duplicate coins
    await reqJson(server, "PUT", `/api/learning-coach/progress/programming-fundamentals/items/${encodeURIComponent(ids[0])}`, { completed: false }, { "x-user": "lc-user-1" });
    const replayRes = await reqJson(server, "PUT", `/api/learning-coach/progress/programming-fundamentals/items/${encodeURIComponent(ids[0])}`, { completed: true }, { "x-user": "lc-user-1" });
    assert.equal(replayRes.body.reward?.credited, 0);

    const profEnd = await db.collection("characterVerseProfiles").findOne({ _id: "lc-user-1" });
    assert.equal(profEnd.wallet.coins, 15);

    // Topic 23 direct helper check + concurrent idempotency
    await Promise.all([
      creditLearningCoachTopicReward(db, { memberId: "lc-user-1", topicId: "advanced-dsa", topicNumber: 23 }),
      creditLearningCoachTopicReward(db, { memberId: "lc-user-1", topicId: "advanced-dsa", topicNumber: 23 })
    ]);
    const prof23 = await db.collection("characterVerseProfiles").findOne({ _id: "lc-user-1" });
    assert.equal(prof23.wallet.coins, 15 + 235);
  } finally {
    server.closeAllConnections();
    await new Promise(r => server.close(r));
  }
});

test("3. DSA Battle: 10 coin entry fee, 50 coin win reward, 0 on loss, preflight/failure protection, idempotency", async () => {
  assert.equal(getBattleEntryFee(), 10);
  assert.equal(getBattleWinReward(), 50);

  const db = createFakeDb({
    characterVerseProfiles: [
      { _id: "battle-winner", wallet: { coins: 20 }, appearance: { selectedCharacterId: "buster-blitz" } },
      { _id: "battle-broke", wallet: { coins: 5 }, appearance: { selectedCharacterId: "buster-blitz" } }
    ]
  });

  // Preflight fail -> 0 coins deducted
  const failSvc = createBattleService({ db, executionProvider: { name: "unavailable", reason: "No sandbox" } });
  await assert.rejects(() => failSvc.createMatch({ userId: "battle-winner", userName: "Win", difficulty: "Easy", language: "python3" }), /No sandbox/);
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "battle-winner" })).wallet.coins, 20);

  // Insufficient coins (<10) -> blocked
  const winSvc = createBattleService({
    db,
    evaluateRunner: async ({ sourceCode }) => {
      const isUser = sourceCode.includes("USER_WIN");
      return {
        allPassed: isUser,
        passedCount: isUser ? 4 : 0,
        totalCount: 4,
        avgRuntimeMs: isUser ? 10 : 50,
        results: []
      };
    }
  });
  await assert.rejects(() => winSvc.createMatch({ userId: "battle-broke", userName: "Broke", difficulty: "Easy", language: "python3" }), /Insufficient DSAverse Coins/);
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "battle-broke" })).wallet.coins, 5);

  // Valid match starts -> deducts 10 (20 -> 10), user wins all 3 rounds -> +50 (10 -> 60)
  const match = await winSvc.createMatch({ userId: "battle-winner", userName: "Win", difficulty: "Easy", language: "python3" });
  assert.equal(match.entryFee, 10);
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "battle-winner" })).wallet.coins, 10);

  for (let i = 0; i < 3; i++) {
    await winSvc.submitRound({ matchId: match.id, userId: "battle-winner", language: "python3", sourceCode: "# USER_WIN" });
    if (i < 2) await winSvc.advanceToNextRound({ matchId: match.id, userId: "battle-winner" });
  }
  // Concurrent duplicate win credit cannot double-award
  await Promise.all([
    creditBattleWinReward(db, { memberId: "battle-winner", matchId: match.id }),
    creditBattleWinReward(db, { memberId: "battle-winner", matchId: match.id })
  ]);
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "battle-winner" })).wallet.coins, 60);

  // Refund helper test
  const debitRes = await chargeBattleEntryFee(db, { memberId: "battle-winner", matchId: "refund-test", fee: 10 });
  assert.equal(debitRes.balance, 50);
  await Promise.all([
    refundBattleEntryFee(db, { memberId: "battle-winner", matchId: "refund-test", fee: 10 }),
    refundBattleEntryFee(db, { memberId: "battle-winner", matchId: "refund-test", fee: 10 })
  ]);
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "battle-winner" })).wallet.coins, 60);
});

test("4. Memory Sharpening: Number Rush incremental milestones (40:+10, 45:+15, 50:+25) & Find the Ball perfect-only (5/15/30)", async () => {
  assert.equal(getFindBallRewardCoins("Easy"), 5);
  assert.equal(getFindBallRewardCoins("Medium"), 15);
  assert.equal(getFindBallRewardCoins("Hard"), 30);

  const db = createFakeDb();

  // Number Rush incremental milestone progression
  const r1 = await creditNumberRushMilestones(db, { memberId: "nr-user", attemptId: "a1", score: 39 });
  assert.equal(r1.credited, 0);
  const r2 = await creditNumberRushMilestones(db, { memberId: "nr-user", attemptId: "a2", score: 42 });
  assert.equal(r2.credited, 10); // milestone 40
  const r3 = await creditNumberRushMilestones(db, { memberId: "nr-user", attemptId: "a3", score: 47 });
  assert.equal(r3.credited, 15); // only milestone 45, not 40 again
  const r4 = await creditNumberRushMilestones(db, { memberId: "nr-user", attemptId: "a4", score: 50 });
  assert.equal(r4.credited, 25); // only milestone 50
  const r5 = await creditNumberRushMilestones(db, { memberId: "nr-user", attemptId: "a5", score: 50 });
  assert.equal(r5.credited, 0); // replay cannot farm
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "nr-user" })).wallet.coins, 50);

  // Find the Ball: partial attempt = 0, perfect Easy = 5, perfect Medium = 15, perfect Hard = 30
  const memSvc = createMemoryService({ db });
  const medAtt = await memSvc.startCupAttempt({ userId: "cup-user", difficulty: "Medium", idempotencyKey: "k-med-partial" });
  await memSvc.beginCupAttempt({ attemptId: medAtt.id, userId: "cup-user" });
  const rawMed = await db.collection("dsaCupTrackingAttempts").findOne({ _id: medAtt.id });
  await memSvc.selectCup({ attemptId: medAtt.id, userId: "cup-user", rowId: 1, selectedSlot: rawMed.rows[0].finalBallSlot });
  await memSvc.selectCup({ attemptId: medAtt.id, userId: "cup-user", rowId: 2, selectedSlot: (rawMed.rows[1].finalBallSlot + 1) % 3 });
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "cup-user" }))?.wallet?.coins || 0, 0);

  for (const [diff, expected] of [["Easy", 5], ["Medium", 15], ["Hard", 30]]) {
    const att = await memSvc.startCupAttempt({ userId: "cup-user", difficulty: diff, idempotencyKey: `k-${diff}` });
    await memSvc.beginCupAttempt({ attemptId: att.id, userId: "cup-user" });
    const raw = await db.collection("dsaCupTrackingAttempts").findOne({ _id: att.id });
    for (const row of raw.rows) {
      await memSvc.selectCup({ attemptId: att.id, userId: "cup-user", rowId: row.rowId, selectedSlot: row.finalBallSlot });
    }
    const done = await db.collection("dsaCupTrackingAttempts").findOne({ _id: att.id });
    assert.equal(done.rewardCoins, expected);
  }
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "cup-user" })).wallet.coins, 5 + 15 + 30);

  // Replay creditFindBallReward idempotent
  await creditFindBallReward(db, { memberId: "cup-user", attemptId: "replay-check", difficulty: "Hard" });
  await creditFindBallReward(db, { memberId: "cup-user", attemptId: "replay-check", difficulty: "Hard" });
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "cup-user" })).wallet.coins, 50 + 30);
});

test("5. Logical Building: Easy (10) / Medium (25) / Hard (50) and unlocked solution never earns coins or counts as solved", async () => {
  const db = createFakeDb({
    characterVerseProfiles: [
      { _id: "log-user", wallet: { coins: 100 } }
    ]
  });
  const logicalSvc = createLogicalService({ getDb: () => db });

  const qEasy = await logicalSvc.createQuestion({
    raw: {
      category: "mathematical_logic", difficulty: "Easy", answerType: "numeric", status: "published",
      title: "Easy Q", statement: "What is 2+2?", correctAnswer: "4", explanation: "Adding 2 and 2 gives 4."
    },
    adminUser: { id: "admin-1" }
  });
  const qMed = await logicalSvc.createQuestion({
    raw: {
      category: "mathematical_logic", difficulty: "Medium", answerType: "numeric", status: "published",
      title: "Med Q", statement: "What is 3+3?", correctAnswer: "6", explanation: "Adding 3 and 3 gives 6."
    },
    adminUser: { id: "admin-1" }
  });
  const qHard = await logicalSvc.createQuestion({
    raw: {
      category: "mathematical_logic", difficulty: "Hard", answerType: "numeric", status: "published",
      title: "Hard Q", statement: "What is 4+4?", correctAnswer: "8", explanation: "Adding 4 and 4 gives 8."
    },
    adminUser: { id: "admin-1" }
  });
  const qUnlocked = await logicalSvc.createQuestion({
    raw: {
      category: "mathematical_logic", difficulty: "Hard", answerType: "numeric", status: "published",
      title: "Unlocked Q", statement: "What is 5+5?", correctAnswer: "10", explanation: "Adding 5 and 5 gives 10."
    },
    adminUser: { id: "admin-1" }
  });

  // Unlock solution FIRST (costs 15 for Hard -> 100 - 15 = 85), then submit correct answer -> 0 coins & NOT counted as solved
  await logicalSvc.unlockSolution({ memberId: "log-user", questionId: qUnlocked.id });
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "log-user" })).wallet.coins, 85);

  const attUnlocked = await logicalSvc.startAttempt({ userId: "log-user", category: "mathematical_logic", mode: "practice", questionId: qUnlocked.id });
  const subUnlocked = await logicalSvc.submitAnswer({ attemptId: attUnlocked.attemptId, userId: "log-user", questionIndex: 0, answer: { text: "10" } });
  assert.equal(subUnlocked.questions[0].feedback.coinsEarned, 0);
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "log-user" })).wallet.coins, 85);
  const progAfterUnlocked = await db.collection("dsaLogicalProgress").findOne({ _id: "log-user" });
  assert.equal(progAfterUnlocked?.uniqueSolvedCount || 0, 0);

  // Solve Easy (+10), Medium (+25), Hard (+50) -> 85 + 85 = 170
  for (const [q, ans, expected] of [[qEasy, "4", 10], [qMed, "6", 25], [qHard, "8", 50]]) {
    const att = await logicalSvc.startAttempt({ userId: "log-user", category: "mathematical_logic", mode: "practice", questionId: q.id });
    const sub = await logicalSvc.submitAnswer({ attemptId: att.attemptId, userId: "log-user", questionIndex: 0, answer: { text: ans } });
    assert.equal(sub.questions[0].feedback.coinsEarned, expected);
  }
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "log-user" })).wallet.coins, 170);
  const progFinal = await db.collection("dsaLogicalProgress").findOne({ _id: "log-user" });
  assert.equal(progFinal.uniqueSolvedCount, 3);
});

test("6. Account-level wallet persists across joining/leaving/switching groups, enforces member isolation, and gives 0 on Battle loss", async () => {
  const db = createFakeDb({
    groups: [
      { _id: "group-1", name: "Group One", activeDays: [1, 2, 3, 4, 5, 6] },
      { _id: "group-2", name: "Group Two", activeDays: [1, 2, 3, 4, 5, 6] }
    ],
    groupMembers: [
      { _id: "group-1:switcher", groupId: "group-1", userId: "switcher", role: "member", status: "approved" }
    ],
    characterVerseProfiles: [
      { _id: "switcher", wallet: { coins: 40 }, appearance: { selectedCharacterId: "buster-blitz" } },
      { _id: "other-member", wallet: { coins: 10 }, appearance: { selectedCharacterId: "buster-blitz" } }
    ]
  });

  // Member earns +15 in Learning Coach while in group-1
  await creditLearningCoachTopicReward(db, { memberId: "switcher", topicId: "programming-fundamentals", topicNumber: 1 });
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "switcher" })).wallet.coins, 55);

  // Member joins group-2 and leaves group-1 -> wallet balance remains 55 (no reset/transfer/multiplication)
  await db.collection("groupMembers").insertOne({ _id: "group-2:switcher", groupId: "group-2", userId: "switcher", role: "member", status: "approved" });
  await db.collection("groupMembers").deleteOne({ _id: "group-1:switcher" });
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "switcher" })).wallet.coins, 55);

  // Battle loss deducts 10 entry fee and awards 0 win reward; other-member cannot submit to switcher's match (IDOR)
  const loseSvc = createBattleService({
    db,
    evaluateRunner: async () => ({ allPassed: false, passedCount: 0, totalCount: 4, avgRuntimeMs: 90, results: [] })
  });
  const match = await loseSvc.createMatch({ userId: "switcher", userName: "Switcher", difficulty: "Easy", language: "python3" });
  await assert.rejects(
    () => loseSvc.submitRound({ matchId: match.id, userId: "other-member", language: "python3", sourceCode: "print(1)" }),
    /access|permission|authorized|not found/i
  );
  for (let i = 0; i < 3; i++) {
    await loseSvc.submitRound({ matchId: match.id, userId: "switcher", language: "python3", sourceCode: "wrong()" });
    if (i < 2) await loseSvc.advanceToNextRound({ matchId: match.id, userId: "switcher" });
  }
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "switcher" })).wallet.coins, 45);
  assert.equal((await db.collection("characterVerseProfiles").findOne({ _id: "other-member" })).wallet.coins, 10);
});
