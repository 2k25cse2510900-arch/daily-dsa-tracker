"use strict";

/**
 * DSAverse AI Code Mentor — Module 5: Code Execution & Verification Engine
 * 
 * Provides isolated, sandboxed execution and verification for student submissions
 * and generated multi-tier solutions (Brute Force, Improved, Optimal).
 */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");

// Supported Languages (Matches Module 4)
const SUPPORTED_LANGUAGES = Object.freeze([
  "java",
  "python3",
  "python",
  "cpp",
  "javascript",
  "typescript",
  "go",
  "rust"
]);

// Judge0 Language IDs mapping
const JUDGE0_LANGUAGE_MAP = Object.freeze({
  java: 62,        // Java (OpenJDK 13/17)
  python3: 71,     // Python (3.8.1)
  python: 71,      // Python 3
  cpp: 54,         // C++ (GCC 9.2.0)
  javascript: 63,  // JavaScript (Node.js 12.14.0)
  typescript: 74,  // TypeScript (3.7.4)
  go: 60,          // Go (1.13.5)
  rust: 73         // Rust (1.40.0)
});

// Resource Boundaries
const LIMITS = Object.freeze({
  MAX_SOURCE_BYTES: 64 * 1024,      // 64 KB
  MAX_INPUT_BYTES: 32 * 1024,       // 32 KB
  MAX_OUTPUT_BYTES: 64 * 1024,      // 64 KB
  DEFAULT_TIMEOUT_MS: 4000,         // 4 seconds
  MAX_TIMEOUT_MS: 12000,            // 12 seconds
  DEFAULT_MEMORY_KB: 128 * 1024     // 128 MB
});

// Execution Delimiter for multi-test harness stdout parsing
const TEST_DELIM_PREFIX = "__DSA_TEST_DELIM__";

/**
 * Normalizes language string
 */
function normalizeExecutionLanguage(lang) {
  if (!lang || typeof lang !== "string") return "python3";
  const cleaned = lang.trim().toLowerCase();
  if (cleaned === "py" || cleaned === "python") return "python3";
  if (cleaned === "js" || cleaned === "node") return "javascript";
  if (cleaned === "ts") return "typescript";
  if (cleaned === "c++") return "cpp";
  if (cleaned === "golang") return "go";
  if (cleaned === "rs") return "rust";
  return SUPPORTED_LANGUAGES.includes(cleaned) ? cleaned : "python3";
}

/**
 * Normalizes expected or actual output string for safe comparison
 */
function normalizeOutput(val) {
  if (val === null || val === undefined) return "";
  let str = String(val).trim();
  // Strip enclosing quotes if single word
  if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1);
  }
  // Normalize booleans
  if (str.toLowerCase() === "true") return "true";
  if (str.toLowerCase() === "false") return "false";
  // Normalize numbers (e.g. 5.0 -> 5)
  if (!Number.isNaN(Number(str)) && !str.includes(" ")) {
    const num = Number(str);
    if (Number.isInteger(num)) return String(num);
  }
  // Normalize JSON arrays/objects spacing
  if ((str.startsWith("[") && str.endsWith("]")) || (str.startsWith("{") && str.endsWith("}"))) {
    try {
      return JSON.stringify(JSON.parse(str));
    } catch {
      // Non-strict JSON (e.g. single quotes or unquoted keys)
      return str.replace(/\s*([,:[\]{}])\s*/g, "$1").replace(/'/g, '"');
    }
  }
  // Normalize multiple internal whitespace/newlines
  return str.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ");
}

/**
 * Compares actual output with expected output safely
 */
function compareOutputs(actual, expected) {
  if (expected === null || expected === undefined || expected === "") {
    return { matches: null, status: "unverified" };
  }
  const normActual = normalizeOutput(actual);
  const normExpected = normalizeOutput(expected);

  if (normActual === normExpected) {
    return { matches: true, status: "passed", actualNormalized: normActual, expectedNormalized: normExpected };
  }

  // Check float tolerance
  const numActual = Number(normActual);
  const numExpected = Number(normExpected);
  if (!Number.isNaN(numActual) && !Number.isNaN(numExpected)) {
    if (Math.abs(numActual - numExpected) < 1e-5) {
      return { matches: true, status: "passed", actualNormalized: normActual, expectedNormalized: normExpected };
    }
  }

  return { matches: false, status: "failed", actualNormalized: normActual, expectedNormalized: normExpected };
}

/**
 * Extracts test cases from canonical problem intelligence and user custom inputs
 */
function extractProblemTestCases(problem, customCases = []) {
  const cases = [];
  const seenInputs = new Set();

  // 1. Canonical examples
  if (problem && Array.isArray(problem.examples)) {
    problem.examples.forEach((ex, idx) => {
      const inputStr = typeof ex === "string" ? ex : (ex.input || "");
      const outputStr = typeof ex === "object" ? (ex.output !== undefined ? String(ex.output) : null) : null;
      if (inputStr) {
        cases.push({
          id: `example-${idx + 1}`,
          input: inputStr,
          expectedOutput: outputStr,
          isExample: true,
          isCustom: false,
          explanation: ex.explanation || null
        });
        seenInputs.add(inputStr.trim());
      }
    });
  }

  // 2. Canonical testCases fixture if present
  if (problem && Array.isArray(problem.testCases)) {
    problem.testCases.forEach((tc, idx) => {
      const inputStr = tc.input || "";
      if (inputStr && !seenInputs.has(inputStr.trim())) {
        cases.push({
          id: tc.id || `canonical-${idx + 1}`,
          input: inputStr,
          expectedOutput: tc.expectedOutput !== undefined ? String(tc.expectedOutput) : null,
          isExample: false,
          isCustom: false,
          explanation: tc.explanation || null
        });
        seenInputs.add(inputStr.trim());
      }
    });
  }

  // 3. User-provided custom test cases
  if (Array.isArray(customCases)) {
    customCases.forEach((cc, idx) => {
      const inputStr = typeof cc === "string" ? cc : (cc.input || "");
      if (inputStr && !seenInputs.has(inputStr.trim())) {
        cases.push({
          id: cc.id || `custom-${idx + 1}`,
          input: inputStr,
          expectedOutput: cc.expectedOutput !== undefined ? String(cc.expectedOutput) : null,
          isExample: false,
          isCustom: true,
          explanation: "User-defined custom test case"
        });
        seenInputs.add(inputStr.trim());
      }
    });
  }

  return cases;
}

/**
 * Parses LeetCode example input string into individual arguments
 * e.g. 's = "abc", t = "ahbgdc"' -> ['"abc"', '"ahbgdc"']
 * e.g. 'nums = [1,2,3,4], k = 5' -> ['[1,2,3,4]', '5']
 */
function parseInputArguments(inputStr) {
  if (!inputStr || typeof inputStr !== "string") return [];
  const str = inputStr.trim();
  const args = [];
  let current = "";
  let inString = false;
  let stringChar = "";
  let bracketDepth = 0;
  let parenDepth = 0;
  let inKey = true;

  // Check if formatted as key = value, ...
  const hasEquals = str.includes("=");

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];

    if (inString) {
      current += ch;
      if (ch === stringChar && str[i - 1] !== "\\") {
        inString = false;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      inString = true;
      stringChar = ch;
      current += ch;
      continue;
    }

    if (ch === "[" || ch === "{") {
      bracketDepth++;
      current += ch;
      continue;
    }
    if (ch === "]" || ch === "}") {
      bracketDepth = Math.max(0, bracketDepth - 1);
      current += ch;
      continue;
    }
    if (ch === "(") {
      parenDepth++;
      current += ch;
      continue;
    }
    if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
      continue;
    }

    if (hasEquals && inKey && ch === "=") {
      inKey = false;
      current = ""; // Reset variable name, now capture value
      continue;
    }

    if (ch === "," && bracketDepth === 0 && parenDepth === 0) {
      if (current.trim()) {
        args.push(current.trim());
      }
      current = "";
      inKey = hasEquals;
      continue;
    }

    current += ch;
  }

  if (current.trim()) {
    args.push(current.trim());
  }

  return args;
}

