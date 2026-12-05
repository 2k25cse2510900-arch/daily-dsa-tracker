"use strict";

const crypto = require("node:crypto");

const QUIZ_TYPES = Object.freeze([
  "time_complexity",
  "output_prediction",
  "algorithm_selection",
  "data_structure_selection",
  "why_this_algorithm",
  "code_analysis"
]);

const QUIZ_TYPE_LABELS = Object.freeze({
  time_complexity: "Time Complexity",
  output_prediction: "Output Prediction",
  algorithm_selection: "Algorithm Selection",
  data_structure_selection: "Data Structure Selection",
  why_this_algorithm: "Why This Algorithm?",
  code_analysis: "Code Analysis"
});

const QUIZ_DIFFICULTIES = Object.freeze(["Easy", "Medium", "Hard"]);

const QUIZ_TOPICS = Object.freeze([
  "Arrays",
  "Strings",
  "Hashing",
  "Two Pointers",
  "Binary Search",
  "Sorting",
  "Stack and Queue",
  "Linked Lists",
  "Recursion",
  "Trees",
  "Graphs",
  "Dynamic Programming"
]);

const QUIZ_STATUSES = Object.freeze(["draft", "review", "published", "archived"]);
const QUIZ_LANGUAGES = Object.freeze(["python3", "javascript", "java", "cpp"]);

function normalizeEnum(val, allowed, fallback = null) {
  const s = String(val || "").trim().toLowerCase();
  const found = allowed.find(item => item.toLowerCase() === s);
  return found || fallback;
}

function normalizeQuestionFingerprint({ statement = "", codeSnippet = "", options = [] }) {
  const norm = [
    String(statement).trim().toLowerCase().replace(/\s+/g, " "),
    String(codeSnippet || "").trim().toLowerCase().replace(/\s+/g, " "),
    ...(Array.isArray(options) ? options.map(o => String(o || "").trim().toLowerCase().replace(/\s+/g, " ")) : [])
  ].join("|");
  return crypto.createHash("sha256").update(norm).digest("hex");
}

function validateQuestionInput(raw = {}, { requirePublishable = false } = {}) {
  const errors = [];
  const statement = String(raw.statement || "").trim();
  const type = normalizeEnum(raw.type, QUIZ_TYPES);
  const topic = normalizeEnum(raw.topic, QUIZ_TOPICS);
  const difficulty = normalizeEnum(raw.difficulty, QUIZ_DIFFICULTIES);
  const rawLang = raw.language ? normalizeEnum(raw.language, QUIZ_LANGUAGES) : null;
  const codeSnippet = raw.codeSnippet ? String(raw.codeSnippet).replace(/\r\n/g, "\n").trim() : "";
  const explanation = String(raw.explanation || "").trim();
  const source = raw.source ? String(raw.source).trim().slice(0, 160) : "DSAverse Original";
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map(t => String(t || "").trim().toLowerCase()).filter(Boolean))].slice(0, 8)
    : typeof raw.tags === "string"
      ? [...new Set(raw.tags.split(/[;,]/).map(t => t.trim().toLowerCase()).filter(Boolean))].slice(0, 8)
      : [];

  const options = Array.isArray(raw.options)
    ? raw.options.map(o => String(o ?? "").trim())
    : [raw.optionA, raw.optionB, raw.optionC, raw.optionD].map(o => String(o ?? "").trim());

  const correctIndex = Number.isInteger(Number(raw.correctIndex)) ? Number(raw.correctIndex) : -1;

  if (!statement || statement.length < 10) errors.push("Question statement must be at least 10 characters.");
  if (statement.length > 2000) errors.push("Question statement must be under 2000 characters.");
  if (!type) errors.push(`Invalid question type. Allowed: ${QUIZ_TYPES.join(", ")}.`);
  if (!topic) errors.push(`Invalid DSA topic. Allowed: ${QUIZ_TOPICS.join(", ")}.`);
  if (!difficulty) errors.push(`Invalid difficulty. Allowed: ${QUIZ_DIFFICULTIES.join(", ")}.`);
  if (raw.language && !rawLang) errors.push(`Invalid programming language. Allowed: ${QUIZ_LANGUAGES.join(", ")}.`);
  if (codeSnippet.length > 4000) errors.push("Code snippet must be under 4000 characters.");

  if ((type === "output_prediction" || type === "code_analysis") && requirePublishable && !codeSnippet) {
    errors.push(`A code snippet is required to publish ${QUIZ_TYPE_LABELS[type]} questions.`);
  }
  if (codeSnippet && requirePublishable && !rawLang) {
    errors.push("Programming language is required when a code snippet is provided.");
  }

  if (options.length !== 4 || options.some(o => !o)) {
    errors.push("Exactly 4 non-empty answer options are required.");
  } else {
    const distinct = new Set(options.map(o => o.toLowerCase()));
    if (distinct.size !== 4) {
      errors.push("All 4 answer options must be distinct to avoid ambiguity.");
    }
  }

  if (correctIndex < 0 || correctIndex > 3) {
    errors.push("correctIndex must be 0, 1, 2, or 3.");
  }

  if (requirePublishable && explanation.length < 12) {
    errors.push("A clear explanation (at least 12 characters) is required before publishing.");
  }

  const normalized = {
    type: type || "time_complexity",
    topic: topic || "Arrays",
    difficulty: difficulty || "Medium",
    language: rawLang || null,
    statement,
    codeSnippet: codeSnippet || null,
    options,
    correctIndex,
    explanation,
    source,
    tags,
    fingerprint: normalizeQuestionFingerprint({ statement, codeSnippet, options })
  };

  return { ok: errors.length === 0, errors, normalized };
}

