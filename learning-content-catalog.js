"use strict";

/**
 * DSAverse — Integrated Learning Coach Content & Assessment Catalog
 *
 * Single source of truth for:
 * 1. Topic curriculum metadata, prerequisites, and 10-section structured note slots
 *    (authored Java notes/materials remain empty until supplied by the instructor).
 * 2. Verified practice problems mapped cleanly by slug, difficulty, topics, and LeetCode URL.
 * 3. Server-graded MCQ question bank for Topic Assessments & Mock Tests.
 * 4. Direct mappings into Algorithm Lab visualizer presets.
 */

const EMPTY_NOTES_MESSAGE =
  "Java notes and worked examples for this topic are not uploaded yet. Use Practice Questions, Algorithm Lab, or Ask AI below while official materials are added.";

const TOPIC_TO_VISUALIZER = {
  "arrays": { algorithmId: "linear-search", label: "Visualize Array Scan (Linear Search)" },
  "hashmap": { algorithmId: "two-sum", label: "Visualize Two Sum Hash Lookup" },
  "arrays-hashing": { algorithmId: "two-sum", label: "Visualize Two Sum Hashing" },
  "two-pointers": { algorithmId: "two-pointers", label: "Visualize Two Pointers" },
  "sliding-window": { algorithmId: "sliding-window", label: "Visualize Sliding Window" },
  "prefix-sum": { algorithmId: "prefix-sum", label: "Visualize Prefix Sum" },
  "binary-search": { algorithmId: "binary-search", label: "Visualize Binary Search" },
  "binary-search-on-answer": { algorithmId: "binary-search", label: "Visualize Binary Search" },
  "linked-lists": { algorithmId: "linked-list-traversal", label: "Visualize Linked Lists" },
  "stack": { algorithmId: "stack-operations", label: "Visualize Stack Operations" },
  "monotonic-stack": { algorithmId: "stack-operations", label: "Visualize Stack Operations" },
  "queue": { algorithmId: "queue-operations", label: "Visualize Queue Operations" },
  "trees": { algorithmId: "tree-level-order", label: "Visualize Tree Traversals" },
  "dfs-bfs": { algorithmId: "graph-bfs", label: "Visualize Graph BFS / DFS" },
  "dynamic-programming": { algorithmId: "dp-climbing-stairs", label: "Visualize DP Tabulation" }
};

