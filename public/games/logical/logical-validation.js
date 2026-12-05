"use strict";

const crypto = require("node:crypto");

const LOGICAL_CATEGORIES = Object.freeze([
  "visual_logic",
  "interview_brain_teasers",
  "mathematical_logic",
  "deduction_strategy"
]);

const LOGICAL_CATEGORY_META = Object.freeze({
  visual_logic: {
    id: "visual_logic",
    code: "01",
    title: "VISUAL LOGIC PUZZLES",
    description: "Find the pattern. Decode the image. Discover the missing answer."
  },
  interview_brain_teasers: {
    id: "interview_brain_teasers",
    code: "02",
    title: "INTERVIEW BRAIN TEASERS",
    description: "Think differently. Solve problems through reasoning."
  },
  mathematical_logic: {
    id: "mathematical_logic",
    code: "03",
    title: "MATHEMATICAL & NUMBER LOGIC",
    description: "Calculate, recognize patterns and find the hidden relationship."
  },
  deduction_strategy: {
    id: "deduction_strategy",
    code: "04",
    title: "DEDUCTION & STRATEGY PUZZLES",
    description: "Use clues, plan your decisions and solve complex situations."
  }
});

const LOGICAL_DIFFICULTIES = Object.freeze(["Easy", "Medium", "Hard"]);
const LOGICAL_ANSWER_TYPES = Object.freeze(["mcq", "numeric", "ordered_steps", "open_ended"]);
const LOGICAL_STATUSES = Object.freeze(["draft", "review", "published", "archived"]);

function normalizeEnum(val, allowed, fallback = null) {
  const s = String(val || "").trim().toLowerCase();
  return allowed.find(item => item.toLowerCase() === s) || fallback;
}

function normalizeLogicalFingerprint({ category = "", title = "", statement = "", imageUrl = "", options = [] }) {
  const norm = [
    String(category).trim().toLowerCase(),
    String(title).trim().toLowerCase(),
    String(statement).trim().toLowerCase().replace(/\s+/g, " "),
    String(imageUrl || "").trim().toLowerCase(),
    ...(Array.isArray(options) ? options.map(o => String(o || "").trim().toLowerCase().replace(/\s+/g, " ")) : [])
  ].join("|");
  return crypto.createHash("sha256").update(norm).digest("hex");
}

function isValidImageRef(url) {
  if (!url) return false;
  const s = String(url).trim();
  return /^\/(games\/logical\/assets|uploads\/logical-puzzles)\/[a-z0-9._-]+\.(png|jpe?g|webp|svg)$/i.test(s);
}

const LOGICAL_MEDIA_TYPES = Object.freeze(["none", "image", "animated_svg", "video"]);
const LOGICAL_VIDEO_SOURCES = Object.freeze(["local", "mp4", "webm", "youtube", "vimeo"]);

function normalizeVideoReference(url, declaredSource = null) {
  if (!url) return { ok: false, error: "Video URL is required for video puzzles." };
  const s = String(url).trim();
  if (!s || /<iframe|javascript:|data:/i.test(s)) {
    return { ok: false, error: "Unsafe or invalid video URL. Arbitrary HTML/iframe and script URLs are not allowed." };
  }

  // Approved local DSAverse video assets
  if (/^\/(dsavideos|learning-videos|games\/logical\/assets)\/[a-z0-9._-]+\.(mp4|webm)$/i.test(s)) {
    return { ok: true, normalizedUrl: s, sourceType: "local" };
  }

  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    return { ok: false, error: "Invalid video URL format." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "External video URLs must use HTTPS." };
  }

  const host = parsed.hostname.toLowerCase();
  // YouTube privacy-enhanced embed normalization
  if (host === "youtu.be" || host === "www.youtube.com" || host === "youtube.com" || host === "www.youtube-nocookie.com" || host === "youtube-nocookie.com") {
    let vid = "";
    if (host === "youtu.be") {
      vid = parsed.pathname.replace(/^\//, "").split("/")[0];
    } else if (parsed.pathname.startsWith("/embed/")) {
      vid = parsed.pathname.slice(7).split("/")[0];
    } else {
      vid = parsed.searchParams.get("v") || "";
    }
    if (!/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
      return { ok: false, error: "Invalid YouTube video ID." };
    }
    return {
      ok: true,
      normalizedUrl: `https://www.youtube-nocookie.com/embed/${vid}`,
      sourceType: "youtube"
    };
  }

  // Vimeo embed normalization
  if (host === "vimeo.com" || host === "www.vimeo.com" || host === "player.vimeo.com") {
    const match = parsed.pathname.match(/\/(?:video\/)?(\d{5,15})/);
    if (!match) return { ok: false, error: "Invalid Vimeo video ID." };
    return {
      ok: true,
      normalizedUrl: `https://player.vimeo.com/video/${match[1]}`,
      sourceType: "vimeo"
    };
  }

  // Direct HTTPS MP4 / WebM
  if (/\.mp4(\?.*)?$/i.test(parsed.pathname + parsed.search)) {
    return { ok: true, normalizedUrl: parsed.toString(), sourceType: declaredSource === "webm" ? "webm" : "mp4" };
  }
  if (/\.webm(\?.*)?$/i.test(parsed.pathname + parsed.search)) {
    return { ok: true, normalizedUrl: parsed.toString(), sourceType: "webm" };
  }

  return { ok: false, error: "Unsupported video provider. Allowed: local /dsavideos/, direct HTTPS MP4/WebM, YouTube, or Vimeo." };
}

