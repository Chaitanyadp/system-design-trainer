// Rate limiter. The format is described in CLAUDE.md.
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const ONESTEP = [
  { m: ["gw1>redis:Take 1 of Meera's tokens", "gw2>redis:Take 1 of Meera's tokens"], c: "Both ask at the same moment." },
  { m: "redis!:One at a time", c: "Redis never does two at once." },
  { m: ["redis>gw1:Yes, 0 left", "redis>gw2:No, it's empty"], c: "Only the first gets it." }
];
const LOAN = [
  { m: "gw1>redis:Lend me 100 tokens", c: "One trip." },
  { m: "redis>gw1:Here are 100", c: "Taken out of the bucket." },
  { m: "gw1!:99 left, no trip needed", c: "Spent from memory." },
  { m: "gw1!:98 left, no trip needed", c: "And again." },
  { m: "gw1>api:Their requests", c: "They go straight on." }
];
const PRIORITY = [
  { m: ["gw1>shed:A monthly report", "gw2>shed:Meera's payment"], c: "Two requests reach a busy server." },
  { m: "shed!x:Report: come back later", c: "It can wait." },
  { m: "shed>api:Meera's payment", c: "It can't." }
];

CASE({
  id: "limiter",
  name: "Rate limiter",
  prompt: "Design a rate limiter for a public API, so that one customer's script can't slow everyone else down.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What do we count by: customer, API key or IP address?", key: true,
      a: "By customer. The standard plan allows 100 requests a second on average, with short bursts. Calls without a login are counted by IP address.",
      why: "It decides what the counter belongs to. Count everyone by IP address, and a whole office shares one limit." },
    { q: "Which algorithm should I use?", key: false,
      a: "What would you pick, and why?",
      why: "That's one of the decisions you're being tested on. Ask what the limit has to achieve, then choose." },
    { q: "How exact does the limit have to be?", key: true,
      a: "Over a minute, a few percent too much is fine. Twice the limit isn't.",
      why: "This is what lets you pick something fast instead of something perfect." },
    { q: "How much time may the check add?", key: true,
      a: "Under 5 milliseconds, for 99 out of 100 requests. The API itself answers in about 100.",
      why: "The check runs on every request, so this limits where the counter can live." },
    { q: "What should happen when the limiter itself breaks?", key: true,
      a: "The API stays up. Better to let too much through for a few minutes than to refuse paying customers.",
      why: "Someone has to choose this before the outage. It changes the design, not only a setting." },
    { q: "How much traffic is there?", key: true,
      a: "300,000 requests a second at peak, from 2 million customers. The biggest one may send 60,000 a second.",
      why: "Every request is a count, so the limiter is the busiest thing you own. And one customer is a fifth of it." },
    { q: "Which language is the API written in?", key: false,
      a: "Several. It doesn't matter here.",
      why: "The limiter sits in front of all of them, so it can't depend on one." },
    { q: "Can customers see their usage on a page?", key: false,
      a: "Later. Not today.",
      why: "Useful, but a bucket only knows what's left, not what was used. The page needs a count of its own, and the check stays the same." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "It isn't storage. It's one more trip for every request.",
    intro: "300,000 requests a second pass 40 gateways, and each one needs a yes or a no. Move the controls and see what the counting costs.",
    inputs: [
      { k: "rate", label: "Requests a second at peak", min: 50, max: 1000, step: 50, val: 300, f: v => N(v * 1000) },
      { k: "per", label: "Checks one Redis shard can do a second", min: 50, max: 200, step: 10, val: 100, f: v => N(v * 1000) },
      { k: "act", label: "Customers active in the same minute", min: 100, max: 2000, step: 100, val: 500, f: v => N(v * 1000) },
      { k: "batch", label: "Requests per trip, for the biggest customer", min: 1, max: 100, step: 1, val: 1, f: v => String(v) }
    ],
    out: [
      { f: v => ABOUT(v.rate * 200 * (4 + 1 / v.batch)), t: "trips to Redis a second" },
      { f: v => N(Math.max(1, Math.ceil(v.rate * (4 + 1 / v.batch) / 5 / v.per / 0.6))), t: "Redis shards, kept at 60% busy" },
      { f: v => ABOUT(v.act * 1000 * 100 / 1e6) + " MB", t: "of counters, at 100 bytes for each customer" }
    ],
    say: v => { const s = Math.max(1, Math.ceil(v.rate * (4 + 1 / v.batch) / 5 / v.per / 0.6)); return `${N(v.rate * 1000)} requests a second is ${v.batch === 1 ? "just as many trips to Redis, because every request is a check" : `about ${ABOUT(v.rate * 200 * (4 + 1 / v.batch))} trips to Redis, if the biggest customer, a fifth of the traffic, needs one trip for every ${v.batch} requests`}. One shard can do ${N(v.per * 1000)}, and I'd keep it at 60% busy, so that's ${s} ${s === 1 ? "shard" : "shards"}. Memory is tiny: ${N(v.act * 1000)} active customers at 100 bytes each is ${ABOUT(v.act * 1000 * 100 / 1e6)} MB. So the cost is the trips, not the storage.`; },
    more: v => { const s = Math.max(1, Math.ceil(v.rate * (4 + 1 / v.batch) / 5 / v.per / 0.6)); return [
      "The time budget is 5 milliseconds. A trip to Redis in the same data centre takes about half a millisecond, so there's room for one or two trips, not for ten.",
      `The biggest customer sends a fifth of the traffic, and its counter lives on one shard. That's ${ABOUT(v.rate * 200 / v.batch)} trips a second. With that shard's part of everyone else on top, it would be ${N((v.rate / 5 / v.batch + v.rate * 0.8 / s) / v.per * 100)}% busy.`,
      `Each of the 40 gateways handles ${N(v.rate * 25)} requests a second.`
    ]; }
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "ravi", k: "caller", c: 0, r: 1, t: ["Ravi's", "script"], s: "has a bug", from: 0 },
    { id: "meera", k: "caller", c: 0, r: 2.2, t: ["Meera's", "shop"], s: "does it right", from: 0 },
    { id: "api", k: "service", c: 5.25, r: 1.6, t: ["API", "servers"], from: 0 },
    { id: "lb", k: "service", c: 1, r: 1.6, t: ["Load", "balancer"], from: 1 },
    { id: "gw1", k: "service", c: 2.1, r: 1, t: ["Gateway 1"], from: 1 },
    { id: "gw2", k: "service", c: 2.1, r: 2.2, t: ["Gateway 2"], from: 1 },
    { id: "redis", k: "store", c: 3.25, r: 1.6, t: ["Token", "buckets"], from: 3 },
    { id: "shed", k: "service", c: 4.25, r: 1.6, t: ["Load", "shedder"], from: 7 },
    { id: "rules", k: "store", c: 2.1, r: 0, t: ["Limits"], from: 8 },
    { id: "log", k: "store", c: 2.1, r: 3.2, t: ["Refusal", "log"], from: 8 }
  ],
  frames: [{ id: "gws", over: ["gw1", "gw2"], from: 1 }],
  edges: [
    ["ravi", "api", { to: 0 }], ["meera", "api", { to: 0 }],
    ["ravi", "lb"], ["meera", "lb"], ["lb", "gw1"], ["lb", "gw2"],
    ["gw1", "api", { to: 6, mx: 758 }], ["gw2", "api", { to: 6, mx: 758 }],
    ["gw1", "redis"], ["gw2", "redis"],
    ["gw1", "shed", { mx: 758 }], ["gw2", "shed", { mx: 758 }], ["shed", "api"],
    ["rules", "gws"], ["gws", "log"]
  ],
  notes: [
    { n: "gws", from: 1, to: 7, t: "40 of them" },
    { n: "gw1", from: 2, to: 2, t: "a bucket each" },
    { n: "redis", from: 3, t: "one per customer" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    ravi: { job: "A customer whose script has a bug. It loops without a pause." },
    meera: { job: "A customer who does everything right, and shouldn't notice that Ravi exists." },
    api: { job: "Does the real work. Everything in front of it is there to keep it healthy." },
    lb: { job: "Spreads connections over the gateways. Ravi's script opens hundreds, so he lands on all of them. A shop that keeps one open stays on one gateway.",
      gone: "Everything goes to a single gateway, and when that one stops, so does the API.", hurts: ["gw1", "gw2"] },
    gw1: { job: "Checks who's calling, takes a token for them, and refuses early if there isn't one.",
      gone: "Another gateway takes over. The buckets are in Redis, so only the tokens it had borrowed for big customers are lost.", hurts: [] },
    gw2: { job: "Does the same job as Gateway 1. With 40 of them, no single one matters.",
      gone: "Another gateway takes over. The buckets are in Redis, so only the tokens it had borrowed for big customers are lost.", hurts: [] },
    redis: { job: "Keeps two numbers for each customer, or for each IP address when there's no login: how many tokens are left, and when it last added some. A bucket nobody has used for a minute is deleted, because it would be full again.",
      gone: "Each gateway can only guess from what it sees. The limits get rough, but requests keep flowing.", hurts: ["gw1", "gw2"] },
    shed: { job: "A check on every API server, not a machine of its own. When its server is 80% busy, it refuses reports and exports, and keeps the rest of the room for orders and payments.",
      gone: "On a busy day, someone's export can push out someone else's payment.", hurts: ["api"] },
    rules: { job: "Each plan's rate and burst. Gateways keep a copy in memory and refresh it every few seconds.",
      gone: "Gateways carry on with the last limits they saw. You just can't change any.", hurts: [] },
    log: { job: "Writes down who was refused, and who a new limit would have refused.",
      gone: "You find out about a bad limit from angry customers.", hurts: ["rules"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "A script with no pause", step: 0, on: ["ravi", "meera", "api"],
      say: "It's peak time, and the servers can just keep up with 300,000 requests a second. Ravi forgot a pause in his loop, and his script adds 5,000 more. The queue gets a second longer every minute, so after nine minutes Meera's order waits 9 seconds.",
      go: [{ m: ["ravi>api:5,000 requests a second", "meera>api:One order"], c: "Both arrive at the same servers." },
        { m: "api!x:No worker is free", c: "Everyone waits in one line." }],
      why: "One customer's bug slows down all the others.",
      tell: "Without limits, one client can exhaust capacity that everyone shares.",
      m: ["Meera waits", "9 seconds"] },
    { t: "Put a guard at the door", step: 1, on: ["lb", "gw1", "gw2"],
      say: "Every request now passes one of 40 <b>gateways</b>, servers that stand in front of the API. A <b>load balancer</b> shares the requests out between them. They can say no before the API does any work. But so far they don't know who has had enough.",
      go: [{ m: "ravi>lb:5,000 requests a second", c: "The load balancer spreads them." },
        { m: ["lb>gw1:Some of Ravi's requests", "lb>gw2:More of Ravi's requests"], c: "Over all the gateways." },
        { m: ["gw1>api:Ravi's requests", "gw2>api:Ravi's requests"], c: "All still get through." }],
      why: "There is now a place to refuse, but nothing to decide with.",
      tell: "I enforce limits at the gateway, before the work starts.",
      m: ["Ravi's requests that get through", "All 5,000"] },
    { t: "A bucket for each customer", step: 3, on: ["redis"],
      say: "Each customer gets a <b>token bucket</b>: 100 tokens drip in every second, and it holds 200 at most. A request takes one token, and no token means no. All 40 gateways use the same buckets, kept in <b>Redis</b>, a very fast store in memory.",
      go: [{ m: "meera>lb:One order", c: "An ordinary request." },
        { m: "lb>gw2:One order", c: "It reaches a gateway." },
        { m: "gw2>redis:Take 1 of Meera's tokens", c: "Is one left?" },
        { m: "redis>gw2:Yes, 199 left", c: "Her bucket was full." },
        { m: "gw2>api:One order", c: "So it goes through." }],
      why: "A short burst is fine, a steady flood isn't.",
      tell: "A token bucket per customer, shared through Redis.",
      m: ["Tokens left for Meera", "199"] },
    { t: "Ravi's bucket runs dry", step: 3, on: [],
      say: "Ravi's loop empties his bucket in a blink. After that he gets what drips in, 100 a second. The rest are refused, and the answer says when to try again.",
      go: [{ m: "ravi>lb:5,000 requests a second", c: "His loop runs on." },
        { m: "lb>gw1:5,000 requests a second", c: "They reach a gateway." },
        { m: "gw1>redis:Take 1 of Ravi's tokens", c: "Is one left?" },
        { m: "redis>gw1:No, it's empty", c: "He has used them up." },
        { m: "gw1>lb:No, try again in a second", c: "The gateway refuses." },
        { m: "lb>ravi:No, try again in a second", c: "The API never hears of it." }],
      why: "Only Ravi is slowed down.",
      tell: "Over the limit, I return status 429 with Retry-After.",
      m: ["Ravi's requests that get through", "100 a second"] },
    { t: "Two at the same moment", step: 4, on: [], hot: ["redis"],
      say: "On sale day Meera's shop opens a second connection, so two gateways get her requests. She has one token left, and both ask for it at once. Redis checks and takes in one step, one request after the other, so only the first gets it.",
      go: ONESTEP,
      why: "A token can't be spent twice.",
      tell: "The refill, check and take run as one atomic script.",
      m: ["Tokens handed out twice", "0"] },
    { t: "A customer 600 times bigger", step: 5, on: [], hot: ["gw1", "gw2"],
      say: "One customer may send 60,000 requests a second, all from one bucket. For customers like that, a gateway <b>borrows</b> 100 tokens at a time and spends them on its own, without asking again.",
      go: LOAN,
      why: "Far fewer trips, and the total still holds.",
      tell: "For hot keys, gateways lease tokens in batches.",
      m: ["Trips to Redis for them", "600, not 60,000"] },
    { t: "Redis stops answering", step: 6, on: [], hot: ["gw1", "gw2"], cut: ["gw1>redis", "gw2>redis"],
      say: "The gateways wait 10 milliseconds, then let requests through and count roughly on their own. The limits get less exact, but nobody's order fails.",
      go: [{ m: "redis!x:No answer", c: "Something is wrong." },
        { m: "meera>lb:One order", c: "She knows nothing of it." },
        { m: "lb>gw2:One order", c: "It reaches a gateway." },
        { m: "gw2!:10 ms passed, stop waiting", c: "It asks Redis no longer." },
        { m: "gw2>api:One order", c: "Let through." }],
      why: "The limiter doesn't take the API down with it.",
      tell: "The limiter fails open, with a local fallback count.",
      m: ["Orders refused", "0"] },
    { t: "Too much, even within the limits", step: 7, on: ["shed"],
      say: "Everyone is within their limit, but together they want more than the servers can do. A <b>load shedder</b>, a check on each API server, keeps a fifth of the room for payments and orders, and turns reports away first.",
      go: PRIORITY,
      why: "What matters most still gets done.",
      tell: "On top of rate limits, I shed low priority load.",
      m: ["Room kept for payments", "20%"] },
    { t: "Try a new limit in silence", on: ["rules", "log"],
      say: "Before a new limit blocks anyone, it runs for a week and only writes down who it would have refused. Meera is on the list, so the limit changes before she ever notices.",
      go: [{ m: "rules>gws:New limit: 50 a second, only log", c: "It refuses nobody yet." },
        { m: "gws>log:This would have refused Meera", c: "Written down instead." }],
      why: "The mistake is found on paper.",
      tell: "New limits start in shadow mode.",
      m: ["Customers hurt by the mistake", "0"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "where", short: "Place the check",
      ask: "Ravi's script floods the API. Where do you stop it?",
      opts: [
        { t: "In the client library, so his script never sends too much", red: ["ravi", "api"],
          go: [{ m: "ravi>api:5,000 requests a second", c: "Sent straight to the API." },
            { m: "ravi!x:His script skips our library", c: "Nothing holds it back." },
            { m: "api!x:No worker is free", c: "Everyone waits." }],
          fx: "A polite library helps, and I'd ship one. But Ravi can call the API without it, and the one script you need to stop is the one that ignores it." },
        { t: "In the API's own code, at the start of each request", red: ["api"],
          go: [{ m: "ravi>api:5,000 requests a second", c: "They reach the API." },
            { m: "api!:Check, then refuse", c: "The code says no." },
            { m: "api!x:Busy refusing", c: "The work of saying no is large." }],
          fx: "It works for one small service. But by then the request has already taken a connection and a worker, and every team has to build the check again in its own language." },
        { t: "In a gateway, before any request reaches the API", best: true,
          go: [{ m: "ravi>lb:5,000 requests a second", c: "His flood." },
            { m: "lb>gw1:Ravi's requests", c: "They reach a gateway." },
            { m: "gw1!x:Too many, stop here", c: "The API never sees them." },
            { m: "meera>lb:One order", c: "Meanwhile." },
            { m: "lb>gw2:One order", c: "Another gateway." },
            { m: "gw2>api:One order", c: "It goes through." }],
          fx: "A refusal costs a small piece of gateway work, and the API never hears of it. One place holds the rules for every service behind it." }
      ],
      beats: [
        "A refusal only helps if it's cheaper than doing the work, so it has to happen before the work starts.",
        "I'd check in the gateway, which already knows who's calling because it checks the API key. Calls without a key are counted by IP address.",
        "The gateway becomes a part that everything depends on, so I run many of them, and the check has to be fast.",
        "If only the service knows what a request costs, such as tokens for a language model, I'd count again there."
      ] },

    { id: "algo", short: "Count requests", touch: ["gw1", "gw2"],
      ask: "The plan says 100 requests a second on average, and short bursts are fine. How do you count?",
      opts: [
        { t: "Count per clock minute, and start again at zero", red: ["gw1"],
          go: [{ m: "ravi>lb:6,000 requests at 11:59:59", c: "Just before the minute ends." },
            { m: "lb>gw1:6,000 requests at 11:59:59", c: "All allowed." },
            { m: "gw1!:New minute, the count is 0", c: "It starts again." },
            { m: "ravi>lb:6,000 requests at 12:00:00", c: "Just after." },
            { m: "lb>gw1:6,000 requests at 12:00:00", c: "All allowed again." },
            { m: "gw1>api:12,000 in 2 seconds", c: "Twice the limit." }],
          fx: "Simple, and fine for a daily quota. But the count jumps to zero on the minute. Ravi sends 6,000 just before it and 6,000 just after, so the servers get two minutes' worth in about two seconds. Counting per second fixes that, but then a quiet customer can't send 150 at once, which the plan allows." },
        { t: "Keep the time of every request, and count the last minute", red: ["gw1"],
          go: [{ m: "ravi>lb:A request", c: "One of many." },
            { m: "lb>gw1:A request", c: "It reaches a gateway." },
            { m: "gw1!:Store its time", c: "Every single one." },
            { m: "gw1!x:3.6 million times to keep", c: "One minute of a giant." }],
          fx: "Exact, and a good choice for rare things such as password resets. But the biggest customer sends 60,000 a second. One minute of that is 3.6 million times to store and clear out." },
        { t: "Give each customer a bucket that refills at a steady rate", best: true,
          go: [{ m: "ravi>lb:5,000 requests a second", c: "His flood." },
            { m: "lb>gw1:5,000 requests a second", c: "They reach a gateway." },
            { m: "gw1!:200 tokens, then empty", c: "The burst is used up." },
            { m: "gw1>api:100 a second", c: "What drips in." },
            { m: "gw1!x:4,900 a second refused", c: "The rest." }],
          fx: "Two numbers per customer: tokens left, and when you last looked. 100 tokens drip in each second and the bucket holds 200. So a short burst is fine, but nobody gets more than 6,200 in a minute, about 3% over." }
      ],
      beats: [
        "The limit should forgive a short burst but stop a steady flood, and it runs on every request, so it has to be tiny.",
        "I'd use a token bucket. It refills at 100 a second and holds 200, each request takes one, and an empty bucket means no.",
        "There are two numbers to choose for each plan, the rate and the burst, and customers find the second one hard to understand.",
        "If the contract counted by the minute, I'd use a sliding window counter. It's an estimate, because it assumes last minute's requests were spread evenly, but it's a close one."
      ],
      real: { t: "Stripe uses a token bucket for each user, kept in Redis. It allows short bursts above the cap, for events such as flash sales.", u: "https://stripe.com/blog/rate-limiters" } },

    { id: "shared", short: "Share the count",
      ask: "Ravi's requests are spread over 40 gateways. Who knows how many he has sent?",
      opts: [
        { t: "Each gateway counts on its own, with the full limit", red: ["gw1", "gw2", "api"],
          go: [{ m: "ravi>lb:5,000 requests a second", c: "His flood." },
            { m: ["lb>gw1:Ravi's requests", "lb>gw2:Ravi's requests"], c: "Spread over 40 gateways." },
            { m: ["gw1!:100 a second is fine", "gw2!:100 a second is fine"], c: "Each sees only its own." },
            { m: ["gw1>api:100 a second", "gw2>api:100 a second"], c: "Each lets the full limit by." },
            { m: "api!x:4,000 a second arrive", c: "40 times the limit." }],
          fx: "No gateway sees the total. With 40 of them, Ravi gets 40 times his limit: 4,000 requests a second instead of 100." },
        { t: "Each gateway counts on its own, with a fortieth of the limit", red: ["gw2", "meera"],
          go: [{ m: "meera>lb:20 requests a second", c: "Well within her plan." },
            { m: "lb>gw2:All on one connection", c: "Always the same gateway." },
            { m: "gw2!x:Over 2.5 a second, refused", c: "A fortieth of 100." }],
          fx: "The total is right if traffic spreads evenly, and it doesn't. Meera's shop keeps one connection open, so all her requests reach the same gateway. She's refused at 2.5 a second, and she's paying for 100." },
        { t: "All gateways use one count for each customer, in Redis", best: true,
          go: [{ m: "ravi>lb:A request", c: "One." },
            { m: "lb>gw1:A request", c: "To gateway 1." },
            { m: "gw1>redis:Take 1 of Ravi's tokens", c: "The shared bucket." },
            { m: "redis>gw1:Yes, 57 left", c: "Allowed." },
            { m: "lb>gw2:A request", c: "The next, to gateway 2." },
            { m: "gw2>redis:Take 1 of Ravi's tokens", c: "The same bucket." },
            { m: "redis>gw2:Yes, 56 left", c: "One total." }],
          fx: "It doesn't matter which gateway he reaches. Each one takes a token from the same bucket, so the limit is the limit." }
      ],
      beats: [
        "One customer's requests can land on all 40 gateways, so no gateway can see the total.",
        "I'd keep one bucket per customer in Redis, and every gateway takes tokens from it. Customers are spread by their ID over five shards, Redis servers that each hold a part.",
        "Each request makes a trip of about half a millisecond, and the limiter now depends on Redis being up.",
        "If I only wanted to protect each server from too much work, I'd count on that server and skip Redis."
      ],
      real: { t: "Cloudflare shares its counts between servers too, but only inside one data centre. It ruled out a single central store because of the delay, and because everything would depend on it.", u: "https://blog.cloudflare.com/counting-things-a-lot-of-different-things/" } },

    { id: "race", short: "Two at once", touch: ["redis"],
      ask: "On sale day Meera's shop opens a second connection, which lands on another gateway. She has one token left, and both gateways get a request in the same moment. How many get through?",
      opts: [
        { t: "Read the count, decide, then write the new count back", red: ["redis", "gw1", "gw2"],
          go: [{ m: ["gw1>redis:How many are left?", "gw2>redis:How many are left?"], c: "Both read." },
            { m: ["redis>gw1:1", "redis>gw2:1"], c: "Both hear 1." },
            { m: ["gw1>api:Let through", "gw2>api:Let through"], c: "Both say yes." },
            { m: "redis!x:1 token, used twice", c: "One too many." }],
          fx: "Both gateways read 1, both say yes, and both write 0. For Meera that's one extra request. For a customer with thousands a second it happens all the time, and the limit stops meaning anything." },
        { t: "Lock the customer's count while you change it", red: ["redis", "gw2"],
          go: [{ m: "gw1>redis:Lock Meera's bucket", c: "Trip one." },
            { m: "gw2!x:Waiting for the lock", c: "It can't go on." },
            { m: "gw1>redis:Read: 1 left", c: "Trip two." },
            { m: "gw1>redis:Write: 0 left", c: "Trip three." },
            { m: "gw1>redis:Unlock", c: "Trip four." }],
          fx: "Correct. But every request now makes four trips: lock, read, write, unlock. One customer's requests queue up behind each other, so even the biggest can't get past a few hundred a second. If a gateway dies holding the lock, they all wait until it expires." },
        { t: "Let Redis refill, check and take a token as one step", best: true,
          go: [{ m: ["gw1>redis:Take 1 of Meera's tokens", "gw2>redis:Take 1 of Meera's tokens"], c: "Both ask at once." },
            { m: "redis!:One at a time", c: "One script, then the next." },
            { m: ["redis>gw1:Yes, 0 left", "redis>gw2:No, it's empty"], c: "Only one yes." },
            { m: "gw1>api:Let through", c: "One request." }],
          fx: "Redis runs one small script at a time, so nothing can slip in between the check and the change. It's still a single trip." }
      ],
      beats: [
        "Between reading a number and writing it back, another gateway can do the same.",
        "I'd send Redis a short script that refills the bucket, checks it and takes a token in one go. It uses Redis's own clock, so gateways can't disagree about the time.",
        "While a script runs, nothing else on that shard does, so it has to stay very short.",
        "With a plain count per minute I wouldn't need a script, because Redis can add one and return the new number in a single command."
      ] },

    { id: "hot", short: "Handle a giant", touch: ["gw1", "gw2"],
      ask: "One customer may send 60,000 requests a second. All of them hit one bucket, on one Redis shard. What do you do?",
      opts: [
        { t: "Add more Redis shards", red: ["redis"],
          go: [{ m: "redis!:5 shards become 10", c: "More machines." },
            { m: "gw1>redis:Take 1 of the giant's tokens", c: "Its bucket hasn't split." },
            { m: "redis!x:Still on one shard", c: "Just as busy." }],
          fx: "More shards spread customers, not a single customer. This bucket still lives on one of them, and that shard is still 60% busy before anyone else has asked for anything." },
        { t: "Split its bucket into five parts, one on each shard", red: ["redis"],
          go: [{ m: "gw1>redis:Take 1 from part 4", c: "A part picked at random." },
            { m: "redis>gw1:Yes", c: "It works." },
            { m: "redis!x:Still 60,000 trips a second", c: "No trip saved." }],
          fx: "It does spread the load: each shard gets 12,000 of the 60,000, and with random picks the parts drain evenly. But it doesn't remove a single trip. One customer still takes as much work as you'd give a whole shard, and you have to split again when it grows." },
        { t: "Let each gateway borrow 100 tokens and spend them on its own", best: true,
          go: LOAN,
          fx: "A gateway asks once for every 100 requests, so 60,000 trips a second become 600. Tokens are taken from the bucket when they're borrowed, so the total still holds." }
      ],
      beats: [
        "One bucket lives on one shard. With that shard's part of everyone else on top, it would need 108,000 checks a second, and it can do 100,000.",
        "I'd let gateways borrow 100 tokens at a time for big customers and spend them from memory. Small customers keep asking every time. If the bucket is empty, a gateway waits a tenth of a second before asking again, or every refusal would cost a trip.",
        "Up to 4,000 borrowed tokens can sit unused in other gateways, so this customer may be refused a moment too early. And if a gateway crashes, its tokens are gone.",
        "If each request cost real money and the limit had to be exact, I'd pay for the trip every time."
      ] },

    { id: "fail", short: "Survive without Redis", touch: ["gw1", "gw2"],
      ask: "Redis stops answering. Every request is waiting for a yes or a no. What does the gateway say?",
      opts: [
        { t: "No, until Redis is back", red: ["redis", "gw2", "meera"],
          go: [{ m: "redis!x:No answer", c: "Redis is gone." },
            { m: "meera>lb:One order", c: "An ordinary request." },
            { m: "lb>gw2:One order", c: "It reaches a gateway." },
            { m: "gw2>lb:Refused", c: "No answer means no." },
            { m: "lb>meera:Refused", c: "A healthy API, unreachable." }],
          fx: "The servers are perfectly safe, and nobody can use them. A part that was built to protect the API has just taken it down." },
        { t: "Wait up to a second, and ask again", red: ["redis", "gw1", "gw2"],
          go: [{ m: "redis!x:No answer", c: "Redis is slow or gone." },
            { m: "gw2>redis:Are you still there?", c: "It asks again." },
            { m: "gw2!x:7,500 requests are waiting", c: "After just one second." }],
          fx: "That's fine for a hiccup of a few milliseconds. But each gateway gets 7,500 requests a second, so after one second 7,500 of them hold a connection and wait. The gateways run out of connections, and then everything fails, limiter or not." },
        { t: "Yes, after 10 milliseconds, with a rough count of its own", best: true,
          go: [{ m: "redis!x:No answer", c: "Redis is gone." },
            { m: "gw2!:10 ms passed, stop waiting", c: "A short limit." },
            { m: "gw2!:I'll count on my own", c: "Roughly." },
            { m: "gw2>api:One order", c: "It goes through." }],
          fx: "Meera's order goes through. Each gateway now counts on its own, with the full limit: the idea you turned down for normal days. For a few minutes Ravi can reach 4,000 a second, but nobody who's within their limit is refused." }
      ],
      beats: [
        "The limiter is there to protect the API, so it mustn't be the thing that takes it down.",
        "I'd give Redis 10 milliseconds. After that the gateway lets the request through and counts on its own, with each customer's full limit, until Redis is back.",
        "For those minutes, a customer who reaches all 40 gateways can get 40 times their limit. And I need an alarm, because from outside everything looks fine.",
        "On a login page, where the limit stops people from guessing passwords, I'd refuse instead."
      ],
      real: { t: "Stripe makes the same choice. Its limiter catches errors at every level, so a bug or a Redis outage lets requests through and the API keeps working.", u: "https://stripe.com/blog/rate-limiters" } },

    { id: "shed", short: "Too much in total",
      ask: "It's sale day. Everyone is within their limit, but together they send 400,000 requests a second to servers built for 300,000. Now what?",
      opts: [
        { t: "Lower everyone's limit until it fits", red: ["api", "gw2", "meera"],
          go: [{ m: "gws!:All limits cut by a quarter", c: "Everyone gets less." },
            { m: "api!x:Still overloaded", c: "Hardly anything changed." },
            { m: "meera>lb:A payment", c: "She is busy today." },
            { m: "lb>gw2:A payment", c: "It reaches a gateway." },
            { m: "gw2!x:Refused", c: "Over the lowered limit." }],
          fx: "The load hardly moves. With 500,000 customers active, the average is less than one request a second each, far below the limit of 100. A cut only hits the few who are busy today, so Meera's payment is refused while somebody's monthly report gets through." },
        { t: "Start more servers", red: ["api"],
          go: [{ m: "api!:Starting 100 more servers", c: "On the way." },
            { m: "api!x:Ready in 5 minutes", c: "Too late for now." }],
          fx: "That's the right fix for the next sale. But new servers need minutes to start, and the ones you have are failing now." },
        { t: "Keep part of the servers for what matters, and refuse the rest first", best: true,
          go: PRIORITY,
          fx: "Once the servers are 80% busy, reports and exports are refused, and the last fifth is kept for payments and orders. As long as those fit in by themselves, nobody who pays or orders notices anything." }
      ],
      beats: [
        "Limits protect customers from each other. So far, nothing protects the servers from all of them together.",
        "I'd add a last check on every API server. Once it's 80% busy, reports and exports get an error that says 'we're full, come back later', and the last fifth is kept for payments and orders.",
        "Every kind of request needs a priority, and each team will argue for its own. Customers can be refused while they're within their limit. And if payments alone fill the servers, some of those fail too.",
        "If all requests mattered equally, I'd refuse at random when it's full, because that's simple and fair."
      ],
      real: { t: "Stripe reserves a share of its servers for critical requests, such as creating charges. In its example 20% is reserved, and less important requests beyond the other 80% get an error.", u: "https://stripe.com/blog/rate-limiters" } },

    { id: "launch", short: "Change a limit",
      ask: "You want to cut the standard plan from 100 to 50 requests a second. How do you roll that out?",
      opts: [
        { t: "Announce it by email, then switch it on for everyone", red: ["gw1", "gw2"],
          go: [{ m: "gws!:The limit is now 50", c: "On for everyone." },
            { m: "meera>lb:Her sale starts", c: "A busy moment." },
            { m: "lb>gw2:Her sale starts", c: "It reaches a gateway." },
            { m: "gw2!x:Refused, for the first time", c: "She had no warning she saw." }],
          fx: "You did tell them. But many never read the email, and thousands of working shops break in the same minute. Your support team finds out first." },
        { t: "Switch it on for 1% of customers first", red: ["gw1"],
          go: [{ m: "gw1!:1% get the new limit", c: "A small group." },
            { m: "gw1!x:They find our mistake", c: "By being refused." }],
          fx: "Better, and it's part of the answer. But those 1% find your mistake the hard way, and you still don't know who else would be hit." },
        { t: "Let it run silently first, and log who it would have refused", best: true,
          go: [{ m: "rules>gws:New limit: 50 a second, only log", c: "A week of watching." },
            { m: "gws>log:This would have refused Meera", c: "Written down." },
            { m: "log!:4,200 customers on the list", c: "Time to talk to them." },
            { m: "rules>gws:Switch it on, for 1% at first", c: "Then in steps." }],
          fx: "For a week the new limit refuses nobody. You get a list of 4,200 customers who would have been hit, and you can talk to them, or change the limit, before it hurts." }
      ],
      beats: [
        "I don't know who depends on the old limit, and a wrong limit is an outage for the very customers I want to keep.",
        "I'd run the new limit next to the old one for a week and only log. Then I'd talk to the customers on the list, and switch it on in steps, with an off switch that works within seconds.",
        "It takes weeks instead of a day, and for a while I'm running two sets of limits.",
        "During an attack I'd do it the other way round: switch the limit on at once, and read the log afterwards."
      ],
      real: { t: "Stripe describes the same step for each of its limiters: run it silently, and watch what it would block. It also describes switches that turn a limiter off when it refuses the wrong requests.", u: "https://stripe.com/blog/rate-limiters" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "shard", t: "One of the five Redis shards dies", red: ["redis", "gw1", "gw2"],
      go: [{ m: "redis!x:Shard 3 is gone", c: "A fifth of the buckets." },
        { m: "gw1>redis:Take 1 of Ravi's tokens", c: "His bucket was there." },
        { m: "gw1!:No answer after 10 ms", c: "It stops waiting." },
        { m: "gw1!:I'll count on my own", c: "Roughly." },
        { m: "gw1>shed:Let through", c: "The request goes on." },
        { m: "redis!:A copy takes over", c: "Within seconds." }],
      ask: "A fifth of your customers have no bucket. What do they notice?",
      a: ["If it goes well, nothing. The gateway stops waiting after 10 milliseconds, lets the request through and counts roughly on its own.",
          "But my budget is 5 milliseconds for 99 out of 100 requests, and now a fifth of them wait 10. So after a few failures a gateway stops asking that shard, and sends one test request every second.",
          "A copy of the shard takes over within seconds. Its counts are slightly old, and a missing bucket starts full, so some customers get one extra burst. That's cheaper than refusing them."],
      line: "A broken limiter should cost me accuracy, not customers." },
    { id: "loop", t: "A blocked script tries again at once, in a loop", red: ["ravi", "gw1"],
      go: [{ m: "ravi>lb:Again, again, again", c: "No pause at all." },
        { m: "lb>gw1:Again, again, again", c: "All on the gateways." },
        { m: "gw1!:Blocked for 1 more second", c: "Answered from memory." },
        { m: "gw1>lb:No, wait 1 second", c: "A cheap answer." },
        { m: "lb>ravi:No, wait 1 second", c: "It says when to return." }],
      ask: "Nearly all of Ravi's requests are refused now. Why is he still a problem?",
      a: ["Saying no isn't free. Each refusal costs a connection, a key check and a trip to Redis, and he sends more than before.",
          "So after a few refusals in a row, the gateway blocks him for a whole second and answers from memory. Blocking him until his next token would hardly help, because that's only 10 milliseconds away. His tokens pile up meanwhile, so he still gets 100 a second on average.",
          "The answer says when to come back: status 429, with a Retry-After header. Our own client library waits that long plus a random bit, so thousands of scripts don't return in the same second."],
      line: "A refusal has to be cheaper than the work, or the refusals take me down.",
      real: { t: "Cloudflare does this too. Once someone is over the limit, its servers remember the block until it ends, so they don't have to ask again.", u: "https://blog.cloudflare.com/counting-things-a-lot-of-different-things/" } },
    { id: "typo", t: "Someone sets a limit to 10 instead of 10,000", red: ["rules", "gw1", "gw2"],
      go: [{ m: "rules>gws:The new limit is 10", c: "A typo." },
        { m: ["gw1!x:Everyone is refused", "gw2!x:Everyone is refused"], c: "All 40 obey it." },
        { m: "gws>log:Refusals jump", c: "The sign to watch." }],
      ask: "The new number reaches all 40 gateways within seconds. How do you keep a typo from becoming an outage?",
      a: ["Check the change before it leaves. An edit that cuts a limit by more than half needs a second person.",
          "Switch it on for 1% of customers first, and watch how many of their requests are refused. Not on one gateway: the other 39 keep filling the same buckets, so the mistake may not show. If refusals jump, take the change back automatically.",
          "Keep a switch that turns the limiter off for one customer or for everyone, and try it out now and then. A switch nobody has tested isn't one."],
      line: "My limiter can take down the API faster than any customer, so its settings get the same care as code." },
    { id: "clock", t: "One gateway's clock runs 30 seconds fast", red: ["gw2", "redis"],
      go: [{ m: "gw2!:My clock says 9:00:30", c: "It runs fast." },
        { m: "gw2>redis:30 seconds have passed", c: "Not true." },
        { m: "redis!x:The bucket is full again", c: "A free burst." },
        { m: "gw1>redis:It's 9:00:00", c: "A right clock." },
        { m: "redis!x:Time seems to go backwards", c: "A careless script breaks." }],
      ask: "Buckets refill as time passes. What goes wrong if gateways send their own time?",
      a: ["The fast gateway claims that 30 seconds have passed, so the bucket fills up. Its customers get a free burst every time they land there.",
          "Then a gateway with the right time arrives, and time seems to run backwards. A careless script works out a negative refill, empties the bucket and refuses good customers.",
          "So only Redis's clock counts, and the script reads the time there. Even that clock can jump back when a copy takes over. Then the script adds nothing and starts counting from the new time, or the bucket would stand still until the clock caught up."],
      line: "When many machines share a count, only one of them may own the clock." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "cost", q: "One call returns a single order. Another exports a million. Is one token each fair?",
      weak: "Yes. A request is a request.",
      strong: "No, the export costs thousands of times more. I'd charge by cost: one token for an order, and perhaps 500 for an export. The bucket only holds 200, so nobody could ever save up for one. So a request may start whenever the bucket isn't empty, and its price can take the bucket below zero. After an export the customer waits three to five seconds, until it's above zero again. When I can't know the cost beforehand, I take an estimate first and correct it afterwards. It's the same idea as counting tokens for a language model." },
    { id: "slow", q: "A customer stays under 100 requests a second, but each one takes 30 seconds. What happens?",
      weak: "Nothing. They're within their limit.",
      strong: "After 30 seconds they have 3,000 requests running at once. 300,000 requests a second at a tenth of a second each is 30,000 at once, so ten customers like that fill our servers. A rate can't see that. So I'd add a second limit, on requests in progress, set for each plan. The standard plan normally has 10 at once, so 200 leaves room for a full burst. A request takes a slot when it starts and gives it back when it ends. If a server crashes in between, the slot has to free itself, so each one expires after the longest time a request may take.",
      real: { t: "Stripe runs both kinds. Its example for the second one is 20 requests in progress at a time.", u: "https://stripe.com/blog/rate-limiters" } },
    { id: "sliding", q: "Cloudflare uses a sliding window counter. Why don't you?",
      weak: "Token buckets are more modern.",
      strong: "Theirs is a good choice, and it's also only two numbers: this minute's count, and the last minute's, weighted by how much of it still counts. It answers 'how many in the last minute?', which suits blocking attacks. I'm selling an API, where a burst after a quiet time is normal, and a bucket has its own setting for that. If our contract counted by the minute, I'd use theirs.",
      real: { t: "Cloudflare tested it on 400 million requests from 270,000 sources. Only 0.003% were wrongly allowed or blocked.", u: "https://blog.cloudflare.com/counting-things-a-lot-of-different-things/" } },
    { id: "regions", q: "You run in three regions. Is the limit per region or worldwide?",
      weak: "Worldwide, with one Redis for everything.",
      strong: "Worldwide is what the customer bought, but asking another region costs 100 milliseconds or more on every request. So each region gets a share of the limit and counts on its own. Every few seconds the regions tell each other what was used, and the shares follow the traffic. If a customer suddenly moves to another region, they may be refused, or get a little too much, for those few seconds. I'd say that openly." },
    { id: "anon", q: "A flood of calls comes in without an API key. What do you count them by?",
      weak: "By IP address, with the same limit as a customer.",
      strong: "By IP address, because there's nothing better, but with a lower limit. A whole office can share one address, so the refusal says that logging in gets you a limit of your own. The gateway takes the address from our load balancer, never from a header the caller can write. A wrong API key counts as no key. In IPv6 one person can own billions of addresses, so there I'd count by the first half. If thousands of addresses join in, all calls without a login also share one total, so they can't push out customers. Idle buckets are deleted after a minute, or an attacker could fill Redis." },
    { id: "login", q: "Now protect the login page. Someone tries passwords from 10,000 different addresses.",
      weak: "Limit each address to 10 tries a minute.",
      strong: "That still allows 100,000 tries a minute. The attack comes from many addresses, but it aims at accounts. So I'd also count failed tries per account, and failed logins overall. After a few failures I'd ask for a second step, such as a code. I wouldn't lock the account, because then an attacker could lock people out on purpose. And here I'd refuse when Redis is down." },
    { id: "inside", q: "A customer's nightly export uses up their limit, and their checkout fails. Is that your problem?",
      weak: "No. They're over their limit.",
      strong: "To them it looks like our outage. I'd let them split their limit: one key for the shop and one for batch jobs, each with its own ceiling below the shared one. Each request then takes a token from two buckets, in one script, so it can't take from one and fail on the other. Both live on the same shard, because they belong to the same customer. And the refusal says which limit was hit." },
    { id: "lost", q: "Redis restarts and comes back empty. What did you lose?",
      weak: "All our limits.",
      strong: "Only how full each bucket was. The limits themselves are stored somewhere else. Every customer starts with a full bucket, so each gets at most one extra burst, two seconds' worth. That's why I don't write the counts to disk: they'd be out of date before the restart was over." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer servers.",
      strong: "One Redis with a copy, one short script, and a few lines in the gateway or in FastAPI middleware. That's enough up to about 60,000 requests a second. One limit per customer, a 10-millisecond timeout that lets requests through, and a refusal that says when to try again. The first week it only logs. Borrowed tokens, the load shedder and shares per region can wait until the numbers ask for them." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a token?", "A permission for one request. Tokens drip into a bucket, and each request takes one out."],
      ["What is a gateway?", "A server in front of the API. Every request passes through one, so it can check who is calling."],
      ["What does fail open mean?", "When the limiter breaks, requests are let through, not refused."]
    ],
    clarify: [
      ["Which question matters most here?", "What happens when the limiter breaks. It changes the design, so choose before the outage."]
    ],
    size: [
      ["Why are trips the problem, not memory?", "Every request needs an answer from Redis, while each customer needs only about 100 bytes."]
    ],
    decide: [
      ["Why not count on each gateway by itself?", "A customer's requests can land on any of 40 gateways, so none of them sees the total."]
    ],
    break: [
      ["Which failure should I mention first?", "Redis being gone. Every request depends on it, so say what the gateway answers then."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"The limiter runs on every request, so it must be fast and must never take the API down.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "A token bucket per customer. Check and take as one step. Let requests through if Redis is gone."]
    ]
  }
});
