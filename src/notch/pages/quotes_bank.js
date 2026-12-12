// Curated feel-good quotes, lighthearted jokes, and structured natural combinations
// yielding 2,500+ crisp single-line refreshes indexed deterministically per hour.

const CURATED_MOTIVATION = [
  "Small progress today quietly builds the life you are proud of tomorrow.",
  "Your future self is already cheering for the effort you are putting in right now.",
  "Clarity comes from action, not from waiting until every detail feels perfect.",
  "One focused hour beats five distracted ones—you have got this.",
  "Protect your peace like it pays rent; the best work grows from a calm mind.",
  "You do not need to finish the whole mountain today—just take the next good step.",
  "Discipline is just choosing what you want most over what feels easiest right now.",
  "Good things rarely rush; steady momentum always wins the long game.",
  "Breathe out the noise. Only the next task in front of you matters right now.",
  "Great habits start tiny—even two minutes of honest effort counts.",
  "If today feels heavy, shrink the goal until it feels doable, then crush it.",
  "Curiosity turns hard problems into interesting puzzles.",
  "Celebrate finishing small things; momentum loves applause.",
  "Your energy is precious—spend it on building, not worrying.",
  "Slow down enough to enjoy how far you have already climbed.",
  "Every expert started with an empty screen and one brave attempt.",
  "Kindness to yourself keeps your engine running longer than pressure ever will.",
  "What feels slightly uncomfortable today will feel effortless next month.",
  "Water, sunlight, posture check—take care of the human behind the keyboard.",
  "Consistency is a superpower disguised as an ordinary Tuesday.",
  "Mistakes are just tuition paid toward mastery—keep shipping.",
  "Do one thing cleanly right now and let that win carry the hour.",
  "Trust the process: roots grow invisibly long before leaves appear.",
  "You survived 100% of your toughest days—your track record is undefeated.",
  "Make it exist first; you can always make it shine next.",
  "Calm focus looks slow from the outside and feels unstoppable inside.",
  "Rest is not quitting; it is reloading so tomorrow hits harder.",
  "Start before you feel ready—confidence arrives while moving.",
  "Tiny upgrades daily compound into unrecognizable excellence.",
  "Keep promises to yourself, especially the quiet five-minute ones.",
  "Notice what is going right today; gratitude sharpens creativity.",
  "Less scrolling, more creating—your ideas deserve daylight.",
  "A clear desk and a hydrated brain solve half of life's bugs.",
  "Be patient with your pace—direction beats speed every time.",
  "Leave today slightly cleaner, calmer, or kinder than you found it.",
  "Your best work happens when you stop comparing chapter 2 to chapter 20.",
  "Let go of yesterday's tabs; open a fresh window for this hour.",
  "Momentum does not care how you felt five minutes ago—start fresh now.",
  "Done is genuinely better than abandoned in a perfectionist draft.",
  "Stay gentle with people and stubborn with your curiosity.",
  "Every solved bug makes your intuition sharper for the next ten.",
  "You are allowed to grow quietly without announcing every step.",
  "Focus on what is in your hands; let the rest wait outside.",
  "Right now is a brand new starting line if you choose it.",
  "Good energy is contagious—bring a little lightness to your screen.",
  "Keep building; the version of you six months from now says thank you.",
  "Even ten percent progress moves the needle out of zero.",
  "Deep breaths reset the nervous system faster than another coffee.",
];

const CURATED_JOKES = [
  "Why do programmers prefer dark mode? Because light attracts bugs.",
  "My code worked on the first try—now I'm deeply suspicious of reality.",
  "I told my computer I needed a break; now it won't stop sending me KitKat ads.",
  "There are only 10 types of people: those who understand binary and those who don't.",
  "Debugging: being the detective in a crime movie where you are also the culprit.",
  "Why did the developer go broke? Because they used up all their cache.",
  "A SQL query walks into a bar, sees two tables, and asks: 'Can I join you?'",
  "Coffee is just bean soup that turns 'I can't' into 'I deployed to production.'",
  "Why was the JavaScript developer sad? They didn't know how to 'null' their feelings.",
  "Keyboard shortcuts are just tiny magic spells for lazy geniuses.",
  "99 little bugs in the code; patch one down, compile it around, 127 bugs in the code.",
  "I tried to catch fog yesterday—I mist.",
  "Why do owls never go out in the rain? Because it's too wet to woo.",
  "My bed and I have a special relationship; the alarm clock is just the third wheel.",
  "Parallel lines have so much in common—it's a shame they'll never meet.",
  "What do you call a sleeping dinosaur? A dino-snore.",
  "I asked my calendar if it had any free time—it said its days are numbered.",
  "Why did the tomato blush? Because it saw the salad dressing.",
  "Why do Java developers wear glasses? Because they don't C#.",
  "A clean desk is a sign of a cluttered hard drive.",
  "I'm on a seafood diet: I see food and I debug while eating it.",
  "What do you call a fake noodle? An impasta.",
  "Why don't skeletons fight each other? They don't have the guts.",
  "My motivation left the chat, but snacks just rejoined.",
  "Why did the Wi-Fi router go to therapy? Too many dropped connections.",
  "I used to hate facial hair, then it grew on me.",
  "What does a cloud wear under its raincoat? Thunderwear.",
  "Time flies like an arrow; fruit flies like a banana.",
  "Never trust atoms—they literally make up everything.",
  "I put my root beer in a square glass—now it's just beer.",
  "Why did the scarecrow win an award? Because he was outstanding in his field.",
  "If at first you don't succeed, call it version 1.0.",
  "To understand recursion, you must first understand recursion.",
  "Hardware: the part of a computer you can kick when software misbehaves.",
  "Why was 6 afraid of 7? Because 7 8 9— classic arithmetic drama.",
  "My attention span is like a browser with 47 tabs open and music coming from none of them.",
  "Ctrl+Z is proof that humans deserve undo buttons in real life too.",
  "Did you hear about the claustrophobic astronaut? He just needed a little space.",
  "What do you call a bear with no teeth? A gummy bear.",
  "Sleepy devs don't dream of sheep—they dream of green checkmarks.",
];

