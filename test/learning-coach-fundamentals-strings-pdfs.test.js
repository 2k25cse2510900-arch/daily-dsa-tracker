"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const { FUNDAMENTALS_STRINGS_PDF_CATALOG } = require("../learning-coach-fundamentals-strings-pdfs");
const { DSA_FUNDAMENTALS_SHEET } = require("../learning-coach-fundamentals-data");
const { DSA_STRINGS_SHEET } = require("../learning-coach-strings-data");

const root = path.resolve(__dirname, "..");

function extractPdfText(filePath) {
  const raw = fs.readFileSync(filePath, "latin1");
  const pages = (raw.match(/\/Type \/Page\b/g) || []).length;
  let streamText = "";
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m;
  while ((m = re.exec(raw))) {
    try {
      streamText += zlib.inflateSync(Buffer.from(m[1], "latin1")).toString("latin1");
    } catch {
      streamText += m[1];
    }
  }
  const decoded = (streamText.match(/<([0-9a-fA-F]+)>/g) || [])
    .map((h) => Buffer.from(h.slice(1, -1), "hex").toString("latin1"))
    .join("");
  return { pages, decoded };
}

test("All 4 Fundamentals & Strings PDFs exist on disk with valid headers, multiple pages, and real educational content", () => {
  assert.equal(FUNDAMENTALS_STRINGS_PDF_CATALOG.length, 4);

  const expectedKeywords = {
    "pf-pdf-a-to-z": ["JVM", "Algorithm", "Scanner", "Recursion", "Complexity"],
    "pf-pdf-java-syntax": ["main(String[] args)", "switch", "while", "Arrays"],
    "str-pdf-a-to-z": ["String Pool", "Immutability", "Palindrome", "Sliding Window", "StringBuilder"],
    "str-pdf-java-syntax": ["equalsIgnoreCase", "compareTo", "substring", "toCharArray", "StringBuilder"]
  };

  for (const entry of FUNDAMENTALS_STRINGS_PDF_CATALOG) {
    const absPath = path.join(root, "public", "learning-pdfs", entry.folder, entry.filename);
    assert.ok(fs.existsSync(absPath), `Missing PDF: ${absPath}`);
    const buf = fs.readFileSync(absPath);
    assert.equal(buf.slice(0, 5).toString("utf8"), "%PDF-", `Invalid PDF header for ${entry.filename}`);
    assert.ok(buf.length > 5000, `PDF too small: ${entry.filename}`);

    const { pages, decoded } = extractPdfText(absPath);
    assert.ok(pages >= 3, `Expected >= 3 pages for ${entry.filename}, got ${pages}`);
    for (const kw of expectedKeywords[entry.id]) {
      assert.ok(decoded.includes(kw), `${entry.filename} missing expected content keyword: ${kw}`);
    }
  }
});

test("Fundamentals & Strings data modules expose complete 7-level structure matching Arrays", () => {
  for (const [sheet, pdfIds] of [
    [DSA_FUNDAMENTALS_SHEET, ["pf-pdf-a-to-z", "pf-pdf-java-syntax"]],
    [DSA_STRINGS_SHEET, ["str-pdf-a-to-z", "str-pdf-java-syntax"]]
  ]) {
    for (const pid of pdfIds) {
      assert.ok(sheet.trackableIds.includes(pid), `${sheet.topicId} missing trackable PDF ID: ${pid}`);
    }
    assert.ok(Array.isArray(sheet.tricksAndPatterns) && sheet.tricksAndPatterns.length >= 7, `${sheet.topicId} missing Level 3 tricks`);
    assert.ok(Array.isArray(sheet.levelSections) && sheet.levelSections.length === 3, `${sheet.topicId} must define Levels 4..6`);
    assert.deepEqual(sheet.levelSections.map((s) => s.order), [4, 5, 6]);
    assert.ok(Array.isArray(sheet.externalResources) && sheet.externalResources.length >= 4, `${sheet.topicId} missing Level 7 resources`);
    assert.ok(sheet.legacyToActiveMap && Object.keys(sheet.legacyToActiveMap).length > 0, `${sheet.topicId} missing legacyToActiveMap`);
  }
});

test("Server allowlist and frontend script wire all 4 PDFs and 7-level layout for Fundamentals, Arrays & Strings", () => {
  const serverJs = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.ok(serverJs.includes("FUNDAMENTALS_STRINGS_PDF_CATALOG"), "server.js must allowlist Fundamentals & Strings PDFs");

  const scriptJs = fs.readFileSync(path.join(root, "script.js"), "utf8");
  for (const entry of FUNDAMENTALS_STRINGS_PDF_CATALOG) {
    assert.ok(scriptJs.includes(entry.id), `script.js missing PDF registration: ${entry.id}`);
    assert.ok(scriptJs.includes(entry.url), `script.js missing PDF URL: ${entry.url}`);
  }
  assert.ok(scriptJs.includes('"programming-fundamentals": {') && scriptJs.includes("strings: {"), "script.js must configure 7-level layout for Fundamentals & Strings");
  assert.ok(!scriptJs.includes("_syncRoadmapHeight"), "3D mount must NOT couple to #coachSheetContainer height");
  assert.ok(scriptJs.includes('body.querySelector(".coach-road-gold-count")'), "Global Gold counter must update even when 3D canvas already exists");
});

test("Trackable totals match exact active 7-level section sums (Fundamentals=61, Strings=63)", () => {
  assert.equal(DSA_FUNDAMENTALS_SHEET.trackableIds.length, 61);
  assert.equal(DSA_STRINGS_SHEET.trackableIds.length, 63);
});
