"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const APPROVED_LEARNING_VIDEOS = Object.freeze([
  "basic_sorting.mp4",
  "binary-search.mp4",
  "graph_treversal.mp4",
  "hashmap_exp.mp4",
  "heap_priority_queue.mp4",
  "linked-lists-explained.mp4",
  "merge_sort.mp4",
  "queue-explained.mp4",
  "quick_sort.mp4",
  "stack-explained.mp4",
  "trees-explained.mp4",
  "tree_traversal.mp4"
]);

function hashFile(filePath, fsImpl = fs) {
  return crypto.createHash("sha256").update(fsImpl.readFileSync(filePath)).digest("hex");
}

function filesAreIdentical(srcPath, destPath, fsImpl = fs) {
  if (!fsImpl.existsSync(destPath)) return false;
  const srcStat = fsImpl.statSync(srcPath);
  const destStat = fsImpl.statSync(destPath);
  if (srcStat.size !== destStat.size) return false;
  // Avoid hashing huge video files when byte sizes match unless needed; hash everything <= 16 MB for exactness.
  if (srcStat.size > 16 * 1024 * 1024) return true;
  return hashFile(srcPath, fsImpl) === hashFile(destPath, fsImpl);
}

function copyFileIfChanged(srcPath, destPath, fsImpl = fs) {
  if (!fsImpl.existsSync(srcPath)) {
    throw new Error(`Missing source asset: "${srcPath}" (destination "${destPath}" was left untouched).`);
  }
  if (filesAreIdentical(srcPath, destPath, fsImpl)) {
    return false;
  }
  fsImpl.mkdirSync(path.dirname(destPath), { recursive: true });
  try {
    fsImpl.copyFileSync(srcPath, destPath);
    return true;
  } catch (err) {
    const code = err && err.code ? err.code : "COPY_ERROR";
    const wrapped = new Error(
      `Failed to synchronize asset "${srcPath}" -> "${destPath}" (${code}): ${err.message}`
    );
    wrapped.code = code;
    wrapped.sourcePath = srcPath;
    wrapped.destPath = destPath;
    wrapped.cause = err;
    throw wrapped;
  }
}

function syncDirectoryNonDestructive(srcDir, destDir, { fsImpl = fs, filter = null, pruneStaleHashedAssets = false } = {}) {
  if (!fsImpl.existsSync(srcDir)) {
    throw new Error(`Missing source directory: "${srcDir}" (destination "${destDir}" was left untouched).`);
  }
  fsImpl.mkdirSync(destDir, { recursive: true });
  const copied = [];
  const skipped = [];

  const entries = fsImpl.readdirSync(srcDir, { withFileTypes: true });
  const srcNames = new Set();

  for (const entry of entries) {
    const srcEntry = path.join(srcDir, entry.name);
    const destEntry = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      const sub = syncDirectoryNonDestructive(srcEntry, destEntry, {
        fsImpl,
        filter,
        pruneStaleHashedAssets: pruneStaleHashedAssets && entry.name === "assets"
      });
      copied.push(...sub.copied);
      skipped.push(...sub.skipped);
    } else if (entry.isFile()) {
      if (filter && !filter(entry.name)) continue;
      srcNames.add(entry.name);
      if (copyFileIfChanged(srcEntry, destEntry, fsImpl)) {
        copied.push(destEntry);
      } else {
        skipped.push(destEntry);
      }
    }
  }

  // Only prune stale hashed Vite bundle files inside `assets/`, never models/ or static files.
  if (pruneStaleHashedAssets && fsImpl.existsSync(destDir)) {
    for (const existing of fsImpl.readdirSync(destDir, { withFileTypes: true })) {
      if (existing.isFile() && !srcNames.has(existing.name)) {
        const stalePath = path.join(destDir, existing.name);
        try {
          fsImpl.unlinkSync(stalePath);
        } catch (err) {
          const code = err && err.code ? err.code : "UNLINK_ERROR";
          const wrapped = new Error(
            `Failed to remove stale bundle asset "${stalePath}" (${code}): ${err.message}`
          );
          wrapped.code = code;
          wrapped.destPath = stalePath;
          wrapped.cause = err;
          throw wrapped;
        }
      }
    }
  }

  return { copied, skipped };
}

function syncFileList(srcDir, destDir, files, fsImpl = fs) {
  fsImpl.mkdirSync(destDir, { recursive: true });
  const copied = [];
  const skipped = [];
  for (const file of files) {
    const src = path.join(srcDir, file);
    const dest = path.join(destDir, file);
    if (copyFileIfChanged(src, dest, fsImpl)) copied.push(dest);
    else skipped.push(dest);
  }
  return { copied, skipped };
}

