"use strict";

/**
 * DSAverse Learning Coach — Topic 03: Strings (Java Edition)
 * Single Source of Truth for:
 *   - 9-Section Expandable Strings Roadmap (01 Fundamentals .. 09 Revision)
 *   - A. Notes (S-A1..S-A9)
 *   - B. PPT / Visual Learning (Strings_Java_Learning.pptx — 25 slides)
 *   - C. Java Syntax & Examples (26 runnable Java examples)
 *   - D. Practice Questions (40 verified LeetCode & GeeksforGeeks problems)
 *   - E. Tricks & Patterns (12 actionable Java String tricks)
 *   - F. External Learning Resources (verified references)
 */
(function initDsaStringsData(rootScope) {
  const NOTES_SECTIONS = [
    {
      id: "str-note-1",
      code: "S1",
      title: "String Fundamentals",
      summary: "What a String is, char vs String, indexing, length(), empty vs null, immutability, String Pool, and references.",
      blocks: [
        {
          heading: "What is a String & String vs char",
          paragraphs: [
            "A String is a sequence of characters used to store text such as names, sentences, or tokens. Unlike char (a 2-byte primitive holding a single character in single quotes like 'A'), String in Java is a reference class (java.lang.String) enclosed in double quotes like \"DSAverse\".",
            "Characters in a String are zero-indexed from 0 to s.length() - 1. Note that arrays use the field arr.length (no parentheses), whereas Strings use the method s.length()."
          ]
        },
        {
          heading: "Empty String vs Null, Immutability & String Pool",
          bullets: [
            "Empty String (\"\"): a valid String object with length 0. Calling s.length() returns 0 safely.",
            "Null String (null): no String object exists at all. Calling s.length() throws NullPointerException.",
            "Immutability: once created, a String's characters cannot be changed. Operations like s + \"!\" create a brand-new String object.",
            "String Pool: Java caches string literals like \"hello\" in a special heap area (String Constant Pool) so identical literals share memory, whereas new String(\"hello\") forces a separate heap object."
          ]
        }
      ],
      diagram: {
        caption: "Zero-Based String Indexing: String s = \"DSAverse\";  (s.length() == 8, valid indices = 0..7)",
        cells: ["'D'", "'S'", "'A'", "'v'", "'e'", "'r'", "'s'", "'e'"]
      }
    },
    {
      id: "str-note-2",
      code: "S2",
      title: "Java String Creation & Input",
      summary: "Literals vs new String(), Scanner next() vs nextLine(), handling spaces, charAt(), and toCharArray().",
      blocks: [
        {
          heading: "Creating & Reading Strings Safely",
          bullets: [
            "Literal: String s = \"Java\"; (recommended; uses String Pool).",
            "Constructor: String s = new String(\"Java\"); (creates a new Heap object).",
            "sc.next(): reads one whitespace-delimited word.",
            "sc.nextLine(): reads the entire line including spaces. Remember to consume a leftover newline after sc.nextInt() before calling sc.nextLine().",
            "s.toCharArray(): converts an immutable String into a mutable char[] when in-place swaps are needed."
          ]
        }
      ],
      code: `String s1 = "DSAverse";
String s2 = new String("DSAverse");
char ch = s1.charAt(0);          // 'D'
char[] chars = s1.toCharArray(); // Mutable copy`
    },
    {
      id: "str-note-3",
      code: "S3",
      title: "String Operations",
      summary: "Concatenation, comparison, substring, searching, replacement, splitting, joining, trimming, case, frequency, reverse & palindrome.",
      blocks: [
        {
          heading: "Core Operations at a Glance",
          bullets: [
            "Concatenation: s1 + s2 or s1.concat(s2) (use StringBuilder inside loops).",
            "Comparison: s1.equals(s2), s1.equalsIgnoreCase(s2), s1.compareTo(s2).",
            "Substring: s.substring(start, end) includes start and excludes end.",
            "Searching: s.contains(\"sub\"), s.indexOf('a'), s.lastIndexOf('a').",
            "Transformations: s.replace('a', 'b'), s.split(\",\"), String.join(\"-\", arr), s.trim(), s.strip(), s.toLowerCase(), s.toUpperCase()."
          ]
        }
      ]
    },
    {
      id: "str-note-4",
      code: "S4",
      title: "String Immutability Explained",
      summary: "Why Strings are immutable in Java, loop concatenation cost O(n^2), and when StringBuilder is needed.",
      blocks: [
        {
          heading: "Why Immutability Matters in DSA",
          paragraphs: [
            "Every time you write ans = ans + ch inside a loop of n iterations, Java allocates a new String and copies all previous characters: 1 + 2 + ... + n = O(n^2) total work!",
            "Java keeps Strings immutable for String Pool sharing, HashMap key hashcode caching, thread safety, and security (file paths, URLs, credentials). Whenever you build or mutate text in a loop, use StringBuilder for O(n) total time."
          ]
        }
      ]
    },
    {
      id: "str-note-5",
      code: "S5",
      title: "StringBuilder",
      summary: "Mutable character buffer: creation, append(), insert(), delete(), deleteCharAt(), reverse(), replace(), length(), capacity().",
      blocks: [
        {
          heading: "Key StringBuilder Methods",
          bullets: [
            "new StringBuilder() / new StringBuilder(s): creates a mutable buffer.",
            "append(x), insert(idx, x), delete(start, end), deleteCharAt(idx), replace(start, end, str), reverse().",
            "length() returns current character count; capacity() returns allocated buffer slots.",
            "toString() converts the finished buffer back into a String."
          ]
        }
      ],
      code: `StringBuilder sb = new StringBuilder("DSA");
sb.append("verse");       // "DSAverse"
sb.insert(3, "-");        // "DSA-verse"
sb.deleteCharAt(3);       // "DSAverse"
sb.reverse();             // "esrevASD"
String out = sb.toString();`
    },
    {
      id: "str-note-6",
      code: "S6",
      title: "StringBuffer & Comparison",
      summary: "Beginner-friendly comparison of String, StringBuilder, and StringBuffer.",
      blocks: [
        {
          heading: "Choosing the Right Class",
          bullets: [
            "String: Immutable, Pool-cached, best for fixed constants and HashMap keys.",
            "StringBuilder: Mutable, NOT thread-safe, fastest choice for loops and DSA problems.",
            "StringBuffer: Mutable, thread-safe (synchronized methods), slightly slower due to locking overhead."
          ]
        }
      ]
    },
    {
      id: "str-note-7",
      code: "S7",
      title: "String Operation Complexities",
      summary: "Realistic Big O complexities for common Java String operations.",
      table: {
        headers: ["Operation", "Time Complexity", "Space Complexity", "Notes"],
        rows: [
          ["charAt(i) / length()", "O(1)", "O(1)", "Direct index read / cached length."],
          ["equals(t) / compareTo(t)", "O(min(n, m))", "O(1)", "Compares character by character until mismatch."],
          ["substring(l, r)", "O(r - l)", "O(r - l)", "Copies characters into a new String (Java 7+)."],
          ["s += ch in loop (n times)", "O(n^2)", "O(n^2) churn", "Allocates and copies growing string each step."],
          ["StringBuilder.append(ch)", "O(1) amortized", "O(n) total", "Doubles internal buffer only when full."],
          ["indexOf(pattern) naive", "O(n * m)", "O(1)", "Worst case checks every alignment."],
          ["KMP / Z / Rabin-Karp", "O(n + m)", "O(m)", "Linear-time pattern matching."]
        ]
      }
    },
    {
      id: "str-note-8",
      code: "S8",
      title: "Common Java String Mistakes",
      summary: "11 frequent bugs: == vs equals, length vs length(), nextLine() trap, null checks, loop concatenation & bounds.",
      blocks: [
        {
          heading: "Mistakes to Avoid",
          bullets: [
            "1. Using == instead of .equals() to compare String contents.",
            "2. Calling s.equals(\"ok\") when s might be null (use \"ok\".equals(s)).",
            "3. Writing s.length instead of s.length().",
            "4. Accessing s.charAt(s.length()) or calling charAt(0) on empty \"\".",
            "5. Using sc.next() when input has spaces, or forgetting newline cleanup before sc.nextLine().",
            "6. Concatenating s += ch inside a loop instead of StringBuilder.",
            "7. Forgetting s.substring(l, r) excludes index r.",
            "8. Assuming s.toLowerCase() mutates s in-place (it returns a new String!).",
            "9. Case-sensitive comparisons when problem asks for case-insensitive matching.",
            "10. Incorrect palindrome loop bounds or skipping non-alphanumeric filtering.",
            "11. Applying char[26] frequency arrays on inputs containing uppercase/digits/symbols."
          ]
        }
      ]
    },
    {
      id: "str-note-9",
      code: "S9",
      title: "Core String Problem Patterns",
      summary: "Overview of Two Pointers, Frequency Counting, HashMap, Sliding Window, Sorting, StringBuilder, Prefix/Suffix, Palindrome & Anagram patterns.",
      blocks: [
        {
          heading: "When to Use Each Pattern",
          bullets: [
            "Two Pointers: reversing, palindromes, word reversal, string compression.",
            "Frequency Counting (int[26] / int[128]): anagrams, ransom note, permutations.",
            "HashMap<Character, Integer>: general Unicode counts, isomorphic mapping, first unique char.",
            "Sliding Window: longest/minimum substring with constraints (unique chars, k distinct).",
            "Sorting char[]: canonical anagram key (\"eat\" -> \"aet\").",
            "StringBuilder: building decoded/compressed/filtered strings in O(n).",
            "Prefix/Suffix & Palindrome Expansion: longest common prefix, longest palindromic substring."
          ]
        }
      ]
    }
  ];

  // =========================================================================
  // 9-SECTION EXPANDABLE STRINGS ROADMAP HIERARCHY
  // =========================================================================
  const STR_FUNDAMENTALS = [
    { id: "str-f-what", title: "What is a String?", explanation: "A String is an ordered sequence of characters representing text. In Java it is a class (java.lang.String) with built-in methods for searching, slicing, and comparing.", javaCode: `String greeting = "Hello, DSAverse!";\nSystem.out.println(greeting);`, dryRun: "\"Hello, DSAverse!\" holds 16 characters at indices 0..15.", complexity: "Creation from literal: O(1) reference.", commonMistake: "Treating String like a primitive type." },
    { id: "str-f-char", title: "Character and String Difference", explanation: "char is a 16-bit primitive holding one character in single quotes ('A'). String is an object holding 0 or more characters in double quotes (\"A\").", javaCode: `char ch = 'A';\nString s = "A";\nSystem.out.println(ch == 'A');       // true\nSystem.out.println(s.equals("A"));   // true`, dryRun: "'A' is 2-byte primitive; \"A\" is a String object of length 1.", complexity: "char compare: O(1).", commonMistake: "Writing char c = \"A\"; (compile error) or comparing Strings with ==." },
    { id: "str-f-index", title: "String Indexing", explanation: "Characters are indexed starting at 0 up to s.length() - 1. Access any character in O(1) with s.charAt(index).", javaCode: `String s = "Java";\nSystem.out.println(s.charAt(0)); // 'J'\nSystem.out.println(s.charAt(3)); // 'a'`, dryRun: "Indices of \"Java\": [0]='J', [1]='a', [2]='v', [3]='a'.", complexity: "charAt(i): O(1).", commonMistake: "Accessing s[0] like C++/Python (Java Strings require s.charAt(0))." },
    { id: "str-f-length", title: "String Length", explanation: "s.length() returns the number of characters in the String. Unlike arr.length on arrays, String uses parentheses.", javaCode: `String s = "Strings";\nSystem.out.println(s.length()); // 7`, dryRun: "\"Strings\" has 7 chars -> valid indices 0..6.", complexity: "length(): O(1).", commonMistake: "Writing s.length without () (compile error)." },
    { id: "str-f-immut", title: "String Immutability", explanation: "Once a String is created, its internal characters cannot be modified. Reassigning s = s + \"x\" creates a new String object.", javaCode: `String s = "DSA";\ns.concat("verse");            // Ignored! s is still "DSA"\ns = s.concat("verse");        // s now points to "DSAverse"`, dryRun: "s.concat() returns a new String; original \"DSA\" stays unchanged.", complexity: "Concatenation copies n+m chars: O(n+m).", commonMistake: "Calling s.toUpperCase() or s.trim() without assigning the returned String." },
    { id: "str-f-pool", title: "String Constant Pool", explanation: "Java stores string literals in a shared pool inside the Heap so identical literals reuse the same object, saving memory.", javaCode: `String a = "code";\nString b = "code";\nString c = new String("code");\nSystem.out.println(a == b);      // true (same pool ref)\nSystem.out.println(a == c);      // false (new heap object)\nSystem.out.println(a.equals(c)); // true (same content)`, dryRun: "a and b share the pooled literal; c sits outside the pool.", complexity: "Pool lookup at class load.", commonMistake: "Using new String(\"...\") unnecessarily in normal code." },
    { id: "str-f-empty-null", title: "Empty String vs null", explanation: "Empty string \"\" is an existing object with length 0. null means no object reference exists at all.", javaCode: `String empty = "";\nString missing = null;\nSystem.out.println(empty.length()); // 0\nif (missing != null) System.out.println(missing.length());`, dryRun: "empty.isEmpty() -> true; calling missing.isEmpty() throws NullPointerException.", complexity: "O(1).", commonMistake: "Checking s.length() == 0 before checking s != null." }
  ];

  const STR_JAVA_BASICS = [
    { id: "str-b-decl", title: "Declaration", explanation: "Declare a String reference variable using String name;.", javaCode: `String firstName;\nString topic = "Strings";`, complexity: "O(1).", commonMistake: "Using lowercase string instead of String." },
    { id: "str-b-init", title: "Initialization (Literal vs new)", explanation: "Initialize via string literal or constructor from char[] / String.", javaCode: `String a = "DSAverse";\nchar[] letters = {'J', 'a', 'v', 'a'};\nString b = new String(letters); // "Java"`, complexity: "new String(char[]): O(n).", commonMistake: "Confusing char[] with String directly without converting." },
    { id: "str-b-scanner", title: "Scanner Input (next())", explanation: "sc.next() reads the next whitespace-separated token.", javaCode: `Scanner sc = new Scanner(System.in);\nif (sc.hasNext()) {\n    String word = sc.next();\n    System.out.println(word);\n}`, complexity: "O(n).", commonMistake: "Expecting sc.next() to read spaces." },
    { id: "str-b-line", title: "Reading Complete Lines (nextLine())", explanation: "sc.nextLine() reads an entire line including spaces until newline.", javaCode: `Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nsc.nextLine(); // consume leftover newline!\nString line = sc.nextLine();`, complexity: "O(n).", commonMistake: "Calling nextLine() right after nextInt() without consuming the trailing newline." },
    { id: "str-b-access", title: "Accessing Characters & Bounds", explanation: "Guard index i >= 0 && i < s.length() before accessing s.charAt(i).", javaCode: `String s = "Hello";\nfor (int i = 0; i < s.length(); i++) {\n    System.out.println(i + ": " + s.charAt(i));\n}`, complexity: "O(1) per access, O(n) loop.", commonMistake: "Using i <= s.length() in the loop condition." },
    { id: "str-b-charat", title: "charAt() Deep Dive", explanation: "Returns char at index i. Useful for two-pointer comparisons without creating a char[] copy.", javaCode: `String s = "radar";\nboolean endsMatch = s.charAt(0) == s.charAt(s.length() - 1); // true`, complexity: "O(1) time, O(1) space.", commonMistake: "Trying to assign s.charAt(0) = 'R' (invalid in Java)." },
    { id: "str-b-len", title: "length() & isEmpty()", explanation: "Check s.length() == 0 or s.isEmpty() to guard empty strings.", javaCode: `String s = "";\nif (s.isEmpty()) System.out.println("Empty!");`, complexity: "O(1).", commonMistake: "Using s.isBlank() vs s.isEmpty() without noticing whitespace." },
    { id: "str-b-print", title: "Printing Strings & Chars", explanation: "Use System.out.println(s) or printf for formatted output.", javaCode: `String topic = "Strings";\nSystem.out.printf("Topic: %s (len=%d)%n", topic, topic.length());`, complexity: "O(n).", commonMistake: "Adding char + char ('a' + 'b' prints integer 195 instead of \"ab\"!)." }
  ];

  const STR_LOGIC_TOPICS = [
    { id: "str-l-concat", title: "Concatenation & Building Strings", explanation: "Combine strings with + for small fixed joins, and StringBuilder inside loops.", javaCode: `StringBuilder sb = new StringBuilder();\nfor (int i = 0; i < 4; i++) sb.append((char)('a' + i));\nSystem.out.println(sb.toString()); // "abcd"`, dryRun: "Appends 'a','b','c','d' in O(n) total.", complexity: "O(n) time, O(n) space.", commonMistake: "Using res += ch in a loop (O(n^2))." },
    { id: "str-l-compare", title: "Compare Two Strings & Equality", explanation: "Check character-by-character equality using equals() or a manual loop.", javaCode: `boolean same = s1.length() == s2.length();\nfor (int i = 0; same && i < s1.length(); i++) {\n    if (s1.charAt(i) != s2.charAt(i)) same = false;\n}`, dryRun: "\"abc\" vs \"abc\" -> all indices match -> true.", complexity: "O(n) time, O(1) space.", commonMistake: "Using == on String objects." },
    { id: "str-l-printchars", title: "Print Each Character & Count Characters", explanation: "Iterate 0..s.length()-1 to visit or count non-space characters.", javaCode: `int count = 0;\nfor (int i = 0; i < s.length(); i++) {\n    if (s.charAt(i) != ' ') count++;\n}`, dryRun: "\"hi all\" -> 5 non-space chars.", complexity: "O(n) time, O(1) space.", commonMistake: "Counting spaces when only letters were asked." },
    { id: "str-l-vowels", title: "Count Vowels, Consonants, Digits & Spaces", explanation: "Classify each character using Character.isLetter, Character.isDigit, and a vowel check.", javaCode: `int v = 0, c = 0, d = 0, sp = 0;\nfor (char ch : s.toLowerCase().toCharArray()) {\n    if (ch >= 'a' && ch <= 'z') {\n        if ("aeiou".indexOf(ch) >= 0) v++; else c++;\n    } else if (Character.isDigit(ch)) d++;\n    else if (ch == ' ') sp++;\n}`, dryRun: "\"Java 101\" -> v=2, c=2, d=3, sp=1.", complexity: "O(n) time, O(n) for toCharArray.", commonMistake: "Counting digits or punctuation as consonants." },
    { id: "str-l-cases", title: "Count Uppercase, Lowercase & Toggle Case", explanation: "Use ASCII ranges ('A'..'Z', 'a'..'z') or Character.toUpperCase / toLowerCase.", javaCode: `StringBuilder toggled = new StringBuilder();\nfor (char ch : s.toCharArray()) {\n    if (Character.isUpperCase(ch)) toggled.append(Character.toLowerCase(ch));\n    else if (Character.isLowerCase(ch)) toggled.append(Character.toUpperCase(ch));\n    else toggled.append(ch);\n}`, dryRun: "\"AbC\" -> \"aBc\".", complexity: "O(n) time, O(n) space.", commonMistake: "Mutating char without checking if it is actually a letter." },
    { id: "str-l-search", title: "First/Last Character & First Occurrence", explanation: "Access charAt(0), charAt(n-1), or scan for target character.", javaCode: `int firstIdx = -1;\nfor (int i = 0; i < s.length(); i++) {\n    if (s.charAt(i) == target) { firstIdx = i; break; }\n}`, dryRun: "\"banana\", target='a' -> breaks at i=1.", complexity: "O(n) time, O(1) space.", commonMistake: "Forgetting break and returning the last occurrence instead." },
    { id: "str-l-freq", title: "Count Target Char & Character Frequency", explanation: "Use int[26] for lowercase letters or HashMap<Character, Integer> for any characters.", javaCode: `int[] freq = new int[26];\nfor (char ch : s.toCharArray()) freq[ch - 'a']++;`, dryRun: "\"aba\" -> freq[0]=2, freq[1]=1.", complexity: "O(n) time, O(1) space (26 slots).", commonMistake: "Negative index crash if s contains uppercase or spaces when indexing ch - 'a'." },
    { id: "str-l-spaces-rm", title: "Remove Spaces & Remove Particular Character", explanation: "Filter characters into a StringBuilder skipping spaces or target char.", javaCode: `StringBuilder sb = new StringBuilder();\nfor (char ch : s.toCharArray()) {\n    if (ch != ' ' && ch != skipChar) sb.append(ch);\n}`, dryRun: "\"a b c\", skip 'b' -> \"ac\".", complexity: "O(n) time, O(n) space.", commonMistake: "Using replaceAll with regex meta-characters like '.' or '*' unescaped." },
    { id: "str-l-words", title: "Count Number of Words", explanation: "Trim leading/trailing spaces and count transitions from space to non-space (or split(\"\\\\s+\")).", javaCode: `int words = 0;\nfor (int i = 0; i < s.length(); i++) {\n    if (s.charAt(i) != ' ' && (i == 0 || s.charAt(i - 1) == ' ')) words++;\n}`, dryRun: "\"  hi   there \" -> transitions at 'h' and 't' -> 2 words.", complexity: "O(n) time, O(1) space.", commonMistake: "s.split(\" \").length returns 1 on \"\" and counts empty tokens on multiple spaces." },
    { id: "str-l-reverse", title: "Reverse a String", explanation: "Convert to char[] and swap left/right pointers, or use new StringBuilder(s).reverse().toString().", javaCode: `char[] a = s.toCharArray();\nfor (int l = 0, r = a.length - 1; l < r; l++, r--) {\n    char t = a[l]; a[l] = a[r]; a[r] = t;\n}\nString rev = new String(a);`, dryRun: "\"code\" -> swap(0,3)=\"eodc\" -> swap(1,2)=\"edoc\".", complexity: "O(n) time, O(n) space.", commonMistake: "Trying to swap characters directly on an immutable String." },
    { id: "str-l-palindrome", title: "Palindrome Check", explanation: "Compare s.charAt(l) and s.charAt(r) moving inward until l >= r.", javaCode: `int l = 0, r = s.length() - 1;\nboolean isPal = true;\nwhile (l < r) {\n    if (s.charAt(l++) != s.charAt(r--)) { isPal = false; break; }\n}`, dryRun: "\"madam\": (0,4)'m'=='m', (1,3)'a'=='a', (2,2) stops -> true.", complexity: "O(n) time, O(1) space.", commonMistake: "Allocating a reversed copy when O(1) space two-pointer works." },
    { id: "str-l-dedup", title: "Remove Duplicate Characters & Replace", explanation: "Track seen characters in a boolean[256] or LinkedHashSet and append unseen ones to StringBuilder.", javaCode: `boolean[] seen = new boolean[256];\nStringBuilder sb = new StringBuilder();\nfor (char ch : s.toCharArray()) {\n    if (!seen[ch]) { seen[ch] = true; sb.append(ch); }\n}`, dryRun: "\"programming\" -> \"progamin\".", complexity: "O(n) time, O(1) space.", commonMistake: "Using HashSet iteration order (unordered) instead of preserving original order." }
  ];

  const STR_TOOLS = [
    { id: "str-t-sb", title: "StringBuilder", explanation: "Fast mutable character buffer for single-threaded string construction in O(n) time.", javaCode: `StringBuilder sb = new StringBuilder("abc");\nsb.append("def").insert(3, "-").deleteCharAt(3);\nSystem.out.println(sb.toString()); // "abcdef"`, complexity: "append: O(1) amortized; reverse: O(n).", commonMistake: "Comparing two StringBuilders with .equals() (StringBuilder doesn't override Object.equals!)." },
    { id: "str-t-sbuf", title: "StringBuffer Overview", explanation: "Thread-safe synchronized sibling of StringBuilder. Same API, slightly slower in single-threaded code.", javaCode: `StringBuffer buf = new StringBuffer("Safe");\nbuf.append(" Text");`, complexity: "O(1) amortized append (with lock).", commonMistake: "Using StringBuffer in LeetCode single-threaded solutions instead of StringBuilder." },
    { id: "str-t-split", title: "split() & join()", explanation: "Splits a String around a regex delimiter into String[], and joins with String.join().", javaCode: `String[] words = "one,two,three".split(",");\nString line = String.join(" ", words);`, complexity: "O(n).", commonMistake: "Forgetting split(\".\") treats '.' as regex wildcard — use split(\"\\\\.\")." },
    { id: "str-t-trim", title: "trim() and strip()", explanation: "trim() removes ASCII <= ' '; strip() (Java 11+) also removes all Unicode whitespace.", javaCode: `String clean = "  hello world  ".strip();`, complexity: "O(n).", commonMistake: "Calling s.trim() without saving the returned String." },
    { id: "str-t-search", title: "contains(), indexOf(), startsWith(), endsWith()", explanation: "Built-in substring checks and prefix/suffix tests.", javaCode: `String s = "DSAverse";\nboolean ok = s.contains("ver") && s.startsWith("DSA") && s.endsWith("se");\nint idx = s.indexOf('v'); // 3`, complexity: "O(n * m) worst case for contains/indexOf; O(m) for startsWith/endsWith.", commonMistake: "Not checking indexOf(...) == -1 when absent." },
    { id: "str-t-eq", title: "equals(), equalsIgnoreCase(), compareTo()", explanation: "Content equality and lexicographical ordering (<0, 0, >0).", javaCode: `boolean a = "Java".equals("Java");            // true\nboolean b = "Java".equalsIgnoreCase("java");  // true\nint cmp = "apple".compareTo("banana");        // < 0`, complexity: "O(min(n, m)).", commonMistake: "Using == instead of equals()." },
    { id: "str-t-tochar", title: "toCharArray() & String.valueOf()", explanation: "Convert between String and char[] cleanly.", javaCode: `char[] arr = "hello".toCharArray();\narr[0] = 'H';\nString out = String.valueOf(arr); // "Hello"`, complexity: "O(n) time, O(n) space.", commonMistake: "Calling arr.toString() instead of new String(arr) or String.valueOf(arr)." }
  ];

  const STR_INTERMEDIATE_PATTERNS = [
    {
      id: "str-p-2ptr",
      title: "Two Pointers on Strings",
      subtopics: ["Reverse String", "Valid Palindrome", "Symmetric comparison"],
      whatIsIt: "Two indices (typically left=0, right=n-1) moving toward each other or at different speeds on a String or char[].",
      whyUseIt: "Checks symmetry or reverses characters in O(n) time and O(1) extra space (on char[]).",
      whenToRecognize: "Palindromes, reversing strings/words, or comparing from both ends.",
      bruteForce: "Build a reversed copy of the string and compare with equals() -> O(n) extra space.",
      optimized: "Compare s.charAt(l) and s.charAt(r) inward, skipping non-alphanumeric characters if required.",
      javaExample: `int l = 0, r = s.length() - 1;\nwhile (l < r) {\n    while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;\n    while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;\n    if (Character.toLowerCase(s.charAt(l++)) != Character.toLowerCase(s.charAt(r--))) return false;\n}\nreturn true;`,
      dryRun: "\"A man, a plan\": 'A'/'n'? skips punctuation & spaces, compares lowercase letters symmetrically -> true.",
      timeComplexity: "O(n)",
      spaceComplexity: "O(1)",
      commonMistakes: "Forgetting l < r inside the inner skip while-loops (causes IndexOutOfBounds).",
      relatedQuestions: ["Reverse String", "Valid Palindrome", "Reverse Words in a String"]
    },
    {
      id: "str-p-freq",
      title: "Frequency Counting (int[26] / int[128])",
      subtopics: ["Character counts", "Anagram checking", "Duplicate characters"],
      whatIsIt: "Mapping each character directly to an array slot (e.g., ch - 'a') to count occurrences in O(1) per character.",
      whyUseIt: "Faster and lighter than a HashMap when the character set is fixed (lowercase English or ASCII).",
      whenToRecognize: "Anagrams, ransom note, find the difference, or checking character permutations.",
      bruteForce: "Nested loops or sorting strings in O(n log n).",
      optimized: "Increment counts for string s, decrement for string t, verify all counts equal 0.",
      javaExample: `int[] cnt = new int[26];\nfor (int i = 0; i < s.length(); i++) {\n    cnt[s.charAt(i) - 'a']++;\n    cnt[t.charAt(i) - 'a']--;\n}\nfor (int c : cnt) if (c != 0) return false;\nreturn true;`,
      dryRun: "s=\"anagram\", t=\"nagaram\" -> increments & decrements cancel out to all zeros -> true.",
      timeComplexity: "O(n)",
      spaceComplexity: "O(1) (26 integers)",
      commonMistakes: "Forgetting to check s.length() == t.length() upfront.",
      relatedQuestions: ["Valid Anagram", "Ransom Note", "Find the Difference"]
    },
    {
      id: "str-p-hashmap",
      title: "HashMap Character Tracking",
      subtopics: ["Frequency maps", "First non-repeating character", "Bi-directional mapping"],
      whatIsIt: "Using HashMap<Character, Integer> or HashMap<Character, Character> for arbitrary character sets and mappings.",
      whyUseIt: "Handles Unicode characters and 1-to-1 structural mappings cleanly.",
      whenToRecognize: "Isomorphic strings, first unique character, or grouping by character patterns.",
      bruteForce: "For each character, scan the entire string to count occurrences -> O(n^2).",
      optimized: "One pass to build frequency map, second pass to find first character with count 1.",
      javaExample: `Map<Character, Integer> map = new HashMap<>();\nfor (char ch : s.toCharArray()) map.put(ch, map.getOrDefault(ch, 0) + 1);\nfor (int i = 0; i < s.length(); i++) {\n    if (map.get(s.charAt(i)) == 1) return i;\n}\nreturn -1;`,
      dryRun: "\"leetcode\" -> 'l':1, 'e':3, 't':1... -> first index with count 1 is 0 ('l').",
      timeComplexity: "O(n)",
      spaceComplexity: "O(k) where k is alphabet size",
      commonMistakes: "Checking only s -> t mapping in Isomorphic Strings without checking t -> s uniqueness.",
      relatedQuestions: ["First Unique Character in a String", "Isomorphic Strings", "Roman to Integer"]
    },
    {
      id: "str-p-sw",
      title: "Sliding Window on Strings",
      subtopics: ["Longest substring without repeating chars", "Fixed-size anagram window", "Window contraction"],
      whatIsIt: "A dynamic [left..right] substring window whose character frequencies or last-seen indices are updated incrementally.",
      whyUseIt: "Solves substring search/optimization problems in O(n) instead of checking O(n^2) substrings.",
      whenToRecognize: "Longest/shortest substring with unique chars, at most k distinct chars, or containing all chars of t.",
      bruteForce: "Generate all O(n^2) substrings and validate each -> O(n^3).",
      optimized: "Expand right; when a duplicate or invalid condition occurs, jump or advance left.",
      javaExample: `int[] last = new int[128];\nArrays.fill(last, -1);\nint left = 0, best = 0;\nfor (int r = 0; r < s.length(); r++) {\n    char ch = s.charAt(r);\n    if (last[ch] >= left) left = last[ch] + 1;\n    last[ch] = r;\n    best = Math.max(best, r - left + 1);\n}`,
      dryRun: "\"abcabcbb\" -> \"abc\" len=3, at second 'a' left jumps to 1, max stays 3.",
      timeComplexity: "O(n)",
      spaceComplexity: "O(1) (128 ASCII slots)",
      commonMistakes: "Moving left backwards when seeing an old character outside the current window (must check last[ch] >= left).",
      relatedQuestions: ["Longest Substring Without Repeating Characters", "Permutation in String", "Find All Anagrams in a String", "Minimum Window Substring"]
    },
    {
      id: "str-p-sort",
      title: "Sorting Characters",
      subtopics: ["Anagram comparison", "Canonical group key"],
      whatIsIt: "Converting a String to char[], calling Arrays.sort(chars), and converting back to a canonical key.",
      whyUseIt: "All anagrams map to the exact same sorted string (\"eat\", \"tea\", \"ate\" -> \"aet\").",
      whenToRecognize: "Grouping anagrams or comparing permutations when alphabet is large.",
      bruteForce: "Compare every pair of strings by frequency maps -> O(N^2 * K).",
      optimized: "Sort each string of length K and insert into HashMap<String, List<String>>.",
      javaExample: `Map<String, List<String>> groups = new HashMap<>();\nfor (String w : strs) {\n    char[] c = w.toCharArray();\n    Arrays.sort(c);\n    groups.computeIfAbsent(new String(c), k -> new ArrayList<>()).add(w);\n}`,
      dryRun: "\"eat\"->\"aet\", \"tea\"->\"aet\" -> grouped together.",
      timeComplexity: "O(N * K log K)",
      spaceComplexity: "O(N * K)",
      commonMistakes: "Using c.toString() instead of new String(c) as the HashMap key!",
      relatedQuestions: ["Group Anagrams", "Valid Anagram"]
    },
    {
      id: "str-p-sb",
      title: "StringBuilder Construction",
      subtopics: ["Efficient modifications", "Stack-like character building"],
      whatIsIt: "Using StringBuilder as a mutable stack/buffer to build strings, decode brackets, or remove adjacent duplicates.",
      whyUseIt: "Supports O(1) append and O(1) deleteCharAt(sb.length() - 1).",
      whenToRecognize: "Removing adjacent duplicates, decoding strings, or filtering characters in a loop.",
      bruteForce: "Repeated string slicing/concatenation -> O(n^2).",
      optimized: "Append or pop the last character of StringBuilder in O(1) per character.",
      javaExample: `StringBuilder sb = new StringBuilder();\nfor (char ch : s.toCharArray()) {\n    int len = sb.length();\n    if (len > 0 && sb.charAt(len - 1) == ch) sb.deleteCharAt(len - 1);\n    else sb.append(ch);\n}`,
      dryRun: "\"abbaca\" -> \"a\" -> \"ab\" -> \"a\" (pop b) -> \"\" (pop a) -> \"c\" -> \"ca\".",
      timeComplexity: "O(n)",
      spaceComplexity: "O(n)",
      commonMistakes: "Using + inside loops instead of StringBuilder.",
      relatedQuestions: ["Remove All Adjacent Duplicates In String", "Decode String", "String Compression"]
    },
    {
      id: "str-p-prefix",
      title: "Prefix / Suffix Techniques",
      subtopics: ["Common prefix", "Prefix matching", "Repeated substring trick"],
      whatIsIt: "Comparing prefixes/suffixes across strings or checking self-overlap via (s + s).",
      whyUseIt: "Finds common prefixes in one vertical scan or detects periodicity in O(n).",
      whenToRecognize: "Longest common prefix, repeated substring pattern, or shortest palindrome.",
      bruteForce: "Try every possible prefix length and scan all strings repeatedly.",
      optimized: "Vertical scan character i across all strings until mismatch or shortest string ends.",
      javaExample: `for (int i = 0; i < strs[0].length(); i++) {\n    char ch = strs[0].charAt(i);\n    for (int j = 1; j < strs.length; j++) {\n        if (i == strs[j].length() || strs[j].charAt(i) != ch) return strs[0].substring(0, i);\n    }\n}\nreturn strs[0];`,
      dryRun: "[\"flower\",\"flow\",\"flight\"] -> i=0('f'), i=1('l'), i=2('o'!='i') -> \"fl\".",
      timeComplexity: "O(S) where S is sum of all characters",
      spaceComplexity: "O(1)",
      commonMistakes: "Not checking i == strs[j].length() before calling strs[j].charAt(i).",
      relatedQuestions: ["Longest Common Prefix", "Repeated Substring Pattern"]
    },
    {
      id: "str-p-pal",
      title: "Palindrome Techniques (Expand Around Center)",
      subtopics: ["Odd-length centers", "Even-length centers", "Longest palindromic substring"],
      whatIsIt: "Treating every index i (odd) and gap i, i+1 (even) as a palindrome center and expanding outward while s[l] == s[r].",
      whyUseIt: "Finds the longest palindromic substring in O(n^2) time and O(1) space (no DP table needed).",
      whenToRecognize: "Longest palindromic substring or counting palindromic substrings.",
      bruteForce: "Check all O(n^2) substrings in O(n) each -> O(n^3).",
      optimized: "2n - 1 centers, expand each in O(n) -> O(n^2) time, O(1) space.",
      javaExample: `int expand(String s, int l, int r) {\n    while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) { l--; r++; }\n    return r - l - 1;\n}`,
      dryRun: "s=\"babad\" -> center i=1 ('a') expands to \"bab\" (len=3).",
      timeComplexity: "O(n^2)",
      spaceComplexity: "O(1)",
      commonMistakes: "Only checking odd-length centers and missing even palindromes like \"abba\".",
      relatedQuestions: ["Longest Palindromic Substring", "Shortest Palindrome"]
    }
  ];

  const STR_ADVANCED_ALGOS = [
    { id: "str-adv-kmp", title: "KMP Algorithm (Prefix Function / LPS)", subitems: ["Longest Prefix Suffix (LPS) array", "Avoiding backward text pointer resets", "O(n + m) pattern matching"], explanation: "KMP precomputes an LPS array on the pattern so that on a mismatch at pat[j], j jumps to lps[j - 1] instead of restarting from 0 and rewinding i in text.", javaCode: `int[] buildLps(String pat) {\n    int[] lps = new int[pat.length()];\n    for (int i = 1, len = 0; i < pat.length(); ) {\n        if (pat.charAt(i) == pat.charAt(len)) lps[i++] = ++len;\n        else if (len > 0) len = lps[len - 1];\n        else lps[i++] = 0;\n    }\n    return lps;\n}`, complexity: "Time: O(n + m) | Space: O(m).", commonMistake: "Advancing i when len > 0 during fallback (only fall back len = lps[len - 1])." },
    { id: "str-adv-rabin", title: "Rabin-Karp & Rolling Hash Introduction", subitems: ["Polynomial rolling hash", "Modulo arithmetic", "Collision check"], explanation: "Hashes pattern and sliding window of length m into integers; only compares characters when hashes match.", javaCode: `// Rolling hash step: hash = (hash - out * base^(m-1)) * base + in (mod M)`, complexity: "Average O(n + m), worst case O(n * m).", commonMistake: "Forgetting negative modulo wrap-around: add + MOD before % MOD." },
    { id: "str-adv-z", title: "Z-Algorithm & Pattern Matching", subitems: ["Z-array definition", "Z-box [L, R]", "Concatenate pat + '$' + text"], explanation: "Z[i] stores the length of the longest substring starting at i that matches a prefix of the string. Concatenate pat + '$' + text to find all matches where Z[i] == pat.length().", javaCode: `// Match at i whenever Z[i] == pat.length() in pat + "$" + text`, complexity: "Time: O(n + m) | Space: O(n + m).", commonMistake: "Choosing a separator character that already appears in pat or text." },
    { id: "str-adv-trie", title: "String Hashing & Trie Connection", subitems: ["Prefix tree nodes", "Shared prefix compression", "Autocomplete & word break"], explanation: "A Trie stores strings character-by-character along tree edges so all words sharing a prefix share the same root path, enabling O(L) prefix/word lookup.", javaCode: `class TrieNode { TrieNode[] next = new TrieNode[26]; boolean end; }`, complexity: "Insert / Search: O(L) where L is word length.", commonMistake: "Forgetting to mark end = true on the final node." },
    { id: "str-adv-dp", title: "String DP (Edit Distance, Regex, Wildcard, Subsequences)", subitems: ["2D DP table dp[i][j]", "Match vs Insert/Delete/Replace", "Bottom-up transitions"], explanation: "Compares prefixes s1[0..i) and s2[0..j) using state transitions for matching, insertion, deletion, or wildcard matching.", javaCode: `// Edit Distance transition\nif (a.charAt(i-1) == b.charAt(j-1)) dp[i][j] = dp[i-1][j-1];\nelse dp[i][j] = 1 + Math.min(dp[i-1][j-1], Math.min(dp[i-1][j], dp[i][j-1]));`, complexity: "Time: O(m * n) | Space: O(m * n) or O(n).", commonMistake: "Forgetting base cases dp[i][0] = i and dp[0][j] = j." }
  ];

  const STR_REVISION = [
    { id: "str-rev-rules", title: "Java String Golden Rules", explanation: "1) Use .equals() not ==. 2) Use s.length() with (). 3) Check s != null before calling methods. 4) Strings are immutable — use StringBuilder in loops.", javaCode: `if (s != null && !s.isEmpty() && "ok".equals(s)) { /* safe */ }`, complexity: "O(1) null/empty guards.", commonMistake: "Skipping null guards." },
    { id: "str-rev-patterns", title: "Interview Pattern Cheat Sheet", explanation: "Palindrome -> Two Pointers / Expand Around Center. Anagram -> int[26] / sorted char[]. Substring constraint -> Sliding Window. Exact search -> KMP / indexOf. Multi-word prefix -> Trie.", javaCode: `// Always verify character set: lowercase [a-z] vs full ASCII [0..127] vs Unicode`, complexity: "Choose int[26] vs HashMap based on constraints.", commonMistake: "Assuming lowercase-only when constraints allow spaces/digits/uppercase." }
  ];

  const PPT_INFO = {
    title: "Strings in Java — Visual Learning Deck",
    filename: "Strings_Java_Learning.pptx",
    downloadUrl: "/learning-resources/strings/Strings_Java_Learning.pptx",
    slideCount: 25,
    theme: "DSAverse Ember & Subtle Gold Dark Deck",
    slides: [
      "01. Introduction to Strings", "02. String vs char", "03. String Indexing & Length",
      "04. String Creation in Java", "05. Java String Syntax & Input", "06. String Immutability",
      "07. The String Constant Pool", "08. Accessing Characters", "09. String Traversal",
      "10. Essential String Methods", "11. equals() vs == vs compareTo()", "12. Substring in Java",
      "13. Searching in Strings", "14. Splitting & Joining", "15. Replacing & Cleaning",
      "16. StringBuilder", "17. StringBuffer & Comparison", "18. Reversing a String",
      "19. Palindrome Check", "20. Character Frequency Counting", "21. Anagram Detection",
      "22. Pattern: Two Pointers on Strings", "23. Pattern: Sliding Window on Strings",
      "24. Common Java String Mistakes", "25. Final Strings Revision Checklist"
    ]
  };

  const JAVA_EXAMPLES = [
    { id: "str-j1", code: "J1", title: "String Declaration", explanation: "Declare a String reference variable.", snippet: `String name;\nString title;` },
    { id: "str-j2", code: "J2", title: "String Initialization", explanation: "Initialize using a string literal or char array.", snippet: `String a = "DSAverse";\nString b = new String(new char[]{'J', 'a', 'v', 'a'});` },
    { id: "str-j3", code: "J3", title: "Taking String Input (next())", explanation: "Read a single whitespace-delimited word.", snippet: `Scanner sc = new Scanner(System.in);\nString word = sc.next();` },
    { id: "str-j4", code: "J4", title: "Reading a Full Line (nextLine())", explanation: "Read an entire line including spaces.", snippet: `Scanner sc = new Scanner(System.in);\nString line = sc.nextLine();` },
    { id: "str-j5", code: "J5", title: "String Length", explanation: "Use s.length() method to get character count.", snippet: `String s = "Strings";\nSystem.out.println(s.length()); // 7` },
    { id: "str-j6", code: "J6", title: "Accessing Characters", explanation: "Use s.charAt(index) from 0 to s.length() - 1.", snippet: `String s = "Code";\nSystem.out.println(s.charAt(0)); // 'C'` },
    { id: "str-j7", code: "J7", title: "Traversal", explanation: "Traverse using index loop or toCharArray().", snippet: `String s = "DSA";\nfor (int i = 0; i < s.length(); i++) System.out.print(s.charAt(i) + " ");` },
    { id: "str-j8", code: "J8", title: "Concatenation", explanation: "Combine strings with + or concat().", snippet: `String full = "DSA" + "verse"; // "DSAverse"` },
    { id: "str-j9", code: "J9", title: "Comparison (compareTo)", explanation: "Lexicographical comparison returning <0, 0, or >0.", snippet: `int cmp = "apple".compareTo("banana"); // < 0` },
    { id: "str-j10", code: "J10", title: "equals() vs ==", explanation: "Always use equals() for content, never ==.", snippet: `String a = "hi", b = new String("hi");\nSystem.out.println(a == b);       // false\nSystem.out.println(a.equals(b));  // true` },
    { id: "str-j11", code: "J11", title: "equalsIgnoreCase()", explanation: "Case-insensitive string equality.", snippet: `System.out.println("Java".equalsIgnoreCase("JAVA")); // true` },
    { id: "str-j12", code: "J12", title: "substring()", explanation: "Extract [start, end) slice.", snippet: `String s = "DSAverse";\nSystem.out.println(s.substring(0, 3)); // "DSA"` },
    { id: "str-j13", code: "J13", title: "indexOf()", explanation: "Find first occurrence index or -1.", snippet: `System.out.println("banana".indexOf("na")); // 2` },
    { id: "str-j14", code: "J14", title: "contains()", explanation: "Check whether substring exists.", snippet: `System.out.println("DSAverse".contains("ver")); // true` },
    { id: "str-j15", code: "J15", title: "replace()", explanation: "Replace characters or substrings.", snippet: `System.out.println("hello".replace('l', 'x')); // "hexxo"` },
    { id: "str-j16", code: "J16", title: "split()", explanation: "Split into array of tokens.", snippet: `String[] parts = "a,b,c".split(",");` },
    { id: "str-j17", code: "J17", title: "trim() / strip()", explanation: "Remove leading and trailing whitespace.", snippet: `System.out.println("  Java  ".strip()); // "Java"` },
    { id: "str-j18", code: "J18", title: "toCharArray()", explanation: "Convert String to mutable char[].", snippet: `char[] chars = "Java".toCharArray();` },
    { id: "str-j19", code: "J19", title: "Reversing Using a Loop", explanation: "Swap characters in char[] with two pointers.", snippet: `char[] a = "code".toCharArray();\nfor (int l = 0, r = a.length - 1; l < r; l++, r--) {\n    char t = a[l]; a[l] = a[r]; a[r] = t;\n}\nSystem.out.println(new String(a)); // "edoc"` },
    { id: "str-j20", code: "J20", title: "Reversing Using StringBuilder", explanation: "One-line reverse with StringBuilder.", snippet: `String rev = new StringBuilder("code").reverse().toString(); // "edoc"` },
    { id: "str-j21", code: "J21", title: "Palindrome Check", explanation: "Two-pointer check in O(n) time, O(1) space.", snippet: `String s = "madam";\nboolean pal = true;\nfor (int l = 0, r = s.length() - 1; l < r; l++, r--) {\n    if (s.charAt(l) != s.charAt(r)) { pal = false; break; }\n}` },
    { id: "str-j22", code: "J22", title: "Character Frequency", explanation: "Count lowercase frequencies with int[26].", snippet: `int[] freq = new int[26];\nfor (char ch : "aba".toCharArray()) freq[ch - 'a']++;` },
    { id: "str-j23", code: "J23", title: "Removing Duplicate Characters", explanation: "Keep first occurrence using boolean[256].", snippet: `boolean[] seen = new boolean[256];\nStringBuilder sb = new StringBuilder();\nfor (char c : "banana".toCharArray()) if (!seen[c]) { seen[c] = true; sb.append(c); }` },
    { id: "str-j24", code: "J24", title: "Counting Vowels and Consonants", explanation: "Classify letters in a single pass.", snippet: `int v = 0, c = 0;\nfor (char ch : "java".toCharArray()) if ("aeiou".indexOf(ch) >= 0) v++; else c++;` },
    { id: "str-j25", code: "J25", title: "StringBuilder Operations", explanation: "append, insert, deleteCharAt, replace, length, capacity.", snippet: `StringBuilder sb = new StringBuilder("DSA");\nsb.append("verse").insert(3, "-").deleteCharAt(3);` },
    { id: "str-j26", code: "J26", title: "StringBuffer Basics", explanation: "Synchronized mutable buffer for thread safety.", snippet: `StringBuffer buf = new StringBuffer("Thread");\nbuf.append("Safe");` }
  ];

  const PRACTICE_QUESTIONS = [
    // Fundamentals / Basic Logic (8)
    { id: "sq-pal-gfg", title: "Palindrome String", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Two Pointers", url: "https://www.geeksforgeeks.org/palindrome-string/", hint: "Compare s.charAt(left) and s.charAt(right) while left < right.", complexity: "O(n) time, O(1) space" },
    { id: "sq-rem-spaces", title: "Remove All Spaces from a String", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "StringBuilder", url: "https://www.geeksforgeeks.org/remove-all-spaces-from-a-given-string/", hint: "Append non-space chars into StringBuilder.", complexity: "O(n) time, O(n) space" },
    { id: "sq-anagram-gfg", title: "Anagram Check", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Frequency Counting", url: "https://www.geeksforgeeks.org/problems/anagram-1587115620/1", hint: "Count frequencies in int[26] for s1 and subtract for s2.", complexity: "O(n) time, O(1) space" },
    { id: "sq-non-repeat-gfg", title: "Non-Repeating Character", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Frequency Counting", url: "https://www.geeksforgeeks.org/problems/non-repeating-character-1587115620/1", hint: "Two passes with int[26] frequency table.", complexity: "O(n) time, O(1) space" },
    { id: "sq-k-anagrams-gfg", title: "Check if Two Strings are K-Anagrams", difficulty: "Basic", platform: "GeeksforGeeks", pattern: "Frequency Counting", url: "https://www.geeksforgeeks.org/problems/check-if-two-strings-are-k-anagrams-or-not2338/1", hint: "Verify equal length, sum positive leftover counts <= k.", complexity: "O(n) time, O(1) space" },
    { id: "sq-reverse-string", title: "Reverse String", difficulty: "Basic", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/reverse-string/", hint: "Swap s[left] and s[right] in-place.", complexity: "O(n) time, O(1) space" },
    { id: "sq-first-occ", title: "Find the Index of the First Occurrence in a String", difficulty: "Basic", platform: "LeetCode", pattern: "Pattern Matching", url: "https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/", hint: "Sliding substring match or KMP.", complexity: "O(n*m) or O(n+m)" },
    { id: "sq-remove-adj-dup", title: "Remove All Adjacent Duplicates In String", difficulty: "Basic", platform: "LeetCode", pattern: "StringBuilder", url: "https://leetcode.com/problems/remove-all-adjacent-duplicates-in-string/", hint: "Use StringBuilder as a character stack.", complexity: "O(n) time, O(n) space" },

    // Easy (11)
    { id: "sq-valid-palindrome", title: "Valid Palindrome", difficulty: "Easy", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/valid-palindrome/", hint: "Skip non-alphanumeric chars and compare lowercase.", complexity: "O(n) time, O(1) space" },
    { id: "sq-valid-anagram", title: "Valid Anagram", difficulty: "Easy", platform: "LeetCode", pattern: "Frequency Counting", url: "https://leetcode.com/problems/valid-anagram/", hint: "Use int[26] frequency differences.", complexity: "O(n) time, O(1) space" },
    { id: "sq-roman-to-int", title: "Roman to Integer", difficulty: "Easy", platform: "LeetCode", pattern: "HashMap", url: "https://leetcode.com/problems/roman-to-integer/", hint: "If val[i] < val[i+1] subtract val[i], else add.", complexity: "O(n) time, O(1) space" },
    { id: "sq-longest-common-prefix", title: "Longest Common Prefix", difficulty: "Easy", platform: "LeetCode", pattern: "Prefix / Suffix", url: "https://leetcode.com/problems/longest-common-prefix/", hint: "Vertical scan across all strings column by column.", complexity: "O(S) time, O(1) space" },
    { id: "sq-first-unique-char", title: "First Unique Character in a String", difficulty: "Easy", platform: "LeetCode", pattern: "Frequency Counting", url: "https://leetcode.com/problems/first-unique-character-in-a-string/", hint: "Record int[26] counts then return first index with count 1.", complexity: "O(n) time, O(1) space" },
    { id: "sq-isomorphic", title: "Isomorphic Strings", difficulty: "Easy", platform: "LeetCode", pattern: "HashMap", url: "https://leetcode.com/problems/isomorphic-strings/", hint: "Maintain bi-directional char mapping (s->t and t->s).", complexity: "O(n) time, O(1) space" },
    { id: "sq-ransom-note", title: "Ransom Note", difficulty: "Easy", platform: "LeetCode", pattern: "Frequency Counting", url: "https://leetcode.com/problems/ransom-note/", hint: "Count magazine letters and decrement for ransomNote.", complexity: "O(n+m) time, O(1) space" },
    { id: "sq-detect-capital", title: "Detect Capital", difficulty: "Easy", platform: "LeetCode", pattern: "Traversal", url: "https://leetcode.com/problems/detect-capital/", hint: "Count uppercase letters: valid iff 0, n, or 1 at index 0.", complexity: "O(n) time, O(1) space" },
    { id: "sq-find-difference", title: "Find the Difference", difficulty: "Easy", platform: "LeetCode", pattern: "Frequency Counting", url: "https://leetcode.com/problems/find-the-difference/", hint: "XOR all chars of s and t.", complexity: "O(n) time, O(1) space" },
    { id: "sq-repeated-substr", title: "Repeated Substring Pattern", difficulty: "Easy", platform: "LeetCode", pattern: "Prefix / Suffix", url: "https://leetcode.com/problems/repeated-substring-pattern/", hint: "Check if (s + s).substring(1, 2*n - 1).contains(s).", complexity: "O(n) with KMP" },

    // Medium (11)
    { id: "sq-reverse-words", title: "Reverse Words in a String", difficulty: "Medium", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/reverse-words-in-a-string/", hint: "Scan words from the back or trim + reverse.", complexity: "O(n) time, O(n) space" },
    { id: "sq-longest-substr-norep", title: "Longest Substring Without Repeating Characters", difficulty: "Medium", platform: "LeetCode", pattern: "Sliding Window", url: "https://leetcode.com/problems/longest-substring-without-repeating-characters/", hint: "Track last seen index of each char; jump left when >= left.", complexity: "O(n) time, O(1) space" },
    { id: "sq-group-anagrams", title: "Group Anagrams", difficulty: "Medium", platform: "LeetCode", pattern: "Sorting", url: "https://leetcode.com/problems/group-anagrams/", hint: "Sort each word as HashMap key.", complexity: "O(N * K log K)" },
    { id: "sq-longest-pal-substr", title: "Longest Palindromic Substring", difficulty: "Medium", platform: "LeetCode", pattern: "Palindrome", url: "https://leetcode.com/problems/longest-palindromic-substring/", hint: "Expand around each odd and even center.", complexity: "O(n^2) time, O(1) space" },
    { id: "sq-atoi", title: "String to Integer (atoi)", difficulty: "Medium", platform: "LeetCode", pattern: "Simulation", url: "https://leetcode.com/problems/string-to-integer-atoi/", hint: "Skip spaces, read sign, parse digits with overflow clamp.", complexity: "O(n) time, O(1) space" },
    { id: "sq-zigzag", title: "Zigzag Conversion", difficulty: "Medium", platform: "LeetCode", pattern: "StringBuilder", url: "https://leetcode.com/problems/zigzag-conversion/", hint: "Maintain numRows StringBuilders and bounce row direction.", complexity: "O(n) time, O(n) space" },
    { id: "sq-perm-in-string", title: "Permutation in String", difficulty: "Medium", platform: "LeetCode", pattern: "Sliding Window", url: "https://leetcode.com/problems/permutation-in-string/", hint: "Fixed-size window of s1.length() comparing int[26] counts.", complexity: "O(n) time, O(1) space" },
    { id: "sq-find-all-anagrams", title: "Find All Anagrams in a String", difficulty: "Medium", platform: "LeetCode", pattern: "Sliding Window", url: "https://leetcode.com/problems/find-all-anagrams-in-a-string/", hint: "Fixed-size sliding window of length p.length().", complexity: "O(n) time, O(1) space" },
    { id: "sq-decode-string", title: "Decode String", difficulty: "Medium", platform: "LeetCode", pattern: "StringBuilder", url: "https://leetcode.com/problems/decode-string/", hint: "Use stacks for repeat counts and partial StringBuilders.", complexity: "O(output) time" },
    { id: "sq-multiply-strings", title: "Multiply Strings", difficulty: "Medium", platform: "LeetCode", pattern: "Simulation", url: "https://leetcode.com/problems/multiply-strings/", hint: "Place digit products into int[m + n] at i + j + 1.", complexity: "O(m * n) time" },
    { id: "sq-string-compression", title: "String Compression", difficulty: "Medium", platform: "LeetCode", pattern: "Two Pointers", url: "https://leetcode.com/problems/string-compression/", hint: "Read pointer counts group length; write pointer writes char + digits.", complexity: "O(n) time, O(1) space" },

    // Hard (7)
    { id: "sq-min-window", title: "Minimum Window Substring", difficulty: "Hard", platform: "LeetCode", pattern: "Sliding Window", url: "https://leetcode.com/problems/minimum-window-substring/", hint: "Expand right until all required chars covered, then shrink left.", complexity: "O(n + m) time, O(1) space" },
    { id: "sq-regex-match", title: "Regular Expression Matching", difficulty: "Hard", platform: "LeetCode", pattern: "String DP", url: "https://leetcode.com/problems/regular-expression-matching/", hint: "2D DP handling '.' and '*' (0 or >=1 occurrences).", complexity: "O(m * n) time & space" },
    { id: "sq-wildcard-match", title: "Wildcard Matching", difficulty: "Hard", platform: "LeetCode", pattern: "String DP", url: "https://leetcode.com/problems/wildcard-matching/", hint: "2D DP or greedy '*' backtracking.", complexity: "O(m * n) time" },
    { id: "sq-edit-distance", title: "Edit Distance", difficulty: "Hard", platform: "LeetCode", pattern: "String DP", url: "https://leetcode.com/problems/edit-distance/", hint: "dp[i][j] = min(insert, delete, replace) + 1.", complexity: "O(m * n) time" },
    { id: "sq-word-break-ii", title: "Word Break II", difficulty: "Hard", platform: "LeetCode", pattern: "Trie / Backtracking", url: "https://leetcode.com/problems/word-break-ii/", hint: "Memoized DFS splitting prefixes present in dictionary.", complexity: "Memoized DFS" },
    { id: "sq-distinct-subseq", title: "Distinct Subsequences", difficulty: "Hard", platform: "LeetCode", pattern: "String DP", url: "https://leetcode.com/problems/distinct-subsequences/", hint: "If s[i] == t[j], take + skip; else skip.", complexity: "O(m * n) time" },
    { id: "sq-shortest-pal", title: "Shortest Palindrome", difficulty: "Hard", platform: "LeetCode", pattern: "KMP", url: "https://leetcode.com/problems/shortest-palindrome/", hint: "Find longest palindromic prefix using KMP on s + '#' + rev(s).", complexity: "O(n) time, O(n) space" }
  ];

  const TRICKS_AND_PATTERNS = [
    { id: "str-tr-sb", title: "When to Use StringBuilder", whenToUse: "Any loop that appends, inserts, or modifies characters.", keyIdea: "Avoids O(n^2) String reallocation; O(1) amortized append.", javaExample: `StringBuilder sb = new StringBuilder();\nfor (char ch : s.toCharArray()) if (ch != ' ') sb.append(ch);`, commonMistake: "Using String += inside loops." },
    { id: "str-tr-eq", title: "Why == Is Dangerous for Content", whenToUse: "Every String equality check in Java.", keyIdea: "== checks reference address; .equals() checks characters.", javaExample: `if ("admin".equals(role)) { /* null-safe & accurate */ }`, commonMistake: "Writing role == \"admin\"." },
    { id: "str-tr-2ptr", title: "Two Pointers on char[] / String", whenToUse: "Reversing, palindrome checking, and in-place compression.", keyIdea: "Converge left and right from ends in O(1) extra space.", javaExample: `while (l < r) { if (s.charAt(l++) != s.charAt(r--)) return false; }`, commonMistake: "Forgetting bounds check when skipping punctuation." },
    { id: "str-tr-freq", title: "Fast int[26] / int[128] Counting", whenToUse: "Lowercase English or ASCII character frequency checks.", keyIdea: "Array indexing ch - 'a' is O(1) with zero object boxing.", javaExample: `int[] cnt = new int[26];\nfor (char c : s.toCharArray()) cnt[c - 'a']++;`, commonMistake: "Using ch - 'a' when uppercase or digits exist." },
    { id: "str-tr-map", title: "When to Use HashMap<Character, Integer>", whenToUse: "Unicode text, unknown character sets, or structural mappings.", keyIdea: "Handles arbitrary characters and bi-directional maps.", javaExample: `map.put(c, map.getOrDefault(c, 0) + 1);`, commonMistake: "NullPointerException on map.get(c) without getOrDefault." },
    { id: "str-tr-anagram", title: "Detect Anagrams in O(n)", whenToUse: "Checking if two strings are permutations of each other.", keyIdea: "Increment for s, decrement for t, verify all counts == 0.", javaExample: `for (int i=0;i<s.length();i++){ cnt[s.charAt(i)-'a']++; cnt[t.charAt(i)-'a']--; }`, commonMistake: "Sorting O(n log n) when O(n) counting works." },
    { id: "str-tr-spaces", title: "Handle Spaces & Multiple Delimiters", whenToUse: "Word counting, reversing words, or cleaning user input.", keyIdea: "Use trim()/strip() and split(\"\\\\s+\") or scan space transitions.", javaExample: `String[] words = s.trim().split("\\\\s+");`, commonMistake: "Using split(\" \") which creates empty strings on double spaces." },
    { id: "str-tr-case", title: "Normalize Case Early", whenToUse: "Case-insensitive comparisons or palindromes.", keyIdea: "Use Character.toLowerCase(ch) or equalsIgnoreCase().", javaExample: `if (Character.toLowerCase(a) == Character.toLowerCase(b)) { /* match */ }`, commonMistake: "Forgetting that s.toLowerCase() returns a new String." },
    { id: "str-tr-concat", title: "Avoid Repeated String Concatenation", whenToUse: "Building output strings of size > 100.", keyIdea: "Each + in a loop copies the entire prefix so far.", javaExample: `StringBuilder out = new StringBuilder(s.length());`, commonMistake: "Causing Time Limit Exceeded on n = 10^5." },
    { id: "str-tr-sw", title: "Recognize Sliding Window on Strings", whenToUse: "Contiguous substring with unique chars or target frequencies.", keyIdea: "Expand right, shrink left only until constraint is restored.", javaExample: `while (invalid) { windowCount[s.charAt(left++)]--; }`, commonMistake: "Recomputing window frequency from scratch each step." },
    { id: "str-tr-pal", title: "Identify Palindrome Patterns", whenToUse: "Symmetric checks, longest palindrome, shortest palindrome.", keyIdea: "Either converge from outside (Two Pointers) or expand from inside (Center).", javaExample: `// Check both odd (i, i) and even (i, i+1) centers`, commonMistake: "Missing even-length palindromes." },
    { id: "str-tr-edge", title: "Manage String Edge Cases", whenToUse: "Before submitting any String solution.", keyIdea: "Test null, \"\", single char \"a\", all spaces \"   \", and mixed case.", javaExample: `if (s == null || s.isEmpty()) return "";`, commonMistake: "Calling charAt(0) on an empty string." }
  ];

  const EXTERNAL_RESOURCES = [
    { id: "str-res-gfg", name: "GeeksforGeeks — Strings in Java", description: "Complete guide to Java String class, String Pool, immutability, StringBuilder, and methods.", relevance: "Java String Fundamentals", url: "https://www.geeksforgeeks.org/java/strings-in-java/" },
    { id: "str-res-tuf", name: "Take U Forward — Striver's A2Z DSA Sheet", description: "Structured Beginner-to-Hard Strings roadmap with optimal intuition and interview problems.", relevance: "DSA Progression & Patterns", url: "https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2" },
    { id: "str-res-lc", name: "LeetCode — String Problem Collection", description: "Curated LeetCode problem bank filtered by String, Sliding Window, and Two Pointers.", relevance: "Online Judge Practice", url: "https://leetcode.com/tag/string/" },
    { id: "str-res-oracle", name: "Oracle Java Tutorials — Strings", description: "Official Java documentation on Strings, StringBuilder, formatting, and character manipulation.", relevance: "Official Java Language Reference", url: "https://docs.oracle.com/javase/tutorial/java/data/strings.html" }
  ];

  const BASIC_Q_IDS = PRACTICE_QUESTIONS.filter((q) => q.difficulty === "Basic").map((q) => q.id);
  const EASY_Q_IDS = PRACTICE_QUESTIONS.filter((q) => q.difficulty === "Easy").map((q) => q.id);
  const ADV_Q_IDS = PRACTICE_QUESTIONS.filter((q) => q.difficulty === "Medium" || q.difficulty === "Hard").map((q) => q.id);
  const STR_LEVEL_4_IDS = [...BASIC_Q_IDS, ...EASY_Q_IDS];

  const LEVEL_SECTIONS = [
    { id: "str-lvl-4", order: 4, title: "Basic & Easy String Problems", subtitle: `${STR_LEVEL_4_IDS.length} verified GeeksforGeeks & LeetCode problems building foundational fluency.`, kind: "questions", questionIds: STR_LEVEL_4_IDS },
    { id: "str-sec-7", order: 5, title: "Intermediate String Patterns", subtitle: "8 core problem-solving techniques with brute-force -> optimal Java implementations & dry runs.", kind: "patterns", items: STR_INTERMEDIATE_PATTERNS },
    { id: "str-sec-8", order: 6, title: "Advanced String Algorithms", subtitle: "KMP, Rabin-Karp, Z-Algorithm, Trie, String DP & 18 Medium/Hard interview problems.", kind: "advanced", techniques: STR_ADVANCED_ALGOS, questionIds: ADV_Q_IDS }
  ];

  const ROADMAP_SECTIONS = [
    { id: "str-sec-1", order: 1, title: "01. Fundamentals", subtitle: "What is a String, char vs String, indexing, length(), immutability, String Pool & empty vs null.", kind: "topics", items: STR_FUNDAMENTALS },
    { id: "str-sec-2", order: 2, title: "02. Java String Basics", subtitle: "Declaration, initialization, Scanner input, nextLine(), charAt(), length() & printing.", kind: "topics", items: STR_JAVA_BASICS },
    { id: "str-sec-3", order: 3, title: "03. String Operations & Logic Building", subtitle: "12 essential String operations & beginner logic problems with dry runs and Java code.", kind: "topics", items: STR_LOGIC_TOPICS },
    { id: "str-sec-4", order: 4, title: "04. Java String Tools", subtitle: "StringBuilder, StringBuffer, split(), trim()/strip(), contains(), indexOf(), equals(), compareTo(), toCharArray().", kind: "topics", items: STR_TOOLS },
    { id: "str-sec-5", order: 5, title: "05. Basic String Problems", subtitle: "8 foundational verified practice problems from GeeksforGeeks & LeetCode.", kind: "questions", questionIds: BASIC_Q_IDS },
    { id: "str-sec-6", order: 6, title: "06. Easy String Problems", subtitle: "10 verified Easy interview problems building pattern fluency.", kind: "questions", questionIds: EASY_Q_IDS },
    { id: "str-sec-7", order: 7, title: "07. Intermediate String Patterns", subtitle: "8 core problem-solving techniques with brute-force -> optimal Java implementations & dry runs.", kind: "patterns", items: STR_INTERMEDIATE_PATTERNS },
    { id: "str-sec-8", order: 8, title: "08. Advanced String Algorithms", subtitle: "KMP, Rabin-Karp, Z-Algorithm, Trie, String DP & 18 Medium/Hard interview problems.", kind: "advanced", techniques: STR_ADVANCED_ALGOS, questionIds: ADV_Q_IDS },
    { id: "str-sec-9", order: 9, title: "09. Revision & Interview Preparation", subtitle: "Golden Java rules, complexity cheat sheet & interview pattern triggers.", kind: "topics", items: STR_REVISION }
  ];

  const LEGACY_TO_ACTIVE_MAP = {};
  for (const n of NOTES_SECTIONS) LEGACY_TO_ACTIVE_MAP[n.id] = "str-pdf-a-to-z";
  for (const j of JAVA_EXAMPLES) LEGACY_TO_ACTIVE_MAP[j.id] = "str-pdf-java-syntax";
  for (const t of STR_FUNDAMENTALS) LEGACY_TO_ACTIVE_MAP[t.id] = "str-pdf-a-to-z";
  for (const t of STR_JAVA_BASICS) LEGACY_TO_ACTIVE_MAP[t.id] = "str-pdf-java-syntax";
  for (const t of STR_LOGIC_TOPICS) LEGACY_TO_ACTIVE_MAP[t.id] = "str-pdf-a-to-z";
  for (const t of STR_TOOLS) LEGACY_TO_ACTIVE_MAP[t.id] = "str-pdf-java-syntax";
  for (const t of STR_REVISION) LEGACY_TO_ACTIVE_MAP[t.id] = "str-pdf-a-to-z";

  const LEGACY_TRACKABLE_IDS = [
    ...NOTES_SECTIONS.map((s) => s.id),
    ...JAVA_EXAMPLES.map((s) => s.id),
    ...STR_FUNDAMENTALS.map((t) => t.id),
    ...STR_JAVA_BASICS.map((t) => t.id),
    ...STR_LOGIC_TOPICS.map((t) => t.id),
    ...STR_TOOLS.map((t) => t.id),
    ...STR_REVISION.map((t) => t.id)
  ];

  // Active 7-level trackable items only (2 PDFs + Tricks + Basic/Easy + Intermediate Patterns + Advanced Algos/Questions)
  const TRACKABLE_IDS = [
    "str-pdf-a-to-z",
    "str-pdf-java-syntax",
    ...TRICKS_AND_PATTERNS.map((p) => p.id),
    ...STR_LEVEL_4_IDS,
    ...STR_INTERMEDIATE_PATTERNS.map((t) => t.id),
    ...STR_ADVANCED_ALGOS.map((t) => t.id),
    ...ADV_Q_IDS
  ];

  const DSA_STRINGS_SHEET = {
    topicId: "strings",
    orderNum: "03",
    title: "Strings",
    subtitle: "Strings A-to-Z PDF, Java String Syntax Guide, Tricks & Patterns, 36 Verified Questions & Resources",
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
    module.exports = { DSA_STRINGS_SHEET };
  }
  if (rootScope) {
    rootScope.DSA_STRINGS_SHEET = DSA_STRINGS_SHEET;
  }
})(typeof window !== "undefined" ? window : globalThis);
