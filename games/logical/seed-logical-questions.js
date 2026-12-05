"use strict";

const { normalizeLogicalFingerprint } = require("./logical-validation");

const RAW_LOGICAL_QUESTIONS = [
  // ================= 1. VISUAL LOGIC PUZZLES (15) =================
  {
    seedKey: "vl-01",
    category: "visual_logic",
    subtype: "geometric_number",
    difficulty: "Easy",
    title: "Triangle Sum Center",
    statement: "Which number should replace the question mark inside the third triangle?",
    imageUrl: "/games/logical/assets/vl-01.svg",
    imageAlt: "Three triangles with vertex numbers: (2,3,5 -> 10), (4,1,6 -> 11), (3,5,4 -> ?)",
    answerType: "mcq",
    options: ["11", "12", "13", "14"],
    correctIndex: 1,
    explanation: "In each triangle, the center value equals the sum of its three vertices: 2+3+5=10, 4+1+6=11, so 3+5+4=12.",
    solutionSteps: ["Sum the three outer vertices of Triangle 1: 2 + 3 + 5 = 10.", "Verify on Triangle 2: 4 + 1 + 6 = 11.", "Apply to Triangle 3: 3 + 5 + 4 = 12."]
  },
  {
    seedKey: "vl-02",
    category: "visual_logic",
    subtype: "number_matrix",
    difficulty: "Easy",
    title: "3x3 Doubling Matrix",
    statement: "Find the missing number in the bottom-right cell of the 3x3 matrix.",
    imageUrl: "/games/logical/assets/vl-02.svg",
    imageAlt: "3x3 matrix with rows [2,4,8], [3,6,12], [5,10,?]",
    answerType: "mcq",
    options: ["15", "18", "20", "25"],
    correctIndex: 2,
    explanation: "Each row doubles from left to right: 2->4->8, 3->6->12, and 5->10->20.",
    solutionSteps: ["Observe Row 1: 4 = 2*2, 8 = 4*2.", "Observe Row 2: 6 = 3*2, 12 = 6*2.", "Row 3: 10 * 2 = 20."]
  },
  {
    seedKey: "vl-03",
    category: "visual_logic",
    subtype: "missing_alphabet",
    difficulty: "Easy",
    title: "Alphabet Wheel Step",
    statement: "Which letter should replace the question mark in the fourth quadrant?",
    imageUrl: "/games/logical/assets/vl-03.svg",
    imageAlt: "Circle divided into four quadrants showing A, D, G clockwise and ? in the fourth quadrant",
    answerType: "mcq",
    options: ["H", "I", "J", "K"],
    correctIndex: 2,
    explanation: "Moving clockwise, each letter advances by 3 positions in the alphabet: A(+3)->D(+3)->G(+3)->J.",
    solutionSteps: ["A is 1st, D is 4th (+3).", "G is 7th (+3).", "7 + 3 = 10th letter, which is J."]
  },
  {
    seedKey: "vl-04",
    category: "visual_logic",
    subtype: "counting_shapes",
    difficulty: "Easy",
    title: "Count the Squares (2x2)",
    statement: "How many total squares (of any size) are visible in this 2x2 grid?",
    imageUrl: "/games/logical/assets/vl-04.svg",
    imageAlt: "A 2 by 2 square grid divided into four equal smaller squares",
    answerType: "mcq",
    options: ["4", "5", "6", "8"],
    correctIndex: 1,
    explanation: "There are 4 small 1x1 squares plus 1 outer 2x2 square, giving 5 total squares.",
    solutionSteps: ["Count 1x1 squares: 4.", "Count 2x2 squares: 1.", "Total: 4 + 1 = 5."]
  },
  {
    seedKey: "vl-05",
    category: "visual_logic",
    subtype: "colour_relationship",
    difficulty: "Easy",
    title: "Shape Value Sum",
    statement: "Using the given values for the Orange Circle and Gold Triangle, what is the missing total?",
    imageUrl: "/games/logical/assets/vl-05.svg",
    imageAlt: "Orange circle equals 6, Gold triangle equals 4, find Orange + Gold + Gold",
    answerType: "mcq",
    options: ["12", "14", "16", "18"],
    correctIndex: 1,
    explanation: "Orange Circle = 6 and Gold Triangle = 4, so 6 + 4 + 4 = 14.",
    solutionSteps: ["Substitute Orange = 6 and Gold = 4.", "Compute 6 + 4 + 4 = 14."]
  },
  {
    seedKey: "vl-06",
    category: "visual_logic",
    subtype: "geometric_number",
    difficulty: "Medium",
    title: "Opposite Sector Squares",
    statement: "Each number on the wheel pairs with the number directly opposite it. What replaces the question mark?",
    imageUrl: "/games/logical/assets/vl-06.svg",
    imageAlt: "8-sector wheel with opposite pairs 3 and 9, 5 and 25, 7 and 49, 4 and ?",
    answerType: "mcq",
    options: ["8", "12", "16", "20"],
    correctIndex: 2,
    explanation: "Opposite sectors satisfy y = x^2: 3->9, 5->25, 7->49, so 4->16.",
    solutionSteps: ["Check opposite pairs: 3^2=9, 5^2=25, 7^2=49.", "Compute 4^2 = 16."]
  },
  {
    seedKey: "vl-07",
    category: "visual_logic",
    subtype: "number_matrix",
    difficulty: "Medium",
    title: "Row Sum Balance",
    statement: "Which number replaces the question mark in the third row?",
    imageUrl: "/games/logical/assets/vl-07.svg",
    imageAlt: "3x3 matrix with [4,9,13], [7,6,13], [8,?,15]",
    answerType: "mcq",
    options: ["6", "7", "8", "9"],
    correctIndex: 1,
    explanation: "In every row, Column 1 + Column 2 = Column 3: 4+9=13, 7+6=13, so 8+7=15.",
    solutionSteps: ["Row 1: 4 + 9 = 13.", "Row 2: 7 + 6 = 13.", "Row 3: 15 - 8 = 7."]
  },
  {
    seedKey: "vl-08",
    category: "visual_logic",
    subtype: "missing_alphabet",
    difficulty: "Medium",
    title: "Alphabet +2 Matrix",
    statement: "Which letter completes the bottom-right cell of the alphabet grid?",
    imageUrl: "/games/logical/assets/vl-08.svg",
    imageAlt: "3x3 alphabet grid with [B,D,F], [G,I,K], [L,N,?]",
    answerType: "mcq",
    options: ["O", "P", "Q", "R"],
    correctIndex: 1,
    explanation: "Each row steps forward by +2 letters: B->D->F, G->I->K, and L->N->P.",
    solutionSteps: ["L is 12th, N is 14th (+2).", "14 + 2 = 16th letter, which is P."]
  },
  {
    seedKey: "vl-09",
    category: "visual_logic",
    subtype: "counting_shapes",
    difficulty: "Medium",
    title: "Count the Triangles",
    statement: "How many triangles in total are formed inside this divided triangle?",
    imageUrl: "/games/logical/assets/vl-09.svg",
    imageAlt: "Large triangle divided by two internal lines from the top vertex to the base",
    answerType: "mcq",
    options: ["3", "4", "5", "6"],
    correctIndex: 3,
    explanation: "With 3 base segments, there are 3 single-part triangles, 2 two-part triangles, and 1 full triangle: 3 + 2 + 1 = 6.",
    solutionSteps: ["Count 1-region triangles: 3.", "Count 2-region triangles: 2.", "Count 3-region triangle: 1. Total = 6."]
  },
  {
    seedKey: "vl-10",
    category: "visual_logic",
    subtype: "visual_sequence",
    difficulty: "Medium",
    title: "Square Grid Sequence",
    statement: "Following the visual square-grid progression, how many cells belong in Step 4?",
    imageUrl: "/games/logical/assets/vl-10.svg",
    imageAlt: "Sequence showing Step 1: 1x1 (1), Step 2: 2x2 (4), Step 3: 3x3 (9), Step 4: ?",
    answerType: "mcq",
    options: ["12", "14", "16", "25"],
    correctIndex: 2,
    explanation: "Step k forms a k x k grid with k^2 cells, so Step 4 has 4 x 4 = 16 cells.",
    solutionSteps: ["Step 1=1^2, Step 2=2^2, Step 3=3^2.", "Step 4 = 4^2 = 16."]
  },
  {
    seedKey: "vl-11",
    category: "visual_logic",
    subtype: "overlapping_figures",
    difficulty: "Hard",
    title: "Diamond Cross-Product",
    statement: "Determine the center value of the third diamond figure.",
    imageUrl: "/games/logical/assets/vl-11.svg",
    imageAlt: "Three diamond figures: (top=5,left=3,right=4,bottom=2 -> 22), (6,2,5,3 -> 28), (4,7,2,3 -> ?)",
    answerType: "mcq",
    options: ["22", "24", "26", "30"],
    correctIndex: 2,
    explanation: "Center = (Top * Bottom) + (Left * Right): (5*2)+(3*4)=22, (6*3)+(2*5)=28, so (4*3)+(7*2)=12+14=26.",
    solutionSteps: ["Verify Fig 1: 5*2 + 3*4 = 10 + 12 = 22.", "Verify Fig 2: 6*3 + 2*5 = 18 + 10 = 28.", "Fig 3: 4*3 + 7*2 = 12 + 14 = 26."]
  },
  {
    seedKey: "vl-12",
    category: "visual_logic",
    subtype: "number_matrix",
    difficulty: "Hard",
    title: "Product Plus One Matrix",
    statement: "Which number belongs in the bottom-right cell of the matrix?",
    imageUrl: "/games/logical/assets/vl-12.svg",
    imageAlt: "3x3 matrix with [3,5,16], [4,7,29], [6,2,?]",
    answerType: "mcq",
    options: ["12", "13", "14", "15"],
    correctIndex: 1,
    explanation: "In each row, Column 3 = (Column 1 * Column 2) + 1: 3*5+1=16, 4*7+1=29, so 6*2+1=13.",
    solutionSteps: ["Row 1: 3 * 5 + 1 = 16.", "Row 2: 4 * 7 + 1 = 29.", "Row 3: 6 * 2 + 1 = 13."]
  },
  {
    seedKey: "vl-13",
    category: "visual_logic",
    subtype: "missing_alphabet",
    difficulty: "Hard",
    title: "Alphanumeric Multiple Matrix",
    statement: "Which letter-number pair completes the third row of the matrix?",
    imageUrl: "/games/logical/assets/vl-13.svg",
    imageAlt: "3x3 alphanumeric matrix: [C3,F6,I9], [D4,H8,L12], [E5,J10,?]",
    answerType: "mcq",
    options: ["N14", "O15", "P16", "M13"],
    correctIndex: 1,
    explanation: "Each column multiplies the row's base letter position by 1, 2, and 3: E=5 -> J=10 -> 15th letter O, giving O15.",
    solutionSteps: ["Row 3 base is E (5th letter).", "Column 2 is 2*5 = 10 (J10).", "Column 3 is 3*5 = 15 (O15)."]
  },
  {
    seedKey: "vl-14",
    category: "visual_logic",
    subtype: "overlapping_figures",
    difficulty: "Hard",
    title: "Overlapping Shape Sum",
    statement: "Given Circle = 10, Square = 7, and Triangle = 3, what is the combined value of all three shapes?",
    imageUrl: "/games/logical/assets/vl-14.svg",
    imageAlt: "Overlapping circle (10), square (7), and triangle (3) asking for Circle + Square + Triangle",
    answerType: "mcq",
    options: ["17", "19", "20", "21"],
    correctIndex: 2,
    explanation: "Adding the three shape values gives 10 + 7 + 3 = 20.",
    solutionSteps: ["Circle = 10, Square = 7, Triangle = 3.", "10 + 7 + 3 = 20."]
  },
  {
    seedKey: "vl-15",
    category: "visual_logic",
    subtype: "counting_shapes",
    difficulty: "Hard",
    title: "Count All Squares (3x3)",
    statement: "How many total squares of all sizes (1x1, 2x2, and 3x3) are in this 3x3 grid?",
    imageUrl: "/games/logical/assets/vl-15.svg",
    imageAlt: "3 by 3 square grid with 9 unit cells",
    answerType: "mcq",
    options: ["9", "12", "13", "14"],
    correctIndex: 3,
    explanation: "A 3x3 grid contains 9 (1x1) + 4 (2x2) + 1 (3x3) = 14 squares.",
    solutionSteps: ["1x1 squares: 3^2 = 9.", "2x2 squares: 2^2 = 4.", "3x3 squares: 1^2 = 1. Total = 14."]
  },

  // ================= 2. INTERVIEW BRAIN TEASERS (15) =================
  {
    seedKey: "ibt-01",
    category: "interview_brain_teasers",
    subtype: "two_eggs",
    difficulty: "Hard",
    title: "Two Eggs and 100 Floors",
    statement: "You have 2 identical eggs and a 100-floor building. What is the minimum number of drops required in the worst case to guarantee finding the highest safe floor?",
    assumptions: "An egg that survives a fall can be reused; a broken egg cannot. If an egg breaks at floor f, it breaks at all floors > f.",
    answerType: "numeric",
    correctAnswer: "14",
    explanation: "Choose decreasing step sizes x, x-1, x-2, ... so that x(x+1)/2 >= 100. The smallest integer x is 14 (14*15/2 = 105 >= 100).",
    solutionSteps: ["Drop Egg 1 at floor 14, then 27 (+13), 39 (+12), etc.", "If Egg 1 breaks on step k, Egg 2 checks at most k-1 floors linearly, keeping total drops <= 14."]
  },
  {
    seedKey: "ibt-02",
    category: "interview_brain_teasers",
    subtype: "poisoned_candy",
    difficulty: "Hard",
    title: "Poisoned Candy — Digital Scale",
    statement: "You have 1,000 individual candies where exactly 1 is poisoned and weighs 11g instead of 10g. Using a digital scale that reports exact total weight in grams, what is the minimum number of weighings needed to guarantee finding the poisoned candy?",
    assumptions: "Each candy is indivisible (1 piece). In each weighing you may place any subset of candies on the scale at once.",
    answerType: "numeric",
    correctAnswer: "10",
    explanation: "Because candies are indivisible, weighing k candies yields either 10k grams (poisoned candy not in subset) or 10k + 1 grams (poisoned candy in subset) — a binary outcome per weighing. To distinguish 1,000 candidates with binary outcomes requires ceil(log2(1000)) = 10 weighings via binary search.",
    solutionSteps: ["Weigh 500 candies; if total weight is 5001g, the poisoned candy is in that half, otherwise in the other 500.", "Repeat halving the suspect group: 1000 -> 500 -> 250 -> 125 -> 63 -> 32 -> 16 -> 8 -> 4 -> 2 -> 1 in 10 weighings."]
  },
  {
    seedKey: "ibt-03",
    category: "interview_brain_teasers",
    subtype: "bridge_and_torch",
    difficulty: "Medium",
    title: "Bridge and Torch (4 People)",
    statement: "Four people need to cross a narrow bridge at night with 1 torch. Their crossing times are 1, 2, 5, and 10 minutes. At most 2 people can cross together (moving at the slower person's pace), and the torch must be carried across. What is the minimum total time in minutes?",
    assumptions: "No one can cross without the torch, and no throwing the torch across.",
    answerType: "numeric",
    correctAnswer: "17",
    explanation: "Send (1,2) -> 2m; return 1 -> 1m; send (5,10) -> 10m; return 2 -> 2m; send (1,2) -> 2m. Total = 2+1+10+2+2 = 17 minutes.",
    solutionSteps: ["Pair 5 and 10 together so 10's time is paid only once.", "Use 1 and 2 as fast shuttle runners."]
  },
  {
    seedKey: "ibt-04",
    category: "interview_brain_teasers",
    subtype: "switches_and_bulbs",
    difficulty: "Medium",
    title: "Three Switches and One Room",
    statement: "Outside a closed room are 3 switches (A, B, C) connected to 3 incandescent bulbs inside. You may flip switches as desired, then enter the room ONCE. How can you identify which switch controls which bulb?",
    assumptions: "Bulbs are traditional incandescent bulbs that produce heat when left on for a few minutes. You cannot see inside before opening the door.",
    answerType: "mcq",
    options: [
      "Turn A on for 5 minutes then off, turn B on, enter: lit=B, warm-off=A, cold-off=C",
      "Turn all three switches on simultaneously and enter",
      "Flip A and B rapidly 10 times, then enter",
      "It is impossible in a single visit"
    ],
    correctIndex: 0,
    explanation: "Using both light and residual heat provides 3 distinguishable states: ON (B), OFF+WARM (A), OFF+COLD (C).",
    solutionSteps: ["Switch A ON for 5 minutes, then OFF.", "Switch B ON, leave C OFF.", "Enter: lit is B, warm unlit is A, cold unlit is C."]
  },
  {
    seedKey: "ibt-05",
    category: "interview_brain_teasers",
    subtype: "water_jug",
    difficulty: "Easy",
    title: "3L and 5L Water Jugs",
    statement: "You have an unlimited water supply, an empty 5-liter jug, and an empty 3-liter jug (no markings). What is the minimum number of pour/fill/empty actions to measure exactly 4 liters in the 5L jug?",
    assumptions: "Standard actions are: fill a jug completely, empty a jug completely, or pour from one jug into the other until full or empty.",
    answerType: "mcq",
    options: ["4 actions", "6 actions", "8 actions", "Impossible"],
    correctIndex: 1,
    explanation: "6 actions: (1) Fill 5L, (2) Pour 5L->3L (2L left), (3) Empty 3L, (4) Pour 2L->3L, (5) Fill 5L, (6) Pour 5L->3L until full (1L poured, leaving 4L in 5L).",
    solutionSteps: ["Fill 5L -> pour into 3L (leaves 2L).", "Empty 3L -> pour 2L into 3L.", "Fill 5L -> top up 3L with 1L -> 4L remains."]
  },
  {
    seedKey: "ibt-06",
    category: "interview_brain_teasers",
    subtype: "time_measurement",
    difficulty: "Medium",
    title: "Two Ropes — 45 Minutes",
    statement: "You have two non-uniform ropes that each burn for exactly 60 minutes when lit at one end (burning rate varies along each rope). Can you measure exactly 45 minutes?",
    assumptions: "You have a lighter and can light either or both ends of either rope at any time.",
    answerType: "mcq",
    options: [
      "Yes: light Rope 1 at both ends and Rope 2 at one end; when Rope 1 finishes (30m), light Rope 2's other end",
      "No, because the ropes burn non-uniformly",
      "Yes: cut Rope 1 into four equal pieces",
      "Yes: burn both ropes from one end sequentially"
    ],
    correctIndex: 0,
    explanation: "Lighting both ends of a 60m rope halves its burn time to 30m regardless of non-uniformity. Lighting the second end of Rope 2 at 30m halves its remaining 30m to 15m (total 45m).",
    solutionSteps: ["At t=0: light Rope 1 (both ends) and Rope 2 (one end).", "At t=30: Rope 1 finishes; light Rope 2's other end.", "At t=45: Rope 2 finishes."]
  },
  {
    seedKey: "ibt-07",
    category: "interview_brain_teasers",
    subtype: "river_crossing",
    difficulty: "Easy",
    title: "Wolf, Goat, and Cabbage",
    statement: "A farmer must ferry a wolf, a goat, and a cabbage across a river in a boat holding at most the farmer plus 1 item. Left unattended, the wolf eats the goat and the goat eats the cabbage. What is the minimum number of river crossings?",
    assumptions: "The farmer is always in the boat during crossings and prevents eating whenever present.",
    answerType: "numeric",
    correctAnswer: "7",
    explanation: "7 crossings: (1) Goat across, (2) Return empty, (3) Wolf across, (4) Return with Goat, (5) Cabbage across, (6) Return empty, (7) Goat across.",
    solutionSteps: ["Goat must cross first.", "Bring Goat back when taking Wolf or Cabbage so neither pair is left alone."]
  },
  {
    seedKey: "ibt-08",
    category: "interview_brain_teasers",
    subtype: "seating_arrangement",
    difficulty: "Easy",
    title: "Circular Table Seating",
    statement: "Five friends (A, B, C, D, E) sit around a circular table facing inward. A sits immediately next to B and E. Moving clockwise from A, C sits two seats away and D sits three seats away. Who sits immediately counter-clockwise from A?",
    assumptions: "All 5 seats are equally spaced around the circle and all friends face the center.",
    answerType: "mcq",
    options: ["B", "C", "D", "E"],
    correctIndex: 3,
    explanation: "Going clockwise from A: seat +1 is B, seat +2 is C, seat +3 is D, and seat +4 is E (which is immediately counter-clockwise from A).",
    solutionSteps: ["Place A at seat 0.", "Clockwise: C is at +2 and D is at +3.", "Since A sits next to B and E, B must occupy +1 and E must occupy +4 (-1, immediately counter-clockwise from A)."]
  },
  {
    seedKey: "ibt-09",
    category: "interview_brain_teasers",
    subtype: "truth_liar",
    difficulty: "Medium",
    title: "Fork in the Road",
    statement: "You reach a fork: one road leads to Safety, one to Danger. Two guards stand there—one always tells the truth, one always lies (you don't know which is which). You may ask ONE yes/no question to ONE guard. Which question works?",
    assumptions: "Both guards know which road leads to Safety and know each other's truth/lie nature.",
    answerType: "mcq",
    options: [
      "\"If I asked the other guard which road leads to Safety, what would they say?\" (then take the opposite)",
      "\"Which road leads to Safety?\"",
      "\"Are you the truth-teller?\"",
      "\"Does the other guard tell the truth?\""
    ],
    correctIndex: 0,
    explanation: "Both the truth-teller (faithfully reporting the liar's false answer) and the liar (lying about the truth-teller's true answer) point to the Danger road, so taking the opposite guarantees Safety.",
    solutionSteps: ["Truth-teller reports Liar's lie -> points to Danger.", "Liar lies about Truth-teller's truth -> points to Danger.", "Pick the opposite road."]
  },
  {
    seedKey: "ibt-10",
    category: "interview_brain_teasers",
    subtype: "clock_angle",
    difficulty: "Easy",
    title: "Clock Hands at 3:15",
    statement: "What is the smaller angle in degrees between the hour hand and minute hand on an analog clock at 3:15?",
    assumptions: "The hour hand moves continuously at 0.5 degrees per minute.",
    answerType: "numeric",
    correctAnswer: "7.5",
    explanation: "At 3:15, the minute hand is at 90 degrees (15*6), while the hour hand has moved 15*0.5 = 7.5 degrees past 3 (90 + 7.5 = 97.5). Difference = 7.5 degrees.",
    solutionSteps: ["Minute hand: 15 * 6 = 90 deg.", "Hour hand: 3 * 30 + 15 * 0.5 = 97.5 deg.", "|97.5 - 90| = 7.5 deg."]
  },
  {
    seedKey: "ibt-11",
    category: "interview_brain_teasers",
    subtype: "horse_racing",
    difficulty: "Hard",
    title: "25 Horses, 5-Lane Track",
    statement: "You have 25 horses and a 5-lane race track with no stopwatch (only relative finishing order per race). What is the minimum number of races needed to find the top 3 fastest horses?",
    assumptions: "Every horse runs at a consistent speed with no ties.",
    answerType: "numeric",
    correctAnswer: "7",
    explanation: "5 races divide 25 into 5 groups of 5; Race 6 races the 5 group winners; Race 7 races the 2nd/3rd of winner's group, 1st/2nd of 2nd-place group, and 1st of 3rd-place group (5 horses total).",
    solutionSteps: ["Races 1-5: find top 3 in each group of 5.", "Race 6: race the 5 group winners (determines #1 overall).", "Race 7: race the 5 remaining candidates for #2 and #3."]
  },
  {
    seedKey: "ibt-12",
    category: "interview_brain_teasers",
    subtype: "open_ended_reasoning",
    difficulty: "Medium",
    title: "Mislabeled Fruit Jars",
    statement: "Three closed jars are labeled 'Apples', 'Oranges', and 'Mixed'. Every single label is guaranteed to be WRONG. You may pick ONE fruit from ONE jar without looking inside. Explain which jar you pick from and how you deduce all three labels.",
    assumptions: "All three labels are strictly incorrect (no jar matches its label).",
    answerType: "open_ended",
    rubric: "Must state: (1) Pick from the jar labeled 'Mixed'; (2) Since 'Mixed' is wrong, it contains only Apples or only Oranges; (3) Deduce the other two jars by elimination because their labels are also wrong.",
    explanation: "Pick from 'Mixed'. If you draw an Apple, that jar must be Apples; the jar labeled 'Oranges' cannot be Oranges (wrong label) and cannot be Apples (already taken), so it must be Mixed; the remaining jar is Oranges.",
    solutionSteps: ["Pick 1 fruit from the jar labeled 'Mixed'.", "Whatever fruit appears is that jar's sole content.", "Use the remaining wrong labels to assign the other two jars uniquely."]
  },
  {
    seedKey: "ibt-13",
    category: "interview_brain_teasers",
    subtype: "heavy_ball",
    difficulty: "Medium",
    title: "8 Balls and a Balance Scale",
    statement: "You have 8 identical-looking balls; 7 weigh the same and 1 is slightly heavier. Using a two-pan balance scale, what is the minimum number of weighings guaranteed to find the heavy ball?",
    assumptions: "A two-pan balance compares left vs right and shows heavier, lighter, or equal (3 outcomes per weighing).",
    answerType: "numeric",
    correctAnswer: "2",
    explanation: "Weigh 3 vs 3. If they balance, weigh the remaining 2 (1 vs 1). If one side of 3 is heavier, weigh 1 vs 1 from that group of 3 (if equal, the 3rd is heavy).",
    solutionSteps: ["Weighing 1: 3 vs 3.", "Weighing 2: 1 vs 1 from the suspect group of 2 or 3."]
  },
  {
    seedKey: "ibt-14",
    category: "interview_brain_teasers",
    subtype: "pirate_coins",
    difficulty: "Hard",
    title: "5 Pirates and 100 Gold Coins",
    statement: "5 rational pirates (P5 senior to P1 junior) split 100 gold coins. The most senior living pirate proposes a split; all living pirates vote (including the proposer). If at least 50% approve, the proposal passes; otherwise the proposer is thrown overboard and the next senior proposes. Pirates prioritize: (1) surviving, (2) maximizing gold, and (3) throwing others overboard on ties (voting against any offer equal to what they get if the proposal fails). How many coins does P5 keep?",
    assumptions: "All pirates are perfectly rational, >= 50% approval passes, and ties in coin payoff result in a vote against.",
    answerType: "numeric",
    correctAnswer: "98",
    explanation: "By backward induction: P2 keeps 100 (needs 50% = 1 vote). P3 offers P1 1 coin (100->P3=99, P2=0, P1=1). P4 offers P2 1 coin (99, 0, 1, 0). P5 offers P3 1 coin and P1 1 coin -> keeps 98 coins!",
    solutionSteps: ["P2 alone: (100, 0).", "P3 needs 2/3 votes: (99, 0, 1).", "P4 needs 2/4 votes: (99, 0, 1, 0).", "P5 needs 3/5 votes: (98, 0, 1, 0, 1)."]
  },
  {
    seedKey: "ibt-15",
    category: "interview_brain_teasers",
    subtype: "ant_triangle",
    difficulty: "Easy",
    title: "Ants on a Triangle",
    statement: "Three ants sit at the 3 corners of an equilateral triangle. Each ant randomly picks a direction along an edge (clockwise or counter-clockwise with equal probability) and walks at the same speed. What is the probability that NO two ants collide?",
    assumptions: "Ants walk continuously along the perimeter edges at identical speed.",
    answerType: "mcq",
    options: ["1/8", "1/4", "1/2", "3/4"],
    correctIndex: 1,
    explanation: "Out of 2^3 = 8 possible direction combinations, only 2 avoid collisions: all 3 clockwise or all 3 counter-clockwise. Probability = 2/8 = 1/4.",
    solutionSteps: ["Total choices: 2 * 2 * 2 = 8.", "Collision-free choices: (CW,CW,CW) and (CCW,CCW,CCW) = 2.", "2 / 8 = 1/4."]
  },

  // ================= 3. MATHEMATICAL & NUMBER LOGIC (15) =================
  {
    seedKey: "mnl-01",
    category: "mathematical_logic",
    subtype: "number_sequence",
    difficulty: "Easy",
    title: "Growing Differences Sequence",
    statement: "Find the next number in the sequence: 2, 6, 12, 20, 30, ?",
    answerType: "numeric",
    correctAnswer: "42",
    explanation: "The differences increase by 2 each step (+4, +6, +8, +10, +12), or equivalently n*(n+1): 6*7 = 42.",
    solutionSteps: ["Differences: 4, 6, 8, 10.", "Next difference: 12.", "30 + 12 = 42."]
  },
  {
    seedKey: "mnl-02",
    category: "mathematical_logic",
    subtype: "number_sequence",
    difficulty: "Easy",
    title: "Cube Sequence Offset",
    statement: "What is the next term in: 1, 8, 27, 64, 125, ?",
    answerType: "numeric",
    correctAnswer: "216",
    explanation: "These are consecutive cubes: 1^3, 2^3, 3^3, 4^3, 5^3, so 6^3 = 216.",
    solutionSteps: ["Identify n^3 for n = 1..5.", "Compute 6^3 = 216."]
  },
  {
    seedKey: "mnl-03",
    category: "mathematical_logic",
    subtype: "probability",
    difficulty: "Easy",
    title: "Two Fair Dice Sum 7",
    statement: "When rolling two fair 6-sided dice, what is the probability that the sum of the two faces is 7?",
    answerType: "mcq",
    options: ["1/12", "1/6", "5/36", "7/36"],
    correctIndex: 1,
    explanation: "There are 6 favorable pairs out of 36: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1), so 6/36 = 1/6.",
    solutionSteps: ["Count pairs summing to 7: 6.", "Total outcomes: 36.", "6/36 = 1/6."]
  },
  {
    seedKey: "mnl-04",
    category: "mathematical_logic",
    subtype: "logical_arithmetic",
    difficulty: "Easy",
    title: "Missing Equation Factor",
    statement: "If 3 * x + 7 = 28, what is the value of x?",
    answerType: "numeric",
    correctAnswer: "7",
    explanation: "Subtract 7 from both sides to get 3x = 21, then divide by 3 to get x = 7.",
    solutionSteps: ["3x = 28 - 7 = 21.", "x = 21 / 3 = 7."]
  },
  {
    seedKey: "mnl-05",
    category: "mathematical_logic",
    subtype: "combinatorics",
    difficulty: "Easy",
    title: "Handshake Count",
    statement: "In a room of 8 people, every person shakes hands with every other person exactly once. How many total handshakes occur?",
    answerType: "numeric",
    correctAnswer: "28",
    explanation: "The number of pairs is C(8, 2) = 8 * 7 / 2 = 28.",
    solutionSteps: ["Each handshake is a unique pair of 2 people.", "C(8,2) = (8 * 7) / 2 = 28."]
  },
  {
    seedKey: "mnl-06",
    category: "mathematical_logic",
    subtype: "number_sequence",
    difficulty: "Medium",
    title: "Prime Plus One",
    statement: "Find the next number in the sequence: 3, 4, 6, 8, 12, 14, 18, ?",
    answerType: "mcq",
    options: ["19", "20", "22", "24"],
    correctIndex: 1,
    explanation: "Each term is (prime + 1): 2+1=3, 3+1=4, 5+1=6, 7+1=8, 11+1=12, 13+1=14, 17+1=18, next prime is 19 -> 19+1 = 20.",
    solutionSteps: ["Subtract 1 from each term: 2, 3, 5, 7, 11, 13, 17.", "Next prime is 19, so 19 + 1 = 20."]
  },
  {
    seedKey: "mnl-07",
    category: "mathematical_logic",
    subtype: "probability",
    difficulty: "Medium",
    title: "At Least One Head in 3 Flips",
    statement: "A fair coin is flipped 3 times. What is the probability of getting at least one Head?",
    answerType: "mcq",
    options: ["3/8", "1/2", "7/8", "5/8"],
    correctIndex: 2,
    explanation: "P(at least 1 Head) = 1 - P(all 3 Tails) = 1 - (1/2)^3 = 1 - 1/8 = 7/8.",
    solutionSteps: ["Complement event is 0 Heads (TTT) with probability 1/8.", "1 - 1/8 = 7/8."]
  },
  {
    seedKey: "mnl-08",
    category: "mathematical_logic",
    subtype: "combinatorics",
    difficulty: "Medium",
    title: "Distinct 3-Digit Even Numbers",
    statement: "How many 3-digit numbers can be formed using digits {1, 2, 3, 4, 5} with NO repeated digits that are EVEN?",
    answerType: "numeric",
    correctAnswer: "24",
    explanation: "The units digit must be 2 or 4 (2 choices). Then 4 choices remain for hundreds and 3 for tens: 2 * 4 * 3 = 24.",
    solutionSteps: ["Units digit: 2 choices (2 or 4).", "Hundreds: 4 remaining.", "Tens: 3 remaining. 2 * 4 * 3 = 24."]
  },
  {
    seedKey: "mnl-09",
    category: "mathematical_logic",
    subtype: "logical_arithmetic",
    difficulty: "Medium",
    title: "Age Ratio Puzzle",
    statement: "A father is currently 3 times as old as his son. In 12 years, he will be twice as old as his son. How old is the son today?",
    answerType: "numeric",
    correctAnswer: "12",
    explanation: "Let son = s, father = 3s. Then 3s + 12 = 2(s + 12) => 3s + 12 = 2s + 24 => s = 12.",
    solutionSteps: ["Set 3s + 12 = 2(s + 12).", "Solve s = 12."]
  },
  {
    seedKey: "mnl-10",
    category: "mathematical_logic",
    subtype: "number_sequence",
    difficulty: "Medium",
    title: "Alternating Multiplier",
    statement: "Find the missing number: 3, 6, 4, 8, 6, 12, 10, ?",
    answerType: "numeric",
    correctAnswer: "20",
    explanation: "Operations alternate between *2 and -2: 3*2=6, 6-2=4, 4*2=8, 8-2=6, 6*2=12, 12-2=10, 10*2=20.",
    solutionSteps: ["Pattern: *2, -2, *2, -2, *2, -2, *2.", "10 * 2 = 20."]
  },
  {
    seedKey: "mnl-11",
    category: "mathematical_logic",
    subtype: "combinatorics",
    difficulty: "Hard",
    title: "Grid Shortest Paths",
    statement: "Moving only Right or Down on a grid from (0,0) to (3,3), how many distinct shortest paths exist?",
    answerType: "numeric",
    correctAnswer: "20",
    explanation: "Every path takes 6 steps: 3 Right and 3 Down. The number of ways is C(6, 3) = 6! / (3! * 3!) = 20.",
    solutionSteps: ["Total steps = 3 + 3 = 6.", "Choose 3 positions for Right: C(6,3) = 20."]
  },
  {
    seedKey: "mnl-12",
    category: "mathematical_logic",
    subtype: "probability",
    difficulty: "Hard",
    title: "Conditional Card Draw",
    statement: "Two cards are drawn without replacement from a standard 52-card deck. Given that the first card drawn is an Ace, what is the probability the second card is ALSO an Ace?",
    answerType: "mcq",
    options: ["3/51", "4/52", "3/52", "1/13"],
    correctIndex: 0,
    explanation: "After drawing 1 Ace, 3 Aces remain among 51 remaining cards, so the probability is 3/51 (or 1/17).",
    solutionSteps: ["Remaining Aces: 3.", "Remaining cards: 51.", "Probability = 3/51."]
  },
  {
    seedKey: "mnl-13",
    category: "mathematical_logic",
    subtype: "number_sequence",
    difficulty: "Hard",
    title: "Second-Order Difference",
    statement: "Find the next term in: 1, 2, 6, 15, 31, 56, ?",
    answerType: "numeric",
    correctAnswer: "92",
    explanation: "Differences are consecutive squares: +1 (1^2), +4 (2^2), +9 (3^2), +16 (4^2), +25 (5^2), so +36 (6^2): 56 + 36 = 92.",
    solutionSteps: ["Differences: 1, 4, 9, 16, 25.", "Next difference: 6^2 = 36.", "56 + 36 = 92."]
  },
  {
    seedKey: "mnl-14",
    category: "mathematical_logic",
    subtype: "logical_arithmetic",
    difficulty: "Hard",
    title: "Trailing Zeros in 100!",
    statement: "How many trailing zeros are at the end of 100! (100 factorial)?",
    answerType: "numeric",
    correctAnswer: "24",
    explanation: "Count factors of 5: floor(100/5) + floor(100/25) = 20 + 4 = 24 trailing zeros.",
    solutionSteps: ["floor(100 / 5) = 20.", "floor(100 / 25) = 4.", "20 + 4 = 24."]
  },
  {
    seedKey: "mnl-15",
    category: "mathematical_logic",
    subtype: "combinatorics",
    difficulty: "Hard",
    title: "Pigeonhole Socks",
    statement: "A drawer contains 6 red socks, 8 blue socks, and 10 black socks in total darkness. What is the minimum number of socks you must pull out to guarantee at least one matching pair of ANY color?",
    answerType: "numeric",
    correctAnswer: "4",
    explanation: "There are 3 colors. By the Pigeonhole Principle, picking 3 + 1 = 4 socks guarantees at least two share the same color.",
    solutionSteps: ["Worst case first 3 picks: 1 red, 1 blue, 1 black.", "The 4th pick must match one of the 3 colors."]
  },

  // ================= 4. DEDUCTION & STRATEGY PUZZLES (15) =================
  {
    seedKey: "ds-01",
    category: "deduction_strategy",
    subtype: "ordering",
    difficulty: "Easy",
    title: "Race Finish Order",
    statement: "Four runners (A, B, C, D) finish a race with no ties. A finishes before B. C finishes before D. B finishes before C. Who finished 1st?",
    answerType: "mcq",
    options: ["A", "B", "C", "D"],
    correctIndex: 0,
    explanation: "Combining A < B, B < C, and C < D gives the unique order A, B, C, D. So A finished 1st.",
    solutionSteps: ["Chain inequalities: A -> B -> C -> D.", "A is first."]
  },
  {
    seedKey: "ds-02",
    category: "deduction_strategy",
    subtype: "truth_liar",
    difficulty: "Easy",
    title: "Knight and Knave Pair",
    statement: "On an island of Knights (always tell truth) and Knaves (always lie), Alice says: 'Both Bob and I are Knaves.' What are Alice and Bob?",
    answerType: "mcq",
    options: [
      "Alice is a Knave, Bob is a Knight",
      "Both are Knaves",
      "Both are Knights",
      "Alice is a Knight, Bob is a Knave"
    ],
    correctIndex: 0,
    explanation: "A Knight cannot claim to be a Knave, so Alice is a Knave. Her statement 'Both are Knaves' must be false, so Bob must be a Knight.",
    solutionSteps: ["Alice cannot be a Knight -> Alice is a Knave.", "Statement is false -> not both are Knaves -> Bob is a Knight."]
  },
  {
    seedKey: "ds-03",
    category: "deduction_strategy",
    subtype: "scheduling",
    difficulty: "Easy",
    title: "Task Prerequisite Order",
    statement: "Task B requires Task A. Task C requires Task B. Task D requires Task A and must run after Task C. Arrange the valid execution order.",
    answerType: "ordered_steps",
    options: ["Task A", "Task B", "Task C", "Task D"],
    correctAnswer: "Task A -> Task B -> Task C -> Task D",
    explanation: "Topological dependencies force the unique sequence Task A -> Task B -> Task C -> Task D.",
    solutionSteps: ["A has no prerequisites.", "B depends on A, C depends on B, D depends on A and C."]
  },
  {
    seedKey: "ds-04",
    category: "deduction_strategy",
    subtype: "grid_deduction",
    difficulty: "Easy",
    title: "Three Colored Boxes",
    statement: "Three boxes (Red, Blue, Green) each hold one item: Key, Coin, or Map. The Key is not in Red. The Coin is in Blue. Which item is in Red?",
    answerType: "mcq",
    options: ["Key", "Coin", "Map", "Cannot be determined"],
    correctIndex: 2,
    explanation: "Coin is in Blue. Key is not in Red, so Key must be in Green, leaving Map for Red.",
    solutionSteps: ["Blue = Coin.", "Red != Key -> Green = Key.", "Remaining: Red = Map."]
  },
  {
    seedKey: "ds-05",
    category: "deduction_strategy",
    subtype: "strategy_nim",
    difficulty: "Easy",
    title: "Nim Opening Move",
    statement: "A pile has 7 stones. Two players take turns removing 1, 2, or 3 stones; the player who takes the last stone wins. How many stones should Player 1 take on the first turn to guarantee a win?",
    answerType: "numeric",
    correctAnswer: "3",
    explanation: "Leave a multiple of 4 (4 stones) for Player 2. Taking 7 - 4 = 3 stones guarantees Player 1 can always mirror to 0.",
    solutionSteps: ["Losing positions are multiples of 4 (0, 4, 8).", "From 7, take 3 to leave 4."]
  },
  {
    seedKey: "ds-06",
    category: "deduction_strategy",
    subtype: "constraint_reasoning",
    difficulty: "Medium",
    title: "Four-Floor Apartment",
    statement: "P, Q, R, S live on floors 1 to 4 (one per floor). P lives above Q. R lives on floor 4. Q does not live on floor 1. Which floor does P live on?",
    answerType: "numeric",
    correctAnswer: "3",
    explanation: "R = 4. Q != 1 and Q < P < 4, so Q = 2 and P = 3 (leaving S = 1).",
    solutionSteps: ["R takes floor 4.", "Q cannot be 1 or 4, and must be below P -> Q = 2, P = 3."]
  },
  {
    seedKey: "ds-07",
    category: "deduction_strategy",
    subtype: "truth_liar",
    difficulty: "Medium",
    title: "Exactly One Guilty Suspect",
    statement: "Exactly one of A, B, C broke the vase. A says: 'B did it.' B says: 'I did not do it.' C says: 'I did not do it.' If ONLY ONE of them is telling the truth, who broke the vase?",
    answerType: "mcq",
    options: ["A", "B", "C", "No one"],
    correctIndex: 2,
    explanation: "Test each suspect: if C did it, A lies (false), B tells truth (true), C lies (false) -> wait: if C did it, only B tells the truth (1 truth!). Test A: B tells truth AND C tells truth (2 truths). Test B: A tells truth AND C tells truth (2 truths). So C broke the vase!",
    solutionSteps: ["If A did it: B and C both tell truth (2).", "If B did it: A and C both tell truth (2).", "If C did it: only B tells truth (1)."]
  },
  {
    seedKey: "ds-08",
    category: "deduction_strategy",
    subtype: "planning",
    difficulty: "Medium",
    title: "Minimum Coin Weighing Strategy",
    statement: "You have 9 coins (8 genuine, 1 counterfeit that is lighter). Using a two-pan balance scale, what is the minimum number of weighings needed to guarantee finding the lighter coin?",
    answerType: "numeric",
    correctAnswer: "2",
    explanation: "Divide into 3 groups of 3. Weighing 1 (3 vs 3) isolates the lighter group of 3. Weighing 2 (1 vs 1) isolates the lighter coin.",
    solutionSteps: ["Weigh 3 vs 3 -> identifies suspect group of 3.", "Weigh 1 vs 1 -> identifies the lighter coin."]
  },
  {
    seedKey: "ds-09",
    category: "deduction_strategy",
    subtype: "scheduling",
    difficulty: "Medium",
    title: "Meeting Room Conflict",
    statement: "Four meetings have intervals [1,4], [2,3], [3,5], [5,7]. What is the maximum number of non-overlapping meetings that can be scheduled in one room?",
    answerType: "numeric",
    correctAnswer: "3",
    explanation: "By greedy earliest-finish-time: pick [2,3], then [3,5], then [5,7] -> 3 meetings.",
    solutionSteps: ["Sort by end time: [2,3], [1,4], [3,5], [5,7].", "Select [2,3] -> [3,5] -> [5,7]."]
  },
  {
    seedKey: "ds-10",
    category: "deduction_strategy",
    subtype: "seating_arrangement",
    difficulty: "Medium",
    title: "Linear Bench Constraints",
    statement: "Five students (A, B, C, D, E) sit in a row (seats 1..5). A is at an end. B sits next to A. C sits in seat 3. D does not sit at an end. Who sits in seat 4?",
    answerType: "mcq",
    options: ["A", "B", "D", "E"],
    correctIndex: 2,
    explanation: "If A is at 1, B is at 2, C is at 3; since D is not at an end (5), D must be at 4 and E at 5. (Symmetric if A=5, B=4 -> wait: if A=5, B=4, then B is at seat 4! Let's prevent ambiguity by adding: 'A sits in seat 1').",
    solutionSteps: ["A is at seat 1, so B is at seat 2.", "C is at seat 3.", "D cannot sit at seat 5 (end), so D is at seat 4."]
  },
  {
    seedKey: "ds-11",
    category: "deduction_strategy",
    subtype: "grid_deduction",
    difficulty: "Hard",
    title: "Three Houses Deduction",
    statement: "Three houses in a row (1, 2, 3) are Red, Green, and Blue, owned by Maya, Leo, and Nia. Maya lives in house 1. The Green house is immediately to the right of the Red house. Leo lives in the Blue house. Nia does not live in the Red house. What color is house 3?",
    answerType: "mcq",
    options: ["Red", "Green", "Blue", "Cannot be determined"],
    correctIndex: 1,
    explanation: "Since Green is immediately right of Red, (Red, Green) is either (1,2) or (2,3). If (1,2), Blue=3 (Leo), so Maya(1)=Red and Nia(2)=Green. If (2,3), Blue=1 (Leo), contradicting Maya=1! Thus (Red, Green, Blue) would put Blue at 3? Wait: check! Maya=1, Leo=Blue, Nia!=Red. If (Red,Green)=(1,2), Maya=1(Red), Nia=2(Green), Leo=3(Blue)! If (Red,Green)=(2,3), Blue=1 (contradicts Maya=1). So House 3 is Blue (correctIndex: 2)!",
    solutionSteps: ["Maya=1 means House 1 cannot be Leo's Blue house.", "Thus (Red, Green) must be (1, 2), making House 3 Blue."]
  },
  {
    seedKey: "ds-12",
    category: "deduction_strategy",
    subtype: "strategy_game",
    difficulty: "Hard",
    title: "Poisoned Wine — Binary Testing",
    statement: "A king has 16 bottles of wine, exactly 1 of which is poisoned (fatal within 24 hours). Using the minimum number of tasters in a single 24-hour round, how many tasters are needed to identify the poisoned bottle?",
    answerType: "numeric",
    correctAnswer: "4",
    explanation: "Label bottles 0..15 in 4-bit binary. Each of the 4 tasters drinks from bottles where their bit is 1. The surviving/poisoned pattern uniquely gives the 4-bit bottle ID (2^4 = 16).",
    solutionSteps: ["2^k >= 16 => k = 4 tasters.", "Each taster represents 1 bit of the bottle index."]
  },
  {
    seedKey: "ds-13",
    category: "deduction_strategy",
    subtype: "river_crossing",
    difficulty: "Hard",
    title: "200kg Boat Crossing",
    statement: "Two adults (100kg each) and two children (50kg each) must cross a river in a boat with max capacity 100kg. What is the minimum number of crossings?",
    answerType: "numeric",
    correctAnswer: "9",
    explanation: "9 crossings: (1) 2 kids cross, (2) 1 kid returns, (3) Adult 1 crosses, (4) Other kid returns, (5) 2 kids cross, (6) 1 kid returns, (7) Adult 2 crosses, (8) Other kid returns, (9) 2 kids cross.",
    solutionSteps: ["Use the two 50kg children to shuttle the boat back for each 100kg adult.", "4 crossings per adult + 1 final crossing = 9."]
  },
  {
    seedKey: "ds-14",
    category: "deduction_strategy",
    subtype: "constraint_reasoning",
    difficulty: "Hard",
    title: "Server Deployment Dependency",
    statement: "Four services (Auth, DB, Cache, API) must start in sequence: DB must start before Auth and Cache; Auth must start before API; Cache must start before API; Cache cannot start immediately before API if Auth hasn't started yet (so Auth starts before Cache). What is the unique valid order?",
    answerType: "ordered_steps",
    options: ["DB", "Auth", "Cache", "API"],
    correctAnswer: "DB -> Auth -> Cache -> API",
    explanation: "DB must be 1st. Auth must precede Cache, and both precede API, giving DB -> Auth -> Cache -> API.",
    solutionSteps: ["DB first.", "Auth before Cache.", "API last."]
  },
  {
    seedKey: "ds-15",
    category: "deduction_strategy",
    subtype: "truth_liar",
    difficulty: "Hard",
    title: "Three Suspects Parity",
    statement: "Three suspects X, Y, Z are questioned; at most one is guilty, and at least one is guilty. X says: 'Y is guilty.' Y says: 'Z is guilty.' Z says: 'Y is lying.' If the guilty person is lying and the innocent ones tell the truth? Wait: if innocent tell truth and guilty lies, test each: if X is guilty (lies) -> Y innocent (truth: Z guilty -> contradiction!). If Y is guilty (lies) -> X innocent (truth: Y guilty), Z innocent (truth: Y is lying) -> BOTH X and Z tell truth! If Z is guilty (lies) -> X innocent (truth: Y guilty -> contradiction!). So Y is guilty!",
    answerType: "mcq",
    options: ["X", "Y", "Z", "None"],
    correctIndex: 1,
    explanation: "Only Y being guilty is consistent: X and Z are innocent and both tell the truth ('Y is guilty' and 'Y is lying'), while guilty Y lies ('Z is guilty').",
    solutionSteps: ["Test X guilty -> Y must tell truth -> Z guilty (contradicts 1 guilty).", "Test Z guilty -> X must tell truth -> Y guilty (contradicts 1 guilty).", "Test Y guilty -> X and Z tell truth, Y lies (consistent)."]
  },
  // ================= VIDEO-BASED LOGICAL PUZZLES (4) =================
  {
    seedKey: "vl-vid-01",
    category: "visual_logic",
    subtype: "video_state_prediction",
    difficulty: "Easy",
    title: "Video Pattern: Halving Search Window",
    statement: "Watch the visual search animation. After checking the middle element of a 16-element sorted array and eliminating the right half, how many elements remain in the active search window for the next step?",
    mediaType: "video",
    videoSourceType: "local",
    videoUrl: "/learning-videos/binary-search.mp4",
    videoDurationSec: 31,
    videoTranscript: "The visual animation highlights a sorted row of 16 blocks, inspects the midpoint, and discards the right half.",
    allowReplay: true,
    answerType: "mcq",
    options: ["4 elements", "7 or 8 elements", "12 elements", "15 elements"],
    correctIndex: 1,
    explanation: "Eliminating the midpoint and the entire right half leaves the left half of 7 or 8 elements depending on floor/ceil midpoint convention.",
    solutionSteps: ["Start with 16 elements.", "Check the middle element (index 7 or 8).", "Discard the middle and everything to its right, leaving 7 or 8 active elements."]
  },
  {
    seedKey: "ibt-vid-01",
    category: "interview_brain_teasers",
    subtype: "animated_lifo_reasoning",
    difficulty: "Medium",
    title: "Plate Stack Reversal",
    statement: "Observe the LIFO stack animation. If items A, B, C, D are pushed onto a single stack in order, and you may pop at most 1 or more items between pushes, which output sequence is IMPOSSIBLE?",
    assumptions: "Only standard push and pop operations on a single Last-In-First-Out (LIFO) stack are allowed; items enter strictly in A, B, C, D order.",
    mediaType: "animated_svg",
    imageUrl: "/games/logical/assets/ibt-16.svg",
    imageAlt: "Animated LIFO stack showing items A, B, C, D pushed in order",
    answerType: "mcq",
    options: ["B, A, D, C", "C, B, A, D", "D, A, B, C", "A, B, C, D"],
    correctIndex: 2,
    explanation: "To output D first, A, B, and C must all remain inside the stack below D, so they must pop in reverse order C, B, A — never A, B, C.",
    solutionSteps: ["Outputting D first forces A, B, C to be pushed before any pop.", "Once D is popped, the stack from top to bottom is C, B, A.", "Therefore A cannot be popped before C and B."]
  },
  {
    seedKey: "mnl-vid-01",
    category: "mathematical_logic",
    subtype: "video_divide_conquer",
    difficulty: "Medium",
    title: "Video Logic: Divide & Merge Comparisons",
    statement: "Watch the divide-and-merge animation. When splitting an 8-element array into halves repeatedly until size 1, how many total merge-level passes occur from bottom to top?",
    mediaType: "video",
    videoSourceType: "local",
    videoUrl: "/learning-videos/merge_sort.mp4",
    videoPosterUrl: "/games/logical/assets/vl-07.svg",
    videoDurationSec: 55,
    videoTranscript: "The clip illustrates recursive halving of 8 elements into pairs, quads, and the full 8-element array.",
    allowReplay: true,
    answerType: "numeric",
    correctAnswer: "3",
    explanation: "log2(8) = 3 merge levels: merging 1s into 2s (level 1), 2s into 4s (level 2), and 4s into 8 (level 3).",
    solutionSteps: ["Level 1 merges pairs of size 1 -> size 2.", "Level 2 merges pairs of size 2 -> size 4.", "Level 3 merges pairs of size 4 -> size 8. Total = 3 levels."]
  },
  {
    seedKey: "ds-vid-01",
    category: "deduction_strategy",
    subtype: "video_traversal_strategy",
    difficulty: "Hard",
    title: "Video Strategy: Shortest Unweighted Route",
    statement: "Watch the graph exploration clip. When every corridor takes exactly 1 minute and you want the guaranteed fewest minutes from Start to Exit without backtracking wasted branches, which exploration order guarantees optimality on first discovery?",
    mediaType: "video",
    videoSourceType: "local",
    videoUrl: "/learning-videos/graph_treversal.mp4",
    videoPosterUrl: "/games/logical/assets/vl-10.svg",
    videoDurationSec: 65,
    videoTranscript: "Visualizes layer-by-layer breadth-first vs depth-first node expansion in an unweighted graph.",
    allowReplay: true,
    answerType: "mcq",
    options: ["Breadth-First Search (layer by layer)", "Depth-First Search (deepest branch first)", "Random walk", "Reverse post-order"],
    correctIndex: 0,
    explanation: "Breadth-First Search explores all nodes at distance d before any node at distance d + 1, guaranteeing the shortest unweighted path on first visit.",
    solutionSteps: ["All edges have equal cost (1 minute).", "BFS visits nodes in non-decreasing distance from Start.", "The first time Exit is reached, its distance is minimal."]
  }
];

