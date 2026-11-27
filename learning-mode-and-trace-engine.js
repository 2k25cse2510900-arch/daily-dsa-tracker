"use strict";

const { retrieveProblem } = require("./problem-intelligence-engine");

const LEARNING_STAGES = Object.freeze([
  { id: "understand", label: "1. Understand" },
  { id: "concept", label: "2. Concept" },
  { id: "intuition", label: "3. Intuition" },
  { id: "first-step", label: "4. First Step" },
  { id: "hint", label: "5. Hint" },
  { id: "approach", label: "6. Approach" },
  { id: "code", label: "7. Code" },
  { id: "dry-run", label: "8. Dry Run" },
  { id: "practice", label: "9. Practice" }
]);

const PATTERN_PROFILES = Object.freeze({
  "binary-search": {
    label: "Binary Search",
    visualKind: "binary-search",
    concept: "Monotonic Partition & Search Space Halving",
    intuition: "When the answer space or array obeys a monotonic condition, checking the midpoint lets you discard half of the remaining candidates every step.",
    firstStep: "Define inclusive bounds `low` and `high` (or the feasible answer range), then write down what property `mid` tests to decide which half stays valid.",
    hintLevels: [
      "Think about what comparison at `mid` guarantees one entire half cannot contain the answer.",
      "Be explicit about whether `low <= high` or `low < high` matches your `high = mid` vs `high = mid - 1` update so the range always shrinks.",
      "Always verify loop termination on a 2-element array `[a, b]` before coding edge cases."
    ],
    complexity: { time: "O(log N)", space: "O(1)" },
    practiceTopics: ["Binary Search", "Search in Rotated Sorted Array", "Search Space Bisection"]
  },
  "sliding-window": {
    label: "Sliding Window",
    visualKind: "sliding-window",
    concept: "Contiguous Subarray / Substring Window Invariant",
    intuition: "Maintain a dynamic range `[left..right]` that expands on each new element and shrinks from `left` only while the constraint is violated.",
    firstStep: "Identify what state (sum, frequency map, distinct count) makes `[left..right]` valid, and decide whether you update the best answer after expanding or after shrinking.",
    hintLevels: [
      "Both `left` and `right` should only move forward — each element enters and leaves the window at most once.",
      "Use a hash map or counter to update the window validity in O(1) per pointer move instead of rescanning `[left..right]`.",
      "Check whether your `while` loop shrinks until valid (longest window) or tracks valid windows while shrinking (shortest window)."
    ],
    complexity: { time: "O(N)", space: "O(K)" },
    practiceTopics: ["Sliding Window", "Frequency Map", "Two Pointers"]
  },
  "two-pointers": {
    label: "Two Pointers",
    visualKind: "two-pointers",
    concept: "Coordinated Pointer Movement Using Ordering or Symmetry",
    intuition: "Place two indices (`left` and `right`, or `slow` and `fast`) so each step moves at least one pointer based on a local comparison that safely eliminates impossible pairs.",
    firstStep: "Decide where each pointer starts (`0` & `n - 1` for converging, or both at `0` for fast/slow partitioning) and what single condition chooses which pointer moves.",
    hintLevels: [
      "Ask: after inspecting the current pair `(left, right)`, which pointer movement is safe without missing any valid solution?",
      "If the problem uses unsorted data and needs pairs/triplets without extra space, consider sorting first to unlock monotonic pointer moves.",
      "Check duplicate skipping and the `left < right` vs `left <= right` stopping rule."
    ],
    complexity: { time: "O(N)", space: "O(1)" },
    practiceTopics: ["Two Pointers", "Sorted Array Invariants", "In-Place Partitioning"]
  },
  "stack": {
    label: "Stack / Monotonic Stack",
    visualKind: "stack",
    concept: "LIFO Pending Elements & Monotonic Eliminations",
    intuition: "Keep unresolved indices or tokens on a stack. Whenever the incoming element resolves top-of-stack elements (or violates monotonicity), pop until the stack invariant holds.",
    firstStep: "Decide whether the stack should store values or indices (indices are usually better when distances or positions matter).",
    hintLevels: [
      "Ask what makes an earlier waiting element finally receive its answer when a new element arrives.",
      "While `!stack.isEmpty()` and the current item resolves `stack.peek()`, pop and record the result before pushing the current item.",
      "Remember any elements left on the stack after the loop ends never found a match."
    ],
    complexity: { time: "O(N)", space: "O(N)" },
    practiceTopics: ["Monotonic Stack", "Parentheses Matching", "Next Greater Element"]
  },
  "queue": {
    label: "Queue / Level Processing",
    visualKind: "queue",
    concept: "FIFO Ordering & Level-by-Level Frontier",
    intuition: "A queue preserves exact arrival order so earlier states always expand before newer ones.",
    firstStep: "Initialize the queue with the starting element(s) and determine how each dequeue step schedules zero or more future items.",
    hintLevels: [
      "Snapshot `levelSize = queue.size()` at the start of an outer loop if layer/step depth matters.",
      "Ensure each state enters the queue at most once if cycles are possible."
    ],
    complexity: { time: "O(N)", space: "O(N)" },
    practiceTopics: ["Queue", "FIFO Buffer", "BFS Levels"]
  },
  "heap": {
    label: "Heap / Priority Queue",
    visualKind: "heap",
    concept: "Incremental Top-K or Minimum/Maximum Extraction",
    intuition: "When you repeatedly need the smallest or largest item among changing candidates, a binary heap provides O(log N) insertion and extraction without re-sorting.",
    firstStep: "Choose between a Min-Heap (keep largest K or process smallest priority next) and a Max-Heap, and store `(priorityKey, payload)`.",
    hintLevels: [
      "If you only need the K largest elements, maintaining a Min-Heap of size K avoids storing all N elements.",
      "When extracting the top candidate, check whether dependent items now become ready to push."
    ],
    complexity: { time: "O(N log K)", space: "O(K)" },
    practiceTopics: ["Priority Queue", "Binary Heap", "Top-K Pattern"]
  },
  "linked-list": {
    label: "Linked List Pointers",
    visualKind: "linked-list",
    concept: "Node Rewiring & Dummy Sentinel Pointers",
    intuition: "Linked list transformations rely on saving `nextNode` before mutating `.next` and using a `dummy` node to handle head updates cleanly.",
    firstStep: "Draw 3 consecutive nodes (`prev`, `curr`, `next`), trace pointer re-assignments in exact order, and verify head/empty-list edge cases.",
    hintLevels: [
      "A dummy sentinel pointing to `head` removes separate special cases when the first node changes.",
      "For middle/cycle detection, move `slow` by 1 step and `fast` by 2 steps only while `fast && fast.next` exist."
    ],
    complexity: { time: "O(N)", space: "O(1)" },
    practiceTopics: ["Linked List", "Fast & Slow Pointers", "Dummy Head Sentinel"]
  },
  "tree": {
    label: "Binary Tree / BST",
    visualKind: "tree",
    concept: "Subtree Recursion or Level-Order Traversal",
    intuition: "Every tree problem reduces to what a parent node computes from its left and right subtrees (DFS), or processing nodes depth by depth (BFS).",
    firstStep: "Specify the base case for `node === null` and the exact value or state each subtree returns to its parent.",
    hintLevels: [
      "Decide between pre-order (pass state top-down) vs post-order (combine child results bottom-up).",
      "For BSTs, pass `(minBound, maxBound)` or exploit in-order sorted traversal."
    ],
    complexity: { time: "O(N)", space: "O(H)" },
    practiceTopics: ["Tree DFS", "Post-order Return Value", "Level-Order BFS"]
  },
  "bfs": {
    label: "Breadth-First Search (BFS)",
    visualKind: "bfs",
    concept: "Shortest Unweighted Path & Level Frontier",
    intuition: "BFS explores vertices in strictly non-decreasing distance from the source(s), guaranteeing first arrival gives minimum edge steps.",
    firstStep: "Enqueue start node(s), mark them visited immediately upon enqueueing (not on pop), and loop `levelSize = queue.length` per wave.",
    hintLevels: [
      "Marking `visited` when enqueueing prevents adding the same neighbor multiple times in one wave.",
      "Multi-source problems simply seed all sources into the initial queue before step 1."
    ],
    complexity: { time: "O(V + E)", space: "O(V)" },
    practiceTopics: ["BFS Traversal", "Shortest Path Unweighted", "Grid Flood Fill"]
  },
  "dfs": {
    label: "Depth-First Search (DFS)",
    visualKind: "dfs",
    concept: "Recursive Exploration & Visited State Tracking",
    intuition: "DFS follows one path as deep as possible before backtracking, making it ideal for connected components, reachability, and cycle checks.",
    firstStep: "Write your base stopping guard (out of bounds / already visited / obstacle), mark visited, then recurse on valid neighbors.",
    hintLevels: [
      "In directed cycle detection, distinguish `visiting` (active recursion stack) from `visited` (fully explored).",
      "Use `3` states (`0` unvisited, `1` visiting, `2` done) instead of a single boolean for directed graphs."
    ],
    complexity: { time: "O(V + E)", space: "O(V)" },
    practiceTopics: ["DFS Traversal", "Connected Components", "Cycle Detection"]
  },
  "dijkstra": {
    label: "Dijkstra Shortest Path",
    visualKind: "dijkstra",
    concept: "Greedy Relaxation of Non-Negative Edge Weights",
    intuition: "Always finalize the unvisited node with the smallest known tentative distance, then relax outgoing edges.",
    firstStep: "Initialize `dist[start] = 0`, all other `dist = Infinity`, and push `(0, start)` into a Min-Heap.",
    hintLevels: [
      "Skip stale heap entries whenever popped `d > dist[u]`.",
      "Only works reliably when all edge weights are `>= 0`."
    ],
    complexity: { time: "O((V + E) log V)", space: "O(V + E)" },
    practiceTopics: ["Dijkstra", "Min-Heap", "Edge Relaxation"]
  },
  "graph": {
    label: "Graph Traversal / Topology",
    visualKind: "graph",
    concept: "Adjacency Modeling, Indegrees & Reachability",
    intuition: "Convert edges into an adjacency list (and `indegree[]` if topological ordering is needed), then traverse without revisiting settled nodes.",
    firstStep: "Verify whether edges are directed or undirected (`u -> v` vs both `u <-> v`) and build `adj` cleanly first.",
    hintLevels: [
      "Check if `indegree === 0` nodes give a clean Kahn's BFS topological order.",
      "Watch for disconnected components — iterate over all `0..n-1` vertices if the graph may have multiple parts."
    ],
    complexity: { time: "O(V + E)", space: "O(V + E)" },
    practiceTopics: ["Graph Adjacency List", "Topological Sort", "BFS / DFS"]
  },
  "dp": {
    label: "Dynamic Programming",
    visualKind: "dp",
    concept: "Overlapping Subproblems & State Transition Recurrence",
    intuition: "Define `dp[state]` precisely in English, compute smaller subproblems first (or memoize), and combine them via a recurrence transition.",
    firstStep: "Write the state meaning (`dp[i]` = best answer up to index `i`), base cases (`dp[0]`), and transition from previous states.",
    hintLevels: [
      "Start with a clear recursive subproblem + choice rule, then identify the changing parameter(s) that form the DP table key.",
      "Check if `dp[i]` only depends on the previous 1–2 states so memory can drop from O(N) to O(1)."
    ],
    complexity: { time: "O(States × Transitions)", space: "O(States)" },
    practiceTopics: ["Dynamic Programming", "State Transition", "Memoization"]
  },
  "backtracking": {
    label: "Backtracking Search",
    visualKind: "backtracking",
    concept: "Decision Tree: Choose → Explore → Undo",
    intuition: "Build candidate solutions incrementally, recurse deeper on valid extensions, and undo the last choice when returning so sibling branches start clean.",
    firstStep: "Define the base case when `path` completes a valid solution, loop over allowed choices at `index`, push/recurse/pop.",
    hintLevels: [
      "Always copy `path` when pushing to `results` (`[...path]`) rather than storing a mutable reference.",
      "Sort input first when avoiding duplicate branches (`if (i > start && nums[i] === nums[i-1]) continue`)."
    ],
    complexity: { time: "O(k · 2^N / N!)", space: "O(N)" },
    practiceTopics: ["Backtracking", "Pruning", "State Restoration"]
  },
  "sorting": {
    label: "Sorting / Order Statistics",
    visualKind: "sorting",
    concept: "Order Comparisons, Swaps & Partition Invariants",
    intuition: "Establishing monotonic order (or partitioning around a pivot/key) groups related values together so subsequent scans take O(N).",
    firstStep: "Decide whether built-in sorting / custom comparator suffices or if in-place partitioning (`low`, `mid`, `high`) is required.",
    hintLevels: [
      "Compare adjacent pairs/intervals once sorted so overlapping or close elements sit right next to each other.",
      "Verify tie-breaker ordering in custom comparators carefully."
    ],
    complexity: { time: "O(N log N)", space: "O(1)–O(N)" },
    practiceTopics: ["Sorting", "Custom Comparator", "Partitioning"]
  },
  "recursion": {
    label: "Recursion & Call Stack",
    visualKind: "recursion",
    concept: "Base Case + Self-Similar Reduction on Call Stack",
    intuition: "Solve the smallest trivial input directly, and reduce every larger input strictly closer to the base case across call frames.",
    firstStep: "Write the base condition first so recursion cannot loop infinitely, then trace what each frame returns upward.",
    hintLevels: [
      "Draw the top 3 call frames with exact parameter values and return values.",
      "Check whether repeated calls compute the same `(params)` — if so, add memoization."
    ],
    complexity: { time: "O(Calls)", space: "O(Depth)" },
    practiceTopics: ["Recursion", "Call Stack Frames", "Divide and Conquer"]
  },
  "hash-array": {
    label: "Array & Hash Lookup",
    visualKind: "hash-array",
    concept: "O(1) Complement / Frequency Memory vs Nested Scans",
    intuition: "Storing previously seen values or counts in a HashMap / HashSet turns an O(N²) lookup inside a loop into a single O(N) pass.",
    firstStep: "Walk through each index once, decide what key to query BEFORE or AFTER storing the current value, and track exact indices.",
    hintLevels: [
      "Query your map for the complement/needed key *before* inserting `nums[i]` when you cannot reuse the same index twice.",
      "Check collision/overwrite semantics when duplicate keys appear."
    ],
    complexity: { time: "O(N)", space: "O(N)" },
    practiceTopics: ["Hash Map", "Array Traversal", "Time-Space Tradeoff"]
  }
});

