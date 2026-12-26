// LLM gateway. The format is described in CLAUDE.md.
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const ONEDOOR = [
  { m: "app>gate:I'm support, here's a question", c: "The app says who it is. It has no key of its own." },
  { m: "gate>a:Our key, and the question", c: "The gateway adds the company's key and passes it on." },
  { m: "a>gate:The answer", c: "The provider answers the gateway." },
  { m: "gate>app:The answer", c: "The gateway hands it to the app." }
];
const BYNAME = [
  { m: "app>gate:support-chat: where is parcel 8812?", c: "The app asks for a purpose, not for a model." },
  { m: "gate!:That means model M, version 3", c: "The gateway looks up what stands behind the name." },
  { m: "gate>a:To model M, version 3", c: "It sends the question to that model." },
  { m: "a>gate:The answer", c: "The model answers." },
  { m: "gate>app:The answer", c: "The customer gets it." }
];
const OWNCOPY = [
  { m: "rules>gate:Change 412 for support-chat", c: "Every five seconds, the gateway fetches what has changed." },
  { m: "gate!:Keeps a copy in memory", c: "It doesn't ask the database during a call." },
  { m: "app>gate:support-chat: where is parcel 8812?", c: "A call arrives." },
  { m: "gate>a:To model M, version 3", c: "The gateway decides from its own copy." }
];
const SETASIDE = [
  { m: "gate>count:Set aside 4,000 tokens", c: "Before the call, the most it can use is set aside." },
  { m: "count>gate:There is room", c: "The limit allows it." },
  { m: "gate>a:Where is parcel 8812?", c: "Only now does the call go out." },
  { m: "a>gate:An answer of 400 tokens", c: "It was shorter than it might have been." },
  { m: "gate>count:Give 600 back", c: "The unused part returns to the limit." }
];
const WAITERS = [
  { m: "night>gate:5 million tokens a minute", c: "The night jobs want a lot, and nobody waits for them." },
  { m: "gate>count:Is over 80% in use?", c: "The gateway checks how full the limit is." },
  { m: "count>gate:Yes", c: "It is." },
  { m: "gate>night:Wait 23 seconds", c: "The night job is told to come back." },
  { m: "app>gate:support-chat: where is parcel 8813?", c: "A customer asks in the meantime." },
  { m: "gate>a:Sent right away", c: "A person is waiting, so it goes straight through." }
];
const TOB = [
  { m: "app>gate:support-chat: where is parcel 8814?", c: "A customer asks." },
  { m: "gate>a:Where is parcel 8814?", c: "The gateway asks provider A, as usual." },
  { m: "a!x:No first word for 3 seconds", c: "A is not answering." },
  { m: "gate>count:Set aside 4,000 at B too", c: "There must be room at provider B." },
  { m: "gate>b:Where is parcel 8814?", c: "The same question goes to B." },
  { m: "b>gate:The first word", c: "B answers." },
  { m: "gate>app:The first word", c: "The customer starts reading." }
];
const RECORD = [
  { m: "gate>app:The last word", c: "The answer is complete." },
  { m: "gate>log:Support used 3,400 tokens", c: "Afterwards, a short record goes into a queue." },
  { m: "log>usage:Support: 1.7 cents", c: "The records are added up by team." },
  { m: "usage!:Yesterday: $680", c: "Hana can read what her team spent." }
];

