"use strict";

/**
 * DSAverse — Module 6: Personalized Learning & Adaptive DSA Coach Engine
 *
 * Responsibilities:
 * 1. Extensible DSA Concept Taxonomy & Pattern Mapping.
 * 2. Multi-Signal Concept Mastery Estimation (Not Started -> Strong).
 * 3. Recurring Mistake Aggregation & Retrospective Diagnostics.
 * 4. Adaptive Spaced-Repetition Revision Scheduler.
 * 5. Explainable Recommendation Engine Grounded in Actual Activity Evidence.
 * 6. AI Guided Teaching & Progressive Hint Generation (Hints 1-3 & Full Walkthrough).
 */

const { effectiveActivityDate } = require("./activity-date");
const { resolveDifficulty } = require("./daily-activity-helper");
const {
  CURRICULUM_TOPICS,
  VERIFIED_PRACTICE_PROBLEMS,
  TOPIC_TO_VISUALIZER,
  listConceptCatalog,
  getConceptCatalogEntry,
  resolveCatalogId
} = require("./learning-content-catalog");

const CONCEPT_TAXONOMY = {
  "arrays-hashing": {
    id: "arrays-hashing",
    title: "Arrays & Hashing",
    category: "Foundation",
    order: 1,
    prerequisites: [],
    description: "Frequency counters, hash maps, hash sets, and basic array indexing.",
    keywords: ["array", "hash", "frequency", "map", "set", "two sum", "contains duplicate", "anagram", "hashing"]
  },
  "two-pointers": {
    id: "two-pointers",
    title: "Two Pointers",
    category: "Linear Patterns",
    order: 2,
    prerequisites: ["arrays-hashing"],
    description: "Opposite-end converging pointers, collision pointers, and in-place partitions.",
    keywords: ["two pointer", "two-pointer", "opposite pointer", "in-place", "collision", "palindrome", "three sum", "sorted two sum"]
  },
  "sliding-window": {
    id: "sliding-window",
    title: "Sliding Window",
    category: "Linear Patterns",
    order: 3,
    prerequisites: ["two-pointers", "arrays-hashing"],
    description: "Dynamic contiguous subarray/substring tracking with window expansion and contraction.",
    keywords: ["sliding window", "window", "longest substring", "contiguous", "subarray", "at most k", "minimum window"]
  },
  "prefix-sum": {
    id: "prefix-sum",
    title: "Prefix Sum",
    category: "Linear Patterns",
    order: 4,
    prerequisites: ["arrays-hashing"],
    description: "Running cumulative totals for O(1) range sum queries and subarray sum invariants.",
    keywords: ["prefix sum", "prefix", "running sum", "range sum", "difference array", "subarray sum"]
  },
  "binary-search": {
    id: "binary-search",
    title: "Binary Search",
    category: "Divide & Conquer",
    order: 5,
    prerequisites: ["arrays-hashing"],
    description: "Logarithmic interval reduction on monotonically sorted search spaces.",
    keywords: ["binary search", "logarithmic", "bisect", "sorted array", "middle pointer", "upper bound", "lower bound"]
  },
  "binary-search-on-answer": {
    id: "binary-search-on-answer",
    title: "Binary Search on Answer Space",
    category: "Divide & Conquer",
    order: 6,
    prerequisites: ["binary-search"],
    description: "Applying monotonicity over candidate answer values with feasibility predicates.",
    keywords: ["binary search on answer", "koko", "eating bananas", "ship packages", "capacity", "feasibility predicate", "monotonic predicate"]
  },
  "linked-lists": {
    id: "linked-lists",
    title: "Linked Lists",
    category: "Linear Data Structures",
    order: 7,
    prerequisites: ["arrays-hashing"],
    description: "Singly and doubly linked nodes, fast/slow pointer cycle detection, in-place reversal.",
    keywords: ["linked list", "list node", "dummy head", "sentinel", "fast and slow", "cycle detection", "reverse list"]
  },
  "recursion": {
    id: "recursion",
    title: "Recursion & Divide and Conquer",
    category: "Foundation",
    order: 8,
    prerequisites: [],
    description: "Self-referential function calls with base cases and inductive subproblem breakdown.",
    keywords: ["recursion", "recursive", "base case", "divide and conquer", "call stack"]
  },
  "trees": {
    id: "trees",
    title: "Trees & Binary Search Trees",
    category: "Hierarchical Structures",
    order: 9,
    prerequisites: ["recursion"],
    description: "Binary search tree invariants, tree traversals (DFS/BFS), and recursive subtree processing.",
    keywords: ["tree", "binary tree", "bst", "inorder", "preorder", "postorder", "lowest common ancestor", "tree depth"]
  },
  "dfs-bfs": {
    id: "dfs-bfs",
    title: "DFS / BFS Graph Traversal",
    category: "Non-Linear Patterns",
    order: 10,
    prerequisites: ["recursion", "trees"],
    description: "Depth-first recursive exploration, breadth-first queue level-order search, grid flood-fill.",
    keywords: ["dfs", "bfs", "depth first", "breadth first", "graph", "grid", "number of islands", "flood fill", "shortest path"]
  },
  "dynamic-programming": {
    id: "dynamic-programming",
    title: "Dynamic Programming",
    category: "Optimization",
    order: 11,
    prerequisites: ["recursion", "arrays-hashing"],
    description: "Overlapping subproblems, optimal substructure, memoization, and state-transition equations.",
    keywords: ["dynamic programming", "dp", "memoization", "tabulation", "climbing stairs", "house robber", "coin change", "knapsack", "subsequence"]
  },
  "monotonic-stack": {
    id: "monotonic-stack",
    title: "Monotonic Stack",
    category: "Specialized Structures",
    order: 12,
    prerequisites: ["arrays-hashing"],
    description: "Strictly increasing or decreasing stacks to find next greater or previous smaller elements in linear time.",
    keywords: ["monotonic stack", "daily temperatures", "next greater element", "histogram", "stock span", "decreasing stack"]
  },
  "heaps-priority-queues": {
    id: "heaps-priority-queues",
    title: "Heaps & Priority Queues",
    category: "Specialized Structures",
    order: 13,
    prerequisites: ["trees"],
    description: "Min-heaps and max-heaps for constant-time minimum/maximum access and top-K elements.",
    keywords: ["heap", "priority queue", "min heap", "max heap", "kth largest", "top k", "merge k sorted"]
  },
  "backtracking": {
    id: "backtracking",
    title: "Backtracking",
    category: "Exhaustive Search",
    order: 14,
    prerequisites: ["recursion"],
    description: "Systematic state exploration with decision branch pruning, subsets, and permutations.",
    keywords: ["backtracking", "permutations", "combinations", "subsets", "n-queens", "sudoku", "word search"]
  },
  "greedy": {
    id: "greedy",
    title: "Greedy Algorithms",
    category: "Optimization",
    order: 15,
    prerequisites: ["arrays-hashing"],
    description: "Making locally optimal choices at each step to reach a global optimum.",
    keywords: ["greedy", "local optimum", "interval scheduling", "gas station", "jump game"]
  }
};

const MASTERY_LEVELS = {
  NOT_STARTED: "Not Started",
  LEARNING: "Learning",
  DEVELOPING: "Developing",
  PROFICIENT: "Proficient",
  STRONG: "Strong"
};

const REVISION_INTERVALS_DAYS = [1, 3, 7, 14, 30];

/**
 * Normalizes text for keyword matching.
 */
