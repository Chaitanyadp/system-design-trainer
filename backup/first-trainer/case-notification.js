// One interview case. The engine (app.js) renders any object of this shape.
window.CASES = window.CASES || [];
window.CASES.push({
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
      a: "Up to you.", why: "The answer changes nothing in the design, so it costs you a minute and earns nothing." },
    { q: "What is worse: losing a notification, or sending it twice?", key: true,
      a: "Losing one. A rare duplicate is fine. A missing payment alert is not.",
      why: "This picks your delivery guarantee: at least once, with duplicates removed as well as you can." },
    { q: "How many users are there, and how uneven is the traffic?", key: true,
      a: "10 million daily users and 50 million notifications a day. One campaign can target 5 million people.",
      why: "The average looks easy. The campaign is what breaks things, so ask about the peak." },
    { q: "Should I use Kafka or RabbitMQ?", key: false,
      a: "What would you pick, and why?", why: "That is your decision to make. Asking it hands the interviewer your best chance to show judgement." },
    { q: "Do we deliver messages ourselves, or go through outside providers?", key: true,
      a: "Through providers: APNs and FCM for push, vendors for email and SMS.",
      why: "The slowest and least reliable part of the system is now something you do not control." },
    { q: "Can people opt out or set quiet hours?", key: true,
      a: "Yes, per channel and per category. Login codes ignore quiet hours.",
      why: "There is a rule to check before every send, and the timing of that check turns out to matter." },
    { q: "What does the notification look like on the phone?", key: false,
      a: "Assume the mobile team handles that.", why: "A fair product question, but outside the system you were asked to design." }
  ],

  /* ---------- 2. Size ---------- */
  perDay: 50e6, rowBytes: 500, keepDays: 90,

  /* ---------- Diagram: from = first step it exists, to = last step ---------- */
  view: [1040, 540],
  nodes: [
    { id: "svc", k: "caller", x: 10, y: 180, t: ["App", "services"], from: 0 },
    { id: "api", k: "service", x: 186, y: 180, t: ["Notification", "API"], from: 0 },
    { id: "prov", k: "vendor", x: 890, y: 180, t: ["Push, email,", "SMS vendors"], from: 0 },
    { id: "db", k: "store", x: 186, y: 320, t: ["Postgres"], from: 1 },
    { id: "q", k: "queue", x: 538, y: 180, t: ["Queue"], from: 1, to: 2 },
    { id: "w", k: "worker", x: 714, y: 180, t: ["Workers"], from: 1, to: 2 },
    { id: "relay", k: "service", x: 362, y: 320, t: ["Outbox", "relay"], from: 2 },
    { id: "qu", k: "queue", x: 538, y: 40, t: ["Urgent", "queue"], from: 3 },
    { id: "qn", k: "queue", x: 538, y: 180, t: ["Normal", "queue"], from: 3 },
    { id: "qb", k: "queue", x: 538, y: 320, t: ["Bulk", "queue"], from: 3 },
    { id: "wu", k: "worker", x: 714, y: 40, t: ["Urgent", "workers"], from: 3 },
    { id: "wn", k: "worker", x: 714, y: 180, t: ["Normal", "workers"], from: 3 },
    { id: "wb", k: "worker", x: 714, y: 320, t: ["Bulk", "workers"], from: 3 },
    { id: "split", k: "service", x: 362, y: 460, t: ["Campaign", "splitter"], from: 4 },
    { id: "keys", k: "store", x: 650, y: 460, t: ["Sent keys", "(Redis)"], from: 5 },
    { id: "backup", k: "vendor", x: 890, y: 40, t: ["Backup", "vendor"], from: 6 },
    { id: "dead", k: "queue", x: 890, y: 320, t: ["Dead letter", "queue"], from: 6 },
    { id: "prefs", k: "store", x: 820, y: 460, t: ["Preferences", "cache"], from: 7 }
  ],
  frames: [{ x: 696, y: 22, w: 168, h: 370, from: 3 }],
  edges: [
    { d: "M140 210H178", from: 0 },
    { d: "M316 210H882", from: 0, to: 0, l: "calls and waits", x: 603, y: 198 },
    { d: "M316 210H530", from: 1, to: 1, l: "publishes", x: 427, y: 198 },
    { d: "M251 240V320", from: 1, l: "saves", x: 262, y: 286, a: "start" },
    { d: "M668 210H706", from: 1, to: 2 },
    { d: "M844 210H882", from: 1, to: 2 },
    { d: "M316 350H354", from: 2 },
    { d: "M492 350H515V210H530", from: 2, to: 2 },
    { d: "M492 350H515V70H530", from: 3 },
    { d: "M492 350H515V210H530", from: 3 },
    { d: "M492 350H530", from: 3 },
    { d: "M668 70H706", from: 3 }, { d: "M668 210H706", from: 3 }, { d: "M668 350H706", from: 3 },
    { d: "M864 210H882", from: 3 },
    { d: "M75 240V490H354", from: 4, l: "one campaign", x: 218, y: 478 },
    { d: "M492 490H603V380", from: 4, l: "batches", x: 548, y: 478 },
    { d: "M740 392V460", from: 5, l: "sent already?", x: 731, y: 432, a: "end" },
    { d: "M864 70H882", from: 6 }, { d: "M864 350H882", from: 6 },
    { d: "M838 392V460", from: 7, l: "opted out?", x: 848, y: 432, a: "start" }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "async", short: "Send now or later",
      ask: "The order service calls your API. When does the message actually go to the email vendor?",
      opts: [
        { t: "Inside the API call, then return success",
          fx: "The vendor slows from 200 ms to 10 seconds. Every API call now waits 10 seconds, connections run out, and placing an order fails because an email is slow.", red: ["prov", "api", "svc"] },
        { t: "Save it, queue it, return at once; workers send it", best: true,
          fx: "The order service gets its answer in milliseconds. A slow vendor now makes a queue longer instead of making orders fail." }
      ],
      beats: [
        "Vendors are slow and fail in ways we can't control, and order placement must not depend on them.",
        "I'd accept the request, store it, and let workers send it from a queue.",
        "The caller only learns that we accepted it, not that it arrived, so I need a status they can look up.",
        "At a few sends a minute for an internal tool, I'd call the vendor directly and skip the queue."
      ] },
    { id: "outbox", short: "Save and queue safely",
      ask: "You save the notification in Postgres and publish it to the queue. The process dies between those two steps. What happens?",
      opts: [
        { t: "Save first, then publish. A crash in between is rare",
          fx: "The row exists but no worker ever hears about it. At 50 million a day, rare still happens, and nobody notices until a customer complains.", red: ["db", "q"] },
        { t: "Publish first, then save",
          fx: "Now the opposite: a worker sends a message the database has no record of. You can't answer support questions or spot a repeat.", red: ["q", "db"] },
        { t: "Save the notification and a 'to publish' row together; a relay publishes it", best: true,
          fx: "Both rows commit or neither does. If the relay dies, it picks up the unpublished rows when it restarts. This is the outbox pattern." }
      ],
      beats: [
        "Losing a payment alert is the one thing we were told not to do, and two separate writes can't be made atomic.",
        "I'd write the notification and an outbox row in one transaction, and have a relay publish from the outbox.",
        "That's one more process to run, a small polling delay, and the relay can publish the same row twice.",
        "If losing a message were cheap, I'd publish directly and run a sweeper that requeues rows stuck in 'pending'."
      ] },
    { id: "lanes", short: "One queue or several",
      ask: "Marketing queues 5 million messages. One second later, someone asks for a login code.",
      opts: [
        { t: "One queue with plenty of workers",
          fx: "At about 1,400 sends a second, 5 million messages take an hour. The login code is behind all of them.", red: ["q"] },
        { t: "One queue per channel: push, email, SMS",
          fx: "Better, since a slow SMS vendor no longer blocks email. But a login code sent by email still waits behind the email campaign.", red: ["q"] },
        { t: "Separate queues by urgency, each with its own workers", best: true,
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
        { t: "The API loops over the audience and queues each one",
          fx: "The request runs for minutes and times out at user 1.8 million. Nobody knows who was reached, and pressing send again repeats all of them.", red: ["api", "svc"] },
        { t: "A splitter creates batches of 1,000 users, and workers expand each batch", best: true,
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
        { t: "Use a queue that guarantees exactly-once delivery",
          fx: "That guarantee ends at the edge of the queue. The SMS vendor is outside it, so the second worker still sends a second text.", red: ["prov", "wn"] },
        { t: "Mark the job done before sending",
          fx: "No duplicates, but a crash after marking and before sending loses the message for good. We were told losing is worse.", red: ["wn", "qn"] },
        { t: "Give each notification a key; claim it before sending, mark it sent after", best: true,
          fx: "The second worker sees the key is marked sent and skips it. One small gap stays open: a crash after the vendor accepts and before we mark it." }
      ],
      beats: [
        "Losing is worse than repeating, so the queue must redeliver, and that makes repeats certain.",
        "I'd claim a key per notification in Redis with a short expiry, send, then mark it sent. I'd pass the key to the vendor too if it accepts one.",
        "That's an extra lookup per send, and a crash in one narrow window can still repeat a message. I'd say that openly.",
        "For marketing I might mark it done first, because there a lost message costs less than an annoying repeat."
      ] },
    { id: "failure", short: "Handle a bad vendor",
      ask: "The email vendor starts timing out on every call. What do your workers do?",
      opts: [
        { t: "Retry straight away until it works",
          fx: "Every worker is stuck retrying, and the struggling vendor gets several times its normal traffic, which keeps it down.", red: ["prov", "wu", "wn", "wb"] },
        { t: "Mark it failed and tell the calling service",
          fx: "Simple, but a two-minute vendor problem becomes thousands of lost payment alerts, and every calling team has to write its own retries.", red: ["wn", "svc"] },
        { t: "Wait longer between retries, stop calling when most fail, and switch urgent mail to a backup", best: true,
          fx: "Workers stop wasting time on a vendor that is down. Urgent messages take another route. Jobs that fail every retry are set aside for a person to look at." }
      ],
      beats: [
        "Vendor outages are normal and usually short, and retrying hard makes them longer.",
        "I'd retry with growing, randomised waits, use a circuit breaker per vendor, a backup vendor for urgent mail, and a dead letter queue.",
        "A timeout doesn't prove it wasn't sent, so switching vendor can cause a duplicate. A second vendor also costs money and upkeep.",
        "For marketing alone I'd skip the backup and let the queue wait. And I'd never retry a login code that has expired."
      ] },
    { id: "prefs", short: "Check opt-outs",
      ask: "Someone turns off marketing while their message is already sitting in the bulk queue. Do they still get it?",
      opts: [
        { t: "Check preferences when the API accepts the request",
          fx: "The check passed 40 minutes ago. They opted out 10 minutes ago. The message goes out anyway, and in many countries that is a legal problem.", red: ["api", "qb"] },
        { t: "Check just before sending, in the worker", best: true,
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
      ask: "What runs out first, and what does the user notice?",
      a: ["Worker slots run out first. At 1,389 sends a second, 200 ms calls keep about 278 busy. At 10 seconds it takes 13,890.",
          "So the queue grows while nothing looks broken. CPU is low, because the workers are only waiting.",
          "Short timeouts and the circuit breaker free the workers. Urgent mail moves to the backup vendor and the rest waits in the queue."],
      line: "A slow dependency is worse than a dead one, because it holds on to my workers." },
    { id: "campaign", t: "A campaign and a login code hit the same vendor", red: ["prov", "wu", "wb"],
      ask: "You separated the queues. Why might the login code still be late?",
      a: ["The queues are separate, but the vendor account isn't. If the campaign uses up the vendor's rate limit, the login code is refused too.",
          "Reserve part of each vendor's limit for urgent traffic, for example by capping bulk workers at 80%.",
          "A separate vendor account or sender for marketing also keeps spam complaints from hurting login emails."],
      line: "Isolation has to go all the way to the shared limit, or it isn't isolation." },
    { id: "redis", t: "Redis restarts and loses the sent keys", red: ["keys", "prefs"],
      ask: "Do you stop sending, or carry on?",
      a: ["Without the keys you can't tell what was already sent, so any redelivered job may go out twice.",
          "We were told a duplicate beats a loss, so carry on for login codes and payment alerts. Pause bulk until the keys are back.",
          "Preferences are different. If that cache is empty, read them from Postgres. Never assume that someone opted in."],
      line: "I decide per message type whether to carry on or stop, using the cost of being wrong." },
    { id: "pg", t: "Postgres goes down", red: ["db", "api", "relay"],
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
      strong: "I need per-message retries, delays and priorities more than I need replay, so a task queue such as RabbitMQ or SQS fits better. In a Kafka partition, one stuck message holds up those behind it unless I build retry topics. I'd choose Kafka if several teams needed to read or replay the same events." },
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
  ],

  rubric: ["Clarified the goal", "Used numbers", "Explained trade-offs", "Handled failure", "Communicated clearly"]
});
