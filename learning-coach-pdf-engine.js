"use strict";

const fs = require("node:fs");
const path = require("node:path");
const PDFDocument = require("pdfkit");

const PAGE = Object.freeze({
  size: "A4",
  width: 595.28,
  height: 841.89,
  marginLeft: 48,
  marginRight: 48,
  marginTop: 62,
  marginBottom: 56,
  get contentWidth() {
    return this.width - this.marginLeft - this.marginRight;
  },
  get contentBottom() {
    return this.height - this.marginBottom;
  }
});

const PALETTE = Object.freeze({
  ink: "#1E1B2E",
  muted: "#5B5675",
  violet: "#4C1D95",
  violetMid: "#6D28D9",
  violetSoft: "#F5F3FF",
  violetBorder: "#DDD6FE",
  gold: "#B45309",
  goldAccent: "#D97706",
  goldSoft: "#FFFBEB",
  codeBg: "#F6F5FA",
  codeBorder: "#DDD6FE",
  rule: "#E5E7EB",
  white: "#FFFFFF"
});

/**
 * Normalizes Unicode characters unsupported by standard PDF Type1 WinAnsi fonts
 * so generated PDFs never display garbled glyphs or missing boxes.
 */
function sanitizePdfText(input) {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, "    ")
    .replace(/→|⇒/g, "->")
    .replace(/←|⇐/g, "<-")
    .replace(/↔/g, "<->")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≠/g, "!=")
    .replace(/×/g, "x")
    .replace(/—|–/g, "-")
    .replace(/•/g, "*")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, "");
}

function wrapCodeLines(code, maxChars = 84) {
  const clean = sanitizePdfText(code).trimEnd();
  if (!clean) return [];
  const rawLines = clean.split("\n");
  const out = [];
  for (const line of rawLines) {
    if (line.length <= maxChars) {
      out.push(line);
      continue;
    }
    const indentMatch = line.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1] : "";
    let remaining = line;
    while (remaining.length > maxChars) {
      let cut = remaining.lastIndexOf(" ", maxChars);
      if (cut <= indent.length + 8) cut = maxChars;
      out.push(remaining.slice(0, cut));
      remaining = indent + "  " + remaining.slice(cut).trimStart();
    }
    if (remaining.trim().length > 0) out.push(remaining);
  }
  return out;
}

function ensureSpace(doc, neededHeight) {
  if (doc.y + neededHeight > PAGE.contentBottom) {
    doc.addPage();
    doc.y = PAGE.marginTop;
    return true;
  }
  return false;
}