function normalizeText(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const KNOWN_PROBLEM_CONCEPT_MAP = (() => {
  const map = {};
  for (const prob of VERIFIED_PRACTICE_PROBLEMS) {
    if (!prob.slug || !Array.isArray(prob.topics) || !prob.topics.length) continue;
    const taxIds = new Set();
    for (const topicId of prob.topics) {
      const tMeta = CURRICULUM_TOPICS[topicId];
      if (tMeta?.taxonomyId && CONCEPT_TAXONOMY[tMeta.taxonomyId]) {
        taxIds.add(tMeta.taxonomyId);
      } else if (CONCEPT_TAXONOMY[topicId]) {
        taxIds.add(topicId);
      }
    }
    if (taxIds.size > 0) {
      map[prob.slug] = Array.from(taxIds)[0];
    }
  }
  return map;
})();

const KNOWN_PROBLEM_CURRICULUM_MAP = (() => {
  const map = {};
  for (const prob of VERIFIED_PRACTICE_PROBLEMS) {
    if (prob.slug && Array.isArray(prob.topics)) {
      map[prob.slug] = prob.topics.slice();
    }
  }
  return map;
})();

function toIstActivityDate(timeMs, fallbackDate = null) {
  if (fallbackDate && /^\d{4}-\d{2}-\d{2}$/.test(String(fallbackDate))) {
    return String(fallbackDate);
  }
  if (!Number.isFinite(timeMs) || timeMs <= 0) return null;
  try {
    return effectiveActivityDate(Math.floor(timeMs / 1000));
  } catch {
    return null;
  }
}

/**
 * Detects curriculum topic IDs (19 curriculum topics) for a problem/review/submission.
 */
function detectCurriculumTopicsForProblem({ problemTitle = "", problemSlug = "", tags = [], analysisConcepts = [] } = {}) {
  const detected = new Set();
  const normalizedSlug = String(problemSlug || "").trim().toLowerCase();
  if (normalizedSlug && KNOWN_PROBLEM_CURRICULUM_MAP[normalizedSlug]) {
    for (const id of KNOWN_PROBLEM_CURRICULUM_MAP[normalizedSlug]) {
      detected.add(id);
    }
  }

  const tagTexts = Array.isArray(tags)
    ? tags.map(t => typeof t === "string" ? t : (t?.name || t?.slug || "")).filter(Boolean)
    : [];

  const searchBag = [
    normalizeText(problemTitle),
    normalizeText(problemSlug),
    ...tagTexts.map(t => normalizeText(t)),
    ...analysisConcepts.map(c => normalizeText(c))
  ].join(" ");

  for (const [topicId, meta] of Object.entries(CURRICULUM_TOPICS)) {
    const match = (meta.keywords || []).some(kw => searchBag.includes(kw))
      || searchBag.includes(normalizeText(meta.title))
      || searchBag.includes(normalizeText(topicId));
    if (match) {
      detected.add(topicId);
    }
  }

  if (detected.size === 0 && (searchBag.includes("arrays hashing") || searchBag.includes("hash"))) {
    detected.add("hashmap");
  }

  return Array.from(detected);
}

/**
 * Normalizes a submission record from either dailySubmissionsV2 or leetcodeSubmissions.
 */
function normalizeSubmissionRecord(sub = {}, problemMetadataMap = {}) {
  const problemSlug = String(sub.problemSlug || sub.titleSlug || sub.problemIdentifier || "").trim().toLowerCase();
  const problemTitle = sub.problemTitle || sub.title || "";
  const verdictRaw = String(sub.verdict || sub.statusDisplay || "").trim();
  const verdictLower = verdictRaw.toLowerCase();
  const isAccepted = verdictLower === "accepted" || verdictLower === "ac";
  const timestamp = sub.submittedAt || sub.createdAt || sub.timestamp || sub.activityDate || null;
  let parsedTime = 0;
  if (typeof timestamp === "number") {
    parsedTime = timestamp > 1e12 ? timestamp : timestamp * 1000;
  } else if (timestamp) {
    const t = new Date(timestamp).getTime();
    parsedTime = Number.isFinite(t) ? t : 0;
  }
  const cleanSlug = problemSlug || (problemTitle ? normalizeText(problemTitle).replace(/\s+/g, "-") : "unknown");
  const cachedMeta = cleanSlug && problemMetadataMap ? problemMetadataMap[cleanSlug] : null;
  const resolvedDiff = resolveDifficulty(cleanSlug, sub.difficulty || cachedMeta?.difficulty || null);
  const rawTags = Array.isArray(sub.topicTags) ? sub.topicTags
    : (Array.isArray(sub.tags) ? sub.tags
      : (Array.isArray(cachedMeta?.topicTags) ? cachedMeta.topicTags : []));

  return {
    submissionId: sub.submissionId ? String(sub.submissionId) : null,
    problemSlug: cleanSlug,
    problemTitle: problemTitle || cachedMeta?.title || cleanSlug || "Unknown Problem",
    verdict: verdictRaw || (isAccepted ? "Accepted" : "Attempted"),
    isAccepted,
    difficulty: resolvedDiff,
    language: sub.language || sub.lang || null,
    timeMs: parsedTime,
    activityDate: toIstActivityDate(parsedTime, sub.activityDate || null),
    tags: rawTags
  };
}

/**
 * Checks whether an AI review record represents a verified passing solution.
 */
function isReviewSolved(review = {}) {
  const status = String(review.analysis?.correctnessStatus || "").toLowerCase();
  const hasMistake = review.analysis?.mistakeDiagnosis?.hasMistake;
  if (status === "correct") return true;
  if (status && status !== "correct" && status !== "optimal") return false;
  return hasMistake === false;
}

/**
 * Detects relevant concept IDs from problem metadata, review tags, or code snippets.
 */
function detectConceptsForProblem({ problemTitle = "", problemSlug = "", tags = [], analysisConcepts = [], codeText = "" } = {}) {
  const detected = new Set();
  const normalizedSlug = String(problemSlug || "").trim().toLowerCase();
  if (normalizedSlug && KNOWN_PROBLEM_CONCEPT_MAP[normalizedSlug]) {
    detected.add(KNOWN_PROBLEM_CONCEPT_MAP[normalizedSlug]);
  }

  const searchBag = [
    normalizeText(problemTitle),
    normalizeText(problemSlug),
    ...tags.map(t => normalizeText(t)),
    ...analysisConcepts.map(c => normalizeText(c))
  ].join(" ");

  for (const [conceptId, conceptMeta] of Object.entries(CONCEPT_TAXONOMY)) {
    const matchesKeyword = conceptMeta.keywords.some(kw => searchBag.includes(kw))
      || searchBag.includes(normalizeText(conceptMeta.title))
      || searchBag.includes(normalizeText(conceptId));
    if (matchesKeyword) {
      detected.add(conceptId);
    }
  }

  // Conservative fallback: match basic array/hash words, otherwise classify as general-dsa
  // rather than artificially inflating arrays-hashing.
  if (detected.size === 0) {
    if (searchBag.includes("sum") || searchBag.includes("array") || searchBag.includes("duplicate") || searchBag.includes("hash")) {
      detected.add("arrays-hashing");
    } else {
      detected.add("general-dsa");
    }
  }

  return Array.from(detected);
}

/**
 * Categorizes mistake diagnoses into standardized buckets.
 */
function normalizeMistakeCategory(title = "", detail = "") {
  const text = `${title} ${detail}`.toLowerCase();
  if (text.includes("boundary") || text.includes("out of bound") || text.includes("index") || text.includes("off-by-one") || text.includes("off by one") || text.includes("overflow")) {
    return "boundary-condition";
  }
  if (text.includes("time limit") || text.includes("tle") || text.includes("exponential") || text.includes("quadratic") || text.includes("nested loop") || text.includes("time complexity")) {
    return "time-complexity";
  }
  if (text.includes("memory") || text.includes("space limit") || text.includes("space complexity") || text.includes("heap out")) {
    return "space-complexity";
  }
  if (text.includes("null") || text.includes("undefined") || text.includes("pointer") || text.includes("dereference")) {
    return "null-pointer";
  }
  if (text.includes("infinite") || text.includes("never terminates") || text.includes("cycle")) {
    return "infinite-loop";
  }
  if (text.includes("algorithm") || text.includes("wrong approach") || text.includes("greedy fail") || text.includes("suboptimal approach")) {
    return "algorithm-selection";
  }
  if (text.includes("compil") || text.includes("syntax") || text.includes("type error")) {
    return "syntax-compilation";
  }
  return "algorithmic-logic";
}

/**
 * Calculates concept mastery across the taxonomy.
 */
function calculateConceptMastery({ reviews = [], executions = [], submissions = [], revisions = [], conceptActivity = [], now = new Date() }) {
  const masteryMap = {};
  const currentTime = now instanceof Date ? now.getTime() : new Date(now).getTime();

  // Group revision completions per concept
  const revisionsCompletedByConcept = {};
  for (const rev of revisions) {
    if (!rev.conceptId) continue;
    revisionsCompletedByConcept[rev.conceptId] = (revisionsCompletedByConcept[rev.conceptId] || 0) + 1;
  }

  // Group explicit concept page study / doubt interactions
  const activityByConcept = {};
  for (const act of conceptActivity) {
    if (!act.conceptId) continue;
    if (!activityByConcept[act.conceptId]) {
      activityByConcept[act.conceptId] = { count: 0, lastTime: 0 };
    }
    activityByConcept[act.conceptId].count += 1;
    const t = act.createdAt ? new Date(act.createdAt).getTime() : 0;
    if (t > activityByConcept[act.conceptId].lastTime) {
      activityByConcept[act.conceptId].lastTime = t;
    }
  }

  // Initialize all concepts
  for (const [id, meta] of Object.entries(CONCEPT_TAXONOMY)) {
    masteryMap[id] = {
      id,
      title: meta.title,
      category: meta.category,
      order: meta.order,
      prerequisites: meta.prerequisites,
      description: meta.description,
      attemptedProblemSlugs: new Set(),
      solvedProblemSlugs: new Set(),
      executionsCount: 0,
      executionsPassed: 0,
      mistakesCount: 0,
      revisionsCompleted: revisionsCompletedByConcept[id] || 0,
      studiedCount: activityByConcept[id]?.count || 0,
      lastActivityTime: activityByConcept[id]?.lastTime || 0,
      score: 0,
      level: MASTERY_LEVELS.NOT_STARTED,
      rationale: "No recorded activity yet for this concept."
    };
  }

  // 1. Process Reviews
  for (const review of reviews) {
    const pSlug = review.problemSlug || "unknown";
    const pTitle = review.problemTitle || "";
    const analysisConcepts = review.analysis?.concepts || [];
    const concepts = detectConceptsForProblem({ problemTitle: pTitle, problemSlug: pSlug, analysisConcepts });
    const reviewTime = review.createdAt ? new Date(review.createdAt).getTime() : 0;
    const isAccepted = isReviewSolved(review);
    const hasMistake = Boolean(review.analysis?.mistakeDiagnosis?.hasMistake);

    for (const cId of concepts) {
      if (!masteryMap[cId]) continue;
      masteryMap[cId].attemptedProblemSlugs.add(pSlug);
      if (isAccepted) {
        masteryMap[cId].solvedProblemSlugs.add(pSlug);
      }
      if (hasMistake) {
        masteryMap[cId].mistakesCount += 1;
      }
      if (reviewTime > masteryMap[cId].lastActivityTime) {
        masteryMap[cId].lastActivityTime = reviewTime;
      }
    }
  }

  // 2. Process Executions
  for (const exec of executions) {
    const pSlug = exec.problemSlug || "unknown";
    const concepts = detectConceptsForProblem({ problemSlug: pSlug });
    const execTime = exec.createdAt ? new Date(exec.createdAt).getTime() : 0;
    const isPassed = exec.status === "passed";

    for (const cId of concepts) {
      if (!masteryMap[cId]) continue;
      masteryMap[cId].attemptedProblemSlugs.add(pSlug);
      masteryMap[cId].executionsCount += 1;
      if (isPassed) {
        masteryMap[cId].executionsPassed += 1;
        masteryMap[cId].solvedProblemSlugs.add(pSlug);
      }
      if (execTime > masteryMap[cId].lastActivityTime) {
        masteryMap[cId].lastActivityTime = execTime;
      }
    }
  }

  // 3. Process Submissions (dailySubmissionsV2 & leetcodeSubmissions)
  for (const rawSub of submissions) {
    const sub = normalizeSubmissionRecord(rawSub);
    const concepts = detectConceptsForProblem({
      problemTitle: sub.problemTitle,
      problemSlug: sub.problemSlug,
      tags: sub.tags
    });

    for (const cId of concepts) {
      if (!masteryMap[cId]) continue;
      masteryMap[cId].attemptedProblemSlugs.add(sub.problemSlug);
      if (sub.isAccepted) {
        masteryMap[cId].solvedProblemSlugs.add(sub.problemSlug);
      }
      if (sub.timeMs > masteryMap[cId].lastActivityTime) {
        masteryMap[cId].lastActivityTime = sub.timeMs;
      }
    }
  }

  // 4. Compute Conservative Scores, Levels & Clear Learning Stages
  const result = {};
  for (const [id, item] of Object.entries(masteryMap)) {
    const catalogEntry = getConceptCatalogEntry(id);
    const attempts = item.attemptedProblemSlugs.size;
    const solved = item.solvedProblemSlugs.size;
    const execCount = item.executionsCount;
    const execPassRate = execCount > 0 ? (item.executionsPassed / execCount) : (attempts > 0 && solved > 0 ? 1 : 0);
    const mistakes = item.mistakesCount;
    const studiedCount = item.studiedCount;
    const revisionsCompleted = item.revisionsCompleted;

    if (attempts === 0 && execCount === 0 && studiedCount === 0) {
      result[id] = {
        id,
        title: item.title,
        category: item.category,
        order: item.order,
        prerequisites: item.prerequisites,
        description: item.description,
        level: MASTERY_LEVELS.NOT_STARTED,
        masteryStatusLabel: "Not started",
        score: 0,
        attemptsCount: 0,
        solvedCount: 0,
        executionPassRate: 0,
        mistakesCount: 0,
        revisionsCompleted: 0,
        studiedCount: 0,
        stages: {
          studied: false,
          practiced: false,
          solvedAny: false,
          understands: false,
          mastered: false
        },
        hasNotes: Boolean(catalogEntry?.hasNotes),
        hasVideos: Boolean(catalogEntry?.hasVideos),
        practiceCount: catalogEntry?.practiceProblems?.length || 0,
        lastPracticed: null,
        daysSinceLastPractice: null,
        rationale: "Not started yet."
      };
      continue;
    }

    if (attempts === 0 && execCount === 0 && studiedCount > 0) {
      const studyScore = Math.min(18, studiedCount * 6);
      result[id] = {
        id,
        title: item.title,
        category: item.category,
        order: item.order,
        prerequisites: item.prerequisites,
        description: item.description,
        level: MASTERY_LEVELS.LEARNING,
        masteryStatusLabel: "Studying concept",
        score: studyScore,
        attemptsCount: 0,
        solvedCount: 0,
        executionPassRate: 0,
        mistakesCount: 0,
        revisionsCompleted,
        studiedCount,
        stages: {
          studied: true,
          practiced: false,
          solvedAny: false,
          understands: false,
          mastered: false
        },
        hasNotes: Boolean(catalogEntry?.hasNotes),
        hasVideos: Boolean(catalogEntry?.hasVideos),
        practiceCount: catalogEntry?.practiceProblems?.length || 0,
        lastPracticed: item.lastActivityTime > 0 ? new Date(item.lastActivityTime).toISOString() : null,
        daysSinceLastPractice: item.lastActivityTime > 0 ? Math.floor(Math.max(0, currentTime - item.lastActivityTime) / 86400000) : null,
        rationale: `Opened concept study space (${studiedCount} interaction(s)); solve practice problems next to verify understanding.`
      };
      continue;
    }

    // Distinct problem breadth prevents 1 solved problem from jumping to 100% or Strong
    const volumePoints = solved >= 3
      ? 35
      : (solved === 2 ? 25 : (solved === 1 ? 15 : Math.min(12, attempts * 6)));

    const accuracyRatio = attempts > 0 ? Math.min(1, solved / attempts) : (execCount > 0 && item.executionsPassed > 0 ? 1 : 0);
    const accuracyPoints = Math.round(accuracyRatio * 35);
    const execPoints = Math.round(execPassRate * 25);
    const revisionBonus = Math.min(10, revisionsCompleted * 5);
    const mistakePenalty = Math.min(25, mistakes * 6);

    const rawScore = Math.max(5, volumePoints + accuracyPoints + execPoints + revisionBonus - mistakePenalty);

    let recencyFactor = 1.0;
    let daysSinceLast = 0;
    if (item.lastActivityTime > 0) {
      const diffMs = Math.max(0, currentTime - item.lastActivityTime);
      daysSinceLast = Math.floor(diffMs / 86400000);
      if (daysSinceLast > 30) recencyFactor = 0.60;
      else if (daysSinceLast > 14) recencyFactor = 0.75;
      else if (daysSinceLast > 7) recencyFactor = 0.90;
    }

    let finalScore = Math.min(100, Math.round(rawScore * recencyFactor));

    // Strict anti-inflation caps based on verified distinct solved problems
    if (solved === 0) {
      finalScore = Math.min(34, finalScore);
    } else if (solved === 1) {
      finalScore = Math.min(48, finalScore);
    } else if (solved === 2 && mistakes > 0) {
      finalScore = Math.min(64, finalScore);
    }

    let level = MASTERY_LEVELS.LEARNING;
    if (finalScore >= 85 && solved >= 3 && mistakes <= 1) {
      level = MASTERY_LEVELS.STRONG;
    } else if (finalScore >= 65 && solved >= 2) {
      level = MASTERY_LEVELS.PROFICIENT;
    } else if (finalScore >= 35 && solved >= 1) {
      level = MASTERY_LEVELS.DEVELOPING;
    } else {
      level = MASTERY_LEVELS.LEARNING;
    }

    const stages = {
      studied: studiedCount > 0 || attempts > 0 || execCount > 0,
      practiced: attempts > 0 || execCount > 0,
      solvedAny: solved > 0,
      understands: (solved >= 2 && mistakes === 0) || (solved >= 2 && finalScore >= 65),
      mastered: level === MASTERY_LEVELS.STRONG
    };

    const masteryStatusLabel = stages.mastered
      ? "Mastered"
      : (stages.understands
        ? "Understands"
        : (stages.solvedAny ? "Practiced" : (stages.practiced ? "Practicing" : "Studying concept")));

    let rationale = "";
    if (level === MASTERY_LEVELS.STRONG) {
      rationale = `Strong command across ${solved} solved problem(s) with reliable execution and spaced review.`;
    } else if (level === MASTERY_LEVELS.PROFICIENT) {
      rationale = `Solid progress with ${solved} solved problem(s). Solve one more variation cleanly to reach Mastered.`;
    } else if (level === MASTERY_LEVELS.DEVELOPING) {
      rationale = `Solved ${solved} of ${attempts} attempted problem(s). Practice additional variations to confirm concept understanding.`;
    } else {
      rationale = `${attempts} attempted problem(s) so far with ${mistakes} recorded mistake(s). Review core invariants and try a guided problem.`;
    }

    result[id] = {
      id,
      title: item.title,
      category: item.category,
      order: item.order,
      prerequisites: item.prerequisites,
      description: item.description,
      level,
      masteryStatusLabel,
      score: finalScore,
      attemptsCount: attempts,
      solvedCount: solved,
      executionPassRate: Math.round(execPassRate * 100),
      mistakesCount: mistakes,
      revisionsCompleted,
      studiedCount,
      stages,
      hasNotes: Boolean(catalogEntry?.hasNotes),
      hasVideos: Boolean(catalogEntry?.hasVideos),
      practiceCount: catalogEntry?.practiceProblems?.length || 0,
      lastPracticed: item.lastActivityTime > 0 ? new Date(item.lastActivityTime).toISOString() : null,
      daysSinceLastPractice: item.lastActivityTime > 0 ? daysSinceLast : null,
      rationale
    };
  }

  return result;
}

/**
 * Aggregates recurring mistakes across student reviews and links each to its problem & concept.
 */
function aggregateRecurringMistakes({ reviews = [] }) {
  const categoryMap = {};

  for (const review of reviews) {
    const diagnosis = review.analysis?.mistakeDiagnosis;
    if (!diagnosis || !diagnosis.hasMistake) continue;

    const detailText = diagnosis.detail || diagnosis.explanation || "";
    const counterExampleText = diagnosis.counterExample || diagnosis.counterexample || null;
    const suggestedFixText = diagnosis.suggestedFix || diagnosis.suggestion || null;

    const category = normalizeMistakeCategory(diagnosis.title, detailText);
    const pSlug = review.problemSlug || "unknown";
    const pTitle = review.problemTitle || pSlug;
    const concepts = detectConceptsForProblem({
      problemTitle: pTitle,
      problemSlug: pSlug,
      analysisConcepts: review.analysis?.concepts || []
    }).filter(id => id !== "general-dsa");
    const primaryConceptId = concepts[0] || "arrays-hashing";
    const primaryConceptTitle = CONCEPT_TAXONOMY[primaryConceptId]?.title || primaryConceptId;

    if (!categoryMap[category]) {
      categoryMap[category] = {
        category,
        title: diagnosis.title || "Implementation Mistake",
        count: 0,
        conceptId: primaryConceptId,
        conceptTitle: primaryConceptTitle,
        problemSlugs: new Set(),
        samples: [],
        counterExamples: [],
        suggestedFixes: []
      };
    }

    categoryMap[category].count += 1;
    categoryMap[category].problemSlugs.add(pSlug);

    if (categoryMap[category].samples.length < 3) {
      categoryMap[category].samples.push({
        problemSlug: pSlug,
        problemTitle: pTitle,
        conceptId: primaryConceptId,
        conceptTitle: primaryConceptTitle,
        title: diagnosis.title || "Implementation Mistake",
        detail: detailText,
        counterExample: counterExampleText,
        suggestedFix: suggestedFixText,
        date: review.createdAt || null
      });
    }

    if (counterExampleText && !categoryMap[category].counterExamples.includes(counterExampleText)) {
      categoryMap[category].counterExamples.push(counterExampleText);
    }
    if (suggestedFixText && !categoryMap[category].suggestedFixes.includes(suggestedFixText)) {
      categoryMap[category].suggestedFixes.push(suggestedFixText);
    }
  }

  const allMistakes = Object.values(categoryMap).map(item => ({
    category: item.category,
    title: item.title,
    count: item.count,
    conceptId: item.conceptId,
    conceptTitle: item.conceptTitle,
    problemSlugs: Array.from(item.problemSlugs),
    isRecurring: item.count >= 2,
    severity: item.count >= 3 ? "high" : (item.count >= 2 ? "medium" : "low"),
    samples: item.samples,
    counterExample: item.counterExamples[0] || null,
    suggestedFix: item.suggestedFixes[0] || null
  })).sort((a, b) => b.count - a.count);

  const recurringMistakes = allMistakes.filter(m => m.isRecurring);

  return {
    recurringMistakes,
    allMistakes,
    hasRecurring: recurringMistakes.length > 0
  };
}

/**
 * Calculates spaced-repetition revision schedules for practiced concepts.
 */
function calculateRevisionSchedule({ mastery = {}, revisions = [], now = new Date() }) {
  const currentTime = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const scheduleItems = [];

  // Group revisions by conceptId to find latest completion
  const revisionByConcept = {};
  for (const rev of revisions) {
    if (!rev.conceptId) continue;
    const revTime = rev.completedAt ? new Date(rev.completedAt).getTime() : 0;
    if (!revisionByConcept[rev.conceptId] || revTime > revisionByConcept[rev.conceptId].time) {
      revisionByConcept[rev.conceptId] = {
        count: (revisionByConcept[rev.conceptId]?.count || 0) + 1,
        time: revTime,
        lastOutcome: rev.outcome || "completed"
      };
    } else {
      revisionByConcept[rev.conceptId].count += 1;
    }
  }

  for (const [conceptId, cData] of Object.entries(mastery)) {
    // Only schedule concepts that the student has actually practiced
    if (cData.attemptsCount === 0 && (!cData.score || cData.score === 0)) continue;

    const revInfo = revisionByConcept[conceptId] || { count: 0, time: 0 };
    const revCount = revInfo.count;
    const intervalTierIndex = Math.min(revCount, REVISION_INTERVALS_DAYS.length - 1);
    const intervalDays = REVISION_INTERVALS_DAYS[intervalTierIndex];

    // Reference time is last revision time if available, otherwise last practice time
    const lastPracticeTime = cData.lastPracticed ? new Date(cData.lastPracticed).getTime() : currentTime;
    const referenceTime = revInfo.time > 0 ? revInfo.time : lastPracticeTime;
    const dueDateMs = referenceTime + (intervalDays * 86400000);
    const diffDays = Math.ceil((dueDateMs - currentTime) / 86400000);

    let status = "upcoming";
    if (diffDays <= 0) {
      status = "due";
    } else if (diffDays <= 3) {
      status = "upcoming";
    } else if (revInfo.time > 0 && (currentTime - revInfo.time) <= 7 * 86400000) {
      status = "recently_revised";
    }

    scheduleItems.push({
      conceptId,
      conceptTitle: cData.title,
      category: cData.category,
      masteryLevel: cData.level,
      masteryScore: cData.score,
      intervalDays,
      revisionCycle: revCount + 1,
      dueDate: new Date(dueDateMs).toISOString(),
      daysRemaining: diffDays,
      status, // "due" | "upcoming" | "recently_revised"
      lastRevised: revInfo.time > 0 ? new Date(revInfo.time).toISOString() : null,
      mistakesCount: cData.mistakesCount
    });
  }

  // Sort: due items first (most overdue first), then upcoming by nearest date
  scheduleItems.sort((a, b) => {
    if (a.status === "due" && b.status !== "due") return -1;
    if (b.status === "due" && a.status !== "due") return 1;
    return a.daysRemaining - b.daysRemaining;
  });

  return {
    due: scheduleItems.filter(s => s.status === "due"),
    upcoming: scheduleItems.filter(s => s.status === "upcoming"),
    recentlyRevised: scheduleItems.filter(s => s.status === "recently_revised"),
    all: scheduleItems
  };
}

/**
 * Generates transparent, explainable practice recommendations based on actual evidence.
 */
function generateAdaptiveRecommendations({ mastery = {}, mistakes = {}, revisionSchedule = {} }) {
  const recommendations = [];

  // Check if student has any recorded attempts or study activity
  const totalAttempts = Object.values(mastery).reduce((sum, c) => sum + (c.attemptsCount || 0), 0);
  const totalStudied = Object.values(mastery).reduce((sum, c) => sum + (c.studiedCount || 0), 0);
  if (totalAttempts === 0 && totalStudied === 0) {
    return [{
      id: "rec:welcome",
      type: "onboarding",
      priority: "medium",
      conceptId: "arrays-hashing",
      conceptTitle: "Arrays & Hashing",
      title: "Start with Arrays & Hashing",
      reason: "Your learning profile is currently building. Open Arrays & Hashing to review the topic and solve your first guided problem in AI Code Mentor.",
      suggestedAction: "Open Arrays & Hashing",
      evidence: {
        status: "Not enough data yet"
      }
    }];
  }

  // 1. Spaced Repetition Due Recommendations (Highest pedagogical urgency for retention)
  const dueItems = revisionSchedule.due || [];
  for (const dueItem of dueItems.slice(0, 2)) {
    const overdueDays = Math.abs(dueItem.daysRemaining || 0);
    recommendations.push({
      id: `rec:revision:${dueItem.conceptId}`,
      type: "revision_due",
      priority: "high",
      conceptId: dueItem.conceptId,
      conceptTitle: dueItem.conceptTitle,
      title: `Revise ${dueItem.conceptTitle}`,
      reason: overdueDays === 0
        ? `Your spaced revision for ${dueItem.conceptTitle} is due today (cycle #${dueItem.revisionCycle}).`
        : `${dueItem.conceptTitle} is ${overdueDays} day(s) past your revision checkpoint (cycle #${dueItem.revisionCycle}).`,
      suggestedAction: `Continue ${dueItem.conceptTitle}`,
      evidence: {
        masteryLevel: dueItem.masteryLevel,
        intervalDays: dueItem.intervalDays,
        cycle: dueItem.revisionCycle
      }
    });
  }

  // 2. Recurring Mistake Retrospective
  const recurring = mistakes.recurringMistakes || [];
  if (recurring.length > 0) {
    const topMistake = recurring[0];
    const categoryTitle = topMistake.category.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    const targetConceptId = topMistake.conceptId || "arrays-hashing";
    const targetConceptTitle = topMistake.conceptTitle || CONCEPT_TAXONOMY[targetConceptId]?.title || "Concept";
    recommendations.push({
      id: `rec:mistake:${topMistake.category}`,
      type: "recurring_mistake",
      priority: "high",
      conceptId: targetConceptId,
      conceptTitle: targetConceptTitle,
      problemSlug: topMistake.problemSlugs?.[0] || null,
      mistakeCategory: topMistake.category,
      title: `Review ${categoryTitle} in ${targetConceptTitle}`,
      reason: `Detected ${topMistake.count} ${topMistake.category} mistake(s) across ${topMistake.problemSlugs.join(", ")}. Revisit ${targetConceptTitle} and address the root invariant.`,
      suggestedAction: `Study ${targetConceptTitle}`,
      evidence: {
        count: topMistake.count,
        affectedProblems: topMistake.problemSlugs,
        counterExample: topMistake.counterExample,
        suggestedFix: topMistake.suggestedFix
      }
    });
  }

  // 3. Weak / Unfinished Concept Focus
  const developingConcepts = Object.values(mastery)
    .filter(c => (c.level === MASTERY_LEVELS.LEARNING || c.level === MASTERY_LEVELS.DEVELOPING) && (c.attemptsCount > 0 || c.studiedCount > 0))
    .sort((a, b) => a.score - b.score);

  if (developingConcepts.length > 0) {
    const weakest = developingConcepts[0];
    recommendations.push({
      id: `rec:weak:${weakest.id}`,
      type: "weak_concept",
      priority: "medium",
      conceptId: weakest.id,
      conceptTitle: weakest.title,
      title: `Continue ${weakest.title}`,
      reason: weakest.attemptsCount > 0
        ? `You solved ${weakest.solvedCount} of ${weakest.attemptsCount} attempted problem(s) in ${weakest.title} (${weakest.masteryStatusLabel}). Complete more variations to solidify understanding.`
        : `You started exploring ${weakest.title}. Practice your first problem to check understanding.`,
      suggestedAction: `Continue ${weakest.title}`,
      evidence: {
        attempts: weakest.attemptsCount,
        solved: weakest.solvedCount,
        passRate: `${weakest.executionPassRate}%`,
        mistakes: weakest.mistakesCount
      }
    });
  }

  // 4. Learning Path Progression (Next unlocked concept)
  const sortedTaxonomy = Object.values(CONCEPT_TAXONOMY).sort((a, b) => a.order - b.order);
  for (const step of sortedTaxonomy) {
    const cData = mastery[step.id];
    if (!cData || cData.level === MASTERY_LEVELS.NOT_STARTED) {
      const prereqsMet = step.prerequisites.every(pId => {
        const pData = mastery[pId];
        return pData && (
          pData.level === MASTERY_LEVELS.PROFICIENT ||
          pData.level === MASTERY_LEVELS.STRONG ||
          pData.level === MASTERY_LEVELS.DEVELOPING
        );
      });

      if (prereqsMet || step.prerequisites.length === 0) {
        recommendations.push({
          id: `rec:next:${step.id}`,
          type: "next_step",
          priority: "medium",
          conceptId: step.id,
          conceptTitle: step.title,
          title: `Learn Next: ${step.title}`,
          reason: step.prerequisites.length > 0
            ? `Prerequisites covered (${step.prerequisites.map(p => CONCEPT_TAXONOMY[p]?.title || p).join(", ")}). Ready to start ${step.title}.`
            : `Recommended starting topic for core interview problem solving.`,
          suggestedAction: `Start ${step.title}`,
          evidence: {
            prerequisites: step.prerequisites,
            category: step.category
          }
        });
        break;
      }
    }
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: "rec:welcome",
      type: "onboarding",
      priority: "medium",
      conceptId: "arrays-hashing",
      conceptTitle: "Arrays & Hashing",
      title: "Start with Arrays & Hashing",
      reason: "Your learning profile is currently building. Open Arrays & Hashing to begin guided study and practice.",
      suggestedAction: "Open Arrays & Hashing",
      evidence: {
        status: "Not enough data yet"
      }
    });
  }

  return recommendations;
}