/**
 * Safe LeetCode Function-Style Test Harness Generator
 * Wraps class Solution / methods into self-contained executable drivers.
 */
function buildExecutableHarness({ code, language, problem, testCases }) {
  const lang = normalizeExecutionLanguage(language);
  const cleanCode = (code || "").trim();
  const methodName = (typeof problem?.methodName === "string" ? problem.methodName : null) || problem?.methodName?.[lang] || problem?.methodName?.python3 || "solve";

  // If code already contains an entry point (e.g. main() or standalone execution), do not double-wrap
  if (lang === "python3" || lang === "python") {
    if (cleanCode.includes('if __name__ == "__main__":') || cleanCode.includes("if __name__ == '__main__':")) {
      return { wrappedCode: cleanCode, harnessType: "standalone" };
    }

    const testInvocations = testCases.map(tc => {
      const args = parseInputArguments(tc.input);
      const argsStr = args.length ? args.join(", ") : "";
      return `    try:
        sol = Solution()
        res = sol.${methodName}(${argsStr})
        print(f"${TEST_DELIM_PREFIX}${tc.id}__:{json.dumps(res)}")
    except Exception as e:
        print(f"${TEST_DELIM_PREFIX}${tc.id}__:ERROR:{type(e).__name__}: {str(e)}")`;
    }).join("\n");

    const wrappedCode = `import sys, json, math
from typing import List, Optional, Dict, Set, Tuple

${cleanCode}

def __run_dsa_harness():
${testInvocations || `    print("${TEST_DELIM_PREFIX}empty__:null")`}

if __name__ == "__main__":
    __run_dsa_harness()
`;
    return { wrappedCode, harnessType: "leetcode_function" };
  }

  if (lang === "javascript" || lang === "typescript") {
    if (cleanCode.includes("console.log(") && !cleanCode.includes("class Solution") && !cleanCode.includes("var " + methodName)) {
      // Standalone script
      return { wrappedCode: cleanCode, harnessType: "standalone" };
    }

    const testInvocations = testCases.map(tc => {
      const args = parseInputArguments(tc.input);
      const argsStr = args.length ? args.join(", ") : "";
      return `  try {
    let sol = typeof Solution === "function" ? new Solution() : (typeof ${methodName} === "function" ? { ${methodName} } : null);
    let fn = sol ? sol.${methodName}.bind(sol) : (typeof ${methodName} === "function" ? ${methodName} : null);
    if (!fn) throw new Error("Method '${methodName}' not found in solution");
    let res = fn(${argsStr});
    console.log("${TEST_DELIM_PREFIX}${tc.id}__:" + JSON.stringify(res));
  } catch (err) {
    console.log("${TEST_DELIM_PREFIX}${tc.id}__:ERROR:" + err.name + ": " + err.message);
  }`;
    }).join("\n");

    const wrappedCode = `
${cleanCode}

function __run_dsa_harness() {
${testInvocations || `  console.log("${TEST_DELIM_PREFIX}empty__:null");`}
}

__run_dsa_harness();
`;
    return { wrappedCode, harnessType: "leetcode_function" };
  }

  if (lang === "java") {
    if (cleanCode.includes("public static void main(")) {
      return { wrappedCode: cleanCode, harnessType: "standalone" };
    }

    // Java type formatting helper for harness
    const testInvocations = testCases.map(tc => {
      const rawArgs = parseInputArguments(tc.input);
      const formattedArgs = rawArgs.map(arg => {
        if (arg.startsWith("[[") && arg.endsWith("]]")) {
          const inner = arg.slice(1, -1).replace(/\[/g, "{").replace(/\]/g, "}");
          return `new int[][]{${inner}}`;
        }
        if (arg.startsWith("[") && arg.endsWith("]")) {
          const inner = arg.slice(1, -1);
          if (arg.includes('"') || arg.includes("'")) {
            return `new String[]{${inner.replace(/'/g, '"')}}`;
          }
          return `new int[]{${inner}}`;
        }
        return arg;
      }).join(", ");

      return `        try {
            Solution sol = new Solution();
            Object res = sol.${methodName}(${formattedArgs});
            System.out.println("${TEST_DELIM_PREFIX}${tc.id}__:" + __dsaFormat(res));
        } catch (Exception e) {
            System.out.println("${TEST_DELIM_PREFIX}${tc.id}__:ERROR:" + e.getClass().getSimpleName() + ": " + e.getMessage());
        }`;
    }).join("\n");

    const wrappedCode = `import java.util.*;
import java.io.*;

${cleanCode}

public class Main {
    private static String __dsaFormat(Object val) {
        if (val == null) return "null";
        if (val instanceof int[]) return Arrays.toString((int[]) val).replace(" ", "");
        if (val instanceof long[]) return Arrays.toString((long[]) val).replace(" ", "");
        if (val instanceof double[]) return Arrays.toString((double[]) val).replace(" ", "");
        if (val instanceof boolean[]) return Arrays.toString((boolean[]) val).replace(" ", "");
        if (val instanceof char[]) return Arrays.toString((char[]) val).replace(" ", "");
        if (val instanceof Object[]) return Arrays.deepToString((Object[]) val).replace(" ", "");
        if (val instanceof Collection<?>) return String.valueOf(val).replace(" ", "");
        return String.valueOf(val);
    }

    public static void main(String[] args) {
${testInvocations || `        System.out.println("${TEST_DELIM_PREFIX}empty__:null");`}
    }
}
`;
    return { wrappedCode, harnessType: "leetcode_function" };
  }

  if (lang === "cpp") {
    if (cleanCode.includes("int main(") || cleanCode.includes("int main ()")) {
      return { wrappedCode: cleanCode, harnessType: "standalone" };
    }

    const testInvocations = testCases.map((tc, idx) => {
      const rawArgs = parseInputArguments(tc.input);
      const argDecls = [];
      const argNames = [];
      rawArgs.forEach((arg, aIdx) => {
        const varName = `arg_${idx}_${aIdx}`;
        if (arg.startsWith("[[") && arg.endsWith("]]")) {
          const inner = arg.slice(1, -1).replace(/\[/g, "{").replace(/\]/g, "}");
          argDecls.push(`        vector<vector<int>> ${varName} = {${inner}};`);
          argNames.push(varName);
        } else if (arg.startsWith("[") && arg.endsWith("]")) {
          const inner = arg.slice(1, -1);
          if (arg.includes('"') || arg.includes("'")) {
            argDecls.push(`        vector<string> ${varName} = {${inner.replace(/'/g, '"')}};`);
          } else {
            argDecls.push(`        vector<int> ${varName} = {${inner}};`);
          }
          argNames.push(varName);
        } else {
          argNames.push(arg);
        }
      });

      return `    try {
${argDecls.join("\n")}
        Solution sol;
        auto res = sol.${methodName}(${argNames.join(", ")});
        cout << "${TEST_DELIM_PREFIX}${tc.id}__:";
        __dsaPrint(res);
        cout << endl;
    } catch (const exception& e) {
        cout << "${TEST_DELIM_PREFIX}${tc.id}__:ERROR:" << e.what() << endl;
    }`;
    }).join("\n");

    const wrappedCode = `#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
#include <unordered_map>
#include <unordered_set>
#include <map>
#include <set>
#include <queue>
#include <stack>
#include <cmath>

using namespace std;

template <typename T>
void __dsaPrint(const T& v) { cout << boolalpha << v; }
inline void __dsaPrint(const string& s) { cout << s; }
inline void __dsaPrint(const vector<int>& v) {
    cout << "[";
    for (size_t i = 0; i < v.size(); ++i) { if (i) cout << ","; cout << v[i]; }
    cout << "]";
}
inline void __dsaPrint(const vector<string>& v) {
    cout << "[";
    for (size_t i = 0; i < v.size(); ++i) { if (i) cout << ","; cout << "\\"" << v[i] << "\\""; }
    cout << "]";
}
inline void __dsaPrint(const vector<vector<int>>& v) {
    cout << "[";
    for (size_t i = 0; i < v.size(); ++i) { if (i) cout << ","; __dsaPrint(v[i]); }
    cout << "]";
}

${cleanCode}

int main() {
${testInvocations || `    cout << "${TEST_DELIM_PREFIX}empty__:null" << endl;`}
    return 0;
}
`;
    return { wrappedCode, harnessType: "leetcode_function" };
  }

  // Fallback for languages without structured LeetCode harness
  return { wrappedCode: cleanCode, harnessType: "raw" };
}

