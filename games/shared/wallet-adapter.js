"use strict";

const { ensureProfile, publicProfile } = require("../../characterverse-profiles");

/**
 * Server-side entry fee configuration for DSA Battle.
 * Defaults to 0 during Phase 1 development until a production coin price is approved.
 * Override via environment variable DSA_BATTLE_ENTRY_FEE (non-negative integer).
 */
function getBattleEntryFee() {
  const raw = Number.parseInt(process.env.DSA_BATTLE_ENTRY_FEE || "0", 10);
  return Number.isInteger(raw) && raw >= 0 ? raw : 0;
}

function getQuizEntryFee() {
  const raw = Number.parseInt(process.env.DSA_QUIZ_ENTRY_FEE || "0", 10);
  return Number.isInteger(raw) && raw >= 0 ? raw : 0;
}

function getFindBallRewardCoins() {
  const raw = Number.parseInt(process.env.DSA_FIND_BALL_REWARD_COINS || "0", 10);
  return Number.isInteger(raw) && raw >= 0 ? raw : 0;
}

async function getMemberWalletBalance(db, memberId) {
  const profile = await ensureProfile(db.collection("characterVerseProfiles"), memberId);
  return {
    coins: Number(profile?.wallet?.coins || 0),
    profile: publicProfile(profile)
  };
}

/**
 * Atomically and idempotently debits the DSA Battle entry fee from the
 * authenticated member's existing CharacterVerse wallet & ledger.
 */
async function chargeBattleEntryFee(db, { memberId, matchId, fee = getBattleEntryFee(), now = new Date() }) {
  const safeFee = Math.max(0, Number(fee) || 0);
  const profiles = db.collection("characterVerseProfiles");
  const ledger = db.collection("characterVerseRewardLedger");
  const profile = await ensureProfile(profiles, memberId, now);

  if (safeFee === 0) {
    return { ok: true, charged: 0, balance: Number(profile?.wallet?.coins || 0), transactionId: null };
  }

  const transactionId = `dsa-battle:entry:${matchId}`;
  const existingLedger = await ledger.findOne({ _id: transactionId });
  if (existingLedger) {
    return {
      ok: true,
      charged: Math.abs(Number(existingLedger.amount) || 0),
      balance: Number(profile?.wallet?.coins || 0),
      transactionId,
      idempotentReplay: true
    };
  }

  const updated = await profiles.findOneAndUpdate(
    { _id: memberId, "wallet.coins": { $gte: safeFee } },
    { $inc: { "wallet.coins": -safeFee }, $set: { updatedAt: now } },
    { returnDocument: "after" }
  );
  const updatedDoc = updated && "value" in updated ? updated.value : updated;
  if (!updatedDoc) {
    return { ok: false, error: "INSUFFICIENT_COINS", balance: Number(profile?.wallet?.coins || 0), required: safeFee };
  }

  await ledger.updateOne(
    { _id: transactionId },
    {
      $setOnInsert: {
        _id: transactionId,
        transactionId,
        memberId,
        transactionType: "purchase",
        category: "dsa-battle-entry",
        amount: -safeFee,
        status: "applied",
        metadata: { matchId },
        createdAt: now,
        appliedAt: now
      }
    },
    { upsert: true }
  );

  return { ok: true, charged: safeFee, balance: Number(updatedDoc.wallet?.coins || 0), transactionId };
}

/**
 * Refunds a previously charged DSA Battle entry fee if match creation fails.
 */