// Combinatorial feel-good sentence builder (16 x 14 x 12 = 2,688 natural lines)
const INTROS = [
  "Quick reminder:",
  "Note for this hour:",
  "Gentle nudge:",
  "Daily fuel:",
  "Pause and notice:",
  "Pocket wisdom:",
  "Good vibe check:",
  "Tiny truth:",
  "For your next step:",
  "Bright thought:",
  "Calm cue:",
  "Focus spark:",
  "Reminder from your mascot:",
  "Fresh perspective:",
  "Mindset boost:",
  "Quiet win:",
];

const CORES = [
  "one honest twenty-minute sprint can flip your whole day around",
  "consistency beats perfection every single day of the week",
  "drinking water and relaxing your shoulders unlocks better thinking",
  "finishing one small task creates real, contagious momentum",
  "you do not have to feel ready to start making clean progress",
  "every problem feels smaller once you write down the next tiny step",
  "taking pride in craft turns routine work into something memorable",
  "a calm five-minute reset saves an hour of spinning your wheels",
  "showing up gently still counts as showing up strong",
  "protecting deep focus lets your best ideas catch up with you",
  "small, steady improvements stack faster than sudden sprints",
  "making something useful—even tiny—always feels better than waiting",
  "letting go of perfectionism clears the runway for real creativity",
  "your curiosity is still your best compass right now",
];

const OUTROS = [
  "keep moving forward.",
  "you are closer than you think.",
  "one click at a time.",
  "let it feel easy today.",
  "make this hour count.",
  "smile and keep shipping.",
  "trust your steady pace.",
  "breathe and begin.",
  "bright energy suits you.",
  "your future self approves.",
  "steady wins the whole week.",
  "stay proud of the craft.",
];

// Wholesome micro-jokes builder (12 x 12 x 4 = 576 additional lighthearted lines)
const JOKE_TARGETS = [
  "My to-do list",
  "My coffee mug",
  "My favorite bug",
  "Monday morning",
  "My browser tabs",
  "Auto-save",
  "The deadline",
  "My sleep schedule",
  "Clean CSS",
  "Keyboard shortcuts",
  "Production server",
  "My desk snack",
];

const JOKE_MID = [
  "just whispered",
  "officially announced",
  "quietly decided",
  "proudly reminded me",
  "tried to convince me",
  "promised this morning",
  "sent a calendar invite saying",
  "filed a bug report claiming",
  "woke up and texted",
  "celebrated early because",
  "took a deep breath after",
  "earned a gold star for",
];

const JOKE_END = [
  "it is powered 100% by hope and dark mode.",
  "today requires zero panic and at least two snacks.",
  "a five-minute stretch fixes 80% of dramatic bugs.",
  "clicking refresh twice solves everything faster.",
];

export const TOTAL_COMBINATIONS =
  CURATED_MOTIVATION.length +
  CURATED_JOKES.length +
  INTROS.length * CORES.length * OUTROS.length +
  JOKE_TARGETS.length * JOKE_MID.length * JOKE_END.length;

function hashIndex(seed, mod) {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return mod > 0 ? x % mod : 0;
}

export function getHourlyQuote(hourBucket, offset = 0, mode = "mix") {
  const seed = hourBucket * 131 + offset * 37;
  const comboMotivTotal = INTROS.length * CORES.length * OUTROS.length;
  const comboJokeTotal = JOKE_TARGETS.length * JOKE_MID.length * JOKE_END.length;

  const pickMotivate = () => {
    const poolTotal = CURATED_MOTIVATION.length + comboMotivTotal;
    const idx = hashIndex(seed, poolTotal);
    if (idx < CURATED_MOTIVATION.length) {
      return { text: CURATED_MOTIVATION[idx], kind: "motivate" };
    }
    const c = idx - CURATED_MOTIVATION.length;
    const i = c % INTROS.length;
    const j = Math.floor(c / INTROS.length) % CORES.length;
    const k = Math.floor(c / (INTROS.length * CORES.length)) % OUTROS.length;
    return {
      text: `${INTROS[i]} ${CORES[j]} — ${OUTROS[k]}`,
      kind: "motivate",
    };
  };

  const pickJoke = () => {
    const poolTotal = CURATED_JOKES.length + comboJokeTotal;
    const idx = hashIndex(seed + 7919, poolTotal);
    if (idx < CURATED_JOKES.length) {
      return { text: CURATED_JOKES[idx], kind: "joke" };
    }
    const c = idx - CURATED_JOKES.length;
    const i = c % JOKE_TARGETS.length;
    const j = Math.floor(c / JOKE_TARGETS.length) % JOKE_MID.length;
    const k =
      Math.floor(c / (JOKE_TARGETS.length * JOKE_MID.length)) % JOKE_END.length;
    return {
      text: `${JOKE_TARGETS[i]} ${JOKE_MID[j]} ${JOKE_END[k]}`,
      kind: "joke",
    };
  };

  if (mode === "motivate") return pickMotivate();
  if (mode === "jokes") return pickJoke();
  return (hourBucket + offset) % 3 === 1 ? pickJoke() : pickMotivate();
}
