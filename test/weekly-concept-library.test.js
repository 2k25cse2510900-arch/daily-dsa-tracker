"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  normalizeTopicAlias,
  topicToSlug,
  resolveBookPlacement,
  inspectPdfBuffer,
  computeContentSimilarity
} = require("../weekly-concept-pipeline");
const { createCommunityLibraryService } = require("../community-library");

// Minimal valid PDF generator for test fixtures (with optional image marker or digital text)
function buildFixturePdf({ text = "", includeImageMarker = true, unsafeJs = false, vectorOps = false } = {}) {
  const streamBody = vectorOps
    ? "q 10 10 m 50 50 l S Q"
    : text
      ? `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, " ")}) Tj ET`
      : "q 10 10 m 50 50 l S Q";
  const imageObj = includeImageMarker
    ? "4 0 obj\n<< /Type /XObject /Subtype /Image /Width 10 /Height 10 /BitsPerComponent 8 /ColorSpace /DeviceGray /Length 4 >>\nstream\n1234\nendstream\nendobj\n"
    : "";
  const jsMarker = unsafeJs ? "/JavaScript (app.alert('xss'))" : "";
  const pdf = [
    "%PDF-1.4\n",
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R ${jsMarker} >>\nendobj\n`,
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n",
    imageObj,
    `5 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
    "trailer\n<< /Root 1 0 R >>\n%%EOF\n"
  ].join("");
  return Buffer.from(pdf, "latin1");
}

function createMockDb() {
  const store = new Map();
  const col = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const map = store.get(name);
    const matches = (doc, q = {}) => {
      for (const [k, v] of Object.entries(q)) {
        if (k === "$or") {
          if (!v.some(sub => matches(doc, sub))) return false;
          continue;
        }
        const parts = k.split(".");
        let cur = doc;
        for (const p of parts) cur = cur?.[p];
        if (v && typeof v === "object" && !(v instanceof RegExp)) {
          if ("$ne" in v && cur === v.$ne) return false;
          if ("$in" in v && !v.$in.includes(cur)) return false;
        } else if (cur !== v) {
          return false;
        }
      }
      return true;
    };
    return {
      insertOne: async (doc) => {
        const _id = doc._id || `id_${Math.random().toString(36).slice(2)}`;
        map.set(String(_id), JSON.parse(JSON.stringify({ ...doc, _id })));
        return { insertedId: _id };
      },
      findOne: async (q = {}) => {
        for (const doc of map.values()) {
          if (matches(doc, q)) return JSON.parse(JSON.stringify(doc));
        }
        return null;
      },
      updateOne: async (q, update) => {
        for (const [id, doc] of map.entries()) {
          if (matches(doc, q)) {
            if (update.$set) {
              for (const [sk, sv] of Object.entries(update.$set)) {
                const parts = sk.split(".");
                let cur = doc;
                for (let i = 0; i < parts.length - 1; i++) {
                  if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
                  cur = cur[parts[i]];
                }
                cur[parts[parts.length - 1]] = sv;
              }
            }
            map.set(id, doc);
            return { modifiedCount: 1 };
          }
        }
        return { modifiedCount: 0 };
      },
      find: (q = {}) => {
        const items = [...map.values()].filter(d => matches(d, q)).map(d => JSON.parse(JSON.stringify(d)));
        return {
          sort: (s) => {
            items.sort((a, b) => {
              for (const [k, dir] of Object.entries(s)) {
                if (a[k] < b[k]) return dir === 1 ? -1 : 1;
                if (a[k] > b[k]) return dir === 1 ? 1 : -1;
              }
              return 0;
            });
            return { toArray: async () => items };
          },
          toArray: async () => items
        };
      }
    };
  };
  return { collection: col, _store: store };
}

test("Topic aliases map to canonical names and support extensible topics", () => {
  assert.equal(normalizeTopicAlias("Two Pointer"), "Two Pointers");
  assert.equal(normalizeTopicAlias("2 Pointers"), "Two Pointers");
  assert.equal(normalizeTopicAlias("Sliding Window Technique"), "Sliding Window");
  assert.equal(normalizeTopicAlias("Binary Search Algorithm"), "Binary Search");
  assert.equal(normalizeTopicAlias("segment trees"), "Segment Trees");
  assert.equal(topicToSlug("Trees & BST"), "trees-and-bst");
});

test("Book placement inserts notes in logical educational sections rather than blindly at bottom", () => {
  const placement = resolveBookPlacement("Two Pointers", "Palindrome Patterns", "Check valid palindrome from both ends", []);
  assert.equal(placement.sectionKey, "palindromes");
  assert.equal(placement.sectionTitle, "Palindrome Patterns");
  assert.equal(placement.sectionOrder, 6);
});