/**
 * Builds rich 19-topic curriculum progress, IST 05:30 Daily Workspace statistics,
 * difficulty performance breakdown, verified problem tracking, and evidence-backed next step.
 */
function buildCurriculumTopicsAndMetrics({
  reviews = [],
  executions = [],
  submissions = [],
  revisions = [],
  conceptActivity = [],
  mockTests = [],
  notesProgress = [],
  problemMetadataMap = {},
  now = new Date()
}) {
  const currentTime = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const todayActivityDate = toIstActivityDate(currentTime);

  // Deduplicate submissions cleanly while tracking raw attempt counts vs unique problems
  const dedupedSubmissions = [];
  const seenSubKeys = new Set();
  for (const rawSub of submissions) {
    const norm = normalizeSubmissionRecord(rawSub, problemMetadataMap);
    const key = norm.submissionId
      ? `sid:${norm.submissionId}`
      : `fb:${norm.problemSlug}:${norm.verdict}:${norm.timeMs}:${norm.activityDate || ""}`;
    if (seenSubKeys.has(key)) continue;
    seenSubKeys.add(key);
    dedupedSubmissions.push(norm);
  }

  // Per-topic accumulator across all 19 CURRICULUM_TOPICS
  const topicAccum = {};
  for (const entry of listConceptCatalog()) {
    topicAccum[entry.id] = {
      entry,
      attemptedSlugs: new Set(),
      solvedSlugs: new Set(),
      submissionsCount: 0,
      acceptedSubmissionsCount: 0,
      failedSubmissionsCount: 0,
      executionsCount: 0,
      executionsPassed: 0,
      mistakesCount: 0,
      revisionsCompleted: 0,
      lastRevisionTime: 0,
      studiedCount: 0,
      lastActivityTime: 0,
      mockCorrect: 0,
      mockTotal: 0,
      mockTestsTaken: 0,
      notesSectionsCompleted: []
    };
  }

  for (const np of notesProgress) {
    const tid = resolveCatalogId(np.conceptId || np.topicId);
    if (tid && topicAccum[tid] && Array.isArray(np.sectionsCompleted)) {
      topicAccum[tid].notesSectionsCompleted = np.sectionsCompleted.slice();
    }
  }

  for (const act of conceptActivity) {
    const tid = resolveCatalogId(act.conceptId);
    if (!tid || !topicAccum[tid]) continue;
    topicAccum[tid].studiedCount += 1;
    const t = act.createdAt ? new Date(act.createdAt).getTime() : 0;
    if (t > topicAccum[tid].lastActivityTime) topicAccum[tid].lastActivityTime = t;
  }

  for (const rev of revisions) {
    const tid = resolveCatalogId(rev.conceptId);
    if (!tid || !topicAccum[tid]) continue;
    topicAccum[tid].revisionsCompleted += 1;
    const t = rev.completedAt ? new Date(rev.completedAt).getTime() : 0;
    if (t > topicAccum[tid].lastRevisionTime) topicAccum[tid].lastRevisionTime = t;
    if (t > topicAccum[tid].lastActivityTime) topicAccum[tid].lastActivityTime = t;
  }

  for (const mt of mockTests) {
    if (mt.status !== "completed" || !mt.topicBreakdown) continue;
    const t = mt.completedAt ? new Date(mt.completedAt).getTime() : 0;
    for (const [rawTid, stats] of Object.entries(mt.topicBreakdown)) {
      const tid = resolveCatalogId(rawTid);
      if (!tid || !topicAccum[tid]) continue;
      topicAccum[tid].mockTestsTaken += 1;
      topicAccum[tid].mockCorrect += Number(stats.correct) || 0;
      topicAccum[tid].mockTotal += Number(stats.total) || 0;
      if (t > topicAccum[tid].lastActivityTime) topicAccum[tid].lastActivityTime = t;
    }
  }

  // Unified unique problem state across Submissions, Reviews & Executions
  const problemStatsMap = {};
  const touchProblem = (slug, title, difficulty) => {
    if (!slug || slug === "unknown") return null;
    const key = String(slug).trim().toLowerCase();
    if (!problemStatsMap[key]) {
      const canonicalInfo = VERIFIED_PRACTICE_PROBLEMS.find(p => p.slug === key);
      problemStatsMap[key] = {
        slug: key,
        title: title || canonicalInfo?.title || key,
        difficulty: difficulty || canonicalInfo?.difficulty || resolveDifficulty(key, null) || null,
        status: "not_started",
        attemptCount: 0,
        acceptedCount: 0,
        lastVerdict: null,
        lastAttemptAt: 0,
        lastActivityDate: null,
        topics: new Set(canonicalInfo?.topics || [])
      };
    } else if (!problemStatsMap[key].difficulty && difficulty) {
      problemStatsMap[key].difficulty = difficulty;
    }
    return problemStatsMap[key];
  };

  const todayAttemptedSlugs = new Set();
  const todayAcceptedSlugs = new Set();
  let acceptedSubmissionAttempts = 0;

  for (const sub of dedupedSubmissions) {
    if (sub.isAccepted) acceptedSubmissionAttempts += 1;
    const pRec = touchProblem(sub.problemSlug, sub.problemTitle, sub.difficulty);
    if (pRec) {
      pRec.attemptCount += 1;
      if (sub.isAccepted) {
        pRec.acceptedCount += 1;
        pRec.status = "solved";
      } else if (pRec.status !== "solved") {
        pRec.status = "attempted";
      }
      if (sub.timeMs >= pRec.lastAttemptAt) {
        pRec.lastAttemptAt = sub.timeMs;
        pRec.lastVerdict = sub.verdict;
        pRec.lastActivityDate = sub.activityDate;
      }
    }
    if (sub.activityDate && sub.activityDate === todayActivityDate && sub.problemSlug && sub.problemSlug !== "unknown") {
      todayAttemptedSlugs.add(sub.problemSlug);
      if (sub.isAccepted) todayAcceptedSlugs.add(sub.problemSlug);
    }

    const tids = detectCurriculumTopicsForProblem({
      problemTitle: sub.problemTitle,
      problemSlug: sub.problemSlug,
      tags: sub.tags
    });
    for (const tid of tids) {
      if (pRec) pRec.topics.add(tid);
      if (!topicAccum[tid]) continue;
      topicAccum[tid].submissionsCount += 1;
      if (sub.problemSlug && sub.problemSlug !== "unknown") {
        topicAccum[tid].attemptedSlugs.add(sub.problemSlug);
      }
      if (sub.isAccepted) {
        topicAccum[tid].acceptedSubmissionsCount += 1;
        if (sub.problemSlug && sub.problemSlug !== "unknown") {
          topicAccum[tid].solvedSlugs.add(sub.problemSlug);
        }
      } else {
        topicAccum[tid].failedSubmissionsCount += 1;
      }
      if (sub.timeMs > topicAccum[tid].lastActivityTime) topicAccum[tid].lastActivityTime = sub.timeMs;
    }
  }

  for (const r of reviews) {
    const pSlug = String(r.problemSlug || "").trim().toLowerCase();
    const tMs = r.createdAt ? new Date(r.createdAt).getTime() : 0;
    const solved = isReviewSolved(r);
    const hasMistake = Boolean(r.analysis?.mistakeDiagnosis?.hasMistake);
    const pRec = touchProblem(pSlug, r.problemTitle, null);
    if (pRec) {
      pRec.attemptCount += 1;
      if (solved) pRec.status = "solved";
      else if (pRec.status !== "solved") pRec.status = "attempted";
      if (tMs >= pRec.lastAttemptAt) {
        pRec.lastAttemptAt = tMs;
        pRec.lastVerdict = solved ? "AI Verified Correct" : "AI Mistake Found";
        pRec.lastActivityDate = toIstActivityDate(tMs);
      }
    }
    const tids = detectCurriculumTopicsForProblem({
      problemTitle: r.problemTitle || "",
      problemSlug: pSlug,
      analysisConcepts: r.analysis?.concepts || []
    });
    for (const tid of tids) {
      if (pRec) pRec.topics.add(tid);
      if (!topicAccum[tid]) continue;
      if (pSlug && pSlug !== "unknown") topicAccum[tid].attemptedSlugs.add(pSlug);
      if (solved && pSlug && pSlug !== "unknown") topicAccum[tid].solvedSlugs.add(pSlug);
      if (hasMistake) topicAccum[tid].mistakesCount += 1;
      if (tMs > topicAccum[tid].lastActivityTime) topicAccum[tid].lastActivityTime = tMs;
    }
  }

  for (const e of executions) {
    const pSlug = String(e.problemSlug || "").trim().toLowerCase();
    const tMs = e.createdAt ? new Date(e.createdAt).getTime() : 0;
    const passed = e.status === "passed";
    const pRec = touchProblem(pSlug, e.problemTitle || pSlug, null);
    if (pRec) {
      pRec.attemptCount += 1;
      if (passed) pRec.status = "solved";
      else if (pRec.status !== "solved") pRec.status = "attempted";
      if (tMs >= pRec.lastAttemptAt) {
        pRec.lastAttemptAt = tMs;
        pRec.lastVerdict = passed ? "Tests Passed" : "Execution Failed";
        pRec.lastActivityDate = toIstActivityDate(tMs);
      }
    }
    const tids = detectCurriculumTopicsForProblem({ problemSlug: pSlug });
    for (const tid of tids) {
      if (!topicAccum[tid]) continue;
      if (pSlug && pSlug !== "unknown") topicAccum[tid].attemptedSlugs.add(pSlug);
      topicAccum[tid].executionsCount += 1;
      if (passed) {
        topicAccum[tid].executionsPassed += 1;
        if (pSlug && pSlug !== "unknown") topicAccum[tid].solvedSlugs.add(pSlug);
      }
      if (tMs > topicAccum[tid].lastActivityTime) topicAccum[tid].lastActivityTime = tMs;
    }
  }

  // Unique problem totals & Difficulty Breakdown
  const difficultyBreakdown = {
    Easy: { attempted: 0, solved: 0 },
    Medium: { attempted: 0, solved: 0 },
    Hard: { attempted: 0, solved: 0 },
    Unclassified: { attempted: 0, solved: 0 }
  };
  let uniqueProblemsAttempted = 0;
  let uniqueProblemsSolved = 0;
  for (const pRec of Object.values(problemStatsMap)) {
    uniqueProblemsAttempted += 1;
    if (pRec.status === "solved") uniqueProblemsSolved += 1;
    const bucket = difficultyBreakdown[pRec.difficulty] ? pRec.difficulty : "Unclassified";
    difficultyBreakdown[bucket].attempted += 1;
    if (pRec.status === "solved") difficultyBreakdown[bucket].solved += 1;
  }

  // Compute honest evidence-based topic statuses across all 19 curriculum topics
  const curriculumTopics = Object.values(topicAccum)
    .map((acc) => {
      const { entry } = acc;
      const attemptsCount = acc.attemptedSlugs.size;
      const solvedCount = acc.solvedSlugs.size;
      const hasQuiz = acc.mockTotal > 0;
      const mockTestAccuracy = hasQuiz ? Math.round((acc.mockCorrect / acc.mockTotal) * 100) : null;
      const notesCount = acc.notesSectionsCompleted.length;

      let statusLabel = "Not Started";
      let score = 0;
      const evidence = [];

      if (attemptsCount > 0 || acc.studiedCount > 0 || hasQuiz || notesCount > 0) {
        if (solvedCount >= 3 && acc.mistakesCount <= 1 && (!hasQuiz || mockTestAccuracy >= 75)) {
          statusLabel = "Mastered";
          score = Math.min(100, 80 + Math.min(20, solvedCount * 3));
        } else if (solvedCount >= 2 || (solvedCount >= 1 && hasQuiz && mockTestAccuracy >= 75 && acc.mistakesCount === 0)) {
          statusLabel = "Understands";
          score = Math.min(79, 55 + solvedCount * 8);
        } else if (attemptsCount > 0 || acc.executionsCount > 0) {
          statusLabel = "Practiced";
          score = Math.min(54, 25 + solvedCount * 15 + Math.min(10, attemptsCount * 5));
        } else {
          statusLabel = "Studying";
          score = Math.min(24, 8 + acc.studiedCount * 4 + notesCount * 4);
        }
      }

      if (solvedCount > 0 || attemptsCount > 0) {
        evidence.push(`${solvedCount} solved out of ${attemptsCount} unique problem(s)`);
      }
      if (acc.submissionsCount > 0) {
        evidence.push(`${acc.acceptedSubmissionsCount}/${acc.submissionsCount} submission attempts accepted`);
      }
      if (hasQuiz) {
        evidence.push(`Mock/assessment score: ${mockTestAccuracy}% (${acc.mockCorrect}/${acc.mockTotal})`);
      }
      if (acc.mistakesCount > 0) {
        evidence.push(`${acc.mistakesCount} diagnosed mistake(s) on record`);
      }
      if (acc.revisionsCompleted > 0) {
        evidence.push(`${acc.revisionsCompleted} spaced revision session(s) logged (does not auto-grant Mastered)`);
      }
      if (evidence.length === 0) {
        evidence.push("No recorded submissions, assessments, or study interactions yet.");
      }

      // Spaced revision schedule calculation for this topic (only if practiced)
      let revisionInfo = null;
      if (attemptsCount > 0) {
        const tierIdx = Math.min(acc.revisionsCompleted, REVISION_INTERVALS_DAYS.length - 1);
        const intervalDays = REVISION_INTERVALS_DAYS[tierIdx];
        const refMs = acc.lastRevisionTime > 0 ? acc.lastRevisionTime : (acc.lastActivityTime || currentTime);
        const dueDateMs = refMs + intervalDays * 86400000;
        const daysRemaining = Math.ceil((dueDateMs - currentTime) / 86400000);
        let revStatus = "upcoming";
        if (daysRemaining <= 0) revStatus = "due";
        else if (acc.lastRevisionTime > 0 && currentTime - acc.lastRevisionTime <= 7 * 86400000) revStatus = "recently_revised";
        revisionInfo = {
          conceptId: entry.id,
          conceptTitle: entry.title,
          category: entry.category,
          masteryLevel: statusLabel,
          intervalDays,
          revisionCycle: acc.revisionsCompleted + 1,
          dueDate: new Date(dueDateMs).toISOString(),
          daysRemaining,
          status: revStatus,
          lastRevised: acc.lastRevisionTime > 0 ? new Date(acc.lastRevisionTime).toISOString() : null,
          mistakesCount: acc.mistakesCount
        };
      }

      return {
        id: entry.id,
        title: entry.title,
        category: entry.category,
        order: entry.order,
        difficulty: entry.difficulty,
        prerequisites: entry.prerequisites,
        summary: entry.summary,
        hasNotes: entry.hasNotes,
        hasVideos: Boolean(entry.hasVideos),
        videosCount: Array.isArray(entry.videos) ? entry.videos.length : 0,
        contentStatus: entry.contentStatus,
        visualizerLink: entry.visualizerLink,
        practiceProblemsCount: entry.practiceProblems.length,
        level: statusLabel,
        masteryStatusLabel: statusLabel,
        score,
        attemptsCount,
        solvedCount,
        submissionsCount: acc.submissionsCount,
        acceptedSubmissionsCount: acc.acceptedSubmissionsCount,
        failedSubmissionsCount: acc.failedSubmissionsCount,
        mistakesCount: acc.mistakesCount,
        revisionsCompleted: acc.revisionsCompleted,
        studiedCount: acc.studiedCount,
        mockTestsTaken: acc.mockTestsTaken,
        mockTestAccuracy,
        notesSectionsCompleted: acc.notesSectionsCompleted,
        lastPracticed: acc.lastActivityTime > 0 ? new Date(acc.lastActivityTime).toISOString() : null,
        evidence,
        revisionInfo
      };
    })
    .sort((a, b) => a.order - b.order);

  const topicMap = Object.fromEntries(curriculumTopics.map(t => [t.id, t]));
  const topicRevisionAll = curriculumTopics.map(t => t.revisionInfo).filter(Boolean).sort((a, b) => a.daysRemaining - b.daysRemaining);
  const topicRevisionSchedule = {
    due: topicRevisionAll.filter(r => r.status === "due"),
    upcoming: topicRevisionAll.filter(r => r.status === "upcoming"),
    recentlyRevised: topicRevisionAll.filter(r => r.status === "recently_revised"),
    all: topicRevisionAll
  };

  // Single Clear Primary Recommendation
  let primaryTopicRec = null;
  if (topicRevisionSchedule.due.length > 0) {
    const dueTop = topicRevisionSchedule.due[0];
    primaryTopicRec = {
      id: `rec:revision:${dueTop.conceptId}`,
      type: "revision_due",
      priority: "high",
      conceptId: dueTop.conceptId,
      conceptTitle: dueTop.conceptTitle,
      title: `Revise ${dueTop.conceptTitle}`,
      reason: `${dueTop.conceptTitle} is scheduled for spaced review (${dueTop.daysRemaining === 0 ? "due today" : `${Math.abs(dueTop.daysRemaining)} day(s) overdue`}) after ${dueTop.intervalDays}-day spacing.`,
      suggestedAction: `Open ${dueTop.conceptTitle} Revision`
    };
  } else {
    const strugglingTopic = curriculumTopics
      .filter(t => (t.mistakesCount > 0 || t.failedSubmissionsCount > 0) && t.level !== "Mastered")
      .sort((a, b) => (b.mistakesCount + b.failedSubmissionsCount) - (a.mistakesCount + a.failedSubmissionsCount))[0];

    if (strugglingTopic) {
      primaryTopicRec = {
        id: `rec:fix:${strugglingTopic.id}`,
        type: "recurring_mistake",
        priority: "high",
        conceptId: strugglingTopic.id,
        conceptTitle: strugglingTopic.title,
        title: `Strengthen ${strugglingTopic.title}`,
        reason: `Recorded ${strugglingTopic.failedSubmissionsCount} non-accepted submission(s) and ${strugglingTopic.mistakesCount} mistake diagnostic(s) in ${strugglingTopic.title}.`,
        suggestedAction: `Study ${strugglingTopic.title}`
      };
    } else {
      const lowMockTopic = curriculumTopics
        .filter(t => t.mockTestAccuracy !== null && t.mockTestAccuracy < 70)
        .sort((a, b) => a.mockTestAccuracy - b.mockTestAccuracy)[0];

      if (lowMockTopic) {
        primaryTopicRec = {
          id: `rec:mock:${lowMockTopic.id}`,
          type: "mock_gap",
          priority: "medium",
          conceptId: lowMockTopic.id,
          conceptTitle: lowMockTopic.title,
          title: `Review ${lowMockTopic.title} Fundamentals`,
          reason: `Your mock assessment accuracy on ${lowMockTopic.title} is ${lowMockTopic.mockTestAccuracy}%. Review topic rules before advancing.`,
          suggestedAction: `Review ${lowMockTopic.title}`
        };
      } else {
        const activeWeakest = curriculumTopics
          .filter(t => t.level === "Studying" || t.level === "Practiced")
          .sort((a, b) => a.score - b.score)[0];

        if (activeWeakest) {
          primaryTopicRec = {
            id: `rec:continue:${activeWeakest.id}`,
            type: "weak_concept",
            priority: "medium",
            conceptId: activeWeakest.id,
            conceptTitle: activeWeakest.title,
            title: `Continue ${activeWeakest.title}`,
            reason: `Active topic with ${activeWeakest.solvedCount} solved of ${activeWeakest.attemptsCount} attempted problem(s). Solve another variation to reach Understands.`,
            suggestedAction: `Continue ${activeWeakest.title}`
          };
        } else {
          const nextUnlocked = curriculumTopics.find(t =>
            t.level === "Not Started" &&
            t.prerequisites.every(pid => topicMap[pid] && topicMap[pid].level !== "Not Started")
          ) || curriculumTopics[0];

          primaryTopicRec = {
            id: `rec:next:${nextUnlocked.id}`,
            type: uniqueProblemsAttempted === 0 ? "onboarding" : "next_step",
            priority: "medium",
            conceptId: nextUnlocked.id,
            conceptTitle: nextUnlocked.title,
            title: uniqueProblemsAttempted === 0 ? `Start with ${nextUnlocked.title}` : `Learn Next: ${nextUnlocked.title}`,
            reason: uniqueProblemsAttempted === 0
              ? `No synced LeetCode or AI Mentor problem attempts yet. Begin with ${nextUnlocked.title} and sync Daily Workspace to track real progress.`
              : `Prerequisites met. Advance into ${nextUnlocked.title}.`,
            suggestedAction: `Open ${nextUnlocked.title}`
          };
        }
      }
    }
  }

  // Practice Catalog merged with real per-problem user status
  const practiceCatalog = VERIFIED_PRACTICE_PROBLEMS.map((p) => {
    const pRec = problemStatsMap[p.slug];
    return {
      ...p,
      topicTitles: p.topics.map(tid => CURRICULUM_TOPICS[tid]?.title || tid),
      userStatus: pRec?.status || "not_started",
      attemptCount: pRec?.attemptCount || 0,
      acceptedCount: pRec?.acceptedCount || 0,
      lastVerdict: pRec?.lastVerdict || null,
      lastAttemptAt: pRec?.lastAttemptAt ? new Date(pRec.lastAttemptAt).toISOString() : null,
      lastActivityDate: pRec?.lastActivityDate || null
    };
  });

  // Recent Activity Feed (IST sorted newest first)
  const recentActivity = [];
  for (const sub of dedupedSubmissions) {
    recentActivity.push({
      kind: "submission",
      title: sub.problemTitle,
      slug: sub.problemSlug,
      verdict: sub.verdict,
      isAccepted: sub.isAccepted,
      difficulty: sub.difficulty || "Unknown",
      language: sub.language || null,
      activityDate: sub.activityDate,
      timestamp: sub.timeMs ? new Date(sub.timeMs).toISOString() : null,
      timeMs: sub.timeMs
    });
  }
  for (const mt of mockTests) {
    if (mt.status !== "completed") continue;
    const tMs = mt.completedAt ? new Date(mt.completedAt).getTime() : 0;
    recentActivity.push({
      kind: "mock_test",
      title: `Mock Test (${mt.totalQuestions} Qs)`,
      verdict: `${mt.scorePercent}% (${mt.correctCount}/${mt.totalQuestions})`,
      isAccepted: mt.scorePercent >= 70,
      activityDate: toIstActivityDate(tMs),
      timestamp: tMs ? new Date(tMs).toISOString() : null,
      timeMs: tMs
    });
  }
  recentActivity.sort((a, b) => (b.timeMs || 0) - (a.timeMs || 0));

  const totalSubmissionAttempts = dedupedSubmissions.length;
  const submissionAcceptancePct = totalSubmissionAttempts > 0
    ? Math.round((acceptedSubmissionAttempts / totalSubmissionAttempts) * 100)
    : null;
  const problemSolvePct = uniqueProblemsAttempted > 0
    ? Math.round((uniqueProblemsSolved / uniqueProblemsAttempted) * 100)
    : null;

  const studiedTopicsCount = curriculumTopics.filter(t => t.level !== "Not Started").length;
  const masteredTopicsCount = curriculumTopics.filter(t => t.level === "Mastered").length;
  const currentlyLearningCount = curriculumTopics.filter(t => t.level === "Studying" || t.level === "Practiced" || t.level === "Understands").length;

  const completedMockTests = mockTests.filter(m => m.status === "completed");
  const avgMockAccuracy = completedMockTests.length > 0
    ? Math.round(completedMockTests.reduce((s, m) => s + (Number(m.scorePercent) || 0), 0) / completedMockTests.length)
    : null;

  return {
    dailyMetrics: {
      todayActivityDate,
      istCutoffLabel: "05:30 IST",
      hasSyncedSubmissions: totalSubmissionAttempts > 0,
      uniqueAttemptedToday: todayAttemptedSlugs.size,
      uniqueAcceptedToday: todayAcceptedSlugs.size,
      totalSubmissionAttempts,
      acceptedSubmissionAttempts,
      uniqueProblemsAttempted,
      uniqueProblemsSolved,
      submissionAcceptanceRate: {
        percentage: submissionAcceptancePct,
        acceptedCount: acceptedSubmissionAttempts,
        totalAttempts: totalSubmissionAttempts,
        definition: "Accepted submission attempts / total submission attempts"
      },
      problemSolveRate: {
        percentage: problemSolvePct,
        solvedCount: uniqueProblemsSolved,
        attemptedCount: uniqueProblemsAttempted,
        definition: "Unique solved problems / unique attempted problems"
      },
      hasExecutions: executions.length > 0,
      executionPassRate: executions.length > 0
        ? Math.round((executions.filter(e => e.status === "passed").length / executions.length) * 100)
        : null
    },
    curriculumSummary: {
      totalTopics: curriculumTopics.length,
      studiedTopicsCount,
      currentlyLearningCount,
      masteredTopicsCount,
      notStartedTopicsCount: curriculumTopics.length - studiedTopicsCount
    },
    curriculumTopics,
    topicRevisionSchedule,
    difficultyBreakdown,
    practiceCatalog,
    recentActivity: recentActivity.slice(0, 15),
    primaryTopicRecommendation: primaryTopicRec,
    mockTestStats: {
      totalTestsTaken: completedMockTests.length,
      averageAccuracy: avgMockAccuracy,
      history: completedMockTests.slice(0, 10).map(m => ({
        testId: m.testId || m._id,
        title: m.title || "DSA Mock Test",
        topicIds: m.topicIds || [],
        difficulty: m.difficulty || "all",
        totalQuestions: m.totalQuestions || 0,
        correctCount: m.correctCount || 0,
        incorrectCount: m.incorrectCount || 0,
        unansweredCount: m.unansweredCount || 0,
        scorePercent: m.scorePercent || 0,
        completedAt: m.completedAt
      }))
    }
  };
}

