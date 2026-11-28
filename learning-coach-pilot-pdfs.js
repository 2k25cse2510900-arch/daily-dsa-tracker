"use strict";

const path = require("node:path");
const { DSA_FUNDAMENTALS_SHEET } = require("./learning-coach-fundamentals-data");
const { DSA_ARRAYS_SHEET } = require("./learning-coach-arrays-data");
const { DSA_STRINGS_SHEET } = require("./learning-coach-strings-data");
const { generateStudyGuidePdf } = require("./learning-coach-pdf-engine");

const PILOT_PDF_CATALOG = Object.freeze([
  {
    topicId: "programming-fundamentals",
    filename: "01-programming-fundamentals-java.pdf",
    url: "/learning-pdfs/01-programming-fundamentals-java.pdf",
    title: "Introduction to Programming & Java Fundamentals",
    shortTitle: "01. Programming Fundamentals (Java)"
  },
  {
    topicId: "arrays",
    filename: "02-arrays-complete-guide.pdf",
    url: "/learning-pdfs/02-arrays-complete-guide.pdf",
    title: "Arrays: Complete Learning Guide",
    shortTitle: "02. Arrays — Complete Learning Guide"
  },
  {
    topicId: "strings",
    filename: "03-strings-complete-guide.pdf",
    url: "/learning-pdfs/03-strings-complete-guide.pdf",
    title: "Strings: Complete Learning Guide",
    shortTitle: "03. Strings — Complete Learning Guide"
  }
]);

function mapNotesToBlocks(notes, limit = 8) {
  const blocks = [];
  for (const note of (notes || []).slice(0, limit)) {
    blocks.push({ type: "subheading", text: `${note.code ? note.code + ". " : ""}${note.title}` });
    if (note.summary) {
      blocks.push({ type: "paragraph", text: note.summary });
    }
    for (const blk of note.blocks || []) {
      if (blk.heading) {
        blocks.push({ type: "paragraph", text: `${blk.heading}:` });
      }
      if (Array.isArray(blk.paragraphs)) {
        for (const p of blk.paragraphs) blocks.push({ type: "paragraph", text: p });
      }
      if (Array.isArray(blk.bullets) && blk.bullets.length) {
        blocks.push({ type: "bullets", items: blk.bullets });
      }
    }
  }
  return blocks;
}

function mapExamplesToBlocks(examples, selectedIds) {
  const byId = new Map((examples || []).map((e) => [e.id, e]));
  const picked = selectedIds
    ? selectedIds.map((id) => byId.get(id)).filter(Boolean)
    : (examples || []).slice(0, 6);
  const blocks = [];
  for (const ex of picked) {
    blocks.push({ type: "subheading", text: ex.title });
    if (ex.summary || ex.explanation) {
      blocks.push({ type: "paragraph", text: ex.summary || ex.explanation });
    }
    const javaSource = ex.snippet || ex.javaCode || (ex.code && ex.code.includes("\n") ? ex.code : "");
    if (javaSource) {
      blocks.push({ type: "code", title: `Java - ${ex.title}`, code: javaSource });
    }
  }
  return blocks;
}

function mapResourcesToTable(resources) {
  return {
    type: "table",
    colRatios: [0.34, 0.2, 0.46],
    headers: ["Resource", "Focus", "Verified URL"],
    rows: (resources || []).map((r) => [
      r.label || r.title || r.name || "Reference",
      r.tag || r.type || "Documentation",
      r.url || ""
    ])
  };
}

function pickCuratedQuestions(questions, levelsSpec) {
  const byId = new Map((questions || []).map((q) => [q.id, q]));
  const rows = [];
  for (const spec of levelsSpec) {
    const picked = (spec.ids || []).map((id) => byId.get(id)).filter(Boolean);
    if (picked.length > 0) {
      for (const q of picked) {
        rows.push([
          `Level ${spec.level}`,
          spec.focus,
          q.title,
          q.platform || "DSAverse"
        ]);
      }
    } else if (spec.fallbackTitle) {
      rows.push([`Level ${spec.level}`, spec.focus, spec.fallbackTitle, "DSAverse Curated"]);
    }
  }
  return {
    type: "table",
    colRatios: [0.13, 0.25, 0.42, 0.2],
    headers: ["Level", "Focus", "Problem", "Source"],
    rows
  };
}

