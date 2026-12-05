"use strict";

const { normalizeQuestionFingerprint } = require("./question-validation");

const RAW_INITIAL_QUESTIONS = [
  // 1. ARRAYS (5)
  {
    seedKey: "arr-1",
    type: "time_complexity",
    topic: "Arrays",
    difficulty: "Easy",
    statement: "What is the time complexity of accessing an element at a known index i in a static contiguous array of size n?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    correctIndex: 0,
    explanation: "Contiguous arrays compute the memory address directly as base + i * elementSize, giving constant O(1) random access.",
    tags: ["arrays", "indexing"]
  },
  {
    seedKey: "arr-2",
    type: "output_prediction",
    topic: "Arrays",
    difficulty: "Easy",
    language: "python3",
    statement: "What does the following Python code print?",
    codeSnippet: "nums = [2, 4, 6, 8]\nprefix = 0\nout = []\nfor x in nums:\n    prefix += x\n    out.append(prefix)\nprint(out[2])",
    options: ["6", "12", "14", "20"],
    correctIndex: 1,
    explanation: "The running prefix sums are [2, 6, 12, 20]. Index 2 holds 2 + 4 + 6 = 12.",
    tags: ["prefix-sum", "python"]
  },
  {
    seedKey: "arr-3",
    type: "algorithm_selection",
    topic: "Arrays",
    difficulty: "Medium",
    statement: "Which algorithm finds the maximum sum of any contiguous subarray in O(n) time and O(1) extra space?",
    options: ["Kadane's Algorithm", "Dijkstra's Algorithm", "Floyd-Warshall Algorithm", "Counting Sort"],
    correctIndex: 0,
    explanation: "Kadane's Algorithm tracks the best subarray sum ending at each index in a single pass with O(1) space.",
    tags: ["kadane", "subarray"]
  },
  {
    seedKey: "arr-4",
    type: "code_analysis",
    topic: "Arrays",
    difficulty: "Medium",
    language: "java",
    statement: "What bug exists in this Java in-place array reversal method?",
    codeSnippet: "void reverse(int[] a) {\n  for (int i = 0; i < a.length; i++) {\n    int tmp = a[i];\n    a[i] = a[a.length - 1 - i];\n    a[a.length - 1 - i] = tmp;\n  }\n}",
    options: [
      "It swaps every pair twice, leaving the array unchanged",
      "It throws ArrayIndexOutOfBoundsException on i = 0",
      "It skips the middle element on even-length arrays",
      "It sorts the array instead of reversing it"
    ],
    correctIndex: 0,
    explanation: "Looping i from 0 to a.length - 1 swaps each symmetric pair twice, restoring the original order. Loop until i < a.length / 2.",
    tags: ["in-place", "java"]
  },
  {
    seedKey: "arr-5",
    type: "why_this_algorithm",
    topic: "Arrays",
    difficulty: "Hard",
    statement: "Why does the Boyer-Moore Majority Vote algorithm require a second verification pass when a majority element (> n/2 occurrences) is not guaranteed to exist?",
    options: [
      "The final candidate is only guaranteed to be the majority element if one actually exists",
      "The first pass only checks even indices of the array",
      "The second pass sorts the array to remove duplicates",
      "The counter can overflow 64-bit integers during the first pass"
    ],
    correctIndex: 0,
    explanation: "Boyer-Moore cancels out distinct pairs; if no element appears more than n/2 times, an arbitrary surviving element remains candidate and must be counted in a second O(n) pass.",
    tags: ["boyer-moore", "majority-element"]
  },

  // 2. STRINGS (5)
  {
    seedKey: "str-1",
    type: "time_complexity",
    topic: "Strings",
    difficulty: "Easy",
    statement: "In languages with immutable strings (like Java or Python), what is the total time complexity of concatenating n single-character strings in a loop using `+` without a builder/join?",
    options: ["O(n^2)", "O(n)", "O(log n)", "O(1)"],
    correctIndex: 0,
    explanation: "Each concatenation copies all characters built so far (1 + 2 + ... + n), resulting in O(n^2) total work unless optimized away.",
    tags: ["strings", "immutability"]
  },
  {
    seedKey: "str-2",
    type: "output_prediction",
    topic: "Strings",
    difficulty: "Easy",
    language: "javascript",
    statement: "What does this JavaScript snippet log to the console?",
    codeSnippet: "const s = 'dsaverse';\nconst freq = {};\nfor (const ch of s) freq[ch] = (freq[ch] || 0) + 1;\nconsole.log(freq['s']);",
    options: ["1", "2", "3", "undefined"],
    correctIndex: 1,
    explanation: "The letter 's' appears twice in 'dsaverse' (indices 1 and 6).",
    tags: ["frequency-map", "javascript"]
  },
  {
    seedKey: "str-3",
    type: "algorithm_selection",
    topic: "Strings",
    difficulty: "Medium",
    statement: "Which algorithm finds all occurrences of a pattern of length m in a text of length n in O(n + m) worst-case time without backtracking in the text?",
    options: ["Knuth-Morris-Pratt (KMP)", "Bubble Sort", "Naive Brute Force", "Selection Sort"],
    correctIndex: 0,
    explanation: "KMP precomputes the Longest Prefix Suffix (LPS) table in O(m) so the text pointer never moves backward, guaranteeing O(n + m) worst-case time.",
    tags: ["kmp", "pattern-matching"]
  },
  {
    seedKey: "str-4",
    type: "why_this_algorithm",
    topic: "Strings",
    difficulty: "Medium",
    statement: "Why does the sliding window technique solve 'Longest Substring Without Repeating Characters' in O(n) time?",
    options: [
      "Each character enters and leaves the window at most once as the left pointer advances monotonically",
      "It recursively splits the string at every repeated character",
      "It sorts all substrings lexicographically before scanning",
      "It requires O(n^2) comparisons only on uppercase strings"
    ],
    correctIndex: 0,
    explanation: "Because both left and right pointers only move forward across the string of length n, total pointer steps are at most 2n, yielding O(n) time.",
    tags: ["sliding-window", "strings"]
  },
  {
    seedKey: "str-5",
    type: "data_structure_selection",
    topic: "Strings",
    difficulty: "Hard",
    statement: "Which data structure is best suited to support insert(word), search(word), and startsWith(prefix) in O(L) time where L is the word length?",
    options: ["Trie (Prefix Tree)", "Min-Heap", "Circular Queue", "Disjoint Set Union"],
    correctIndex: 0,
    explanation: "A Trie branches character-by-character from the root, supporting exact search and prefix queries in O(L) time independent of dictionary size.",
    tags: ["trie", "prefix"]
  },

  // 3. HASHING (5)
  {
    seedKey: "hash-1",
    type: "data_structure_selection",
    topic: "Hashing",
    difficulty: "Easy",
    statement: "Which data structure provides average O(1) insertion and membership lookup for checking whether an integer has been seen before?",
    options: ["Hash Set", "Linked List", "Binary Heap", "Stack"],
    correctIndex: 0,
    explanation: "A Hash Set maps keys via a hash function to buckets, offering O(1) expected lookup and insertion.",
    tags: ["hash-set", "lookup"]
  },
  {
    seedKey: "hash-2",
    type: "output_prediction",
    topic: "Hashing",
    difficulty: "Easy",
    language: "python3",
    statement: "What does this Python snippet print?",
    codeSnippet: "groups = {}\nfor w in ['eat', 'tea', 'tan', 'ate']:\n    k = ''.join(sorted(w))\n    groups[k] = groups.get(k, 0) + 1\nprint(groups['aet'])",
    options: ["1", "2", "3", "4"],
    correctIndex: 2,
    explanation: "'eat', 'tea', and 'ate' all sort to 'aet', so groups['aet'] is 3.",
    tags: ["anagrams", "hashing"]
  },
  {
    seedKey: "hash-3",
    type: "time_complexity",
    topic: "Hashing",
    difficulty: "Medium",
    statement: "What is the worst-case time complexity of n insertions into a hash table using separate chaining if every key hashes to the same bucket?",
    options: ["O(n^2)", "O(n)", "O(n log n)", "O(1)"],
    correctIndex: 0,
    explanation: "If all n keys collide into one bucket chain, the i-th insertion/lookup scans i - 1 elements, totaling O(n^2).",
    tags: ["collisions", "worst-case"]
  },
  {
    seedKey: "hash-4",
    type: "why_this_algorithm",
    topic: "Hashing",
    difficulty: "Medium",
    statement: "Why does storing prefixSum -> count in a Hash Map solve 'Subarray Sum Equals K' in O(n) time even when negative numbers exist?",
    options: [
      "A subarray ending at j has sum k iff a prior prefix sum equals currentPrefix - k, regardless of sign",
      "Negative numbers automatically cancel out in a hash table",
      "The hash map sorts prefix sums in O(1) time",
      "Sliding window also works with negative numbers without a hash map"
    ],
    correctIndex: 0,
    explanation: "Prefix sum differences hold for any integers (positive, zero, or negative), whereas a plain two-pointer sliding window fails when negative numbers break monotonicity.",
    tags: ["prefix-sum", "hashmap"]
  },
  {
    seedKey: "hash-5",
    type: "data_structure_selection",
    topic: "Hashing",
    difficulty: "Hard",
    statement: "To design an LRU Cache with O(1) get and O(1) put operations, which combination of data structures is standard?",
    options: [
      "Hash Map + Doubly Linked List",
      "Hash Map + Min-Heap",
      "Trie + Stack",
      "Adjacency Matrix + Queue"
    ],
    correctIndex: 0,
    explanation: "The Hash Map locates cache nodes in O(1), while the Doubly Linked List moves accessed nodes to the front and evicts the tail in O(1).",
    tags: ["lru-cache", "design"]
  },

  // 4. TWO POINTERS (5)
  {
    seedKey: "tp-1",
    type: "algorithm_selection",
    topic: "Two Pointers",
    difficulty: "Easy",
    statement: "Given a sorted array of integers, which approach finds whether two elements sum to a target in O(n) time and O(1) space?",
    options: [
      "Opposite-ends Two Pointers",
      "Depth-First Search",
      "Merge Sort",
      "Topological Sort"
    ],
    correctIndex: 0,
    explanation: "Starting left at 0 and right at n - 1, if sum < target increment left; if sum > target decrement right, taking O(n) time and O(1) space.",
    tags: ["two-pointers", "sorted"]
  },
  {
    seedKey: "tp-2",
    type: "output_prediction",
    topic: "Two Pointers",
    difficulty: "Easy",
    language: "cpp",
    statement: "What does this C++ two-pointer function return for nums = {1, 1, 2, 2, 3}?",
    codeSnippet: "int dedup(vector<int>& a) {\n  int w = 1;\n  for (int r = 1; r < (int)a.size(); r++) {\n    if (a[r] != a[r - 1]) a[w++] = a[r];\n  }\n  return w;\n}",
    options: ["2", "3", "4", "5"],
    correctIndex: 1,
    explanation: "The unique elements are 1, 2, and 3, so the write pointer w reaches 3.",
    tags: ["fast-slow", "cpp"]
  },
  {
    seedKey: "tp-3",
    type: "time_complexity",
    topic: "Two Pointers",
    difficulty: "Medium",
    statement: "What is the time complexity of the standard 3Sum algorithm (sorting the array first, then running a two-pointer scan for each fixed element)?",
    options: ["O(n^2)", "O(n log n)", "O(n^3)", "O(n)"],
    correctIndex: 0,
    explanation: "Sorting takes O(n log n), and for each of n elements a linear O(n) two-pointer scan runs, giving O(n^2) overall.",
    tags: ["3sum", "complexity"]
  },
  {
    seedKey: "tp-4",
    type: "why_this_algorithm",
    topic: "Two Pointers",
    difficulty: "Medium",
    statement: "In 'Container With Most Water', why is it safe to advance only the pointer at the shorter vertical line?",
    options: [
      "The area is limited by the shorter line, so moving the taller line inward can only reduce width without increasing height",
      "The shorter line always has height zero",
      "Moving the taller line increases the width of the container",
      "The array of heights is guaranteed to be sorted"
    ],
    correctIndex: 0,
    explanation: "Since width decreases by 1 on any inward move and height <= min(h[L], h[R]), keeping the shorter line can never produce a larger area.",
    tags: ["greedy", "two-pointers"]
  },
  {
    seedKey: "tp-5",
    type: "code_analysis",
    topic: "Two Pointers",
    difficulty: "Hard",
    language: "python3",
    statement: "Which edge case breaks this Dutch National Flag (sort 0, 1, 2) loop?",
    codeSnippet: "def sort012(a):\n    l, m, h = 0, 0, len(a) - 1\n    while m <= h:\n        if a[m] == 0:\n            a[l], a[m] = a[m], a[l]\n            l += 1; m += 1\n        elif a[m] == 1:\n            m += 1\n        else:\n            a[m], a[h] = a[h], a[m]\n            h -= 1; m += 1",
    options: [
      "Incrementing m when swapping a[m] == 2 with a[h] skips checking the value brought from a[h]",
      "Incrementing m when a[m] == 0 skips the first element",
      "Using while m <= h misses the last element",
      "Swapping with a[l] can put a 2 at index l"
    ],
    correctIndex: 0,
    explanation: "The element swapped from a[h] has not been inspected yet (it could be 0 or 2), so m must NOT be incremented in the a[m] == 2 branch.",
    tags: ["dutch-national-flag", "partition"]
  },

  // 5. BINARY SEARCH (5)
  {
    seedKey: "bs-1",
    type: "time_complexity",
    topic: "Binary Search",
    difficulty: "Easy",
    statement: "What is the worst-case number of comparisons binary search performs on a sorted array of 1,024 elements?",
    options: ["At most 11 comparisons (O(log n))", "512 comparisons (O(n/2))", "1,024 comparisons (O(n))", "1 comparison (O(1))"],
    correctIndex: 0,
    explanation: "Each step halves the search space; log2(1024) = 10, so at most ~11 comparisons are needed.",
    tags: ["binary-search", "logarithmic"]
  },
  {
    seedKey: "bs-2",
    type: "code_analysis",
    topic: "Binary Search",
    difficulty: "Easy",
    language: "java",
    statement: "Why is `int mid = low + (high - low) / 2;` preferred over `int mid = (low + high) / 2;` in Java and C++?",
    codeSnippet: "int low = 1_500_000_000, high = 2_000_000_000;\nint mid = low + (high - low) / 2;",
    options: [
      "It prevents signed 32-bit integer overflow when low + high exceeds Integer.MAX_VALUE",
      "It makes binary search run in O(1) time",
      "It rounds mid up instead of down for even lengths",
      "It avoids division by zero when low == 0"
    ],
    correctIndex: 0,
    explanation: "When low and high are large positive integers, low + high can overflow INT_MAX; low + (high - low) / 2 stays within bounds.",
    tags: ["overflow", "java"]
  },
  {
    seedKey: "bs-3",
    type: "output_prediction",
    topic: "Binary Search",
    difficulty: "Medium",
    language: "python3",
    statement: "What does this lower-bound binary search return for nums = [1, 3, 3, 5, 7] and target = 3?",
    codeSnippet: "def lower_bound(nums, target):\n    l, r = 0, len(nums)\n    while l < r:\n        m = (l + r) // 2\n        if nums[m] < target:\n            l = m + 1\n        else:\n            r = m\n    return l",
    options: ["0", "1", "2", "3"],
    correctIndex: 1,
    explanation: "lower_bound finds the first index where nums[i] >= 3, which is index 1.",
    tags: ["lower-bound", "python"]
  },
  {
    seedKey: "bs-4",
    type: "algorithm_selection",
    topic: "Binary Search",
    difficulty: "Medium",
    statement: "Which technique finds the minimum ship capacity needed to ship all packages within D days when feasibility is monotonic with capacity?",
    options: [
      "Binary Search on the Answer Space",
      "Floyd's Cycle Detection",
      "Kruskal's MST",
      "Bellman-Ford"
    ],
    correctIndex: 0,
    explanation: "Because feasibility('can ship within D days') flips from false to true monotonically as capacity increases, Binary Search on the Answer finds the minimum capacity in O(n log(sum)).",
    tags: ["binary-search-answer", "monotonic"]
  },
  {
    seedKey: "bs-5",
    type: "why_this_algorithm",
    topic: "Binary Search",
    difficulty: "Hard",
    statement: "When searching in a rotated sorted array with distinct elements, why can we always discard one half of the array at mid?",
    options: [
      "At least one of [low..mid] or [mid..high] is guaranteed to be strictly sorted, letting us test if target lies inside it",
      "Both halves are always sorted in descending order",
      "The pivot is always located at index mid",
      "Binary search ignores the pivot completely"
    ],
    correctIndex: 0,
    explanation: "A single rotation splits the array into at most two sorted segments, so at least one half around mid is unrotated/sorted and can be range-checked in O(1).",
    tags: ["rotated-array", "binary-search"]
  },

  // 6. SORTING (5)
  {
    seedKey: "sort-1",
    type: "time_complexity",
    topic: "Sorting",
    difficulty: "Easy",
    statement: "What is the guaranteed worst-case time complexity of Merge Sort on an array of n elements?",
    options: ["O(n log n)", "O(n^2)", "O(n)", "O(log n)"],
    correctIndex: 0,
    explanation: "Merge Sort always splits the array in half (log n levels) and merges in O(n) per level, giving O(n log n) even in the worst case.",
    tags: ["merge-sort", "complexity"]
  },
  {
    seedKey: "sort-2",
    type: "why_this_algorithm",
    topic: "Sorting",
    difficulty: "Easy",
    statement: "Why is Insertion Sort often used as the base-case sorter for tiny subarrays inside hybrid algorithms like Timsort or Introsort?",
    options: [
      "It has very low constant overhead, is in-place, adaptive on nearly sorted data, and cache-friendly",
      "It has O(log n) worst-case time complexity",
      "It uses a hash table to avoid comparisons",
      "It runs in parallel across GPUs automatically"
    ],
    correctIndex: 0,
    explanation: "For small n (e.g. <= 16 or 32), Insertion Sort's minimal overhead and sequential memory access outperform recursive divide-and-conquer.",
    tags: ["insertion-sort", "timsort"]
  },
  {
    seedKey: "sort-3",
    type: "output_prediction",
    topic: "Sorting",
    difficulty: "Medium",
    language: "javascript",
    statement: "What does this JavaScript snippet log?",
    codeSnippet: "const intervals = [[1, 4], [2, 6], [8, 10]];\nintervals.sort((a, b) => a[0] - b[0]);\nconst merged = [intervals[0]];\nfor (let i = 1; i < intervals.length; i++) {\n  const last = merged[merged.length - 1];\n  if (intervals[i][0] <= last[1]) last[1] = Math.max(last[1], intervals[i][1]);\n  else merged.push(intervals[i]);\n}\nconsole.log(merged.length);",
    options: ["1", "2", "3", "0"],
    correctIndex: 1,
    explanation: "[1,4] and [2,6] merge into [1,6], while [8,10] stays separate, leaving 2 merged intervals.",
    tags: ["intervals", "sorting"]
  },
  {
    seedKey: "sort-4",
    type: "algorithm_selection",
    topic: "Sorting",
    difficulty: "Medium",
    statement: "Which algorithm finds the k-th largest element in an unsorted array in O(n) expected time without fully sorting the array?",
    options: ["Quickselect", "Bubble Sort", "Radix Sort", "Bellman-Ford"],
    correctIndex: 0,
    explanation: "Quickselect partitions around a pivot and recurses into only the single side containing index k, yielding O(n) expected time.",
    tags: ["quickselect", "kth-element"]
  },
  {
    seedKey: "sort-5",
    type: "time_complexity",
    topic: "Sorting",
    difficulty: "Hard",
    statement: "What is the information-theoretic lower bound on worst-case comparisons for any comparison-based sorting algorithm on n distinct elements?",
    options: ["Omega(n log n)", "Omega(n)", "Omega(n^2)", "Omega(log n)"],
    correctIndex: 0,
    explanation: "A binary decision tree must have at least n! leaves, requiring height >= log2(n!) = Omega(n log n) comparisons.",
    tags: ["lower-bound", "decision-tree"]
  },

  // 7. STACK AND QUEUE (5)
  {
    seedKey: "sq-1",
    type: "data_structure_selection",
    topic: "Stack and Queue",
    difficulty: "Easy",
    statement: "Which data structure is most natural for validating balanced parentheses '({[]})' in a single left-to-right pass?",
    options: ["Stack", "Queue", "Min-Heap", "Trie"],
    correctIndex: 0,
    explanation: "A Stack's LIFO order matches the most recently opened bracket with the next closing bracket in O(n) time.",
    tags: ["stack", "parentheses"]
  },
  {
    seedKey: "sq-2",
    type: "output_prediction",
    topic: "Stack and Queue",
    difficulty: "Easy",
    language: "python3",
    statement: "What does this Python stack evaluation print?",
    codeSnippet: "st = []\nfor tok in ['5', '3', '+', '2', '*']:\n    if tok in '+-*':\n        b, a = st.pop(), st.pop()\n        st.append(a + b if tok == '+' else a - b if tok == '-' else a * b)\n    else:\n        st.append(int(tok))\nprint(st[0])",
    options: ["11", "16", "13", "30"],
    correctIndex: 1,
    explanation: "Postfix ['5','3','+','2','*'] computes (5 + 3) * 2 = 16.",
    tags: ["rpn", "stack"]
  },
  {
    seedKey: "sq-3",
    type: "algorithm_selection",
    topic: "Stack and Queue",
    difficulty: "Medium",
    statement: "Which pattern solves 'Next Greater Element' and 'Daily Temperatures' in O(n) time?",
    options: ["Monotonic Stack", "Priority Queue", "Two-Way Merge", "Union-Find"],
    correctIndex: 0,
    explanation: "A Monotonic Stack keeps indices in decreasing order of value; each element is pushed and popped at most once, giving O(n) total time.",
    tags: ["monotonic-stack", "next-greater"]
  },
  {
    seedKey: "sq-4",
    type: "why_this_algorithm",
    topic: "Stack and Queue",
    difficulty: "Medium",
    statement: "When implementing a Queue using two Stacks (inStack and outStack), why is the amortized time complexity of dequeue O(1)?",
    options: [
      "Each element is moved from inStack to outStack at most once during its entire lifetime",
      "outStack is automatically sorted after every push",
      "Both stacks are cleared after every dequeue",
      "inStack uses random-access indexing internally"
    ],
    correctIndex: 0,
    explanation: "Although one dequeue may transfer k elements from inStack to outStack, every element is pushed once, transferred at most once, and popped once -> O(1) amortized.",
    tags: ["amortized", "two-stacks"]
  },
  {
    seedKey: "sq-5",
    type: "data_structure_selection",
    topic: "Stack and Queue",
    difficulty: "Hard",
    statement: "Which data structure finds the maximum of every sliding window of size k in an array of length n in O(n) total time?",
    options: [
      "Monotonic Deque (Double-Ended Queue)",
      "Singly Linked List",
      "Binary Search Tree",
      "Hash Set"
    ],
    correctIndex: 0,
    explanation: "A Monotonic Deque discards smaller elements from the back and out-of-window indices from the front in O(1) amortized per step.",
    tags: ["deque", "sliding-window-max"]
  },

  // 8. LINKED LISTS (5)
  {
    seedKey: "ll-1",
    type: "time_complexity",
    topic: "Linked Lists",
    difficulty: "Easy",
    statement: "What is the time complexity of inserting a new node at the head of a singly linked list when a head pointer is maintained?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    correctIndex: 0,
    explanation: "Pointing newNode.next = head and updating head = newNode takes constant O(1) time.",
    tags: ["singly-linked-list", "insertion"]
  },
  {
    seedKey: "ll-2",
    type: "algorithm_selection",
    topic: "Linked Lists",
    difficulty: "Easy",
    statement: "Which algorithm detects a cycle in a singly linked list using O(1) extra space?",
    options: [
      "Floyd's Tortoise and Hare (Slow/Fast Pointers)",
      "Breadth-First Search with Visited Set",
      "Merge Sort",
      "Kahn's Algorithm"
    ],
    correctIndex: 0,
    explanation: "Moving slow by 1 step and fast by 2 steps guarantees they meet inside any cycle using O(1) memory.",
    tags: ["cycle-detection", "floyd"]
  },
  {
    seedKey: "ll-3",
    type: "code_analysis",
    topic: "Linked Lists",
    difficulty: "Medium",
    language: "cpp",
    statement: "What happens if we omit `prev = curr;` or reorder `curr->next = prev;` incorrectly in this C++ iterative list reversal?",
    codeSnippet: "ListNode* rev(ListNode* head) {\n  ListNode *prev = nullptr, *curr = head;\n  while (curr) {\n    curr->next = prev;\n    ListNode* nxt = curr->next;\n    prev = curr;\n    curr = nxt;\n  }\n  return prev;\n}",
    options: [
      "Overwriting curr->next before saving nxt loses the rest of the list and stops after 1 node",
      "It reverses the list in O(1) without losing nodes",
      "It creates a cycle between head and nullptr",
      "It skips every second node"
    ],
    correctIndex: 0,
    explanation: "Setting curr->next = prev before reading curr->next makes nxt equal to prev (nullptr on the first iteration), terminating early and losing the tail.",
    tags: ["reverse-list", "pointers"]
  },
  {
    seedKey: "ll-4",
    type: "why_this_algorithm",
    topic: "Linked Lists",
    difficulty: "Medium",
    statement: "Why is a dummy (sentinel) head node commonly used when merging two sorted linked lists or deleting nodes?",
    options: [
      "It eliminates special-case null checks for an empty result list or modifying the original head",
      "It reduces the time complexity from O(n) to O(1)",
      "It converts the linked list into a balanced binary tree",
      "It automatically frees memory in C++"
    ],
    correctIndex: 0,
    explanation: "A dummy node provides a guaranteed non-null prev/tail pointer so all insertions and deletions follow one uniform code path, returning dummy.next.",
    tags: ["dummy-node", "linked-list"]
  },
  {
    seedKey: "ll-5",
    type: "output_prediction",
    topic: "Linked Lists",
    difficulty: "Hard",
    language: "python3",
    statement: "If a singly linked list has 5 nodes [10 -> 20 -> 30 -> 40 -> 50] and slow/fast both start at head (10) in `while fast and fast.next: slow = slow.next; fast = fast.next.next`, what value does slow point to when the loop ends?",
    codeSnippet: "slow = fast = head\nwhile fast and fast.next:\n    slow = slow.next\n    fast = fast.next.next\nprint(slow.val)",
    options: ["20", "30", "40", "50"],
    correctIndex: 1,
    explanation: "Step 1: slow=20, fast=30. Step 2: slow=30, fast=50. Now fast.next is None, loop stops with slow at 30 (the middle node).",
    tags: ["middle-node", "fast-slow"]
  },

  // 9. RECURSION (5)
  {
    seedKey: "rec-1",
    type: "why_this_algorithm",
    topic: "Recursion",
    difficulty: "Easy",
    statement: "What happens if a recursive function lacks a reachable base case?",
    options: [
      "It recurses indefinitely until the call stack overflows",
      "It automatically returns 0 after 100 calls",
      "The compiler converts it into a hash map",
      "It executes in O(1) space"
    ],
    correctIndex: 0,
    explanation: "Without a reachable base case, each call pushes a new stack frame until the call stack memory is exhausted (StackOverflowError / RecursionError).",
    tags: ["base-case", "call-stack"]
  },
  {
    seedKey: "rec-2",
    type: "output_prediction",
    topic: "Recursion",
    difficulty: "Easy",
    language: "python3",
    statement: "What does `f(4)` print?",
    codeSnippet: "def f(n):\n    if n <= 1:\n        return 1\n    return n + f(n - 2)\nprint(f(4))",
    options: ["4", "5", "6", "7"],
    correctIndex: 2,
    explanation: "f(4) = 4 + f(2) = 4 + 2 + f(0) = 4 + 2 + 1? Wait: f(0) returns 1! Wait: 4 + 2 + 1 = 7! Let's check carefully: n=4 -> 4 + f(2); n=2 -> 2 + f(0); n=0 <= 1 -> 1. Total = 4 + 2 + 1 = 7.",
    tags: ["recursion", "trace"]
  },
  {
    seedKey: "rec-3",
    type: "time_complexity",
    topic: "Recursion",
    difficulty: "Medium",
    statement: "What is the time complexity of generating all subsets (the power set) of an n-element array using backtracking?",
    options: ["O(n * 2^n)", "O(n^2)", "O(2^n / n)", "O(n log n)"],
    correctIndex: 0,
    explanation: "There are 2^n subsets and copying each subset of average size n/2 takes O(n), giving O(n * 2^n) total time.",
    tags: ["backtracking", "subsets"]
  },
  {
    seedKey: "rec-4",
    type: "code_analysis",
    topic: "Recursion",
    difficulty: "Medium",
    language: "javascript",
    statement: "Why does `fib(50)` without memoization hang for a very long time?",
    codeSnippet: "function fib(n) {\n  if (n <= 1) return n;\n  return fib(n - 1) + fib(n - 2);\n}",
    options: [
      "Overlapping subproblems cause O(2^n) exponential recomputation",
      "JavaScript numbers cannot store fib(50)",
      "It exceeds 50 stack frames immediately",
      "It runs in O(n^2) time"
    ],
    correctIndex: 0,
    explanation: "Naive recursive Fibonacci recomputes the same subproblems exponentially many times (~O(phi^n)), whereas memoization reduces it to O(n).",
    tags: ["fibonacci", "memoization"]
  },
  {
    seedKey: "rec-5",
    type: "algorithm_selection",
    topic: "Recursion",
    difficulty: "Hard",
    statement: "Which algorithmic paradigm explores choices recursively and undoes state changes upon returning when a constraint is violated (e.g., N-Queens, Sudoku)?",
    options: ["Backtracking", "Counting Sort", "Kadane's Algorithm", "Union-Find"],
    correctIndex: 0,
    explanation: "Backtracking builds candidates incrementally, prunes invalid branches early, and reverts state when unwinding recursion.",
    tags: ["backtracking", "n-queens"]
  },

  // 10. TREES (5)
  {
    seedKey: "tree-1",
    type: "why_this_algorithm",
    topic: "Trees",
    difficulty: "Easy",
    statement: "Which depth-first traversal of a Binary Search Tree (BST) visits node values in non-decreasing sorted order?",
    options: ["Inorder (Left, Root, Right)", "Preorder (Root, Left, Right)", "Postorder (Left, Right, Root)", "Level-order (BFS)"],
    correctIndex: 0,
    explanation: "By the BST invariant, all left-subtree keys <= root <= right-subtree keys, so Inorder traversal yields sorted order.",
    tags: ["bst", "inorder"]
  },
  {
    seedKey: "tree-2",
    type: "data_structure_selection",
    topic: "Trees",
    difficulty: "Easy",
    statement: "Which auxiliary data structure is used to perform iterative Level-Order Traversal (BFS) of a binary tree?",
    options: ["Queue", "Stack", "Disjoint Set", "Trie"],
    correctIndex: 0,
    explanation: "A FIFO Queue processes nodes level by level in order of their distance from the root.",
    tags: ["bfs", "queue", "trees"]
  },
  {
    seedKey: "tree-3",
    type: "output_prediction",
    topic: "Trees",
    difficulty: "Medium",
    language: "python3",
    statement: "What does `height(root)` return for a single-node tree where `root` has `left = None` and `right = None`?",
    codeSnippet: "def height(node):\n    if not node:\n        return 0\n    return 1 + max(height(node.left), height(node.right))",
    options: ["0", "1", "2", "-1"],
    correctIndex: 1,
    explanation: "Null children return 0, so a leaf node returns 1 + max(0, 0) = 1 (node-count height).",
    tags: ["tree-height", "recursion"]
  },
  {
    seedKey: "tree-4",
    type: "time_complexity",
    topic: "Trees",
    difficulty: "Medium",
    statement: "What is the worst-case time complexity of searching for a key in an unbalanced Binary Search Tree with n nodes?",
    options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
    correctIndex: 0,
    explanation: "If keys are inserted in sorted order into a plain BST, it degenerates into a skewed chain of height n, making search O(n).",
    tags: ["bst", "skewed-tree"]
  },
  {
    seedKey: "tree-5",
    type: "code_analysis",
    topic: "Trees",
    difficulty: "Hard",
    language: "java",
    statement: "Why does checking only `node.left.val < node.val && node.right.val > node.val` at each node fail to validate a Binary Search Tree?",
    codeSnippet: "boolean isValidLocal(TreeNode n) {\n  if (n == null) return true;\n  if (n.left != null && n.left.val >= n.val) return false;\n  if (n.right != null && n.right.val <= n.val) return false;\n  return isValidLocal(n.left) && isValidLocal(n.right);\n}",
    options: [
      "A node deep in the left subtree could still exceed an ancestor's value",
      "It fails on trees with only one node",
      "It causes infinite recursion on balanced trees",
      "It checks postorder instead of preorder"
    ],
    correctIndex: 0,
    explanation: "BST validity requires every node in the entire left subtree to be < ancestor and every node in the right subtree to be > ancestor, which requires passing (minBound, maxBound).",
    tags: ["validate-bst", "bounds"]
  },

  // 11. GRAPHS (5)
  {
    seedKey: "graph-1",
    type: "algorithm_selection",
    topic: "Graphs",
    difficulty: "Easy",
    statement: "Which algorithm finds the shortest path (fewest edges) from a source vertex in an unweighted graph?",
    options: ["Breadth-First Search (BFS)", "Depth-First Search (DFS)", "Kruskal's Algorithm", "Prim's Algorithm"],
    correctIndex: 0,
    explanation: "BFS explores vertices in non-decreasing order of edge distance from the source, guaranteeing the shortest unweighted path on first visit.",
    tags: ["bfs", "shortest-path"]
  },
  {
    seedKey: "graph-2",
    type: "time_complexity",
    topic: "Graphs",
    difficulty: "Easy",
    statement: "Using an adjacency list representation, what is the time complexity of running BFS or DFS over a graph with V vertices and E edges?",
    options: ["O(V + E)", "O(V * E)", "O(V^2)", "O(E log V)"],
    correctIndex: 0,
    explanation: "Each vertex is visited at most once and each adjacency list edge is inspected at most once (twice if undirected), taking O(V + E) time.",
    tags: ["bfs", "dfs", "adjacency-list"]
  },
  {
    seedKey: "graph-3",
    type: "why_this_algorithm",
    topic: "Graphs",
    difficulty: "Medium",
    statement: "Why does Dijkstra's algorithm fail to guarantee shortest paths when negative-weight edges are present?",
    options: [
      "Once a vertex is popped and finalized from the min-heap, a later path through a negative edge could still lower its distance",
      "Min-heaps cannot store negative numbers",
      "Dijkstra's algorithm only works on trees",
      "Negative edges always create cycles of length 1"
    ],
    correctIndex: 0,
    explanation: "Dijkstra relies on non-negative edge weights so that popping the minimum-distance unvisited vertex guarantees no future path can improve it.",
    tags: ["dijkstra", "negative-edges"]
  },
  {
    seedKey: "graph-4",
    type: "data_structure_selection",
    topic: "Graphs",
    difficulty: "Medium",
    statement: "Which data structure enables Kruskal's Minimum Spanning Tree algorithm to detect whether adding an edge creates a cycle in near-O(1) amortized time?",
    options: ["Disjoint Set Union (Union-Find) with path compression", "Min-Heap", "Trie", "Monotonic Stack"],
    correctIndex: 0,
    explanation: "Union-Find tracks connected components with path compression and union by rank/size in O(alpha(V)) amortized time per operation.",
    tags: ["union-find", "kruskal"]
  },
  {
    seedKey: "graph-5",
    type: "output_prediction",
    topic: "Graphs",
    difficulty: "Hard",
    language: "python3",
    statement: "In Kahn's topological sort on a Directed Acyclic Graph (DAG) with 4 nodes and edges 0->1, 0->2, 1->3, 2->3, what is the initial indegree array `[indeg[0], indeg[1], indeg[2], indeg[3]]`?",
    codeSnippet: "edges = [(0,1), (0,2), (1,3), (2,3)]\nindeg = [0]*4\nfor u, v in edges:\n    indeg[v] += 1\nprint(indeg)",
    options: ["[0, 1, 1, 2]", "[2, 1, 1, 0]", "[0, 1, 2, 1]", "[1, 1, 1, 1]"],
    correctIndex: 0,
    explanation: "Node 0 has 0 incoming edges, nodes 1 and 2 each have 1 incoming edge (from 0), and node 3 has 2 incoming edges (from 1 and 2).",
    tags: ["topological-sort", "kahn"]
  },

  // 12. DYNAMIC PROGRAMMING (5)
  {
    seedKey: "dp-1",
    type: "why_this_algorithm",
    topic: "Dynamic Programming",
    difficulty: "Easy",
    statement: "What are the two core properties a problem must exhibit for Dynamic Programming to be applicable?",
    options: [
      "Optimal substructure and overlapping subproblems",
      "Sorted input and O(1) memory",
      "Bipartite graph structure and unique weights",
      "Random pivot selection and greedy choice"
    ],
    correctIndex: 0,
    explanation: "DP works when optimal solutions compose from optimal sub-solutions (optimal substructure) and the same subproblems recur repeatedly (overlapping subproblems).",
    tags: ["dp-fundamentals"]
  },
  {
    seedKey: "dp-2",
    type: "output_prediction",
    topic: "Dynamic Programming",
    difficulty: "Easy",
    language: "python3",
    statement: "What does this Climbing Stairs DP snippet print for n = 5?",
    codeSnippet: "dp = [0] * 6\ndp[0], dp[1] = 1, 1\nfor i in range(2, 6):\n    dp[i] = dp[i - 1] + dp[i - 2]\nprint(dp[5])",
    options: ["5", "8", "13", "3"],
    correctIndex: 1,
    explanation: "dp = [1, 1, 2, 3, 5, 8], so dp[5] = 8 ways to climb 5 stairs taking 1 or 2 steps.",
    tags: ["climbing-stairs", "dp"]
  },
  {
    seedKey: "dp-3",
    type: "time_complexity",
    topic: "Dynamic Programming",
    difficulty: "Medium",
    statement: "What are the time and space complexities of standard 2D bottom-up Longest Common Subsequence (LCS) on strings of lengths m and n?",
    options: [
      "O(m * n) time and O(m * n) space (reducible to O(min(m, n)) space)",
      "O(m + n) time and O(1) space",
      "O(2^(m+n)) time and O(m + n) space",
      "O(m log n) time and O(n) space"
    ],
    correctIndex: 0,
    explanation: "Filling the (m+1) x (n+1) DP table takes O(m * n) time and O(m * n) space (or O(min(m, n)) with rolling 1D rows).",
    tags: ["lcs", "2d-dp"]
  },
  {
    seedKey: "dp-4",
    type: "code_analysis",
    topic: "Dynamic Programming",
    difficulty: "Medium",
    language: "cpp",
    statement: "In 1D space-optimized 0/1 Knapsack, why must the inner capacity loop run backward (`for (int w = W; w >= wt[i]; w--)`)?",
    codeSnippet: "for (int i = 0; i < n; i++) {\n  for (int w = W; w >= wt[i]; w--) {\n    dp[w] = max(dp[w], val[i] + dp[w - wt[i]]);\n  }\n}",
    options: [
      "Iterating backward ensures each item i is used at most once (0/1), whereas forward iteration allows reusing item i (unbounded)",
      "Iterating forward causes an out-of-bounds read at w = 0",
      "Backward iteration reduces time complexity from O(nW) to O(n)",
      "It is only required when item weights are negative"
    ],
    correctIndex: 0,
    explanation: "Going from W down to wt[i] reads dp[w - wt[i]] from the previous item's row; going forward would read already-updated values from item i, turning 0/1 Knapsack into Unbounded Knapsack.",
    tags: ["knapsack", "space-optimization"]
  },
  {
    seedKey: "dp-5",
    type: "algorithm_selection",
    topic: "Dynamic Programming",
    difficulty: "Hard",
    statement: "Which DP technique optimizes Longest Increasing Subsequence (LIS) from O(n^2) to O(n log n) time?",
    options: [
      "Maintaining smallest possible tail for each length + Binary Search (patience sorting)",
      "Floyd-Warshall all-pairs relaxation",
      "Bitmask DP over all 2^n subsets",
      "Kahn's topological sort"
    ],
    correctIndex: 0,
    explanation: "By keeping `tails[len]` (the smallest ending value of an increasing subsequence of length `len + 1`) and binary-searching it per element, LIS runs in O(n log n).",
    tags: ["lis", "patience-sorting"]
  }
];

