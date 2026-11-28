"use strict";

/**
 * DSAverse Practice — Question Source Classifier & Reusable Practice Specs
 * Covers all 48 DSAverse-original questions in Programming Fundamentals.
 */
(function initDsaPracticeSpecs(rootScope) {
  function classifyQuestionSource(q) {
    if (!q || typeof q !== "object") {
      return { sourceType: "dsaverse-original", platformName: "DSAverse", actionLabel: "Practice", url: null };
    }
    const rawUrl = typeof q.url === "string" ? q.url.trim() : "";
    if (rawUrl && /^https?:\/\/(leetcode\.com|www\.geeksforgeeks\.org|practice\.geeksforgeeks\.org)\//i.test(rawUrl)) {
      const platformName = q.platform && q.platform !== "DSAverse Original Practice"
        ? q.platform
        : (rawUrl.includes("leetcode.com") ? "LeetCode" : "GeeksforGeeks");
      return {
        sourceType: "external",
        platformName,
        actionLabel: `Solve on ${platformName}`,
        url: rawUrl
      };
    }
    return {
      sourceType: "dsaverse-original",
      platformName: "DSAverse",
      actionLabel: "Practice",
      url: null
    };
  }

  function makeSolSpec(id, title, difficulty, topic, level, statement, inputFormat, outputFormat, constraints, examples, methodName, starterCode, testCases) {
    return {
      id,
      title,
      difficulty,
      topic,
      module: "programming-fundamentals",
      level,
      statement,
      inputFormat,
      outputFormat,
      constraints,
      examples,
      language: "java",
      executionMode: "solution",
      methodName,
      starterCode,
      testCases
    };
  }

  function makeStdinSpec(id, title, difficulty, topic, level, statement, inputFormat, outputFormat, constraints, examples, starterCode, testCases) {
    return {
      id,
      title,
      difficulty,
      topic,
      module: "programming-fundamentals",
      level,
      statement,
      inputFormat,
      outputFormat,
      constraints,
      examples,
      language: "java",
      executionMode: "stdin",
      methodName: "main",
      starterCode,
      testCases
    };
  }

  const SPECS_LIST = [
    // Level 1 — Beginner (10)
    makeStdinSpec(
      "pfq-hello", "Print Hello World", "Beginner", "Input / Output", "Level 1",
      "Write a Java program that prints the exact message `Hello, World!` to standard output.",
      "No input is required.",
      "Print `Hello, World!` on a single line.",
      "Output must match `Hello, World!` exactly.",
      [{ input: "(none)", output: "Hello, World!" }],
      `public class Main {\n    public static void main(String[] args) {\n        // Print Hello, World!\n        \n    }\n}`,
      [{ id: "tc1", stdin: "", expectedOutput: "Hello, World!", visible: true }]
    ),
    makeSolSpec(
      "pfq-sum2", "Sum of Two Numbers", "Beginner", "Operators", "Level 1",
      "Given two integers `a` and `b`, return their sum `a + b`.",
      "Two integers `a` and `b`.",
      "An integer representing `a + b`.",
      "-10^9 <= a, b <= 10^9 (sum fits in 32-bit int for given test cases).",
      [{ input: "a = 5, b = 7", output: "12" }, { input: "a = -4, b = 9", output: "5" }],
      "solve",
      `class Solution {\n    public int solve(int a, int b) {\n        // Return the sum of a and b\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "a = 5, b = 7", expectedOutput: "12", visible: true },
        { id: "tc2", input: "a = -4, b = 9", expectedOutput: "5", visible: true },
        { id: "tc3", input: "a = 0, b = 0", expectedOutput: "0", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-swap2", "Swap Two Numbers", "Beginner", "Variables", "Level 1",
      "Given two integers `a` and `b`, return a 2-element integer array `[b, a]` with their values swapped.",
      "Two integers `a` and `b`.",
      "An integer array `{b, a}`.",
      "-10^9 <= a, b <= 10^9",
      [{ input: "a = 3, b = 8", output: "[8,3]" }],
      "swap",
      `class Solution {\n    public int[] swap(int a, int b) {\n        // Swap a and b and return new int[]{a, b}\n        return new int[]{a, b};\n    }\n}`,
      [
        { id: "tc1", input: "a = 3, b = 8", expectedOutput: "[8,3]", visible: true },
        { id: "tc2", input: "a = -1, b = 0", expectedOutput: "[0,-1]", visible: true },
        { id: "tc3", input: "a = 5, b = 5", expectedOutput: "[5,5]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-evenodd", "Check Even or Odd", "Beginner", "Modulo", "Level 1",
      "Given an integer `n`, return `\"Even\"` if `n` is divisible by 2, otherwise return `\"Odd\"`.",
      "A single integer `n`.",
      "String `\"Even\"` or `\"Odd\"`.",
      "-10^9 <= n <= 10^9",
      [{ input: "n = 4", output: "Even" }, { input: "n = 7", output: "Odd" }],
      "checkEvenOdd",
      `class Solution {\n    public String checkEvenOdd(int n) {\n        // Return \"Even\" or \"Odd\"\n        return "";\n    }\n}`,
      [
        { id: "tc1", input: "n = 4", expectedOutput: "Even", visible: true },
        { id: "tc2", input: "n = 7", expectedOutput: "Odd", visible: true },
        { id: "tc3", input: "n = 0", expectedOutput: "Even", visible: false },
        { id: "tc4", input: "n = -3", expectedOutput: "Odd", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-posneg", "Positive, Negative, or Zero", "Beginner", "Conditions", "Level 1",
      "Given an integer `n`, return `\"Positive\"` if `n > 0`, `\"Negative\"` if `n < 0`, or `\"Zero\"` if `n == 0`.",
      "A single integer `n`.",
      "One of `\"Positive\"`, `\"Negative\"`, or `\"Zero\"`.",
      "-10^9 <= n <= 10^9",
      [{ input: "n = 10", output: "Positive" }, { input: "n = -5", output: "Negative" }],
      "classify",
      `class Solution {\n    public String classify(int n) {\n        // Return \"Positive\", \"Negative\", or \"Zero\"\n        return "";\n    }\n}`,
      [
        { id: "tc1", input: "n = 10", expectedOutput: "Positive", visible: true },
        { id: "tc2", input: "n = -5", expectedOutput: "Negative", visible: true },
        { id: "tc3", input: "n = 0", expectedOutput: "Zero", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-max2", "Largest of Two Numbers", "Beginner", "Relational", "Level 1",
      "Given two integers `a` and `b`, return the larger of the two.",
      "Two integers `a` and `b`.",
      "An integer representing `max(a, b)`.",
      "-10^9 <= a, b <= 10^9",
      [{ input: "a = 14, b = 9", output: "14" }],
      "maxOfTwo",
      `class Solution {\n    public int maxOfTwo(int a, int b) {\n        // Return the larger of a and b\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "a = 14, b = 9", expectedOutput: "14", visible: true },
        { id: "tc2", input: "a = -10, b = -3", expectedOutput: "-3", visible: true },
        { id: "tc3", input: "a = 7, b = 7", expectedOutput: "7", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-max3", "Largest of Three Numbers", "Beginner", "Logical", "Level 1",
      "Given three integers `a`, `b`, and `c`, return the largest among them.",
      "Three integers `a`, `b`, and `c`.",
      "An integer representing the maximum of `a`, `b`, and `c`.",
      "-10^9 <= a, b, c <= 10^9",
      [{ input: "a = 4, b = 19, c = 11", output: "19" }],
      "maxOfThree",
      `class Solution {\n    public int maxOfThree(int a, int b, int c) {\n        // Return the largest of a, b, and c\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "a = 4, b = 19, c = 11", expectedOutput: "19", visible: true },
        { id: "tc2", input: "a = -5, b = -2, c = -9", expectedOutput: "-2", visible: true },
        { id: "tc3", input: "a = 8, b = 8, c = 3", expectedOutput: "8", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-calc", "Basic Arithmetic Calculator", "Beginner", "Switch", "Level 1",
      "Given two integers `a`, `b` and an operator character `op` (`'+'`, `'-'`, `'*'`, `'/'`), return the integer result of `a op b`.",
      "Two integers `a`, `b` and a char `op`.",
      "Integer result of the operation (integer division for `'/'`).",
      "b != 0 when op == '/'",
      [{ input: "a = 10, b = 3, op = '+'", output: "13" }, { input: "a = 10, b = 3, op = '*'", output: "30" }],
      "calculate",
      `class Solution {\n    public int calculate(int a, int b, char op) {\n        // Use switch on op (+, -, *, /)\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "a = 10, b = 3, op = '+'", expectedOutput: "13", visible: true },
        { id: "tc2", input: "a = 10, b = 3, op = '*'", expectedOutput: "30", visible: true },
        { id: "tc3", input: "a = 10, b = 3, op = '-'", expectedOutput: "7", visible: false },
        { id: "tc4", input: "a = 10, b = 3, op = '/'", expectedOutput: "3", visible: false }
      ]
    ),
    makeStdinSpec(
      "pfq-io", "Formatted Student Score Report", "Beginner", "I/O", "Level 1",
      "Read a student's name (single token) and three integer marks, then print `<name>: <avg>` where `<avg>` is formatted to 2 decimal places.",
      "One string token `name` followed by 3 integers `m1 m2 m3`.",
      "Formatted line `<name>: <avg>` with 2 decimal places.",
      "0 <= m1, m2, m3 <= 100",
      [{ input: "Aarav 80 90 95", output: "Aarav: 88.33" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Read name and 3 marks, print formatted average\n        \n    }\n}`,
      [
        { id: "tc1", stdin: "Aarav 80 90 95\n", expectedOutput: "Aarav: 88.33", visible: true },
        { id: "tc2", stdin: "Maya 100 100 100\n", expectedOutput: "Maya: 100.00", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-ops", "Quotient & Remainder Calculator", "Beginner", "Operators", "Level 1",
      "Given two positive integers `a` and `b`, return an array `[quotient, remainder]` where `quotient = a / b` and `remainder = a % b`.",
      "Two integers `a` and `b` (`b > 0`).",
      "2-element integer array `{a / b, a % b}`.",
      "0 <= a <= 10^9, 1 <= b <= 10^9",
      [{ input: "a = 17, b = 5", output: "[3,2]" }],
      "divMod",
      `class Solution {\n    public int[] divMod(int a, int b) {\n        // Return new int[]{quotient, remainder}\n        return new int[]{0, 0};\n    }\n}`,
      [
        { id: "tc1", input: "a = 17, b = 5", expectedOutput: "[3,2]", visible: true },
        { id: "tc2", input: "a = 20, b = 4", expectedOutput: "[5,0]", visible: true },
        { id: "tc3", input: "a = 3, b = 7", expectedOutput: "[0,3]", visible: false }
      ]
    ),

    // Level 2 — Conditions (7)
    makeSolSpec(
      "pfq-leap", "Leap Year Checker", "Basic", "Conditions", "Level 2",
      "Given a year `y`, return `true` if `y` is a leap year, otherwise `false`. A year is a leap year if divisible by 400, OR divisible by 4 and not by 100.",
      "An integer `y`.",
      "Boolean `true` or `false`.",
      "1 <= y <= 9999",
      [{ input: "y = 2024", output: "true" }, { input: "y = 1900", output: "false" }],
      "isLeapYear",
      `class Solution {\n    public boolean isLeapYear(int y) {\n        // Return true if y is a leap year\n        return false;\n    }\n}`,
      [
        { id: "tc1", input: "y = 2024", expectedOutput: "true", visible: true },
        { id: "tc2", input: "y = 1900", expectedOutput: "false", visible: true },
        { id: "tc3", input: "y = 2000", expectedOutput: "true", visible: false },
        { id: "tc4", input: "y = 2023", expectedOutput: "false", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-div", "Divisible by 5 and 11", "Basic", "Conditions", "Level 2",
      "Given an integer `n`, return `true` if `n` is divisible by BOTH 5 and 11, otherwise `false`.",
      "An integer `n`.",
      "Boolean `true` or `false`.",
      "-10^9 <= n <= 10^9",
      [{ input: "n = 55", output: "true" }, { input: "n = 25", output: "false" }],
      "isDivisibleBy5And11",
      `class Solution {\n    public boolean isDivisibleBy5And11(int n) {\n        return false;\n    }\n}`,
      [
        { id: "tc1", input: "n = 55", expectedOutput: "true", visible: true },
        { id: "tc2", input: "n = 25", expectedOutput: "false", visible: true },
        { id: "tc3", input: "n = 110", expectedOutput: "true", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-grade", "Grade Calculator (A/B/C/D/F)", "Basic", "else-if", "Level 2",
      "Given integer `marks` (0–100), return `'A'` (>= 90), `'B'` (>= 75), `'C'` (>= 60), `'D'` (>= 40), or `'F'` (< 40).",
      "An integer `marks`.",
      "A single character `'A'`, `'B'`, `'C'`, `'D'`, or `'F'`.",
      "0 <= marks <= 100",
      [{ input: "marks = 92", output: "A" }, { input: "marks = 65", output: "C" }],
      "grade",
      `class Solution {\n    public char grade(int marks) {\n        return 'F';\n    }\n}`,
      [
        { id: "tc1", input: "marks = 92", expectedOutput: "A", visible: true },
        { id: "tc2", input: "marks = 65", expectedOutput: "C", visible: true },
        { id: "tc3", input: "marks = 75", expectedOutput: "B", visible: false },
        { id: "tc4", input: "marks = 35", expectedOutput: "F", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-vowel", "Vowel or Consonant Checker", "Basic", "Switch", "Level 2",
      "Given an English alphabet character `ch` (uppercase or lowercase), return `\"Vowel\"` if it is a, e, i, o, or u (case-insensitive), else return `\"Consonant\"`.",
      "A character `ch`.",
      "`\"Vowel\"` or `\"Consonant\"`.",
      "ch is an ASCII letter A-Z or a-z.",
      [{ input: "ch = 'E'", output: "Vowel" }, { input: "ch = 'k'", output: "Consonant" }],
      "checkChar",
      `class Solution {\n    public String checkChar(char ch) {\n        return "";\n    }\n}`,
      [
        { id: "tc1", input: "ch = 'E'", expectedOutput: "Vowel", visible: true },
        { id: "tc2", input: "ch = 'k'", expectedOutput: "Consonant", visible: true },
        { id: "tc3", input: "ch = 'u'", expectedOutput: "Vowel", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-days", "Days in a Month", "Basic", "Switch", "Level 2",
      "Given `month` (1..12) and `year`, return the number of days in that month (handling leap years for February).",
      "Two integers `month` and `year`.",
      "Integer number of days (28, 29, 30, or 31).",
      "1 <= month <= 12, 1 <= year <= 9999",
      [{ input: "month = 2, year = 2024", output: "29" }, { input: "month = 4, year = 2025", output: "30" }],
      "daysInMonth",
      `class Solution {\n    public int daysInMonth(int month, int year) {\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "month = 2, year = 2024", expectedOutput: "29", visible: true },
        { id: "tc2", input: "month = 4, year = 2025", expectedOutput: "30", visible: true },
        { id: "tc3", input: "month = 2, year = 1900", expectedOutput: "28", visible: false },
        { id: "tc4", input: "month = 12, year = 2025", expectedOutput: "31", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-menu", "Menu-Driven Area Calculator", "Basic", "Switch", "Level 2",
      "Given `choice` (1 = Circle area `3.14 * a * a`, 2 = Rectangle area `a * b`, 3 = Triangle area `0.5 * a * b`) and dimensions `a`, `b`, return the computed area as a `double`.",
      "Integer `choice`, doubles `a` and `b`.",
      "Computed area as `double`.",
      "choice in {1, 2, 3}; a, b >= 0",
      [{ input: "choice = 2, a = 5.0, b = 4.0", output: "20.0" }],
      "area",
      `class Solution {\n    public double area(int choice, double a, double b) {\n        return 0.0;\n    }\n}`,
      [
        { id: "tc1", input: "choice = 2, a = 5.0, b = 4.0", expectedOutput: "20.0", visible: true },
        { id: "tc2", input: "choice = 3, a = 6.0, b = 4.0", expectedOutput: "12.0", visible: true },
        { id: "tc3", input: "choice = 1, a = 10.0, b = 0.0", expectedOutput: "314.0", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-elig", "Driving & Voting Eligibility Check", "Basic", "Logical", "Level 2",
      "Given integer `age` and boolean `hasLicense`, return `\"Both\"` if `age >= 18 && hasLicense`, `\"Vote Only\"` if `age >= 18 && !hasLicense`, or `\"Not Eligible\"` otherwise.",
      "Integer `age` and boolean `hasLicense`.",
      "One of `\"Both\"`, `\"Vote Only\"`, or `\"Not Eligible\"`.",
      "0 <= age <= 120",
      [{ input: "age = 20, hasLicense = true", output: "Both" }],
      "eligibility",
      `class Solution {\n    public String eligibility(int age, boolean hasLicense) {\n        return "";\n    }\n}`,
      [
        { id: "tc1", input: "age = 20, hasLicense = true", expectedOutput: "Both", visible: true },
        { id: "tc2", input: "age = 19, hasLicense = false", expectedOutput: "Vote Only", visible: true },
        { id: "tc3", input: "age = 16, hasLicense = false", expectedOutput: "Not Eligible", visible: false }
      ]
    ),

    // Level 3 — Loops & Number Logic (15)
    makeSolSpec(
      "pfq-printn", "Print Numbers 1 to N", "Basic", "Loops", "Level 3",
      "Given `n`, return an integer array containing numbers `1` through `n` in order.",
      "Integer `n` (`n >= 1`).",
      "Integer array `[1, 2, ..., n]`.",
      "1 <= n <= 10^4",
      [{ input: "n = 5", output: "[1,2,3,4,5]" }],
      "rangeOneToN",
      `class Solution {\n    public int[] rangeOneToN(int n) {\n        int[] res = new int[n];\n        return res;\n    }\n}`,
      [
        { id: "tc1", input: "n = 5", expectedOutput: "[1,2,3,4,5]", visible: true },
        { id: "tc2", input: "n = 1", expectedOutput: "[1]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-sumn", "Sum from 1 to N", "Basic", "Loops", "Level 3",
      "Given a positive integer `n`, return the sum `1 + 2 + ... + n`.",
      "Integer `n`.",
      "Integer sum.",
      "1 <= n <= 10^4",
      [{ input: "n = 5", output: "15" }],
      "sumToN",
      `class Solution {\n    public int sumToN(int n) {\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "n = 5", expectedOutput: "15", visible: true },
        { id: "tc2", input: "n = 10", expectedOutput: "55", visible: true },
        { id: "tc3", input: "n = 1", expectedOutput: "1", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-table", "Multiplication Table of N", "Basic", "Loops", "Level 3",
      "Given integer `n`, return a 10-element integer array containing `[n*1, n*2, ..., n*10]`.",
      "Integer `n`.",
      "Integer array of length 10.",
      "-1000 <= n <= 1000",
      [{ input: "n = 3", output: "[3,6,9,12,15,18,21,24,27,30]" }],
      "tableOfN",
      `class Solution {\n    public int[] tableOfN(int n) {\n        int[] res = new int[10];\n        return res;\n    }\n}`,
      [
        { id: "tc1", input: "n = 3", expectedOutput: "[3,6,9,12,15,18,21,24,27,30]", visible: true },
        { id: "tc2", input: "n = 5", expectedOutput: "[5,10,15,20,25,30,35,40,45,50]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-cntdig", "Count Digits in a Number", "Basic", "Digit Logic", "Level 3",
      "Given a non-negative integer `n`, return the number of decimal digits in `n` (note: `0` has `1` digit).",
      "Non-negative integer `n`.",
      "Integer digit count.",
      "0 <= n <= 10^9",
      [{ input: "n = 12345", output: "5" }, { input: "n = 0", output: "1" }],
      "countDigits",
      `class Solution {\n    public int countDigits(int n) {\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "n = 12345", expectedOutput: "5", visible: true },
        { id: "tc2", input: "n = 0", expectedOutput: "1", visible: true },
        { id: "tc3", input: "n = 9", expectedOutput: "1", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-sumdig", "Sum of Digits", "Basic", "Digit Logic", "Level 3",
      "Given a non-negative integer `n`, return the sum of its digits.",
      "Non-negative integer `n`.",
      "Integer sum of digits.",
      "0 <= n <= 10^9",
      [{ input: "n = 482", output: "14" }],
      "sumDigits",
      `class Solution {\n    public int sumDigits(int n) {\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "n = 482", expectedOutput: "14", visible: true },
        { id: "tc2", input: "n = 0", expectedOutput: "0", visible: true },
        { id: "tc3", input: "n = 999", expectedOutput: "27", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-revnum", "Reverse a Number", "Basic", "Digit Logic", "Level 3",
      "Given a non-negative integer `n`, return its digits reversed (e.g., `1230 -> 321`).",
      "Non-negative integer `n`.",
      "Reversed integer.",
      "0 <= n <= 10^8",
      [{ input: "n = 1234", output: "4321" }, { input: "n = 1200", output: "21" }],
      "reverseNumber",
      `class Solution {\n    public int reverseNumber(int n) {\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "n = 1234", expectedOutput: "4321", visible: true },
        { id: "tc2", input: "n = 1200", expectedOutput: "21", visible: true },
        { id: "tc3", input: "n = 0", expectedOutput: "0", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-palnum", "Palindrome Number Check", "Basic", "Digit Logic", "Level 3",
      "Given an integer `n`, return `true` if `n` reads the same backward and forward, otherwise `false` (negative numbers are not palindromes).",
      "An integer `n`.",
      "Boolean `true` or `false`.",
      "-10^8 <= n <= 10^8",
      [{ input: "n = 121", output: "true" }, { input: "n = -121", output: "false" }],
      "isPalindrome",
      `class Solution {\n    public boolean isPalindrome(int n) {\n        return false;\n    }\n}`,
      [
        { id: "tc1", input: "n = 121", expectedOutput: "true", visible: true },
        { id: "tc2", input: "n = -121", expectedOutput: "false", visible: true },
        { id: "tc3", input: "n = 10", expectedOutput: "false", visible: false },
        { id: "tc4", input: "n = 0", expectedOutput: "true", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-armstrong", "Armstrong Number Check", "Basic", "Digit Logic", "Level 3",
      "Given a non-negative integer `n`, return `true` if `n` equals the sum of its digits each raised to the power of the number of digits (e.g. `153 = 1^3 + 5^3 + 3^3`).",
      "Non-negative integer `n`.",
      "Boolean `true` or `false`.",
      "0 <= n <= 10^7",
      [{ input: "n = 153", output: "true" }, { input: "n = 123", output: "false" }],
      "isArmstrong",
      `class Solution {\n    public boolean isArmstrong(int n) {\n        return false;\n    }\n}`,
      [
        { id: "tc1", input: "n = 153", expectedOutput: "true", visible: true },
        { id: "tc2", input: "n = 123", expectedOutput: "false", visible: true },
        { id: "tc3", input: "n = 9474", expectedOutput: "true", visible: false },
        { id: "tc4", input: "n = 0", expectedOutput: "true", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-fact", "Factorial of N", "Basic", "Loops", "Level 3",
      "Given a non-negative integer `n` (`0 <= n <= 20`), return `n!` as a `long`.",
      "Integer `n`.",
      "Long integer `n!`.",
      "0 <= n <= 20",
      [{ input: "n = 5", output: "120" }, { input: "n = 0", output: "1" }],
      "factorial",
      `class Solution {\n    public long factorial(int n) {\n        return 1L;\n    }\n}`,
      [
        { id: "tc1", input: "n = 5", expectedOutput: "120", visible: true },
        { id: "tc2", input: "n = 0", expectedOutput: "1", visible: true },
        { id: "tc3", input: "n = 10", expectedOutput: "3628800", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-fibo", "Fibonacci Series up to N Terms", "Basic", "Loops", "Level 3",
      "Given `n` (`n >= 1`), return the first `n` Fibonacci numbers starting with `0, 1, 1, 2, ...`.",
      "Integer `n`.",
      "Integer array of length `n`.",
      "1 <= n <= 40",
      [{ input: "n = 6", output: "[0,1,1,2,3,5]" }],
      "fibonacci",
      `class Solution {\n    public int[] fibonacci(int n) {\n        int[] res = new int[n];\n        return res;\n    }\n}`,
      [
        { id: "tc1", input: "n = 6", expectedOutput: "[0,1,1,2,3,5]", visible: true },
        { id: "tc2", input: "n = 1", expectedOutput: "[0]", visible: true },
        { id: "tc3", input: "n = 2", expectedOutput: "[0,1]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-primerange", "Print Primes in Range [L, R]", "Easy", "Basic Math", "Level 3",
      "Given two integers `l` and `r`, return an array of all prime numbers in `[l, r]` in ascending order.",
      "Two integers `l` and `r`.",
      "Sorted `int[]` of primes in `[l, r]`.",
      "1 <= l <= r <= 10^4",
      [{ input: "l = 2, r = 10", output: "[2,3,5,7]" }],
      "primesInRange",
      `import java.util.*;\n\nclass Solution {\n    public int[] primesInRange(int l, int r) {\n        return new int[0];\n    }\n}`,
      [
        { id: "tc1", input: "l = 2, r = 10", expectedOutput: "[2,3,5,7]", visible: true },
        { id: "tc2", input: "l = 1, r = 1", expectedOutput: "[]", visible: true },
        { id: "tc3", input: "l = 10, r = 20", expectedOutput: "[11,13,17,19]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-factors", "Print All Factors of N", "Basic", "Basic Math", "Level 3",
      "Given a positive integer `n`, return a sorted `int[]` containing all positive factors of `n`.",
      "Positive integer `n`.",
      "Sorted `int[]` of factors.",
      "1 <= n <= 10^6",
      [{ input: "n = 12", output: "[1,2,3,4,6,12]" }],
      "factors",
      `import java.util.*;\n\nclass Solution {\n    public int[] factors(int n) {\n        return new int[0];\n    }\n}`,
      [
        { id: "tc1", input: "n = 12", expectedOutput: "[1,2,3,4,6,12]", visible: true },
        { id: "tc2", input: "n = 7", expectedOutput: "[1,7]", visible: true },
        { id: "tc3", input: "n = 1", expectedOutput: "[1]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-gcd", "GCD of Two Numbers (Euclidean)", "Easy", "Basic Math", "Level 3",
      "Given two positive integers `a` and `b`, return their Greatest Common Divisor (GCD) using the Euclidean algorithm.",
      "Two positive integers `a` and `b`.",
      "Integer GCD.",
      "1 <= a, b <= 10^9",
      [{ input: "a = 36, b = 24", output: "12" }],
      "gcd",
      `class Solution {\n    public int gcd(int a, int b) {\n        return 1;\n    }\n}`,
      [
        { id: "tc1", input: "a = 36, b = 24", expectedOutput: "12", visible: true },
        { id: "tc2", input: "a = 17, b = 5", expectedOutput: "1", visible: true },
        { id: "tc3", input: "a = 100, b = 25", expectedOutput: "25", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-lcm", "LCM of Two Numbers", "Easy", "Basic Math", "Level 3",
      "Given two positive integers `a` and `b`, return their Least Common Multiple (LCM) as a `long`.",
      "Two positive integers `a` and `b`.",
      "Long integer LCM.",
      "1 <= a, b <= 10^6",
      [{ input: "a = 12, b = 18", output: "36" }],
      "lcm",
      `class Solution {\n    public long lcm(int a, int b) {\n        return 0L;\n    }\n}`,
      [
        { id: "tc1", input: "a = 12, b = 18", expectedOutput: "36", visible: true },
        { id: "tc2", input: "a = 7, b = 5", expectedOutput: "35", visible: true },
        { id: "tc3", input: "a = 10, b = 10", expectedOutput: "10", visible: false }
      ]
    ),

    // Level 4 — Pattern Printing (7)
    makeStdinSpec(
      "pfq-pat-sq", "Square Star Pattern", "Beginner", "Patterns", "Level 4",
      "Read integer `n` and print an `n x n` square of `*` characters (without trailing spaces on each line).",
      "Integer `n`.",
      "`n` lines each containing `n` `*` characters.",
      "1 <= n <= 20",
      [{ input: "3", output: "***\n***\n***" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        // Print n x n star square\n        \n    }\n}`,
      [
        { id: "tc1", stdin: "3\n", expectedOutput: "***\n***\n***", visible: true },
        { id: "tc2", stdin: "1\n", expectedOutput: "*", visible: false }
      ]
    ),
    makeStdinSpec(
      "pfq-pat-tri", "Right Triangle Star Pattern", "Beginner", "Patterns", "Level 4",
      "Read integer `n` and print a right-angled triangle of `*` with `n` rows (`row i` has `i` stars).",
      "Integer `n`.",
      "`n` rows of `*`.",
      "1 <= n <= 20",
      [{ input: "4", output: "*\n**\n***\n****" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n    }\n}`,
      [
        { id: "tc1", stdin: "4\n", expectedOutput: "*\n**\n***\n****", visible: true },
        { id: "tc2", stdin: "2\n", expectedOutput: "*\n**", visible: false }
      ]
    ),
    makeStdinSpec(
      "pfq-pat-inv", "Inverted Triangle Pattern", "Basic", "Patterns", "Level 4",
      "Read integer `n` and print an inverted right triangle of `*` starting with `n` stars down to `1` star.",
      "Integer `n`.",
      "`n` rows of `*`.",
      "1 <= n <= 20",
      [{ input: "4", output: "****\n***\n**\n*" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n    }\n}`,
      [
        { id: "tc1", stdin: "4\n", expectedOutput: "****\n***\n**\n*", visible: true },
        { id: "tc2", stdin: "2\n", expectedOutput: "**\n*", visible: false }
      ]
    ),
    makeStdinSpec(
      "pfq-pat-num", "Number Triangle Pattern", "Basic", "Patterns", "Level 4",
      "Read integer `n` and print `n` rows where row `i` (1-indexed) prints numbers `1` through `i` without spaces.",
      "Integer `n`.",
      "`n` lines of digits.",
      "1 <= n <= 9",
      [{ input: "4", output: "1\n12\n123\n1234" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n    }\n}`,
      [
        { id: "tc1", stdin: "4\n", expectedOutput: "1\n12\n123\n1234", visible: true },
        { id: "tc2", stdin: "2\n", expectedOutput: "1\n12", visible: false }
      ]
    ),
    makeStdinSpec(
      "pfq-pat-pyr", "Pyramid Star Pattern", "Easy", "Patterns", "Level 4",
      "Read integer `n` and print a centered pyramid of `*` with `n` rows (`n - i` leading spaces followed by `2*i - 1` stars).",
      "Integer `n`.",
      "`n` lines forming a star pyramid.",
      "1 <= n <= 20",
      [{ input: "3", output: "  *\n ***\n*****" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n    }\n}`,
      [
        { id: "tc1", stdin: "3\n", expectedOutput: "  *\n ***\n*****", visible: true },
        { id: "tc2", stdin: "2\n", expectedOutput: " *\n***", visible: false }
      ]
    ),
    makeStdinSpec(
      "pfq-pat-dia", "Diamond Star Pattern", "Easy", "Patterns", "Level 4",
      "Read integer `n` and print a symmetric diamond of `*` of half-height `n` (`2*n - 1` rows total).",
      "Integer `n`.",
      "`2*n - 1` rows forming a diamond.",
      "1 <= n <= 15",
      [{ input: "3", output: "  *\n ***\n*****\n ***\n  *" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n    }\n}`,
      [
        { id: "tc1", stdin: "3\n", expectedOutput: "  *\n ***\n*****\n ***\n  *", visible: true },
        { id: "tc2", stdin: "2\n", expectedOutput: " *\n***\n *", visible: false }
      ]
    ),
    makeStdinSpec(
      "pfq-pat-hol", "Hollow Square Pattern", "Easy", "Patterns", "Level 4",
      "Read integer `n` and print an `n x n` hollow square of `*` (border cells are `*`, interior cells are spaces).",
      "Integer `n`.",
      "`n` lines of length `n`.",
      "1 <= n <= 20",
      [{ input: "4", output: "****\n*  *\n*  *\n****" }],
      `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n    }\n}`,
      [
        { id: "tc1", stdin: "4\n", expectedOutput: "****\n*  *\n*  *\n****", visible: true },
        { id: "tc2", stdin: "2\n", expectedOutput: "**\n**", visible: false }
      ]
    ),

    // Level 5 — Methods (4)
    makeSolSpec(
      "pfq-m-prime", "Prime Check Using Method", "Basic", "Methods", "Level 5",
      "Write a method `isPrime(int n)` returning `true` if `n` is prime, otherwise `false`.",
      "Integer `n`.",
      "Boolean `true` or `false`.",
      "-10^6 <= n <= 10^7",
      [{ input: "n = 29", output: "true" }],
      "isPrime",
      `class Solution {\n    public boolean isPrime(int n) {\n        return false;\n    }\n}`,
      [
        { id: "tc1", input: "n = 29", expectedOutput: "true", visible: true },
        { id: "tc2", input: "n = 1", expectedOutput: "false", visible: true },
        { id: "tc3", input: "n = 25", expectedOutput: "false", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-m-fact", "Factorial Method (nCr Helper)", "Basic", "Methods", "Level 5",
      "Compute `nCr = n! / (r! * (n - r)!)` using a `fact(int x)` helper method.",
      "Two integers `n` and `r` (`0 <= r <= n <= 12`).",
      "Long integer `nCr`.",
      "0 <= r <= n <= 12",
      [{ input: "n = 5, r = 2", output: "10" }],
      "nCr",
      `class Solution {\n    private long fact(int x) {\n        long res = 1;\n        for (int i = 2; i <= x; i++) res *= i;\n        return res;\n    }\n    public long nCr(int n, int r) {\n        return 0L;\n    }\n}`,
      [
        { id: "tc1", input: "n = 5, r = 2", expectedOutput: "10", visible: true },
        { id: "tc2", input: "n = 6, r = 0", expectedOutput: "1", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-m-sum", "Sum & Max Using Methods", "Basic", "Methods", "Level 5",
      "Return `[a + b, max(a, b)]` using helper methods inside `Solution`.",
      "Two integers `a` and `b`.",
      "2-element `int[]` `[sum, max]`.",
      "-10^6 <= a, b <= 10^6",
      [{ input: "a = 7, b = 15", output: "[22,15]" }],
      "sumAndMax",
      `class Solution {\n    public int[] sumAndMax(int a, int b) {\n        return new int[]{0, 0};\n    }\n}`,
      [
        { id: "tc1", input: "a = 7, b = 15", expectedOutput: "[22,15]", visible: true },
        { id: "tc2", input: "a = -4, b = -9", expectedOutput: "[-13,-4]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-m-over", "Overloaded Area Methods", "Basic", "Overloading", "Level 5",
      "Compute rectangle area (`a * b`) using an overloaded helper inside `Solution`.",
      "Two integers `a` and `b`.",
      "Integer area `a * b`.",
      "0 <= a, b <= 10^4",
      [{ input: "a = 6, b = 7", output: "42" }],
      "area",
      `class Solution {\n    public int area(int side) { return side * side; }\n    public int area(int a, int b) {\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "a = 6, b = 7", expectedOutput: "42", visible: true },
        { id: "tc2", input: "a = 5, b = 5", expectedOutput: "25", visible: false }
      ]
    ),

    // Level 6 — Introductory Recursion (4)
    makeSolSpec(
      "pfq-r-print", "Print 1 to N Recursively", "Basic", "Recursion", "Level 6",
      "Return an array `[1, 2, ..., n]` populated recursively.",
      "Positive integer `n`.",
      "Integer array `[1..n]`.",
      "1 <= n <= 500",
      [{ input: "n = 4", output: "[1,2,3,4]" }],
      "buildOneToN",
      `class Solution {\n    private void fill(int[] arr, int n) {\n        if (n <= 0) return;\n        // Fill recursively\n    }\n    public int[] buildOneToN(int n) {\n        int[] arr = new int[n];\n        fill(arr, n);\n        return arr;\n    }\n}`,
      [
        { id: "tc1", input: "n = 4", expectedOutput: "[1,2,3,4]", visible: true },
        { id: "tc2", input: "n = 1", expectedOutput: "[1]", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-r-sum", "Sum of First N Numbers Recursively", "Basic", "Recursion", "Level 6",
      "Return the sum `1 + 2 + ... + n` using recursion.",
      "Non-negative integer `n`.",
      "Integer sum.",
      "0 <= n <= 1000",
      [{ input: "n = 5", output: "15" }],
      "sumRec",
      `class Solution {\n    public int sumRec(int n) {\n        // Base case + recursive step\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "n = 5", expectedOutput: "15", visible: true },
        { id: "tc2", input: "n = 0", expectedOutput: "0", visible: false },
        { id: "tc3", input: "n = 10", expectedOutput: "55", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-r-fact", "Recursive Factorial", "Basic", "Recursion", "Level 6",
      "Compute `n!` recursively and return it as a `long`.",
      "Non-negative integer `n`.",
      "Long integer `n!`.",
      "0 <= n <= 20",
      [{ input: "n = 5", output: "120" }],
      "factRec",
      `class Solution {\n    public long factRec(int n) {\n        return 1L;\n    }\n}`,
      [
        { id: "tc1", input: "n = 5", expectedOutput: "120", visible: true },
        { id: "tc2", input: "n = 0", expectedOutput: "1", visible: true },
        { id: "tc3", input: "n = 7", expectedOutput: "5040", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-r-fib", "Nth Fibonacci Intro (Recursion)", "Basic", "Recursion", "Level 6",
      "Return the `n`-th Fibonacci number (`fib(0) = 0, fib(1) = 1`) using recursion.",
      "Non-negative integer `n`.",
      "Integer `fib(n)`.",
      "0 <= n <= 25",
      [{ input: "n = 6", output: "8" }],
      "fibRec",
      `class Solution {\n    public int fibRec(int n) {\n        return 0;\n    }\n}`,
      [
        { id: "tc1", input: "n = 6", expectedOutput: "8", visible: true },
        { id: "tc2", input: "n = 0", expectedOutput: "0", visible: true },
        { id: "tc3", input: "n = 1", expectedOutput: "1", visible: false }
      ]
    ),

    // Level 7 — Basic OOP (5)
    makeSolSpec(
      "pfq-oop-class", "Create Car Class & Objects", "Basic", "OOP", "Level 7",
      "Given `brand` and `year`, create a `Car` inner object and return `\"<brand> (<year>)\"`.",
      "String `brand` and integer `year`.",
      "Formatted string `\"<brand> (<year>)\"`.",
      "brand is non-empty.",
      [{ input: "brand = \"Toyota\", year = 2024", output: "Toyota (2024)" }],
      "describeCar",
      `class Solution {\n    static class Car {\n        String brand;\n        int year;\n        Car(String brand, int year) { this.brand = brand; this.year = year; }\n        String display() { return ""; }\n    }\n    public String describeCar(String brand, int year) {\n        Car c = new Car(brand, year);\n        return c.display();\n    }\n}`,
      [
        { id: "tc1", input: "brand = \"Toyota\", year = 2024", expectedOutput: "Toyota (2024)", visible: true },
        { id: "tc2", input: "brand = \"Honda\", year = 2022", expectedOutput: "Honda (2022)", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-oop-ctor", "Parameterized Constructor with this", "Basic", "OOP", "Level 7",
      "Use `this.name = name` inside `Person(String name)` and return `\"Hello, <name>\"`.",
      "String `name`.",
      "Greeting string `\"Hello, <name>\"`.",
      "name is non-empty.",
      [{ input: "name = \"Riya\"", output: "Hello, Riya" }],
      "greet",
      `class Solution {\n    static class Person {\n        String name;\n        Person(String name) {\n            // Assign this.name\n        }\n    }\n    public String greet(String name) {\n        Person p = new Person(name);\n        return "Hello, " + p.name;\n    }\n}`,
      [
        { id: "tc1", input: "name = \"Riya\"", expectedOutput: "Hello, Riya", visible: true },
        { id: "tc2", input: "name = \"Dev\"", expectedOutput: "Hello, Dev", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-oop-student", "Student Class with Grade Method", "Basic", "OOP", "Level 7",
      "Given `m1`, `m2`, `m3`, compute the average in a `Student` helper and return `'A'` (>=90), `'B'` (>=75), `'C'` (>=50), or `'F'`.",
      "Three integer marks `m1, m2, m3`.",
      "Char grade.",
      "0 <= m1, m2, m3 <= 100",
      [{ input: "m1 = 90, m2 = 95, m3 = 88", output: "A" }],
      "studentGrade",
      `class Solution {\n    public char studentGrade(int m1, int m2, int m3) {\n        return 'F';\n    }\n}`,
      [
        { id: "tc1", input: "m1 = 90, m2 = 95, m3 = 88", expectedOutput: "A", visible: true },
        { id: "tc2", input: "m1 = 80, m2 = 75, m3 = 75", expectedOutput: "B", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-oop-encap", "BankAccount Encapsulation", "Basic", "Encapsulation", "Level 7",
      "Start with `initial`, deposit `dep` (only if `> 0`), withdraw `wd` (only if `> 0 && wd <= balance`), and return final balance.",
      "Three integers `initial`, `dep`, `wd`.",
      "Final balance integer.",
      "initial >= 0",
      [{ input: "initial = 1000, dep = 500, wd = 300", output: "1200" }],
      "simulateAccount",
      `class Solution {\n    static class BankAccount {\n        private int balance;\n        BankAccount(int initial) { this.balance = initial; }\n        void deposit(int amt) { /* validate amt > 0 */ }\n        void withdraw(int amt) { /* validate 0 < amt <= balance */ }\n        int getBalance() { return balance; }\n    }\n    public int simulateAccount(int initial, int dep, int wd) {\n        BankAccount acc = new BankAccount(initial);\n        acc.deposit(dep);\n        acc.withdraw(wd);\n        return acc.getBalance();\n    }\n}`,
      [
        { id: "tc1", input: "initial = 1000, dep = 500, wd = 300", expectedOutput: "1200", visible: true },
        { id: "tc2", input: "initial = 200, dep = -50, wd = 500", expectedOutput: "200", visible: false }
      ]
    ),
    makeSolSpec(
      "pfq-oop-static", "Static Counter Across Objects", "Basic", "Static", "Level 7",
      "Create `n` instances of an inner `Item` class that increments a counter on each construction, and return the count.",
      "Non-negative integer `n`.",
      "Integer `n`.",
      "0 <= n <= 1000",
      [{ input: "n = 5", output: "5" }],
      "countCreated",
      `class Solution {\n    static class Item {\n        int countIncrement() { return 1; }\n    }\n    public int countCreated(int n) {\n        int count = 0;\n        for (int i = 0; i < n; i++) count += new Item().countIncrement();\n        return count;\n    }\n}`,
      [
        { id: "tc1", input: "n = 5", expectedOutput: "5", visible: true },
        { id: "tc2", input: "n = 0", expectedOutput: "0", visible: false }
      ]
    )
  ];

  const PRACTICE_SPECS_BY_ID = Object.fromEntries(SPECS_LIST.map((s) => [s.id, s]));

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { classifyQuestionSource, PRACTICE_SPECS_LIST: SPECS_LIST, PRACTICE_SPECS_BY_ID };
  }
  if (rootScope) {
    rootScope.DSA_PRACTICE_SPECS = { classifyQuestionSource, PRACTICE_SPECS_BY_ID };
  }
})(typeof window !== "undefined" ? window : globalThis);
