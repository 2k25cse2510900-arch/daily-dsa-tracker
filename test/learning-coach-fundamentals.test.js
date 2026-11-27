"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");

const { DSA_FUNDAMENTALS_SHEET } = require("../learning-coach-fundamentals-data");
const { createLearningCoachProgressRouter } = require("../learning-coach-progress-routes");

const root = path.resolve(__dirname, "..");

test("Programming Fundamentals defines 15-section roadmap, 52 practice questions (with DSAverse Original labels), and unique IDs", () => {
  assert.equal(DSA_FUNDAMENTALS_SHEET.topicId, "programming-fundamentals");
  assert.equal(DSA_FUNDAMENTALS_SHEET.roadmapSections.length, 15);
  assert.equal(DSA_FUNDAMENTALS_SHEET.notes.length, 8);
  assert.equal(DSA_FUNDAMENTALS_SHEET.ppt.filename, "Programming_Fundamentals_Java.pptx");
  assert.equal(DSA_FUNDAMENTALS_SHEET.ppt.slideCount, 30);
  assert.equal(DSA_FUNDAMENTALS_SHEET.ppt.slides.length, 30);
  assert.equal(DSA_FUNDAMENTALS_SHEET.javaExamples.length, 12);
  assert.equal(DSA_FUNDAMENTALS_SHEET.practiceQuestions.length, 52);
  assert.equal(DSA_FUNDAMENTALS_SHEET.tricksAndPatterns.length, 7);
  assert.equal(DSA_FUNDAMENTALS_SHEET.externalResources.length, 6);

  const uniqueCount = new Set(DSA_FUNDAMENTALS_SHEET.trackableIds).size;
  assert.equal(DSA_FUNDAMENTALS_SHEET.trackableIds.length, uniqueCount);

  const originals = DSA_FUNDAMENTALS_SHEET.practiceQuestions.filter((q) => q.platform === "DSAverse Original Practice");
  const externals = DSA_FUNDAMENTALS_SHEET.practiceQuestions.filter((q) => q.platform !== "DSAverse Original Practice");
  assert.equal(originals.length, 48);
  assert.equal(externals.length, 4);
  for (const q of externals) {
    assert.ok(/^https:\/\/www\.geeksforgeeks\.org\//.test(q.url), `External URL must be valid GFG link: ${q.url}`);
  }
  for (const r of DSA_FUNDAMENTALS_SHEET.externalResources) {
    assert.ok(/^https:\/\//.test(r.url), `Invalid resource URL: ${r.url}`);
  }
});

test("Programming_Fundamentals_Java.pptx exists on disk with valid PPTX/ZIP header", () => {
  const pptPath = path.join(root, "DSAverse_Learning_Library", "00_Programming_Fundamentals", "Programming_Fundamentals_Java.pptx");
  assert.ok(fs.existsSync(pptPath), "Programming_Fundamentals_Java.pptx must exist");
  const buf = fs.readFileSync(pptPath);
  assert.ok(buf.length > 20000);
  assert.equal(buf.slice(0, 2).toString("utf8"), "PK");
});

test("Learning Coach progress API tracks Programming Fundamentals independently from Arrays & Strings", async () => {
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

  let currentUser = "user-pf-1";
  const app = express();
  app.use(express.json());
  app.use("/api/learning-coach", createLearningCoachProgressRouter({
    getDb: () => fakeDb,
    memberOnly: (req, _res, next) => { req.member = { id: currentUser }; next(); }
  }));

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    let res = await fetch(`${baseUrl}/api/learning-coach/progress/programming-fundamentals/items/pfq-hello`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true })
    });
    let body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.completedCount, 1);

    res = await fetch(`${baseUrl}/api/learning-coach/progress`);
    body = await res.json();
    assert.equal(body.topics["programming-fundamentals"].completedCount, 1);
    assert.equal(body.topics.arrays.completedCount, 0);
    assert.equal(body.topics.strings.completedCount, 0);

    currentUser = "user-pf-2";
    res = await fetch(`${baseUrl}/api/learning-coach/progress`);
    body = await res.json();
    assert.equal(body.topics["programming-fundamentals"].completedCount, 0);
  } finally {
    server.close();
  }
});