function renderCoverPage(doc, meta) {
  // Top violet & gold accent bands
  doc.rect(0, 0, PAGE.width, 14).fill(PALETTE.violet);
  doc.rect(0, 14, PAGE.width, 4).fill(PALETTE.goldAccent);

  // Brand pill
  doc.y = 76;
  doc.save();
  doc.roundedRect(PAGE.marginLeft, doc.y, 175, 24, 4).fill(PALETTE.violetSoft);
  doc.font("Helvetica-Bold").fontSize(9.5).fillColor(PALETTE.violet)
    .text("DSAVERSE LEARNING COACH", PAGE.marginLeft + 10, doc.y + 7, { width: 155 });
  doc.restore();

  doc.y += 44;
  doc.font("Helvetica-Bold").fontSize(26).fillColor(PALETTE.ink)
    .text(sanitizePdfText(meta.title), PAGE.marginLeft, doc.y, {
      width: PAGE.contentWidth,
      lineGap: 4
    });

  doc.y += 10;
  doc.font("Helvetica").fontSize(12.5).fillColor(PALETTE.muted)
    .text(sanitizePdfText(meta.subtitle), PAGE.marginLeft, doc.y, {
      width: PAGE.contentWidth,
      lineGap: 4
    });

  // Gold divider
  doc.y += 18;
  doc.rect(PAGE.marginLeft, doc.y, 90, 3).fill(PALETTE.goldAccent);
  doc.y += 28;

  // Metadata summary card
  const cardTop = doc.y;
  const rows = [
    ["Track", sanitizePdfText(meta.category || "DSA Core")],
    ["Primary Language", "Java (Standard Edition)"],
    ["Progression", sanitizePdfText(meta.level || "Beginner -> Intermediate -> Interview")],
    ["Learning Units", sanitizePdfText(meta.topicSummary || "Structured Study Guide")],
    ["Document Edition", sanitizePdfText(meta.version || "Pilot v1.0 - Deterministic Study Guide")]
  ];
  const cardHeight = rows.length * 26 + 24;
  doc.roundedRect(PAGE.marginLeft, cardTop, PAGE.contentWidth, cardHeight, 6)
    .fillAndStroke(PALETTE.violetSoft, PALETTE.violetBorder);

  let ry = cardTop + 14;
  for (const [label, val] of rows) {
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(PALETTE.violet)
      .text(label, PAGE.marginLeft + 16, ry, { width: 130 });
    doc.font("Helvetica").fontSize(9.5).fillColor(PALETTE.ink)
      .text(val, PAGE.marginLeft + 150, ry, { width: PAGE.contentWidth - 166 });
    ry += 26;
  }

  doc.y = cardTop + cardHeight + 28;

  // What you will master box
  if (Array.isArray(meta.highlights) && meta.highlights.length > 0) {
    doc.font("Helvetica-Bold").fontSize(11).fillColor(PALETTE.violet)
      .text("What This Study Guide Covers", PAGE.marginLeft, doc.y);
    doc.y += 10;
    for (const item of meta.highlights) {
      const clean = sanitizePdfText(item);
      const h = doc.heightOfString(clean, { width: PAGE.contentWidth - 20 });
      doc.circle(PAGE.marginLeft + 6, doc.y + 5, 2.2).fill(PALETTE.goldAccent);
      doc.font("Helvetica").fontSize(10).fillColor(PALETTE.ink)
        .text(clean, PAGE.marginLeft + 16, doc.y, { width: PAGE.contentWidth - 20, lineGap: 2 });
      doc.y += Math.max(h, 13) + 5;
    }
  }

  // Cover footer
  const prevCoverBottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  doc.font("Helvetica").fontSize(8.5).fillColor(PALETTE.muted)
    .text(
      "DSAverse Educational Ecosystem  |  Self-Contained Study & Revision Guide",
      PAGE.marginLeft,
      PAGE.height - 46,
      { width: PAGE.contentWidth, align: "center", lineBreak: false }
    );
  doc.page.margins.bottom = prevCoverBottom;

  doc.addPage();
  doc.y = PAGE.marginTop;
}

function renderSectionHeader(doc, sectionNumber, title) {
  ensureSpace(doc, 72);
  doc.y += 8;
  const numLabel = String(sectionNumber).padStart(2, "0");
  const top = doc.y;

  doc.roundedRect(PAGE.marginLeft, top, 28, 19, 3).fill(PALETTE.violet);
  doc.font("Helvetica-Bold").fontSize(9.5).fillColor(PALETTE.white)
    .text(numLabel, PAGE.marginLeft, top + 5, { width: 28, align: "center" });

  doc.font("Helvetica-Bold").fontSize(14.5).fillColor(PALETTE.violet)
    .text(sanitizePdfText(title), PAGE.marginLeft + 36, top + 2, {
      width: PAGE.contentWidth - 36
    });

  doc.y = Math.max(doc.y, top + 22) + 4;
  doc.rect(PAGE.marginLeft, doc.y, PAGE.contentWidth, 1).fill(PALETTE.violetBorder);
  doc.y += 10;
}

function renderSubheading(doc, text) {
  ensureSpace(doc, 46);
  doc.y += 4;
  doc.font("Helvetica-Bold").fontSize(11).fillColor(PALETTE.ink)
    .text(sanitizePdfText(text), PAGE.marginLeft, doc.y, { width: PAGE.contentWidth });
  doc.y += 4;
}