/**
 * =========================================================================
 * EXECUTION PROVIDER INTERFACES & IMPLEMENTATIONS
 * =========================================================================
 */

/**
 * 1. Mock Execution Provider
 * For deterministic automated testing without external network or compiler dependencies.
 */
class MockExecutionProvider {
  constructor(options = {}) {
    this.name = "mock";
    this.options = options;
  }

  async execute({ sourceCode, language, testCases }) {
    if (this.options.forceProviderError) {
      const err = new Error(this.options.forceProviderError);
      err.code = "EXECUTION_PROVIDER_UNAVAILABLE";
      err.status = 503;
      throw err;
    }

    if (this.options.forceCompileError) {
      return {
        status: "compilation_error",
        stdout: "",
        stderr: "SyntaxError: Unexpected token ';' on line 12",
        compileOutput: "Compilation failed: 1 error encountered.",
        executionTimeMs: 15,
        memoryKb: 12000,
        exitCode: 1
      };
    }

    if (this.options.forceTimeout) {
      return {
        status: "time_limit_exceeded",
        stdout: "",
        stderr: "Execution timed out after 4000ms. Possible infinite loop.",
        compileOutput: null,
        executionTimeMs: 4000,
        memoryKb: 34000,
        exitCode: 124
      };
    }

    if (this.options.forceRuntimeError) {
      return {
        status: "runtime_error",
        stdout: "",
        stderr: "IndexOutOfBoundsException: Index 5 out of bounds for length 3",
        compileOutput: null,
        executionTimeMs: 12,
        memoryKb: 28000,
        exitCode: 1
      };
    }

    // Default mock behavior: simulate execution of testCases
    const stdoutLines = [];
    for (const tc of testCases) {
      if (this.options.failTestCaseId === tc.id) {
        // Output mismatched result
        const fakeFail = tc.expectedOutput === "true" ? "false" : "42";
        stdoutLines.push(`${TEST_DELIM_PREFIX}${tc.id}__:${fakeFail}`);
      } else {
        stdoutLines.push(`${TEST_DELIM_PREFIX}${tc.id}__:${tc.expectedOutput || "null"}`);
      }
    }

    return {
      status: "completed",
      stdout: stdoutLines.join("\n"),
      stderr: "",
      compileOutput: null,
      executionTimeMs: 18,
      memoryKb: 24500,
      exitCode: 0
    };
  }
}

/**
 * 2. Sandboxed Process Execution Provider (Secure Local Isolated Runner)
 * Strictly purges environment variables (no GEMINI_API_KEY, MONGODB_URI, Firebase keys)
 */
class SandboxedProcessExecutionProvider {
  constructor(options = {}) {
    this.name = "process_sandbox";
    this.timeoutMs = options.timeoutMs || LIMITS.DEFAULT_TIMEOUT_MS;
  }

  async _runCommand(cmd, args, { cwd, env, timeoutMs, stdinText = "" }) {
    const startTime = Date.now();
    return await new Promise(resolve => {
      let proc;
      try {
        proc = spawn(cmd, args, {
          cwd,
          timeout: timeoutMs,
          env,
          stdio: ["pipe", "pipe", "pipe"],
          windowsHide: true
        });
      } catch (err) {
        return resolve({
          spawnError: err,
          code: 1,
          signal: null,
          stdout: "",
          stderr: err.message,
          executionTimeMs: Date.now() - startTime
        });
      }

      let stdout = "";
      let stderr = "";

      if (proc.stdin) {
        proc.stdin.on("error", () => {});
        if (typeof stdinText === "string" && stdinText.length) {
          proc.stdin.write(stdinText.slice(0, LIMITS.MAX_INPUT_BYTES));
        }
        proc.stdin.end();
      }

      proc.stdout.on("data", d => {
        if (stdout.length < LIMITS.MAX_OUTPUT_BYTES) stdout += d;
      });
      proc.stderr.on("data", d => {
        if (stderr.length < LIMITS.MAX_OUTPUT_BYTES) stderr += d;
      });

      proc.on("close", (code, signal) => {
        resolve({
          spawnError: null,
          code,
          signal,
          stdout,
          stderr,
          executionTimeMs: Date.now() - startTime
        });
      });

      proc.on("error", err => {
        resolve({
          spawnError: err,
          code: 1,
          signal: null,
          stdout,
          stderr: err.message,
          executionTimeMs: Date.now() - startTime
        });
      });
    });
  }

