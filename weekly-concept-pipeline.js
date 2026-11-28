"use strict";

const crypto = require("node:crypto");
const zlib = require("node:zlib");
const { GoogleGenAI } = require("@google/genai");

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const MIN_PDF_BYTES = 200;
const MAX_PDF_PAGES = 40;
const SEMANTIC_DUPLICATE_THRESHOLD = 0.72;

const CANONICAL_TOPICS = Object.freeze([
  "Arrays",
  "Strings",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Linked Lists",
  "Stacks & Queues",
  "Trees & BST",
  "Graphs",
  "Dynamic Programming",
  "Greedy",
  "Backtracking",
  "Recursion",
  "Sorting & Searching",
  "Bit Manipulation",
  "Heaps",
  "Tries",
  "Math & Geometry",
  "Hashing"
]);

const TOPIC_ALIAS_MAP = new Map([
  ["array", "Arrays"],
  ["arrays", "Arrays"],
  ["arrays & hashing", "Arrays"],
  ["array fundamentals", "Arrays"],
  ["prefix sum", "Arrays"],
  ["string", "Strings"],
  ["strings", "Strings"],
  ["string manipulation", "Strings"],
  ["palindromes", "Strings"],
  ["two pointer", "Two Pointers"],
  ["two pointers", "Two Pointers"],
  ["2 pointers", "Two Pointers"],
  ["2 pointer", "Two Pointers"],
  ["two-pointer", "Two Pointers"],
  ["two-pointers", "Two Pointers"],
  ["sliding window", "Sliding Window"],
  ["sliding window technique", "Sliding Window"],
  ["sliding-window", "Sliding Window"],
  ["binary search", "Binary Search"],
  ["binary search algorithm", "Binary Search"],
  ["binary-search", "Binary Search"],
  ["linked list", "Linked Lists"],
  ["linked lists", "Linked Lists"],
  ["linkedlist", "Linked Lists"],
  ["linked list reversal", "Linked Lists"],
  ["stack", "Stacks & Queues"],
  ["stacks", "Stacks & Queues"],
  ["queue", "Stacks & Queues"],
  ["queues", "Stacks & Queues"],
  ["stack & queue", "Stacks & Queues"],
  ["stacks & queues", "Stacks & Queues"],
  ["stack and queue", "Stacks & Queues"],
  ["stacks and queues", "Stacks & Queues"],
  ["monotonic stack", "Stacks & Queues"],
  ["tree", "Trees & BST"],
  ["trees", "Trees & BST"],
  ["binary tree", "Trees & BST"],
  ["binary trees", "Trees & BST"],
  ["bst", "Trees & BST"],
  ["binary search tree", "Trees & BST"],
  ["binary search trees", "Trees & BST"],
  ["trees & bst", "Trees & BST"],
  ["graph", "Graphs"],
  ["graphs", "Graphs"],
  ["bfs", "Graphs"],
  ["dfs", "Graphs"],
  ["shortest path", "Graphs"],
  ["topological sort", "Graphs"],
  ["dp", "Dynamic Programming"],
  ["dynamic programming", "Dynamic Programming"],
  ["memoization", "Dynamic Programming"],
  ["tabulation", "Dynamic Programming"],
  ["greedy", "Greedy"],
  ["greedy algorithm", "Greedy"],
  ["greedy algorithms", "Greedy"],
  ["backtrack", "Backtracking"],
  ["backtracking", "Backtracking"],
  ["recursion", "Recursion"],
  ["recursive", "Recursion"],
  ["sorting", "Sorting & Searching"],
  ["searching", "Sorting & Searching"],
  ["sorting & searching", "Sorting & Searching"],
  ["bit manipulation", "Bit Manipulation"],
  ["bitwise", "Bit Manipulation"],
  ["bits", "Bit Manipulation"],
  ["heap", "Heaps"],
  ["heaps", "Heaps"],
  ["priority queue", "Heaps"],
  ["trie", "Tries"],
  ["tries", "Tries"],
  ["prefix tree", "Tries"],
  ["math", "Math & Geometry"],
  ["math & geometry", "Math & Geometry"],
  ["number theory", "Math & Geometry"],
  ["hashing", "Hashing"],
  ["hash map", "Hashing"],
  ["hashmap", "Hashing"],
  ["hash table", "Hashing"]
]);

