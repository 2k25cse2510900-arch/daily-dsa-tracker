"use strict";

const path = require("node:path");
const { generateAllTheoryPdfs } = require("../learning-coach-theory-pdfs");

async function main() {
  const outputBaseDir = path.join(__dirname, "..", "public", "learning-pdfs");
  const results = await generateAllTheoryPdfs({ outputBaseDir });
  for (const r of results) {
    console.log(`[THEORY PDF] ${r.folder}/${r.filename} | pages=${r.pageCount} | bytes=${r.bytes}`);
  }
  console.log(`Generated ${results.length} theory PDFs successfully.`);
}

main().catch((err) => {
  console.error("Failed to generate theory PDFs:", err);
  process.exit(1);
});
