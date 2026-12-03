"use strict";

/**
 * Curated server-controlled DSA Battle problem bank.
 * Hidden test cases and reference solutions must NEVER be sent to the client
 * while a round is active.
 */
const DSA_BATTLE_PROBLEMS = Object.freeze([
  {
    id: "two-sum-battle",
    title: "Two Sum Indices",
    topic: "Hashing",
    difficulty: "Easy",
    statement: "Given an integer array nums and an integer target, return the 0-based indices [i, j] (i < j) of the two numbers that add up to target. Exactly one valid pair exists.",
    inputFormat: "Line 1: JSON array nums (e.g. [2,7,11,15])\nLine 2: integer target",
    outputFormat: "JSON array of two indices [i,j]",
    constraints: "2 <= nums.length <= 10^4, -10^9 <= nums[i] <= 10^9",
    expectedComplexity: { time: "O(n)", space: "O(n)", note: "Use a hash map to look up complements in O(1) average time." },
    starterCode: {
      python3: "import sys, json\n\ndef solve(nums, target):\n    # Write your solution here\n    return []\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().strip().splitlines()\n    nums = json.loads(lines[0])\n    target = int(lines[1])\n    print(json.dumps(solve(nums, target), separators=(',', ':')))\n",
      javascript: "const fs = require('fs');\nfunction solve(nums, target) {\n  // Write your solution here\n  return [];\n}\nconst lines = fs.readFileSync(0, 'utf8').trim().split(/\\r?\\n/);\nconst nums = JSON.parse(lines[0]);\nconst target = Number(lines[1]);\nconsole.log(JSON.stringify(solve(nums, target)));\n",
      java: "import java.util.*;\npublic class Main {\n    public static int[] solve(int[] nums, int target) {\n        return new int[]{};\n    }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String arrLine = sc.nextLine().trim().replaceAll(\"[\\\\[\\\\]\\\\s]\", \"\");\n        String[] parts = arrLine.isEmpty() ? new String[0] : arrLine.split(\",\");\n        int[] nums = new int[parts.length];\n        for (int i = 0; i < parts.length; i++) nums[i] = Integer.parseInt(parts[i]);\n        int target = Integer.parseInt(sc.nextLine().trim());\n        int[] res = solve(nums, target);\n        System.out.println(\"[\" + res[0] + \",\" + res[1] + \"]\");\n    }\n}\n",
      cpp: "#include <bits/stdc++.h>\nusing namespace std;\nvector<int> solve(vector<int>& nums, int target) {\n    return {};\n}\nint main() {\n    string line; getline(cin, line);\n    vector<int> nums;\n    string num;\n    for (char c : line) {\n        if (isdigit(c) || c == '-') num += c;\n        else if (!num.empty()) { nums.push_back(stoi(num)); num.clear(); }\n    }\n    if (!num.empty()) nums.push_back(stoi(num));\n    int target; cin >> target;\n    auto res = solve(nums, target);\n    cout << \"[\" << res[0] << \",\" << res[1] << \"]\" << endl;\n    return 0;\n}\n"
    },
    sampleCases: [
      { input: "[2,7,11,15]\n9", expectedOutput: "[0,1]" },
      { input: "[3,2,4]\n6", expectedOutput: "[1,2]" }
    ],
    hiddenCases: [
      { input: "[3,3]\n6", expectedOutput: "[0,1]" },
      { input: "[-3,4,3,90]\n0", expectedOutput: "[0,2]" },
      { input: "[1,5,8,12,19]\n20", expectedOutput: "[0,4]" }
    ],
    referenceSolutions: {
      easy: {
        language: "python3",
        complexity: "O(n^2) time, O(1) space",
        code: "import sys, json\ndef solve(nums, target):\n    n = len(nums)\n    for i in range(n):\n        for j in range(i + 1, n):\n            if nums[i] + nums[j] == target:\n                return [i, j]\n    return []\nlines = sys.stdin.read().strip().splitlines()\nprint(json.dumps(solve(json.loads(lines[0]), int(lines[1])), separators=(',', ':')))\n"
      },
      medium: {
        language: "python3",
        complexity: "O(n log n) time, O(n) space",
        code: "import sys, json\ndef solve(nums, target):\n    pairs = sorted((v, i) for i, v in enumerate(nums))\n    l, r = 0, len(pairs) - 1\n    while l < r:\n        s = pairs[l][0] + pairs[r][0]\n        if s == target:\n            return sorted([pairs[l][1], pairs[r][1]])\n        if s < target: l += 1\n        else: r -= 1\n    return []\nlines = sys.stdin.read().strip().splitlines()\nprint(json.dumps(solve(json.loads(lines[0]), int(lines[1])), separators=(',', ':')))\n"
      },
      hard: {
        language: "python3",
        complexity: "O(n) time, O(n) space",
        code: "import sys, json\ndef solve(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n    return []\nlines = sys.stdin.read().strip().splitlines()\nprint(json.dumps(solve(json.loads(lines[0]), int(lines[1])), separators=(',', ':')))\n"
      }
    }
  },
  {
    id: "valid-palindrome-battle",
    title: "Valid Palindrome Phrase",
    topic: "Two Pointers",
    difficulty: "Easy",
    statement: "Given a string s, return true if it is a palindrome after converting uppercase letters to lowercase and removing all non-alphanumeric characters, otherwise return false.",
    inputFormat: "Line 1: string s",
    outputFormat: "true or false",
    constraints: "1 <= s.length <= 2 * 10^5",
    expectedComplexity: { time: "O(n)", space: "O(1)", note: "Use two inward pointers skipping non-alphanumeric characters in place." },
    starterCode: {
      python3: "import sys\ndef solve(s):\n    return False\nprint('true' if solve(sys.stdin.read().rstrip('\\r\\n')) else 'false')\n",
      javascript: "const fs = require('fs');\nfunction solve(s) {\n  return false;\n}\nconst s = fs.readFileSync(0, 'utf8').replace(/\\r?\\n$/, '');\nconsole.log(solve(s) ? 'true' : 'false');\n",
      java: "import java.util.*;\npublic class Main {\n    public static boolean solve(String s) { return false; }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.hasNextLine() ? sc.nextLine() : \"\";\n        System.out.println(solve(s) ? \"true\" : \"false\");\n    }\n}\n",
      cpp: "#include <bits/stdc++.h>\nusing namespace std;\nbool solve(const string& s) { return false; }\nint main() {\n    string s; getline(cin, s);\n    cout << (solve(s) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n"
    },
    sampleCases: [
      { input: "A man, a plan, a canal: Panama", expectedOutput: "true" },
      { input: "race a car", expectedOutput: "false" }
    ],
    hiddenCases: [
      { input: " ", expectedOutput: "true" },
      { input: "0P", expectedOutput: "false" },
      { input: "Able was I ere I saw Elba!", expectedOutput: "true" }
    ],
    referenceSolutions: {
      easy: {
        language: "python3",
        complexity: "O(n) time, O(n) space",
        code: "import sys\ndef solve(s):\n    clean = ''.join(ch.lower() for ch in s if ch.isalnum())\n    return clean == clean[::-1]\nprint('true' if solve(sys.stdin.read().rstrip('\\r\\n')) else 'false')\n"
      },
      medium: {
        language: "python3",
        complexity: "O(n) time, O(n) space",
        code: "import sys\ndef solve(s):\n    filtered = [c.lower() for c in s if c.isalnum()]\n    return filtered == list(reversed(filtered))\nprint('true' if solve(sys.stdin.read().rstrip('\\r\\n')) else 'false')\n"
      },
      hard: {
        language: "python3",
        complexity: "O(n) time, O(1) space",
        code: "import sys\ndef solve(s):\n    l, r = 0, len(s) - 1\n    while l < r:\n        while l < r and not s[l].isalnum(): l += 1\n        while l < r and not s[r].isalnum(): r -= 1\n        if s[l].lower() != s[r].lower(): return False\n        l += 1; r -= 1\n    return True\nprint('true' if solve(sys.stdin.read().rstrip('\\r\\n')) else 'false')\n"
      }
    }
  },
  {
    id: "binary-search-battle",
    title: "Lower Bound Binary Search",
    topic: "Binary Search",
    difficulty: "Easy",
    statement: "Given a sorted integer array nums and an integer target, return the index of target if found, otherwise return -1.",
    inputFormat: "Line 1: JSON array nums\nLine 2: integer target",
    outputFormat: "Integer index or -1",
    constraints: "1 <= nums.length <= 10^4, nums is strictly increasing",
    expectedComplexity: { time: "O(log n)", space: "O(1)", note: "Halve the search interval with binary search." },
    starterCode: {
      python3: "import sys, json\ndef solve(nums, target):\n    return -1\nlines = sys.stdin.read().strip().splitlines()\nprint(solve(json.loads(lines[0]), int(lines[1])))\n",
      javascript: "const fs = require('fs');\nfunction solve(nums, target) { return -1; }\nconst lines = fs.readFileSync(0, 'utf8').trim().split(/\\r?\\n/);\nconsole.log(solve(JSON.parse(lines[0]), Number(lines[1])));\n",
      java: "import java.util.*;\npublic class Main {\n    public static int solve(int[] nums, int target) { return -1; }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String line = sc.nextLine().trim().replaceAll(\"[\\\\[\\\\]\\\\s]\", \"\");\n        String[] parts = line.isEmpty() ? new String[0] : line.split(\",\");\n        int[] nums = new int[parts.length];\n        for (int i = 0; i < parts.length; i++) nums[i] = Integer.parseInt(parts[i]);\n        int target = Integer.parseInt(sc.nextLine().trim());\n        System.out.println(solve(nums, target));\n    }\n}\n",
      cpp: "#include <bits/stdc++.h>\nusing namespace std;\nint solve(vector<int>& nums, int target) { return -1; }\nint main() {\n    string line; getline(cin, line);\n    vector<int> nums; string num;\n    for (char c : line) {\n        if (isdigit(c) || c == '-') num += c;\n        else if (!num.empty()) { nums.push_back(stoi(num)); num.clear(); }\n    }\n    if (!num.empty()) nums.push_back(stoi(num));\n    int target; cin >> target;\n    cout << solve(nums, target) << endl;\n    return 0;\n}\n"
    },
    sampleCases: [
      { input: "[-1,0,3,5,9,12]\n9", expectedOutput: "4" },
      { input: "[-1,0,3,5,9,12]\n2", expectedOutput: "-1" }
    ],
    hiddenCases: [
      { input: "[5]\n5", expectedOutput: "0" },
      { input: "[5]\n-5", expectedOutput: "-1" },
      { input: "[1,2,3,4,5,6,7]\n1", expectedOutput: "0" }
    ],
    referenceSolutions: {
      easy: {
        language: "python3",
        complexity: "O(n) time, O(1) space",
        code: "import sys, json\ndef solve(nums, target):\n    for i, x in enumerate(nums):\n        if x == target: return i\n    return -1\nlines = sys.stdin.read().strip().splitlines()\nprint(solve(json.loads(lines[0]), int(lines[1])))\n"
      },
      medium: {
        language: "python3",
        complexity: "O(log n) time, O(log n) space",
        code: "import sys, json\ndef bs(nums, l, r, t):\n    if l > r: return -1\n    m = (l + r) // 2\n    if nums[m] == t: return m\n    return bs(nums, m + 1, r, t) if nums[m] < t else bs(nums, l, m - 1, t)\nlines = sys.stdin.read().strip().splitlines()\narr = json.loads(lines[0])\nprint(bs(arr, 0, len(arr) - 1, int(lines[1])))\n"
      },
      hard: {
        language: "python3",
        complexity: "O(log n) time, O(1) space",
        code: "import sys, json\ndef solve(nums, target):\n    l, r = 0, len(nums) - 1\n    while l <= r:\n        m = l + (r - l) // 2\n        if nums[m] == target: return m\n        if nums[m] < target: l = m + 1\n        else: r = m - 1\n    return -1\nlines = sys.stdin.read().strip().splitlines()\nprint(solve(json.loads(lines[0]), int(lines[1])))\n"
      }
    }
  },
  {
    id: "valid-parentheses-battle",
    title: "Balanced Brackets",
    topic: "Stack & Queue",
    difficulty: "Medium",
    statement: "Given a string s containing only '(', ')', '{', '}', '[' and ']', determine if the input string is valid (every open bracket is closed in the correct order).",
    inputFormat: "Line 1: string s",
    outputFormat: "true or false",
    constraints: "1 <= s.length <= 10^4",
    expectedComplexity: { time: "O(n)", space: "O(n)", note: "Push opening brackets onto a stack and match closing brackets in O(1)." },
    starterCode: {
      python3: "import sys\ndef solve(s):\n    return False\nprint('true' if solve(sys.stdin.read().strip()) else 'false')\n",
      javascript: "const fs = require('fs');\nfunction solve(s) { return false; }\nconsole.log(solve(fs.readFileSync(0, 'utf8').trim()) ? 'true' : 'false');\n",
      java: "import java.util.*;\npublic class Main {\n    public static boolean solve(String s) { return false; }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.hasNextLine() ? sc.nextLine().trim() : \"\";\n        System.out.println(solve(s) ? \"true\" : \"false\");\n    }\n}\n",
      cpp: "#include <bits/stdc++.h>\nusing namespace std;\nbool solve(const string& s) { return false; }\nint main() {\n    string s; getline(cin, s);\n    cout << (solve(s) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n"
    },
    sampleCases: [
      { input: "()[]{}", expectedOutput: "true" },
      { input: "(]", expectedOutput: "false" }
    ],
    hiddenCases: [
      { input: "{[()]}", expectedOutput: "true" },
      { input: "([)]", expectedOutput: "false" },
      { input: "(((", expectedOutput: "false" }
    ],
    referenceSolutions: {
      easy: {
        language: "python3",
        complexity: "O(n^2) time, O(n) space",
        code: "import sys\ndef solve(s):\n    prev = None\n    while prev != s:\n        prev = s\n        s = s.replace('()', '').replace('[]', '').replace('{}', '')\n    return len(s) == 0\nprint('true' if solve(sys.stdin.read().strip()) else 'false')\n"
      },
      medium: {
        language: "python3",
        complexity: "O(n) time, O(n) space",
        code: "import sys\ndef solve(s):\n    st = []\n    pairs = {')': '(', ']': '[', '}': '{'}\n    for c in s:\n        if c in '([{': st.append(c)\n        elif not st or st.pop() != pairs.get(c): return False\n    return not st\nprint('true' if solve(sys.stdin.read().strip()) else 'false')\n"
      },
      hard: {
        language: "python3",
        complexity: "O(n) time, O(n) space",
        code: "import sys\ndef solve(s):\n    if len(s) % 2: return False\n    st = []\n    pairs = {')': '(', ']': '[', '}': '{'}\n    for c in s:\n        if c in pairs:\n            if not st or st.pop() != pairs[c]: return False\n        else:\n            st.append(c)\n    return not st\nprint('true' if solve(sys.stdin.read().strip()) else 'false')\n"
      }
    }
  },
  {
    id: "max-subarray-battle",
    title: "Maximum Subarray Sum",
    topic: "Arrays",
    difficulty: "Medium",
    statement: "Given an integer array nums, find the contiguous subarray (containing at least one number) which has the largest sum and return its sum.",
    inputFormat: "Line 1: JSON array nums",
    outputFormat: "Integer maximum sum",
    constraints: "1 <= nums.length <= 10^5, -10^4 <= nums[i] <= 10^4",
    expectedComplexity: { time: "O(n)", space: "O(1)", note: "Use Kadane's algorithm to track current and global maximum sums." },
    starterCode: {
      python3: "import sys, json\ndef solve(nums):\n    return 0\nprint(solve(json.loads(sys.stdin.read().strip())))\n",
      javascript: "const fs = require('fs');\nfunction solve(nums) { return 0; }\nconsole.log(solve(JSON.parse(fs.readFileSync(0, 'utf8').trim())));\n",
      java: "import java.util.*;\npublic class Main {\n    public static int solve(int[] nums) { return 0; }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String line = sc.nextLine().trim().replaceAll(\"[\\\\[\\\\]\\\\s]\", \"\");\n        String[] parts = line.split(\",\");\n        int[] nums = new int[parts.length];\n        for (int i = 0; i < parts.length; i++) nums[i] = Integer.parseInt(parts[i]);\n        System.out.println(solve(nums));\n    }\n}\n",
      cpp: "#include <bits/stdc++.h>\nusing namespace std;\nint solve(vector<int>& nums) { return 0; }\nint main() {\n    string line; getline(cin, line);\n    vector<int> nums; string num;\n    for (char c : line) {\n        if (isdigit(c) || c == '-') num += c;\n        else if (!num.empty()) { nums.push_back(stoi(num)); num.clear(); }\n    }\n    if (!num.empty()) nums.push_back(stoi(num));\n    cout << solve(nums) << endl;\n    return 0;\n}\n"
    },
    sampleCases: [
      { input: "[-2,1,-3,4,-1,2,1,-5,4]", expectedOutput: "6" },
      { input: "[1]", expectedOutput: "1" }
    ],
    hiddenCases: [
      { input: "[-5,-2,-8,-1]", expectedOutput: "-1" },
      { input: "[5,4,-1,7,8]", expectedOutput: "23" },
      { input: "[0,-3,1,1]", expectedOutput: "2" }
    ],
    referenceSolutions: {
      easy: {
        language: "python3",
        complexity: "O(n^2) time, O(1) space",
        code: "import sys, json\ndef solve(nums):\n    best = nums[0]\n    for i in range(len(nums)):\n        cur = 0\n        for j in range(i, len(nums)):\n            cur += nums[j]\n            if cur > best: best = cur\n    return best\nprint(solve(json.loads(sys.stdin.read().strip())))\n"
      },
      medium: {
        language: "python3",
        complexity: "O(n) time, O(n) space",
        code: "import sys, json\ndef solve(nums):\n    dp = [nums[0]] * len(nums)\n    for i in range(1, len(nums)):\n        dp[i] = max(nums[i], dp[i - 1] + nums[i])\n    return max(dp)\nprint(solve(json.loads(sys.stdin.read().strip())))\n"
      },
      hard: {
        language: "python3",
        complexity: "O(n) time, O(1) space",
        code: "import sys, json\ndef solve(nums):\n    cur = best = nums[0]\n    for x in nums[1:]:\n        cur = x if cur < 0 else cur + x\n        if cur > best: best = cur\n    return best\nprint(solve(json.loads(sys.stdin.read().strip())))\n"
      }
    }
  },
  {
    id: "house-robber-battle",
    title: "Non-Adjacent Maximum Sum",
    topic: "Dynamic Programming",
    difficulty: "Hard",
    statement: "Given an integer array nums representing stash values along a street, return the maximum amount you can collect without taking two adjacent elements.",
    inputFormat: "Line 1: JSON array nums",
    outputFormat: "Integer maximum sum",
    constraints: "1 <= nums.length <= 100, 0 <= nums[i] <= 400",
    expectedComplexity: { time: "O(n)", space: "O(1)", note: "Use rolling DP states prev2 and prev1 in O(1) auxiliary space." },
    starterCode: {
      python3: "import sys, json\ndef solve(nums):\n    return 0\nprint(solve(json.loads(sys.stdin.read().strip())))\n",
      javascript: "const fs = require('fs');\nfunction solve(nums) { return 0; }\nconsole.log(solve(JSON.parse(fs.readFileSync(0, 'utf8').trim())));\n",
      java: "import java.util.*;\npublic class Main {\n    public static int solve(int[] nums) { return 0; }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String line = sc.nextLine().trim().replaceAll(\"[\\\\[\\\\]\\\\s]\", \"\");\n        String[] parts = line.split(\",\");\n        int[] nums = new int[parts.length];\n        for (int i = 0; i < parts.length; i++) nums[i] = Integer.parseInt(parts[i]);\n        System.out.println(solve(nums));\n    }\n}\n",
      cpp: "#include <bits/stdc++.h>\nusing namespace std;\nint solve(vector<int>& nums) { return 0; }\nint main() {\n    string line; getline(cin, line);\n    vector<int> nums; string num;\n    for (char c : line) {\n        if (isdigit(c) || c == '-') num += c;\n        else if (!num.empty()) { nums.push_back(stoi(num)); num.clear(); }\n    }\n    if (!num.empty()) nums.push_back(stoi(num));\n    cout << solve(nums) << endl;\n    return 0;\n}\n"
    },
    sampleCases: [
      { input: "[1,2,3,1]", expectedOutput: "4" },
      { input: "[2,7,9,3,1]", expectedOutput: "12" }
    ],
    hiddenCases: [
      { input: "[0]", expectedOutput: "0" },
      { input: "[2,1,1,2]", expectedOutput: "4" },
      { input: "[10,5,15,20,2,30]", expectedOutput: "60" }
    ],
    referenceSolutions: {
      easy: {
        language: "python3",
        complexity: "O(n) time, O(n) space (memoized recursion)",
        code: "import sys, json\nfrom functools import lru_cache\ndef solve(nums):\n    @lru_cache(None)\n    def dp(i):\n        if i >= len(nums): return 0\n        return max(dp(i + 1), nums[i] + dp(i + 2))\n    return dp(0)\nprint(solve(json.loads(sys.stdin.read().strip())))\n"
      },
      medium: {
        language: "python3",
        complexity: "O(n) time, O(n) space",
        code: "import sys, json\ndef solve(nums):\n    if len(nums) == 1: return nums[0]\n    dp = [0] * len(nums)\n    dp[0], dp[1] = nums[0], max(nums[0], nums[1])\n    for i in range(2, len(nums)):\n        dp[i] = max(dp[i - 1], dp[i - 2] + nums[i])\n    return dp[-1]\nprint(solve(json.loads(sys.stdin.read().strip())))\n"
      },
      hard: {
        language: "python3",
        complexity: "O(n) time, O(1) space",
        code: "import sys, json\ndef solve(nums):\n    prev2 = prev1 = 0\n    for x in nums:\n        prev2, prev1 = prev1, max(prev1, prev2 + x)\n    return prev1\nprint(solve(json.loads(sys.stdin.read().strip())))\n"
      }
    }
  }
]);

function selectMatchProblems(difficulty = "Medium", count = 3) {
  const normDiff = String(difficulty || "Medium").trim();
  const matching = DSA_BATTLE_PROBLEMS.filter(p => p.difficulty.toLowerCase() === normDiff.toLowerCase());
  const others = DSA_BATTLE_PROBLEMS.filter(p => p.difficulty.toLowerCase() !== normDiff.toLowerCase());
  const pool = [...matching, ...others];
  return pool.slice(0, count);
}

function getProblemById(problemId) {
  return DSA_BATTLE_PROBLEMS.find(p => p.id === problemId) || null;
}

function sanitizeProblemForActiveRound(problem) {
  if (!problem) return null;
  return {
    id: problem.id,
    title: problem.title,
    topic: problem.topic,
    difficulty: problem.difficulty,
    statement: problem.statement,
    inputFormat: problem.inputFormat,
    outputFormat: problem.outputFormat,
    constraints: problem.constraints,
    starterCode: problem.starterCode,
    sampleCases: problem.sampleCases
  };
}

module.exports = {
  DSA_BATTLE_PROBLEMS,
  selectMatchProblems,
  getProblemById,
  sanitizeProblemForActiveRound
};
