"use strict";

const crypto = require("node:crypto");
const { generateNumberRushLayout } = require("./games/memory/number-rush/number-layout");
const { calculateAccuracy, isBetterPersonalBest } = require("./games/memory/number-rush/number-scoring");
const { CUP_DIFFICULTY_CONFIG, normalizeCupDifficulty, generateCupGameConfig } = require("./games/memory/find-the-ball/cup-engine");
const { getFindBallRewardCoins, creditFindBallReward, creditNumberRushMilestones } = require("./games/shared/wallet-adapter");

const DEFAULT_DURATION_SEC = 60;
const TOTAL_NUMBERS = 50;

function sanitizeCupAttempt(doc, personalBest = null, now = new Date(), { includePreviewBall = false } = {}) {
  if (!doc) return null;
  const isFinal = doc.status === "completed" || doc.status === "timed_out" || doc.status === "cancelled";
  const selections = doc.selections || {};

  return {
    id: doc._id,
    status: doc.status,
    difficulty: doc.difficulty,
    config: doc.config,
    totalRows: (doc.rows || []).length,
    selections: Object.entries(selections).map(([rowId, sel]) => ({
      rowId: Number(rowId),
      selectedSlot: sel.selectedSlot,
      selectedCupId: sel.selectedCupId
    })),
    rows: (doc.rows || []).map(r => ({
      rowId: r.rowId,
      cups: r.cups,
      swaps: r.swaps,
      ...(includePreviewBall && !isFinal ? { previewBallCupId: r.ballUnderCupId } : {})
      // CRITICAL: finalSlots, finalBallSlot, and ballUnderCupId are omitted until finalization
    })),
    ...(isFinal
      ? {
          correctRows: doc.correctRows || 0,
          incorrectRows: doc.incorrectRows || 0,
          accuracy: doc.accuracy || 0,
          points: doc.points || 0,
          timeUsedMs: doc.timeUsedMs || 0,
          rewardCoins: doc.rewardCoins || 0,
          isPersonalBest: Boolean(doc.isPersonalBest),
          reveal: (doc.rows || []).map(r => {
            const sel = selections[String(r.rowId)] || null;
            const selectedSlot = sel ? sel.selectedSlot : null;
            const selectedCupId = sel ? sel.selectedCupId : null;
            return {
              rowId: r.rowId,
              ballUnderCupId: r.ballUnderCupId,
              finalBallSlot: r.finalBallSlot,
              finalSlots: r.finalSlots,
              selectedSlot,
              selectedCupId,
              isCorrect: selectedCupId === r.ballUnderCupId
            };
          })
        }
      : {}),
    personalBest: personalBest || doc.personalBestSnapshot || null,
    serverNow: new Date(now).toISOString(),
    startedAt: doc.startedAt ? new Date(doc.startedAt).toISOString() : null,
    endsAt: doc.endsAt ? new Date(doc.endsAt).toISOString() : null,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    entryFee: 0
  };
}

function sanitizeAttempt(doc, personalBest = null, now = new Date()) {
  if (!doc) return null;
  const isFinal = doc.status === "completed" || doc.status === "timed_out" || doc.status === "cancelled";
  return {
    id: doc._id,
    status: doc.status,
    durationSec: doc.durationSec || DEFAULT_DURATION_SEC,
    totalNumbers: TOTAL_NUMBERS,
    currentTarget: doc.currentTarget || 1,
    completedCount: doc.completedCount || 0,
    mistakeCount: doc.mistakeCount || 0,
    accuracy: isFinal ? doc.accuracy : calculateAccuracy(doc.completedCount || 0, doc.mistakeCount || 0),
    timeUsedMs: isFinal ? doc.timeUsedMs : null,
    remainingMs: isFinal ? doc.remainingMs : null,
    isPersonalBest: Boolean(doc.isPersonalBest),
    personalBest: personalBest || doc.personalBestSnapshot || null,
    layout: doc.layout || [],
    serverNow: new Date(now).toISOString(),
    startedAt: doc.startedAt ? new Date(doc.startedAt).toISOString() : null,
    endsAt: doc.endsAt ? new Date(doc.endsAt).toISOString() : null,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    entryFee: 0
  };
}

