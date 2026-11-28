"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("Vercel public assets match the editable root dashboard files", () => {
  for (const file of ["index.html", "style.css", "activity-date.js", "firebase-client.js", "learning-coach-roadmap-data.js", "script.js"]) {
    assert.equal(
      fs.readFileSync(path.join(root, "public", file), "utf8"),
      fs.readFileSync(path.join(root, file), "utf8"),
      `${file} must be synced into public before deployment`
    );
  }
});

test("browser loads the shared activity date helper before dashboard logic", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.indexOf('src="/activity-date.js"') < html.indexOf('src="/script.js"'));
});

test("browser loads shared helpers before dashboard logic", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.indexOf('src="/activity-date.js"') < html.indexOf('src="/script.js"'));
  assert.ok(html.indexOf('<script src="/firebase-client.js"></script>') < html.indexOf('<script src="/script.js"></script>'));
  const serverSource = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(serverSource, /app\.get\("\/firebase-client\.js",\s*\(req,\s*res\)\s*=>\s*res\.sendFile\(path\.join\(__dirname,\s*"firebase-client\.js"\)\)\)/);
});

test("dashboard assets remain root-absolute on refreshable profile routes", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /<link rel="stylesheet" href="\/style\.css">/);
  assert.match(html, /<script src="\/activity-date\.js"><\/script>/);
  assert.match(html, /<script src="\/firebase-client\.js"><\/script>/);
  assert.match(html, /<script src="\/script\.js"><\/script>/);
});

test("weekly tracking details use a native disclosure and explain unavailable activity", () => {
  const script = fs.readFileSync(path.join(root, "script.js"), "utf8");
  assert.match(script, /<details class="tracking-details"><summary>View tracking details<\/summary>/);
  assert.match(script, /This is not a confirmed Not Submitted result/);
  assert.match(script, /Tracker update failures:/);
});