CASE({
  id: "gateway",
  name: "LLM gateway",
  prompt: "Design an LLM gateway: one door through which all apps of a company use language models, whoever runs those models.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "Who calls, and how often?", key: false,
      a: "40 teams with 120 apps, a million calls a day. A call has about 2,300 tokens, which are pieces of words, and takes six seconds.",
      why: "You need it for the size. For a server that's very little, so the hard part must be somewhere else." },
    { q: "Is somebody waiting for each answer?", key: true,
      a: "For 60 of 100 calls, yes. The others come from jobs in the background, such as sorting product texts.",
      why: "So some calls can wait. You'll need that on the day when there isn't enough for all." },
    { q: "Which providers do we have?", key: true,
      a: "Two. Provider A allows us 8 million tokens a minute, provider B 4 million. Both offer the model that most apps use.",
      why: "The limit is for the whole company, so somebody has to divide it up. And B can't simply take over everything." },
    { q: "How much extra time may the gateway take?", key: false,
      a: "20 milliseconds. Nobody would notice that.",
      why: "The first word of an answer takes about 600. So a look at a counter is fine, and asking another model first isn't." },
    { q: "What if the gateway itself is down?", key: true,
      a: "Then 120 apps have no model, and customers notice. At most four minutes a month.",
      why: "So it has to be more reliable than the providers behind it. It can't wait for a database, for example." },
    { q: "May every text go to every provider?", key: true,
      a: "No. Texts from European customers have to stay in Europe. Both providers have servers there.",
      why: "So a substitute isn't only a question of quality. Some aren't allowed, not even in an emergency." },
    { q: "Do we run models of our own?", key: false,
      a: "Not yet. Perhaps next year.",
      why: "Good to know, but it changes little. That would be one more provider behind the same door." },
    { q: "Does each team have a budget?", key: true,
      a: "Yes. Each team wants to see the next day what it has spent. And nobody should get a surprise at the end of the month.",
      why: "So you have to count for each team, and notice early when something runs away." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The load is small. The limit and the bill aren't",
    intro: "A call stays open for seconds, and each one costs real money. Move the second control to 10,000 tokens, and watch the last two numbers.",
    inputs: [
      { k: "calls", label: "Calls a day", min: 10000, max: 5000000, step: 10000, val: 1000000, f: v => N(v) },
      { k: "tok", label: "Tokens in a call", min: 300, max: 20000, step: 100, val: 2300, f: v => N(v) },
      { k: "sec", label: "Until the last word", min: 1, max: 60, step: 1, val: 6, f: v => v === 1 ? "1 second" : v + " seconds" },
      { k: "live", label: "Somebody is waiting", min: 10, max: 100, step: 5, val: 60, f: v => v + "% of calls" }
    ],
    // Busiest moment: four times the day's average. $5 for a million tokens is an example price, for questions and answers together.
    out: [
      { f: v => ABOUT(Math.max(1, Math.round(v.calls / 86400 * 4 * v.sec))), t: "open at the same time, at the busiest moment" },
      { f: v => ABOUT(v.calls / 86400 * 4 * 60 * v.tok), t: "tokens a minute, at the busiest moment" },
      { f: v => "$" + N(Math.round(v.calls * v.tok * 5 / 1e6)), t: "a day, at $5 for a million tokens" }
    ],
    say: v => { const s = v.calls / 86400 * 4, t = s * 60 * v.tok, d = Math.round(v.calls * v.tok * 5 / 1e6);
      return `${N(v.calls)} calls a day are ${s < .75 ? "less than one" : "about " + (s < 1.5 ? "one" : ABOUT(Math.round(s)))} a second at the busiest moment. Each one stays open for ${v.sec === 1 ? "a second" : v.sec + " seconds"}, so that's about ${ABOUT(Math.max(1, Math.round(s * v.sec)))} at the same time. A server can do that easily, because it mostly waits. But together they use ${ABOUT(t)} tokens a minute, and provider A allows 8 million${t > 8e6 ? ", so I'd have to agree on more" : ""}. And at $5 for a million tokens, we spend $${N(d)} a day. ${d < 500 ? "That's so little that I'd ask whether we need a gateway at all." : "So I'd design for the limit and the money, and not for the load."}`; },
    more: v => { const t = v.calls / 86400 * 4 * 60 * v.tok, l = t * v.live / 100; return [
      `For ${v.live} of 100 calls, somebody is waiting. Those need ${ABOUT(l)} tokens a minute, and provider B allows 4 million. ${t <= 4e6 ? "So if A fails, B can take everything." : l <= 4e6 ? "So if A fails, B can take all of them, as long as the others wait." : "So if A fails, B can't take all of them, and I'd have to agree on more."}`,
      "One server would be enough for the load. I'd still run six copies, two in each of three data centers. That's because of failures."
    ]; }
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "app", k: "caller", c: 0, r: 1, t: ["Support", "app"], s: "a person waits", from: 0 },
    { id: "night", k: "caller", c: 0, r: 2.15, t: ["Night", "jobs"], s: "nobody waits", from: 0 },
    { id: "a", k: "vendor", c: 4, r: 1, t: ["Provider A"], from: 0 },
    { id: "gate", k: "service", c: 2, r: 1, t: ["Gateway"], from: 1 },
    { id: "rules", k: "store", c: 2, r: 0, t: ["Rules"], from: 3 },
    { id: "count", k: "store", c: 2, r: 2.15, t: ["Counters"], from: 4 },
    { id: "b", k: "vendor", c: 4, r: 0, t: ["Provider B"], from: 6 },
    { id: "log", k: "queue", c: 3, r: 2.15, t: ["Usage", "records"], from: 7 },
    { id: "usage", k: "store", c: 4, r: 2.15, t: ["Usage", "by team"], s: "costs", from: 7 }
  ],
  edges: [
    ["app", "a", { to: 0 }], ["night", "a", { r: "hvh", to: 0 }],
    ["app", "gate"], ["night", "gate", { r: "hvh" }], ["gate", "a"],
    ["rules", "gate"], ["gate", "count"], ["gate", "b", { r: "hvh" }],
    ["gate", "log", { r: "hvh" }], ["log", "usage"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    app: { job: "Answers customers of an online shop. It belongs to Hana's team. Somebody is waiting for every answer." },
    night: { job: "Programs that work in the background. One of them sorts 100,000 product texts every night. Nobody waits for a single answer." },
    gate: { job: "Every call goes through here. Who is it, what's behind the name, is there room, and who can answer? Six copies, two in each of three data centers. All of them are in Europe, because the texts go through here, too.",
      gone: "If one copy stops, its open answers break off, about 50 at the busiest moment. A load balancer in front sends new calls to the others. If all of them stop, 120 apps have no model.", hurts: ["app", "night"] },
    a: { job: "Runs the models, also on servers in Europe. Allows 8 million tokens a minute for the whole company.",
      gone: "Calls where somebody waits go to provider B. The night jobs have to wait.", hurts: ["night"] },
    rules: { job: "Who may do what, and what's behind each name: model, version, substitute, longest wait, countries, and whether somebody is waiting.",
      gone: "No call notices. The gateway goes on with its own copy. Only changes have to wait.", hurts: ["gate"] },
    count: { job: "Counts the tokens in use, for each app and each provider, and the money of this day, for each name. Room comes back bit by bit, and not all at once every minute. All copies of the gateway share it.",
      gone: "The gateway waits ten milliseconds for an answer, not longer. Then each of its six copies counts for itself, and gives out a sixth of every limit.", hurts: ["gate"] },
    b: { job: "Another company with the same model, also on servers in Europe. Allows 4 million tokens a minute. Each chat call says which conversation it belongs to, and 5 of 100 conversations always go here, so we know that it works.",
      gone: "Those 5 of 100 go to A. But if A fails now, there's no way out.", hurts: ["gate"] },
    log: { job: "Takes a short record of each call, also of one that was dropped or broke off: who, which name, which model, how many tokens. The text isn't in it.",
      gone: "The gateways keep the records on their disks until it's back. No answer waits.", hurts: ["usage"] },
    usage: { job: "Adds up the records by team and by name. Each record has a number of its own, so one that arrives twice is only added once. A team hears early if its month won't fit its budget. Every night, the sum is compared with the provider's bill.",
      gone: "The records wait in the queue, and the reports are late. All calls go on.", hurts: ["log"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Every app has a copy of the key", step: 0, on: ["app", "night", "a"],
      say: "A <b>provider</b> is a company that runs language models. The support app calls provider A directly, with the company's secret <b>key</b>, and so do 119 other apps. When a night job sends too much at once, support is refused as well. And nobody knows who spent what.",
      go: [{ m: "app>a:Our key, and a question", c: "The support app calls provider A itself." },
        { m: "a>app:The answer", c: "That works." },
        { m: "night>a:Our key, and 2,000 questions", c: "A night job uses the same key." },
        { m: "a!x:Too many, slow down", c: "The limit is shared, so support is refused too." }],
      why: "One key for all means one limit for all, and no control.",
      tell: "If every app calls the provider, nobody can share the limit or see the cost.",
      m: ["Copies of the key", "120"] },
    { t: "One door for everyone", step: 1, on: ["gate"],
      say: "Now there's a <b>gateway</b>, one service in the middle that every call goes through. An app only shows who it is. The key is in one place, so if it ever leaks, it's changed in one place.",
      go: ONEDOOR,
      why: "Everything that's used goes through one door.",
      tell: "A central gateway holds the provider keys.",
      m: ["Places with the key", "1"] },
    { t: "A name, not a model", step: 2, on: [],
      say: "A customer asks where parcel 8812 is. The app doesn't ask for a model, it asks for 'support-chat'. Hana's team decides what's behind that name: the model, its version, a substitute, and that the text stays in Europe.",
      go: BYNAME,
      why: "The model can change without touching any app.",
      tell: "Apps ask for an alias, and routing is configuration.",
      m: ["Apps to change for a new model", "0"] },
    { t: "The rules are already there", on: ["rules"],
      say: "These decisions are the <b>rules</b>, and people change them in a database. Each copy of the gateway fetches the changes every five seconds, and then only looks into its own memory. So no call has to wait for the database, even if it's down.",
      go: OWNCOPY,
      why: "A call never depends on the database.",
      tell: "The gateway caches config and serves from memory.",
      m: ["Calls that need the database", "0"] },
    { t: "Set aside first, settle later", on: ["count"],
      say: "The question has 3,000 <b>tokens</b>, which are pieces of words. How long the answer gets, nobody knows yet, but more than 1,000 aren't allowed. So 4,000 of A's limit are set aside before the call starts. The answer needs 400, and the other 600 go back.",
      go: SETASIDE,
      why: "The limit can't be overshot by calls that haven't finished.",
      tell: "I reserve the maximum tokens, then refund what's unused.",
      m: ["Set aside, then used", "4,000, then 3,400"] },
    { t: "Word by word", on: [],
      say: "The whole answer takes six seconds, but the first word is there after 0.6. The gateway passes on each piece at once, and only counts. So the customer can start reading right away.",
      go: [{ m: "a>gate:Your parcel", c: "The first words arrive from the provider." },
        { m: "gate>app:Your parcel", c: "The gateway passes them on at once." },
        { m: "a>gate:arrives tomorrow", c: "More words arrive." },
        { m: "gate>app:arrives tomorrow", c: "They go straight on, too." }],
      why: "The gateway adds no waiting.",
      tell: "The gateway streams tokens through without buffering.",
      m: ["First word after", "0.6 seconds"] },
    { t: "The night jobs have to wait", on: [],
      say: "At nine, the night jobs are late, and want more than A has left. Nobody is waiting for them. So they only start new calls while less than 80 percent of the limit is in use. A customer's question goes straight through.",
      go: WAITERS,
      why: "People who are waiting always have room.",
      tell: "Batch traffic is held back above 80 percent of the limit.",
      m: ["Kept free for customers", "20%"] },
    { t: "Provider A goes quiet", on: ["b"],
      say: "At 10:20, A doesn't answer anymore. After three seconds, the gateway sets aside tokens at B, too, and sends the same question there. B has the same model, also in Europe. The customer waits a little longer, and never hears about it.",
      go: TOB,
      why: "A broken provider costs three seconds, not an answer.",
      tell: "If the first token is late, I fail over to the same model elsewhere.",
      m: ["First word after", "3.6 seconds"] },
    { t: "Nobody asks A anymore", on: [],
      say: "When half of the answers are late, the gateway stops asking A, so nobody loses three seconds anymore. A small test question every ten seconds shows when A is back. The night jobs wait, because B has only half the room.",
      go: [{ m: "app>gate:support-chat: where is parcel 8815?", c: "The next customer asks." },
        { m: "gate>b:Where is parcel 8815?", c: "The gateway goes straight to B." },
        { m: "b>gate:The first word", c: "B answers as usual." },
        { m: "gate>app:The first word", c: "No three seconds are lost." },
        { m: "gate>a:Are you back?", c: "Every ten seconds, a small test goes to A." },
        { m: "a!x:No answer", c: "A is still down." }],
      why: "A known failure isn't tried again for every customer.",
      tell: "A circuit breaker skips the failing provider and probes it.",
      m: ["First word after", "0.6 seconds"] },
    { t: "Hana sees what it costs", on: ["log", "usage"],
      say: "After each answer, the gateway sends off a short record: who, which model, how many tokens. The text isn't in it. The next morning, Hana sees that support cost $680, for 40,000 answers.",
      go: RECORD,
      why: "Every team can see its own spending, and no answer waits for it.",
      tell: "Usage records go through a queue and are added up per team.",
      m: ["One answer for support", "1.7 cents"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "door", short: "One door",
      ask: "40 teams want to use language models in 120 apps. How do the apps get to them?",
      opts: [
        { t: "Each app calls the provider directly", red: ["a"],
          go: [{ m: "app>a:Our key, and a question", c: "An app calls directly." },
            { m: "a>app:The answer", c: "Fine so far." },
            { m: "night>a:Our key, and 2,000 questions", c: "A night job floods the provider." },
            { m: "a!x:Too many, slow down", c: "Every app is refused." }],
          fx: "There's nothing in between that can fail, and for two or three teams I'd do it. But the limit of 8 million tokens is for the whole company, and no app sees what the others use. And on the day A fails, 120 apps each have to find their own way out." },
        { t: "A library that every app builds in", red: ["app", "a"],
          go: [{ m: "app>a:A question, through the library", c: "Each app has the same code built in." },
            { m: "night>a:Sent through an old version", c: "One app hasn't updated." },
            { m: "a!x:Too many, slow down", c: "Nobody counts for all of them." }],
          fx: "A good option: nothing extra in the way, and the library could even fetch new rules by itself. But the apps are written in four languages, so that's four libraries, and a fix in them needs new releases of 120 apps. Each app would also need the provider's key. And to share one limit, they'd still need a place where all of them count." },
        { t: "One service in the middle, and all calls go through it", best: true,
          go: ONEDOOR,
          fx: "An app shows who it is with a pass of its own. Only the gateway has the provider's key. And because every call goes through one door, it can count, divide and switch for all of them. The other side of it: this door must never be closed." }
      ],
      beats: [
        "The limit, the bill and the contracts belong to the whole company, and no single app can see them.",
        "So I'd put one service in the middle. It keeps no data that it can't lose, so I can run six copies in three data centers.",
        "It costs a few milliseconds. And now one mistake of mine can stop 120 apps, so this service has to depend on very little.",
        "With a few teams that all write in the same language, I'd start with a library."
      ],
      real: { t: "Uber built a gateway like this. In 2024, close to 30 teams used it, for 16 million calls a month and at most 25 a second. So the load was small there, too.", u: "https://www.uber.com/us/en/blog/genai-gateway/" } },

    { id: "name", short: "A name, not a model", touch: ["gate", "app"],
      ask: "The support app needs a model. Who decides which one?",
      opts: [
        { t: "The app names the model and the version", red: ["app"],
          go: [{ m: "app>gate:I want model M, version 3", c: "The app names the model itself." },
            { m: "gate>a:Model M, version 3", c: "The gateway passes it on." },
            { m: "a!x:Version 3 ends on Friday", c: "Every such app has to be changed." }],
          fx: "Clear and honest: the team tested this version, and gets this version. But some day the provider switches it off, and then every app that uses it needs a release before that Friday. And 'model M' doesn't say what the call is for: whether a customer is waiting, or where the text may go." },
        { t: "The gateway finds the cheapest model that's good enough, for each question", red: ["gate"],
          go: [{ m: "app>gate:Where's my parcel?", c: "No model is named." },
            { m: "gate!:This one looks easy", c: "The gateway guesses." },
            { m: "gate>a:Send it to a small model", c: "It takes the cheap one." },
            { m: "gate!x:Was the answer any good?", c: "Nobody knows." }],
          fx: "This can save a lot of money. But the gateway doesn't know what a good answer is for support. A wrong guess isn't an error that anyone sees, only a worse answer. And the prompt was written and tested for another model." },
        { t: "The app asks for a purpose, and a table says what's behind it", best: true,
          go: BYNAME,
          fx: "Behind 'support-chat' are the model with its exact version, a substitute, the longest wait, and the countries where the text may go. Hana's team switches to a new version itself, as soon as its test set says yes. No app needs a release for it." }
      ],
      beats: [
        "Only the team knows what a good answer is. Only the gateway knows what's working right now.",
        "So the app asks for 'support-chat', and a table says which model, which version, which substitute, and in which countries. A new version first gets 5 of 100 conversations.",
        "When an answer is odd, nobody can tell from the app's code which model wrote it. So every answer says so.",
        "If a team's test set shows that easy questions can be told apart, I'd let that team send them to a small model."
      ] },

    { id: "rules", short: "Where the rules live",
      ask: "For every call, the gateway has to know who this is, what they may do, and what's behind the name. Where does it look that up?",
      opts: [
        { t: "In a database, for every call", red: ["gate", "app"],
          go: [{ m: "app>gate:support-chat: where is parcel 8812?", c: "A call arrives." },
            { m: "gate!:Asks the database", c: "It looks up the rules each time." },
            { m: "gate!x:The database is down", c: "It can't find out." },
            { m: "app!x:No answer", c: "Support stops." }],
          fx: "Always up to date, easy to build, and only two milliseconds. But now no call works without the database. If it's gone for ten minutes, so are 120 apps, although both providers are fine. And we only have four minutes a month." },
        { t: "In a file that's released together with the gateway", red: ["gate"],
          go: [{ m: "gate!:A new rule for support", c: "The rules are in a file." },
            { m: "gate!:A new release is needed", c: "The whole gateway is updated." },
            { m: "gate!x:It takes 20 minutes", c: "Far too slow for a change." }],
          fx: "Very safe: every change is reviewed, and the gateway needs nothing else to run. For five teams, I'd do exactly that. But with 40 teams, something changes a few times a day, and each time somebody waits for a release. And when you have to get away from a provider, 20 minutes are too long." },
        { t: "In a database, with a copy in the memory of every gateway", best: true,
          go: OWNCOPY,
          fx: "People change the rules in the database. Every gateway asks for changes every five seconds, and answers all calls from its own memory. If the database is gone, it goes on with the copy it has. That copy is also on its disk, so even a restart works." }
      ],
      beats: [
        "The rules change a few times a day, and they're read a million times. And a gateway that can't work without a database is only as reliable as that database.",
        "So each gateway has all rules in memory, and asks for changes every five seconds. If nobody answers, it goes on with the ones it has.",
        "For a few seconds, two gateways can disagree, so an app that I block can go on for five more seconds. A wrong rule spreads just as fast. And a gateway that has lost the database hears nothing, so it gets no calls once most of the others have newer rules.",
        "If blocking had to work at once, I'd check that one thing with every call."
      ] },

    { id: "limit", short: "Count before you know",
      ask: "The job that sorts product texts may use 1 million tokens a minute. How many a call needs, you only know when it's finished. So when do you count?",
      opts: [
        { t: "Check whether there's room, and count when the answer is finished", red: ["gate"],
          go: [{ m: "night>gate:2,000 calls at once", c: "The night job starts them together." },
            { m: "gate!:2,000 times: there is room", c: "Nothing has been counted yet." },
            { m: "gate>a:4.6 million tokens", c: "All of them go out." },
            { m: "gate!x:The limit was 1 million", c: "It was broken many times over." }],
          fx: "The count is exact, because it's made at the end. But calls that are still running aren't in it. So when 2,000 start at the same moment, all of them hear that there's room. Together they need 4.6 million tokens, and the job may use 1 million." },
        { t: "Count the calls, and not the tokens", red: ["gate"],
          go: [{ m: "night>gate:One call of 150,000 tokens", c: "A very large one." },
            { m: "gate!:That counts as one call", c: "Only calls are counted." },
            { m: "gate!x:It is as big as 65 others", c: "The count says nothing about size." }],
          fx: "You can count a call before it starts, so nobody slips through. For a normal web service, that's the right way. But here, a call can have 500 tokens or 150,000. So a limit of 400 calls a minute can mean 200,000 tokens, or 60 million." },
        { t: "Set aside the most it can use, and give back the rest", best: true,
          go: [{ m: "night>gate:2,000 calls at once", c: "The night job starts them together." },
            { m: "gate>count:Set aside 2,500 for each", c: "The most each call can use is set aside first." },
            { m: "count>gate:There's room for 400", c: "Only 400 calls fit into the limit." },
            { m: "gate>a:400 calls", c: "Only those go out." },
            { m: "gate>night:The others: wait", c: "The rest are told to come back." },
            { m: "a>gate:300 tokens for each", c: "The answers are shorter than they might have been." },
            { m: "gate>count:Give 200 back for each", c: "The unused part returns to the limit." }],
          fx: "The gateway estimates the question from its length: 2,000 tokens for a product text. The answer may have at most 500. So 2,500 are set aside before a call starts, in one step, in a counter that all copies of the gateway share. That's room for 400 calls, and the others wait. At the end, the provider sends the real numbers. An answer needs 300, so 200 go back." }
      ],
      beats: [
        "What has a limit is tokens, and how many there are, I only know at the end.",
        "So before a call starts, I'd set aside the question plus the longest allowed answer, in one step, in Redis. When the answer is finished, the rest goes back.",
        "An app that allows very long answers blocks room that it doesn't need. And if a gateway dies, nobody gives back. For the limit per minute, that's over after a minute. The money counted for this day stays a bit too high until tomorrow, and that's the safe side.",
        "If all calls had about the same size, I'd simply count calls."
      ] },

    { id: "first", short: "Who goes first", touch: ["gate", "night"],
      ask: "It's nine, and the night jobs are late. They want 5 million tokens a minute, and the apps with customers need 3.8 million. Provider A allows 8. Who gets them?",
      opts: [
        { t: "Whoever comes first", red: ["gate", "app"],
          go: [{ m: "night>gate:5 million tokens a minute", c: "The night jobs arrive first." },
            { m: "app>gate:support-chat: where is parcel 8813?", c: "A customer asks." },
            { m: "gate>count:Is there room?", c: "The gateway checks." },
            { m: "count>gate:No, 8 million in use", c: "It's all taken." },
            { m: "app!x:No answer", c: "The customer is refused." }],
          fx: "Nothing to explain, and on most days there's enough for all. But today about one call in eleven is refused. A program simply tries again, all day long if it has to. A customer tries twice, and then calls the hotline. Provider B could take the rest today. But when A fails, only 4 million are left, and the same question is back." },
        { t: "Every team gets the same fixed share", red: ["gate", "app"],
          go: [{ m: "gate!:200,000 for each team", c: "Everyone gets the same." },
            { m: "app>gate:support-chat: where is parcel 8813?", c: "A customer asks." },
            { m: "gate!x:Support has used its share", c: "Even though others are idle." },
            { m: "app!x:No answer", c: "The customer is refused." }],
          fx: "No team can hurt another one, and that's worth a lot. But 8 million for 40 teams are 200,000 each, and support needs 380,000 in a busy minute. At the same time, most of the other shares aren't used. You could cut them to size, but after a month they're wrong again. And if teams may borrow what others don't use, you're back at the question of who goes first." },
        { t: "Calls where somebody waits go first. The others get what's left", best: true,
          go: WAITERS,
          fx: "The rules say for each name whether somebody is waiting. Those calls go right away, unless the app is far above anything normal. The others only start while less than 80 percent of the limit is in use. If not, they're told when to come back, each at a different moment. So there's room for customers, and the jobs get most of what's left. If they're late often, they can have provider B's free room, too, as long as they stop when A fails." }
      ],
      beats: [
        "The limit belongs to all, but behind some calls there's a customer, and behind others there's a list that can wait.",
        "So there are two kinds. Calls where somebody waits always go. The others only start while less than 80 percent of the limit is in use. Room comes back bit by bit, and not all at once every minute, or the jobs would grab it first.",
        "On a bad day, a job gets done hours later. And every team will say that its calls are urgent, so that's decided in the rules, and not by the app.",
        "If a job can wait until tomorrow, I'd use the provider's batch offer. It's usually cheaper, and often has a limit of its own."
      ] },

    { id: "switch", short: "When a provider fails",
      ask: "It's 10:20. Normally, A sends the first word after 0.6 seconds. Now it takes 30, if it comes at all. What does the gateway do?",
      opts: [
        { t: "Ask A again, and wait longer each time", red: ["a", "app"],
          go: [{ m: "gate>a:Where is parcel 8814?", c: "The first try." },
            { m: "a!:Nothing for 10 seconds", c: "No answer." },
            { m: "gate>a:Where is parcel 8814, please?", c: "The same provider again." },
            { m: "a!x:Nothing again", c: "It's still down." },
            { m: "app!x:The customer has left", c: "Waiting longer didn't help." }],
          fx: "Right for a short hiccup, and I'd do it once. But today A has trouble for 40 minutes. Then each new try is one more call for a provider that already has too many. And the customer looks at an empty box." },
        { t: "Always ask two providers, and take the faster answer", red: ["gate"],
          go: [{ m: "gate!:Every question is sent twice", c: "To both providers." },
            { m: "gate!x:$650,000 a month", c: "The bill roughly doubles." }],
          fx: "The best protection, and always a little faster. For a few calls that really matter, I'd do it. But the slower provider has read the question, too, before we can stop it. So for all calls, we'd pay about $650,000 a month instead of $345,000. And B couldn't even take them: it allows 4 million tokens a minute, and we need 6.4. Only for customers it would fit, and still cost $180,000 a month more." },
        { t: "Ask the same model at B when the first word is late. Then leave A alone", best: true,
          go: TOB,
          fx: "For support, 99 of 100 first words come within two seconds, so its rule says: wait three. Models that think first get longer. Then, or at once after an error, the gateway drops the call to A, sets aside tokens at B, and asks there. When half of the last 20 calls were late or broke off, it goes straight to B, and A only gets a small test question every ten seconds. When A is back, the calls return in steps." }
      ],
      beats: [
        "A slow provider is worse than a dead one, because every call waits and nobody sees an error.",
        "So I look at the first word. For support, if it isn't there after three seconds, the same question goes to the same model at B. If half of the answers are late or break off, customers go to B directly, and the jobs wait.",
        "B allows only half as much, and a question that went to both may cost twice. And a way out that's never used doesn't work when you need it, so 5 of 100 conversations always go there.",
        "If only A had this model, the substitute would be another one, and each team would have to test its prompts with it first."
      ] },

    { id: "record", short: "Who spent what",
      ask: "Last month's bill is $345,000. Your boss wants to know which team spent how much. Where does the answer come from?",
      opts: [
        { t: "From the provider's bill, with a separate key for each team", red: ["a"],
          go: [{ m: "a>gate:40 keys, $345,000", c: "One bill, split by key." },
            { m: "a!x:For which app? Which task?", c: "The bill doesn't say." }],
          fx: "These are the numbers that count in the end, and you don't have to build anything. But with two providers, there are two bills with different rules. They know nothing about 'support-chat' or about your budgets. And if a bill is wrong, you have nothing to check it against." },
        { t: "From a database. Every call is written there before the answer ends", red: ["gate", "app"],
          go: [{ m: "a>gate:The last word", c: "The answer is nearly done." },
            { m: "gate!:Writes the record down first", c: "Into the database." },
            { m: "gate!x:The database is slow", c: "The write hangs." },
            { m: "app!x:Still waiting for the last word", c: "The customer pays for bookkeeping." }],
          fx: "Then no call is ever missing. If customers paid us for each call, I'd do something like that. But for a report, it's too much: every answer waits for a database again. We've just got rid of that with the rules." },
        { t: "From short records that go into a queue after the answer", best: true,
          go: RECORD,
          fx: "The customer already has the answer. The record says who, which name, which model, how many tokens and how long it took, but not the text. If the queue is down, the records wait on the gateway's disk. And every night, the sum is compared with the provider's bill." }
      ],
      beats: [
        "The answer has to be there now. The numbers have time until tomorrow morning.",
        "So the gateway first finishes the answer, and then sends a record into a queue. Every night, I compare the sum with the provider's bill.",
        "If a copy of the gateway crashes, a few records are lost. For a report that's fine, as long as I see how many. If more than 1 percent is missing, somebody gets a message.",
        "If our customers paid us for each call, I'd write down the call before it starts, and add the result at the end."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "urgent", t: "A fails, and suddenly every job is urgent", red: ["b", "gate"],
      go: [{ m: "rules>gate:Jobs now say someone waits", c: "Teams have marked them as urgent." },
        { m: "night>gate:2.6 million tokens", c: "Night jobs, now counted as urgent." },
        { m: "app>gate:3.8 million tokens", c: "The customer apps." },
        { m: "gate>b:6.4 million tokens", c: "All of it goes to B." },
        { m: "b!x:B only allows 4 million", c: "It can't take it." },
        { m: "app!x:No answer", c: "Customers are refused." }],
      ask: "B allows 4 million tokens a minute. The apps with customers need 3.8 million, so it should just work. But 6.4 million arrive at B, because many teams have marked their jobs as 'somebody is waiting'. What do you do?",
      a: ["Right now, I'd look at the records. Customers sleep, so a name that sends at least as much at three in the morning as at noon is a job. I'd switch those names to 'can wait', and five seconds later they do. No team has to release anything.",
          "After that, the mark shouldn't be free. It's only set when the gateway's team says yes, and those calls count one and a half times in the team's budget. Then nobody marks a night job just in case.",
          "And I'd practise. Once a month, on a quiet morning, we act for ten minutes as if A were gone. Then I find the wrong marks on a day when nothing depends on it."],
      line: "A way out that nobody has tried is only a hope." },
    { id: "loop", t: "A night job goes in circles for a whole weekend", red: ["night", "count"],
      go: [{ m: "night>gate:The same texts again", c: "The job goes round in circles." },
        { m: "gate>count:Is there room?", c: "The limit per minute is checked." },
        { m: "count>gate:Yes", c: "Each minute, there is." },
        { m: "gate>a:The same texts again", c: "So the call goes out." },
        { m: "a!:$300 an hour", c: "All weekend long." }],
      ask: "On Friday at 22:00, a new version of the job that sorts product texts starts. It has a mistake, and never gets to the end. On Monday at nine it has cost $17,700. A normal night costs $1,150. The limit per minute was never broken, and the counters only added up the money. What was missing?",
      a: ["A second limit. One million tokens a minute protects the others, and it did. But at $5 for a million, that's $300 an hour, for as long as it runs. The money needs a limit of its own.",
          "So each name has a budget for a day. For night jobs, the day runs from noon to noon, so a night isn't cut in two. For this job, $2,500 is twice a normal night, with a bit to spare. After about eight hours it's used up, the job stops, and its team gets a message. It only goes on when somebody says so.",
          "Where customers wait, I wouldn't stop at the budget. There, a person gets a message and decides, because a support chat without answers costs more than the tokens. And both kinds have an earlier alarm: half as much again as usual by this time of day, and at least $100 more. For this job, that's after about six hours."],
      line: "A limit per minute protects the others. Only a budget protects the money." },
    { id: "rule", t: "One typo in a rule, and support is gone five seconds later", red: ["rules", "gate"],
      go: [{ m: "rules>gate:support-chat is 'modle M'", c: "A typo in the rule." },
        { m: "app>gate:support-chat: where is parcel 8817?", c: "A customer asks." },
        { m: "gate>a:To 'modle M'", c: "The gateway obeys the rule." },
        { m: "a!x:There is no such model", c: "The call fails." },
        { m: "app!x:No answer", c: "Support is gone." }],
      ask: "Every new rule is with all six copies after five seconds. That's what we wanted. How do you make sure that a mistake isn't just as fast?",
      a: ["First, nobody saves a rule that has never worked. When Hana presses 'save', the gateway sends a test question to the new model, and one to its substitute. 'modle M' fails right there, and is never saved. A country outside Europe would pass that test, so for a new country, legal has to say yes first.",
          "But a rule can work and still be bad, for example much too slow. So a change first goes to one of the six copies, for two minutes and at least 50 calls. With only two or three calls, chance would decide. Many apps need an hour for that. If that copy has clearly more errors or later first words for this name than the others, the old rule comes back by itself.",
          "In an emergency, there's no time for that. So 'leave provider A', 'block this app' and 'this name can wait' are switches of their own. They're prepared and tried out, skip the two minutes, and are with every copy within five seconds. And every rule has a number, so 'back to 411' is one click, and just as fast."],
      line: "What reaches everyone in five seconds can break everyone in five seconds." },
    { id: "cut", t: "The answer stops in the middle of a sentence", red: ["a", "app"],
      go: [{ m: "a>gate:Your parcel was", c: "The answer begins." },
        { m: "gate>app:Your parcel was", c: "The customer reads it." },
        { m: "a!x:The connection is gone", c: "Nothing more comes." },
        { m: "gate>app:The answer was interrupted", c: "The app is told plainly." }],
      ask: "The customer reads 'Your parcel was', and then nothing more comes. Before the first word, the gateway simply asks B. Why not now?",
      a: ["Because somebody has already read the beginning. B would write an answer of its own, and the second half wouldn't fit the first. So after the first word, the gateway doesn't switch by itself.",
          "What it has to do is say it clearly: 'interrupted', and not a normal end. Otherwise, the app saves half an answer as if it were a whole one. Now the app can take the text away and ask again. A broken answer also counts like a late one. So if it happens to half of them, the next question goes straight to B.",
          "A night job gets its answers in one piece. Nobody has read the first half, so there the gateway asks again by itself. And if the model wanted to use a tool, half of that request must never be carried out. A will probably charge us for the first half, but its own count usually comes with the end of an answer. So our count of the pieces goes into the records."],
      line: "Before the first word you can switch. After it, you can only be honest." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "counters", q: "The counters are down. Do you stop all calls, or let all of them through?",
      weak: "Stop them. Otherwise nobody keeps to the limits.",
      strong: "Neither. If I stop, one small store takes down 120 apps, and we only have four minutes a month. If I let everything through, the night jobs take all the room. So after ten milliseconds without an answer, each of the six copies counts for itself, and gives out a sixth of every limit. That isn't exact, because one copy may have more to do than the others. So some jobs are refused too early. Calls where a customer waits go through until the provider itself says stop. The records still arrive, so I can correct the budgets when the counters are back. And somebody gets a message." },
    { id: "latency", q: "How much time does your gateway add, and how would you prove it?",
      weak: "Almost nothing, because it's written in a fast language.",
      strong: "About five milliseconds: a look into its own memory, a trip to the counter, and a connection to the provider that's already open. The first word takes 600, so the programming language hardly matters. I'd measure two things for each call: the time between the app's question and ours, and the time between a piece coming in and going out. And I'd look at the slowest 1 of 100, not at the average, because one short pause of a copy holds up all its open answers, about 50. What would really hurt is a gateway that collects the whole answer first. Then the first word comes after six seconds." },
    { id: "special", q: "A team wants a feature that only provider A has. Your common format doesn't know it.",
      weak: "We only support what all providers can do. That keeps it simple.",
      strong: "Then that team goes around the gateway, and I've lost the limit and the bill. So there's a common format for what nearly everybody needs: messages, tools, pieces of an answer, numbers of tokens. And next to it there's a field that goes to provider A as it is. The gateway still knows who's calling, counts the tokens, and writes its record. It has a price: B doesn't know that field, so this name has no substitute. The rules say so, and the team decides now what happens when A fails. When a third team needs the same thing, I'd take it into the common format.",
      real: { t: "Uber's gateway copies the format of OpenAI's interface, because so many tools already know it.", u: "https://www.uber.com/us/en/blog/genai-gateway/" } },
    { id: "cache", q: "Many customers ask nearly the same thing. Why don't you save answers and use them again?",
      weak: "Good idea. We compare the meaning, and if it's close enough, we send the saved answer.",
      strong: "'Where's parcel 8812?' and 'Where's parcel 8813?' mean nearly the same, and need different answers. The gateway can't know which small difference matters. So I'd only reuse an answer if the whole call is exactly the same, the team has switched it on, and within one app. That helps jobs that run twice, and does nothing for a chat. What helps a chat is what many providers do: they remember the beginning of a prompt, and charge less when it comes again. That only works if a conversation stays with the same provider. So the 5 of 100 that go to B are chosen by conversation, and not by call." },
    { id: "text", q: "Do you keep the questions and the answers?",
      weak: "Yes, all of them. You never know when you'll need them.",
      strong: "Not by default. The record has numbers: who, which name, which model, how many tokens, how long, and how it ended. That's enough for most questions about money and failures. The texts are full of names and addresses. A store with the texts of 120 apps would be the first thing a thief looks for. A team can switch them on for its own name. Then they're encrypted, stay in Europe if they have to, and are deleted after 14 days. To find mistakes, 1 of 100 is often enough. And I'd check our own error messages, because a failed call easily ends up there with its whole text.",
      real: { t: "Uber's gateway replaces personal data with placeholders before a request leaves the company. Uber says that this costs time and quality.", u: "https://www.uber.com/us/en/blog/genai-gateway/" } },
    { id: "version", q: "The maker of model M brings out version 4. How do you get 120 apps there?",
      weak: "We change it in the rules, and five seconds later everyone has it.",
      strong: "I could, and that's why I'd be careful. A new version answers differently, and a prompt that was perfect can get worse. So each team decides for its own name. First, it runs its test set with both versions. Then 5 of 100 conversations get version 4, and the team compares what counts for it, such as how often customers ask for a person. Then everybody gets it. The gateway makes that easy: two versions behind one name, and a number that says how many go where. My job is to remind them. Two months before version 3 ends, each team that still uses it gets a message." },
    { id: "buy", q: "There are finished gateways. Why would you build one?",
      weak: "Because we have special needs, and it isn't much code.",
      strong: "I'd start with a finished one. The formats of all the providers keep changing, and that's not where I want to spend my time. What I'd test: Does it still work when its own database is down? Does it set aside tokens before a call, or only count afterwards? Does it pass on each piece at once? Can I tell it that some texts have to stay in Europe? If two of those are missing, I'd build the middle myself, and use a library for the formats. If it runs on somebody else's servers, all our texts go through there, so legal has to say yes first." },
    { id: "tools", q: "Next, agents should call tools through the gateway, too, such as 'cancel the order'. What changes?",
      weak: "Not much. A tool is just another provider.",
      strong: "The door, the rules and the records stay. Three things change. A question to a model can be asked twice, but an order shouldn't be cancelled twice. So the gateway only repeats a tool call if the tool says that's safe, or knows a repeated call by its number. Then, it isn't enough to know the app. The tool has to know which customer this is about, and check that itself. And each app only sees the tools it needs, because a model picks the wrong one more easily among 200. I'd also treat what a tool sends back as text from outside, and never as an order." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design with one provider. The rest comes later.",
      strong: "I'd start with five apps. FastAPI passes on the answers piece by piece, and has the only key. Each app gets a pass of its own. The names are in a file in Git, because little changes. Redis sets aside tokens, with a limit per minute and a budget per day for each app. After each answer, a Celery job writes one row into Postgres: who, which model, how many tokens. Two copies behind a load balancer. B is in the file as a substitute, and once a week I'd switch over by hand, as a test. The two kinds of calls come later: five apps don't reach the limit." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a gateway?", "One service that all calls pass through, so that rules, limits and costs can be handled in one place."],
      ["What is a token?", "A piece of a word. Providers limit and charge by tokens."],
      ["Who is Hana?", "The person whose team owns the support app. She decides what 'support-chat' means and sees what it costs."]
    ],
    clarify: [
      ["Which question matters most here?", "Whether somebody is waiting for each answer. It decides who has to wait when there isn't enough."]
    ],
    size: [
      ["Is this a heavy load for a server?", "No. A million calls a day is little. The hard part is sharing the providers' limits."]
    ],
    decide: [
      ["Why not let each app count for itself?", "The limit belongs to the whole company, so only one place can see how much is left."]
    ],
    break: [
      ["Which failure should I mention first?", "A provider going quiet. It shows why there is a second one."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"It is one door to shared models, so the work is limits, failures and costs.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "One door with the keys. Set tokens aside before the call. People who wait go first."]
    ]
  }
});
