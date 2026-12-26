// Notification system. The format is described in CLAUDE.md.
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const LATER = [
  { m: "svc>api:Email Asha: order 118 shipped", c: "The order service asks." },
  { m: "api>db:Save it", c: "So it can't be forgotten." },
  { m: "api>svc:Accepted", c: "The answer takes milliseconds." },
  { m: "api>q:To do: this email", c: "A job in a waiting line." },
  { m: "q>w:This email is next", c: "A worker takes it." },
  { m: "w>prov:Send the email", c: "A slow vendor delays only the worker." }
];
const OUTBOX = [
  { m: "api>db:Save the message and a to-do row", c: "Both, or neither." },
  { m: "db>relay:These rows aren't queued yet", c: "The relay reads them." },
  { m: "relay>q:To do: email Asha", c: "Then it crosses the row off." }
];
const BEFORE = [
  { m: "qn>wn:Email Asha", c: "A worker takes the job." },
  { m: "pool>keys:Was this one already sent?", c: "First question." },
  { m: "pool>prefs:Has she opted out?", c: "Second question." },
  { m: "pool>prov:Send the email", c: "Only then does it go out." }
];
const CAMPAIGN = [
  { m: "svc>split:One campaign: 5 million people", c: "One request." },
  { m: "split>db:Save it as 5,000 batches", c: "So none can get lost." },
  { m: "split>qb:Queue the 5,000 batches", c: "In a queue of their own." },
  { m: "qb>wb:Here's a batch of 1,000 people", c: "A worker expands it." }
];
const URGENCY = [
  { m: ["relay>qb:5 million offers", "relay>qu:Ravi's login code"], c: "Two queues, filled side by side." },
  { m: ["qb>wb:Offers", "qu>wu:Ravi's login code"], c: "Each has its own workers." },
  { m: "pool>prov:Send the login code now", c: "It waits behind nothing." }
];
const OUTAGE = [
  { m: "pool>prov:Send a login code", c: "The usual vendor." },
  { m: "prov!x:No answer: timed out", c: "It's in trouble." },
  { m: "pool>backup:Send the login code", c: "Urgent ones go to a second vendor." },
  { m: "qn!:Other email waits here", c: "No tries are used up." },
  { m: "pool>dead:One job has failed 6 times", c: "Others got through, so it's set aside." }
];
const OPTOUT = [
  { m: "qb>wb:An offer for Asha", c: "It has waited in the queue." },
  { m: "pool>prefs:Has she opted out?", c: "Asked just before sending." },
  { m: "prefs!:Yes, 10 minutes ago", c: "She changed her mind." },
  { m: "wb!:Dropped", c: "She never gets it." }
];

