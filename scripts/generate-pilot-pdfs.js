"use strict";

const path = require("node:path");
const { generateAllPilotPdfs } = require("../learning-coach-pilot-pdfs");

async function main() {
  const outputDir = path.join(__dirname, "..", "public", "learning-pdfs");
  const results = await generateAllPilotPdfs({ outputDir });
  for (const r of results) {
    console.log(`[PDF GENERATED] ${r.filename} | pages=${r.pageCount} | bytes=${r.bytes} | path=${r.outputPath}`);
  }
}

main().catch((err) => {
  console.error("Failed to generate pilot PDFs:", err);
  process.exit(1);
});
