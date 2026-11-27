"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const publicDir = path.join(root, "public");
fs.mkdirSync(publicDir, { recursive: true });

for (const file of ["index.html", "style.css", "activity-date.js", "firebase-client.js", "learning-coach-roadmap-data.js", "learning-coach-fundamentals-data.js", "learning-coach-arrays-data.js", "learning-coach-strings-data.js", "script.js"]) {
  fs.copyFileSync(path.join(root, file), path.join(publicDir, file));
}

const fundamentalsSource = path.join(root, "DSAverse_Learning_Library", "00_Programming_Fundamentals");
const fundamentalsPublic = path.join(publicDir, "learning-resources", "fundamentals");
fs.mkdirSync(fundamentalsPublic, { recursive: true });
for (const file of ["Programming_Fundamentals_Java.pptx"]) {
  fs.copyFileSync(path.join(fundamentalsSource, file), path.join(fundamentalsPublic, file));
}

const arraysSource = path.join(root, "DSAverse_Learning_Library", "00_Arrays");
const arraysPublic = path.join(publicDir, "learning-resources", "arrays");
fs.mkdirSync(arraysPublic, { recursive: true });
for (const file of ["Arrays_Java_Learning.pptx"]) {
  fs.copyFileSync(path.join(arraysSource, file), path.join(arraysPublic, file));
}

const stringsSource = path.join(root, "DSAverse_Learning_Library", "01_Strings");
const stringsPublic = path.join(publicDir, "learning-resources", "strings");
fs.mkdirSync(stringsPublic, { recursive: true });
for (const file of ["Strings_Java_Learning.pptx"]) {
  fs.copyFileSync(path.join(stringsSource, file), path.join(stringsPublic, file));
}

const hashingSource = path.join(root, "DSAverse_Learning_Library", "01_Hashing");
const hashingPublic = path.join(publicDir, "learning-resources", "hashing");
fs.mkdirSync(hashingPublic, { recursive: true });
for (const file of ["HashMap_CPP.pdf", "HashMap_Java.pdf", "HashMap_Python.pdf"]) {
  fs.copyFileSync(path.join(hashingSource, file), path.join(hashingPublic, file));
}

const twoPointersSource = path.join(root, "DSAverse_Learning_Library", "02_Two_Pointers");
const twoPointersPublic = path.join(publicDir, "learning-resources", "two-pointers");
fs.mkdirSync(twoPointersPublic, { recursive: true });
for (const file of ["TwoPointers_CPP.pdf", "TwoPointers_Java.pdf", "TwoPointers_Python.pdf"]) {
  fs.copyFileSync(path.join(twoPointersSource, file), path.join(twoPointersPublic, file));
}

const linkedListsSource = path.join(root, "DSAverse_Learning_Library", "03_Linked_Lists");
const linkedListsPublic = path.join(publicDir, "learning-resources", "linked-lists");
fs.mkdirSync(linkedListsPublic, { recursive: true });
for (const file of ["LinkedList_CPP.pdf", "LinkedList_Java.pdf", "LinkedList_Python.pdf"]) {
  fs.copyFileSync(path.join(linkedListsSource, file), path.join(linkedListsPublic, file));
}

const binarySearchSource = path.join(root, "DSAverse_Learning_Library", "04_Binary_Search");
const binarySearchPublic = path.join(publicDir, "learning-resources", "binary-search");
fs.mkdirSync(binarySearchPublic, { recursive: true });
for (const file of ["BinarySearch_CPP.pdf", "BinarySearch_Java.pdf", "BinarySearch_Python.pdf"]) {
  fs.copyFileSync(path.join(binarySearchSource, file), path.join(binarySearchPublic, file));
}

const coversSource = path.join(root, "video-covers");
if (fs.existsSync(coversSource)) {
  const coversPublic = path.join(publicDir, "video-covers");
  fs.mkdirSync(coversPublic, { recursive: true });
  for (const file of fs.readdirSync(coversSource).filter(f => f.endsWith(".svg"))) {
    fs.copyFileSync(path.join(coversSource, file), path.join(coversPublic, file));
  }
}

const videosSource = path.join(root, "dsavideos");
const APPROVED_LEARNING_VIDEOS = [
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
];
if (fs.existsSync(videosSource)) {
  const videosPublic = path.join(publicDir, "learning-videos");
  fs.mkdirSync(videosPublic, { recursive: true });
  for (const file of APPROVED_LEARNING_VIDEOS) {
    const src = path.join(videosSource, file);
    if (!fs.existsSync(src)) continue;
    const dest = path.join(videosPublic, file);
    const srcStat = fs.statSync(src);
    const needsCopy = !fs.existsSync(dest) || fs.statSync(dest).size !== srcStat.size;
    if (needsCopy) {
      fs.copyFileSync(src, dest);
    }
  }
}

const characterVerseDist = path.join(root, "characterverse", "dist");
if (!fs.existsSync(characterVerseDist)) throw new Error("CharacterVerse build output is missing.");
const publicCharacterVerse = path.join(publicDir, "characterverse");
fs.rmSync(publicCharacterVerse, { recursive: true, force: true });
fs.cpSync(characterVerseDist, publicCharacterVerse, { recursive: true });

const characterVerseEmbedDist = path.join(root, "characterverse", "dist-embed");
if (!fs.existsSync(characterVerseEmbedDist)) throw new Error("CharacterVerse embedded build output is missing.");
const publicCharacterVerseEmbed = path.join(publicDir, "characterverse-embed");
fs.rmSync(publicCharacterVerseEmbed, { recursive: true, force: true });
fs.cpSync(characterVerseEmbedDist, publicCharacterVerseEmbed, { recursive: true });

const threeSource = path.join(root, "characterverse", "node_modules", "three", "build", "three.module.min.js");
if (fs.existsSync(threeSource)) {
  const vendorDir = path.join(publicDir, "vendor");
  fs.mkdirSync(vendorDir, { recursive: true });
  fs.copyFileSync(threeSource, path.join(vendorDir, "three.module.min.js"));
}
