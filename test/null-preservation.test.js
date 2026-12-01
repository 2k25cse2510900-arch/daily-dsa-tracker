"use strict";

/**
 * null-preservation.test.js
 *
 * Regression tests proving that:
 * 1. Historical null slots remain null after loading (ensureAllData).
 * 2. Saving one cell does not convert unrelated null slots to "blank".
 * 3. "done", "blank", and "absent" values are never altered.
 * 4. Null values survive server validState() and all three LC daily setters.
 * 5. The 27 restored historical entries are structurally preserved.
 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

/**
 * vm.runInNewContext produces objects in a separate V8 realm whose
 * Object.prototype differs from this module's realm.  assert.deepEqual
 * (which is deepStrictEqual in assert/strict) rejects cross-realm objects
 * even when their values are identical.  Serialising through JSON brings
 * the value into the current realm before asserting.
 */
function normalise(value) {
  return JSON.parse(JSON.stringify(value === undefined ? null : value));
}

const scriptSource = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
const serverSource = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");

/**
 * Comment-aware function extractor.
 * Correctly handles template literals, single/double strings, and
 * // and /* comments so brace-depth counting is never confused.
 */
function extractFunctionSource(source, name) {
  const markers = [`async function ${name}(`, `function ${name}(`];
  let start = -1;
  for (const m of markers) { start = source.indexOf(m); if (start !== -1) break; }
  assert.notEqual(start, -1, `Could not find function: ${name}`);

  let index = source.indexOf("{", start);
  let depth = 0, inString = null, escaped = false, inLine = false, inBlock = false;
  for (; index < source.length; index++) {
    const ch = source[index], next = source[index + 1];
    if (inBlock)  { if (ch === "*" && next === "/") { inBlock = false; index++; } continue; }
    if (inLine)   { if (ch === "\n") inLine = false; continue; }
    if (inString) {
      if (escaped)       { escaped = false; continue; }
      if (ch === "\\")   { escaped = true;  continue; }
      if (ch === inString) inString = null;
      continue;
    }
    if (ch === "/" && next === "/") { inLine  = true; index++; continue; }
    if (ch === "/" && next === "*") { inBlock = true; index++; continue; }
    if (ch === "'" || ch === '"' || ch === "`") { inString = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return source.slice(start, index + 1); }
  }
  throw new Error(`Unclosed function: ${name}`);
}

