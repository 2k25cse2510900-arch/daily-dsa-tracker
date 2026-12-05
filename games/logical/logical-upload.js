"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_IMAGE_TYPES = Object.freeze({
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp"
});

function detectImageFormatFromBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

function saveLogicalPuzzleImage({ buffer, contentType = "", uploadDir }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const err = new Error("Image file is empty.");
    err.status = 400;
    throw err;
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    const err = new Error("Image file exceeds the 2 MB limit.");
    err.status = 413;
    throw err;
  }

  const declaredMime = String(contentType || "").split(";")[0].trim().toLowerCase();
  if (declaredMime && !ALLOWED_IMAGE_TYPES[declaredMime]) {
    const err = new Error("Unsupported image MIME type. Allowed: PNG, JPEG, WebP.");
    err.status = 400;
    throw err;
  }

  const detected = detectImageFormatFromBuffer(buffer);
  if (!detected) {
    const err = new Error("Invalid image binary signature. File must be a valid PNG, JPEG, or WebP image.");
    err.status = 400;
    throw err;
  }
  if (declaredMime && ALLOWED_IMAGE_TYPES[declaredMime] !== detected.ext) {
    const err = new Error("Image file signature does not match declared Content-Type.");
    err.status = 400;
    throw err;
  }

  const resolvedDir = path.resolve(uploadDir);
  fs.mkdirSync(resolvedDir, { recursive: true });
  const filename = `lp-${crypto.randomUUID()}.${detected.ext}`;
  const destPath = path.join(resolvedDir, path.basename(filename));
  if (!destPath.startsWith(resolvedDir + path.sep)) {
    const err = new Error("Invalid upload destination.");
    err.status = 400;
    throw err;
  }

  fs.writeFileSync(destPath, buffer);
  return {
    filename,
    mime: detected.mime,
    sizeBytes: buffer.length,
    imageUrl: `/uploads/logical-puzzles/${filename}`
  };
}

module.exports = {
  MAX_IMAGE_BYTES,
  ALLOWED_IMAGE_TYPES,
  detectImageFormatFromBuffer,
  saveLogicalPuzzleImage
};
