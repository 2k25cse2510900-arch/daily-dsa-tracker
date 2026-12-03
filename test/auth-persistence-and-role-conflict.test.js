"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");

const { createMemberOnly, createMemberFirebaseLoginHandler } = require("../member-auth");
const { createAdminOnly, createAdminLoginHandler, createLogoutHandler } = require("../admin-auth");
const { createAdminSessionOptions, SESSION_MAX_AGE_MS } = require("../session-config");

function requestJson(server, method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body !== null ? JSON.stringify(body) : null;
    const req = http.request({
      hostname: "127.0.0.1",
      port: addr.port,
      path: reqPath,
      method,
      headers: {
        ...(payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
        ...headers
      }
    }, res => {
      let raw = "";
      res.on("data", c => { raw += c; });
      res.on("end", () => {
        try { resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(raw || "{}") }); }
        catch { resolve({ status: res.statusCode, headers: res.headers, body: raw }); }
      });
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test("Admin session is preserved (never destroyed) when hitting a memberOnly route without a linked member", async () => {
  let sessionDestroyed = false;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = {
      role: "admin",
      adminEmail: "admin@example.com",
      destroy(cb) {
        sessionDestroyed = true;
        if (cb) cb();
      }
    };
    next();
  });

  const memberOnly = createMemberOnly({
    findActiveMemberById: async () => null,
    findActiveAdminMemberById: async () => null
  });
  const adminOnly = createAdminOnly(req => req.session?.role === "admin");

  app.get("/api/member-only-route", memberOnly, (_req, res) => res.json({ ok: true }));
  app.get("/api/admin-only-route", adminOnly, (_req, res) => res.json({ ok: true, role: "admin" }));

  const server = await new Promise(resolve => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const memRes = await requestJson(server, "GET", "/api/member-only-route");
    assert.equal(memRes.status, 403);
    assert.equal(sessionDestroyed, false);

    // Admin session must still work immediately afterward
    const adminRes = await requestJson(server, "GET", "/api/admin-only-route");
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.role, "admin");
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test("Direct admin login works without prior member session, blocks unauthorized roles, and supports logout", async () => {
  const sessionStore = new Map();
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const sid = req.headers["x-sid"] || "sid-1";
    if (!sessionStore.has(sid)) sessionStore.set(sid, {});
    const data = sessionStore.get(sid);
    req.session = Object.assign(data, {
      regenerate(cb) {
        for (const k of Object.keys(data)) {
          if (!["regenerate", "save", "destroy"].includes(k)) delete data[k];
        }
        cb();
      },
      save(cb) { cb(); },
      destroy(cb) {
        for (const k of Object.keys(data)) {
          if (!["regenerate", "save", "destroy"].includes(k)) delete data[k];
        }
        cb();
      }
    });
    next();
  });

  const adminLogin = createAdminLoginHandler({
    findAdmin: async email => email === "admin@example.com" ? { email, passwordHash: "hash" } : null,
    comparePassword: async pwd => pwd === "correct-password-123",
    dummyPasswordHash: "hash",
    resolveMember: async () => null
  });
  const memberLogin = createMemberFirebaseLoginHandler({
    verifyIdToken: async token => {
      if (token === "bad-token") throw new Error("revoked");
      return { uid: "uid-1", email: "member@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" } };
    },
    isAuthorizedEmail: async () => true,
    resolveMember: async () => ({ id: "m-1", name: "Member 1", sessionVersion: 0 })
  });
  const adminOnly = createAdminOnly(req => req.session?.role === "admin");
  const logout = createLogoutHandler({ secure: false });

  app.post("/api/admin/login", adminLogin);
  app.post("/api/member/login", memberLogin);
  app.get("/api/admin/check", adminOnly, (_req, res) => res.json({ ok: true }));
  app.post("/api/logout", logout);

  const server = await new Promise(resolve => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    // 1. Direct admin login without member login
    const loginRes = await requestJson(server, "POST", "/api/admin/login", { email: "admin@example.com", password: "correct-password-123" }, { "x-sid": "admin-sid" });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.role, "admin");

    const checkRes = await requestJson(server, "GET", "/api/admin/check", null, { "x-sid": "admin-sid" });
    assert.equal(checkRes.status, 200);

    // 2. Member login gets 403 on admin route (role separation)
    const memLogin = await requestJson(server, "POST", "/api/member/login", { idToken: "good-token" }, { "x-sid": "mem-sid" });
    assert.equal(memLogin.status, 200);
    assert.equal(memLogin.body.role, "member");
    const memAdminCheck = await requestJson(server, "GET", "/api/admin/check", null, { "x-sid": "mem-sid" });
    assert.equal(memAdminCheck.status, 403);

    // 3. Invalid/revoked token returns 401
    const badLogin = await requestJson(server, "POST", "/api/member/login", { idToken: "bad-token" }, { "x-sid": "bad-sid" });
    assert.equal(badLogin.status, 401);

    // 4. Explicit logout clears session
    const outRes = await requestJson(server, "POST", "/api/logout", {}, { "x-sid": "admin-sid" });
    assert.equal(outRes.status, 200);
    const afterOut = await requestJson(server, "GET", "/api/admin/check", null, { "x-sid": "admin-sid" });
    assert.equal(afterOut.status, 401);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test("Frontend auth lifecycle prevents 5s logout, 403 gate hijack, and post-login Firebase signOut", () => {
  const scriptJs = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const firebaseClientJs = fs.readFileSync(path.join(__dirname, "..", "firebase-client.js"), "utf8");
  const serverJs = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");

  // 1. Firebase persistence & authStateReady
  assert.equal(firebaseClientJs.includes("browserLocalPersistence"), true);
  assert.equal(firebaseClientJs.includes("authStateReady"), true);

  // 2. completeMemberSessionWithIdToken only signs out of Firebase on 401/403 auth failure, not post-login data load errors
  const fnBlock = scriptJs.slice(scriptJs.indexOf("async function completeMemberSessionWithIdToken("), scriptJs.indexOf("async function executeMemberGoogleLoginFlow("));
  assert.equal(fnBlock.includes("if ((error?.status === 401 || error?.status === 403) && window.memberFirebaseAuth)"), true);
  assert.equal(fnBlock.includes("post-login data load warning:"), true);

  // 3. navigatePage does not force securityGate on 403
  const navBlock = scriptJs.slice(scriptJs.indexOf("async function navigatePage("), scriptJs.indexOf("async function completeMemberSessionWithIdToken("));
  assert.equal(navBlock.includes("error?.status === 401 || error?.status === 403"), false);

  // 4. apiRequest verifies /api/session before expiring an admin session on 401
  assert.equal(scriptJs.includes('if (checkBody?.role === "admin")'), true);

  // 5. trust proxy honors RENDER=true as well as production
  assert.equal(serverJs.includes('process.env.RENDER === "true"'), true);

  // 6. Persistent 7-day rolling cookie
  const opts = createAdminSessionOptions({ secret: "x".repeat(32), store: {}, production: true });
  assert.equal(opts.cookie.maxAge, SESSION_MAX_AGE_MS);
  assert.equal(opts.cookie.httpOnly, true);
});