/* ------------------------------------------------------------------ */
/* Frontend harness                                                      */
/* ------------------------------------------------------------------ */
function createFrontendHarness(initialState) {
  const fetchCalls = [];
  const context = {
    DAYS: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    STATUS_ORDER: ["blank", "done", "absent"],
    INITIAL_MEMBERS: [],
    MAX_WEEKS: 27,
    state: structuredClone(initialState),
    currentWeek: initialState.currentWeek || 1,
    isAdmin: true,
    sharedReady: true,
    sharedSaveQueue: Promise.resolve(),
    $: () => null,
    resetSessionExpiry: () => {},
    expireLocalSession: () => {},
    showToast: () => {},
    fetch: async (url, options) => {
      fetchCalls.push({ url, options });
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
    console
  };

  const code = [
    "emptyWeek", "normalizeStatus", "ensureMemberWeek", "ensureAllData",
    "saveState", "getWeek", "getDaily", "getConcepts",
    "countDone", "countAbsent", "countMarked", "statusDetails", "cycleStatus"
  ].map(n => extractFunctionSource(scriptSource, n)).join("\n\n");

  vm.runInNewContext(code, context);
  return { context, fetchCalls };
}

/* ------------------------------------------------------------------ */
/* Server harness                                                         */
/* ------------------------------------------------------------------ */
function createServerHarness(initialDashboardDoc) {
  let doc = structuredClone(initialDashboardDoc);
  const awardCalls = [];

  /**
   * Minimal simulate-the-DB updateOne:
   * walks dotted-key filters and applies $set patches in-memory.
   */
  function applyUpdate(filter, update) {
    if (filter._id !== "shared") return { modifiedCount: 0 };
    for (const [key, val] of Object.entries(filter)) {
      if (key === "_id") continue;
      const parts = key.split(".");
      let cur = doc;
      for (const part of parts) cur = cur?.[part];
      if (val && typeof val === "object" && "$exists" in val) {
        if ((cur !== undefined) !== val.$exists) return { modifiedCount: 0 };
      } else if (JSON.stringify(cur) !== JSON.stringify(val)) {
        return { modifiedCount: 0 };
      }
    }
    for (const [key, val] of Object.entries(update.$set || {})) {
      if (key === "updatedAt") { doc.updatedAt = val; continue; }
      const parts = key.split(".");
      let cur = doc;
      for (let i = 0; i < parts.length - 1; i++) {
        if (cur[parts[i]] == null || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
        cur = cur[parts[i]];
      }
      cur[parts[parts.length - 1]] = structuredClone(val);
    }
    return { modifiedCount: 1 };
  }

  const context = {
    STATUSES: new Set(["blank", "done", "absent"]),
    MAX_WEEKS: 27,
    normalizeMemberEmail: e => (typeof e === "string" ? e.trim().toLowerCase() : ""),
    /* scheduledSlots: for the legacy group every slot 0–5 is active */
    scheduledSlots: () => [0, 1, 2, 3, 4, 5],
    awardTrustedDaily: async args => { awardCalls.push(args); },
    ensureCharacterVerseProfile: async () => {},
    db: {
      collection(name) {
        assert.equal(name, "dashboard");
        return {
          async findOne(query) {
            assert.equal(query._id, "shared");
            return structuredClone(doc);
          },
          async updateOne(filter, update) {
            return applyUpdate(filter, update);
          }
        };
      }
    }
  };

  const code = [
    "validState",
    "setVerifiedDailyDone",
    "setDailyAbsentIfBlank",
    "setDailyStatusExplicit"
  ].map(n => extractFunctionSource(serverSource, n)).join("\n\n");

  vm.runInNewContext(code, context);
  return { context, getDoc: () => doc, awardCalls };
}

/* ================================================================== */
/* TEST 1: ensureAllData preserves null historical slots               */
/* ================================================================== */
test("ensureAllData preserves null historical slots and existing done/blank/absent values", () => {
  const initialState = {
    members: [
      { id: "m1", name: "Krish",  role: "Leader" },
      { id: "m2", name: "Kartik", role: "Member" }
    ],
    currentWeek: 14,
    weeks: {
      "13": {
        daily: {
          m1: [null, null, "done", "done", "done", null],
          m2: [null, "blank", "done", "absent", null, null]
        },
        concepts: {
          m1: [null, null],
          m2: [null, "done"]
        }
      },
      "14": {
        daily: {
          m1: ["done", "done", "done", null, null, null],
          m2: ["done", null, "blank", "absent", null, null]
        },
        concepts: {
          m1: ["blank", "absent"],
          m2: [null, null]
        }
      }
    }
  };

  const { context } = createFrontendHarness(initialState);
  context.ensureAllData();

  // All existing values must survive unchanged
  assert.deepEqual(normalise(context.state.weeks["13"].daily.m1),   [null, null, "done", "done", "done", null]);
  assert.deepEqual(normalise(context.state.weeks["13"].daily.m2),   [null, "blank", "done", "absent", null, null]);
  assert.deepEqual(normalise(context.state.weeks["13"].concepts.m1),[null, null]);
  assert.deepEqual(normalise(context.state.weeks["13"].concepts.m2),[null, "done"]);
  assert.deepEqual(normalise(context.state.weeks["14"].daily.m1),   ["done", "done", "done", null, null, null]);
  assert.deepEqual(normalise(context.state.weeks["14"].daily.m2),   ["done", null, "blank", "absent", null, null]);
  assert.deepEqual(normalise(context.state.weeks["14"].concepts.m1),["blank", "absent"]);
  assert.deepEqual(normalise(context.state.weeks["14"].concepts.m2),[null, null]);

  // Uninitialised historical weeks are padded with null, NOT "blank"
  assert.deepEqual(normalise(context.state.weeks["1"].daily.m1),    [null, null, null, null, null, null]);
  assert.deepEqual(normalise(context.state.weeks["1"].concepts.m1), [null, null]);
  assert.deepEqual(normalise(context.state.weeks["5"].daily.m2),    [null, null, null, null, null, null]);
});

/* ================================================================== */
/* TEST 2: Saving one cell leaves all unrelated null slots untouched   */
/* ================================================================== */
test("saving one cell preserves null historical slots and unrelated weeks/members/slots", async () => {
  const initialState = {
    members: [
      { id: "m1", name: "Krish",  role: "Leader" },
      { id: "m2", name: "Kartik", role: "Member" }
    ],
    currentWeek: 14,
    weeks: {
      "13": {
        daily: {
          m1: [null, null, "done", "done", "done", null],
          m2: [null, null, "done", "done", null, null]
        },
        concepts: {
          m1: [null, null],
          m2: [null, "done"]
        }
      },
      "14": {
        daily: {
          m1: ["done", "done", "done", null, null, null],
          m2: ["done", "blank", "absent", null, null, null]
        },
        concepts: {
          m1: [null, null],
          m2: [null, null]
        }
      }
    }
  };

  const { context, fetchCalls } = createFrontendHarness(initialState);
  context.ensureAllData();

  // Simulate admin cycling m2 slot 1 ("blank" → "done") in week 14
  const m2Daily = context.getDaily("m2");
  assert.equal(m2Daily[1], "blank");
  m2Daily[1] = context.cycleStatus(m2Daily[1]);
  assert.equal(m2Daily[1], "done");

  assert.equal(context.saveState(), true);
  await context.sharedSaveQueue;
  assert.equal(fetchCalls.length, 1);

  const savedPayload = JSON.parse(fetchCalls[0].options.body);

  // Week 13 is completely untouched — nulls preserved, done preserved
  assert.deepEqual(savedPayload.weeks["13"].daily.m1,   [null, null, "done", "done", "done", null]);
  assert.deepEqual(savedPayload.weeks["13"].daily.m2,   [null, null, "done", "done", null, null]);
  assert.deepEqual(savedPayload.weeks["13"].concepts.m1,[null, null]);
  assert.deepEqual(savedPayload.weeks["13"].concepts.m2,[null, "done"]);

  // Week 14 m1 and unedited m2 slots are untouched
  assert.deepEqual(savedPayload.weeks["14"].daily.m1,   ["done", "done", "done", null, null, null]);
  assert.deepEqual(savedPayload.weeks["14"].daily.m2,   ["done", "done", "absent", null, null, null]);
  assert.deepEqual(savedPayload.weeks["14"].concepts.m1,[null, null]);

  // Server validState must accept null-containing payload
  const { context: srv } = createServerHarness({ _id: "shared", ...savedPayload });
  assert.equal(srv.validState(savedPayload), true);
});

/* ================================================================== */
/* TEST 3: statusDetails / cycleStatus / count helpers with null       */
/* ================================================================== */
test("statusDetails, cycleStatus, and count helpers handle null and all three statuses", () => {
  const { context } = createFrontendHarness({ members: [], weeks: {}, currentWeek: 1 });

  // null renders identically to "blank"
  assert.deepEqual(normalise(context.statusDetails(null)),    { label: "Not marked",   symbol: "\u2013", className: "blank"  });
  assert.deepEqual(normalise(context.statusDetails("blank")), { label: "Not marked",   symbol: "\u2013", className: "blank"  });
  assert.deepEqual(normalise(context.statusDetails("done")),  { label: "Done",         symbol: "\u2713", className: "done"   });
  assert.deepEqual(normalise(context.statusDetails("absent")),{ label: "Not submitted",symbol: "\u2715", className: "absent" });

  // null cycles the same as "blank" (first click → done)
  assert.equal(context.cycleStatus(null),    "done");
  assert.equal(context.cycleStatus("blank"), "done");
  assert.equal(context.cycleStatus("done"),  "absent");
  assert.equal(context.cycleStatus("absent"),"blank");

  // Count helpers treat null as neither done, absent, nor marked
  const mixed = [null, "blank", "done", "absent", null, "done"];
  assert.equal(context.countDone(mixed),   2); // only "done"
  assert.equal(context.countAbsent(mixed), 1); // only "absent"
  assert.equal(context.countMarked(mixed), 3); // done + absent, not null/blank
});

/* ================================================================== */
/* TEST 4: server validState accepts / rejects correctly               */
/* ================================================================== */
test("server validState accepts null slots and rejects invalid status values", () => {
  const { context } = createServerHarness({ _id: "shared" });

  const base = {
    members: [{ id: "m1", name: "Krish", role: "Leader" }],
    currentWeek: 13,
    weeks: {
      "13": {
        daily:    { m1: [null, "blank", "done", "absent", null, null] },
        concepts: { m1: [null, "done"] }
      }
    }
  };
  assert.equal(context.validState(base), true, "null should be accepted");

  // Unknown string value must be rejected
  const badDaily = structuredClone(base);
  badDaily.weeks["13"].daily.m1[0] = "inferred";
  assert.equal(context.validState(badDaily), false, "unknown status must be rejected");

  // undefined must be rejected
  const badConcept = structuredClone(base);
  badConcept.weeks["13"].concepts.m1[0] = undefined;
  assert.equal(context.validState(badConcept), false, "undefined must be rejected");

  // All nulls is valid
  const allNull = structuredClone(base);
  allNull.weeks["13"].daily.m1 = [null, null, null, null, null, null];
  allNull.weeks["13"].concepts.m1 = [null, null];
  assert.equal(context.validState(allNull), true, "all-null week should be accepted");
});

/* ================================================================== */
/* TEST 5: LeetCode daily setters accept null arrays; preserve nulls  */
/* ================================================================== */
test("LeetCode tracking daily setters accept null-containing arrays and preserve unrelated null slots", async () => {
  const { context, getDoc } = createServerHarness({
    _id: "shared",
    members: [{ id: "m1", name: "Krish", role: "Leader" }],
    currentWeek: 13,
    weeks: {
      "13": {
        daily:    { m1: [null, null, "done", null, "blank", null] },
        concepts: { m1: [null, "done"] }
      }
    }
  });

  // setVerifiedDailyDone marks slot 1 → "done"; slots 0,3,5 remain null
  const doneChanged = await context.setVerifiedDailyDone("m1", 13, 1);
  assert.equal(doneChanged, true);
  assert.deepEqual(normalise(getDoc().weeks["13"].daily.m1), [null, "done", "done", null, "blank", null]);

  // Existing "done" at slot 2 is preserved (not re-marked)
  const keepDone = await context.setDailyAbsentIfBlank("m1", 13, 2);
  assert.deepEqual(normalise(keepDone), { updated: false, status: "done" });

  // setDailyAbsentIfBlank on a null slot → marks absent; slots 3,5 stay null
  const absentFromNull = await context.setDailyAbsentIfBlank("m1", 13, 0);
  assert.deepEqual(normalise(absentFromNull), { updated: true, status: "absent" });
  assert.deepEqual(normalise(getDoc().weeks["13"].daily.m1), ["absent", "done", "done", null, "blank", null]);

  // setDailyStatusExplicit on "blank" slot 4 → "done"; slots 3,5 stay null
  const explicitChanged = await context.setDailyStatusExplicit("m1", 13, 4, "Done");
  assert.equal(explicitChanged, true);
  assert.deepEqual(normalise(getDoc().weeks["13"].daily.m1), ["absent", "done", "done", null, "done", null]);

  // concepts are never touched by daily setters
  assert.deepEqual(normalise(getDoc().weeks["13"].concepts.m1), [null, "done"]);
});

/* ================================================================== */
/* TEST 6: 27 restored historical entries remain structurally correct  */
/* ================================================================== */
test("the 27 restored historical entries remain structurally intact under ensureAllData", () => {
  // This mirrors the exact current DB state recovered during the
  // November 2026 forensic investigation.
  const restoredState = {
    members: [
      { id: "member_mvggb1nmx303va", name: "Krish",         role: "Leader" },
      { id: "member_mvggbpb5y8e3h9", name: "Kartik",        role: "Member" },
      { id: "member_mvggcet3ogmjrn", name: "Tanmay",        role: "Member" },
      { id: "member_mvggcs86gcby6t", name: "Avantika",      role: "Member" },
      { id: "member_mvggd5du6db87b", name: "Kshitij",       role: "Member" },
      { id: "member_mvggdgrdrgmkdf", name: "Krishna Kumar", role: "Member" },
      { id: "member_mvggdw3xiz0d21", name: "Kanika",        role: "Member" },
      { id: "member_mvggejk0xwk0hy", name: "Deepanshu",     role: "Member" }
    ],
    currentWeek: 13,
    weeks: {
      "13": {
        daily: {
          "member_mvggb1nmx303va": [null, null, "done", "done", "done", null],
          "member_mvggbpb5y8e3h9": [null, null, "done", "done", null,   null],
          "member_mvggcet3ogmjrn": [null, null, "done", "done", null,   null],
          "member_mvggcs86gcby6t": [null, null, "done", "done", null,   null],
          "member_mvggd5du6db87b": [null, null, "done", "done", null,   null],
          "member_mvggdgrdrgmkdf": [null, null, null,   "done", null,   null],
          "member_mvggdw3xiz0d21": [null, null, null,   "done", null,   null]
        },
        concepts: {
          "member_mvggbpb5y8e3h9": [null, "done"]
        }
      },
      "14": {
        daily: {
          "member_mvggb1nmx303va": ["done", "done", "done"],
          "member_mvggbpb5y8e3h9": ["done", "done", "done"],
          "member_mvggcet3ogmjrn": ["done", "done", "done"],
          "member_mvggcs86gcby6t": ["done", "done", "done"],
          "member_mvggd5du6db87b": [null,   "done", null  ]
        },
        concepts: {}
      }
    }
  };

  const { context } = createFrontendHarness(restoredState);
  context.ensureAllData();

  const w13d = normalise(context.state.weeks["13"].daily);
  const w14d = normalise(context.state.weeks["14"].daily);
  const w13c = normalise(context.state.weeks["13"].concepts);

  // ---- Week 13 daily (13 "done" entries) ----
  assert.deepEqual(w13d["member_mvggb1nmx303va"], [null, null, "done", "done", "done", null]);
  assert.deepEqual(w13d["member_mvggbpb5y8e3h9"], [null, null, "done", "done", null,   null]);
  assert.deepEqual(w13d["member_mvggcet3ogmjrn"], [null, null, "done", "done", null,   null]);
  assert.deepEqual(w13d["member_mvggcs86gcby6t"], [null, null, "done", "done", null,   null]);
  assert.deepEqual(w13d["member_mvggd5du6db87b"], [null, null, "done", "done", null,   null]);
  assert.deepEqual(w13d["member_mvggdgrdrgmkdf"], [null, null, null,   "done", null,   null]);
  assert.deepEqual(w13d["member_mvggdw3xiz0d21"], [null, null, null,   "done", null,   null]);

  // ---- Week 13 concepts (1 entry) ----
  assert.deepEqual(w13c["member_mvggbpb5y8e3h9"], [null, "done"]);

  // ---- Week 14 daily (13 entries) ----
  // ensureMemberWeek pads short arrays to 6 slots with null
  assert.deepEqual(w14d["member_mvggb1nmx303va"], ["done", "done", "done", null, null, null]);
  assert.deepEqual(w14d["member_mvggbpb5y8e3h9"], ["done", "done", "done", null, null, null]);
  assert.deepEqual(w14d["member_mvggcet3ogmjrn"], ["done", "done", "done", null, null, null]);
  assert.deepEqual(w14d["member_mvggcs86gcby6t"], ["done", "done", "done", null, null, null]);
  assert.deepEqual(w14d["member_mvggd5du6db87b"], [null,   "done", null,   null, null, null]);

  // Total done count across w13 daily + w13 concept + w14 daily = 27
  let doneCount = 0;
  for (const arr of Object.values(w13d)) doneCount += arr.filter(v => v === "done").length;
  for (const arr of Object.values(w13c)) doneCount += arr.filter(v => v === "done").length;
  for (const arr of Object.values(w14d)) doneCount += arr.filter(v => v === "done").length;
  assert.equal(doneCount, 27, "All 27 restored done entries must survive ensureAllData");
});
