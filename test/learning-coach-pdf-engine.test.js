"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  sanitizePdfText,
  wrapCodeLines,
  generateStudyGuidePdf
} = require("../learning-coach-pdf-engine");
const {
  THEORY_PDF_CATALOG,
  NOTE_ID_TO_THEORY_PDF,
  buildTheoryPdfSpec
} = require("../learning-coach-theory-pdfs");
const { DSA_FUNDAMENTALS_SHEET } = require("../learning-coach-fundamentals-data");
const { DSA_ARRAYS_SHEET } = require("../learning-coach-arrays-data");
const { DSA_STRINGS_SHEET } = require("../learning-coach-strings-data");
const {
  ARRAYS_PDF_CATALOG,
  BASIC_LOGICAL_BUILDING_PROBLEMS,
  buildArraysAToZSpec,
  buildBasicLogicalBuildingSpec
} = require("../learning-coach-arrays-pdfs");
const { createLearningCoachProgressRouter } = require("../learning-coach-progress-routes");
const express = require("express");

const root = path.resolve(__dirname, "..");

test("PDF Engine: sanitizePdfText normalizes Unicode symbols for WinAnsi PDF fonts", () => {
  const input = "Input → Output • O(N) ≤ 10⁸ — “hello” ‘world’…";
  const clean = sanitizePdfText(input);
  assert.ok(clean.includes("Input -> Output"));
  assert.ok(clean.includes("* O(N) <= 10"));
  assert.ok(clean.includes('- "hello" \'world\'...'));
  assert.ok(!/[^\x09\x0A\x0D\x20-\xFF]/.test(clean));
});

test("PDF Engine: wrapCodeLines wraps long Java lines without clipping", () => {
  const longLine = "    System.out.println(\"This is a very long Java line that exceeds eighty-four characters and should wrap cleanly\");";
  const wrapped = wrapCodeLines(longLine, 84);
  assert.ok(wrapped.length >= 2);
  for (const ln of wrapped) {
    assert.ok(ln.length <= 84, `Wrapped line exceeded 84 chars: ${ln.length}`);
  }
});

test("PDF Engine: generateStudyGuidePdf produces a valid multi-page PDF with selectable text", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dsaverse-pdf-test-"));
  try {
    const outPath = path.join(tmpDir, "sample-guide.pdf");
    const res = await generateStudyGuidePdf(
      {
        meta: {
          title: "Sample DSAverse Guide",
          shortTitle: "Sample Guide",
          subtitle: "Unit test study guide",
          category: "Test Category",
          highlights: ["Point A", "Point B"]
        },
        sections: [
          {
            title: "Concept Overview",
            blocks: [
              { type: "paragraph", text: "Arrays provide O(1) index access." },
              { type: "code", title: "Java - Demo", code: "int[] a = {1, 2, 3};\nSystem.out.println(a[0]);" },
              { type: "table", headers: ["Op", "Cost"], rows: [["Access", "O(1)"]] }
            ]
          }
        ]
      },
      outPath
    );

    assert.ok(fs.existsSync(outPath));
    assert.ok(res.pageCount >= 2);
    assert.ok(res.bytes > 2000);
    const header = fs.readFileSync(outPath).subarray(0, 5).toString("utf8");
    assert.equal(header, "%PDF-");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Theory PDFs: all 12 grouped theory PDFs exist, cover all 27 original notes, and are allowlisted in server.js", () => {
  assert.equal(THEORY_PDF_CATALOG.length, 12);

  const allOriginalNoteIds = [
    ...DSA_FUNDAMENTALS_SHEET.notes.map((n) => n.id),
    ...DSA_ARRAYS_SHEET.notes.map((n) => n.id),
    ...DSA_STRINGS_SHEET.notes.map((n) => n.id)
  ];
  assert.equal(allOriginalNoteIds.length, 27);
  for (const nid of allOriginalNoteIds) {
    assert.ok(NOTE_ID_TO_THEORY_PDF[nid], `Missing theory PDF mapping for note ${nid}`);
  }

  const serverSrc = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.ok(serverSrc.includes("THEORY_PDF_CATALOG"), "server.js must allowlist THEORY_PDF_CATALOG");

  for (const entry of THEORY_PDF_CATALOG) {
    const pdfPath = path.join(root, "public", "learning-pdfs", entry.folder, entry.filename);
    assert.ok(fs.existsSync(pdfPath), `Missing theory PDF: ${pdfPath}`);
    const buf = fs.readFileSync(pdfPath);
    assert.ok(buf.length > 4000, `Theory PDF unexpectedly small (${buf.length} bytes): ${entry.filename}`);
    assert.equal(buf.subarray(0, 5).toString("utf8"), "%PDF-", `Invalid PDF header in ${entry.filename}`);

    const spec = buildTheoryPdfSpec(entry);
    const titles = spec.sections.map((s) => s.title);
    assert.equal(new Set(titles).size, titles.length, `Duplicate section title in ${entry.filename}`);
    assert.ok(titles[0].includes("Learning Objectives"));
    assert.ok(titles[titles.length - 1].includes("Key Takeaways"));
  }
});