/**
 * Constructs the complete Student Learning Profile.
 */
function buildStudentLearningProfile({
  reviews = [],
  executions = [],
  submissions = [],
  revisions = [],
  conceptActivity = [],
  mockTests = [],
  notesProgress = [],
  problemMetadataMap = {},
  now = new Date()
}) {
  const mastery = calculateConceptMastery({ reviews, executions, submissions, revisions, conceptActivity, now });
  const mistakes = aggregateRecurringMistakes({ reviews });
  const revisionSchedule = calculateRevisionSchedule({ mastery, revisions, now });
  const recommendations = generateAdaptiveRecommendations({ mastery, mistakes, revisionSchedule });

  const rich = buildCurriculumTopicsAndMetrics({
    reviews,
    executions,
    submissions,
    revisions,
    conceptActivity,
    mockTests,
    notesProgress,
    problemMetadataMap,
    now
  });

  const masteryValues = Object.values(mastery);
  const strongCount = masteryValues.filter(m => m.level === MASTERY_LEVELS.STRONG).length;
  const proficientCount = masteryValues.filter(m => m.level === MASTERY_LEVELS.PROFICIENT).length;
  const developingCount = masteryValues.filter(m => m.level === MASTERY_LEVELS.DEVELOPING).length;
  const learningCount = masteryValues.filter(m => m.level === MASTERY_LEVELS.LEARNING).length;
  const notStartedCount = masteryValues.filter(m => m.level === MASTERY_LEVELS.NOT_STARTED).length;

  let latestActivityTime = 0;
  for (const r of reviews) {
    const t = r.createdAt ? new Date(r.createdAt).getTime() : 0;
    if (t > latestActivityTime) latestActivityTime = t;
  }
  for (const e of executions) {
    const t = e.createdAt ? new Date(e.createdAt).getTime() : 0;
    if (t > latestActivityTime) latestActivityTime = t;
  }
  for (const rawSub of submissions) {
    const s = normalizeSubmissionRecord(rawSub, problemMetadataMap);
    if (s.timeMs > latestActivityTime) latestActivityTime = s.timeMs;
  }
  for (const act of conceptActivity) {
    const t = act.createdAt ? new Date(act.createdAt).getTime() : 0;
    if (t > latestActivityTime) latestActivityTime = t;
  }

  const totalExecutions = executions.length;
  const passedExecutions = executions.filter(e => e.status === "passed").length;
  const overallExecutionPassRate = totalExecutions > 0 ? Math.round((passedExecutions / totalExecutions) * 100) : 0;
  const hasEnoughData = rich.dailyMetrics.uniqueProblemsAttempted > 0 || totalExecutions > 0 || rich.mockTestStats.totalTestsTaken > 0;

  // Ordered Curriculum Learning Path
  const learningPath = rich.curriculumTopics;

  return {
    overview: {
      totalProblemsAttempted: rich.dailyMetrics.uniqueProblemsAttempted,
      totalProblemsSolved: rich.dailyMetrics.uniqueProblemsSolved,
      totalExecutions,
      hasExecutions: totalExecutions > 0,
      executionPassRate: overallExecutionPassRate,
      conceptsStudied: rich.curriculumSummary.studiedTopicsCount,
      conceptsCurrentlyLearning: rich.curriculumSummary.currentlyLearningCount,
      conceptsMastered: rich.curriculumSummary.masteredTopicsCount,
      conceptsNotStarted: rich.curriculumSummary.notStartedTopicsCount,
      totalCurriculumTopics: rich.curriculumSummary.totalTopics,
      hasEnoughData,
      strongCount,
      proficientCount,
      developingCount,
      learningCount,
      notStartedCount,
      revisionDueCount: rich.topicRevisionSchedule.due.length,
      recurringMistakesCount: mistakes.recurringMistakes.length,
      lastActivityAt: latestActivityTime > 0 ? new Date(latestActivityTime).toISOString() : null,
      assessmentDisclaimer: "AI assessments are educational estimations based strictly on your recorded DSAverse daily activity, synced LeetCode submissions, mock tests, and logged revisions. Not affiliated with official LeetCode lifetime statistics."
    },
    dailyMetrics: rich.dailyMetrics,
    curriculumSummary: rich.curriculumSummary,
    curriculumTopics: rich.curriculumTopics,
    difficultyBreakdown: rich.difficultyBreakdown,
    practiceCatalog: rich.practiceCatalog,
    recentActivity: rich.recentActivity,
    mockTestStats: rich.mockTestStats,
    conceptMastery: mastery,
    recurringMistakes: mistakes.recurringMistakes,
    allMistakes: mistakes.allMistakes,
    revisionSchedule,
    topicRevisionSchedule: rich.topicRevisionSchedule,
    primaryRecommendation: rich.primaryTopicRecommendation || recommendations[0] || null,
    recommendations,
    learningPath
  };
}

