"use strict";

const crypto = require("node:crypto");
const {
  QUIZ_DIFFICULTIES,
  QUIZ_TOPICS,
  QUIZ_STATUSES,
  QUIZ_TYPES,
  normalizeEnum,
  validateQuestionInput,
  parseImportPayload,
  toCsvQuestions
} = require("./question-validation");
const { ensureInitialQuizBank } = require("./seed-questions");

function createQuestionBankService({ db, now = () => new Date() }) {
  const col = () => db.collection("dsaQuizQuestions");
  let seededPromise = null;

  async function ensureSeeded() {
    if (!seededPromise) {
      seededPromise = ensureInitialQuizBank(db, now).catch(err => {
        seededPromise = null;
        throw err;
      });
    }
    return seededPromise;
  }

  async function findAll(filter = {}) {
    await ensureSeeded();
    const cursor = col().find(filter);
    return typeof cursor.toArray === "function" ? cursor.toArray() : [];
  }

  async function getStats() {
    const all = await findAll({});
    const counts = { total: all.length, published: 0, draft: 0, review: 0, archived: 0 };
    const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
    const byTopic = {};
    for (const t of QUIZ_TOPICS) byTopic[t] = 0;

    for (const q of all) {
      const st = q.status || "draft";
      if (st in counts) counts[st] += 1;
      if (st === "published") {
        if (q.difficulty in byDifficulty) byDifficulty[q.difficulty] += 1;
        if (q.topic in byTopic) byTopic[q.topic] += 1;
      }
    }
    return { counts, byDifficulty, byTopic };
  }

  async function getPublicAvailability({ difficulty = "Medium", mode = "mixed", topic = null, requiredCount = 10 } = {}) {
    const cleanDiff = normalizeEnum(difficulty, QUIZ_DIFFICULTIES, "Medium");
    const cleanMode = String(mode || "mixed").trim().toLowerCase() === "topic" ? "topic" : "mixed";
    const cleanTopic = cleanMode === "topic" ? normalizeEnum(topic, QUIZ_TOPICS) : null;

    const filter = { status: "published", difficulty: cleanDiff };
    if (cleanMode === "topic") {
      if (!cleanTopic) {
        return {
          available: false,
          publishedCount: 0,
          requiredCount,
          difficulty: cleanDiff,
          mode: cleanMode,
          topic: null,
          reason: "Please select a valid DSA topic."
        };
      }
      filter.topic = cleanTopic;
    }

    const matching = await findAll(filter);
    const publishedCount = matching.length;
    const available = publishedCount >= requiredCount;
    return {
      available,
      publishedCount,
      requiredCount,
      difficulty: cleanDiff,
      mode: cleanMode,
      topic: cleanTopic,
      reason: available
        ? null
        : cleanMode === "topic"
          ? `Only ${publishedCount} published ${cleanDiff} question(s) exist for "${cleanTopic}" (${requiredCount} required). Switch to Mixed Topics or ask an admin to publish more questions.`
          : `Only ${publishedCount} published ${cleanDiff} question(s) exist (${requiredCount} required).`
    };
  }

  async function listQuestions({ status = "", topic = "", difficulty = "", type = "", search = "", page = 1, limit = 20 } = {}) {
    const all = await findAll({});
    const cleanStatus = status ? normalizeEnum(status, QUIZ_STATUSES) : null;
    const cleanTopic = topic ? normalizeEnum(topic, QUIZ_TOPICS) : null;
    const cleanDiff = difficulty ? normalizeEnum(difficulty, QUIZ_DIFFICULTIES) : null;
    const cleanType = type ? normalizeEnum(type, QUIZ_TYPES) : null;
    const qLower = String(search || "").trim().toLowerCase();

    const filtered = all.filter(item => {
      if (cleanStatus && item.status !== cleanStatus) return false;
      if (cleanTopic && item.topic !== cleanTopic) return false;
      if (cleanDiff && item.difficulty !== cleanDiff) return false;
      if (cleanType && item.type !== cleanType) return false;
      if (qLower) {
        const hay = `${item.statement || ""} ${item.topic || ""} ${(item.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const safePage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    const start = (safePage - 1) * safeLimit;
    return {
      questions: filtered.slice(start, start + safeLimit),
      pagination: { page: safePage, limit: safeLimit, total, totalPages }
    };
  }

  async function createQuestion({ input = {}, adminEmail = "admin" }) {
    await ensureSeeded();
    const targetStatus = normalizeEnum(input.status, QUIZ_STATUSES, "draft");
    const requirePublishable = targetStatus === "published";
    const check = validateQuestionInput(input, { requirePublishable });
    if (!check.ok) {
      const err = new Error(check.errors.join(" "));
      err.status = 400;
      err.errors = check.errors;
      throw err;
    }

    const dup = await col().findOne({ fingerprint: check.normalized.fingerprint });
    if (dup) {
      const err = new Error("A question with the same statement, code, and options already exists.");
      err.status = 409;
      err.code = "DUPLICATE_QUESTION";
      throw err;
    }

    const ts = now();
    const doc = {
      _id: `q-${crypto.randomUUID()}`,
      ...check.normalized,
      status: targetStatus,
      version: 1,
      createdBy: adminEmail,
      updatedBy: adminEmail,
      createdAt: ts,
      updatedAt: ts
    };
    await col().insertOne(doc);
    return doc;
  }

  async function updateQuestion({ questionId, input = {}, adminEmail = "admin" }) {
    await ensureSeeded();
    const existing = await col().findOne({ _id: questionId });
    if (!existing) {
      const err = new Error("Question not found.");
      err.status = 404;
      throw err;
    }

    const nextStatus = input.status ? normalizeEnum(input.status, QUIZ_STATUSES, existing.status) : existing.status;
    const merged = { ...existing, ...input, status: nextStatus };
    const check = validateQuestionInput(merged, { requirePublishable: nextStatus === "published" });
    if (!check.ok) {
      const err = new Error(check.errors.join(" "));
      err.status = 400;
      err.errors = check.errors;
      throw err;
    }

    const ts = now();
    const nextVersion = (Number(existing.version) || 1) + 1;
    await col().updateOne(
      { _id: questionId },
      {
        $set: {
          ...check.normalized,
          status: nextStatus,
          version: nextVersion,
          updatedBy: adminEmail,
          updatedAt: ts
        }
      }
    );
    return col().findOne({ _id: questionId });
  }

  async function transitionStatus({ questionId, status, adminEmail = "admin" }) {
    await ensureSeeded();
    const targetStatus = normalizeEnum(status, QUIZ_STATUSES);
    if (!targetStatus) {
      const err = new Error("Invalid status.");
      err.status = 400;
      throw err;
    }
    const existing = await col().findOne({ _id: questionId });
    if (!existing) {
      const err = new Error("Question not found.");
      err.status = 404;
      throw err;
    }
    if (targetStatus === "published") {
      const check = validateQuestionInput(existing, { requirePublishable: true });
      if (!check.ok) {
        const err = new Error(`Cannot publish question: ${check.errors.join(" ")}`);
        err.status = 400;
        err.errors = check.errors;
        throw err;
      }
    }
    const ts = now();
    await col().updateOne(
      { _id: questionId },
      { $set: { status: targetStatus, updatedBy: adminEmail, updatedAt: ts } }
    );
    return col().findOne({ _id: questionId });
  }

  async function previewImport({ format = "json", content = "" }) {
    const parsed = parseImportPayload({ format, content });
    if (!parsed.ok) {
      const err = new Error(parsed.error);
      err.status = 400;
      throw err;
    }
    const existingAll = await findAll({});
    const existingFps = new Set(existingAll.map(q => q.fingerprint));
    const ready = [];
    const duplicates = [...parsed.duplicates];

    for (const item of parsed.validDrafts) {
      if (existingFps.has(item.fingerprint)) {
        duplicates.push({ row: item.row, statement: item.statement.slice(0, 80), reason: "Already exists in Question Bank" });
      } else {
        ready.push(item);
      }
    }
    return {
      totalRows: parsed.totalRows,
      readyCount: ready.length,
      errorCount: parsed.errors.length,
      duplicateCount: duplicates.length,
      ready,
      errors: parsed.errors,
      duplicates
    };
  }

  async function commitImport({ format = "json", content = "", targetStatus = "draft", adminEmail = "admin" }) {
    // Imported questions MUST remain draft or review until an authorized admin checks them.
    const safeStatus = normalizeEnum(targetStatus, ["draft", "review"], "draft");
    const preview = await previewImport({ format, content });
    const ts = now();
    const insertedIds = [];

    for (const item of preview.ready) {
      const { row, ...fields } = item;
      const doc = {
        _id: `q-${crypto.randomUUID()}`,
        ...fields,
        status: safeStatus,
        version: 1,
        createdBy: adminEmail,
        updatedBy: adminEmail,
        createdAt: ts,
        updatedAt: ts
      };
      await col().insertOne(doc);
      insertedIds.push(doc._id);
    }

    return {
      importedCount: insertedIds.length,
      statusAssigned: safeStatus,
      skippedDuplicates: preview.duplicateCount,
      errorCount: preview.errorCount,
      errors: preview.errors,
      duplicates: preview.duplicates,
      insertedIds
    };
  }

  async function exportQuestions({ format = "json", status = "", topic = "", difficulty = "" } = {}) {
    const list = await listQuestions({ status, topic, difficulty, page: 1, limit: 1000 });
    const fmt = String(format || "json").trim().toLowerCase();
    if (fmt === "csv") {
      return { contentType: "text/csv; charset=utf-8", filename: "dsa-quiz-questions.csv", body: toCsvQuestions(list.questions) };
    }
    return {
      contentType: "application/json; charset=utf-8",
      filename: "dsa-quiz-questions.json",
      body: JSON.stringify(list.questions, null, 2)
    };
  }

  return {
    ensureSeeded,
    getStats,
    getPublicAvailability,
    listQuestions,
    createQuestion,
    updateQuestion,
    transitionStatus,
    previewImport,
    commitImport,
    exportQuestions
  };
}

module.exports = { createQuestionBankService };
