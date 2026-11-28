"use strict";

const path = require("node:path");
const { generateStudyGuidePdf } = require("./learning-coach-pdf-engine");

const FUNDAMENTALS_STRINGS_PDF_CATALOG = Object.freeze([
  {
    id: "pf-pdf-a-to-z",
    categoryId: "programming-fundamentals",
    folder: "fundamentals",
    filename: "fundamentals-a-to-z-complete-guide.pdf",
    url: "/learning-pdfs/fundamentals/fundamentals-a-to-z-complete-guide.pdf",
    title: "Programming Fundamentals — A to Z Programming & Basic Logical Thinking",
    subtitle: "Complete Conceptual & Problem-Solving Guide: Execution, Algorithms, Control Flow, Methods, Arrays, Recursion, Dry Runs & Big-O"
  },
  {
    id: "pf-pdf-java-syntax",
    categoryId: "programming-fundamentals",
    folder: "fundamentals",
    filename: "fundamentals-java-syntax-logic.pdf",
    url: "/learning-pdfs/fundamentals/fundamentals-java-syntax-logic.pdf",
    title: "Programming Fundamentals — Complete Java Syntax Handbook",
    subtitle: "Practical Java Reference: Structure, Types, Casting, Operators, Scanner I/O, Loops, Methods, Arrays, Strings, Math & Errors"
  },
  {
    id: "str-pdf-a-to-z",
    categoryId: "strings",
    folder: "strings",
    filename: "strings-a-to-z-complete-guide.pdf",
    url: "/learning-pdfs/strings/strings-a-to-z-complete-guide.pdf",
    title: "Strings — A to Z Complete Conceptual Guide",
    subtitle: "Immutability, String Pool, Frequency, Palindromes, Anagrams, Two Pointers, Sliding Window, StringBuilder, Matching & Exercises"
  },
  {
    id: "str-pdf-java-syntax",
    categoryId: "strings",
    folder: "strings",
    filename: "strings-java-syntax-guide.pdf",
    url: "/learning-pdfs/strings/strings-java-syntax-guide.pdf",
    title: "Strings — Complete Java Syntax & API Reference",
    subtitle: "Practical Method Guide: length, charAt, substring, equals, compareTo, indexOf, split, replace, StringBuilder, Character & Regex"
  }
]);

const FUNDAMENTALS_STRINGS_PDF_BY_ID = Object.fromEntries(
  FUNDAMENTALS_STRINGS_PDF_CATALOG.map((e) => [e.id, e])
);

