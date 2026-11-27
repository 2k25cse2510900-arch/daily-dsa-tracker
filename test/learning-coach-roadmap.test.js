"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { DSA_ROADMAP_SHEET, FUTURE_SECTIONS } = require("../learning-coach-roadmap-data");

const root = path.resolve(__dirname, "..");

test("Phase 1 Striver-inspired DSA Sheet defines all 23 sequential topics (01 Programming Fundamentals -> 23 Advanced DSA)", () => {
  assert.equal(DSA_ROADMAP_SHEET.length, 23);
  assert.equal(DSA_ROADMAP_SHEET[0].order, 1);
  assert.equal(DSA_ROADMAP_SHEET[0].title, "Programming Fundamentals");
  assert.equal(DSA_ROADMAP_SHEET[1].order, 2);
  assert.equal(DSA_ROADMAP_SHEET[1].title, "Arrays");
  assert.equal(DSA_ROADMAP_SHEET[22].order, 23);
  assert.equal(DSA_ROADMAP_SHEET[22].title, "Advanced DSA");

  assert.equal(FUTURE_SECTIONS.length, 3);
  assert.deepEqual(
    FUTURE_SECTIONS.map((s) => s.title),
    ["Notes / Presentation Material", "Practice Questions", "External Learning Resources"]
  );

  const seenIds = new Set();
  DSA_ROADMAP_SHEET.forEach((topic, idx) => {
    assert.equal(topic.order, idx + 1);
    assert.ok(!seenIds.has(topic.id), `Duplicate topic id: ${topic.id}`);
    seenIds.add(topic.id);
    assert.ok(Array.isArray(topic.groups) && topic.groups.length >= 2, `${topic.title} must define topic-specific groups`);
    assert.ok(Array.isArray(topic.futureSections) && topic.futureSections.length === 3, `${topic.title} must reserve all 3 future sections`);
  });

  const arraysTopic = DSA_ROADMAP_SHEET[1];
  assert.deepEqual(
    arraysTopic.groups.map((g) => g.title),
    ["Fundamentals", "Logic Building", "Basic Problems", "Intermediate Problems", "Advanced Problems"]
  );
});

test("Learning Coach HTML exposes compact Striver-style roadmap sheet without dashboard clutter", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const start = html.indexOf('<section id="learningCoachPage"');
  const end = html.indexOf("</section>", start);
  assert.ok(start >= 0 && end > start);
  const coachHtml = html.slice(start, end);

  assert.ok(coachHtml.includes("DSA ZERO &rarr; DSA HERO"));
  assert.ok(coachHtml.includes("DSA Roadmap Sheet"));
  assert.ok(coachHtml.includes('id="coachSheetContainer"'));

  for (const removed of ["coachMockTestStage", "coachPracticeContainer", "coachSyncDailyBtn", "coachRoadmapSearchInput"]) {
    assert.ok(!coachHtml.includes(removed), `Removed Learning Coach clutter should not be present: ${removed}`);
  }
});
