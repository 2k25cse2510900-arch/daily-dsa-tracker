const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "..");

function readCvFile(relPath) {
  return fs.readFileSync(path.join(rootDir, "characterverse", "src", relPath), "utf8");
}

test("CharacterVerse V2 TopNav removes excessive tabs and keeps compact branding, coins, and Back to Profile", () => {
  const topNav = readCvFile("components/navigation/TopNav.jsx");
  assert.match(topNav, /CharacterVerse · 3D Customization Studio/);
  assert.match(topNav, /validateReturnPath/);
  assert.match(topNav, /aria-label="Go back"/);
  assert.doesNotMatch(topNav, /navigationTabs\.map/);
});

test("CharacterVerse V2 AppLayout renders 3-column Studio with LeftStudioPanel, CharacterViewer, and RightDetailsPanel", () => {
  const layout = readCvFile("components/AppLayout.jsx");
  assert.match(layout, /<LeftStudioPanel/);
  assert.match(layout, /<CharacterViewer/);
  assert.match(layout, /<RightDetailsPanel/);
  assert.match(layout, /#0D0C0B/);
  assert.match(layout, /#171410/);
});

test("LeftStudioPanel implements expandable CHARACTER, APPEARANCE, VEHICLES, INVENTORY, STORE accordions", () => {
  const left = readCvFile("components/panels/LeftStudioPanel.jsx");
  for (const cat of ["CHARACTER", "APPEARANCE", "VEHICLES", "INVENTORY", "STORE"]) {
    assert.match(left, new RegExp(cat));
  }
  assert.match(left, /OWNED_FILTERS|OWNERSHIP_FILTERS/);
  assert.match(left, /RARITY_FILTERS/);
  assert.match(left, /GLB base meshes preserve original sculpted hair/);
});

test("RightDetailsPanel renders contextual details and requires explicit confirmation before coin purchase", () => {
  const right = readCvFile("components/panels/RightDetailsPanel.jsx");
  assert.match(right, /confirmAndPurchase/);
  assert.match(right, /Confirm spending/);
  assert.match(right, /Equip Character/);
  assert.match(right, /Set Active Ride/);
  assert.match(right, /Equip Cosmetic/);
  assert.match(right, /Equip Outfit/);
});
