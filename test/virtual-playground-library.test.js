"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("Virtual Playground HTML renders clean Video Library without removed Lab tabs", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const start = html.indexOf('<section id="visualizerPage"');
  const end = html.indexOf("</section>", start);
  assert.ok(start >= 0 && end > start);
  const visHtml = html.slice(start, end);

  assert.ok(visHtml.includes("Virtual Playground"));
  assert.ok(visHtml.includes("Algorithm Video Library"));
  assert.ok(visHtml.includes('id="visVideoLibraryGrid"'));
  assert.ok(visHtml.includes('id="visVideoPlayerView"'));
  assert.ok(visHtml.includes('id="visBackToLibraryBtn"'));

  for (const removed of ["Simulation Lab", "Line Dry Run", "AI Code Trace", "visComparePanel", "visHistoryPanel"]) {
    assert.ok(!visHtml.includes(removed), `Removed interface item still present: ${removed}`);
  }
});

test("All 12 dsavideos MP4 files are referenced in APPROVED_LAB_VIDEOS", () => {
  const script = fs.readFileSync(path.join(root, "script.js"), "utf8");
  const files = fs.readdirSync(path.join(root, "dsavideos")).filter(f => f.endsWith(".mp4"));
  assert.equal(files.length, 12);
  for (const file of files) {
    assert.ok(script.includes(`/learning-videos/${file}`), `Missing /learning-videos/${file} in script.js`);
  }
});

test("All 12 custom algorithm SVG covers exist and are referenced in APPROVED_LAB_VIDEOS", () => {
  const script = fs.readFileSync(path.join(root, "script.js"), "utf8");
  const coverDir = path.join(root, "video-covers");
  const covers = fs.readdirSync(coverDir).filter(f => f.endsWith(".svg"));
  assert.equal(covers.length, 12);
  for (const cover of covers) {
    assert.ok(script.includes(`/video-covers/${cover}`), `Missing /video-covers/${cover} in script.js`);
    const content = fs.readFileSync(path.join(coverDir, cover), "utf8");
    assert.ok(content.includes("<svg") && content.includes('viewBox="0 0 640 360"'), `Invalid SVG cover: ${cover}`);
  }
});
