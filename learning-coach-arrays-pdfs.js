"use strict";

const path = require("node:path");
const { DSA_ARRAYS_SHEET } = require("./learning-coach-arrays-data");
const { generateStudyGuidePdf } = require("./learning-coach-pdf-engine");

const PROGRAMIZ_JAVA_COMPILER_URL = "https://www.programiz.com/java-programming/online-compiler/";

const ARRAYS_PDF_CATALOG = Object.freeze([
  {
    id: "arr-pdf-a-to-z",
    categoryId: "arrays",
    folder: "arrays",
    filename: "arrays-a-to-z-complete-guide.pdf",
    url: "/learning-pdfs/arrays/arrays-a-to-z-complete-guide.pdf",
    title: "Arrays A to Z: Complete Learning Guide",
    subtitle: "Comprehensive Theory, Memory Model, Java Syntax, Operations, Patterns, Complexity & Mastery"
  },
  {
    id: "arr-pdf-logical-building",
    categoryId: "arrays",
    folder: "arrays",
    filename: "arrays-basic-logical-building.pdf",
    url: "/learning-pdfs/arrays/arrays-basic-logical-building.pdf",
    title: "Basic Logical Building — Arrays Workbook",
    subtitle: "14 Foundational Problems with Intuition, Step-by-Step Logic, Java Solutions, Dry Runs & Verified Test Cases"
  }
]);

const ARRAYS_PDF_BY_ID = Object.fromEntries(ARRAYS_PDF_CATALOG.map((e) => [e.id, e]));

/**
 * 14 Basic Logical Building problems sourced directly from DSA_ARRAYS_SHEET
 * (Section 2: LOGIC_BUILDING_TOPICS), each with complete problem spec,
 * compilable Java solution, dry run, complexity, edge cases, and 3 test cases.
 */