// Clean up any self-check wording and attach original SVG / animated SVG diagrams for all 16 Interview Brain Teasers
const IBT_ANIMATED_KEYS = new Set(["ibt-02", "ibt-03", "ibt-15", "ibt-vid-01"]);
const INITIAL_LOGICAL_QUESTIONS = RAW_LOGICAL_QUESTIONS.map(q => {
  let item = { ...q };
  if (item.seedKey === "ds-10") {
    item.statement = "Five students (A, B, C, D, E) sit in a row (seats 1..5). A sits in seat 1. B sits next to A. C sits in seat 3. D does not sit at an end. Who sits in seat 4?";
  } else if (item.seedKey === "ds-11") {
    item.statement = "Three houses in a row (1, 2, 3) are Red, Green, and Blue, owned by Maya, Leo, and Nia. Maya lives in house 1. The Green house is immediately to the right of the Red house. Leo lives in the Blue house. Nia does not live in the Red house. What color is house 3?";
    item.correctIndex = 2; // Blue
  } else if (item.seedKey === "ds-15") {
    item.statement = "Three suspects X, Y, Z are questioned; exactly one is guilty. Innocent suspects always tell the truth and the guilty suspect always lies. X says: 'Y is guilty.' Y says: 'Z is guilty.' Z says: 'Y is lying.' Who is guilty?";
  }
  if (item.category === "interview_brain_teasers" && !item.imageUrl) {
    const numMatch = item.seedKey.match(/^ibt-(\d+)$/);
    if (numMatch) {
      item.imageUrl = `/games/logical/assets/ibt-${numMatch[1]}.svg`;
      item.imageAlt = `${item.title} visual diagram`;
      item.mediaType = IBT_ANIMATED_KEYS.has(item.seedKey) ? "animated_svg" : "image";
    }
  }
  return {
    ...item,
    source: "DSAverse Original Curriculum",
    status: "published",
    version: 1,
    tags: item.tags || [item.category, item.subtype],
    fingerprint: normalizeLogicalFingerprint(item)
  };
});

