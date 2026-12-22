// Notification system. The format is described in CLAUDE.md.
CASE({
  id: "notification",
  name: "Notification system",
  prompt: "Design a system that sends push, email and SMS notifications for a large consumer app.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What kinds of notification are there: login codes, order updates, marketing?", key: true,
      a: "All three. A login code has to go out within 5 seconds. Marketing can take an hour.",
      why: "Two very different deadlines. This is what later justifies separate queues." },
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
      a: "Yes, per channel and per category. Login codes ignore quiet hours.",
      why: "There's a rule to check before every send, and the timing of that check turns out to matter." },
    { q: "What does the notification look like on the phone?", key: false,
      a: "Assume the mobile team handles that.",
      why: "A fair product question, but outside the system you were asked to design." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The deadline sets the peak, so ask for it",
    intro: "Average traffic is about 580 sends a second: 50 million over 86,400 seconds. Now move the campaign controls and see what your workers face.",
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
    say: v => `${v.camp} million people in ${v.win} minutes is about ${ABOUT(v.camp * 1e6 / (v.win * 60))} sends a second. At ${v.ms < 1000 ? v.ms + " milliseconds" : v.ms / 1000 + (v.ms === 1000 ? " second" : " seconds")} each, that's roughly ${ABOUT(v.camp * 1e6 / (v.win * 60) * v.ms / 1000)} in progress at once.${v.win > 10 ? ` If you wanted it done in 10 minutes, it would be ${ABOUT(v.camp * 1e6 / 600)} a second, so I'd confirm the deadline before paying for that.` : " Could it take an hour? That alone would cut the peak."}`,
    more: v => [
      "Sends in progress is rate × response time (Little's law). It tells you how many workers you need, and why a slow vendor hurts so much. Drag the response time to 10 seconds to see it.",
      "Storage is the easy part. 50 million rows a day at about 500 bytes is 25 GB a day, or 2.25 TB for 90 days. One Postgres server can hold that if you partition by day."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "svc", k: "caller", c: 0, r: 1.05, t: ["App", "services"], from: 0 },
    { id: "api", k: "service", c: 1, r: 1.05, t: ["Notification", "API"], from: 0 },
    { id: "prov", k: "vendor", c: 5, r: 1.05, t: ["Push, email,", "SMS vendors"], from: 0 },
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
    ["db", "relay"], ["relay", "q"],
    ["relay", "qu"], ["relay", "qn"], ["relay", "qb"],
    ["qu", "wu"], ["qn", "wn"], ["qb", "wb"], ["pool", "prov"],
    ["svc", "split", { r: "vh", l: "one campaign" }], ["split", "qb", { r: "hv", l: "batches" }],
    ["pool", "keys", { l: "sent already?", la: "r" }],
    ["pool", "backup"], ["pool", "dead"],
    ["pool", "prefs", { l: "opted out?", la: "r" }]
  ],
  notes: [],

  /* ---------- Tap a part ---------- */
  parts: {
    svc: { job: "Orders, payments, login, marketing: any team that needs to tell a user something." },
    api: { job: "Checks the request, saves it, and answers at once.",
      gone: "Every team calls the vendors on its own, with its own retries and its own idea of an opt-out.", hurts: ["svc"] },
    db: { job: "Keeps every notification and its status, plus the list of ones still to publish.",
      gone: "Nobody can say what was sent, to whom, or when.", hurts: ["api", "relay"] },
    relay: { job: "Reads the rows that aren't published yet and puts them in the right queue.",
      gone: "Requests are saved and accepted, but no worker ever hears about them.", hurts: ["qu", "qn", "qb"] },
    qu: { job: "Login codes and payment alerts. Nearly empty on purpose.",
      gone: "A login code waits in line with everything else.", hurts: ["wu"] },
    qn: { job: "Order updates and other everyday messages.",
      gone: "Everyday messages have to share a line with codes or with campaigns.", hurts: ["wn"] },
    qb: { job: "Campaigns. It's allowed to grow to millions.",
      gone: "A campaign lands on top of everyday messages.", hurts: ["wb"] },
    wu: { job: "Reserved for urgent messages, so they're idle most of the time.",
      gone: "A login code waits until a worker finishes a campaign batch.", hurts: ["qu"] },
    wn: { job: "Check for repeats and opt-outs, then call the vendor.",
      gone: "Order updates pile up in the queue.", hurts: ["qn"] },
    wb: { job: "Send campaigns at a speed the vendor allows.",
      gone: "Campaigns wait. Nothing urgent is affected.", hurts: ["qb"] },
    split: { job: "Turns one campaign into 5,000 batches of 1,000 people, and records which ones are done.",
      gone: "One request has to loop over 5 million people, and it fails part-way.", hurts: ["qb", "svc"] },
    keys: { job: "Remembers which notifications were already sent.",
      gone: "Every crash after a send means a second text to the same person.", hurts: ["prov"] },
    prefs: { job: "Who has turned off what, and their quiet hours. Checked just before sending.",
      gone: "People who opted out an hour ago still get the campaign.", hurts: ["wb"] },
    prov: { job: "Apple, Google, and the email and SMS companies. You can't fix them. You can only plan for them." },
    backup: { job: "A second vendor for urgent messages, when the first one fails.",
      gone: "When the vendor is down, nobody can log in.", hurts: ["wu"] },
    dead: { job: "Holds jobs that failed every retry, so a person can look at them.",
      gone: "Failed messages either retry forever or vanish without a trace.", hurts: ["wn"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "An order ships", on: ["svc", "api"],
      go: ["svc>api:order 118 shipped"],
      say: "Asha's order has just left the warehouse. The order service asks the notification API to email her. It shouldn't have to wait for an email company.",
      m: ["Time the order service can wait", "a few ms"] },
    { t: "Write it down first", on: ["db"],
      go: ["api>db:message + to-do row", "api>svc:accepted"],
      say: "The API saves the message and a 'still to publish' row together, so either both exist or neither does. Then it says 'accepted' and the order service moves on.",
      m: ["Can this message be lost now?", "No"] },
    { t: "Put it in a queue", on: ["relay", "qn"],
      go: ["db>relay:to-do row", "relay>qn:email Asha"],
      say: "A small process, the relay, reads the to-do rows and puts them in a queue. If it crashes, it carries on from the same rows when it restarts.",
      m: ["Waiting in the queue", "1"] },
    { t: "Check, then send", on: ["wn", "wu", "wb", "keys", "prefs", "prov"],
      go: ["qn>wn:email Asha", "pool>keys:sent already?", "pool>prefs:opted out?", "pool>prov:email"],
      say: "A worker picks it up and asks two questions: was this already sent, and has she opted out? Then it calls the email vendor.",
      m: ["Checks before every send", "2"] },
    { t: "Marketing presses send", on: ["split", "qb"],
      go: ["svc>split:5 million people", "split>qb:5,000 batches", "qb>wb:1 batch"],
      say: "A campaign for 5 million people arrives as one request. A splitter turns it into 5,000 batches, and they go into their own queue.",
      m: ["Waiting in the bulk queue", "5,000 batches"] },
    { t: "One second later, a login code", on: ["qu"],
      go: ["svc>api:login code", "api>db:save", "db>relay:to-do row", "relay>qu:login code", "qu>wu:login code", "pool>prov:login code"],
      say: "Ravi is trying to log in. His code uses a separate queue with its own workers, so it doesn't wait behind 5 million offers.",
      m: ["Ravi waits", "1.2 seconds"] },
    { t: "A worker crashes after sending", on: [],
      go: ["qn>wn:SMS 204", "pool>prov:SMS 204", "wn!x:crash", "qn>wn:SMS 204 again", "pool>keys:204 sent?", "keys!:yes, skip it"],
      say: "It sent the text but died before saying so. The queue hands the job to another worker. That one sees the key is marked as sent, and skips it.",
      m: ["Texts Asha receives", "1"] },
    { t: "The vendor goes down", on: ["backup", "dead"],
      go: ["pool>prov:login code", "prov!x:timeout", "pool>backup:login code", "pool>dead:gave up on an old email"],
      say: "Workers wait longer between tries, then stop calling a vendor that keeps failing. Urgent messages go to a backup. Jobs that fail every try are set aside for a person.",
      m: ["Login codes delayed by", "3 seconds"] },
    { t: "A change of mind", on: [],
      go: ["qb>wb:offer for Asha", "pool>prefs:opted out?", "prefs!:yes, 10 minutes ago", "wb!:dropped"],
      say: "Asha turned off marketing while her offer was waiting in the bulk queue. The check happens just before sending, so she never gets it.",
      m: ["Offers Asha receives", "0"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "async", short: "Send now or later",
      ask: "The order service calls your API. When does the message actually go to the email vendor?",
      opts: [
        { t: "Inside the API call, then return success", red: ["prov", "api", "svc"],
          go: ["svc>api:order shipped", "api>prov:email", "prov!x:10 seconds...", "api!x:still waiting", "svc!x:checkout fails"],
          fx: "The vendor slows from 200 ms to 10 seconds. Every API call now waits 10 seconds, connections run out, and placing an order fails because an email is slow." },
        { t: "Save it, queue it, return at once; workers send it", best: true,
          go: ["svc>api:order shipped", "api>db:save", "api>svc:accepted", "api>q:email", "q>w:email", "w>prov:email"],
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
          go: ["api>db:saved", "api!x:crash", "q!x:never told"],
          fx: "The row exists but no worker ever hears about it. At 50 million a day, rare still happens, and nobody notices until a customer complains." },
        { t: "Publish first, then save", red: ["q", "db"],
          go: ["api>q:email", "api!x:crash", "db!x:no record"],
          fx: "Now the opposite: a worker sends a message the database has no record of. You can't answer support questions or spot a repeat." },
        { t: "Save the notification and a 'to publish' row together; a relay publishes it", best: true,
          go: ["api>db:message + to-do row", "db>relay:unpublished rows", "relay>q:email"],
          fx: "Both rows are saved or neither is. If the relay dies, it picks up the unpublished rows when it restarts. This is called the outbox pattern." }
      ],
      beats: [
        "Losing a payment alert is the one thing we were told not to do, and writing to two systems can't be all-or-nothing.",
        "I'd write the notification and an outbox row in one transaction, and have a relay publish from the outbox.",
        "That's one more process to run, a small delay, and the relay can publish the same row twice.",
        "If losing a message were cheap, I'd publish directly and run a sweeper that requeues rows stuck in 'pending'."
      ] },

    { id: "lanes", short: "One queue or several",
      ask: "Marketing queues 5 million messages. One second later, someone asks for a login code.",
      opts: [
        { t: "One queue with plenty of workers", red: ["q"],
          go: ["relay>q:5 million offers", "relay>q:login code", "q!x:an hour in line"],
          fx: "At about 1,400 sends a second, 5 million messages take an hour. The login code is behind all of them." },
        { t: "One queue per channel: push, email, SMS", red: ["q"],
          go: ["relay>q:5 million emails", "relay>q:login code by email", "q!x:still the same line"],
          fx: "Better, since a slow SMS vendor no longer blocks email. But a login code sent by email still waits behind the email campaign." },
        { t: "Separate queues by urgency, each with its own workers", best: true,
          go: [["relay>qb:5 million offers", "relay>qu:login code"], ["qb>wb:offers", "qu>wu:login code"], "pool>prov:login code"],
          fx: "The campaign fills the bulk queue. The login code goes through a queue that is nearly empty. Inside each level you can still split by channel." }
      ],
      beats: [
        "A login code has 5 seconds and marketing has an hour, so they can't share a line.",
        "I'd split queues by urgency first, then by channel, with workers reserved for the urgent one.",
        "There are more queues to watch, and the urgent workers sit idle much of the time. I'm paying for that on purpose.",
        "If everything had the same deadline, I'd keep one queue per channel."
      ] },

    { id: "fanout", short: "Expand a campaign",
      ask: "Marketing presses send for 5 million people. Who turns that one request into 5 million messages?",
      opts: [
        { t: "The API loops over the audience and queues each one", red: ["api", "svc"],
          go: ["svc>api:5 million people", "api>db:1.8 million done", "api!x:timed out"],
          fx: "The request runs for minutes and times out at user 1.8 million. Nobody knows who was reached, and pressing send again repeats all of them." },
        { t: "A splitter creates batches of 1,000 users, and workers expand each batch", best: true,
          go: ["svc>split:5 million people", "split>qb:5,000 batches", "qb>wb:1 batch"],
          fx: "One request becomes 5,000 small jobs. If one fails, only that batch is retried. Pausing the campaign means you stop releasing batches." }
      ],
      beats: [
        "Expanding 5 million users takes far longer than a request should, and it will fail part-way at some point.",
        "I'd save the campaign, split the audience into batches of 1,000, and record progress per batch.",
        "A retried batch may repeat people it already reached, so each message still needs its own key.",
        "For an audience of a few hundred, I'd expand it in one background job."
      ] },

    { id: "dupes", short: "Stop duplicates",
      ask: "A worker sends the SMS, then crashes before telling the queue it's done. The queue gives the job to another worker.",
      opts: [
        { t: "Use a queue that guarantees exactly-once delivery", red: ["prov", "wn"],
          go: ["qn>wn:SMS 204", "pool>prov:SMS 204", "wn!x:crash", "qn>wn:SMS 204", "pool>prov:SMS 204 again"],
          fx: "That guarantee ends at the edge of the queue. The SMS vendor is outside it, so the second worker still sends a second text." },
        { t: "Mark the job done before sending", red: ["wn", "qn"],
          go: ["qn>wn:SMS 204", "qn!:marked done", "wn!x:crash", "prov!x:never sent"],
          fx: "No duplicates, but a crash after marking and before sending loses the message for good. We were told losing is worse." },
        { t: "Give each notification a key; claim it before sending, mark it sent after", best: true,
          go: ["qn>wn:SMS 204", "pool>keys:claim 204", "pool>prov:SMS 204", "pool>keys:204 is sent", "wn!x:crash", "qn>wn:SMS 204", "pool>keys:204?", "keys!:already sent"],
          fx: "The second worker sees the key is marked sent and skips it. One small gap stays open: a crash after the vendor accepts and before we mark it." }
      ],
      beats: [
        "Losing is worse than repeating, so the queue must deliver again after a crash, and that makes repeats certain.",
        "I'd claim a key per notification in Redis with a short expiry, send, then mark it sent. I'd pass the key to the vendor too if it accepts one.",
        "That's an extra lookup per send, and a crash in one narrow window can still repeat a message. I'd say that openly.",
        "For marketing I might mark it done first, because there a lost message costs less than an annoying repeat."
      ] },

    { id: "failure", short: "Handle a bad vendor",
      ask: "The email vendor starts timing out on every call. What do your workers do?",
      opts: [
        { t: "Retry straight away until it works", red: ["prov", "wu", "wn", "wb"],
          go: ["pool>prov:email", "prov!x:timeout", "pool>prov:email", "prov!x:timeout", "pool>prov:email", "wn!x:every worker is stuck"],
          fx: "Every worker is stuck retrying, and the struggling vendor gets several times its normal traffic, which keeps it down." },
        { t: "Mark it failed and tell the calling service", red: ["wn", "svc"],
          go: ["pool>prov:payment alert", "prov!x:timeout", "wn!x:marked failed", "svc!x:now it's your problem"],
          fx: "Simple, but a two-minute vendor problem becomes thousands of lost payment alerts, and every calling team has to write its own retries." },
        { t: "Wait longer between retries, stop calling when most fail, and switch urgent mail to a backup", best: true,
          go: ["pool>prov:login code", "prov!x:timeout", "pool>backup:login code", "pool>dead:gave up after 6 tries"],
          fx: "Workers stop wasting time on a vendor that is down. Urgent messages take another route. Jobs that fail every retry are set aside for a person to look at." }
      ],
      beats: [
        "Vendor outages are normal and usually short, and retrying hard makes them longer.",
        "I'd retry with growing, randomised waits, use a circuit breaker per vendor, a backup vendor for urgent mail, and a dead letter queue.",
        "A timeout doesn't prove it wasn't sent, so switching vendor can cause a duplicate. A second vendor also costs money and upkeep.",
        "For marketing alone I'd skip the backup and let the queue wait. And I'd never retry a login code that has expired."
      ],
      real: { t: "Amazon's advice to its own teams is similar: wait exponentially longer after each failure, add randomness, and only retry calls that are safe to repeat.", u: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter" } },

    { id: "prefs", short: "Check opt-outs",
      ask: "Someone turns off marketing while their message is already sitting in the bulk queue. Do they still get it?",
      opts: [
        { t: "Check preferences when the API accepts the request", red: ["api", "qb"],
          go: ["svc>api:offer for Ravi", "api!:he's opted in", "qb!:waits 40 minutes", "svc!:Ravi opts out", "qb>wb:offer", "pool>prov:offer"],
          fx: "The check passed 40 minutes ago. He opted out 10 minutes ago. The message goes out anyway, and in many countries that is a legal problem." },
        { t: "Check just before sending, in the worker", best: true,
          go: ["qb>wb:offer for Ravi", "pool>prefs:opted out?", "prefs!:yes", "wb!:dropped"],
          fx: "The worker sees the current setting and drops the message. Quiet hours work too, because the check happens at the time that matters." }
      ],
      beats: [
        "Bulk messages can wait an hour in the queue, and people's choices can change in that hour.",
        "I'd check opt-outs and quiet hours in the worker just before sending, using a Redis cache of preferences.",
        "It adds a lookup per send, we queue some messages we later drop, and the cache must be cleared when a setting changes.",
        "If messages left within a second or two, checking at the API would be enough. For big campaigns I'd do both, to avoid queueing people who already opted out."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "slow", t: "The email vendor takes 10 seconds to answer", red: ["prov", "wn", "wb"],
      go: ["pool>prov:email", "prov!:10 seconds each", "wn!x:all busy waiting", "qn!x:growing"],
      ask: "What runs out first, and what does the user notice?",
      a: ["Worker slots run out first. At 1,389 sends a second, 200 ms calls keep about 278 busy. At 10 seconds it takes 13,890.",
          "So the queue grows while nothing looks broken. CPU is low, because the workers are only waiting.",
          "Short timeouts and the circuit breaker free the workers. Urgent mail moves to the backup vendor and the rest waits in the queue."],
      line: "A slow dependency is worse than a dead one, because it holds on to my workers." },
    { id: "campaign", t: "A campaign and a login code hit the same vendor", red: ["prov", "wu", "wb"],
      go: [["qb>wb:offers", "qu>wu:login code"], "pool>prov:offers", "prov!x:rate limit reached", "pool>prov:login code", "prov!x:refused too"],
      ask: "You separated the queues. Why might the login code still be late?",
      a: ["The queues are separate, but the vendor account isn't. If the campaign uses up the vendor's rate limit, the login code is refused too.",
          "Reserve part of each vendor's limit for urgent traffic, for example by capping bulk workers at 80%.",
          "A separate vendor account or sender for marketing also keeps spam complaints from hurting login emails."],
      line: "Isolation has to go all the way to the shared limit, or it isn't isolation." },
    { id: "redis", t: "Redis restarts and loses the sent keys", red: ["keys", "prefs"],
      go: ["keys!x:empty", "qn>wn:payment alert", "pool>keys:sent already?", "keys!:no idea", "pool>prov:maybe twice"],
      ask: "Do you stop sending, or carry on?",
      a: ["Without the keys you can't tell what was already sent, so any job that comes back may go out twice.",
          "We were told a duplicate beats a loss, so carry on for login codes and payment alerts. Pause bulk until the keys are back.",
          "Preferences are different. If that cache is empty, read them from Postgres. Never assume that someone opted in."],
      line: "I decide per message type whether to carry on or stop, using the cost of being wrong." },
    { id: "pg", t: "Postgres goes down", red: ["db", "api", "relay"],
      go: ["svc>api:order shipped", "api>db:save", "db!x:down", "api>svc:try again soon", "qn>wn:already queued", "pool>prov:email"],
      ask: "Should the API keep accepting requests?",
      a: ["No. If it can't store a request, it can't promise to send it, so it returns an error and callers retry with the same key.",
          "What is already queued can still be sent. Workers hold status updates and write them when the database returns.",
          "Fail over to a standby. If it copies changes with a delay, the last moment of accepted requests can be lost, so use synchronous copying for urgent ones."],
      line: "I'd rather refuse a request clearly than accept it and lose it quietly." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "kafka", q: "Why not use Kafka for all of this?",
      weak: "Kafka would be more scalable, so we could switch to it later.",
      strong: "I need retries, delays and priorities for single messages more than I need replay, so a task queue such as RabbitMQ or SQS fits better. In a Kafka partition, one stuck message holds up those behind it unless I build retry topics. I'd choose Kafka if several teams needed to read or replay the same events." },
    { id: "delivered", q: "How do you know a notification was delivered?",
      weak: "The vendor returns 200, so we mark it delivered.",
      strong: "A 200 only means the vendor accepted it. I'd keep separate states: queued, accepted, delivered, failed. Email and SMS vendors report delivery later through webhooks, which can arrive twice or out of order, so a state may only move forward. For push, the app has to report that it was shown or opened." },
    { id: "monitor", q: "What would you put on the dashboard?",
      weak: "CPU, memory and the number of messages in the queue.",
      strong: "First, the time from request to vendor for login codes, at the 99th percentile, against the 5-second target. Then the age of the oldest message in each queue. I'd alert on age, not length, because a million messages in the bulk queue is normal. Then success rate per vendor and dead letter count." },
    { id: "tenx", q: "Traffic grows ten times. What breaks first?",
      weak: "We add more workers and more servers.",
      strong: "Workers scale easily, so they aren't the limit. Vendor rate limits come first, and those need a contract change, not code. Next is Postgres: 500 million rows a day is about 5,800 inserts a second on average. I'd partition by day, move old rows to cheap storage, and batch the status updates." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, but with fewer servers.",
      strong: "FastAPI, Postgres, and Celery with an urgent and a bulk queue, plus one vendor per channel. I'd keep the outbox and the key per notification from day one, because adding those later is painful. The backup vendor, the campaign splitter and the preferences cache can wait until volume asks for them." }
  ]
});