function createMemoryService({ db, now = () => new Date(), durationSec = DEFAULT_DURATION_SEC } = {}) {
  const attemptsCol = () => db.collection("dsaNumberRushAttempts");
  let indexed = false;

  async function ensureIndexes() {
    if (indexed || !db) return;
    indexed = true;
    const col = attemptsCol();
    if (typeof col.createIndex === "function") {
      await col.createIndex({ userId: 1, status: 1 }).catch(() => {});
      await col.createIndex({ userId: 1, createdAt: -1 }).catch(() => {});
    }
  }

  async function requireOwnedAttempt(attemptId, userId) {
    if (!attemptId || !/^nr-[a-z0-9-]{8,64}$/i.test(String(attemptId))) {
      const err = new Error("Number Rush attempt not found.");
      err.status = 404;
      throw err;
    }
    const doc = await attemptsCol().findOne({ _id: attemptId });
    if (!doc) {
      const err = new Error("Number Rush attempt not found.");
      err.status = 404;
      throw err;
    }
    if (doc.userId !== userId) {
      const err = new Error("You do not have access to this Number Rush attempt.");
      err.status = 403;
      throw err;
    }
    return doc;
  }

  async function getPersonalBest({ userId, excludeAttemptId = null }) {
    const cursor = attemptsCol().find({ userId });
    const list = typeof cursor.toArray === "function" ? await cursor.toArray() : [];
    let best = null;
    for (const item of list) {
      if (excludeAttemptId && item._id === excludeAttemptId) continue;
      if (item.status !== "completed" && item.status !== "timed_out") continue;
      const summary = {
        attemptId: item._id,
        status: item.status,
        completedCount: item.completedCount || 0,
        mistakeCount: item.mistakeCount || 0,
        timeUsedMs: item.timeUsedMs ?? (item.durationSec || durationSec) * 1000,
        accuracy: item.accuracy ?? 0
      };
      if (isBetterPersonalBest(summary, best)) best = summary;
    }
    return best;
  }

  async function finalizeAttempt(doc, status, ts) {
    const durationMs = (doc.durationSec || durationSec) * 1000;
    const startedMs = doc.startedAt ? new Date(doc.startedAt).getTime() : ts.getTime();
    const rawElapsed = Math.max(0, ts.getTime() - startedMs);
    const timeUsedMs = status === "timed_out" ? durationMs : Math.min(durationMs, Math.max(100, rawElapsed));
    const remainingMs = Math.max(0, durationMs - timeUsedMs);
    const completedCount = doc.completedCount || 0;
    const mistakeCount = doc.mistakeCount || 0;
    const accuracy = calculateAccuracy(completedCount, mistakeCount);

    const prevBest = await getPersonalBest({ userId: doc.userId, excludeAttemptId: doc._id });
    const currentSummary = {
      attemptId: doc._id,
      status,
      completedCount,
      mistakeCount,
      timeUsedMs,
      accuracy
    };
    const isPB = (status === "completed" || completedCount > 0) && isBetterPersonalBest(currentSummary, prevBest);
    const bestAfter = isPB ? currentSummary : prevBest;

    const writeRes = await attemptsCol().updateOne(
      { _id: doc._id, status: doc.status },
      {
        $set: {
          status,
          timeUsedMs,
          remainingMs,
          accuracy,
          isPersonalBest: isPB,
          personalBestSnapshot: bestAfter,
          completedAt: ts,
          updatedAt: ts
        }
      }
    );

    if (writeRes?.matchedCount && (status === "completed" || status === "timed_out") && completedCount >= 40) {
      const milestoneRes = await creditNumberRushMilestones(db, {
        memberId: doc.userId,
        attemptId: doc._id,
        score: completedCount,
        now: ts
      }).catch(() => null);
      if (milestoneRes) {
        await attemptsCol().updateOne(
          { _id: doc._id },
          {
            $set: {
              rewardCoins: milestoneRes.credited || 0,
              milestonesAwarded: milestoneRes.milestonesAwarded || []
            }
          }
        ).catch(() => {});
      }
    }

    const updated = await attemptsCol().findOne({ _id: doc._id });
    return {
      attempt: sanitizeAttempt(updated, bestAfter, ts),
      finalizedNow: Boolean(writeRes?.matchedCount)
    };
  }

  async function syncTimeoutIfExpired(doc) {
    if (!doc) return null;
    const ts = now();
    if (doc.status === "playing" && doc.endsAt && ts.getTime() >= new Date(doc.endsAt).getTime()) {
      const res = await finalizeAttempt(doc, "timed_out", new Date(doc.endsAt));
      return res.attempt;
    }
    const pb = await getPersonalBest({ userId: doc.userId });
    return sanitizeAttempt(doc, pb, ts);
  }

  async function startNumberRush({ userId, userName = "Challenger", idempotencyKey = null }) {
    await ensureIndexes();
    const ts = now();
    const attemptId = idempotencyKey && /^[a-z0-9-]{8,64}$/i.test(String(idempotencyKey))
      ? `nr-${String(idempotencyKey).toLowerCase()}`
      : `nr-${crypto.randomUUID()}`;

    const existingIdem = await attemptsCol().findOne({ _id: attemptId });
    if (existingIdem) {
      if (existingIdem.userId !== userId) {
        const err = new Error("Forbidden attempt identifier.");
        err.status = 403;
        throw err;
      }
      return syncTimeoutIfExpired(existingIdem);
    }

    // Prevent multiple simultaneous active attempts for the same user
    const activePlaying = await attemptsCol().findOne({ userId, status: "playing" });
    if (activePlaying) {
      const synced = await syncTimeoutIfExpired(activePlaying);
      if (synced?.status === "playing") return synced;
    }
    const activeReady = await attemptsCol().findOne({ userId, status: "ready" });
    if (activeReady) {
      return syncTimeoutIfExpired(activeReady);
    }

    const layout = generateNumberRushLayout();
    const doc = {
      _id: attemptId,
      userId,
      userName,
      status: "ready",
      durationSec,
      currentTarget: 1,
      completedCount: 0,
      mistakeCount: 0,
      accuracy: 0,
      timeUsedMs: null,
      remainingMs: null,
      isPersonalBest: false,
      layout,
      startedAt: null,
      endsAt: null,
      completedAt: null,
      createdAt: ts,
      updatedAt: ts
    };

    await attemptsCol().insertOne(doc);
    const pb = await getPersonalBest({ userId });
    return sanitizeAttempt(doc, pb, ts);
  }

  async function beginNumberRush({ attemptId, userId }) {
    const doc = await requireOwnedAttempt(attemptId, userId);
    if (doc.status !== "ready") {
      return syncTimeoutIfExpired(doc);
    }
    const ts = now();
    const endsAt = new Date(ts.getTime() + (doc.durationSec || durationSec) * 1000);
    await attemptsCol().updateOne(
      { _id: doc._id, userId, status: "ready" },
      { $set: { status: "playing", startedAt: ts, endsAt, updatedAt: ts } }
    );
    const updated = await attemptsCol().findOne({ _id: doc._id });
    const pb = await getPersonalBest({ userId });
    return sanitizeAttempt(updated, pb, ts);
  }

  async function getActiveNumberRush({ userId }) {
    const playing = await attemptsCol().findOne({ userId, status: "playing" });
    if (playing) {
      const synced = await syncTimeoutIfExpired(playing);
      if (synced?.status === "playing") return synced;
    }
    const ready = await attemptsCol().findOne({ userId, status: "ready" });
    if (ready) return syncTimeoutIfExpired(ready);
    return null;
  }

  async function getNumberRush({ attemptId, userId }) {
    const doc = await requireOwnedAttempt(attemptId, userId);
    return syncTimeoutIfExpired(doc);
  }

  async function selectNumber({ attemptId, userId, value }) {
    const ts = now();
    const doc = await requireOwnedAttempt(attemptId, userId);

    if (doc.status !== "playing") {
      const err = new Error("Number Rush attempt is not active.");
      err.status = 409;
      err.code = "ATTEMPT_NOT_ACTIVE";
      throw err;
    }

    if (doc.endsAt && ts.getTime() >= new Date(doc.endsAt).getTime() + 500) {
      const res = await finalizeAttempt(doc, "timed_out", new Date(doc.endsAt));
      return { attempt: res.attempt, outcome: "timed_out" };
    }

    const num = Number(value);
    if (!Number.isInteger(num) || num < 1 || num > TOTAL_NUMBERS) {
      const err = new Error("Selected number must be an integer between 1 and 50.");
      err.status = 400;
      throw err;
    }

    if (num !== doc.currentTarget) {
      await attemptsCol().updateOne(
        { _id: doc._id, userId, status: "playing" },
        { $inc: { mistakeCount: 1 }, $set: { updatedAt: ts } }
      );
      const updated = await attemptsCol().findOne({ _id: doc._id });
      const pb = await getPersonalBest({ userId });
      return {
        attempt: sanitizeAttempt(updated, pb, ts),
        outcome: "incorrect",
        selectedValue: num
      };
    }

    const nextCompleted = (doc.completedCount || 0) + 1;
    const nextTarget = doc.currentTarget + 1;
    const isLast = num === TOTAL_NUMBERS;

    const writeRes = await attemptsCol().updateOne(
      { _id: doc._id, userId, status: "playing", currentTarget: doc.currentTarget },
      {
        $set: {
          completedCount: nextCompleted,
          currentTarget: isLast ? TOTAL_NUMBERS : nextTarget,
          updatedAt: ts
        }
      }
    );

    if (!writeRes?.matchedCount) {
      const fresh = await attemptsCol().findOne({ _id: doc._id });
      const pb = await getPersonalBest({ userId });
      return { attempt: sanitizeAttempt(fresh, pb, ts), outcome: "stale" };
    }

    const updated = await attemptsCol().findOne({ _id: doc._id });
    if (isLast) {
      const res = await finalizeAttempt(updated, "completed", ts);
      return { attempt: res.attempt, outcome: "completed", selectedValue: num };
    }

    const pb = await getPersonalBest({ userId });
    return {
      attempt: sanitizeAttempt(updated, pb, ts),
      outcome: "correct",
      selectedValue: num
    };
  }

  async function timeoutNumberRush({ attemptId, userId }) {
    const doc = await requireOwnedAttempt(attemptId, userId);
    if (doc.status !== "playing") {
      return syncTimeoutIfExpired(doc);
    }
    const ts = now();
    if (doc.endsAt && ts.getTime() + 500 < new Date(doc.endsAt).getTime()) {
      const err = new Error("Number Rush timer has not expired yet.");
      err.status = 409;
      err.code = "TIMER_STILL_ACTIVE";
      throw err;
    }
    const res = await finalizeAttempt(doc, "timed_out", doc.endsAt ? new Date(doc.endsAt) : ts);
    return res.attempt;
  }

  async function cancelNumberRush({ attemptId, userId }) {
    const doc = await requireOwnedAttempt(attemptId, userId);
    if (doc.status !== "ready" && doc.status !== "playing") {
      return syncTimeoutIfExpired(doc);
    }
    const ts = now();
    const res = await finalizeAttempt(doc, "cancelled", ts);
    return res.attempt;
  }

  // --- FIND THE BALL (CUP TRACKING) ---
  const cupAttemptsCol = () => db.collection("dsaCupTrackingAttempts");

  async function requireOwnedCupAttempt(attemptId, userId) {
    if (!attemptId || !/^cup-[a-z0-9-]{8,64}$/i.test(String(attemptId))) {
      const err = new Error("Find the Ball attempt not found.");
      err.status = 404;
      throw err;
    }
    const doc = await cupAttemptsCol().findOne({ _id: attemptId });
    if (!doc) {
      const err = new Error("Find the Ball attempt not found.");
      err.status = 404;
      throw err;
    }
    if (doc.userId !== userId) {
      const err = new Error("You do not have access to this Find the Ball attempt.");
      err.status = 403;
      throw err;
    }
    return doc;
  }

  async function getCupPersonalBest({ userId, excludeAttemptId = null } = {}) {
    const cursor = cupAttemptsCol().find({ userId });
    const list = typeof cursor.toArray === "function" ? await cursor.toArray() : [];
    let best = null;
    for (const item of list) {
      if (excludeAttemptId && item._id === excludeAttemptId) continue;
      if (item.status !== "completed" && item.status !== "timed_out") continue;
      const summary = {
        attemptId: item._id,
        difficulty: item.difficulty,
        points: item.points || 0,
        accuracy: item.accuracy || 0,
        correctRows: item.correctRows || 0,
        totalRows: (item.rows || []).length,
        timeUsedMs: item.timeUsedMs || 0
      };
      if (
        !best ||
        summary.points > best.points ||
        (summary.points === best.points && summary.timeUsedMs < best.timeUsedMs)
      ) {
        best = summary;
      }
    }
    return best;
  }

  async function finalizeCupAttempt(doc, status, ts) {
    const selections = doc.selections || {};
    const rows = doc.rows || [];
    let correctRows = 0;
    let incorrectRows = 0;

    for (const r of rows) {
      const sel = selections[String(r.rowId)];
      if (sel && sel.selectedCupId === r.ballUnderCupId) correctRows += 1;
      else incorrectRows += 1;
    }

    const totalRows = Math.max(1, rows.length);
    const accuracy = Math.round((correctRows / totalRows) * 10000) / 100;
    const points = Math.round((correctRows / totalRows) * 100);
    const maxMs = (doc.config?.overallTargetSec || 20) * 1000;
    const startedMs = doc.startedAt ? new Date(doc.startedAt).getTime() : ts.getTime();
    const timeUsedMs = status === "timed_out" ? maxMs : Math.min(maxMs, Math.max(200, ts.getTime() - startedMs));

    const prevBest = await getCupPersonalBest({ userId: doc.userId, excludeAttemptId: doc._id });
    const summary = { attemptId: doc._id, difficulty: doc.difficulty, points, accuracy, correctRows, totalRows, timeUsedMs };
    const isPB = points > 0 && (!prevBest || points > prevBest.points || (points === prevBest.points && timeUsedMs < prevBest.timeUsedMs));
    const bestAfter = isPB ? summary : prevBest;

    const configuredReward = getFindBallRewardCoins(doc.difficulty);
    const rewardCoins = status === "completed" && correctRows === totalRows && configuredReward > 0 ? configuredReward : 0;

    const writeRes = await cupAttemptsCol().updateOne(
      { _id: doc._id, status: doc.status },
      {
        $set: {
          status,
          correctRows,
          incorrectRows,
          accuracy,
          points,
          timeUsedMs,
          rewardCoins,
          isPersonalBest: isPB,
          personalBestSnapshot: bestAfter,
          completedAt: ts,
          updatedAt: ts
        }
      }
    );

    if (writeRes?.matchedCount && rewardCoins > 0) {
      await creditFindBallReward(db, {
        memberId: doc.userId,
        attemptId: doc._id,
        difficulty: doc.difficulty,
        coins: rewardCoins,
        now: ts
      }).catch(() => {});
    }

    const updated = await cupAttemptsCol().findOne({ _id: doc._id });
    return sanitizeCupAttempt(updated, bestAfter, ts);
  }

  async function syncCupTimeoutIfExpired(doc, opts = {}) {
    if (!doc) return null;
    const ts = now();
    if (doc.status === "selection" && doc.endsAt && ts.getTime() >= new Date(doc.endsAt).getTime()) {
      return finalizeCupAttempt(doc, "timed_out", new Date(doc.endsAt));
    }
    const pb = await getCupPersonalBest({ userId: doc.userId });
    return sanitizeCupAttempt(doc, pb, ts, opts);
  }

  async function startCupAttempt({ userId, userName = "Challenger", difficulty = "Easy", idempotencyKey = null }) {
    await ensureIndexes();
    const ts = now();
    const cleanDiff = normalizeCupDifficulty(difficulty);
    const attemptId = idempotencyKey && /^[a-z0-9-]{8,64}$/i.test(String(idempotencyKey))
      ? `cup-${String(idempotencyKey).toLowerCase()}`
      : `cup-${crypto.randomUUID()}`;

    const existingIdem = await cupAttemptsCol().findOne({ _id: attemptId });
    if (existingIdem) {
      if (existingIdem.userId !== userId) {
        const err = new Error("Forbidden attempt identifier.");
        err.status = 403;
        throw err;
      }
      return syncCupTimeoutIfExpired(existingIdem, { includePreviewBall: existingIdem.status === "ready" });
    }

    const activeSel = await cupAttemptsCol().findOne({ userId, status: "selection" });
    if (activeSel) {
      const synced = await syncCupTimeoutIfExpired(activeSel);
      if (synced?.status === "selection") return synced;
    }

    const generated = generateCupGameConfig(cleanDiff);
    const doc = {
      _id: attemptId,
      userId,
      userName,
      status: "ready",
      difficulty: cleanDiff,
      config: generated.config,
      rows: generated.rows,
      selections: {},
      startedAt: null,
      endsAt: null,
      completedAt: null,
      createdAt: ts,
      updatedAt: ts
    };
    await cupAttemptsCol().insertOne(doc);
    const pb = await getCupPersonalBest({ userId });
    return sanitizeCupAttempt(doc, pb, ts, { includePreviewBall: true });
  }

  async function beginCupAttempt({ attemptId, userId }) {
    const doc = await requireOwnedCupAttempt(attemptId, userId);
    if (doc.status !== "ready") {
      return syncCupTimeoutIfExpired(doc);
    }
    const ts = now();
    const targetMs = (doc.config?.overallTargetSec || 20) * 1000;
    const endsAt = new Date(ts.getTime() + targetMs);
    await cupAttemptsCol().updateOne(
      { _id: doc._id, userId, status: "ready" },
      { $set: { status: "selection", startedAt: ts, endsAt, updatedAt: ts } }
    );
    const updated = await cupAttemptsCol().findOne({ _id: doc._id });
    const pb = await getCupPersonalBest({ userId });
    return sanitizeCupAttempt(updated, pb, ts, { includePreviewBall: true });
  }

  async function getActiveCupAttempt({ userId }) {
    const sel = await cupAttemptsCol().findOne({ userId, status: "selection" });
    if (sel) {
      const synced = await syncCupTimeoutIfExpired(sel);
      if (synced?.status === "selection") return synced;
    }
    return null;
  }

  async function getCupAttempt({ attemptId, userId }) {
    const doc = await requireOwnedCupAttempt(attemptId, userId);
    return syncCupTimeoutIfExpired(doc, { includePreviewBall: doc.status === "ready" });
  }

  async function selectCup({ attemptId, userId, rowId, selectedSlot }) {
    const ts = now();
    const doc = await requireOwnedCupAttempt(attemptId, userId);
    if (doc.status !== "selection") {
      const err = new Error("Find the Ball attempt is not accepting selections.");
      err.status = 409;
      err.code = "ATTEMPT_NOT_ACTIVE";
      throw err;
    }

    if (doc.endsAt && ts.getTime() >= new Date(doc.endsAt).getTime() + 500) {
      return finalizeCupAttempt(doc, "timed_out", new Date(doc.endsAt));
    }

    const rId = Number(rowId);
    const slot = Number(selectedSlot);
    const row = (doc.rows || []).find(r => r.rowId === rId);
    if (!row) {
      const err = new Error("Invalid rowId.");
      err.status = 400;
      throw err;
    }
    if (!Number.isInteger(slot) || slot < 0 || slot > 2) {
      const err = new Error("selectedSlot must be 0, 1, or 2.");
      err.status = 400;
      throw err;
    }
    if (doc.selections?.[String(rId)]) {
      const err = new Error(`Row ${rId} has already been selected.`);
      err.status = 409;
      err.code = "DUPLICATE_ROW_SELECTION";
      throw err;
    }

    const selectedCupId = row.finalSlots.find(c => c.slot === slot)?.cupId || null;
    const nextSelections = {
      ...(doc.selections || {}),
      [String(rId)]: { rowId: rId, selectedSlot: slot, selectedCupId, selectedAt: ts }
    };

    const writeRes = await cupAttemptsCol().updateOne(
      { _id: doc._id, userId, status: "selection" },
      { $set: { [`selections.${rId}`]: nextSelections[String(rId)], updatedAt: ts } }
    );
    if (!writeRes?.matchedCount) {
      const fresh = await cupAttemptsCol().findOne({ _id: doc._id });
      return syncCupTimeoutIfExpired(fresh);
    }

    const updated = await cupAttemptsCol().findOne({ _id: doc._id });
    const allSelected = (updated.rows || []).every(r => Boolean(updated.selections?.[String(r.rowId)]));
    if (allSelected) {
      return finalizeCupAttempt(updated, "completed", ts);
    }

    const pb = await getCupPersonalBest({ userId });
    return sanitizeCupAttempt(updated, pb, ts);
  }

  async function timeoutCupAttempt({ attemptId, userId }) {
    const doc = await requireOwnedCupAttempt(attemptId, userId);
    if (doc.status !== "selection") {
      return syncCupTimeoutIfExpired(doc);
    }
    const ts = now();
    if (doc.endsAt && ts.getTime() + 500 < new Date(doc.endsAt).getTime()) {
      const err = new Error("Find the Ball timer has not expired yet.");
      err.status = 409;
      err.code = "TIMER_STILL_ACTIVE";
      throw err;
    }
    return finalizeCupAttempt(doc, "timed_out", doc.endsAt ? new Date(doc.endsAt) : ts);
  }

  async function cancelCupAttempt({ attemptId, userId }) {
    const doc = await requireOwnedCupAttempt(attemptId, userId);
    if (doc.status !== "ready" && doc.status !== "selection") {
      return syncCupTimeoutIfExpired(doc);
    }
    return finalizeCupAttempt(doc, "cancelled", now());
  }

  return {
    startNumberRush,
    beginNumberRush,
    getActiveNumberRush,
    getNumberRush,
    selectNumber,
    timeoutNumberRush,
    cancelNumberRush,
    getPersonalBest,
    startCupAttempt,
    beginCupAttempt,
    getActiveCupAttempt,
    getCupAttempt,
    selectCup,
    timeoutCupAttempt,
    cancelCupAttempt,
    getCupPersonalBest
  };
}

module.exports = {
  DEFAULT_DURATION_SEC,
  TOTAL_NUMBERS,
  sanitizeAttempt,
  createMemoryService
};