  async execute({ wrappedCode, language, stdinText = "", timeoutMs: overrideTimeoutMs }) {
    const lang = normalizeExecutionLanguage(language);
    const timeoutMs = Math.min(overrideTimeoutMs || this.timeoutMs, LIMITS.MAX_TIMEOUT_MS);

    if (!["python3", "python", "java", "cpp", "javascript", "typescript"].includes(lang)) {
      return {
        status: "unsupported",
        stdout: "",
        stderr: `Local sandboxed execution for language '${lang}' is not supported in this environment.`,
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dsa-exec-"));

    // STRICT SANITIZATION: Purge secrets (no GEMINI_API_KEY, MONGODB_URI, Firebase keys)
    const sanitizedEnv = {
      PATH: process.env.PATH || "",
      SYSTEMROOT: process.env.SYSTEMROOT || "",
      TEMP: tempDir,
      TMP: tempDir
    };

    try {
      if (lang === "python3" || lang === "python") {
        const filePath = path.join(tempDir, "solution.py");
        fs.writeFileSync(filePath, wrappedCode, "utf8");
        let run = await this._runCommand("python", [filePath], { cwd: tempDir, env: sanitizedEnv, timeoutMs, stdinText });
        if (run.spawnError && run.spawnError.code === "ENOENT") {
          run = await this._runCommand("python3", [filePath], { cwd: tempDir, env: sanitizedEnv, timeoutMs, stdinText });
        }
        if (run.spawnError) {
          const isMissing = run.spawnError.code === "ENOENT";
          return { status: isMissing ? "unsupported" : "unavailable", stdout: "", stderr: `Python runtime unavailable: ${run.spawnError.message}`, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 1 };
        }
        if (run.signal === "SIGTERM" || run.signal === "SIGKILL" || run.executionTimeMs >= timeoutMs) {
          return { status: "time_limit_exceeded", stdout: run.stdout, stderr: "Execution timed out (Time Limit Exceeded).", executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 124 };
        }
        if (run.code !== 0 && !run.stdout.includes(TEST_DELIM_PREFIX)) {
          const isSyntax = /SyntaxError|IndentationError|TabError/.test(run.stderr);
          return { status: isSyntax ? "compilation_error" : "runtime_error", stdout: run.stdout, stderr: run.stderr, compileOutput: isSyntax ? run.stderr : null, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 1 };
        }
        return { status: "completed", stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 0 };
      }

      if (lang === "java") {
        const pubMatch = wrappedCode.match(/public\s+class\s+([A-Za-z_]\w*)/);
        const mainClass = pubMatch ? pubMatch[1] : "Main";
        const javaFile = path.join(tempDir, `${mainClass}.java`);
        fs.writeFileSync(javaFile, wrappedCode, "utf8");

        const comp = await this._runCommand("javac", ["-encoding", "UTF-8", javaFile], { cwd: tempDir, env: sanitizedEnv, timeoutMs: 8000 });
        if (comp.spawnError) {
          const isMissing = comp.spawnError.code === "ENOENT";
          return { status: isMissing ? "unsupported" : "unavailable", stdout: "", stderr: `Java compiler (javac) unavailable: ${comp.spawnError.message}`, executionTimeMs: comp.executionTimeMs, memoryKb: null, exitCode: 1 };
        }
        if (comp.code !== 0) {
          return { status: "compilation_error", stdout: comp.stdout, stderr: comp.stderr || "Java compilation failed.", compileOutput: comp.stderr || comp.stdout, executionTimeMs: comp.executionTimeMs, memoryKb: null, exitCode: comp.code || 1 };
        }

        const run = await this._runCommand("java", ["-Xmx128m", "-cp", tempDir, mainClass], { cwd: tempDir, env: sanitizedEnv, timeoutMs, stdinText });
        if (run.spawnError) {
          return { status: run.spawnError.code === "ENOENT" ? "unsupported" : "unavailable", stdout: "", stderr: `Java runtime unavailable: ${run.spawnError.message}`, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 1 };
        }
        if (run.signal === "SIGTERM" || run.signal === "SIGKILL" || run.executionTimeMs >= timeoutMs) {
          return { status: "time_limit_exceeded", stdout: run.stdout, stderr: "Execution timed out (Time Limit Exceeded).", executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 124 };
        }
        if (run.code !== 0 && !run.stdout.includes(TEST_DELIM_PREFIX)) {
          return { status: "runtime_error", stdout: run.stdout, stderr: run.stderr || `Exited with status ${run.code}`, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 1 };
        }
        return { status: "completed", stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 0 };
      }

      if (lang === "cpp") {
        const cppFile = path.join(tempDir, "solution.cpp");
        const exeName = process.platform === "win32" ? "solution.exe" : "solution.out";
        const exeFile = path.join(tempDir, exeName);
        fs.writeFileSync(cppFile, wrappedCode, "utf8");

        const comp = await this._runCommand("g++", ["-std=c++17", "-O2", cppFile, "-o", exeFile], { cwd: tempDir, env: sanitizedEnv, timeoutMs: 8000 });
        if (comp.spawnError) {
          const isMissing = comp.spawnError.code === "ENOENT";
          return { status: isMissing ? "unsupported" : "unavailable", stdout: "", stderr: `C++ compiler (g++) unavailable: ${comp.spawnError.message}`, executionTimeMs: comp.executionTimeMs, memoryKb: null, exitCode: 1 };
        }
        if (comp.code !== 0) {
          return { status: "compilation_error", stdout: comp.stdout, stderr: comp.stderr || "C++ compilation failed.", compileOutput: comp.stderr || comp.stdout, executionTimeMs: comp.executionTimeMs, memoryKb: null, exitCode: comp.code || 1 };
        }

        const run = await this._runCommand(exeFile, [], { cwd: tempDir, env: sanitizedEnv, timeoutMs, stdinText });
        if (run.spawnError) {
          return { status: "unavailable", stdout: "", stderr: `C++ binary failed to start: ${run.spawnError.message}`, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 1 };
        }
        if (run.signal === "SIGTERM" || run.signal === "SIGKILL" || run.executionTimeMs >= timeoutMs) {
          return { status: "time_limit_exceeded", stdout: run.stdout, stderr: "Execution timed out (Time Limit Exceeded).", executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 124 };
        }
        if (run.code !== 0 && !run.stdout.includes(TEST_DELIM_PREFIX)) {
          return { status: "runtime_error", stdout: run.stdout, stderr: run.stderr || `Process terminated with exit code ${run.code}`, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 1 };
        }
        return { status: "completed", stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 0 };
      }

      if (lang === "javascript" || lang === "typescript") {
        const filePath = path.join(tempDir, "solution.js");
        fs.writeFileSync(filePath, wrappedCode, "utf8");
        const run = await this._runCommand(process.execPath, ["--max-old-space-size=128", filePath], { cwd: tempDir, env: sanitizedEnv, timeoutMs, stdinText });
        if (run.spawnError) {
          return { status: "unavailable", stdout: "", stderr: `Subprocess error: ${run.spawnError.message}`, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 1 };
        }
        if (run.signal === "SIGTERM" || run.signal === "SIGKILL" || run.executionTimeMs >= timeoutMs) {
          return { status: "time_limit_exceeded", stdout: run.stdout, stderr: "Execution timed out (Time Limit Exceeded).", executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: 124 };
        }
        if (run.code !== 0 && !run.stdout.includes(TEST_DELIM_PREFIX)) {
          const isSyntax = run.stderr.includes("SyntaxError");
          return { status: isSyntax ? "compilation_error" : "runtime_error", stdout: run.stdout, stderr: run.stderr, compileOutput: isSyntax ? run.stderr : null, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 1 };
        }
        return { status: "completed", stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.executionTimeMs, memoryKb: null, exitCode: run.code || 0 };
      }
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
    }
  }
}

/**
 * 3. Judge0 Execution Provider
 * Integrates with standard Judge0 CE / Extra API
 */
class Judge0ExecutionProvider {
  constructor(options = {}) {
    this.name = "judge0";
    this.apiUrl = options.apiUrl || process.env.JUDGE0_API_URL || "https://judge0-ce.p.rapidapi.com";
    this.apiKey = options.apiKey || process.env.JUDGE0_API_KEY || null;
    this.authToken = options.authToken || process.env.JUDGE0_AUTH_TOKEN || null;
    this.timeoutMs = options.timeoutMs || LIMITS.DEFAULT_TIMEOUT_MS;
    this._readinessCache = null;
    this._resolvedLanguageMap = null;
  }

  _resolveLanguageMapFromList(langs) {
    if (!Array.isArray(langs) || langs.length === 0) return null;
    const resolved = {};
    const availableIds = new Set();
    for (const item of langs) {
      const id = Number(item?.id);
      if (!Number.isFinite(id)) continue;
      availableIds.add(id);
      const name = String(item?.name || "");
      if (!resolved.python3 && /\bpython\s*(\(|3)/i.test(name)) {
        resolved.python3 = id;
        resolved.python = id;
      } else if (!resolved.javascript && /javascript|node\.js/i.test(name)) {
        resolved.javascript = id;
      } else if (!resolved.java && /^java\b/i.test(name)) {
        resolved.java = id;
      } else if (!resolved.cpp && /^c\+\+(\s|\(|$)/i.test(name)) {
        resolved.cpp = id;
      } else if (!resolved.typescript && /^typescript\b/i.test(name)) {
        resolved.typescript = id;
      } else if (!resolved.go && /^go\b/i.test(name)) {
        resolved.go = id;
      } else if (!resolved.rust && /^rust\b/i.test(name)) {
        resolved.rust = id;
      }
    }
    // Fall back to static Judge0 CE IDs if the endpoint returned IDs without standard names
    for (const [key, fallbackId] of Object.entries(JUDGE0_LANGUAGE_MAP)) {
      if (!resolved[key] && availableIds.has(fallbackId)) {
        resolved[key] = fallbackId;
      }
    }
    return resolved;
  }

  _buildHeaders(apiHost) {
    const headers = { "Content-Type": "application/json" };
    if (this.apiKey) {
      headers["X-RapidAPI-Key"] = this.apiKey;
      headers["X-RapidAPI-Host"] = apiHost;
    }
    if (this.authToken) {
      headers["X-Auth-Token"] = this.authToken;
    }
    return headers;
  }

  async checkReadiness({ timeoutMs = 3000, force = false } = {}) {
    const nowMs = Date.now();
    if (!force && this._readinessCache && nowMs < this._readinessCache.expiresAt) {
      return this._readinessCache.value;
    }

    const cacheAndReturn = (value, ttlMs) => {
      this._readinessCache = { value, expiresAt: Date.now() + ttlMs };
      return value;
    };

    if (!this.apiUrl || (!this.apiKey && !this.authToken && this.apiUrl.includes("rapidapi.com"))) {
      return cacheAndReturn({
        configured: false,
        ready: false,
        provider: "judge0",
        reason: "Judge0 execution provider is not configured. Provide JUDGE0_API_KEY in server environment."
      }, 5000);
    }

    let apiHost = "";
    try {
      apiHost = new URL(this.apiUrl).host;
    } catch {
      return cacheAndReturn({
        configured: false,
        ready: false,
        provider: "judge0",
        reason: "Judge0 API URL configuration is invalid."
      }, 5000);
    }

    const probeUrl = `${this.apiUrl.replace(/\/+$/, "")}/languages`;
    let res;
    try {
      const fetchOptions = {
        method: "GET",
        headers: this._buildHeaders(apiHost)
      };
      if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
        fetchOptions.signal = AbortSignal.timeout(Math.max(500, Number(timeoutMs) || 3000));
      }
      res = await fetch(probeUrl, fetchOptions);
    } catch (err) {
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      return cacheAndReturn({
        configured: true,
        ready: false,
        provider: "judge0",
        reason: isTimeout
          ? "Judge0 execution service timed out during readiness check."
          : "Judge0 execution service endpoint is unreachable."
      }, 5000);
    }

    if (res.status === 401 || res.status === 403) {
      await res.text().catch(() => "");
      return cacheAndReturn({
        configured: true,
        ready: false,
        provider: "judge0",
        reason: `Judge0 credentials were rejected (HTTP ${res.status}).`
      }, 5000);
    }

    if (res.status === 429) {
      await res.text().catch(() => "");
      return cacheAndReturn({
        configured: true,
        ready: false,
        provider: "judge0",
        reason: "Judge0 API quota exceeded (HTTP 429)."
      }, 5000);
    }

    if (!res.ok) {
      await res.text().catch(() => "");
      return cacheAndReturn({
        configured: true,
        ready: false,
        provider: "judge0",
        reason: `Judge0 readiness check failed (HTTP ${res.status}).`
      }, 5000);
    }

    if (typeof res.json === "function") {
      try {
        const langs = await res.json();
        if (Array.isArray(langs) && langs.length > 0) {
          const resolvedMap = this._resolveLanguageMapFromList(langs);
          if (resolvedMap) this._resolvedLanguageMap = resolvedMap;
          const requiredNames = ["python3", "javascript", "java", "cpp"];
          const missing = requiredNames.filter(name => !this._resolvedLanguageMap?.[name]);
          if (missing.length > 0) {
            return cacheAndReturn({
              configured: true,
              ready: false,
              provider: "judge0",
              reason: `Judge0 endpoint is missing required language mappings: ${missing.join(", ")}.`
            }, 5000);
          }
        }
      } catch {
        // Non-JSON or empty body on /languages is tolerated if submission probe succeeds below.
      }
    }

    // End-to-end submission probe using a small server-owned harmless snippet (never user code).
    const probe = await this.execute({
      wrappedCode: 'print("ready")',
      language: "python3",
      timeoutMs: Math.max(1000, Math.min(Number(timeoutMs) || 4000, LIMITS.DEFAULT_TIMEOUT_MS))
    });
    if (probe?.status !== "completed" || String(probe.stdout || "").trim() !== "ready") {
      return cacheAndReturn({
        configured: true,
        ready: false,
        provider: "judge0",
        reason: probe?.stderr || `Judge0 submission probe failed (${probe?.status || "unknown"}).`
      }, 5000);
    }

    return cacheAndReturn({
      configured: true,
      ready: true,
      provider: "judge0",
      reason: null
    }, 15000);
  }

  async execute({ wrappedCode, language, stdinText = "", timeoutMs } = {}) {
    const lang = normalizeExecutionLanguage(language);
    const languageId = this._resolvedLanguageMap?.[lang] || JUDGE0_LANGUAGE_MAP[lang];

    if (!languageId) {
      return {
        status: "unsupported",
        stdout: "",
        stderr: `Language '${language}' is not mapped to a Judge0 language identifier.`,
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    if (!this.apiUrl || (!this.apiKey && !this.authToken && this.apiUrl.includes("rapidapi.com"))) {
      return {
        status: "unavailable",
        stdout: "",
        stderr: "Judge0 execution provider is not configured. Provide JUDGE0_API_KEY in server environment.",
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    const effectiveTimeoutMs = Math.min(
      Math.max(Number(timeoutMs) || this.timeoutMs || LIMITS.DEFAULT_TIMEOUT_MS, 500),
      LIMITS.MAX_TIMEOUT_MS
    );
    const httpTimeoutMs = effectiveTimeoutMs + 4000;

    let apiHost = "";
    try {
      apiHost = new URL(this.apiUrl).host;
    } catch {
      return {
        status: "unavailable",
        stdout: "",
        stderr: "Judge0 API URL configuration is invalid.",
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    const headers = { "Content-Type": "application/json" };
    if (this.apiKey) {
      headers["X-RapidAPI-Key"] = this.apiKey;
      headers["X-RapidAPI-Host"] = apiHost;
    }
    if (this.authToken) {
      headers["X-Auth-Token"] = this.authToken;
    }

    const payload = {
      source_code: wrappedCode,
      language_id: languageId,
      cpu_time_limit: Math.ceil(effectiveTimeoutMs / 1000),
      memory_limit: LIMITS.DEFAULT_MEMORY_KB
    };
    if (typeof stdinText === "string" && stdinText.length > 0) {
      payload.stdin = stdinText.slice(0, LIMITS.MAX_INPUT_BYTES);
    }

    const submitUrl = `${this.apiUrl.replace(/\/+$/, "")}/submissions?base64_encoded=false&wait=true`;
    let res;
    try {
      const fetchOptions = {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      };
      if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
        fetchOptions.signal = AbortSignal.timeout(httpTimeoutMs);
      }
      res = await fetch(submitUrl, fetchOptions);
    } catch (err) {
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      return {
        status: isTimeout ? "time_limit_exceeded" : "unavailable",
        stdout: "",
        stderr: isTimeout
          ? "Remote execution timed out waiting for Judge0."
          : "Judge0 execution service could not be reached.",
        compileOutput: null,
        executionTimeMs: isTimeout ? effectiveTimeoutMs : 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    if (!res.ok) {
      await res.text().catch(() => "");
      const msg = res.status === 429
        ? "Judge0 API quota exceeded (HTTP 429)."
        : (res.status === 401 || res.status === 403)
          ? `Judge0 credentials were rejected (HTTP ${res.status}).`
          : `Judge0 execution service returned HTTP ${res.status}.`;
      return {
        status: "unavailable",
        stdout: "",
        stderr: msg,
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    let data;
    try {
      data = await res.json();
    } catch {
      return {
        status: "unavailable",
        stdout: "",
        stderr: "Judge0 returned an invalid response payload.",
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    if (!data || typeof data !== "object") {
      return {
        status: "unavailable",
        stdout: "",
        stderr: "Judge0 returned an empty response payload.",
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    // Async polling fallback when Judge0 returns queued (1) or processing (2) with a submission token.
    let rawStatusId = data.status?.id;
    let statusId = Number.isFinite(Number(rawStatusId)) ? Number(rawStatusId) : null;
    if (data.token && (statusId === 1 || statusId === 2 || statusId === null)) {
      const pollDeadline = Date.now() + httpTimeoutMs;
      const pollUrl = `${this.apiUrl.replace(/\/+$/, "")}/submissions/${encodeURIComponent(data.token)}?base64_encoded=false`;
      while ((statusId === 1 || statusId === 2 || statusId === null) && Date.now() < pollDeadline) {
        await new Promise(r => setTimeout(r, 300));
        try {
          const pollOpts = { method: "GET", headers };
          if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
            pollOpts.signal = AbortSignal.timeout(Math.max(500, pollDeadline - Date.now()));
          }
          const pollRes = await fetch(pollUrl, pollOpts);
          if (!pollRes.ok) break;
          const pollData = await pollRes.json();
          if (pollData && typeof pollData === "object") {
            data = pollData;
            rawStatusId = data.status?.id;
            statusId = Number.isFinite(Number(rawStatusId)) ? Number(rawStatusId) : null;
          }
        } catch {
          break;
        }
      }
      if (statusId === 1 || statusId === 2) {
        return {
          status: "time_limit_exceeded",
          stdout: "",
          stderr: "Remote execution timed out while Judge0 submission remained queued/processing.",
          compileOutput: null,
          executionTimeMs: effectiveTimeoutMs,
          memoryKb: null,
          exitCode: 1
        };
      }
    }
    const stdout = typeof data.stdout === "string" ? data.stdout : "";
    const stderr = typeof data.stderr === "string" ? data.stderr : "";
    const compileOutput = typeof data.compile_output === "string" ? data.compile_output : null;
    const timeMs = Number.isFinite(Number(data.time)) ? Math.round(Number(data.time) * 1000) : 0;
    const memoryKb = Number.isFinite(Number(data.memory)) ? Number(data.memory) : null;

    if (statusId === null && !stdout && !stderr && !compileOutput) {
      return {
        status: "unavailable",
        stdout: "",
        stderr: "Judge0 response was missing execution status.",
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: null,
        exitCode: 1
      };
    }

    let status = "completed";
    if (statusId === 6) status = "compilation_error";
    else if (statusId === 5) status = "time_limit_exceeded";
    else if (statusId === 7 || statusId === 8 || statusId === 9 || statusId === 10 || statusId === 11 || statusId === 12) status = "runtime_error";
    else if (statusId !== null && statusId > 12) status = "failed";

    return {
      status,
      stdout,
      stderr,
      compileOutput,
      executionTimeMs: timeMs,
      memoryKb,
      exitCode: Number.isInteger(data.exit_code) ? data.exit_code : (status === "completed" ? 0 : 1)
    };
  }
}

/**
 * Fail-closed provider used in production when no remote execution sandbox is configured.
 */
class UnavailableExecutionProvider {
  constructor(reason = "Remote code execution service is not configured for production.") {
    this.name = "unavailable";
    this.reason = reason;
  }

  async checkReadiness() {
    return {
      configured: false,
      ready: false,
      provider: "unavailable",
      reason: this.reason
    };
  }

  async execute() {
    return {
      status: "unavailable",
      stdout: "",
      stderr: this.reason,
      compileOutput: null,
      executionTimeMs: 0,
      memoryKb: null,
      exitCode: 1
    };
  }
}

/**
 * Provider Factory
 * Fails closed in production unless a remote execution provider (or explicit customProvider) is configured.
 */
function createExecutionProvider(env = process.env, customProvider = null) {
  if (customProvider) return customProvider;
  const resolvedEnv =
    env &&
    typeof env === "object" &&
    env.env &&
    typeof env.env === "object" &&
    !("NODE_ENV" in env) &&
    !("JUDGE0_API_URL" in env) &&
    !("JUDGE0_API_KEY" in env) &&
    !("CODE_EXECUTION_PROVIDER" in env)
      ? env.env
      : env && typeof env === "object"
        ? env
        : process.env;
  const isProduction = String(resolvedEnv.NODE_ENV || "").toLowerCase() === "production";
  if (resolvedEnv.CODE_EXECUTION_PROVIDER === "mock") {
    if (isProduction) {
      return new UnavailableExecutionProvider("Mock execution provider is disabled in production.");
    }
    return new MockExecutionProvider();
  }
  if (resolvedEnv.JUDGE0_API_KEY || resolvedEnv.JUDGE0_API_URL) {
    return new Judge0ExecutionProvider({
      apiUrl: resolvedEnv.JUDGE0_API_URL,
      apiKey: resolvedEnv.JUDGE0_API_KEY,
      authToken: resolvedEnv.JUDGE0_AUTH_TOKEN
    });
  }
  if (isProduction) {
    return new UnavailableExecutionProvider("Remote code execution service is not configured for production.");
  }
  // Local/development fallback only; production fails closed above.
  return new SandboxedProcessExecutionProvider();
}

const DEFAULT_MAX_CONCURRENT_EXECUTIONS = 6;
let activeExecutionCount = 0;

function resolveMaxConcurrentExecutions(override) {
  const candidate = Number(override ?? process.env.CODE_EXECUTION_MAX_CONCURRENT);
  if (Number.isInteger(candidate) && candidate >= 1 && candidate <= 32) {
    return candidate;
  }
  return DEFAULT_MAX_CONCURRENT_EXECUTIONS;
}

function getActiveExecutionCount() {
  return activeExecutionCount;
}

async function runWithExecutionSlot(fn, maxConcurrentOverride) {
  const max = resolveMaxConcurrentExecutions(maxConcurrentOverride);
  if (activeExecutionCount >= max) {
    return { acquired: false, active: activeExecutionCount, max };
  }
  activeExecutionCount += 1;
  try {
    const value = await fn();
    return { acquired: true, value };
  } finally {
    activeExecutionCount = Math.max(0, activeExecutionCount - 1);
  }
}

/**
 * =========================================================================
 * CORE EXECUTION ENGINE ORCHESTRATOR
 * =========================================================================
 */

/**
 * Executes a single code snippet against problem test cases
 */
async function executeCodeSnippet({
  sourceCode,
  language = "python3",
  problem = null,
  customTestCases = [],
  customInput = "",
  customExpectedOutput = null,
  provider = null,
  timeoutMs = LIMITS.DEFAULT_TIMEOUT_MS,
  maxConcurrent = null
}) {
  const cleanSource = (sourceCode || "").trim();
  const lang = normalizeExecutionLanguage(language);
  const nowIso = new Date().toISOString();
  const execId = `exec_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

  // 1. Validation checks
  if (!cleanSource) {
    return {
      success: false,
      executionId: execId,
      problemId: problem?.number || null,
      problemSlug: problem?.slug || null,
      language: lang,
      status: "unavailable",
      verificationLevel: "not_run",
      reason: "Source code is empty.",
      testSummary: { total: 0, passed: 0, failed: 0, unverified: 0 },
      results: [],
      stdout: "",
      stderr: "",
      errors: ["Source code is empty."],
      resourceUsage: { executionTimeMs: 0, memoryKb: null },
      verifiedAt: nowIso
    };
  }

  if (cleanSource.length > LIMITS.MAX_SOURCE_BYTES) {
    return {
      success: false,
      executionId: execId,
      problemId: problem?.number || null,
      problemSlug: problem?.slug || null,
      language: lang,
      status: "failed",
      verificationLevel: "not_run",
      reason: `Source code exceeds allowable limit of ${LIMITS.MAX_SOURCE_BYTES / 1024} KB.`,
      testSummary: { total: 0, passed: 0, failed: 0, unverified: 0 },
      results: [],
      stdout: "",
      stderr: "",
      errors: ["Payload size limit exceeded."],
      resourceUsage: { executionTimeMs: 0, memoryKb: null },
      verifiedAt: nowIso
    };
  }

  // 2. Extract test cases OR handle standalone / custom stdin execution
  const testCases = extractProblemTestCases(problem, customTestCases);
  const stdinText = typeof customInput === "string" ? customInput : "";
  const isStandaloneEntry =
    cleanSource.includes('if __name__ == "__main__"') ||
    cleanSource.includes("if __name__ == '__main__'") ||
    cleanSource.includes("public static void main(") ||
    cleanSource.includes("int main(") ||
    cleanSource.includes("int main ()") ||
    (!cleanSource.includes("class Solution") && (Boolean(stdinText.trim()) || /\b(print\s*\(|cout\s*<<|System\.out\.print|console\.log\s*\()/.test(cleanSource)));

  if (!testCases.length && !isStandaloneEntry) {
    return {
      success: true,
      executionId: execId,
      problemId: problem?.number || null,
      problemSlug: problem?.slug || null,
      language: lang,
      status: "completed",
      verificationLevel: "execution_only",
      reason: "No problem test cases or main() entry point available. Select a problem or enter custom input/standalone code to run.",
      testSummary: { total: 0, passed: 0, failed: 0, unverified: 0 },
      results: [],
      stdout: "",
      stderr: "",
      errors: [],
      resourceUsage: { executionTimeMs: 0, memoryKb: null },
      verifiedAt: nowIso
    };
  }

  const execProvider = provider || createExecutionProvider();

  if (!testCases.length && isStandaloneEntry) {
    let rawExec;
    try {
      const slot = await runWithExecutionSlot(
        () => execProvider.execute({
          wrappedCode: cleanSource,
          sourceCode: cleanSource,
          language: lang,
          testCases: [],
          stdinText,
          timeoutMs: Math.min(timeoutMs, LIMITS.MAX_TIMEOUT_MS)
        }),
        maxConcurrent
      );
      if (!slot.acquired) {
        return {
          success: false,
          executionId: execId,
          problemId: problem?.number || null,
          problemSlug: problem?.slug || null,
          language: lang,
          status: "unavailable",
          verificationLevel: "not_run",
          reason: "Execution service is temporarily at capacity. Please retry shortly.",
          testSummary: { total: 0, passed: 0, failed: 0, unverified: 0 },
          results: [],
          stdout: "",
          stderr: "Execution service is temporarily at capacity. Please retry shortly.",
          errors: ["Execution service is temporarily at capacity. Please retry shortly."],
          resourceUsage: { executionTimeMs: 0, memoryKb: null },
          verifiedAt: nowIso
        };
      }
      rawExec = slot.value;
    } catch (err) {
      return {
        success: false,
        executionId: execId,
        problemId: problem?.number || null,
        problemSlug: problem?.slug || null,
        language: lang,
        status: "unavailable",
        verificationLevel: "not_run",
        reason: `Execution provider failed: ${err.message}`,
        testSummary: { total: 0, passed: 0, failed: 0, unverified: 0 },
        results: [],
        stdout: "",
        stderr: err.message,
        errors: [err.message],
        resourceUsage: { executionTimeMs: 0, memoryKb: null },
        verifiedAt: nowIso
      };
    }

    const stdout = rawExec.stdout || "";
    const stderr = rawExec.stderr || "";
    if (["compilation_error", "time_limit_exceeded", "runtime_error", "unsupported", "unavailable"].includes(rawExec.status)) {
      return {
        success: rawExec.status !== "unavailable",
        executionId: execId,
        problemId: problem?.number || null,
        problemSlug: problem?.slug || null,
        language: lang,
        status: rawExec.status,
        verificationLevel: rawExec.status === "unsupported" || rawExec.status === "unavailable" ? "not_run" : "failed",
        harnessType: "standalone",
        stdout,
        stderr,
        testSummary: { total: 0, passed: 0, failed: 0, unverified: 0 },
        results: [],
        errors: [stderr || rawExec.compileOutput || rawExec.status].filter(Boolean),
        resourceUsage: { executionTimeMs: rawExec.executionTimeMs || 0, memoryKb: rawExec.memoryKb || null },
        verifiedAt: nowIso
      };
    }

    const hasExpected = customExpectedOutput !== null && customExpectedOutput !== undefined && String(customExpectedOutput).trim() !== "";
    const comp = hasExpected ? compareOutputs(stdout, String(customExpectedOutput)) : { status: "unverified" };
    return {
      success: true,
      executionId: execId,
      problemId: problem?.number || null,
      problemSlug: problem?.slug || null,
      language: lang,
      status: hasExpected ? (comp.status === "passed" ? "passed" : "failed") : "completed",
      verificationLevel: hasExpected ? (comp.status === "passed" ? "verified" : "failed") : "execution_only",
      harnessType: "standalone",
      stdout,
      stderr,
      testSummary: hasExpected
        ? { total: 1, passed: comp.status === "passed" ? 1 : 0, failed: comp.status === "failed" ? 1 : 0, unverified: 0 }
        : { total: 0, passed: 0, failed: 0, unverified: 1 },
      results: hasExpected ? [{
        testCaseId: "custom-stdin-1",
        status: comp.status,
        input: stdinText || "(stdin empty)",
        expectedOutput: String(customExpectedOutput).trim(),
        actualOutput: stdout.trim(),
        isCustom: true,
        executionTimeMs: rawExec.executionTimeMs || 0
      }] : [],
      errors: stderr ? [stderr] : [],
      resourceUsage: { executionTimeMs: rawExec.executionTimeMs || 0, memoryKb: rawExec.memoryKb || null },
      verifiedAt: nowIso
    };
  }

  // 3. Build executable LeetCode harness
  const { wrappedCode, harnessType } = buildExecutableHarness({
    code: cleanSource,
    language: lang,
    problem,
    testCases
  });

  // 4. Execute via provider (bounded by in-process concurrency semaphore)
  let rawExec;
  try {
    const slot = await runWithExecutionSlot(
      () => execProvider.execute({
        wrappedCode,
        sourceCode: cleanSource,
        language: lang,
        testCases,
        stdinText,
        timeoutMs: Math.min(timeoutMs, LIMITS.MAX_TIMEOUT_MS)
      }),
      maxConcurrent
    );
    if (!slot.acquired) {
      return {
        success: false,
        executionId: execId,
        problemId: problem?.number || null,
        problemSlug: problem?.slug || null,
        language: lang,
        status: "unavailable",
        verificationLevel: "not_run",
        harnessType,
        reason: "Execution service is temporarily at capacity. Please retry shortly.",
        testSummary: { total: testCases.length, passed: 0, failed: 0, unverified: testCases.length },
        results: [],
        errors: ["Execution service is temporarily at capacity. Please retry shortly."],
        resourceUsage: { executionTimeMs: 0, memoryKb: null },
        verifiedAt: nowIso
      };
    }
    rawExec = slot.value;
  } catch (err) {
    return {
      success: false,
      executionId: execId,
      problemId: problem?.number || null,
      problemSlug: problem?.slug || null,
      language: lang,
      status: "unavailable",
      verificationLevel: "not_run",
      reason: `Execution provider failed: ${err.message}`,
      testSummary: { total: testCases.length, passed: 0, failed: 0, unverified: testCases.length },
      results: [],
      errors: [err.message],
      resourceUsage: { executionTimeMs: 0, memoryKb: null },
      verifiedAt: nowIso
    };
  }

  if (rawExec.status === "unavailable") {
    return {
      success: false,
      executionId: execId,
      problemId: problem?.number || null,
      problemSlug: problem?.slug || null,
      language: lang,
      status: "unavailable",
      verificationLevel: "not_run",
      harnessType,
      reason: rawExec.stderr || "Code execution service is unavailable.",
      testSummary: { total: testCases.length, passed: 0, failed: 0, unverified: testCases.length },
      results: [],
      errors: [rawExec.stderr || "unavailable"].filter(Boolean),
      resourceUsage: {
        executionTimeMs: rawExec.executionTimeMs || 0,
        memoryKb: rawExec.memoryKb || null
      },
      verifiedAt: nowIso
    };
  }

  // 5. Handle compilation / runtime error or timeout
  if (rawExec.status === "compilation_error" || rawExec.status === "time_limit_exceeded" || rawExec.status === "runtime_error" || rawExec.status === "unsupported") {
    return {
      success: true,
      executionId: execId,
      problemId: problem?.number || null,
      problemSlug: problem?.slug || null,
      language: lang,
      status: rawExec.status,
      verificationLevel: "failed",
      harnessType,
      testSummary: { total: testCases.length, passed: 0, failed: testCases.length, unverified: 0 },
      results: testCases.map(tc => ({
        testCaseId: tc.id,
        status: rawExec.status,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: null,
        error: rawExec.stderr || rawExec.compileOutput || rawExec.status
      })),
      errors: [rawExec.stderr || rawExec.compileOutput || rawExec.status].filter(Boolean),
      resourceUsage: {
        executionTimeMs: rawExec.executionTimeMs || 0,
        memoryKb: rawExec.memoryKb || null
      },
      verifiedAt: nowIso
    };
  }

  // 6. Parse structured test delimiter outputs from stdout
  const parsedResultsMap = new Map();
  const stdout = rawExec.stdout || "";
  const lines = stdout.split(/\r?\n/);

  for (const line of lines) {
    if (line.includes(TEST_DELIM_PREFIX)) {
      const idx = line.indexOf(TEST_DELIM_PREFIX);
      const content = line.substring(idx + TEST_DELIM_PREFIX.length);
      const sepIdx = content.indexOf("__:");
      if (sepIdx !== -1) {
        const tcId = content.substring(0, sepIdx);
        const actualVal = content.substring(sepIdx + 3);
        parsedResultsMap.set(tcId, actualVal);
      }
    }
  }

  let passedCount = 0;
  let failedCount = 0;
  let unverifiedCount = 0;

  const testResults = testCases.map(tc => {
    const rawActual = parsedResultsMap.get(tc.id);
    if (rawActual === undefined) {
      // Test case output was not emitted
      failedCount++;
      return {
        testCaseId: tc.id,
        status: "failed",
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: null,
        isExample: tc.isExample,
        isCustom: tc.isCustom,
        error: "No output produced for test case"
      };
    }

    if (rawActual.startsWith("ERROR:")) {
      failedCount++;
      return {
        testCaseId: tc.id,
        status: "runtime_error",
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: null,
        isExample: tc.isExample,
        isCustom: tc.isCustom,
        error: rawActual.substring(6)
      };
    }

    const comp = compareOutputs(rawActual, tc.expectedOutput);
    if (comp.status === "passed") {
      passedCount++;
    } else if (comp.status === "failed") {
      failedCount++;
    } else {
      unverifiedCount++;
    }

    return {
      testCaseId: tc.id,
      status: comp.status,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: rawActual,
      isExample: tc.isExample,
      isCustom: tc.isCustom,
      executionTimeMs: Math.round(rawExec.executionTimeMs / Math.max(1, testCases.length))
    };
  });

  const overallStatus = failedCount > 0 ? "failed" : (passedCount === testCases.length ? "passed" : "execution_only");
  const verificationLevel = unverifiedCount > 0 ? "execution_only" : (failedCount === 0 ? "verified" : "failed");

  const visibleStdout = lines.filter(l => !l.includes(TEST_DELIM_PREFIX)).join("\n").trim();

  return {
    success: true,
    executionId: execId,
    problemId: problem?.number || null,
    problemSlug: problem?.slug || null,
    language: lang,
    status: overallStatus,
    verificationLevel,
    harnessType,
    stdout: visibleStdout,
    stderr: rawExec.stderr || "",
    testSummary: {
      total: testCases.length,
      passed: passedCount,
      failed: failedCount,
      unverified: unverifiedCount
    },
    results: testResults,
    errors: rawExec.stderr ? [rawExec.stderr] : [],
    resourceUsage: {
      executionTimeMs: rawExec.executionTimeMs || 0,
      memoryKb: rawExec.memoryKb || null
    },
    verifiedAt: nowIso
  };
}

/**
 * Verifies all available solution tiers (Optimal, Brute Force, Improved, and Student Submission)
 */
async function verifyAllSolutions({
  solutions = {},
  studentCode = null,
  submissionVerdict = null,
  language = "python3",
  problem = null,
  customTestCases = [],
  provider = null
}) {
  const lang = normalizeExecutionLanguage(language);
  const nowIso = new Date().toISOString();
  const tiersToVerify = [];

  // Optimal Tier
  if (solutions.optimal?.code && solutions.optimal?.available !== false) {
    tiersToVerify.push({
      tier: "optimal",
      code: solutions.optimal.code
    });
  }

  // Brute Force Tier
  if (solutions.bruteForce?.code && solutions.bruteForce?.available !== false) {
    tiersToVerify.push({
      tier: "bruteForce",
      code: solutions.bruteForce.code
    });
  }

  // Improved Tier
  if (solutions.improved?.code && solutions.improved?.available !== false) {
    tiersToVerify.push({
      tier: "improved",
      code: solutions.improved.code
    });
  }

  // Student Submission
  const hasStudentCode = Boolean(studentCode && studentCode.trim() && !studentCode.includes("unavailable"));
  if (hasStudentCode) {
    tiersToVerify.push({
      tier: "studentSubmission",
      code: studentCode.trim()
    });
  }

  const resultsByTier = {};

  // Execute with bounded concurrency (2 parallel max)
  const CONCURRENCY = 2;
  for (let i = 0; i < tiersToVerify.length; i += CONCURRENCY) {
    const chunk = tiersToVerify.slice(i, i + CONCURRENCY);
    await Promise.all(chunk.map(async item => {
      const execResult = await executeCodeSnippet({
        sourceCode: item.code,
        language: lang,
        problem,
        customTestCases,
        provider
      });
      resultsByTier[item.tier] = {
        tier: item.tier,
        status: execResult.status,
        verificationLevel: execResult.verificationLevel,
        testSummary: execResult.testSummary,
        resourceUsage: execResult.resourceUsage,
        results: execResult.results,
        errors: execResult.errors
      };
    }));
  }

  // If student submission was not provided, set honest not_run status
  if (!resultsByTier.studentSubmission) {
    resultsByTier.studentSubmission = {
      tier: "studentSubmission",
      status: "not_run",
      verificationLevel: "not_run",
      reason: "No student source code implementation supplied or imported.",
      officialVerdict: submissionVerdict || null,
      testSummary: { total: 0, passed: 0, failed: 0, unverified: 0 },
      results: []
    };
  } else if (submissionVerdict) {
    resultsByTier.studentSubmission.officialVerdict = submissionVerdict;
  }

  return {
    success: true,
    problemSlug: problem?.slug || null,
    problemNumber: problem?.number || null,
    problemTitle: problem?.title || null,
    language: lang,
    verifiedAt: nowIso,
    solutions: resultsByTier
  };
}

module.exports = {
  SUPPORTED_LANGUAGES,
  JUDGE0_LANGUAGE_MAP,
  LIMITS,
  TEST_DELIM_PREFIX,
  normalizeExecutionLanguage,
  normalizeOutput,
  compareOutputs,
  extractProblemTestCases,
  parseInputArguments,
  buildExecutableHarness,
  MockExecutionProvider,
  SandboxedProcessExecutionProvider,
  Judge0ExecutionProvider,
  UnavailableExecutionProvider,
  createExecutionProvider,
  getActiveExecutionCount,
  executeCodeSnippet,
  verifyAllSolutions
};
