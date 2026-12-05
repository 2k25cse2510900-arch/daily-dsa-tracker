"use strict";

const express = require("express");
const { validActivityDate } = require("./daily-workspace");
const { getActiveBreakForModule, normalizeTimeZone, DEFAULT_TIMEZONE } = require("./group-schedule");

function createDailyWorkspaceRouter({ memberOnly, serviceFor, manualSyncLimit, getDb = null, audit = () => {}, now = () => new Date() }) {
  const router = express.Router();
  router.use(["/leetcode", "/daily-workspace"], memberOnly);
  const sendError = (res, error) => res.status(error?.status || 503).json({ error: error?.message || "Daily workspace is temporarily unavailable.", ...(error?.code ? { code: error.code } : {}) });

  async function resolveMemberGroupBreak(req, dateIso = null) {
    if (typeof getDb !== "function") return { activeBreak: null, groupTimezone: DEFAULT_TIMEZONE, groupId: null };
    const db = getDb();
    if (!db) return { activeBreak: null, groupTimezone: DEFAULT_TIMEZONE, groupId: null };
    const requestedGroupId = req.query?.groupId || req.headers?.["x-group-id"] || req.session?.activeGroupId;
    let membership = null;
    if (requestedGroupId) {
      membership = await db.collection("groupMembers").findOne({ groupId: requestedGroupId, userId: req.member.id, status: "approved" });
    }
    if (!membership) {
      membership = await db.collection("groupMembers").findOne({ userId: req.member.id, status: "approved" });
    }
    if (!membership) return { activeBreak: null, groupTimezone: DEFAULT_TIMEZONE, groupId: null };
    const group = await db.collection("groups").findOne({ _id: membership.groupId });
    if (!group) return { activeBreak: null, groupTimezone: DEFAULT_TIMEZONE, groupId: null };
    const groupTimezone = normalizeTimeZone(group.timezone, DEFAULT_TIMEZONE);
    const activeBreak = getActiveBreakForModule(group, "daily", now(), dateIso);
    return { activeBreak, groupTimezone, groupId: group._id };
  }

  router.get("/leetcode/connection", async (req, res) => {
    try { res.json({ connection: await serviceFor().connectionFor(req.member) }); }
    catch (error) { sendError(res, error); }
  });
  router.post("/leetcode/connection", manualSyncLimit, async (req, res) => {
    try {
      const service = serviceFor();
      const connection = await service.connect({ user: req.member, username: req.body?.username });
      audit(req, "leetcode-connection-updated", req.member.id);
      const breakInfo = await resolveMemberGroupBreak(req);
      let syncData = {};
      if (!breakInfo.activeBreak) {
        syncData = await service.sync(req.member);
      } else {
        syncData = await service.workspaceFor(req.member, service.currentActivityDate());
      }
      res.status(201).json({ connection, ...syncData, ...breakInfo });
    } catch (error) { sendError(res, error); }
  });
  router.delete("/leetcode/connection", async (req, res) => {
    try { res.json(await serviceFor().disconnect(req.member)); audit(req, "leetcode-connection-disconnected", req.member.id); }
    catch (error) { sendError(res, error); }
  });

  router.get("/daily-workspace/current", async (req, res) => {
    try {
      const service = serviceFor();
      const [workspaceData, breakInfo] = await Promise.all([
        service.workspaceFor(req.member, service.currentActivityDate()),
        resolveMemberGroupBreak(req)
      ]);
      res.json({ ...workspaceData, ...breakInfo });
    } catch (error) { sendError(res, error); }
  });
  router.get("/daily-workspace/:activityDate", async (req, res) => {
    if (!validActivityDate(req.params.activityDate)) return res.status(400).json({ error: "Choose a valid activity date." });
    try {
      const [workspaceData, breakInfo] = await Promise.all([
        serviceFor().workspaceFor(req.member, req.params.activityDate),
        resolveMemberGroupBreak(req, req.params.activityDate)
      ]);
      res.json({ ...workspaceData, ...breakInfo });
    } catch (error) { sendError(res, error); }
  });
  router.post("/daily-workspace/sync", manualSyncLimit, async (req, res) => {
    try {
      const breakInfo = await resolveMemberGroupBreak(req);
      if (breakInfo.activeBreak) {
        const b = breakInfo.activeBreak;
        return res.status(409).json({
          error: `Daily submission sync is paused during ${b.name} (${b.startDate} to ${b.endDate}, ${b.timezone}).`,
          code: "GROUP_BREAK_ACTIVE",
          activeBreak: b
        });
      }
      const syncData = await serviceFor().sync(req.member);
      res.json({ ...syncData, ...breakInfo });
    } catch (error) { sendError(res, error); }
  });
  router.get("/daily-workspace/submissions/:submissionId", async (req, res) => {
    try { res.json({ submission: await serviceFor().submissionFor(req.member, req.params.submissionId) }); }
    catch (error) { sendError(res, error); }
  });
  return router;
}

module.exports = { createDailyWorkspaceRouter };