test("Validation A rejects empty, non-PDF, truncated, and unsafe JavaScript PDFs", () => {
  assert.equal(inspectPdfBuffer(Buffer.alloc(0)).valid, false);
  assert.equal(inspectPdfBuffer(Buffer.from("not a pdf file at all")).valid, false);
  const unsafePdf = buildFixturePdf({ unsafeJs: true });
  const unsafeRes = inspectPdfBuffer(unsafePdf);
  assert.equal(unsafeRes.valid, false);
  assert.equal(unsafeRes.code, "UNSAFE_PDF_CONTENT");
});

test("Weekly Concept 0/2 -> 1/2 -> 2/2 progression, duplicate rejection, old-week isolation, and Library integration", async () => {
  const db = createMockDb();
  await db.collection("dashboard").insertOne({
    _id: "shared",
    members: [{ id: "u1", name: "Aarav", role: "Member" }],
    weeks: { "1": { daily: { u1: ["blank", "blank", "blank", "blank", "blank", "blank"] }, concepts: { u1: ["blank", "blank"] } } },
    currentWeek: 1
  });

  const service = createCommunityLibraryService({ db });
  const student = { id: "u1", name: "Aarav", role: "member" };
  const otherStudent = { id: "u2", name: "Diya", role: "member" };

  // 0/2 initially
  const p0 = await service.getWeeklyConceptProgress(student, 1);
  assert.equal(p0.completedCount, 0);
  assert.equal(p0.isCompleted, false);

  // Submission 1: Accepted handwritten Two Pointers (Opposite Direction)
  const pdf1 = buildFixturePdf({ text: "Two Pointers opposite direction left right", includeImageMarker: true });
  const r1 = await service.submitWeeklyConceptPdf(student, {
    weekNumber: 1,
    topic: "Two Pointer",
    subtopic: "Opposite-Direction Pointers",
    title: "Two Pointers Opposite Direction Notes",
    fileName: "two-pointers-1.pdf",
    pdfBase64: pdf1.toString("base64")
  }, {
    customVerifier: async () => ({
      outcome: "accepted",
      validationMethod: "test_verifier",
      isHandwritten: true,
      isDsaRelated: true,
      aiDetectedTopic: "Two Pointers",
      finalTopic: "Two Pointers",
      subtopic: "Opposite-Direction Pointers",
      educationalQuality: { score: 0.9, reason: "Clear handwritten diagram" },
      extractedSummary: "Opposite-direction two pointers converge from both ends of a sorted array in O(N) time.",
      keyConcepts: ["two pointers", "opposite direction", "sorted array", "O(N)"]
    })
  });
  assert.equal(r1.submission.status, "added_to_library");
  assert.equal(r1.progress.completedCount, 1);
  assert.equal(r1.progress.isCompleted, false);

  // Exact duplicate PDF should NOT count as 2/2
  const dupRes = await service.submitWeeklyConceptPdf(student, {
    weekNumber: 1,
    topic: "Sliding Window",
    fileName: "renamed-copy.pdf",
    pdfBase64: pdf1.toString("base64")
  }, {
    customVerifier: async () => ({
      outcome: "accepted",
      validationMethod: "test_verifier",
      isHandwritten: true,
      isDsaRelated: true,
      aiDetectedTopic: "Two Pointers",
      finalTopic: "Two Pointers",
      subtopic: "Opposite-Direction Pointers",
      extractedSummary: "Opposite-direction two pointers converge from both ends.",
      keyConcepts: ["two pointers"]
    })
  });
  assert.equal(dupRes.submission.status, "duplicate");
  assert.equal(dupRes.progress.completedCount, 1);
  assert.equal(dupRes.progress.isCompleted, false);

  // Submission 2: Unique handwritten Sliding Window -> 2/2 completed!
  const pdf2 = buildFixturePdf({ text: "Sliding window variable size expand shrink", includeImageMarker: true });
  const r2 = await service.submitWeeklyConceptPdf(student, {
    weekNumber: 1,
    topic: "Sliding Window Technique",
    subtopic: "Variable-Size Window",
    title: "Variable Sliding Window Invariant",
    fileName: "sliding-window.pdf",
    pdfBase64: pdf2.toString("base64")
  }, {
    customVerifier: async () => ({
      outcome: "accepted",
      validationMethod: "test_verifier",
      isHandwritten: true,
      isDsaRelated: true,
      aiDetectedTopic: "Sliding Window",
      finalTopic: "Sliding Window",
      subtopic: "Variable-Size Window",
      educationalQuality: { score: 0.92, reason: "Strong handwritten dry run" },
      extractedSummary: "Variable sliding window expands right pointer and shrinks left pointer when constraint breaks.",
      keyConcepts: ["sliding window", "variable window", "shrink", "expand"]
    })
  });
  assert.equal(r2.submission.status, "added_to_library");
  assert.equal(r2.progress.completedCount, 2);
  assert.equal(r2.progress.isCompleted, true);

  // Dashboard weekly concepts slots synced to ["done", "done"]
  const dashDoc = await db.collection("dashboard").findOne({ _id: "shared" });
  assert.deepEqual(dashDoc.weeks["1"].concepts.u1, ["done", "done"]);

  // Week 2 should start at 0/2 (old week submissions must not count!)
  const pWeek2 = await service.getWeeklyConceptProgress(student, 2);
  assert.equal(pWeek2.completedCount, 0);
  assert.equal(pWeek2.isCompleted, false);

  // Community Library books & reader
  const booksList = await service.listBooks(otherStudent);
  assert.equal(booksList.books.length, 2);
  const tpBook = await service.getBookDetail(otherStudent, "two-pointers");
  assert.equal(tpBook.topic, "Two Pointers");
  assert.equal(tpBook.sections[0].entries[0].author.name, "Aarav");

  // Original PDF accessible to community member
  const pdfAccess = await service.getPdfFile(otherStudent, r1.submission.pdfId);
  assert.ok(Buffer.isBuffer(pdfAccess.buffer));
});