const BASIC_LOGICAL_BUILDING_PROBLEMS = [
  {
    id: "logic-largest",
    num: 1,
    title: "Find the Largest Element",
    difficulty: "Beginner",
    statement: "Given a non-empty integer array arr of size n, find and return the maximum element present in the array.",
    inputDesc: "An integer array arr of length n (1 <= n <= 10^5), where elements may be positive, zero, or negative.",
    outputDesc: "A single integer representing the largest element in arr.",
    asking: "Scan every element once and maintain the highest value seen so far.",
    intuition: "Imagine holding the tallest card you have seen while flipping through a deck one card at a time. Whenever a new card is taller, it becomes your new best.",
    steps: [
      "Initialize maxVal = arr[0] (never initialize to 0, because all elements might be negative).",
      "Loop i from 1 to n - 1.",
      "If arr[i] > maxVal, update maxVal = arr[i].",
      "After the loop ends, return maxVal."
    ],
    javaCode: `public class Solution {
    public static int findLargest(int[] arr) {
        if (arr == null || arr.length == 0) {
            throw new IllegalArgumentException("Array must not be empty");
        }
        int maxVal = arr[0];
        for (int i = 1; i < arr.length; i++) {
            if (arr[i] > maxVal) {
                maxVal = arr[i];
            }
        }
        return maxVal;
    }

    public static void main(String[] args) {
        System.out.println(findLargest(new int[]{12, 5, 28, 9, 17}));
        System.out.println(findLargest(new int[]{-5, -2, -19, -1}));
        System.out.println(findLargest(new int[]{7}));
    }
}`,
    codeExplanation: "We guard against null/empty arrays, seed maxVal with arr[0], and compare each remaining element once.",
    dryRun: {
      headers: ["i", "arr[i]", "arr[i] > maxVal?", "maxVal"],
      rows: [
        ["init", "arr[0]=12", "-", "12"],
        ["1", "5", "5 > 12 (false)", "12"],
        ["2", "28", "28 > 12 (true)", "28"],
        ["3", "9", "9 > 28 (false)", "28"],
        ["4", "17", "17 > 28 (false)", "28"]
      ]
    },
    timeComplexity: "O(n) — each element is visited once.",
    spaceComplexity: "O(1) — only a single integer variable maxVal is used.",
    edgeCases: ["All negative numbers (e.g. [-5, -2, -19, -1] -> -1)", "Single-element array ([7] -> 7)", "All duplicate elements ([4, 4, 4] -> 4)"],
    testCases: [
      { input: "[12, 5, 28, 9, 17]", expected: "28" },
      { input: "[-5, -2, -19, -1]", expected: "-1" },
      { input: "[7]", expected: "7" }
    ],
    mistakes: ["Initializing maxVal = 0 instead of arr[0] or Integer.MIN_VALUE.", "Using i <= arr.length which causes ArrayIndexOutOfBoundsException."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-smallest",
    num: 2,
    title: "Find the Smallest Element",
    difficulty: "Beginner",
    statement: "Given a non-empty integer array arr of size n, find and return the minimum element in the array.",
    inputDesc: "An integer array arr of length n (1 <= n <= 10^5).",
    outputDesc: "A single integer representing the smallest element in arr.",
    asking: "Track the lowest value encountered across a single left-to-right scan.",
    intuition: "Start by assuming the first element is the smallest; replace it whenever you encounter a strictly smaller number.",
    steps: [
      "Initialize minVal = arr[0].",
      "Iterate i from 1 to arr.length - 1.",
      "If arr[i] < minVal, update minVal = arr[i].",
      "Return minVal."
    ],
    javaCode: `public class Solution {
    public static int findSmallest(int[] arr) {
        if (arr == null || arr.length == 0) {
            throw new IllegalArgumentException("Array must not be empty");
        }
        int minVal = arr[0];
        for (int i = 1; i < arr.length; i++) {
            if (arr[i] < minVal) {
                minVal = arr[i];
            }
        }
        return minVal;
    }

    public static void main(String[] args) {
        System.out.println(findSmallest(new int[]{12, 5, 28, 9, 17}));
        System.out.println(findSmallest(new int[]{-5, -2, -19, -1}));
        System.out.println(findSmallest(new int[]{42}));
    }
}`,
    codeExplanation: "Single-pass linear scan starting at index 1 after seeding minVal with arr[0].",
    dryRun: {
      headers: ["i", "arr[i]", "arr[i] < minVal?", "minVal"],
      rows: [
        ["init", "arr[0]=12", "-", "12"],
        ["1", "5", "5 < 12 (true)", "5"],
        ["2", "28", "28 < 5 (false)", "5"],
        ["3", "9", "9 < 5 (false)", "5"],
        ["4", "17", "17 < 5 (false)", "5"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["All positive numbers when someone initializes minVal = 0 (wrong!).", "Single element.", "Negative values."],
    testCases: [
      { input: "[12, 5, 28, 9, 17]", expected: "5" },
      { input: "[-5, -2, -19, -1]", expected: "-19" },
      { input: "[42]", expected: "42" }
    ],
    mistakes: ["Initializing minVal = 0 fails whenever all elements are positive.", "Sorting the whole array takes O(n log n) instead of O(n)."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-second-extremes",
    num: 3,
    title: "Find Second Largest & Second Smallest",
    difficulty: "Easy",
    statement: "Given an integer array arr, find the second largest distinct element and the second smallest distinct element in a single pass. If no distinct second extreme exists, return -1 for that value.",
    inputDesc: "An integer array arr of length n (n >= 1).",
    outputDesc: "Two integers: secondSmallest and secondLargest (or -1 if not present).",
    asking: "Track both the best and runner-up values simultaneously while handling duplicates properly.",
    intuition: "When a new overall champion arrives, the old champion is demoted to runner-up. If a value is between the champion and runner-up (and not equal to the champion), it updates the runner-up.",
    steps: [
      "Initialize firstMax = MIN_VALUE, secondMax = MIN_VALUE (or use Long/sentinels).",
      "For each x in arr: if x > firstMax -> secondMax = firstMax; firstMax = x. Else if x < firstMax && x > secondMax -> secondMax = x.",
      "Do the symmetric logic for firstMin and secondMin.",
      "Return [-1] when no distinct runner-up was found."
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    public static int[] secondExtremes(int[] arr) {
        if (arr == null || arr.length < 2) return new int[]{-1, -1};
        long firstMin = Long.MAX_VALUE, secondMin = Long.MAX_VALUE;
        long firstMax = Long.MIN_VALUE, secondMax = Long.MIN_VALUE;

        for (int x : arr) {
            if (x < firstMin) {
                secondMin = firstMin;
                firstMin = x;
            } else if (x > firstMin && x < secondMin) {
                secondMin = x;
            }

            if (x > firstMax) {
                secondMax = firstMax;
                firstMax = x;
            } else if (x < firstMax && x > secondMax) {
                secondMax = x;
            }
        }
        int sMin = (secondMin == Long.MAX_VALUE) ? -1 : (int) secondMin;
        int sMax = (secondMax == Long.MIN_VALUE) ? -1 : (int) secondMax;
        return new int[]{sMin, sMax};
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(secondExtremes(new int[]{12, 35, 1, 10, 34, 1})));
        System.out.println(Arrays.toString(secondExtremes(new int[]{5, 5, 5})));
        System.out.println(Arrays.toString(secondExtremes(new int[]{10, 20})));
    }
}`,
    codeExplanation: "Using long sentinels (Long.MIN_VALUE / Long.MAX_VALUE) avoids collisions even if the array contains Integer.MIN_VALUE or Integer.MAX_VALUE.",
    dryRun: {
      headers: ["x", "firstMin, secondMin", "firstMax, secondMax"],
      rows: [
        ["12", "12, INF", "12, -INF"],
        ["35", "12, 35", "35, 12"],
        ["1", "1, 12", "35, 12"],
        ["10", "1, 10", "35, 12"],
        ["34", "1, 10", "35, 34"],
        ["1", "1, 10 (ignored dup)", "35, 34"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["All elements identical ([5, 5, 5] -> [-1, -1])", "Array of size < 2", "Duplicates of the maximum element"],
    testCases: [
      { input: "[12, 35, 1, 10, 34, 1]", expected: "[10, 34]" },
      { input: "[5, 5, 5]", expected: "[-1, -1]" },
      { input: "[10, 20]", expected: "[20, 10]" }
    ],
    mistakes: ["Failing to check x < firstMax before updating secondMax, causing duplicate max to become secondMax."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-sum-avg",
    num: 4,
    title: "Calculate Sum & Average",
    difficulty: "Beginner",
    statement: "Given an integer array arr of length n, compute the sum of all elements (as a 64-bit long) and the floating-point average.",
    inputDesc: "An integer array arr of size n (n >= 1).",
    outputDesc: "The total sum and average formatted cleanly.",
    asking: "Accumulate all elements without integer overflow and divide using floating-point arithmetic.",
    intuition: "Add each element into a long accumulator so large inputs don't overflow int, then cast sum to double before dividing by n.",
    steps: [
      "Initialize long sum = 0.",
      "Loop through each element x and do sum += x.",
      "Compute double avg = (double) sum / arr.length.",
      "Return/print sum and avg."
    ],
    javaCode: `public class Solution {
    public static double[] sumAndAverage(int[] arr) {
        if (arr == null || arr.length == 0) return new double[]{0, 0.0};
        long sum = 0;
        for (int x : arr) {
            sum += x;
        }
        double avg = (double) sum / arr.length;
        return new double[]{sum, avg};
    }

    public static void main(String[] args) {
        double[] r1 = sumAndAverage(new int[]{2, 4, 6, 8, 10});
        System.out.println((long) r1[0] + " " + r1[1]);
        double[] r2 = sumAndAverage(new int[]{1, 2});
        System.out.println((long) r2[0] + " " + r2[1]);
        double[] r3 = sumAndAverage(new int[]{1000000000, 1000000000, 1000000000});
        System.out.println((long) r3[0] + " " + r3[1]);
    }
}`,
    codeExplanation: "Using long for sum prevents int overflow on large arrays, and (double) sum / arr.length avoids integer truncation.",
    dryRun: {
      headers: ["x", "sum (long)", "Final avg = (double) sum / n"],
      rows: [
        ["2", "2", "-"],
        ["4", "6", "-"],
        ["6", "12", "-"],
        ["8", "20", "-"],
        ["10", "30", "30.0 / 5 = 6.0"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["Large values summing beyond Integer.MAX_VALUE (2.14e9)", "Odd sum divided by even n (e.g. 3 / 2 -> 1.5)", "Empty array guard"],
    testCases: [
      { input: "[2, 4, 6, 8, 10]", expected: "30 6.0" },
      { input: "[1, 2]", expected: "3 1.5" },
      { input: "[1000000000, 1000000000, 1000000000]", expected: "3000000000 1.0E9" }
    ],
    mistakes: ["Using int sum when elements can be up to 10^9.", "Writing sum / arr.length without casting to double (gives 1 instead of 1.5)."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-counts",
    num: 5,
    title: "Count Even/Odd, Positive/Negative & Zeros",
    difficulty: "Beginner",
    statement: "Given an integer array arr, count how many elements are even, odd, positive, negative, and zero.",
    inputDesc: "An integer array arr of size n.",
    outputDesc: "Five counts: [even, odd, positive, negative, zero].",
    asking: "Classify each element independently along two dimensions: parity (even/odd) and sign (positive/negative/zero).",
    intuition: "Parity and sign are independent properties (0 is even and zero; -3 is odd and negative). Use two separate checks inside one loop.",
    steps: [
      "Initialize even=0, odd=0, pos=0, neg=0, zero=0.",
      "For each x in arr: if x % 2 == 0 -> even++ else odd++.",
      "If x > 0 -> pos++; else if x < 0 -> neg++; else zero++.",
      "Return the five counts."
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    public static int[] countCategories(int[] arr) {
        int even = 0, odd = 0, pos = 0, neg = 0, zero = 0;
        for (int x : arr) {
            if (x % 2 == 0) even++;
            else odd++;

            if (x > 0) pos++;
            else if (x < 0) neg++;
            else zero++;
        }
        return new int[]{even, odd, pos, neg, zero};
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(countCategories(new int[]{-3, 0, 4, 7, -2})));
        System.out.println(Arrays.toString(countCategories(new int[]{0, 0})));
        System.out.println(Arrays.toString(countCategories(new int[]{1, 3, 5})));
    }
}`,
    codeExplanation: "Note that in Java, (-3) % 2 == -1 != 0, so checking x % 2 == 0 works cleanly for both positive and negative numbers!",
    dryRun: {
      headers: ["x", "Parity", "Sign", "[even, odd, pos, neg, zero]"],
      rows: [
        ["-3", "odd", "neg", "[0, 1, 0, 1, 0]"],
        ["0", "even", "zero", "[1, 1, 0, 1, 1]"],
        ["4", "even", "pos", "[2, 1, 1, 1, 1]"],
        ["7", "odd", "pos", "[2, 2, 2, 1, 1]"],
        ["-2", "even", "neg", "[3, 2, 2, 2, 1]"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["Negative odd numbers (-3 % 2 is -1, NOT 1!)", "Zero is counted as even AND zero"],
    testCases: [
      { input: "[-3, 0, 4, 7, -2]", expected: "[3, 2, 2, 2, 1]" },
      { input: "[0, 0]", expected: "[2, 0, 0, 0, 2]" },
      { input: "[1, 3, 5]", expected: "[0, 3, 3, 0, 0]" }
    ],
    mistakes: ["Writing x % 2 == 1 to check odd — this fails for negative odd numbers like -3 because -3 % 2 == -1."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-search-freq",
    num: 6,
    title: "Search Element & Find Element Frequency",
    difficulty: "Beginner",
    statement: "Given an integer array arr and a target key, return the first index of key (-1 if absent) and the total number of times key appears in arr.",
    inputDesc: "An integer array arr and integer key.",
    outputDesc: "Two integers: firstIndex and frequency.",
    asking: "Combine linear search for first occurrence with a frequency counter in a single pass.",
    intuition: "Walk the array once; the very first time you match key, record its index (if still -1), and increment count on every match.",
    steps: [
      "Initialize firstIdx = -1, count = 0.",
      "Loop i from 0 to arr.length - 1.",
      "If arr[i] == key: if (firstIdx == -1) firstIdx = i; count++;",
      "Return [firstIdx, count]."
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    public static int[] searchAndCount(int[] arr, int key) {
        int firstIdx = -1, count = 0;
        for (int i = 0; i < arr.length; i++) {
            if (arr[i] == key) {
                if (firstIdx == -1) firstIdx = i;
                count++;
            }
        }
        return new int[]{firstIdx, count};
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(searchAndCount(new int[]{4, 2, 7, 2, 9, 2}, 2)));
        System.out.println(Arrays.toString(searchAndCount(new int[]{1, 3, 5}, 8)));
        System.out.println(Arrays.toString(searchAndCount(new int[]{5}, 5)));
    }
}`,
    codeExplanation: "Single linear scan records the earliest index when firstIdx is still -1 and increments count for all matches.",
    dryRun: {
      headers: ["i", "arr[i]", "Match key=2?", "firstIdx", "count"],
      rows: [
        ["0", "4", "no", "-1", "0"],
        ["1", "2", "yes (first!)", "1", "1"],
        ["2", "7", "no", "1", "1"],
        ["3", "2", "yes", "1", "2"],
        ["4", "9", "no", "1", "2"],
        ["5", "2", "yes", "1", "3"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["Target not present -> [-1, 0]", "Target at index 0", "Empty array -> [-1, 0]"],
    testCases: [
      { input: "arr=[4, 2, 7, 2, 9, 2], key=2", expected: "[1, 3]" },
      { input: "arr=[1, 3, 5], key=8", expected: "[-1, 0]" },
      { input: "arr=[5], key=5", expected: "[0, 1]" }
    ],
    mistakes: ["Overwriting firstIdx on every match (which returns the last index instead of the first)."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-max-freq",
    num: 7,
    title: "Find Maximum Frequency Element",
    difficulty: "Easy",
    statement: "Given a non-empty integer array arr, find the element with the highest frequency. If there is a tie, return the smaller value.",
    inputDesc: "An integer array arr of length n (1 <= n <= 10^5).",
    outputDesc: "The most frequent integer (smallest on tie).",
    asking: "Count occurrences of each distinct value using a HashMap, then pick the key with the largest count.",
    intuition: "Sorting or nested loops take O(n log n) or O(n^2). A HashMap counts every value in O(n) average time.",
    steps: [
      "Create HashMap<Integer, Integer> freq = new HashMap<>().",
      "For each x in arr: freq.put(x, freq.getOrDefault(x, 0) + 1).",
      "Iterate over map entries tracking bestVal and bestCount (breaking ties by smaller key).",
      "Return bestVal."
    ],
    javaCode: `import java.util.HashMap;
import java.util.Map;

public class Solution {
    public static int maxFrequencyElement(int[] arr) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : arr) {
            freq.put(x, freq.getOrDefault(x, 0) + 1);
        }
        int bestVal = arr[0], bestCount = 0;
        for (Map.Entry<Integer, Integer> e : freq.entrySet()) {
            int val = e.getKey(), cnt = e.getValue();
            if (cnt > bestCount || (cnt == bestCount && val < bestVal)) {
                bestCount = cnt;
                bestVal = val;
            }
        }
        return bestVal;
    }

    public static void main(String[] args) {
        System.out.println(maxFrequencyElement(new int[]{1, 3, 2, 1, 4, 1}));
        System.out.println(maxFrequencyElement(new int[]{5, 2, 5, 2}));
        System.out.println(maxFrequencyElement(new int[]{9}));
    }
}`,
    codeExplanation: "HashMap aggregates counts in O(n) average time, and the tie-breaker ensures deterministic output.",
    dryRun: {
      headers: ["Element", "Frequency Map State", "Best (val, count)"],
      rows: [
        ["1, 3, 2, 1, 4, 1", "{1:3, 2:1, 3:1, 4:1}", "(1, 3)"],
        ["5, 2, 5, 2 (tie)", "{2:2, 5:2}", "2 (smaller key wins tie)"]
      ]
    },
    timeComplexity: "O(n) average",
    spaceComplexity: "O(n) for the HashMap",
    edgeCases: ["Tie between two elements", "Negative numbers (why HashMap beats fixed int[] array)", "Single-element array"],
    testCases: [
      { input: "[1, 3, 2, 1, 4, 1]", expected: "1" },
      { input: "[5, 2, 5, 2]", expected: "2" },
      { input: "[9]", expected: "9" }
    ],
    mistakes: ["Using a fixed int[100] frequency array when negative or large numbers may appear."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-check-sorted",
    num: 8,
    title: "Check if Array is Sorted",
    difficulty: "Beginner",
    statement: "Given an integer array arr, return true if it is sorted in non-decreasing (ascending) order, and false otherwise.",
    inputDesc: "An integer array arr of length n (n >= 0).",
    outputDesc: "boolean (true or false).",
    asking: "Verify that no adjacent pair violates arr[i] <= arr[i + 1].",
    intuition: "An array is sorted if and only if every neighbor pair is in order. One counterexample immediately proves it false.",
    steps: [
      "Loop i from 0 to arr.length - 2 (or i from 1 to arr.length - 1).",
      "If arr[i] > arr[i + 1], return false immediately.",
      "If the loop finishes without violations, return true."
    ],
    javaCode: `public class Solution {
    public static boolean isSorted(int[] arr) {
        if (arr == null || arr.length <= 1) return true;
        for (int i = 1; i < arr.length; i++) {
            if (arr[i] < arr[i - 1]) {
                return false;
            }
        }
        return true;
    }

    public static void main(String[] args) {
        System.out.println(isSorted(new int[]{1, 2, 2, 5, 9}));
        System.out.println(isSorted(new int[]{1, 4, 3, 5}));
        System.out.println(isSorted(new int[]{7}));
    }
}`,
    codeExplanation: "Comparing arr[i] < arr[i - 1] starting from i = 1 avoids i + 1 out-of-bounds bugs and allows equal adjacent elements.",
    dryRun: {
      headers: ["i", "arr[i-1], arr[i]", "arr[i] < arr[i-1]?", "Result"],
      rows: [
        ["1", "1, 4", "false", "continue"],
        ["2", "4, 3", "true", "return false"]
      ]
    },
    timeComplexity: "O(n) worst-case, O(1) best-case on early mismatch",
    spaceComplexity: "O(1)",
    edgeCases: ["Empty or single-element array -> true", "Equal adjacent elements ([1, 2, 2] -> true)"],
    testCases: [
      { input: "[1, 2, 2, 5, 9]", expected: "true" },
      { input: "[1, 4, 3, 5]", expected: "false" },
      { input: "[7]", expected: "true" }
    ],
    mistakes: ["Using arr[i] <= arr[i - 1] which wrongly rejects duplicate equal values."],
    practiceUrl: "https://www.geeksforgeeks.org/problems/check-if-an-array-is-sorted0701/1"
  },
  {
    id: "logic-reverse",
    num: 9,
    title: "Reverse an Array (Two Pointers)",
    difficulty: "Beginner",
    statement: "Given an integer array arr, reverse its elements in-place without allocating a second array.",
    inputDesc: "An integer array arr of size n.",
    outputDesc: "The mutated array arr in reversed order.",
    asking: "Swap symmetric elements from both ends moving inward until the pointers meet.",
    intuition: "Two pointers left = 0 and right = n - 1 swap their values and step inward; when left >= right, every pair has been swapped once.",
    steps: [
      "Set left = 0, right = arr.length - 1.",
      "While left < right: swap arr[left] and arr[right] using a temp variable, then left++, right--."
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    public static void reverse(int[] arr) {
        if (arr == null) return;
        int left = 0, right = arr.length - 1;
        while (left < right) {
            int temp = arr[left];
            arr[left] = arr[right];
            arr[right] = temp;
            left++;
            right--;
        }
    }

    public static void main(String[] args) {
        int[] a1 = {1, 2, 3, 4, 5};
        reverse(a1);
        System.out.println(Arrays.toString(a1));

        int[] a2 = {10, 20};
        reverse(a2);
        System.out.println(Arrays.toString(a2));

        int[] a3 = {7};
        reverse(a3);
        System.out.println(Arrays.toString(a3));
    }
}`,
    codeExplanation: "In-place two-pointer swap touches each element once and uses O(1) extra space.",
    dryRun: {
      headers: ["Step", "left, right", "Swap", "Array State"],
      rows: [
        ["1", "0, 4", "1 <-> 5", "[5, 2, 3, 4, 1]"],
        ["2", "1, 3", "2 <-> 4", "[5, 4, 3, 2, 1]"],
        ["3", "2, 2", "left < right false", "Done"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["Even vs odd length", "Single element", "Empty array"],
    testCases: [
      { input: "[1, 2, 3, 4, 5]", expected: "[5, 4, 3, 2, 1]" },
      { input: "[10, 20]", expected: "[20, 10]" },
      { input: "[7]", expected: "[7]" }
    ],
    mistakes: ["Looping all the way from 0 to n - 1 swaps every pair twice, restoring the original array!"],
    practiceUrl: "https://www.geeksforgeeks.org/problems/reverse-an-array/1"
  },
  {
    id: "logic-swap-copy",
    num: 10,
    title: "Swap Elements & Copy Array",
    difficulty: "Beginner",
    statement: "Implement safe index swapping between two positions i and j in an array, and create an independent deep copy of an int[] array.",
    inputDesc: "An integer array arr and indices i, j.",
    outputDesc: "Modified array after swap, and a separate copied array that does not alias arr.",
    asking: "Demonstrate temporary-variable swap and true array copying vs reference aliasing.",
    intuition: "Writing int[] b = a only copies the reference (mutating b mutates a!). A real copy allocates a new array and copies elements.",
    steps: [
      "Validate 0 <= i, j < arr.length before swapping.",
      "Swap using int tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;.",
      "Allocate int[] copy = new int[arr.length] and copy each element (or use Arrays.copyOf)."
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    public static void swap(int[] arr, int i, int j) {
        if (arr == null || i < 0 || j < 0 || i >= arr.length || j >= arr.length) return;
        int tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }

    public static int[] copyArray(int[] arr) {
        int[] copy = new int[arr.length];
        for (int i = 0; i < arr.length; i++) {
            copy[i] = arr[i];
        }
        return copy;
    }

    public static void main(String[] args) {
        int[] orig = {10, 20, 30};
        int[] dup = copyArray(orig);
        swap(dup, 0, 2);
        System.out.println("orig=" + Arrays.toString(orig) + ", dup=" + Arrays.toString(dup));
        swap(orig, 1, 1);
        System.out.println(Arrays.toString(orig));
        System.out.println(Arrays.toString(copyArray(new int[]{})));
    }
}`,
    codeExplanation: "copyArray creates a separate heap array so swapping dup[0] and dup[2] leaves orig untouched.",
    dryRun: {
      headers: ["Action", "orig", "dup"],
      rows: [
        ["copyArray(orig)", "[10, 20, 30]", "[10, 20, 30] (separate)"],
        ["swap(dup, 0, 2)", "[10, 20, 30]", "[30, 20, 10]"]
      ]
    },
    timeComplexity: "swap: O(1), copyArray: O(n)",
    spaceComplexity: "swap: O(1), copyArray: O(n)",
    edgeCases: ["i == j (self-swap)", "Out-of-bounds index guard"],
    testCases: [
      { input: "orig=[10, 20, 30], copy & swap(0,2)", expected: "orig=[10, 20, 30], dup=[30, 20, 10]" },
      { input: "swap(orig, 1, 1)", expected: "[10, 20, 30]" },
      { input: "copyArray([])", expected: "[]" }
    ],
    mistakes: ["Using int[] dup = orig; which creates an alias instead of a copy."],
    practiceUrl: PROGRAMIZ_JAVA_COMPILER_URL
  },
  {
    id: "logic-duplicates",
    num: 11,
    title: "Find & Remove Duplicates (Sorted Array)",
    difficulty: "Easy",
    statement: "Given a sorted integer array nums, remove duplicates in-place such that each unique element appears only once and return the count k of unique elements.",
    inputDesc: "A non-decreasing integer array nums of length n.",
    outputDesc: "Integer k (number of unique elements); the first k positions of nums hold the unique values.",
    asking: "Use a slow write pointer and fast read pointer to compact unique values to the front.",
    intuition: "Since the array is sorted, all duplicates are adjacent. Keep a write index slow for the last unique element and advance fast whenever nums[fast] != nums[slow].",
    steps: [
      "If nums.length == 0 return 0.",
      "Set slow = 0.",
      "Loop fast from 1 to nums.length - 1: if nums[fast] != nums[slow], increment slow and set nums[slow] = nums[fast].",
      "Return slow + 1."
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    public static int removeDuplicates(int[] nums) {
        if (nums == null || nums.length == 0) return 0;
        int slow = 0;
        for (int fast = 1; fast < nums.length; fast++) {
            if (nums[fast] != nums[slow]) {
                slow++;
                nums[slow] = nums[fast];
            }
        }
        return slow + 1;
    }

    public static void main(String[] args) {
        int[] a1 = {1, 1, 2};
        int k1 = removeDuplicates(a1);
        System.out.println(k1 + " " + Arrays.toString(Arrays.copyOf(a1, k1)));

        int[] a2 = {0, 0, 1, 1, 1, 2, 2, 3, 3, 4};
        int k2 = removeDuplicates(a2);
        System.out.println(k2 + " " + Arrays.toString(Arrays.copyOf(a2, k2)));

        int[] a3 = {5};
        int k3 = removeDuplicates(a3);
        System.out.println(k3 + " " + Arrays.toString(Arrays.copyOf(a3, k3)));
    }
}`,
    codeExplanation: "Slow-fast pointer overwrites duplicates in-place in O(n) time and O(1) space.",
    dryRun: {
      headers: ["fast", "nums[fast] vs nums[slow]", "Action", "slow"],
      rows: [
        ["1", "1 vs 1", "equal -> skip", "0"],
        ["2", "2 vs 1", "diff -> slow=1, nums[1]=2", "1"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["All elements identical -> k = 1", "No duplicates -> k = n", "Empty array -> 0"],
    testCases: [
      { input: "[1, 1, 2]", expected: "2 [1, 2]" },
      { input: "[0, 0, 1, 1, 1, 2, 2, 3, 3, 4]", expected: "5 [0, 1, 2, 3, 4]" },
      { input: "[5]", expected: "1 [5]" }
    ],
    mistakes: ["Returning slow instead of slow + 1.", "Using a HashSet when O(1) in-place space is required."],
    practiceUrl: "https://leetcode.com/problems/remove-duplicates-from-sorted-array/"
  },
  {
    id: "logic-missing",
    num: 12,
    title: "Find Missing Element (0..n)",
    difficulty: "Easy",
    statement: "Given an array nums containing n distinct numbers in the range [0, n], return the only number in the range that is missing from the array.",
    inputDesc: "An integer array nums of length n with distinct values from 0..n.",
    outputDesc: "The single missing integer.",
    asking: "Use XOR cancellation (or Gauss sum formula) to find the missing number in O(n) time and O(1) space.",
    intuition: "XORing a number with itself gives 0. If we XOR all indices 0..n together with all array values, every present number cancels out, leaving only the missing one!",
    steps: [
      "Initialize xor = nums.length.",
      "Loop i from 0 to nums.length - 1: xor ^= i ^ nums[i].",
      "Return xor."
    ],
    javaCode: `public class Solution {
    public static int missingNumber(int[] nums) {
        int xor = nums.length;
        for (int i = 0; i < nums.length; i++) {
            xor ^= i ^ nums[i];
        }
        return xor;
    }

    public static void main(String[] args) {
        System.out.println(missingNumber(new int[]{3, 0, 1}));
        System.out.println(missingNumber(new int[]{0, 1}));
        System.out.println(missingNumber(new int[]{9, 6, 4, 2, 3, 5, 7, 0, 1}));
    }
}`,
    codeExplanation: "XOR avoids any integer overflow risk that n * (n + 1) / 2 could have for huge n.",
    dryRun: {
      headers: ["i", "xor before", "i ^ nums[i]", "xor after"],
      rows: [
        ["init", "3", "-", "3"],
        ["0", "3", "0 ^ 3 = 3", "0"],
        ["1", "0", "1 ^ 0 = 1", "1"],
        ["2", "1", "2 ^ 1 = 3", "2 (missing!)"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["Missing number is n (e.g. [0, 1] -> 2)", "Missing number is 0 (e.g. [1, 2] -> 0)"],
    testCases: [
      { input: "[3, 0, 1]", expected: "2" },
      { input: "[0, 1]", expected: "2" },
      { input: "[9, 6, 4, 2, 3, 5, 7, 0, 1]", expected: "8" }
    ],
    mistakes: ["Computing n * (n + 1) / 2 in int without long when n > 65535."],
    practiceUrl: "https://leetcode.com/problems/missing-number/"
  },
  {
    id: "logic-rotate",
    num: 13,
    title: "Rotate Array by K Positions (Right Rotation)",
    difficulty: "Medium",
    statement: "Given an integer array nums, rotate the array to the right by k steps in-place.",
    inputDesc: "An integer array nums of size n and non-negative integer k.",
    outputDesc: "nums rotated right by k positions.",
    asking: "Use the 3-reversal algorithm to rotate in O(n) time and O(1) space.",
    intuition: "Reversing the whole array puts the last k elements at the front (in reversed order); reversing [0..k-1] and [k..n-1] restores their internal order!",
    steps: [
      "If n <= 1 return. Normalize k = k % n. If k == 0 return.",
      "Reverse [0, n - 1].",
      "Reverse [0, k - 1].",
      "Reverse [k, n - 1]."
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    private static void reverse(int[] nums, int l, int r) {
        while (l < r) {
            int t = nums[l];
            nums[l] = nums[r];
            nums[r] = t;
            l++;
            r--;
        }
    }

    public static void rotateRight(int[] nums, int k) {
        if (nums == null || nums.length <= 1) return;
        int n = nums.length;
        k = ((k % n) + n) % n;
        if (k == 0) return;
        reverse(nums, 0, n - 1);
        reverse(nums, 0, k - 1);
        reverse(nums, k, n - 1);
    }

    public static void main(String[] args) {
        int[] a1 = {1, 2, 3, 4, 5, 6, 7};
        rotateRight(a1, 3);
        System.out.println(Arrays.toString(a1));

        int[] a2 = {-1, -100, 3, 99};
        rotateRight(a2, 2);
        System.out.println(Arrays.toString(a2));

        int[] a3 = {1, 2};
        rotateRight(a3, 5);
        System.out.println(Arrays.toString(a3));
    }
}`,
    codeExplanation: "Normalizing k = ((k % n) + n) % n handles both k > n and negative k safely.",
    dryRun: {
      headers: ["Phase", "Range Reversed", "Array ([1,2,3,4,5,6,7], k=3)"],
      rows: [
        ["1", "[0..6]", "[7, 6, 5, 4, 3, 2, 1]"],
        ["2", "[0..2]", "[5, 6, 7, 4, 3, 2, 1]"],
        ["3", "[3..6]", "[5, 6, 7, 1, 2, 3, 4]"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["k >= n (must take k % n)", "k == 0", "n == 1"],
    testCases: [
      { input: "nums=[1,2,3,4,5,6,7], k=3", expected: "[5, 6, 7, 1, 2, 3, 4]" },
      { input: "nums=[-1,-100,3,99], k=2", expected: "[3, 99, -1, -100]" },
      { input: "nums=[1,2], k=5", expected: "[2, 1]" }
    ],
    mistakes: ["Forgetting k = k % n, which causes ArrayIndexOutOfBoundsException in reverse(nums, 0, k - 1)."],
    practiceUrl: "https://leetcode.com/problems/rotate-array/"
  },
  {
    id: "logic-move-zeros",
    num: 14,
    title: "Move Zeros to the End",
    difficulty: "Easy",
    statement: "Given an integer array nums, move all 0s to the end of it while maintaining the relative order of the non-zero elements in-place.",
    inputDesc: "An integer array nums of size n.",
    outputDesc: "nums modified in-place with all non-zero elements in original relative order followed by all zeroes.",
    asking: "Compact non-zero elements to the front using a write pointer and swap them with zeroes.",
    intuition: "Every time the read pointer finds a non-zero value, swap it into the next write slot and advance write.",
    steps: [
      "Initialize write = 0.",
      "Loop read from 0 to nums.length - 1.",
      "If nums[read] != 0: if (read != write) swap(nums[write], nums[read]); write++;"
    ],
    javaCode: `import java.util.Arrays;

public class Solution {
    public static void moveZeroes(int[] nums) {
        if (nums == null) return;
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            if (nums[read] != 0) {
                if (read != write) {
                    int tmp = nums[write];
                    nums[write] = nums[read];
                    nums[read] = tmp;
                }
                write++;
            }
        }
    }

    public static void main(String[] args) {
        int[] a1 = {0, 1, 0, 3, 12};
        moveZeroes(a1);
        System.out.println(Arrays.toString(a1));

        int[] a2 = {0};
        moveZeroes(a2);
        System.out.println(Arrays.toString(a2));

        int[] a3 = {4, 2, 9};
        moveZeroes(a3);
        System.out.println(Arrays.toString(a3));
    }
}`,
    codeExplanation: "Swapping only when read != write avoids redundant self-swaps when leading elements are already non-zero.",
    dryRun: {
      headers: ["read", "nums[read]", "Action", "Array State", "write"],
      rows: [
        ["0", "0", "skip", "[0, 1, 0, 3, 12]", "0"],
        ["1", "1", "swap(0,1)", "[1, 0, 0, 3, 12]", "1"],
        ["2", "0", "skip", "[1, 0, 0, 3, 12]", "1"],
        ["3", "3", "swap(1,3)", "[1, 3, 0, 0, 12]", "2"],
        ["4", "12", "swap(2,4)", "[1, 3, 12, 0, 0]", "3"]
      ]
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    edgeCases: ["Single [0]", "No zeroes at all", "All zeroes"],
    testCases: [
      { input: "[0, 1, 0, 3, 12]", expected: "[1, 3, 12, 0, 0]" },
      { input: "[0]", expected: "[0]" },
      { input: "[4, 2, 9]", expected: "[4, 2, 9]" }
    ],
    mistakes: ["Using two-end swap (left/right), which breaks the relative order of non-zero elements!"],
    practiceUrl: "https://leetcode.com/problems/move-zeroes/"
  }
];

function buildArraysAToZSpec() {
  const sheet = DSA_ARRAYS_SHEET;
  const noteMap = new Map((sheet.notes || []).map((n) => [n.id, n]));
  const exMap = new Map((sheet.javaExamples || []).map((e) => [e.id, e]));
  const patternsSection = (sheet.roadmapSections || []).find((s) => s.id === "sec-intermediate")?.items || [];

  const sections = [];

  // A. Array Fundamentals
  const n1 = noteMap.get("note-a1");
  const n2 = noteMap.get("note-a2");
  sections.push({
    title: "A. Array Fundamentals",
    blocks: [
      {
        type: "paragraph",
        text: "An array is a fixed-size, ordered collection of elements of the same data type stored in contiguous memory locations. Instead of declaring score1, score2, ..., score100 as 100 separate variables, an array groups all 100 values under one name and accesses any slot in O(1) constant time using an integer index."
      },
      {
        type: "code",
        title: "Contiguous Memory & 0-Based Indexing Diagram",
        code:
          "int[] arr = {10, 20, 30, 40, 50};\n" +
          "Index:   [  0  |  1  |  2  |  3  |  4  ]   (Valid: 0 .. arr.length - 1)\n" +
          "Value:   [ 10  | 20  | 30  | 40  | 50  ]\n" +
          "Address:  1000  1004  1008  1012  1016     (address(i) = base + i * 4 bytes)"
      },
      {
        type: "bullets",
        items: [
          "0-Based Indexing: The first element is at index 0; the last valid index is always arr.length - 1.",
          "O(1) Random Access: Because every element has identical byte size, the JVM computes element address directly via base + i * size without scanning.",
          "Java Reference Semantics: In Java, an array variable holds a reference (memory address) to the heap array object. Assigning int[] b = a makes both point to the same array.",
          "Advantages: O(1) access, CPU cache locality, simple syntax. Limitations: fixed capacity once created; middle insertion/deletion costs O(N) shifts."
        ]
      },
      ...(n1?.blocks || []).flatMap((b) => [
        b.heading ? { type: "subheading", text: b.heading } : null,
        ...(b.paragraphs || []).map((p) => ({ type: "paragraph", text: p })),
        b.bullets ? { type: "bullets", items: b.bullets } : null
      ].filter(Boolean)),
      ...(n2?.blocks || []).flatMap((b) => [
        b.heading ? { type: "subheading", text: b.heading } : null,
        ...(b.paragraphs || []).map((p) => ({ type: "paragraph", text: p })),
        b.bullets ? { type: "bullets", items: b.bullets } : null
      ].filter(Boolean))
    ]
  });

  // B. Array Types
  sections.push({
    title: "B. Array Types in Java",
    blocks: [
      {
        type: "paragraph",
        text: "Java supports 1D arrays, 2D rectangular matrices, multidimensional arrays, jagged arrays (rows of varying lengths), and arrays of objects."
      },
      {
        type: "table",
        colRatios: [0.22, 0.34, 0.44],
        headers: ["Array Type", "Java Syntax", "When Used"],
        rows: [
          ["1D Array", "int[] a = new int[5];", "Lists, frequencies, prefix sums, DP 1D"],
          ["2D Matrix", "int[][] g = new int[R][C];", "Grids, DP tables, adjacency matrices"],
          ["Jagged Array", "int[][] j = new int[3][];", "Triangular tables, adjacency lists"],
          ["Array of Objects", "Student[] s = new Student[n];", "Custom records, intervals, pairs"]
        ]
      },
      {
        type: "code",
        title: "Java - 1D, 2D, Jagged & Object Arrays",
        code:
          "// 1D Array\nint[] nums = {10, 20, 30};\n\n" +
          "// 2D Rectangular Matrix (2 rows, 3 cols)\nint[][] grid = {{1, 2, 3}, {4, 5, 6}};\n\n" +
          "// Jagged Array (variable row lengths)\nint[][] jagged = new int[2][];\njagged[0] = new int[]{1, 2};\njagged[1] = new int[]{3, 4, 5};\n\n" +
          "// Array of Objects (note: elements start as null until instantiated)\nString[] names = new String[2];\nnames[0] = \"DSAverse\";"
      }
    ]
  });

  // C. Java Array Syntax — COMPLETE
  const syntaxIds = ["java-c1", "java-c2", "java-c3", "java-c4", "java-c5", "java-c6", "java-c7", "java-c8", "java-c9", "java-c10", "java-c11", "java-c12", "java-c13", "java-c14", "java-c15"];
  const syntaxBlocks = [
    {
      type: "paragraph",
      text: "Master every Java array syntax construct needed for DSA coding interviews: declaration, new allocation, defaults, traversal, method passing, java.util.Arrays helpers, and 2D loops."
    },
    {
      type: "table",
      colRatios: [0.24, 0.32, 0.44],
      headers: ["Data Type", "Default Value (new T[n])", "Example"],
      rows: [
        ["int / long", "0 / 0L", "new int[3] -> [0, 0, 0]"],
        ["double / float", "0.0 / 0.0f", "new double[2] -> [0.0, 0.0]"],
        ["boolean", "false", "new boolean[2] -> [false, false]"],
        ["char", "'\\u0000' (0)", "new char[2]"],
        ["Object / String", "null", "new String[2] -> [null, null]"]
      ]
    },
    {
      type: "code",
      title: "Java - Complete Arrays Utility & Method Reference",
      code:
        "import java.util.Arrays;\n\n" +
        "// 1. Passing & Returning Arrays (mutates caller's array!)\n" +
        "static void incrementFirst(int[] a) { if (a.length > 0) a[0]++; }\n" +
        "static int[] buildPair(int x, int y) { return new int[]{x, y}; }\n\n" +
        "// 2. Essential java.util.Arrays methods\n" +
        "int[] arr = {5, 1, 4, 2};\n" +
        "int[] copy = Arrays.copyOf(arr, arr.length);   // Independent copy\n" +
        "boolean same = Arrays.equals(arr, copy);       // true (content check)\n" +
        "Arrays.sort(arr);                              // [1, 2, 4, 5] in O(N log N)\n" +
        "int idx = Arrays.binarySearch(arr, 4);         // 2 (requires sorted array)\n" +
        "System.out.println(Arrays.toString(arr));      // \"[1, 2, 4, 5]\""
    }
  ];
  for (const eid of syntaxIds) {
    const ex = exMap.get(eid);
    if (!ex) continue;
    syntaxBlocks.push({ type: "subheading", text: ex.title });
    if (ex.explanation) syntaxBlocks.push({ type: "paragraph", text: ex.explanation });
    if (ex.snippet) syntaxBlocks.push({ type: "code", title: `Java - ${ex.title}`, code: ex.snippet });
  }
  sections.push({ title: "C. Java Array Syntax — Complete Reference", blocks: syntaxBlocks });

  // D. Array Operations
  sections.push({
    title: "D. Core Array Operations & Logic",
    blocks: [
      {
        type: "paragraph",
        text: "Understanding how core operations behave under the hood explains why some tasks are O(1) while others require O(N) shifts or extra memory."
      },
      {
        type: "table",
        colRatios: [0.22, 0.46, 0.32],
        headers: ["Operation", "How the Logic Works", "Complexity"],
        rows: [
          ["Traversal", "Visit indices 0..n-1 (or n-1..0) sequentially.", "O(N) time, O(1) space"],
          ["Insertion at k", "Shift elements [k..n-1] right by 1, then write arr[k] = val.", "O(N) time"],
          ["Deletion at k", "Shift elements [k+1..n-1] left by 1 to close the gap.", "O(N) time"],
          ["In-Place Reverse", "Swap arr[left] and arr[right] moving inward until left >= right.", "O(N) time, O(1) space"],
          ["Rotate by K", "3-reversal: reverse [0..n-1], [0..k-1], [k..n-1].", "O(N) time, O(1) space"],
          ["Merge 2 Sorted", "Two read pointers i, j pick smaller element into output.", "O(N+M) time"],
          ["Frequency Count", "Use int[K] for small range or HashMap<Integer, Integer>.", "O(N) time"],
          ["Prefix Sum", "pref[i] = pref[i-1] + arr[i]; range(l,r) = pref[r] - pref[l-1].", "O(N) build, O(1) query"]
        ]
      }
    ]
  });

  // E. Array Problem-Solving Patterns
  const patternBlocks = [
    {
      type: "paragraph",
      text: "Recognizing the right pattern turns a 30-minute brute-force struggle into a 5-minute optimal solution. Study when to use each pattern, its invariant, and its pitfalls."
    }
  ];
  for (const pat of patternsSection) {
    patternBlocks.push({ type: "subheading", text: pat.title });
    patternBlocks.push({
      type: "bullets",
      items: [
        `What & Why: ${pat.whatIsIt} ${pat.whyUseIt}`,
        `When to Recognize: ${pat.whenToRecognize}`,
        `Brute Force -> Optimized: ${pat.bruteForce} -> ${pat.optimized}`,
        `Complexity: Time ${pat.timeComplexity} | Space ${pat.spaceComplexity}`
      ]
    });
    if (pat.javaExample) {
      patternBlocks.push({ type: "code", title: `Java Pattern - ${pat.title}`, code: pat.javaExample });
    }
    if (pat.commonMistakes) {
      patternBlocks.push({
        type: "callout",
        tone: "warning",
        title: `Common Mistake (${pat.title})`,
        body: pat.commonMistakes
      });
    }
  }
  patternBlocks.push({
    type: "subheading",
    text: "Additional High-Value Array Patterns (Dutch National Flag, Cyclic Sort, Matrix & Intervals)"
  });
  patternBlocks.push({
    type: "bullets",
    items: [
      "Dutch National Flag (3-Way Partition): Maintain low, mid, high pointers to sort 0s/1s/2s in one pass O(N) time, O(1) space. Only increment mid on 0 or 1, NOT when swapping 2 with high.",
      "Cyclic Placement (1..N): When values lie in 1..N, swap nums[i] to index nums[i] - 1 to detect duplicates or missing positives in O(N) time, O(1) space.",
      "Binary Search on Answer: When the answer is monotonic (e.g., minimum capacity to ship packages in D days), binary search the answer space [low..high] using a greedy feasibility check.",
      "Difference Array: To add +val on [l, r] in O(1), do diff[l] += val and diff[r + 1] -= val, then take prefix sum at the end.",
      "Merging Intervals: Sort intervals by start time, then merge whenever next.start <= current.end."
    ]
  });
  sections.push({ title: "E. Array Problem-Solving Patterns", blocks: patternBlocks });

  // F. Complexity
  sections.push({
    title: "F. Time & Space Complexity Reference",
    blocks: [
      {
        type: "table",
        colRatios: [0.28, 0.18, 0.18, 0.36],
        headers: ["Operation / Technique", "Time", "Aux Space", "Why"],
        rows: [
          ["arr[i] access / update", "O(1)", "O(1)", "Direct base + i * size arithmetic"],
          ["Linear scan / sum / min / max", "O(N)", "O(1)", "Visits each element once"],
          ["Unsorted search", "O(N)", "O(1)", "Must inspect up to N elements"],
          ["Binary search (sorted)", "O(log N)", "O(1)", "Halves search interval each step"],
          ["Insert / Delete at middle", "O(N)", "O(1) or O(N)", "Shifts up to N elements"],
          ["Arrays.sort(int[])", "O(N log N)", "O(log N)", "Dual-Pivot Quicksort"],
          ["Two Pointers / Sliding Window", "O(N)", "O(1) or O(K)", "Each pointer moves at most N times"],
          ["Prefix Sum build / query", "O(N) / O(1)", "O(N)", "Precomputed cumulative array"],
          ["2D Matrix N x M traversal", "O(N * M)", "O(1)", "Visits every cell once"]
        ]
      }
    ]
  });

  // G. Edge Cases & Common Mistakes
  const n7 = noteMap.get("note-a7");
  sections.push({
    title: "G. Edge Cases & Common Mistakes",
    blocks: [
      {
        type: "callout",
        tone: "warning",
        title: "Checklist of Array Edge Cases & Traps",
        items: [
          "Empty (n == 0) & Single-Element (n == 1): Guard before accessing arr[0] or arr[1].",
          "Negative Numbers: Never seed max = 0 or Kadane best = 0; seed with arr[0].",
          "All Equal / Duplicate Elements: Ensure 3Sum/4Sum and Second Largest skip duplicates.",
          "Already Sorted / Reverse-Sorted: Check best/worst-case behavior of your algorithm.",
          "arr.length vs s.length(): Arrays use .length (field), Strings use .length() (method).",
          "Off-by-One Bounds: Standard loop is i < arr.length (last valid index is arr.length - 1).",
          "Integer Overflow: Use long for prefix sums or products of 10^5 elements."
        ]
      },
      ...(n7?.blocks || []).flatMap((b) => (b.bullets ? [{ type: "bullets", items: b.bullets }] : []))
    ]
  });

  // H. Array Mastery
  const n10 = noteMap.get("note-a10");
  sections.push({
    title: "H. Array Mastery & Revision Cheat Sheet",
    blocks: [
      {
        type: "table",
        colRatios: [0.34, 0.34, 0.32],
        headers: ["Interview Cue", "Go-To Pattern", "Target Complexity"],
        rows: [
          ["Sorted + Pair / Triplet sum", "Two Pointers", "O(N) / O(N^2) time, O(1) space"],
          ["Contiguous subarray sum == K", "Prefix Sum + HashMap", "O(N) time, O(N) space"],
          ["Contiguous max/min sum", "Kadane's Algorithm", "O(N) time, O(1) space"],
          ["Longest/Shortest valid window", "Sliding Window", "O(N) time"],
          ["Values in 1..N + missing/dup", "Cyclic Sort / Index Marking", "O(N) time, O(1) space"],
          ["0s, 1s, 2s partitioning", "Dutch National Flag", "O(N) time, O(1) space"]
        ]
      },
      ...(n10?.blocks || []).flatMap((b) => [
        b.heading ? { type: "subheading", text: b.heading } : null,
        b.bullets ? { type: "bullets", items: b.bullets } : null
      ].filter(Boolean))
    ]
  });

  return {
    meta: {
      title: "Arrays A to Z: Complete Learning Guide",
      shortTitle: "Arrays A to Z — Complete Guide",
      subtitle: "Fundamentals, Types, Complete Java Syntax, Operations, Problem-Solving Patterns, Complexity & Mastery",
      category: "02. Arrays — Section 01",
      level: "Absolute Beginner -> Intermediate -> Interview Mastery",
      topicSummary: "Sections A through H | Complete Theory & Java Syntax Reference",
      keywords: ["Arrays", "Java", "Two Pointers", "Kadane", "Prefix Sum", "Sliding Window", "DSAverse"],
      highlights: [
        "Complete array theory: contiguous memory, 0-based indexing, 1D/2D/jagged/object arrays.",
        "Every essential Java array syntax construct with explained examples.",
        "Deep pattern-recognition frameworks: Two Pointers, Sliding Window, Prefix Sum, Kadane, DNF, Binary Search.",
        "Complexity cheat sheet, edge-case checklist, and interview revision summary."
      ]
    },
    sections
  };
}

function buildBasicLogicalBuildingSpec() {
  const sections = [
    {
      title: "How to Use This Workbook",
      blocks: [
        {
          type: "paragraph",
          text: "This workbook contains all 14 Basic Logical Building exercises for Arrays. For each problem: read the problem statement and intuition first, try writing the Java solution yourself, trace the dry-run table, and run the verified test cases in the linked online Java compiler."
        },
        {
          type: "table",
          colRatios: [0.08, 0.44, 0.16, 0.32],
          headers: ["#", "Problem", "Level", "Core Technique"],
          rows: BASIC_LOGICAL_BUILDING_PROBLEMS.map((p) => [
            String(p.num),
            p.title,
            p.difficulty,
            p.timeComplexity.split("—")[0].trim()
          ])
        }
      ]
    }
  ];

  for (const p of BASIC_LOGICAL_BUILDING_PROBLEMS) {
    sections.push({
      title: `Problem ${String(p.num).padStart(2, "0")}: ${p.title} (${p.difficulty})`,
      blocks: [
        { type: "subheading", text: "Problem Statement" },
        { type: "paragraph", text: p.statement },
        {
          type: "bullets",
          items: [
            `Input: ${p.inputDesc}`,
            `Output: ${p.outputDesc}`,
            `What It Is Asking: ${p.asking}`
          ]
        },
        { type: "subheading", text: "Beginner Intuition & Step-by-Step Logic" },
        { type: "paragraph", text: p.intuition },
        { type: "bullets", items: p.steps },
        { type: "code", title: `Java Solution — ${p.title}`, code: p.javaCode },
        { type: "paragraph", text: `Code Explanation: ${p.codeExplanation}` },
        { type: "subheading", text: "Dry Run" },
        { type: "table", headers: p.dryRun.headers, rows: p.dryRun.rows },
        {
          type: "table",
          colRatios: [0.18, 0.44, 0.38],
          headers: ["Test Case", "Input", "Expected Output"],
          rows: p.testCases.map((tc, idx) => [`Case ${idx + 1}`, tc.input, tc.expected])
        },
        {
          type: "callout",
          tone: "warning",
          title: `Complexity, Edge Cases & Mistakes`,
          items: [
            `Time Complexity: ${p.timeComplexity} | Space Complexity: ${p.spaceComplexity}`,
            `Edge Cases: ${p.edgeCases.join("; ")}`,
            `Common Mistakes: ${p.mistakes.join(" ")}`,
            `Practice / Run Online: ${p.practiceUrl}`
          ]
        }
      ]
    });
  }

  return {
    meta: {
      title: "Basic Logical Building — Arrays Workbook",
      shortTitle: "Arrays — Basic Logical Building",
      subtitle: "14 Essential Array Exercises with Intuition, Java Solutions, Dry Runs, Complexity & Verified Test Cases",
      category: "02. Arrays — Section 02",
      level: "Beginner -> Easy",
      topicSummary: "14 Logic Building Problems | 42 Verified Test Cases | Java Edition",
      keywords: ["Arrays", "Logic Building", "Java", "Dry Run", "Test Cases", "DSAverse"],
      highlights: [
        "All 14 foundational logic-building problems from the Arrays curriculum.",
        "Complete problem statements, beginner intuition, step-by-step logic, and compiled Java solutions.",
        "Step-by-step dry-run tables, edge cases, common mistakes, and 3 verified test cases per problem.",
        "Includes direct problem links or Programiz Java Online Compiler links for hands-on execution."
      ]
    },
    sections
  };
}

async function generateArraysPdfs({
  outputBaseDir = path.join(__dirname, "public", "learning-pdfs")
} = {}) {
  const outDir = path.join(outputBaseDir, "arrays");
  const r1 = await generateStudyGuidePdf(buildArraysAToZSpec(), path.join(outDir, ARRAYS_PDF_CATALOG[0].filename));
  const r2 = await generateStudyGuidePdf(buildBasicLogicalBuildingSpec(), path.join(outDir, ARRAYS_PDF_CATALOG[1].filename));
  return [
    { ...ARRAYS_PDF_CATALOG[0], ...r1 },
    { ...ARRAYS_PDF_CATALOG[1], ...r2 }
  ];
}

module.exports = {
  ARRAYS_PDF_CATALOG,
  ARRAYS_PDF_BY_ID,
  BASIC_LOGICAL_BUILDING_PROBLEMS,
  PROGRAMIZ_JAVA_COMPILER_URL,
  buildArraysAToZSpec,
  buildBasicLogicalBuildingSpec,
  generateArraysPdfs
};
