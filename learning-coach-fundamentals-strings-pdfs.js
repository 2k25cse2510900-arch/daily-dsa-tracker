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
    title: "Programming Fundamentals A to Z: Complete Guide",
    subtitle: "Level 1 · Execution Model, Algorithms, Variables, Control Flow, Functions, Arrays, Recursion, Debugging & Complexity"
  },
  {
    id: "pf-pdf-java-syntax",
    categoryId: "programming-fundamentals",
    folder: "fundamentals",
    filename: "fundamentals-java-syntax-logic.pdf",
    url: "/learning-pdfs/fundamentals/fundamentals-java-syntax-logic.pdf",
    title: "Basic Logic & Java Syntax — Fundamentals Guide",
    subtitle: "Level 2 · Java Structure, main(), Types, Casting, Operators, I/O, Conditionals, Loops, Methods, Arrays & Recursion"
  },
  {
    id: "str-pdf-a-to-z",
    categoryId: "strings",
    folder: "strings",
    filename: "strings-a-to-z-complete-guide.pdf",
    url: "/learning-pdfs/strings/strings-a-to-z-complete-guide.pdf",
    title: "Strings A to Z: Complete Learning Guide",
    subtitle: "Level 1 · Immutability, String Pool, Comparison, Frequency, Palindromes, Anagrams, Two Pointers, Sliding Window & Algorithms"
  },
  {
    id: "str-pdf-java-syntax",
    categoryId: "strings",
    folder: "strings",
    filename: "strings-java-syntax-guide.pdf",
    url: "/learning-pdfs/strings/strings-java-syntax-guide.pdf",
    title: "Java String Syntax & Practical Methods Guide",
    subtitle: "Level 2 · Declaration, Constructors, length/charAt/substring, equals/compareTo, Search, Replace, Split, StringBuilder & Pitfalls"
  }
]);

const FUNDAMENTALS_STRINGS_PDF_BY_ID = Object.fromEntries(
  FUNDAMENTALS_STRINGS_PDF_CATALOG.map((e) => [e.id, e])
);