function prepareVercelAssets({
  root = path.resolve(__dirname, ".."),
  fsImpl = fs
} = {}) {
  const publicDir = path.join(root, "public");
  fsImpl.mkdirSync(publicDir, { recursive: true });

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
  syncFileList(root, publicDir, rootFiles, fsImpl);
  const faviconSrc = path.join(root, "favicon.ico");
  if (fsImpl.existsSync(faviconSrc)) {
    copyFileIfChanged(faviconSrc, path.join(publicDir, "favicon.ico"), fsImpl);
  }

  const learningResources = [
    { src: ["DSAverse_Learning_Library", "00_Programming_Fundamentals"], dest: "fundamentals", files: ["Programming_Fundamentals_Java.pptx"] },
    { src: ["DSAverse_Learning_Library", "00_Arrays"], dest: "arrays", files: ["Arrays_Java_Learning.pptx"] },
    { src: ["DSAverse_Learning_Library", "01_Strings"], dest: "strings", files: ["Strings_Java_Learning.pptx"] },
    { src: ["DSAverse_Learning_Library", "01_Hashing"], dest: "hashing", files: ["HashMap_CPP.pdf", "HashMap_Java.pdf", "HashMap_Python.pdf"] },
    { src: ["DSAverse_Learning_Library", "02_Two_Pointers"], dest: "two-pointers", files: ["TwoPointers_CPP.pdf", "TwoPointers_Java.pdf", "TwoPointers_Python.pdf"] },
    { src: ["DSAverse_Learning_Library", "03_Linked_Lists"], dest: "linked-lists", files: ["LinkedList_CPP.pdf", "LinkedList_Java.pdf", "LinkedList_Python.pdf"] },
    { src: ["DSAverse_Learning_Library", "04_Binary_Search"], dest: "binary-search", files: ["BinarySearch_CPP.pdf", "BinarySearch_Java.pdf", "BinarySearch_Python.pdf"] }
  ];
  for (const item of learningResources) {
    syncFileList(
      path.join(root, ...item.src),
      path.join(publicDir, "learning-resources", item.dest),
      item.files,
      fsImpl
    );
  }

  const coversSource = path.join(root, "video-covers");
  if (fsImpl.existsSync(coversSource)) {
    syncDirectoryNonDestructive(coversSource, path.join(publicDir, "video-covers"), {
      fsImpl,
      filter: (name) => name.endsWith(".svg")
    });
  }

  const videosSource = path.join(root, "dsavideos");
  if (fsImpl.existsSync(videosSource)) {
    const videosPublic = path.join(publicDir, "learning-videos");
    fsImpl.mkdirSync(videosPublic, { recursive: true });
    for (const file of APPROVED_LEARNING_VIDEOS) {
      const src = path.join(videosSource, file);
      if (!fsImpl.existsSync(src)) continue;
      copyFileIfChanged(src, path.join(videosPublic, file), fsImpl);
    }
  }

  const characterVerseDist = path.join(root, "characterverse", "dist");
  if (!fsImpl.existsSync(characterVerseDist)) {
    throw new Error("CharacterVerse build output is missing.");
  }
  syncDirectoryNonDestructive(characterVerseDist, path.join(publicDir, "characterverse"), {
    fsImpl,
    pruneStaleHashedAssets: true
  });

  const characterVerseEmbedDist = path.join(root, "characterverse", "dist-embed");
  if (!fsImpl.existsSync(characterVerseEmbedDist)) {
    throw new Error("CharacterVerse embedded build output is missing.");
  }
  syncDirectoryNonDestructive(characterVerseEmbedDist, path.join(publicDir, "characterverse-embed"), {
    fsImpl
  });

  const threeSource = path.join(root, "characterverse", "node_modules", "three", "build", "three.module.min.js");
  if (fsImpl.existsSync(threeSource)) {
    copyFileIfChanged(threeSource, path.join(publicDir, "vendor", "three.module.min.js"), fsImpl);
  }

  const gamesSource = path.join(root, "games");
  if (fsImpl.existsSync(gamesSource)) {
    syncDirectoryNonDestructive(gamesSource, path.join(publicDir, "games"), { fsImpl });
  }
}

if (require.main === module) {
  try {
    prepareVercelAssets();
  } catch (err) {
    console.error(`[prepare-vercel-assets] ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  APPROVED_LEARNING_VIDEOS,
  filesAreIdentical,
  copyFileIfChanged,
  syncDirectoryNonDestructive,
  syncFileList,
  prepareVercelAssets
};