// Double-check rec-2 arithmetic: f(4) -> 4 + f(2) -> 4 + (2 + f(0)) -> 4 + 2 + 1 = 7 (correctIndex: 3!).
// Let's fix rec-2's correctIndex right here before exporting!
const INITIAL_QUIZ_QUESTIONS = RAW_INITIAL_QUESTIONS.map(q => {
  const fixed = q.seedKey === "rec-2" ? { ...q, correctIndex: 3 } : { ...q };
  return {
    ...fixed,
    source: "DSAverse Original Curriculum",
    status: "published",
    version: 1,
    fingerprint: normalizeQuestionFingerprint(fixed)
  };
});

async function ensureQuizIndexes(db) {
  const qCol = db.collection("dsaQuizQuestions");
  const aCol = db.collection("dsaQuizAttempts");
  if (typeof qCol.createIndex === "function") {
    await qCol.createIndex({ status: 1, difficulty: 1, topic: 1 }).catch(() => {});
    await qCol.createIndex({ seedKey: 1 }, { unique: true, sparse: true }).catch(() => {});
    await qCol.createIndex({ fingerprint: 1 }).catch(() => {});
  }
  if (typeof aCol.createIndex === "function") {
    await aCol.createIndex({ userId: 1, status: 1 }).catch(() => {});
    await aCol.createIndex({ userId: 1, createdAt: -1 }).catch(() => {});
  }
}

async function ensureInitialQuizBank(db, now = () => new Date()) {
  if (!db) return { inserted: 0, totalSeed: INITIAL_QUIZ_QUESTIONS.length };
  await ensureQuizIndexes(db);
  const col = db.collection("dsaQuizQuestions");
  let inserted = 0;
  const ts = now();

  for (const item of INITIAL_QUIZ_QUESTIONS) {
    const existing = await col.findOne({ seedKey: item.seedKey });
    if (existing) continue;
    await col.insertOne({
      _id: `q-${item.seedKey}`,
      ...item,
      createdBy: "system:seed",
      updatedBy: "system:seed",
      createdAt: ts,
      updatedAt: ts
    });
    inserted += 1;
  }
  return { inserted, totalSeed: INITIAL_QUIZ_QUESTIONS.length };
}

module.exports = {
  INITIAL_QUIZ_QUESTIONS,
  ensureQuizIndexes,
  ensureInitialQuizBank
};