CASE({
  id: "notification",
  name: "Notification system",
  prompt: "Design a system that sends push, email and SMS notifications for a large consumer app.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What kinds of notification are there: login codes, order updates, marketing?", key: true,
      a: "All three. A login code has to go out within 5 seconds, an order update within a minute. Marketing can take an hour.",
      why: "Three very different deadlines. This is what later justifies separate queues." },
    { q: "Which programming language should I use?", key: false,
      a: "Up to you.",
      why: "The answer changes nothing in the design, so it costs you a minute and earns nothing." },
    { q: "What is worse: losing a notification, or sending it twice?", key: true,
      a: "Losing one. A rare duplicate is fine. A missing payment alert is not.",
      why: "This picks your delivery guarantee: at least once, with duplicates removed as well as you can." },
    { q: "How many users are there, and how uneven is the traffic?", key: true,
      a: "10 million daily users and 50 million notifications a day. One campaign can target 5 million people.",
      why: "The average looks easy. The campaign is what breaks things, so ask about the peak." },
    { q: "Should I use Kafka or RabbitMQ?", key: false,
      a: "What would you pick, and why?",
      why: "That's your decision to make. Asking it hands the interviewer your best chance to show judgement." },
    { q: "Do we deliver messages ourselves, or go through outside providers?", key: true,
      a: "Through providers: APNs and FCM for push, vendors for email and SMS.",
      why: "The slowest and least reliable part of the system is now something you don't control." },
    { q: "Can people opt out or set quiet hours?", key: true,
      a: "Yes, per channel and per category. Login codes can't be turned off. In quiet hours, everything except login codes and payment alerts waits until morning.",
      why: "There's a rule to check before every send, and the timing of that check turns out to matter. And a message that waits until morning has to be kept somewhere." },
    { q: "What does the notification look like on the phone?", key: false,
      a: "Assume the mobile team handles that.",
      why: "A fair product question, but outside the system you were asked to design." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The deadline sets the peak, so ask for it",
    intro: "Average traffic is about 580 sends a second: 50 million over 86,400 seconds. A campaign comes on top of that. Move the controls and see what it adds.",
    inputs: [
      { k: "camp", label: "People in the campaign", min: 1, max: 20, step: 1, val: 5, f: v => v + " million" },
      { k: "win", label: "Time allowed", min: 5, max: 60, step: 5, val: 60, f: v => v + " minutes" },
      { k: "ms", label: "Vendor response time", min: 100, max: 10000, step: 100, val: 200, f: v => v < 1000 ? v + " ms" : v / 1000 + " s" }
    ],
    out: [
      { f: v => ABOUT(v.camp * 1e6 / (v.win * 60)), t: "sends a second during the campaign" },
      { f: v => ABOUT(v.camp * 1e6 / (v.win * 60) * v.ms / 1000), t: "sends in progress at any moment" },
      { f: v => (v.camp * 1e6 / (v.win * 60) / (50e6 / 86400)).toFixed(1) + "×", t: "the daily average" }
    ],
    say: v => `${v.camp} million people in ${v.win} minutes is about ${ABOUT(v.camp * 1e6 / (v.win * 60))} sends a second. At ${v.ms < 1000 ? v.ms + " milliseconds" : v.ms / 1000 + (v.ms === 1000 ? " second" : " seconds")} each, that's roughly ${ABOUT(v.camp * 1e6 / (v.win * 60) * v.ms / 1000)} in progress at once, on top of everyday traffic.${v.win > 10 ? ` If you wanted it done in 10 minutes, it would be ${ABOUT(v.camp * 1e6 / 600)} a second, so I'd confirm the deadline before paying for that.` : " Could it take an hour? That alone would cut the peak."}`,
    more: v => [
      "Sends in progress is rate × response time (Little's law). One worker can hold about 50 at once if it uses async calls, so divide by 50 to get the workers you need. Drag the response time to 10 seconds to see why a slow vendor hurts so much.",
      `Everyday traffic isn't flat. At three times the average, its busiest hour is about 1,700 a second. A campaign in that hour makes it ${ABOUT(50e6 / 86400 * 3 + v.camp * 1e6 / (v.win * 60))}, so I'd send it at a quieter time.`,
      "Storage is the easy part. 50 million rows a day at about 500 bytes is 25 GB a day, or 2.25 TB for 90 days. One Postgres server can hold that if you partition by day. A day of sent keys at about 100 bytes each is 5 GB in Redis."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "svc", k: "caller", c: 0, r: 1.05, t: ["App", "services"], from: 0 },
    { id: "api", k: "service", c: 1, r: 1.05, t: ["Notification", "API"], from: 0 },
    { id: "prov", k: "vendor", c: 5, r: 1.05, t: ["Push, email,", "SMS vendors"], s: "outside us", from: 0 },
    { id: "db", k: "store", c: 1, r: 2.1, t: ["Postgres"], from: 1 },
    { id: "q", k: "queue", c: 3, r: 1.05, t: ["Queue"], from: 1, to: 2 },
    { id: "w", k: "worker", c: 4, r: 1.05, t: ["Workers"], from: 1, to: 2 },
    { id: "relay", k: "service", c: 2, r: 2.1, t: ["Outbox", "relay"], from: 2 },
    { id: "qu", k: "queue", c: 3, r: 0, t: ["Urgent", "queue"], from: 3 },
    { id: "qn", k: "queue", c: 3, r: 1.05, t: ["Normal", "queue"], from: 3 },
    { id: "qb", k: "queue", c: 3, r: 2.1, t: ["Bulk", "queue"], from: 3 },
    { id: "wu", k: "worker", c: 4, r: 0, t: ["Urgent", "workers"], from: 3 },
    { id: "wn", k: "worker", c: 4, r: 1.05, t: ["Normal", "workers"], from: 3 },
    { id: "wb", k: "worker", c: 4, r: 2.1, t: ["Bulk", "workers"], from: 3 },
    { id: "split", k: "service", c: 2, r: 3.3, t: ["Campaign", "splitter"], from: 4 },
    { id: "keys", k: "store", c: 3.52, r: 3.3, t: ["Sent keys", "(Redis)"], from: 5 },
    { id: "backup", k: "vendor", c: 5, r: 0, t: ["Backup", "vendor"], from: 6 },
    { id: "dead", k: "queue", c: 5, r: 2.1, t: ["Dead letter", "queue"], from: 6 },
    { id: "prefs", k: "store", c: 4.42, r: 3.3, t: ["Preferences", "cache"], from: 7 }
  ],
  frames: [{ id: "pool", over: ["wu", "wn", "wb"], from: 3 }],
  edges: [
    ["svc", "api"], ["api", "prov", { to: 0, l: "calls and waits" }],
    ["api", "db", { l: "saves", la: "r" }], ["api", "q", { to: 1 }],
    ["q", "w"], ["w", "prov"],
    ["db", "relay"], ["db", "split", { mx: 358 }], ["relay", "q"],
    ["relay", "qu"], ["relay", "qn"], ["relay", "qb"],
    ["qu", "wu"], ["qn", "wn"], ["qb", "wb"], ["pool", "prov"],
    ["svc", "split", { r: "vh", l: "one campaign" }], ["split", "qb", { r: "hv", l: "batches" }],
    ["pool", "keys", { l: "sent already?", la: "r" }],
    ["pool", "backup"], ["pool", "dead"],
    ["pool", "prefs", { l: "opted out?", la: "r" }]
  ],
  notes: [{ n: "db", from: 5, t: "workers save status" }],

  /* ---------- Tap a part ---------- */
  parts: {
    svc: { job: "Orders, payments, login, marketing: any team that needs to tell a user something." },
    api: { job: "Checks the request, saves it, and answers at once.",
      gone: "Every team calls the vendors on its own, with its own retries and its own idea of an opt-out.", hurts: ["svc"] },
    db: { job: "Keeps every notification and its status, plus the list of ones still to publish.",
      gone: "Nobody can say what was sent, to whom, or when.", hurts: ["api", "relay"] },
    relay: { job: "Reads the rows that are due, urgent ones first, and puts them in the right queue. It crosses a row off only after the queue confirms it.",
      gone: "Requests are saved and accepted, but no worker hears about them. The queues are empty, so they look healthy.", hurts: ["qu", "qn", "qb"] },
    qu: { job: "Login codes and payment alerts. Nearly empty on purpose.",
      gone: "A login code waits in line with everything else.", hurts: ["wu"] },
    qn: { job: "Order updates and other everyday messages.",
      gone: "Everyday messages have to share a line with codes or with campaigns.", hurts: ["wn"] },
    qb: { job: "Campaigns, in batches of 1,000 people. It's allowed to get long.",
      gone: "A campaign lands on top of everyday messages.", hurts: ["wb"] },
    wu: { job: "Reserved for urgent messages, so they're idle most of the time.",
      gone: "A login code waits until a worker finishes a campaign batch.", hurts: ["qu"] },
    wn: { job: "Check for repeats and opt-outs, then call the vendor.",
      gone: "Order updates pile up in the queue.", hurts: ["qn"] },
    wb: { job: "Send campaigns at a speed the vendor allows.",
      gone: "Campaigns wait. Nothing urgent is affected.", hurts: ["qb"] },
    split: { job: "Saves one campaign in Postgres as 5,000 batches of 1,000 people, queues them, and records which ones are done.",
      gone: "One request has to loop over 5 million people, and it fails part-way.", hurts: ["qb", "svc"] },
    keys: { job: "Remembers which notifications were already sent.",
      gone: "Every crash after a send means a second text to the same person.", hurts: ["prov"] },
    prefs: { job: "Who has turned off what, their quiet hours and time zone, and where to reach them. Read just before sending.",
      gone: "People who opted out an hour ago still get the campaign.", hurts: ["wb"] },
    prov: { job: "Apple, Google, and the email and SMS companies. You can't fix them. You can only plan for them." },
    backup: { job: "A second email and SMS vendor for urgent messages. Only Apple can push to an iPhone, so urgent push falls back to SMS.",
      gone: "When the vendor is down, nobody can log in.", hurts: ["wu"] },
    dead: { job: "Holds jobs that keep failing while others go through, so a person can look at them and send them again.",
      gone: "Failed messages either retry forever or vanish without a trace.", hurts: ["wn"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "An order ships", on: ["svc", "api"],
      say: "Asha's order has just left the warehouse. The order service asks the <b>notification API</b>, one service that sends for every team, to email her. It shouldn't have to wait for an email company.",
      go: [{ m: "svc>api:Email Asha: order 118 shipped", c: "The order service asks." }],
      why: "Teams only say what to tell whom.",
      tell: "A central notification service accepts requests from all teams.",
      m: ["Time the order service can wait", "a few ms"] },
    { t: "Write it down first", on: ["db"],
      say: "The API saves the message and a <b>to-do row</b>, a note that it's still to be queued, in one step. So either both exist or neither does. Then it says 'accepted'.",
      go: [{ m: "api>db:Save the message and a to-do row", c: "Both, or neither." },
        { m: "api>svc:Accepted", c: "The order service moves on." }],
      why: "Once it says 'accepted', the message can't be lost.",
      tell: "I write the notification and an outbox row in one transaction.",
      m: ["Can an API crash lose it now?", "No"] },
    { t: "Put it in a queue", on: ["relay", "qn"],
      say: "A small process, the <b>relay</b>, reads the to-do rows and puts the jobs in a <b>queue</b>, a waiting line. If it crashes, it carries on from the same rows when it restarts.",
      go: [{ m: "db>relay:This row isn't queued yet", c: "The relay reads it." },
        { m: "relay>qn:To do: email Asha", c: "Into the waiting line." }],
      why: "Nothing saved is forgotten on the way to the queue.",
      tell: "A relay publishes from the outbox, which is the outbox pattern.",
      m: ["Waiting in the queue", "1"] },
    { t: "Check, then send", on: ["wn", "wu", "wb", "keys", "prefs", "prov"],
      say: "A <b>worker</b> picks it up and asks two questions. Was this already sent? Each message has a <b>key</b>, a name of its own, to tell. And has she <b>opted out</b>, saying she doesn't want these? Then it calls the email vendor.",
      go: BEFORE,
      why: "Repeats and unwanted messages are stopped at the last moment.",
      tell: "Workers check an idempotency key and preferences before sending.",
      m: ["Checks before every send", "2"] },
    { t: "Marketing presses send", on: ["split", "qb"],
      say: "A campaign for 5 million people arrives as one request. A <b>splitter</b> saves it as 5,000 batches of 1,000, so a crash can't lose any, and puts them in their own bulk queue.",
      go: CAMPAIGN,
      why: "A huge request becomes many small jobs that can be retried.",
      tell: "I fan out a campaign into persisted batches.",
      m: ["Waiting in the bulk queue", "5,000 batches"] },
    { t: "One second later, a login code", on: ["qu"],
      say: "Ravi is trying to log in. His code goes into a separate <b>urgent queue</b> with its own workers, so it doesn't wait behind 5 million offers.",
      go: [{ m: "svc>api:Send Ravi a login code", c: "He's trying to log in." },
        { m: "api>db:Save it", c: "As before." },
        { m: "db>relay:This row isn't queued yet", c: "The relay reads it." },
        { m: "relay>qu:Ravi's login code", c: "The urgent queue." },
        { m: "qu>wu:Ravi's login code", c: "Its own workers." },
        { m: "pool>prov:Send the login code now", c: "Ahead of 5 million offers." }],
      why: "Urgent messages never stand in the same line as bulk ones.",
      tell: "I separate queues and workers by priority.",
      m: ["Ravi waits", "1.2 seconds"] },
    { t: "A worker crashes after sending", on: [],
      say: "A worker sent a text, marked key 204 as sent, then died before telling the queue. So the queue hands the job to another worker. That one sees the mark, and skips it.",
      go: [{ m: "qn>wn:SMS number 204", c: "A worker takes it." },
        { m: "pool>prov:Send SMS 204", c: "It goes out." },
        { m: "pool>keys:Note: 204 is sent", c: "The key is marked." },
        { m: "wn!x:The worker crashes", c: "The queue never hears 'done'." },
        { m: "qn>wn:SMS 204 again", c: "So the job is given out again." },
        { m: "pool>keys:Was 204 already sent?", c: "The next worker checks." },
        { m: "keys!:Yes, so skip it", c: "No second text." }],
      why: "The job runs twice, but Asha gets one text.",
      tell: "Delivery is at least once, and the key removes duplicates.",
      m: ["Texts Asha receives", "1"] },
    { t: "The vendor goes down", on: ["backup", "dead"],
      say: "The vendor stops answering. Workers stop calling it when most calls fail. Urgent messages go to a <b>backup vendor</b>, and the rest wait. A job that keeps failing while others go through goes to the <b>dead letter queue</b>, for a person to look at.",
      go: OUTAGE,
      why: "One broken vendor doesn't stop login codes or lose other mail.",
      tell: "A circuit breaker, a fallback provider and a dead letter queue handle vendor failures.",
      m: ["Login codes delayed by", "3 seconds"] },
    { t: "A change of mind", on: [],
      say: "Asha turned off marketing while her offer was waiting in the bulk queue. Because the check happens just before sending, she never gets it.",
      go: OPTOUT,
      why: "What counts is her choice now, not when the campaign started.",
      tell: "Preferences are checked at send time.",
      m: ["Offers Asha receives", "0"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "async", short: "Send now or later",
      ask: "The order service calls your API. When does the message actually go to the email vendor?",
      opts: [
        { t: "Inside the API call, then return success", red: ["prov", "api", "svc"],
          go: [{ m: "svc>api:Email Asha: order 118 shipped", c: "The order service asks." },
            { m: "api>prov:Send the email", c: "The API calls the vendor and waits." },
            { m: "prov!x:10 seconds and no answer", c: "The vendor is slow." },
            { m: "api!x:The API is still waiting", c: "So is its caller." },
            { m: "svc!x:Checkout fails", c: "New orders can't be placed." }],
          fx: "The vendor slows from 200 ms to 10 seconds. The order service waits too, runs out of connections, and new orders fail because an email is slow. A short timeout would save the orders but lose the emails." },
        { t: "Save it, queue it, return at once; workers send it", best: true,
          go: LATER,
          fx: "The order service gets its answer in milliseconds. A slow vendor now makes a queue longer instead of making orders fail." }
      ],
      beats: [
        "Vendors are slow and fail in ways we can't control, and placing an order must not depend on them.",
        "I'd accept the request, store it, and let workers send it from a queue.",
        "The caller only learns that we accepted it, not that it arrived, so I need a status they can look up.",
        "At a few sends a minute for an internal tool, I'd call the vendor directly and skip the queue."
      ] },

    { id: "outbox", short: "Save and queue safely",
      ask: "You save the notification in Postgres and publish it to the queue. The process dies between those two steps. What happens?",
      opts: [
        { t: "Save first, then publish. A crash in between is rare", red: ["db", "q"],
          go: [{ m: "api>db:Save it", c: "The row is written." },
            { m: "api!x:The process crashes", c: "Before it can publish." },
            { m: "q!x:The queue never hears of it", c: "Nobody will send it." }],
          fx: "The row exists but no worker ever hears about it. At 50 million a day, rare still happens, and nobody notices until a customer complains." },
        { t: "Publish first, then save", red: ["q", "db"],
          go: [{ m: "api>q:Email Asha", c: "Published first." },
            { m: "api!x:The process crashes", c: "Before it can save." },
            { m: "db!x:No record of it", c: "It's sent, and nobody knows." }],
          fx: "Now the opposite: a worker sends a message the database has no record of. You can't answer support questions or spot a repeat." },
        { t: "Save the notification and a 'to publish' row together; a relay publishes it", best: true,
          go: OUTBOX,
          fx: "Both rows are saved or neither is. If the relay dies, it picks up the unpublished rows when it restarts. This is called the outbox pattern." }
      ],
      beats: [
        "Losing a payment alert is the one thing we were told not to do, and one transaction can't cover both Postgres and a separate queue.",
        "I'd write the notification and an outbox row in one transaction, a change that happens completely or not at all, and have a relay publish from the outbox.",
        "Every message now goes through the relay, so I'd run two of them. It adds a small delay, and it can publish the same row twice.",
        "If a message could be a minute late after a crash, I'd publish right after saving, and let a sweeper requeue rows stuck in 'pending'. That loses nothing either, but it notices later."
      ] },

    { id: "lanes", short: "One queue or several",
      ask: "Marketing queues 5 million messages. One second later, someone asks for a login code.",
      opts: [
        { t: "One queue with plenty of workers", red: ["q"],
          go: [{ m: "relay>q:5 million offers", c: "All in one queue." },
            { m: "relay>q:Ravi's login code", c: "Behind them." },
            { m: "q!x:The code is last in line", c: "It has 5 seconds." }],
          fx: "More workers don't help, because the vendor sets the speed limit. Even at 14,000 sends a second, ten times our plan, 5 million messages take 6 minutes. The login code is behind all of them, and it has 5 seconds." },
        { t: "One queue per channel: push, email, SMS", red: ["q"],
          go: [{ m: "relay>q:5 million emails", c: "The email queue." },
            { m: "relay>q:Ravi's login code, by email", c: "The same queue." },
            { m: "q!x:Still the same line", c: "Channel isn't urgency." }],
          fx: "Better, since a slow SMS vendor no longer blocks email. But a login code sent by email still waits behind the email campaign." },
        { t: "Separate queues by urgency, each with its own workers", best: true,
          go: URGENCY,
          fx: "The campaign fills the bulk queue. The login code goes through a queue that is nearly empty. Inside each level you can still split by channel." }
      ],
      beats: [
        "A login code has 5 seconds, an order update a minute and marketing an hour, so they can't share a line.",
        "I'd split queues by urgency first, then by channel, with workers reserved for the urgent one. The relay reads urgent rows first too, or codes would wait in line there instead.",
        "There are more queues to watch, and the urgent workers sit idle much of the time. I'm paying for that on purpose.",
        "If everything had the same deadline, I'd keep one queue per channel."
      ] },

    { id: "fanout", short: "Expand a campaign",
      ask: "Marketing presses send for 5 million people. Who turns that one request into 5 million messages?",
      opts: [
        { t: "The API loops over the audience and queues each one", red: ["api", "svc"],
          go: [{ m: "svc>api:Send to 5 million people", c: "One request." },
            { m: "api>db:1.8 million rows written", c: "The API loops." },
            { m: "api!x:The request times out", c: "Nobody carries on." }],
          fx: "The request runs for minutes and times out at user 1.8 million. Nothing is left running to reach the other 3.2 million, and pressing send again starts from the first person." },
        { t: "A splitter creates batches of 1,000 users, and workers expand each batch", best: true,
          go: CAMPAIGN,
          fx: "One request becomes 5,000 small jobs, saved before they're queued. If one fails, only that batch is retried. To pause, workers check that the campaign is still on before they send." }
      ],
      beats: [
        "Expanding 5 million users takes far longer than a request should, and it will fail part-way at some point.",
        "I'd save the campaign and answer at once. A splitter then saves a row for each batch of 1,000 people and queues the batches from those rows, so after a crash it carries on where it stopped.",
        "A retried batch may repeat people it already reached, so each message needs its own key, made from the campaign and the person. And once the batches are queued, a pause only works if workers look for it.",
        "For an audience of a few hundred, I'd expand it in one background job."
      ] },

    { id: "dupes", short: "Stop duplicates",
      ask: "A worker sends the SMS, then crashes before telling the queue it's done. The queue gives the job to another worker.",
      opts: [
        { t: "Use a queue that guarantees exactly-once delivery", red: ["prov", "wn"],
          go: [{ m: "qn>wn:SMS number 204", c: "A job." },
            { m: "pool>prov:Send SMS 204", c: "It goes out." },
            { m: "wn!x:The worker crashes", c: "The queue never hears 'done'." },
            { m: "qn>wn:SMS number 204", c: "Given out again." },
            { m: "pool>prov:Send SMS 204 again", c: "A second text." }],
          fx: "That guarantee ends at the edge of the queue. The SMS vendor is outside it, so the second worker still sends a second text." },
        { t: "Mark the job done before sending", red: ["wn", "qn"],
          go: [{ m: "qn>wn:SMS number 204", c: "A job." },
            { m: "qn!:Marked done", c: "Before sending." },
            { m: "wn!x:The worker crashes", c: "The queue won't repeat it." },
            { m: "prov!x:The text is never sent", c: "It's lost." }],
          fx: "No duplicates, but a crash after marking and before sending loses the message for good. We were told losing is worse." },
        { t: "Give each notification a key; claim it before sending, mark it sent after", best: true,
          go: [{ m: "qn>wn:SMS number 204", c: "A job." },
            { m: "pool>keys:I'm taking 204", c: "A claim for a short time." },
            { m: "pool>prov:Send SMS 204", c: "It goes out." },
            { m: "pool>keys:204 is sent", c: "The mark." },
            { m: "wn!x:The worker crashes", c: "The queue never hears 'done'." },
            { m: "qn>wn:SMS number 204", c: "Given out again." },
            { m: "pool>keys:What about 204?", c: "The next worker asks." },
            { m: "keys!:Already sent", c: "It's skipped." }],
          fx: "The second worker sees 'sent' and skips it. If it sees only a claim, the first worker may have died before sending, so it tries again when the claim runs out. One small gap stays open: a crash after the vendor accepts and before we mark it." }
      ],
      beats: [
        "Losing is worse than repeating, so the queue must deliver again after a crash, and that makes repeats certain.",
        "I'd claim a key per notification in Redis, a fast store in memory, for a little longer than the vendor timeout, send, then mark it sent. If a worker finds a key that's claimed but not sent, it puts the job back for a few seconds, because skipping it could lose the message.",
        "That's two extra Redis calls per send, and a crash right after the vendor accepts can still repeat a message. If the vendor accepts my key too, it drops that repeat.",
        "For marketing I might mark it done first, because there a lost message costs less than an annoying repeat."
      ] },

    { id: "failure", short: "Handle a bad vendor",
      ask: "The email vendor starts timing out on every call. What do your workers do?",
      opts: [
        { t: "Retry straight away until it works", red: ["prov", "wu", "wn", "wb"],
          go: [{ m: "pool>prov:Send the email", c: "A call." },
            { m: "prov!x:Timed out", c: "No answer." },
            { m: "pool>prov:Send the email", c: "Again at once." },
            { m: "prov!x:Timed out", c: "Still none." },
            { m: "pool>prov:Send the email", c: "And again." },
            { m: "wn!x:Every worker is stuck", c: "The vendor stays swamped." }],
          fx: "Every worker is stuck retrying, and the struggling vendor gets several times its normal traffic, which keeps it down." },
        { t: "Mark it failed and tell the calling service", red: ["wu", "svc"],
          go: [{ m: "pool>prov:Send a payment alert", c: "A call." },
            { m: "prov!x:Timed out", c: "The vendor is down." },
            { m: "wu!x:Marked as failed", c: "No more tries." },
            { m: "svc!x:Now it's the caller's problem", c: "Every team needs retries." }],
          fx: "Simple, but a two-minute vendor problem becomes thousands of lost payment alerts, and every calling team has to write its own retries." },
        { t: "Wait longer between retries, stop calling when most fail, and switch urgent mail to a backup", best: true,
          go: OUTAGE,
          fx: "Urgent messages take another route. Everything else waits in its queue, and waiting doesn't use up its tries. Only a job that keeps failing while others go through is set aside for a person." }
      ],
      beats: [
        "Vendor outages are normal and usually short, and retrying hard makes them longer.",
        "I'd retry with growing, randomised waits, and set a job aside for a person after six tries. When most calls fail, a circuit breaker stops them: urgent mail goes to a backup vendor, and the rest waits in its queue without using up its tries.",
        "A timeout doesn't prove it wasn't sent, so switching vendor can cause a duplicate. The backup also costs money, and I'd send it a little real mail every day, so I know it works.",
        "For marketing alone I'd skip the backup and let the queue wait. And I'd never retry a login code that has expired."
      ],
      real: { t: "Amazon describes the same care with retries: wait exponentially longer after each failure, add randomness, and only repeat calls that are safe to repeat. But it warns that circuit breakers are hard to test, and prefers to limit retries with a token bucket.", u: "https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter" } },

    { id: "prefs", short: "Check opt-outs",
      ask: "Someone turns off marketing while their message is already sitting in the bulk queue. Do they still get it?",
      opts: [
        { t: "When the campaign is split, remove everyone who has opted out", red: ["split", "qb"],
          go: [{ m: "svc>split:Start the campaign", c: "5 million people." },
            { m: "split!:Ravi is opted in", c: "Checked now." },
            { m: "split>qb:A batch with Ravi in it", c: "Queued." },
            { m: "qb!:It waits 40 minutes", c: "A long queue." },
            { m: "svc!:Ravi opts out", c: "In the meantime." },
            { m: "qb>wb:The batch with Ravi", c: "No new check." },
            { m: "pool>prov:Send Ravi the offer", c: "He didn't want it." }],
          fx: "It's cheap, and worth doing anyway. But Ravi was checked 40 minutes ago, and he opted out 10 minutes ago, so he still gets the offer. People like him press 'report spam', and that hurts our login emails too." },
        { t: "Check just before sending, in the worker", best: true,
          go: OPTOUT,
          fx: "The worker sees the current setting and drops the message. In quiet hours it saves the message again with a time, 8:00 where the person lives, and the relay queues it then." }
      ],
      beats: [
        "Bulk messages can wait an hour in the queue, and people's choices can change in that hour.",
        "I'd check in the worker just before sending, using a Redis cache of preferences. An opt-out drops the message, and quiet hours hold it until morning in the person's own time zone.",
        "It adds a lookup per send, and we queue some messages we later drop. A changed setting must also clear the cache, so I'd send that through the outbox too, or a crash could leave the old setting in place.",
        "If messages left within a second or two, one check up front would be enough. For big campaigns I'd do both, to avoid queueing people who already opted out."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "slow", t: "The email vendor takes 10 seconds to answer", red: ["prov", "wn", "wb"],
      go: [{ m: "pool>prov:Send the email", c: "A call." },
        { m: "prov!:Each call takes 10 seconds", c: "50 times as long." },
        { m: ["wn!x:All busy waiting", "wb!x:All busy waiting"], c: "No worker is free." },
        { m: ["qn!x:This queue grows", "qb!x:This one too"], c: "Messages get late." }],
      ask: "What runs out first, and what does the user notice?",
      a: ["Worker slots run out first. A campaign at 1,400 sends a second keeps about 280 busy at 200 ms each. At 10 seconds each, it needs 14,000.",
          "So the queues grow while nothing looks broken. CPU is low, because the workers are only waiting. People get their order emails late, and nobody sees an error.",
          "A 3-second timeout and the circuit breaker free the workers. Urgent mail moves to the backup vendor and the rest waits in its queue. Some calls we gave up on did go out, so a few people get two emails."],
      line: "A slow dependency is worse than a dead one, because it holds on to my workers." },
    { id: "campaign", t: "A campaign and a login code hit the same vendor", red: ["prov", "wu", "wb"],
      go: [{ m: ["qb>wb:Offers", "qu>wu:Ravi's login code"], c: "Two separate queues." },
        { m: "pool>prov:Offers, as fast as possible", c: "One vendor account." },
        { m: "prov!x:Rate limit reached", c: "The vendor refuses more." },
        { m: "pool>prov:Ravi's login code", c: "It uses the same account." },
        { m: "prov!x:Refused too", c: "The code is late." }],
      ask: "You separated the queues. Why might the login code still be late?",
      a: ["The queues are separate, but the vendor account isn't. If the campaign uses up the vendor's rate limit, the login code is refused too.",
          "Reserve part of each vendor's limit for urgent traffic. All bulk workers share one counter in Redis, and stop at 80% of the limit.",
          "A separate vendor account or sender for marketing also keeps spam complaints from hurting login emails."],
      line: "Isolation has to go all the way to the shared limit, or it isn't isolation." },
    { id: "redis", t: "Redis restarts and loses the sent keys", red: ["keys", "prefs"],
      go: [{ m: "keys!x:The sent keys are gone", c: "Redis restarted empty." },
        { m: "qu>wu:A payment alert", c: "A job arrives." },
        { m: "pool>keys:Was it already sent?", c: "The usual check." },
        { m: "keys!:No idea", c: "The answer is lost." },
        { m: "pool>prov:Send it, maybe twice", c: "Better twice than never." }],
      ask: "Do you stop sending, or carry on?",
      a: ["Without the keys you can't tell what was already sent, so any job that comes back may go out twice.",
          "We were told a duplicate beats a loss, so everything except campaigns carries on. Pause bulk until its recent keys are rebuilt from the statuses in Postgres.",
          "Preferences are different. If that cache is empty, read them from Postgres. Never assume that someone opted in."],
      line: "I decide per message type whether to carry on or stop, using the cost of being wrong." },
    { id: "pg", t: "Postgres goes down", red: ["db", "api", "relay"],
      go: [{ m: "svc>api:Order 118 shipped", c: "A new request." },
        { m: "api>db:Save it", c: "It must be written." },
        { m: "db!x:Postgres is down", c: "It can't be." },
        { m: "api>svc:Try again soon", c: "No false 'accepted'." },
        { m: "qn>wn:A job that was queued earlier", c: "These can still go." },
        { m: "pool>prov:Send the email", c: "Settings come from the cache." }],
      ask: "Should the API keep accepting requests?",
      a: ["No. If it can't store a request, it can't promise to send it, so it returns an error and callers retry with the same key.",
          "What is already queued can still go out if the person's settings and address are in the cache. If they aren't, the job waits. Status updates wait in a queue of their own.",
          "Fail over to a standby. If it copies changes with a delay, the last moment of accepted requests can be lost, so use synchronous copying for urgent ones."],
      line: "I'd rather refuse a request clearly than accept it and lose it quietly." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "outage", q: "The email vendor is down for an hour. What happens to everything that was due?",
      weak: "Each job is retried six times, then goes to the dead letter queue.",
      strong: "At 580 a second, an hour is up to 2 million messages. If each one used up its tries, they'd all land in the dead letter queue, and nobody can look through that many. So while the circuit breaker is open, workers take no email jobs, and the messages wait in the queue. Every half minute one test call goes out. When it works, I'd raise the speed in steps, so the backlog doesn't knock the vendor over again. Before sending, workers drop what is too late to matter, such as an expired code." },
    { id: "retry", q: "The order service times out and calls your API again. Does Asha get two emails?",
      weak: "No. The sent key catches it.",
      strong: "Not if both calls carry the same key. So the caller makes the key from the event, such as 'order 118 shipped', and uses it for every try. A small table of recent keys in Postgres refuses the second one, and the API answers 'accepted' again. It's a separate table, because a table split by day can't check a key across days. If my API made up a new ID for each call, the sent key would never notice the repeat." },
    { id: "broker", q: "The queue's server dies, and every job in it is gone. What did you lose?",
      weak: "Nothing. The outbox makes sure of that.",
      strong: "The outbox only covers the way into the queue. Once the relay crosses a row off, the job lives in the queue alone, so I'd keep the queue on three machines. If all of it is lost, Postgres still has every message and its status. A sweeper looks for ones that should have gone out by now, and makes them due again. Some did go out, and the sent key catches those." },
    { id: "reach", q: "The order service says 'tell Asha'. How do you find her phone?",
      weak: "The order service sends us her push token.",
      strong: "Other teams only know her user ID. The app sends us its push token when it starts, and I'd keep one row per device in Postgres, next to her email and phone number. The worker reads them with her settings, just before sending. When Apple or Google says a token is no longer valid, I delete it and don't retry. I also delete it when she logs out, so the next person on that phone doesn't get her messages." },
    { id: "quiet", q: "It's 23:00 for Asha, her quiet hours are on, and an order update is due. What happens to it?",
      weak: "The worker drops it, like an opt-out.",
      strong: "Dropping it would lose a message, so it waits. The worker saves it to Postgres again with a time, 8:00 where Asha lives, and the relay queues it then. I'd store the name of her time zone, not a number of hours, because many places change their clocks twice a year. Her settings are checked again before it goes out. At 8:00 a lot comes due at once, so I'd spread it over half an hour." },
    { id: "private", q: "You keep 90 days of notifications. Does that include the login codes?",
      weak: "Yes, but the database is encrypted.",
      strong: "Encryption on disk doesn't stop someone who can run a query. I'd keep the record for 90 days, but not the text: who, which kind, which channel, when, and what happened. I delete the text once it's sent or too late, so a login code is gone within minutes. Codes, push tokens and phone numbers stay out of the logs. And a payment alert on a lock screen says 'You have a new payment', without the amount." },
    { id: "order", q: "Asha gets 'delivered' before 'shipped'. How did that happen?",
      weak: "It can't. A queue keeps things in order.",
      strong: "Many workers send at once, and a retry can wait for minutes, so nothing keeps two messages in order. Mostly it doesn't matter. Where it does, the caller adds the order number and a step. Before sending 'shipped', the worker checks whether 'delivered' for order 118 has already gone out, and drops it if so. Strict order would need one line per person, and one slow message would hold up the rest." },
    { id: "delivered", q: "How do you know a notification was delivered?",
      weak: "The vendor returns 200, so we mark it delivered.",
      strong: "A 200 only means the vendor accepted it. I'd keep separate states: queued, accepted, delivered, failed. Email and SMS vendors report delivery later through webhooks, which can arrive twice or out of order, so a state may only move forward. For push, the app has to report that it was shown or opened." },
    { id: "kafka", q: "Why not use Kafka for all of this?",
      weak: "Kafka would be more scalable, so we could switch to it later.",
      strong: "I need to confirm, delay and retry single messages more than I need replay, so a task queue such as RabbitMQ or SQS fits better. In a Kafka partition, one stuck message holds up those behind it unless I build retry topics. I'd choose Kafka if several teams needed to read or replay the same events." },
    { id: "priority", q: "RabbitMQ has priorities. Why not one queue, with login codes first?",
      weak: "Priorities are slow, so we avoid them.",
      strong: "Priority decides who is next, but a worker still has to be free. One that's busy with a campaign batch can't be interrupted, and when the vendor is slow, a batch takes minutes. With separate queues I can keep workers free for codes, pause a campaign, and cap its speed without touching anything else. With little traffic and no campaigns, one queue with priorities would do." },
    { id: "monitor", q: "What would you put on the dashboard?",
      weak: "CPU, memory and the number of messages in the queue.",
      strong: "First, the time from request to vendor for login codes, at the 99th percentile, against the 5-second target. Then the age of the oldest job in each queue, and of the oldest to-do row in Postgres. If the relay stops, every queue is empty and looks healthy, and only that row gives it away. I'd alert on age, not length, because 5,000 batches in the bulk queue is normal. Then success rate per vendor and dead letter count." },
    { id: "tenx", q: "Traffic grows ten times. What breaks first?",
      weak: "We add more workers and more servers.",
      strong: "Workers scale easily, so they aren't the limit. Vendor rate limits come first, and those need a contract change, not code. Next is Postgres. An everyday message is about four writes: the message, its to-do row, crossing that off, and the status. So 500 million a day is over 20,000 writes a second on average, and 90 days is over 22 TB. One server won't keep up, so I'd split the data by user ID across several, and save statuses in batches." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, but with fewer servers.",
      strong: "FastAPI, Postgres, and Celery on RabbitMQ with an urgent and a bulk queue, plus one vendor per channel. From day one I'd keep the outbox, a key per notification, and the opt-out check, read straight from Postgres, because those are painful to add later. I'd also turn on acks_late and reject_on_worker_lost. By default Celery confirms a job before it runs, so a crash would lose the message. The backup vendor, the splitter and the preferences cache can wait." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a queue?", "A waiting line of jobs. One side adds them, and workers take them one by one."],
      ["What is a vendor here?", "An outside company that does the actual delivery, such as Apple, Google or an SMS company."],
      ["What is a dead letter queue?", "A place for jobs that keep failing, so that a person can look at them."]
    ],
    clarify: [
      ["Which question matters most here?", "The deadline for each kind of message. It decides that urgent ones need their own path."]
    ],
    size: [
      ["Why ask for the campaign's deadline?", "It sets the peak. The same campaign in 10 minutes instead of an hour needs six times the speed."]
    ],
    decide: [
      ["Why a to-do row and not publish right away?", "A crash between saving and publishing would lose the message. A row in the same transaction can't go missing."]
    ],
    break: [
      ["Which failure should I mention first?", "A slow vendor. It's harder than a dead one, because workers are stuck waiting."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"Three kinds of message with three deadlines, and vendors I can't control.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Outbox before the queue. Separate queues by urgency. A key per message against repeats."]
    ]
  }
});
