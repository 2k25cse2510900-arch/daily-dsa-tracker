"use strict";

const path = require("node:path");
const { generateArraysPdfs } = require("../learning-coach-arrays-pdfs");

async function main() {
  const outputBaseDir = path.join(__dirname, "..", "public", "learning-pdfs");
  const results = await generateArraysPdfs({ outputBaseDir });
  for (const r of results) {
    console.log(`[ARRAYS PDF] ${r.folder}/${r.filename} | pages=${r.pageCount} | bytes=${r.bytes}`);
  }
}

main().catch((err) => {
  console.error("Failed to generate Arrays PDFs:", err);
  process.exit(1);
});