function validateLogicalQuestionInput(raw = {}, { requirePublishable = false } = {}) {
  const errors = [];
  const title = String(raw.title || "").trim();
  const category = normalizeEnum(raw.category, LOGICAL_CATEGORIES);
  const subtype = String(raw.subtype || "general").trim().toLowerCase().replace(/\s+/g, "_").slice(0, 60) || "general";
  const difficulty = normalizeEnum(raw.difficulty, LOGICAL_DIFFICULTIES);
  const answerType = normalizeEnum(raw.answerType, LOGICAL_ANSWER_TYPES, "mcq");
  const statement = String(raw.statement || "").trim();
  const imageUrl = raw.imageUrl ? String(raw.imageUrl).trim() : null;
  const imageAlt = raw.imageAlt ? String(raw.imageAlt).trim() : null;
  const assumptions = raw.assumptions ? String(raw.assumptions).trim() : "";
  const explanation = String(raw.explanation || "").trim();
  const rubric = raw.rubric ? String(raw.rubric).trim() : "";
  const source = raw.source ? String(raw.source).trim().slice(0, 160) : "DSAverse Original";

  const solutionSteps = Array.isArray(raw.solutionSteps)
    ? raw.solutionSteps.map(s => String(s || "").trim()).filter(Boolean)
    : typeof raw.solutionSteps === "string"
      ? raw.solutionSteps.split("\n").map(s => s.trim()).filter(Boolean)
      : [];

  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map(t => String(t || "").trim().toLowerCase()).filter(Boolean))].slice(0, 8)
    : typeof raw.tags === "string"
      ? [...new Set(raw.tags.split(/[;,]/).map(t => t.trim().toLowerCase()).filter(Boolean))].slice(0, 8)
      : [];

  const options = Array.isArray(raw.options)
    ? raw.options.map(o => String(o ?? "").trim()).filter(Boolean)
    : [raw.optionA, raw.optionB, raw.optionC, raw.optionD].map(o => String(o ?? "").trim()).filter(Boolean);

  const correctIndex = raw.correctIndex !== undefined && raw.correctIndex !== null && raw.correctIndex !== ""
    ? Number(raw.correctIndex)
    : -1;
  const correctAnswer = raw.correctAnswer !== undefined && raw.correctAnswer !== null ? String(raw.correctAnswer).trim() : "";

  if (!title || title.length < 3) errors.push("Question title must be at least 3 characters.");
  if (!category) errors.push(`Invalid category. Allowed: ${LOGICAL_CATEGORIES.join(", ")}.`);
  if (!difficulty) errors.push(`Invalid difficulty. Allowed: ${LOGICAL_DIFFICULTIES.join(", ")}.`);
  if (!statement || statement.length < 10) errors.push("Question statement must be at least 10 characters.");

  if (imageUrl && !isValidImageRef(imageUrl)) {
    errors.push("Invalid puzzle image reference.");
  }
  if (imageUrl && requirePublishable && (!imageAlt || imageAlt.length < 5)) {
    errors.push("Accessible image alternative text (imageAlt) is required for image puzzles.");
  }

  const rawVideoUrl = raw.videoUrl ? String(raw.videoUrl).trim() : "";
  const mediaType = normalizeEnum(
    raw.mediaType,
    LOGICAL_MEDIA_TYPES,
    rawVideoUrl ? "video" : imageUrl ? "image" : "none"
  );
  let videoUrl = null;
  let videoSourceType = null;
  if (mediaType === "video" || rawVideoUrl) {
    const vidCheck = normalizeVideoReference(rawVideoUrl, raw.videoSourceType);
    if (!vidCheck.ok) {
      errors.push(vidCheck.error);
    } else {
      videoUrl = vidCheck.normalizedUrl;
      videoSourceType = vidCheck.sourceType;
    }
  }
  const videoPosterUrl = raw.videoPosterUrl ? String(raw.videoPosterUrl).trim() : null;
  if (videoPosterUrl && !isValidImageRef(videoPosterUrl) && !/^https:\/\/.+\.(png|jpe?g|webp|svg)(\?.*)?$/i.test(videoPosterUrl)) {
    errors.push("Invalid video poster image URL.");
  }
  const videoDurationRaw = raw.videoDurationSec !== undefined && raw.videoDurationSec !== null && raw.videoDurationSec !== ""
    ? Number(raw.videoDurationSec)
    : null;
  if (videoDurationRaw !== null && (!Number.isInteger(videoDurationRaw) || videoDurationRaw < 1 || videoDurationRaw > 1800)) {
    errors.push("Video duration must be between 1 and 1800 seconds.");
  }
  const videoTranscript = raw.videoTranscript ? String(raw.videoTranscript).trim().slice(0, 2000) : "";
  const allowReplay = raw.allowReplay !== undefined ? Boolean(raw.allowReplay) : true;
  const maxReplaysRaw = raw.maxReplays !== undefined && raw.maxReplays !== null && raw.maxReplays !== ""
    ? Number(raw.maxReplays)
    : null;
  if (maxReplaysRaw !== null && (!Number.isInteger(maxReplaysRaw) || maxReplaysRaw < 1 || maxReplaysRaw > 20)) {
    errors.push("Max replays must be an integer between 1 and 20.");
  }

  if (category === "visual_logic" && requirePublishable && !imageUrl && !videoUrl) {
    errors.push("Visual Logic puzzles require a valid puzzle image or video before publishing.");
  }

  if (answerType === "mcq") {
    if (options.length !== 4) {
      errors.push("MCQ puzzles require exactly 4 non-empty options.");
    } else if (new Set(options.map(o => o.toLowerCase())).size !== 4) {
      errors.push("All 4 MCQ options must be distinct.");
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      errors.push("MCQ puzzles require correctIndex (0..3).");
    }
  } else if (answerType === "numeric") {
    if (!correctAnswer || !Number.isFinite(Number(correctAnswer))) {
      errors.push("Numeric puzzles require a finite numeric correctAnswer.");
    }
  } else if (answerType === "ordered_steps") {
    if (options.length < 2) {
      errors.push("Ordered-steps puzzles require at least 2 steps in options.");
    }
    if (requirePublishable && !correctAnswer) {
      errors.push("Ordered-steps puzzles require correctAnswer specifying the expected order.");
    }
  } else if (answerType === "open_ended") {
    if (requirePublishable && rubric.length < 10) {
      errors.push("Open-ended puzzles require a verified evaluation rubric before publishing.");
    }
  }

  if (category === "interview_brain_teasers" && requirePublishable && assumptions.length < 8) {
    errors.push("Interview Brain Teasers require explicit assumptions/constraints before publishing.");
  }

  const rewardCoinsRaw = raw.rewardCoins !== undefined && raw.rewardCoins !== null && raw.rewardCoins !== ""
    ? Number(raw.rewardCoins)
    : null;
  const unlockCostCoinsRaw = raw.unlockCostCoins !== undefined && raw.unlockCostCoins !== null && raw.unlockCostCoins !== ""
    ? Number(raw.unlockCostCoins)
    : null;

  if (rewardCoinsRaw !== null && (!Number.isInteger(rewardCoinsRaw) || rewardCoinsRaw < 0 || rewardCoinsRaw > 500)) {
    errors.push("Reward coins must be an integer between 0 and 500 (or blank for default).");
  }
  if (unlockCostCoinsRaw !== null && (!Number.isInteger(unlockCostCoinsRaw) || unlockCostCoinsRaw < 0 || unlockCostCoinsRaw > 500)) {
    errors.push("Solution unlock cost must be an integer between 0 and 500 (or blank for default).");
  }

  if (requirePublishable && explanation.length < 12) {
    errors.push("A detailed explanation (at least 12 characters) is required before publishing.");
  }

  const normalized = {
    title,
    category: category || "visual_logic",
    subtype,
    difficulty: difficulty || "Medium",
    answerType,
    statement,
    mediaType,
    imageUrl,
    imageAlt,
    videoUrl,
    videoSourceType,
    videoPosterUrl,
    videoDurationSec: videoDurationRaw,
    videoTranscript,
    allowReplay,
    maxReplays: maxReplaysRaw,
    assumptions,
    options,
    correctIndex: answerType === "mcq" ? correctIndex : null,
    correctAnswer: answerType === "mcq" ? null : correctAnswer,
    rubric,
    explanation,
    solutionSteps,
    rewardCoins: rewardCoinsRaw !== null && Number.isInteger(rewardCoinsRaw) ? rewardCoinsRaw : null,
    unlockCostCoins: unlockCostCoinsRaw !== null && Number.isInteger(unlockCostCoinsRaw) ? unlockCostCoinsRaw : null,
    source,
    tags,
    fingerprint: normalizeLogicalFingerprint({ category, title, statement, imageUrl, options })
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
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(c => c.trim() !== "")) rows.push(row);
      row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some(c => c.trim() !== "")) rows.push(row);
  }
  return rows;
}

