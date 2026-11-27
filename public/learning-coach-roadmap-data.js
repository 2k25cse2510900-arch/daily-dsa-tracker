"use strict";

/**
 * DSAverse Learning Coach — Phase 1 Structure (Striver Sheet Inspired)
 *
 * 23 ordered DSA ZERO -> DSA HERO topics, each with topic-specific subtopic
 * groups and the 3 reserved future content sections:
 *   A. Notes / Presentation Material
 *   B. Practice Questions
 *   C. External Learning Resources
 *
 * Structure only — no lesson content, no URLs, no tracking, no active behavior.
 */
(function initDsaSheetCatalog(rootScope) {
  const FUTURE_SECTIONS = [
    { id: "notes", title: "Notes / Presentation Material", placeholder: "Empty placeholder — notes & slides will be added in later phases." },
    { id: "practice", title: "Practice Questions", placeholder: "Empty placeholder — topic-wise coding problems will be added in later phases." },
    { id: "resources", title: "External Learning Resources", placeholder: "Empty placeholder — curated external references will be added in later phases." }
  ];

  const DSA_ROADMAP_SHEET = [
    {
      id: "programming-fundamentals",
      order: 1,
      title: "Programming Fundamentals",
      groups: [
        { title: "Language & Control Flow", subtopics: ["Programming Basics", "Java Basics", "Input and Output", "Conditions", "Loops", "Functions and Methods"] },
        { title: "Foundational Data & Analysis", subtopics: ["Arrays Introduction", "Time Complexity", "Space Complexity"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "arrays",
      order: 2,
      title: "Arrays",
      groups: [
        { title: "Fundamentals", subtopics: ["Array Basics", "Traversal", "Declaration & Initialization", "Insertion", "Deletion"] },
        { title: "Logic Building", subtopics: ["Move Zeros to End", "Remove Duplicates", "Find Missing Number", "Union of Two Arrays", "Intersection of Two Arrays"] },
        { title: "Basic Problems", subtopics: [] },
        { title: "Intermediate Problems", subtopics: [] },
        { title: "Advanced Problems", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "strings",
      order: 3,
      title: "Strings",
      groups: [
        { title: "String Fundamentals", subtopics: ["String Basics", "Declaration & Initialization", "String Immutability", "StringBuilder"] },
        { title: "Manipulation", subtopics: ["String Traversal", "Palindrome", "String Manipulation"] },
        { title: "Frequency Patterns", subtopics: ["Character Frequency", "Anagrams"] },
        { title: "String Algorithms", subtopics: ["String Matching"] },
        { title: "Advanced Problems", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "hashing",
      order: 4,
      title: "Hashing",
      groups: [
        { title: "HashMap Fundamentals", subtopics: ["Hashing Fundamentals", "HashMap"] },
        { title: "HashSet Fundamentals", subtopics: ["HashSet", "Duplicate Detection"] },
        { title: "Frequency Counting", subtopics: ["Frequency Counting", "Lookup Patterns"] },
        { title: "Hashing Patterns", subtopics: ["Hashing with Arrays", "Hashing with Strings"] },
        { title: "Advanced Problems", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "sorting",
      order: 5,
      title: "Sorting",
      groups: [
        { title: "Elementary Sorts", subtopics: ["Bubble Sort", "Selection Sort", "Insertion Sort"] },
        { title: "Divide & Conquer Sorts", subtopics: ["Merge Sort", "Quick Sort"] },
        { title: "Linear & Custom Sorting", subtopics: ["Counting Sort", "Sorting Patterns", "Custom Sorting"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "binary-search",
      order: 6,
      title: "Binary Search",
      groups: [
        { title: "Search Fundamentals", subtopics: ["Binary Search Basics", "Search Space"] },
        { title: "Bounds & Occurrences", subtopics: ["Lower Bound", "Upper Bound", "First and Last Occurrence"] },
        { title: "Rotated & Answer Space", subtopics: ["Search in Rotated Arrays", "Binary Search on Answer"] },
        { title: "Advanced Binary Search Problems", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "recursion",
      order: 7,
      title: "Recursion",
      groups: [
        { title: "Core Mechanics", subtopics: ["Introduction to Recursion", "Base Cases", "Recursive Calls", "Call Stack", "Recursion Tree"] },
        { title: "Recursion Patterns", subtopics: ["Parameterized Recursion", "Functional Recursion", "Multiple Recursive Calls"] },
        { title: "Recursion Problems", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "linked-list",
      order: 8,
      title: "Linked List",
      groups: [
        { title: "Node Mechanics", subtopics: ["Introduction", "Nodes and Pointers", "Traversal", "Insertion", "Deletion"] },
        { title: "Pointer Techniques", subtopics: ["Reverse Linked List", "Middle of Linked List", "Fast and Slow Pointers", "Cycle Detection"] },
        { title: "Doubly & Advanced Lists", subtopics: ["Doubly Linked List", "Advanced Linked List Problems"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "stack",
      order: 9,
      title: "Stack",
      groups: [
        { title: "LIFO Foundations", subtopics: ["Stack Fundamentals", "Push and Pop", "Peek", "Stack Implementation"] },
        { title: "Monotonic Stack", subtopics: ["Monotonic Stack", "Next Greater Element", "Previous Smaller Element"] },
        { title: "Expression & Bracket Patterns", subtopics: ["Parentheses Problems", "Advanced Stack Problems"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "queue",
      order: 10,
      title: "Queue",
      groups: [
        { title: "FIFO Foundations", subtopics: ["Queue Fundamentals", "Enqueue and Dequeue", "Queue Implementation"] },
        { title: "Specialized Queues", subtopics: ["Circular Queue", "Deque", "Monotonic Queue"] },
        { title: "Queue Applications", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "two-pointers",
      order: 11,
      title: "Two Pointers",
      groups: [
        { title: "Pointer Configurations", subtopics: ["Opposite Direction Pointers", "Same Direction Pointers", "Fast and Slow Pointers"] },
        { title: "Core Array & Partition Patterns", subtopics: ["Pair Sum", "Remove Duplicates", "Partitioning", "Two Pointer Patterns"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "sliding-window",
      order: 12,
      title: "Sliding Window",
      groups: [
        { title: "Window Mechanics", subtopics: ["Fixed Window", "Variable Window", "Window Expansion", "Window Shrinking"] },
        { title: "Window Optimization Patterns", subtopics: ["Frequency-Based Window", "Maximum and Minimum Window", "Advanced Sliding Window Problems"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "prefix-sum",
      order: 13,
      title: "Prefix Sum",
      groups: [
        { title: "Cumulative Sum Foundations", subtopics: ["1D Prefix Sum", "Range Sum Queries", "2D Prefix Sum"] },
        { title: "Subarray & Difference Patterns", subtopics: ["Prefix Sum + HashMap", "Difference Arrays", "Advanced Prefix Sum Problems"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "trees",
      order: 14,
      title: "Trees",
      groups: [
        { title: "Fundamentals", subtopics: ["Tree Fundamentals", "Binary Trees", "Tree Terminology"] },
        { title: "Traversals", subtopics: ["DFS", "Preorder", "Inorder", "Postorder", "BFS", "Level Order Traversal"] },
        { title: "Binary Trees", subtopics: ["Height and Depth", "Tree Recursion"] },
        { title: "Tree Problems", subtopics: [] },
        { title: "Advanced Trees", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "binary-search-tree",
      order: 15,
      title: "Binary Search Tree",
      groups: [
        { title: "BST Operations", subtopics: ["BST Fundamentals", "Search", "Insertion", "Deletion"] },
        { title: "BST Properties & Traversals", subtopics: ["Minimum and Maximum", "Successor and Predecessor", "Valid BST", "BST Traversals"] },
        { title: "Advanced BST Problems", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "heap-priority-queue",
      order: 16,
      title: "Heap & Priority Queue",
      groups: [
        { title: "Heap Mechanics", subtopics: ["Heap Fundamentals", "Min Heap", "Max Heap", "PriorityQueue in Java", "Heap Insertion", "Heap Removal", "Heapify"] },
        { title: "Top-K & Selection Patterns", subtopics: ["Top K Problems", "Kth Largest / Smallest", "Advanced Heap Problems"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "greedy-algorithms",
      order: 17,
      title: "Greedy Algorithms",
      groups: [
        { title: "Greedy Intuition", subtopics: ["Greedy Fundamentals", "Local vs Global Optimum", "Greedy Proof Intuition"] },
        { title: "Scheduling & Intervals", subtopics: ["Sorting-Based Greedy", "Interval Problems", "Scheduling", "Greedy Selection"] },
        { title: "Advanced Greedy Problems", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "backtracking",
      order: 18,
      title: "Backtracking",
      groups: [
        { title: "Decision Tree Mechanics", subtopics: ["Backtracking Fundamentals", "Choose", "Explore", "Undo"] },
        { title: "Combinatorial Search", subtopics: ["Subsets", "Subsequences", "Permutations", "Combination Problems"] },
        { title: "Constraint-Based Search", subtopics: ["Constraint-Based Problems", "Advanced Backtracking"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "graphs",
      order: 19,
      title: "Graphs",
      groups: [
        { title: "Fundamentals", subtopics: ["Graph Fundamentals", "Representations", "Adjacency Matrix", "Adjacency List"] },
        { title: "BFS / DFS", subtopics: ["BFS", "DFS", "Connected Components"] },
        { title: "Cycle Detection", subtopics: ["Undirected Cycle Detection", "Directed Cycle Detection", "Topological Sorting"] },
        { title: "Shortest Path", subtopics: ["Shortest Path", "Dijkstra"] },
        { title: "Advanced Graph Algorithms", subtopics: ["Disjoint Set Union", "Minimum Spanning Tree"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "dynamic-programming",
      order: 20,
      title: "Dynamic Programming",
      groups: [
        { title: "Fundamentals", subtopics: ["DP Fundamentals", "Overlapping Subproblems", "Memoization", "Tabulation", "State Definition", "Transition"] },
        { title: "1D DP", subtopics: ["Linear State Transitions", "Climbing / House Robber Patterns"] },
        { title: "2D DP", subtopics: ["Grid DP", "Matrix Path Transitions"] },
        { title: "Knapsack Patterns", subtopics: ["0/1 Knapsack", "Unbounded Knapsack"] },
        { title: "Subsequences", subtopics: ["Subsequence DP", "LIS", "String DP"] },
        { title: "Advanced DP", subtopics: [] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "tries",
      order: 21,
      title: "Tries",
      groups: [
        { title: "Prefix Tree Mechanics", subtopics: ["Trie Fundamentals", "Trie Node", "Insertion", "Search", "Prefix Search"] },
        { title: "Trie Applications", subtopics: ["Word Problems", "Advanced Trie Problems"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "bit-manipulation",
      order: 22,
      title: "Bit Manipulation",
      groups: [
        { title: "Bitwise Operators", subtopics: ["Binary Representation", "AND", "OR", "XOR", "NOT", "Left Shift", "Right Shift"] },
        { title: "Bitmasking & Tricks", subtopics: ["Set and Clear Bits", "Check Bits", "Bitmasking", "Bit Manipulation Problems"] }
      ],
      futureSections: FUTURE_SECTIONS
    },
    {
      id: "advanced-dsa",
      order: 23,
      title: "Advanced DSA",
      groups: [
        { title: "Range Query Structures", subtopics: ["Segment Tree", "Fenwick Tree", "Range Queries"] },
        { title: "Competitive & Specialized Patterns", subtopics: ["Advanced Problem Patterns", "Advanced Graph Algorithms", "Advanced DP", "Advanced Data Structures", "Competitive Programming Patterns"] }
      ],
      futureSections: FUTURE_SECTIONS
    }
  ];

  const payload = { DSA_ROADMAP_SHEET, FUTURE_SECTIONS };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = payload;
  }
  if (rootScope) {
    rootScope.DSA_ROADMAP_SHEET = DSA_ROADMAP_SHEET;
    rootScope.DSA_FUTURE_SECTIONS = FUTURE_SECTIONS;
  }
})(typeof window !== "undefined" ? window : globalThis);