const TOPIC_DESCRIPTIONS = Object.freeze({
  "Arrays": "Contiguous memory, traversal patterns, prefix sums, Kadane's algorithm, and subarray techniques.",
  "Strings": "Character frequency, palindromes, pattern matching, and immutable string manipulation.",
  "Two Pointers": "Opposite-direction, same-direction, fast/slow pointers, and sorted-array pair patterns.",
  "Sliding Window": "Fixed and variable-size window invariants for contiguous subarray and substring problems.",
  "Binary Search": "Monotonic predicate search, lower/upper bounds, and binary search on answer.",
  "Linked Lists": "Pointer manipulation, reversal, cycle detection, and merge patterns.",
  "Stacks & Queues": "LIFO/FIFO structures, monotonic stacks, expression evaluation, and deque patterns.",
  "Trees & BST": "DFS/BFS traversals, recursion on trees, LCA, and Binary Search Tree invariants.",
  "Graphs": "Adjacency representations, BFS/DFS, shortest paths, topological sort, and union-find.",
  "Dynamic Programming": "Optimal substructure, overlapping subproblems, memoization, and state transitions.",
  "Greedy": "Local optimal choices, exchange arguments, interval scheduling, and Huffman-style proofs.",
  "Backtracking": "Decision trees, pruning, permutations, combinations, and constraint satisfaction.",
  "Recursion": "Base cases, recurrence relations, call-stack tracing, and divide-and-conquer.",
  "Sorting & Searching": "Comparison sorts, merge/quick sort invariants, cyclic sort, and search strategies.",
  "Bit Manipulation": "Bitmasks, XOR properties, bit shifts, and low-level arithmetic optimizations.",
  "Heaps": "Binary heaps, top-K patterns, two-heaps median, and priority queue scheduling.",
  "Tries": "Prefix trees for dictionary search, autocomplete, and bitwise XOR tries.",
  "Math & Geometry": "Modular arithmetic, primes, GCD/LCM, combinatorics, and coordinate geometry.",
  "Hashing": "Hash functions, collision handling, frequency maps, and O(1) lookup invariants."
});

const BOOK_SECTION_BLUEPRINTS = Object.freeze({
  "Arrays": [
    { key: "fundamentals", title: "Array Fundamentals", keywords: ["fundamental", "intro", "basic", "memory", "index", "declaration"] },
    { key: "traversal", title: "Traversal & Two-Pass", keywords: ["traversal", "iterate", "loop", "reverse", "rotate", "shift"] },
    { key: "prefix-sum", title: "Prefix Sum & Difference Array", keywords: ["prefix", "cumulative", "range sum", "difference array", "kadane", "subarray sum"] },
    { key: "sorting-partition", title: "Sorting & Partitioning", keywords: ["sort", "dutch", "partition", "merge", "quick", "in-place"] },
    { key: "patterns", title: "Array Problem Patterns", keywords: ["pattern", "matrix", "2d", "interval", "majority", "problem"] }
  ],
  "Strings": [
    { key: "fundamentals", title: "String Fundamentals", keywords: ["fundamental", "intro", "immutable", "ascii", "char", "builder"] },
    { key: "frequency", title: "Character Frequency & Anagrams", keywords: ["frequency", "anagram", "count", "hash", "map"] },
    { key: "palindromes", title: "Palindromes", keywords: ["palindrome", "manacher", "expand", "symmetric"] },
    { key: "matching", title: "Pattern Matching", keywords: ["kmp", "rabin", "z-algorithm", "substring", "match", "prefix function"] },
    { key: "patterns", title: "String Problem Patterns", keywords: ["pattern", "compression", "encoding", "parse", "problem"] }
  ],
  "Two Pointers": [
    { key: "introduction", title: "Introduction", keywords: ["intro", "overview", "why", "concept"] },
    { key: "fundamentals", title: "Fundamentals", keywords: ["fundamental", "basic", "invariant", "setup"] },
    { key: "opposite-direction", title: "Opposite-Direction Pointers", keywords: ["opposite", "left", "right", "converge", "container", "two sum"] },
    { key: "same-direction", title: "Same-Direction Pointers", keywords: ["same direction", "fast", "slow", "floyd", "cycle", "remove duplicate"] },
    { key: "sorted-array", title: "Sorted-Array Patterns", keywords: ["sorted", "3sum", "three sum", "triplet", "merge", "square"] },
    { key: "palindromes", title: "Palindrome Patterns", keywords: ["palindrome", "valid palindrome", "symmetric"] },
    { key: "advanced", title: "Advanced Applications", keywords: ["advanced", "trapping rain", "partition", "k-sum"] }
  ],
  "Sliding Window": [
    { key: "fundamentals", title: "Window Fundamentals", keywords: ["intro", "fundamental", "invariant", "window"] },
    { key: "fixed-window", title: "Fixed-Size Window", keywords: ["fixed", "size k", "constant window"] },
    { key: "variable-window", title: "Variable-Size Window", keywords: ["variable", "shrink", "expand", "at most", "longest", "shortest"] },
    { key: "advanced", title: "Advanced Window Patterns", keywords: ["deque", "monotonic", "frequency map", "substring"] }
  ],
  "Binary Search": [
    { key: "fundamentals", title: "Binary Search Fundamentals", keywords: ["intro", "fundamental", "mid", "overflow", "template"] },
    { key: "bounds", title: "Lower & Upper Bounds", keywords: ["lower bound", "upper bound", "first", "last", "occurrence"] },
    { key: "rotated", title: "Rotated & Peak Arrays", keywords: ["rotated", "pivot", "peak", "bitonic", "mountain"] },
    { key: "answer-space", title: "Binary Search on Answer", keywords: ["answer", "predicate", "monotonic", "allocate", "koko", "capacity"] }
  ],
  "Linked Lists": [
    { key: "fundamentals", title: "Linked List Fundamentals", keywords: ["intro", "node", "singly", "doubly", "pointer"] },
    { key: "reversal", title: "Reversal Patterns", keywords: ["reverse", "k-group", "prev", "curr"] },
    { key: "fast-slow", title: "Fast & Slow Pointers", keywords: ["cycle", "floyd", "middle", "intersection"] },
    { key: "advanced", title: "Merge, LRU & Advanced Lists", keywords: ["merge", "lru", "copy", "random", "flatten"] }
  ],
  "Stacks & Queues": [
    { key: "fundamentals", title: "Stack & Queue Fundamentals", keywords: ["intro", "lifo", "fifo", "circular", "deque"] },
    { key: "monotonic", title: "Monotonic Stack & Queue", keywords: ["monotonic", "next greater", "histogram", "sliding max"] },
    { key: "expressions", title: "Parentheses & Expressions", keywords: ["parenthes", "bracket", "postfix", "infix", "calculator"] }
  ],
  "Trees & BST": [
    { key: "fundamentals", title: "Tree Fundamentals & Traversals", keywords: ["intro", "inorder", "preorder", "postorder", "level order", "bfs", "dfs"] },
    { key: "recursion", title: "Tree Recursion & Path Problems", keywords: ["height", "diameter", "path", "lca", "ancestor"] },
    { key: "bst", title: "Binary Search Tree (BST)", keywords: ["bst", "validate", "kth", "successor", "insert", "delete"] },
    { key: "advanced", title: "Views, Serialization & Advanced Trees", keywords: ["serialize", "morris", "view", "construct", "segment"] }
  ],
  "Graphs": [
    { key: "fundamentals", title: "Graph Representations", keywords: ["intro", "adjacency", "matrix", "list", "degree"] },
    { key: "traversals", title: "BFS & DFS Traversals", keywords: ["bfs", "dfs", "connected", "island", "bipartite", "cycle"] },
    { key: "topological", title: "Topological Sort & DAGs", keywords: ["topological", "kahn", "dag", "course schedule"] },
    { key: "shortest-path", title: "Shortest Paths & MST", keywords: ["dijkstra", "bellman", "floyd", "prim", "kruskal", "union find", "dsu"] }
  ],
  "Dynamic Programming": [
    { key: "fundamentals", title: "DP Fundamentals & Memoization", keywords: ["intro", "memoization", "tabulation", "state", "recurrence", "fibonacci"] },
    { key: "1d-dp", title: "1D DP & Subsequences", keywords: ["1d", "climb", "house robber", "lis", "subsequence"] },
    { key: "knapsack", title: "Knapsack & Partition DP", keywords: ["knapsack", "subset", "coin change", "partition"] },
    { key: "grid-string-dp", title: "2D Grid & String DP", keywords: ["grid", "lcs", "edit distance", "matrix", "path"] },
    { key: "advanced", title: "Interval, Tree & Bitmask DP", keywords: ["interval", "mcm", "bitmask", "tree dp", "digit"] }
  ]
});