test("CharacterVerse production routes serve synchronized public assets", () => {
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  const standaloneHtml = fs.readFileSync(path.join(root, "public", "characterverse", "index.html"), "utf8");
  const embedBundle = path.join(root, "public", "characterverse-embed", "characterverse-embed.js");

  assert.match(server, /const characterVersePublicDir = path\.join\(__dirname, "public", "characterverse"\)/);
  assert.match(server, /const characterVerseEmbedPublicDir = path\.join\(__dirname, "public", "characterverse-embed"\)/);
  assert.match(server, /app\.use\("\/characterverse", express\.static\(characterVersePublicDir/);
  assert.match(server, /app\.use\("\/characterverse-embed", express\.static\(characterVerseEmbedPublicDir/);
  assert.match(standaloneHtml, /src="\/characterverse\/assets\//);
  assert.match(standaloneHtml, /href="\/characterverse\/assets\//);
  assert.ok(fs.existsSync(embedBundle), "profile embed bundle must be deployed with public assets");
});


const os = require("node:os");
const {
  copyFileIfChanged,
  syncDirectoryNonDestructive,
  prepareVercelAssets
} = require("../scripts/prepare-vercel-assets");

test("syncDirectoryNonDestructive preserves existing models, skips unchanged files, and updates changed files", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dsaverse-sync-"));
  try {
    const srcDir = path.join(tmpRoot, "dist");
    const destDir = path.join(tmpRoot, "public", "characterverse");
    fs.mkdirSync(path.join(srcDir, "models"), { recursive: true });
    fs.mkdirSync(path.join(srcDir, "assets"), { recursive: true });
    fs.mkdirSync(path.join(destDir, "models"), { recursive: true });
    fs.mkdirSync(path.join(destDir, "assets"), { recursive: true });

    fs.writeFileSync(path.join(srcDir, "index.html"), "<html>v2</html>");
    fs.writeFileSync(path.join(destDir, "index.html"), "<html>v1</html>");

    fs.writeFileSync(path.join(srcDir, "models", "Knight.glb"), "GLB_SAME_BYTES");
    fs.writeFileSync(path.join(destDir, "models", "Knight.glb"), "GLB_SAME_BYTES");

    fs.writeFileSync(path.join(srcDir, "assets", "index-NEW.js"), "console.log('new')");
    fs.writeFileSync(path.join(destDir, "assets", "index-OLD.js"), "console.log('old')");

    const copiedPaths = [];
    const trackingFs = {
      ...fs,
      copyFileSync(s, d) {
        copiedPaths.push(d);
        return fs.copyFileSync(s, d);
      },
      rmSync() {
        throw new Error("rmSync must not be called during non-destructive sync");
      }
    };

    const result = syncDirectoryNonDestructive(srcDir, destDir, {
      fsImpl: trackingFs,
      pruneStaleHashedAssets: true
    });

    assert.equal(fs.readFileSync(path.join(destDir, "index.html"), "utf8"), "<html>v2</html>");
    assert.equal(fs.readFileSync(path.join(destDir, "assets", "index-NEW.js"), "utf8"), "console.log('new')");
    assert.equal(fs.existsSync(path.join(destDir, "assets", "index-OLD.js")), false);
    assert.equal(copiedPaths.includes(path.join(destDir, "models", "Knight.glb")), false, "Unchanged .glb must not be rewritten");
    assert.equal(result.skipped.includes(path.join(destDir, "models", "Knight.glb")), true);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("copyFileIfChanged preserves destination on missing source and surfaces clear EPERM error without silent success", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dsaverse-eperm-"));
  try {
    const src = path.join(tmpRoot, "src.bin");
    const dest = path.join(tmpRoot, "dest.bin");
    fs.writeFileSync(dest, "ORIGINAL_DEST");

    assert.throws(
      () => copyFileIfChanged(src, dest, fs),
      /Missing source asset/
    );
    assert.equal(fs.readFileSync(dest, "utf8"), "ORIGINAL_DEST");

    fs.writeFileSync(src, "UPDATED_SRC");
    const epermFs = {
      ...fs,
      copyFileSync() {
        const err = new Error("EPERM: operation not permitted, copyfile");
        err.code = "EPERM";
        throw err;
      }
    };
    assert.throws(
      () => copyFileIfChanged(src, dest, epermFs),
      /Failed to synchronize asset .* \(EPERM\)/
    );
    assert.equal(fs.readFileSync(dest, "utf8"), "ORIGINAL_DEST");
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("prepareVercelAssets syncs a complete temp project structure without deleting directories", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dsaverse-fullsync-"));
  try {
    const rootFiles = [
      "index.html",
      "style.css",
      "activity-date.js",
      "firebase-client.js",
      "learning-coach-roadmap-data.js",
      "learning-coach-fundamentals-data.js",
      "learning-coach-arrays-data.js",
      "learning-coach-strings-data.js",
      "learning-coach-practice-specs.js",
      "script.js"
    ];
    for (const f of rootFiles) fs.writeFileSync(path.join(tmpRoot, f), `// ${f}`);

    const libDirs = [
      ["00_Programming_Fundamentals", ["Programming_Fundamentals_Java.pptx"]],
      ["00_Arrays", ["Arrays_Java_Learning.pptx"]],
      ["01_Strings", ["Strings_Java_Learning.pptx"]],
      ["01_Hashing", ["HashMap_CPP.pdf", "HashMap_Java.pdf", "HashMap_Python.pdf"]],
      ["02_Two_Pointers", ["TwoPointers_CPP.pdf", "TwoPointers_Java.pdf", "TwoPointers_Python.pdf"]],
      ["03_Linked_Lists", ["LinkedList_CPP.pdf", "LinkedList_Java.pdf", "LinkedList_Python.pdf"]],
      ["04_Binary_Search", ["BinarySearch_CPP.pdf", "BinarySearch_Java.pdf", "BinarySearch_Python.pdf"]]
    ];
    for (const [dir, files] of libDirs) {
      const full = path.join(tmpRoot, "DSAverse_Learning_Library", dir);
      fs.mkdirSync(full, { recursive: true });
      for (const f of files) fs.writeFileSync(path.join(full, f), `data-${f}`);
    }

    fs.mkdirSync(path.join(tmpRoot, "characterverse", "dist", "models"), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, "characterverse", "dist-embed"), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, "characterverse", "dist", "index.html"), "<html>cv</html>");
    fs.writeFileSync(path.join(tmpRoot, "characterverse", "dist", "models", "Rogue.glb"), "ROGUE_GLB");
    fs.writeFileSync(path.join(tmpRoot, "characterverse", "dist-embed", "characterverse-embed.js"), "// embed");

    const noRmFs = {
      ...fs,
      rmSync() {
        throw new Error("prepareVercelAssets must not call rmSync");
      }
    };

    prepareVercelAssets({ root: tmpRoot, fsImpl: noRmFs });

    assert.equal(fs.readFileSync(path.join(tmpRoot, "public", "index.html"), "utf8"), "// index.html");
    assert.equal(fs.readFileSync(path.join(tmpRoot, "public", "characterverse", "models", "Rogue.glb"), "utf8"), "ROGUE_GLB");
    assert.equal(fs.readFileSync(path.join(tmpRoot, "public", "characterverse-embed", "characterverse-embed.js"), "utf8"), "// embed");
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