function parseLogicalImportPayload({ format = "json", content = "" }) {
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
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = rows[i][idx] ?? ""; });
      if (obj.options && typeof obj.options === "string") {
        try { obj.options = JSON.parse(obj.options); } catch { /* fallback */ }
      }
      rawItems.push(obj);
    }
  } else {
    return { ok: false, error: "Unsupported import format. Use 'json' or 'csv'.", validDrafts: [], errors: [], duplicates: [], totalRows: 0 };
  }

  const validDrafts = [];
  const errors = [];
  const duplicates = [];
  const seen = new Set();

  rawItems.forEach((item, idx) => {
    const rowNum = idx + 1;
    const check = validateLogicalQuestionInput(item, { requirePublishable: false });
    if (!check.ok) {
      errors.push({ row: rowNum, title: String(item?.title || "").slice(0, 60), errors: check.errors });
      return;
    }
    if (seen.has(check.normalized.fingerprint)) {
      duplicates.push({ row: rowNum, title: check.normalized.title.slice(0, 60), reason: "Duplicate within import batch" });
      return;
    }
    seen.add(check.normalized.fingerprint);
    validDrafts.push({ row: rowNum, ...check.normalized });
  });

  return { ok: true, validDrafts, errors, duplicates, totalRows: rawItems.length };
}