function buildFundamentalsAToZSpec() {
  const sections = [
    {
      title: "1. Introduction to Programming & Problem Solving",
      blocks: [
        { type: "subheading", text: "Concept Explanation & Why It Matters" },
        {
          type: "paragraph",
          text: "Programming is the craft of breaking a real-world problem into exact, unambiguous instructions that a computer can execute deterministically. Unlike humans, a computer cannot infer missing steps or guess what you meant. Every successful software system—from search engines to banking ledgers—relies on clear step-by-step logic before a single line of code is typed."
        },
        {
          type: "bullets",
          items: [
            "Determinism: given the same valid input, a well-written program always produces the same output.",
            "Automation & Scale: a loop of 5 lines can grade 5 students or 5 million students with zero fatigue.",
            "Problem-Solving Methodology: (1) Understand constraints and edge cases, (2) Design an algorithm on paper, (3) Dry-run with small inputs, (4) Translate to Java, (5) Test and debug."
          ]
        },
        { type: "subheading", text: "Practice Exercise" },
        { type: "paragraph", text: "Write down the exact steps to find the second largest of 3 numbers without sorting, then test your steps on (10, 10, 5) and (-3, -1, -7)." }
      ]
    },
    {
      title: "2. How a Program Executes (IPO & JVM Architecture)",
      blocks: [
        { type: "subheading", text: "Input -> Process -> Output (IPO) & Compilation" },
        {
          type: "paragraph",
          text: "Every program follows the IPO pipeline: read raw input (keyboard, file, or method arguments), process it in memory using variables, decisions, and loops, and produce output. In Java, source code (.java) is first compiled by javac into platform-independent bytecode (.class), which the Java Virtual Machine (JVM) executes."
        },
        {
          type: "table",
          colRatios: [0.22, 0.42, 0.36],
          headers: ["Layer", "Responsibility", "Concrete Example"],
          rows: [
            ["Source (.java)", "Human-readable Java code", "Solution.java"],
            ["javac Compiler", "Checks syntax & types; outputs bytecode", "javac Solution.java -> Solution.class"],
            ["JVM", "Loads bytecode, verifies safety, executes via JIT", "java Solution"],
            ["JRE vs JDK", "JRE = JVM + standard libs; JDK = JRE + javac/debugger", "Install JDK to compile and run"]
          ]
        },
        {
          type: "callout",
          tone: "warning",
          title: "Common Mistake: Running Without Compiling",
          items: [
            "Editing a .java file and running old .class bytecode without recompiling causes baffling behavior.",
            "In Java, a public class `Main` must live in a file named `Main.java` (exact case match)."
          ]
        }
      ]
    },
    {
      title: "3. Algorithms, Flowcharts & Pseudocode",
      blocks: [
        { type: "subheading", text: "Designing Logic Before Syntax" },
        {
          type: "paragraph",
          text: "An algorithm is a finite, ordered sequence of well-defined operations that solves a problem and terminates. Flowcharts visualize control flow using standard shapes (Oval = Start/End, Parallelogram = I/O, Rectangle = Process, Diamond = Decision), while pseudocode expresses the logic in structured plain English."
        },
        {
          type: "code",
          title: "Pseudocode & Java: Check Whether a Number Is Prime",
          code: `// Pseudocode:
// IF n <= 1 -> NOT PRIME
// FOR d = 2 TO floor(sqrt(n)):
//     IF n % d == 0 -> NOT PRIME
// RETURN PRIME

static boolean isPrime(int n) {
    if (n <= 1) return false;
    for (int d = 2; 1L * d * d <= n; d++) {
        if (n % d == 0) return false;
    }
    return true;
}`
        },
        {
          type: "table",
          colRatios: [0.16, 0.22, 0.34, 0.28],
          headers: ["n", "d tested", "n % d == 0?", "Result"],
          rows: [
            ["1", "-", "n <= 1 guard", "false (not prime)"],
            ["2", "none (2*2 > 2)", "-", "true (prime)"],
            ["15", "2, 3", "15 % 3 == 0", "false (divisible by 3)"],
            ["17", "2, 3, 4", "never 0", "true (prime)"]
          ]
        }
      ]
    },
    {
      title: "4. Variables, Constants, Primitive & Reference Types",
      blocks: [
        { type: "subheading", text: "Memory Storage & Data Representation" },
        {
          type: "paragraph",
          text: "A variable is a named memory slot holding a value of a specific type. A constant (`final` in Java) cannot be reassigned after initialization. Primitive types store raw values directly on the stack/slot, while reference types (Strings, arrays, objects) store a memory reference pointing to an object on the heap."
        },
        {
          type: "table",
          colRatios: [0.15, 0.13, 0.38, 0.34],
          headers: ["Type", "Size", "Range / Purpose", "Declaration Example"],
          rows: [
            ["byte", "1 byte", "-128 to 127", "byte b = 100;"],
            ["short", "2 bytes", "-32,768 to 32,767", "short s = 1200;"],
            ["int", "4 bytes", "-2,147,483,648 to 2,147,483,647", "int count = 42;"],
            ["long", "8 bytes", "Up to ~9.22e18 (suffix L required)", "long dist = 10_000_000_000L;"],
            ["float", "4 bytes", "~7 decimal digits (suffix f)", "float ratio = 0.75f;"],
            ["double", "8 bytes", "~15 decimal digits (default decimal)", "double avg = 92.45;"],
            ["char", "2 bytes", "Single UTF-16 character ('A', '0')", "char grade = 'A';"],
            ["boolean", "1 bit*", "true or false only", "boolean passed = true;"]
          ]
        },
        {
          type: "callout",
          tone: "warning",
          title: "Overflow & Uninitialized Variables",
          items: [
            "Local variables inside methods have NO default value in Java; reading them before assignment fails to compile.",
            "Multiplying two ints like 100000 * 100000 overflows BEFORE widening to long. Write 1L * a * b."
          ]
        }
      ]
    },
    {
      title: "5. Type Conversion, Casting & Operators",
      blocks: [
        { type: "subheading", text: "Widening vs Narrowing & Operator Precedence" },
        {
          type: "paragraph",
          text: "Widening conversion (byte -> short -> int -> long -> float -> double) preserves value automatically. Narrowing conversion ((int) 9.99 -> 9) requires an explicit cast and truncates any fractional part. Understanding operator precedence prevents subtle math and logic errors."
        },
        {
          type: "code",
          title: "Integer Division, Modulo, Casting & Short-Circuiting",
          code: `int total = 17, count = 4;
int intDiv = total / count;            // 4 (fraction discarded!)
double exactDiv = (double) total / count; // 4.25
int remainder = total % count;         // 1
boolean safe = (count != 0) && (total / count > 2); // Short-circuits if count == 0`
        },
        {
          type: "table",
          colRatios: [0.20, 0.35, 0.45],
          headers: ["Priority", "Operators", "Notes"],
          rows: [
            ["1 (Highest)", "(), ++, --, !", "Parentheses make intent unmistakable"],
            ["2", "*, /, %", "Left-to-right; integer / drops remainder"],
            ["3", "+, -", "String + concatenates left-to-right"],
            ["4", "<, <=, >, >=, ==, !=", "Always returns boolean"],
            ["5", "&& then ||", "&& binds tighter than ||; both short-circuit"],
            ["6 (Lowest)", "=, +=, -=, *=, /=", "Right-to-left assignment"]
          ]
        }
      ]
    },
    {
      title: "6. Java Input & Output (System.out & Scanner)",
      blocks: [
        { type: "subheading", text: "Reading User & Competitive Input Cleanly" },
        {
          type: "paragraph",
          text: "Output uses System.out.print (same line), System.out.println (newline), and System.out.printf (formatted decimals/columns). Input commonly uses java.util.Scanner. A classic Java bug occurs when mixing nextInt() with nextLine()."
        },
        {
          type: "code",
          title: "Scanner Newline Pitfall & Fix",
          code: `Scanner sc = new Scanner(System.in);
int age = sc.nextInt();
sc.nextLine();              // Consume leftover '\\n' after the integer!
String fullName = sc.nextLine();
System.out.printf("Student: %s, Age: %d%n", fullName, age);`
        },
        {
          type: "callout",
          tone: "warning",
          title: "Common Scanner Mistake",
          items: [
            "Calling sc.nextLine() immediately after sc.nextInt() reads an empty string \"\" instead of the next line.",
            "Using sc.next() reads only up to the first space, missing multi-word names."
          ]
        }
      ]
    },
    {
      title: "7. Conditional Statements (if, else-if, nested if, switch)",
      blocks: [
        { type: "subheading", text: "Decision Trees & Multi-Way Branching" },
        {
          type: "paragraph",
          text: "Conditional statements route execution down different paths based on boolean expressions. Use if/else-if for ranges (marks >= 90) or multi-variable rules, and switch when matching one expression against discrete constants."
        },
        {
          type: "code",
          title: "Leap Year Guard & Modern Java Switch",
          code: `static boolean isLeapYear(int y) {
    if (y % 400 == 0) return true;
    if (y % 100 == 0) return false;
    return y % 4 == 0;
}

static int daysInMonth(int month, int year) {
    return switch (month) {
        case 1, 3, 5, 7, 8, 10, 12 -> 31;
        case 4, 6, 9, 11 -> 30;
        case 2 -> isLeapYear(year) ? 29 : 28;
        default -> -1;
    };
}`
        },
        {
          type: "bullets",
          items: [
            "Always order else-if ladders from strictest to broadest (e.g., >= 90 before >= 75).",
            "Never put a semicolon right after `if (cond);` — it creates an empty statement and runs the block unconditionally."
          ]
        }
      ]
    },
    {
      title: "8. Loops & Iteration (for, while, do-while, nested loops)",
      blocks: [
        { type: "subheading", text: "Repeating Work Without Duplicating Code" },
        {
          type: "paragraph",
          text: "Iteration is the engine of algorithms. A `for` loop shines when the start, stop, and step are known; a `while` loop fits unknown iteration counts (like peeling digits until n == 0); `do-while` guarantees at least one execution. Nested loops pair an outer index (rows) with an inner index (columns)."
        },
        {
          type: "code",
          title: "Digit Extraction, Palindrome Number & Nested Star Pyramid",
          code: `static boolean isPalindromeNumber(int n) {
    if (n < 0) return false;
    int orig = n, rev = 0;
    while (n > 0) {
        rev = rev * 10 + (n % 10);
        n /= 10;
    }
    return orig == rev;
}

// Nested loop: right triangle of height 4
for (int row = 1; row <= 4; row++) {
    for (int col = 1; col <= row; col++) System.out.print("* ");
    System.out.println();
}`
        },
        {
          type: "table",
          colRatios: [0.14, 0.16, 0.22, 0.24, 0.24],
          headers: ["Step", "n", "n % 10", "rev", "n /= 10"],
          rows: [
            ["Init", "121", "-", "0", "-"],
            ["1", "121", "1", "1", "12"],
            ["2", "12", "2", "12", "1"],
            ["3", "1", "1", "121", "0 (stop)"]
          ]
        }
      ]
    },
    {
      title: "9. Methods, Parameters, Return Values & Scope",
      blocks: [
        { type: "subheading", text: "Modular Decomposition & Pass-by-Value" },
        {
          type: "paragraph",
          text: "Methods split large problems into small, testable units. Each method declares a return type (or `void`), parameter types, and a body. In Java, all arguments are passed by value: reassigning a primitive parameter inside a method does NOT alter the caller's variable, whereas mutating an array's elements via its copied reference DOES modify the shared array."
        },
        {
          type: "code",
          title: "Reusable GCD & LCM Helpers + Variable Scope",
          code: `static int gcd(int a, int b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b != 0) {
        int rem = a % b;
        a = b;
        b = rem;
    }
    return a;
}

static long lcm(int a, int b) {
    if (a == 0 || b == 0) return 0;
    return (1L * Math.abs(a) / gcd(a, b)) * Math.abs(b);
}`
        }
      ]
    },
    {
      title: "10. Arrays & Basic Data Organization",
      blocks: [
        { type: "subheading", text: "Contiguous Fixed-Size Collections" },
        {
          type: "paragraph",
          text: "An array groups N elements of the same type under one name (`int[] nums = new int[N]`), giving O(1) random access via zero-based indices `0 .. nums.length - 1`. Arrays are the stepping stone to sorting, searching, prefix sums, and Strings."
        },
        {
          type: "code",
          title: "Single-Pass Max, Min & Reverse In-Place",
          code: `static int findMax(int[] arr) {
    int best = arr[0];
    for (int i = 1; i < arr.length; i++) {
        if (arr[i] > best) best = arr[i];
    }
    return best;
}

static void reverse(int[] arr) {
    int l = 0, r = arr.length - 1;
    while (l < r) {
        int tmp = arr[l]; arr[l] = arr[r]; arr[r] = tmp;
        l++; r--;
    }
}`
        }
      ]
    },
    {
      title: "11. Basic Recursion & Call Stack",
      blocks: [
        { type: "subheading", text: "Solving Problems by Self-Similar Subproblems" },
        {
          type: "paragraph",
          text: "Recursion breaks a problem of size N into a base case (smallest trivial input) and a recursive step (size N - 1 or N / 2). Every active call allocates a stack frame holding its local parameters and return address."
        },
        {
          type: "code",
          title: "Factorial, Sum(1..N) & Call Stack Trace",
          code: `static long factorial(int n) {
    if (n <= 1) return 1;        // Base case prevents infinite recursion
    return n * factorial(n - 1); // Converges toward base case
}
// Trace factorial(4):
// 4 * factorial(3) -> 4 * (3 * factorial(2)) -> 4 * 3 * 2 * 1 = 24`
        },
        {
          type: "callout",
          tone: "warning",
          title: "Recursion Guardrails",
          items: [
            "Always verify that every recursive call strictly progresses toward the base case.",
            "Deep recursion (N > 10,000) in Java can throw StackOverflowError; prefer loops for linear counting."
          ]
        }
      ]
    },
    {
      title: "12. Logical Problem-Solving Patterns & Dry-Run Methodology",
      blocks: [
        { type: "subheading", text: "How to Think Through Any Beginner Problem" },
        {
          type: "bullets",
          items: [
            "Accumulator Pattern: initialize `sum = 0`, `prod = 1`, or `count = 0` before a loop and update each step.",
            "Extreme-Value Pattern: initialize `max = arr[0]` (or `Integer.MIN_VALUE`), NEVER `0` (fails on all-negative inputs).",
            "Digit-Peeling Pattern: `digit = n % 10` then `n /= 10` processes an integer right-to-left.",
            "Dry-Run Table Pattern: list every variable as a column and step row-by-row on a 4-element or 3-digit input before running."
          ]
        },
        {
          type: "code",
          title: "Worked Pattern: Armstrong Number Check (153 -> 1^3 + 5^3 + 3^3 = 153)",
          code: `static boolean isArmstrong(int n) {
    if (n < 0) return false;
    int digits = String.valueOf(n).length();
    int cur = n, sum = 0;
    while (cur > 0) {
        int d = cur % 10;
        sum += (int) Math.pow(d, digits);
        cur /= 10;
    }
    return sum == n;
}`
        }
      ]
    },
    {
      title: "13. Debugging & Common Beginner Mistakes",
      blocks: [
        {
          type: "table",
          colRatios: [0.22, 0.36, 0.42],
          headers: ["Category", "Typical Bug", "Diagnosis & Fix"],
          rows: [
            ["Compile-Time", "Missing `;`, wrong type, mismatched `{}`", "Fix the FIRST compiler error first; later ones often cascade"],
            ["Runtime", "ArrayIndexOutOfBounds / ArithmeticException", "Check `i < arr.length` (not `<=`) and guard `/ 0`"],
            ["Logical", "Loop runs 1 too many or 1 too few times", "Dry-run n = 0, n = 1, and n = 2 by hand"],
            ["Overflow", "Product/sum wraps negative", "Use `long` and `1L *` before multiplication"]
          ]
        }
      ]
    },
    {
      title: "14. Time & Space Complexity Fundamentals (Big-O)",
      blocks: [
        { type: "subheading", text: "Measuring Scalability Beyond Wall-Clock Seconds" },
        {
          type: "paragraph",
          text: "Time complexity measures how the number of basic operations grows as input size N scales. Space complexity measures extra memory allocated beyond the input itself. Asymptotic Big-O ignores constant factors (2N + 5 -> O(N)) and focuses on the dominant term."
        },
        {
          type: "table",
          colRatios: [0.16, 0.28, 0.28, 0.28],
          headers: ["Big-O", "Name", "Max N for ~1s (Java)", "Typical Code Pattern"],
          rows: [
            ["O(1)", "Constant", "Any N", "Formula, array index, swap"],
            ["O(log N)", "Logarithmic", "N <= 10^18", "Halving N each step, Binary Search"],
            ["O(sqrt(N))", "Square Root", "N <= 10^12", "Divisor / prime check up to sqrt(N)"],
            ["O(N)", "Linear", "N <= 10^7", "Single loop over N elements"],
            ["O(N log N)", "Linearithmic", "N <= 10^6", "Arrays.sort, Merge Sort"],
            ["O(N^2)", "Quadratic", "N <= 5,000", "Nested loops 0..N-1"],
            ["O(2^N)", "Exponential", "N <= 25", "Naive recursive Fibonacci"]
          ]
        }
      ]
    },
    {
      title: "15. Progressive Practice Exercises & Revision Summary",
      blocks: [
        {
          type: "table",
          colRatios: [0.16, 0.34, 0.50],
          headers: ["Tier", "Problem", "Key Concept & Expected Complexity"],
          rows: [
            ["Beginner", "Swap 2 numbers without temp (or with temp)", "Variables & assignment; O(1) time, O(1) space"],
            ["Beginner", "Check Leap Year & Days in Month", "Precedence + switch; O(1) time"],
            ["Intermediate", "Count Digits, Reverse, Palindrome, Armstrong", "Modulo % 10 & division / 10; O(log10 N)"],
            ["Intermediate", "Print All Divisors & Prime Factorization", "Loop up to sqrt(N); O(sqrt(N))"],
            ["Intermediate", "Euclidean GCD & LCM", "Repeated modulo; O(log(min(a,b)))"],
            ["Advanced", "Hollow Pyramid & Diamond Patterns", "Nested loops + spacing math; O(N^2)"],
            ["Advanced", "Recursive Power(x, n) via Binary Exponentiation", "Base case n==0 + squaring; O(log N)"]
          ]
        },
        {
          type: "callout",
          tone: "info",
          title: "Pre-Arrays Readiness Checklist",
          items: [
            "Can you trace a while loop and a nested for loop on paper without running code?",
            "Do you instinctively guard n <= 0, Integer.MAX_VALUE overflow, and int/int truncation?",
            "Can you write clean static helper methods and estimate O(1), O(log N), O(N), and O(N^2)?"
          ]
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Programming Fundamentals — A to Z Programming & Basic Logical Thinking",
      shortTitle: "Fundamentals — A to Z Guide",
      subtitle: "Comprehensive Conceptual & Problem-Solving Guide: Execution, Algorithms, Control Flow, Methods, Arrays, Recursion, Dry Runs & Big-O",
      category: "01. Programming Fundamentals — Level 1",
      level: "Beginner -> Foundation Complete",
      topicSummary: "15 Deep Chapters | Dry-Run Tables | Big-O Orders | Progressive Exercises",
      keywords: ["Programming Fundamentals", "Algorithms", "Flowcharts", "Java", "Loops", "Recursion", "Big-O", "DSAverse"],
      highlights: [
        "Every major concept structured with explanation, why it matters, syntax, worked examples, dry runs, and mistakes.",
        "Covers IPO, JVM/JDK, flowcharts/pseudocode, primitives, overflow, operators, I/O, conditionals, loops, methods, arrays & recursion.",
        "Includes Big-O scale table, debugging methodology, and progressive exercises from beginner to foundation mastery."
      ]
    },
    sections
  };
}

function buildFundamentalsJavaSyntaxSpec() {
  const sections = [
    {
      title: "1. Java Program & Class Structure + main() Method",
      blocks: [
        {
          type: "paragraph",
          text: "Every Java program is organized inside classes. Execution begins at `public static void main(String[] args)`. Imports (`import java.util.*;`) appear at the top before the class declaration."
        },
        {
          type: "code",
          title: "Standard DSAverse / LeetCode-Ready Java Template",
          code: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (sc.hasNextInt()) {
            int n = sc.nextInt();
            System.out.println("Input: " + n);
        }
    }
}`
        }
      ]
    },
    {
      title: "2. Variables, Constants & Data Types Quick Reference",
      blocks: [
        {
          type: "code",
          title: "All 8 Primitives, final Constants & String",
          code: `final int MAX_N = 100_000;
byte b = 12;
short s = 300;
int count = 42;
long total = 10_000_000_000L;
float f = 3.14f;
double avg = 95.75;
char letter = 'K';
boolean isValid = true;
String label = "DSAverse";`
        }
      ]
    },
    {
      title: "3. Type Conversion & Casting",
      blocks: [
        {
          type: "code",
          title: "Implicit Widening, Explicit Narrowing & Char-Int Math",
          code: `int a = 7, b = 2;
double d1 = a;             // 7.0 (widening)
double d2 = (double) a / b; // 3.5 (cast BEFORE division!)
int trunc = (int) 8.99;    // 8 (narrowing truncates toward 0)
int alphaIdx = 'd' - 'a';  // 3 (char arithmetic)
char back = (char) ('a' + 3); // 'd'`
        }
      ]
    },
    {
      title: "4. Operators Reference",
      blocks: [
        {
          type: "code",
          title: "Arithmetic, Modulo, Relational, Logical, Ternary & Bitwise",
          code: `int x = 15, y = 4;
int q = x / y;             // 3
int r = x % y;             // 3
x += 5;                    // 20
boolean ok = (x >= 10) && (y != 0);
String tag = (x % 2 == 0) ? "Even" : "Odd";
boolean isOddBit = (x & 1) == 1; // Bitwise AND parity check`
        }
      ]
    },
    {
      title: "5. Input & Output with Scanner & printf",
      blocks: [
        {
          type: "code",
          title: "Reading Tokens, Lines & Arrays",
          code: `Scanner sc = new Scanner(System.in);
int n = sc.nextInt();
double rate = sc.nextDouble();
sc.nextLine(); // Clear trailing newline!
String line = sc.nextLine();
System.out.printf("n=%d, rate=%.2f, line=%s%n", n, rate, line);`
        }
      ]
    },
    {
      title: "6. Conditionals: if / else-if / else / switch",
      blocks: [
        {
          type: "code",
          title: "Branching Templates",
          code: `int score = 84;
if (score >= 90) {
    System.out.println("A");
} else if (score >= 75) {
    System.out.println("B");
} else {
    System.out.println("C");
}

char op = '*';
switch (op) {
    case '+': System.out.println(10 + 5); break;
    case '-': System.out.println(10 - 5); break;
    case '*': System.out.println(10 * 5); break;
    default:  System.out.println("Unknown");
}`
        }
      ]
    },
    {
      title: "7. Loops: for, while, do-while & Nested Loops",
      blocks: [
        {
          type: "code",
          title: "All Loop Idioms + break / continue",
          code: `for (int i = 0; i < 5; i++) {
    if (i == 2) continue; // Skip 2
    if (i == 4) break;    // Stop at 4
    System.out.print(i + " "); // 0 1 3
}

int n = 456, sum = 0;
while (n > 0) {
    sum += n % 10;
    n /= 10;
}

int choice = 0;
do {
    choice++;
} while (choice < 1);`
        }
      ]
    },
    {
      title: "8. Methods, Parameters, Return Values & Overloading",
      blocks: [
        {
          type: "code",
          title: "Method Signatures & Overloading",
          code: `static int maxOf(int a, int b) {
    return (a >= b) ? a : b;
}
static int maxOf(int a, int b, int c) {
    return maxOf(maxOf(a, b), c);
}
static void printTable(int n) {
    for (int i = 1; i <= 10; i++) {
        System.out.println(n + " x " + i + " = " + (n * i));
    }
}`
        }
      ]
    },
    {
      title: "9. Arrays, Strings & Math Utilities in Java",
      blocks: [
        {
          type: "code",
          title: "Essential Arrays, String & Math Methods",
          code: `int[] arr = {5, 2, 9, 1};
Arrays.sort(arr);                    // [1, 2, 5, 9]
System.out.println(Arrays.toString(arr));

String s = "DSAverse";
System.out.println(s.length() + " " + s.charAt(0));

int hi = Math.max(10, 25);           // 25
int lo = Math.min(10, 25);           // 10
int dist = Math.abs(-14);            // 14
int root = (int) Math.sqrt(49);      // 7`
        }
      ]
    },
    {
      title: "10. Recursion Syntax & Common LeetCode Java Patterns",
      blocks: [
        {
          type: "code",
          title: "Recursive Power & Two-Pointer Array Template",
          code: `static double fastPow(double x, long n) {
    if (n == 0) return 1.0;
    if (n < 0) return 1.0 / fastPow(x, -n);
    double half = fastPow(x, n / 2);
    return (n % 2 == 0) ? half * half : half * half * x;
}

static boolean twoSumSorted(int[] a, int target) {
    int l = 0, r = a.length - 1;
    while (l < r) {
        int s = a[l] + a[r];
        if (s == target) return true;
        if (s < target) l++; else r--;
    }
    return false;
}`
        }
      ]
    },
    {
      title: "11. Common Compilation Errors, Beginner Mistakes & Syntax Exercises",
      blocks: [
        {
          type: "table",
          colRatios: [0.30, 0.35, 0.35],
          headers: ["Compiler / Runtime Message", "Likely Cause", "Exact Fix"],
          rows: [
            ["';' expected", "Missing semicolon at statement end", "Add `;` on the flagged or previous line"],
            ["cannot find symbol", "Typo in variable/method or missing import", "Check spelling & add `import java.util.*;`"],
            ["possible lossy conversion", "Assigning double/long to int without cast", "Use `(int)` cast or change variable to `long`/`double`"],
            ["non-static method cannot be referenced from static context", "Calling instance method directly from `main`", "Add `static` to helper method or instantiate class"],
            ["ArrayIndexOutOfBoundsException", "Accessed index `< 0` or `>= arr.length`", "Use `< arr.length`, never `<= arr.length`"]
          ]
        },
        {
          type: "bullets",
          items: [
            "Exercise 1: Write a method `static int countVowels(String s)` using a `for` loop and `switch`.",
            "Exercise 2: Write `static int[] prefixSums(int[] a)` returning cumulative sums.",
            "Exercise 3: Write `static int sumDigitsRec(int n)` using recursion with base case `n == 0`."
          ]
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Programming Fundamentals — Complete Java Syntax Handbook",
      shortTitle: "Fundamentals — Java Syntax",
      subtitle: "Quick-Reference Java Guide: Structure, Types, Operators, I/O, Loops, Methods, Arrays, Strings, Math & Compilation Guards",
      category: "01. Programming Fundamentals — Level 2",
      level: "Beginner -> Intermediate",
      topicSummary: "11 Syntax Modules | LeetCode Java Patterns | Compilation Error Reference",
      keywords: ["Java Syntax", "main", "Scanner", "Loops", "Methods", "Arrays", "Math", "DSAverse"],
      highlights: [
        "Complete Java syntax reference organized for fast lookup during coding practice.",
        "Includes Math utilities, Arrays/Strings basics, recursion syntax, and common LeetCode patterns.",
        "Tables of exact Java compiler error messages and how to fix them immediately."
      ]
    },
    sections
  };
}

function buildStringsAToZSpec() {
  const sections = [
    {
      title: "1. Introduction to Strings & Java Representation",
      blocks: [
        { type: "subheading", text: "What Is a String?" },
        {
          type: "paragraph",
          text: "A String is an ordered sequence of characters used to represent words, sentences, identifiers, and serialized data. In Java, `java.lang.String` is a first-class reference object (unlike C's null-terminated `char*`), indexed from `0` to `s.length() - 1`."
        },
        {
          type: "table",
          colRatios: [0.22, 0.38, 0.40],
          headers: ["Concept", "Java Syntax", "Key Detail"],
          rows: [
            ["char vs String", "char c = 'A'; vs String s = \"A\";", "char is 2-byte primitive; String is an immutable object"],
            ["Length", "s.length()", "Method with parentheses (arrays use arr.length)"],
            ["Empty vs Null", "\"\" vs null", "\"\" has length 0; null throws NullPointerException"]
          ]
        }
      ]
    },
    {
      title: "2. String Immutability & The String Constant Pool",
      blocks: [
        { type: "subheading", text: "Why Java Strings Cannot Be Modified In-Place" },
        {
          type: "paragraph",
          text: "Once a `String` object is created, its internal character buffer is never modified. String literals (`\"dsa\"`) are interned in the String Constant Pool so identical literals share one object. Calling `new String(\"dsa\")` bypasses the pool and allocates a new Heap object."
        },
        {
          type: "code",
          title: "Reference Equality (==) vs Content Equality (.equals)",
          code: `String a = "DSAverse";
String b = "DSAverse";
String c = new String("DSAverse");

System.out.println(a == b);      // true  (same String Pool reference)
System.out.println(a == c);      // false (different Heap object!)
System.out.println(a.equals(c)); // true  (identical character content)`
        },
        {
          type: "callout",
          tone: "warning",
          title: "Golden Rule of Java String Comparison",
          items: [
            "NEVER use `==` to compare String values; ALWAYS use `a.equals(b)` or `Objects.equals(a, b)`.",
            "Write `\"yes\".equals(ans)` when `ans` might be null to avoid NullPointerException."
          ]
        }
      ]
    },
    {
      title: "3. String Traversal, Character Access & char[] Arrays",
      blocks: [
        {
          type: "paragraph",
          text: "You can traverse a String either with `s.charAt(i)` in O(1) per character or by converting to a mutable `char[]` with `s.toCharArray()` when in-place swaps or enhanced for-each loops are needed."
        },
        {
          type: "code",
          title: "Count Vowels & Convert Case Manually",
          code: `static int countVowels(String s) {
    int count = 0;
    for (int i = 0; i < s.length(); i++) {
        char ch = Character.toLowerCase(s.charAt(i));
        if (ch == 'a' || ch == 'e' || ch == 'i' || ch == 'o' || ch == 'u') {
            count++;
        }
    }
    return count;
}`
        }
      ]
    },
    {
      title: "4. Character Frequency Counting (int[26], int[128], HashMap)",
      blocks: [
        { type: "subheading", text: "Turning Text into Counts in O(n)" },
        {
          type: "paragraph",
          text: "Frequency counting powers anagram detection, first unique character, ransom note, and permutation checks. Choose `int[26]` for lowercase English (`c - 'a'`), `int[128]` for ASCII, and `HashMap<Character, Integer>` for arbitrary Unicode."
        },
        {
          type: "code",
          title: "First Non-Repeating Character (LeetCode #387 Pattern)",
          code: `static int firstUniqChar(String s) {
    int[] freq = new int[26];
    for (int i = 0; i < s.length(); i++) freq[s.charAt(i) - 'a']++;
    for (int i = 0; i < s.length(); i++) {
        if (freq[s.charAt(i) - 'a'] == 1) return i;
    }
    return -1;
}`
        }
      ]
    },
    {
      title: "5. Palindromes & Two-Pointer Techniques",
      blocks: [
        { type: "subheading", text: "Converging Ends & Expand-Around-Center" },
        {
          type: "paragraph",
          text: "Two pointers (`left = 0`, `right = n - 1`) check palindromes and reverse char arrays in O(n) time and O(1) extra space. For finding the longest palindromic substring, expand outward from all `2n - 1` centers (odd `i, i` and even `i, i + 1`)."
        },
        {
          type: "code",
          title: "Valid Alphanumeric Palindrome (Skip Non-Alphanumeric)",
          code: `static boolean isValidPalindrome(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) {
        while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;
        while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;
        if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r))) {
            return false;
        }
        l++; r--;
    }
    return true;
}`
        }
      ]
    },
    {
      title: "6. Anagrams & HashMap-Based String Patterns",
      blocks: [
        {
          type: "paragraph",
          text: "Two strings are anagrams if they share identical character multisets. To group anagrams together (`Group Anagrams`), build a canonical key—either the sorted string or a 26-count signature—and store lists in a `HashMap<String, List<String>>`."
        },
        {
          type: "code",
          title: "O(n * k) Canonical Frequency Key for Grouping Anagrams",
          code: `static String freqKey(String word) {
    int[] cnt = new int[26];
    for (char c : word.toCharArray()) cnt[c - 'a']++;
    StringBuilder sb = new StringBuilder();
    for (int v : cnt) sb.append('#').append(v);
    return sb.toString();
}`
        }
      ]
    },
    {
      title: "7. Substrings vs Subsequences & Sliding Window",
      blocks: [
        { type: "subheading", text: "Contiguous vs Order-Preserving" },
        {
          type: "bullets",
          items: [
            "Substring: MUST be contiguous (`\"abc\"` in `\"xabcy\"`). A string of length n has `n*(n+1)/2` non-empty substrings.",
            "Subsequence: preserves relative order, can skip characters (`\"ace\"` in `\"abcde\"`). A string has `2^n` subsequences.",
            "Sliding Window: maintains `[left .. right]` with O(n) total pointer movement for contiguous substring problems."
          ]
        },
        {
          type: "code",
          title: "Sliding Window: Longest Substring Without Repeating Characters",
          code: `static int lengthOfLongestSubstring(String s) {
    int[] last = new int[128];
    Arrays.fill(last, -1);
    int left = 0, best = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        if (last[c] >= left) left = last[c] + 1;
        last[c] = right;
        best = Math.max(best, right - left + 1);
    }
    return best;
}`
        }
      ]
    },
    {
      title: "8. StringBuilder, Parsing & Conversion",
      blocks: [
        {
          type: "paragraph",
          text: "Concatenating `ans += ch` inside a loop of length N copies `1 + 2 + ... + N = O(N^2)` characters. `StringBuilder` uses a resizable internal array to append in amortized O(1) time, yielding O(N) total."
        },
        {
          type: "code",
          title: "Run-Length String Compression with StringBuilder",
          code: `static String compress(String s) {
    if (s.isEmpty()) return "";
    StringBuilder sb = new StringBuilder();
    int i = 0;
    while (i < s.length()) {
        char c = s.charAt(i);
        int j = i;
        while (j < s.length() && s.charAt(j) == c) j++;
        sb.append(c).append(j - i);
        i = j;
    }
    return sb.toString();
}`
        }
      ]
    },
    {
      title: "9. Pattern Matching & Classic String Algorithms",
      blocks: [
        {
          type: "table",
          colRatios: [0.22, 0.38, 0.40],
          headers: ["Algorithm", "Core Idea", "Time & Space"],
          rows: [
            ["Brute Force Match", "Check pattern at each text index i", "O(n * m) time, O(1) space"],
            ["KMP (LPS Array)", "Precompute longest proper prefix == suffix to avoid re-scanning text", "O(n + m) time, O(m) space"],
            ["Rabin-Karp", "Rolling polynomial hash compares hashes in O(1) before verifying chars", "O(n + m) avg, O(1) extra"],
            ["Z-Algorithm", "Z[i] = length of longest substring at i matching prefix", "O(n + m) time, O(n + m) space"]
          ]
        }
      ]
    },
    {
      title: "10. Common String Mistakes, Dry Runs & Progressive Exercises",
      blocks: [
        {
          type: "table",
          colRatios: [0.28, 0.34, 0.38],
          headers: ["Pitfall", "Broken Code", "Correct Code"],
          rows: [
            ["Comparing with ==", "if (s == \"ok\")", "if (\"ok\".equals(s))"],
            ["O(n^2) loop concat", "res += s.charAt(i);", "sb.append(s.charAt(i));"],
            ["split(\".\") regex", "ip.split(\".\")", "ip.split(\"\\\\.\")"],
            ["Empty/null guard missing", "s.charAt(0)", "if (s == null || s.isEmpty()) return ...;"]
          ]
        },
        {
          type: "bullets",
          items: [
            "Beginner: Reverse Words in a String (`trim()` + `split(\"\\\\s+\")`, or two-pointer scan).",
            "Intermediate: Longest Repeating Character Replacement (`int[26]` + Sliding Window).",
            "Advanced: Minimum Window Substring & Edit Distance (2D DP)."
          ]
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Strings — A to Z Complete Conceptual Guide",
      shortTitle: "Strings — A to Z Guide",
      subtitle: "Immutability, String Pool, Frequency, Palindromes, Anagrams, Two Pointers, Sliding Window, StringBuilder, Matching & Exercises",
      category: "03. Strings — Level 1",
      level: "Beginner -> Interview Ready",
      topicSummary: "10 Comprehensive Chapters | Java Patterns | KMP/Rabin-Karp | Exercises",
      keywords: ["Strings", "Immutability", "String Pool", "Two Pointers", "Sliding Window", "StringBuilder", "KMP", "DSAverse"],
      highlights: [
        "Deep coverage of Java String memory model (String Pool vs Heap) and O(n^2) concatenation trap.",
        "Complete pattern walkthroughs: Frequency arrays, Palindromes, Anagrams, Sliding Window, and Subsequences.",
        "Covers KMP/Rabin-Karp/Z-Algorithm overview, common pitfalls, and beginner-to-advanced exercises."
      ]
    },
    sections
  };
}

function buildStringsJavaSyntaxSpec() {
  const sections = [
    {
      title: "1. Declaration, Constructors & Core Inspection (length, charAt, substring)",
      blocks: [
        {
          type: "code",
          title: "Creating & Slicing Strings",
          code: `String s1 = "Algorithm";
String s2 = new String(new char[]{'D', 'S', 'A'});
int len = s1.length();          // 9
char ch = s1.charAt(0);         // 'A'
String tail = s1.substring(4);  // "rithm"
String slice = s1.substring(0, 4); // "Algo" (end index exclusive)`
        }
      ]
    },
    {
      title: "2. Equality & Ordering (equals, equalsIgnoreCase, compareTo)",
      blocks: [
        {
          type: "code",
          title: "Content Comparison & Lexicographical Sort Order",
          code: `String a = "Java", b = "java";
boolean eq = a.equals(b);            // false
boolean eqCI = a.equalsIgnoreCase(b); // true
int cmp = "apple".compareTo("apricot"); // negative ('p' < 'r')`
        }
      ]
    },
    {
      title: "3. Searching & Boundary Checks (indexOf, lastIndexOf, contains, startsWith, endsWith)",
      blocks: [
        {
          type: "code",
          title: "Substrings & Prefix/Suffix Predicates",
          code: `String path = "/api/learning-pdfs/strings";
boolean has = path.contains("pdfs");     // true
int firstSlash = path.indexOf('/');      // 0
int fromIdx = path.indexOf('/', 1);      // 4
int lastSlash = path.lastIndexOf('/');   // 18
boolean isApi = path.startsWith("/api"); // true
boolean isStr = path.endsWith("strings"); // true`
        }
      ]
    },
    {
      title: "4. Replace, Split, Trim & Strip (Including Regex Basics)",
      blocks: [
        {
          type: "code",
          title: "Cleaning & Tokenizing Text Safely",
          code: `String raw = "   hello   world   ";
String t1 = raw.trim();                // Removes <= U+0020
String t2 = raw.strip();               // Unicode-aware trim (Java 11+)
String[] words = t2.split("\\\\s+");   // ["hello", "world"]
String lit = "a.b.c".replace(".", "-");      // "a-b-c" (literal!)
String rx = "a1b2c".replaceAll("\\\\d", ""); // "abc" (regex!)`
        },
        {
          type: "callout",
          tone: "warning",
          title: "Regex Trap in split() and replaceAll()",
          items: [
            "`.` in regex matches ANY character. Always escape dots: `ip.split(\"\\\\.\")`.",
            "Calling `split(\" \")` on double spaces produces empty `\"\"` tokens; use `trim().split(\"\\\\s+\")`."
          ]
        }
      ]
    },
    {
      title: "5. Conversion Patterns (toCharArray, String.valueOf, Integer.parseInt)",
      blocks: [
        {
          type: "code",
          title: "Converting Between String, char[], int & Character Utilities",
          code: `char[] arr = "cba".toCharArray();
Arrays.sort(arr);
String sorted = new String(arr);        // "abc"
String numStr = String.valueOf(2026);   // "2026"
int parsed = Integer.parseInt("2026");  // 2026

char c = '7';
boolean isDig = Character.isDigit(c);   // true
boolean isLet = Character.isLetter('A'); // true
boolean isAlnum = Character.isLetterOrDigit(c); // true
int val = c - '0';                      // 7`
        }
      ]
    },
    {
      title: "6. StringBuilder Complete API (append, delete, deleteCharAt, reverse, setCharAt)",
      blocks: [
        {
          type: "code",
          title: "Mutable String Building in LeetCode Solutions",
          code: `StringBuilder sb = new StringBuilder("DSA");
sb.append("verse");        // "DSAverse"
sb.insert(3, "-");         // "DSA-verse"
sb.setCharAt(3, ':');      // "DSA:verse"
sb.deleteCharAt(3);        // "DSAverse"
sb.delete(3, 8);           // "DSA"
sb.reverse();              // "ASD"
String finalStr = sb.toString();`
        }
      ]
    },
    {
      title: "7. LeetCode-Specific Java String Syntax Cheat Sheet",
      blocks: [
        {
          type: "table",
          colRatios: [0.30, 0.38, 0.32],
          headers: ["Task", "Idiomatic Java Snippet", "Complexity"],
          rows: [
            ["Sort characters of String", "char[] c = s.toCharArray(); Arrays.sort(c);", "O(n log n)"],
            ["Build string in loop", "StringBuilder sb = new StringBuilder(n);", "O(n)"],
            ["Lowercase frequency map", "int[] f = new int[26]; f[c - 'a']++;", "O(n), O(1) space"],
            ["Join string array", "String.join(\" \", words);", "O(total chars)"],
            ["Check empty safely", "if (s == null || s.isEmpty())", "O(1)"]
          ]
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Strings — Complete Java Syntax & API Reference",
      shortTitle: "Strings — Java Syntax",
      subtitle: "Practical Reference for length, charAt, substring, equals, compareTo, indexOf, split, replace, StringBuilder, Character & Regex",
      category: "03. Strings — Level 2",
      level: "Beginner -> Interview Ready",
      topicSummary: "7 Practical API Modules | Character & Regex Reference | LeetCode Idioms",
      keywords: ["Java String API", "StringBuilder", "Character", "Regex", "split", "substring", "DSAverse"],
      highlights: [
        "Every core String and StringBuilder method documented with exact signatures and runnable Java examples.",
        "Covers Character.isLetterOrDigit, toCharArray, String.valueOf, Integer.parseInt, and regex split traps.",
        "Includes a LeetCode-specific Java String idiom cheat sheet."
      ]
    },
    sections
  };
}

async function generateFundamentalsAndStringsPdfs({
  outputBaseDir = path.join(__dirname, "public", "learning-pdfs")
} = {}) {
  const pfDir = path.join(outputBaseDir, "fundamentals");
  const strDir = path.join(outputBaseDir, "strings");

  const r1 = await generateStudyGuidePdf(buildFundamentalsAToZSpec(), path.join(pfDir, FUNDAMENTALS_STRINGS_PDF_CATALOG[0].filename));
  const r2 = await generateStudyGuidePdf(buildFundamentalsJavaSyntaxSpec(), path.join(pfDir, FUNDAMENTALS_STRINGS_PDF_CATALOG[1].filename));
  const r3 = await generateStudyGuidePdf(buildStringsAToZSpec(), path.join(strDir, FUNDAMENTALS_STRINGS_PDF_CATALOG[2].filename));
  const r4 = await generateStudyGuidePdf(buildStringsJavaSyntaxSpec(), path.join(strDir, FUNDAMENTALS_STRINGS_PDF_CATALOG[3].filename));

  return [
    { ...FUNDAMENTALS_STRINGS_PDF_CATALOG[0], ...r1 },
    { ...FUNDAMENTALS_STRINGS_PDF_CATALOG[1], ...r2 },
    { ...FUNDAMENTALS_STRINGS_PDF_CATALOG[2], ...r3 },
    { ...FUNDAMENTALS_STRINGS_PDF_CATALOG[3], ...r4 }
  ];
}

module.exports = {
  FUNDAMENTALS_STRINGS_PDF_CATALOG,
  FUNDAMENTALS_STRINGS_PDF_BY_ID,
  buildFundamentalsAToZSpec,
  buildFundamentalsJavaSyntaxSpec,
  buildStringsAToZSpec,
  buildStringsJavaSyntaxSpec,
  generateFundamentalsAndStringsPdfs
};
