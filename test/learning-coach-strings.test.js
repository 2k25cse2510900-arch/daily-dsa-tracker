"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");

const { DSA_FUNDAMENTALS_SHEET } = require("../learning-coach-fundamentals-data");
const { DSA_STRINGS_SHEET } = require("../learning-coach-strings-data");
const { createLearningCoachProgressRouter } = require("../learning-coach-progress-routes");

const root = path.resolve(__dirname, "..");

test("Strings data module defines 9-section roadmap, 26 Java examples, 36 verified questions, and unique IDs", () => {
  assert.equal(DSA_STRINGS_SHEET.topicId, "strings");
  assert.equal(DSA_STRINGS_SHEET.roadmapSections.length, 9);
  assert.equal(DSA_STRINGS_SHEET.notes.length, 9);
  assert.equal(DSA_STRINGS_SHEET.ppt.filename, "Strings_Java_Learning.pptx");
  assert.equal(DSA_STRINGS_SHEET.ppt.slideCount, 25);
  assert.equal(DSA_STRINGS_SHEET.ppt.slides.length, 25);
  assert.equal(DSA_STRINGS_SHEET.javaExamples.length, 26);
  assert.equal(DSA_STRINGS_SHEET.practiceQuestions.length, 36);
  assert.equal(DSA_STRINGS_SHEET.tricksAndPatterns.length, 12);
  assert.equal(DSA_STRINGS_SHEET.externalResources.length, 4);

  const uniqueCount = new Set(DSA_STRINGS_SHEET.trackableIds).size;
  assert.equal(DSA_STRINGS_SHEET.trackableIds.length, uniqueCount);
  assert.equal(uniqueCount, 63, `Expected 63 active 7-level Strings trackable IDs, got ${uniqueCount}`);

  for (const pat of DSA_STRINGS_SHEET.roadmapSections[6].items) {
    for (const key of ["whatIsIt", "whyUseIt", "whenToRecognize", "bruteForce", "optimized", "javaExample", "dryRun", "timeComplexity", "spaceComplexity", "commonMistakes", "relatedQuestions"]) {
      assert.ok(pat[key] && (Array.isArray(pat[key]) ? pat[key].length > 0 : String(pat[key]).length >= 4), `${pat.title} missing ${key}`);
    }
  }

  for (const q of DSA_STRINGS_SHEET.practiceQuestions) {
    assert.ok(/^https:\/\/(leetcode\.com|www\.geeksforgeeks\.org)\//.test(q.url), `Invalid URL for ${q.title}: ${q.url}`);
  }
  for (const r of DSA_STRINGS_SHEET.externalResources) {
    assert.ok(/^https:\/\//.test(r.url), `Invalid resource URL: ${r.url}`);
  }
});

test("Strings_Java_Learning.pptx exists on disk with valid PPTX/ZIP header", () => {
  const pptPath = path.join(root, "DSAverse_Learning_Library", "01_Strings", "Strings_Java_Learning.pptx");
  assert.ok(fs.existsSync(pptPath), "Strings_Java_Learning.pptx must exist");
  const buf = fs.readFileSync(pptPath);
  assert.ok(buf.length > 20000, "PPTX file should be non-trivial");
  assert.equal(buf.slice(0, 2).toString("utf8"), "PK", "PPTX must have valid ZIP PK signature");
});

test("Learning Coach progress API persists Strings independently from Arrays and enforces user isolation", async () => {
  const store = new Map();
  const fakeDb = {
    collection: () => ({
      find: ({ userId }) => ({
        toArray: async () => Array.from(store.values()).filter((d) => d.userId === userId)
      }),
      findOne: async ({ _id }) => store.get(_id) || null,
      updateOne: async ({ _id }, update) => {
        const existing = store.get(_id) || { _id, completedIds: [] };
        let nextIds = [...existing.completedIds];
        if (update.$addToSet?.completedIds) {
          if (!nextIds.includes(update.$addToSet.completedIds)) nextIds.push(update.$addToSet.completedIds);
        }
        if (update.$pull?.completedIds) {
          nextIds = nextIds.filter((id) => id !== update.$pull.completedIds);
        }
        store.set(_id, { ...existing, ...update.$set, completedIds: nextIds });
      }
    })
  };

  let currentUser = "user-one";
  const app = express();
  app.use(express.json());
  app.use("/api/learning-coach", createLearningCoachProgressRouter({
    getDb: () => fakeDb,
    memberOnly: (req, _res, next) => { req.member = { id: currentUser }; next(); }
  }));

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    let res = await fetch(`${baseUrl}/api/learning-coach/progress`);
    let body = await res.json();
    assert.equal(body.topics.arrays.totalCount, 65);
    assert.equal(body.topics.strings.totalCount, DSA_STRINGS_SHEET.trackableIds.length);
    assert.equal(body.overall.totalCount, DSA_FUNDAMENTALS_SHEET.trackableIds.length + 65 + DSA_STRINGS_SHEET.trackableIds.length);

    res = await fetch(`${baseUrl}/api/learning-coach/progress/strings/items/sq-valid-anagram`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true })
    });
    body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.completedCount, 1);
    assert.equal(body.overall.completedCount, 1);

    // User two must still see 0
    currentUser = "user-two";
    res = await fetch(`${baseUrl}/api/learning-coach/progress`);
    body = await res.json();
    assert.equal(body.topics.strings.completedCount, 0);
  } finally {
    server.close();
  }
});
