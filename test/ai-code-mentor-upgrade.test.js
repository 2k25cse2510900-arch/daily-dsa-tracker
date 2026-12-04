"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  validateRequest,
  createAiCodeMentorService,
  instructionsFor
} = require("../ai-code-mentor");
const {
  SandboxedProcessExecutionProvider,
  executeCodeSnippet
} = require("../code-execution-engine");
const {
  searchProblems,
  resolveProblemIdentity
} = require("../problem-intelligence-engine");

function mockDb() {
  const collections = {};
  return {
    collection(name) {
      if (!collections[name]) {
        collections[name] = {
          docs: [],
          async findOne(filter) {
            return this.docs.find(d => Object.entries(filter).every(([k, v]) => d[k] === v)) || null;
          },
          find(filter) {
            const rows = this.docs.filter(d => Object.entries(filter).every(([k, v]) => d[k] === v));
            return {
              sort: () => ({ limit: n => ({ toArray: async () => rows.slice(0, n) }) }),
              toArray: async () => rows
            };
          },
          async insertOne(doc) {
            this.docs.push(structuredClone(doc));
            return { insertedId: doc._id };
          },
          async updateOne(filter, update, options = {}) {
            let row = this.docs.find(d => Object.entries(filter).every(([k, v]) => d[k] === v));
            if (!row && options.upsert) {
              row = { _id: filter._id };
              this.docs.push(row);
            }
            if (row && update.$inc) {
              for (const [k, v] of Object.entries(update.$inc)) row[k] = (row[k] || 0) + v;
            }
            if (row && update.$set) Object.assign(row, structuredClone(update.$set));
            return { matchedCount: row ? 1 : 0, modifiedCount: row ? 1 : 0 };
          }
        };
      }
      return collections[name];
    }
  };
}

test("AI Mentor UI selects support only Python, Java, and C++", () => {
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  for (const id of ["mentorLangSelect", "mentorImportLangSelect"]) {
    const match = html.match(new RegExp(`<select id="${id}"[\\s\\S]*?<\\/select>`));
    assert.ok(match, `Missing select #${id}`);
    const optionValues = [...match[0].matchAll(/<option value="([^"]+)">/g)].map(m => m[1]);
    assert.deepEqual(optionValues.sort(), ["cpp", "java", "python3"]);
  }
});

test("Real Sandboxed Execution: Python passing, Wrong Answer, custom stdin, and syntax error", async () => {
  const provider = new SandboxedProcessExecutionProvider({ timeoutMs: 8000 });
  const twoSum = resolveProblemIdentity({ problemTitle: "Two Sum", problemSlug: "two-sum", problemNumber: 1 });

  const passRes = await executeCodeSnippet({
    provider,
    language: "python3",
    problem: twoSum,
    sourceCode: `
class Solution:
    def twoSum(self, nums, target):
        seen = {}
        for i, n in enumerate(nums):
            if target - n in seen:
                return [seen[target - n], i]
            seen[n] = i
        return []
`
  });
  assert.equal(passRes.status, "passed");
  assert.equal(passRes.testSummary.passed, passRes.testSummary.total);

  const waRes = await executeCodeSnippet({
    provider,
    language: "python3",
    problem: twoSum,
    sourceCode: `
class Solution:
    def twoSum(self, nums, target):
        return [0, 0]
`
  });
  assert.equal(waRes.status, "failed");

  const customRes = await executeCodeSnippet({
    provider,
    language: "python3",
    sourceCode: `a, b = map(int, input().split())\nprint(a + b)`,
    customInput: "14 28",
    customExpectedOutput: "42"
  });
  assert.equal(customRes.status, "passed");
  assert.equal(customRes.results[0].actualOutput, "42");

  const syntaxRes = await executeCodeSnippet({
    provider,
    language: "python3",
    sourceCode: `def broken(:\n  pass`,
    customInput: "1"
  });
  assert.ok(["compilation_error", "runtime_error", "failed"].includes(syntaxRes.status));
  assert.ok(syntaxRes.errors.length > 0 || syntaxRes.stderr.length > 0);
});

