"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");

const { DSA_FUNDAMENTALS_SHEET } = require("../learning-coach-fundamentals-data");
const { DSA_ARRAYS_SHEET } = require("../learning-coach-arrays-data");
const { DSA_STRINGS_SHEET } = require("../learning-coach-strings-data");
const { classifyQuestionSource, PRACTICE_SPECS_BY_ID } = require("../learning-coach-practice-specs");
const { createLearningCoachProgressRouter, runPracticeEvaluation } = require("../learning-coach-progress-routes");

const root = path.resolve(__dirname, "..");

test("Phase 2: Source classification distinguishes all external vs DSAverse-original questions accurately", () => {
  const pfOriginals = DSA_FUNDAMENTALS_SHEET.practiceQuestions.filter((q) => q.platform === "DSAverse Original Practice");
  const pfExternals = DSA_FUNDAMENTALS_SHEET.practiceQuestions.filter((q) => q.platform !== "DSAverse Original Practice");
  assert.equal(pfOriginals.length, 48);
  assert.equal(pfExternals.length, 4);

  for (const q of pfOriginals) {
    const cls = classifyQuestionSource(q);
    assert.equal(cls.sourceType, "dsaverse-original");
    assert.equal(cls.actionLabel, "Practice");
    assert.equal(cls.url, null);
    assert.ok(PRACTICE_SPECS_BY_ID[q.id], `Missing practice spec for original question ${q.id}`);
    assert.ok(PRACTICE_SPECS_BY_ID[q.id].testCases.length >= 1, `Missing testCases for ${q.id}`);
  }

  for (const q of [...pfExternals, ...DSA_ARRAYS_SHEET.practiceQuestions, ...DSA_STRINGS_SHEET.practiceQuestions]) {
    const cls = classifyQuestionSource(q);
    assert.equal(cls.sourceType, "external", `Expected external classification for ${q.id}`);
    assert.ok(/^Solve on (LeetCode|GeeksforGeeks)$/.test(cls.actionLabel), `Unexpected label: ${cls.actionLabel}`);
    assert.ok(/^https:\/\/(leetcode\.com|www\.geeksforgeeks\.org)\//.test(cls.url), `Invalid external URL: ${cls.url}`);
  }
});

test("Phase 3: Real Java execution evaluates numeric, string, array, and stdin problems (Accepted, Wrong Answer, Compile/Runtime Error)", async () => {
  // 1. Numeric problem: pfq-sum2 (Accepted + Wrong Answer + Compilation Error + Runtime Error)
  const sumSpec = PRACTICE_SPECS_BY_ID["pfq-sum2"];
  const sumPass = await runPracticeEvaluation(sumSpec, `class Solution {\n    public int solve(int a, int b) {\n        return a + b;\n    }\n}`);
  assert.equal(sumPass.verdict, "Accepted");
  assert.equal(sumPass.passedCount, 3);
  assert.equal(sumPass.totalCount, 3);

  const sumWrong = await runPracticeEvaluation(sumSpec, `class Solution {\n    public int solve(int a, int b) {\n        return a - b;\n    }\n}`);
  assert.equal(sumWrong.verdict, "Wrong Answer");
  assert.ok(sumWrong.passedCount < sumWrong.totalCount);

  const sumCompileErr = await runPracticeEvaluation(sumSpec, `class Solution {\n    public int solve(int a, int b) {\n        return a + b\n    }\n}`);
  assert.equal(sumCompileErr.verdict, "Compilation Error");
  assert.ok(sumCompileErr.compileOutput.length > 0);

  const sumRuntimeErr = await runPracticeEvaluation(sumSpec, `class Solution {\n    public int solve(int a, int b) {\n        int x = 1 / 0;\n        return a + b + x;\n    }\n}`);
  assert.equal(sumRuntimeErr.verdict, "Runtime Error");

  // 2. String return problem: pfq-evenodd
  const evenOddSpec = PRACTICE_SPECS_BY_ID["pfq-evenodd"];
  const evenOddPass = await runPracticeEvaluation(evenOddSpec, `class Solution {\n    public String checkEvenOdd(int n) {\n        return (n % 2 == 0) ? "Even" : "Odd";\n    }\n}`);
  assert.equal(evenOddPass.verdict, "Accepted");
  assert.equal(evenOddPass.passedCount, 4);

  // 3. Array return problem: pfq-fibo
  const fibSpec = PRACTICE_SPECS_BY_ID["pfq-fibo"];
  const fibPass = await runPracticeEvaluation(fibSpec, `class Solution {\n    public int[] fibonacci(int n) {\n        int[] res = new int[n];\n        if (n > 1) res[1] = 1;\n        for (int i = 2; i < n; i++) res[i] = res[i - 1] + res[i - 2];\n        return res;\n    }\n}`);
  assert.equal(fibPass.verdict, "Accepted");
  assert.equal(fibPass.passedCount, 3);

  // 4. Stdin/stdout problem: pfq-hello
  const helloSpec = PRACTICE_SPECS_BY_ID["pfq-hello"];
  const helloPass = await runPracticeEvaluation(helloSpec, `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}`);
  assert.equal(helloPass.verdict, "Accepted");
  assert.equal(helloPass.passedCount, 1);
});

test("Phase 3 API route /practice/run executes Java code and enforces auth", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/learning-coach", createLearningCoachProgressRouter({
    getDb: () => null,
    memberOnly: (req, res, next) => {
      if (req.headers["x-test-auth"] !== "ok") return res.status(401).json({ error: "Unauthorized" });
      req.member = { id: "u1" };
      next();
    }
  }));
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const unauth = await fetch(`${baseUrl}/api/learning-coach/practice/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: "pfq-sum2", sourceCode: "class Solution { public int solve(int a,int b){return a+b;} }", language: "java" })
    });
    assert.equal(unauth.status, 401);

    const okRes = await fetch(`${baseUrl}/api/learning-coach/practice/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-auth": "ok" },
      body: JSON.stringify({ questionId: "pfq-sum2", sourceCode: "class Solution { public int solve(int a,int b){return a+b;} }", language: "java" })
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assert.equal(data.verdict, "Accepted");
    assert.equal(data.passedCount, 3);
  } finally {
    server.close();
  }
});

test("Phase 4 UI: Practice workspace exists separately from AI Code Mentor and script.js wires source routing", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.includes('id="practiceWorkspacePage"'));
  assert.ok(html.includes('id="aiMentorPage"'));
  assert.ok(html.includes('/learning-coach-practice-specs.js'));

  const scriptJs = fs.readFileSync(path.join(root, "script.js"), "utf8");
  assert.ok(scriptJs.includes("function openPracticeWorkspace"));
  assert.ok(scriptJs.includes("function runPracticeTests"));
  assert.ok(scriptJs.includes("classifyLearningCoachQuestion"));
  assert.ok(!scriptJs.includes("data-open-mentor-q"));

  const serverJs = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.ok(serverJs.includes('app.get("/learning-coach-practice-specs.js"'), "server.js must serve /learning-coach-practice-specs.js");
});
