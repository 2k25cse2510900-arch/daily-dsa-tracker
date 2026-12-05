"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const express = require("express");
const session = require("express-session");

const { createGroupService, createMongoGroupStore } = require("../groups");
const { createGroupRouter } = require("../group-routes");
const { ensureLegacyGroup } = require("../group-migration");
const { createDailyWorkspaceRouter } = require("../daily-workspace-routes");
const { createDailyWorkspaceService } = require("../daily-workspace");
const { scheduledSlotsForGroup, buildGroupScheduleSnapshot, getActiveBreakForModule } = require("../group-schedule");

function match(doc, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or" && Array.isArray(expected)) return expected.some(sub => match(doc, sub));
    const value = doc[key];
    if (expected && typeof expected === "object" && !Array.isArray(expected)) {
      if ("$gt" in expected) return value > expected.$gt;
      if ("$lt" in expected) return value < expected.$lt;
      if ("$ne" in expected) return value !== expected.$ne;
      if ("$in" in expected) return expected.$in.includes(value);
      if ("$exists" in expected) return expected.$exists ? value !== undefined : value === undefined;
    }
    return value === expected;
  });
}

class MemoryCollection {
  constructor(unique = []) {
    this.docs = [];
    this.unique = unique;
  }
  async insertOne(doc) {
    if (this.unique.some(keys => this.docs.some(existing => keys.every(key => existing[key] === doc[key])))) {
      const error = new Error("duplicate");
      error.code = 11000;
      throw error;
    }
    this.docs.push(structuredClone(doc));
    return { insertedId: doc._id };
  }
  async findOne(filter) {
    const doc = this.docs.find(item => match(item, filter));
    return doc ? structuredClone(doc) : null;
  }
  find(filter = {}) {
    let result = this.docs.filter(item => match(item, filter)).map(item => structuredClone(item));
    const cursor = {
      sort: sortObj => {
        const [k, dir] = Object.entries(sortObj)[0] || [];
        if (k) result.sort((a, b) => (a[k] < b[k] ? (dir === 1 ? -1 : 1) : a[k] > b[k] ? (dir === 1 ? 1 : -1) : 0));
        return cursor;
      },
      skip: n => { result = result.slice(Number(n) || 0); return cursor; },
      limit: n => { result = result.slice(0, Number(n) || result.length); return cursor; },
      toArray: async () => result
    };
    return cursor;
  }
  async updateOne(filter, update, opts = {}) {
    let doc = this.docs.find(item => match(item, filter));
    if (!doc) {
      if (!opts.upsert) return { matchedCount: 0 };
      doc = { ...structuredClone(filter) };
      if (update.$setOnInsert) Object.assign(doc, structuredClone(update.$setOnInsert));
      if (update.$set) Object.assign(doc, structuredClone(update.$set));
      this.docs.push(doc);
      return { matchedCount: 0, upsertedCount: 1 };
    }
    if (update.$set) Object.assign(doc, structuredClone(update.$set));
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) doc[k] = (doc[k] || 0) + v;
    }
    return { matchedCount: 1 };
  }
  async countDocuments(filter = {}) {
    return this.docs.filter(item => match(item, filter)).length;
  }
  async deleteOne(filter) {
    const idx = this.docs.findIndex(item => match(item, filter));
    if (idx >= 0) {
      this.docs.splice(idx, 1);
      return { deletedCount: 1 };
    }
    return { deletedCount: 0 };
  }
}

function createV2TestDb() {
  const cols = {
    groups: new MemoryCollection([["_id"]]),
    groupMembers: new MemoryCollection([["groupId", "userId"]]),
    groupInvitations: new MemoryCollection([["_id"], ["codeHash"]]),
    groupJoinRequests: new MemoryCollection([["_id"], ["groupId", "userId", "status"]]),
    dashboard: new MemoryCollection([["_id"]]),
    admins: new MemoryCollection([["_id"]]),
    leetcodeProfiles: new MemoryCollection([["_id"]]),
    leetcodeConnections: new MemoryCollection([["_id"]]),
    dailyWorkspaces: new MemoryCollection([["_id"]]),
    dailySubmissionsV2: new MemoryCollection([["_id"]]),
    jobLocks: new MemoryCollection([["_id"]])
  };
  return {
    cols,
    collection(name) {
      if (!cols[name]) cols[name] = new MemoryCollection([["_id"]]);
      return cols[name];
    }
  };
}