async function refundBattleEntryFee(db, { memberId, matchId, fee, now = new Date() }) {
  const safeFee = Math.max(0, Number(fee) || 0);
  if (safeFee === 0) return { ok: true, refunded: 0 };

  const profiles = db.collection("characterVerseProfiles");
  const ledger = db.collection("characterVerseRewardLedger");
  const refundTxId = `dsa-battle:refund:${matchId}`;

  const ledgerDoc = {
    _id: refundTxId,
    transactionId: refundTxId,
    memberId,
    transactionType: "reward",
    category: "dsa-battle-refund",
    amount: safeFee,
    status: "applied",
    metadata: { matchId },
    createdAt: now,
    appliedAt: now
  };

  if (typeof db?.client?.startSession === "function") {
    const session = db.client.startSession();
    try {
      let txResult = null;
      await session.withTransaction(async () => {
        const upsertRes = await ledger.updateOne(
          { _id: refundTxId },
          { $setOnInsert: ledgerDoc },
          { upsert: true, session }
        );
        const inserted = upsertRes?.upsertedCount === 1 || Boolean(upsertRes?.upsertedId);
        if (!inserted) {
          const profile = await profiles.findOne({ _id: memberId }, { session });
          txResult = { ok: true, refunded: safeFee, balance: Number(profile?.wallet?.coins || 0), idempotentReplay: true };
          return;
        }
        const updated = await profiles.findOneAndUpdate(
          { _id: memberId },
          { $inc: { "wallet.coins": safeFee }, $set: { updatedAt: now } },
          { returnDocument: "after", session }
        );
        const updatedDoc = updated?.value ?? updated;
        txResult = { ok: true, refunded: safeFee, balance: Number(updatedDoc?.wallet?.coins || 0) };
      });
      return txResult;
    } finally {
      await session.endSession();
    }
  }

  const upsertRes = await ledger.updateOne(
    { _id: refundTxId },
    { $setOnInsert: { ...ledgerDoc, status: "pending", appliedAt: null } },
    { upsert: true }
  );

  const inserted = upsertRes?.upsertedCount === 1 || Boolean(upsertRes?.upsertedId);
  if (!inserted) {
    const profile = await ensureProfile(profiles, memberId, now);
    return { ok: true, refunded: safeFee, balance: Number(profile?.wallet?.coins || 0), idempotentReplay: true };
  }

  try {
    const updated = await profiles.findOneAndUpdate(
      { _id: memberId },
      { $inc: { "wallet.coins": safeFee }, $set: { updatedAt: now } },
      { returnDocument: "after" }
    );
    const updatedDoc = updated?.value ?? updated;
    await ledger.updateOne(
      { _id: refundTxId },
      { $set: { status: "applied", appliedAt: now } }
    );
    return { ok: true, refunded: safeFee, balance: Number(updatedDoc?.wallet?.coins || 0) };
  } catch (err) {
    if (typeof ledger.deleteOne === "function") {
      await ledger.deleteOne({ _id: refundTxId, status: "pending" }).catch(() => {});
    }
    throw err;
  }
}

async function chargeQuizEntryFee(db, { memberId, attemptId, fee = getQuizEntryFee(), now = new Date() }) {
  return chargeBattleEntryFee(db, { memberId, matchId: `quiz:${attemptId}`, fee, now });
}

async function refundQuizEntryFee(db, { memberId, attemptId, fee = getQuizEntryFee(), now = new Date() }) {
  return refundBattleEntryFee(db, { memberId, matchId: `quiz:${attemptId}`, fee, now });
}

async function creditFindBallReward(db, { memberId, attemptId, coins = getFindBallRewardCoins(), now = new Date() }) {
  const safeCoins = Math.max(0, Number(coins) || 0);
  if (safeCoins === 0) return { ok: true, credited: 0 };

  const profiles = db.collection("characterVerseProfiles");
  const ledger = db.collection("characterVerseRewardLedger");
  const rewardTxId = `dsa-find-ball:reward:${attemptId}`;
  await ensureProfile(profiles, memberId, now);

  const ledgerDoc = {
    _id: rewardTxId,
    transactionId: rewardTxId,
    memberId,
    transactionType: "reward",
    category: "dsa-find-ball-reward",
    amount: safeCoins,
    status: "applied",
    metadata: { attemptId },
    createdAt: now,
    appliedAt: now
  };

  if (typeof db?.client?.startSession === "function") {
    const session = db.client.startSession();
    try {
      let txRes = null;
      await session.withTransaction(async () => {
        const upsertRes = await ledger.updateOne({ _id: rewardTxId }, { $setOnInsert: ledgerDoc }, { upsert: true, session });
        const inserted = upsertRes?.upsertedCount === 1 || Boolean(upsertRes?.upsertedId);
        if (!inserted) {
          const prof = await profiles.findOne({ _id: memberId }, { session });
          txRes = { ok: true, credited: safeCoins, balance: Number(prof?.wallet?.coins || 0), idempotentReplay: true };
          return;
        }
        const updated = await profiles.findOneAndUpdate(
          { _id: memberId },
          { $inc: { "wallet.coins": safeCoins }, $set: { updatedAt: now } },
          { returnDocument: "after", session }
        );
        const updatedDoc = updated?.value ?? updated;
        txRes = { ok: true, credited: safeCoins, balance: Number(updatedDoc?.wallet?.coins || 0) };
      });
      return txRes;
    } finally {
      await session.endSession();
    }
  }

  const upsertRes = await ledger.updateOne(
    { _id: rewardTxId },
    { $setOnInsert: { ...ledgerDoc, status: "pending", appliedAt: null } },
    { upsert: true }
  );
  const inserted = upsertRes?.upsertedCount === 1 || Boolean(upsertRes?.upsertedId);
  if (!inserted) {
    const prof = await ensureProfile(profiles, memberId, now);
    return { ok: true, credited: safeCoins, balance: Number(prof?.wallet?.coins || 0), idempotentReplay: true };
  }
  const updated = await profiles.findOneAndUpdate(
    { _id: memberId },
    { $inc: { "wallet.coins": safeCoins }, $set: { updatedAt: now } },
    { returnDocument: "after" }
  );
  const updatedDoc = updated?.value ?? updated;
  await ledger.updateOne({ _id: rewardTxId }, { $set: { status: "applied", appliedAt: now } });
  return { ok: true, credited: safeCoins, balance: Number(updatedDoc?.wallet?.coins || 0) };
}