const APPROVED_VIDEO_LIBRARY = {
  basicSorting: {
    id: "vid-basic-sorting",
    filename: "basic_sorting.mp4",
    url: "/learning-videos/basic_sorting.mp4",
    title: "Sorting Fundamentals — Bubble, Selection & Insertion Sort",
    durationSeconds: 110,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  binarySearch: {
    id: "vid-binary-search",
    filename: "binary-search.mp4",
    url: "/learning-videos/binary-search.mp4",
    title: "Binary Search — Sorted Array Divide & Conquer",
    durationSeconds: 32,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  graphTraversal: {
    id: "vid-graph-traversal",
    filename: "graph_treversal.mp4",
    url: "/learning-videos/graph_treversal.mp4",
    title: "Graph Traversal — BFS vs DFS Exploration",
    durationSeconds: 110,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  hashmap: {
    id: "vid-hashmap",
    filename: "hashmap_exp.mp4",
    url: "/learning-videos/hashmap_exp.mp4",
    title: "HashMap Explained — Hashing, Keys, Values & Collisions",
    durationSeconds: 78,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  heapPriorityQueue: {
    id: "vid-heap-priority-queue",
    filename: "heap_priority_queue.mp4",
    url: "/learning-videos/heap_priority_queue.mp4",
    title: "Heap & Priority Queue Explained",
    durationSeconds: 101,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  linkedLists: {
    id: "vid-linked-lists",
    filename: "linked-lists-explained.mp4",
    url: "/learning-videos/linked-lists-explained.mp4",
    title: "Linked Lists Explained — Nodes & Pointers",
    durationSeconds: 85,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  mergeSort: {
    id: "vid-merge-sort",
    filename: "merge_sort.mp4",
    url: "/learning-videos/merge_sort.mp4",
    title: "Merge Sort Explained — Divide & Conquer Visually",
    durationSeconds: 97,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  queue: {
    id: "vid-queue",
    filename: "queue-explained.mp4",
    url: "/learning-videos/queue-explained.mp4",
    title: "Queue Explained — FIFO, Enqueue, Dequeue & Front",
    durationSeconds: 86,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  quickSort: {
    id: "vid-quick-sort",
    filename: "quick_sort.mp4",
    url: "/learning-videos/quick_sort.mp4",
    title: "Quick Sort Explained — Pivot, Partition & Sorting",
    durationSeconds: 96,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  stack: {
    id: "vid-stack",
    filename: "stack-explained.mp4",
    url: "/learning-videos/stack-explained.mp4",
    title: "Stack Explained — LIFO, Push, Pop & Peek",
    durationSeconds: 77,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  treesFundamentals: {
    id: "vid-trees-fundamentals",
    filename: "trees-explained.mp4",
    url: "/learning-videos/trees-explained.mp4",
    title: "Trees Explained — Root, Parent, Child & Binary Trees",
    durationSeconds: 86,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  },
  treeTraversal: {
    id: "vid-tree-traversal",
    filename: "tree_traversal.mp4",
    url: "/learning-videos/tree_traversal.mp4",
    title: "Tree Traversal Explained — DFS, BFS & Level Order",
    durationSeconds: 101,
    brandLabel: "DSAverse",
    brandSublabel: "Visual Learning"
  }
};

const TOPIC_TO_VIDEOS = {
  "binary-search": [APPROVED_VIDEO_LIBRARY.binarySearch],
  "hashmap": [APPROVED_VIDEO_LIBRARY.hashmap],
  "arrays-hashing": [APPROVED_VIDEO_LIBRARY.hashmap],
  "linked-lists": [APPROVED_VIDEO_LIBRARY.linkedLists],
  "stack": [APPROVED_VIDEO_LIBRARY.stack],
  "monotonic-stack": [APPROVED_VIDEO_LIBRARY.stack],
  "queue": [APPROVED_VIDEO_LIBRARY.queue],
  "trees": [APPROVED_VIDEO_LIBRARY.treesFundamentals, APPROVED_VIDEO_LIBRARY.treeTraversal],
  "dfs-bfs": [APPROVED_VIDEO_LIBRARY.graphTraversal],
  "heaps-priority-queues": [APPROVED_VIDEO_LIBRARY.heapPriorityQueue]
};

const CURRICULUM_TOPICS = {
  "complexity": {
    id: "complexity",
    taxonomyId: "arrays-hashing",
    title: "Time & Space Complexity",
    category: "1. Foundations",
    order: 1,
    difficulty: "Beginner",
    prerequisites: [],
    summary: "Asymptotic notation (Big-O), growth rates, loop cost estimation, and auxiliary space.",
    keywords: ["complexity", "big o", "time limit", "asymptotic", "logarithmic"]
  },
  "recursion": {
    id: "recursion",
    taxonomyId: "recursion",
    title: "Recursion",
    category: "1. Foundations",
    order: 2,
    difficulty: "Beginner",
    prerequisites: ["complexity"],
    summary: "Self-referential function calls, base cases, call-stack frames, and divide-and-conquer.",
    keywords: ["recursion", "recursive", "base case", "call stack", "divide and conquer", "fibonacci", "pow"]
  },
  "arrays": {
    id: "arrays",
    taxonomyId: "arrays-hashing",
    title: "Arrays",
    category: "2. Arrays & Hashing",
    order: 3,
    difficulty: "Beginner",
    prerequisites: ["complexity"],
    summary: "Contiguous indexing, in-place traversal, partitioning, and sorting foundations.",
    keywords: ["array", "subarray", "rotate", "product of array", "maximum subarray", "sort", "merge sorted"]
  },
  "hashmap": {
    id: "hashmap",
    taxonomyId: "arrays-hashing",
    title: "HashMap",
    category: "2. Arrays & Hashing",
    order: 4,
    difficulty: "Beginner-Intermediate",
    prerequisites: ["arrays", "complexity"],
    summary: "Key-value hashing, frequency counting, complement lookup, and collision handling.",
    keywords: ["hashmap", "hash map", "frequency", "two sum", "anagram", "group anagrams", "hash"],
    resources: [
      { title: "HashMap / Hashing in C++", language: "C++", type: "PDF reference", url: "/learning-resources/hashing/HashMap_CPP.pdf" },
      { title: "HashMap / Hashing in Java", language: "Java", type: "PDF reference", url: "/learning-resources/hashing/HashMap_Java.pdf" },
      { title: "HashMap / Hashing in Python", language: "Python", type: "PDF reference", url: "/learning-resources/hashing/HashMap_Python.pdf" }
    ]
  },
  "hashset": {
    id: "hashset",
    taxonomyId: "arrays-hashing",
    title: "HashSet",
    category: "2. Arrays & Hashing",
    order: 5,
    difficulty: "Beginner",
    prerequisites: ["arrays"],
    summary: "Unique element tracking and O(1) expected duplicate or visited checks.",
    keywords: ["hashset", "hash set", "contains duplicate", "unique", "distinct", "longest consecutive"]
  },
  "prefix-sum": {
    id: "prefix-sum",
    taxonomyId: "prefix-sum",
    title: "Prefix Sum",
    category: "2. Arrays & Hashing",
    order: 6,
    difficulty: "Intermediate",
    prerequisites: ["arrays", "hashmap"],
    summary: "Running cumulative sums for constant-time subarray and range sum invariants.",
    keywords: ["prefix sum", "prefix", "running sum", "range sum", "subarray sum", "divisible by p"]
  },
  "two-pointers": {
    id: "two-pointers",
    taxonomyId: "two-pointers",
    title: "Two Pointers",
    category: "3. Core Patterns",
    order: 7,
    difficulty: "Intermediate",
    prerequisites: ["arrays"],
    summary: "Converging opposite pointers, slow/fast scanners, and in-place partition loops.",
    keywords: ["two pointer", "two-pointer", "container with most water", "palindrome", "is subsequence", "3sum", "string compression", "k-sum pairs"],
    resources: [
      { title: "Two Pointers in C++", language: "C++", type: "PDF reference", url: "/learning-resources/two-pointers/TwoPointers_CPP.pdf" },
      { title: "Two Pointers in Java", language: "Java", type: "PDF reference", url: "/learning-resources/two-pointers/TwoPointers_Java.pdf" },
      { title: "Two Pointers in Python", language: "Python", type: "PDF reference", url: "/learning-resources/two-pointers/TwoPointers_Python.pdf" }
    ]
  },
  "sliding-window": {
    id: "sliding-window",
    taxonomyId: "sliding-window",
    title: "Sliding Window",
    category: "3. Core Patterns",
    order: 8,
    difficulty: "Intermediate",
    prerequisites: ["two-pointers", "hashmap"],
    summary: "Dynamic contiguous window expansion and contraction over arrays or strings.",
    keywords: ["sliding window", "window", "longest substring", "best time to buy and sell stock", "minimum size subarray", "contiguous"]
  },
  "binary-search": {
    id: "binary-search",
    taxonomyId: "binary-search",
    title: "Binary Search",
    category: "3. Core Patterns",
    order: 9,
    difficulty: "Intermediate",
    prerequisites: ["arrays"],
    summary: "Logarithmic interval reduction on monotonic sorted sequences and rotated arrays.",
    keywords: ["binary search", "search insert", "rotated sorted", "first bad version", "upper bound", "lower bound"],
    resources: [
      { title: "Binary Search in C++", language: "C++", type: "PDF reference", url: "/learning-resources/binary-search/BinarySearch_CPP.pdf" },
      { title: "Binary Search in Java", language: "Java", type: "PDF reference", url: "/learning-resources/binary-search/BinarySearch_Java.pdf" },
      { title: "Binary Search in Python", language: "Python", type: "PDF reference", url: "/learning-resources/binary-search/BinarySearch_Python.pdf" }
    ]
  },
  "binary-search-on-answer": {
    id: "binary-search-on-answer",
    taxonomyId: "binary-search-on-answer",
    title: "Binary Search on Answer",
    category: "3. Core Patterns",
    order: 10,
    difficulty: "Intermediate",
    prerequisites: ["binary-search"],
    summary: "Searching over monotonic candidate answer ranges using feasibility checks.",
    keywords: ["koko", "eating bananas", "ship packages", "capacity", "minimize maximum", "answer space"]
  },
  "linked-lists": {
    id: "linked-lists",
    taxonomyId: "linked-lists",
    title: "Linked Lists",
    category: "4. Linear Data Structures",
    order: 11,
    difficulty: "Intermediate",
    prerequisites: ["arrays"],
    summary: "Singly/doubly linked nodes, dummy sentinel heads, pointer reversal, and cycle checks.",
    keywords: ["linked list", "list node", "reverse linked list", "cycle", "merge two sorted lists", "lru cache", "duplicate number"],
    resources: [
      { title: "Linked Lists in C++", language: "C++", type: "PDF reference", url: "/learning-resources/linked-lists/LinkedList_CPP.pdf" },
      { title: "Linked Lists in Java", language: "Java", type: "PDF reference", url: "/learning-resources/linked-lists/LinkedList_Java.pdf" },
      { title: "Linked Lists in Python", language: "Python", type: "PDF reference", url: "/learning-resources/linked-lists/LinkedList_Python.pdf" }
    ]
  },
  "stack": {
    id: "stack",
    taxonomyId: "monotonic-stack",
    title: "Stack",
    category: "4. Linear Data Structures",
    order: 12,
    difficulty: "Beginner-Intermediate",
    prerequisites: ["arrays"],
    summary: "LIFO push/pop operations, bracket validation, and monotonic stack patterns.",
    keywords: ["stack", "valid parentheses", "monotonic stack", "daily temperatures", "min stack", "eval rpn"]
  },
  "queue": {
    id: "queue",
    taxonomyId: "dfs-bfs",
    title: "Queue",
    category: "4. Linear Data Structures",
    order: 13,
    difficulty: "Beginner-Intermediate",
    prerequisites: ["arrays"],
    summary: "FIFO enqueue/dequeue buffers, BFS level waves, and deque sliding-window invariants.",
    keywords: ["queue", "deque", "circular queue", "fifo", "level order", "recent calls"]
  },
  "trees": {
    id: "trees",
    taxonomyId: "trees",
    title: "Trees",
    category: "5. Trees & Graphs",
    order: 14,
    difficulty: "Intermediate",
    prerequisites: ["recursion", "queue"],
    summary: "Binary trees, BST ordering invariants, recursive DFS traversals, and level-order BFS.",
    keywords: ["tree", "binary tree", "bst", "inorder", "preorder", "postorder", "maximum depth", "invert binary tree", "lowest common ancestor"]
  },
  "dfs-bfs": {
    id: "dfs-bfs",
    taxonomyId: "dfs-bfs",
    title: "Graphs",
    category: "5. Trees & Graphs",
    order: 15,
    difficulty: "Intermediate-Advanced",
    prerequisites: ["trees", "queue", "recursion"],
    summary: "Adjacency lists, grid flood-fill, DFS/BFS reachability, and shortest unweighted paths.",
    keywords: ["graph", "dfs", "bfs", "number of islands", "flood fill", "course schedule", "topological", "rotting oranges"]
  },
  "heaps-priority-queues": {
    id: "heaps-priority-queues",
    taxonomyId: "heaps-priority-queues",
    title: "Heap / Priority Queue",
    category: "5. Trees & Graphs",
    order: 16,
    difficulty: "Intermediate",
    prerequisites: ["trees"],
    summary: "Min-heaps and max-heaps for dynamic top-K extraction, merging sorted lists, and scheduling.",
    keywords: ["heap", "priority queue", "kth largest", "top k frequent", "merge k sorted", "median"]
  },
  "backtracking": {
    id: "backtracking",
    taxonomyId: "backtracking",
    title: "Backtracking",
    category: "6. Advanced Paradigms",
    order: 17,
    difficulty: "Intermediate-Advanced",
    prerequisites: ["recursion"],
    summary: "Decision-tree state search with choose/explore/unchoose pruning for subsets and permutations.",
    keywords: ["backtracking", "subsets", "permutations", "combination", "n-queens", "word search", "generate parentheses"]
  },
  "dynamic-programming": {
    id: "dynamic-programming",
    taxonomyId: "dynamic-programming",
    title: "Dynamic Programming",
    category: "6. Advanced Paradigms",
    order: 18,
    difficulty: "Advanced",
    prerequisites: ["recursion", "arrays"],
    summary: "Overlapping subproblems, state definitions, memoization, and bottom-up transition tables.",
    keywords: ["dynamic programming", "dp", "climbing stairs", "house robber", "coin change", "word break", "longest increasing subsequence"]
  },
  "greedy": {
    id: "greedy",
    taxonomyId: "greedy",
    title: "Greedy Algorithms",
    category: "6. Advanced Paradigms",
    order: 19,
    difficulty: "Intermediate",
    prerequisites: ["arrays"],
    summary: "Provably optimal local choices for intervals, jump bounds, and scheduling minimization.",
    keywords: ["greedy", "jump game", "gas station", "merge intervals", "minimize maximum pair sum"]
  }
};

// Backwards-compatible mapping from the 15 taxonomy keys in personalized-learning-engine.js
const TAXONOMY_TO_CATALOG_ALIASES = {
  "arrays-hashing": "hashmap",
  "monotonic-stack": "stack"
};

/**
 * Verified Problem Catalog with genuine LeetCode slugs, titles, difficulties, and topic mappings.
 * Notice: No fabricated study-plan percentages or unverified external claims.
 */
const VERIFIED_PRACTICE_PROBLEMS = [
  { frontendId: "1", slug: "two-sum", title: "Two Sum", difficulty: "Easy", topics: ["arrays", "hashmap"], isCanonicalSupported: true },
  { frontendId: "217", slug: "contains-duplicate", title: "Contains Duplicate", difficulty: "Easy", topics: ["arrays", "hashset"], isCanonicalSupported: true },
  { frontendId: "242", slug: "valid-anagram", title: "Valid Anagram", difficulty: "Easy", topics: ["hashmap", "arrays"], isCanonicalSupported: false },
  { frontendId: "49", slug: "group-anagrams", title: "Group Anagrams", difficulty: "Medium", topics: ["hashmap", "arrays"], isCanonicalSupported: false },
  { frontendId: "560", slug: "subarray-sum-equals-k", title: "Subarray Sum Equals K", difficulty: "Medium", topics: ["prefix-sum", "hashmap"], isCanonicalSupported: false },
  { frontendId: "1590", slug: "make-sum-divisible-by-p", title: "Make Sum Divisible by P", difficulty: "Medium", topics: ["prefix-sum", "hashmap"], isCanonicalSupported: true },
  { frontendId: "392", slug: "is-subsequence", title: "Is Subsequence", difficulty: "Easy", topics: ["two-pointers"], isCanonicalSupported: true },
  { frontendId: "11", slug: "container-with-most-water", title: "Container With Most Water", difficulty: "Medium", topics: ["two-pointers", "arrays"], isCanonicalSupported: false },
  { frontendId: "443", slug: "string-compression", title: "String Compression", difficulty: "Medium", topics: ["two-pointers"], isCanonicalSupported: true },
  { frontendId: "1679", slug: "max-number-of-k-sum-pairs", title: "Max Number of K-Sum Pairs", difficulty: "Medium", topics: ["two-pointers", "hashmap"], isCanonicalSupported: true },
  { frontendId: "121", slug: "best-time-to-buy-and-sell-stock", title: "Best Time to Buy and Sell Stock", difficulty: "Easy", topics: ["sliding-window", "arrays"], isCanonicalSupported: true },
  { frontendId: "3", slug: "longest-substring-without-repeating-characters", title: "Longest Substring Without Repeating Characters", difficulty: "Medium", topics: ["sliding-window", "hashmap"], isCanonicalSupported: false },
  { frontendId: "704", slug: "binary-search", title: "Binary Search", difficulty: "Easy", topics: ["binary-search", "arrays"], isCanonicalSupported: true },
  { frontendId: "35", slug: "search-insert-position", title: "Search Insert Position", difficulty: "Easy", topics: ["binary-search"], isCanonicalSupported: false },
  { frontendId: "875", slug: "koko-eating-bananas", title: "Koko Eating Bananas", difficulty: "Medium", topics: ["binary-search-on-answer", "binary-search"], isCanonicalSupported: false },
  { frontendId: "206", slug: "reverse-linked-list", title: "Reverse Linked List", difficulty: "Easy", topics: ["linked-lists"], isCanonicalSupported: false },
  { frontendId: "141", slug: "linked-list-cycle", title: "Linked List Cycle", difficulty: "Easy", topics: ["linked-lists", "two-pointers"], isCanonicalSupported: false },
  { frontendId: "287", slug: "find-the-duplicate-number", title: "Find the Duplicate Number", difficulty: "Medium", topics: ["linked-lists", "two-pointers"], isCanonicalSupported: true },
  { frontendId: "20", slug: "valid-parentheses", title: "Valid Parentheses", difficulty: "Easy", topics: ["stack"], isCanonicalSupported: true },
  { frontendId: "739", slug: "daily-temperatures", title: "Daily Temperatures", difficulty: "Medium", topics: ["stack"], isCanonicalSupported: false },
  { frontendId: "102", slug: "binary-tree-level-order-traversal", title: "Binary Tree Level Order Traversal", difficulty: "Medium", topics: ["trees", "queue"], isCanonicalSupported: false },
  { frontendId: "104", slug: "maximum-depth-of-binary-tree", title: "Maximum Depth of Binary Tree", difficulty: "Easy", topics: ["trees", "recursion"], isCanonicalSupported: false },
  { frontendId: "226", slug: "invert-binary-tree", title: "Invert Binary Tree", difficulty: "Easy", topics: ["trees", "recursion"], isCanonicalSupported: false },
  { frontendId: "200", slug: "number-of-islands", title: "Number of Islands", difficulty: "Medium", topics: ["dfs-bfs", "queue"], isCanonicalSupported: false },
  { frontendId: "733", slug: "flood-fill", title: "Flood Fill", difficulty: "Easy", topics: ["dfs-bfs", "recursion"], isCanonicalSupported: false },
  { frontendId: "215", slug: "kth-largest-element-in-an-array", title: "Kth Largest Element in an Array", difficulty: "Medium", topics: ["heaps-priority-queues"], isCanonicalSupported: false },
  { frontendId: "347", slug: "top-k-frequent-elements", title: "Top K Frequent Elements", difficulty: "Medium", topics: ["heaps-priority-queues", "hashmap"], isCanonicalSupported: false },
  { frontendId: "78", slug: "subsets", title: "Subsets", difficulty: "Medium", topics: ["backtracking", "recursion"], isCanonicalSupported: false },
  { frontendId: "46", slug: "permutations", title: "Permutations", difficulty: "Medium", topics: ["backtracking"], isCanonicalSupported: false },
  { frontendId: "70", slug: "climbing-stairs", title: "Climbing Stairs", difficulty: "Easy", topics: ["dynamic-programming", "recursion"], isCanonicalSupported: false },
  { frontendId: "198", slug: "house-robber", title: "House Robber", difficulty: "Medium", topics: ["dynamic-programming"], isCanonicalSupported: false },
  { frontendId: "322", slug: "coin-change", title: "Coin Change", difficulty: "Medium", topics: ["dynamic-programming"], isCanonicalSupported: false },
  { frontendId: "1877", slug: "minimize-maximum-pair-sum-in-array", title: "Minimize Maximum Pair Sum in Array", difficulty: "Medium", topics: ["greedy", "two-pointers"], isCanonicalSupported: true },
  { frontendId: "55", slug: "jump-game", title: "Jump Game", difficulty: "Medium", topics: ["greedy"], isCanonicalSupported: false },
  { frontendId: "509", slug: "fibonacci-number", title: "Fibonacci Number", difficulty: "Easy", topics: ["recursion", "complexity"], isCanonicalSupported: false },
  { frontendId: "23", slug: "merge-k-sorted-lists", title: "Merge k Sorted Lists", difficulty: "Hard", topics: ["heaps-priority-queues", "linked-lists"], isCanonicalSupported: false },
  { frontendId: "42", slug: "trapping-rain-water", title: "Trapping Rain Water", difficulty: "Hard", topics: ["two-pointers", "stack"], isCanonicalSupported: false },
  { frontendId: "76", slug: "minimum-window-substring", title: "Minimum Window Substring", difficulty: "Hard", topics: ["sliding-window", "hashmap"], isCanonicalSupported: false }
].map((p) => ({
  ...p,
  leetcodeUrl: `https://leetcode.com/problems/${p.slug}/`
}));

/**
 * Verified MCQ Assessment & Mock Test Question Bank (graded strictly server-side).
 */
const MOCK_TEST_QUESTION_BANK = [
  {
    id: "mcq-comp-1",
    topicId: "complexity",
    difficulty: "Easy",
    question: "What is the tight worst-case time complexity of halving an interval of size n on each iteration until size 1?",
    options: [
      { id: "a", text: "O(n)" },
      { id: "b", text: "O(log n)" },
      { id: "c", text: "O(n log n)" },
      { id: "d", text: "O(1)" }
    ],
    correctOptionId: "b",
    explanation: "Dividing the search interval by 2 on each step performs at most floor(log2(n)) + 1 iterations."
  },
  {
    id: "mcq-rec-1",
    topicId: "recursion",
    difficulty: "Easy",
    question: "What happens if a recursive Java method lacks an unreachable or missing base case?",
    options: [
      { id: "a", text: "The JVM automatically converts it into an iterative loop." },
      { id: "b", text: "Each recursive call consumes a call-stack frame until a StackOverflowError is thrown." },
      { id: "c", text: "It returns null after 10 iterations." },
      { id: "d", text: "It runs in O(1) auxiliary space." }
    ],
    correctOptionId: "b",
    explanation: "Every active recursive invocation occupies a stack frame; unbounded recursion exhausts thread stack memory."
  },
  {
    id: "mcq-arr-1",
    topicId: "arrays",
    difficulty: "Easy",
    question: "Why is reading nums[i] by index O(1) in Java?",
    options: [
      { id: "a", text: "Arrays are backed by linked pointers that jump directly." },
      { id: "b", text: "Array elements occupy contiguous memory slots, so the address is computed directly by offset arithmetic." },
      { id: "c", text: "The array is automatically binary-searched." },
      { id: "d", text: "Elements are cached in a HashMap inside the JVM." }
    ],
    correctOptionId: "b",
    explanation: "Contiguous allocation allows direct O(1) offset calculation `baseAddress + index * elementSize`."
  },
  {
    id: "mcq-hm-1",
    topicId: "hashmap",
    difficulty: "Easy",
    question: "In Java, which HashMap call safely increments a character frequency without throwing NullPointerException on unseen keys?",
    options: [
      { id: "a", text: "map.put(c, map.get(c) + 1);" },
      { id: "b", text: "map.put(c, map.getOrDefault(c, 0) + 1);" },
      { id: "c", text: "map.containsValue(c) + 1;" },
      { id: "d", text: "map.getKey(c)++;" }
    ],
    correctOptionId: "b",
    explanation: "map.get(c) returns null when c is absent; getOrDefault(c, 0) safely supplies 0."
  },
  {
    id: "mcq-hm-2",
    topicId: "hashmap",
    difficulty: "Medium",
    question: "When two distinct keys in Java's HashMap produce the same bucket index, how does HashMap distinguish them?",
    options: [
      { id: "a", text: "The second key overwrites the first even if equals() returns false." },
      { id: "b", text: "It stores colliding entries in the bucket (list or red-black tree) and verifies exact match with equals()." },
      { id: "c", text: "It throws IllegalStateException immediately." },
      { id: "d", text: "It sorts all keys across the entire map alphabetically." }
    ],
    correctOptionId: "b",
    explanation: "Hash collisions land in the same bucket; equals() verifies which entry actually matches the lookup key."
  },
  {
    id: "mcq-hs-1",
    topicId: "hashset",
    difficulty: "Easy",
    question: "What does `set.add(x)` return in Java's `HashSet<Integer>` if `x` is already in the set?",
    options: [
      { id: "a", text: "true" },
      { id: "b", text: "false" },
      { id: "c", text: "null" },
      { id: "d", text: "The previous index of x" }
    ],
    correctOptionId: "b",
    explanation: "Set.add returns false when the element is already present, enabling concise duplicate detection."
  },
  {
    id: "mcq-ps-1",
    topicId: "prefix-sum",
    difficulty: "Medium",
    question: "To compute Subarray Sum Equals K with prefix sums in O(n), why do we initialize `prefixCount.put(0, 1)` before the loop?",
    options: [
      { id: "a", text: "To account for subarrays starting at index 0 whose running sum equals k directly." },
      { id: "b", text: "Because Java arrays start at index 1." },
      { id: "c", text: "To sort negative numbers automatically." },
      { id: "d", text: "It prevents integer division by zero." }
    ],
    correctOptionId: "a",
    explanation: "When running sum equals k at index i, `sum - k` is 0; having 0 in the map counts the prefix `[0..i]`."
  },
  {
    id: "mcq-tp-1",
    topicId: "two-pointers",
    difficulty: "Easy",
    question: "When searching a sorted array for two distinct indices summing to `target`, why must the opposite-end loop use `while (l < r)` instead of `while (l <= r)`?",
    options: [
      { id: "a", text: "Because `l == r` would use the same element twice." },
      { id: "b", text: "Because `l <= r` runs in O(n²) time." },
      { id: "c", text: "Because the middle element is always zero." },
      { id: "d", text: "Because `r` cannot start at `nums.length - 1`." }
    ],
    correctOptionId: "a",
    explanation: "When l meets r, both pointers refer to the same single element rather than a pair of distinct elements."
  },
  {
    id: "mcq-tp-2",
    topicId: "two-pointers",
    difficulty: "Medium",
    question: "In Container With Most Water, why do we advance the pointer pointing to the shorter vertical line?",
    options: [
      { id: "a", text: "Moving the taller line shrinks width while remaining bottlenecked by the shorter line, so area cannot increase." },
      { id: "b", text: "Because the shorter line always contains the global maximum height." },
      { id: "c", text: "Because arrays must be sorted first." },
      { id: "d", text: "Moving both pointers together is faster." }
    ],
    correctOptionId: "a",
    explanation: "Width drops by 1 each step, so only replacing the limiting shorter wall can ever increase `min(h[l], h[r]) * width`."
  },
  {
    id: "mcq-sw-1",
    topicId: "sliding-window",
    difficulty: "Medium",
    question: "In Longest Substring Without Repeating Characters, what happens if `left` moves backward when encountering a repeated char seen before `left`?",
    options: [
      { id: "a", text: "Nothing changes." },
      { id: "b", text: "The window could re-include an older duplicate character; you must take `left = Math.max(left, lastSeen + 1)`." },
      { id: "c", text: "Time complexity becomes O(1)." },
      { id: "d", text: "The string gets reversed." }
    ],
    correctOptionId: "b",
    explanation: "Taking Math.max ensures the left boundary never regresses behind characters already excluded from the active window."
  },
  {
    id: "mcq-bs-1",
    topicId: "binary-search",
    difficulty: "Easy",
    question: "Why is `int mid = lo + (hi - lo) / 2;` preferred over `(lo + hi) / 2` in Java and C++?",
    options: [
      { id: "a", text: "It uses less memory on the heap." },
      { id: "b", text: "It prevents signed integer overflow when `lo + hi` exceeds `Integer.MAX_VALUE`." },
      { id: "c", text: "It avoids division by 2." },
      { id: "d", text: "It handles unsorted arrays." }
    ],
    correctOptionId: "b",
    explanation: "`hi - lo` fits safely within the signed integer range even when `lo` and `hi` are both near `Integer.MAX_VALUE`."
  },
  {
    id: "mcq-bsa-1",
    topicId: "binary-search-on-answer",
    difficulty: "Medium",
    question: "What property MUST a problem's feasibility predicate `canFinish(speed)` satisfy to apply Binary Search on Answer Space?",
    options: [
      { id: "a", text: "Monotonicity: once feasible at speed k (or vice versa), it remains true for all speeds >= k." },
      { id: "b", text: "The input array must already be strictly sorted." },
      { id: "c", text: "The predicate must run in O(1) time." },
      { id: "d", text: "All inputs must be unique." }
    ],
    correctOptionId: "a",
    explanation: "Monotonicity (`false, false, ..., true, true`) lets binary search safely discard half of candidate answers."
  },
  {
    id: "mcq-ll-1",
    topicId: "linked-lists",
    difficulty: "Easy",
    question: "When reversing a singly linked list in-place, what must you save before assigning `curr.next = prev`?",
    options: [
      { id: "a", text: "`ListNode nextTemp = curr.next;` so the forward remainder of the list is not lost." },
      { id: "b", text: "The value of `head.val` inside a HashSet." },
      { id: "c", text: "The array length." },
      { id: "d", text: "Nothing; `curr.next` stays accessible after reassignment." }
    ],
    correctOptionId: "a",
    explanation: "Overwriting `curr.next` immediately breaks the link to the remaining nodes unless saved beforehand."
  },
  {
    id: "mcq-st-1",
    topicId: "stack",
    difficulty: "Easy",
    question: "Which sequence is printed by: `push(10); push(20); pop(); push(30); System.out.println(peek());`?",
    options: [
      { id: "a", text: "10" },
      { id: "b", text: "20" },
      { id: "c", text: "30" },
      { id: "d", text: "null" }
    ],
    correctOptionId: "c",
    explanation: "Stack holds [10], then [10, 20], pop() removes 20 leaving [10], push(30) leaves 30 on top."
  },
  {
    id: "mcq-q-1",
    topicId: "queue",
    difficulty: "Easy",
    question: "Why does BFS level-order traversal snapshot `int levelSize = q.size()` before its inner loop?",
    options: [
      { id: "a", text: "So only nodes from the current depth are processed before moving to newly enqueued children of the next level." },
      { id: "b", text: "Because Java Queue throws ConcurrentModificationException otherwise." },
      { id: "c", text: "To make BFS behave like DFS." },
      { id: "d", text: "To clear the queue in O(n²) time." }
    ],
    correctOptionId: "a",
    explanation: "Without snapshotting `q.size()`, children added during polling would expand `q.size()` inside the same level iteration."
  },
  {
    id: "mcq-tr-1",
    topicId: "trees",
    difficulty: "Easy",
    question: "Which traversal visits a Binary Search Tree's nodes in ascending sorted value order?",
    options: [
      { id: "a", text: "Preorder (Root, Left, Right)" },
      { id: "b", text: "Inorder (Left, Root, Right)" },
      { id: "c", text: "Postorder (Left, Right, Root)" },
      { id: "d", text: "Level Order (BFS)" }
    ],
    correctOptionId: "b",
    explanation: "In a valid BST, all keys in the left subtree are <= root and all keys in the right subtree are >= root."
  },
  {
    id: "mcq-gr-1",
    topicId: "dfs-bfs",
    difficulty: "Medium",
    question: "Why is a `visited` set (or in-place cell marking) essential when running DFS/BFS on a general graph or grid?",
    options: [
      { id: "a", text: "To prevent revisiting cyclic nodes infinitely and ensure O(V + E) time." },
      { id: "b", text: "To guarantee alphabetical edge order." },
      { id: "c", text: "To convert directed graphs into trees automatically." },
      { id: "d", text: "Because queues cannot store integers." }
    ],
    correctOptionId: "a",
    explanation: "Graphs may contain cycles; tracking visited vertices guarantees each node and edge is explored boundedly."
  },
  {
    id: "mcq-hp-1",
    topicId: "heaps-priority-queues",
    difficulty: "Medium",
    question: "How can you find the Kth largest element in a stream/array using a Heap in O(n log k) time and O(k) space?",
    options: [
      { id: "a", text: "Maintain a min-heap capped at size k; the root (`peek()`) after processing all items is the Kth largest." },
      { id: "b", text: "Maintain a max-heap of size n and iterate linearly every insert." },
      { id: "c", text: "Sort the array inside every loop iteration." },
      { id: "d", text: "Use a FIFO Queue of size k." }
    ],
    correctOptionId: "a",
    explanation: "Evicting the smallest item whenever the min-heap exceeds size k keeps the k largest elements with the Kth largest on top."
  },
  {
    id: "mcq-bt-1",
    topicId: "backtracking",
    difficulty: "Medium",
    question: "What is the purpose of the 'unchoose' step (`path.remove(path.size() - 1)`) after a recursive call in Backtracking?",
    options: [
      { id: "a", text: "To restore shared state cleanly before exploring sibling branches." },
      { id: "b", text: "To erase previously saved valid results." },
      { id: "c", text: "To sort the permutations in descending order." },
      { id: "d", text: "To convert recursion into dynamic programming." }
    ],
    correctOptionId: "a",
    explanation: "Backtracking mutates a shared working candidate list; popping the choice restores state for the next decision branch."
  },
  {
    id: "mcq-dp-1",
    topicId: "dynamic-programming",
    difficulty: "Medium",
    question: "Which two properties characterize problems solvable with Dynamic Programming?",
    options: [
      { id: "a", text: "Sorted input and constant space" },
      { id: "b", text: "Optimal substructure and overlapping subproblems" },
      { id: "c", text: "Binary tree layout and FIFO queue" },
      { id: "d", text: "O(1) time complexity and zero base cases" }
    ],
    correctOptionId: "b",
    explanation: "DP caches solutions to repeated (overlapping) subproblems whose optimal values compose into the global optimum."
  },
  {
    id: "mcq-grdy-1",
    topicId: "greedy",
    difficulty: "Hard",
    question: "When choosing Activity/Interval Scheduling to pick the maximum number of non-overlapping intervals, which greedy sort order works?",
    options: [
      { id: "a", text: "Sort by earliest start time" },
      { id: "b", text: "Sort by earliest finish (end) time" },
      { id: "c", text: "Sort by longest duration" },
      { id: "d", text: "Sort by highest index" }
    ],
    correctOptionId: "b",
    explanation: "Picking the interval that ends earliest leaves maximum remaining capacity for subsequent intervals."
  }
];

function normalizeCatalogEntry(raw, fallbackId) {
  if (!raw) return null;
  const id = raw.id || fallbackId;
  const javaNotes = Array.isArray(raw.javaNotes) ? raw.javaNotes : (Array.isArray(raw.notes) ? raw.notes : []);
  const patternsAndRules = Array.isArray(raw.patternsAndRules) ? raw.patternsAndRules : [];
  const workedJavaExamples = Array.isArray(raw.workedJavaExamples) ? raw.workedJavaExamples : (Array.isArray(raw.examples) ? raw.examples : []);
  const dryRuns = Array.isArray(raw.dryRuns) ? raw.dryRuns : [];
  const commonMistakesGuide = Array.isArray(raw.commonMistakesGuide) ? raw.commonMistakesGuide : [];
  const conceptUnderstanding = typeof raw.conceptUnderstanding === "string" ? raw.conceptUnderstanding : null;
  const complexitySummary = raw.complexitySummary || null;

  const hasAuthoredNotes = Boolean(
    conceptUnderstanding ||
    javaNotes.length > 0 ||
    workedJavaExamples.length > 0 ||
    patternsAndRules.length > 0
  );

  const mappedProblems = VERIFIED_PRACTICE_PROBLEMS.filter(
    (p) => p.topics.includes(id) || (raw.taxonomyId && p.topics.includes(raw.taxonomyId))
  );
  const practiceProblems = Array.isArray(raw.practiceProblems) && raw.practiceProblems.length > 0
    ? raw.practiceProblems
    : mappedProblems;

  const visualizerLink = TOPIC_TO_VISUALIZER[id] || (raw.taxonomyId ? TOPIC_TO_VISUALIZER[raw.taxonomyId] : null) || null;
  const videosSource = Array.isArray(raw.videos)
    ? raw.videos
    : (TOPIC_TO_VIDEOS[id] || (raw.taxonomyId && raw.taxonomyId !== id && id !== "complexity" && id !== "arrays" && id !== "hashset" ? TOPIC_TO_VIDEOS[raw.taxonomyId] : null) || []);
  const videos = videosSource.map((v) => ({ ...v }));

  return {
    id,
    taxonomyId: raw.taxonomyId || id,
    title: raw.title || id,
    category: raw.category || "DSA Topic",
    order: Number.isFinite(raw.order) ? raw.order : 99,
    difficulty: raw.difficulty || "Intermediate",
    prerequisites: Array.isArray(raw.prerequisites) ? raw.prerequisites.slice() : [],
    summary: raw.summary || "",
    keywords: Array.isArray(raw.keywords) ? raw.keywords.slice() : [],
    contentStatus: hasAuthoredNotes ? "ready" : "awaiting_notes",
    hasNotes: hasAuthoredNotes,
    hasExamples: workedJavaExamples.length > 0,
    hasVideos: videos.length > 0,
    emptyNotesMessage: EMPTY_NOTES_MESSAGE,
    // 10-Section Data Model + Approved Explanation Videos
    conceptUnderstanding,
    javaNotes,
    patternsAndRules,
    workedJavaExamples,
    dryRuns,
    complexitySummary,
    commonMistakesGuide,
    resources: Array.isArray(raw.resources) ? raw.resources.map((resource) => ({ ...resource })) : [],
    videos,
    notes: javaNotes,
    examples: workedJavaExamples,
    practiceProblems,
    visualizerLink
  };
}

function resolveCatalogId(conceptId) {
  if (!conceptId) return null;
  const clean = String(conceptId).trim();
  if (CURRICULUM_TOPICS[clean]) return clean;
  if (TAXONOMY_TO_CATALOG_ALIASES[clean] && CURRICULUM_TOPICS[TAXONOMY_TO_CATALOG_ALIASES[clean]]) {
    return TAXONOMY_TO_CATALOG_ALIASES[clean];
  }
  return clean;
}

function getConceptCatalogEntry(conceptId, customCatalog = null) {
  const resolvedId = resolveCatalogId(conceptId);
  if (!resolvedId) return null;
  const base = CURRICULUM_TOPICS[resolvedId] || CURRICULUM_TOPICS[conceptId];
  const override = customCatalog && typeof customCatalog === "object"
    ? (customCatalog[conceptId] || customCatalog[resolvedId] || null)
    : null;
  if (!base && !override) return null;
  return normalizeCatalogEntry({ ...(base || {}), ...(override || {}) }, resolvedId);
}

function listConceptCatalog(customCatalog = null) {
  const keys = new Set([
    ...Object.keys(CURRICULUM_TOPICS),
    ...(customCatalog && typeof customCatalog === "object" ? Object.keys(customCatalog) : [])
  ]);
  const list = [];
  for (const key of keys) {
    const entry = getConceptCatalogEntry(key, customCatalog);
    if (entry) list.push(entry);
  }
  return list.sort((a, b) => (a.order || 99) - (b.order || 99));
}

function listVerifiedPracticeProblems(topicId = null, difficulty = null) {
  return VERIFIED_PRACTICE_PROBLEMS.filter((p) => {
    const matchTopic = !topicId || topicId === "all" || p.topics.includes(topicId);
    const matchDiff = !difficulty || difficulty === "all" || String(p.difficulty).toLowerCase() === String(difficulty).toLowerCase();
    return matchTopic && matchDiff;
  });
}

function selectMockTestQuestions({ topicIds = [], difficulty = "all", count = 5 } = {}) {
  const cleanTopics = Array.isArray(topicIds) ? topicIds.map((t) => resolveCatalogId(t)).filter(Boolean) : [];
  const filtered = MOCK_TEST_QUESTION_BANK.filter((q) => {
    const topicMatch = cleanTopics.length === 0 || cleanTopics.includes(q.topicId);
    const diffMatch = !difficulty || difficulty === "all" || String(q.difficulty).toLowerCase() === String(difficulty).toLowerCase();
    return topicMatch && diffMatch;
  });
  const limit = Math.max(1, Math.min(Number(count) || 5, filtered.length));
  return filtered.slice(0, limit);
}

function sanitizeMockQuestionForClient(q) {
  return {
    id: q.id,
    topicId: q.topicId,
    topicTitle: CURRICULUM_TOPICS[q.topicId]?.title || q.topicId,
    difficulty: q.difficulty,
    question: q.question,
    options: Array.isArray(q.options) ? q.options.map((o) => ({ id: o.id, text: o.text })) : []
  };
}

function getMockQuestionById(questionId) {
  return MOCK_TEST_QUESTION_BANK.find((q) => q.id === questionId) || null;
}

module.exports = {
  EMPTY_NOTES_MESSAGE,
  TOPIC_TO_VISUALIZER,
  APPROVED_VIDEO_LIBRARY,
  TOPIC_TO_VIDEOS,
  CURRICULUM_TOPICS,
  CONCEPT_LEARNING_CATALOG: CURRICULUM_TOPICS,
  VERIFIED_PRACTICE_PROBLEMS,
  MOCK_TEST_QUESTION_BANK,
  resolveCatalogId,
  getConceptCatalogEntry,
  listConceptCatalog,
  listVerifiedPracticeProblems,
  selectMockTestQuestions,
  sanitizeMockQuestionForClient,
  getMockQuestionById
};
