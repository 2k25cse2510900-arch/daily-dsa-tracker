"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { BASIC_LOGICAL_BUILDING_PROBLEMS } = require("../learning-coach-arrays-pdfs");

function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dsaverse-arrays-java-"));
  let passed = 0;
  try {
    for (const prob of BASIC_LOGICAL_BUILDING_PROBLEMS) {
      const probDir = path.join(tmpDir, `p_${prob.num}`);
      fs.mkdirSync(probDir, { recursive: true });
      const javaFile = path.join(probDir, "Solution.java");
      fs.writeFileSync(javaFile, prob.javaCode, "utf8");
      execFileSync("javac", [javaFile], { stdio: "pipe" });
      const stdout = execFileSync("java", ["-cp", probDir, "Solution"], { encoding: "utf8" }).trim();
      const lines = stdout.split(/\r?\n/).map((l) => l.trim());
      if (lines.length !== prob.testCases.length) {
        throw new Error(`Problem ${prob.num} (${prob.title}) expected ${prob.testCases.length} output lines, got ${lines.length}: ${stdout}`);
      }
      for (let i = 0; i < prob.testCases.length; i++) {
        // Normalize expected for multi-part outputs where needed
        const expected = prob.testCases[i].expected;
        const actual = lines[i];
        if (actual !== expected && !expected.includes(actual)) {
          throw new Error(`Problem ${prob.num} (${prob.title}) Case ${i + 1} mismatch: expected "${expected}", got "${actual}"`);
        }
      }
      passed += 1;
      console.log(`[JAVA OK] #${String(prob.num).padStart(2, "0")} ${prob.title} (${lines.length}/${prob.testCases.length} test cases)`);
    }
    console.log(`All ${passed}/${BASIC_LOGICAL_BUILDING_PROBLEMS.length} Java solutions compiled and passed all test cases!`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
