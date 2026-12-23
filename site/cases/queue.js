// Distributed queue. The format is described in CLAUDE.md.
{
// A message has 1 KB. Three copies of everything. One reader manages 2,000 messages a second. A machine holds 40 TB.
const MB = v => v.rate * v.kb / 1000;
const TB = v => MB(v) * 86400 * v.days / 1e6 * 3;
const big = tb => tb < 1 ? N(Math.max(1, Math.round(tb * 1000))) + " GB" : ABOUT(Math.round(tb)) + " TB";
const mbs = m => m < 1 ? "less than 1 MB" : m < 1000 ? ABOUT(Math.round(m)) + " MB" : (m / 1000).toFixed(1) + " GB";

// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption, see: what each one has afterwards.
const LOG = [
  { m: "shop>log:Order 5071 was placed", c: "The order service sends a message: order 5071 was placed." },
  { m: "log!:Stored as message number 880", c: "The queue adds it at the end and gives it the next number, 880." },
  { m: "log>bill:Give me everything from number 880", c: "Billing asks for everything from number 880. It gets the message, and the message stays in the queue." },
  { m: "log>ship:Give me everything from number 640", c: "Shipping is slower. It's still at number 640, and reads on from there. It'll reach 880 later." },
  { m: "ship!:Reads at its own speed", c: "Neither reader waits for the other." }
];
const PART = [
  { m: "shop>a:Order 5071 was placed", c: "The queue calculates a part from the order number. For 5071 it's always part 7, on machine A." },
  { m: "shop>more:Order 5072 was placed", c: "The next order, 5072, goes to another part." },
  { m: "shop>a:Order 5071 was paid", c: "The payment for 5071 goes to part 7 again, behind the first message." },
  { m: "a>bill:Order 5071 placed, then paid", c: "Only one billing worker reads part 7, so it gets both messages." },
  { m: "bill!:Handles them in the right order", c: "It sees \"placed\" first and \"paid\" second, just as they happened." }
];
const COPIES = [
  { m: "shop>a:Order 5071 was paid", c: "The order service sends the message to machine A, the leader of part 7.", see: { a: "up to 881" } },
  { m: ["a>b:Copy message 881", "a>c:Copy message 881"], c: "B and C follow part 7. Each writes its own copy to its disk.", see: { b: "up to 881", c: "up to 881" } },
  { m: ["b>a:881 is on my disk", "c>a:881 is on my disk"], c: "Both tell A that they have it." },
  { m: "a>shop:Got it, your message is safe", c: "Only now does A answer \"got it\"." },
  { m: "a>bill:Message 881: order 5071 was paid", c: "And only now may billing see the message." }
];
const LEADER = [
  { m: "vote>a:Are you still there?", c: "The voters check on machine A all the time." },
  { m: "a!x:No answer", c: "A doesn't answer. It may be dead, or only cut off." },
  { m: "vote!:3 of 5 agree: B leads, round 12", c: "Three of the five voters are enough. They make B the leader, and count the <b>round</b> up to 12.", see: { b: "leads, round 12" } },
  { m: "shop>b:Message 882: order 5071 was sent", c: "The order service sends its next message to B.", see: { b: "up to 882, round 12" } },
  { m: "a!:Back again, still thinks it's round 11", c: "A minute later, A wakes up. It still believes that it's the leader.", see: { a: "thinks it leads" } },
  { m: "vote>a:It's round 12 now. Follow B", c: "Round 11 is over. A drops anything that never reached the others, copies what it missed, and follows B.", see: { a: "follows B" } }
];
const FETCH = [
  { m: "bill>a:From number 882, at most 1 MB", c: "Billing asks when it has time. It says where to start, and how much it can take." },
  { m: "a>bill:Here are 500 messages", c: "It gets them in one bundle." },
  { m: "ship>a:From number 640, at most 1 MB", c: "Shipping is further behind, and asks from its own number." },
  { m: "a>ship:Here are 742 messages", c: "It gets its own bundle." },
  { m: "bill>a:From number 1382. I can wait", c: "Billing has caught up. It asks again, and says that it's willing to wait." },
  { m: "a!:Answers as soon as something arrives", c: "A keeps the question open. When a new message comes in, it answers at once." }
];
const MARKS = [
  { m: "a>bill:Message 881: order 5071 was paid", c: "A worker gets message 881." },
  { m: "bill!:Writes the bill for order 5071", c: "It writes the bill first." },
  { m: "bill!x:Dies before moving the bookmark", c: "Then it dies. The bookmark still says that 881 comes next." },
  { m: "marks>bill:Part 7: go on from message 881", c: "Another worker takes over part 7, and reads the bookmark." },
  { m: "a>bill:Message 881 once more", c: "So it gets the same message again." },
  { m: "bill!:Order 5071 already has a bill", c: "It sees that the bill exists, and moves on. No second bill." }
];
const KEEP = [
  { m: "b>cold:Copy of yesterday's finished files", c: "After a day, B copies the finished files of part 7 to cheap storage." },
  { m: "b!:Deletes its copy on the fast disk", c: "When they're safe there, the three machines delete theirs from the fast disks." },
  { m: "bill>a:Send me everything from Tuesday", c: "On Friday, billing wants to read Tuesday again." },
  { m: "cold>b:Tuesday's files", c: "A machine fetches the files from cheap storage." },
  { m: "b>a:Tuesday's files", c: "B passes them to A, the leader." },
  { m: "a>bill:Tuesday's messages", c: "Billing gets them in the usual way, only a little slower." }
];

CASE({
  id: "queue",
  name: "Distributed queue",
  prompt: "Design a message queue like Kafka: many services put messages in, many others read them, nothing gets lost when a machine dies, and a slow reader holds nobody up.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,
  has: { a: "Machine A has", b: "Machine B has", c: "Machine C has" },

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many services read the same message?", key: true,
      a: "Several. An order goes to billing, to shipping, and to three others.",
      why: "If five services need the same message, it can't disappear as soon as the first one has read it. That decides what kind of queue this is." },
    { q: "Does the order of messages matter?", key: true,
      a: "For the same order, yes. 'Cancelled' mustn't come before 'paid'. Between two orders, no.",
      why: "This answer lets you split the work. A single line for all messages would be too slow. No order at all would be wrong. Order within one customer order is enough." },
    { q: "May a message get lost?", key: true,
      a: "No. Once we've said 'got it', it has to survive a dead machine.",
      why: "Then one copy isn't enough. You need copies on several machines, and you have to be careful about the moment when you say 'got it'." },
    { q: "May a message be handled twice?", key: true,
      a: "Now and then, if the reader can tell.",
      why: "That makes the design much easier. Handling each message exactly once across several systems is something a queue can't promise on its own." },
    { q: "Do readers want to read old messages again?", key: true,
      a: "Yes, up to a week back. For example after a mistake.",
      why: "So messages stay after they've been read. That needs a lot of disk space, and it changes what you do with old data." },
    { q: "How large is a message?", key: false,
      a: "About 1 KB. Nothing over 1 MB.",
      why: "You need this for the size calculation, but it doesn't change the drawing. For something large like a video, you'd send a link to the file." },
    { q: "How quickly does a message have to arrive?", key: false,
      a: "Usually within a few hundredths of a second.",
      why: "Good to know, but it isn't the hard part. For most of these messages, even a second would be fine." },
    { q: "Which languages are the services written in?", key: false,
      a: "Five different ones.",
      why: "It doesn't change the design. It's only a reason to keep the small program that each service uses to talk to the queue simple." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "How fast is it, and how much disk does it need?",
    intro: "Every message is stored three times, on three different machines, and it stays for days after it's been read. Move the sliders, and watch the third one: how long do you keep the messages?",
    inputs: [
      { k: "rate", label: "Messages arriving per second", min: 1000, max: 2000000, step: 1000, val: 200000, f: v => N(v) },
      { k: "kb", label: "Size of one message, in KB", min: 1, max: 20, step: 1, val: 1, f: v => String(v) },
      { k: "days", label: "Days that messages are kept", min: 1, max: 60, step: 1, val: 7, f: v => String(v) }
    ],
    out: [
      { f: v => mbs(MB(v) * 3) + " a second", t: "written to disks, counting all three copies" },
      { f: v => big(TB(v)), t: "stored, counting all three copies" },
      { f: v => N(Math.max(3, Math.ceil(TB(v) / 40))), t: "machines needed, if each one holds 40 TB" }
    ],
    say: v => `${N(v.rate)} messages arrive per second, and each has ${v.kb} KB. That's ${mbs(MB(v))} a second. With three copies, the disks write ${mbs(MB(v) * 3)} a second. ${v.days === 1 ? "In one day" : "In " + v.days + " days"}, that adds up to ${big(TB(v))}, so I need ${N(Math.max(3, Math.ceil(TB(v) / 40)))} machines just for the disk space. Each of them then writes about ${ABOUT(Math.max(1, Math.round(MB(v) * 3 / Math.max(3, Math.ceil(TB(v) / 40)))))} MB a second. A disk can do that, if it writes one thing after the other. So disk space matters more than speed here. On the reading side, one billing worker handles about 2,000 messages a second, so I need ${N(Math.max(1, Math.ceil(v.rate / 2000)))} of them at the same time, and at least as many parts for them to share.`,
    more: v => [
      `That's only the average. At the busiest moment it can be twice as much. So I'd plan for ${mbs(MB(v) * 6)} a second on the disks and ${v.rate > 1000 ? N(Math.ceil(v.rate / 1000)) + " billing workers" : "one billing worker"}, and for more parts than that.`,
      `For the machines, I'd add at least two spare ones, and put the same number into each of three buildings. That makes ${N(Math.ceil((Math.max(3, Math.ceil(TB(v) / 40)) + 2) / 3) * 3)}.`,
      "If a full machine fails, its 40 TB have to be copied again. At 200 MB a second, one machine would need more than two days for that. So several machines have to share the copying."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "shop", k: "caller", c: 0, r: 1, t: ["Order", "service"], s: "sends messages", from: 0 },
    { id: "tab", k: "store", c: 1.4, r: 1, t: ["A table", "as a queue"], s: "rows get deleted", from: 0, to: 0 },
    { id: "bill", k: "worker", c: 4.2, r: 1, t: ["Billing"], s: "writes the bills", from: 0 },
    { id: "ship", k: "worker", c: 4.2, r: 0, t: ["Shipping"], s: "packs the parcels", from: 0 },
    { id: "log", k: "store", c: 1.4, r: 1, t: ["The log"], s: "only grows", from: 1, to: 1 },
    { id: "a", k: "store", c: 1.4, r: 1, t: ["Part 7", "machine A"], from: 2 },
    { id: "more", k: "store", c: 0, r: 0, t: ["239 other", "parts"], from: 2 },
    { id: "b", k: "store", c: 1.4, r: 2.15, t: ["Part 7", "machine B"], s: "keeps a copy", from: 3 },
    { id: "c", k: "store", c: 2.8, r: 2.15, t: ["Part 7", "machine C"], s: "keeps a copy", from: 3 },
    { id: "vote", k: "service", c: 1.4, r: 0, t: ["Voters"], from: 4 },
    { id: "marks", k: "store", c: 5.5, r: 1, t: ["Bookmarks"], s: "who reads where", from: 6 },
    { id: "cold", k: "vendor", c: 0, r: 2.15, t: ["Cheap", "storage"], s: "for old files", from: 7 }
  ],
  edges: [
    ["shop", "tab", { to: 0 }], ["tab", "bill", { to: 0 }], ["tab", "ship", { r: "hvh", to: 0 }],
    ["shop", "log", { to: 1 }], ["log", "bill", { to: 1 }], ["log", "ship", { r: "hvh", to: 1 }],
    ["shop", "a"], ["shop", "b", { r: "vh", from: 4, to: 4 }], ["shop", "more"], ["a", "bill"], ["a", "ship", { r: "hvh" }],
    ["a", "b"], ["a", "c", { r: "hvh", mx: 465 }], ["vote", "a"], ["bill", "marks"], ["ship", "marks", { r: "hv" }], ["b", "cold"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    shop: { job: "Reports everything that happens to an order: placed, paid, cancelled, sent. It first saves each message in its own database, in the same step as the order itself, and deletes it only after the queue says 'got it'. So a crash in between loses nothing. We follow order 5071." },
    bill: { job: "Writes a bill for each order. It runs as many workers. They share the parts between them, and each part is read by only one worker.",
      gone: "No bills are written for now. The messages stay in the queue, and billing goes on from its bookmark later.", hurts: ["marks"] },
    ship: { job: "Tells the warehouse what to pack. It reads the same messages as billing, at its own speed.",
      gone: "Nothing gets packed. Billing doesn't notice anything.", hurts: ["marks"] },
    a: { job: "Leads part 7. All messages about order 5071 go here, one after the other, and each gets a number. A answers 'got it' only when the other copies have the message, too.",
      gone: "B or C takes over within seconds, with every message that was confirmed.", hurts: ["shop", "bill", "ship"] },
    more: { job: "The other parts of the queue. Each has its own leader and two followers. They're spread out, so every machine leads some parts and follows others.",
      gone: "If a machine dies, each part that it led gets a new leader. The new leaders are different machines, so no single one takes all the extra work.", hurts: ["shop"] },
    b: { job: "A follower of part 7. It keeps asking A for new messages and writes them down in the same order.",
      gone: "A and C are enough to go on. When B is back, it copies what it has missed.", hurts: ["cold"] },
    c: { job: "The second follower. A, B and C stand in three different buildings, so one power cut can't take out two of them.",
      gone: "A and B are enough to go on. If one of those fails too, part 7 stops taking new messages.", hurts: ["a"] },
    vote: { job: "Five small machines in three buildings. They agree on who leads each part, and on which copies are up to date. A decision counts when three of them have written it down.",
      gone: "Everything goes on until the next machine fails. Then its parts stand still, because nobody can choose a new leader or change the list until three of the five are back.", hurts: ["a"] },
    marks: { job: "Stores one number for each group of readers and each part: the message that comes next. The queue keeps it itself, also with three copies. The machine that leads a group's bookmarks also notices when a worker is missing, and gives its parts to the others.",
      gone: "If the bookmarks are lost, a group has to start at the oldest message or at the newest one. Somebody has to choose which.", hurts: ["bill", "ship"] },
    cold: { job: "Holds the finished files that are older than a day. It's slower, but costs only a fraction as much.",
      gone: "Anyone who reads messages older than a day has to wait. Until it's back, nothing is deleted from the fast disks, so they need spare room.", hurts: ["bill"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "A table as a queue", step: 0, on: ["shop", "tab", "bill", "ship"],
      say: "The order service has to tell billing and shipping about order 5071. The first idea is a database table. The order service adds a row for each <b>message</b>, a short note saying what happened. A reader takes the row and deletes it.",
      go: [{ m: "shop>tab:Order 5071 was placed", c: "The order service writes a row: order 5071 was placed." },
        { m: "tab>bill:Order 5071 was placed", c: "Billing reads the row first." },
        { m: "bill>tab:Done, delete the row", c: "Billing is done with it, so it deletes the row." },
        { m: "ship>tab:Is there anything new?", c: "Now shipping comes along and asks for new rows." },
        { m: "tab!x:Order 5071 is already gone", c: "The row has been deleted, so shipping never hears about the order." }],
      why: "A table like this works when exactly one reader takes each row. Here two readers need it. And at 200,000 messages a second, the database is also busy just deleting rows.",
      tell: "A queue that deletes on read gives each message to one consumer. I need every message to reach several independent consumers.",
      m: ["Services that saw order 5071", "1 of 2"] },
    { t: "Keep the messages", step: 1, on: ["log"], off: ["tab"],
      say: "Now nothing gets deleted when somebody reads it. New messages are only added at the end, like entries in a diary. That's called an <b>append-only log</b>. Each message gets a number. Each group of readers just remembers which number comes next, like a bookmark. That number is called its <b>offset</b>.",
      go: LOG,
      why: "Reading changes nothing in the log. So billing at 880 and shipping at 640 don't get in each other's way, and a new reader can join without the sender knowing.",
      tell: "I'd use an append-only log. Messages aren't deleted on read. Each consumer group tracks its own offset.",
      m: ["Services that can see order 5071", "all that want to"] },
    { t: "240 logs instead of one", step: 2, on: ["a", "more"], off: ["log"],
      say: "One log lives on one machine, and one reader after the other is far too slow for 200,000 messages a second. So the log is split into 240 smaller logs, called parts or <b>partitions</b>. The order number decides which part a message goes to, so all messages about one order stay together. Each part numbers its own messages, and within one group only one worker reads each part.",
      go: PART,
      why: "Within a part, the order is fixed. Between two different orders, there's no promised order, and nobody needs one. Each group can now have up to 240 workers reading at once.",
      tell: "I partition by order number. Ordering is guaranteed within a partition, and the partition count limits how many consumers can work in parallel.",
      m: ["Workers that can share the work", "up to 240"] },
    { t: "Copies before we say 'got it'", step: 3, on: ["b", "c"],
      at: { a: "up to 880", b: "up to 880", c: "up to 880" },
      say: "So far part 7 exists only on machine A. If A burns down, the messages are gone. So two more machines, B and C, copy every message. A is the <b>leader</b>: it takes new messages. B and C are <b>followers</b>. This copying is called <b>replication</b>.",
      go: COPIES,
      why: "A says 'got it' only after the copies exist. So if A burns down now, message 881 is still on B and C. Billing also can't act on a message that could still disappear.",
      tell: "Each partition has one leader and two followers. The leader acknowledges a write only when all in-sync replicas (the copies that are keeping up) have it on disk.",
      m: ["Copies before 'got it'", "3"] },
    { t: "Machine A stops answering", step: 4, on: ["vote"],
      at: { a: "up to 881", b: "up to 881", c: "up to 881" },
      say: "Somebody has to decide who leads part 7 when A goes silent. B can't decide on its own, because it can't tell a dead machine from a cut cable. So five small machines, the <b>voters</b>, decide by majority. Each new leader gets a higher <b>round</b> number.",
      go: LEADER,
      why: "Two majorities of five always share a voter, so there can't be two decisions for the same round. And because A's round number is old, nobody accepts its orders any more.",
      tell: "Leader election goes through a quorum of five. Every leader has an epoch number, and requests with an older epoch are refused.",
      m: ["Part 7 takes no messages for", "4 seconds"] },
    { t: "Readers ask for messages", step: 5, on: [],
      say: "Later, A has caught up, and the voters let it lead again. How do messages get to the readers? The queue doesn't send them on its own, because it can't know how much each reader can handle. Each reader asks for them. If there's nothing new, its question just stays open. That's called <b>long polling</b>.",
      go: FETCH,
      why: "Every reader takes as much as it can, when it can. A slow one falls behind, but it slows down nobody else, and it can catch up later.",
      tell: "Consumers pull in batches, with long polling. So a slow consumer only builds up lag, and doesn't get overloaded.",
      m: ["Speed of each reader", "its own"] },
    { t: "Work first, bookmark second", step: 6, on: ["marks"],
      say: "Back to message 881 for a moment. A billing worker has to do two things: write the bill, and move its bookmark. It can die between the two. So it writes the bill <b>first</b>, and moves the bookmark <b>afterwards</b>. Then a crash means the message comes again, and it isn't lost.",
      go: MARKS,
      why: "The message can arrive twice, so the reader has to notice repeats. Here that's easy: the order number tells it that the bill already exists.",
      tell: "I commit the offset after processing, which gives at-least-once delivery. The consumer is idempotent, so a repeat does no harm.",
      m: ["Bills for order 5071", "1"] },
    { t: "Old messages move out", on: ["cold"],
      say: "Keeping seven days on fast disks is expensive. The log is kept as files. After one day, finished files move to <b>cheap storage</b>, leaving 52 TB on fast disks instead of 360 (all three copies counted). On Friday, billing finds a mistake in its program. A corrected copy reads everything again from Tuesday, and writes into a new table. Its calls to the bank and its e-mails stay switched off.",
      go: KEEP,
      why: "Reading again is possible because the messages are still there. The reader only has to set its bookmark back. Nearly all reading happens on new messages, so the slower storage is rarely used.",
      tell: "With tiered storage, recent data stays on local disks and older segments go to object storage. Consumers can rewind within the retention period.",
      m: ["On fast disks", "52 TB, not 360"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "log", short: "After a message is read",
      ask: "Order 5071 has to reach billing and shipping. Shipping is often slower. What happens to a message after somebody has read it?",
      opts: [
        { t: "It's deleted, like a task that's done", red: ["tab", "ship"],
          go: ["shop>tab:Order 5071 was placed", "tab>bill:Order 5071 was placed", "bill>tab:Done, delete the row", "ship>tab:Is there anything new?", "tab!x:Order 5071 is already gone"],
          fx: "For a job that exactly one worker has to do, such as making a small version of a picture, this is right, and there are good products for it. But here several services want to see the same message, and the first one removes it. Deleting single rows is also expensive: each time, the database has to change both the table and its index (the list it uses to find rows) on disk." },
        { t: "Each reader gets its own queue with its own copy", red: ["tab", "shop"],
          go: ["shop>tab:Order 5071, a copy for billing", "shop>tab:Order 5071, a copy for shipping", "shop>tab:And copies for 3 other services", "tab!x:Everything is stored 5 times"],
          fx: "Then no reader gets in another's way, and with two readers I'd do it. But with five readers, every message is stored five times, and later ten times. If shipping stops, its queue keeps growing. And a service that joins next month finds nothing, because nobody made copies for it." },
        { t: "It stays. Messages are only added, and each reader remembers its place", best: true,
          go: LOG,
          fx: "The queue is a file that only grows at the end, which is the fastest thing a disk can do. To the queue, a reader is just a number: \"I'm at 880.\" A sixth reader costs almost nothing. And a reader that made a mistake can set its number back and read again. This is an <b>append-only log</b>." }
      ],
      beats: [
        "The real question is who keeps track of what's done: the queue, or each reader.",
        "I'd leave it to the reader. The queue only adds messages at the end and numbers them. Each group of readers remembers its own number, the offset.",
        "The price is that the queue doesn't know whether a single message was handled. One message that can't be handled holds up everything behind it, so readers need a place to set it aside.",
        "For long tasks that belong to exactly one worker, I'd use a queue that deletes, such as SQS or RabbitMQ."
      ],
      real: { t: "Kafka's makers describe it this way. Messages are added to a log at the end, which is much faster than writing all over the disk. A reader's place is one number for each part, and it can go back.", u: "https://kafka.apache.org/44/design/design/" } },

    { id: "part", short: "More than one worker",
      ask: "200,000 messages arrive each second. One billing worker handles 2,000. If 100 workers read at the same time, how do you keep the messages of one order in the right order?",
      opts: [
        { t: "One log, and the 100 workers take turns", red: ["log", "bill"],
          go: ["log>bill:Worker 1 gets: order 5071 paid", "log>bill:Worker 2 gets: order 5071 cancelled", "bill!:Worker 2 happens to be faster", "bill!x:Cancelled is handled before paid"],
          fx: "It sounds fair, and no worker stands idle. For messages that have nothing to do with each other, it works. But \"paid\" and \"cancelled\" for order 5071 go to two different workers, and the second one may finish first. The log is also still on one machine, which has to take everything." },
        { t: "100 logs, and each message goes to a random one", red: ["log", "bill"],
          go: ["shop>log:Into log 3: order 5071 paid", "shop>log:Into log 58: order 5071 cancelled", "log>bill:Log 58 happens to be read first", "bill!x:Cancelled is handled before paid"],
          fx: "Now many machines share the work evenly. For measurements that are only added up, I'd do it. But messages about one order land in different logs, and nobody knows which came first. Each reader would have to sort them itself, and wait for messages that might still arrive." },
        { t: "Many logs, and the order number decides which one", best: true,
          go: PART,
          fx: "A calculation turns 5071 into a part number, and the result is always the same: part 7. Inside a part the order is fixed, and only one worker of each group reads it. I'd take 240 parts, not 100, because a group can't have more busy workers than there are parts. With twice the usual traffic, each part gets about 1,700 messages a second, which one worker can still handle. And 240 divides evenly among many different numbers of workers." }
      ],
      beats: [
        "Nobody needs one order across all messages. We only need it within a single customer order.",
        "So I'd split the log into 240 partitions, and choose the partition by the order number. Inside a partition everything stays in order, and only one worker of a group reads it.",
        "The risk is a single key with a huge number of messages: its partition gets too full, and more machines don't help. And if the number of partitions changes, orders move to other partitions.",
        "If order didn't matter at all, I'd spread the messages evenly."
      ] },

    { id: "copies", short: "When to say 'got it'",
      ask: "Machine A has written \"order 5071 was paid\" to its disk. When may it answer \"got it\" to the order service?",
      opts: [
        { t: "At once. The copies follow a moment later", red: ["a", "shop"],
          go: ["shop>a:Order 5071 was paid", "a>shop:Got it", "a!x:Machine A burns down", "shop!:Has already deleted its own copy", "bill!:Never hears about the payment"],
          fx: "That's the fastest, and for counting clicks on a website I'd do it. But for a short moment the message exists only once, although we've said that we have it. If A dies just then, nobody even knows that something is missing. With payments, that mustn't happen." },
        { t: "Only when all three have it. Otherwise take nothing", red: ["a", "shop"],
          go: ["shop>a:Order 5071 was paid", "a!:B has a copy", "a!:C is restarting right now", "a!x:Waits for C", "shop!x:Messages pile up"],
          fx: "A confirmed message is then as safe as it can be. But out of three machines, one is often missing: an update, a broken disk, a loose cable. If all three are needed every time, the queue stands still whenever any one of them does. Adding copies would make the queue less available, not more." },
        { t: "When all copies that keep up have it, and at least two", best: true,
          go: COPIES,
          fx: "\"Has it\" means written to disk, not only held in memory. One disk write covers a whole bundle of messages, so it stays quick. The voters hold a list of the copies that keep up, called the <b>in-sync replicas</b>. Normally it's all three. If C is silent for more than a few seconds, it's taken off the list, and two are enough. If only A is left, it stops accepting messages and says so. A machine that isn't on the list can't become leader." }
      ],
      beats: [
        "\"Got it\" is a promise. So the message has to be in more than one place before I give it.",
        "The leader waits for all in-sync replicas, with at least two in total. A copy that falls behind is taken off the list, and rejoins when it has caught up.",
        "Each message takes a few milliseconds longer. And if two of the three machines fail, part 7 takes no new messages, even though one is still alive.",
        "For numbers that are only measured, such as clicks, I'd answer right away."
      ],
      real: { t: "This is how Kafka does it. Its manual names a typical setup: three copies, at least two of them up to date, and the sender waits for all that are up to date.", u: "https://kafka.apache.org/41/configuration/broker-configs/" } },

    { id: "leader", short: "Who takes over",
      ask: "Machine A no longer answers. Maybe it's dead, or maybe only a cable is loose. Who decides that B leads now?",
      opts: [
        { t: "B, after hearing nothing from A for 5 seconds", red: ["a", "b"],
          go: ["a>b:The cable comes loose", "b!:A must be dead, so I lead now", "shop>a:Order 5071 was sent", "a!:Still thinks it leads, too", "b!x:Two different messages numbered 882"],
          fx: "That's quick and needs nobody else. But B can't tell a dead machine from a loose cable. A is still running and still takes messages. Now there are two leaders, and each gives out number 882 to a different message. There's no clean way to put the two back together. This is called <b>split brain</b>." },
        { t: "A person, who looks at it first", red: ["a", "shop"],
          go: ["a!x:No answer", "a!:3:12, somebody's phone rings", "a!:3:25, they've logged in", "shop!x:Messages wait for 13 minutes"],
          fx: "A person will rarely create two leaders. For a single database that fails once a year, I'd accept the wait. But with 12 machines and 240 parts, something fails every few weeks, often at night. Each machine leads 20 parts, and for 13 minutes none of the orders in those parts gets through." },
        { t: "Five small machines vote, and each leader gets a round number", best: true,
          go: LEADER,
          fx: "Three of the five have to agree, and two groups of three always overlap, so there can't be two decisions. The voters also keep the list of copies that keep up, and only those can be chosen. A can't shorten that list by itself. So if A returns in round 11, it waits for B, which is already in round 12, and never says \"got it\" again. Whatever A has and B doesn't was never confirmed. The order service gets no answer from A, so it asks any other machine who leads now." }
      ],
      beats: [
        "From outside, nobody can tell whether a machine is dead or only cut off. So the design has to be correct in both cases.",
        "Five small machines vote, and three are enough. Each leader gets a round number, called an epoch, and older rounds are refused. The voters also keep the list of in-sync copies, so an old leader can't shorten it.",
        "For about four seconds, part 7 can't take messages, and the order service holds them back. And if three of the five voters fail, no new leader can be chosen.",
        "With a rented queue, the provider does this for me, and I'd be glad."
      ] },

    { id: "fetch", short: "Send or ask", touch: ["bill", "ship"],
      ask: "200,000 messages arrive each second, and billing keeps up. Shipping usually does too, but this morning the warehouse is slow and shipping manages only 50,000. How should messages get to the readers?",
      opts: [
        { t: "The queue sends each message right away", red: ["ship", "a"],
          go: ["a>ship:Messages 882, 883, 884 and so on", "a>ship:And 830 more every second", "ship!:Can't keep up", "ship!x:Runs out of memory"],
          fx: "Messages arrive as fast as possible, and for a few urgent ones that's right. But the queue doesn't know how much shipping can take. It would have to find out for every reader and slow down in time. If it gets that wrong, the slowest reader falls over." },
        { t: "Readers ask once a second whether there's something new", red: ["bill", "a"],
          go: ["bill>a:Anything new?", "a>bill:No", "bill>a:Anything new?", "a>bill:Yes, it arrived 0.9 seconds ago"],
          fx: "Now each reader takes only what it can, which is what we want. But a message waits half a second on average until somebody asks. If readers ask more often, most questions are wasted: there are hundreds of workers and 240 parts, and at night there's rarely anything new." },
        { t: "Readers ask, and the question stays open until something arrives", best: true,
          go: FETCH,
          fx: "Billing says from which number, how much at most, and how long it can wait. If there's a lot, it gets a whole bundle at once, which saves work on both sides. If there's nothing, the queue answers as soon as something comes. Nobody needs to know how fast anybody else is. When the warehouse is quick again, shipping catches up, using more workers than on an ordinary day." }
      ],
      beats: [
        "Readers have very different speeds, and only they know how much they can take.",
        "So they pull: from this number, at most 1 MB. If there's nothing, the question stays open for a few seconds. That's long polling.",
        "A slow reader hurts nobody else, but it falls behind silently. If it's always too slow, it never catches up. So how far behind each one is, its lag, is the most important number to watch.",
        "If each message had to reach one particular phone within a moment, as in a chat, I'd push."
      ],
      real: { t: "Kafka chose fetching for this reason. If the queue pushes, it can overwhelm a slow reader. If readers fetch, they catch up when they can, and get their messages in bundles. A question can wait until something is there.", u: "https://kafka.apache.org/44/design/design/" } },

    { id: "marks", short: "When the bookmark moves",
      ask: "A billing worker gets message 881, writes the bill, and records that it's done. In which order should it do that? It can die between any two steps.",
      opts: [
        { t: "Move the bookmark first, then write the bill", red: ["bill"],
          go: ["a>bill:Message 881: order 5071 was paid", "bill!:Moves the bookmark to 882", "bill!x:Dies before writing the bill", "a>bill:Goes on from message 882", "bill!x:Order 5071 never gets a bill"],
          fx: "Then nothing ever happens twice. For a figure on a chart that gets refreshed anyway, that's fine. But if the worker dies in between, the bookmark says that 881 is done, and nobody looks at it again. Order 5071 never gets a bill, and nobody notices." },
        { t: "Do both at the same moment, so it happens exactly once", red: ["bill"],
          go: ["a>bill:Message 881: order 5071 was paid", "bill!:Bill and bookmark in one go?", "bill!:They live in two different systems", "bill!x:One of the two can still fail"],
          fx: "That's what everybody wants. And if the bill and the bookmark are in the same database, it works: both are saved in one <b>transaction</b>, so both happen or neither does. I'd do that where I can. But billing also sends an e-mail and calls the bank. Nothing can include those in the same step, so there's always a gap." },
        { t: "Write the bill first, then move the bookmark. And refuse a second bill", best: true,
          go: MARKS,
          fx: "If the worker dies in between, the next one gets 881 again. So a message can come twice, but it can't get skipped. The bill is stored under the order number as its key, so the database refuses a second one. The bookmark moves every few hundred messages, not after each one, which saves a lot of work." }
      ],
      beats: [
        "There's a gap between doing the work and recording it, and a worker can die right in it. So I choose which way I'd rather be wrong.",
        "The work comes first, then the offset. A message can come twice, but it's never lost. That's at-least-once delivery.",
        "So every reader has to cope with repeats. I'd make that easy: the sender gives each message a fixed ID, such as the payment number, and the work is saved under it. That makes the work idempotent.",
        "If the result is in the same database as the bookmark, I'd save both in one transaction."
      ],
      real: { t: "For Kafka, 'at least once' is the normal setting, too: a message is never lost, but it may come again. There's 'exactly once' as well, as long as the result goes back into Kafka, because then both are saved in one step.", u: "https://kafka.apache.org/44/design/design/" } },

    { id: "keep", short: "How long to keep messages",
      ask: "17 TB arrive every day, which is 52 TB with all copies. Readers must be able to go back a week. What do you do with the old messages?",
      opts: [
        { t: "Delete a message once every group has read it", red: ["a", "marks"],
          go: ["marks!:Billing has read up to 1382", "marks!:Shipping has read up to 640", "marks!:A test group stopped at 12", "a!x:So nothing can be deleted"],
          fx: "That needs the least space, if everybody reads quickly. But one forgotten test group is enough, and nothing is ever deleted again. Some night the disk is full, and everybody else stops too. Going back is also impossible, because whatever everybody has read is gone." },
        { t: "Keep everything on the fast disks for 7 days", red: ["a", "b", "c"],
          go: ["a!:7 days of messages, 3 copies", "a!:360 TB in total", "a!:30 TB on each machine", "a!x:Mostly messages nobody reads again"],
          fx: "It's simple and predictable, and with a tenth of the messages I'd do exactly that. But here it's 360 TB, or 30 TB on each of the 12 machines. Nearly everybody reads a message in its first few seconds, so most of it just sits there. And if a machine fails, 30 TB have to be copied again. At 200 MB a second, that takes 42 hours. With one day of messages, it takes 6." },
        { t: "One day on the fast disks, then cheap storage", best: true,
          go: KEEP,
          fx: "Each part is a row of files of 1 GB each, called <b>segments</b>. A finished file never changes again, so it's safe to copy. After a day, B copies it to the cheap storage and notes in the log that it's there. Only then do all three machines delete theirs. That leaves a little over 4 TB on each machine. Tuesday's messages come from cheap storage, a bit slower, and after 7 days they're gone. One thing to watch: if billing reads Tuesday again to fix a mistake, its old bills would refuse the new ones as repeats. So the corrected copy gets its own bookmark and writes into a new table." }
      ],
      beats: [
        "How long a message is kept shouldn't depend on the slowest reader. So there's a fixed time, called the retention period, and everybody knows it.",
        "Messages sit in files of 1 GB. After a day they move to cheap storage, and after seven days they're deleted. That's tiered storage.",
        "A reader that's more than seven days behind loses messages, so I'd set an alarm when one is more than a day behind. And old messages take longer to read.",
        "If only the newest state of each order counted, I'd keep just the last message for each order number. That's called log compaction."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "lost", t: "The 'got it' answer never arrives", red: ["shop", "a"],
      go: [{ m: "shop>a:Order 5071 was paid", c: "The order service sends the payment message." },
        { m: "a!:Writes it as message 881", c: "A writes it down." },
        { m: "a!x:The 'got it' answer gets lost", c: "The answer never reaches the order service." },
        { m: "shop>a:Order 5071 was paid, once more", c: "After two seconds of silence, the order service sends it again." },
        { m: "a!:Writes it again, as message 882", c: "Without protection, A stores it a second time." }],
      ask: "The order service sends \"order 5071 was paid\". A writes it down, but the answer gets lost on the way, so after two seconds the order service sends it again. What's in the log now, and how do you prevent that?",
      a: ["<b>Without protection</b>, it's there twice, as 881 and 882. The order service did nothing wrong: from where it stands, a lost message and a lost answer look exactly the same. So it has to send again.",
        "<b>The fix:</b> each sender gets an ID of its own and counts its messages, separately for each part. A remembers the last few counts for each sender. When \"sender 14, message 311\" arrives a second time, A writes nothing and just answers \"got it\". This memory is saved in the log too, so B knows it after taking over. This is called an <b>idempotent producer</b>.",
        "<b>The count also protects the order:</b> if 312 arrives before 311, A refuses it until 311 is there. What this doesn't cover: if the order service itself crashes and restarts, it may report the same payment with a new count. So the message also carries the payment number, and the reader checks that."],
      line: "Send as often as you need to, but always with the same number." },
    { id: "poison", t: "One message that no worker can handle", red: ["bill"],
      go: [{ m: "a>bill:Message 914 has damaged content", c: "A billing worker gets message 914. Something in it is broken." },
        { m: "bill!x:The worker crashes", c: "The program crashes while reading it." },
        { m: "marks>bill:Part 7: go on from message 914", c: "A new worker reads the bookmark, which still says 914." },
        { m: "a>bill:Message 914 once more", c: "It gets the same broken message." },
        { m: "bill!x:Crashes again", c: "It crashes too, and everything behind 914 waits." }],
      ask: "Message 914 has a date that doesn't exist. The billing worker crashes. The next one starts at the bookmark, gets 914, and crashes too. Meanwhile 40,000 orders are waiting behind it. What do you do?",
      a: ["<b>Set it aside.</b> A message that fails three times goes into a separate queue, a <b>dead-letter queue</b>, with the error and where it came from. Only then does the bookmark move on, so a crash in between can't lose it. A crashed worker forgets everything, so billing counts the tries in its database. After a crash, it handles messages one at a time, so it's clear which one is to blame.",
        "<b>But first ask why it failed.</b> If the bank isn't answering, message 915 will fail too, and setting them all aside makes no sense. Then the worker waits and tries again. A message is set aside only when it alone is the problem.",
        "<b>The order still counts.</b> If \"paid\" for order 5071 was set aside, \"cancelled\" for it mustn't go through. So before the bookmark moves, 5071 goes on a list in billing's database, which the next worker can see too. Later messages for 5071 are set aside as well, until the first one is repaired and all are handled in order. This works even with damaged content, because the order number is on the outside of each message. An alarm rings at the first one, not the hundredth."],
      line: "One bad message may wait. The ones behind it mustn't." },
    { id: "last", t: "A, B and C fail one after the other", red: ["a", "b", "c"],
      go: [{ m: "c!x:10:00, C loses power", c: "C fails first. A and B carry on." },
        { m: "b!x:10:20, B's cable is cut", c: "Twenty minutes later, B fails." },
        { m: "a!:Alone now, takes nothing new", c: "A is alone, so it stops accepting messages." },
        { m: "a!x:10:21, A loses power", c: "A minute after B, A fails too." },
        { m: "c!:Back, but 21 minutes behind", c: "Only C comes back. It's missing everything since 10:00." }],
      ask: "C fails at 10:00. B fails at 10:20, and A a minute later. Now only C comes back, and it's missing 20 minutes of messages. Do you let C lead, or do you wait for A or B?",
      a: ["<b>I'd wait</b> for A or B. Either will do. The voters' list never gets shorter than two, so both are still on it, and both have everything that was confirmed. For 20 minutes, the queue said \"got it\" because A and B had each message. If C takes over now, those messages are gone, and nobody finds out. Worse, C would give out the same numbers again to other messages, and a reader that's further ahead would skip them.",
        "<b>While we wait,</b> part 7 takes nothing new. The order service writes its messages into its own database first anyway, and sends them later. So customers can go on buying, and only the bills come later.",
        "<b>For other data I'd decide differently.</b> For clicks, it's better to carry on with a gap than to stand still. So it's a setting for each <b>topic</b> (one kind of message, with its own parts). Somebody has to choose it in advance, not at 10:25. Three buildings make a morning like this rare, but not impossible."],
      line: "Going on without the last 20 minutes is a decision. Make it beforehand." },
    { id: "dance", t: "The workers keep sharing out parts, and little gets done", red: ["bill", "marks"],
      go: [{ m: "bill!:Worker 9 is busy for 50 seconds", c: "Worker 9 is working through a slow bundle." },
        { m: "bill!:Worker 9 is counted as dead", c: "It hasn't reported for too long." },
        { m: "bill!:All stop and share out the parts", c: "Every worker pauses while the parts are handed out again." },
        { m: "bill!:Worker 9 is back", c: "Then worker 9 shows up again." },
        { m: "bill!x:All stop and share out once more", c: "And everybody pauses again." }],
      ask: "Since a new version, billing hardly gets anything done. Every minute its log says: \"worker lost, sharing out parts again\". No worker has actually crashed. What's going on?",
      a: ["<b>The cause:</b> a worker counts as dead if it doesn't report for 45 seconds. The new version calls the bank for each message, a tenth of a second each. So a bundle of 500 takes 50 seconds. The worker is removed, its parts go to others, and those slow down too. A minute later it's back, and everything is shared out again. Sharing out is called a <b>rebalance</b>.",
        "<b>The fix:</b> being alive and making progress are two different things. A small separate part of the program reports every 3 seconds, however long the work takes (a <b>heartbeat</b>). The work has its own, longer limit. That only ends the reshuffling. One call after another gives 10 messages a second, and a worker has to manage 2,000. So it makes 200 calls at once, all for different orders, and moves the bookmark only up to the oldest unfinished one.",
        "<b>Make sharing out gentler:</b> each worker keeps its parts, and only parts without an owner are handed out. During an update, a worker that returns within 45 seconds gets its old parts back. The old worker 9 may still be writing, so each sharing out has a number. Its number is out of date, so its bookmark is refused. And each bill stores the number of the last message that changed it, so a late \"paid\" can't overwrite a \"cancelled\"."],
      line: "Slow isn't dead. If you mix them up, everybody stops." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "disk", q: "You write everything to disks. How can that be fast?",
      weak: "With very fast disks.",
      strong: "Disks are slow when they have to jump from place to place. Writing one thing after the other, even an ordinary disk manages more than 100 MB a second, and a log only ever does that. The operating system helps too. What was just written is still in memory, called the <b>page cache</b>, and most readers are only a moment behind, so the disk isn't touched for them. Everything also travels in bundles: a few hundred messages are packed once and stay packed until they reach the reader. It only gets slow when somebody reads last week's messages while others are writing. That's one reason for the cheap storage.",
      real: { t: "Kafka's makers explain both: writing in a row is much faster than writing all over the disk, and the memory of the operating system serves the readers that keep up.", u: "https://kafka.apache.org/44/design/design/" } },
    { id: "grow", q: "240 parts are no longer enough. Can you simply add more?",
      weak: "Yes, we raise the number to 480.",
      strong: "You can, but the calculation then gives different results. Order 5071 was in part 7 and would now go to part 247, while its old messages are still in 7. For a while, two workers handle the same order, and \"cancelled\" can overtake \"paid\". If order matters, I'd create a second topic with 480 parts. Senders switch over at a fixed moment, and readers finish the old topic before they start the new one. It's more work, but it's correct. So I'd rather start with more parts than I need. Not thousands, though: each part costs files, memory and time when a machine fails." },
    { id: "hot", q: "One large customer sends a third of all messages, and they all land in the same part. What now?",
      weak: "We give that part a larger machine.",
      strong: "First I'd ask what really has to stay in order. If the <b>key</b> (the value that picks the part) is the customer, all their orders stand in one line, although the orders have nothing to do with each other. With the order number as the key, the load spreads by itself. If it has to be the customer, for example because of a credit limit, I'd split only the big ones: customer plus a number from 0 to 99. A third is 67,000 messages a second, and one worker handles 2,000, so 16 pieces would be too few. A reader then adds up 100 partial results. A larger machine doesn't help, because a single worker reads this part. This is a <b>hot partition</b>." },
    { id: "exact", q: "Your boss read that Kafka can do 'exactly once'. Why do your readers still check for repeats?",
      weak: "Because it doesn't really work.",
      strong: "It works, but only inside Kafka. If a program reads from the queue, calculates something and writes the result back to the queue, the result and the bookmark can be saved in one transaction: either both are there, or neither is. With something outside, such as a bank, that isn't possible. The bank may have paid, and its answer got lost. No queue can know that. So for everything outside, each message carries a fixed number, and the other side notices repeats. I'd put it like this: the queue makes sure nothing is missing, and the reader makes sure nothing is done twice." },
    { id: "delay", q: "A team wants messages that are only delivered after 30 minutes. Can your queue do that?",
      weak: "Yes, the reader just waits until it's time.",
      strong: "Not well. A log delivers in the order written. If the first message has to wait 30 minutes, everything behind it waits too. If all messages have the same delay, that's no problem: a separate topic for \"30 minutes\", where the reader stops at the first message that isn't due yet. For any delay you like, I'd keep them in a database sorted by due time, and a small service puts each one into the queue when its time comes. That's what a job scheduler does. For the same reason, an urgent message can't overtake the others. It needs a topic of its own." },
    { id: "rabbit", q: "When would you use RabbitMQ or SQS instead of something like this?",
      weak: "For small companies. Kafka is for large ones.",
      strong: "Size isn't what decides it. The question is whether a message is a task or a piece of news. \"Make a small version of photo 12\" is a task: one worker should do it, it can take ten seconds or ten minutes, and then it's gone. Those queues do that much better, and let me add workers whenever I like. \"Order 5071 was paid\" is news: several services want to hear it, in order, and maybe again next week. That's what a log is for. Many companies need both. If I only had tasks, I'd take SQS, because I don't have to run it myself." },
    { id: "regions", q: "The queue has to survive the loss of a whole region. How?",
      weak: "We put one of the three copies into another region.",
      strong: "Then every \"got it\" waits for a trip across the country or the ocean, 70 milliseconds or more. It's possible, and nothing gets lost. For payments, I'd consider it with regions that are close together. Usually I'd do something else: each region runs a complete queue, and a program copies the messages to the other one, a second or two behind. If a region fails, the last few seconds are missing until it's back. Message numbers differ between the two, so bookmarks have to be translated. So readers start a little earlier and skip what they've already seen. And switching over has to be practised." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "We write a small Kafka in Python.",
      strong: "Nothing of my own. I'd rent a queue, because its makers have spent years on these cases. At around 100 messages a second, I wouldn't even do that. A table in Postgres is enough: number, topic, key, content. Rows are only added. Each group of readers has a row with its last number. A Celery worker fetches \"everything after 880\" and moves the number in the same transaction as its result. One thing to watch: when two writers work at once, numbers can become visible out of order. So readers stay five seconds behind, and no write may take longer than that. This lasts a long time." }
  ],

  /* ---------- Questions people ask ---------- */
  faq: {
    watch: [
      ["What's the difference between a queue and a log?", "In a classic queue, a message is removed once a reader has handled it. In a log, it stays, and each reader remembers how far it has got. Kafka is called a queue in everyday talk, but it works as a log."],
      ["What's a consumer group?", "All the workers of one service, such as billing. Together they read every message once: each part goes to one worker in the group. Shipping is another group, with its own bookmarks."],
      ["What does the order number have to do with the part?", "A program turns the order number into a large number (a hash) and takes the remainder after dividing by 240. The same order number always gives the same remainder, so always the same part."],
      ["Is message 881 the same in every part?", "No. Each part counts on its own, so part 7 and part 8 both have a message 881, and they're different messages."]
    ],
    clarify: [
      ["How many questions should I ask in a real interview?", "Usually four to six, in about five minutes. Ask the ones whose answer would change your drawing, and say why you're asking."],
      ["What if the interviewer says \"you decide\"?", "State an assumption and go on, for example: \"I'll assume several services read each message. Tell me if that's wrong.\""],
      ["Which question matters most here?", "How many services read the same message. It decides whether messages are deleted after reading or kept in a log."]
    ],
    size: [
      ["Do I have to calculate this exactly?", "No. Round generously and say so. What counts is that you know which number matters and what follows from it."],
      ["What do I conclude from these numbers?", "Disk space decides the number of machines, not writing speed. And the number of readers needed decides how many parts you need at least."],
      ["Where do the 2,000 messages per worker come from?", "It's an assumption for this exercise. In a real system you'd measure how long one message takes to handle."]
    ],
    decide: [
      ["Isn't 'all copies that keep up' the same as a majority?", "No. A majority of three is always two. Here the leader waits for every copy on the list, which is normally three, and the list may shrink to two."],
      ["Why are there voters as well as copies?", "The copies hold the messages. The voters only hold small facts: who leads, which round it is, and which copies are up to date. Their majority vote prevents two leaders."],
      ["Do I need to explain how the voters agree?", "Usually not. Say that they use a majority quorum, as in the Raft or Paxos protocols, and that each new leader gets a higher number."],
      ["Why not promise exactly once?", "Because a reader often acts on the outside world, such as a bank or an e-mail. There's no way to do that and move the bookmark in one step."]
    ],
    break: [
      ["Which failure should I mention first?", "The leader of a part dying. Say who notices, who takes over, and why no confirmed message is lost."],
      ["How is a dead-letter queue different from trying again?", "Trying again helps when something is down for a while. A dead-letter queue is for a message that will fail every time, so that it stops blocking the others."],
      ["What should I monitor?", "Above all the lag: how many messages each group is behind, for each part. A growing number shows a slow or stuck reader before anybody complains."]
    ],
    mock: [
      ["How should I divide 45 minutes?", "Roughly 5 minutes for questions, 5 for numbers, 10 for the simple design, 20 for the hard parts, and 5 for failures and a summary. Here the hard parts are ordering, copies and leader election."],
      ["What if I forget a term?", "Explain the idea in plain words, for example \"a number that says how far this reader has got\". The idea counts more than the word, but the word shows that you know the field."],
      ["What's a good first sentence?", "For example: \"Several services read each message, so I'd keep messages in a log instead of deleting them, and then look at ordering and safety.\""]
    ],
    recall: [
      ["Which three ideas should I remember?", "Keep messages in a log, and let readers remember their place. Split the log by a key to get order and speed together. Say 'got it' only when the copies exist."],
      ["Why do the cards come back?", "Recalling something after a break makes it stick longer than reading it again. Cards you know wait longer each time."]
    ]
  }
});
}
