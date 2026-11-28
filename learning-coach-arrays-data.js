"use strict";

/**
 * DSAverse Learning Coach — Topic 02: Arrays (Java Edition)
 * Single Source of Truth for:
 *   - 5-Tier Expandable Arrays Roadmap (Fundamentals, Basic Logic Building,
 *     Easy Problems, Intermediate Patterns, Advanced Arrays)
 *   - A. Notes (A1..A10)
 *   - B. PPT / Visual Learning (Arrays_Java_Learning.pptx — 20 slides)
 *   - C. Java Syntax & Examples (C1..C15)
 *   - D. Practice Questions (41 verified questions across Basic, Easy, Medium, Hard)
 *   - E. Tricks & Patterns (11 actionable Java patterns)
 *   - F. External Learning Resources (verified references)
 */
(function initDsaArraysData(rootScope) {
  const NOTES_SECTIONS = [
    {
      id: "note-a1",
      code: "A1",
      title: "Introduction to Arrays",
      summary: "What an array is, why we need it, real-world analogies, advantages, limitations, and use cases.",
      blocks: [
        {
          heading: "What is an Array?",
          paragraphs: [
            "An array is a linear data structure that stores a fixed-size collection of elements of the same data type in contiguous (side-by-side) memory locations.",
            "Instead of creating separate variables for every value, an array groups them under one variable name and gives each value a numeric position called an index."
          ]
        },
        {
          heading: "Why Do We Need Arrays & When Should We Use Them?",
          paragraphs: [
            "Imagine storing marks for 60 students. Creating mark1, mark2, ..., mark60 makes loops impossible and turns simple tasks like finding the average into repetitive code. With int[] marks = new int[60], one loop handles 60 or 60,000 elements cleanly.",
            "Use an array when you know the number of items (or maximum capacity) ahead of time, all items share the same type, and you need instant O(1) lookup by position."
          ]
        },
        {
          heading: "Real-World Examples",
          bullets: [
            "Train coaches numbered 0, 1, 2, ... coupled in sequence.",
            "A row of numbered lockers where locker #4 opens directly without checking lockers #0–#3.",
            "Hourly temperature readings for 24 hours, or monthly expenses for 12 months."
          ]
        },
        {
          heading: "Advantages, Limitations & Use Cases",
          bullets: [
            "Advantages: O(1) random access by index, contiguous memory boosts CPU cache locality, minimal memory overhead per element, and foundation for Strings, Stacks, Queues, Heaps, and Hash Tables.",
            "Limitations: fixed size after creation in Java (cannot shrink or grow automatically), and inserting/deleting in the middle requires shifting elements in O(n) time.",
            "Use cases: lookup tables, matrices/grids, sliding-window buffers, dynamic programming tables, and sorting/searching datasets."
          ]
        }
      ]
    },
    {
      id: "note-a2",
      code: "A2",
      title: "Array Fundamentals",
      summary: "Index, length, elements, contiguous memory layout, zero-based indexing, access, update, and traversal.",
      blocks: [
        {
          heading: "Core Building Blocks",
          bullets: [
            "Element: each individual value stored inside the array (e.g., 12, 25, 19).",
            "Index: the integer position of an element inside the array.",
            "Length: total number of slots allocated in the array (accessed in Java via arr.length — a field, not a method).",
            "Memory & Storage: elements sit side-by-side in memory. Because every int is 4 bytes, the JVM computes the address of arr[i] directly as baseAddress + i * 4 in O(1) time."
          ]
        },
        {
          heading: "Zero-Based Indexing",
          paragraphs: [
            "Java arrays start at index 0, not 1. Think of the index as the offset (distance) from the first element: the first element is 0 steps away (arr[0]), and the last element of an n-element array is n - 1 steps away (arr[n - 1]).",
            "Accessing arr[i] reads a value in O(1), assigning arr[i] = val updates it in O(1), and visiting every index from 0 to arr.length - 1 is called traversal."
          ]
        }
      ],
      diagram: {
        caption: "Memory & Index Layout: int[] arr = {12, 25, 19, 40, 33};  (length = 5, valid indices = 0..4)",
        cells: [12, 25, 19, 40, 33]
      }
    },
    {
      id: "note-a3",
      code: "A3",
      title: "Java Array Syntax",
      summary: "Declaration, creation, initialization, default values, access, update, length, printing, Scanner input, and loops.",
      blocks: [
        {
          heading: "Complete Java Syntax Reference",
          paragraphs: [
            "In Java, arrays are reference objects created on the heap. When created with new, every slot automatically receives a default value (0 for int, 0.0 for double, false for boolean, null for objects)."
          ]
        }
      ],
      code: `import java.util.Arrays;
import java.util.Scanner;

public class JavaArraySyntax {
    public static void main(String[] args) {
        int[] a;                      // Declaration
        a = new int[4];               // Creation: [0, 0, 0, 0]
        double[] prices = new double[3]; // Declaration + Creation
        int[] nums = {10, 20, 30, 40, 50}; // Direct initialization

        int first = nums[0];          // Access: 10
        nums[1] = 99;                 // Update: [10, 99, 30, 40, 50]
        int n = nums.length;          // Length: 5
        System.out.println(Arrays.toString(nums));

        for (int i = 0; i < n; i++) { // Normal for loop
            System.out.print(nums[i] + " ");
        }
        for (int val : nums) {        // Enhanced for loop
            System.out.print(val + " ");
        }
    }
}`
    },
    {
      id: "note-a4",
      code: "A4",
      title: "Types of Arrays",
      summary: "1D arrays, 2D matrices, multidimensional arrays, and jagged arrays in Java.",
      blocks: [
        {
          heading: "From 1D Lists to Grids & Jagged Arrays",
          bullets: [
            "One-Dimensional (1D) Array: a single row of elements (int[] arr = {1, 2, 3};).",
            "Two-Dimensional (2D) Array: a grid/table of rows and columns (int[][] grid = new int[3][4];). Accessed via grid[row][col].",
            "Multidimensional Array: arrays with 3 or more dimensions (int[][][] cube = new int[2][3][4];).",
            "Jagged Array: in Java, a 2D array is an array of arrays, so each row can have a different column length."
          ]
        }
      ],
      code: `int[][] matrix = {
    {1, 2, 3},
    {4, 5, 6},
    {7, 8, 9}
};
int[][] jagged = new int[3][];
jagged[0] = new int[]{1, 2};
jagged[1] = new int[]{3, 4, 5, 6};
jagged[2] = new int[]{7};`
    },
    {
      id: "note-a5",
      code: "A5",
      title: "Array Operations",
      summary: "Traversal, search, update, fixed-size insertion/deletion, copy, reverse, sort, min/max, sum/avg, count, duplicates.",
      blocks: [
        {
          heading: "Fixed-Size Insertion & Deletion Rule",
          paragraphs: [
            "Java arrays have a fixed capacity and do NOT dynamically resize. Inserting at index k requires shifting elements right (when spare capacity exists) or creating a new array of size n + 1. Deleting at index k requires shifting elements left or creating a size n - 1 array."
          ]
        }
      ],
      code: `static int[] insertAt(int[] arr, int index, int value) {
    int[] next = new int[arr.length + 1];
    for (int i = 0; i < index; i++) next[i] = arr[i];
    next[index] = value;
    for (int i = index; i < arr.length; i++) next[i + 1] = arr[i];
    return next;
}

static int[] deleteAt(int[] arr, int index) {
    int[] next = new int[arr.length - 1];
    for (int i = 0; i < index; i++) next[i] = arr[i];
    for (int i = index + 1; i < arr.length; i++) next[i - 1] = arr[i];
    return next;
}`
    },
    {
      id: "note-a6",
      code: "A6",
      title: "Time & Space Complexity",
      summary: "Beginner-friendly Big O intuition and exact complexities for every core array operation.",
      blocks: [
        {
          heading: "What Does Big O Mean?",
          paragraphs: [
            "Big O describes how the number of steps grows as input size n grows. O(1) means constant work regardless of n. O(n) means work grows linearly with n. O(log n) means the search space halves each step."
          ]
        }
      ],
      table: {
        headers: ["Operation", "Time Complexity", "Space Complexity", "Why?"],
        rows: [
          ["Access (arr[i])", "O(1)", "O(1)", "Direct memory address calculation: base + i * size."],
          ["Update (arr[i] = val)", "O(1)", "O(1)", "Overwrites a single slot directly by index."],
          ["Traversal", "O(n)", "O(1)", "Visits each of the n elements once."],
          ["Linear Search (Unsorted)", "O(n)", "O(1)", "Worst case scans all n elements."],
          ["Binary Search (Sorted)", "O(log n)", "O(1)", "Halves the remaining search range every comparison."],
          ["Insertion (Start / Middle)", "O(n)", "O(1) or O(n)", "Requires shifting up to n elements (or copying to new array)."],
          ["Deletion (Start / Middle)", "O(n)", "O(1) or O(n)", "Requires shifting remaining elements left to close the gap."],
          ["Sorting (Arrays.sort)", "O(n log n)", "O(log n) to O(n)", "Dual-Pivot Quicksort for primitives; TimSort for objects."]
        ]
      }
    },
    {
      id: "note-a7",
      code: "A7",
      title: "Common Mistakes",
      summary: "The 10 most frequent Java array bugs and how to avoid them cleanly.",
      blocks: [
        {
          heading: "Checklist of Traps to Watch For",
          bullets: [
            "1. ArrayIndexOutOfBoundsException: accessing arr[arr.length] or negative index arr[-1].",
            "2. Incorrect loop condition: writing i <= arr.length instead of i < arr.length.",
            "3. Using length incorrectly: writing arr.length() with parentheses (compile error).",
            "4. Starting indexing from 1: skipping arr[0] in a full scan.",
            "5. Incorrect initialization: initializing max = 0 when values may be negative (use arr[0] or Integer.MIN_VALUE).",
            "6. Confusing array size and valid index: size 5 means max valid index is 4.",
            "7. Accidentally overwriting values: swapping without a temp variable loses data.",
            "8. Incorrect shifting during insertion/deletion: shift from the back when inserting.",
            "9. Empty arrays (arr.length == 0): check length before accessing arr[0].",
            "10. Single-element arrays (arr.length == 1): guard loops comparing arr[i] and arr[i + 1]."
          ]
        }
      ]
    },
    {
      id: "note-a8",
      code: "A8",
      title: "Array Problem-Solving Patterns",
      summary: "Introduction to Brute Force, Two Pointers, Hashing, Prefix Sum, Sliding Window, Sorting, and Kadane's Algorithm.",
      blocks: [
        {
          heading: "7 Core Patterns",
          bullets: [
            "Brute Force — test all pairs/subarrays with nested loops to establish a baseline.",
            "Two Pointers — move two indices (opposite ends or slow/fast) in O(n) time, O(1) space.",
            "Hashing / Frequency Counting — store seen values or counts in HashMap/HashSet for O(1) lookup.",
            "Prefix Sum — store cumulative sums for O(1) range queries and subarray-sum-k problems.",
            "Sliding Window — maintain a moving [left..right] window incrementally in O(n).",
            "Sorting-Based Approaches — sort first to group duplicates and enable Two Pointers / Greedy.",
            "Kadane's Algorithm — drop negative running sums in O(n) for Maximum Subarray."
          ]
        }
      ]
    },
    {
      id: "note-a9",
      code: "A9",
      title: "Step-by-Step Dry Runs",
      summary: "Detailed execution traces for Traversal, Max Element, Reverse, Linear Search, and Move Zeroes.",
      blocks: [
        {
          heading: "Core Traces",
          bullets: [
            "Traversal [5, 12, 8]: i=0->5, i=1->12, i=2->8, i=3 stops.",
            "Max [14, 3, 27, 9]: max=14 -> 3<14 -> 27>14 (max=27) -> 9<27 -> 27.",
            "Reverse [10, 20, 30, 40, 50]: swap(0,4)->[50,20,30,40,10], swap(1,3)->[50,40,30,20,10], l=2=r stops.",
            "Linear Search [4, 9, 2, 7] target=2: i=0 (4!=2), i=1 (9!=2), i=2 (2==2) -> returns 2."
          ]
        }
      ],
      table: {
        headers: ["Step (i)", "arr[i]", "insertPos before", "Action", "Array State After Step"],
        rows: [
          ["i = 0", "0", "0", "arr[0] == 0 -> skip", "[0, 1, 0, 3, 12] (insertPos=0)"],
          ["i = 1", "1", "0", "non-zero -> swap(0,1), insertPos=1", "[1, 0, 0, 3, 12] (insertPos=1)"],
          ["i = 2", "0", "1", "arr[2] == 0 -> skip", "[1, 0, 0, 3, 12] (insertPos=1)"],
          ["i = 3", "3", "1", "non-zero -> swap(1,3), insertPos=2", "[1, 3, 0, 0, 12] (insertPos=2)"],
          ["i = 4", "12", "2", "non-zero -> swap(2,4), insertPos=3", "[1, 3, 12, 0, 0] (insertPos=3)"]
        ]
      }
    },
    {
      id: "note-a10",
      code: "A10",
      title: "Revision Summary & Cheat Sheet",
      summary: "Quick interview revision: Java rules, complexity cheat sheet, and top pattern triggers.",
      blocks: [
        {
          heading: "Must-Remember Rules",
          bullets: [
            "Syntax: int[] arr = new int[n]; | Length: arr.length | Last valid index: arr.length - 1.",
            "Utilities: Arrays.toString(arr), Arrays.sort(arr), Arrays.copyOf(arr, n), Arrays.equals(a, b).",
            "Complexities: Access/Update O(1) | Traversal/Linear Search/Insert/Delete O(n) | Binary Search O(log n) | Sort O(n log n).",
            "Edge Cases to Test Every Time: empty array [], single element [x], all negatives, all equal elements, already sorted / reverse sorted."
          ]
        }
      ]
    }
  ];

  // =========================================================================
  // 5-TIER EXPANDABLE ARRAYS ROADMAP HIERARCHY
  // =========================================================================
  const FUNDAMENTALS_TOPICS = [
    {
      id: "fund-basics",
      title: "1. Array Basics",
      subitems: ["What is an array?", "Why arrays?", "Index, Length & Elements", "Zero-based indexing", "Memory representation", "Array access & updating values", "Traversal", "Fixed-size nature of Java arrays"],
      explanation: "An array stores fixed-size homogeneous elements in contiguous memory. Because every element occupies the same byte width, the JVM computes address(arr[i]) = base + i * elementSize in constant O(1) time. Valid indices always span 0 to arr.length - 1.",
      rules: ["Java arrays have fixed length once created.", "arr.length is a final field (no parentheses).", "Accessing arr[arr.length] or arr[-1] throws ArrayIndexOutOfBoundsException."],
      javaCode: `int[] arr = {12, 25, 19, 40, 33};
System.out.println("First: " + arr[0]);               // 12
System.out.println("Last: " + arr[arr.length - 1]);   // 33
arr[2] = 99;                                          // O(1) update
for (int i = 0; i < arr.length; i++) {                // O(n) traversal
    System.out.print(arr[i] + " ");
}`,
      dryRun: "arr = {12, 25, 19, 40, 33}, length = 5 -> arr[0]=12, arr[4]=33, arr[2]=99 updates index 2 in-place.",
      complexity: "Access/Update: O(1) time | Traversal: O(n) time, O(1) space.",
      commonMistake: "Starting loops at i = 1 or writing i <= arr.length (off-by-one crash)."
    },
    {
      id: "fund-decl",
      title: "2. Declaration & Initialization",
      subitems: ["Declaration", "Creation using new", "Initialization & Default values", "Direct initialization", "User input (Scanner)", "Printing arrays", "Arrays.toString() & Arrays.copyOf()"],
      explanation: "Declaration names the reference variable (int[] arr;). Creation with new allocates heap memory and assigns defaults (0 for int, 0.0 for double, false for boolean, null for objects). Direct literals {1, 2, 3} declare, allocate, and populate in one step.",
      rules: ["Prefer int[] arr over int arr[] in Java.", "Printing an array directly prints its object hash; use Arrays.toString(arr).", "Use Arrays.copyOf(arr, newLen) to duplicate or create a resized copy."],
      javaCode: `import java.util.Arrays;
import java.util.Scanner;

int[] a = new int[4];                  // [0, 0, 0, 0]
int[] b = {10, 20, 30};                // Direct literal
int[] copy = Arrays.copyOf(b, b.length);
System.out.println(Arrays.toString(copy));

Scanner sc = new Scanner(System.in);
if (sc.hasNextInt()) {
    int n = sc.nextInt();
    int[] userArr = new int[n];
    for (int i = 0; i < n; i++) userArr[i] = sc.nextInt();
}`,
      dryRun: "new int[4] -> [0, 0, 0, 0]. Arrays.copyOf(b, 3) -> independent array [10, 20, 30].",
      complexity: "Allocation & Copy: O(n) time, O(n) space.",
      commonMistake: "Doing int[] copy = b; (copies only the reference, so mutating copy mutates b too!)."
    },
    {
      id: "fund-traversal",
      title: "3. Traversal",
      subitems: ["Forward traversal", "Reverse traversal", "Enhanced for loop", "Index-based traversal", "Traversal with conditions"],
      explanation: "Traversal means visiting elements systematically. Use a standard index-based loop when you need the index, reverse order, or in-place updates; use the enhanced for-each loop for clean read-only forward scans.",
      rules: ["Forward: for (int i = 0; i < arr.length; i++)", "Reverse: for (int i = arr.length - 1; i >= 0; i--)", "Enhanced for-each cannot mutate primitive array elements."],
      javaCode: `int[] arr = {5, 12, 7, 20, 9};
// Forward
for (int i = 0; i < arr.length; i++) System.out.print(arr[i] + " ");
// Reverse
for (int i = arr.length - 1; i >= 0; i--) System.out.print(arr[i] + " ");
// Enhanced for loop
for (int x : arr) if (x % 2 == 0) System.out.print(x + " ");`,
      dryRun: "arr = {5, 12, 7, 20, 9} -> Reverse visits 9, 20, 7, 12, 5. Conditional prints 12, 20.",
      complexity: "Time: O(n) | Space: O(1).",
      commonMistake: "Trying to modify the loop variable x inside for (int x : arr) expecting arr to change."
    },
    {
      id: "fund-insertion",
      title: "4. Insertion",
      subitems: ["Insert at beginning", "Insert at end", "Insert at a specific position", "Shifting elements", "Creating a new array", "Complexity"],
      explanation: "Because Java arrays have fixed size, inserting an element either shifts elements right inside an array with spare logical capacity (shift from the back down to index k) or allocates a new array of size n + 1.",
      rules: ["Always shift right-to-left (from last element down to index) to avoid overwriting.", "Inserting at index 0 is worst-case O(n)."],
      javaCode: `static int[] insertAt(int[] arr, int pos, int val) {
    int[] res = new int[arr.length + 1];
    for (int i = 0; i < pos; i++) res[i] = arr[i];
    res[pos] = val;
    for (int i = pos; i < arr.length; i++) res[i + 1] = arr[i];
    return res;
}`,
      dryRun: "arr=[10, 20, 30], pos=1, val=99 -> res[0]=10, res[1]=99, res[2]=20, res[3]=30 -> [10, 99, 20, 30].",
      complexity: "Time: O(n) (O(1) only at end if spare capacity exists) | Space: O(n) for new array, O(1) in-place.",
      commonMistake: "Shifting left-to-right during in-place insertion, which overwrites all subsequent values with the same element."
    },
    {
      id: "fund-deletion",
      title: "5. Deletion",
      subitems: ["Delete from beginning", "Delete from end", "Delete at a specific index", "Shifting", "Logical deletion", "Complexity"],
      explanation: "Deleting at index k shifts all elements from k + 1..n - 1 one slot to the left (logical deletion decrements size), or copies remaining elements into a new array of size n - 1.",
      rules: ["Shift left-to-right from index k + 1.", "Deleting from the end is O(1) when tracking logical size."],
      javaCode: `static int[] deleteAt(int[] arr, int pos) {
    int[] res = new int[arr.length - 1];
    for (int i = 0; i < pos; i++) res[i] = arr[i];
    for (int i = pos + 1; i < arr.length; i++) res[i - 1] = arr[i];
    return res;
}`,
      dryRun: "arr=[10, 20, 30, 40], pos=1 -> res[0]=10, res[1]=30, res[2]=40 -> [10, 30, 40].",
      complexity: "Time: O(n) (O(1) at logical end) | Space: O(n) for new array, O(1) for logical shift.",
      commonMistake: "Forgetting to decrement logical size or leaving duplicate trailing value unguarded."
    },
    {
      id: "fund-searching",
      title: "6. Searching",
      subitems: ["Linear search", "Searching in unsorted arrays", "Searching in sorted arrays", "Introduction to Binary Search"],
      explanation: "Linear search works on any array (sorted or unsorted) by checking elements sequentially in O(n). When the array is sorted, Binary Search halves the search range each step to achieve O(log n).",
      rules: ["Never run Binary Search on an unsorted array.", "Use mid = low + (high - low) / 2 to avoid integer overflow."],
      javaCode: `static int linearSearch(int[] arr, int target) {
    for (int i = 0; i < arr.length; i++) if (arr[i] == target) return i;
    return -1;
}

static int binarySearch(int[] sorted, int target) {
    int l = 0, r = sorted.length - 1;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (sorted[mid] == target) return mid;
        if (sorted[mid] < target) l = mid + 1;
        else r = mid - 1;
    }
    return -1;
}`,
      dryRun: "binarySearch([2, 5, 8, 12, 16], 12): mid=2 (8<12 -> l=3), mid=3 (12==12) -> returns 3.",
      complexity: "Linear Search: O(n) | Binary Search: O(log n) | Space: O(1).",
      commonMistake: "Using while (l < r) instead of while (l <= r) in standard exact-match binary search, missing single-element checks."
    },
    {
      id: "fund-properties",
      title: "7. Array Properties",
      subitems: ["Fixed capacity", "Contiguous-memory concept", "Random access", "Index boundaries", "Array limitations"],
      explanation: "Contiguous allocation enables O(1) random access and great CPU cache locality, but forces fixed capacity at creation time and O(n) middle insertions/deletions.",
      rules: ["Homogeneous data type only.", "Static capacity; use ArrayList<Integer> when dynamic resizing is required."],
      javaCode: `int[] fixed = new int[3];
// fixed.length is permanently 3.
// Valid indices: 0, 1, 2.`,
      dryRun: "Any index lookup arr[k] computes base + k * 4 directly without looping.",
      complexity: "Random Access: O(1) | Resize/Copy: O(n).",
      commonMistake: "Assuming fixed-size arrays can grow dynamically with .add()."
    },
    {
      id: "fund-java",
      title: "8. Java Arrays & Utilities",
      subitems: ["Primitive arrays", "Object arrays", "Array references", "Arrays utility class", "Sorting", "Comparing arrays", "Copying arrays"],
      explanation: "Primitive arrays (int[], double[]) store raw values directly in contiguous memory. Object arrays (String[]) store references. java.util.Arrays provides sort, binarySearch, equals, fill, copyOf, and toString.",
      rules: ["Use Arrays.equals(a, b) — NEVER a == b (which checks reference equality).", "Arrays.sort(int[]) uses Dual-Pivot Quicksort in O(n log n)."],
      javaCode: `import java.util.Arrays;

int[] a = {4, 1, 3, 2};
int[] b = Arrays.copyOf(a, a.length);
Arrays.sort(a);                        // [1, 2, 3, 4]
boolean sameRef = (a == b);            // false
boolean sameVals = Arrays.equals(a, b);// false (b is unsorted)`,
      dryRun: "a is sorted to [1,2,3,4]; b remains [4,1,3,2]; Arrays.equals(a, b) -> false.",
      complexity: "Arrays.sort: O(n log n) | Arrays.equals / copyOf: O(n).",
      commonMistake: "Comparing two arrays with a == b or a.equals(b) instead of Arrays.equals(a, b)."
    }
  ];

  const LOGIC_BUILDING_TOPICS = [
    {
      id: "logic-largest",
      title: "Find the Largest Element",
      explanation: "Track a running maximum initialized to arr[0] and update whenever arr[i] > max.",
      javaCode: `int max = arr[0];
for (int i = 1; i < arr.length; i++) {
    if (arr[i] > max) max = arr[i];
}`,
      dryRun: "arr=[3, 9, 2, 14, 6]: max=3 -> 9 -> 9 -> 14 -> 14.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Initializing max = 0, which fails when all numbers are negative."
    },
    {
      id: "logic-smallest",
      title: "Find the Smallest Element",
      explanation: "Track a running minimum initialized to arr[0] and update whenever arr[i] < min.",
      javaCode: `int min = arr[0];
for (int i = 1; i < arr.length; i++) {
    if (arr[i] < min) min = arr[i];
}`,
      dryRun: "arr=[8, 3, 12, 1, 5]: min=8 -> 3 -> 3 -> 1 -> 1.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Initializing min = 0 when all array elements are positive."
    },
    {
      id: "logic-second-extremes",
      title: "Find Second Largest & Second Smallest",
      explanation: "Maintain two variables (largest, secondLargest) in a single O(n) pass without sorting.",
      javaCode: `int first = Integer.MIN_VALUE, second = Integer.MIN_VALUE;
for (int x : arr) {
    if (x > first) {
        second = first;
        first = x;
    } else if (x > second && x != first) {
        second = x;
    }
}`,
      dryRun: "arr=[12, 35, 1, 10, 34, 1]: first=35, second=34.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Forgetting x != first, which returns the largest element twice when duplicates exist."
    },
    {
      id: "logic-sum-avg",
      title: "Calculate Sum & Average",
      explanation: "Accumulate all elements into a long/int sum and divide by (double) arr.length.",
      javaCode: `long sum = 0;
for (int x : arr) sum += x;
double avg = arr.length > 0 ? (double) sum / arr.length : 0.0;`,
      dryRun: "arr=[10, 20, 30]: sum=60, avg=20.0.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Integer division sum / arr.length truncates decimals before assigning to double."
    },
    {
      id: "logic-counts",
      title: "Count Even/Odd, Positive/Negative & Zeros",
      explanation: "Use conditional counters inside a single linear scan.",
      javaCode: `int even = 0, odd = 0, pos = 0, neg = 0, zeros = 0;
for (int x : arr) {
    if (x % 2 == 0) even++; else odd++;
    if (x > 0) pos++; else if (x < 0) neg++; else zeros++;
}`,
      dryRun: "arr=[-2, 0, 3, 4]: even=3 (-2,0,4), odd=1 (3), pos=2, neg=1, zeros=1.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Using > 0 / < 0 without handling 0 separately."
    },
    {
      id: "logic-search-freq",
      title: "Search Element & Find Element Frequency",
      explanation: "Linear scan checks membership or counts how many times target appears.",
      javaCode: `int freq = 0;
for (int x : arr) if (x == target) freq++;`,
      dryRun: "arr=[2, 5, 2, 8, 2], target=2 -> freq = 3.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Returning on the first match instead of scanning the full array when counting frequency."
    },
    {
      id: "logic-max-freq",
      title: "Find Maximum Frequency Element",
      explanation: "Use a HashMap<Integer, Integer> to count occurrences of every value and track the highest count.",
      javaCode: `Map<Integer, Integer> map = new HashMap<>();
int bestVal = arr[0], bestCount = 0;
for (int x : arr) {
    int c = map.getOrDefault(x, 0) + 1;
    map.put(x, c);
    if (c > bestCount) { bestCount = c; bestVal = x; }
}`,
      dryRun: "arr=[1, 3, 2, 1, 4, 1]: map={1:3, 3:1, 2:1, 4:1} -> bestVal=1 (count 3).",
      complexity: "Time: O(n) | Space: O(n)",
      commonMistake: "Using nested loops O(n^2) when HashMap does it in O(n)."
    },
    {
      id: "logic-check-sorted",
      title: "Check if Array is Sorted",
      explanation: "Verify that every adjacent pair satisfies arr[i] >= arr[i - 1].",
      javaCode: `boolean isSorted = true;
for (int i = 1; i < arr.length; i++) {
    if (arr[i] < arr[i - 1]) { isSorted = false; break; }
}`,
      dryRun: "arr=[1, 2, 2, 5] -> true. arr=[1, 4, 2] -> 2 < 4 -> false.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Starting at i = 0 and accessing arr[i - 1] (ArrayIndexOutOfBoundsException)."
    },
    {
      id: "logic-reverse",
      title: "Reverse an Array (Two Pointers)",
      explanation: "Swap arr[left] and arr[right] while moving inward until left >= right.",
      javaCode: `int l = 0, r = arr.length - 1;
while (l < r) {
    int tmp = arr[l]; arr[l] = arr[r]; arr[r] = tmp;
    l++; r--;
}`,
      dryRun: "[1, 2, 3, 4] -> swap(0,3)=[4,2,3,1] -> swap(1,2)=[4,3,2,1].",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Running loop to arr.length instead of stopping at l < r (reverses twice!)."
    },
    {
      id: "logic-swap-copy",
      title: "Swap Elements & Copy Array",
      explanation: "Swap two valid indices using a temp variable; copy arrays with Arrays.copyOf or a manual loop.",
      javaCode: `int tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
int[] clone = new int[arr.length];
for (int k = 0; k < arr.length; k++) clone[k] = arr[k];`,
      dryRun: "Swap indices 0 and 2 in [10, 20, 30] -> [30, 20, 10].",
      complexity: "Swap: O(1) | Copy: O(n)",
      commonMistake: "Assigning int[] clone = arr; instead of copying elements."
    },
    {
      id: "logic-duplicates",
      title: "Find & Remove Duplicates",
      explanation: "In a sorted array, use slow/fast pointers in O(1) space; in an unsorted array, use a HashSet.",
      javaCode: `// Remove duplicates from sorted array in-place
int write = 1;
for (int read = 1; read < arr.length; read++) {
    if (arr[read] != arr[write - 1]) {
        arr[write++] = arr[read];
    }
}`,
      dryRun: "[1, 1, 2, 2, 3] -> unique prefix [1, 2, 3], new length = 3.",
      complexity: "Sorted in-place: O(n) time, O(1) space | HashSet: O(n) time, O(n) space.",
      commonMistake: "Not checking arr.length == 0 before setting write = 1."
    },
    {
      id: "logic-missing",
      title: "Find Missing Element (0..n or 1..n)",
      explanation: "Use the sum formula n*(n+1)/2 minus array sum, or XOR all indices and values.",
      javaCode: `int n = arr.length;
int expected = n * (n + 1) / 2;
int actual = 0;
for (int x : arr) actual += x;
int missing = expected - actual;`,
      dryRun: "arr=[3, 0, 1], n=3 -> expected=6, actual=4 -> missing=2.",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Integer overflow on n*(n+1)/2 for huge n (use long or XOR)."
    },
    {
      id: "logic-rotate",
      title: "Rotate Array by 1 & K Positions (Left & Right)",
      explanation: "Normalize k = k % n. Left rotate by k: reverse(0, k-1), reverse(k, n-1), reverse(0, n-1). Right rotate by k: reverse(0, n-1), reverse(0, k-1), reverse(k, n-1).",
      javaCode: `static void reverse(int[] a, int l, int r) {
    while (l < r) { int t = a[l]; a[l] = a[r]; a[r] = t; l++; r--; }
}
static void rotateRight(int[] a, int k) {
    int n = a.length; if (n == 0) return;
    k %= n;
    reverse(a, 0, n - 1);
    reverse(a, 0, k - 1);
    reverse(a, k, n - 1);
}`,
      dryRun: "[1,2,3,4,5], k=2 right -> [5,4,3,2,1] -> [4,5,3,2,1] -> [4,5,1,2,3].",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Forgetting k = k % n when k >= n."
    },
    {
      id: "logic-move-zeros",
      title: "Move Zeros to the End",
      explanation: "Use a write pointer for non-zero elements, swapping every non-zero value forward while preserving relative order.",
      javaCode: `int write = 0;
for (int i = 0; i < arr.length; i++) {
    if (arr[i] != 0) {
        int t = arr[write]; arr[write] = arr[i]; arr[i] = t;
        write++;
    }
}`,
      dryRun: "[0, 1, 0, 3, 12] -> [1, 3, 12, 0, 0].",
      complexity: "Time: O(n) | Space: O(1)",
      commonMistake: "Sorting the array, which destroys the relative order of non-zero elements."
    }
  ];

  const INTERMEDIATE_PATTERNS = [
    {
      id: "ipat-two-pointers",
      title: "Two Pointers",
      subtopics: ["Opposite-direction pointers", "Same-direction (slow/fast)", "Sorting + two pointers", "Pair-based problems", "In-place modifications"],
      whatIsIt: "A technique that maintains two array indices moving in a coordinated way—either toward each other from both ends or in the same direction at different speeds.",
      whyUseIt: "It eliminates redundant inner loops, cutting O(n^2) pair/partitioning solutions down to O(n) time and O(1) extra space.",
      whenToRecognize: "Sorted arrays asking for pairs/triplets, palindromes, container area, or in-place filtering/partitioning.",
      bruteForce: "Nested loops checking every pair (i, j) in O(n^2) time.",
      optimized: "Start left=0, right=n-1 (or slow=0, fast=0). Move pointers based on comparison or write condition in one pass.",
      javaExample: `// Two Sum II on sorted array
int l = 0, r = nums.length - 1;
while (l < r) {
    int sum = nums[l] + nums[r];
    if (sum == target) return new int[]{l, r};
    if (sum < target) l++;
    else r--;
}`,
      dryRun: "nums=[2, 7, 11, 15], target=9 -> l=0(2), r=3(15) sum=17>9 -> r=2(11) sum=13>9 -> r=1(7) sum=9==9.",
      timeComplexity: "O(n) (or O(n log n) if sorting is required first)",
      spaceComplexity: "O(1)",
      commonMistakes: "Using opposite pointers on an unsorted pair-sum array without sorting first, or forgetting to skip duplicate values in 3Sum.",
      relatedQuestions: ["Two Sum", "Remove Duplicates from Sorted Array", "Move Zeroes", "3Sum", "Container With Most Water"]
    },
    {
      id: "ipat-hashing",
      title: "Hashing / Frequency",
      subtopics: ["Frequency maps", "HashSet", "HashMap", "Duplicate detection", "Pair searching"],
      whatIsIt: "Using a HashSet or HashMap to store previously seen values, indices, or frequencies for O(1) average-time lookup.",
      whyUseIt: "When order is unsorted and sorting would lose indices or cost O(n log n), hashing answers 'have I seen this?' in O(1).",
      whenToRecognize: "Unsorted pair sum (Two Sum), duplicate detection, majority/frequency counts, or longest consecutive sequence.",
      bruteForce: "Scan backwards/forwards for every element in O(n^2) time.",
      optimized: "Single pass: query map.containsKey(needed) and insert current element into map/set.",
      javaExample: `Map<Integer, Integer> seen = new HashMap<>();
for (int i = 0; i < nums.length; i++) {
    int need = target - nums[i];
    if (seen.containsKey(need)) return new int[]{seen.get(need), i};
    seen.put(nums[i], i);
}`,
      dryRun: "nums=[2, 7, 11, 15], target=9 -> i=0: put(2,0); i=1: need=2 found at 0 -> [0, 1].",
      timeComplexity: "O(n) average",
      spaceComplexity: "O(n)",
      commonMistakes: "Inserting nums[i] into the map before checking the complement, which matches an element with itself.",
      relatedQuestions: ["Two Sum", "Contains Duplicate", "Longest Consecutive Sequence", "Subarray Sum Equals K"]
    },
    {
      id: "ipat-prefix-sum",
      title: "Prefix Sum",
      subtopics: ["Prefix sum basics", "Range sum [L, R]", "Running sum", "Prefix sum + HashMap", "Subarray sum equals K"],
      whatIsIt: "Precomputing cumulative sums pref[i] = arr[0] + ... + arr[i] so any subarray sum is the difference of two prefixes.",
      whyUseIt: "Turns repeated O(n) range-sum loops into O(1) subtractions, and pairs with HashMap to handle negative numbers in subarray-sum problems.",
      whenToRecognize: "Range sum queries, equilibrium/pivot index, or counting subarrays whose sum equals k (especially with negatives).",
      bruteForce: "Recompute subarray sum for every (L, R) pair in O(n^2) or O(n^3).",
      optimized: "Track running sum and store prefix-sum frequencies in a HashMap initialized with {0: 1}.",
      javaExample: `Map<Integer, Integer> prefCount = new HashMap<>();
prefCount.put(0, 1);
int sum = 0, ans = 0;
for (int x : nums) {
    sum += x;
    ans += prefCount.getOrDefault(sum - k, 0);
    prefCount.put(sum, prefCount.getOrDefault(sum, 0) + 1);
}`,
      dryRun: "nums=[1, 1, 1], k=2 -> sum=1(ans=0), sum=2(need 0->ans=1), sum=3(need 1->ans=2).",
      timeComplexity: "O(n)",
      spaceComplexity: "O(n)",
      commonMistakes: "Forgetting prefCount.put(0, 1) before the loop, which misses subarrays starting at index 0.",
      relatedQuestions: ["Find Pivot Index", "Subarray Sum Equals K", "Product of Array Except Self"]
    },
    {
      id: "ipat-sliding-window",
      title: "Sliding Window",
      subtopics: ["Fixed-size window", "Variable-size window", "Window expansion", "Window contraction", "Maintaining window state"],
      whatIsIt: "Maintaining a contiguous subarray [left..right] and updating its sum/count incrementally as right expands and left contracts.",
      whyUseIt: "Avoids recalculating overlapping elements between adjacent subarrays, reducing O(n*k) or O(n^2) to O(n).",
      whenToRecognize: "Contiguous subarray/substring problems of fixed length k, or longest/shortest window with non-negative values.",
      bruteForce: "Loop over every start index and sum k elements in O(n*k).",
      optimized: "Add arr[right] when expanding; subtract arr[left] and increment left when window exceeds k or breaks constraint.",
      javaExample: `int sum = 0, best = Integer.MIN_VALUE;
for (int r = 0; r < nums.length; r++) {
    sum += nums[r];
    if (r >= k) sum -= nums[r - k];
    if (r >= k - 1) best = Math.max(best, sum);
}`,
      dryRun: "nums=[2, 1, 5, 1, 3, 2], k=3 -> windows: [2,1,5]=8, [1,5,1]=7, [5,1,3]=9, [1,3,2]=6 -> best=9.",
      timeComplexity: "O(n)",
      spaceComplexity: "O(1)",
      commonMistakes: "Using variable-size sliding window on arrays containing negative numbers (shrinking left isn't monotonic when negatives exist).",
      relatedQuestions: ["Max Consecutive Ones", "Best Time to Buy and Sell Stock"]
    },
    {
      id: "ipat-kadane",
      title: "Kadane's Algorithm",
      subtopics: ["Maximum subarray", "Running sum", "Reset decisions", "Dry run"],
      whatIsIt: "A greedy/DP single-pass algorithm that decides at each index whether extending the current subarray helps or starting fresh at nums[i] is better.",
      whyUseIt: "Finds the maximum contiguous subarray sum in O(n) time and O(1) space without checking all O(n^2) subarrays.",
      whenToRecognize: "Maximum sum (or product variation) of a contiguous subarray with mixed positive and negative integers.",
      bruteForce: "Check all subarrays (i..j) in O(n^2) time.",
      optimized: "cur = Math.max(nums[i], cur + nums[i]); best = Math.max(best, cur);",
      javaExample: `int cur = nums[0], best = nums[0];
for (int i = 1; i < nums.length; i++) {
    cur = Math.max(nums[i], cur + nums[i]);
    best = Math.max(best, cur);
}`,
      dryRun: "nums=[-2, 1, -3, 4, -1, 2, 1, -5, 4]: cur=1, -2, 4, 3, 5, 6, 1, 5 -> best=6 ([4,-1,2,1]).",
      timeComplexity: "O(n)",
      spaceComplexity: "O(1)",
      commonMistakes: "Initializing best = 0 instead of nums[0], which returns 0 on all-negative arrays like [-5, -2].",
      relatedQuestions: ["Maximum Subarray", "Maximum Product Subarray"]
    },
    {
      id: "ipat-sorting",
      title: "Sorting-Based Techniques",
      subtopics: ["Sorting before solving", "Custom ordering", "Sorting + greedy", "Sorting + two pointers"],
      whatIsIt: "Sorting the array first (often with a custom Comparator) so duplicates sit adjacent and interval/order constraints become greedy or two-pointer friendly.",
      whyUseIt: "O(n log n) sorting unlocks O(n) scans for problems that would otherwise require O(n^2) comparisons.",
      whenToRecognize: "Interval merging, 3Sum/4Sum, duplicate checks, or greedy pairing when original indices are not required.",
      bruteForce: "Compare all pairs or intervals in O(n^2) time.",
      optimized: "Arrays.sort(...) followed by a single linear merge or two-pointer scan.",
      javaExample: `Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));
List<int[]> merged = new ArrayList<>();
for (int[] iv : intervals) {
    if (merged.isEmpty() || merged.get(merged.size() - 1)[1] < iv[0]) merged.add(iv);
    else merged.get(merged.size() - 1)[1] = Math.max(merged.get(merged.size() - 1)[1], iv[1]);
}`,
      dryRun: "[[1,3],[8,10],[2,6]] -> sorted [[1,3],[2,6],[8,10]] -> merged [[1,6],[8,10]].",
      timeComplexity: "O(n log n)",
      spaceComplexity: "O(log n) to O(n)",
      commonMistakes: "Using a[0] - b[0] inside comparators (can integer-overflow on extreme values; use Integer.compare).",
      relatedQuestions: ["Merge Intervals", "3Sum", "4Sum", "Contains Duplicate"]
    },
    {
      id: "ipat-binary-search",
      title: "Binary Search Introduction",
      subtopics: ["Sorted array requirement", "Search space", "Search boundaries", "Midpoint", "Search variations"],
      whatIsIt: "Dividing a sorted or monotonic search space in half on each comparison until the target or boundary is found.",
      whyUseIt: "Reduces search time from linear O(n) to logarithmic O(log n) (e.g., 1,000,000 items in ~20 steps).",
      whenToRecognize: "Sorted arrays, rotated sorted arrays, or finding first/last occurrence / peak / median.",
      bruteForce: "Linear scan in O(n) time.",
      optimized: "Check mid = low + (high - low) / 2 and discard the half that cannot contain the answer.",
      javaExample: `int low = 0, high = nums.length - 1;
while (low <= high) {
    int mid = low + (high - low) / 2;
    if (nums[mid] == target) return mid;
    if (nums[mid] < target) low = mid + 1;
    else high = mid - 1;
}`,
      dryRun: "nums=[1, 3, 5, 7, 9], target=7 -> mid=2(5<7 -> low=3) -> mid=3(7==7) -> returns 3.",
      timeComplexity: "O(log n)",
      spaceComplexity: "O(1)",
      commonMistakes: "Infinite loop when updating low = mid or high = mid without shrinking the range properly.",
      relatedQuestions: ["Median of Two Sorted Arrays"]
    }
  ];

  const ADVANCED_TECHNIQUES = [
    {
      id: "adv-matrix-spiral",
      title: "2D Array & Spiral Matrix Traversal",
      subitems: ["Row-major & column-major traversal", "Boundary pointers (top, bottom, left, right)", "Spiral order"],
      explanation: "Maintain four shrinking boundaries (top, bottom, left, right) and walk right -> down -> left -> up while top <= bottom && left <= right.",
      javaCode: `int top = 0, bottom = mat.length - 1, left = 0, right = mat[0].length - 1;
while (top <= bottom && left <= right) {
    for (int c = left; c <= right; c++) res.add(mat[top][c]);
    top++;
    for (int r = top; r <= bottom; r++) res.add(mat[r][right]);
    right--;
    if (top <= bottom) { for (int c = right; c >= left; c--) res.add(mat[bottom][c]); bottom--; }
    if (left <= right) { for (int r = bottom; r >= top; r--) res.add(mat[r][left]); left++; }
}`,
      complexity: "Time: O(m * n) | Space: O(1) extra (excluding output).",
      commonMistake: "Forgetting the if (top <= bottom) and if (left <= right) guards on non-square matrices."
    },
    {
      id: "adv-matrix-rotate",
      title: "Matrix Transpose & 90-Degree In-Place Rotation",
      subitems: ["Transpose (swap mat[i][j] with mat[j][i])", "Reverse each row", "O(1) in-place rotation"],
      explanation: "To rotate an n x n matrix 90 degrees clockwise in-place, first transpose across the main diagonal (j > i) and then reverse every row.",
      javaCode: `for (int i = 0; i < n; i++) {
    for (int j = i + 1; j < n; j++) {
        int t = mat[i][j]; mat[i][j] = mat[j][i]; mat[j][i] = t;
    }
}
for (int[] row : mat) {
    int l = 0, r = n - 1;
    while (l < r) { int t = row[l]; row[l] = row[r]; row[r] = t; l++; r--; }
}`,
      complexity: "Time: O(n^2) | Space: O(1).",
      commonMistake: "Looping j from 0 instead of i + 1 during transpose, which swaps every pair twice and leaves the matrix unchanged!"
    },
    {
      id: "adv-binary-search-rotated",
      title: "Binary Search on Arrays (Partition & Median)",
      subitems: ["Binary search on 2 sorted arrays", "Partition cut invariant", "O(log(min(m, n)))"],
      explanation: "Advanced array binary search partitions two sorted arrays so that maxLeft <= minRight across the cut, finding the median in logarithmic time.",
      javaCode: `// Always binary-search on the smaller array A (m <= n)
int low = 0, high = m;
while (low <= high) {
    int cut1 = low + (high - low) / 2;
    int cut2 = (m + n + 1) / 2 - cut1;
    int l1 = cut1 == 0 ? Integer.MIN_VALUE : a[cut1 - 1];
    int l2 = cut2 == 0 ? Integer.MIN_VALUE : b[cut2 - 1];
    int r1 = cut1 == m ? Integer.MAX_VALUE : a[cut1];
    int r2 = cut2 == n ? Integer.MAX_VALUE : b[cut2];
    if (l1 <= r2 && l2 <= r1) break;
    if (l1 > r2) high = cut1 - 1; else low = cut1 + 1;
}`,
      complexity: "Time: O(log(min(m, n))) | Space: O(1).",
      commonMistake: "Not handling cut == 0 or cut == length with MIN_VALUE / MAX_VALUE sentinels."
    },
    {
      id: "adv-cyclic-prefix",
      title: "Cyclic Placement & Prefix/Suffix Products",
      subitems: ["Cyclic placement in [1..n]", "Prefix x Suffix without division", "O(1) space tricks"],
      explanation: "Place positive numbers x in [1..n] at index x - 1 via cyclic swaps (First Missing Positive), or compute left-pass prefix products and right-pass suffix products (Product Except Self).",
      javaCode: `// Product of Array Except Self in O(1) extra space
int[] ans = new int[n];
ans[0] = 1;
for (int i = 1; i < n; i++) ans[i] = ans[i - 1] * nums[i - 1];
int right = 1;
for (int i = n - 1; i >= 0; i--) {
    ans[i] *= right;
    right *= nums[i];
}`,
      complexity: "Time: O(n) | Space: O(1) extra.",
      commonMistake: "Dividing total product by nums[i] (crashes when nums contains zeros)."
    }
  ];

  const PPT_INFO = {
    title: "Arrays in Java — Visual Learning Deck",
    filename: "Arrays_Java_Learning.pptx",
    downloadUrl: "/learning-resources/arrays/Arrays_Java_Learning.pptx",
    slideCount: 20,
    theme: "DSAverse Ember & Subtle Gold Dark Deck",
    slides: [
      "01. What is an Array?",
      "02. Why Do We Use Arrays?",
      "03. Array Visualization & Contiguous Memory",
      "04. Indexing & Zero-Based Indexing",
      "05. Declaration & Initialization in Java",
      "06. Accessing & Updating Elements",
      "07. Array Traversal",
      "08. Taking User Input with Scanner",
      "09. Finding Minimum and Maximum",
      "10. Searching in an Array",
      "11. Reversing an Array In-Place",
      "12. Insertion & Deletion in Fixed-Size Arrays",
      "13. Sorting Introduction",
      "14. Pattern: Two Pointers",
      "15. Pattern: Prefix Sum",
      "16. Pattern: Sliding Window",
      "17. Common Beginner Mistakes",
      "18. Time & Space Complexity Cheat Sheet",
      "19. Arrays Practice Roadmap",
      "20. Final Array Revision Checklist"
    ]
  };

  const JAVA_EXAMPLES = [
    { id: "java-c1", code: "C1", title: "Declaration", explanation: "Declaring an array variable tells the Java compiler the element type without allocating memory yet.", snippet: `int[] numbers;\nString[] names;\ndouble[] scores;` },
    { id: "java-c2", code: "C2", title: "Creation with new", explanation: "The new keyword allocates contiguous heap memory for n elements and fills every slot with its default value.", snippet: `int[] numbers = new int[5];       // [0, 0, 0, 0, 0]\nboolean[] flags = new boolean[3]; // [false, false, false]` },
    { id: "java-c3", code: "C3", title: "Initialization", explanation: "Assign values either slot-by-slot or directly using an array literal when values are known upfront.", snippet: `int[] a = new int[3];\na[0] = 10; a[1] = 20; a[2] = 30;\n\nint[] b = {10, 20, 30};` },
    { id: "java-c4", code: "C4", title: "Access", explanation: "Read any element in O(1) time using its zero-based index from 0 to arr.length - 1.", snippet: `int[] arr = {15, 25, 35, 45};\nint first = arr[0];\nint last = arr[arr.length - 1];\nSystem.out.println(first + ", " + last);` },
    { id: "java-c5", code: "C5", title: "Update", explanation: "Overwrite an existing element at a valid index in O(1) time.", snippet: `int[] arr = {10, 20, 30};\narr[1] = 99;\narr[2] += 10;` },
    { id: "java-c6", code: "C6", title: "Traversal (Normal & Enhanced For Loop)", explanation: "Use a standard for-loop when you need the index; use an enhanced for-each loop for clean read-only scans.", snippet: `int[] arr = {4, 8, 15, 16, 23};\nfor (int i = 0; i < arr.length; i++) {\n    System.out.println("Index " + i + " -> " + arr[i]);\n}\nfor (int num : arr) {\n    System.out.print(num + " ");\n}` },
    { id: "java-c7", code: "C7", title: "User Input with Scanner", explanation: "Read the array size n first, allocate new int[n], then read n values inside a loop.", snippet: `import java.util.Scanner;\n\npublic class ArrayInputDemo {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        int[] arr = new int[n];\n        for (int i = 0; i < n; i++) arr[i] = sc.nextInt();\n        sc.close();\n    }\n}` },
    { id: "java-c8", code: "C8", title: "Printing Arrays", explanation: "Use Arrays.toString() for 1D arrays and Arrays.deepToString() for 2D arrays.", snippet: `import java.util.Arrays;\n\nint[] arr = {3, 6, 9};\nSystem.out.println(Arrays.toString(arr));` },
    { id: "java-c9", code: "C9", title: "Basic Operations (Sum, Max, Min, Search, Reverse)", explanation: "Core O(n) single-pass operations every Java beginner should be able to write from memory.", snippet: `int[] arr = {12, 5, 19, 3, 27};\nint sum = 0, min = arr[0], max = arr[0];\nfor (int x : arr) {\n    sum += x;\n    if (x < min) min = x;\n    if (x > max) max = x;\n}\nint l = 0, r = arr.length - 1;\nwhile (l < r) { int t = arr[l]; arr[l] = arr[r]; arr[r] = t; l++; r--; }` },
    { id: "java-c10", code: "C10", title: "Sorting with Arrays.sort()", explanation: "Arrays.sort() sorts in O(n log n) time. Learning manual sorts (Merge/Quick) builds partitioning and recursion intuition.", snippet: `import java.util.Arrays;\n\nint[] arr = {9, 2, 7, 1, 5};\nArrays.sort(arr);` },
    { id: "java-c11", code: "C11", title: "2D Arrays (Matrices)", explanation: "A 2D array represents a grid with rows and columns, traversed using nested loops.", snippet: `int[][] matrix = { {1, 2, 3}, {4, 5, 6} };\nfor (int r = 0; r < matrix.length; r++) {\n    for (int c = 0; c < matrix[r].length; c++) {\n        System.out.print(matrix[r][c] + " ");\n    }\n    System.out.println();\n}` },
    { id: "java-c12", code: "C12", title: "Insertion & Deletion (Fixed-Size Shift)", explanation: "Shift elements or allocate a new array because Java arrays do not dynamically resize.", snippet: `static int[] insertAt(int[] a, int pos, int val) {\n    int[] res = new int[a.length + 1];\n    for (int i = 0; i < pos; i++) res[i] = a[i];\n    res[pos] = val;\n    for (int i = pos; i < a.length; i++) res[i + 1] = a[i];\n    return res;\n}` },
    { id: "java-c13", code: "C13", title: "Basic Problem Solving (Second Largest & Rotate)", explanation: "Single-pass second largest and O(1)-space array reversal rotation.", snippet: `static void reverse(int[] a, int l, int r) {\n    while (l < r) { int t = a[l]; a[l] = a[r]; a[r] = t; l++; r--; }\n}\nstatic void rotateLeft(int[] a, int k) {\n    int n = a.length; if (n == 0) return; k %= n;\n    reverse(a, 0, k - 1); reverse(a, k, n - 1); reverse(a, 0, n - 1);\n}` },
    { id: "java-c14", code: "C14", title: "Intermediate Patterns (Sliding Window & Kadane's)", explanation: "O(n) contiguous subarray patterns without nested loops.", snippet: `int cur = nums[0], best = nums[0];\nfor (int i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n}` },
    { id: "java-c15", code: "C15", title: "Advanced Technique (Dutch National Flag / Sort Colors)", explanation: "Three-pointer 1-pass partitioning of 0s, 1s, and 2s in O(n) time and O(1) space.", snippet: `int low = 0, mid = 0, high = nums.length - 1;\nwhile (mid <= high) {\n    if (nums[mid] == 0) { int t = nums[low]; nums[low++] = nums[mid]; nums[mid++] = t; }\n    else if (nums[mid] == 1) mid++;\n    else { int t = nums[mid]; nums[mid] = nums[high]; nums[high--] = t; }\n}` }
  ];

  const PRACTICE_QUESTIONS = [
    // Basic (8)
    { id: "q-largest-element", title: "Largest Element in Array", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Traversal", url: "https://www.geeksforgeeks.org/problems/largest-element-in-array2731/1", hint: "Initialize max = arr[0] and update when arr[i] > max.", complexity: "O(n) time, O(1) space" },
    { id: "q-second-largest", title: "Second Largest Element", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Traversal", url: "https://www.geeksforgeeks.org/problems/second-largest3735/1", hint: "Track first and second in one pass; ignore duplicates equal to first.", complexity: "O(n) time, O(1) space" },
    { id: "q-min-max-array", title: "Min and Max in Array", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Traversal", url: "https://www.geeksforgeeks.org/problems/find-minimum-and-maximum-element-in-an-array4428/1", hint: "Initialize both min and max with arr[0].", complexity: "O(n) time, O(1) space" },
    { id: "q-sum-of-array", title: "Sum of Array", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Traversal", url: "https://www.geeksforgeeks.org/problems/sum-of-array2326/1", hint: "Accumulate into a long variable to avoid overflow.", complexity: "O(n) time, O(1) space" },
    { id: "q-reverse-array", title: "Reverse an Array", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Two Pointers", url: "https://www.geeksforgeeks.org/problems/reverse-an-array/0", hint: "Swap arr[left] and arr[right] while left < right.", complexity: "O(n) time, O(1) space" },
    { id: "q-linear-search", title: "Array Search (Linear Search)", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Searching", url: "https://www.geeksforgeeks.org/problems/search-an-element-in-an-array-1587115620/1", hint: "Return the first index i where arr[i] == x, else -1.", complexity: "O(n) time, O(1) space" },
    { id: "q-count-odd-even", title: "Count Odd and Even Elements", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Traversal", url: "https://www.geeksforgeeks.org/problems/count-odd-even/1", hint: "Use x % 2 == 0 to increment even, otherwise odd.", complexity: "O(n) time, O(1) space" },
    { id: "q-check-sorted", title: "Check if Array is Sorted", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Traversal", url: "https://www.geeksforgeeks.org/problems/check-if-an-array-is-sorted0701/1", hint: "Check if arr[i] < arr[i - 1] for any i from 1 to n - 1.", complexity: "O(n) time, O(1) space" },

    // Easy (14)
    { id: "q-two-sum", title: "Two Sum", difficulty: "Easy", platform: "LeetCode", pattern: "Hashing", url: "https://leetcode.com/problems/two-sum/", hint: "Store value -> index in a HashMap and look up target - nums[i].", complexity: "O(n) time, O(n) space" },
    { id: "q-remove-duplicates", title: "Remove Duplicates from Sorted Array", difficulty: "Easy", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/remove-duplicates-from-sorted-array/", hint: "Slow pointer tracks last unique slot; fast pointer scans ahead.", complexity: "O(n) time, O(1) space" },
    { id: "q-remove-element", title: "Remove Element", difficulty: "Easy", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/remove-element/", hint: "Write non-val elements sequentially using a slow write pointer.", complexity: "O(n) time, O(1) space" },
    { id: "q-move-zeroes", title: "Move Zeroes", difficulty: "Easy", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/move-zeroes/", hint: "Swap every non-zero element to the write pointer position.", complexity: "O(n) time, O(1) space" },
    { id: "q-missing-number", title: "Missing Number", difficulty: "Easy", platform: "LeetCode", pattern: "Traversal", url: "https://leetcode.com/problems/missing-number/", hint: "Compute n*(n+1)/2 minus actual sum (or XOR 0..n with all elements).", complexity: "O(n) time, O(1) space" },
    { id: "q-best-time-stock", title: "Best Time to Buy and Sell Stock", difficulty: "Easy", platform: "LeetCode", pattern: "Greedy", url: "https://leetcode.com/problems/best-time-to-buy-and-sell-stock/", hint: "Track minPrice so far and maximize price - minPrice.", complexity: "O(n) time, O(1) space" },
    { id: "q-contains-duplicate", title: "Contains Duplicate", difficulty: "Easy", platform: "LeetCode", pattern: "Hashing", url: "https://leetcode.com/problems/contains-duplicate/", hint: "Use a HashSet; if set.add(x) returns false, duplicate found.", complexity: "O(n) time, O(n) space" },
    { id: "q-majority-element", title: "Majority Element", difficulty: "Easy", platform: "LeetCode", pattern: "Greedy", url: "https://leetcode.com/problems/majority-element/", hint: "Boyer-Moore Voting: maintain candidate and count.", complexity: "O(n) time, O(1) space" },
    { id: "q-merge-sorted-array", title: "Merge Sorted Array", difficulty: "Easy", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/merge-sorted-array/", hint: "Fill nums1 from the back (m + n - 1) using three pointers.", complexity: "O(m+n) time, O(1) space" },
    { id: "q-union-sorted-arrays", title: "Union of Two Sorted Arrays", difficulty: "Easy", platform: "GeeksforGeeks", pattern: "Two Pointers", url: "https://www.geeksforgeeks.org/problems/union-of-two-sorted-arrays-1587115621/1", hint: "Merge with two pointers while skipping duplicate additions.", complexity: "O(n+m) time, O(n+m) output" },
    { id: "q-left-rotate-one", title: "Rotate Array by One", difficulty: "Easy", platform: "GeeksforGeeks", pattern: "Traversal", url: "https://www.geeksforgeeks.org/problems/cyclically-rotate-an-array-by-one2614/1", hint: "Save the last element, shift right, place saved element at index 0.", complexity: "O(n) time, O(1) space" },
    { id: "q-single-number", title: "Single Number", difficulty: "Easy", platform: "LeetCode", pattern: "Traversal", url: "https://leetcode.com/problems/single-number/", hint: "XOR all elements together; pairs cancel out (a ^ a = 0).", complexity: "O(n) time, O(1) space" },
    { id: "q-find-pivot-index", title: "Find Pivot Index", difficulty: "Easy", platform: "LeetCode", pattern: "Prefix Sum", url: "https://leetcode.com/problems/find-pivot-index/", hint: "Check if leftSum == totalSum - leftSum - nums[i].", complexity: "O(n) time, O(1) space" },
    { id: "q-max-consecutive-ones", title: "Max Consecutive Ones", difficulty: "Easy", platform: "LeetCode", pattern: "Sliding Window", url: "https://leetcode.com/problems/max-consecutive-ones/", hint: "Increment streak on 1, reset to 0 on 0, track max.", complexity: "O(n) time, O(1) space" },

    // Medium (14)
    { id: "q-maximum-subarray", title: "Maximum Subarray", difficulty: "Medium", platform: "LeetCode", pattern: "Kadane's Algorithm", url: "https://leetcode.com/problems/maximum-subarray/", hint: "Kadane's: cur = Math.max(nums[i], cur + nums[i]).", complexity: "O(n) time, O(1) space" },
    { id: "q-sort-colors", title: "Sort Colors", difficulty: "Medium", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/sort-colors/", hint: "Dutch National Flag 3-pointer partition (low, mid, high).", complexity: "O(n) time, O(1) space" },
    { id: "q-three-sum", title: "3Sum", difficulty: "Medium", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/3sum/", hint: "Sort array, fix i (skipping duplicates), run 2-pointer on i+1..n-1.", complexity: "O(n^2) time, O(1) extra" },
    { id: "q-four-sum", title: "4Sum", difficulty: "Medium", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/4sum/", hint: "Sort, fix i and j with duplicate skips, use long sum + 2 pointers.", complexity: "O(n^3) time, O(1) extra" },
    { id: "q-product-except-self", title: "Product of Array Except Self", difficulty: "Medium", platform: "LeetCode", pattern: "Prefix Sum", url: "https://leetcode.com/problems/product-of-array-except-self/", hint: "Left prefix products pass, then multiply by right suffix products.", complexity: "O(n) time, O(1) extra" },
    { id: "q-rotate-array", title: "Rotate Array", difficulty: "Medium", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/rotate-array/", hint: "k %= n; reverse all, reverse 0..k-1, reverse k..n-1.", complexity: "O(n) time, O(1) space" },
    { id: "q-next-permutation", title: "Next Permutation", difficulty: "Medium", platform: "LeetCode", pattern: "Greedy", url: "https://leetcode.com/problems/next-permutation/", hint: "Find rightmost dip i, swap with smallest larger on right, reverse suffix.", complexity: "O(n) time, O(1) space" },
    { id: "q-container-most-water", title: "Container With Most Water", difficulty: "Medium", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/container-with-most-water/", hint: "Start at both ends; always move the shorter height inward.", complexity: "O(n) time, O(1) space" },
    { id: "q-subarray-sum-k", title: "Subarray Sum Equals K", difficulty: "Medium", platform: "LeetCode", pattern: "Prefix Sum", url: "https://leetcode.com/problems/subarray-sum-equals-k/", hint: "Prefix sum + HashMap counting occurrences of (sum - k).", complexity: "O(n) time, O(n) space" },
    { id: "q-max-product-subarray", title: "Maximum Product Subarray", difficulty: "Medium", platform: "LeetCode", pattern: "Kadane's Algorithm", url: "https://leetcode.com/problems/maximum-product-subarray/", hint: "Track both maxSoFar and minSoFar; swap on negative nums[i].", complexity: "O(n) time, O(1) space" },
    { id: "q-longest-consecutive", title: "Longest Consecutive Sequence", difficulty: "Medium", platform: "LeetCode", pattern: "Hashing", url: "https://leetcode.com/problems/longest-consecutive-sequence/", hint: "Put all in HashSet; only count forward from sequence starts (!set.contains(x - 1)).", complexity: "O(n) time, O(n) space" },
    { id: "q-spiral-matrix", title: "Spiral Matrix", difficulty: "Medium", platform: "LeetCode", pattern: "Matrix", url: "https://leetcode.com/problems/spiral-matrix/", hint: "Maintain 4 shrinking boundary pointers: top, bottom, left, right.", complexity: "O(m*n) time, O(1) extra" },
    { id: "q-rotate-image", title: "Rotate Image", difficulty: "Medium", platform: "LeetCode", pattern: "Matrix", url: "https://leetcode.com/problems/rotate-image/", hint: "Transpose matrix across main diagonal, then reverse every row.", complexity: "O(n^2) time, O(1) space" },
    { id: "q-set-matrix-zeroes", title: "Set Matrix Zeroes", difficulty: "Medium", platform: "LeetCode", pattern: "Matrix", url: "https://leetcode.com/problems/set-matrix-zeroes/", hint: "Use row 0 and col 0 as in-place markers + col0 flag.", complexity: "O(m*n) time, O(1) space" },

    // Hard (5)
    { id: "q-trapping-rain-water", title: "Trapping Rain Water", difficulty: "Hard", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/trapping-rain-water/", hint: "Two pointers tracking leftMax and rightMax; process the smaller side.", complexity: "O(n) time, O(1) space" },
    { id: "q-first-missing-positive", title: "First Missing Positive", difficulty: "Hard", platform: "LeetCode", pattern: "Sorting", url: "https://leetcode.com/problems/first-missing-positive/", hint: "Cyclic placement: place each x in [1..n] at index x - 1.", complexity: "O(n) time, O(1) space" },
    { id: "q-median-two-sorted", title: "Median of Two Sorted Arrays", difficulty: "Hard", platform: "LeetCode", pattern: "Binary Search", url: "https://leetcode.com/problems/median-of-two-sorted-arrays/", hint: "Binary search the partition cut on the smaller array.", complexity: "O(log(min(m,n))) time, O(1) space" },
    { id: "q-merge-intervals", title: "Merge Intervals", difficulty: "Hard", platform: "LeetCode", pattern: "Sorting", url: "https://leetcode.com/problems/merge-intervals/", hint: "Sort by start time, merge overlapping [start, end] ranges.", complexity: "O(n log n) time, O(n) output" },
    { id: "q-count-inversions", title: "Count Inversions", difficulty: "Hard", platform: "GeeksforGeeks", pattern: "Sorting", url: "https://www.geeksforgeeks.org/problems/inversion-of-array-1587115620/1", hint: "Count pairs during the merge step of Merge Sort when left[i] > right[j].", complexity: "O(n log n) time, O(n) space" }
  ];

  const TRICKS_AND_PATTERNS = [
    { id: "pattern-reverse", title: "Reverse an Array Efficiently", whenToUse: "Reversing arrays, rotating arrays by k steps (3-reverse trick), or palindrome checks.", keyIdea: "Swap mirror indices from both ends inward without allocating a second array.", timeComplexity: "O(n) time, O(1) space", relatedProblems: ["Reverse an Array", "Rotate Array"], javaExample: `void reverse(int[] a, int l, int r) {\n    while (l < r) {\n        int tmp = a[l]; a[l] = a[r]; a[r] = tmp;\n        l++; r--;\n    }\n}`, commonMistake: "Allocating a new array of size n when O(1) in-place reversal is expected." },
    { id: "pattern-two-pointers-swap", title: "Swap Using Two Pointers (Slow / Fast)", whenToUse: "Partitioning arrays in-place (Move Zeroes, Remove Duplicates, Sort 0s/1s/2s).", keyIdea: "Slow pointer marks the write boundary; fast pointer scans ahead and swaps qualifying elements forward.", timeComplexity: "O(n) time, O(1) space", relatedProblems: ["Move Zeroes", "Remove Duplicates from Sorted Array", "Remove Element"], javaExample: `int write = 0;\nfor (int read = 0; read < nums.length; read++) {\n    if (nums[read] != 0) {\n        int t = nums[write]; nums[write] = nums[read]; nums[read] = t;\n        write++;\n    }\n}`, commonMistake: "Incrementing the slow pointer on every iteration instead of only after a valid write." },
    { id: "pattern-frequency", title: "Frequency Counting (HashMap / Fixed Array)", whenToUse: "Finding duplicates, majority candidates, anagrams, or complement pairs.", keyIdea: "Trade O(n) extra space for O(1) lookup of how many times each value has appeared.", timeComplexity: "O(n) time, O(n) space", relatedProblems: ["Two Sum", "Contains Duplicate"], javaExample: `Map<Integer, Integer> freq = new HashMap<>();\nfor (int x : nums) {\n    freq.put(x, freq.getOrDefault(x, 0) + 1);\n}`, commonMistake: "Calling freq.get(x) without checking null or using getOrDefault." },
    { id: "pattern-avoid-nested", title: "Avoid Unnecessary Nested Loops", whenToUse: "Whenever an O(n^2) double loop repeats work that a HashMap, Prefix Sum, or Two Pointers can track in one pass.", keyIdea: "Ask: 'What single piece of information from earlier elements do I actually need at index i?'", timeComplexity: "O(n) time, O(1) space", relatedProblems: ["Best Time to Buy and Sell Stock", "Two Sum"], javaExample: `int minPrice = Integer.MAX_VALUE, best = 0;\nfor (int p : prices) {\n    minPrice = Math.min(minPrice, p);\n    best = Math.max(best, p - minPrice);\n}`, commonMistake: "Jumping straight to nested loops for n = 10^5 inputs (causes Time Limit Exceeded)." },
    { id: "pattern-prefix-sum", title: "Prefix Sum", whenToUse: "Multiple range sum queries [L, R] or finding subarrays whose sum equals k.", keyIdea: "sum(L..R) = prefix[R] - prefix[L - 1]. Combine with HashMap<prefixSum, count> for O(n) subarray counting.", timeComplexity: "O(n) time, O(n) space", relatedProblems: ["Subarray Sum Equals K", "Find Pivot Index"], javaExample: `Map<Integer, Integer> seen = new HashMap<>();\nseen.put(0, 1);\nint sum = 0, count = 0;\nfor (int x : nums) {\n    sum += x;\n    count += seen.getOrDefault(sum - k, 0);\n    seen.put(sum, seen.getOrDefault(sum, 0) + 1);\n}`, commonMistake: "Forgetting seen.put(0, 1) before the loop, which misses subarrays starting at index 0." },
    { id: "pattern-sliding-window", title: "Sliding Window", whenToUse: "Contiguous subarrays of fixed size k or longest/shortest subarray satisfying a monotonic condition.", keyIdea: "Update window state incrementally when right enters and left exits, instead of resumming the window.", timeComplexity: "O(n) time, O(1) space", relatedProblems: ["Max Consecutive Ones"], javaExample: `int sum = 0, best = Integer.MIN_VALUE;\nfor (int r = 0; r < nums.length; r++) {\n    sum += nums[r];\n    if (r >= k) sum -= nums[r - k];\n    if (r >= k - 1) best = Math.max(best, sum);\n}`, commonMistake: "Applying variable sliding window directly to arrays with negative numbers when monotonicity breaks." },
    { id: "pattern-kadane", title: "Kadane's Algorithm", whenToUse: "Maximum sum of a non-empty contiguous subarray (with possible negative values).", keyIdea: "At each element, either extend the previous subarray or start fresh at nums[i]: cur = Math.max(nums[i], cur + nums[i]).", timeComplexity: "O(n) time, O(1) space", relatedProblems: ["Maximum Subarray", "Maximum Product Subarray"], javaExample: `int cur = nums[0], best = nums[0];\nfor (int i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n}`, commonMistake: "Initializing best = 0 when all elements in nums are negative." },
    { id: "pattern-sorting-first", title: "Sorting Before Solving", whenToUse: "Problems involving duplicates, intervals, closest pairs, or 3Sum where original indices aren't required.", keyIdea: "Paying O(n log n) upfront makes duplicates adjacent and enables O(n) Two Pointers.", timeComplexity: "O(n log n) time", relatedProblems: ["3Sum", "4Sum", "Merge Intervals"], javaExample: `Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));`, commonMistake: "Sorting an array when the problem asks for original indices (like Two Sum)." },
    { id: "pattern-binary-search-prereq", title: "Binary Search Prerequisites", whenToUse: "Searching in sorted arrays, rotated sorted arrays, or monotonic answer spaces.", keyIdea: "Before writing mid = low + (high - low) / 2, verify that the array/predicate is sorted or monotonic.", timeComplexity: "O(log n) time, O(1) space", relatedProblems: ["Median of Two Sorted Arrays"], javaExample: `int mid = low + (high - low) / 2;`, commonMistake: "Running Binary Search on an unsorted array or using (low + high) / 2 which can overflow." },
    { id: "pattern-inplace", title: "In-Place Operations (O(1) Extra Space)", whenToUse: "Problems requiring O(1) auxiliary space (Rotate Array, Sort Colors, First Missing Positive).", keyIdea: "Reuse the input array itself via swaps, index-marking (cyclic placement), or reverse-in-place.", timeComplexity: "O(n) time, O(1) space", relatedProblems: ["First Missing Positive", "Sort Colors", "Set Matrix Zeroes"], javaExample: `while (nums[i] > 0 && nums[i] <= n && nums[nums[i] - 1] != nums[i]) {\n    int correct = nums[i] - 1;\n    int t = nums[i]; nums[i] = nums[correct]; nums[correct] = t;\n}`, commonMistake: "Infinite loop in cyclic swap when nums[i] == nums[nums[i] - 1] (duplicates)." },
    { id: "pattern-edge-cases", title: "Systematic Edge-Case Checking", whenToUse: "Before submitting any array solution.", keyIdea: "Dry-run your code mentally on 5 boundary inputs before hitting Submit.", timeComplexity: "O(1) guard checks", relatedProblems: ["All Array Problems"], javaExample: `if (nums == null || nums.length == 0) return 0;\nif (nums.length == 1) return nums[0];`, commonMistake: "Assuming n >= 2 or positive-only values without checking constraints." }
  ];

  const EXTERNAL_RESOURCES = [
    { id: "res-gfg-guide", name: "GeeksforGeeks — Array Data Structure Guide", description: "Comprehensive reference covering array fundamentals, operations, time/space complexities, and beginner-to-hard practice problems.", relevance: "Fundamentals, Operations & Complexity", url: "https://www.geeksforgeeks.org/dsa/array-data-structure-guide/" },
    { id: "res-tuf-a2z", name: "Take U Forward — Striver's A2Z DSA Sheet", description: "Structured beginner-to-advanced Arrays progression (Easy, Medium, Hard) with optimal approaches and intuition.", relevance: "Structured Problem-Solving Progression", url: "https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2" },
    { id: "res-tuf-sde", name: "Take U Forward — Striver's SDE Sheet", description: "High-frequency interview array problems (Arrays Part I–IV) with Java/C++ solutions and complexity breakdowns.", relevance: "Interview Preparation", url: "https://takeuforward.org/interviews/strivers-sde-sheet-top-coding-interview-problems/" },
    { id: "res-leetcode-arrays", name: "LeetCode — Array Problem Collection", description: "Filterable official LeetCode problem bank tagged with Array, Two Pointers, Sliding Window, and Prefix Sum.", relevance: "Online Judge Practice", url: "https://leetcode.com/tag/array/" },
    { id: "res-oracle-java", name: "Oracle Java Tutorials — Arrays", description: "Official Java documentation explaining array declaration, creation, multidimensional arrays, and java.util.Arrays.", relevance: "Official Java Language Specification", url: "https://docs.oracle.com/javase/tutorial/java/nutsandbolts/arrays.html" }
  ];

  const EASY_QUESTION_IDS = PRACTICE_QUESTIONS.filter((q) => q.difficulty === "Basic" || q.difficulty === "Easy").map((q) => q.id);
  const ADVANCED_QUESTION_IDS = PRACTICE_QUESTIONS.filter((q) => q.difficulty === "Medium" || q.difficulty === "Hard").map((q) => q.id);

  const ROADMAP_SECTIONS = [
    { id: "sec-fundamentals", order: 1, title: "Section 1 — Fundamentals", subtitle: "Core Java array concepts from zero: memory, indexing, traversal, insertion, deletion, searching & utilities.", kind: "fundamentals", items: FUNDAMENTALS_TOPICS },
    { id: "sec-logic", order: 2, title: "Section 2 — Basic Logic Building", subtitle: "14 essential beginner logic problems with dry runs, Java implementations & common pitfalls.", kind: "logic", items: LOGIC_BUILDING_TOPICS },
    { id: "sec-easy", order: 3, title: "Section 3 — Basic & Easy Array Problems", subtitle: "22 verified GeeksforGeeks & LeetCode problems building foundational fluency.", kind: "questions", questionIds: EASY_QUESTION_IDS },
    { id: "sec-intermediate", order: 4, title: "Section 4 — Intermediate Array Patterns", subtitle: "7 core problem-solving techniques with brute-force -> optimal derivations, Java code & dry runs.", kind: "patterns", items: INTERMEDIATE_PATTERNS },
    { id: "sec-advanced", order: 5, title: "Section 5 — Advanced Arrays", subtitle: "Matrix/2D techniques, advanced binary search, cyclic tricks & 19 Medium/Hard interview problems.", kind: "advanced", techniques: ADVANCED_TECHNIQUES, questionIds: ADVANCED_QUESTION_IDS }
  ];

  const LEGACY_TRACKABLE_IDS = [
    ...NOTES_SECTIONS.map((s) => s.id),
    ...JAVA_EXAMPLES.map((s) => s.id),
    ...PRACTICE_QUESTIONS.map((q) => q.id),
    ...TRICKS_AND_PATTERNS.map((p) => p.id),
    ...FUNDAMENTALS_TOPICS.map((t) => t.id),
    ...LOGIC_BUILDING_TOPICS.map((t) => t.id),
    ...INTERMEDIATE_PATTERNS.map((t) => t.id),
    ...ADVANCED_TECHNIQUES.map((t) => t.id)
  ];

  const LEGACY_TO_ACTIVE_MAP = {};
  for (const n of NOTES_SECTIONS) LEGACY_TO_ACTIVE_MAP[n.id] = "arr-pdf-a-to-z";
  for (const j of JAVA_EXAMPLES) LEGACY_TO_ACTIVE_MAP[j.id] = "arr-pdf-a-to-z";
  for (const f of FUNDAMENTALS_TOPICS) LEGACY_TO_ACTIVE_MAP[f.id] = "arr-pdf-a-to-z";
  for (const l of LOGIC_BUILDING_TOPICS) LEGACY_TO_ACTIVE_MAP[l.id] = "arr-pdf-logical-building";

  const TRACKABLE_IDS = [
    "arr-pdf-a-to-z",
    "arr-pdf-logical-building",
    ...TRICKS_AND_PATTERNS.map((p) => p.id),
    ...EASY_QUESTION_IDS,
    ...INTERMEDIATE_PATTERNS.map((t) => t.id),
    ...ADVANCED_TECHNIQUES.map((t) => t.id),
    ...ADVANCED_QUESTION_IDS
  ];

  const DSA_ARRAYS_SHEET = {
    topicId: "arrays",
    title: "Arrays",
    subtitle: "Arrays A-to-Z PDF, Basic Logical Building Workbook, Tricks & Patterns, 41 Verified Questions & Resources",
    roadmapSections: ROADMAP_SECTIONS,
    notes: NOTES_SECTIONS,
    ppt: PPT_INFO,
    javaExamples: JAVA_EXAMPLES,
    practiceQuestions: PRACTICE_QUESTIONS,
    tricksAndPatterns: TRICKS_AND_PATTERNS,
    externalResources: EXTERNAL_RESOURCES,
    trackableIds: TRACKABLE_IDS,
    legacyTrackableIds: LEGACY_TRACKABLE_IDS,
    legacyToActiveMap: LEGACY_TO_ACTIVE_MAP
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DSA_ARRAYS_SHEET };
  }
  if (rootScope) {
    rootScope.DSA_ARRAYS_SHEET = DSA_ARRAYS_SHEET;
  }
})(typeof window !== "undefined" ? window : globalThis);
