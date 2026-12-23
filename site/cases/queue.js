// Distributed queue. The format is described in CLAUDE.md.
{
// A message has 1 KB. Three copies of everything. One reader manages 2,000 messages a second. A machine holds 40 TB.
const MB = v => v.rate * v.kb / 1000;
const TB = v => MB(v) * 86400 * v.days / 1e6 * 3;
const big = tb => tb < 1 ? N(Math.max(1, Math.round(tb * 1000))) + " GB" : ABOUT(Math.round(tb)) + " TB";
const mbs = m => m < 1 ? "less than 1 MB" : m < 1000 ? ABOUT(Math.round(m)) + " MB" : (m / 1000).toFixed(1) + " GB";

CASE({
  id: "queue",
  name: "Distributed queue",
  prompt: "Design a message queue like Kafka: many services put messages in, many others read them, nothing gets lost when a machine dies, and a slow reader holds nobody up.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many services read the same message?", key: true,
      a: "Several. An order goes to billing, to shipping, and to three others.",
      why: "So a message can't simply disappear when somebody has read it." },
    { q: "Does the order of messages matter?", key: true,
      a: "For the same order, yes. 'Cancelled' mustn't come before 'paid'. Between two orders, no.",
      why: "That's the key to everything. One line for all would be too slow, and no order at all would be wrong." },
    { q: "May a message get lost?", key: true,
      a: "No. Once we've said 'got it', it has to survive a dead machine.",
      why: "Then one copy isn't enough, and 'got it' may only be said at the right moment." },
    { q: "May a message be handled twice?", key: true,
      a: "Now and then, if the reader can tell.",
      why: "That makes it much easier. 'Exactly once' over several systems is something you can't promise from inside the queue alone." },
    { q: "Do readers want to read old messages again?", key: true,
      a: "Yes, up to a week back. For example after a mistake.",
      why: "So messages stay after they've been read, and you need a lot of disk space." },
    { q: "How large is a message?", key: false,
      a: "About 1 KB. Nothing over 1 MB.",
      why: "You need it for the size. For videos, you'd send a link to the file." },
    { q: "How quickly does a message have to arrive?", key: false,
      a: "Usually within a few hundredths of a second.",
      why: "Good to know, but not hard. A second would also be fine for most of them." },
    { q: "Which languages are the services written in?", key: false,
      a: "Five different ones.",
      why: "It doesn't change the design. But the program that each service needs should be simple." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The disk is the largest item, not the speed",
    intro: "Every message is stored three times, on three machines. Move the third control: how long do you keep them?",
    inputs: [
      { k: "rate", label: "Messages a second", min: 1000, max: 2000000, step: 1000, val: 200000, f: v => N(v) },
      { k: "kb", label: "Size of a message, in KB", min: 1, max: 20, step: 1, val: 1, f: v => String(v) },
      { k: "days", label: "Days that they're kept", min: 1, max: 60, step: 1, val: 7, f: v => String(v) }
    ],
    out: [
      { f: v => mbs(MB(v) * 3) + " a second", t: "written to disks, with all three copies" },
      { f: v => big(TB(v)), t: "stored, with all three copies" },
      { f: v => N(Math.max(3, Math.ceil(TB(v) / 40))), t: "machines, if each one holds 40 TB" }
    ],
    say: v => `${N(v.rate)} messages a second with ${v.kb} KB each are ${mbs(MB(v))} a second. Three copies make it ${mbs(MB(v) * 3)}. ${v.days === 1 ? "In one day" : "In " + v.days + " days"}, that adds up to ${big(TB(v))}, so I need ${N(Math.max(3, Math.ceil(TB(v) / 40)))} machines for the disk space alone. Each of them then writes about ${ABOUT(Math.max(1, Math.round(MB(v) * 3 / Math.max(3, Math.ceil(TB(v) / 40)))))} MB a second, and a disk can do that if it writes one thing after the other. One billing worker manages about 2,000 messages a second, so I need ${N(Math.max(1, Math.ceil(v.rate / 2000)))} at the same time, and at least as many parts to share.`,
    more: v => [
      `That's the average. At the busiest moment it can be twice as much. So I'd plan for ${mbs(MB(v) * 6)} a second and ${v.rate > 1000 ? N(Math.ceil(v.rate / 1000)) + " billing workers" : "one billing worker"}, and for more parts than that.`,
      `For the machines, I'd add at least two in reserve, and put equally many into each of three buildings. That makes ${N(Math.ceil((Math.max(3, Math.ceil(TB(v) / 40)) + 2) / 3) * 3)}.`,
      "If a full machine fails, its 40 TB have to be copied again. At 200 MB a second, that takes more than two days, so several machines have to help."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "shop", k: "caller", c: 0, r: 1, t: ["Order", "service"], from: 0 },
    { id: "tab", k: "store", c: 1.4, r: 1, t: ["A table", "as a queue"], from: 0, to: 0 },
    { id: "bill", k: "worker", c: 4.2, r: 1, t: ["Billing"], from: 0 },
    { id: "ship", k: "worker", c: 4.2, r: 0, t: ["Shipping"], from: 0 },
    { id: "log", k: "store", c: 1.4, r: 1, t: ["The log"], from: 1, to: 1 },
    { id: "a", k: "store", c: 1.4, r: 1, t: ["Part 7", "machine A"], from: 2 },
    { id: "more", k: "store", c: 0, r: 0, t: ["239 other", "parts"], from: 2 },
    { id: "b", k: "store", c: 1.4, r: 2.15, t: ["Part 7", "machine B"], from: 3 },
    { id: "c", k: "store", c: 2.8, r: 2.15, t: ["Part 7", "machine C"], from: 3 },
    { id: "vote", k: "service", c: 1.4, r: 0, t: ["Voters"], from: 4 },
    { id: "marks", k: "store", c: 5.5, r: 1, t: ["Bookmarks"], from: 6 },
    { id: "cold", k: "vendor", c: 0, r: 2.15, t: ["Cheap", "storage"], from: 7 }
  ],
  edges: [
    ["shop", "tab", { to: 0 }], ["tab", "bill", { to: 0 }], ["tab", "ship", { r: "hvh", to: 0 }],
    ["shop", "log", { to: 1 }], ["log", "bill", { to: 1 }], ["log", "ship", { r: "hvh", to: 1 }],
    ["shop", "a"], ["shop", "b", { r: "vh", from: 4, to: 4 }], ["shop", "more"], ["a", "bill"], ["a", "ship", { r: "hvh" }],
    ["a", "b"], ["a", "c", { r: "hvh", mx: 465 }], ["vote", "a"], ["bill", "marks"], ["ship", "marks", { r: "hv" }], ["b", "cold"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    shop: { job: "Reports everything that happens to an order: placed, paid, cancelled, sent. It saves each message in its own database, in one step with the order, and deletes it only after 'got it'. So a crash in between loses nothing. We follow order 5071." },
    bill: { job: "Writes a bill for each order. Several workers share the parts between them, and each part is read by only one.",
      gone: "No bills for now. The messages stay where they are, and it goes on from its bookmark later.", hurts: ["marks"] },
    ship: { job: "Tells the warehouse what to pack. It reads the same messages as billing, at its own speed.",
      gone: "Nothing is packed. Billing doesn't notice anything.", hurts: ["marks"] },
    a: { job: "Leads part 7. All messages about order 5071 go here, one after the other, each with a number. It says 'got it' when enough others have them, too.",
      gone: "B or C takes over within seconds, with all messages that were confirmed.", hurts: ["shop", "bill", "ship"] },
    more: { job: "The other parts. Each has its own leader and its own two followers. They're spread, so that every machine leads some and follows others.",
      gone: "If a machine dies, each of its parts gets a new leader, and not all of them the same one.", hurts: ["shop"] },
    b: { job: "Follows part 7: fetches new messages from A all the time, and writes them down in the same order.",
      gone: "A and C are enough to go on. When B is back, it fetches what it has missed.", hurts: ["cold"] },
    c: { job: "The second follower. A, B and C are in three different buildings, so one power cut can't take two of them.",
      gone: "A and B are enough to go on. If one of those fails too, part 7 no longer takes new messages.", hurts: ["a"] },
    vote: { job: "Five small machines in three buildings. They agree on who leads which part, and which copies keep up. What three of them have written down is decided.",
      gone: "Everything goes on until the next machine fails. Then its parts stand still: nobody can choose a new leader or change the list until three of the five are back.", hurts: ["a"] },
    marks: { job: "For each group of readers and each part, the number of the message that comes next. It's kept in the queue itself, also with three copies. The machine that leads a group's bookmarks also notices when a worker is missing, and shares out its parts.",
      gone: "If they're lost, a group starts at the oldest message or at the newest. Somebody has to choose which.", hurts: ["bill", "ship"] },
    cold: { job: "Finished pieces that are older than a day. Slower, but at a fraction of the price.",
      gone: "Whoever reads messages older than a day has to wait. Until it's back, nothing is deleted from the fast disks, so they need room to spare.", hurts: ["bill"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "A table is a queue, isn't it?", step: 0, on: ["shop", "tab", "bill", "ship"],
      go: ["shop>tab:5071 placed", "tab>bill:5071 placed", "bill>tab:done, delete it", "ship>tab:anything new?", "tab!x:5071 is gone"],
      say: "The order service writes each message into a table. Billing reads it and deletes it. Then shipping comes along, and order 5071 is no longer there. And with 200,000 messages a second, the table is busy with deleting.",
      m: ["Services that saw 5071", "1 of 2"] },
    { t: "Nobody deletes anything", step: 1, on: ["log"], off: ["tab"],
      go: ["shop>log:5071 placed", "log!:number 880", "log>bill:from 880, please", "log>ship:from 640, please", "ship!:reads at its own speed"],
      say: "Now messages are only added at the end, like in a diary. Each gets a number. Nobody takes anything out. Every group of readers just remembers which number comes next. Billing is at 880, shipping is still at 640.",
      m: ["Services that saw 5071", "all that want to"] },
    { t: "240 diaries instead of one", step: 2, on: ["a", "more"], off: ["log"],
      go: ["shop>a:5071 placed", "shop>more:5072 placed", "shop>a:5071 paid", "a>bill:5071 placed, then paid", "bill!:in the right order"],
      say: "One diary is too slow for everybody. So there are 240 parts. The order number decides which one: 5071 always goes to part 7. There, its messages are in order. Between different orders, nobody promises one.",
      m: ["Workers that can share", "up to 240"] },
    { t: "Got it, on more than one machine", step: 3, on: ["b", "c"],
      go: ["shop>a:5071 paid", ["a>b:881: paid", "a>c:881: paid"], ["b>a:have it", "c>a:have it"], "a>shop:got it", "a>bill:881: paid"],
      say: "Machine A leads part 7. B and C copy every message, each on its own disk. Only when they have it does A say 'got it'. And only then may billing see it. If A burns down now, number 881 is still there.",
      m: ["Copies before 'got it'", "3"] },
    { t: "Machine A is dead", step: 4, on: ["vote"],
      go: ["vote>a:are you there?", "a!x:no answer", "vote!:3 of 5: B leads, round 12", "shop>b:882: sent", "a!:A is back: round 11", "vote>a:round 12: follow B"],
      say: "A doesn't answer. Five small machines vote, and three are enough: B leads now, in round 12. After a minute, A wakes up and thinks it's still in charge. But round 11 is over. It deletes whatever B doesn't have, and follows B.",
      m: ["No new messages for", "4 seconds"] },
    { t: "Readers fetch, nobody pushes", step: 5, on: [],
      go: ["bill>a:from 882, up to 1 MB", "a>bill:500 messages", "ship>a:from 640, up to 1 MB", "a>ship:742 messages", "bill>a:from 1382. I can wait", "a!:answers when there's one"],
      say: "A has caught up, and leads again. Billing asks for messages when it has time, and takes as many as it can carry. If there's nothing new, its question just stays open until something comes. Shipping is behind, and nobody has to wait for it.",
      m: ["Speed of each reader", "its own"] },
    { t: "The bookmark comes last", step: 6, on: ["marks"],
      go: ["a>bill:881: paid", "bill!:writes the bill", "bill!x:dies", "marks>bill:part 7: from 881", "a>bill:881: paid", "bill!:5071? already has a bill"],
      say: "Back to 881 for a moment. A worker writes the bill, and dies before it can move the bookmark. The next one starts at the bookmark, and gets number 881 again. That's fine: it sees that order 5071 already has a bill, and moves on.",
      m: ["Bills for order 5071", "1"] },
    { t: "What happens to old pages", on: ["cold"],
      go: ["b>cold:yesterday's pieces", "b!:deletes its own copy", "bill>a:from Tuesday, please", "cold>b:Tuesday's pieces", "b>a:Tuesday's pieces", "a>bill:Tuesday's messages"],
      say: "Seven days on fast disks are expensive. So finished pieces move to cheap storage after a day. On Friday, billing finds a mistake in its program. A corrected copy reads everything again from Tuesday, and writes into a new table. Bank and e-mail stay switched off.",
      m: ["On fast disks", "52 TB, not 360"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "log", short: "What a queue is",
      ask: "Order 5071 has to go to billing and to shipping. Shipping is often slower. What happens to a message after somebody has read it?",
      opts: [
        { t: "It's deleted, like a task that's done", red: ["tab", "ship"],
          go: ["shop>tab:5071 placed", "tab>bill:5071 placed", "bill>tab:done, delete it", "ship>tab:anything new?", "tab!x:5071 is gone"],
          fx: "For work that exactly one has to do, such as making small pictures, that's right, and there are good products for it. But here, several want to see the same message. And deleting single rows is expensive: each time, the table and its index have to be changed on the disk." },
        { t: "Each reader gets a copy in a queue of its own", red: ["tab", "shop"],
          go: ["shop>tab:5071 for billing", "shop>tab:5071 for shipping", "shop>tab:and for 3 others", "tab!x:5 times as much"],
          fx: "Then nobody gets in anybody's way, and with two readers I'd do it. But with five, everything is stored five times, and later with ten. If shipping stands still, its queue grows. And whoever joins next month finds nothing, because nobody made copies for them." },
        { t: "It stays. Messages are only added, and each reader remembers its place", best: true,
          go: ["shop>log:5071 placed", "log!:number 880", "log>bill:from 880, please", "log>ship:from 640, please"],
          fx: "The queue is a file that only grows at the end. That's the fastest thing a disk can do. A reader is nothing but a number: 'I'm at 880'. A sixth reader costs hardly anything. And if somebody has made a mistake, they set their number back." }
      ],
      beats: [
        "The question is who's in charge of 'done': the queue, or the one who reads.",
        "I'd leave it to the reader. The queue only adds messages at the end and numbers them. Each group of readers remembers its number.",
        "So the queue doesn't know whether a single message was handled. One that can't be handled holds up everything behind it. For that, readers need a place to set it aside.",
        "For tasks that take minutes and belong to exactly one worker, I'd take a queue that deletes, such as SQS or RabbitMQ."
      ],
      real: { t: "Kafka's makers describe it this way. Messages are added to a log at the end, which is much faster than writing all over the disk. A reader's place is one number for each part, and it can go back.", u: "https://kafka.apache.org/44/design/design/" } },

    { id: "part", short: "More than one line",
      ask: "200,000 messages arrive each second. One worker in billing manages 2,000. What about the order, if 100 of them read at the same time?",
      opts: [
        { t: "One log, and the 100 workers take turns", red: ["log", "bill"],
          go: ["log>bill:worker 1: 5071 paid", "log>bill:worker 2: 5071 cancelled", "bill!:worker 2 is faster", "bill!x:cancelled, then paid"],
          fx: "It sounds fair, and nobody stands around. For messages that have nothing to do with each other, it works. But 'paid' and 'cancelled' for order 5071 go to two workers, and the second may be faster. And the log is still on one machine, which has to take everything." },
        { t: "100 logs, and each message goes to a random one", red: ["log", "bill"],
          go: ["shop>log:log 3: 5071 paid", "shop>log:log 58: 5071 cancelled", "log>bill:58 is read first", "bill!x:cancelled, then paid"],
          fx: "Now many machines share the work, and evenly. For measurements that are only added up, I'd do it. But messages about the same order are in different logs, and nobody knows which came first. Each reader would have to sort them itself, and wait for ones that may still come." },
        { t: "Many logs, and the order number decides which one", best: true,
          go: ["shop>a:5071 placed", "shop>more:5072 placed", "shop>a:5071 paid", "a>bill:5071 placed, then paid"],
          fx: "From the number 5071, you calculate a part, and it's always the same one: part 7. In a part, there's a fixed order, and only one worker of each group reads it. I'd take 240 parts and not 100, because you can't have more workers than parts. At the busiest moment, with twice as many messages, each part gets about 1,700 a second, and one worker can still do that. 240 can also be shared evenly by many numbers of workers." }
      ],
      beats: [
        "Nobody needs an order across everything. They need it for one order at a time.",
        "So I'd split the log into 240 parts, and choose the part by the order number. In a part, everything is in order, and only one worker of a group reads it.",
        "If a single order had a huge number of messages, its part would get too full, and more machines wouldn't help. And if the number of parts changes, orders move to other parts.",
        "If the order doesn't matter at all, I'd spread messages evenly."
      ] },

    { id: "copies", short: "When it's safe",
      ask: "Machine A has written '5071 paid' to its disk. When does it say 'got it' to the order service?",
      opts: [
        { t: "At once. The copies come a moment later", red: ["a", "shop"],
          go: ["shop>a:5071 paid", "a>shop:got it", "a!x:burns down", "shop!:deletes its own copy", "bill!:never hears about it"],
          fx: "That's fastest, and for clicks on a website I'd do it. But there's a short moment in which the message exists only once, although we've said that we have it. If A dies just then, nobody even knows that something is missing. With payments, that mustn't happen." },
        { t: "When all three have it. Otherwise it doesn't take any", red: ["a", "shop"],
          go: ["shop>a:5071 paid", "a!:B has it", "a!:C is restarting", "a!x:waits for C", "shop!x:messages pile up"],
          fx: "Then a message is as safe as it can be. But with three machines, one of them is often missing: an update, a broken disk, a cable. If all three are needed each time, the queue stands still whenever one of them does. Three copies would make it less reliable, and not more." },
        { t: "When all that keep up have it, and that's at least two", best: true,
          go: ["shop>a:5071 paid", ["a>b:881: paid", "a>c:881: paid"], ["b>a:have it", "c>a:have it"], "a>shop:got it", "a>bill:881: paid"],
          fx: "'Have it' means on the disk, and not only in memory. One write covers a whole bundle, so that stays quick. There's a list of those who keep up. Normally it's all three. If C is missing for more than a few seconds, it's taken off the list, and two are enough. If only one is left, A no longer accepts anything, and says so. Whoever isn't on the list can't become the leader, either." }
      ],
      beats: [
        "'Got it' is a promise. So the message has to be in more than one place before we give it.",
        "A waits for all copies that keep up, and at least two in total. Who falls behind is taken off that list, and comes back when it's caught up.",
        "Each message takes a few milliseconds longer. And if two of three machines fail, part 7 takes no more messages, although A is still alive.",
        "For numbers that are only measured, such as clicks, I'd say 'got it' right away."
      ],
      real: { t: "This is how Kafka does it. Its manual names a typical setup: three copies, at least two of them up to date, and the sender waits for all that are up to date.", u: "https://kafka.apache.org/41/configuration/broker-configs/" } },

    { id: "leader", short: "Who takes over",
      ask: "Machine A no longer answers. Maybe it's dead, maybe only a cable is loose. Who decides that B leads now?",
      opts: [
        { t: "B, when it hasn't heard from A for 5 seconds", red: ["a", "b"],
          go: ["a>b:the cable is loose", "b!:A is dead, I'm in charge", "shop>a:5071 sent", "a!:I'm in charge, too", "b!x:two different 882s"],
          fx: "That's quick, and needs nobody else. But B can't tell a dead machine from a loose cable. A is still there, and still takes messages. Now there are two leaders, and each gives out number 882, for different messages. Nobody can put that back together." },
        { t: "A person, who looks at it first", red: ["a", "shop"],
          go: ["a!x:no answer", "a!:3:12: a phone rings", "a!:3:25: logged in", "shop!x:messages wait 13 minutes"],
          fx: "A person rarely makes the mistake with two leaders. For a single database that fails once a year, I'd accept that. But with 12 machines and 240 parts, something fails every few weeks, often at night. Each machine leads 20 parts, and for 13 minutes, nobody hears about their orders." },
        { t: "Five small machines vote, and each leader gets a number", best: true,
          go: ["vote!:nothing from A for 3 s", "vote!:3 of 5: B leads, round 12", "vote>a:round 12: B leads", "a!:A is back: round 11", "a!x:nobody listens to round 11"],
          fx: "Three of five have to agree. Two groups of three can't exist at the same time, so there can't be two decisions. They also keep the list of copies that keep up, and only those can be chosen. A can't shorten that list by itself. So if A comes back in round 11, it waits for B, which is already in round 12, and never says 'got it' again. Whatever A has and B doesn't was never confirmed. A deletes it, and follows B. The order service gets no answer from A, so it asks any other machine who leads now." }
      ],
      beats: [
        "Nobody can tell from outside whether a machine is dead or only cut off. So the design has to be right in both cases.",
        "Five small machines vote, and three are enough. Each leader gets a round number, and older rounds are refused. They also keep the list of copies that keep up, so an old leader can't shorten it.",
        "For about four seconds, part 7 can't take messages. The order service keeps them for that long. And if three of the five fail, no new leader can be chosen.",
        "With a rented database, the provider does that for me, and I'd be glad."
      ] },

    { id: "fetch", short: "Push or fetch", touch: ["bill", "ship"],
      ask: "200,000 messages arrive each second, and billing keeps up. Shipping usually does, too. But this morning the warehouse is slow, and shipping manages only 50,000. How do the messages get to them?",
      opts: [
        { t: "The queue sends each message right away", red: ["ship", "a"],
          go: ["a>ship:882, 883, 884...", "a>ship:and 830 more a second", "ship!:can't keep up", "ship!x:out of memory"],
          fx: "The messages arrive as fast as they can, and for a few that are urgent, it's right. But the queue doesn't know how much shipping can take. It would have to find that out for each reader and slow down in time. If it's wrong, the slowest reader falls over." },
        { t: "Readers ask every second whether there's something new", red: ["bill", "a"],
          go: ["bill>a:anything new?", "a>bill:no", "bill>a:anything new?", "a>bill:yes, since 0.9 seconds"],
          fx: "Now each reader takes what it can, and that's what we want. But a message waits half a second on average until somebody asks. If they ask more often, most of the questions are useless: hundreds of workers, 240 parts, and hardly ever something new at night." },
        { t: "Readers fetch, and an empty question stays open until something comes", best: true,
          go: ["bill>a:from 882, up to 1 MB", "a>bill:500 messages", "bill>a:from 1382. I can wait", "a!:answers when there's one"],
          fx: "Billing says from which number, how much at most, and how long it can wait. If there's a lot, it gets a whole bundle at once, and that saves work for everybody. If there's nothing, the queue answers as soon as something comes. Nobody has to know how fast anybody else is. When the warehouse is quick again, shipping catches up. For that, it needs more workers than an ordinary day does." }
      ],
      beats: [
        "Readers have very different speeds, and only they know how much they can take.",
        "So they fetch: from this number, up to 1 MB. If nothing's there, the question stays open for a few seconds.",
        "A slow reader doesn't hurt anyone else, but it falls behind without a sound. If it's always too slow, it never catches up. So how far each one is behind is the most important number to watch.",
        "If each message has to reach one certain phone within a moment, as in a chat, I'd push."
      ],
      real: { t: "Kafka chose fetching for this reason. If the queue pushes, it can overwhelm a slow reader. If readers fetch, they catch up when they can, and get their messages in bundles. A question can wait until something is there.", u: "https://kafka.apache.org/44/design/design/" } },

    { id: "marks", short: "The bookmark",
      ask: "A billing worker gets number 881, writes the bill, and remembers that it's done. In which order? It can die between any two steps.",
      opts: [
        { t: "Bookmark first, then the bill", red: ["bill"],
          go: ["a>bill:881: paid", "bill!:bookmark: 882", "bill!x:dies", "a>bill:from 882", "bill!x:5071 never gets a bill"],
          fx: "Then nothing ever happens twice. For a number on a chart that's refreshed anyway, that's fine. But if the worker dies in between, the bookmark says that 881 is done, and nobody looks at it again. Order 5071 never gets a bill, and nobody notices." },
        { t: "Bill and bookmark at the same time, so everything happens exactly once", red: ["bill"],
          go: ["a>bill:881: paid", "bill!:bill and bookmark at once", "bill!:two different systems", "bill!x:one of them fails"],
          fx: "That's what everybody wants. And if both are in the same database, it works: the bookmark is saved together with the bill, in one step. I'd do that where I can. But billing also sends an e-mail and calls the bank. No common step exists for those, and so there's always a gap." },
        { t: "The bill first, then the bookmark. And a second bill for 5071 isn't possible", best: true,
          go: ["a>bill:881: paid", "bill!:writes the bill", "bill!x:dies", "marks>bill:part 7: from 881", "a>bill:881: paid", "bill!:5071? already has a bill"],
          fx: "If the worker dies in between, the next one gets 881 again. So 'twice' can happen, but 'never' can't. The bill has the number of the order as its key, so a second one is refused. The bookmark moves every few hundred messages, and not after each one. That saves a lot of work." }
      ],
      beats: [
        "There's a gap between working and remembering, and a worker can die right in it. I choose on which side I want to be wrong.",
        "The work comes first, then the bookmark. So a message can come twice, but it's never lost.",
        "That means every reader has to cope with repeats. I'd make that easy: the sender gives each message a fixed ID, such as the payment's number, and the work is saved under it.",
        "If the result is in the same database as the bookmark, I'd save both in one step."
      ],
      real: { t: "For Kafka, 'at least once' is the normal setting, too: a message is never lost, but it may come again. There's 'exactly once' as well, as long as the result goes back into Kafka, because then both are saved in one step.", u: "https://kafka.apache.org/44/design/design/" } },

    { id: "keep", short: "How long to keep it",
      ask: "17 TB are added every day, and 52 TB with all copies. Readers want to be able to go back a week. What do you do with the old ones?",
      opts: [
        { t: "Delete a message when all groups have read it", red: ["a", "marks"],
          go: ["marks!:billing is at 1382", "marks!:shipping is at 640", "marks!:a test group is at 12", "a!x:can't delete anything"],
          fx: "That needs the least space, if everybody reads quickly. But then one forgotten test group is enough, and nothing is ever deleted. The disk is full some night, and all others stand still. And going back isn't possible, because what everybody has read is gone." },
        { t: "Keep everything on the fast disks for 7 days", red: ["a", "b", "c"],
          go: ["a!:seven days, three times", "a!:360 TB", "a!:30 TB on each machine", "a!x:for messages nobody reads"],
          fx: "Simple and predictable. With a tenth of the messages, I'd do exactly that. But here it's 360 TB, or 30 TB on each of the 12 machines. Nearly everybody reads messages in the first few seconds, so most of it just lies there. And if a machine fails, 30 TB have to be copied again. At 200 MB a second, that's 42 hours. With one day of messages, it's 6." },
        { t: "One day on the fast disks, then in cheap storage", best: true,
          go: ["b>cold:yesterday's pieces", "b!:deletes its own copy", "bill>a:from Tuesday, please", "cold>b:Tuesday's pieces", "b>a:Tuesday's pieces", "a>bill:Tuesday's messages"],
          fx: "Each part is a row of files with 1 GB each. A finished one is never changed again, so it can be copied in peace. After a day, B copies it to the cheap storage and notes in the log that it's safe there. Only then do all three delete it. That leaves a little over 4 TB on each machine. Whoever wants Tuesday gets it from there, a little slower. After 7 days, it's gone for good. One thing to watch: if billing reads Tuesday again to correct a mistake, its old bills would refuse the new ones as repeats. So a corrected copy, with a bookmark of its own, writes into a new table." }
      ],
      beats: [
        "How long something is kept shouldn't depend on the slowest reader. So there's a fixed time, and everybody knows it.",
        "Messages are in files of 1 GB. After a day, they move to cheap storage, and after seven days they're deleted.",
        "Whoever is more than seven days behind loses messages. So there's an alarm when somebody is more than a day behind. And old messages take longer to come.",
        "If only the newest state of each order counts, I'd keep the last message for each number, and throw away the ones before."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "lost", t: "'Got it' never arrived", red: ["shop", "a"],
      go: ["shop>a:5071 paid", "a!:writes number 881", "a!x:the answer gets lost", "shop>a:5071 paid", "a!:number 882: the same"],
      ask: "The order service sends '5071 paid'. A writes it down, but the answer gets lost on the way. After two seconds, the order service sends it again. What's in the log now, and how do you prevent that?",
      a: ["Without protection, it's there twice, as 881 and 882. The order service has done nothing wrong: from its side, a lost message and a lost answer look exactly the same. So it has to send again.",
          "So each sender gets a number of its own, and counts its messages, separately for each part. A remembers the last few for each sender. If it gets 'sender 14, message 311' for the second time, it doesn't write anything, and only answers 'got it'. That's saved in the log as well, so B knows it when it takes over.",
          "The count also protects the order. If 312 arrives before 311, A refuses it until 311 is there. What this doesn't cover: if the order service itself crashes and starts again, it may report the same payment with a new number. For that, the message has the number of the payment, and the reader looks at it."],
      line: "Send again as often as you like, but always with the same number." },
    { id: "poison", t: "One message that nobody can read", red: ["bill"],
      go: ["a>bill:914: damaged", "bill!x:crashes", "marks>bill:part 7: from 914", "a>bill:914: damaged", "bill!x:crashes again"],
      ask: "Message 914 has a date that doesn't exist. The billing worker crashes. The next one starts at the bookmark, gets 914, and crashes, too. Meanwhile, 40,000 orders are waiting behind it. What do you do?",
      a: ["A message that fails three times is set aside: it goes into a queue of its own, with the error and the place where it came from. Only then does the bookmark move on, so a crash in between can't lose it. A worker that crashes forgets everything, so the tries are counted in billing's database. And after a crash, messages are handled one at a time, so it's clear which one is to blame.",
          "But first I'd ask why it failed. If the bank doesn't answer, message 915 will fail as well, and it makes no sense to set them all aside. Then the worker waits and tries again. Only if this one message is the problem does it go away.",
          "And the order still counts. If 'paid' for order 5071 was set aside, 'cancelled' for the same order mustn't go through. So before the bookmark moves, 5071 goes on a list in billing's database, and the next worker knows it, too. Later messages for 5071 go to the side as well, until somebody has repaired the first one and all of them were handled in order. That works even with damaged content, because the order number is on the outside of each message. An alarm rings with the first one, and not with the hundredth."],
      line: "One bad message may wait. The ones behind it may not." },
    { id: "last", t: "A, B and C fail, one after the other", red: ["a", "b", "c"],
      go: ["c!x:10:00, no power", "b!x:10:20, cable cut", "a!:alone, takes nothing new", "a!x:10:21, no power", "c!:back, but 21 minutes old"],
      ask: "C fails at 10:00. B fails at 10:20, and A a minute later. Now only C comes back, and it's missing 20 minutes. Do you let C lead, or do you wait for A or B?",
      a: ["I'd wait. A or B will do. The voters' list never gets shorter than two, so both are still on it, and both have everything that was confirmed. For 20 minutes, A has said 'got it', because A and B had everything. If C takes over now, those messages are gone, and nobody finds out. Worse: C gives out the same numbers again, for other messages. A reader that's further along skips them.",
          "While we wait, part 7 takes nothing new. The order service writes its messages into its own database first anyway, and sends them later. So customers can go on buying. Only the bills come later.",
          "For other data, I'd decide differently. For clicks, it's better to go on with a gap than to stand still. So it's a setting for each topic, that is, for each kind of message with parts of its own. Somebody has to choose it beforehand, not at 10:25. Three buildings make a morning like this rare, but not impossible."],
      line: "Going on without the last 20 minutes is a decision. Make it before." },
    { id: "dance", t: "The workers only share out the work, and nobody works", red: ["bill", "marks"],
      go: ["bill!:worker 9 needs 50 s", "bill!:counted as dead", "bill!:all stop, share again", "bill!:worker 9 is back", "bill!x:all stop, share again"],
      ask: "Since a new version, billing hardly gets anything done. The log says every minute: 'worker lost, sharing out parts again'. No worker has crashed. What's going on?",
      a: ["A worker counts as dead if it doesn't report for 45 seconds. The new version calls the bank for each message, a tenth of a second each. So a bundle of 500 takes 50 seconds. The worker is taken out, its parts go to the others, and those then take longer as well. After a minute it's back, and everything is shared out again.",
          "Being alive and getting ahead are two things. So a separate, small part of the program reports every 3 seconds, however long the work takes. For the work itself, there's a second and longer limit. But that only ends the sharing out. One call after the other makes 10 messages a second, and a worker has to manage 2,000. So it makes 200 calls at once, all for different orders. The bookmark only moves up to the oldest one that isn't finished.",
          "Sharing out also has to hurt less. Each worker keeps its parts, and only the ones without an owner are given to others. During an update, a worker that's back within 45 seconds gets its old parts again. And the old worker 9 may still be writing. Each sharing out has a number. Its number is too old, so its bookmark is refused. And each bill remembers the number of the last message that changed it, so 'paid' can't overwrite a later 'cancelled'."],
      line: "Slow isn't dead. If you mix them up, everybody stops." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "disk", q: "You write everything to disks. How can that be fast?",
      weak: "With very fast disks.",
      strong: "Disks are slow when they have to jump. If they write one thing after the other, even an ordinary one manages more than 100 MB a second. The log does only that. Then the operating system helps. What was just written is also still in memory, and most readers are only a moment behind. So the disk isn't touched for them. And everything travels in bundles: a few hundred messages are packed once, and stay that way until they reach the reader. It only gets slow if somebody reads last week's messages while others write. That's one reason for the cheap storage.",
      real: { t: "Kafka's makers explain both: writing in a row is much faster than writing all over the disk, and the memory of the operating system serves the readers that keep up.", u: "https://kafka.apache.org/44/design/design/" } },
    { id: "grow", q: "240 parts are no longer enough. Can you simply add more?",
      weak: "Yes, we raise the number to 480.",
      strong: "You can, but then the calculation gives other results. Order 5071 was in part 7, and is now in part 247. Its old messages are still in 7. For a while, two workers handle the same order, and 'cancelled' can overtake 'paid'. If the order matters, I'd make a second topic with 480 parts. The senders switch over at a fixed moment. Readers first finish the old one, and then start with the new one. That's more work, but it's right. So I'd rather start with more parts than I need. But not with thousands: each part costs files, memory and time when a machine fails." },
    { id: "hot", q: "One large customer sends a third of all messages, and they all go to the same part. What now?",
      weak: "We give that part a larger machine.",
      strong: "First I'd ask what really has to stay in order. If the key is the customer, all their orders share one line, although they have nothing to do with each other. With the order number as the key, it spreads by itself. If it has to be the customer, for example because of a credit limit, I'd split only the big ones: customer plus a number from 0 to 99. A third is 67,000 messages a second, and one worker manages 2,000, so 16 pieces would be too few. The reader then adds up 100 partial results. A larger machine doesn't help the one worker that reads this part." },
    { id: "exact", q: "Your boss read that Kafka can do 'exactly once'. Why do your readers still check for repeats?",
      weak: "Because it doesn't really work.",
      strong: "It works, but only inside of it. If a program reads from the queue, calculates something and writes the result back to the queue, then result and bookmark can be saved in one step. Either both are there, or neither is. With something outside, such as a bank, that step doesn't exist. It may have paid, and the answer got lost. No queue can know that. So for everything outside, each message has a fixed number, and the other side notices repeats. I'd say it like this: the queue makes sure that nothing's missing, and the reader makes sure that nothing's done twice." },
    { id: "delay", q: "A team wants messages that are only delivered in 30 minutes. Can your queue do that?",
      weak: "Yes, the reader just waits until it's time.",
      strong: "Not well. In a log, everything comes in the order in which it was written. If the first message has to wait for 30 minutes, everything behind it waits, too. If all of them have the same delay, that's no problem: a topic of its own for '30 minutes', and the reader stops at the first one that isn't due yet. With any time you like, I'd keep them in a database, sorted by due time, and a small service puts them into the queue when it's time. That's our job scheduler. For the same reason, urgent messages can't overtake others. They need a topic of their own." },
    { id: "rabbit", q: "When would you take RabbitMQ or SQS, and not something like this?",
      weak: "For small companies. Kafka is for large ones.",
      strong: "Size isn't what decides it. The question is whether a message is a task or a piece of news. 'Make a small picture of photo 12' is a task. One worker should do it, it can take ten seconds or ten minutes, and then it's gone. Such queues do that much better, and can have more workers whenever I like. 'Order 5071 was paid' is news. Several want to hear it, in order, and maybe once more next week. That's what a log is for. Many companies need both. If I had only tasks, I'd take SQS, because I don't have to run it." },
    { id: "regions", q: "The queue has to survive the loss of a whole region. How?",
      weak: "We put one of the three copies into another region.",
      strong: "Then each 'got it' waits for a trip across the country or the ocean, 70 milliseconds or more. That's possible, and nothing is lost. For payments, I'd consider it with regions that are close together. Usually I'd do it differently: each region has a complete queue, and a program copies the messages to the other one, a second or two behind. If a region fails, the last seconds are missing until it's back. The numbers aren't the same over there, so the bookmarks have to be translated. That's why readers start a little earlier and skip what they know. And switching over has to be practiced." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "We write a small Kafka in Python.",
      strong: "Nothing of my own. I'd rent a queue, because its makers have spent years on these cases. If it's about 100 messages a second, I wouldn't even do that. A table in Postgres: number, topic, key, content. It's only added to. Each group of readers has a row with its last number. A Celery worker fetches 'everything after 880' and moves the number in the same step as its result. One thing to watch: numbers can become visible in the wrong order when two write at once, so readers stay five seconds behind, and no write may take longer than that. That's enough for a long time." }
  ]
});
}