function buildFundamentalsAToZSpec() {
  const sections = [
    {
      title: "1. What Programming Is & Why It Exists",
      blocks: [
        {
          type: "paragraph",
          text: "Programming is the discipline of translating human problem-solving steps into an exact sequence of instructions that a computer can execute deterministically. Computers excel at repeating millions of arithmetic and logical operations per second without fatigue, but they cannot guess intent: every ambiguity in logic produces a bug."
        },
        {
          type: "bullets",
          items: [
            "Automation: replace repetitive manual work (payroll, grading, search) with reliable repeatable logic.",
            "Scale: process 10 records or 10 million records using the same loop and data representation.",
            "Precision: express rules unambiguously so every valid input produces a predictable output."
          ]
        }
      ]
    },
    {
      title: "2. How Programs Execute (IPO & JVM Pipeline)",
      blocks: [
        {
          type: "paragraph",
          text: "Every program follows the Input -> Processing -> Output (IPO) model. You read input from a user, file, or network; transform it in memory using variables, conditions, and loops; and emit output to the console, UI, or storage."
        },
        {
          type: "table",
          colRatios: [0.22, 0.38, 0.40],
          headers: ["Component", "Role", "Example"],
          rows: [
            ["Source Code (.java)", "Human-readable Java instructions", "HelloWorld.java"],
            ["Compiler (javac)", "Checks syntax/types and emits bytecode", "javac HelloWorld.java -> .class"],
            ["JVM", "Executes bytecode on any OS (Write Once, Run Anywhere)", "java HelloWorld"],
            ["JDK vs JRE", "JDK = Compiler + Tools + JRE; JRE = Libraries + JVM", "Developers install JDK"]
          ]
        }
      ]
    },
    {
      title: "3. Algorithms, Flowcharts & Pseudocode",
      blocks: [
        {
          type: "paragraph",
          text: "An algorithm is a finite, step-by-step procedure that solves a well-defined problem. Before writing Java syntax, strong engineers design the algorithm using flowcharts (visual decision/loop diagrams) or pseudocode (plain-English structured steps)."
        },
        {
          type: "code",
          title: "Pseudocode Example: Find Maximum of Three Numbers",
          code: `INPUT a, b, c
SET maxVal = a
IF b > maxVal THEN maxVal = b
IF c > maxVal THEN maxVal = c
OUTPUT maxVal`
        },
        {
          type: "bullets",
          items: [
            "Flowchart symbols: Oval = Start/End, Parallelogram = Input/Output, Rectangle = Process, Diamond = Decision (Yes/No).",
            "Good algorithms are finite (must terminate), unambiguous, and handle boundary inputs (0, negative, single item)."
          ]
        }
      ]
    },
    {
      title: "4. Variables, Constants & Data Types",
      blocks: [
        {
          type: "paragraph",
          text: "A variable is a named storage location in memory whose value can change during execution. A constant (declared with `final` in Java) is a named value that cannot be reassigned once initialized."
        },
        {
          type: "table",
          colRatios: [0.16, 0.14, 0.36, 0.34],
          headers: ["Type", "Size", "Range / Purpose", "Example"],
          rows: [
            ["byte / short", "1B / 2B", "Small integers (-128..127 / -32768..32767)", "byte age = 21;"],
            ["int", "4 bytes", "Default integers (-2.14e9 .. +2.14e9)", "int count = 100;"],
            ["long", "8 bytes", "Large integers (> 2e9), suffix L", "long sum = 100000L * 100000L;"],
            ["float / double", "4B / 8B", "Decimals (use double by default)", "double avg = 87.5;"],
            ["char", "2 bytes", "Single Unicode character in single quotes", "char grade = 'A';"],
            ["boolean", "1 bit*", "Logical true or false", "boolean isPrime = true;"]
          ]
        },
        {
          type: "callout",
          tone: "warning",
          title: "Integer Overflow Rule",
          items: [
            "Adding 1 to Integer.MAX_VALUE (2,147,483,647) wraps around to -2,147,483,648.",
            "Always cast to long BEFORE multiplying large ints: long prod = 1L * a * b;"
          ]
        }
      ]
    },
    {
      title: "5. Operators, Expressions & Type Conversion",
      blocks: [
        {
          type: "bullets",
          items: [
            "Arithmetic: + - * / %. Remember integer division: 5 / 2 == 2, while 5.0 / 2 == 2.5.",
            "Modulo (%): gives remainder (17 % 5 == 2). Essential for even/odd (n % 2 == 0) and last digit (n % 10).",
            "Relational: ==, !=, >, <, >=, <= return a boolean.",
            "Logical: && (AND), || (OR), ! (NOT). Short-circuiting skips the right side if the left side decides the outcome.",
            "Widening (int -> double) happens automatically; narrowing ((int) 3.99 -> 3) truncates the fractional part."
          ]
        }
      ]
    },
    {
      title: "6. Input, Output & Conditional Statements",
      blocks: [
        {
          type: "paragraph",
          text: "Programs interact with users via System.out (print, println, printf) and java.util.Scanner. Branching statements (if, else-if, else, switch) choose which path executes based on boolean conditions."
        },
        {
          type: "code",
          title: "Worked Example: Grade Classifier & Scanner Newline Rule",
          code: `import java.util.Scanner;
public class GradeCheck {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int marks = sc.nextInt();
        sc.nextLine(); // Consume leftover newline before nextLine()
        String name = sc.nextLine();
        String grade = (marks >= 90) ? "A" : (marks >= 75) ? "B" : (marks >= 50) ? "C" : "F";
        System.out.printf("%s -> Grade %s%n", name, grade);
    }
}`
        }
      ]
    },
    {
      title: "7. Loops, Iteration & Nested Loops",
      blocks: [
        {
          type: "paragraph",
          text: "Loops repeat a block of code while a condition remains true. Choosing the right loop keeps your code readable and prevents off-by-one bugs."
        },
        {
          type: "table",
          colRatios: [0.18, 0.42, 0.40],
          headers: ["Loop", "Best Used When", "Control Keywords"],
          rows: [
            ["for", "Number of iterations is known (0..n-1)", "break exits loop; continue skips iteration"],
            ["while", "Stopping depends on changing state (n > 0)", "Check condition BEFORE body"],
            ["do-while", "Body must run at least once (menu prompt)", "Check condition AFTER body"]
          ]
        },
        {
          type: "code",
          title: "Worked Example: Reverse Digits of an Integer",
          code: `static int reverseNumber(int n) {
    int rev = 0;
    while (n != 0) {
        int digit = n % 10;
        rev = rev * 10 + digit;
        n /= 10;
    }
    return rev;
}`
        }
      ]
    },
    {
      title: "8. Functions / Methods, Scope & Lifetime",
      blocks: [
        {
          type: "paragraph",
          text: "A method packages reusable logic under a descriptive name with typed parameters and a return value. Parameters in Java are passed by value (a copy of the primitive value or object reference is passed)."
        },
        {
          type: "bullets",
          items: [
            "Local Scope: variables declared inside a method or {} block exist only until that block finishes.",
            "Method Overloading: multiple methods can share a name if their parameter lists differ.",
            "Single Responsibility: keep each helper small (e.g., isPrime(n), gcd(a, b)) so logic is easy to test."
          ]
        }
      ]
    },
    {
      title: "9. Arrays & Basic Data Organization",
      blocks: [
        {
          type: "paragraph",
          text: "An array stores a fixed-size sequence of same-type elements in contiguous memory, indexed from 0 to arr.length - 1. Arrays let a single loop process arbitrarily many values instead of creating dozens of separate variables."
        },
        {
          type: "code",
          title: "Array Traversal & Sum",
          code: `int[] scores = {82, 91, 76, 95, 88};
int sum = 0;
for (int i = 0; i < scores.length; i++) {
    sum += scores[i];
}
double avg = (double) sum / scores.length;`
        }
      ]
    },
    {
      title: "10. Basic Recursion & Call Stack",
      blocks: [
        {
          type: "paragraph",
          text: "Recursion occurs when a method calls itself on a smaller subproblem. Every valid recursive method requires two parts: a Base Case (where recursion stops) and a Recursive Case (which strictly moves toward the base case)."
        },
        {
          type: "code",
          title: "Worked Example: Recursive Factorial & Sum(1..N)",
          code: `static long factorial(int n) {
    if (n <= 1) return 1;        // Base case
    return n * factorial(n - 1); // Recursive step
}`
        },
        {
          type: "callout",
          tone: "warning",
          title: "StackOverflowError",
          items: [
            "Missing or unreachable base cases cause infinite recursion and crash with StackOverflowError.",
            "Each active call consumes stack space, so recursion depth N uses O(N) auxiliary stack space."
          ]
        }
      ]
    },
    {
      title: "11. Debugging, Errors & Complexity Fundamentals",
      blocks: [
        {
          type: "table",
          colRatios: [0.22, 0.38, 0.40],
          headers: ["Error / Concept", "Meaning", "How to Diagnose / Prevent"],
          rows: [
            ["Compile-Time Error", "Syntax or type mismatch caught by javac", "Read exact line number; check ;, braces, types"],
            ["Runtime Exception", "Crash during execution (NullPointer, / by 0)", "Guard inputs: n == 0, arr == null, i < arr.length"],
            ["Logical Bug", "Program runs but outputs wrong answer", "Dry-run with small inputs (n = 0, 1, 2, 5)"],
            ["Time Complexity", "How operations scale with input size N", "Single loop = O(N); nested N*N = O(N^2); halving = O(log N)"],
            ["Space Complexity", "Extra memory allocated beyond input", "Fixed variables = O(1); new array/recursion depth = O(N)"]
          ]
        }
      ]
    },
    {
      title: "12. Worked Conceptual Exercises & Beginner Mistakes",
      blocks: [
        {
          type: "table",
          colRatios: [0.24, 0.38, 0.38],
          headers: ["Mistake", "Broken Code", "Correct Fix"],
          rows: [
            ["Integer division loss", "double avg = sum / n;", "double avg = (double) sum / n;"],
            ["Assignment in if", "if (x = 5)", "if (x == 5)"],
            ["Off-by-one loop", "for (int i=0; i<=n; i++) arr[i]", "for (int i=0; i<n; i++) arr[i]"],
            ["Int overflow", "long p = a * b;", "long p = 1L * a * b;"]
          ]
        },
        {
          type: "code",
          title: "Worked Exercise: Prime Check in O(sqrt(N))",
          code: `static boolean isPrime(int n) {
    if (n <= 1) return false;
    for (int i = 2; 1L * i * i <= n; i++) {
        if (n % i == 0) return false;
    }
    return true;
}`
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Programming Fundamentals A to Z: Complete Guide",
      shortTitle: "Programming Fundamentals — A to Z",
      subtitle: "From First Principles to Functions, Arrays, Recursion, Debugging & Big-O Complexity in Java",
      category: "01. Programming Fundamentals — Level 1",
      level: "Beginner -> Foundation Complete",
      topicSummary: "12 Progressive Chapters | Java Worked Examples | Complexity & Debugging",
      keywords: ["Programming Fundamentals", "Java", "Algorithms", "Control Flow", "Recursion", "Big-O", "DSAverse"],
      highlights: [
        "Complete beginner-to-foundation roadmap: IPO model, JVM/JDK, flowcharts, and pseudocode.",
        "Deep coverage of types, overflow, operators, conditionals, loops, methods, scope, and arrays.",
        "Introductory recursion with call-stack intuition, debugging strategies, and Big-O fundamentals.",
        "Worked Java examples and a beginner mistakes comparison table."
      ]
    },
    sections
  };
}

function buildFundamentalsJavaSyntaxSpec() {
  const sections = [
    {
      title: "1. Java Program Structure & main() Method",
      blocks: [
        {
          type: "paragraph",
          text: "Every Java application lives inside a class whose name matches the .java filename. Execution always begins inside `public static void main(String[] args)`."
        },
        {
          type: "code",
          title: "Minimal Executable Java Class",
          code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Ready to learn DSA in Java!");
    }
}`
        }
      ]
    },
    {
      title: "2. Variables, Constants & Type Conversion",
      blocks: [
        {
          type: "code",
          title: "Declaration, final Constants, Widening & Narrowing",
          code: `final double PI = 3.14159;
int items = 7;
double total = items;        // Widening (implicit): 7.0
int truncated = (int) 9.87;  // Narrowing (explicit): 9
long big = 1_000_000L * 5000L;`
        }
      ]
    },
    {
      title: "3. Operators & Input / Output (Scanner)",
      blocks: [
        {
          type: "code",
          title: "Scanner Input & Operator Precedence",
          code: `import java.util.Scanner;
public class InputOps {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        System.out.println("Sum = " + (a + b));
        System.out.println("Exact Div = " + ((double) a / b));
        System.out.println("Remainder = " + (a % b));
        boolean bothPos = (a > 0) && (b > 0);
        System.out.println("Both positive? " + bothPos);
    }
}`
        }
      ]
    },
    {
      title: "4. Conditionals: if, else-if, else & switch",
      blocks: [
        {
          type: "code",
          title: "Branching Syntax in Java",
          code: `int day = 3;
switch (day) {
    case 1 -> System.out.println("Monday");
    case 2 -> System.out.println("Tuesday");
    case 3 -> System.out.println("Wednesday");
    default -> System.out.println("Other Day");
}
if (day >= 1 && day <= 5) {
    System.out.println("Weekday");
} else {
    System.out.println("Weekend");
}`
        }
      ]
    },
    {
      title: "5. Loops: for, while & do-while",
      blocks: [
        {
          type: "code",
          title: "All Three Java Loop Forms",
          code: `// 1. for loop: known count
for (int i = 1; i <= 5; i++) {
    System.out.print(i + " ");
}
// 2. while loop: condition-driven
int n = 1234, digits = 0;
while (n > 0) {
    digits++;
    n /= 10;
}
// 3. do-while: runs at least once
int tries = 0;
do {
    tries++;
} while (tries < 1);`
        }
      ]
    },
    {
      title: "6. Methods, Parameters, Return Values & Scope",
      blocks: [
        {
          type: "code",
          title: "Static Helper Methods & Overloading",
          code: `public class MethodsDemo {
    static int add(int a, int b) { return a + b; }
    static double add(double a, double b) { return a + b; }
    static int gcd(int a, int b) {
        while (b != 0) {
            int rem = a % b;
            a = b;
            b = rem;
        }
        return a;
    }
    public static void main(String[] args) {
        System.out.println(add(4, 5));
        System.out.println(gcd(36, 24));
    }
}`
        }
      ]
    },
    {
      title: "7. Arrays Basics & Basic Recursion in Java",
      blocks: [
        {
          type: "code",
          title: "Arrays & Recursion Syntax Together",
          code: `import java.util.Arrays;
public class ArraysAndRec {
    static int sumRecursive(int[] arr, int idx) {
        if (idx == arr.length) return 0; // Base case
        return arr[idx] + sumRecursive(arr, idx + 1);
    }
    public static void main(String[] args) {
        int[] nums = {3, 6, 9, 12};
        System.out.println(Arrays.toString(nums));
        System.out.println("Sum = " + sumRecursive(nums, 0));
    }
}`
        },
        {
          type: "callout",
          tone: "warning",
          title: "Common Java Syntax Errors",
          items: [
            "Missing semicolon `;` at end of statement or mismatched `{ }` braces.",
            "Using `=` instead of `==` inside `if` conditions.",
            "Calling `arr.length()` with parentheses (arrays use `arr.length`, Strings use `s.length()`).",
            "Forgetting `break` in classic `switch` cases, causing fall-through."
          ]
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Basic Logic & Java Syntax — Fundamentals Guide",
      shortTitle: "Fundamentals — Java Syntax",
      subtitle: "Working Java Syntax Reference for Structure, Types, Operators, I/O, Loops, Methods, Arrays & Recursion",
      category: "01. Programming Fundamentals — Level 2",
      level: "Beginner",
      topicSummary: "7 Java Syntax Modules | Compilable Programs | Common Error Guards",
      keywords: ["Java Syntax", "main", "Scanner", "Loops", "Methods", "Recursion", "DSAverse"],
      highlights: [
        "Every core Java construct explained with clean, compilable code.",
        "Covers main(), primitives, casting, Scanner I/O, switch/if, all 3 loops, methods, arrays, and recursion.",
        "Highlights the top beginner syntax & runtime pitfalls to avoid."
      ]
    },
    sections
  };
}

function buildStringsAToZSpec() {
  const sections = [
    {
      title: "1. What Strings Are & Character Representation",
      blocks: [
        {
          type: "paragraph",
          text: "A String is an ordered sequence of characters (`char` values) representing text. In Java, `java.lang.String` wraps a character sequence (UTF-16 `char[]` / compact `byte[]`) with zero-based indices `0` through `s.length() - 1`."
        },
        {
          type: "bullets",
          items: [
            "`char` is a 2-byte primitive (`'a'`), whereas `String` is a reference object (`\"abc\"`).",
            "`\"\"` (empty string) has `length() == 0`; `null` has no object and throws `NullPointerException` on `.length()`."
          ]
        }
      ]
    },
    {
      title: "2. String Immutability & String Pool Memory Model",
      blocks: [
        {
          type: "paragraph",
          text: "Java Strings are immutable: once a String object is created, its characters cannot be altered. String literals like `\"hello\"` live in the String Constant Pool so identical literals share one instance, whereas `new String(\"hello\")` always allocates a separate Heap object."
        },
        {
          type: "table",
          colRatios: [0.30, 0.35, 0.35],
          headers: ["Expression", "Memory Location", "Comparison Result"],
          rows: [
            ["String a = \"dsa\"; String b = \"dsa\";", "Both point to same String Pool entry", "a == b is true; a.equals(b) is true"],
            ["String c = new String(\"dsa\");", "Separate Heap object outside Pool", "a == c is false; a.equals(c) is true"],
            ["s = s + 'x'; inside loop", "Allocates new String each iteration", "O(n^2) total time -> use StringBuilder!"]
          ]
        }
      ]
    },
    {
      title: "3. String Comparison, Traversal & Substrings",
      blocks: [
        {
          type: "bullets",
          items: [
            "ALWAYS compare content with `s1.equals(s2)` or `s1.equalsIgnoreCase(s2)` — never `==`.",
            "`s1.compareTo(s2)` returns `< 0`, `0`, or `> 0` based on lexicographical (dictionary) order.",
            "`s.substring(start, end)` returns characters `[start, end)` in O(end - start) time."
          ]
        },
        {
          type: "code",
          title: "Null-Safe Comparison & Traversal",
          code: `if ("admin".equals(role)) { /* safe even if role is null */ }
for (int i = 0; i < s.length(); i++) {
    char ch = s.charAt(i);
}`
        }
      ]
    },
    {
      title: "4. Searching, Matching & Character Frequency",
      blocks: [
        {
          type: "paragraph",
          text: "Many string problems reduce to checking whether a character or pattern exists (`contains`, `indexOf`, `lastIndexOf`) or counting character occurrences using `int[26]` (lowercase English), `int[128]` (ASCII), or `HashMap<Character, Integer>` (Unicode)."
        },
        {
          type: "code",
          title: "O(n) Frequency Array & First Unique Character",
          code: `int[] freq = new int[26];
for (int i = 0; i < s.length(); i++) {
    freq[s.charAt(i) - 'a']++;
}
for (int i = 0; i < s.length(); i++) {
    if (freq[s.charAt(i) - 'a'] == 1) return i;
}`
        }
      ]
    },
    {
      title: "5. Reversal, Palindromes & Anagrams",
      blocks: [
        {
          type: "paragraph",
          text: "A palindrome reads the same forward and backward (`\"racecar\"`). Two strings are anagrams if they contain the exact same character frequencies (`\"listen\"` and `\"silent\"`)."
        },
        {
          type: "code",
          title: "Two-Pointer Palindrome & O(n) Anagram Check",
          code: `static boolean isPalindrome(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) {
        if (s.charAt(l++) != s.charAt(r--)) return false;
    }
    return true;
}
static boolean isAnagram(String a, String b) {
    if (a.length() != b.length()) return false;
    int[] cnt = new int[26];
    for (int i = 0; i < a.length(); i++) {
        cnt[a.charAt(i) - 'a']++;
        cnt[b.charAt(i) - 'a']--;
    }
    for (int v : cnt) if (v != 0) return false;
    return true;
}`
        }
      ]
    },
    {
      title: "6. Two Pointers & Sliding Window Patterns on Strings",
      blocks: [
        {
          type: "paragraph",
          text: "Sliding Window solves contiguous substring problems (longest substring without repeating characters, minimum window substring, permutation in string) in O(n) time by expanding `right` and shrinking `left` only when the window constraint breaks."
        },
        {
          type: "code",
          title: "Longest Substring Without Repeating Characters — O(n)",
          code: `int[] lastSeen = new int[128];
java.util.Arrays.fill(lastSeen, -1);
int left = 0, best = 0;
for (int right = 0; right < s.length(); right++) {
    char c = s.charAt(right);
    if (lastSeen[c] >= left) left = lastSeen[c] + 1;
    lastSeen[c] = right;
    best = Math.max(best, right - left + 1);
}`
        }
      ]
    },
    {
      title: "7. StringBuilder, StringBuffer, Parsing & Conversion",
      blocks: [
        {
          type: "table",
          colRatios: [0.22, 0.38, 0.40],
          headers: ["Class / Utility", "Mutability & Thread Safety", "When to Use"],
          rows: [
            ["String", "Immutable, thread-safe", "Fixed text, HashMap keys, constants"],
            ["StringBuilder", "Mutable, fast (not synchronized)", "Single-threaded loop building in DSA"],
            ["StringBuffer", "Mutable, synchronized (slower)", "Multi-threaded shared text buffer"],
            ["Integer.parseInt / valueOf", "String <-> primitive conversion", "Parsing digits or converting int to String"]
          ]
        }
      ]
    },
    {
      title: "8. Common String Algorithms, Edge Cases & Complexity",
      blocks: [
        {
          type: "bullets",
          items: [
            "Longest Common Prefix: sort or scan column-by-column in O(S) total characters.",
            "KMP (Knuth-Morris-Pratt): precomputes LPS (Longest Prefix Suffix) array in O(m) to match patterns in O(n + m) without backtracking.",
            "Rabin-Karp: rolling hash for O(n + m) average substring search and multiple-pattern matching.",
            "Edge cases to test every time: null, \"\", single character \"a\", all identical \"aaaa\", spaces/punctuation, mixed case."
          ]
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Strings A to Z: Complete Learning Guide",
      shortTitle: "Strings — A to Z Guide",
      subtitle: "Immutability, String Pool, Frequency Arrays, Palindromes, Anagrams, Two Pointers, Sliding Window & Algorithms",
      category: "03. Strings — Level 1",
      level: "Beginner -> Interview Ready",
      topicSummary: "8 Deep Chapters | Java Implementations | Complexity & Edge Cases",
      keywords: ["Strings", "StringBuilder", "String Pool", "Sliding Window", "KMP", "Java", "DSAverse"],
      highlights: [
        "Clear explanation of String immutability, String Constant Pool, and O(n^2) concatenation trap.",
        "Core DSA patterns: int[26] frequency, Two Pointers, Sliding Window, Palindromes, and Anagrams.",
        "Parsing, StringBuilder vs StringBuffer, KMP/Rabin-Karp intuition, and complete edge-case checklist."
      ]
    },
    sections
  };
}