function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const text = String(csvText || "").replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(cell => cell.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some(cell => cell.trim() !== "")) rows.push(row);
  }
  return rows;
}

function parseImportPayload({ format = "json", content = "" }) {
  const fmt = String(format || "json").trim().toLowerCase();
  let rawItems = [];

  if (fmt === "json") {
    let parsed;
    try {
      parsed = typeof content === "string" ? JSON.parse(content) : content;
    } catch {
      return { ok: false, error: "Invalid JSON payload.", validDrafts: [], errors: [], duplicates: [], totalRows: 0 };
    }
    rawItems = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : null;
    if (!rawItems) {
      return { ok: false, error: "JSON must be an array of questions or { questions: [...] }.", validDrafts: [], errors: [], duplicates: [], totalRows: 0 };
    }
  } else if (fmt === "csv") {
    const rows = parseCsvRows(content);
    if (rows.length < 2) {
      return { ok: false, error: "CSV must include a header row and at least one question row.", validDrafts: [], errors: [], duplicates: [], totalRows: 0 };
    }
    const headers = rows[0].map(h => h.trim());
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] ?? ""; });
      if (obj.options && typeof obj.options === "string") {
        try { obj.options = JSON.parse(obj.options); } catch { /* fallback to optionA..D */ }
      }
      rawItems.push(obj);
    }
  } else {
    return { ok: false, error: "Unsupported import format. Use 'json' or 'csv'.", validDrafts: [], errors: [], duplicates: [], totalRows: 0 };
  }

  const validDrafts = [];
  const errors = [];
  const duplicates = [];
  const seenFingerprints = new Set();

  rawItems.forEach((item, idx) => {
    const rowNum = idx + 1;
    const check = validateQuestionInput(item, { requirePublishable: false });
    if (!check.ok) {
      errors.push({ row: rowNum, statement: String(item?.statement || "").slice(0, 80), errors: check.errors });
      return;
    }
    if (seenFingerprints.has(check.normalized.fingerprint)) {
      duplicates.push({ row: rowNum, statement: check.normalized.statement.slice(0, 80), reason: "Duplicate within import batch" });
      return;
    }
    seenFingerprints.add(check.normalized.fingerprint);
    validDrafts.push({ row: rowNum, ...check.normalized });
  });

  return { ok: true, validDrafts, errors, duplicates, totalRows: rawItems.length };
}

function escapeCsvCell(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsvQuestions(questions = []) {
  const headers = ["id", "type", "topic", "difficulty", "language", "statement", "codeSnippet", "optionA", "optionB", "optionC", "optionD", "correctIndex", "explanation", "source", "tags", "status", "version"];
  const lines = [headers.join(",")];
  for (const q of questions) {
    const opts = Array.isArray(q.options) ? q.options : ["", "", "", ""];
    lines.push([
      q._id || q.id || "",
      q.type,
      q.topic,
      q.difficulty,
      q.language || "",
      q.statement,
      q.codeSnippet || "",
      opts[0] || "",
      opts[1] || "",
      opts[2] || "",
      opts[3] || "",
      q.correctIndex,
      q.explanation || "",
      q.source || "",
      Array.isArray(q.tags) ? q.tags.join(";") : "",
      q.status || "draft",
      q.version || 1
    ].map(escapeCsvCell).join(","));
  }
  return lines.join("\n");
}

module.exports = {
  QUIZ_TYPES,
  QUIZ_TYPE_LABELS,
  QUIZ_DIFFICULTIES,
  QUIZ_TOPICS,
  QUIZ_STATUSES,
  QUIZ_LANGUAGES,
  normalizeEnum,
  normalizeQuestionFingerprint,
  validateQuestionInput,
  parseImportPayload,
  toCsvQuestions
};