test("Arrays PDFs: A-to-Z guide and Basic Logical Building workbook exist, cover all 14 problems, and allowlist in server.js", async () => {
  assert.equal(ARRAYS_PDF_CATALOG.length, 2);
  assert.equal(BASIC_LOGICAL_BUILDING_PROBLEMS.length, 14);

  for (const p of BASIC_LOGICAL_BUILDING_PROBLEMS) {
    assert.equal(p.testCases.length, 3, `Problem ${p.title} must have 3 test cases`);
    assert.ok(p.javaCode.includes("public static void main"), `Problem ${p.title} missing main`);
    assert.ok(/^https:\/\//.test(p.practiceUrl), `Invalid practiceUrl for ${p.title}`);
  }

  for (const entry of ARRAYS_PDF_CATALOG) {
    const pdfPath = path.join(root, "public", "learning-pdfs", entry.folder, entry.filename);
    assert.ok(fs.existsSync(pdfPath), `Missing Arrays PDF: ${pdfPath}`);
    const buf = fs.readFileSync(pdfPath);
    assert.ok(buf.length > 25000, `Arrays PDF unexpectedly small (${buf.length} bytes): ${entry.filename}`);
    assert.equal(buf.subarray(0, 5).toString("utf8"), "%PDF-");
  }

  assert.equal(buildArraysAToZSpec().sections.length, 8);
  assert.equal(buildBasicLogicalBuildingSpec().sections.length, 15);

  const serverSrc = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.ok(serverSrc.includes("ARRAYS_PDF_CATALOG"));
  assert.ok(serverSrc.includes('"frame-ancestors": ["\'self\'"]'));

  // Verify Arrays PDF progress checkpoints persist while preserving 110 totalCount
  const store = new Map();
  const fakeDb = {
    collection: () => ({
      find: ({ userId }) => ({ toArray: async () => Array.from(store.values()).filter((d) => d.userId === userId) }),
      updateOne: async ({ _id }, update) => {
        const existing = store.get(_id) || { _id, completedIds: [] };
        let nextIds = [...existing.completedIds];
        if (update.$addToSet?.completedIds && !nextIds.includes(update.$addToSet.completedIds)) {
          nextIds.push(update.$addToSet.completedIds);
        }
        if (update.$pull?.completedIds) {
          nextIds = nextIds.filter((id) => id !== update.$pull.completedIds);
        }
        store.set(_id, { ...existing, ...update.$set, completedIds: nextIds });
      }
    })
  };
  const app = express();
  app.use(express.json());
  app.use("/api/learning-coach", createLearningCoachProgressRouter({
    getDb: () => fakeDb,
    memberOnly: (req, _res, next) => { req.member = { id: "u-arr-pdf" }; next(); }
  }));
  const server = app.listen(0);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const res = await fetch(`${base}/api/learning-coach/progress/arrays/items/arr-pdf-a-to-z`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true })
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.ok(body.completedIds.includes("arr-pdf-a-to-z"));
    assert.equal(body.totalCount, 65);
    assert.equal(body.completedCount, 1);
    assert.equal(body.percent, 2);

    // Unmarking works cleanly
    const resUnmark = await fetch(`${base}/api/learning-coach/progress/arrays/items/arr-pdf-a-to-z`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: false })
    });
    const bodyUnmark = await resUnmark.json();
    assert.equal(resUnmark.status, 200);
    assert.equal(bodyUnmark.completedCount, 0);
    assert.equal(bodyUnmark.percent, 0);
  } finally {
    server.close();
  }
});