async function creditLogicalSolveReward(db, { memberId, questionId, attemptId, coins = 0, dailyCap = 100, now = new Date() }) {
  const safeCoins = Math.max(0, Math.floor(Number(coins) || 0));
  const profiles = db.collection("characterVerseProfiles");
  const ledger = db.collection("characterVerseRewardLedger");
  const profile = await ensureProfile(profiles, memberId, now);
  const currentBalance = Number(profile?.wallet?.coins || 0);

  if (safeCoins === 0) {
    return { ok: true, credited: 0, balance: currentBalance, transactionId: null };
  }

  const rewardTxId = `dsa-logical:solve:${memberId}:${questionId}`;
  const existing = await ledger.findOne({ _id: rewardTxId });
  if (existing) {
    return {
      ok: true,
      credited: 0,
      alreadyRewarded: true,
      balance: currentBalance,
      transactionId: rewardTxId
    };
  }

  const safeCap = Math.max(0, Number(dailyCap) || 0);
  if (safeCap > 0) {
    const startOfDay = new Date(now);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const todayEntries = await ledger.find({
      memberId,
      category: "dsa-logical-reward"
    }).toArray();
    const earnedToday = todayEntries
      .filter((e) => e.status === "applied" && e.createdAt && new Date(e.createdAt) >= startOfDay)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    if (earnedToday + safeCoins > safeCap) {
      return {
        ok: true,
        credited: 0,
        capReached: true,
        dailyCap: safeCap,
        earnedToday,
        balance: currentBalance,
        transactionId: null
      };
    }
  }

  const ledgerDoc = {
    _id: rewardTxId,
    transactionId: rewardTxId,
    memberId,
    transactionType: "reward",
    category: "dsa-logical-reward",
    amount: safeCoins,
    status: "applied",
    metadata: { questionId, attemptId },
    createdAt: now,
    appliedAt: now
  };

  if (typeof db?.client?.startSession === "function") {
    const session = db.client.startSession();
    try {
      let txRes = null;
      await session.withTransaction(async () => {
        const upsertRes = await ledger.updateOne({ _id: rewardTxId }, { $setOnInsert: ledgerDoc }, { upsert: true, session });
        const inserted = upsertRes?.upsertedCount === 1 || Boolean(upsertRes?.upsertedId);
        if (!inserted) {
          const prof = await profiles.findOne({ _id: memberId }, { session });
          txRes = { ok: true, credited: 0, alreadyRewarded: true, balance: Number(prof?.wallet?.coins || 0), transactionId: rewardTxId };
          return;
        }
        const updated = await profiles.findOneAndUpdate(
          { _id: memberId },
          { $inc: { "wallet.coins": safeCoins }, $set: { updatedAt: now } },
          { returnDocument: "after", session }
        );
        const updatedDoc = updated?.value ?? updated;
        txRes = { ok: true, credited: safeCoins, balance: Number(updatedDoc?.wallet?.coins || 0), transactionId: rewardTxId };
      });
      return txRes;
    } finally {
      await session.endSession();
    }
  }

  const upsertRes = await ledger.updateOne(
    { _id: rewardTxId },
    { $setOnInsert: { ...ledgerDoc, status: "pending", appliedAt: null } },
    { upsert: true }
  );
  const inserted = upsertRes?.upsertedCount === 1 || Boolean(upsertRes?.upsertedId);
  if (!inserted) {
    const prof = await ensureProfile(profiles, memberId, now);
    return { ok: true, credited: 0, alreadyRewarded: true, balance: Number(prof?.wallet?.coins || 0), transactionId: rewardTxId };
  }
  const updated = await profiles.findOneAndUpdate(
    { _id: memberId },
    { $inc: { "wallet.coins": safeCoins }, $set: { updatedAt: now } },
    { returnDocument: "after" }
  );
  const updatedDoc = updated?.value ?? updated;
  await ledger.updateOne({ _id: rewardTxId }, { $set: { status: "applied", appliedAt: now } });
  return { ok: true, credited: safeCoins, balance: Number(updatedDoc?.wallet?.coins || 0), transactionId: rewardTxId };
}

