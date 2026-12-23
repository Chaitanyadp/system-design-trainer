// Inference serving. The format is described in CLAUDE.md.
{
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const ROUND = [
  { m: "kiran>api:Summarise ticket 4417", c: "Kiran's tool sends ticket 4417 and asks for a summary." },
  { m: "api>batch:Ticket 4417 joins", c: "The <b>batcher</b> takes it into the next round." },
  { m: "batch>model:One round for 85 requests", c: "The model does one round for 85 requests together." },
  { m: "model>batch:85 tokens, one for each", c: "Out comes one more token for each of them." },
  { m: "batch>model:2 have finished, 2 new ones join", c: "Before the next round, finished requests leave and waiting ones take their places." }
];
const PAGES = [
  { m: "batch>model:The next round", c: "The model does another round." },
  { m: "model>pages:4417 needs one more page", c: "Ticket 4417's last page is full." },
  { m: "pages!:Page 138 is yours", c: "It gets a free page, wherever one happens to be." },
  { m: "model>pages:4390 is done, 95 pages back", c: "Another request finishes and gives all its pages back." }
];
const REUSE = [
  { m: "api>batch:Ticket 4418 arrives", c: "The next ticket comes in." },
  { m: "batch>starts:Do you know these 1,600 tokens?", c: "The batcher checks whether the start of this prompt has been read before." },
  { m: "starts>batch:Yes, here are their pages", c: "It has. The work for those tokens is still in memory." },
  { m: "batch>model:Read only the other 400", c: "So the model only reads the new part, the ticket itself." },
  { m: "model>pages:Pages for those 400", c: "Only the new part needs new pages." }
];
const ROUTE = [
  { m: "api>router:Ticket 4418", c: "A ticket arrives, and the <b>router</b> has to pick a copy." },
  { m: "router>batch:Copy A, you know this start", c: "It sends it to copy A, which has read these instructions before." },
  { m: "api>router:Ticket 4419", c: "The next ticket arrives." },
  { m: "router>more:A is full, so you take it", c: "A has a long line now. Another copy reads the start once, and knows it from then on." }
];
const BITES = [
  { m: "router>batch:A contract of 30,000 tokens", c: "A very long prompt arrives." },
  { m: "batch>model:200 of them, plus a normal round", c: "The model reads only 200 of its tokens, together with one round of writing." },
  { m: "model>batch:85 tokens, as usual", c: "The 85 running answers each get their next token." },
  { m: "batch>model:200 more, plus a normal round", c: "In the next round it reads the next 200." },
  { m: "model>batch:85 tokens, as usual", c: "And so on. Nobody else notices the giant." }
];
const CLASSES = [
  { m: "night>api:5 million old tickets", c: "A night job sends old tickets that only have to be done by six in the morning." },
  { m: "kiran>api:Ticket 4420", c: "Meanwhile Kiran's tool sends a ticket for a customer who is on the phone." },
  { m: "api>line:4420 is live", c: "It goes into the waiting line, marked as <b>live</b>: somebody is waiting for it." },
  { m: "line>router:4420 goes first", c: "Live requests are taken before night work." },
  { m: "line>router:An old ticket, if there's room", c: "Night work gets only the places that would stay empty." }
];
const AHEAD = [
  { m: "line>scaler:Live requests fill 70%, rising", c: "The scaler sees how much of the room live requests are using." },
  { m: "line!:Last Monday it grew 5 times", c: "It also knows what happened at this time last week." },
  { m: "scaler>more:3 more copies before 9:30", c: "So it starts three copies now, before they're needed." },
  { m: "line>router:Night work steps aside", c: "If the rush is bigger than expected, night work gives up its places." }
];
const BITS = [
  { m: "model!:The model is now 70 GB, not 140", c: "Each of the model's numbers takes half the space." },
  { m: "batch>model:A round now takes 15 ms", c: "There's less to fetch, so each round is faster." },
  { m: "model>batch:110 tokens in one round", c: "And more requests fit into it." },
  { m: "pages!:70 GB more room for requests", c: "The memory that the model no longer needs holds running requests." }
];

CASE({
  id: "serving",
  name: "Inference serving",
  prompt: "Design the service that runs a large language model for the teams of a company: they send a prompt, and the answer comes back quickly, word by word, with as few GPUs as possible.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,
  top: 40,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What does 'quickly' mean?", key: true,
      a: "The first token within one second for 95 out of 100 requests, and then 30 tokens a second for each of them. A token is about three quarters of a word.",
      why: "These are two different promises, and they compete for the same GPU. The first is about reading the prompt, the second about writing the answer." },
    { q: "Which GPUs should I plan with?", key: false,
      a: "80 GB of memory each. Tell me if another kind would change your answer.",
      why: "A GPU is the chip that runs the model. You need this number for the sums, but the design around them stays the same." },
    { q: "What do the requests look like?", key: true,
      a: "About 2,000 tokens in and 200 out. One in a thousand is up to 30,000 long. Most prompts start with something we've read before: a team's instructions, or an earlier part of a chat.",
      why: "Three things follow. There's ten times more reading than writing, one very long prompt can hold up everybody, and work on a repeated start can be reused." },
    { q: "Is somebody waiting for every answer?", key: true,
      a: "No. About a third of the work only has to be done by six in the morning.",
      why: "So some requests can step aside for others. If all of them came at the busiest hour, you'd need half as many copies again." },
    { q: "Do we also train models here?", key: false,
      a: "No, that's done somewhere else.",
      why: "Training (making the model learn) needs a very different design. Leave it out." },
    { q: "How big is the model?", key: true,
      a: "70 billion numbers, two bytes each, so 140 GB. One copy runs on four GPUs.",
      why: "Loading 140 GB takes minutes. And the memory that the model leaves free limits how many requests can run at once." },
    { q: "How does the load change over the day?", key: true,
      a: "At peak, 200 live requests a second. At four in the morning it's a fifth of that. A new copy of the model needs four minutes to start.",
      why: "If you wait until you need a copy before you start one, you're four minutes late." },
    { q: "Should I write the engine that runs the model myself?", key: false,
      a: "Would you?",
      why: "Good ones are free, such as vLLM. The interviewer wants to hear what happens inside one, and what you'd build around it." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Reading decides how many GPUs you need",
    intro: "A GPU does two kinds of work: it reads new prompts, and it writes answers one token at a time. In every second it has to share its time between the two. Move the last slider to 80% and watch the number of GPUs.",
    inputs: [
      { k: "rps", label: "Requests arriving per second", min: 10, max: 1000, step: 10, val: 200, f: v => N(v) },
      { k: "tin", label: "Tokens in a prompt", min: 500, max: 20000, step: 500, val: 2000, f: v => N(v) },
      { k: "out", label: "Tokens in an answer", min: 50, max: 2000, step: 50, val: 200, f: v => N(v) },
      { k: "same", label: "Share of each prompt that can be reused", min: 0, max: 95, step: 5, val: 0, f: v => v + "%" }
    ],
    // One copy, each second: 30 rounds of 20 ms for writing, 400 ms for reading at 15,000 tokens a second. 150 GB for running requests, 320 KB a token. A fifth of both stays free.
    out: [
      { f: v => N(Math.ceil(v.rps / (0.8 * Math.min(6000 / (v.tin * (100 - v.same) / 100), 150e6 / 320 / (v.tin + v.out) / (0.5 + v.out / 30))) - 1e-9)), t: "copies of the model" },
      { f: v => N(4 * Math.ceil(v.rps / (0.8 * Math.min(6000 / (v.tin * (100 - v.same) / 100), 150e6 / 320 / (v.tin + v.out) / (0.5 + v.out / 30))) - 1e-9)), t: "GPUs, with four for each copy" },
      { f: v => ABOUT(v.rps * (0.5 + v.out / 30)), t: "requests running at the same moment" }
    ],
    say: v => { const n = r => Math.ceil(v.rps / (0.8 * Math.min(6000 / (v.tin * (100 - r) / 100), 150e6 / 320 / (v.tin + v.out) / (0.5 + v.out / 30))) - 1e-9), read = v.tin * (100 - v.same) / 100, mem = 6000 / read > 150e6 / 320 / (v.tin + v.out) / (0.5 + v.out / 30), c = x => `${N(x)} ${x === 1 ? "copy" : "copies"}`;
      return `A copy writes in rounds, and each round gives every running request one token. 30 rounds a second at 20 milliseconds each take 600 of every 1,000 milliseconds. The other 400 are left for reading. At 15,000 tokens a second, that's 6,000 tokens. ${mem ? `But here the memory runs out first. If I keep a fifth of it free, ${N(v.rps)} requests a second need ${c(n(v.same))}, or ${N(4 * n(v.same))} GPUs.` : `Our ${N(v.rps)} requests a second bring ${ABOUT(v.rps * read)} tokens a second${v.same ? " that haven't been read before" : ""}. I'd only plan with 4,800 for each copy, so that a sudden jump still fits. That's ${c(n(v.same))}, or ${N(4 * n(v.same))} GPUs.`}${v.same < 80 && n(80) < n(v.same) ? ` If 80% of each prompt could be reused, it would be ${c(n(80))}.` : ""}`; },
    more: v => [
      `Running requests also need memory: about 320 KB for every token they've read or written, with a model of this size. At ${N(v.tin + v.out)} tokens that's ${((v.tin + v.out) * 320 / 1e6).toFixed(1)} GB for each request. One copy has about 150 GB free for this, so ${N(Math.floor(150e6 / 320 / (v.tin + v.out)))} of them fit.`,
      `Averages hide the giants. If one prompt in a thousand has 30,000 tokens, that adds ${ABOUT(v.rps * 30)} tokens a second to read. If three in a hundred do, it adds ${ABOUT(v.rps * 900)}. So I'd always ask how many there are.`,
      "Where do the 20 milliseconds per round come from? In every round the four GPUs fetch from their memory the whole model, 140 GB, and all they remember about 85 requests, 60 GB. At 10 GB a millisecond, that takes 20. And the 150 GB are what's left of the 320 GB on four GPUs after the model and some room to work in.",
      "The 10 GB a millisecond, the 15,000 tokens a second for reading and the 150 GB are examples. I'd measure all three on my own GPUs before I order any."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "kiran", k: "caller", c: 0, r: 1, t: ["Kiran's", "tool"], s: "sends tickets", from: 0 },
    { id: "api", k: "service", c: 1, r: 1, t: ["Model", "API"], from: 0 },
    { id: "model", k: "worker", c: 5.2, r: 1, t: ["Model on", "4 GPUs"], from: 0 },
    { id: "more", k: "worker", c: 4.2, r: 0, t: ["Other", "copies"], s: "like copy A", from: 0 },
    { id: "batch", k: "service", c: 4.2, r: 1, t: ["Batcher"], from: 1 },
    { id: "pages", k: "store", c: 5.2, r: 2.15, t: ["Memory", "pages"], s: "per request", from: 2 },
    { id: "starts", k: "store", c: 4.2, r: 2.15, t: ["Kept", "starts"], s: "already read", from: 3 },
    { id: "router", k: "service", c: 3, r: 1, t: ["Router"], s: "picks a copy", from: 4 },
    { id: "line", k: "queue", c: 2, r: 1, t: ["Waiting", "line"], s: "live goes first", from: 6 },
    { id: "night", k: "caller", c: 0, r: 2.15, t: ["Night", "jobs"], s: "nobody waits", from: 0 },
    { id: "scaler", k: "service", c: 5.2, r: 0, t: ["Scaler"], s: "starts copies", from: 7 }
  ],
  frames: [{ id: "copy", over: ["batch", "model", "pages", "starts"], from: 1 }],
  edges: [
    ["kiran", "api"], ["api", "model", { to: 0 }], ["api", "more", { r: "vh", to: 3 }],
    ["api", "batch", { to: 3 }], ["batch", "model"], ["model", "pages"], ["batch", "starts"],
    ["api", "router", { to: 5 }], ["router", "batch"], ["router", "more", { r: "hvh" }],
    ["api", "line"], ["line", "router"], ["night", "api", { r: "hv" }],
    ["line", "scaler", { r: "over", my: 30 }], ["scaler", "more"]
  ],
  notes: [
    { n: "copy", from: 1, t: "copy A" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    kiran: { job: "A tool of the support team. For every ticket it sends 1,600 tokens of instructions, always the same, and then 400 tokens of the ticket." },
    night: { job: "Work that nobody is waiting for, such as sorting 5 million old tickets by six in the morning. It ticks off what's done, so after a failure it only sends the rest." },
    api: { job: "The door to the service. It checks who's asking, counts tokens for each team, and passes the answer on word by word. It keeps the text until the answer is done.",
      gone: "Another API server takes over. Answers that were running through this one start again.", hurts: ["kiran"] },
    line: { job: "Holds requests until a copy has room. Live ones go first, and teams take turns.",
      gone: "At busy times, the biggest sender takes everything, and everyone else waits behind it.", hurts: ["kiran", "batch"] },
    router: { job: "Picks the copy that can send the first token soonest. It knows roughly which copy has which start, and how much each one still has to read.",
      gone: "Requests go to the copies in turn. Most starts have to be read again.", hurts: ["batch", "starts"] },
    batch: { job: "Decides before every round who's in it: who joins, who's finished, and how much of a new prompt gets read. When it gets tight, night work leaves first.",
      gone: "The GPU works on one request at a time, and most of its power is wasted.", hurts: ["model"] },
    model: { job: "Reads prompts, and writes one token for every running request in each round. Four GPUs work on it together." },
    pages: { job: "The memory for what the model has to remember about every running request. It's handed out in pages of 16 tokens.",
      gone: "Each request has to reserve room for the longest possible answer, and only a few fit.", hurts: ["model"] },
    starts: { job: "The pages of prompt starts that have already been read, kept in case the same start comes again. They use the same memory as running requests, so they're the first to go.",
      gone: "Every prompt is read from its first word. That's five times as much to read.", hurts: ["batch", "model"] },
    more: { job: "Copies just like copy A. Each has its own memory, and knows only the starts it has seen itself." },
    scaler: { job: "Starts copies before they're needed, using last week's pattern and today's trend. At night it keeps enough of them to finish the night work.",
      gone: "Somebody has to start copies by hand, or we pay for the peak all night.", hurts: ["more"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One request at a time", step: 0, on: ["kiran", "api", "model"],
      say: "A language model reads a <b>prompt</b> and then writes the answer one <b>token</b> (a small piece of a word) at a time. Kiran's support tool wants a summary of ticket 4417. In this first version, the model works on one request at a time.",
      go: [{ m: "kiran>api:Summarise ticket 4417", c: "Kiran's tool sends the request." },
        { m: "api>model:Ticket 4417", c: "The API hands it to the model." },
        { m: "model!:Reads it, then writes token by token", c: "The model reads the prompt, then writes 70 tokens a second." },
        { m: "api!x:All other requests have to wait", c: "Everybody else waits until this answer is finished." }],
      why: "For every single token, the GPU has to fetch the whole model, 140 GB, from its memory. Doing that for just one request wastes almost all of the chip's power.",
      tell: "Serving one request at a time is bound by memory bandwidth, and leaves most of the GPU idle.",
      m: ["Tokens a second from one copy", "70"] },
    { t: "Everyone shares a round", step: 1, on: ["batch"],
      say: "Once the model has been fetched, it can work out a token for many requests in the same pass. Such a pass is called a <b>round</b>. A new part, the <b>batcher</b>, decides before every round which requests are in it. Each answer needs 30 tokens a second, so there are 30 rounds a second, and the time left over is for reading.",
      go: ROUND,
      why: "A round with 85 requests takes 20 milliseconds instead of 14 for one. A little slower for each, but far more comes out in total.",
      tell: "I use continuous batching: after every step, finished requests leave the batch and waiting ones join.",
      m: ["Tokens a second from one copy", "2,550"] },
    { t: "Memory in small pages", step: 2, on: ["pages"],
      say: "While it writes, the model has to remember something about every token it has read or written. This memory is called the <b>KV cache</b>. Nobody knows how long an answer will get, so the memory is handed out in <b>pages</b> of 16 tokens, one at a time.",
      go: PAGES,
      why: "A request only holds what it actually uses, so far more requests fit on the same GPUs.",
      tell: "The KV cache is allocated in fixed-size blocks, much like virtual memory in an operating system.",
      m: ["Memory that ticket 4417 uses", "0.7 GB"] },
    { t: "The start is already known", step: 3, on: ["starts"],
      say: "1,600 of the 2,000 tokens are Kiran's instructions, the same for every ticket. What the model worked out for them last time is still in its pages. Keeping and reusing that is called <b>prefix caching</b>.",
      go: REUSE,
      why: "The model only has to read the ticket itself, so there's five times less reading to do.",
      tell: "I keep the KV blocks of common prompt prefixes and reuse them on an exact match.",
      m: ["Tokens to read", "400, not 2,000"] },
    { t: "Send it to a copy that knows", step: 4, on: ["router", "more"],
      say: "One copy of the model isn't enough for 200 requests a second, so there are 17. Without reusing starts, it would take 84. Each one only knows the starts it has seen itself. A <b>router</b> picks the copy for each request.",
      go: ROUTE,
      why: "A ticket usually goes to a copy that already knows its start. When that one is too busy, the start spreads to a second copy.",
      tell: "Routing is prefix-aware and load-aware: the copy with the shortest expected time to first token wins.",
      m: ["Copies we need", "17, not 84"] },
    { t: "A giant prompt in small bites", step: 5, on: [],
      say: "Someone sends a contract of 30,000 tokens. Reading it in one go would stop everyone else for two seconds. So the model reads only 200 of its tokens with each round. Meanwhile the router sends new tickets to other copies.",
      go: BITES,
      why: "At 30 rounds a second, each has 33 milliseconds, and writing takes 20. The 13 left over are just enough to read 200 tokens. So the other answers keep coming at their usual speed.",
      tell: "I use chunked prefill, so one long prompt can't stall the requests that are already generating.",
      m: ["Pause for the 85 others", "None"] },
    { t: "Night work makes room", on: ["line", "night"],
      say: "5 million old tickets have to be sorted by tomorrow morning, and nobody is waiting for them. A <b>waiting line</b> in front of the router knows two kinds of work: live and night.",
      go: CLASSES,
      why: "The GPUs stay busy day and night, and Kiran's ticket never waits behind old ones.",
      tell: "I have priority classes: interactive traffic first, batch work fills the spare capacity.",
      m: ["Night jobs in front of Kiran", "0"] },
    { t: "Start copies before the rush", on: ["scaler"],
      say: "A new copy needs four minutes to load the model. Waiting until there's a line would be too late. So a <b>scaler</b> starts copies before Monday's rush, a few at a time: from 12 at four in the morning to 17 by ten. At night it keeps enough copies to finish the night work by six.",
      go: AHEAD,
      why: "One Monday looks much like the last one, so most of the rush can be seen coming.",
      tell: "Because cold starts take minutes, I scale predictively from past traffic and correct with the current trend.",
      m: ["Copies at 4:00 and at 10:00", "12 and 17"] },
    { t: "Half the size", on: [],
      say: "Next, each of the model's numbers is stored in 8 bits instead of 16. This is called <b>quantization</b>. There's 70 GB less to fetch in every round. Each team tried it on its own test set first, and the answers were still good.",
      go: BITS,
      why: "Less to fetch means shorter rounds, and more free memory means more requests in each. 30 rounds now take 450 milliseconds instead of 600, leaving 550 for reading instead of 400. So 13 copies do the work of 17.",
      tell: "I quantize the weights to 8 bits, after checking quality on each team's evaluation set.",
      m: ["Copies at 10:00", "13"] },
    { t: "The first token", on: [],
      say: "Now follow ticket 4421 through the finished design. The clock runs from the moment Kiran's tool sends it until the first token comes back. We've promised one second.",
      go: [{ m: "kiran>api:Summarise ticket 4421", c: "Kiran's tool sends the ticket." },
        { m: "api>line:4421, marked live", c: "The API puts it into the waiting line." },
        { m: "line>router:4421 goes next", c: "It waits a tenth of a second for its turn." },
        { m: "router>batch:This copy knows the start", c: "The router picks a copy that has read Kiran's instructions." },
        { m: "batch>model:Read the 400 new tokens in two bites", c: "Only the ticket itself has to be read." },
        { m: "model>batch:The first token is ready", c: "The second bite already produces the first token." },
        { m: "api>kiran:The customer...", c: "Kiran sees the first word after a quarter of a second." }],
      why: "A quarter of a second leaves plenty of room inside the promised second, even when the line is longer.",
      tell: "Time to first token is queueing time plus prefill time, and prefix reuse keeps the prefill short.",
      m: ["Time to the first token", "0.25 seconds"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "batch", short: "Share the GPU",
      ask: "One copy of the model can work on many requests at the same time. How do you group them?",
      opts: [
        { t: "One request at a time", red: ["model", "api"],
          go: ["kiran>api:Summarise ticket 4417", "api>model:Ticket 4417", "model!:Writes 70 tokens a second", "api!x:199 others are waiting"],
          fx: "This is the fastest answer for whoever is first. But in every round the GPU has to fetch the whole model from its memory, 140 GB, to work out a single token. That takes 14 milliseconds. In 20, it could work out one for each of 85 requests." },
        { t: "Collect 32 requests, run them together, then take the next 32", red: ["model", "kiran"],
          go: ["api>model:A group of 32 requests", "model!:31 of them are finished", "model!x:Waits for the longest one", "kiran!x:Still waiting in line"],
          fx: "This is much better, and for night work it's fine. But answers have very different lengths. One long answer keeps 31 finished places empty, and everyone who came later waits until the whole group is done." },
        { t: "After every round, finished ones leave and new ones join", best: true,
          go: ROUND,
          fx: "A round writes one token for everyone. After each one, the batcher looks again: who's finished, and who's waiting? So no place stays empty, and nobody waits for a stranger's long answer. This is <b>continuous batching</b>." }
      ],
      beats: [
        "Every round has to read the whole model from the GPU's memory, whether it's for one request or for 85.",
        "I'd use an engine that regroups after every round, such as vLLM. Finished requests leave at once, and new ones take their places. It's called continuous batching.",
        "The more requests share a round, the longer it takes. So each single answer gets slower: 30 tokens a second instead of 70. I'd set the limit there, because 30 is what we promised.",
        "For work that only has to be done by morning, I'd fill the rounds as far as the memory allows."
      ],
      real: { t: "The 2022 paper behind this idea, Orca, ran a model the size of GPT-3. It got 36.9 times as much done as the system it was compared with, and each request was just as fast.", u: "https://www.usenix.org/conference/osdi22/presentation/yu" } },

    { id: "pages", short: "Hand out memory",
      ask: "A running request needs memory for all its tokens so far, and nobody knows how long its answer will get. How much do you set aside for it?",
      opts: [
        { t: "Enough for the longest request we allow", red: ["model", "batch"],
          go: ["api>batch:Ticket 4417", "batch>model:Set aside room for 32,000 tokens", "model!:4417 only uses 2,200", "model!x:Memory is full after 14 requests"],
          fx: "Nobody ever runs out. But an average request uses 2,200 of its 32,000 places. So the memory is full after 14 requests, and more than nine tenths of it stays empty." },
        { t: "Enough for an average request", red: ["model"],
          go: ["batch>model:Set aside room for 2,200 tokens", "model!:4417 needs token number 2,201", "model!x:No gap is big enough to move it to"],
          fx: "Many fit. But a lot of answers are longer than the average, and they'd run into their neighbour's memory. Moving one is quick, but it needs a bigger piece. The free memory lies in small gaps all over the place. So an answer has to stop, although there's enough room in total." },
        { t: "Small pages, handed out as the answer grows", best: true,
          go: PAGES,
          fx: "A page holds 16 tokens. A request gets a new one when its last one is full, wherever there's room, and gives them all back at the end. So almost nothing is wasted, and about 210 average requests would fit." }
      ],
      beats: [
        "This memory decides how many requests can run at once, and nobody knows an answer's length beforehand.",
        "I'd hand it out in small pages, the way an operating system does. Each request keeps a list of its pages, so they don't have to lie next to each other.",
        "The price is that memory can now run out in the middle of an answer. Then the newest request gives its pages back and is worked out again later. So I'd stop letting new ones in when running requests fill 90% of it.",
        "If every answer had the same length, such as a yes or a no, I'd reserve exactly that and keep it simple."
      ],
      real: { t: "In 2023, the team behind vLLM measured how much of this memory held real tokens. In earlier systems it was 20 to 38%, and with pages it was 96%.", u: "https://arxiv.org/abs/2309.06180" } },

    { id: "reuse", short: "Don't read it twice",
      ask: "For every ticket, Kiran's tool sends 2,000 tokens. 1,600 of them are the same instructions each time. What do you do about that?",
      opts: [
        { t: "Nothing. Reading is fast", red: ["model", "batch"],
          go: ["api>batch:Ticket 4417", "batch>model:Read all 2,000 tokens", "api>batch:Ticket 4418", "batch>model:Read all 2,000 tokens again", "model!x:No time left for writing"],
          fx: "One prompt takes 0.13 seconds to read, so it looks harmless. But 200 requests a second are 400,000 tokens to read. That needs 84 copies of the model, and most of them read the same instructions over and over." },
        { t: "Keep finished answers, and reuse one for a similar question", red: ["api", "kiran"],
          go: ["kiran>api:Ticket 4418", "api!:This looks a lot like 4417", "api>kiran:Here's the summary of 4417", "kiran!x:That's the wrong ticket"],
          fx: "For exactly the same question it's perfect, and nearly free. But no two tickets are the same. And an answer to a question that's only similar can be wrong without anybody noticing." },
        { t: "Keep what the model worked out for the shared start", best: true,
          go: REUSE,
          fx: "The pages for the first 1,600 tokens are still there from the last ticket. So the model only reads the 400 new ones. That's five times less reading, and 17 copies instead of 84." }
      ],
      beats: [
        "Reading prompts decides how many copies we need, and most of each prompt is the same as last time.",
        "I'd keep the pages of a prompt after its answer is done, and find them again by their exact text, from the first token on. When memory gets tight, the ones that nobody has used for the longest time go first.",
        "It only works if the start is the same to the last letter. So teams have to put what never changes first, and the ticket last. And starts are only shared within a team, because a faster answer would tell a stranger what others have asked.",
        "If every prompt differed from its first word, as when translating documents, I'd have to plan with 84 copies."
      ],
      real: { t: "You can see the saving in price lists. On Anthropic's API, input that can be reused costs a tenth of the normal price or less.", u: "https://platform.claude.com/docs/en/build-with-claude/prompt-caching" } },

    { id: "route", short: "Pick a copy",
      ask: "You run 17 copies now, and each one only knows the starts it has seen itself. Which copy gets the next request?",
      opts: [
        { t: "They take turns", red: ["more", "starts"],
          go: ["kiran>api:Part 9 of a long chat", "api>more:It's your turn", "more!x:This copy has never seen the chat"],
          fx: "Everyone gets the same number of requests, and for most web servers I'd do just that. A start as popular as Kiran's is soon known everywhere, too. But there are thousands of others, such as long chats, and a copy has room for about 200. By turns, a chat lands where nobody knows it." },
        { t: "The same start always goes to the same copy", red: ["batch", "model"],
          go: ["kiran>api:40 tickets a second", "api>batch:All 40 go to copy A", "batch!x:Copy A can only take 12", "more!:The others have nothing to do"],
          fx: "The start is always there. But on Monday mornings, Kiran's tool alone sends 40 requests a second, and all of them begin the same way. One copy can take about 12. So copy A drowns while the others sit idle." },
        { t: "The one that knows the start, unless its line is too long", best: true,
          go: ROUTE,
          fx: "The router keeps a rough list of which copy has seen which start, and how long each line is. When copy A is full, copy B reads the start once, and knows it from then on. So popular starts spread by themselves." }
      ],
      beats: [
        "A copy that knows the start has five times less to read. But waiting in a long line costs more than that saves.",
        "I'd estimate for each copy when it could send the first token: its line, plus what it still has to read. The lowest number wins.",
        "The price is that the router needs fresh news from 17 copies several times a second, and it's always a little out of date. So in between it counts what it has sent itself, and a copy can still answer \"I'm full\".",
        "With two or three copies, or with prompts that never repeat, I'd simply pick the shortest line."
      ] },

    { id: "long", short: "A giant prompt", touch: ["batch"],
      ask: "Someone sends 30,000 tokens. Reading them takes two seconds. What happens to the 85 answers that are being written?",
      opts: [
        { t: "Read it all at once, then carry on", red: ["model", "kiran"],
          go: ["router>batch:A contract of 30,000 tokens", "batch>model:Read all of it now", "model!:Reading for 2 seconds", "kiran!x:The answer on screen stands still"],
          fx: "The new request gets its first token as early as possible. But for two seconds nobody else gets any. With one giant in every thousand prompts, that's 85 frozen answers every five seconds." },
        { t: "Refuse prompts over 8,000 tokens", red: ["api", "kiran"],
          go: ["kiran>api:A contract of 30,000 tokens", "api>kiran:Sorry, that's too long"],
          fx: "It protects everyone else, and a limit somewhere is right. But contracts, log files and long chats are a real need here. Teams would cut them into pieces themselves, and send more in total." },
        { t: "Read it in small bites, one with each round", best: true,
          go: BITES,
          fx: "Each round leaves 13 milliseconds, enough for 200 tokens. So the 85 answers run on as if nothing had happened. The giant takes five seconds instead of two, and needs every bite of this copy. So new tickets go to other copies in the meantime." }
      ],
      beats: [
        "Reading and writing share the same GPU, and one long read stops everyone who's waiting for a token.",
        "I'd cut prompts into bites of about 200 tokens, and put one into each round. That's called chunked prefill.",
        "The price is that the giant waits five seconds for its first token, not two. And it takes every bite, so the router counts it as a long line and sends new tickets elsewhere. That's fine for one prompt in a thousand.",
        "At three in a hundred, the giants would need twice as much reading as everything else. Then I'd read them on separate copies and hand their memory over to the ones that write. That's gigabytes for each request, so it needs a very fast network."
      ],
      real: { t: "A 2024 paper, DistServe, goes all the way and gives reading and writing their own GPUs. It reports up to 7.4 times lower cost for each request while the speed promises are kept.", u: "https://arxiv.org/abs/2401.09670" } },

    { id: "first", short: "Who goes first",
      ask: "It's 10:00. Live requests arrive together with old tickets that have time until six tomorrow morning, and it's more than fits. Who goes first?",
      opts: [
        { t: "First come, first served", red: ["router", "kiran"],
          go: ["night>api:3 million old tickets are left", "api>router:All 3 million, in order", "kiran>api:Ticket 4417", "kiran!x:3 million tickets are in front"],
          fx: "It's fair, and easy to explain. But nobody is waiting for the old tickets, and Kiran has a customer on the phone. One big job in front makes everyone wait." },
        { t: "Separate copies for live work and for night work", red: ["more"],
          go: ["kiran>api:Ticket 4417", "api>router:This one is live", "router>batch:To a live copy", "night>api:Not before tonight", "more!x:A fifth of the room is always empty"],
          fx: "Neither can disturb the other, and that's worth a lot. You could even hand copies over every evening. But live traffic jumps, so the live side has to keep a fifth of its room free all day. That stays empty here, although half of the night work would fit into it." },
        { t: "One line with two classes. Night work takes what's left", best: true,
          go: CLASSES,
          fx: "Live requests go first. Night work only gets places that would stay empty, and gives them back when a live request needs one. So the GPUs are busy around the clock, and Kiran doesn't feel it." }
      ],
      beats: [
        "A third of the work can wait until morning, and at night the live traffic leaves a lot of room.",
        "I'd put one line with two classes in front of the router. Live goes first, and night work fills the gaps. Every team also has a limit, counted in tokens and not in requests, because one request can be a hundred times larger than another.",
        "Night work that's pushed out has to be read again later. And if the nights get full, it isn't done by six. So as its deadline gets closer, it moves up.",
        "If one team paid for a firm promise, I'd give it copies of its own."
      ] },

    { id: "scale", short: "Start copies in time",
      ask: "At 10:00 the live load is five times what it was at 4:00, and a new copy needs four minutes to start. When do you start one?",
      opts: [
        { t: "When the GPUs are more than 80% busy", red: ["model", "more"],
          go: ["model!:At 4:00 they're 98% busy", "model!:At 10:00 they're 98% busy", "model!x:The number tells you nothing"],
          fx: "For web servers this is the usual signal. But a GPU counts as busy whenever it works on anything, with five requests as much as with 85. And our night work keeps it busy on purpose." },
        { t: "When people are waiting in the line", red: ["line", "kiran"],
          go: ["line!:Some requests are waiting", "line!:A new copy is starting", "line!x:4 minutes later, 9,600 are waiting"],
          fx: "It measures the right thing, but too late. The new copy is only there after four minutes. If 40 requests a second don't fit, 9,600 are waiting by then." },
        { t: "By last week's pattern and today's trend, with night work as a cushion", best: true,
          go: AHEAD,
          fx: "One Monday looks much like the last, so copies start before the rush. The scaler doesn't ask how busy a GPU is. It watches how much of the room the live requests take, and how much night work is left until six. If there's a surprise, night work gives up its places within a second." }
      ],
      beats: [
        "A new copy has to find four free GPUs and load 140 GB first. So every signal that says \"now\" comes four minutes late.",
        "I'd start copies by last week's pattern, and correct that with today's trend. If live requests will fill 80% of our room within ten minutes, the next copy starts now. And at night I keep as many as the night work needs to be done by six.",
        "We pay for copies that turn out to be early. And when a surprise is bigger than the night work can make room for, some live requests do wait.",
        "If a copy started in ten seconds, I'd simply follow the line."
      ] },

    { id: "bits", short: "Do more with less", touch: ["model", "pages"],
      ask: "At peak, 17 copies keep 68 GPUs busy. How do you get the same work out of fewer?",
      opts: [
        { t: "Give everyone a smaller model", red: ["model", "kiran"],
          go: ["batch>model:Use 8 billion numbers, not 70", "model>batch:A quick summary", "kiran!x:It missed that a refund was asked"],
          fx: "This saves by far the most, and for easy tasks I'd offer it. But many teams use this one model, and some of them would get worse answers overnight. They'd hear about it from their customers." },
        { t: "Let a small model guess ahead, and the large one check", red: ["model", "batch"],
          go: ["batch!:A small model guesses 4 tokens", "batch>model:Are these 4 right?", "model!x:2 were wrong, that work is wasted"],
          fx: "It's clever: the answers stay the same, and a single one can come twice as fast. This is called <b>speculative decoding</b>. But checking guesses that turn out wrong is extra work. That's fine while GPUs have time to spare, and at our peak they don't." },
        { t: "Store the model's numbers in 8 bits instead of 16", best: true,
          go: BITS,
          fx: "Every round has 70 GB less to fetch, so in our example it drops from 20 to 15 milliseconds, even with 110 requests in it. That leaves 550 milliseconds of each second for reading instead of 400. So 13 copies do the work of 17." }
      ],
      beats: [
        "In every round the GPUs fetch the model, 140 GB, and all they remember about 85 requests, 60 GB. The model is the bigger part, so I'd start there.",
        "I'd store it in 8 bits, and compare the answers on each team's own test set before that team moves. If a team loses quality, it stays on 16.",
        "The price is that rounding loses a little, and it shows first where precision counts, such as long calculations. And as long as one team stays on 16, I run two versions, each with its own copies and its own kept starts.",
        "If single answers had to be faster, and the GPUs had time to spare, I'd add the small model that guesses ahead."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "full", t: "Memory runs out in the middle of 200 answers", red: ["pages", "model"],
      go: [{ m: "model>pages:4417 needs one more page", c: "A running answer needs another page." },
        { m: "pages!x:No free page is left", c: "There isn't one." },
        { m: "batch!:Night job 4502 steps aside", c: "The batcher stops a night job." },
        { m: "pages!:150 pages are free again", c: "Its pages are free for others." },
        { m: "batch>model:The next round", c: "The others carry on." },
        { m: "batch>model:Later: read 4502 once more", c: "When there's room again, the night job is read in again." }],
      ask: "Nobody did anything wrong. Many answers just got very long at the same time. What happens to them?",
      a: ["<b>First, the kept starts go.</b> They're only there to save time, so the ones that nobody has used lately can be dropped at once.",
        "<b>Then somebody steps aside:</b> a night job first, and only then the newest live request. The others get its pages, and the text it has so far is kept. When there's room again, the model reads its prompt and that text, and carries on. A live reader sees a pause, not an error.",
        "<b>If it happens often, we let in too many.</b> So the batcher takes no new requests when running ones fill 90% of the memory. Kept starts don't count, because they can go at any time. And every team sets a limit for the length of its answers."],
      line: "One request steps aside, so that 199 others don't have to.",
      real: { t: "The 2023 paper on vLLM describes both ways: move the pages to the computer's normal memory for a while, or throw them away and work them out again.", u: "https://arxiv.org/abs/2309.06180" } },
    { id: "clock", t: "A team puts the ticket number into the first line of its prompt", red: ["starts", "model"],
      go: [{ m: "kiran>api:\"Ticket 4430. You are...\"", c: "The prompt now begins with the ticket number." },
        { m: "router>batch:Ticket 4430", c: "The router sends it to a copy." },
        { m: "batch>starts:Do you know this start?", c: "The batcher looks for the start." },
        { m: "starts>batch:No, never seen it", c: "The very first words are new, so nothing matches." },
        { m: "batch>model:Read all 2,000 tokens", c: "Everything has to be read." },
        { m: "model!x:No time left for writing", c: "And with every ticket like this, the GPU falls behind." }],
      ask: "You changed nothing. But the first token now takes four seconds instead of a quarter of one. Where do you look?",
      a: ["<b>At how much of each prompt is reused,</b> for each team. Kiran's team fell from 80% to zero, in the same minute as its release. That number belongs at the top of the dashboard.",
        "<b>The cause:</b> every prompt now differs from the first line on, and nothing after a difference can be reused. The same traffic suddenly needs five times as much reading.",
        "<b>The fix</b> is one line: the number moves to the end of the prompt. Until then, the team's limit helps. It counts the tokens that really have to be read, so this team waits, and the others don't."],
      line: "What never changes comes first, and what always changes comes last." },
    { id: "dead", t: "A GPU fails, and copy A goes down with 110 running answers", red: ["batch", "model", "pages", "starts"],
      go: [{ m: "model!x:A GPU reports an error", c: "One of copy A's four GPUs fails." },
        { m: "api!:No token from A for a whole second", c: "The API notices that nothing is coming back." },
        { m: "router!:Copy A is gone", c: "The router stops sending to it." },
        { m: "api>line:4417, with its 90 tokens so far", c: "The API puts each unfinished request back into the line, with the text it has." },
        { m: "line>router:4417 goes again", c: "It's taken again." },
        { m: "router>more:You take 4417", c: "Another copy gets it." },
        { m: "more!:Reads it all, and carries on", c: "That copy reads prompt and text, and continues the answer." }],
      ask: "What do the 110 people see, and what do the other copies feel?",
      a: ["<b>The text so far is safe,</b> because the API has passed it on token by token and kept it. A broken GPU often just hangs. So when a copy sends nobody a token for a whole second, the API gives up on it. Each request goes to another copy together with its text, and carries on after a few seconds.",
        "<b>The other 12 copies feel more than a twelfth of extra load.</b> 110 prompts have to be read at the same moment, with the text so far, and some starts were known only to copy A. So the requests come back a few at a time, and night work makes room.",
        "<b>One broken GPU takes all four of its copy with it.</b> That's one reason why I leave a fifth of each copy free: without copy A, the others go from 75% full to a little over 80%. And the scaler starts a new copy at once."],
      line: "The API holds the text, so a dead copy costs seconds, not answers." },
    { id: "flood", t: "One team's test sends 50,000 prompts at once, marked as live", red: ["line", "kiran"],
      go: [{ m: "api>line:50,000 requests marked live", c: "A test script sends a flood of requests." },
        { m: "kiran>api:Ticket 4417", c: "Then Kiran's tool sends one ticket." },
        { m: "api>line:4417 is live, too", c: "It goes into the same line." },
        { m: "line!x:4417 is number 50,001", c: "In a simple line, it would be last." }],
      ask: "They're all live, or at least that's what they say. How does Kiran still get the first word within a second?",
      a: ["<b>Teams take turns, not requests.</b> The line picks one from each team that's waiting. So Kiran's ticket is next, or the one after, however many the other team has sent.",
        "<b>Each team also has a share of the live places,</b> counted in tokens. When it's used up, the API says \"too many, try again in a minute\". A well-written test then slows down by itself.",
        "<b>And live costs a team more than night work.</b> So nobody has a reason to call a test live."],
      line: "Teams take turns, and their limits are counted in tokens, because that's what a GPU runs out of." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "second", q: "Walk me through the time until the first token of ticket 4417.",
      weak: "Most of it is the model.",
      strong: "About 25 milliseconds go to the network, the API and the router. Then comes the line: perhaps 100 on a normal day. The batcher lets the request in after the round that's running, up to 33. Its start is known, so only 400 tokens have to be read. That's two bites, one with each round, so 67 more. The last bite already gives the first token, and 20 more bring it back to Kiran. Together that's a quarter of a second. At peak the line can take 500 more, and that still fits into the second we promised. So when the promise breaks, it's nearly always the line, and that's what I'd watch." },
    { id: "measure", q: "Which single number would you try to improve?",
      weak: "Tokens a second for each GPU.",
      strong: "How many requests a second each GPU handles while both promises hold: the first token within a second, and then 30 a second. Some call that <b>goodput</b>. Tokens a second alone also gets better when I squeeze more into a round, even if everybody's answer crawls. Next to goodput I'd watch what moves it: the time in the line, how much of each prompt is reused, and how full the memory is. The cost of a million tokens follows from those." },
    { id: "engine", q: "vLLM does batching, pages and reuse for you. What's left to design?",
      weak: "Not much. We'd just run it.",
      strong: "Everything around it. An engine knows one copy, and it can't see the others. So the router, the line with its classes, the limits for teams and the scaler are mine. So is a safe release: a new version of the model gets 1% of the traffic first, and every team's test set runs before that. It grows slowly, because it can't use the old one's kept starts. And I have to know what happens inside, because the complaints come from there: \"it stutters\" is a long prompt, and \"it starts slowly\" is a start that's no longer reused." },
    { id: "tuned", q: "Twenty teams want their own fine-tuned version. Do you need twenty times the GPUs?",
      weak: "Yes, each one is a different model.",
      strong: "Not if they tuned it with small add-ons, often called <b>LoRA adapters</b>. The large model stays the same, and each team brings a file of some hundred megabytes. One copy can hold many of those, and use a different one for each request in the same round. Rounds get a little slower, and the router has to know which copy has loaded which add-on. A team that changed the whole model does need copies of its own. Then it also has to bring enough traffic to pay for them." },
    { id: "two", q: "With 8 bits the model is 70 GB, and two GPUs could hold it. Why does a copy still have four?",
      weak: "Because four are faster than two.",
      strong: "Because of what each GPU has to fetch. With four, it's about 18 GB of the model in every round, half as much as before. With two it would be 35 GB again, just like with 16 bits. So a round would take 20 milliseconds again, with half as many requests in it, and I'd be back at 68 GPUs instead of 52. Small copies do have a good side: a broken GPU takes fewer answers with it. So if one copy were enough for all our traffic, I'd take two GPUs." },
    { id: "json", q: "A team needs valid JSON every single time. Can you promise that?",
      weak: "We'd ask the model for it, and try again if it's broken.",
      strong: "The form, yes. At every step, the model gives each possible next token a score. Before one is picked, I remove those that would break the format, so a bracket can't go missing. This is called <b>constrained decoding</b>. That work has to be done within the round, or everyone waits for it. One gap is left: an answer that reaches its length limit stops in the middle, so the API has to say so. What I can't promise is the content. The field \"amount\" will be there, and there will be a number in it, but it can be the wrong one. So the team still has to check the values." },
    { id: "strangers", q: "Two companies share a copy. Can one learn something about the other?",
      weak: "No, every request is separate.",
      strong: "Not from the answers, because each request only reads its own pages. But there's a side door, and that's time. If kept starts were shared, a prompt that comes back unusually fast would tell you that someone else has sent the same start. That's why starts are only shared within a team, and never between companies. The bigger risk is the logs, because prompts are full of private data. I'd keep lengths and times, not texts. And a company that needs more than that gets copies of its own." },
    { id: "nogpus", q: "It's 10:00, and your cloud has no more GPUs to rent. What now?",
      weak: "We wait until there are some again.",
      strong: "Then I have to need less, in an order that we've agreed on beforehand. First, night work waits. Then answers get a shorter limit where teams allow it. Next, one copy makes way for a smaller model, which fits on each of its four GPUs. Teams that agreed use it for easy requests. If that isn't enough, the least important live requests get a quick and honest \"no\" instead of a long wait. All of that switches on by itself. For the future, I'd reserve GPUs for the peak too, because that's when there are none to rent. At other times, night work keeps most of them busy." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer copies.",
      strong: "First I'd ask if we need GPUs of our own at all. With little traffic, a hosted model costs less than one idle machine. If we do: two copies of vLLM on rented machines, and a small FastAPI service in front. It checks keys, counts tokens for each team, and picks the copy with the shorter line. Night work goes through Celery after 20:00. From day one I'd measure the time to the first token, and how much of each prompt is reused. The router that knows starts, the scaler and the 8 bits come when those numbers ask for them." }
  ],

  /* ---------- Questions people ask ---------- */
  faq: {
    watch: [
      ["What exactly is a token?", "A small piece of text that the model reads or writes in one step, about three quarters of a word. 2,000 tokens are roughly 1,500 words."],
      ["What's the difference between reading and writing?", "Reading the prompt is called prefill: all its tokens can be handled together. Writing the answer is called decode: one token at a time, because each one depends on the one before."],
      ["Why are four GPUs one copy?", "The model needs 140 GB, and one GPU has 80. So the model is split over four, and they work on every round together. A copy is one such group."],
      ["What does the model remember about a request?", "For every token, some numbers that it needs again when it writes the next one. That's the KV cache. Without it, the model would have to read the whole text again for every new token."]
    ],
    clarify: [
      ["How many questions should I ask in a real interview?", "Usually four to six, in about five minutes. Ask those whose answer would change your drawing, and say why you're asking."],
      ["What if the interviewer says \"you decide\"?", "State an assumption and go on, for example: \"I'll assume people read the answer as it appears, so the first token matters most.\""],
      ["Which question matters most here?", "What 'quickly' means. A fast first token and a steady stream afterwards are two different promises, and the design has to keep both."]
    ],
    size: [
      ["Do I have to calculate this exactly?", "No. Round generously and say so. What counts is that you know that reading, writing and memory are separate limits, and which one bites first."],
      ["What do I conclude from these numbers?", "Reusing prompt starts saves the most. So it's worth real effort: how prompts are written, and which copy a request goes to."],
      ["Are these speeds real?", "They're examples for this exercise. On real hardware you'd measure them yourself before ordering anything."]
    ],
    decide: [
      ["Isn't a bigger batch always better?", "For the total, mostly yes. But each round takes longer, so every single answer gets slower. The limit is the speed you promised."],
      ["Do I need to know how the GPU works inside?", "Not in detail. Say that writing is limited by how fast the model can be fetched from memory. That explains why batching helps so much."],
      ["Would I build the batcher myself?", "No. Engines such as vLLM have it. Know what it does, so you can explain slow answers, and build the parts around it."]
    ],
    break: [
      ["Which failure should I mention first?", "A copy dying during answers. Say how it's noticed, where the unfinished answers go, and whether the rest can carry the load."],
      ["What should I monitor?", "Time to the first token, time between tokens, the length of the line, how full the memory is, and how much of each prompt is reused."]
    ],
    mock: [
      ["How should I divide 45 minutes?", "Roughly 5 minutes for questions, 5 for numbers, 10 for the simple design, 20 for the hard parts, and 5 for failures and a summary. Here the hard parts are batching, memory, reuse and routing."],
      ["What's a good first sentence?", "For example: \"I have two promises to keep, a fast first token and a steady stream after it, with as few GPUs as possible.\""]
    ],
    recall: [
      ["Which three ideas should I remember?", "Regroup after every round. Hand out memory in small pages. Never read the same start twice. Most of the rest follows from these."],
      ["Why do the cards come back?", "Recalling something after a break makes it stick longer than reading it again. Cards you know wait longer each time."]
    ]
  }
});
}
