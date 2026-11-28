"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { INDEXES, createRequiredIndexes } = require("../mongo-indexes");

test("index manifest does not recreate MongoDB's built-in _id index", () => {
  assert.equal(INDEXES.some(index => Object.keys(index.key).length === 1 && index.key._id === 1), false);
  const email = INDEXES.find(index => index.collection === "memberAuthLinks" && index.name === "email_1");
  assert.deepEqual(email.options, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
});

test("failing index creation identifies its exact safe operation", async () => {
  const failure = Object.assign(new Error("invalid index"), { code: 197 });
  const db = { collection(name) { return { async createIndex() { if (name === "admins") throw failure; } }; } };
  await assert.rejects(createRequiredIndexes(db), error => {
    assert.deepEqual(error.indexOperation, { collection: "admins", name: "email_1", key: { email: 1 }, options: { unique: true } });
    return true;
  });
});


test("index manifest has no duplicate collection/name pairs or duplicate key specs", () => {
  const seenNames = new Set();
  const seenKeys = new Set();
  for (const index of INDEXES) {
    const nameKey = `${index.collection}::${index.name}`;
    assert.equal(seenNames.has(nameKey), false, `Duplicate index name: ${nameKey}`);
    seenNames.add(nameKey);

    const keySpec = `${index.collection}::${JSON.stringify(index.key)}`;
    assert.equal(seenKeys.has(keySpec), false, `Duplicate key spec: ${keySpec}`);
    seenKeys.add(keySpec);
  }
});

test("createRequiredIndexes is idempotent and never drops indexes or mutates documents", async () => {
  const calls = [];
  const db = {
    collection(name) {
      return {
        async createIndex(key, options) {
          calls.push({ collection: name, key, options });
          return options.name;
        },
        dropIndex() { throw new Error("dropIndex must never be called"); },
        deleteMany() { throw new Error("deleteMany must never be called"); },
        updateMany() { throw new Error("updateMany must never be called"); }
      };
    }
  };

  await createRequiredIndexes(db);
  await createRequiredIndexes(db);
  assert.equal(calls.length, INDEXES.length * 2);
  assert.equal(INDEXES.some(i => i.collection === "learningCoachProgress" && i.name === "userId_1"), true);
  assert.equal(INDEXES.some(i => i.collection === "libraryResources" && i.name === "visibility_1_createdAt_-1"), true);
  assert.equal(INDEXES.some(i => i.collection === "codingRaces" && i.name === "status_1_createdAt_-1"), true);
});