test("Real Sandboxed Execution: Java passing & compilation error", async () => {
  const provider = new SandboxedProcessExecutionProvider({ timeoutMs: 12000 });
  const twoSum = resolveProblemIdentity({ problemTitle: "Two Sum", problemSlug: "two-sum", problemNumber: 1 });

  const passRes = await executeCodeSnippet({
    provider,
    language: "java",
    problem: twoSum,
    sourceCode: `
import java.util.*;
class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> map = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int c = target - nums[i];
            if (map.containsKey(c)) return new int[]{map.get(c), i};
            map.put(nums[i], i);
        }
        return new int[0];
    }
}
`
  });
  assert.equal(passRes.status, "passed");

  const ceRes = await executeCodeSnippet({
    provider,
    language: "java",
    problem: twoSum,
    sourceCode: `class Solution { public int[] twoSum(int[] nums, int target) { return broken_symbol } }`
  });
  assert.equal(ceRes.status, "compilation_error");
});

test("Real Sandboxed Execution: C++ passing & compilation error", async () => {
  const provider = new SandboxedProcessExecutionProvider({ timeoutMs: 12000 });
  const twoSum = resolveProblemIdentity({ problemTitle: "Two Sum", problemSlug: "two-sum", problemNumber: 1 });

  const passRes = await executeCodeSnippet({
    provider,
    language: "cpp",
    problem: twoSum,
    timeoutMs: 12000,
    sourceCode: `
#include <vector>
#include <unordered_map>
using namespace std;
class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> m;
        for (int i = 0; i < (int)nums.size(); i++) {
            int need = target - nums[i];
            if (m.count(need)) return {m[need], i};
            m[nums[i]] = i;
        }
        return {};
    }
};
`
  });
  assert.equal(passRes.status, "passed");

  const ceRes = await executeCodeSnippet({
    provider,
    language: "cpp",
    problem: twoSum,
    timeoutMs: 12000,
    sourceCode: `int main() { undeclared_var = 5; return 0; }`
  });
  assert.equal(ceRes.status, "compilation_error");
});

test("Validation rejects empty code and computes distinct codeHash across edits & context", () => {
  assert.throws(() => validateRequest({ sourceCode: "   ", language: "python3" }), /Paste source code/);

  const h1 = validateRequest({
    sourceCode: "def f(x): return x + 1",
    language: "python3",
    problemTitle: "Custom Code Review"
  }).codeHash;
  const h2 = validateRequest({
    sourceCode: "def f(x): return x + 2",
    language: "python3",
    problemTitle: "Custom Code Review"
  }).codeHash;
  const h3 = validateRequest({
    sourceCode: "def f(x): return x + 1",
    language: "cpp",
    problemTitle: "Custom Code Review"
  }).codeHash;

  assert.equal(typeof h1, "string");
  assert.equal(h1.length, 64);
  assert.notEqual(h1, h2);
  assert.notEqual(h1, h3);
});

test("Problem search finds canonical problems and missing context triggers General Code Review without fabrication", async () => {
  const hits = searchProblems("two sum");
  assert.ok(hits.length > 0);
  assert.equal(hits[0].slug, "two-sum");

  const generalInst = instructionsFor("explain", { title: "Custom Code Review", description: "" }, "python3", "");
  assert.match(generalInst, /General Code Review|without sufficient context|Do NOT invent/i);

  const db = mockDb();
  const mockProvider = {
    async analyze({ input }) {
      const parsed = JSON.parse(input);
      assert.ok(parsed.code);
      return {
        provider: "gemini",
        model: "gemini-2.5-flash",
        analysis: {
          summary: "Computes array sum using loop",
          optimalCode: "",
          optimalComplexity: { timeComplexity: "O(n)", spaceComplexity: "O(1)" },
          mistakeDiagnosis: { hasMistake: false, title: "Clean", explanation: "Valid loop", suggestion: "None" },
          hints: ["Check empty input"],
          takeaways: ["Linear scan is already optimal"]
        }
      };
    }
  };
  const service = createAiCodeMentorService({ db, provider: mockProvider });
  const created = await service.createReview({ id: "user-1", memberName: "Alice" }, {
    sourceCode: "def total(arr): return sum(arr)",
    language: "python3",
    problemTitle: "Custom Code Review"
  });
  assert.ok(created.codeHash);
  assert.equal(created.codeHash.length, 64);
});
