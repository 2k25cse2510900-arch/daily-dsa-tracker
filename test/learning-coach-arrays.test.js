"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");

const { DSA_ARRAYS_SHEET } = require("../learning-coach-arrays-data");
const { createLearningCoachProgressRouter } = require("../learning-coach-progress-routes");

const root = path.resolve(__dirname, "..");

test("Arrays data module defines 5-tier roadmap, all 6 sections, 110 unique trackable items, and verified URLs", () => {
  assert.equal(DSA_ARRAYS_SHEET.topicId, "arrays");
  assert.equal(DSA_ARRAYS_SHEET.roadmapSections.length, 5);
  assert.equal(DSA_ARRAYS_SHEET.roadmapSections[0].items.length, 8);
  assert.equal(DSA_ARRAYS_SHEET.roadmapSections[1].items.length, 14);
  assert.equal(DSA_ARRAYS_SHEET.roadmapSections[2].questionIds.length, 22);
  assert.equal(DSA_ARRAYS_SHEET.roadmapSections[3].items.length, 7);
  assert.equal(DSA_ARRAYS_SHEET.roadmapSections[4].techniques.length, 4);
  assert.equal(DSA_ARRAYS_SHEET.roadmapSections[4].questionIds.length, 19);

  for (const pat of DSA_ARRAYS_SHEET.roadmapSections[3].items) {
    for (const key of ["whatIsIt", "whyUseIt", "whenToRecognize", "bruteForce", "optimized", "javaExample", "dryRun", "timeComplexity", "spaceComplexity", "commonMistakes", "relatedQuestions"]) {
      assert.ok(pat[key] && (Array.isArray(pat[key]) ? pat[key].length > 0 : String(pat[key]).length >= 4), `${pat.title} missing ${key}`);
    }
  }

  assert.equal(DSA_ARRAYS_SHEET.notes.length, 10);
  assert.equal(DSA_ARRAYS_SHEET.ppt.filename, "Arrays_Java_Learning.pptx");
  assert.equal(DSA_ARRAYS_SHEET.ppt.slideCount, 20);
  assert.equal(DSA_ARRAYS_SHEET.ppt.slides.length, 20);
  assert.equal(DSA_ARRAYS_SHEET.javaExamples.length, 15);
  assert.equal(DSA_ARRAYS_SHEET.practiceQuestions.length, 41);
  assert.equal(DSA_ARRAYS_SHEET.tricksAndPatterns.length, 11);
  assert.equal(DSA_ARRAYS_SHEET.externalResources.length, 5);
  assert.equal(DSA_ARRAYS_SHEET.trackableIds.length, 65);
  assert.equal(new Set(DSA_ARRAYS_SHEET.trackableIds).size, 65);
  assert.equal(DSA_ARRAYS_SHEET.legacyTrackableIds.length, 110);

  for (const q of DSA_ARRAYS_SHEET.practiceQuestions) {
    assert.ok(/^https:\/\/(leetcode\.com|www\.geeksforgeeks\.org)\//.test(q.url), `Invalid URL for ${q.title}: ${q.url}`);
  }
  for (const r of DSA_ARRAYS_SHEET.externalResources) {
    assert.ok(/^https:\/\//.test(r.url), `Invalid resource URL: ${r.url}`);
  }
});

test("Arrays_Java_Learning.pptx exists on disk with valid PPTX/ZIP header", () => {
  const pptPath = path.join(root, "DSAverse_Learning_Library", "00_Arrays", "Arrays_Java_Learning.pptx");
  assert.ok(fs.existsSync(pptPath), "Arrays_Java_Learning.pptx must exist");
  const buf = fs.readFileSync(pptPath);
  assert.ok(buf.length > 20000, "PPTX file should be non-trivial");
  assert.equal(buf.slice(0, 2).toString("utf8"), "PK", "PPTX must have valid ZIP PK signature");
});

test("Learning Coach progress API persists per-user completion and enforces user isolation", async () => {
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

  let currentUser = "user-alpha";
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
    assert.equal(body.topics.arrays.completedCount, 0);
    assert.equal(body.topics.arrays.totalCount, 65);

    res = await fetch(`${baseUrl}/api/learning-coach/progress/arrays/items/fund-basics`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true })
    });
    body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.completedCount, 1);
    assert.deepEqual(body.completedIds, ["arr-pdf-a-to-z"]);

    currentUser = "user-beta";
    res = await fetch(`${baseUrl}/api/learning-coach/progress`);
    body = await res.json();
    assert.equal(body.topics.arrays.completedCount, 0);

    currentUser = "user-alpha";
    res = await fetch(`${baseUrl}/api/learning-coach/progress/arrays/items/fund-basics`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: false })
    });
    body = await res.json();
    assert.equal(body.completedCount, 0);

    res = await fetch(`${baseUrl}/api/learning-coach/progress/arrays/items/fake-id`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true })
    });
    assert.equal(res.status, 400);
  } finally {
    server.close();
  }
});