function renderParagraph(doc, text) {
  const clean = sanitizePdfText(text);
  if (!clean) return;
  doc.font("Helvetica").fontSize(10).fillColor(PALETTE.ink);
  const h = doc.heightOfString(clean, { width: PAGE.contentWidth, lineGap: 3 });
  ensureSpace(doc, Math.min(h + 8, 90));
  doc.font("Helvetica").fontSize(10).fillColor(PALETTE.ink)
    .text(clean, PAGE.marginLeft, doc.y, { width: PAGE.contentWidth, lineGap: 3 });
  doc.y += 6;
}

function renderBulletList(doc, items) {
  for (const item of items || []) {
    const clean = sanitizePdfText(item);
    if (!clean) continue;
    doc.font("Helvetica").fontSize(9.8);
    const h = doc.heightOfString(clean, { width: PAGE.contentWidth - 18, lineGap: 2.5 });
    ensureSpace(doc, h + 8);
    const y = doc.y;
    doc.circle(PAGE.marginLeft + 5, y + 5, 2).fill(PALETTE.violetMid);
    doc.font("Helvetica").fontSize(9.8).fillColor(PALETTE.ink)
      .text(clean, PAGE.marginLeft + 16, y, { width: PAGE.contentWidth - 18, lineGap: 2.5 });
    doc.y += 4;
  }
  doc.y += 4;
}

function renderCallout(doc, { title, body = "", items = [], tone = "info" }) {
  const isWarn = tone === "warning";
  const bg = isWarn ? PALETTE.goldSoft : PALETTE.violetSoft;
  const accent = isWarn ? PALETTE.goldAccent : PALETTE.violet;
  const border = isWarn ? "#FDE68A" : PALETTE.violetBorder;

  const innerWidth = PAGE.contentWidth - 26;
  const cleanTitle = sanitizePdfText(title);
  const cleanBody = sanitizePdfText(body);
  const cleanItems = (items || []).map(sanitizePdfText).filter(Boolean);

  let totalH = 18;
  if (cleanTitle) {
    doc.font("Helvetica-Bold").fontSize(10);
    totalH += doc.heightOfString(cleanTitle, { width: innerWidth }) + 4;
  }
  if (cleanBody) {
    doc.font("Helvetica").fontSize(9.5);
    totalH += doc.heightOfString(cleanBody, { width: innerWidth, lineGap: 2.5 }) + 4;
  }
  for (const it of cleanItems) {
    doc.font("Helvetica").fontSize(9.5);
    totalH += doc.heightOfString("* " + it, { width: innerWidth - 6, lineGap: 2 }) + 3;
  }

  ensureSpace(doc, Math.min(totalH + 8, PAGE.contentBottom - PAGE.marginTop));
  const boxTop = doc.y;
  doc.roundedRect(PAGE.marginLeft, boxTop, PAGE.contentWidth, totalH, 4)
    .fillAndStroke(bg, border);
  doc.rect(PAGE.marginLeft, boxTop, 3.5, totalH).fill(accent);

  let cy = boxTop + 9;
  if (cleanTitle) {
    doc.font("Helvetica-Bold").fontSize(10).fillColor(isWarn ? PALETTE.gold : PALETTE.violet)
      .text(cleanTitle, PAGE.marginLeft + 14, cy, { width: innerWidth });
    cy = doc.y + 4;
  }
  if (cleanBody) {
    doc.font("Helvetica").fontSize(9.5).fillColor(PALETTE.ink)
      .text(cleanBody, PAGE.marginLeft + 14, cy, { width: innerWidth, lineGap: 2.5 });
    cy = doc.y + 4;
  }
  for (const it of cleanItems) {
    doc.font("Helvetica").fontSize(9.5).fillColor(PALETTE.ink)
      .text("* " + it, PAGE.marginLeft + 18, cy, { width: innerWidth - 6, lineGap: 2 });
    cy = doc.y + 3;
  }
  doc.y = boxTop + totalH + 10;
}