function buildStringsJavaSyntaxSpec() {
  const sections = [
    {
      title: "1. Declaration, Initialization & Constructors",
      blocks: [
        {
          type: "code",
          title: "Creating Strings in Java",
          code: `String s1 = "DSAverse";                    // String literal (pooled)
String s2 = new String("DSAverse");        // New Heap object
char[] arr = {'J', 'a', 'v', 'a'};
String s3 = new String(arr);               // From char[]
String empty = "";`
        }
      ]
    },
    {
      title: "2. Inspection: length(), charAt(), substring()",
      blocks: [
        {
          type: "code",
          title: "Reading Length, Characters & Slices",
          code: `String s = "Algorithm";
int len = s.length();          // 9
char first = s.charAt(0);      // 'A'
char last = s.charAt(len - 1); // 'm'
String sub1 = s.substring(4);     // "rithm"
String sub2 = s.substring(0, 4);  // "Algo" (end index 4 excluded)`
        }
      ]
    },
    {
      title: "3. Comparison: equals(), equalsIgnoreCase(), compareTo()",
      blocks: [
        {
          type: "code",
          title: "Comparing String Content & Lexicographical Order",
          code: `String a = "Java", b = "java";
boolean exact = a.equals(b);           // false
boolean ci = a.equalsIgnoreCase(b);    // true
int ord = "apple".compareTo("banana"); // < 0 ("apple" comes before "banana")`
        }
      ]
    },
    {
      title: "4. Searching & Prefix/Suffix: contains, indexOf, startsWith, endsWith",
      blocks: [
        {
          type: "code",
          title: "Searching Substrings & Boundaries",
          code: `String s = "hello world";
boolean has = s.contains("world");   // true
int firstO = s.indexOf('o');         // 4 (-1 if not found)
int lastO = s.lastIndexOf('o');      // 7
boolean pfx = s.startsWith("hello"); // true
boolean sfx = s.endsWith("ld");      // true`
        }
      ]
    },
    {
      title: "5. Transform & Parse: replace, replaceAll, split, trim, strip, toCharArray, valueOf",
      blocks: [
        {
          type: "code",
          title: "Splitting, Cleaning & Converting",
          code: `String raw = "  one   two  three  ";
String cleaned = raw.strip();            // "one   two  three"
String[] words = cleaned.split("\\\\s+"); // ["one", "two", "three"]
String rep = "aba".replace('a', 'x');    // "xbx" (literal)
String noDigits = "a1b2".replaceAll("[0-9]", ""); // "ab" (regex!)
char[] chars = cleaned.toCharArray();
String numStr = String.valueOf(42);      // "42"`
        },
        {
          type: "callout",
          tone: "warning",
          title: "Regex Trap in split() and replaceAll()",
          items: [
            "split(\".\") splits on EVERY character because `.` is a regex wildcard! Escape it: split(\"\\\\.\").",
            "Use replace() for literal substrings and replaceAll() only when you want a regular expression."
          ]
        }
      ]
    },
    {
      title: "6. Concatenation & StringBuilder Essential Methods",
      blocks: [
        {
          type: "code",
          title: "StringBuilder in Action (O(n) Building)",
          code: `StringBuilder sb = new StringBuilder();
sb.append("DSA");
sb.append('-').append(2026);   // "DSA-2026"
sb.insert(3, "verse");         // "DSAverse-2026"
sb.setCharAt(8, ':');          // "DSAverse:2026"
sb.delete(8, 13);              // "DSAverse"
sb.reverse();                  // "esrevASD"
String result = sb.toString();
String joined = String.join("-", "A", "B", "C"); // "A-B-C"`
        }
      ]
    }
  ];

  return {
    meta: {
      title: "Java String Syntax & Practical Methods Guide",
      shortTitle: "Strings — Java Syntax",
      subtitle: "Complete Practical Reference for Every Core Java String & StringBuilder Method with Code & Pitfalls",
      category: "03. Strings — Level 2",
      level: "Beginner -> Intermediate",
      topicSummary: "6 Syntax Modules | All Core String Methods | StringBuilder & Regex Guards",
      keywords: ["Java String", "StringBuilder", "charAt", "substring", "split", "equals", "DSAverse"],
      highlights: [
        "Covers declaration, constructors, length/charAt/substring, equals/compareTo, and search methods.",
        "Explains replace vs replaceAll, split regex traps, trim vs strip, toCharArray, and String.valueOf.",
        "Demonstrates StringBuilder append, insert, delete, setCharAt, reverse, and String.join."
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
