const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "..");

function readWorkspaceFile(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), "utf8");
}

test("firebase-client.js exposes getCurrentIdToken with authStateReady persistence wait", () => {
  const src = readWorkspaceFile("firebase-client.js");
  assert.match(src, /browserLocalPersistence/);
  assert.match(src, /getCurrentIdToken\s*\(\s*forceRefresh\s*=\s*false\s*\)/);
  assert.match(src, /await\s+auth\.authStateReady\(\)/);
  assert.match(src, /auth\.currentUser\.getIdToken\(Boolean\(forceRefresh\)\)/);
});

test("script.js refreshes expired member sessions on 401 and prevents stale session overwrite", () => {
  const src = readWorkspaceFile("script.js");
  assert.match(src, /async function refreshMemberSessionFromFirebase\(/);
  assert.match(src, /if\s*\(\s*explicitlyLoggedOut\s*\|\|/);
  assert.match(src, /_retriedAfterAuthRefresh/);
  assert.match(src, /const epochAtStart = authStateEpoch;/);
  assert.match(src, /if\s*\(\s*epochAtStart !== authStateEpoch\s*\)\s*return;/);
  assert.match(src, /window\.memberFirebaseAuth\?\.getCurrentIdToken/);
});

test("script.js preserves requested routes across login, navigation, and popstate", () => {
  const src = readWorkspaceFile("script.js");
  assert.match(src, /function parseRouteFromLocation\(\)/);
  assert.match(src, /function syncUrlForPage\(/);
  assert.match(src, /async function applyInitialRouteAfterAuth\(/);
  assert.match(src, /if\s*\(\s*userNavigatedManually\s*\)\s*return;/);
  assert.match(src, /requestedRouteBeforeLogin\s*=\s*requestedRouteBeforeLogin\s*\|\|\s*parseRouteFromLocation\(\)/);
  assert.match(src, /window\.addEventListener\("popstate"/);
  assert.match(src, /restoreDashboardRoute\(\{\s*skipUrlSync:\s*true\s*\}\)/);
});

test("script.js allows members to open peer profiles while keeping CharacterVerse button owner-only", () => {
  const src = readWorkspaceFile("script.js");
  assert.match(src, /if\s*\(\s*isAdmin\s*\|\|\s*isMember\s*\)\s*openProfileRoute\(link\.dataset\.openProfile,\s*true\)/);
  assert.match(src, /const isSelf = \(isAdmin \|\| isMember\) && Boolean\(memberProfile\?\.id\) && memberProfile\.id === memberId;/);
  assert.match(src, /if\s*\(\s*characterBtn\s*\)\s*\{\s*if\s*\(\s*isSelf\s*\)/);
});

test("server.js enforces platform-wide read-only public profiles and owner-only CharacterVerse & showcase mutations", () => {
  const src = readWorkspaceFile("server.js");
  assert.match(src, /app\.get\("\/api\/profile\/:memberId"/);
  assert.match(src, /if \(!isAdminSession\(req\) && !req\.member\?\.id\) return res\.status\(401\)/);
  assert.match(src, /email: isAdminSession\(req\) \|\| isOwner \? member\?\.email \|\| personal\?\.email \|\| null : null/);
  assert.match(src, /app\.put\("\/api\/profile\/:memberId\/showcase"[\s\S]*?if\s*\(!isOwner && !isAdminOwner\)\s*return res\.status\(403\)/);
  assert.match(src, /app\.get\(\["\/characterverse",\s*"\/characterverse\/"\],\s*requireRuntime,\s*sessionMiddleware,\s*memberOnly/);
  assert.match(src, /app\.get\("\/api\/characterverse\/me",\s*memberOnly/);
  assert.match(src, /app\.put\("\/api\/characterverse\/me\/appearance",\s*memberOnly/);
  assert.match(src, /app\.post\("\/api\/characterverse\/me\/purchases\/:kind\/:itemId",\s*memberOnly/);
});