function classifyAlgorithmPattern({ problem = {}, sourceCode = "", analysis = {} } = {}) {
  const code = String(sourceCode || "");
  const metaText = [
    problem.title,
    problem.slug,
    problem.description,
    ...(Array.isArray(problem.topics) ? problem.topics : []),
    analysis.studentApproach,
    analysis.optimalApproach?.title,
    analysis.optimalApproach?.algorithm,
    analysis.algorithmPattern?.pattern,
    ...(Array.isArray(analysis.concepts) ? analysis.concepts : []),
    code.slice(0, 1200)
  ].filter(Boolean).join(" ").toLowerCase();

  // Prioritize concrete signals in code + title/topics cleanly without hardcoding a single problem
  if (/dijkstra|shortest path.*weight|network delay|heapq\.heappush.*dist|priorityqueue.*dist/i.test(metaText)) return "dijkstra";
  if (/binary\s*search|rotated\s*sorted|koko|bisect|mid\s*=\s*.*left\s*\+\s*\(?right|mid\s*=\s*\(?\s*l\s*\+\s*r|\(low\s*\+\s*high\)/i.test(metaText)) return "binary-search";
  if (/sliding\s*window|longest\s*substring|subarray\s*sum|windowstart|window_start/i.test(metaText)) return "sliding-window";
  if (/monotonic\s*stack|daily\s*temperatures|valid\s*parentheses|stack\.(push|pop|append)|new\s+arraydeque|deque\(/i.test(metaText) && /stack|parenthes|temperature|histogram|bracket/i.test(metaText)) return "stack";
  if (/priority\s*queue|heapq|min[-\s]*heap|max[-\s]*heap|kth\s*largest|top\s*k/i.test(metaText)) return "heap";
  if (/linked\s*list|listnode|\.next\b|floyd|tortoise/i.test(metaText)) return "linked-list";
  if (/\bbreadth[-\s]*first|\bbfs\b|level\s*order|rotting\s*oranges|queue\.(popleft|poll|shift)/i.test(metaText)) return "bfs";
  if (/binary\s*tree|\btreenode\b|\bbst\b|lowest\s*common\s*ancestor|invert\s*binary\s*tree|\.left\b.*\.right\b/i.test(metaText)) return "tree";
  if (/\bdepth[-\s]*first|\bdfs\b|number\s*of\s*islands|grid\[r\]\[c\]/i.test(metaText)) return "dfs";
  if (/\bgraph\b|course\s*schedule|topological|indegree|adjacency|\badj\b/i.test(metaText)) return "graph";
  if (/dynamic\s*programming|\bmemo\b|house\s*robber|coin\s*change|knapsack|dp\[/i.test(metaText)) return "dp";
  if (/backtrack|subset|permutation|combination|n-queen|path\.pop/i.test(metaText)) return "backtracking";
  if (/\bquicksort\b|\bmergesort\b|\bbubble\s*sort|\bsort\s+colors|custom\s+comparator|in-place\s+sort/i.test(metaText)) return "sorting";
  if (/two\s*pointer|3sum|two\s*sum\s*ii|container\s*with\s*most\s*water|trapping\s*rain/i.test(metaText)) return "two-pointers";
  if (/\bqueue\b|fifo/i.test(metaText)) return "queue";
  if (/\brecursion\b|recursive|call\s*stack|fibonacci/i.test(metaText)) return "recursion";
  if (/\bhashmap\b|\bdictionary\b|dict\b|seen|unordered_map|two\s*sum/i.test(metaText)) return "hash-array";

  // Infer from AST/syntax cues in student code
  if (/\.push\([\s\S]{0,120}\.pop\(|stack/i.test(code)) return "stack";
  if (/left\s*<=\s*right[\s\S]{0,200}mid/i.test(code)) return "binary-search";
  if (/left\s*<\s*right/i.test(code)) return "two-pointers";
  if (/dp\[/i.test(code)) return "dp";
  if (/new\s+(HashMap|unordered_map|Set|HashSet)|\bdict\(|=\s*\{\}/i.test(code)) return "hash-array";

  return "hash-array";
}

function splitCodeLines(code = "") {
  return String(code || "").replace(/\r\n/g, "\n").split("\n");
}

function findMatchingCodeLine(lines, patterns = [], fallbackIdx = 0) {
  if (!Array.isArray(lines) || !lines.length) return 0;
  for (const pat of patterns) {
    const idx = lines.findIndex(line => pat.test(line));
    if (idx !== -1) return idx;
  }
  return Math.max(0, Math.min(fallbackIdx, lines.length - 1));
}

function parseSampleArrayAndTarget(problem = {}) {
  const sampleSources = [
    ...(Array.isArray(problem.examples) ? problem.examples.map(e => `${e.input || ""} ${e.raw || ""}`) : []),
    problem.description || ""
  ].join("\n");

  const arrMatch = sampleSources.match(/\[(\s*-?\d+(?:\s*,\s*-?\d+){1,11}\s*)\]/);
  const items = arrMatch
    ? arrMatch[1].split(",").map(s => Number(s.trim())).filter(Number.isFinite)
    : null;

  const targetMatch = sampleSources.match(/(?:target|k|key|sum|amount)\s*=\s*(-?\d+)/i);
  const target = targetMatch ? Number(targetMatch[1]) : null;

  return { items, target };
}

function buildPatternTraceSteps(pattern, { problem = {}, codeLines = [], analysis = {} } = {}) {
  const { items: parsedItems, target: parsedTarget } = parseSampleArrayAndTarget(problem);
  const findLine = (pats, fb) => findMatchingCodeLine(codeLines, pats, fb);
  const steps = [];

  if (pattern === "binary-search") {
    const arr = (parsedItems && parsedItems.length >= 4) ? parsedItems.slice(0, 8) : [4, 5, 6, 7, 0, 1, 2];
    const rotated = /rotated/i.test(problem.title || "") || (arr.length >= 2 && arr[0] > arr[arr.length - 1]);
    const tgt = parsedTarget !== null ? parsedTarget : (rotated ? 0 : arr[Math.max(1, arr.length - 2)]);
    let L = 0;
    let R = arr.length - 1;
    let iter = 1;
    const eliminated = new Set();

    while (L <= R && iter <= 6) {
      const M = Math.floor((L + R) / 2);
      const midVal = arr[M];
      let note = "";
      let nextL = L;
      let nextR = R;
      let found = false;

      if (midVal === tgt) {
        found = true;
        note = `arr[${M}] == ${tgt}. Target found at index ${M}.`;
      } else if (rotated) {
        if (arr[L] <= midVal) {
          if (tgt >= arr[L] && tgt < midVal) {
            note = `Left half [${L}..${M}] is sorted and contains ${tgt}. Discard right half [${M}..${R}].`;
            for (let k = M; k <= R; k++) eliminated.add(k);
            nextR = M - 1;
          } else {
            note = `Left half [${L}..${M}] is sorted (${arr[L]}..${midVal}); ${tgt} is outside it. Search right half [${M + 1}..${R}].`;
            for (let k = L; k <= M; k++) eliminated.add(k);
            nextL = M + 1;
          }
        } else {
          if (tgt > midVal && tgt <= arr[R]) {
            note = `Right half [${M}..${R}] is sorted and contains ${tgt}. Discard left half [${L}..${M}].`;
            for (let k = L; k <= M; k++) eliminated.add(k);
            nextL = M + 1;
          } else {
            note = `Right half [${M}..${R}] is sorted (${midVal}..${arr[R]}); ${tgt} is outside it. Search left half [${L}..${M - 1}].`;
            for (let k = M; k <= R; k++) eliminated.add(k);
            nextR = M - 1;
          }
        }
      } else if (midVal < tgt) {
        note = `arr[${M}] = ${midVal} < ${tgt}. Discard left half [${L}..${M}] and move left = ${M + 1}.`;
        for (let k = L; k <= M; k++) eliminated.add(k);
        nextL = M + 1;
      } else {
        note = `arr[${M}] = ${midVal} > ${tgt}. Discard right half [${M}..${R}] and move right = ${M - 1}.`;
        for (let k = M; k <= R; k++) eliminated.add(k);
        nextR = M - 1;
      }

      const lineIndex = found
        ? findLine([/return\s+mid/, /==\s*target/i], Math.min(4, codeLines.length - 1))
        : (iter === 1
          ? findLine([/mid\s*=|middle/i, /while/i], Math.min(2, codeLines.length - 1))
          : findLine([/if\s*\(|if\s+/, /left\s*=|right\s*=/i], Math.min(3, codeLines.length - 1)));

      steps.push({
        step: iter,
        title: found ? `Match Found at index ${M}` : `Probe Midpoint mid=${M} (arr[${M}]=${midVal})`,
        action: found ? "Return Match" : "Compare & Halve",
        lineIndex,
        explanation: note,
        variables: { left: L, right: R, mid: M, "nums[mid]": midVal, target: tgt },
        visual: {
          kind: "binary-search",
          items: arr,
          left: L,
          right: R,
          mid: M,
          target: tgt,
          foundIndex: found ? M : -1,
          eliminated: Array.from(eliminated)
        }
      });

      if (found) break;
      L = nextL;
      R = nextR;
      iter++;
    }
    return steps;
  }

  if (pattern === "sliding-window") {
    const arr = (parsedItems && parsedItems.length >= 4) ? parsedItems.slice(0, 8) : [2, 1, 5, 1, 3, 2];
    const k = parsedTarget && parsedTarget > 0 && parsedTarget <= arr.length ? parsedTarget : 3;
    let sum = 0;
    let best = 0;
    let L = 0;
    for (let R = 0; R < arr.length && steps.length < 7; R++) {
      sum += arr[R];
      let shrunk = false;
      if (R - L + 1 > k) {
        sum -= arr[L];
        L++;
        shrunk = true;
      }
      if (R - L + 1 === k) best = Math.max(best, sum);
      steps.push({
        step: steps.length + 1,
        title: shrunk ? `Slide Window [${L}..${R}]` : `Expand Window to Index ${R}`,
        action: shrunk ? "Expand R & Shrink L" : "Expand Right",
        lineIndex: findLine(shrunk ? [/left\s*\+=|left\+\+|pop|remove/i, /while/i] : [/for|right/i], 1),
        explanation: `Include arr[${R}] = ${arr[R]}. Window [${L}..${R}] sum = ${sum}, best = ${best}.`,
        variables: { left: L, right: R, windowSum: sum, best, windowSize: k },
        visual: { kind: "sliding-window", items: arr, left: L, right: R, windowSum: sum, best }
      });
    }
    return steps;
  }

  if (pattern === "two-pointers") {
    const arr = (parsedItems && parsedItems.length >= 4) ? parsedItems.slice(0, 7) : [1, 8, 6, 2, 5, 4, 8];
    const tgt = parsedTarget !== null ? parsedTarget : arr[0] + arr[arr.length - 1];
    let L = 0;
    let R = arr.length - 1;
    let iter = 1;
    while (L < R && iter <= 5) {
      const pairSum = arr[L] + arr[R];
      const matched = pairSum === tgt;
      steps.push({
        step: iter,
        title: matched ? `Pair Matched (${arr[L]} + ${arr[R]})` : `Evaluate Pair [${L}, ${R}]`,
        action: matched ? "Match Found" : pairSum < tgt ? "Advance Left" : "Retreat Right",
        lineIndex: findLine(matched ? [/return/i] : [/while/i, /left|right/i], 2),
        explanation: matched
          ? `arr[${L}] + arr[${R}] = ${pairSum} matches target ${tgt}.`
          : `arr[${L}] + arr[${R}] = ${pairSum}. ${pairSum < tgt ? "Move left inward." : "Move right inward."}`,
        variables: { left: L, right: R, "arr[left]": arr[L], "arr[right]": arr[R], sum: pairSum },
        visual: { kind: "two-pointers", items: arr, left: L, right: R, matched }
      });
      if (matched) break;
      if (pairSum < tgt) L++;
      else R--;
      iter++;
    }
    return steps;
  }

  if (pattern === "stack") {
    const temps = (parsedItems && parsedItems.length >= 4) ? parsedItems.slice(0, 6) : [73, 74, 75, 71, 69, 76];
    const st = [];
    for (let i = 0; i < temps.length; i++) {
      const val = temps[i];
      const popped = [];
      while (st.length && st[st.length - 1].val < val) {
        popped.push(st.pop());
      }
      st.push({ idx: i, val });
      steps.push({
        step: i + 1,
        title: popped.length ? `Pop ${popped.length} & Push ${val}` : `Push idx ${i} (${val})`,
        action: popped.length ? "Resolve Top & Push" : "Push to Stack",
        lineIndex: findLine(popped.length ? [/while.*stack|pop/i] : [/push|append/i], 2),
        explanation: popped.length
          ? `${val} > ${popped.map(p => p.val).join(", ")}: resolved ${popped.length} item(s), then pushed (${i}: ${val}).`
          : `Stack invariant holds; pushed (${i}: ${val}) onto stack.`,
        variables: { i, current: val, stackSize: st.length, top: val },
        visual: { kind: "stack", items: temps, currentIndex: i, stack: st.map(x => `${x.val}@${x.idx}`), poppedCount: popped.length }
      });
    }
    return steps;
  }

  if (pattern === "queue") {
    const items = (parsedItems && parsedItems.length >= 3) ? parsedItems.slice(0, 6) : [10, 20, 30, 40];
    const q = [];
    for (let i = 0; i < items.length; i++) {
      q.push(items[i]);
      steps.push({
        step: steps.length + 1,
        title: `Enqueue ${items[i]}`,
        action: "Enqueue",
        lineIndex: findLine([/enqueue|push|offer|append/i], 1),
        explanation: `Added ${items[i]} to rear of FIFO queue.`,
        variables: { front: q[0], rear: q[q.length - 1], size: q.length },
        visual: { kind: "queue", queue: [...q], activeOp: "enqueue", highlight: items[i] }
      });
    }
    const frontItem = q.shift();
    steps.push({
      step: steps.length + 1,
      title: `Dequeue ${frontItem}`,
      action: "Dequeue Front",
      lineIndex: findLine([/dequeue|poll|popleft|shift/i], 2),
      explanation: `Removed oldest item ${frontItem} from front; next front is ${q[0] ?? "empty"}.`,
      variables: { dequeued: frontItem, front: q[0] ?? "null", size: q.length },
      visual: { kind: "queue", queue: [...q], activeOp: "dequeue", highlight: frontItem }
    });
    return steps;
  }

  if (pattern === "heap") {
    const arr = (parsedItems && parsedItems.length >= 4) ? parsedItems.slice(0, 6) : [3, 2, 1, 5, 6, 4];
    const heap = [];
    const k = parsedTarget && parsedTarget > 0 && parsedTarget <= arr.length ? parsedTarget : 3;
    for (let i = 0; i < arr.length; i++) {
      heap.push(arr[i]);
      heap.sort((a, b) => a - b);
      let evicted = null;
      if (heap.length > k) evicted = heap.shift();
      steps.push({
        step: i + 1,
        title: evicted !== null ? `Push ${arr[i]} & Pop Min ${evicted}` : `Insert ${arr[i]} into Min-Heap`,
        action: evicted !== null ? "Maintain Size K" : "Heap Push",
        lineIndex: findLine([/heappush|offer|add|pop/i], 2),
        explanation: evicted !== null
          ? `Inserted ${arr[i]}, heap exceeded K=${k}, popped minimum ${evicted}. Root = ${heap[0]}.`
          : `Inserted ${arr[i]} and restored min-heap property. Current min root = ${heap[0]}.`,
        variables: { i, inserted: arr[i], evicted: evicted ?? "none", heapRoot: heap[0], k },
        visual: { kind: "heap", heap: [...heap], highlightVal: arr[i], evicted }
      });
    }
    return steps;
  }

  if (pattern === "linked-list") {
    const nodes = (parsedItems && parsedItems.length >= 3) ? parsedItems.slice(0, 6) : [1, 2, 3, 4, 5];
    for (let i = 0; i < nodes.length; i++) {
      const slow = Math.min(i, Math.floor(i));
      steps.push({
        step: i + 1,
        title: `Visit Node [${i}] (${nodes[i]})`,
        action: i === 0 ? "Initialize Head" : "Advance Pointers",
        lineIndex: findLine(i === 0 ? [/head|curr|slow/i] : [/\.next|curr\s*=|slow\s*=/i], Math.min(2, codeLines.length - 1)),
        explanation: `Pointer curr is at node [${i}] with value ${nodes[i]}; next links to ${i + 1 < nodes.length ? nodes[i + 1] : "null"}.`,
        variables: { prev: i > 0 ? nodes[i - 1] : "null", curr: nodes[i], next: nodes[i + 1] ?? "null" },
        visual: { kind: "linked-list", items: nodes, curr: i, prev: i - 1 }
      });
    }
    return steps;
  }

  if (pattern === "tree") {
    const vals = [1, 2, 3, 4, 5, 6];
    const order = [0, 1, 3, 4, 2, 5];
    const visited = [];
    order.forEach((nodeIdx, stepNum) => {
      visited.push(nodeIdx);
      steps.push({
        step: stepNum + 1,
        title: `Traverse Node ${vals[nodeIdx]}`,
        action: stepNum === 0 ? "Visit Root" : "Visit Subtree Node",
        lineIndex: findLine([/root|node|left|right/i], Math.min(2, codeLines.length - 1)),
        explanation: `Visiting node ${vals[nodeIdx]} and recording its subtree contribution.`,
        variables: { node: vals[nodeIdx], visitedCount: visited.length, depth: nodeIdx === 0 ? 0 : nodeIdx <= 2 ? 1 : 2 },
        visual: { kind: "tree", nodes: vals, current: nodeIdx, visited: [...visited] }
      });
    });
    return steps;
  }

  if (pattern === "bfs" || pattern === "dfs" || pattern === "graph" || pattern === "dijkstra") {
    const isBfs = pattern === "bfs" || pattern === "graph";
    const isDijkstra = pattern === "dijkstra";
    const nodes = ["0", "1", "2", "3", "4"];
    const edges = [
      { from: 0, to: 1, w: 4 },
      { from: 0, to: 2, w: 1 },
      { from: 2, to: 1, w: 2 },
      { from: 1, to: 3, w: 1 },
      { from: 2, to: 4, w: 5 },
      { from: 3, to: 4, w: 2 }
    ];
    const visitSeq = isDijkstra ? [0, 2, 1, 3, 4] : isBfs ? [0, 1, 2, 3, 4] : [0, 1, 3, 4, 2];
    const visited = [];
    const dist = { 0: 0, 1: "∞", 2: "∞", 3: "∞", 4: "∞" };
    visitSeq.forEach((u, idx) => {
      visited.push(u);
      if (isDijkstra) {
        if (u === 0) { dist[1] = 4; dist[2] = 1; }
        if (u === 2) { dist[1] = 3; dist[4] = 6; }
        if (u === 1) { dist[3] = 4; }
        if (u === 3) { dist[4] = 6; }
      }
      const frontier = visitSeq.slice(idx + 1, idx + 3);
      steps.push({
        step: idx + 1,
        title: `${isDijkstra ? "Relax & Settle" : isBfs ? "Dequeue & Expand" : "DFS Visit"} Node ${u}`,
        action: isDijkstra ? "Relax Edges" : isBfs ? "BFS Expand" : "DFS Explore",
        lineIndex: findLine([/queue|stack|visited|dfs|bfs|dist/i], Math.min(2, codeLines.length - 1)),
        explanation: isDijkstra
          ? `Finalized node ${u} with shortest distance ${dist[u]} and relaxed outgoing edges.`
          : `Explored vertex ${u}; neighbors queued/stacked: [${frontier.join(", ") || "none"}].`,
        variables: isDijkstra
          ? { current: u, "dist[u]": dist[u], visited: `[${visited.join(",")}]` }
          : { current: u, [isBfs ? "queue" : "callStack"]: `[${frontier.join(",")}]`, visited: `[${visited.join(",")}]` },
        visual: {
          kind: pattern,
          nodes,
          edges,
          current: u,
          visited: [...visited],
          frontier,
          distances: isDijkstra ? { ...dist } : null
        }
      });
    });
    return steps;
  }

  if (pattern === "dp") {
    const arr = (parsedItems && parsedItems.length >= 4) ? parsedItems.slice(0, 6) : [2, 7, 9, 3, 1];
    const dp = new Array(arr.length).fill(0);
    for (let i = 0; i < arr.length; i++) {
      if (i === 0) dp[0] = arr[0];
      else if (i === 1) dp[1] = Math.max(arr[0], arr[1]);
      else dp[i] = Math.max(dp[i - 1], dp[i - 2] + arr[i]);
      steps.push({
        step: i + 1,
        title: `Compute dp[${i}] = ${dp[i]}`,
        action: i < 2 ? "Base Case" : "DP Transition",
        lineIndex: findLine(i < 2 ? [/dp\[0\]|dp\[1\]/i] : [/dp\[i\]|max\(/i], Math.min(2, codeLines.length - 1)),
        explanation: i < 2
          ? `Initialized base state dp[${i}] = ${dp[i]} using input[${i}] = ${arr[i]}.`
          : `Transitioned dp[${i}] = max(dp[${i - 1}]=${dp[i - 1]}, dp[${i - 2}]=${dp[i - 2]} + ${arr[i]}) = ${dp[i]}.`,
        variables: { i, "input[i]": arr[i], "dp[i]": dp[i] },
        visual: { kind: "dp", items: arr, dp: dp.slice(0, i + 1), totalLen: arr.length, current: i, deps: i >= 2 ? [i - 1, i - 2] : [] }
      });
    }
    return steps;
  }

  if (pattern === "backtracking" || pattern === "recursion") {
    const nums = (parsedItems && parsedItems.length >= 3) ? parsedItems.slice(0, 3) : [1, 2, 3];
    const snapshots = [
      { depth: 0, path: [], action: "Enter Root", note: `Start exploring choices from [${nums.join(", ")}].`, undo: false },
      { depth: 1, path: [nums[0]], action: `Choose ${nums[0]}`, note: `Append ${nums[0]} to active path and recurse.`, undo: false },
      { depth: 2, path: [nums[0], nums[1]], action: `Choose ${nums[1]}`, note: `Append ${nums[1]} and record valid branch state.`, undo: false },
      { depth: 1, path: [nums[0]], action: `Backtrack (Pop ${nums[1]})`, note: `Undo ${nums[1]} to restore [${nums[0]}] before trying next sibling.`, undo: true },
      { depth: 2, path: [nums[0], nums[2]], action: `Choose ${nums[2]}`, note: `Explore sibling branch with ${nums[2]}.`, undo: false }
    ];
    snapshots.forEach((snap, idx) => {
      steps.push({
        step: idx + 1,
        title: snap.action,
        action: snap.action,
        lineIndex: findLine(snap.undo ? [/pop/i] : [/push|append|backtrack|dfs/i], Math.min(2, codeLines.length - 1)),
        explanation: snap.note,
        variables: { depth: snap.depth, path: `[${snap.path.join(",")}]`, undo: snap.undo },
        visual: { kind: pattern, items: nums, path: snap.path, depth: snap.depth, undo: snap.undo }
      });
    });
    return steps;
  }

  if (pattern === "sorting") {
    const arr = (parsedItems && parsedItems.length >= 4) ? [...parsedItems.slice(0, 6)] : [5, 1, 4, 2, 8];
    const sorted = [];
    for (let i = 0; i < arr.length - 1 && steps.length < 6; i++) {
      let minIdx = i;
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      const didSwap = minIdx !== i;
      if (didSwap) [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
      sorted.push(i);
      steps.push({
        step: steps.length + 1,
        title: didSwap ? `Swap indices ${i} ↔ ${minIdx}` : `Keep index ${i} (${arr[i]})`,
        action: didSwap ? "Swap" : "Confirmed Order",
        lineIndex: findLine([/swap|if\s*\(|for/i], 1),
        explanation: didSwap
          ? `Placed smaller element ${arr[i]} into sorted position ${i}.`
          : `Element ${arr[i]} is already in its sorted position ${i}.`,
        variables: { pass: i + 1, compareA: i, compareB: minIdx, swapped: didSwap },
        visual: { kind: "sorting", items: [...arr], compareA: i, compareB: minIdx, swapped: didSwap, sorted: [...sorted] }
      });
    }
    return steps;
  }

  // Default: Array + Hash Map lookup
  const arr = (parsedItems && parsedItems.length >= 3) ? parsedItems.slice(0, 6) : [2, 7, 11, 15];
  const tgt = parsedTarget !== null ? parsedTarget : arr[0] + arr[1];
  const seen = {};
  for (let i = 0; i < arr.length; i++) {
    const complement = tgt - arr[i];
    const hit = Object.prototype.hasOwnProperty.call(seen, complement);
    steps.push({
      step: i + 1,
      title: hit ? `Hash Hit at index ${i}` : `Inspect arr[${i}] = ${arr[i]}`,
      action: hit ? "Return Indices" : "Store in HashMap",
      lineIndex: findLine(hit ? [/return/i, /containsKey|in\s+seen/i] : [/for|map|seen/i], 1),
      explanation: hit
        ? `Complement ${complement} found in seen at index ${seen[complement]}. Pair is [${seen[complement]}, ${i}].`
        : `Complement ${complement} is not in seen yet. Store ${arr[i]} -> ${i} in map.`,
      variables: { i, "nums[i]": arr[i], target: tgt, complement, seenSize: Object.keys(seen).length },
      visual: { kind: "hash-array", items: arr, current: i, complement, map: { ...seen }, found: hit }
    });
    if (hit) break;
    seen[arr[i]] = i;
  }
  return steps;
}

function buildAdaptiveAlgorithmTrace({ problem = {}, analysis = {}, sourceCode = "", language = "python3" } = {}) {
  const code = String(sourceCode || analysis?.solutions?.optimal?.code || analysis?.optimalCode || "").trim();
  const codeLines = splitCodeLines(code);
  const pattern = classifyAlgorithmPattern({ problem, sourceCode: code, analysis });
  const profile = PATTERN_PROFILES[pattern] || PATTERN_PROFILES["hash-array"];

  // Prefer AI/curriculum steps if they carry genuine trace state, enriching with synchronized lineIndex + visual kind
  const aiDrySteps = Array.isArray(analysis?.dryRunSteps) && analysis.dryRunSteps.length ? analysis.dryRunSteps : null;
  const patternSteps = buildPatternTraceSteps(pattern, { problem, codeLines, analysis });

  // Merge AI step narration with structured visual states cleanly so visuals stay problem-accurate & synchronized
  const steps = patternSteps.map((step, idx) => {
    const aiStep = aiDrySteps && aiDrySteps[idx];
    return {
      ...step,
      aiSummary: aiStep ? `${aiStep.state || ""} — ${aiStep.action || ""}`.trim() : null,
      codeLine: codeLines[step.lineIndex] || ""
    };
  });

  return {
    pattern,
    label: profile.label,
    visualKind: profile.visualKind,
    language,
    isLiveExecution: false,
    note: "Conceptual dry-run trace synchronized with code lines and tracked variables (use Run Code for actual sandbox execution).",
    codeLines,
    steps
  };
}

function buildDeterministicLearningGuide({
  action = "overview",
  stage = "understand",
  hintIndex = 1,
  problem = {},
  language = "python3"
} = {}) {
  const pattern = classifyAlgorithmPattern({ problem, sourceCode: "", analysis: {} });
  const profile = PATTERN_PROFILES[pattern] || PATTERN_PROFILES["hash-array"];
  const title = problem.title || "Selected DSA Problem";
  const langLabel = language === "java" ? "Java" : language === "cpp" ? "C++" : "Python";
  const desc = (problem.description || "").trim();
  const ex = Array.isArray(problem.examples) && problem.examples[0]
    ? `${problem.examples[0].input || ""} -> ${problem.examples[0].output || ""}`
    : null;

  const idx = Math.max(0, Math.min(Number(hintIndex) - 1 || 0, profile.hintLevels.length - 1));
  const trace = buildAdaptiveAlgorithmTrace({ problem, analysis: {}, sourceCode: "", language });

  let titleHeading = `Learning Mode — ${title}`;
  let body = "";
  let followUp = "Try writing just the loop bounds or base case in the editor, or ask for a smaller hint.";
  let revealCode = null;

  if (action === "hint") {
    titleHeading = `Hint ${idx + 1} of ${profile.hintLevels.length} (${profile.label})`;
    body = profile.hintLevels[idx];
    followUp = idx + 1 < profile.hintLevels.length
      ? "Try applying this clue to your approach before asking for the next hint."
      : "You have all structural hints — click Show Next Step or try coding in the workspace.";
  } else if (action === "simpler") {
    titleHeading = "Simpler Intuition & Mental Model";
    body = `Think of this problem using ${profile.label}: ${profile.intuition} Instead of scanning everything repeatedly, ask at each step what single invariant lets you safely move forward without revisiting discarded work.`;
  } else if (action === "example") {
    titleHeading = "Worked Small Example Walkthrough";
    body = ex
      ? `Example from problem: ${ex}. Walk through Step 1 (${trace.steps[0]?.explanation || "inspect the first candidate"}) and trace how the state updates step by step.`
      : `Trace through a small sample using ${profile.label}: ${trace.steps.slice(0, 3).map((s, i) => `Step ${i + 1}: ${s.explanation}`).join(" | ")}`;
  } else if (action === "next-step") {
    const stageOrder = ["understand", "concept", "intuition", "first-step", "hint", "approach"];
    const nextIdx = Math.min(stageOrder.length - 1, Math.max(0, stageOrder.indexOf(stage) + 1));
    titleHeading = `Step ${nextIdx + 1}: ${LEARNING_STAGES[nextIdx]?.label || "Approach Setup"}`;
    body = nextIdx <= 1
      ? `Relevant Pattern: ${profile.concept}. Identify the input constraint size to decide whether O(N²) passes or whether ${profile.complexity.time} is required.`
      : nextIdx === 2
        ? `Core Intuition: ${profile.intuition}`
        : `Concrete First Step (${langLabel}): ${profile.firstStep}`;
  } else if (action === "reveal-solution") {
    titleHeading = `Complete ${profile.label} Solution (${langLabel})`;
    revealCode = problem.acceptedCodeByLang?.[language] || problem.acceptedCode || null;
    body = revealCode
      ? `Here is a reference ${langLabel} solution implementing ${profile.label} (${profile.complexity.time} time, ${profile.complexity.space} space). Review each step against the synchronized dry run.`
      : `A verified prewritten code template is not bundled locally for "${title}". Switch to AI Review when live Gemini/OpenAI is configured, or start from this ${langLabel} skeleton using ${profile.label}: ${profile.firstStep}`;
  } else {
    titleHeading = `Guided Problem Breakdown — ${title}`;
    body = `${desc ? desc.slice(0, 280) + (desc.length > 280 ? "..." : "") + " " : ""}Relevant Pattern: ${profile.label} (${profile.complexity.time} target). Start with: ${profile.firstStep}`;
  }

  return {
    mode: "learning",
    action,
    stage,
    pattern,
    patternLabel: profile.label,
    heading: titleHeading,
    guidance: body,
    problemUnderstanding: {
      whatItAsks: desc || `Understand and design an algorithm for ${title} using ${profile.label}.`,
      concept: profile.concept,
      intuition: profile.intuition,
      firstStep: profile.firstStep
    },
    followUp,
    hints: profile.hintLevels,
    expectedComplexity: profile.complexity,
    relatedConcepts: profile.practiceTopics,
    revealedCode: revealCode,
    trace
  };
}

async function generateLearningStepGuide({
  action = "overview",
  stage = "understand",
  hintIndex = 1,
  problem = {},
  problemTitle = "",
  problemSlug = "",
  problemDescription = "",
  language = "python3",
  sourceCode = "",
  provider = null
} = {}) {
  const resolved = retrieveProblem({
    problemTitle,
    problemSlug,
    problemDescription
  });
  const effectiveProblem = {
    ...(resolved || {}),
    title: problem.title || problemTitle || resolved?.title || "DSA Problem",
    slug: problem.slug || problemSlug || resolved?.slug || null,
    description: problemDescription || problem.description || resolved?.description || "",
    topics: problem.topics || resolved?.topics || []
  };

  const deterministic = buildDeterministicLearningGuide({
    action,
    stage,
    hintIndex,
    problem: effectiveProblem,
    language
  });

  // If requesting revealed solution on a live AI provider & no canonical template exists, ask provider cleanly
  if (provider && typeof provider.analyze === "function" && provider.providerName !== "local" && action === "reveal-solution" && !deterministic.revealedCode) {
    try {
      const res = await provider.analyze({
        instructions: `Act as a calm programming teacher. Provide a concise, complete working solution in ${language} plus clear core intuition for this problem.`,
        input: `PROBLEM: ${effectiveProblem.title}\nDESCRIPTION: ${effectiveProblem.description}\nSTUDENT CODE (optional):\n${sourceCode || "(none)"}`,
        problemContext: effectiveProblem.description,
        problemSlug: effectiveProblem.slug,
        language,
        sourceCode: sourceCode || "// Learning Mode: generate optimal teaching solution",
        verdict: "Learning Mode"
      });
      if (res?.analysis?.optimalCode) {
        deterministic.revealedCode = res.analysis.optimalCode;
        deterministic.guidance = res.analysis.optimalApproach?.whyItWorks || deterministic.guidance;
        deterministic.provider = res.provider;
        deterministic.model = res.model;
      }
    } catch (err) {
      deterministic.fallbackNotice = err?.message || "Live AI provider unavailable; showing structured pattern guide.";
    }
  }

  deterministic.provider = deterministic.provider || "local";
  return deterministic;
}

module.exports = {
  LEARNING_STAGES,
  PATTERN_PROFILES,
  classifyAlgorithmPattern,
  buildAdaptiveAlgorithmTrace,
  buildDeterministicLearningGuide,
  generateLearningStepGuide
};