const GENERIC_SECTION_BLUEPRINT = Object.freeze([
  { key: "fundamentals", title: "Introduction & Fundamentals", keywords: ["intro", "fundamental", "basic", "overview", "definition"] },
  { key: "core", title: "Core Techniques", keywords: ["core", "algorithm", "implementation", "approach", "complexity"] },
  { key: "patterns", title: "Common Patterns", keywords: ["pattern", "trick", "template", "variant"] },
  { key: "examples", title: "Worked Examples & Dry Runs", keywords: ["example", "dry run", "walkthrough", "trace", "problem"] },
  { key: "advanced", title: "Advanced Applications", keywords: ["advanced", "optimization", "edge case"] }
]);

const DSA_KEYWORDS = Object.freeze([
  "array", "string", "pointer", "window", "binary search", "linked list", "node", "stack", "queue",
  "tree", "bst", "graph", "bfs", "dfs", "dijkstra", "dynamic programming", "dp", "memoization",
  "tabulation", "greedy", "backtrack", "recursion", "recurrence", "sort", "merge", "quick",
  "heap", "priority queue", "trie", "hash", "bit", "xor", "complexity", "o(n)", "o(log n)",
  "o(1)", "o(n^2)", "time complexity", "space complexity", "algorithm", "data structure",
  "subarray", "subsequence", "palindrome", "invariant", "dry run", "pseudocode", "traversal",
  "topological", "knapsack", "segment", "union find", "disjoint set", "matrix", "sliding"
]);

