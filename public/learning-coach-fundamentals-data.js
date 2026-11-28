"use strict";

/**
 * DSAverse Learning Coach — Topic 01: Programming Fundamentals (Java Edition)
 * Single Source of Truth for:
 *   - 15-Section Expandable Roadmap (Intro -> Revision Checklist)
 *   - A. Notes (PF1..PF8)
 *   - B. PPT / Visual Learning (Programming_Fundamentals_Java.pptx — 30 slides)
 *   - C. Java Syntax & Examples (25 compilable Java examples)
 *   - D. Practice Questions (52 exercises across Levels 1..7)
 *   - E. Tricks & Programming Tips (17 actionable tips)
 *   - F. External Learning Resources (6 verified references)
 */
(function initDsaFundamentalsData(rootScope) {
  const NOTES_SECTIONS = [
    {
      id: "pf-note-1",
      code: "PF1",
      title: "Introduction to Programming & Java",
      summary: "What programming is, algorithms, compiler vs interpreter, JVM/JRE/JDK, and Input -> Processing -> Output.",
      blocks: [
        {
          heading: "Programming, Algorithms & Execution",
          paragraphs: [
            "Programming is the skill of breaking a real-world problem into unambiguous, step-by-step instructions (an algorithm) and expressing them in a programming language.",
            "Every program follows the Input -> Processing -> Output pipeline: read data (e.g., Scanner), process it with variables, conditions, and loops, and print or return the output."
          ]
        },
        {
          heading: "JVM, JRE & JDK",
          bullets: [
            "JDK (Java Development Kit): includes javac compiler, debugger, and JRE for writing and compiling Java.",
            "JRE (Java Runtime Environment): JVM + standard libraries needed to run compiled Java.",
            "JVM (Java Virtual Machine): executes .class bytecode on Windows, macOS, or Linux (Write Once, Run Anywhere)."
          ]
        }
      ],
      code: `public class HelloWorld {
    public static void main(String[] args) {
        System.out.println("Hello, DSAverse!");
    }
}`
    },
    {
      id: "pf-note-2",
      code: "PF2",
      title: "Variables, Data Types & Type Casting",
      summary: "8 primitive types, naming conventions, widening vs narrowing cast, overflow, and non-primitive intro.",
      blocks: [
        {
          heading: "Primitive Types & Overflow",
          bullets: [
            "Integers: byte (1B), short (2B), int (4B, up to ~2.14e9), long (8B, suffix L).",
            "Decimals: float (4B, suffix f), double (8B, default for decimals).",
            "Character & Logic: char (2B, 'A'), boolean (true / false).",
            "Overflow: adding 1 to Integer.MAX_VALUE wraps around to Integer.MIN_VALUE! Use long for large sums or products.",
            "Casting: widening (int -> double) is automatic; narrowing ((int) 3.99 -> 3) truncates decimals."
          ]
        }
      ],
      code: `int count = 42;
long bigSum = 100_000L * 100_000L; // Prevent int overflow
double precise = count;            // Widening: 42.0
int whole = (int) 3.99;            // Narrowing: 3`
    },
    {
      id: "pf-note-3",
      code: "PF3",
      title: "Input, Output & Operators",
      summary: "print/println/printf, Scanner inputs, arithmetic, modulo, integer division, relational, logical, bitwise & precedence.",
      blocks: [
        {
          heading: "Key I/O & Operator Rules",
          bullets: [
            "Integer division: 5 / 2 evaluates to 2 (remainder dropped). Use 5.0 / 2 for 2.5.",
            "Modulo (%): 17 % 5 == 2 (remainder). Essential for even/odd (n % 2 == 0) and last digit (n % 10).",
            "Logical: && (AND), || (OR), ! (NOT). Short-circuiting skips the right operand if the result is already known.",
            "Scanner pitfall: after nextInt(), call sc.nextLine() to consume the leftover newline before reading a line."
          ]
        }
      ]
    },
    {
      id: "pf-note-4",
      code: "PF4",
      title: "Conditional Statements & Loops",
      summary: "if/else-if/switch/ternary branching, for/while/do-while loops, nested loops, break & continue.",
      blocks: [
        {
          heading: "Choosing Loops & Conditions",
          bullets: [
            "Use if/else-if for ranges (marks >= 90); use switch for discrete constants (day 1..7).",
            "Use for loop when the iteration count is known (1..N); use while when stopping depends on a changing condition (n > 0).",
            "do-while runs its body at least once before checking the condition.",
            "break exits the loop immediately; continue skips the rest of the current iteration."
          ]
        }
      ]
    },
    {
      id: "pf-note-5",
      code: "PF5",
      title: "Basic Mathematics for Programming",
      summary: "Digit extraction, reverse, palindrome, Armstrong, prime numbers, divisors, Euclidean GCD, LCM & modular arithmetic.",
      blocks: [
        {
          heading: "Essential Number-Theory Tools",
          bullets: [
            "Digit extraction: last = n % 10; n /= 10; repeats until n == 0.",
            "Prime check: test divisors i from 2 while i * i <= n -> O(sqrt(N)).",
            "Euclidean GCD: gcd(a, b) = (b == 0) ? a : gcd(b, a % b).",
            "LCM: (a / gcd(a, b)) * b (divide first to avoid integer overflow)."
          ]
        }
      ]
    },
    {
      id: "pf-note-6",
      code: "PF6",
      title: "Methods & Introductory Recursion",
      summary: "Parameters vs arguments, return values, overloading, local scope, static methods, base case & call stack.",
      blocks: [
        {
          heading: "Modular Methods & Recursion Basics",
          bullets: [
            "Methods break large tasks into small reusable blocks with clear inputs (parameters) and return types (or void).",
            "Method overloading: same method name with different parameter types or counts.",
            "Recursion: a method calls itself on a smaller subproblem until reaching a base case that stops the call stack."
          ]
        }
      ]
    },
    {
      id: "pf-note-7",
      code: "PF7",
      title: "Basic OOP Foundation",
      summary: "Class vs Object, fields, methods, constructors, this, static, encapsulation, inheritance, polymorphism & abstraction.",
      blocks: [
        {
          heading: "OOP Building Blocks",
          bullets: [
            "Class: blueprint defining fields (data) and methods (behavior). Object: an instance created with new.",
            "Constructor: special method matching the class name used to initialize objects; 'this' refers to the current object.",
            "4 Pillars: Encapsulation (private fields + getters/setters), Inheritance (extends), Polymorphism (overloading/overriding), Abstraction (hiding complexity)."
          ]
        }
      ]
    },
    {
      id: "pf-note-8",
      code: "PF8",
      title: "Pattern Printing & Time Complexity Intro",
      summary: "Row/column nested-loop logic and Big O growth orders from O(1) to O(2^N).",
      table: {
        headers: ["Complexity", "Name", "Typical Code Pattern", "Example"],
        rows: [
          ["O(1)", "Constant", "Direct math / variable access", "a + b, n % 10"],
          ["O(log N)", "Logarithmic", "Input halves each step", "while (n > 0) n /= 2"],
          ["O(N)", "Linear", "Single loop 1..N", "Sum of 1..N, reverse number"],
          ["O(N log N)", "Linearithmic", "Divide & conquer / sorting", "Arrays.sort(arr)"],
          ["O(N^2)", "Quadratic", "Nested loops 1..N x 1..N", "Square / Triangle star patterns"],
          ["O(2^N)", "Exponential", "Branching 2 recursive calls", "Naive recursive Fibonacci"]
        ]
      }
    }
  ];

  // =========================================================================
  // 15-SECTION EXPANDABLE ROADMAP HIERARCHY
  // =========================================================================
  const SEC_01_INTRO = [
    { id: "pf-s1-prog", title: "What is Programming, a Program & an Algorithm?", explanation: "Programming is writing clear instructions for a computer. A program is the saved executable file; an algorithm is the language-independent step-by-step plan.", javaCode: `// Algorithm: Add two numbers -> Input a, b -> sum = a + b -> Print sum\nint a = 5, b = 7;\nint sum = a + b;\nSystem.out.println(sum); // 12`, dryRun: "a=5, b=7 -> sum=12 -> prints 12.", complexity: "O(1).", commonMistake: "Coding before thinking through the algorithm steps." },
    { id: "pf-s1-comp", title: "Compiler vs Interpreter, Source & Machine Code", explanation: "Humans write source code (.java). Machines run binary instructions. A compiler translates the whole file upfront; an interpreter executes line by line. Java compiles .java to .class bytecode, then the JVM executes it.", javaCode: `// Compile: javac Main.java  -> produces Main.class\n// Execute: java Main        -> JVM runs main()`, dryRun: "Main.java -> javac -> Main.class -> JVM -> Output.", complexity: "Compile once, run anywhere.", commonMistake: "Running java Main.java without realizing Main.class bytecode is produced." },
    { id: "pf-s1-ipo", title: "Problem-Solving Mindset & Input -> Processing -> Output", explanation: "Every beginner program reads Input, performs Processing (math/conditions/loops), and emits Output. Always test small examples by hand first.", javaCode: `int radius = 3;\ndouble area = 3.14159 * radius * radius;\nSystem.out.println(area); // 28.27431`, dryRun: "Input radius=3 -> Process 3.14159*9 -> Output 28.27431.", complexity: "O(1).", commonMistake: "Skipping edge-case checks like 0 or negative inputs." }
  ];

  const SEC_02_JAVA = [
    { id: "pf-s2-jvm", title: "What is Java, JVM, JRE & JDK?", explanation: "Java is a platform-independent, strongly typed OOP language. JDK compiles code (javac), JRE provides runtime libraries, and JVM executes bytecode.", javaCode: `// Check version in terminal: java -version\nSystem.out.println(System.getProperty("java.version"));`, complexity: "O(1).", commonMistake: "Installing JRE only when javac compiler from JDK is needed." },
    { id: "pf-s2-struct", title: "Program Structure, main() Method, Comments & Packages", explanation: "Every Java program lives inside a class. Execution always starts at public static void main(String[] args). Comments (// and /* */) document code.", javaCode: `package fundamentals; // Optional package\n\npublic class App {\n    // Entry point\n    public static void main(String[] args) {\n        System.out.println("Ready for DSA!");\n    }\n}`, complexity: "O(1).", commonMistake: "Naming the file app.java when the public class is App (names must match)." }
  ];

  const SEC_03_VARS = [
    { id: "pf-s3-vars", title: "Variables: Declaration, Initialization, Assignment & Naming", explanation: "A variable is a named memory slot. Use camelCase names like totalMarks. Declare with type + name, assign with =.", javaCode: `int marks;           // Declaration\nmarks = 88;          // Assignment\nint bonus = 5;       // Initialization\nmarks = marks + bonus; // 93`, complexity: "O(1).", commonMistake: "Reading a local variable before initializing it (compile error)." },
    { id: "pf-s3-prim", title: "All 8 Primitive Data Types & Non-Primitives Intro", explanation: "Primitives hold raw values: byte, short, int, long, float, double, char, boolean. Non-primitives (String, arrays, objects) store references.", javaCode: `byte b = 100; short s = 3000; int i = 1_000_000; long l = 9_000_000_000L;\nfloat f = 3.5f; double d = 3.14159; char grade = 'A'; boolean ok = true;\nString name = "Krish"; // Non-primitive`, complexity: "Fixed byte sizes (1B to 8B).", commonMistake: "Omitting L on large long literals or f on float literals." },
    { id: "pf-s3-cast", title: "Type Conversion, Type Casting & Overflow", explanation: "Widening (int -> long -> double) happens automatically. Narrowing ((int) 9.8 -> 9) requires an explicit cast. Overflow wraps past Integer.MAX_VALUE.", javaCode: `int x = 10; double y = x;          // Widening: 10.0\nint trunc = (int) 9.87;            // Narrowing: 9\nint max = Integer.MAX_VALUE;\nlong safe = (long) max + 1;        // Avoids overflow!`, dryRun: "Integer.MAX_VALUE + 1 as int wraps to -2147483648; as long gives 2147483648.", complexity: "O(1).", commonMistake: "Multiplying two large ints before casting to long (overflow happens before assignment!)." }
  ];

  const SEC_04_IO = [
    { id: "pf-s4-print", title: "System.out.print(), println() & printf()", explanation: "print() stays on the same line, println() adds a newline, and printf() formats decimals/integers cleanly.", javaCode: `System.out.print("A ");\nSystem.out.println("B");\nSystem.out.printf("Avg: %.2f%n", 85.678); // Avg: 85.68`, complexity: "O(1).", commonMistake: "Forgetting %n or \\n in printf." },
    { id: "pf-s4-scan", title: "Scanner: int, double, char & Multiple Inputs", explanation: "Use Scanner(System.in) with nextInt(), nextDouble(), and next().charAt(0). Guard with hasNextInt() when needed.", javaCode: `Scanner sc = new Scanner(System.in);\nint a = sc.nextInt();\ndouble b = sc.nextDouble();\nchar ch = sc.next().charAt(0);`, complexity: "O(1) per token.", commonMistake: "Creating multiple Scanner(System.in) objects and closing one early." }
  ];

  const SEC_05_OPS = [
    { id: "pf-s5-arith", title: "Arithmetic, Modulo (%), Increment & Decrement", explanation: "+, -, *, /, % perform math. ++ increments by 1; -- decrements by 1. Integer / drops decimals.", javaCode: `int a = 7, b = 2;\nSystem.out.println(a / b); // 3\nSystem.out.println(a % b); // 1 (remainder)\nint x = 5; System.out.println(++x); // 6`, complexity: "O(1).", commonMistake: "Expecting 7 / 2 to produce 3.5 without casting to double." },
    { id: "pf-s5-rel-log", title: "Assignment, Relational, Equality, Logical & Bitwise", explanation: "Relational (<, >, <=, >=, ==, !=) return boolean. Logical (&&, ||, !) combine conditions. Bitwise (&, |, ^, <<, >>) operate on bits.", javaCode: `int age = 20; boolean hasId = true;\nboolean allowed = (age >= 18) && hasId; // true\nint xor = 5 ^ 5; // 0`, complexity: "O(1).", commonMistake: "Writing = (assignment) instead of == (equality) inside an if condition." },
    { id: "pf-s5-prec", title: "Operator Precedence & Associativity", explanation: "* / % evaluate before + -. Parentheses () always evaluate first and make code crystal clear.", javaCode: `int r1 = 2 + 3 * 4;   // 14\nint r2 = (2 + 3) * 4; // 20`, complexity: "O(1).", commonMistake: "Assuming left-to-right evaluation without checking * vs +." }
  ];

  const SEC_06_COND = [
    { id: "pf-s6-if", title: "if, if-else, else-if & Nested if", explanation: "Execute different branches based on boolean conditions. Order else-if ladders from strictest/highest range to lowest.", javaCode: `int n = -4;\nif (n > 0) System.out.println("Positive");\nelse if (n < 0) System.out.println("Negative");\nelse System.out.println("Zero");`, dryRun: "n = -4 -> n > 0 false -> n < 0 true -> prints Negative.", complexity: "O(1).", commonMistake: "Putting a semicolon after if (n > 0); which ends the statement prematurely." },
    { id: "pf-s6-switch", title: "switch & Ternary Operator (? :)", explanation: "switch cleanly matches discrete constants (int, char, String); ternary (cond ? a : b) picks between two expressions.", javaCode: `int num = 7;\nString parity = (num % 2 == 0) ? "Even" : "Odd";\nswitch (parity) {\n    case "Even": System.out.println("Divisible by 2"); break;\n    default: System.out.println("Remainder 1");\n}`, complexity: "O(1).", commonMistake: "Forgetting break inside switch cases (causes fall-through)." }
  ];

  const SEC_07_LOOPS = [
    { id: "pf-s7-for", title: "for Loop & Loop Tracing", explanation: "Best when the number of iterations is known. Consists of initialization, condition, and update.", javaCode: `int sum = 0;\nfor (int i = 1; i <= 5; i++) {\n    sum += i;\n}\nSystem.out.println(sum); // 15`, dryRun: "i=1(sum=1), i=2(3), i=3(6), i=4(10), i=5(15), i=6 stops.", complexity: "Time: O(N) | Space: O(1).", commonMistake: "Off-by-one: writing i < n instead of i <= n when 1..n inclusive is required." },
    { id: "pf-s7-while", title: "while & do-while Loops", explanation: "while checks condition before each iteration; do-while checks after, guaranteeing at least 1 execution.", javaCode: `int n = 123, sum = 0;\nwhile (n > 0) {\n    sum += n % 10;\n    n /= 10;\n}\nSystem.out.println(sum); // 6`, dryRun: "123->sum=3,n=12 -> sum=5,n=1 -> sum=6,n=0 stops.", complexity: "Time: O(log10(N)) | Space: O(1).", commonMistake: "Forgetting n /= 10 inside while loop, causing an infinite loop." },
    { id: "pf-s7-nested", title: "Nested Loops, break, continue & Infinite Loops", explanation: "An inner loop runs completely for each iteration of the outer loop. break exits; continue skips to next iteration.", javaCode: `for (int i = 1; i <= 5; i++) {\n    if (i == 2) continue;\n    if (i == 4) break;\n    System.out.print(i + " "); // 1 3\n}`, complexity: "Nested 1..N x 1..N -> O(N^2).", commonMistake: "Reusing the same loop variable i in both outer and inner loops." }
  ];

  const SEC_08_MATH = [
    { id: "pf-s8-digits", title: "Counting Digits, Sum of Digits, Reverse & Palindrome", explanation: "Use % 10 to extract the last digit and / 10 to strip it.", javaCode: `int n = 1221, orig = n, rev = 0, cnt = 0;\nwhile (n > 0) {\n    rev = rev * 10 + (n % 10);\n    cnt++;\n    n /= 10;\n}\nboolean isPal = (orig == rev); // true, cnt = 4`, dryRun: "1221 -> rev builds 1, 12, 122, 1221 -> equals orig.", complexity: "O(log10(N)) time, O(1) space.", commonMistake: "Comparing modified n (now 0) instead of saved orig with rev." },
    { id: "pf-s8-armstrong", title: "Armstrong Number, Factorial & Multiplication Table", explanation: "An Armstrong number equals the sum of its digits each raised to the power of digit count (e.g., 153 = 1^3 + 5^3 + 3^3).", javaCode: `int n = 153, orig = n, sum = 0;\nint digits = String.valueOf(n).length();\nwhile (n > 0) {\n    sum += (int) Math.pow(n % 10, digits);\n    n /= 10;\n}\nSystem.out.println(sum == orig); // true`, dryRun: "153: 3^3 + 5^3 + 1^3 = 27 + 125 + 1 = 153.", complexity: "O(log10(N)).", commonMistake: "Hardcoding power 3 instead of counting total digits first." },
    { id: "pf-s8-prime", title: "Prime Numbers & Divisors (sqrt(N) Optimization)", explanation: "Factors come in pairs (d, n/d). Testing up to i * i <= n checks primality or finds all divisors in O(sqrt(N)).", javaCode: `static boolean isPrime(int n) {\n    if (n <= 1) return false;\n    for (int i = 2; i * i <= n; i++) if (n % i == 0) return false;\n    return true;\n}`, dryRun: "n=29: tests i=2,3,4,5 (5*5=25<=29, 6*6=36>29 stops) -> true.", complexity: "Time: O(sqrt(N)) | Space: O(1).", commonMistake: "Treating 1 as a prime number." },
    { id: "pf-s8-gcd", title: "GCD, LCM, Euclidean Algorithm & Modular Arithmetic", explanation: "Euclidean algorithm computes gcd(a, b) = gcd(b, a % b) in O(log(min(a,b))). LCM = (a / gcd) * b.", javaCode: `static int gcd(int a, int b) {\n    while (b != 0) { int t = a % b; a = b; b = t; }\n    return a;\n}\nstatic long lcm(long a, long b) { return (a / gcd((int)a, (int)b)) * b; }`, dryRun: "gcd(48, 18) -> gcd(18, 12) -> gcd(12, 6) -> gcd(6, 0) -> 6.", complexity: "O(log(min(a, b))).", commonMistake: "Computing (a * b) / gcd first, which can overflow int." }
  ];

  const SEC_09_LOGIC = [
    { id: "pf-s9-swap", title: "Sum & Swap Two Numbers", explanation: "Swap using a temp variable (or arithmetic/XOR).", javaCode: `int a = 4, b = 9, temp = a;\na = b; b = temp; // a=9, b=4`, dryRun: "temp=4 -> a=9 -> b=4.", complexity: "O(1).", commonMistake: "Doing a = b; b = a; without temp." },
    { id: "pf-s9-max3", title: "Largest of Three Numbers & Leap Year", explanation: "Compare with >= and &&; leap year is divisible by 400 OR (by 4 and NOT 100).", javaCode: `boolean leap = (yr % 400 == 0) || (yr % 4 == 0 && yr % 100 != 0);`, dryRun: "yr=1900 -> false; yr=2000 -> true; yr=2024 -> true.", complexity: "O(1).", commonMistake: "Only checking yr % 4 == 0 (falsely marks 1900 as leap year)." },
    { id: "pf-s9-fib", title: "Fibonacci Series & Factorial", explanation: "Each Fibonacci term is the sum of the previous two: 0, 1, 1, 2, 3, 5, 8...", javaCode: `int a = 0, b = 1;\nfor (int i = 0; i < n; i++) {\n    System.out.print(a + " ");\n    int next = a + b; a = b; b = next;\n}`, dryRun: "n=5 -> prints 0 1 1 2 3.", complexity: "O(N) time, O(1) space.", commonMistake: "Using int for factorial > 12 (overflows; use long up to 20!)." }
  ];

  const SEC_10_METHODS = [
    { id: "pf-s10-decl", title: "Methods: Declaration, Parameters, Return & void", explanation: "A method packages reusable logic. Parameters receive input values; return sends a result back (or void if none).", javaCode: `static int maxOfTwo(int a, int b) {\n    return (a > b) ? a : b;\n}`, complexity: "O(1) call overhead.", commonMistake: "Forgetting a return statement on a branch of a non-void method." },
    { id: "pf-s10-over", title: "Method Overloading, Scope & static", explanation: "Overloading allows multiple methods with the same name but different parameter lists. Local variables live only inside their {} block.", javaCode: `static int add(int a, int b) { return a + b; }\nstatic double add(double a, double b) { return a + b; }`, complexity: "Resolved at compile time.", commonMistake: "Trying to overload by changing only the return type (not allowed in Java)." }
  ];

  const SEC_11_REC = [
    { id: "pf-s11-intro", title: "Recursion Basics: Base Case, Recursive Case & Call Stack", explanation: "A recursive method calls itself on a smaller input until hitting a base case. Each call sits on the JVM call stack until it returns.", javaCode: `static int sumN(int n) {\n    if (n <= 0) return 0;      // Base case\n    return n + sumN(n - 1);    // Recursive case\n}`, dryRun: "sumN(3) -> 3 + sumN(2) -> 3 + 2 + sumN(1) -> 6.", complexity: "O(N) time, O(N) call stack space.", commonMistake: "Omitting the base case -> StackOverflowError!" },
    { id: "pf-s11-fib", title: "Factorial, Fibonacci Intro & Recursion vs Loops", explanation: "Loops use O(1) space; recursion uses O(depth) stack space but shines on trees/divide-and-conquer.", javaCode: `static int fib(int n) {\n    if (n <= 1) return n;\n    return fib(n - 1) + fib(n - 2);\n}`, complexity: "Naive fib: O(2^N) time.", commonMistake: "Using naive recursive fib(50) (exceeds time limit)." }
  ];

  const SEC_12_OOP = [
    { id: "pf-s12-class", title: "Classes, Objects, Fields, Methods & Constructors", explanation: "A class is a blueprint; an object is an instance created with new. Constructors initialize fields and 'this' refers to the current object.", javaCode: `class Student {\n    String name; int roll;\n    Student(String name, int roll) { this.name = name; this.roll = roll; }\n    void info() { System.out.println(name + " #" + roll); }\n}`, complexity: "O(1) object allocation.", commonMistake: "Shadowing field name = name without using this.name = name." },
    { id: "pf-s12-pillars", title: "Encapsulation, Access Modifiers, static & 4 Pillars Intro", explanation: "Encapsulation hides fields with private and exposes getters/setters. static members belong to the class. Inheritance, Polymorphism, and Abstraction build extensible OOP hierarchies.", javaCode: `class Account {\n    private double balance;\n    public void deposit(double amt) { if (amt > 0) balance += amt; }\n    public double getBalance() { return balance; }\n}`, complexity: "O(1).", commonMistake: "Making all fields public and bypassing validation." }
  ];

  const SEC_13_PATTERNS = [
    { id: "pf-s13-tri", title: "Square, Rectangle, Right Triangle & Inverted Triangle", explanation: "Outer loop i controls rows; inner loop j prints stars/spaces based on i.", javaCode: `for (int i = 1; i <= 4; i++) {\n    for (int j = 1; j <= i; j++) System.out.print("* ");\n    System.out.println();\n}`, dryRun: "i=1 prints 1 *, i=2 prints 2 *, i=3 prints 3 *, i=4 prints 4 *.", complexity: "O(N^2).", commonMistake: "Printing println instead of print inside the inner loop." },
    { id: "pf-s13-pyr", title: "Pyramid, Inverted Pyramid, Number, Char & Hollow Patterns", explanation: "Print leading spaces (n - i), then stars (2*i - 1) or boundary checks (i==1 || i==n || j==1 || j==n) for hollow squares.", javaCode: `for (int i = 1; i <= n; i++) {\n    for (int sp = 1; sp <= n - i; sp++) System.out.print(" ");\n    for (int st = 1; st <= 2 * i - 1; st++) System.out.print("*");\n    System.out.println();\n}`, dryRun: "n=3: '  *' / ' ***' / '*****'.", complexity: "O(N^2).", commonMistake: "Miscounting spaces vs stars on each row." }
  ];

  const SEC_14_COMPLEXITY = [
    { id: "pf-s14-bigo", title: "Time Complexity: O(1), O(log N), O(N), O(N log N), O(N^2), O(2^N)", explanation: "Big O measures how operations scale with input size N. Drop constants and keep the dominant term.", javaCode: `// Sequential loops: O(N) + O(N) = O(N)\n// Nested loops: O(N) * O(N) = O(N^2)`, complexity: "Best, Average, Worst case.", commonMistake: "Thinking two sequential loops multiply to O(N^2) (they add to O(N)!)." }
  ];

  const SEC_15_REV = [
    { id: "pf-s15-chk", title: "Final Programming Fundamentals Readiness Checkpoint", explanation: "Confirm fluency in Java syntax, primitives, casting, Scanner I/O, operators, conditions, loops, basic math, methods, intro recursion, OOP basics, patterns & Big O.", javaCode: `// You are ready for Topic 02 (Arrays) & Topic 03 (Strings)!`, complexity: "Foundation complete.", commonMistake: "Rushing into complex trees/graphs before mastering loops and dry runs." }
  ];

  const PPT_INFO = {
    title: "Programming Fundamentals in Java — Visual Deck",
    filename: "Programming_Fundamentals_Java.pptx",
    downloadUrl: "/learning-resources/fundamentals/Programming_Fundamentals_Java.pptx",
    slideCount: 30,
    theme: "DSAverse Ember & Subtle Gold Dark Deck",
    slides: [
      "01. What is Programming?", "02. How a Program Works", "03. Algorithm & Problem-Solving",
      "04. Introduction to Java", "05. JVM, JRE & JDK", "06. Java Program Structure",
      "07. Variables in Java", "08. Primitive Data Types", "09. Type Conversion & Casting",
      "10. Input & Output in Java", "11. Operators in Java", "12. Conditional Statements",
      "13. Switch Statement", "14. Loops in Java", "15. Nested Loops",
      "16. Break & Continue", "17. Basic Mathematics for Programming", "18. Prime Numbers",
      "19. Digit Logic (Reverse, Palindrome, Armstrong)", "20. Methods / Functions",
      "21. Parameters, Return & Overloading", "22. Recursion Introduction",
      "23. Classes & Objects", "24. Constructors & this Keyword", "25. OOP Basics Overview",
      "26. Pattern Printing", "27. Time Complexity Introduction", "28. Common Beginner Mistakes",
      "29. Practice Roadmap (Levels 1–7)", "30. Final Revision Checklist"
    ]
  };

  const JAVA_EXAMPLES = [
    { id: "pf-j1", code: "J1", title: "Hello World", explanation: "Smallest valid Java program.", snippet: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}` },
    { id: "pf-j2", code: "J2", title: "Variables & Data Types", explanation: "All common primitive types.", snippet: `int age = 20; long pop = 8000000000L; double pi = 3.14; char ch = 'A'; boolean ok = true;` },
    { id: "pf-j3", code: "J3", title: "Type Casting", explanation: "Widening vs explicit narrowing.", snippet: `double d = 10; int i = (int) 9.99; // d=10.0, i=9` },
    { id: "pf-j4", code: "J4", title: "Scanner Input & Formatted Output", explanation: "Reading numbers and formatting output.", snippet: `Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nSystem.out.printf("Value = %d%n", n);` },
    { id: "pf-j5", code: "J5", title: "Operators (Arithmetic, Relational, Logical)", explanation: "Core operators and modulo.", snippet: `int a = 10, b = 3;\nSystem.out.println((a / b) + " rem " + (a % b)); // 3 rem 1` },
    { id: "pf-j6", code: "J6", title: "if-else, Switch & Ternary", explanation: "Decision making in Java.", snippet: `int x = 2;\nString res = (x % 2 == 0) ? "Even" : "Odd";` },
    { id: "pf-j7", code: "J7", title: "for, while & do-while Loops", explanation: "Three loop forms.", snippet: `for (int i = 1; i <= 3; i++) System.out.print(i);\nint k = 3; while (k > 0) k--;` },
    { id: "pf-j8", code: "J8", title: "Nested Loops & Break/Continue", explanation: "Grid loops and flow control.", snippet: `for (int i = 1; i <= 3; i++) {\n    for (int j = 1; j <= i; j++) System.out.print("*");\n    System.out.println();\n}` },
    { id: "pf-j9", code: "J9", title: "Prime, Factors, GCD, LCM, Fibonacci, Factorial", explanation: "Core mathematical functions.", snippet: `static int gcd(int a, int b) { return b == 0 ? a : gcd(b, a % b); }` },
    { id: "pf-j10", code: "J10", title: "Methods, Overloading & Recursion", explanation: "Reusable methods and base-case recursion.", snippet: `static int fact(int n) { return (n <= 1) ? 1 : n * fact(n - 1); }` },
    { id: "pf-j11", code: "J11", title: "Classes, Objects, Constructors, this & Encapsulation", explanation: "Foundational OOP class.", snippet: `class Student {\n    private String name;\n    Student(String name) { this.name = name; }\n    public String getName() { return name; }\n}` },
    { id: "pf-j12", code: "J12", title: "Pattern Printing & Complexity", explanation: "Right triangle O(N^2) pattern.", snippet: `for (int i = 1; i <= 4; i++) { for (int j = 1; j <= i; j++) System.out.print(j); System.out.println(); }` }
  ];

  const PRACTICE_QUESTIONS = [
    // Level 1 — Beginner (10)
    { id: "pfq-hello", title: "Print Hello World", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: I/O", url: null, hint: "Use System.out.println(\"Hello, World!\"); inside main().", complexity: "O(1)" },
    { id: "pfq-sum2", title: "Sum of Two Numbers", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Operators", url: null, hint: "Read a and b with Scanner and print a + b.", complexity: "O(1)" },
    { id: "pfq-swap2", title: "Swap Two Numbers", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Variables", url: null, hint: "Use a third temporary variable temp = a; a = b; b = temp.", complexity: "O(1)" },
    { id: "pfq-evenodd", title: "Check Even or Odd", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Modulo", url: null, hint: "If n % 2 == 0 -> Even, else Odd.", complexity: "O(1)" },
    { id: "pfq-posneg", title: "Positive, Negative, or Zero", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Conditions", url: null, hint: "Check > 0, < 0, else 0.", complexity: "O(1)" },
    { id: "pfq-max2", title: "Largest of Two Numbers", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Relational", url: null, hint: "Compare a >= b.", complexity: "O(1)" },
    { id: "pfq-max3", title: "Largest of Three Numbers", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Logical", url: null, hint: "Use (a >= b && a >= c) else if (b >= c) else c.", complexity: "O(1)" },
    { id: "pfq-calc", title: "Basic Arithmetic Calculator", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Switch", url: null, hint: "Switch on operator char +, -, *, / (guard / 0).", complexity: "O(1)" },
    { id: "pfq-io", title: "Formatted Student Score Report", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: I/O", url: null, hint: "Use System.out.printf(\"%.2f\", avg).", complexity: "O(1)" },
    { id: "pfq-ops", title: "Quotient & Remainder Calculator", difficulty: "Beginner", platform: "DSAverse Original Practice", pattern: "Level 1: Operators", url: null, hint: "Print a / b and a % b.", complexity: "O(1)" },

    // Level 2 — Conditions (7)
    { id: "pfq-leap", title: "Leap Year Checker", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 2: Conditions", url: null, hint: "(y % 400 == 0) || (y % 4 == 0 && y % 100 != 0).", complexity: "O(1)" },
    { id: "pfq-div", title: "Divisible by 5 and 11", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 2: Conditions", url: null, hint: "Check n % 5 == 0 && n % 11 == 0.", complexity: "O(1)" },
    { id: "pfq-grade", title: "Grade Calculator (A/B/C/D/F)", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 2: else-if", url: null, hint: "Order conditions from >= 90 down to < 40.", complexity: "O(1)" },
    { id: "pfq-vowel", title: "Vowel or Consonant Checker", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 2: Switch", url: null, hint: "Normalize with Character.toLowerCase(ch) and check a,e,i,o,u.", complexity: "O(1)" },
    { id: "pfq-days", title: "Days in a Month", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 2: Switch", url: null, hint: "Handle 31, 30, and February (28 or 29 on leap year).", complexity: "O(1)" },
    { id: "pfq-menu", title: "Menu-Driven Area Calculator", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 2: Switch", url: null, hint: "1: Circle, 2: Rectangle, 3: Triangle.", complexity: "O(1)" },
    { id: "pfq-elig", title: "Driving & Voting Eligibility Check", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 2: Logical", url: null, hint: "Check age >= 18 && hasLicense.", complexity: "O(1)" },

    // Level 3 — Loops & Number Logic (15)
    { id: "pfq-printn", title: "Print Numbers 1 to N", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Loops", url: null, hint: "for (int i = 1; i <= n; i++).", complexity: "O(N)" },
    { id: "pfq-sumn", title: "Sum from 1 to N", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Loops", url: null, hint: "Loop sum += i or formula n*(n+1)/2.", complexity: "O(N) / O(1)" },
    { id: "pfq-table", title: "Multiplication Table of N", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Loops", url: null, hint: "Print n * i for i = 1..10.", complexity: "O(1)" },
    { id: "pfq-cntdig", title: "Count Digits in a Number", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Digit Logic", url: null, hint: "Handle n == 0 (1 digit); divide by 10 in while loop.", complexity: "O(log10(N))" },
    { id: "pfq-sumdig", title: "Sum of Digits", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Digit Logic", url: null, hint: "sum += n % 10; n /= 10;.", complexity: "O(log10(N))" },
    { id: "pfq-revnum", title: "Reverse a Number", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Digit Logic", url: null, hint: "rev = rev * 10 + (n % 10); n /= 10;.", complexity: "O(log10(N))" },
    { id: "pfq-palnum", title: "Palindrome Number", difficulty: "Easy", platform: "GeeksforGeeks", pattern: "Level 3: Digit Logic", url: "https://www.geeksforgeeks.org/palindrome-number-program-in-java/", hint: "Compare original saved number with reversed number.", complexity: "O(log10(N))" },
    { id: "pfq-fact", title: "Factorial of N", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Loops", url: null, hint: "Multiply long res = 1 by i from 2..n.", complexity: "O(N)" },
    { id: "pfq-prime", title: "Check Prime Number", difficulty: "Easy", platform: "GeeksforGeeks", pattern: "Level 3: Math", url: "https://www.geeksforgeeks.org/prime-number-coding-problems/", hint: "Loop i = 2 while i * i <= n; return false if n % i == 0.", complexity: "O(sqrt(N))" },
    { id: "pfq-primerange", title: "Print Primes in Range [L, R]", difficulty: "Easy", platform: "DSAverse Original Practice", pattern: "Level 3: Math", url: null, hint: "Call isPrime(x) for each x in [L, R].", complexity: "O(R * sqrt(R))" },
    { id: "pfq-factors", title: "Print All Factors of N", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Math", url: null, hint: "Loop i from 1 to sqrt(N); print i and N/i.", complexity: "O(sqrt(N))" },
    { id: "pfq-gcd", title: "GCD of Two Numbers", difficulty: "Easy", platform: "GeeksforGeeks", pattern: "Level 3: Euclidean", url: "https://www.geeksforgeeks.org/how-to-find-the-gcd-greatest-common-divisor/", hint: "Euclidean algorithm: gcd(b, a % b).", complexity: "O(log(min(a,b)))" },
    { id: "pfq-lcm", title: "LCM of Two Numbers", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Math", url: null, hint: "(a / gcd(a, b)) * b.", complexity: "O(log(min(a,b)))" },
    { id: "pfq-armstrong", title: "Armstrong Number", difficulty: "Easy", platform: "GeeksforGeeks", pattern: "Level 3: Digit Logic", url: "https://www.geeksforgeeks.org/problems/armstrong-numbers2727/1", hint: "Sum each digit raised to total digit count.", complexity: "O(log10(N))" },
    { id: "pfq-fibo", title: "Fibonacci Series up to N Terms", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 3: Loops", url: null, hint: "Maintain a = 0, b = 1 and advance next = a + b.", complexity: "O(N)" },

    // Level 4 — Patterns (7)
    { id: "pfq-pat-sq", title: "Solid Square Star Pattern", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 4: Patterns", url: null, hint: "N rows x N stars.", complexity: "O(N^2)" },
    { id: "pfq-pat-tri", title: "Right-Angled Star Triangle", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 4: Patterns", url: null, hint: "Row i prints i stars.", complexity: "O(N^2)" },
    { id: "pfq-pat-inv", title: "Inverted Right Triangle", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 4: Patterns", url: null, hint: "Row i prints n - i + 1 stars.", complexity: "O(N^2)" },
    { id: "pfq-pat-pyr", title: "Centered Star Pyramid", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 4: Patterns", url: null, hint: "n - i spaces followed by 2*i - 1 stars.", complexity: "O(N^2)" },
    { id: "pfq-pat-num", title: "Number Pyramid Pattern", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 4: Patterns", url: null, hint: "Print 1..i on row i.", complexity: "O(N^2)" },
    { id: "pfq-pat-hol", title: "Hollow Square Pattern", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 4: Patterns", url: null, hint: "Print * when i==1 || i==n || j==1 || j==n, else space.", complexity: "O(N^2)" },
    { id: "pfq-pat-dia", title: "Diamond Star Pattern", difficulty: "Easy", platform: "DSAverse Original Practice", pattern: "Level 4: Patterns", url: null, hint: "Upper pyramid (1..n) + lower inverted pyramid (n-1..1).", complexity: "O(N^2)" },

    // Level 5 — Methods (4)
    { id: "pfq-m-sum", title: "Sum & Max Using Methods", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 5: Methods", url: null, hint: "Define static int sum(int a, int b) and static int max(int a, int b).", complexity: "O(1)" },
    { id: "pfq-m-prime", title: "Prime Checker Method", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 5: Methods", url: null, hint: "Return boolean from static boolean isPrime(int n).", complexity: "O(sqrt(N))" },
    { id: "pfq-m-fact", title: "Factorial Method (nCr Helper)", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 5: Methods", url: null, hint: "Use long factorial(int n) to compute n! / (r! * (n-r)!).", complexity: "O(N)" },
    { id: "pfq-m-over", title: "Overloaded Area Methods", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 5: Overloading", url: null, hint: "Overload area(double r) and area(double l, double w).", complexity: "O(1)" },

    // Level 6 — Introductory Recursion (4)
    { id: "pfq-r-print", title: "Print 1 to N Recursively", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 6: Recursion", url: null, hint: "Base case n == 0; recurse(n - 1) then print n.", complexity: "O(N)" },
    { id: "pfq-r-sum", title: "Sum of First N Numbers Recursively", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 6: Recursion", url: null, hint: "return n + sum(n - 1); with base case n <= 0 -> 0.", complexity: "O(N)" },
    { id: "pfq-r-fact", title: "Recursive Factorial", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 6: Recursion", url: null, hint: "if (n <= 1) return 1; return n * fact(n - 1);", complexity: "O(N)" },
    { id: "pfq-r-fib", title: "Nth Fibonacci Intro (Recursion)", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 6: Recursion", url: null, hint: "if (n <= 1) return n; return fib(n - 1) + fib(n - 2);", complexity: "O(2^N)" },

    // Level 7 — Basic OOP (5)
    { id: "pfq-oop-class", title: "Create Car Class & Objects", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 7: OOP", url: null, hint: "Define fields brand, year and method display().", complexity: "O(1)" },
    { id: "pfq-oop-ctor", title: "Parameterized Constructor with this", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 7: OOP", url: null, hint: "Assign this.name = name inside constructor.", complexity: "O(1)" },
    { id: "pfq-oop-student", title: "Student Class with Grade Method", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 7: OOP", url: null, hint: "Store marks[] or avg and return letter grade.", complexity: "O(1)" },
    { id: "pfq-oop-encap", title: "BankAccount Encapsulation", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 7: Encapsulation", url: null, hint: "Make balance private; validate amt > 0 in deposit/withdraw.", complexity: "O(1)" },
    { id: "pfq-oop-static", title: "Static Counter Across Objects", difficulty: "Basic", platform: "DSAverse Original Practice", pattern: "Level 7: Static", url: null, hint: "Increment static int count++ inside the constructor.", complexity: "O(1)" }
  ];

  const TRICKS_AND_PATTERNS = [
    { id: "pf-tr-names", title: "Use Meaningful Variable Names", whenToUse: "Every program.", keyIdea: "Clear names like totalSum or leftIdx prevent logic confusion.", javaExample: `int studentCount = 30; // Better than int x = 30;`, commonMistake: "Using a, b, c, d everywhere." },
    { id: "pf-tr-div", title: "Understand Integer Division", whenToUse: "Computing averages, percentages, or midpoints.", keyIdea: "int / int drops fractions; cast at least one operand to double.", javaExample: `double avg = (double) total / count;`, commonMistake: "Writing double avg = total / count;." },
    { id: "pf-tr-mod", title: "Master Modulo (%)", whenToUse: "Even/odd, divisibility, last digit, cyclic wrap-around.", keyIdea: "n % 10 gives the last digit; (idx + 1) % n wraps to 0.", javaExample: `boolean isEven = (n % 2 == 0);`, commonMistake: "Confusing / (quotient) and % (remainder)." },
    { id: "pf-tr-inf", title: "Avoid Infinite Loops & Check Boundaries", whenToUse: "Every for / while loop.", keyIdea: "Ensure the loop variable always moves toward the termination condition.", javaExample: `while (n > 0) { n /= 10; }`, commonMistake: "Forgetting n /= 10 or i++." },
    { id: "pf-tr-overflow", title: "Prevent Integer Overflow with long", whenToUse: "Factorials, sums > 2e9, or large multiplications.", keyIdea: "Cast to long BEFORE multiplying.", javaExample: `long prod = 1L * a * b;`, commonMistake: "long prod = a * b; (overflows in int before widening)." },
    { id: "pf-tr-methods", title: "Break Logic into Small Methods", whenToUse: "Repeating checks like isPrime() or gcd().", keyIdea: "One method = one clear responsibility.", javaExample: `if (isPrime(i)) count++;`, commonMistake: "Writing 100-line main() methods." },
    { id: "pf-tr-dryrun", title: "Trace Small Examples Manually", whenToUse: "Before running or submitting code.", keyIdea: "Trace n = 0, 1, 2, 5 on paper to verify loop bounds.", javaExample: `// Trace: n=153 -> digits 3, 5, 1`, commonMistake: "Guessing loop bounds without tracing." }
  ];

  const EXTERNAL_RESOURCES = [
    { id: "pf-res-gfg", name: "GeeksforGeeks — Java Programming Language", description: "Complete Java fundamentals: syntax, variables, loops, conditions, methods, and OOP.", relevance: "Java Core & Exercises", url: "https://www.geeksforgeeks.org/java/" },
    { id: "pf-res-oracle-tut", name: "Oracle Java Tutorials — Learning the Java Language", description: "Official Oracle tutorials covering language basics, control flow, classes, and objects.", relevance: "Official Language Tutorial", url: "https://docs.oracle.com/javase/tutorial/" },
    { id: "pf-res-tuf", name: "Take U Forward — Striver's A2Z DSA Sheet (Step 1)", description: "Beginner Java basics, pattern printing, basic maths, and introductory recursion.", relevance: "DSA Foundation Roadmap", url: "https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2" },
    { id: "pf-res-oracle-docs", name: "Oracle Java SE Documentation", description: "Official Java SE API & language specifications.", relevance: "Official API Docs", url: "https://docs.oracle.com/en/java/" },
    { id: "pf-res-gfg-loops", name: "GeeksforGeeks — Loops & Decision Making in Java", description: "Detailed examples of if-else, switch, for, while, and do-while in Java.", relevance: "Control Flow & Loops", url: "https://www.geeksforgeeks.org/loops-in-java/" },
    { id: "pf-res-gfg-oop", name: "GeeksforGeeks — OOP Concepts in Java", description: "Beginner guide to Classes, Objects, Encapsulation, Inheritance, and Polymorphism.", relevance: "OOP Foundation", url: "https://www.geeksforgeeks.org/object-oriented-programming-oops-concept-in-java/" }
  ];

  const ROADMAP_SECTIONS = [
    { id: "pf-sec-1", order: 1, title: "01. Introduction to Programming", subtitle: "Programs, algorithms, compiler vs interpreter, source/machine code & IPO model.", kind: "topics", items: SEC_01_INTRO },
    { id: "pf-sec-2", order: 2, title: "02. Java Fundamentals", subtitle: "Java features, JVM/JRE/JDK, compilation, main() method, structure, comments & packages.", kind: "topics", items: SEC_02_JAVA },
    { id: "pf-sec-3", order: 3, title: "03. Variables & Data Types", subtitle: "8 primitives, non-primitives intro, type conversion, casting & overflow.", kind: "topics", items: SEC_03_VARS },
    { id: "pf-sec-4", order: 4, title: "04. Input & Output", subtitle: "print/println/printf, Scanner int/double/char inputs & common Scanner pitfalls.", kind: "topics", items: SEC_04_IO },
    { id: "pf-sec-5", order: 5, title: "05. Operators", subtitle: "Arithmetic, modulo, assignment, relational, logical, bitwise intro & precedence.", kind: "topics", items: SEC_05_OPS },
    { id: "pf-sec-6", order: 6, title: "06. Conditional Statements", subtitle: "if, if-else, else-if, nested if, switch, ternary & decision patterns.", kind: "topics", items: SEC_06_COND },
    { id: "pf-sec-7", order: 7, title: "07. Loops", subtitle: "for, while, do-while, nested loops, break, continue & loop tracing.", kind: "topics", items: SEC_07_LOOPS },
    { id: "pf-sec-8", order: 8, title: "08. Basic Mathematics for Programming", subtitle: "Digit logic, Armstrong, prime numbers, divisors, Euclidean GCD, LCM & modular math.", kind: "topics", items: SEC_08_MATH },
    { id: "pf-sec-9", order: 9, title: "09. Logic Building Exercises", subtitle: "Core beginner exercises with logic, Java code, dry runs & complexity.", kind: "topics", items: SEC_09_LOGIC },
    { id: "pf-sec-10", order: 10, title: "10. Methods / Functions", subtitle: "Declaration, parameters, return types, overloading, scope & static.", kind: "topics", items: SEC_10_METHODS },
    { id: "pf-sec-11", order: 11, title: "11. Recursion Introduction", subtitle: "Base case, recursive case, call stack, factorial, sum & Fibonacci intro.", kind: "topics", items: SEC_11_REC },
    { id: "pf-sec-12", order: 12, title: "12. Basic OOP Foundation", subtitle: "Class, Object, fields, methods, constructors, this, static & 4 OOP pillars intro.", kind: "topics", items: SEC_12_OOP },
    { id: "pf-sec-13", order: 13, title: "13. Pattern Printing", subtitle: "Square, triangle, inverted triangle, pyramid, number & hollow nested-loop patterns.", kind: "topics", items: SEC_13_PATTERNS },
    { id: "pf-sec-14", order: 14, title: "14. Time Complexity Introduction", subtitle: "Big O orders O(1) to O(2^N), sequential vs nested loops & cases.", kind: "topics", items: SEC_14_COMPLEXITY },
    { id: "pf-sec-15", order: 15, title: "15. Final Revision & Foundation Checklist", subtitle: "Complete readiness checkpoint before Arrays & Strings.", kind: "topics", items: SEC_15_REV }
  ];

  const PF_LEVEL_4_IDS = PRACTICE_QUESTIONS.filter((q) => /^Level [12]:/.test(q.pattern)).map((q) => q.id);
  const PF_LEVEL_5_IDS = PRACTICE_QUESTIONS.filter((q) => /^Level [34]:/.test(q.pattern)).map((q) => q.id);
  const PF_LEVEL_6_IDS = PRACTICE_QUESTIONS.filter((q) => /^Level [567]:/.test(q.pattern)).map((q) => q.id);

  const LEVEL_SECTIONS = [
    { id: "pf-lvl-4", order: 4, title: "Beginner Practice — I/O, Conditions & Loops", subtitle: `${PF_LEVEL_4_IDS.length} foundational exercises on variables, branching, and loop tracing.`, kind: "questions", questionIds: PF_LEVEL_4_IDS },
    { id: "pf-lvl-5", order: 5, title: "Intermediate Practice — Math, Logic & Patterns", subtitle: `${PF_LEVEL_5_IDS.length} logic-building problems on digit manipulation, primes, GCD, and nested-loop patterns.`, kind: "questions", questionIds: PF_LEVEL_5_IDS },
    { id: "pf-lvl-6", order: 6, title: "Advanced Foundation — Methods, Recursion & OOP", subtitle: `${PF_LEVEL_6_IDS.length} exercises on modular functions, recursive thinking, and class design.`, kind: "questions", questionIds: PF_LEVEL_6_IDS }
  ];

  const LEGACY_TO_ACTIVE_MAP = {};
  for (const n of NOTES_SECTIONS) LEGACY_TO_ACTIVE_MAP[n.id] = "pf-pdf-a-to-z";
  for (const j of JAVA_EXAMPLES) LEGACY_TO_ACTIVE_MAP[j.id] = "pf-pdf-java-syntax";
  for (const sec of ROADMAP_SECTIONS) {
    for (const item of (sec.items || [])) {
      LEGACY_TO_ACTIVE_MAP[item.id] = sec.order <= 7 ? "pf-pdf-java-syntax" : "pf-pdf-a-to-z";
    }
  }

  const LEGACY_TRACKABLE_IDS = [
    ...NOTES_SECTIONS.map((s) => s.id),
    ...JAVA_EXAMPLES.map((s) => s.id),
    ...ROADMAP_SECTIONS.flatMap((sec) => (sec.items || []).map((i) => i.id))
  ];

  // Active 7-level trackable items only (matches UI sections 1..6: 2 PDFs + Tricks + Beginner + Intermediate + Advanced)
  const TRACKABLE_IDS = [
    "pf-pdf-a-to-z",
    "pf-pdf-java-syntax",
    ...TRICKS_AND_PATTERNS.map((p) => p.id),
    ...PF_LEVEL_4_IDS,
    ...PF_LEVEL_5_IDS,
    ...PF_LEVEL_6_IDS
  ];

  const DSA_FUNDAMENTALS_SHEET = {
    topicId: "programming-fundamentals",
    orderNum: "01",
    title: "Programming Fundamentals",
    subtitle: "Fundamentals A-to-Z PDF, Java Syntax Guide, Tricks & Patterns, 52 Exercises & Resources",
    roadmapSections: ROADMAP_SECTIONS,
    levelSections: LEVEL_SECTIONS,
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
    module.exports = { DSA_FUNDAMENTALS_SHEET };
  }
  if (rootScope) {
    rootScope.DSA_FUNDAMENTALS_SHEET = DSA_FUNDAMENTALS_SHEET;
  }
})(typeof window !== "undefined" ? window : globalThis);