function buildFundamentalsSpec() {
  const sheet = DSA_FUNDAMENTALS_SHEET;
  return {
    meta: {
      title: "Introduction to Programming & Java Fundamentals",
      shortTitle: "01. Programming Fundamentals (Java)",
      subtitle: "From Zero to Structured Problem Solving — Execution Model, Control Flow, Methods, Math, OOP & Complexity",
      category: "01. Programming Fundamentals",
      level: "Absolute Beginner -> Core Foundation",
      topicSummary: `${sheet.learningTopics.length} Compact Learning Topics (${sheet.trackableIds.length} Checkpoints)`,
      keywords: ["Java", "Programming Fundamentals", "Loops", "OOP", "Big-O", "DSAverse"],
      highlights: [
        "How algorithms work via Input -> Processing -> Output and how JVM/JRE/JDK execute Java.",
        "Variables, primitive data types, overflow, type casting, and operator precedence.",
        "Branching, loops, methods, basic math logic, OOP foundations, and Big-O intuition.",
        "Dry runs, beginner traps, and a curated Level 1-7 exercise ladder."
      ]
    },
    sections: [
      {
        title: "Learning Roadmap",
        blocks: [
          {
            type: "paragraph",
            text: "Follow these 8 cohesive learning topics in order. Each unit combines conceptual notes, Java syntax, dry-run tracing, and progressive practice."
          },
          {
            type: "table",
            colRatios: [0.08, 0.36, 0.56],
            headers: ["#", "Learning Topic", "Core Mastery Goal"],
            rows: sheet.learningTopics.map((t) => [String(t.order), t.title, t.summary])
          }
        ]
      },
      {
        title: "Introduction & Concept Analysis",
        blocks: [
          {
            type: "paragraph",
            text: "Programming is the craft of breaking an ambiguous real-world problem into exact, step-by-step instructions (an algorithm) that a computer executes reliably. Every program follows the Input -> Processing -> Output pipeline."
          },
          {
            type: "bullets",
            items: [
              "Why Java: Strongly typed, object-oriented, platform-independent (bytecode runs on any JVM), and standard across university DSA & coding interviews.",
              "JDK vs JRE vs JVM: JDK compiles .java source using javac; JRE provides runtime libraries; JVM executes .class bytecode.",
              "When You Use These Foundations: Every array, string, tree, and graph algorithm is built from loops, conditionals, methods, and complexity reasoning."
            ]
          }
        ]
      },
      {
        title: "Core Notes & Reference Tables",
        blocks: [
          {
            type: "table",
            colRatios: [0.18, 0.16, 0.34, 0.32],
            headers: ["Type", "Size", "Range / Values", "Common Use"],
            rows: [
              ["int", "4 bytes", "-2.14e9 to +2.14e9", "Default integer counters & indices"],
              ["long", "8 bytes", "-9.22e18 to +9.22e18 (L)", "Large sums, products, prefix totals"],
              ["double", "8 bytes", "~15 decimal digits", "Averages, geometry, floating math"],
              ["char", "2 bytes", "Unicode 0 to 65,535", "Single characters ('a', '0')"],
              ["boolean", "1 bit*", "true / false", "Flags, conditions, visited arrays"]
            ]
          },
          ...mapNotesToBlocks(sheet.notes, 8)
        ]
      },
      {
        title: "Java Implementation & Syntax Examples",
        blocks: [
          {
            type: "paragraph",
            text: "Study these essential compilable Java building blocks covering I/O, conditionals, loops, digit math, methods, and a simple class."
          },
          ...mapExamplesToBlocks(sheet.javaExamples, ["pf-j1", "pf-j2", "pf-j5", "pf-j7", "pf-j8", "pf-j10"])
        ]
      },
      {
        title: "Dry Runs & Visual Execution Trace",
        blocks: [
          {
            type: "paragraph",
            text: "Dry-running code on paper or in a state table catches off-by-one and integer division bugs before you ever press Run. Trace n = 153 for digit extraction (sum of digits):"
          },
          {
            type: "table",
            colRatios: [0.12, 0.18, 0.22, 0.22, 0.26],
            headers: ["Step", "n (start)", "digit = n % 10", "sum += digit", "n = n / 10"],
            rows: [
              ["1", "153", "3", "0 + 3 = 3", "15"],
              ["2", "15", "5", "3 + 5 = 8", "1"],
              ["3", "1", "1", "8 + 1 = 9", "0 (loop stops)"]
            ]
          },
          {
            type: "callout",
            tone: "info",
            title: "Complexity Intuition",
            body: "Because n is divided by 10 in each iteration, a number with d digits takes O(d) = O(log10 n) steps—not O(n)!"
          }
        ]
      },
      {
        title: "Tricky Cases & Common Mistakes",
        blocks: [
          {
            type: "callout",
            tone: "warning",
            title: "Top 5 Beginner Traps in Java",
            items: [
              "Integer Division: 5 / 2 evaluates to 2 (not 2.5). Cast one operand: (double) 5 / 2.",
              "Integer Overflow: 100000 * 100000 overflows int! Use long when multiplying values near 10^5.",
              "Scanner Newline Trap: Calling sc.nextLine() right after sc.nextInt() reads the leftover '\\n'. Consume it with an extra sc.nextLine().",
              "Assignment vs Equality: '=' assigns a value; '==' compares primitives. For Strings, always use .equals().",
              "Infinite Loops: Always verify your loop variable moves toward the termination condition."
            ]
          }
        ]
      },
      {
        title: "Pattern Recognition & Problem-Solving Cues",
        blocks: [
          {
            type: "table",
            colRatios: [0.34, 0.34, 0.32],
            headers: ["Problem Cue", "Technique to Reach For", "Avoid This Mistake"],
            rows: [
              ["Need each digit of an integer", "while (n > 0) { d = n % 10; n /= 10; }", "Converting to String unnecessarily"],
              ["Repeat fixed N times / indices", "for (int i = 0; i < n; i++)", "Using <= n (off-by-one bound error)"],
              ["Grid or triangle pattern", "Outer row loop + inner col loop", "Hardcoding println lines"],
              ["Repeated subtask (isPrime, gcd)", "Extract helper method", "Copy-pasting loop logic"]
            ]
          }
        ]
      },
      {
        title: "Practice Progression (Levels 1 to 7)",
        blocks: [
          {
            type: "paragraph",
            text: "Solve 1-2 curated exercises at each level before moving upward so fundamentals become automatic."
          },
          pickCuratedQuestions(sheet.practiceQuestions, [
            { level: 1, focus: "Basic Syntax & I/O", ids: ["pfq-hello", "pfq-sum2"] },
            { level: 2, focus: "Variables & Branching", ids: ["pfq-swap2", "pfq-evenodd"] },
            { level: 3, focus: "Conditionals & Loops", ids: ["pfq-leap", "pfq-sumn"] },
            { level: 4, focus: "Digit Math & Logic", ids: ["pfq-revnum", "pfq-palnum"] },
            { level: 5, focus: "Primes, GCD & Patterns", ids: ["pfq-prime", "pfq-gcd"] },
            { level: 6, focus: "Methods & Recursion Intro", ids: ["pfq-m-prime", "pfq-r-fib"] },
            { level: 7, focus: "OOP & Foundation Synthesis", ids: ["pfq-oop-student", "pfq-armstrong"] }
          ])
        ]
      },
      {
        title: "Advanced Learning & Bridge to DSA",
        blocks: [
          {
            type: "bullets",
            items: [
              "Time Complexity Rules of Thumb: 10^8 simple operations/sec in Java. If n <= 10^5, aim for O(n) or O(n log n); O(n^2) will TLE.",
              "Pass-by-Value in Java: Primitives copy values; object/array references copy the reference address (mutating arr[0] inside a method mutates the caller's array).",
              "Next Step: Move to Guide 02 (Arrays) to apply loops and complexity to contiguous collections."
            ]
          }
        ]
      },
      {
        title: "Curated External Resources",
        blocks: [mapResourcesToTable(sheet.externalResources)]
      }
    ]
  };
}