function listen(app) {
  return new Promise(resolve => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function close(server) {
  server.closeAllConnections();
  return new Promise(resolve => server.close(resolve));
}

test("Groups V2: 3 isolated accounts (A: legacy 8-member Exam Break, B: solo no break, C: custom break + invite + LC + ownership transfer)", async () => {
  const db = createV2TestDb();
  // Seed original 8-member legacy group
  const legacyMembers = Array.from({ length: 8 }, (_, i) => ({
    id: `legacy-member-${i + 1}`,
    name: `Legacy Member ${i + 1}`,
    email: `legacy${i + 1}@example.com`,
    role: i === 0 ? "Leader" : "Member"
  }));
  await db.collection("admins").insertOne({ _id: "primary", email: "legacy1@example.com" });
  await db.collection("dashboard").insertOne({ _id: "shared", members: legacyMembers, weeks: {}, currentWeek: 18 });
  await ensureLegacyGroup(db, new Date("2026-11-29T06:30:00.000Z"));

  let idSeq = 0;
  const fixedNow = () => new Date("2026-11-29T06:30:00.000Z"); // Week 18 (during legacy Exam Break 2026-10-29..2026-12-13)
  const groupService = createGroupService({
    store: createMongoGroupStore(db),
    invitationSecret: "v2-secret",
    now: fixedNow,
    newGroupId: () => `group-00000000-0000-4000-8000-${String(++idSeq).padStart(12, "0")}`,
    newInvitationCode: () => `v2-code-${++idSeq}`
  });

  // Account A: Original 8-member group has no auto-injected breaks until admin configures them
  const legacyGroup = await db.collection("groups").findOne({ _id: "legacy-dsa-group" });
  assert.equal(legacyGroup.memberCount, 8);
  assert.deepEqual(scheduledSlotsForGroup(18, legacyGroup), [0, 1, 2, 3, 4, 5]);
  const legacyDailyBreak = getActiveBreakForModule(legacyGroup, "daily", fixedNow());
  assert.equal(legacyDailyBreak, null);

  // Account B: New solo group with NO break
  const soloUser = { id: "user-solo-b", name: "Solo User B" };
  const groupB = await groupService.createGroup({ owner: soloUser, name: "Solo Legends", timezone: "Asia/Kolkata" });
  assert.equal(groupB.status, "active");
  assert.equal(groupB.role, "owner");
  assert.equal(groupB.memberCount, 1);

  const groupBDoc = await db.collection("groups").findOne({ _id: groupB.id });
  // Week 19 (starting 2026-11-30, after Group B creation on 2026-11-29) is unlocked for Group B
  assert.deepEqual(scheduledSlotsForGroup(19, groupBDoc), [0, 1, 2, 3, 4, 5]);
  assert.equal(getActiveBreakForModule(groupBDoc, "daily", fixedNow()), null);
  assert.equal(getActiveBreakForModule(groupBDoc, "concepts", fixedNow()), null);
  assert.equal(getActiveBreakForModule(groupBDoc, "report", fixedNow()), null);

  // Account C: Separate new group with its own custom break (only affecting daily & report, NOT concepts)
  const ownerC = { id: "user-owner-c", name: "Owner C" };
  const memberC2 = { id: "user-member-c2", name: "Member C2" };
  const groupC = await groupService.createGroup({ owner: ownerC, name: "Night Owls", timezone: "America/New_York" });
  assert.equal(groupC.timezone, "America/New_York");

  // Invite & join Member C2
  const inviteC = await groupService.createInvitation({ groupId: groupC.id, ownerId: ownerC.id });
  await groupService.requestJoin({ code: inviteC.code, user: memberC2 });
  await groupService.decideRequest({ groupId: groupC.id, ownerId: ownerC.id, userId: memberC2.id, approve: true });

  // Non-owner cannot schedule breaks
  await assert.rejects(
    () => groupService.createBreak({
      groupId: groupC.id,
      ownerId: memberC2.id,
      input: { name: "Unauthorized Break", type: "custom", startDate: "2026-11-28", endDate: "2026-12-01", affectedModules: ["daily"] }
    }),
    { code: "GROUP_OWNER_REQUIRED" }
  );

  // Owner C creates a custom active break (2026-11-28..2026-12-02) + an upcoming break + a completed break
  const createdBreak = await groupService.createBreak({
    groupId: groupC.id,
    ownerId: ownerC.id,
    input: {
      name: "Finals Week",
      type: "exam",
      startDate: "2026-11-28",
      endDate: "2026-12-02",
      timezone: "America/New_York",
      affectedModules: ["daily", "report"]
    }
  });
  assert.equal(createdBreak.break.status, "active");
  await groupService.createBreak({
    groupId: groupC.id,
    ownerId: ownerC.id,
    input: { name: "Winter Holiday", type: "holiday", startDate: "2026-12-24", endDate: "2026-12-26", affectedModules: ["daily", "concepts", "report"] }
  });
  await groupService.createBreak({
    groupId: groupC.id,
    ownerId: ownerC.id,
    input: { name: "Past Break", type: "custom", startDate: "2026-10-01", endDate: "2026-10-03", affectedModules: ["daily"] }
  });

  const scheduleC = await groupService.getSchedule({ groupId: groupC.id, userId: memberC2.id });
  assert.equal(scheduleC.activeBreaks.length, 1);
  assert.equal(scheduleC.upcomingBreaks.length, 1);
  assert.equal(scheduleC.completedBreaks.length, 1);
  assert.equal(scheduleC.activeDailyBreak?.name, "Finals Week");
  assert.equal(scheduleC.activeReportBreak?.name, "Finals Week");
  assert.equal(scheduleC.activeConceptsBreak, null);

  // Verify Group B is STILL completely unaffected by Group C's break
  const scheduleB = await groupService.getSchedule({ groupId: groupB.id, userId: soloUser.id });
  assert.equal(scheduleB.breaks.length, 0);
  assert.equal(scheduleB.activeDailyBreak, null);

  // Verify Express HTTP routes for Daily Workspace lock/unlock + LeetCode connection
  const app = express();
  app.use(express.json());
  app.use(session({ secret: "test-sess", resave: false, saveUninitialized: false }));
  app.use((req, _res, next) => {
    const uid = req.headers["x-test-user"] || ownerC.id;
    req.member = { id: uid, name: uid };
    req.session.role = "member";
    req.session.memberId = uid;
    next();
  });
  const dwService = createDailyWorkspaceService({
    db,
    fetchProfile: async username => ({ username }),
    fetchRecentSubmissions: async () => [],
    now: fixedNow,
    currentActivityDate: () => "2026-11-29"
  });
  app.use("/api/groups", createGroupRouter({ getDb: () => db, memberOnly: (_r, _s, n) => n(), invitationSecret: "v2-secret" }));
  app.use("/api", createDailyWorkspaceRouter({
    memberOnly: (_r, _s, n) => n(),
    serviceFor: () => dwService,
    manualSyncLimit: (_r, _s, n) => n(),
    getDb: () => db,
    now: fixedNow
  }));

  const server = await listen(app);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    // Connect LeetCode for Solo User B and sync -> SUCCEEDS (no break)
    const connB = await fetch(`${base}/api/leetcode/connection`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user": soloUser.id },
      body: JSON.stringify({ username: "solo_coder_b" })
    });
    assert.equal(connB.status, 201);
    const connBData = await connB.json();
    assert.equal(connBData.activeBreak, null);

    // Connect LeetCode for Member C2, then attempt Daily Workspace sync -> PAUSED (409 GROUP_BREAK_ACTIVE)
    const connC2 = await fetch(`${base}/api/leetcode/connection`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user": memberC2.id },
      body: JSON.stringify({ username: "night_owl_c2" })
    });
    assert.equal(connC2.status, 201);
    const syncC2 = await fetch(`${base}/api/daily-workspace/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user": memberC2.id },
      body: "{}"
    });
    assert.equal(syncC2.status, 409);
    const syncC2Json = await syncC2.json();
    assert.equal(syncC2Json.code, "GROUP_BREAK_ACTIVE");

    // Members detail for Group C shows individual LeetCode connection for Member C2
    const membersCRes = await fetch(`${base}/api/groups/${groupC.id}/members`, {
      headers: { "x-test-user": ownerC.id }
    });
    assert.equal(membersCRes.status, 200);
    const membersCJson = await membersCRes.json();
    assert.equal(membersCJson.leetcode[memberC2.id]?.username, "night_owl_c2");
    assert.equal(membersCJson.leetcode[ownerC.id], undefined);
  } finally {
    await close(server);
  }

  // Ownership transfer & safe leaving: Owner C cannot leave without transferring ownership while Member C2 is in group
  await assert.rejects(
    () => groupService.leaveGroup({ groupId: groupC.id, userId: ownerC.id }),
    { code: "OWNERSHIP_TRANSFER_REQUIRED" }
  );
  const leftC = await groupService.leaveGroup({ groupId: groupC.id, userId: ownerC.id, newOwnerId: memberC2.id });
  assert.equal(leftC.status, "left");
  assert.equal(leftC.newOwnerId, memberC2.id);
  const groupCAfter = await groupService.groupDetail({ groupId: groupC.id, userId: memberC2.id });
  assert.equal(groupCAfter.group.ownerId, memberC2.id);
  assert.equal(groupCAfter.group.role, "owner");
  assert.equal(groupCAfter.members.length, 1);

  // Solo user B leaving disbands their solo group cleanly
  const leftB = await groupService.leaveGroup({ groupId: groupB.id, userId: soloUser.id });
  assert.equal(leftB.status, "disbanded");
});

test("Groups V2 UI placement: Group Control Center is in Members, not Overview", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const overviewStart = html.indexOf('<section id="overviewPage"');
  const dailyStart = html.indexOf('<section id="dailyPage"');
  const membersStart = html.indexOf('<section id="membersPage"');
  const leaderboardStart = html.indexOf('<section id="leaderboardPage"');

  const overviewSlice = html.slice(overviewStart, dailyStart);
  const membersSlice = html.slice(membersStart, leaderboardStart);

  assert.equal(overviewSlice.includes('id="groupManagementPanel"'), false);
  assert.equal(membersSlice.includes('id="groupManagementPanel"'), true);
  assert.equal(membersSlice.includes('id="memberLeetCodePanel"'), true);
  assert.equal(membersSlice.includes('id="groupSchedulePanel"'), true);
});


test("Members UI/UX & Settings: banner removed, group name immutable, consistent Admin label, Weekly Concept break notice wired", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");

  assert.equal(html.includes("Members &amp; Group Control Center"), false);
  assert.equal(html.includes("DSA Committee Member"), false);
  assert.equal(html.includes('id="groupSettingsName"'), false);
  assert.equal(html.includes('id="groupBreakTimezone"'), false);
  assert.equal(html.includes('id="groupSettingsTimezone"'), true);
  assert.equal(html.includes('id="wcBreakNotice"'), true);
  assert.equal(html.includes('id="memberWcBreakNotice"'), true);

  assert.equal(script.includes("ADMIN / LEADER"), false);
  assert.equal(script.includes("refreshGroupScheduleDependentViews"), true);
});

test("Group Settings & Break Calendar: immutable name, timezone alignment, Daily + Weekly Concept pause/resume & isolation", async () => {
  const { currentDateInTimeZone, getActiveBreakForModule } = require("../group-schedule");
  const db = createV2TestDb();
  const groupService = createGroupService({
    store: createMongoGroupStore(db),
    invitationSecret: "test-secret-for-v2-breaks-only"
  });

  const owner = { id: "u_owner", name: "Owner" };
  const otherOwner = { id: "u_other", name: "Other" };
  const created = await groupService.createGroup({ owner, name: "Alpha Squad", timezone: "Asia/Kolkata" });
  const other = await groupService.createGroup({ owner: otherOwner, name: "Beta Squad", timezone: "UTC" });
  const groupId = created.id;

  // Group name is immutable after creation
  await assert.rejects(
    () => groupService.updateSettings({ groupId, ownerId: owner.id, name: "Renamed Alpha" }),
    err => err && err.code === "GROUP_NAME_IMMUTABLE" && err.status === 409
  );

  // Updating timezone works and keeps breaks aligned
  const todayIst = currentDateInTimeZone("Asia/Kolkata");
  const brkRes = await groupService.createBreak({
    groupId,
    ownerId: owner.id,
    input: {
      name: "Midterm Pause",
      type: "exam",
      startDate: todayIst,
      endDate: todayIst,
      affectedModules: ["daily", "concepts"]
    }
  });
  assert.ok(brkRes.schedule.activeDailyBreak);
  assert.ok(brkRes.schedule.activeConceptsBreak);
  assert.equal(brkRes.schedule.activeDailyBreak.name, "Midterm Pause");
  assert.equal(brkRes.schedule.activeConceptsBreak.name, "Midterm Pause");

  // Isolation: Beta Squad is unaffected
  const otherSched = await groupService.getSchedule({ groupId: other.id, userId: otherOwner.id });
  assert.equal(otherSched.activeDailyBreak, null);
  assert.equal(otherSched.activeConceptsBreak, null);

  // Update timezone -> break inherits new timezone cleanly
  const tzRes = await groupService.updateSettings({ groupId, ownerId: owner.id, timezone: "America/New_York" });
  assert.equal(tzRes.group.timezone, "America/New_York");
  assert.equal(tzRes.group.schedule.breaks[0].timezone, "America/New_York");

  // Edit break -> shift to future dates -> both Daily and Weekly Concept immediately resume
  const futureDate = "2099-12-20";
  const editRes = await groupService.updateBreak({
    groupId,
    ownerId: owner.id,
    breakId: brkRes.break.id,
    input: {
      name: "Future Holiday",
      type: "holiday",
      startDate: futureDate,
      endDate: futureDate,
      affectedModules: ["daily", "concepts"]
    }
  });
  assert.equal(editRes.schedule.activeDailyBreak, null);
  assert.equal(editRes.schedule.activeConceptsBreak, null);
  assert.equal(editRes.schedule.upcomingBreaks.length, 1);

  // Edit back to today -> only concepts -> Daily active, Concepts paused
  const todayNy = currentDateInTimeZone("America/New_York");
  const conceptsOnly = await groupService.updateBreak({
    groupId,
    ownerId: owner.id,
    breakId: brkRes.break.id,
    input: {
      name: "Concepts Only Pause",
      type: "custom",
      startDate: todayNy,
      endDate: todayNy,
      affectedModules: ["concepts"]
    }
  });
  assert.equal(conceptsOnly.schedule.activeDailyBreak, null);
  assert.ok(conceptsOnly.schedule.activeConceptsBreak);

  // Delete break -> both modules immediately active again
  const delRes = await groupService.deleteBreak({ groupId, ownerId: owner.id, breakId: brkRes.break.id });
  assert.equal(delRes.status, "deleted");
  assert.equal(delRes.schedule.activeDailyBreak, null);
  assert.equal(delRes.schedule.activeConceptsBreak, null);
  assert.equal(delRes.schedule.breaks.length, 0);

  // Date boundary check
  const groupDoc = { _id: groupId, timezone: "UTC", breaks: [{ id: "b1", name: "Edge", startDate: "2026-11-29", endDate: "2026-11-30", timezone: "UTC", affectedModules: ["daily", "concepts"] }] };
  assert.equal(getActiveBreakForModule(groupDoc, "daily", new Date("2026-11-28T23:59:59Z")), null);
  assert.ok(getActiveBreakForModule(groupDoc, "daily", new Date("2026-11-29T00:00:00Z")));
  assert.ok(getActiveBreakForModule(groupDoc, "concepts", new Date("2026-11-30T23:59:59Z")));
  assert.equal(getActiveBreakForModule(groupDoc, "concepts", new Date("2026-12-01T00:00:00Z")), null);
});

test("Members UI contrast, LeetCode hide-when-connected, and Admin-only break permissions via HTTP", async () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  assert.equal(css.includes("#membersPage .group-detail"), true);
  assert.equal(html.includes('id="memberLeetCodeCornerBadge"'), true);
  assert.equal(script.includes("cornerBadge.textContent = `LC: ${connection.username}`"), true);

  // HTTP permission check: regular member cannot create/edit/delete breaks or update settings
  const db = createV2TestDb();
  const app = express();
  app.use(express.json());
  let currentUser = { id: "u_admin", name: "Group Admin" };
  app.use((req, _res, next) => { req.member = currentUser; req.session = {}; next(); });
  app.use("/api/groups", createGroupRouter({
    getDb: () => db,
    memberOnly: (_req, _res, next) => next(),
    invitationSecret: "test-secret-for-http-perms"
  }));
  const srv = await listen(app);
  try {
    const base = `http://127.0.0.1:${srv.address().port}/api/groups`;
    const createRes = await fetch(base, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Perm Group", timezone: "UTC" })
    });
    assert.equal(createRes.status, 201);
    const { group } = await createRes.json();
    assert.equal(group.timezone, "UTC");

    const invRes = await fetch(`${base}/${group.id}/invitations`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const { code } = await invRes.json();

    currentUser = { id: "u_member", name: "Regular Member" };
    await fetch(`${base}/join-requests`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
    currentUser = { id: "u_admin", name: "Group Admin" };
    await fetch(`${base}/${group.id}/join-requests/u_member/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });

    // Admin creates a break -> 201
    const adminBrk = await fetch(`${base}/${group.id}/breaks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Admin Break", type: "exam", startDate: "2026-11-29", endDate: "2026-11-29", affectedModules: ["daily", "concepts"] })
    });
    assert.equal(adminBrk.status, 201);
    const { break: createdBrk } = await adminBrk.json();

    // Regular member attempts to create, edit, delete breaks or update settings -> all 403
    currentUser = { id: "u_member", name: "Regular Member" };
    const memPost = await fetch(`${base}/${group.id}/breaks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Hack Break", type: "custom", startDate: "2026-11-29", endDate: "2026-11-29", affectedModules: ["daily"] })
    });
    assert.equal(memPost.status, 403);

    const memPut = await fetch(`${base}/${group.id}/breaks/${createdBrk.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Hack Edit", type: "custom", startDate: "2026-11-29", endDate: "2026-11-29", affectedModules: ["daily"] })
    });
    assert.equal(memPut.status, 403);

    const memDel = await fetch(`${base}/${group.id}/breaks/${createdBrk.id}`, { method: "DELETE" });
    assert.equal(memDel.status, 403);

    const memSet = await fetch(`${base}/${group.id}/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone: "Asia/Kolkata" })
    });
    assert.equal(memSet.status, 403);
  } finally {
    await close(srv);
  }
});

test("Break-adjusted Weekly Concept schedule and strict group isolation (shared Library only)", async () => {
  const { isConceptsScheduledForWeek, dateForWeekSlotIso } = require("../group-schedule");
  const { createCommunityLibraryService } = require("../community-library");
  const wk1Day = dateForWeekSlotIso(1, 0);
  const groupWithConceptsBreak = {
    _id: "group-iso-a",
    timezone: "UTC",
    groupStartDate: wk1Day,
    breaks: [{ id: "b1", name: "Concept Pause", startDate: wk1Day, endDate: wk1Day, timezone: "UTC", affectedModules: ["concepts"] }]
  };
  // Week 1 starts 2026-07-27 -> daily has 6 slots, but concepts is paused for that week
  assert.equal(scheduledSlotsForGroup(1, groupWithConceptsBreak).length, 6);
  assert.equal(isConceptsScheduledForWeek(1, groupWithConceptsBreak), false);

  const groupNoBreak = { _id: "group-iso-b", timezone: "UTC", groupStartDate: wk1Day, breaks: [] };
  assert.equal(isConceptsScheduledForWeek(1, groupNoBreak), true);

  // Verify Weekly Concept progress is isolated per groupId while published Library entries stay shared
  const db = createV2TestDb();
  await db.collection("groups").insertOne({ _id: "group-iso-a", name: "Group A", status: "active", timezone: "UTC", groupStartDate: wk1Day, breaks: [] });
  await db.collection("groups").insertOne({ _id: "group-iso-b", name: "Group B", status: "active", timezone: "UTC", groupStartDate: wk1Day, breaks: [] });
  await db.collection("weeklyConceptSubmissions").insertOne({
    _id: "sub-a1", userId: "u_shared", groupId: "group-iso-a", weekNumber: 1, status: "added_to_library", createdAt: new Date()
  });
  await db.collection("libraryResources").insertOne({
    _id: "lib-shared-1", title: "Shared Concept", topic: "Arrays", status: "published", visibility: "public", createdAt: new Date()
  });

  const libService = createCommunityLibraryService({ db, aiReview: async () => ({}) });
  const progA = await libService.getWeeklyConceptProgress({ id: "u_shared", name: "User" }, 1, "group-iso-a");
  const progB = await libService.getWeeklyConceptProgress({ id: "u_shared", name: "User" }, 1, "group-iso-b");
  assert.equal(progA.completedCount, 1);
  assert.equal(progB.completedCount, 0);

  const sharedLib = await libService.listResources({ id: "u_shared", name: "User" }, {});
  assert.equal((sharedLib.resources || []).some(r => r._id === "lib-shared-1"), true);
});

test("Calendar-month phase boundaries never extend on breaks and Admin-only Break panel", () => {
  const { getPhaseForDate } = require("../group-schedule");
  const legacyGroup = {
    _id: "legacy-dsa-group",
    legacy: true,
    groupStartDate: "2026-08-01",
    timezone: "Asia/Kolkata",
    breaks: [{ id: "exam-break", name: "Exam Break", type: "exam", startDate: "2026-10-29", endDate: "2026-11-29", timezone: "Asia/Kolkata", affectedModules: ["daily", "concepts", "report"] }]
  };

  // During break in November: Phase 4 (Nov 1 - Nov 30) still ends Nov 30, and break is flagged separately
  const during = getPhaseForDate("2026-11-29", legacyGroup);
  assert.equal(during.isBreak, true);
  assert.equal(during.name, "Phase 4");
  assert.equal(during.start, "2026-11-01");
  assert.equal(during.end, "2026-11-30");

  // Nov 30 is still Phase 4; Dec 1 starts Phase 5 (Dec 1 - Dec 31) without shifting
  const nov30 = getPhaseForDate("2026-11-30", legacyGroup);
  assert.equal(nov30.name, "Phase 4");
  assert.equal(nov30.end, "2026-11-30");

  const dec1 = getPhaseForDate("2026-12-01", legacyGroup);
  assert.equal(dec1.name, "Phase 5");
  assert.equal(dec1.start, "2026-12-01");
  assert.equal(dec1.end, "2026-12-31");

  // Week 19 (2026-11-30..2026-12-05) has all 6 slots active after break ends on 2026-11-29
  assert.deepEqual(scheduledSlotsForGroup(19, legacyGroup), [0, 1, 2, 3, 4, 5]);

  // Extending break to 2026-12-02 still does NOT extend Phase 4 or shift Phase 5
  const extendedGroup = {
    ...legacyGroup,
    breaks: [{ ...legacyGroup.breaks[0], endDate: "2026-12-02" }]
  };
  assert.equal(getPhaseForDate("2026-11-30", extendedGroup).isBreak, true);
  assert.equal(getPhaseForDate("2026-12-03", extendedGroup).name, "Phase 5");
  assert.equal(getPhaseForDate("2026-12-03", extendedGroup).start, "2026-12-01");
  assert.equal(getPhaseForDate("2026-12-03", extendedGroup).end, "2026-12-31");
  assert.deepEqual(scheduledSlotsForGroup(19, extendedGroup), [3, 4, 5]);

  // Admin-only Group Settings & Break Calendar UI check
  const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  assert.equal(script.includes("panel.hidden = !hasGroup || !canEdit;"), true);
});

test("Navigation & persistence guards: Members nav preserves Admin state, POST /api/data rejects empty overwrite, session touch miss ignored", () => {
  const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const server = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");

  assert.equal(script.includes("if (!Array.isArray(state.members) || state.members.length === 0) return false;"), true);
  assert.equal(script.includes("if (isAdmin) {\n      // Admin already holds the full shared dashboard state; never wipe state.members or state.weeks."), true);
  assert.equal(server.includes("if (previous?.members?.length > 0 && req.body.members.length === 0)"), true);
  assert.equal(server.includes("/unable to find the session to touch/i.test(err.message)"), true);
});
