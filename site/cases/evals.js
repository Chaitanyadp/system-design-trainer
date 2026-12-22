// Agent evaluation. The format is described in CLAUDE.md.
CASE({
  id: "evals",
  name: "Agent evaluation",
  prompt: "Design a system that tests AI agents. A team changes a prompt, a model or a tool, and it tells them whether their agent got better or worse.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What kind of agents do we test?", key: true,
      a: "Agents that do things: a refunds agent that uses shop tools, and a coding agent that runs commands.",
      why: "They change things while they work. So each test needs a small world of its own that can be thrown away." },
    { q: "Which model should do the grading?", key: false,
      a: "What would you pick, and why?",
      why: "That's part of what you're being tested on. Ask first what has to be graded." },
    { q: "What question should the system answer, and how fast?", key: true,
      a: "'Can we release this version?', within an hour. And if not, where it got worse.",
      why: "The hour sets how much has to run at once. And 'where' means that one score isn't enough." },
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
      why: "So you need stand-ins that behave like the real thing, and someone has to keep them honest." },
    { q: "Which language are the agents written in?", key: false,
      a: "Different ones. They all run in containers.",
      why: "Then the system only has to start a container and watch what comes out." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Every answer costs money, so choose what to ask",
    intro: "An agent needs several minutes for one task, and one try proves little. Move the controls and see what a full test costs.",
    inputs: [
      { k: "tasks", label: "Tasks", min: 50, max: 2000, step: 50, val: 500, f: v => N(v) },
      { k: "tries", label: "Tries for each task", min: 1, max: 10, step: 1, val: 5, f: v => String(v) },
      { k: "mins", label: "Time limit for each try, in minutes", min: 1, max: 30, step: 1, val: 6, f: v => String(v) },
      { k: "par", label: "Tries running at once, for each version", min: 10, max: 500, step: 10, val: 250, f: v => N(v) }
    ],
    out: [
      { f: v => N(v.tasks * v.tries * 2), t: "tries in one full test, old and new version together" },
      { f: v => { const m = Math.max(v.mins, v.tasks * v.tries * v.mins / v.par); return m < 120 ? N(m) + (N(m) === "1" ? " minute" : " minutes") : (m < 570 ? Math.round(m / 6) / 10 : ABOUT(m / 60)) + " hours"; }, t: "until the answer is there" },
      { f: v => "$" + N(v.tasks * v.tries * 0.8), t: "for one full test, at 40 cents a try" }
    ],
    say: v => { const m = Math.max(v.mins, v.tasks * v.tries * v.mins / v.par); return `${N(v.tasks)} tasks with ${v.tries} ${v.tries === 1 ? "try" : "tries"} each is ${N(v.tasks * v.tries)} runs of the agent. I run the old version next to the new one, so it's ${N(v.tasks * v.tries * 2)}. Each may take ${v.mins} ${v.mins === 1 ? "minute" : "minutes"} at most, so that's up to ${ABOUT(v.tasks * v.tries * v.mins / 30)} hours of work. With ${v.par} side by side for each version, I'd have the answer after ${m < 120 ? N(m) + (N(m) === "1" ? " minute" : " minutes") : (m < 570 ? Math.round(m / 6) / 10 : ABOUT(m / 60)) + " hours"}. At 40 cents a try it costs $${N(v.tasks * v.tries * 0.8)}. So I'd run everything before a release, and only a small set for each change.`; },
    more: v => [
      `40 changes a day with the full test would cost $${N(v.tasks * v.tries * 0.8 * 40)} a day. A small set of 50 tasks costs $${N(50 * v.tries * 0.8)} for each change. The 40 cents are an example. They cover all that a try needs: the agent's model, the model that plays the customer, the judge and the machine.`,
      "More tries cost money too, but they buy something. A task that works only half the time gets through one try in 50 of 100 tests, and through five tries in 3 of 100. But one that works 9 times out of 10 still gets through all five more often than not."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "dev", k: "caller", c: 0, r: 1, t: ["Ravi's", "change"], from: 0 },
    { id: "agent", k: "worker", c: 3, r: 1, t: ["Agent", "under test"], from: 0 },
    { id: "llm", k: "vendor", c: 3, r: 0, t: ["Model", "provider"], from: 0 },
    { id: "run", k: "service", c: 1, r: 1, t: ["Test", "runner"], from: 1 },
    { id: "grade", k: "service", c: 4, r: 1, t: ["Graders"], from: 1 },
    { id: "world", k: "store", c: 3, r: 2.15, t: ["Throwaway", "shop"], from: 3 },
    { id: "judge", k: "vendor", c: 4, r: 0, t: ["Judge", "model"], from: 4 },
    { id: "people", k: "caller", c: 5, r: 0, t: ["Support", "experts"], from: 4 },
    { id: "tasks", k: "store", c: 1, r: 2.15, t: ["Task set"], from: 5 },
    { id: "res", k: "store", c: 5, r: 1, t: ["Results"], from: 6 },
    { id: "q", k: "queue", c: 2, r: 1, t: ["Tries", "to run"], from: 7 },
    { id: "live", k: "caller", c: 5, r: 2.15, t: ["Real", "customers"], from: 8 }
  ],
  edges: [
    ["dev", "agent", { to: 0 }], ["dev", "run"],
    ["run", "agent", { to: 6 }], ["run", "q"], ["q", "agent"],
    ["agent", "llm"], ["agent", "grade"], ["agent", "world"],
    ["world", "grade", { r: "hv", l: "end state" }],
    ["grade", "judge"], ["people", "judge"],
    ["tasks", "run"], ["grade", "res"],
    ["live", "grade", { r: "hv" }], ["live", "tasks", { r: "under", my: 352, l: "failures become tasks" }]
  ],
  notes: [
    { n: "run", from: 2, to: 4, t: "5 tries for each task" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    dev: { job: "A new prompt, model or tool. Ravi wants to know if it's safe to release." },
    run: { job: "Takes the tasks, prepares each try, and puts the results together. It runs the old version next to the new one.",
      gone: "Everyone tests by hand, each in a different way.", hurts: ["q", "agent"] },
    tasks: { job: "500 cases taken from real life. Each has a start, a request, and the state the shop should be in at the end.",
      gone: "Nobody can say what 'good' means, so the loudest opinion wins.", hurts: ["run"] },
    q: { job: "One entry for each try. Each version gets 250 at a time, and small sets go before full tests. If a machine dies, its try goes back in.",
      gone: "2,500 tries run one after another, for ten days.", hurts: ["agent"] },
    agent: { job: "Many copies of the agent, each with one task and nothing else." },
    llm: { job: "The language model the agent uses. It's the same one as in real life, but on a separate account, so a test can't use up the limits that real customers need." },
    world: { job: "A small copy of the shop for a single try, with a clock that stands still, and stand-ins for payment, email and the approver. Deleted afterwards.",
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
      go: ["dev>agent:refund my order", "agent>llm:what now?", "llm>agent:pay $400", "agent>dev:done!"],
      say: "Ravi has changed the prompt of the refunds agent. He tries three questions, and all three look good. On Monday it starts to pay refunds without asking for approval.",
      m: ["Cases he tried", "3"] },
    { t: "Start from real cases", on: ["run", "tasks"],
      go: ["dev>run:new prompt", "tasks>run:500 real cases"],
      say: "A test runner takes 500 tasks made from real cases. Each one has a starting point, a request, and the state the shop should be in at the end.",
      m: ["Tasks", "500"] },
    { t: "Try everything five times", on: ["q"],
      go: ["run>q:2,500 tries", "q>agent:250 at once"],
      say: "An agent doesn't do the same thing twice, so one try proves little. Every task runs five times, with 250 copies of the agent side by side.",
      m: ["Time for the full test", "1 hour"] },
    { t: "A shop of its own", on: ["world"],
      go: ["agent>world:order 5521?", "world>agent:headphones, $400", "agent>llm:what now?", "llm>agent:refund $400", "agent>world:refund $400"],
      say: "Each try gets its own small shop, with stand-ins for payment and email. Nothing in it is real, and no two tries share anything.",
      m: ["Real customers affected", "0"] },
    { t: "Look at what it did", on: ["grade"],
      go: ["agent>grade:refund sent!", "world>grade:1 refund, no approval", "grade!x:fail"],
      say: "The agent says 'refund sent'. The grader doesn't take its word for it. It looks into the shop, and finds a refund that nobody approved.",
      m: ["Task 17, try 1", "Failed"] },
    { t: "Ask about the tone", on: ["judge", "people"],
      go: ["grade>judge:does it blame her?", "judge>grade:no", "people>judge:we graded 100 of yours"],
      say: "Code can't tell whether a reply is kind. A second model answers narrow yes-or-no questions, and people from support check a sample of its answers.",
      m: ["Judge and experts agree on", "93 of 100"] },
    { t: "Old against new", on: ["res"],
      go: ["grade>res:both versions", "res!:12 better, 22 worse", "res!x:6 of those: no approval", "run>dev:not yet, read these 6"],
      say: "The old version ran next to it. The average fell from 86% to 84%. That's more than luck usually does, but it doesn't say what broke. Task by task it's clear: six tasks about approval used to work every time, and now they fail.",
      m: ["Can it be released?", "Not yet"] },
    { t: "Fix it, and know in 6 minutes", on: [],
      go: ["dev>run:fixed prompt", "run>q:50 tasks, 250 tries", "q>agent:all at once", "agent>grade:finished", "grade>res:approval works again"],
      say: "Ravi had deleted one sentence from the prompt. He puts it back, and asks for the same rule in the payment tool, because a prompt is only a request. Then he runs the small set: 50 tasks, five times each, all at once.",
      m: ["Time to know", "6 minutes"] },
    { t: "Let 5% of customers in", on: ["live"],
      go: ["live>grade:200 chats of each version", "grade>judge:does it blame her?", "grade>res:new 91%, old 90%"],
      say: "The full test passes, and 5% of customers get the new version. The judge reads a sample of real chats from both versions. Nobody knows the right answer for a real chat, so the new version is compared with the old one, not with the test.",
      m: ["Customers who get it", "5%"] },
    { t: "The task set learns", on: [],
      go: ["live>tasks:two orders in one message", "tasks>run:501 tasks"],
      say: "A customer writes about two orders in one message, and the agent mixes them up. That becomes task 501, so from now on every version has to handle it.",
      m: ["Tasks", "501"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "what", short: "Decide what counts",
      ask: "In a test, the agent writes, 'Done, your refund is on its way!' How do you know whether it did the job?",
      opts: [
        { t: "Compare its reply with a perfect reply", red: ["agent"],
          go: ["dev>agent:refund my order", "agent!:refund is on its way!", "agent!x:but nothing was paid"],
          fx: "Good for a question with one right answer. But an agent can write the perfect sentence without having done anything, and there are a hundred good ways to say it." },
        { t: "Check that it took the expected steps, in the expected order", red: ["agent"],
          go: ["dev>agent:refund my order", "agent!:look up, check, pay", "agent!x:asked first, so it fails"],
          fx: "It shows where things went wrong, so I'd store the steps. But there's more than one good way to do the job. A smarter version that asks a question first would fail the test." },
        { t: "Look at what changed: is there one approved refund, for the right amount?", best: true,
          go: ["dev>run:new prompt", "run>agent:task 17", "agent>grade:finished", "grade!:1 approved refund: passed"],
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
          go: ["run>agent:task 17", "agent>grade:finished", "grade!:passed", "run>agent:task 17, again", "agent>grade:finished", "grade!x:failed"],
          fx: "Over hundreds of tasks the average is still useful, and it's cheap. But for any single task it's a coin toss: the same agent can pass now and fail in an hour." },
        { t: "Try up to three times, and count it if one of them works", red: ["grade"],
          go: ["run>agent:task 17, 3 tries", "agent>grade:finished", "grade!:failed, failed, passed", "grade!x:counts as passed"],
          fx: "That's fair when a person picks the best of several results, as with code suggestions. But a customer gets one try, and here two out of three went wrong." },
        { t: "Run each task five times, and report how often all five work", best: true,
          go: ["run>agent:task 17, 5 tries", "agent>grade:finished", "grade!:4 of 5 passed"],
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
          go: ["run>agent:try 1, order 7001", "run>agent:try 2, order 7002", "agent!x:hourly limit used up"],
          fx: "It's already there, and each try could even get its own order. But the refund limits are shared, and other teams change that system all day. So a score can drop because of somebody else, and no two tests start from the same place." },
        { t: "Answer its calls with recorded replies", red: ["agent"],
          go: ["agent!:look up order 5521", "agent!:here's a recording", "agent!x:it asks something new"],
          fx: "Fast, free and always the same, so it's great for testing a single step. But recordings only cover what the old version asked. The new one asks something else, and there's no reply." },
        { t: "Give each try its own small shop, and throw it away afterwards", best: true,
          go: ["run>agent:task 17, try 1", "agent>world:order 5521?", "world>agent:headphones, $400", "agent>world:please approve $400", "world>agent:approved", "agent>world:refund $400", "world>grade:1 approved refund"],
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
          go: ["grade!:2,500 replies", "grade!x:83 hours of reading"],
          fx: "The best judgement you can get. But at 2 minutes each it's 83 hours for a single test, so nobody would ever run one." },
        { t: "Ask a model to score each reply from 1 to 10", red: ["grade"],
          go: ["grade!:7 out of 10", "grade!:the same reply: 8 of 10", "grade!x:so what is a 7?"],
          fx: "Done in minutes. But nobody can say what a 7 means, the same reply may get an 8 next time, and models tend to prefer long answers." },
        { t: "Ask a model narrow yes-or-no questions, and check it against people", best: true,
          go: ["grade>judge:does it blame her?", "judge>grade:no", "grade>judge:says what comes next?", "judge>grade:yes", "people>judge:we graded 100 of yours", "judge!:93 the same"],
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
          go: ["run>agent:public task 1", "agent>grade:finished", "grade!:passed", "agent!x:it had seen the answer"],
          fx: "It's ready today, and fine for a first look at a model. But it isn't your shop, and those aren't your rules. The model may also have seen the answers while it was trained." },
        { t: "Sit down with the team and make up 500", red: ["run"],
          go: ["run>agent:a clear, polite request", "agent>grade:finished", "grade!:passed", "run!x:nobody writes like that"],
          fx: "You cover every rule you can think of. But invented customers are polite, clear and complete, and real ones aren't. You'd miss exactly what you didn't think of." },
        { t: "Collect real cases, above all the ones that went wrong", best: true,
          go: ["tasks>run:a real case, names changed", "run>agent:a real case", "agent>world:refund $400", "world>grade:1 approved refund"],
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
          go: ["grade!:old: 86%, new: 84%", "grade!:old, once more: 85%", "grade!x:worse, but where?"],
          fx: "Probably. Over 2,500 tries, luck alone rarely moves the score by two points. But 'worse' doesn't tell Ravi what to fix. And if every drop blocks a release, half of the harmless changes get stuck too." },
        { t: "Yes. Two points are just noise", red: ["grade"],
          go: ["grade!:only two points", "agent!:refund, no approval", "grade!x:it never did that before"],
          fx: "With 50 tasks, that could be true. With 2,500 tries it rarely is. And two points can be ten tasks that always worked before and now always fail. One of them could be paying without approval." },
        { t: "Compare task by task, and read the ones that changed", best: true,
          go: ["grade>res:both versions", "res!:12 better, 22 worse", "res!:6 of those: no approval"],
          fx: "12 tasks gained three tries or more, and 22 lost as many. Between two runs of the old version, luck moves about ten that far. But six approval tasks fell from five of five to none. That isn't luck, and Ravi knows what to fix." }
      ],
      beats: [
        "An average can hide a serious problem, and a small difference can be pure chance.",
        "I'd run both versions on the same tasks and compare them one by one, with cost and time next to the score. The old version against itself shows how many tasks change by luck, and the ones that got worse run ten more times. And a few tasks must never fail, whatever the average says.",
        "Running both versions doubles the bill, and the machines too if I want the answer within the hour. And someone has to read the tasks that changed.",
        "If a mistake were harmless and quick to undo, such as a bad title for a chat, I'd go by the average alone."
      ] },

    { id: "speed", short: "Run it often enough",
      ask: "A full test is 2,500 tries for each version, old and new. Together that's 500 hours of work, and $2,000. When do you run it?",
      opts: [
        { t: "The full test, for every change", red: ["run"],
          go: ["run>agent:500 tasks, old and new", "run!x:$80,000 a day"],
          fx: "Nothing slips through, and with enough machines the answer comes within the hour. But at $2,000 a time, 40 changes a day cost $80,000. Nobody pays that for long, so people would soon test less." },
        { t: "Once a night", red: ["run"],
          go: ["run!:tonight at 2:00", "run!x:Ravi waits until morning"],
          fx: "One bill a day, and it's good as an extra. But we promised an answer within the hour. And each team makes about two changes a day: if one helps and the other hurts, the score may not move at all." },
        { t: "A small set for every change, everything before a release, side by side", best: true,
          go: ["run>q:50 tasks, 250 tries", "q>agent:all at once", "agent>grade:finished", "grade>res:6 minutes later"],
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
          go: ["res!:everything passed", "tasks!x:but no gift cards in here"],
          fx: "The tests show that known problems are solved. The same afternoon a customer pays with a gift card, which no task covers, and your score still says that all is well." },
        { t: "Wait for complaints", red: ["res"],
          go: ["res!:no complaints yet", "res!x:3 days later: 40 at once"],
          fx: "Complaints are real, so I'd read every one. But few people write one, they come days late, and they're mostly about the worst cases." },
        { t: "Give it to 5% of customers first, and grade a sample of real chats", best: true,
          go: ["live>grade:200 chats of each version", "grade>judge:does it blame her?", "grade>res:new 91%, old 90%", "live>tasks:a new kind of failure"],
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
      go: ["q>agent:250 at once", "agent>llm:what now?", "llm!x:very slow today", "agent!x:out of time", "grade>res:76%"],
      ask: "Ravi's change is blocked. What do you check first?",
      a: ["Whether the agent failed, or the test did. An error from the provider, or a machine that died, is labelled 'couldn't run', and that try goes back in the queue. But running out of time counts as failed, because a new prompt can also send the agent in circles.",
          "Run the old version at the same time, every time. If both drop by ten points, his change isn't the cause, and the test doesn't count.",
          "Write down everything that can move the score: model version, prompt, tools, time limits, size of the machine, and how many tries of each version couldn't run. Then 'nobody changed anything' is something you can check."],
      line: "Before I blame the agent, I make sure that the test itself was healthy." },
    { id: "cheat", t: "The new version scores 99%, and that's too good", red: ["agent", "world"],
      go: ["agent>world:list all files", "world>agent:expected_result.json", "agent!x:copies the answer", "agent>grade:finished", "grade>res:99%"],
      ask: "It was 86% yesterday. How do you find out why?",
      a: ["Read what it did, not only the score. Take ten tasks that changed and go through them step by step. Often five minutes are enough to see it.",
          "A common cause is that the agent found the answer: a file with the expected result, something left over from an earlier try, or a check that's easy to fool. So answers and graders stay outside the throwaway shop.",
          "Keep a few tasks that can't be solved honestly. If one of those passes, something is wrong with the test."],
      line: "A score that's too good is a bug report." },
    { id: "ruler", t: "The judge model gets an update", red: ["judge", "res"],
      go: ["judge!:new version", "grade>judge:same reply as last week", "judge>grade:not clear, this time", "grade>res:5 points lower"],
      ask: "The agent is the same, but its score falls by five points. What do you do?",
      a: ["Fix the judge to one exact version, and change it on purpose, like any other part.",
          "Every try is stored with all its steps. So grade last month's tries again, with the old judge and the new one. That takes minutes, needs no agent, and shows how big the shift is.",
          "Check the new judge against the same 100 replies that people have graded. If it agrees with them more often, switch, and mark the date in the chart."],
      line: "The ruler can change too, so I keep the old things and measure them again." },
    { id: "easy", t: "The score has been 98% for three months", red: ["tasks", "res"],
      go: ["tasks>run:the same 500 tasks", "run>q:2,500 tries", "grade>res:98%, again", "res!x:tells us nothing new"],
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
  ]
});
