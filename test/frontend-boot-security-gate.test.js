"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");

function createStubElement(id = "") {
  const listeners = new Map();
  const attrs = new Map();
  const classes = new Set();
  const el = {
    id,
    tagName: id.endsWith("Dialog") ? "DIALOG" : "DIV",
    hidden: false,
    disabled: false,
    open: false,
    value: "",
    type: "text",
    innerHTML: "",
    textContent: "",
    dataset: {},
    style: {},
    children: [],
    options: [],
    classList: {
      add: (...names) => names.forEach(n => classes.add(n)),
      remove: (...names) => names.forEach(n => classes.delete(n)),
      toggle: (n, force) => (force === undefined ? !classes.has(n) : force) ? (classes.add(n), true) : (classes.delete(n), false),
      contains: n => classes.has(n)
    },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent: async (evt) => {
      const event = { preventDefault: () => {}, currentTarget: el, target: el, ...evt };
      if (evt.type === "click" && typeof el.onclick === "function") el.onclick(event);
      for (const fn of listeners.get(evt.type) || []) await fn(event);
    },
    click: async () => el.dispatchEvent({ type: "click" }),
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: k => attrs.get(k) ?? null,
    removeAttribute: k => attrs.delete(k),
    closest: () => el,
    querySelector: () => createStubElement(),
    querySelectorAll: () => [],
    append: (...nodes) => el.children.push(...nodes),
    reset: () => {},
    focus: () => {},
    showModal: () => { el.open = true; },
    close: () => { el.open = false; }
  };
  return el;
}

function bootScriptWithSessionHandler(sessionImpl) {
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, createStubElement(id));
    return elements.get(id);
  };

  // Pre-create initial gate elements matching index.html
  getEl("securityGate").hidden = false;
  getEl("gateAdminLogin");
  getEl("gateMemberLogin");
  getEl("loginDialog");
  getEl("memberLoginDialog");

  const noop = () => {};
  const ctx = {
    window: {
      addEventListener: noop,
      scrollTo: noop,
      location: { pathname: "/", href: "http://127.0.0.1/" },
      matchMedia: () => ({ matches: false }),
      history: { scrollRestoration: "auto", replaceState: noop, pushState: noop }
    },
    location: { pathname: "/", href: "http://127.0.0.1/" },
    history: { scrollRestoration: "auto", replaceState: noop, pushState: noop },
    document: {
      hidden: false,
      body: createStubElement("body"),
      addEventListener: noop,
      getElementById: id => getEl(id),
      querySelector: sel => getEl(sel),
      querySelectorAll: () => [],
      createElement: tag => {
        const node = createStubElement(tag);
        // Mirror dynamic gate buttons inserted via innerHTML in setSecurityGate
        let htmlVal = "";
        Object.defineProperty(node, "innerHTML", {
          get: () => htmlVal,
          set: (val) => {
            htmlVal = String(val);
            if (htmlVal.includes('id="gateAdminLogin"')) elements.set("gateAdminLogin", createStubElement("gateAdminLogin"));
            else elements.delete("gateAdminLogin");
            if (htmlVal.includes('id="gateMemberLogin"')) elements.set("gateMemberLogin", createStubElement("gateMemberLogin"));
            else elements.delete("gateMemberLogin");
            if (htmlVal.includes('id="gateRetrySession"')) elements.set("gateRetrySession", createStubElement("gateRetrySession"));
            else elements.delete("gateRetrySession");
          }
        });
        return node;
      }
    },
    navigator: {},
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    console: { log: noop, info: noop, warn: noop, error: noop },
    Math, Date, JSON, Promise, Set, Map, Array, Object, Number, String, Boolean, RegExp, Error, URL, URLSearchParams, Intl, AbortController,
    setTimeout: (fn, ms, ...args) => { const t = setTimeout(fn, ms, ...args); t.unref?.(); return t; },
    clearTimeout,
    setInterval: () => 0,
    clearInterval: noop,
    requestAnimationFrame: noop,
    scrollTo: noop,
    fetch: async (url, opts) => {
      if (String(url) === "/api/session") return sessionImpl(opts);
      return { ok: true, status: 200, json: async () => ({}) };
    }
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "activity-date.js"), "utf8"), ctx, { filename: "activity-date.js" });
  vm.runInContext(fs.readFileSync(path.join(root, "script.js"), "utf8"), ctx, { filename: "script.js" });
  return { elements, getEl, ctx };
}

test("script.js boots without TDZ/ReferenceError and wires Admin & Member login handlers immediately", async () => {
  let resolveSession;
  const pendingSession = new Promise(r => { resolveSession = r; });

  const { getEl } = bootScriptWithSessionHandler(() => pendingSession);

  // Even while /api/session is still pending, both gate buttons must open their dialogs
  await getEl("gateAdminLogin").click();
  assert.equal(getEl("loginDialog").open, true, "Admin Login must open #loginDialog during pending check");
  getEl("loginDialog").close();

  await getEl("gateMemberLogin").click();
  assert.equal(getEl("memberLoginDialog").open, true, "Member Login must open #memberLoginDialog during pending check");
  getEl("memberLoginDialog").close();

  // Resolve as unauthenticated
  resolveSession({ ok: true, status: 200, json: async () => ({ authenticated: false, role: null }) });
  await new Promise(r => setTimeout(r, 20));

  assert.equal(getEl("securityGate").hidden, false);
  assert.match(getEl("securityGate").innerHTML, /Choose an account type to sign in\./);

  await getEl("gateAdminLogin").click();
  assert.equal(getEl("loginDialog").open, true, "Rebound Admin Login opens #loginDialog after session check");
  getEl("loginDialog").close();

  await getEl("gateMemberLogin").click();
  assert.equal(getEl("memberLoginDialog").open, true, "Rebound Member Login opens #memberLoginDialog after session check");
});

test("failed or expired /api/session keeps login buttons responsive and exposes retry recovery", async () => {
  let failNext = true;
  const { getEl } = bootScriptWithSessionHandler(async () => {
    if (failNext) return { ok: false, status: 503, json: async () => ({ error: "Database unavailable" }) };
    return { ok: true, status: 200, json: async () => ({ authenticated: false, role: null }) };
  });

  await new Promise(r => setTimeout(r, 25));
  assert.match(getEl("securityGate").innerHTML, /Session verification timed out or secure server is unavailable/);
  assert.ok(getEl("gateRetrySession"), "Retry Session Check button must be rendered on failure");

  await getEl("gateAdminLogin").click();
  assert.equal(getEl("loginDialog").open, true, "Admin Login works after /api/session failure");
  getEl("loginDialog").close();

  await getEl("gateMemberLogin").click();
  assert.equal(getEl("memberLoginDialog").open, true, "Member Login works after /api/session failure");
  getEl("memberLoginDialog").close();

  failNext = false;
  await getEl("gateRetrySession").click();
  await new Promise(r => setTimeout(r, 25));
  assert.match(getEl("securityGate").innerHTML, /Choose an account type to sign in\./);
});