function renderTable(doc, headers, rows, colRatios = null) {
  if (!Array.isArray(headers) || !headers.length) return;
  const colCount = headers.length;
  const ratios = Array.isArray(colRatios) && colRatios.length === colCount
    ? colRatios
    : Array(colCount).fill(1 / colCount);
  const colWidths = ratios.map((r) => r * PAGE.contentWidth);

  const drawRow = (cells, isHeader, rowIndex) => {
    const cleanCells = cells.map((c) => sanitizePdfText(c));
    doc.font(isHeader ? "Helvetica-Bold" : "Helvetica").fontSize(9);
    const heights = cleanCells.map((cell, idx) =>
      doc.heightOfString(cell, { width: colWidths[idx] - 12, lineGap: 2 })
    );
    const rowH = Math.max(20, Math.max(...heights) + 10);

    if (doc.y + rowH > PAGE.contentBottom) {
      doc.addPage();
      doc.y = PAGE.marginTop;
      if (!isHeader) drawRow(headers, true, -1);
    }

    const rowTop = doc.y;
    const fill = isHeader
      ? PALETTE.violetSoft
      : rowIndex % 2 === 1
        ? "#FAFAFC"
        : PALETTE.white;

    doc.rect(PAGE.marginLeft, rowTop, PAGE.contentWidth, rowH)
      .fillAndStroke(fill, PALETTE.violetBorder);

    let x = PAGE.marginLeft;
    for (let i = 0; i < colCount; i++) {
      if (i > 0) {
        doc.moveTo(x, rowTop).lineTo(x, rowTop + rowH).strokeColor(PALETTE.violetBorder).lineWidth(0.5).stroke();
      }
      doc.font(isHeader ? "Helvetica-Bold" : "Helvetica")
        .fontSize(9)
        .fillColor(isHeader ? PALETTE.violet : PALETTE.ink)
        .text(cleanCells[i], x + 6, rowTop + 5, { width: colWidths[i] - 12, lineGap: 2 });
      x += colWidths[i];
    }
    doc.y = rowTop + rowH;
  };

  ensureSpace(doc, 48);
  drawRow(headers, true, -1);
  (rows || []).forEach((row, idx) => drawRow(row, false, idx));
  doc.y += 10;
}

function renderCodeBlock(doc, title, code) {
  const lines = wrapCodeLines(code, 84);
  if (!lines.length) return;

  const lineH = 11.5;
  const headerH = title ? 20 : 6;
  const totalH = headerH + lines.length * lineH + 12;

  // Keep short/medium code blocks together on one page
  if (totalH <= PAGE.contentBottom - PAGE.marginTop) {
    ensureSpace(doc, totalH + 6);
  } else {
    ensureSpace(doc, 60);
  }

  let startIdx = 0;
  while (startIdx < lines.length) {
    const availH = PAGE.contentBottom - doc.y - 12;
    const headerNeeded = startIdx === 0 && title ? 20 : 6;
    const maxLinesHere = Math.max(1, Math.floor((availH - headerNeeded - 8) / lineH));
    if (maxLinesHere < 3 && startIdx > 0) {
      doc.addPage();
      doc.y = PAGE.marginTop;
      continue;
    }

    const chunk = lines.slice(startIdx, startIdx + maxLinesHere);
    const boxTop = doc.y;
    const boxH = headerNeeded + chunk.length * lineH + 10;

    doc.roundedRect(PAGE.marginLeft, boxTop, PAGE.contentWidth, boxH, 4)
      .fillAndStroke(PALETTE.codeBg, PALETTE.codeBorder);
    doc.rect(PAGE.marginLeft, boxTop, 3, boxH).fill(PALETTE.violetMid);

    let cy = boxTop + 6;
    if (startIdx === 0 && title) {
      doc.font("Helvetica-Bold").fontSize(8.5).fillColor(PALETTE.violet)
        .text(sanitizePdfText(title), PAGE.marginLeft + 10, cy, { width: PAGE.contentWidth - 20 });
      cy += 15;
    }

    doc.font("Courier").fontSize(8.3).fillColor(PALETTE.ink);
    for (const ln of chunk) {
      doc.text(ln, PAGE.marginLeft + 10, cy, {
        width: PAGE.contentWidth - 18,
        lineBreak: false
      });
      cy += lineH;
    }

    doc.y = boxTop + boxH + 8;
    startIdx += chunk.length;
    if (startIdx < lines.length) {
      doc.addPage();
      doc.y = PAGE.marginTop;
    }
  }
}

