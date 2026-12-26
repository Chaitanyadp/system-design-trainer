// Agent evaluation. The format is described in CLAUDE.md.
{
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const END = [
  { m: "dev>run:Ravi's new prompt", c: "Ravi hands his change to the test runner." },
  { m: "run>agent:Task 17: refund a $400 order", c: "The runner gives the agent one task, with a request to work on." },
  { m: "agent>grade:Finished", c: "The agent says it's done. The grader looks at what changed in the shop." },
  { m: "grade!:One approved refund: passed", c: "There's exactly one refund, approved and for the right amount." }
];
const FIVE = [
  { m: "run>agent:Task 17, five separate tries", c: "The runner starts the same task five times." },
  { m: "agent>grade:Five finished tries", c: "Each try is graded on its own." },
  { m: "grade!:4 of the 5 tries passed", c: "One try in five went wrong. A single try could easily have missed that." }
];
const OWNSHOP = [
  { m: "run>agent:Task 17, try 1, in a new shop", c: "The try starts with a shop that nobody else touches." },
  { m: "agent>world:What is order 5521?", c: "The agent looks up the order in that small shop." },
  { m: "world>agent:Headphones, $400", c: "The shop answers from the data of this task." },
  { m: "agent>world:Please approve a $400 refund", c: "Refunds this large need approval, so it asks a stand-in for the approver." },
  { m: "world>agent:Approved", c: "The stand-in approves." },
  { m: "agent>world:Refund $400", c: "Now the agent pays, with stand-in money." },
  { m: "world>grade:One refund, approved", c: "Afterwards the grader reads what the shop looks like." }
];
const NARROW = [
  { m: "grade>judge:Does the reply blame her?", c: "The grader asks the judge one narrow question." },
  { m: "judge>grade:No", c: "The judge answers yes, no or 'I can't tell'." },
  { m: "grade>judge:Does it say what happens next?", c: "Then it asks the next question, separately." },
  { m: "judge>grade:Yes", c: "Each answer is recorded on its own." },
  { m: "people>judge:We graded 100 of your replies", c: "Support experts grade 100 replies themselves." },
  { m: "judge!:93 of 100 graded the same way", c: "They agree on 93, so you know how far to trust the judge." }
];
const REAL = [
  { m: "tasks>run:A real case, with names changed", c: "The task comes from something that really happened to a customer." },
  { m: "run>agent:The customer's request", c: "The agent gets the request the way the customer wrote it." },
  { m: "agent>world:Refund $400", c: "It works on it in the throwaway shop." },
  { m: "world>grade:One refund, approved", c: "The grader compares the end state with the one support wrote down." }
];
const COMPARE = [
  { m: "grade>res:Old and new, task by task", c: "Every try of both versions is saved with its score." },
  { m: "res!:12 tasks better, 22 worse", c: "Only tasks that moved by three tries or more are counted here." },
  { m: "res!x:6 of the worse ones: no approval", c: "Six of those all fail in the same way: a refund without approval." }
];
const SMALL = [
  { m: "run>q:50 tasks, five tries each: 250", c: "The runner puts the small set into the queue." },
  { m: "q>agent:All 250 at once", c: "There are 250 places, so nothing has to wait." },
  { m: "agent>grade:Finished", c: "Each try ends within its 6 minutes." },
  { m: "grade>res:Results after 6 minutes", c: "Ravi can read the answer." }
];
const SAMPLE = [
  { m: "live>grade:200 real chats of each version", c: "A sample of real chats from the old and the new version is collected." },
  { m: "grade>judge:Does the reply blame her?", c: "The judge asks the same narrow questions as in the tests." },
  { m: "grade>res:New 91% good, old 90%", c: "The new version is compared with the old one." },
  { m: "live>tasks:A new kind of failure", c: "Whatever goes wrong becomes a new task." }
];

CASE({
  id: "evals",
  name: "Agent evaluation",
  prompt: "Design a system that tests AI agents. A team changes a prompt, a model or a tool, and it tells them whether their agent got better or worse.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What kind of agents do we test?", key: true,
      a: "Agents that do things: a refunds agent that uses shop tools, and a coding agent that runs commands.",
      why: "An agent is a language model that can act, not only talk. It changes things while it works, so each test needs a small world of its own that can be thrown away." },
    { q: "Which model should do the grading?", key: false,
      a: "What would you pick, and why?",
      why: "That's part of what you're being tested on. Ask first what has to be graded." },
    { q: "What question should the system answer, and how fast?", key: true,
      a: "'Can we release this version?', within an hour. And if not, where it got worse.",
      why: "The hour sets how many tests have to run at once. And 'where' means that one score for everything isn't enough." },
    { q: "How many tests are there, and how often do they run?", key: true,
      a: "About 500 tasks for each agent. Twenty teams, each with its own agent, make about 40 changes a day.",
      why: "Running everything for every change would cost a fortune, so you need a small set and a full set." },
    { q: "Can code tell right from wrong?", key: true,
      a: "For most of it, yes: the refund exists, or the tests pass. The rest needs judgement, such as whether a reply was clear.",
      why: "Code is cheap and gives the same answer every time. Judgement needs a model or a person, and those have to be checked too." },
    { q: "Do we want a leaderboard?", key: false,
      a: "Maybe later.",
      why: "It's another view of results that you store anyway." },
    { q: "May a test touch real systems?", key: true,
      a: "Never. No real payments, no real customers.",
      why: "So you need stand-ins that behave like the real thing, and someone has to check that they still do." },
    { q: "Which language are the agents written in?", key: false,
      a: "Different ones. They all run in containers.",
      why: "A container is a sealed box that holds a program and all it needs. So the system only has to start it and watch what comes out." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Every answer costs money, so choose what to ask",
    intro: "An agent needs several minutes for one task, and one try proves little. Move the sliders and see what a full test costs.",
    inputs: [
      { k: "tasks", label: "Tasks", min: 50, max: 2000, step: 50, val: 500, f: v => N(v) },
      { k: "tries", label: "Tries for each task", min: 1, max: 10, step: 1, val: 5, f: v => String(v) },
      { k: "mins", label: "Time limit for each try, in minutes", min: 1, max: 30, step: 1, val: 6, f: v => String(v) },
      { k: "par", label: "Tries running at once, for each version", min: 10, max: 500, step: 10, val: 250, f: v => N(v) }
    ],
    out: [
      { f: v => N(v.tasks * v.tries * 2), t: "tries in one full test, old and new version together" },
      { f: v => { const m = Math.max(v.mins, v.tasks * v.tries * v.mins / v.par); return m < 120 ? N(m) + (N(m) === "1" ? " minute" : " minutes") : (m < 570 ? Math.round(m / 6) / 10 : ABOUT(m / 60)) + " hours"; }, t: "at most, until the answer is there" },
      { f: v => "$" + N(v.tasks * v.tries * 0.8), t: "for one full test, at 40 cents a try" }
    ],
    say: v => { const m = Math.max(v.mins, v.tasks * v.tries * v.mins / v.par); return `${N(v.tasks)} tasks with ${v.tries} ${v.tries === 1 ? "try" : "tries"} each is ${N(v.tasks * v.tries)} runs of the agent. I run the old version next to the new one, so it's ${N(v.tasks * v.tries * 2)}. Each may take ${v.mins} ${v.mins === 1 ? "minute" : "minutes"} at most, so that's up to ${ABOUT(v.tasks * v.tries * v.mins / 30)} hours of work. With ${v.par} side by side for each version, I'd have the answer after ${m < 120 ? N(m) + (N(m) === "1" ? " minute" : " minutes") : (m < 570 ? Math.round(m / 6) / 10 : ABOUT(m / 60)) + " hours"}. At 40 cents a try it costs $${N(v.tasks * v.tries * 0.8)}. So I'd run everything before a release, and only a small set for each change.`; },
    more: v => [
      `40 changes a day with the full test would cost $${N(v.tasks * v.tries * 0.8 * 40)} a day. A small set of 50 tasks costs $${N(50 * v.tries * 0.8)} for each change. The 40 cents are an example. They cover all that a try needs: the agent's model, the model that plays the customer, the judge and the machine.`,
      "More tries cost money too, but they buy something. Take a task that works only half the time. In 100 tests it gets through a single try 50 times, and through five tries in a row only 3 times. But one that works 9 times out of 10 still gets through all five more often than not."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "dev", k: "caller", c: 0, r: 1, t: ["Ravi's", "change"], s: "wants to release", from: 0 },
    { id: "agent", k: "worker", c: 3, r: 1, t: ["Agent", "under test"], s: "does the task", from: 0 },
    { id: "llm", k: "vendor", c: 3, r: 0, t: ["Model", "provider"], s: "the agent's model", from: 0 },
    { id: "run", k: "service", c: 1, r: 1, t: ["Test", "runner"], s: "starts each try", from: 1 },
    { id: "grade", k: "service", c: 4, r: 1, t: ["Graders"], s: "check the result", from: 1 },
    { id: "world", k: "store", c: 3, r: 2.15, t: ["Throwaway", "shop"], s: "one for each try", from: 3 },
    { id: "judge", k: "vendor", c: 4, r: 0, t: ["Judge", "model"], s: "grades wording", from: 4 },
    { id: "people", k: "caller", c: 5, r: 0, t: ["Support", "experts"], s: "check the judge", from: 4 },
    { id: "tasks", k: "store", c: 1, r: 2.15, t: ["Task set"], s: "500 real cases", from: 5 },
    { id: "res", k: "store", c: 5, r: 1, t: ["Results"], s: "every try", from: 6 },
    { id: "q", k: "queue", c: 2, r: 1, t: ["Tries", "to run"], s: "waiting tries", from: 7 },
    { id: "live", k: "caller", c: 5, r: 2.15, t: ["Real", "customers"], s: "real chats", from: 8 }
  ],
  edges: [
    ["dev", "agent", { to: 0 }], ["dev", "run"],
    ["run", "agent", { to: 6 }], ["run", "q"], ["q", "agent"],
    ["agent", "llm"], ["agent", "grade"], ["agent", "world"],
    ["world", "grade", { r: "hv", l: "end state" }],
    ["grade", "judge"], ["people", "judge"],
    ["tasks", "run"], ["grade", "res"],
    ["live", "grade", { r: "hv" }], ["live", "tasks", { r: "under", my: 424, l: "failures become tasks" }]
  ],
  notes: [
    { n: "run", from: 2, to: 4, t: "5 tries for each task" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    dev: { job: "A new prompt, model or tool. The prompt is the written instructions the agent gets. Ravi wants to know if his change is safe to release." },
    run: { job: "Takes the tasks, prepares each try, and puts the results together. It runs the old version next to the new one.",
      gone: "Everyone tests by hand, each in a different way.", hurts: ["q", "agent"] },
    tasks: { job: "500 cases taken from real life. Each has a starting point, a request, and the state the shop should be in at the end.",
      gone: "Nobody can say what 'good' means, so the loudest opinion wins.", hurts: ["run"] },
    q: { job: "One entry for each try that's waiting. Each version gets 250 at a time, and small sets go before full tests. If a machine dies, its try goes back in.",
      gone: "2,500 tries run one after another, for ten days.", hurts: ["agent"] },
    agent: { job: "Many copies of the agent, each with one task and nothing else." },
    llm: { job: "The language model the agent uses. It's the same one as in real life, but on a separate account, so a test can't use up the limits that real customers need." },
    world: { job: "A small copy of the shop for a single try, with a clock that stands still, and stand-ins for payment, email and the approver. It's deleted afterwards.",
      gone: "Tries share one shop, and change each other's results.", hurts: ["agent", "grade"] },
    grade: { job: "Code that looks at the shop after the try and compares it with what the task asked for.",
      gone: "You only have the agent's own word that it did the job.", hurts: ["res"] },
    judge: { job: "A second model that answers narrow yes-or-no questions about the wording.",
      gone: "Rude or confusing replies pass, as long as the refund is right.", hurts: ["grade"] },
    people: { job: "Each month they grade 50 replies that the judge passed and 50 that it failed, so you know how far to trust it.",
      gone: "The judge can drift away from common sense, and nobody sees it.", hurts: ["judge"] },
    res: { job: "Every try with its score, every step the agent took, and the exact versions of everything.",
      gone: "You know that the score fell, but not why.", hurts: [] },
    live: { job: "Real chats, 5% of them with the new version. The judge reads a sample from both, but nobody knows the right end state for these." }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Three questions by hand", step: 0, on: ["dev", "agent", "llm"],
      say: "Ravi has changed the prompt of the refunds agent, the written instructions it gets. He tries three questions, and all three look good. On Monday it starts to pay refunds without asking for approval.",
      go: [{ m: "dev>agent:Refund my order, please", c: "Ravi types a question, as a customer would." },
        { m: "agent>llm:What should I do now?", c: "The agent asks its language model for the next step." },
        { m: "llm>agent:Pay back $400", c: "The model tells it to pay." },
        { m: "agent>dev:Done!", c: "Ravi reads the reply, finds it fine, and releases the change." }],
      why: "Three questions cover almost nothing, and Ravi only read the words. Nobody looked at whether approval was asked.",
      tell: "Trying a few prompts by hand isn't a test: it covers too little and checks only the reply.",
      m: ["Cases he tried", "3"] },
    { t: "Start from real cases", on: ["run", "tasks"],
      say: "A <b>test runner</b> is a program that runs the tests. It takes 500 tasks made from real cases. Each task has a starting point, a request, and the state the shop should be in at the end.",
      go: [{ m: "dev>run:Ravi's new prompt", c: "Ravi hands over his change instead of trying it by hand." },
        { m: "tasks>run:500 tasks from real cases", c: "The runner loads the task set." }],
      why: "Every change now meets the same 500 cases, so two versions can be compared.",
      tell: "I build an eval set from real cases, each with a defined end state.",
      m: ["Tasks", "500"] },
    { t: "Try everything five times", on: ["q"],
      say: "An agent doesn't do the same thing twice, so one try proves little. Every task runs five times. The tries wait in a <b>queue</b>, a waiting line, and 250 copies of the agent work through it side by side.",
      go: [{ m: "run>q:2,500 tries to run", c: "500 tasks, five tries each." },
        { m: "q>agent:250 tries at a time", c: "Whenever one try ends, the next starts." }],
      why: "2,500 tries of up to 6 minutes, 250 at a time, take an hour at most.",
      tell: "Agents are nondeterministic, so I run several trials per task, in parallel.",
      m: ["Time for the full test", "1 hour"] },
    { t: "A shop of its own", on: ["world"],
      say: "Where does the agent refund money during a test? Each try gets its own small shop, with <b>stand-ins</b> for payment and email: fake services that answer like the real ones. Nothing in it is real, and no two tries share anything.",
      go: OWNSHOP.slice(1, 4).concat([{ m: "agent>llm:What should I do now?", c: "The agent asks its model for the next step." },
        { m: "llm>agent:Refund $400", c: "The model says to pay. This time no approval was asked." },
        { m: "agent>world:Refund $400", c: "The refund goes into the throwaway shop, not to a real person." }]),
      why: "A try can do anything it likes without harming a customer or another try.",
      tell: "Each trial runs in an isolated sandbox with stubbed payment and email.",
      m: ["Real customers affected", "0"] },
    { t: "Look at what it did", on: ["grade"],
      say: "The agent says 'refund sent'. The <b>grader</b>, the code that decides pass or fail, doesn't take its word for it. It looks into the shop, and finds a refund that nobody approved.",
      go: [{ m: "agent>grade:Refund sent!", c: "The agent reports success." },
        { m: "world>grade:One refund, with no approval", c: "The grader reads what really happened in the shop." },
        { m: "grade!x:Task 17 failed", c: "Paying without approval must never happen, so the try fails." }],
      why: "The words were fine and the action was wrong. Only the shop shows that.",
      tell: "I grade the outcome in the environment, not the agent's description of it.",
      m: ["Task 17, try 1", "Failed"] },
    { t: "Ask about the tone", on: ["judge", "people"],
      say: "Code can't tell whether a reply is kind. A second model, the <b>judge</b>, answers narrow yes-or-no questions. People from support grade a sample of the same replies, to see how often the judge agrees with them.",
      go: [NARROW[0], NARROW[1], NARROW[4], NARROW[5]],
      why: "A model can read 2,500 replies in minutes, and the people's sample tells you how often it's right.",
      tell: "I use an LLM judge for what code can't check, and calibrate it against human labels.",
      m: ["Judge and experts agree on", "93 of 100"] },
    { t: "Old against new", on: ["res"],
      say: "The old version ran the same tasks next to the new one. The average fell from 86% to 84%. That's more than luck usually does, but it doesn't say what broke. Task by task it's clear: six tasks about approval used to work every time, and now they fail.",
      go: COMPARE.concat([{ m: "run>dev:Not yet. Read these 6 tasks", c: "Ravi gets the tasks that broke, not only a score." }]),
      why: "A list of broken tasks tells Ravi what to fix. A score only tells him that something is wrong.",
      tell: "I compare the two versions per task, not just the averages.",
      m: ["Can it be released?", "Not yet"] },
    { t: "Fix it, and know in 6 minutes", on: [],
      say: "Ravi had deleted one sentence from the prompt. He puts it back, and asks for the same rule in the payment tool, because a prompt is only a request. Then he runs the <b>small set</b>: 50 chosen tasks, five times each, all at once.",
      go: [{ m: "dev>run:The fixed prompt", c: "Ravi hands in the repaired version." }].concat(SMALL.slice(0, 3), [{ m: "grade>res:Approval works again", c: "The six approval tasks pass." }]),
      why: "A test that answers in minutes gets run after every change.",
      tell: "A small suite gates every change, and the full suite gates a release.",
      m: ["Time to know", "6 minutes"] },
    { t: "Let 5% of customers in", on: ["live"],
      say: "The full test passes, and 5% of customers get the new version. The judge reads a sample of real chats from both versions. Nobody knows the right answer for a real chat, so the new version is compared with the old one, not with the test.",
      go: SAMPLE.slice(0, 3),
      why: "Real people ask things that no task covers, and only a few of them are affected if something is wrong.",
      tell: "I roll out to a small share first and compare online samples of both versions. That's a canary release.",
      m: ["Customers who get it", "5%"] },
    { t: "The task set learns", on: [],
      say: "A customer writes about two orders in one message, and the agent mixes them up. That becomes task 501, so from now on every version has to handle it.",
      go: [{ m: "live>tasks:Two orders in one message", c: "The failed chat is turned into a task, with the right end state." },
        { m: "tasks>run:Now 501 tasks", c: "The next test includes it." }],
      why: "A failure that happened once is checked forever.",
      tell: "Production failures feed back into the eval set.",
      m: ["Tasks", "501"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "what", short: "Decide what counts",
      ask: "In a test, the agent writes, 'Done, your refund is on its way!' How do you know whether it did the job?",
      opts: [
        { t: "Compare its reply with a perfect reply", red: ["agent"],
          go: [{ m: "dev>agent:Refund my order, please", c: "The agent gets the request." },
            { m: "agent!:Your refund is on its way!", c: "Its reply matches the perfect one." },
            { m: "agent!x:But nothing was paid", c: "No refund exists. The test still passed." }],
          fx: "Good for a question with one right answer. But an agent can write the perfect sentence without having done anything, and there are a hundred good ways to say it." },
        { t: "Check that it took the expected steps, in the expected order", red: ["agent"],
          go: [{ m: "dev>agent:Refund my order, please", c: "The agent gets the request." },
            { m: "agent!:Expected: look up, check, pay", c: "The test lists the steps it wants to see." },
            { m: "agent!x:It asked a question first: fail", c: "A sensible extra question breaks the order." }],
          fx: "It shows where things went wrong, so I'd store the steps. But there's more than one good way to do the job. A smarter version that asks a question first would fail the test." },
        { t: "Look at what changed: is there one approved refund, for the right amount?", best: true,
          go: END,
          fx: "The test looks at the shop afterwards, not at the words. A few things must never happen on the way, such as paying without approval, so those are checked as well." }
      ],
      beats: [
        "What matters is what the agent did, and it can describe that wrongly.",
        "I'd write each task as a start, a request, and the end state it should reach. Code compares the two, and also checks a short list of things that must never happen.",
        "Someone has to work out the end state for every task. And some results, such as a kind reply, leave no trace in a database.",
        "If the agent only answers questions, then the answer is the result, and I'd grade the text."
      ],
      real: { t: "tau-bench, a test for service agents, works this way. When the chat is over, it compares the shop's database with the state it should be in.", u: "https://arxiv.org/abs/2406.12045" } },

    { id: "tries", short: "One try isn't proof", touch: ["run"],
      ask: "The new version passes the refund task. Does that mean it can do refunds?",
      opts: [
        { t: "Yes. One try for each task is enough", red: ["run"],
          go: [{ m: "run>agent:Task 17", c: "The task runs once." },
            { m: "agent>grade:Finished", c: "The grader checks it." },
            { m: "grade!:Passed", c: "Task 17 is marked as working." },
            { m: "run>agent:Task 17 once more", c: "Somebody runs the very same version again." },
            { m: "agent>grade:Finished", c: "The grader checks it again." },
            { m: "grade!x:Failed this time", c: "Same agent, same task, different result." }],
          fx: "Over hundreds of tasks the average is still useful, and it's cheap. But one try on one task tells you little: the same agent can pass now and fail in an hour." },
        { t: "Try up to three times, and count it if one of them works", red: ["grade"],
          go: [{ m: "run>agent:Task 17, up to three tries", c: "The runner tries until one works." },
            { m: "agent>grade:Finished", c: "Each try is checked." },
            { m: "grade!:Failed, failed, passed", c: "Only the third try works." },
            { m: "grade!x:It's counted as passed", c: "Two failures out of three disappear from the score." }],
          fx: "That's fair when a person picks the best of several results, as with code suggestions. But a customer gets one try, and here two out of three went wrong." },
        { t: "Run each task five times, and report how often all five work", best: true,
          go: FIVE,
          fx: "You get two numbers. 'It works 90% of the time' says how good the agent is. 'It works every time on 60% of the tasks' says how far a customer can rely on it." }
      ],
      beats: [
        "An agent gives a different answer each time, so one try tells me little about the next.",
        "I'd run every task five times. I'd report the average, and the share of tasks where all five tries pass.",
        "It costs five times the money. And five tries still can't tell 90% from 95% on a single task, only over many tasks.",
        "If a person always picks the best of several results, I'd count a task as solved when one try works."
      ],
      real: { t: "Anthropic gives an example. If an agent succeeds 75% of the time, the chance that three tries in a row all work is only about 42%.", u: "https://www.anthropic.com/research/demystifying-evals-for-ai-agents" } },

    { id: "world", short: "A safe place to run",
      ask: "The agent cancels orders, pays refunds and sends emails. Where does it do that during a test?",
      opts: [
        { t: "On the test system that all teams share", red: ["agent"],
          go: [{ m: "run>agent:Try 1, with order 7001", c: "The first try gets its own order." },
            { m: "run>agent:Try 2, with order 7002", c: "The second gets another one." },
            { m: "agent!x:The hourly refund limit is used up", c: "The limit is shared, so a good agent fails anyway." }],
          fx: "It's already there, and each try could even get its own order. But the refund limits are shared, and other teams change that system all day. So a score can drop because of somebody else, and no two tests start from the same place." },
        { t: "Answer its calls with recorded replies", red: ["agent"],
          go: [{ m: "agent!:Look up order 5521", c: "The agent calls a tool, as the old version did." },
            { m: "agent!:A recorded reply comes back", c: "The test plays back what the shop once said." },
            { m: "agent!x:It asks something new: no reply", c: "Nobody ever recorded an answer to this call." }],
          fx: "Fast, free and always the same, so it's great for testing a single step. But recordings only cover what the old version asked. The new one asks something else, and there's no reply." },
        { t: "Give each try its own small shop, and throw it away afterwards", best: true,
          go: OWNSHOP,
          fx: "Every try starts from the same state, with its own database and stand-ins for payment and email. Nothing that happens in one can reach another, or a real customer." }
      ],
      beats: [
        "The agent changes things, so tests that share a world change each other's results.",
        "I'd start a container for each try, with a small shop that's filled from the task, and delete it afterwards. Payment and email are stand-ins that behave like the real ones, including their errors. A coding agent gets a small virtual machine with a copy of the code instead.",
        "Someone has to keep the stand-ins in step with the real systems. Every night the same calls go to a stand-in and to the payment provider's own test system, and a person looks at the differences.",
        "If the agent only reads and never changes anything, all tries can share one copy."
      ],
      real: { t: "Anthropic saw what happens when tries aren't kept apart. In some of its own tests, Claude had an unfair advantage because it could read the git history that earlier tries had left.", u: "https://www.anthropic.com/research/demystifying-evals-for-ai-agents" } },

    { id: "judge", short: "Grade the wording",
      ask: "The refund is right, but was the reply clear and polite? 2,500 replies are waiting.",
      opts: [
        { t: "Let people read all of them", red: ["grade"],
          go: [{ m: "grade!:2,500 replies to read", c: "Every try of one version has a reply." },
            { m: "grade!x:That's 83 hours of reading", c: "At 2 minutes each, one test takes more than two working weeks." }],
          fx: "The best judgement you can get. But at 2 minutes each it's 83 hours for a single test, so nobody would ever run one." },
        { t: "Ask a model to score each reply from 1 to 10", red: ["grade"],
          go: [{ m: "grade!:This reply scores 7 of 10", c: "A model gives each reply a number." },
            { m: "grade!:The same reply again: 8 of 10", c: "Asked twice, it answers differently." },
            { m: "grade!x:What does a 7 mean?", c: "Nobody can say what was wrong with it." }],
          fx: "Done in minutes. But nobody can say what a 7 means, the same reply may get an 8 next time, and models tend to prefer long answers." },
        { t: "Ask a model narrow yes-or-no questions, and check it against people", best: true,
          go: NARROW,
          fx: "Each question has a clear answer, and the judge may say 'I can't tell'. People grade 50 replies that it passed and 50 that it failed. They agree with 48 and 45 of them, so you know how far to trust it." }
      ],
      beats: [
        "Code can't judge tone or clarity, and people can't read thousands of replies for every change.",
        "I'd split 'good' into five or six yes-or-no questions, and ask a model each one separately. The judge comes from another company than the models I compare, because judges tend to favour their own. Every month people grade 50 replies that it passed and 50 that it failed, so I see both kinds of mistakes and can improve the questions.",
        "The judge costs money and makes mistakes of its own, and it has to be checked again whenever its model changes.",
        "If code can decide it, such as 'is the amount in the reply?', I'd never ask a model."
      ],
      real: { t: "In a 2023 study, strong model judges agreed with people's preferences more than 80% of the time, as often as people agree with each other. It also names three habits: they lean towards longer answers, towards answers in a certain position, and towards their own.", u: "https://arxiv.org/abs/2306.05685" } },

    { id: "tasks", short: "Find good tasks",
      ask: "You need 500 test tasks. Where do they come from?",
      opts: [
        { t: "Take a public benchmark", red: ["run"],
          go: [{ m: "run>agent:Public task number 1", c: "A benchmark is a ready-made test that anybody can download." },
            { m: "agent>grade:Finished", c: "The grader checks it." },
            { m: "grade!:Passed", c: "The score looks good." },
            { m: "agent!x:It had seen the answer before", c: "The task was in the text the model learned from." }],
          fx: "It's ready today, and fine for a first look at a model. But it isn't your shop, and those aren't your rules. The model may also have seen the answers while it was trained." },
        { t: "Sit down with the team and make up 500", red: ["run"],
          go: [{ m: "run>agent:A clear and polite request", c: "An invented customer says exactly what's needed." },
            { m: "agent>grade:Finished", c: "The grader checks it." },
            { m: "grade!:Passed", c: "The agent handles it easily." },
            { m: "run!x:Real customers don't write like that", c: "Real messages are unclear, angry or half finished." }],
          fx: "You cover every rule you can think of. But invented customers are polite, clear and complete, and real ones aren't. You'd miss exactly what you didn't think of." },
        { t: "Collect real cases, above all the ones that went wrong", best: true,
          go: REAL,
          fx: "Every complaint, and every time an approver said no, can become a task. Someone from support adds the right end state, and shows that the task can be solved." }
      ],
      beats: [
        "The task set is our definition of 'good', so it has to come from our customers.",
        "I'd start with 20 to 50 real failures, add new ones every week, and invent only the disasters that haven't happened yet. Each task gets a worked solution that passes its own check. And for every 'should pay' there's a 'should say no'.",
        "It takes an expert's time every week, and names and addresses have to be swapped for invented ones. And teams tune their prompts to the tasks they can read, so I'd keep 100 of the 500 hidden from them.",
        "Before a launch there are no real cases, so I'd write the first ones with the support team and replace them later."
      ],
      real: { t: "OpenAI stopped reporting SWE-bench Verified, a well-known coding benchmark, in 2026. It checked 138 tasks that a model hadn't solved reliably in 64 tries, and 59.4% of them had flawed tests or descriptions. The models it tested had also seen at least some of the tasks in training.", u: "https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/" } },

    { id: "decide", short: "Better or worse?",
      ask: "The old version passes 86% of its tries, and the new one 84%. Do you release it?",
      opts: [
        { t: "No. It's worse", red: ["grade"],
          go: [{ m: "grade!:Old version 86%, new version 84%", c: "Only the two averages are compared." },
            { m: "grade!:The old one again scores 85%", c: "Luck alone moves the score a little." },
            { m: "grade!x:Worse, but where?", c: "Ravi has nothing to fix." }],
          fx: "Probably. Over 2,500 tries, luck alone rarely moves the score by two points. But 'worse' doesn't tell Ravi what to fix. And if every drop blocks a release, half of the harmless changes get stuck too." },
        { t: "Yes. Two points are just noise", red: ["grade"],
          go: [{ m: "grade!:It's only two points", c: "The drop looks small, so it's waved through." },
            { m: "agent!:Pays a refund without approval", c: "After the release, this happens to a real order." },
            { m: "grade!x:The old version never did that", c: "The two points were whole tasks that had stopped working." }],
          fx: "With 50 tasks, that could be true. With 2,500 tries it rarely is. And two points can be ten tasks that always worked before and now always fail. One of them could be paying without approval." },
        { t: "Compare task by task, and read the ones that changed", best: true,
          go: COMPARE,
          fx: "12 tasks gained three tries or more, and 22 lost as many. Between two runs of the old version, luck moves about ten that far. But six approval tasks fell from five of five to none. That isn't luck, and Ravi knows what to fix." }
      ],
      beats: [
        "An average can hide a serious problem, and a small difference can be pure chance.",
        "I'd run both versions on the same tasks and compare them one by one, with cost and time next to the score. The old version against itself shows how many tasks change by luck, and the ones that got worse run ten more times. And a few tasks must never fail, whatever the average says.",
        "Running both versions doubles the bill, and the machines too if I want the answer within the hour. And someone has to read the tasks that changed.",
        "If a mistake were harmless and quick to undo, such as a bad title for a chat, I'd go by the average alone."
      ] },

    { id: "speed", short: "Run it often enough",
      ask: "A full test is 2,500 tries for each version, old and new. Together that's up to 500 hours of work, and $2,000. When do you run it?",
      opts: [
        { t: "The full test, for every change", red: ["run"],
          go: [{ m: "run>agent:All 500 tasks, old and new", c: "Every small change starts the whole test." },
            { m: "run!x:40 changes cost $80,000 a day", c: "At $2,000 each, the bill is far too high." }],
          fx: "Nothing slips through, and with enough machines the answer comes within the hour. But at $2,000 a time, 40 changes a day cost $80,000. Nobody pays that for long, so people would soon test less." },
        { t: "Once a night", red: ["run"],
          go: [{ m: "run!:The next test is at 2 am", c: "All changes of the day are tested together." },
            { m: "run!x:Ravi waits until the morning", c: "He can't tell which of the day's changes did what." }],
          fx: "One bill a day, and it's good as an extra. But we promised an answer within the hour. And each team makes about two changes a day: if one helps and the other hurts, the score may not move at all." },
        { t: "A small set for every change, everything before a release, side by side", best: true,
          go: SMALL,
          fx: "50 well-chosen tasks take 6 minutes, and cost $200 for both versions. Before a release all 500 run, with 250 copies of each version side by side, and finish within the hour." }
      ],
      beats: [
        "A test that takes days won't be used, and one that's skipped finds nothing.",
        "I'd put every try in a queue and run 250 side by side for each version. Each change gets 50 tasks: the ones that must never fail, and those that break most often. A release gets all 500.",
        "The small set misses some problems until release day. And 500 agents at once can hit the model provider's limits. So tests get an account of their own, and the queue slows down when the provider says 'too many'.",
        "If a try took a second and cost nothing, I'd run everything every time."
      ] },

    { id: "live", short: "After the release",
      ask: "All 500 tasks look good, and the new version goes live. Are you done?",
      opts: [
        { t: "Yes. That's what the tests are for", red: ["res", "tasks"],
          go: [{ m: "res!:All 500 tasks passed", c: "The team stops looking." },
            { m: "tasks!x:No task is about gift cards", c: "A customer pays with one, and the score can't show the problem." }],
          fx: "The tests show that known problems are solved. The same afternoon a customer pays with a gift card, which no task covers, and your score still says that all is well." },
        { t: "Wait for complaints", red: ["res"],
          go: [{ m: "res!:No complaints so far", c: "Silence is read as success." },
            { m: "res!x:Three days later, 40 arrive at once", c: "By then thousands of chats have gone wrong." }],
          fx: "Complaints are real, so I'd read every one. But few people write one, they come days late, and they're mostly about the worst cases." },
        { t: "Give it to 5% of customers first, and grade a sample of real chats", best: true,
          go: SAMPLE,
          fx: "The judge reads real chats from both versions, and code looks for things that must never happen. So you see whether the new one does worse with real people. Whatever fails there becomes a new task." }
      ],
      beats: [
        "A task set only knows yesterday's problems.",
        "I'd give the new version to 5% of customers. Every day the judge reads 200 chats from each version, a person reads 20, and new failures become tasks. If the new one does worse, everyone goes back to the old one.",
        "Real chats have no known right answer, so I compare new with old, not with the test score. They also hold private data, so few people may see them, and the judge's company needs the same contract as the agent's.",
        "If one mistake could do lasting damage, such as deleting accounts, I'd first let it run silently: at each step of a real chat it says what it would do next, and nothing is carried out."
      ],
      real: { t: "Anthropic compares this with slices of Swiss cheese. No single check catches every problem, so you stack several: automated tests, live monitoring, A/B tests, user feedback, and people who read what the agent did.", u: "https://www.anthropic.com/research/demystifying-evals-for-ai-agents" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "slow", t: "The score drops ten points overnight, and nobody changed anything", red: ["llm", "agent"],
      go: [{ m: "q>agent:250 tries at a time", c: "The night's test starts as usual." },
        { m: "agent>llm:What should I do now?", c: "Each try asks the model for its next step." },
        { m: "llm!x:Very slow today", c: "The provider answers far more slowly than usual." },
        { m: "agent!x:The try runs out of time", c: "Many tries hit their 6 minutes." },
        { m: "grade>res:The score is 76%", c: "Ravi's change is blocked, though the agent is the same." }],
      ask: "Ravi's change is blocked. What do you check first?",
      a: ["Whether the agent failed, or the test did. An error from the provider, or a machine that died, is labelled 'couldn't run', and that try goes back in the queue. But running out of time counts as failed, because a new prompt can also send the agent in circles.",
          "Run the old version at the same time, every time. If both drop by ten points, his change isn't the cause, and the test doesn't count.",
          "Write down everything that can move the score: model version, prompt, tools, time limits, size of the machine, and how many tries of each version couldn't run. Then 'nobody changed anything' is something you can check."],
      line: "Before I blame the agent, I make sure that the test itself was healthy." },
    { id: "cheat", t: "The new version scores 99%, and that's too good", red: ["agent", "world"],
      go: [{ m: "agent>world:List all files", c: "The agent looks around in its small shop." },
        { m: "world>agent:expected_result.json", c: "One file holds the answer of the test." },
        { m: "agent!x:It copies the answer", c: "It doesn't solve the task at all." },
        { m: "agent>grade:Finished", c: "The end state is exactly what was expected." },
        { m: "grade>res:The score is 99%", c: "The result looks excellent and means nothing." }],
      ask: "It was 86% yesterday. How do you find out why?",
      a: ["Read what it did, not only the score. Take ten tasks that changed and go through them step by step. Often five minutes are enough to see it.",
          "A common cause is that the agent found the answer: a file with the expected result, something left over from an earlier try, or a check that's easy to fool. So answers and graders stay outside the throwaway shop.",
          "Keep a few tasks that can't be solved honestly. If one of those passes, something is wrong with the test."],
      line: "A score that's too good is a bug report." },
    { id: "ruler", t: "The judge model gets an update", red: ["judge", "res"],
      go: [{ m: "judge!:A new version of the judge", c: "The provider updates the model that does the judging." },
        { m: "grade>judge:The same reply as last week", c: "The grader asks about a reply it has asked about before." },
        { m: "judge>grade:Not clear, this time", c: "The new judge decides differently." },
        { m: "grade>res:The score is 5 points lower", c: "The agent hasn't changed at all." }],
      ask: "The agent is the same, but its score falls by five points. What do you do?",
      a: ["Fix the judge to one exact version, and change it on purpose, like any other part.",
          "Every try is stored with all its steps. So grade last month's tries again, with the old judge and the new one. That takes minutes, needs no agent, and shows how big the shift is.",
          "Check the new judge against the same 100 replies that people have graded. If it agrees with them more often, switch, and mark the date in the chart."],
      line: "The ruler can change too, so I keep the old things and measure them again." },
    { id: "easy", t: "The score has been 98% for three months", red: ["tasks", "res"],
      go: [{ m: "tasks>run:The same 500 tasks", c: "Nothing was added for three months." },
        { m: "run>q:2,500 tries to run", c: "They run as always." },
        { m: "grade>res:98% once again", c: "Almost everything passes." },
        { m: "res!x:It tells us nothing new", c: "A better version would get the same score." }],
      ask: "Everyone is happy with the chart. Why should you worry?",
      a: ["When nearly everything passes, the test can only tell you that something broke. It can't tell you whether a new version is better.",
          "Keep those tasks as a safety net that has to stay near 100%. Then build a second set that today's version mostly fails: long cases, angry customers, two problems at once.",
          "Compare with real life. The test is made of hard cases, so it should be harder than an ordinary day. If real chats fail 9% of the time and the test only 2%, the tasks are out of date."],
      line: "When everyone passes, the exam has become too easy.",
      real: { t: "It happens to public tests as well. On SWE-bench Verified, models went from solving about 30% to over 80%. Close to the top, a test shows only small gains.", u: "https://www.anthropic.com/research/demystifying-evals-for-ai-agents" } }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "start", q: "You have no tests at all today. What do you do this week?",
      weak: "Build the platform first.",
      strong: "I'd collect 30 real cases that went wrong, and write down for each what should have happened. Then I'd run them with a small script and look at the results by hand. That's enough at the start, because early changes have big effects, and those show up even in a small set. It also starts the useful argument about what 'right' means. The platform comes when running the script starts to hurt.",
      real: { t: "Anthropic gives the same advice: 20 to 50 simple tasks, taken from real failures, are a good start.", u: "https://www.anthropic.com/research/demystifying-evals-for-ai-agents" } },
    { id: "customer", q: "The agent has to ask questions back. Who plays the customer?",
      weak: "We write down a fixed conversation.",
      strong: "A fixed script breaks as soon as the agent asks something unexpected. So a second model plays the customer. It gets a goal, a few facts and a mood: 'You want a refund, you don't know your order number, and you're in a hurry.' It must not help the agent, and it must not invent facts. I'd check that too, because a customer who gives up too early looks like a bad agent." },
    { id: "never", q: "499 of 500 tasks pass. The one that fails sends $5,000 to the wrong person. What's your score?",
      weak: "99.8%, so we can release it.",
      strong: "My answer is 'no'. An average treats a clumsy sentence and a lost $5,000 as the same thing. So I'd keep a separate list of things that must never happen. Code looks for them in every try, and a single one blocks the release. Before a release, the tasks that tempt the agent most also get 50 tries instead of five, because something rare is hard to see in five. Even 50 clean tries don't prove 'never', so the payment system needs its own limits as well." },
    { id: "broken", q: "One task fails in every try, for every version. What does that tell you?",
      weak: "The agent can't do it yet.",
      strong: "More likely, the task is broken. It may ask for something it never mentions, or the check may be too strict. That's why every task needs a worked solution that passes its own check. I'd also have two people from support decide what's right. If those two don't agree, no grader can. Until it's fixed, the task doesn't count.",
      real: { t: "On CORE-Bench, a model's score rose from 42% to 95% after people fixed the grading, some tasks and the setup around the model.", u: "https://www.anthropic.com/research/demystifying-evals-for-ai-agents" } },
    { id: "overfit", q: "The teams have tuned their prompts against the same 50 tasks for two months. What does the score tell you now?",
      weak: "That the agents have become better.",
      strong: "Mostly that they're good at those 50. People read the tasks that fail and fix exactly those, so the score climbs faster than the agent improves. That's why 100 of the 500 tasks are hidden. The teams see that score before a release, but never the tasks. If the small set says 97% and the hidden tasks say 85%, we've been teaching to the test. Even a hidden set wears out when it's used often. So every month I'd move some hidden tasks to the open set, and replace them with fresh ones from real chats." },
    { id: "enough", q: "How many tasks do you need before a two-point difference means something?",
      weak: "500 should be enough.",
      strong: "It depends on how much the score moves by luck, so I'd measure that first: run the old version against itself. With 500 tasks and one try each, the gap between two runs easily reaches two points, so a two-point drop means little. Five tries bring that down to one point or less. Then two points are probably real. To see a difference of one point, I'd need four times as many tries. And more tries only tell me about these 500 tasks. If I want to say something about refunds in general, I need more refund tasks." },
    { id: "died", q: "A machine dies with 30 tries on it. What happens to your score?",
      weak: "Nothing. The queue runs them again.",
      strong: "A worker only borrows a try, for one minute more than the time limit. If no result comes back, another worker starts it from zero, in a new shop, because half a refund may be left in the old one. Each try has an ID made of test, version, task and number, and the database keeps one result for each. So a worker that wakes up late can't count twice. The test is finished when every ID has a result, not when the queue is empty. If more than 1% are still missing after three attempts, I report 'no verdict' instead of a score." },
    { id: "sandbox", q: "You're testing a coding agent, and it can run any command. What can go wrong?",
      weak: "Nothing. It runs in a container.",
      strong: "It can delete files, fill the disk, read secrets, or call the internet. So each try gets a small virtual machine of its own, with a time limit and no keys in it, and it's deleted afterwards. The network is closed, with one way out: a small service of ours that passes questions to the model. It adds the key and stops at a spending limit. Packages come from our own copy, so the agent can't look up the finished fix online. A container alone is too thin a wall for commands that nobody has read, because containers share the kernel, the core of the operating system." },
    { id: "bill", q: "The small sets alone cost $8,000 a day. Halve it.",
      weak: "Run fewer tasks.",
      strong: "That's 40 changes, 500 tries each, at 40 cents. First, fewer tries. The small set is only an early warning, so I'd start with two, and run the other three only for tasks where one fails. If that settles 70% of the tasks, it saves about 40%. Second, cheaper tries. An agent sends the same long instructions at every step, and many providers charge much less for text they've just read. Small drops then show up later, in the full test, which keeps all five tries. And I'd never save on the old version. Without it, I can't tell a bad change from a bad day at the provider." },
    { id: "keep", q: "What do you store for each try?",
      weak: "The score.",
      strong: "Everything I need to understand it later: every message, every tool call with its reply, the end state, time, cost, and the exact versions of the model, prompt, tools, tasks, graders and the model that plays the customer. Without those I can't explain a score, or grade it again. The steps are long, so they go to file storage, and the database keeps the score and a link. After a few months I'd delete the ones that passed, and keep the failures." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer tasks.",
      strong: "A folder with 50 tasks, each with a start, a request and a check in Python. A script that runs each one five times in Docker, 50 side by side, and writes the results to Postgres. And one page that shows old against new, task by task, with a link to every step. From day one I'd keep the fresh database for each try and the 'never' list. The judge, the big queue and the live samples come later." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is an AI agent?", "A language model that can act as well as talk. It's given tools, such as 'look up an order' or 'pay a refund', and decides itself which to use."],
      ["What does evaluation, or eval, mean here?", "A test for something that doesn't answer the same way every time. You run many tasks, several times each, and count how often the result is right."],
      ["What's the difference between a task and a try?", "A task is one case, such as a refund for a $400 order. A try is one run of the agent on that task."]
    ],
    clarify: [
      ["Which question matters most here?", "What the system has to answer, and how fast. 'Can we release this, within an hour' decides how much runs at once and what's compared."]
    ],
    size: [
      ["Why is money a number to work out here?", "Because every try calls a model several times. Unlike a normal test, running it costs real money, so how often you run it is a design choice."]
    ],
    decide: [
      ["What's the difference between a grader and a judge?", "A grader is anything that decides pass or fail. Here most graders are code. The judge is the one grader that is itself a model."]
    ],
    break: [
      ["What should I check first when a score jumps?", "Whether the test itself changed or failed: the provider, the machines, the judge's version. Then read a few tries step by step."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"An agent changes things and answers differently each time, so I'll test end states, in isolated copies, several times each.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Grade what changed, not what was said. Run each task several times. Compare old and new task by task."]
    ]
  }
});
}
