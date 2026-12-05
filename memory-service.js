"use strict";

const crypto = require("node:crypto");
const { generateNumberRushLayout } = require("./games/memory/number-rush/number-layout");
const { calculateAccuracy, isBetterPersonalBest } = require("./games/memory/number-rush/number-scoring");

const DEFAULT_DURATION_SEC = 60;
const TOTAL_NUMBERS = 50;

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

  return {
    startNumberRush,
    beginNumberRush,
    getActiveNumberRush,
    getNumberRush,
    selectNumber,
    timeoutNumberRush,
    cancelNumberRush,
    getPersonalBest
  };
}

module.exports = {
  DEFAULT_DURATION_SEC,
  TOTAL_NUMBERS,
  sanitizeAttempt,
  createMemoryService
};