function addHeadersAndFooters(doc, meta) {
  const range = doc.bufferedPageRange();
  const totalPages = range.count;
  const shortTitle = sanitizePdfText(meta.shortTitle || meta.title);

  for (let i = range.start; i < range.start + totalPages; i++) {
    doc.switchToPage(i);
    if (i === range.start) continue; // Keep cover page clean

    const prevBottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    // Header
    doc.font("Helvetica-Bold").fontSize(8).fillColor(PALETTE.violet)
      .text("DSAverse Learning Coach", PAGE.marginLeft, 24, { width: 200, lineBreak: false });
    doc.font("Helvetica").fontSize(8).fillColor(PALETTE.muted)
      .text(shortTitle, PAGE.marginLeft + 200, 24, { width: PAGE.contentWidth - 200, align: "right", lineBreak: false });
    doc.moveTo(PAGE.marginLeft, 38).lineTo(PAGE.width - PAGE.marginRight, 38)
      .strokeColor(PALETTE.violetBorder).lineWidth(0.6).stroke();

    // Footer
    const fy = PAGE.height - 34;
    doc.moveTo(PAGE.marginLeft, fy - 6).lineTo(PAGE.width - PAGE.marginRight, fy - 6)
      .strokeColor(PALETTE.violetBorder).lineWidth(0.6).stroke();
    doc.font("Helvetica").fontSize(8).fillColor(PALETTE.muted)
      .text("Java Edition  |  DSAverse Study Guide", PAGE.marginLeft, fy, { width: 250, lineBreak: false });
    doc.font("Helvetica-Bold").fontSize(8).fillColor(PALETTE.violet)
      .text(`Page ${i + 1} of ${totalPages}`, PAGE.marginLeft + 250, fy, {
        width: PAGE.contentWidth - 250,
        align: "right",
        lineBreak: false
      });

    doc.page.margins.bottom = prevBottomMargin;
  }
}

/**
 * Renders a structured DSAverse study guide specification into a genuine PDF file.
 */
async function generateStudyGuidePdf(spec, outputPath) {
  if (!spec || !spec.meta || !Array.isArray(spec.sections)) {
    throw new Error("Invalid study guide specification: meta and sections[] are required.");
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const doc = new PDFDocument({
    size: PAGE.size,
    margins: {
      top: PAGE.marginTop,
      bottom: PAGE.marginBottom,
      left: PAGE.marginLeft,
      right: PAGE.marginRight
    },
    bufferPages: true,
    info: {
      Title: sanitizePdfText(spec.meta.title),
      Author: "DSAverse Learning Coach",
      Subject: sanitizePdfText(spec.meta.subtitle || spec.meta.category),
      Keywords: sanitizePdfText((spec.meta.keywords || ["DSA", "Java", "DSAverse"]).join(", "))
    }
  });

  const stream = fs.createWriteStream(outputPath);
  const done = new Promise((resolve, reject) => {
    stream.on("finish", resolve);
    stream.on("error", reject);
    doc.on("error", reject);
  });

  doc.pipe(stream);

  renderCoverPage(doc, spec.meta);

  spec.sections.forEach((section, idx) => {
    renderSectionHeader(doc, idx + 1, section.title);
    for (const block of section.blocks || []) {
      if (block.type === "subheading") renderSubheading(doc, block.text);
      else if (block.type === "paragraph") renderParagraph(doc, block.text);
      else if (block.type === "bullets") renderBulletList(doc, block.items);
      else if (block.type === "callout") renderCallout(doc, block);
      else if (block.type === "table") renderTable(doc, block.headers, block.rows, block.colRatios);
      else if (block.type === "code") renderCodeBlock(doc, block.title, block.code);
    }
  });

  addHeadersAndFooters(doc, spec.meta);
  const pageCount = doc.bufferedPageRange().count;
  doc.end();
  await done;

  const stats = fs.statSync(outputPath);
  return {
    outputPath,
    pageCount,
    bytes: stats.size
  };
}

module.exports = {
  PAGE,
  PALETTE,
  sanitizePdfText,
  wrapCodeLines,
  generateStudyGuidePdf
};