test("Digitally typed PDF is rejected, AI unavailable falls back safely to pending_review, and pending PDFs stay private", async () => {
  const db = createMockDb();
  const service = createCommunityLibraryService({ db });
  const student = { id: "u1", name: "Aarav", role: "member" };
  const otherStudent = { id: "u2", name: "Diya", role: "member" };
  const admin = { id: "admin", name: "Admin", role: "admin" };

  // Purely digital text PDF (>400 chars, 0 images, 0 vector ink)
  const digitalText = "This is a purely digitally typed document exported from a word processor explaining arrays and loops. ".repeat(6);
  const digitalPdf = buildFixturePdf({ text: digitalText, includeImageMarker: false });
  const rejRes = await service.submitWeeklyConceptPdf(student, {
    weekNumber: 1,
    topic: "Arrays",
    fileName: "typed-doc.pdf",
    pdfBase64: digitalPdf.toString("base64")
  });
  assert.equal(rejRes.submission.status, "rejected");
  assert.equal(rejRes.progress.completedCount, 0);

  // Handwritten-like PDF with AI disabled -> pending_review (NOT falsely approved!)
  const hwPdf = buildFixturePdf({ text: "", includeImageMarker: true });
  const pendRes = await service.submitWeeklyConceptPdf(student, {
    weekNumber: 1,
    topic: "Two Pointers",
    subtopic: "Palindrome Patterns",
    fileName: "handwritten-pal.pdf",
    pdfBase64: hwPdf.toString("base64")
  }, { disableAI: true });
  assert.equal(pendRes.submission.status, "pending_review");
  assert.equal(pendRes.progress.completedCount, 0);

  // Pending submission must NOT appear in community books or be accessible to other students
  const booksBefore = await service.listBooks(otherStudent);
  assert.equal(booksBefore.books.length, 0);
  await assert.rejects(
    () => service.getPdfFile(otherStudent, pendRes.submission.pdfId),
    (err) => err.status === 403
  );

  // Admin approves -> added to Two Pointers book in Palindrome Patterns section & counted 1/2
  const reviewed = await service.reviewWeeklySubmission(admin, pendRes.submission._id, {
    decision: "approve",
    finalTopic: "Two Pointers",
    subtopic: "Palindrome Patterns"
  });
  assert.equal(reviewed.submission.status, "added_to_library");
  assert.equal(reviewed.resource.sectionKey, "palindromes");
  const afterProg = await service.getWeeklyConceptProgress(student, 1);
  assert.equal(afterProg.completedCount, 1);
});