function buildArraysSpec() {
  const sheet = DSA_ARRAYS_SHEET;
  return {
    meta: {
      title: "Arrays: Complete Learning Guide",
      shortTitle: "02. Arrays — Complete Learning Guide",
      subtitle: "Contiguous Memory, In-Place Transformations, Prefix Sums, Kadane's Algorithm, Two Pointers & 2D Matrices",
      category: "02. Arrays",
      level: "Beginner -> Intermediate -> Interview",
      topicSummary: `${sheet.learningTopics.length} Compact Learning Topics (${sheet.trackableIds.length} Checkpoints)`,
      keywords: ["Arrays", "Java", "Kadane", "Prefix Sum", "Two Pointers", "Matrix", "DSAverse"],
      highlights: [
        "Contiguous memory intuition and O(1) random access vs O(N) insertion/deletion.",
        "In-place transformations: reverse, rotate by K, move zeroes, remove duplicates.",
        "Core interview patterns: Prefix Sum, Sliding Window, Kadane's, and Dutch National Flag.",
        "2D matrix traversal (spiral, rotate) + Level 1-7 curated LeetCode/GFG problems."
      ]
    },
    sections: [
      {
        title: "Learning Roadmap",
        blocks: [
          {
            type: "paragraph",
            text: "Arrays are the backbone of linear DSA. Progress through these 7 learning topics from memory mechanics to hard interview synthesis."
          },
          {
            type: "table",
            colRatios: [0.08, 0.36, 0.56],
            headers: ["#", "Learning Topic", "Core Mastery Goal"],
            rows: sheet.learningTopics.map((t) => [String(t.order), t.title, t.summary])
          }
        ]
      },
      {
        title: "Introduction & Concept Analysis",
        blocks: [
          {
            type: "paragraph",
            text: "An array stores elements of the same type in contiguous memory slots. Because every element has identical byte width, the CPU computes address(i) = base + i * elementSize in O(1) constant time."
          },
          {
            type: "table",
            colRatios: [0.3, 0.2, 0.5],
            headers: ["Operation", "Time Complexity", "Why"],
            rows: [
              ["Access / Update arr[i]", "O(1)", "Direct address arithmetic via index"],
              ["Append (ArrayList amortized)", "O(1)", "Writes at end; occasional resize copies O(N)"],
              ["Insert / Delete at index i", "O(N)", "Must shift up to N - i elements"],
              ["Unsorted Linear Search", "O(N)", "Must inspect elements one by one"],
              ["Sorted Binary Search", "O(log N)", "Halves search range each comparison"]
            ]
          }
        ]
      },
      {
        title: "Core Notes & Key Rules",
        blocks: mapNotesToBlocks(sheet.notes, 8)
      },
      {
        title: "Java Implementation & Core Patterns",
        blocks: [
          {
            type: "paragraph",
            text: "Key idiomatic Java implementations covering in-place reversal, Kadane's maximum subarray, Dutch National Flag 3-way sort, and spiral matrix."
          },
          ...mapExamplesToBlocks(sheet.javaExamples, ["java-c1", "java-c4", "java-c9", "java-c11", "java-c13"])
        ]
      },
      {
        title: "Dry Runs & Visual Execution Trace",
        blocks: [
          {
            type: "paragraph",
            text: "Dry run Kadane's Algorithm on nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]: reset currSum to num whenever currSum + num < num (equivalently when currSum < 0)."
          },
          {
            type: "table",
            colRatios: [0.14, 0.16, 0.24, 0.22, 0.24],
            headers: ["Index i", "nums[i]", "currSum = max(x, curr+x)", "bestSum", "Subarray Window"],
            rows: [
              ["0", "-2", "-2", "-2", "[-2]"],
              ["1", "1", "1 (reset)", "1", "[1]"],
              ["2", "-3", "-2", "1", "[1, -3]"],
              ["3", "4", "4 (reset)", "4", "[4]"],
              ["4..6", "-1, 2, 1", "3 -> 5 -> 6", "6", "[4, -1, 2, 1]"],
              ["7..8", "-5, 4", "1 -> 5", "6", "Best stays 6"]
            ]
          }
        ]
      },
      {
        title: "Tricky Cases & Common Mistakes",
        blocks: [
          {
            type: "callout",
            tone: "warning",
            title: "Array Edge Cases That Break Interview Solutions",
            items: [
              "Empty or 1-Element Array: Always guard n == 0 or n < 2 before accessing arr[1] or initializing secondMax.",
              "All-Negative Arrays in Kadane's: Never initialize maxSum = 0; initialize maxSum = nums[0] and currSum = nums[0].",
              "Rotation k > n: Always normalize k = k % n before reversing segments.",
              "Prefix Sum Overflow: Running sums of 10^5 integers up to 10^9 exceed int; use long.",
              "Modifying While Iterating: Shifting elements forward/backward in-place requires careful pointer direction."
            ]
          }
        ]
      },
      {
        title: "Pattern Recognition Guide",
        blocks: [
          {
            type: "table",
            colRatios: [0.34, 0.34, 0.32],
            headers: ["When You See...", "Reach For This Pattern", "Do NOT Use When..."],
            rows: [
              ["Sorted array + pair/triplet target", "Two Pointers (left, right)", "Array is unsorted and indices must stay original"],
              ["Contiguous subarray sum == K", "Prefix Sum + HashMap", "All numbers are positive (Sliding Window is O(1) space)"],
              ["Max/Min contiguous sum", "Kadane's Algorithm", "Non-contiguous subsequence (use DP/Greedy)"],
              ["Sort 0s, 1s, 2s in one pass", "Dutch National Flag (low/mid/high)", "More than 3 distinct categories (use Counting/Sort)"],
              ["Unsorted frequency / Two Sum", "HashMap / HashSet", "Sorted O(1) space is explicitly required"]
            ]
          }
        ]
      },
      {
        title: "Practice Progression (Levels 1 to 7)",
        blocks: [
          pickCuratedQuestions(sheet.practiceQuestions, [
            { level: 1, focus: "Traversal & Extremes", ids: ["q-largest-element", "q-sum-of-array"] },
            { level: 2, focus: "In-Place Transformations", ids: ["q-reverse-array", "q-move-zeroes"] },
            { level: 3, focus: "Set & Search Logic", ids: ["q-two-sum", "q-missing-number"] },
            { level: 4, focus: "Kadane's & Prefix Sum", ids: ["q-maximum-subarray", "q-subarray-sum-k"] },
            { level: 5, focus: "Partitioning & Two Pointers", ids: ["q-sort-colors", "q-three-sum"] },
            { level: 6, focus: "2D Matrices & Intervals", ids: ["q-spiral-matrix", "q-merge-intervals"] },
            { level: 7, focus: "Hard Interview Synthesis", ids: ["q-trapping-rain-water", "q-median-two-sorted"] }
          ])
        ]
      },
      {
        title: "Advanced Learning & Interview Insights",
        blocks: [
          {
            type: "bullets",
            items: [
              "Boyer-Moore Majority Vote: Track candidate + count in O(N) time and O(1) space when a majority (> N/2) element exists.",
              "In-Place Matrix Rotation (90 deg CW): Transpose matrix[i][j] <-> matrix[j][i], then reverse each row.",
              "Cyclic Sort / Index-as-Hash: For values in [1..N], place value v at index v - 1 to find missing/duplicate elements in O(1) space."
            ]
          }
        ]
      },
      {
        title: "Curated External Resources",
        blocks: [mapResourcesToTable(sheet.externalResources)]
      }
    ]
  };
}

