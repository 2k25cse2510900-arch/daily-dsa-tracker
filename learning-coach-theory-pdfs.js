"use strict";

const path = require("node:path");
const { DSA_FUNDAMENTALS_SHEET } = require("./learning-coach-fundamentals-data");
const { DSA_ARRAYS_SHEET } = require("./learning-coach-arrays-data");
const { DSA_STRINGS_SHEET } = require("./learning-coach-strings-data");
const { generateStudyGuidePdf } = require("./learning-coach-pdf-engine");

/**
 * Theory-only PDF catalog for Learning Coach Notes & Concept Guides.
 * Preserves all original roadmap sections, Java examples, practice questions,
 * tricks & patterns, PPTs, and external resources on the webpage.
 */
const THEORY_PDF_CATALOG = Object.freeze([
  // 01. Programming Fundamentals (PF1..PF8 -> 4 Theory PDFs)
  {
    id: "pf-theory-intro",
    categoryId: "programming-fundamentals",
    folder: "fundamentals",
    filename: "01-introduction-to-programming-theory.pdf",
    url: "/learning-pdfs/fundamentals/01-introduction-to-programming-theory.pdf",
    title: "Introduction to Programming & Java",
    subtitle: "Programming Fundamentals · Theory Notes (PF1)",
    noteIds: ["pf-note-1"],
    objectives: [
      "Understand what programming and algorithms are.",
      "Trace the Input -> Processing -> Output execution model.",
      "Distinguish JDK, JRE, and JVM in Java."
    ],
    takeaways: [
      "An algorithm is a finite, unambiguous sequence of steps solving a problem.",
      "JDK compiles .java source with javac; JVM executes .class bytecode on any OS."
    ]
  },
  {
    id: "pf-theory-vars-io-ops",
    categoryId: "programming-fundamentals",
    folder: "fundamentals",
    filename: "02-variables-data-types-io-operators-theory.pdf",
    url: "/learning-pdfs/fundamentals/02-variables-data-types-io-operators-theory.pdf",
    title: "Variables, Data Types, I/O & Operators",
    subtitle: "Programming Fundamentals · Theory Notes (PF2–PF3)",
    noteIds: ["pf-note-2", "pf-note-3"],
    objectives: [
      "Select appropriate Java primitive data types and prevent integer overflow.",
      "Understand widening vs narrowing type casting.",
      "Use Scanner input, formatted output, and Java operators safely."
    ],
    takeaways: [
      "Use long (with L suffix) when products or sums can exceed ~2.14e9.",
      "Cast at least one operand to double before division when decimals matter."
    ]
  },
  {
    id: "pf-theory-flow-math",
    categoryId: "programming-fundamentals",
    folder: "fundamentals",
    filename: "03-control-flow-loops-math-theory.pdf",
    url: "/learning-pdfs/fundamentals/03-control-flow-loops-math-theory.pdf",
    title: "Control Flow, Loops & Basic Mathematics",
    subtitle: "Programming Fundamentals · Theory Notes (PF4–PF5)",
    noteIds: ["pf-note-4", "pf-note-5"],
    objectives: [
      "Understand branching (if/else, switch) and iteration (for, while, do-while).",
      "Apply digit extraction, prime checks, and Euclidean GCD/LCM concepts."
    ],
    takeaways: [
      "Modulo (%) and integer division (/ 10) extract digits in O(log10 n) steps.",
      "Check divisors only up to sqrt(n) for primality testing."
    ]
  },
  {
    id: "pf-theory-methods-oop-complexity",
    categoryId: "programming-fundamentals",
    folder: "fundamentals",
    filename: "04-methods-recursion-oop-complexity-theory.pdf",
    url: "/learning-pdfs/fundamentals/04-methods-recursion-oop-complexity-theory.pdf",
    title: "Methods, Recursion, OOP & Complexity",
    subtitle: "Programming Fundamentals · Theory Notes (PF6–PF8)",
    noteIds: ["pf-note-6", "pf-note-7", "pf-note-8"],
    objectives: [
      "Understand method signatures, pass-by-value, and recursive base cases.",
      "Grasp core OOP pillars: classes, objects, constructors, and encapsulation.",
      "Read Big-O time complexity growth orders from O(1) to O(2^N)."
    ],
    takeaways: [
      "Every recursive method requires a base case and progress toward it.",
      "Big-O measures how operations scale with input size N, ignoring constants."
    ]
  },

  // 02. Arrays (A1..A10 -> 4 Theory PDFs)
  {
    id: "arr-theory-fundamentals",
    categoryId: "arrays",
    folder: "arrays",
    filename: "01-array-fundamentals-syntax-theory.pdf",
    url: "/learning-pdfs/arrays/01-array-fundamentals-syntax-theory.pdf",
    title: "Introduction & Array Fundamentals",
    subtitle: "Arrays · Theory Notes (A1–A3)",
    noteIds: ["note-a1", "note-a2", "note-a3"],
    objectives: [
      "Understand why arrays exist and how contiguous memory enables O(1) indexing.",
      "Distinguish declaration, allocation, initialization, and length."
    ],
    takeaways: [
      "Arrays store homogeneous elements in contiguous memory with 0-based indices (0 to n - 1).",
      "arr.length is a field in Java (no parentheses)."
    ]
  },
  {
    id: "arr-theory-types-ops",
    categoryId: "arrays",
    folder: "arrays",
    filename: "02-array-types-operations-theory.pdf",
    url: "/learning-pdfs/arrays/02-array-types-operations-theory.pdf",
    title: "Types of Arrays & Core Operations",
    subtitle: "Arrays · Theory Notes (A4–A5)",
    noteIds: ["note-a4", "note-a5"],
    objectives: [
      "Understand 1D, 2D matrix, and jagged arrays in Java.",
      "Learn how fixed-size insertion, deletion, reversal, and traversal work conceptually."
    ],
    takeaways: [
      "Java arrays have fixed capacity; inserting/deleting at index k requires O(N) shifting.",
      "2D arrays are arrays of row references, allowing rectangular or jagged shapes."
    ]
  },
  {
    id: "arr-theory-complexity-mistakes",
    categoryId: "arrays",
    folder: "arrays",
    filename: "03-array-complexity-mistakes-dryruns-theory.pdf",
    url: "/learning-pdfs/arrays/03-array-complexity-mistakes-dryruns-theory.pdf",
    title: "Complexity, Common Mistakes & Dry Runs",
    subtitle: "Arrays · Theory Notes (A6, A7, A9)",
    noteIds: ["note-a6", "note-a7", "note-a9"],
    objectives: [
      "Compare time and space complexities of core array operations.",
      "Avoid the top 10 Java array bugs and trace algorithms step by step."
    ],
    takeaways: [
      "Always guard empty arrays (arr.length == 0) before accessing arr[0].",
      "Dry-running index updates catches off-by-one errors before running code."
    ]
  },
  {
    id: "arr-theory-patterns-revision",
    categoryId: "arrays",
    folder: "arrays",
    filename: "04-array-patterns-revision-theory.pdf",
    url: "/learning-pdfs/arrays/04-array-patterns-revision-theory.pdf",
    title: "Array Problem-Solving Patterns & Revision",
    subtitle: "Arrays · Theory Notes (A8, A10)",
    noteIds: ["note-a8", "note-a10"],
    objectives: [
      "Recognize Two Pointers, Hashing, Prefix Sum, Sliding Window, and Kadane's.",
      "Use the revision cheat sheet for rapid interview recall."
    ],
    takeaways: [
      "Reach for Two Pointers on sorted arrays, Prefix Sum for subarray sums, and HashMap for unsorted lookups."
    ]
  },

  // 03. Strings (S1..S9 -> 4 Theory PDFs)
  {
    id: "str-theory-fundamentals",
    categoryId: "strings",
    folder: "strings",
    filename: "01-string-fundamentals-operations-theory.pdf",
    url: "/learning-pdfs/strings/01-string-fundamentals-operations-theory.pdf",
    title: "String Fundamentals, Creation & Operations",
    subtitle: "Strings · Theory Notes (S1–S3)",
    noteIds: ["str-note-1", "str-note-2", "str-note-3"],
    objectives: [
      "Understand char vs String, UTF-16 indexing, String Pool, and null vs empty.",
      "Learn core Java String creation, Scanner input, and comparison rules."
    ],
    takeaways: [
      "Always compare String content with .equals(), never ==.",
      "s.length() is a method on String, whereas arr.length is a field on arrays."
    ]
  },
  {
    id: "str-theory-immutability-builder",
    categoryId: "strings",
    folder: "strings",
    filename: "02-immutability-stringbuilder-theory.pdf",
    url: "/learning-pdfs/strings/02-immutability-stringbuilder-theory.pdf",
    title: "String Immutability, StringBuilder & StringBuffer",
    subtitle: "Strings · Theory Notes (S4–S6)",
    noteIds: ["str-note-4", "str-note-5", "str-note-6"],
    objectives: [
      "Understand why Strings are immutable in Java and why loop += is O(N^2).",
      "Choose StringBuilder for fast single-threaded mutations."
    ],
    takeaways: [
      "Use StringBuilder inside loops to build strings in O(N) total time instead of O(N^2)."
    ]
  },
  {
    id: "str-theory-complexity-mistakes",
    categoryId: "strings",
    folder: "strings",
    filename: "03-string-complexity-mistakes-theory.pdf",
    url: "/learning-pdfs/strings/03-string-complexity-mistakes-theory.pdf",
    title: "String Complexities & Common Mistakes",
    subtitle: "Strings · Theory Notes (S7–S8)",
    noteIds: ["str-note-7", "str-note-8"],
    objectives: [
      "Understand Big-O costs of charAt, substring, concatenation, and sorting.",
      "Avoid common Java String pitfalls including Scanner nextLine() traps and bounds bugs."
    ],
    takeaways: [
      "Guard s == null || s.isEmpty() before calling charAt(0)."
    ]
  },
  {
    id: "str-theory-patterns",
    categoryId: "strings",
    folder: "strings",
    filename: "04-string-problem-patterns-theory.pdf",
    url: "/learning-pdfs/strings/04-string-problem-patterns-theory.pdf",
    title: "Core String Problem Patterns",
    subtitle: "Strings · Theory Notes (S9)",
    noteIds: ["str-note-9"],
    objectives: [
      "Recognize Two Pointers, int[26] frequency counting, HashMap, and Sliding Window patterns on strings."
    ],
    takeaways: [
      "int[26] handles lowercase letter frequencies in O(1) auxiliary space."
    ]
  }
]);