async function chargeLogicalSolutionUnlock(db, { memberId, questionId, cost = 0, now = new Date() }) {
  const safeCost = Math.max(0, Math.floor(Number(cost) || 0));
  const profiles = db.collection("characterVerseProfiles");
  const ledger = db.collection("characterVerseRewardLedger");
  const profile = await ensureProfile(profiles, memberId, now);
  const currentBalance = Number(profile?.wallet?.coins || 0);

  if (safeCost === 0) {
    return { ok: true, charged: 0, balance: currentBalance, transactionId: null };
  }

  const unlockTxId = `dsa-logical:unlock:${memberId}:${questionId}`;
  const existingLedger = await ledger.findOne({ _id: unlockTxId });
  if (existingLedger && existingLedger.status === "applied") {
    return {
      ok: true,
      charged: 0,
      alreadyUnlocked: true,
      balance: currentBalance,
      transactionId: unlockTxId
    };
  }

  const ledgerDoc = {
    _id: unlockTxId,
    transactionId: unlockTxId,
    memberId,
    transactionType: "purchase",
    category: "dsa-logical-solution-unlock",
    amount: -safeCost,
    status: "applied",
    metadata: { questionId },
    createdAt: now,
    appliedAt: now
  };

  if (typeof db?.client?.startSession === "function") {
    const session = db.client.startSession();
    try {
      let txRes = null;
      await session.withTransaction(async () => {
        const existingInTx = await ledger.findOne({ _id: unlockTxId }, { session });
        if (existingInTx && existingInTx.status === "applied") {
          const prof = await profiles.findOne({ _id: memberId }, { session });
          txRes = { ok: true, charged: 0, alreadyUnlocked: true, balance: Number(prof?.wallet?.coins || 0), transactionId: unlockTxId };
          return;
        }
        const updated = await profiles.findOneAndUpdate(
          { _id: memberId, "wallet.coins": { $gte: safeCost } },
          { $inc: { "wallet.coins": -safeCost }, $set: { updatedAt: now } },
          { returnDocument: "after", session }
        );
        const updatedDoc = updated && "value" in updated ? updated.value : updated;
        if (!updatedDoc) {
          const prof = await profiles.findOne({ _id: memberId }, { session });
          txRes = { ok: false, error: "INSUFFICIENT_COINS", balance: Number(prof?.wallet?.coins || 0), required: safeCost };
          return;
        }
        await ledger.updateOne({ _id: unlockTxId }, { $setOnInsert: ledgerDoc }, { upsert: true, session });
        txRes = { ok: true, charged: safeCost, balance: Number(updatedDoc?.wallet?.coins || 0), transactionId: unlockTxId };
      });
      return txRes;
    } finally {
      await session.endSession();
    }
  }

  const updated = await profiles.findOneAndUpdate(
    { _id: memberId, "wallet.coins": { $gte: safeCost } },
    { $inc: { "wallet.coins": -safeCost }, $set: { updatedAt: now } },
    { returnDocument: "after" }
  );
  const updatedDoc = updated && "value" in updated ? updated.value : updated;
  if (!updatedDoc) {
    return { ok: false, error: "INSUFFICIENT_COINS", balance: currentBalance, required: safeCost };
  }

  await ledger.updateOne(
    { _id: unlockTxId },
    { $setOnInsert: ledgerDoc },
    { upsert: true }
  );
  return { ok: true, charged: safeCost, balance: Number(updatedDoc?.wallet?.coins || 0), transactionId: unlockTxId };
}

module.exports = {
  getBattleEntryFee,
  getQuizEntryFee,
  getFindBallRewardCoins,
  getMemberWalletBalance,
  chargeBattleEntryFee,
  refundBattleEntryFee,
  chargeQuizEntryFee,
  refundQuizEntryFee,
  creditFindBallReward,
  creditLogicalSolveReward,
  chargeLogicalSolutionUnlock
};
