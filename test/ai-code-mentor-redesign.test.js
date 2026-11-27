"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("AI Code Mentor Redesign: HTML Structure & Tabs Parity", async (t) => {
  const rootHtml = fs.readFileSync("index.html", "utf8");
  const publicHtml = fs.readFileSync("public/index.html", "utf8");

  await t.test("1. Root and public index.html have 100% parity", () => {
    assert.equal(rootHtml.replace(/\r\n/g, "\n"), publicHtml.replace(/\r\n/g, "\n"));
  });

  await t.test("2. Breadcrumb element #mentorBreadcrumbTitle is present", () => {
    assert.match(rootHtml, /id="mentorBreadcrumbTitle"/);
    assert.match(rootHtml, /class="mentor-breadcrumb"/);
  });

  await t.test("3. All four right-side tab buttons are present with correct data-mentor-tab attributes", () => {
    assert.match(rootHtml, /id="mentorTabBtnSpecs"[^>]*data-mentor-tab="specs"/);
    assert.match(rootHtml, /id="mentorTabBtnReview"[^>]*data-mentor-tab="review"/);
    assert.match(rootHtml, /id="mentorTabBtnSolutions"[^>]*data-mentor-tab="solutions"/);
    assert.match(rootHtml, /id="mentorTabBtnVisualizer"[^>]*data-mentor-tab="visualizer"/);
  });

  await t.test("4. All four right-side tab panels are present with distinct IDs", () => {
    assert.match(rootHtml, /id="mentorTabSpecs"/);
    assert.match(rootHtml, /id="mentorTabReview"/);
    assert.match(rootHtml, /id="mentorTabSolutions"/);
    assert.match(rootHtml, /id="mentorTabVisualizer"/);
  });

  await t.test("5. Concept C CTA buttons are present in visualizer panel", () => {
    assert.match(rootHtml, /id="mentorLaunchAnimaticBtn"/);
    assert.match(rootHtml, /id="mentorLaunchLabBtn"/);
  });
});

test("AI Code Mentor Redesign: CSS Styles & Parity", async (t) => {
  const rootCss = fs.readFileSync("style.css", "utf8");
  const publicCss = fs.readFileSync("public/style.css", "utf8");

  await t.test("1. Root and public style.css have 100% parity", () => {
    assert.equal(rootCss.replace(/\r\n/g, "\n"), publicCss.replace(/\r\n/g, "\n"));
  });

  await t.test("2. Contains breadcrumb, tab pills, and lab card styles", () => {
    assert.match(rootCss, /\.mentor-breadcrumb/);
    assert.match(rootCss, /\.mentor-panel-tabs/);
    assert.match(rootCss, /\.mentor-tab-btn/);
    assert.match(rootCss, /\.mentor-tab-panel/);
    assert.match(rootCss, /\.mentor-lab-cta-card/);
  });
});

test("AI Code Mentor Redesign: JavaScript Controller & Anti-Fabrication Guards", async (t) => {
  const rootJs = fs.readFileSync("script.js", "utf8");
  const publicJs = fs.readFileSync("public/script.js", "utf8");

  await t.test("1. Root and public script.js have 100% parity", () => {
    assert.equal(rootJs.replace(/\r\n/g, "\n"), publicJs.replace(/\r\n/g, "\n"));
  });

  await t.test("2. switchMentorRightTab function is defined and handles all 4 tabs", () => {
    assert.match(rootJs, /function switchMentorRightTab\(tabKey\)/);
    assert.match(rootJs, /mentorTabBtnSpecs/);
    assert.match(rootJs, /mentorTabBtnReview/);
    assert.match(rootJs, /mentorTabBtnSolutions/);
    assert.match(rootJs, /mentorTabBtnVisualizer/);
  });

  await t.test("3. Status badge defaults to Unverified / Unspecified, never blindly to Accepted", () => {
    assert.match(rootJs, /status-unverified/);
    assert.doesNotMatch(rootJs, /const status = params\.status \|\| "Accepted";/);
  });

  await t.test("4. Strict Anti-Fabrication: Empty code does NOT auto-inject sample template during analysis", () => {
    assert.doesNotMatch(rootJs, /if \(!codeToAnalyze && data\.hasLocalSolution && data\.buggyCodeByLang\) \{[\s\S]*?codeToAnalyze = currentMentorBuggyState/);
  });

  await t.test("5. Dynamic technique classification: No hardcoded 'Two Pointers' fallback", () => {
    assert.doesNotMatch(rootJs, /optTechBadge\.textContent = solOpt\?\.approach \|\| solOpt\?\.technique \|\| "Two Pointers";/);
  });

  await t.test("6. Variable Watch: Maps AST variables or shows clear status message", () => {
    assert.match(rootJs, /analysisResult\?\.variableAnalysis \|\| analysisResult\?\.codeIntel\?\.variables/);
  });

  await t.test("7. Cumulative progressive hints: Reveals hints incrementally without hiding prior ones", () => {
    assert.match(rootJs, /hintsList\.slice\(0, revealedCount\)\.map/);
  });
});