const NON_DSA_NOISE_KEYWORDS = Object.freeze([
  "grocery", "recipe", "cooking", "ingredients", "restaurant menu", "wedding", "invoice",
  "salary slip", "bank statement", "movie review", "lyrics", "horoscope"
]);

function normalizeTopicAlias(rawTopic) {
  const cleaned = String(rawTopic || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (TOPIC_ALIAS_MAP.has(lower)) {
    return TOPIC_ALIAS_MAP.get(lower);
  }
  // Fuzzy substring match on known aliases only for exact/close pluralization
  const singular = lower.endsWith("s") && lower.length > 3 ? lower.slice(0, -1) : lower;
  if (TOPIC_ALIAS_MAP.has(singular)) {
    return TOPIC_ALIAS_MAP.get(singular);
  }
  // Title-case extensible canonical name for valid new DSA topics
  return cleaned
    .split(" ")
    .map(w => w ? w[0].toUpperCase() + w.slice(1) : "")
    .join(" ");
}

function topicToSlug(topic) {
  return String(topic || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getBookDescription(canonicalTopic) {
  return TOPIC_DESCRIPTIONS[canonicalTopic] ||
    `Community-verified handwritten notes, dry runs, and patterns for ${canonicalTopic}.`;
}

function getSectionsForTopic(canonicalTopic) {
  return BOOK_SECTION_BLUEPRINTS[canonicalTopic] || GENERIC_SECTION_BLUEPRINT;
}

function resolveBookPlacement(canonicalTopic, subtopic = "", contentSummary = "", existingEntries = []) {
  const sections = getSectionsForTopic(canonicalTopic);
  const haystack = `${subtopic} ${contentSummary}`.toLowerCase();

  let bestIndex = 0;
  let bestScore = -1;

  sections.forEach((sec, idx) => {
    let score = 0;
    if (subtopic && sec.title.toLowerCase().includes(subtopic.toLowerCase())) {
      score += 10;
    }
    for (const kw of sec.keywords) {
      if (haystack.includes(kw)) {
        score += kw.includes(" ") ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIndex = idx;
    }
  });

  // If no keywords matched at all, place in Core/Patterns (index 1 if available) rather than blindly appending at end
  if (bestScore <= 0) {
    bestIndex = sections.length > 1 ? 1 : 0;
  }

  const chosen = sections[bestIndex];
  const sectionOrder = bestIndex + 1;
  const sameSectionCount = existingEntries.filter(
    e => e.topic === canonicalTopic && e.sectionKey === chosen.key
  ).length;

  return {
    sectionKey: chosen.key,
    sectionTitle: chosen.title,
    sectionOrder,
    itemOrder: sameSectionCount + 1
  };
}

/**
 * Validation A — Deterministic PDF Integrity & Signal Extraction
 */
function inspectPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { valid: false, code: "EMPTY_PDF", reason: "Uploaded file is empty." };
  }
  if (buffer.length < MIN_PDF_BYTES) {
    return { valid: false, code: "CORRUPT_PDF", reason: "File is too small to be a valid PDF document." };
  }
  if (buffer.length > MAX_PDF_BYTES) {
    return { valid: false, code: "PDF_TOO_LARGE", reason: "PDF exceeds the 10 MB size limit." };
  }

  const head = buffer.subarray(0, 16).toString("latin1");
  if (!head.startsWith("%PDF-")) {
    return { valid: false, code: "INVALID_PDF_HEADER", reason: "File is not a valid PDF (missing %PDF- header)." };
  }

  const tail = buffer.subarray(Math.max(0, buffer.length - 2048)).toString("latin1");
  if (!tail.includes("%%EOF")) {
    return { valid: false, code: "CORRUPT_PDF_EOF", reason: "PDF appears truncated or corrupted (missing %%EOF)." };
  }

  const rawLatin1 = buffer.toString("latin1");

  // Security check: dangerous embedded scripts / launch actions
  const dangerousPatterns = [
    { pattern: /\/JavaScript\b/i, label: "JavaScript" },
    { pattern: /\/JS\b/i, label: "JS action" },
    { pattern: /\/Launch\b/i, label: "Launch action" },
    { pattern: /\/EmbeddedFile\b/i, label: "EmbeddedFile" },
    { pattern: /\/RichMedia\b/i, label: "RichMedia" },
    { pattern: /\/OpenAction\b/i, label: "OpenAction" }
  ];
  for (const dp of dangerousPatterns) {
    if (dp.pattern.test(rawLatin1)) {
      return {
        valid: false,
        code: "UNSAFE_PDF_CONTENT",
        reason: `PDF contains unsupported or potentially unsafe embedded content (${dp.label}).`
      };
    }
  }

  // Count pages accurately (/Type /Page but not /Type /Pages)
  const pageMatches = rawLatin1.match(/\/Type\s*\/Page\b(?!s)/g);
  const pageCount = pageMatches ? pageMatches.length : 0;
  if (pageCount < 1) {
    return { valid: false, code: "NO_READABLE_PAGES", reason: "PDF contains no readable pages." };
  }
  if (pageCount > MAX_PDF_PAGES) {
    return { valid: false, code: "TOO_MANY_PAGES", reason: `PDF has ${pageCount} pages; maximum allowed is ${MAX_PDF_PAGES}.` };
  }

  // Extract image XObjects and vector ink signals
  const imageMatches = rawLatin1.match(/\/Subtype\s*\/Image\b/g);
  const imageCount = imageMatches ? imageMatches.length : 0;

  // Attempt to extract text from uncompressed and FlateDecode streams
  let extractedText = "";
  const extractTextOps = (chunk) => {
    const tjMatches = chunk.match(/\(([^()\\]{1,4000})\)\s*Tj/g) || [];
    for (const m of tjMatches) {
      const inner = m.replace(/^\(/, "").replace(/\)\s*Tj$/, "");
      extractedText += " " + inner;
    }
    const tjArrayMatches = chunk.match(/\[([^\]]{1,2000})\]\s*TJ/g) || [];
    for (const arr of tjArrayMatches) {
      const parts = arr.match(/\(([^()\\]{1,300})\)/g) || [];
      for (const p of parts) {
        extractedText += p.slice(1, -1);
      }
      extractedText += " ";
    }
  };

  extractTextOps(rawLatin1);

  // Inflate FlateDecode streams safely (bounded)
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let streamMatch;
  let inflatedCount = 0;
  let vectorDrawOps = 0;
  while ((streamMatch = streamRegex.exec(rawLatin1)) !== null && inflatedCount < 40) {
    const rawStream = streamMatch[1];
    if (rawStream.length > 0 && rawStream.length < 512 * 1024) {
      try {
        const inflated = zlib.inflateSync(Buffer.from(rawStream, "latin1")).toString("latin1");
        extractTextOps(inflated);
        const drawMatches = inflated.match(/\b(m|l|c|S|B|re)\b/g);
        if (drawMatches) vectorDrawOps += drawMatches.length;
        inflatedCount++;
      } catch {
        // Non-deflate or image stream — ignore
      }
    }
  }

  const normalizedExtracted = extractedText.replace(/\s+/g, " ").trim();
  const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");

  return {
    valid: true,
    fileHash,
    fileSize: buffer.length,
    pageCount,
    imageCount,
    vectorDrawOps,
    extractedText: normalizedExtracted.slice(0, 8000),
    extractedTextLength: normalizedExtracted.length
  };
}

function tokenizeForSimilarity(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length >= 2);
}