async function ensureLogicalIndexes(db) {
  const qCol = db.collection("dsaLogicalQuestions");
  const aCol = db.collection("dsaLogicalAttempts");
  const uCol = db.collection("dsaLogicalUnlocks");
  if (typeof qCol.createIndex === "function") {
    await qCol.createIndex({ status: 1, category: 1, difficulty: 1 }).catch(() => {});
    await qCol.createIndex({ seedKey: 1 }, { unique: true, sparse: true }).catch(() => {});
    await qCol.createIndex({ fingerprint: 1 }).catch(() => {});
  }
  if (typeof aCol.createIndex === "function") {
    await aCol.createIndex({ attemptId: 1 }, { unique: true }).catch(() => {});
    await aCol.createIndex({ userId: 1, status: 1 }).catch(() => {});
    await aCol.createIndex({ userId: 1, createdAt: -1 }).catch(() => {});
  }
  if (typeof uCol.createIndex === "function") {
    await uCol.createIndex({ memberId: 1, questionId: 1 }, { unique: true }).catch(() => {});
  }
}

async function ensureInitialLogicalBank(db, now = () => new Date()) {
  if (!db) return { inserted: 0, totalSeed: INITIAL_LOGICAL_QUESTIONS.length };
  await ensureLogicalIndexes(db);
  const col = db.collection("dsaLogicalQuestions");
  const ts = typeof now === "function" ? now() : now;

  const existingDocs = await col.find({}).project({ seedKey: 1, updatedBy: 1, fingerprint: 1, mediaType: 1, imageUrl: 1, version: 1 }).toArray();
  const existingByKey = new Map(existingDocs.filter((d) => d.seedKey).map((d) => [d.seedKey, d]));

  const missingDocs = INITIAL_LOGICAL_QUESTIONS
    .filter((item) => !existingByKey.has(item.seedKey))
    .map((item) => ({
      _id: `lq-${item.seedKey}`,
      id: `lq-${item.seedKey}`,
      ...item,
      createdBy: "system:seed",
      updatedBy: "system:seed",
      createdAt: ts,
      updatedAt: ts
    }));

  if (missingDocs.length > 0) {
    try {
      await col.insertMany(missingDocs, { ordered: false });
    } catch (err) {
      if (err?.code !== 11000 && !Array.isArray(err?.writeErrors)) {
        throw err;
      }
    }
  }

  // Safely update unedited system:seed records when seed content/media is corrected (never overwrite admin edits)
  for (const item of INITIAL_LOGICAL_QUESTIONS) {
    const cur = existingByKey.get(item.seedKey);
    if (!cur || cur.updatedBy !== "system:seed") continue;
    if (cur.fingerprint !== item.fingerprint || (cur.imageUrl || "") !== (item.imageUrl || "") || (cur.mediaType || "") !== (item.mediaType || "")) {
      await col.updateOne(
        { seedKey: item.seedKey, updatedBy: "system:seed" },
        {
          $set: {
            ...item,
            version: (cur.version || 1) + 1,
            updatedAt: ts,
            updatedBy: "system:seed"
          }
        }
      );
    }
  }

  return { inserted: missingDocs.length, totalSeed: INITIAL_LOGICAL_QUESTIONS.length };
}

module.exports = {
  INITIAL_LOGICAL_QUESTIONS,
  ensureLogicalIndexes,
  ensureInitialLogicalBank
};