const THEORY_PDF_BY_ID = {};
const NOTE_ID_TO_THEORY_PDF = {};
for (const entry of THEORY_PDF_CATALOG) {
  THEORY_PDF_BY_ID[entry.id] = entry;
  for (const nid of entry.noteIds) {
    NOTE_ID_TO_THEORY_PDF[nid] = entry;
  }
}

const CATEGORY_SHEETS = {
  "programming-fundamentals": DSA_FUNDAMENTALS_SHEET,
  arrays: DSA_ARRAYS_SHEET,
  strings: DSA_STRINGS_SHEET
};

function buildTheoryPdfSpec(entry) {
  const sheet = CATEGORY_SHEETS[entry.categoryId];
  if (!sheet) throw new Error(`Unknown categoryId: ${entry.categoryId}`);
  const noteMap = new Map((sheet.notes || []).map((n) => [n.id, n]));
  const notes = entry.noteIds.map((id) => noteMap.get(id)).filter(Boolean);

  const sections = [];

  sections.push({
    title: "Learning Objectives & Concept Overview",
    blocks: [
      {
        type: "paragraph",
        text: `This theory guide covers the conceptual foundations for ${entry.title} in ${sheet.title}. Use this PDF to understand the core ideas, then return to Learning Coach for interactive Java examples, practice problems, and progress tracking.`
      },
      { type: "subheading", text: "What You Will Understand" },
      { type: "bullets", items: entry.objectives }
    ]
  });

  for (const note of notes) {
    const shortBadge = note.code && note.code.length <= 10 && !note.code.includes("\n") ? `${note.code} — ` : "";
    const noteBlocks = [];
    if (note.summary) {
      noteBlocks.push({ type: "paragraph", text: note.summary });
    }
    for (const blk of note.blocks || []) {
      if (blk.heading) {
        noteBlocks.push({ type: "subheading", text: blk.heading });
      }
      if (Array.isArray(blk.paragraphs)) {
        for (const p of blk.paragraphs) noteBlocks.push({ type: "paragraph", text: p });
      }
      if (Array.isArray(blk.bullets) && blk.bullets.length) {
        noteBlocks.push({ type: "bullets", items: blk.bullets });
      }
    }
    if (note.code && (note.code.includes("\n") || note.code.length > 10)) {
      noteBlocks.push({
        type: "code",
        title: `Conceptual Java Reference — ${note.title}`,
        code: note.code
      });
    }
    sections.push({
      title: `${shortBadge}${note.title}`,
      blocks: noteBlocks
    });
  }

  sections.push({
    title: "Key Takeaways & Next Steps",
    blocks: [
      {
        type: "callout",
        tone: "info",
        title: "Theory Revision Checklist",
        items: entry.takeaways
      },
      {
        type: "paragraph",
        text: `Return to ${sheet.title} in DSAverse Learning Coach to mark this theory note read and continue with Java Syntax & Examples, Practice Questions, and Tricks & Patterns.`
      }
    ]
  });

  return {
    meta: {
      title: entry.title,
      shortTitle: entry.title,
      subtitle: entry.subtitle,
      category: `${sheet.title} — Theory Notes`,
      level: "Conceptual Theory & Intuition",
      topicSummary: `Covers ${notes.map((n) => n.title).join(" | ")}`,
      keywords: [sheet.title, entry.title, "Theory", "Java", "DSAverse"],
      highlights: entry.objectives
    },
    sections
  };
}

async function generateAllTheoryPdfs({
  outputBaseDir = path.join(__dirname, "public", "learning-pdfs")
} = {}) {
  const results = [];
  for (const entry of THEORY_PDF_CATALOG) {
    const spec = buildTheoryPdfSpec(entry);
    const outPath = path.join(outputBaseDir, entry.folder, entry.filename);
    const res = await generateStudyGuidePdf(spec, outPath);
    results.push({ ...entry, ...res });
  }
  return results;
}

module.exports = {
  THEORY_PDF_CATALOG,
  THEORY_PDF_BY_ID,
  NOTE_ID_TO_THEORY_PDF,
  buildTheoryPdfSpec,
  generateAllTheoryPdfs
};