function computeContentSimilarity(textA, textB) {
  const tokensA = tokenizeForSimilarity(textA);
  const tokensB = tokenizeForSimilarity(textB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  const unigramJaccard = union > 0 ? intersection / union : 0;

  // Bigram similarity
  const bigramsA = new Set();
  for (let i = 0; i < tokensA.length - 1; i++) bigramsA.add(`${tokensA[i]}_${tokensA[i + 1]}`);
  const bigramsB = new Set();
  for (let i = 0; i < tokensB.length - 1; i++) bigramsB.add(`${tokensB[i]}_${tokensB[i + 1]}`);

  if (bigramsA.size === 0 || bigramsB.size === 0) return unigramJaccard;
  let biInter = 0;
  for (const bg of bigramsA) {
    if (bigramsB.has(bg)) biInter++;
  }
  const biUnion = new Set([...bigramsA, ...bigramsB]).size;
  const bigramJaccard = biUnion > 0 ? biInter / biUnion : 0;

  return 0.55 * unigramJaccard + 0.45 * bigramJaccard;
}

/**
 * Validation F — Exact & Semantic Duplicate Detection
 */
function detectDuplicateSubmission({
  fileHash,
  canonicalTopic,
  subtopic = "",
  contentSummary = "",
  keyConcepts = [],
  existingLibraryEntries = [],
  sameWeekUserSubmissions = []
}) {
  // 1. Exact fileHash duplicate in community library
  const exactLib = existingLibraryEntries.find(e => e.fileHash && e.fileHash === fileHash);
  if (exactLib) {
    return {
      isDuplicate: true,
      reason: "exact_file_hash",
      message: `This exact PDF is already in the Community Library ("${exactLib.title}").`,
      matchingResourceId: exactLib._id,
      matchingTitle: exactLib.title
    };
  }

  // 2. Exact fileHash duplicate in user's own same-week submissions
  const exactWeek = sameWeekUserSubmissions.find(
    s => s.fileHash && s.fileHash === fileHash && s.status !== "rejected" && s.status !== "failed"
  );
  if (exactWeek) {
    return {
      isDuplicate: true,
      reason: "same_week_exact_duplicate",
      message: "You have already submitted this exact PDF in the current week.",
      matchingResourceId: exactWeek.libraryEntryId || exactWeek._id,
      matchingTitle: exactWeek.title || exactWeek.finalTopic
    };
  }

  // 3. Same-week same-concept check: submitting the same concept/subtopic twice in one week
  const normSub = String(subtopic || "").trim().toLowerCase();
  const sameWeekSameConcept = sameWeekUserSubmissions.find(s => {
    if (!["accepted", "added_to_library", "pending_review"].includes(s.status)) return false;
    if (s.finalTopic !== canonicalTopic) return false;
    const prevSub = String(s.subtopic || "").trim().toLowerCase();
    // If both lack distinct subtopics or share the same subtopic, it's the same concept
    return !normSub || !prevSub || normSub === prevSub;
  });
  if (sameWeekSameConcept) {
    return {
      isDuplicate: true,
      reason: "same_week_same_concept",
      message: `You already submitted a ${canonicalTopic} concept this week. Please submit two different DSA concepts.`,
      matchingResourceId: sameWeekSameConcept.libraryEntryId || sameWeekSameConcept._id,
      matchingTitle: sameWeekSameConcept.title || sameWeekSameConcept.finalTopic
    };
  }

  // 4. Semantic similarity against existing entries in the same canonical topic
  const candidateText = [contentSummary, ...(Array.isArray(keyConcepts) ? keyConcepts : [])].join(" ").trim();
  if (candidateText.length >= 25) {
    const sameTopicEntries = existingLibraryEntries.filter(e => e.topic === canonicalTopic);
    for (const entry of sameTopicEntries) {
      const entryText = [
        entry.title || "",
        entry.description || "",
        entry.content || "",
        ...(Array.isArray(entry.keyConcepts) ? entry.keyConcepts : [])
      ].join(" ").trim();
      if (entryText.length < 25) continue;
      const sim = computeContentSimilarity(candidateText, entryText);
      if (sim >= SEMANTIC_DUPLICATE_THRESHOLD) {
        return {
          isDuplicate: true,
          reason: "semantic_duplicate",
          similarity: Number(sim.toFixed(2)),
          message: `Substantially similar material is already represented in ${canonicalTopic} ("${entry.title}").`,
          matchingResourceId: entry._id,
          matchingTitle: entry.title
        };
      }
    }
  }

  return { isDuplicate: false, reason: "unique", message: "Unique contribution verified." };
}

function hasDigitalOnlySignals(pdfMeta) {
  // Purely digitally typed PDFs have substantial digital text streams, 0 raster images, and minimal vector ink strokes
  return pdfMeta.imageCount === 0 && pdfMeta.extractedTextLength >= 400 && pdfMeta.vectorDrawOps < 25;
}

function heuristicDsaCheck(text, userTopic) {
  const combined = `${text || ""} ${userTopic || ""}`.toLowerCase();
  for (const noise of NON_DSA_NOISE_KEYWORDS) {
    if (combined.includes(noise)) {
      return { isDsa: false, reason: `Detected non-DSA content (${noise}).` };
    }
  }
  const matched = DSA_KEYWORDS.filter(kw => combined.includes(kw));
  return {
    isDsa: matched.length >= 1,
    matchedKeywords: matched,
    reason: matched.length >= 1
      ? `Matched DSA concepts: ${matched.slice(0, 4).join(", ")}.`
      : "Could not confirm DSA relevance from extracted text."
  };
}

/**
 * Validations B, C, D, E — AI Multimodal PDF Analysis + Safe Deterministic Cross-Check & Review Fallback
 */
async function verifySubmissionWithAI(pdfBuffer, pdfMeta, userSelectedTopic = "", options = {}) {
  const normalizedUserTopic = normalizeTopicAlias(userSelectedTopic);

  // Deterministic guard: reject purely digitally typed documents even if user claims handwritten
  if (hasDigitalOnlySignals(pdfMeta)) {
    return {
      outcome: "rejected",
      validationMethod: "deterministic_digital_text_guard",
      isHandwritten: false,
      isDsaRelated: null,
      aiDetectedTopic: null,
      finalTopic: normalizedUserTopic || "Arrays",
      subtopic: "",
      educationalQuality: { score: 0, reason: "Digitally typed document detected instead of handwritten notes." },
      extractedSummary: pdfMeta.extractedText.slice(0, 400),
      keyConcepts: [],
      reason: "This PDF appears to be a digitally typed document rather than handwritten notes. Please submit scanned or photographed handwritten DSA notes."
    };
  }

  // Deterministic non-DSA check on any extracted text
  if (pdfMeta.extractedTextLength > 30) {
    const dsaHeuristic = heuristicDsaCheck(pdfMeta.extractedText, "");
    if (!dsaHeuristic.isDsa && pdfMeta.extractedTextLength > 200) {
      // Check if it's obviously non-DSA noise
      const lower = pdfMeta.extractedText.toLowerCase();
      if (NON_DSA_NOISE_KEYWORDS.some(n => lower.includes(n))) {
        return {
          outcome: "rejected",
          validationMethod: "deterministic_non_dsa_guard",
          isHandwritten: null,
          isDsaRelated: false,
          aiDetectedTopic: null,
          finalTopic: normalizedUserTopic || "Arrays",
          subtopic: "",
          educationalQuality: { score: 0, reason: dsaHeuristic.reason },
          extractedSummary: pdfMeta.extractedText.slice(0, 300),
          keyConcepts: [],
          reason: dsaHeuristic.reason
        };
      }
    }
  }

  // Custom injected verifier for tests or custom environments
  if (typeof options.customVerifier === "function") {
    return options.customVerifier({ pdfBuffer, pdfMeta, userSelectedTopic: normalizedUserTopic });
  }

  const apiKey = options.apiKey || process.env.GEMINI_API_KEY;
  const geminiReady = Boolean(apiKey && !/^replace-with/i.test(apiKey) && options.disableAI !== true);

  if (!geminiReady) {
    // Honest fallback: AI/OCR service is unavailable -> mark pending_review, NEVER falsely approve!
    return {
      outcome: "pending_review",
      validationMethod: "deterministic_fallback_review_required",
      isHandwritten: null,
      isDsaRelated: null,
      aiDetectedTopic: null,
      finalTopic: normalizedUserTopic || "Arrays",
      subtopic: "",
      educationalQuality: {
        score: null,
        reason: "Automated handwriting/OCR verification service is not configured; queued for reviewer verification."
      },
      extractedSummary: pdfMeta.extractedText.slice(0, 400),
      keyConcepts: normalizedUserTopic ? [normalizedUserTopic] : [],
      reason: "PDF passed integrity checks and is queued for Pending Review (automated handwriting verification unavailable)."
    };
  }

  const GEMINI_INLINE_THRESHOLD_BYTES = 4 * 1024 * 1024;
  let uploadedFile = null;
  let ai = null;

  try {
    ai = new GoogleGenAI({ apiKey });
    const model = options.model || process.env.AI_MENTOR_GEMINI_MODEL || "gemini-2.5-flash";
    const prompt = [
      "You are a strict academic verifier for DSAverse's Weekly Concept Handwritten Library.",
      "Inspect the attached PDF carefully and return ONLY valid JSON with these exact keys:",
      "{",
      '  "isHandwritten": boolean, // true ONLY if genuine handwritten notes, handwritten diagrams, or tablet stylus ink notes; false if digitally typed text/slides/textbook',
      '  "handwritingConfidence": number, // 0.0 to 1.0',
      '  "handwritingEvidence": string,',
      '  "isDsaRelated": boolean, // true if Data Structures, Algorithms, Complexity, or Programming problem-solving',
      '  "dsaConfidence": number, // 0.0 to 1.0',
      '  "dsaReason": string,',
      '  "detectedTopic": string, // canonical DSA topic like Arrays, Strings, Two Pointers, Sliding Window, Binary Search, Linked Lists, Stacks & Queues, Trees & BST, Graphs, Dynamic Programming, Greedy, Backtracking, Recursion, Bit Manipulation, Heaps, Tries, Hashing',
      '  "topicConfidence": number, // 0.0 to 1.0',
      '  "subtopic": string, // specific sub-concept e.g. "Opposite-Direction Pointers", "Palindrome Patterns", "Prefix Sum", "KMP"',
      '  "educationalQualityScore": number, // 0.0 to 1.0 (do not penalize concise valid handwritten summaries)',
      '  "qualityReason": string,',
      '  "extractedSummary": string, // concise 2-4 sentence summary of the actual handwritten notes',
      '  "keyConcepts": string[] // up to 8 key terms/patterns written in the notes',
      "}",
      `Student-selected topic hint (do NOT blindly trust): "${normalizedUserTopic || "None"}"`
    ].join("\n");

    let pdfPart;
    if (pdfBuffer.length > GEMINI_INLINE_THRESHOLD_BYTES && typeof ai.files?.upload === "function") {
      // Large PDFs (> 4 MB up to 10 MB): use Gemini Files API to avoid Base64 inline payload expansion
      const pdfBlob = new Blob([pdfBuffer], { type: "application/pdf" });
      uploadedFile = await ai.files.upload({
        file: pdfBlob,
        config: {
          mimeType: "application/pdf",
          displayName: options.fileName || "weekly-concept.pdf"
        }
      });
      pdfPart = {
        fileData: {
          fileUri: uploadedFile.uri,
          mimeType: uploadedFile.mimeType || "application/pdf"
        }
      };
    } else {
      pdfPart = {
        inlineData: {
          mimeType: "application/pdf",
          data: pdfBuffer.toString("base64")
        }
      };
    }

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            pdfPart
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1
      }
    });

    const rawText = typeof response.text === "string"
      ? response.text
      : (response.candidates?.[0]?.content?.parts?.[0]?.text || "");
    const parsed = JSON.parse(rawText);

    const isHandwritten = Boolean(parsed.isHandwritten);
    const hwConf = Number(parsed.handwritingConfidence) || 0;
    const isDsa = Boolean(parsed.isDsaRelated);
    const dsaConf = Number(parsed.dsaConfidence) || 0;
    const topicConf = Number(parsed.topicConfidence) || 0;
    const qualityScore = Number(parsed.educationalQualityScore) || 0;

    const aiDetectedTopic = normalizeTopicAlias(parsed.detectedTopic || "");
    const finalTopic = aiDetectedTopic || normalizedUserTopic || "Arrays";

    // Reject clearly non-handwritten
    if (!isHandwritten && hwConf >= 0.65) {
      return {
        outcome: "rejected",
        validationMethod: "gemini_multimodal_verified",
        isHandwritten: false,
        isDsaRelated: isDsa,
        aiDetectedTopic,
        finalTopic,
        subtopic: String(parsed.subtopic || "").trim(),
        educationalQuality: { score: qualityScore, reason: parsed.qualityReason || "" },
        extractedSummary: String(parsed.extractedSummary || "").slice(0, 800),
        keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts.slice(0, 8) : [],
        reason: parsed.handwritingEvidence || "Submission does not appear to contain genuine handwritten notes."
      };
    }

    // Reject clearly non-DSA
    if (!isDsa && dsaConf >= 0.65) {
      return {
        outcome: "rejected",
        validationMethod: "gemini_multimodal_verified",
        isHandwritten,
        isDsaRelated: false,
        aiDetectedTopic,
        finalTopic,
        subtopic: String(parsed.subtopic || "").trim(),
        educationalQuality: { score: qualityScore, reason: parsed.qualityReason || "" },
        extractedSummary: String(parsed.extractedSummary || "").slice(0, 800),
        keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts.slice(0, 8) : [],
        reason: parsed.dsaReason || "Submission content is not related to Data Structures & Algorithms."
      };
    }

    // Uncertain handwriting, DSA relevance, topic classification, or low quality -> Pending Review
    if (hwConf < 0.65 || dsaConf < 0.65 || topicConf < 0.55 || qualityScore < 0.45) {
      return {
        outcome: "pending_review",
        validationMethod: "gemini_multimodal_uncertain_review",
        isHandwritten,
        isDsaRelated: isDsa,
        aiDetectedTopic,
        finalTopic,
        subtopic: String(parsed.subtopic || "").trim(),
        educationalQuality: { score: qualityScore, reason: parsed.qualityReason || "Flagged for human review." },
        extractedSummary: String(parsed.extractedSummary || "").slice(0, 800),
        keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts.slice(0, 8) : [],
        reason: "Submission needs manual review due to uncertain handwriting, topic, or quality confidence."
      };
    }

    return {
      outcome: "accepted",
      validationMethod: "gemini_multimodal_verified",
      isHandwritten: true,
      isDsaRelated: true,
      aiDetectedTopic,
      finalTopic,
      subtopic: String(parsed.subtopic || "").trim(),
      educationalQuality: { score: qualityScore, reason: parsed.qualityReason || "Verified handwritten DSA notes." },
      extractedSummary: String(parsed.extractedSummary || "").slice(0, 800),
      keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts.slice(0, 8) : [],
      reason: "Verified handwritten DSA concept notes."
    };
  } catch (err) {
    // Safe fallback on AI error/timeout: queue for Pending Review, never falsely approve
    return {
      outcome: "pending_review",
      validationMethod: "ai_unavailable_review_fallback",
      isHandwritten: null,
      isDsaRelated: null,
      aiDetectedTopic: null,
      finalTopic: normalizedUserTopic || "Arrays",
      subtopic: "",
      educationalQuality: {
        score: null,
        reason: "AI verification service encountered an error; queued for reviewer verification."
      },
      extractedSummary: pdfMeta.extractedText.slice(0, 400),
      keyConcepts: normalizedUserTopic ? [normalizedUserTopic] : [],
      reason: "PDF passed integrity checks and is queued for Pending Review."
    };
  } finally {
    if (uploadedFile?.name && typeof ai?.files?.delete === "function") {
      ai.files.delete({ name: uploadedFile.name }).catch(() => {});
    }
  }
}

module.exports = {
  MAX_PDF_BYTES,
  MIN_PDF_BYTES,
  MAX_PDF_PAGES,
  SEMANTIC_DUPLICATE_THRESHOLD,
  CANONICAL_TOPICS,
  TOPIC_DESCRIPTIONS,
  normalizeTopicAlias,
  topicToSlug,
  getBookDescription,
  getSectionsForTopic,
  resolveBookPlacement,
  inspectPdfBuffer,
  computeContentSimilarity,
  detectDuplicateSubmission,
  verifySubmissionWithAI
};