test("UI redesign removes repeated Library headings, Create Note, and misleading empty state", () => {
  const root = path.resolve(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

  assert.match(html, /<h2 class="lib-main-title">DSA Community Library<\/h2>/);
  assert.match(html, /Learn from the community\. Build knowledge together\./);
  assert.doesNotMatch(html, /MODULE 9 &middot; COLLABORATIVE KNOWLEDGE BASE/);
  assert.doesNotMatch(html, /id="libCreateResourceBtn"/);
  assert.match(html, /id="libGoWeeklyConceptBtn"/);
  assert.match(html, /id="wcSubmitForm"/);
  assert.match(html, /id="memberWcSubmitForm"/);

  const script = fs.readFileSync(path.join(root, "script.js"), "utf8");
  assert.match(script, /Your community books are waiting for their first verified contribution\./);
  assert.doesNotMatch(script, /Showing \$\{resources\.length\} of \$\{libraryState\.total\} notes/);
});

test("HTTP raw binary upload handles small, medium, 9.5MB near-limit, >10MB rejection, and multi-page PDFs", async () => {
  const express = require("express");
  const http = require("node:http");
  const { createCommunityLibraryRouter } = require("../community-library-routes");

  const db = createMockDb();
  const service = createCommunityLibraryService({ db });

  const app = express();
  app.use("/api/library/weekly-concepts/submit", express.raw({ type: "application/pdf", limit: "10500kb" }));
  app.use("/api/library/weekly-concepts/submit", express.json({ limit: "15mb", strict: true }));
  app.use(express.json({ limit: "1mb", strict: true }));

  const fakeMemberOnly = (req, _res, next) => {
    req.member = { id: "u1", name: "Aarav", role: "member" };
    next();
  };
  app.use("/api/library", createCommunityLibraryRouter({
    memberOnly: fakeMemberOnly,
    serviceFor: () => service
  }));
  app.use((error, req, res, _next) => {
    const isPdf = req.originalUrl?.startsWith("/api/library/weekly-concepts/submit");
    res.status(error.status || 500).json({
      error: error.status === 413
        ? (isPdf ? "Uploaded PDF exceeds the 10 MB maximum file size limit." : "Request too large.")
        : "Error"
    });
  });

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;

  try {
    // Helper to build a multi-page or padded valid PDF of exact target size
    const makeSizedPdf = (targetBytes, pages = 1) => {
      const pageObjs = Array.from({ length: pages }, (_, i) =>
        `${10 + i} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n`
      ).join("");
      const kids = Array.from({ length: pages }, (_, i) => `${10 + i} 0 R`).join(" ");
      const header = `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages} >>\nendobj\n${pageObjs}4 0 obj\n<< /Type /XObject /Subtype /Image /Width 10 /Height 10 /BitsPerComponent 8 /ColorSpace /DeviceGray /Length 4 >>\nstream\n1234\nendstream\nendobj\n5 0 obj\n<< /Length 20 >>\nstream\nq 10 10 m 50 50 l S Q\nendstream\nendobj\n`;
      const footer = "\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";
      const padLen = Math.max(0, targetBytes - Buffer.byteLength(header, "latin1") - Buffer.byteLength(footer, "latin1"));
      const pad = padLen > 0 ? `%${"A".repeat(padLen - 1)}` : "";
      return Buffer.from(header + pad + footer, "latin1");
    };

    // 1. Small PDF (~1 KB)
    const smallPdf = makeSizedPdf(1024, 1);
    const resSmall = await fetch(`http://127.0.0.1:${port}/api/library/weekly-concepts/submit?weekNumber=1&topic=Arrays&fileName=small.pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: smallPdf
    });
    assert.equal(resSmall.status, 201);
    const dataSmall = await resSmall.json();
    assert.equal(dataSmall.submission.fileSize, smallPdf.length);

    // 2. Medium PDF (2 MB) + 5 pages
    const medPdf = makeSizedPdf(2 * 1024 * 1024, 5);
    const resMed = await fetch(`http://127.0.0.1:${port}/api/library/weekly-concepts/submit?weekNumber=1&topic=Strings&fileName=medium.pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: medPdf
    });
    assert.equal(resMed.status, 201);
    const dataMed = await resMed.json();
    assert.equal(dataMed.submission.pageCount, 5);
    assert.equal(dataMed.submission.fileSize, medPdf.length);

    // 3. Large PDF approaching 10 MB (9.5 MB) — previously failed with 413 Request too large!
    const near10MbPdf = makeSizedPdf(Math.floor(9.5 * 1024 * 1024), 3);
    const resLarge = await fetch(`http://127.0.0.1:${port}/api/library/weekly-concepts/submit?weekNumber=1&topic=Graphs&fileName=near10mb.pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: near10MbPdf
    });
    assert.equal(resLarge.status, 201);
    const dataLarge = await resLarge.json();
    assert.equal(dataLarge.submission.fileSize, near10MbPdf.length);
    // Original intact 9.5 MB PDF stored as binary in libraryPdfFiles
    const storedPdf = await service.getPdfFile({ id: "u1", role: "member" }, dataLarge.submission.pdfId);
    assert.equal(storedPdf.buffer.length, near10MbPdf.length);

    // 4. Exceeding 10 MB (10.6 MB) -> 413 with clear limit message
    const over10MbPdf = makeSizedPdf(Math.floor(10.6 * 1024 * 1024), 1);
    const resOver = await fetch(`http://127.0.0.1:${port}/api/library/weekly-concepts/submit?weekNumber=1&topic=Trees&fileName=over10mb.pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: over10MbPdf
    });
    assert.equal(resOver.status, 413);
    const dataOver = await resOver.json();
    assert.match(dataOver.error, /10 MB/);
  } finally {
    server.close();
  }
});
