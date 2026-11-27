"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {
  classifyAlgorithmPattern,
  buildAdaptiveAlgorithmTrace,
  generateLearningStepGuide
} = require("../learning-mode-and-trace-engine");

test("Universal Pattern Classifier adapts across DSA domains without hardcoding", () => {
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Binary Search on Rotated Array" } }), "binary-search");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Longest Substring Without Repeating Characters", topics: ["Sliding Window"] } }), "sliding-window");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Daily Temperatures", topics: ["Monotonic Stack"] } }), "stack");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Kth Largest Element", topics: ["Heap (Priority Queue)"] } }), "heap");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Reverse Linked List", topics: ["Linked List"] } }), "linked-list");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Invert Binary Tree", topics: ["Tree"] } }), "tree");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Network Delay Time", topics: ["Dijkstra"] } }), "dijkstra");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Coin Change", topics: ["Dynamic Programming"] } }), "dp");
  assert.equal(classifyAlgorithmPattern({ problem: { title: "Subsets", topics: ["Backtracking"] } }), "backtracking");
});

test("Adaptive Trace Engine generates synchronized code lines, visual kind, and variables", () => {
  const stackTrace = buildAdaptiveAlgorithmTrace({
    problem: { title: "Daily Temperatures", topics: ["Monotonic Stack"] },
    sourceCode: "def daily(t):\n  st = []\n  for i, v in enumerate(t):\n    while st and t[st[-1]] < v:\n      st.pop()\n    st.append(i)\n  return []",
    language: "python3"
  });
  assert.equal(stackTrace.visualKind, "stack");
  assert.equal(stackTrace.isLiveExecution, false);
  assert.ok(stackTrace.steps.length >= 3);
  stackTrace.steps.forEach(step => {
    assert.ok(Number.isInteger(step.lineIndex) && step.lineIndex >= 0);
    assert.equal(step.visual.kind, "stack");
    assert.ok(step.variables && typeof step.variables === "object");
  });

  const dijkstraTrace = buildAdaptiveAlgorithmTrace({
    problem: { title: "Dijkstra Shortest Path", topics: ["Graph"] },
    sourceCode: "dist = {0: 0}\n# dijkstra",
    language: "python3"
  });
  assert.equal(dijkstraTrace.visualKind, "dijkstra");
  assert.ok(dijkstraTrace.steps.every(s => s.visual.kind === "dijkstra" && s.visual.distances));
});

test("Learning Mode supports no-code progression without spoiling solution prematurely", async () => {
  const overview = await generateLearningStepGuide({
    action: "overview",
    stage: "understand",
    problemTitle: "Search in Rotated Sorted Array",
    problemDescription: "Find target index in rotated ascending sorted array in O(log n).",
    language: "java",
    sourceCode: ""
  });
  assert.equal(overview.mode, "learning");
  assert.equal(overview.pattern, "binary-search");
  assert.equal(overview.revealedCode, null);
  assert.ok(overview.guidance.length > 20);
  assert.ok(overview.trace.steps.length >= 2);

  const hint1 = await generateLearningStepGuide({
    action: "hint",
    hintIndex: 1,
    problemTitle: "Search in Rotated Sorted Array",
    language: "java"
  });
  assert.equal(hint1.revealedCode, null);
  assert.match(hint1.heading, /Hint 1/);

  const revealed = await generateLearningStepGuide({
    action: "reveal-solution",
    problemSlug: "search-in-rotated-sorted-array",
    problemTitle: "Search in Rotated Sorted Array",
    language: "java"
  });
  assert.equal(revealed.mode, "learning");
  assert.ok(typeof revealed.heading === "string");
});

test("Frontend and routes wire Learning Mode, Home Hub, A-L Panel, and Adaptive Visuals", () => {
  const html = fs.readFileSync("index.html", "utf8");
  const routes = fs.readFileSync("ai-code-mentor-routes.js", "utf8");
  const css = fs.readFileSync("style.css", "utf8");

  assert.match(routes, /\/learning-guide/);
  assert.match(html, /id="mentorHomeSection"/);
  assert.match(html, /id="mentorHomeTodayGrid"/);
  assert.match(html, /id="mentorHomeHistoryGrid"/);
  assert.match(html, /id="mentorAdaptiveVisualStage"/);
  assert.match(html, /id="mentorLiveDryRunCard"/);
  assert.match(html, /id="mentorAccordionPanel"/);
  assert.match(html, /id="mentorLearningModeCard"/);
  assert.match(css, /#141311/);
  assert.match(css, /#FF6A2A/);
});