function buildStringsSpec() {
  const sheet = DSA_STRINGS_SHEET;
  return {
    meta: {
      title: "Strings: Complete Learning Guide",
      shortTitle: "03. Strings — Complete Learning Guide",
      subtitle: "Immutability, String Pool, StringBuilder, Frequency Arrays, Palindromes, Sliding Window & Pattern Matching",
      category: "03. Strings",
      level: "Beginner -> Intermediate -> Interview",
      topicSummary: `${sheet.learningTopics.length} Compact Learning Topics (${sheet.trackableIds.length} Checkpoints)`,
      keywords: ["Strings", "Java", "StringBuilder", "Anagrams", "Palindrome", "KMP", "DSAverse"],
      highlights: [
        "ASCII/Unicode, String Pool memory model, immutability, and == vs .equals().",
        "Avoiding O(N^2) concatenation loops using StringBuilder and char[].",
        "Frequency counting (int[26]), anagrams, palindromes, and sliding windows.",
        "Substring search intuition (indexOf, KMP LPS, rolling hash) + Levels 1-7 practice."
      ]
    },
    sections: [
      {
        title: "Learning Roadmap",
        blocks: [
          {
            type: "paragraph",
            text: "Master Strings across these 6 structured learning topics, moving from Java's immutable memory model to frequency maps and pattern matching."
          },
          {
            type: "table",
            colRatios: [0.08, 0.36, 0.56],
            headers: ["#", "Learning Topic", "Core Mastery Goal"],
            rows: sheet.learningTopics.map((t) => [String(t.order), t.title, t.summary])
          }
        ]
      },
      {
        title: "Introduction & Concept Analysis",
        blocks: [
          {
            type: "paragraph",
            text: "In Java, a String is an immutable sequence of UTF-16 characters. Because a String cannot change after creation, Java can safely share string literals inside the String Constant Pool and cache hash codes for HashMap keys."
          },
          {
            type: "table",
            colRatios: [0.28, 0.22, 0.5],
            headers: ["Operation", "Complexity", "Explanation"],
            rows: [
              ["s.charAt(i) / s.length()", "O(1)", "Direct backing array access & cached length"],
              ["s += ch inside a loop (N times)", "O(N^2) total", "Creates a new String and copies all chars each step"],
              ["StringBuilder.append(ch) (N times)", "O(N) total", "Mutates internal resizable char/byte buffer"],
              ["int[26] frequency count", "O(N) time, O(1) space", "Fixed 26-slot array for lowercase English letters"]
            ]
          }
        ]
      },
      {
        title: "Core Notes & Memory Rules",
        blocks: mapNotesToBlocks(sheet.notes, 8)
      },
      {
        title: "Java Implementation & Syntax Examples",
        blocks: [
          {
            type: "paragraph",
            text: "Essential Java string patterns: StringBuilder construction, frequency arrays, palindrome two-pointer check, and sliding window substring tracking."
          },
          ...mapExamplesToBlocks(sheet.javaExamples, ["str-j1", "str-j6", "str-j11", "str-j15", "str-j19"])
        ]
      },
      {
        title: "Dry Runs & Visual Execution Trace",
        blocks: [
          {
            type: "paragraph",
            text: "Dry run Valid Anagram using int[26] balance array on s = \"anagram\", t = \"nagaram\": increment for s[i], decrement for t[i], then verify every slot is 0."
          },
          {
            type: "table",
            colRatios: [0.14, 0.16, 0.16, 0.54],
            headers: ["Step i", "s[i] (+1)", "t[i] (-1)", "Non-zero counts after step"],
            rows: [
              ["0", "'a'", "'n'", "a:+1, n:-1"],
              ["1", "'n'", "'a'", "a:0, n:0"],
              ["2", "'a'", "'g'", "a:+1, g:-1"],
              ["3", "'g'", "'a'", "a:0, g:0"],
              ["4..6", "'r','a','m'", "'r','a','m'", "All 26 slots == 0 -> Valid Anagram!"]
            ]
          }
        ]
      },
      {
        title: "Tricky Cases & Common Mistakes",
        blocks: [
          {
            type: "callout",
            tone: "warning",
            title: "String Pitfalls in Java",
            items: [
              "Using == instead of .equals(): == compares object references; new String(\"abc\") == \"abc\" is FALSE!",
              "String Concatenation in Loops: s = s + c inside a loop degrades O(N) algorithms to O(N^2) TLE. Use StringBuilder.",
              "Null vs Empty: Always check s == null || s.isEmpty() before s.charAt(0).",
              "ASCII Assumptions: 'c' - 'a' only works for lowercase 'a'..'z'. For mixed ASCII/Unicode, use int[128] or HashMap<Character, Integer>.",
              "length vs length(): Arrays use arr.length (field); Strings use s.length() (method)."
            ]
          }
        ]
      },
      {
        title: "Pattern Recognition Guide",
        blocks: [
          {
            type: "table",
            colRatios: [0.34, 0.34, 0.32],
            headers: ["Problem Cue", "Pattern to Apply", "Key Invariant"],
            rows: [
              ["Anagrams / Permutations", "int[26] frequency match", "Order does not matter; counts must match"],
              ["Palindrome check / Longest pal", "Two Pointers / Expand Center", "s[left] == s[right] symmetrically"],
              ["Longest substring with constraint", "Sliding Window + freq map", "Expand right; shrink left while invalid"],
              ["Group anagrams together", "Canonical key + HashMap", "Sorted string or #count signature as key"],
              ["Substring search in O(N+M)", "KMP (LPS) or Rolling Hash", "Reuse matched prefix instead of backtracking i"]
            ]
          }
        ]
      },
      {
        title: "Practice Progression (Levels 1 to 7)",
        blocks: [
          pickCuratedQuestions(sheet.practiceQuestions, [
            { level: 1, focus: "Basics & Cleaning", ids: ["sq-detect-capital", "sq-rem-spaces"] },
            { level: 2, focus: "Reversal & Two Pointers", ids: ["sq-reverse-string", "sq-valid-palindrome"] },
            { level: 3, focus: "Frequency & Anagrams", ids: ["sq-valid-anagram", "sq-first-unique-char"] },
            { level: 4, focus: "Prefix & Grouping", ids: ["sq-longest-common-prefix", "sq-group-anagrams"] },
            { level: 5, focus: "Sliding Window Substrings", ids: ["sq-longest-substr-norep", "sq-find-all-anagrams"] },
            { level: 6, focus: "Palindromes & Parsing", ids: ["sq-longest-pal-substr", "sq-decode-string"] },
            { level: 7, focus: "Hard Matching & String DP", ids: ["sq-min-window", "sq-edit-distance"] }
          ])
        ]
      },
      {
        title: "Advanced Learning & Interview Insights",
        blocks: [
          {
            type: "bullets",
            items: [
              "KMP (Knuth-Morris-Pratt): Precomputes Longest Prefix Suffix (LPS) in O(M) so pattern search never moves the text pointer backward -> O(N + M) worst-case.",
              "Rabin-Karp Rolling Hash: Slides a polynomial hash window across the text in O(1) per step; ideal for multi-pattern or repeated-substring detection.",
              "Bridge to Tries & DP: Prefix trees (Tries) optimize dictionary autocomplete, while 2D String DP solves Edit Distance and Wildcard/Regex Matching."
            ]
          }
        ]
      },
      {
        title: "Curated External Resources",
        blocks: [mapResourcesToTable(sheet.externalResources)]
      }
    ]
  };
}

function buildPilotSpecs() {
  return [
    { ...PILOT_PDF_CATALOG[0], spec: buildFundamentalsSpec() },
    { ...PILOT_PDF_CATALOG[1], spec: buildArraysSpec() },
    { ...PILOT_PDF_CATALOG[2], spec: buildStringsSpec() }
  ];
}

async function generateAllPilotPdfs({
  outputDir = path.join(__dirname, "public", "learning-pdfs")
} = {}) {
  const entries = buildPilotSpecs();
  const results = [];
  for (const entry of entries) {
    const outPath = path.join(outputDir, entry.filename);
    const res = await generateStudyGuidePdf(entry.spec, outPath);
    results.push({
      topicId: entry.topicId,
      filename: entry.filename,
      url: entry.url,
      title: entry.title,
      ...res
    });
  }
  return results;
}

module.exports = {
  PILOT_PDF_CATALOG,
  buildPilotSpecs,
  generateAllPilotPdfs
};