function escapeCsvCell(val) {
  const s = String(val ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsvLogicalQuestions(questions = []) {
  const headers = ["id", "title", "category", "subtype", "difficulty", "answerType", "statement", "imageUrl", "imageAlt", "assumptions", "optionA", "optionB", "optionC", "optionD", "correctIndex", "correctAnswer", "rubric", "explanation", "source", "tags", "status", "version"];
  const lines = [headers.join(",")];
  for (const q of questions) {
    const opts = Array.isArray(q.options) ? q.options : [];
    lines.push([
      q._id || q.id || "",
      q.title,
      q.category,
      q.subtype,
      q.difficulty,
      q.answerType,
      q.statement,
      q.imageUrl || "",
      q.imageAlt || "",
      q.assumptions || "",
      opts[0] || "",
      opts[1] || "",
      opts[2] || "",
      opts[3] || "",
      q.correctIndex ?? "",
      q.correctAnswer ?? "",
      q.rubric || "",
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
  LOGICAL_CATEGORIES,
  LOGICAL_CATEGORY_META,
  LOGICAL_DIFFICULTIES,
  LOGICAL_ANSWER_TYPES,
  LOGICAL_STATUSES,
  LOGICAL_MEDIA_TYPES,
  LOGICAL_VIDEO_SOURCES,
  normalizeEnum,
  normalizeLogicalFingerprint,
  isValidImageRef,
  normalizeVideoReference,
  validateLogicalQuestionInput,
  parseLogicalImportPayload,
  toCsvLogicalQuestions
};