/**
 * Builds AI tutor prompts or provides deterministic pedagogical content.
 */
function buildTutorLessonContent({ type = "explain_weak_concept", conceptId, mistakeCategory, conceptA, conceptB, hintLevel = 1, studentHistory = {} }) {
  const cMeta = CONCEPT_TAXONOMY[conceptId] || CONCEPT_TAXONOMY["arrays-hashing"];

  if (type === "progressive_hint") {
    const hintNum = Number(hintLevel) || 1;
    if (hintNum === 1) {
      return {
        type: "progressive_hint",
        hintLevel: 1,
        title: "Hint 1: Conceptual Direction",
        text: `Focus on the core invariant of ${cMeta.title}: what property must remain true as you iterate? Avoid jumping directly to code—observe how the state transitions from left to right.`,
        action: "Request Hint 2 for key structural observation."
      };
    }
    if (hintNum === 2) {
      return {
        type: "progressive_hint",
        hintLevel: 2,
        title: "Hint 2: Key Observation",
        text: `Consider whether you can determine the required partner or state in O(1) time using auxiliary space, or if maintaining two pointers/bounds preserves monotonicity without redundant checks.`,
        action: "Request Hint 3 for algorithmic blueprint."
      };
    }
    if (hintNum === 3) {
      return {
        type: "progressive_hint",
        hintLevel: 3,
        title: "Hint 3: Algorithmic Blueprint",
        text: `Initialize your pointers or tracking structure before the loop. At each step, either expand your candidate range or compute the target complement. Update boundaries only after processing the invariant.`,
        action: "Request Full Walkthrough for complete reasoning."
      };
    }
    return {
      type: "progressive_hint",
      hintLevel: 4,
      title: "Full Algorithmic Walkthrough",
      text: `Full Explanation: The optimal approach for this pattern maintains invariant conditions over a single pass. For ${cMeta.title}, ensure your loop terminal conditions handle edge cases (empty or single-element inputs) and update variables without off-by-one errors.`,
      action: "Practice a problem to test this understanding."
    };
  }

  if (type === "compare_patterns") {
    const metaA = CONCEPT_TAXONOMY[conceptA] || CONCEPT_TAXONOMY["two-pointers"];
    const metaB = CONCEPT_TAXONOMY[conceptB] || CONCEPT_TAXONOMY["sliding-window"];
    return {
      type: "compare_patterns",
      title: `${metaA.title} vs ${metaB.title}`,
      text: `Key Distinction: While both use two pointers, ${metaA.title} typically moves pointers towards each other based on sorted values or in-place swapping. In contrast, ${metaB.title} maintains a contiguous interval that dynamically expands with a right pointer and contracts with a left pointer to satisfy a condition (e.g. at most K distinct elements).`,
      comparison: [
        { aspect: "Interval Contiguity", [metaA.id]: "Does not require contiguous subarray", [metaB.id]: "Strictly contiguous subarray / substring" },
        { aspect: "Pointer Movement", [metaA.id]: "Opposite ends converging (left ->, <- right)", [metaB.id]: "Same direction (both moving rightwards)" },
        { aspect: "Precondition", [metaA.id]: "Often requires sorted input array", [metaB.id]: "Works on unsorted arrays with condition monotone" }
      ],
      takeaway: `Use ${metaA.title} when pairs can be eliminated from extremes. Use ${metaB.title} when optimizing contiguous ranges.`
    };
  }

  if (type === "explain_mistake") {
    const cat = mistakeCategory || "boundary-condition";
    return {
      type: "explain_mistake",
      title: `Understanding ${cat.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())} Mistakes`,
      text: `Recurring ${cat} mistakes usually arise when the termination predicate in your while/for loop does not match the invariant. For example, using \`left < right\` when \`left <= right\` is required for single-element intervals, or updating \`right = mid\` instead of \`right = mid - 1\`.`,
      counterExample: "nums = [5], target = 5. A loop with `left < right` will terminate immediately at index 0 without evaluating the element.",
      remedy: "Define the search range explicitly as inclusive [left, right] or half-open [left, right), and maintain that definition uniformly across all branch updates."
    };
  }

  // Default: explain weak concept
  return {
    type: "explain_weak_concept",
    conceptId: cMeta.id,
    title: `Mastering ${cMeta.title}`,
    text: `${cMeta.description} The primary pitfall students encounter is applying brute force nested loops instead of leveraging structural invariants. By converting the problem into a ${cMeta.title} structure, you trade minimal auxiliary space for a dramatic asymptotic time improvement.`,
    practiceAdvice: `Start with standard canonical problems in ${cMeta.title} before moving to hybrid variations.`
  };
}

module.exports = {
  CONCEPT_TAXONOMY,
  MASTERY_LEVELS,
  REVISION_INTERVALS_DAYS,
  detectConceptsForProblem,
  detectCurriculumTopicsForProblem,
  normalizeSubmissionRecord,
  normalizeMistakeCategory,
  calculateConceptMastery,
  aggregateRecurringMistakes,
  calculateRevisionSchedule,
  generateAdaptiveRecommendations,
  buildCurriculumTopicsAndMetrics,
  buildStudentLearningProfile,
  buildTutorLessonContent
};
