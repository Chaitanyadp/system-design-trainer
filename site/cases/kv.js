// Distributed key-value store. The format is described in CLAUDE.md.
{
// Every item is there three times. A machine has a disk of 2 TB and fills half of it: merging files needs the rest.
// It could do 30,000 reads or writes a second. We plan 20,000, so that a failure doesn't push the others to their limit.
const TB = v => v.items * v.kb * 3 / 1e9;
const OPS = v => v.asks * 3;
const MACH = v => Math.max(3, Math.ceil(TB(v)), Math.ceil(OPS(v) / 20000));
const tb = x => x < 1 ? ABOUT(Math.max(1, Math.round(x * 1000))) + " GB" : ABOUT(x) + " TB";

CASE({
  id: "kv",
  name: "Key-value store",
  prompt: "Design a distributed key-value store: you give it a key and get back the value. It grows by adding machines, and it stays there when some of them fail.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What's more important: always an answer, or always the newest one?", key: true,
      a: "It's for shopping carts. Nobody must ever hear 'you can't add this now'.",
      why: "This decides everything. If you can't have both during a failure, you've just heard which one to give up." },
    { q: "How do people look for something?", key: true,
      a: "Only by the exact key, for example the customer's number.",
      why: "Then each item can be somewhere else. Questions like 'all carts over $100' would need another design." },
    { q: "How much data, and how large is an item?", key: true,
      a: "500 million carts, about 10 KB each.",
      why: "Too much for one machine. So the first question is who has what." },
    { q: "How often does a machine fail?", key: true,
      a: "With 60 machines, something is broken every few weeks. A whole building, once a year.",
      why: "So a failure is a normal day. It can't need a person." },
    { q: "May two people change the same item at once?", key: true,
      a: "Yes. The same customer, on the phone and on the laptop.",
      why: "Then two versions can exist, and somebody has to put them together." },
    { q: "How fast does it have to be?", key: false,
      a: "A few milliseconds. Also for the slowest one in a hundred.",
      why: "It means that you can't wait for the slowest machine." },
    { q: "Do we need changes to several keys that belong together?", key: false,
      a: "No.",
      why: "Good to hear. That's the most expensive wish you can have here." },
    { q: "Does it run in one country?", key: false,
      a: "Yes, in three buildings of one region.",
      why: "So the way between machines takes about a millisecond, and not a hundred." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Is it the space, or the speed?",
    intro: "Each item is stored three times, and each request asks all three. Move the controls, and see what decides the number of machines.",
    inputs: [
      { k: "items", label: "Items", min: 10000000, max: 10000000000, step: 10000000, val: 500000000, f: v => ABOUT(v) },
      { k: "kb", label: "Size of an item, in KB", min: 1, max: 100, step: 1, val: 10, f: v => String(v) },
      { k: "asks", label: "Requests a second, at the peak", min: 1000, max: 5000000, step: 1000, val: 400000, f: v => ABOUT(v) }
    ],
    out: [
      { f: v => tb(TB(v)), t: "with all three copies" },
      { f: v => ABOUT(OPS(v)), t: "reads and writes on the machines each second" },
      { f: v => N(MACH(v)) + " machines", t: "with 1 TB of data and 20,000 a second each" }
    ],
    say: v => `${ABOUT(v.items)} items with ${v.kb} KB are ${tb(TB(v) / 3)}, and ${tb(TB(v))} with three copies. For that, I'd need ${N(Math.max(1, Math.ceil(TB(v))))} ${Math.ceil(TB(v)) <= 1 ? "machine" : "machines"}. But ${ABOUT(v.asks)} requests a second ask three copies each, so that's ${ABOUT(OPS(v))} a second, and that needs ${N(Math.max(1, Math.ceil(OPS(v) / 20000)))}. So ${OPS(v) / 20000 > TB(v) ? "the speed decides, and not the space" : "the space decides, and not the speed"}: ${N(MACH(v))} machines${MACH(v) === 3 ? ", because three copies need three" : ""}. I plan only 20,000 for each, although one could do 30,000. So a failure doesn't push the others to their limit.`,
    more: v => [
      `A machine has a disk of 2 TB, but I fill only half of it. Tidying up the files needs the other half for a while.`,
      `If one of ${N(MACH(v))} machines fails, its work goes to the others. With ${N(MACH(v))}, each of them gets about ${(100 / (MACH(v) - 1)).toFixed(MACH(v) > 20 ? 1 : 0)}% more, if it's spread evenly.`,
      `A new copy of a machine's ${tb(TB(v) / MACH(v))} takes ${TB(v) / MACH(v) * 1e6 / 200 / 60 < 1.5 ? "about a minute" : "about " + ABOUT(Math.round(TB(v) / MACH(v) * 1e6 / 200 / 60)) + " minutes"} at 200 MB a second. If many machines help, it's faster.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "shop", k: "caller", c: 0, r: 1, t: ["The shop"], from: 0 },
    { id: "one", k: "store", c: 2.8, r: 1, t: ["One", "database"], from: 0, to: 0 },
    { id: "door", k: "service", c: 1.4, r: 1, t: ["Any", "machine"], from: 1 },
    { id: "a", k: "store", c: 2.8, r: 0, t: ["Machine A"], from: 1 },
    { id: "b", k: "store", c: 2.8, r: 1, t: ["Machine B"], from: 1 },
    { id: "c", k: "store", c: 2.8, r: 2.15, t: ["Machine C"], from: 1 },
    { id: "d", k: "store", c: 4.2, r: 0, t: ["Machine D"], from: 3 },
    { id: "log", k: "store", c: 4.2, r: 1, t: ["B's log", "and memory"], from: 5 },
    { id: "files", k: "store", c: 5.5, r: 1, t: ["B's sorted", "files"], from: 5 },
    { id: "cmp", k: "worker", c: 4.2, r: 2.15, t: ["Comparer"], from: 7 }
  ],
  edges: [
    ["shop", "one", { to: 0 }], ["shop", "door"], ["door", "a", { r: "hvh" }], ["door", "b"], ["door", "c", { r: "hvh" }],
    ["door", "d", { r: "over", my: -6 }], ["d", "a"], ["b", "log"], ["log", "files"], ["cmp", "c"], ["cmp", "b", { r: "hvh" }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    shop: { job: "Reads a whole cart, changes it, and writes it back. We follow Nora's cart, under the key cart:nora. There's a kettle in it." },
    door: { job: "Every machine can take a request. It works out who has the key, asks those three, and waits for two answers.",
      gone: "The shop asks another machine. All of them can do this.", hurts: ["shop"] },
    a: { job: "One of the three machines that have Nora's cart. It has many other keys, too, and those have their copies elsewhere.",
      gone: "B and C still answer. That's two of three, so nobody notices.", hurts: ["door"] },
    b: { job: "Also has Nora's cart. Here we look inside: what a machine does with a write.",
      gone: "A and C still answer. If one of those fails, too, D steps in, and for a moment, a read may give an older cart.", hurts: ["door"] },
    c: { job: "The third copy. A, B and C are in three different buildings.",
      gone: "A and B still answer.", hurts: ["door"] },
    d: { job: "The next machine in line. If A doesn't answer, D takes the write, with a note: this is for A. It hands it over when A is back.",
      gone: "Then the next one after D takes the note. If its disk is lost, the note is lost, and the comparer finds the difference.", hurts: ["a"] },
    log: { job: "Every write is added to the end of a file on the disk, and is put into a sorted table in memory. Then it's done.",
      gone: "Without the log, the last writes would be gone after a power cut. B wouldn't say 'got it' anymore.", hurts: ["b"] },
    files: { job: "When the table in memory is full, it's written to the disk as one sorted file. Later, files are merged.",
      gone: "B has lost its data. It gets everything again from A and C, and from the others that share keys with it.", hurts: ["b"] },
    cmp: { job: "Compares two copies with each other, without sending all the data, and repairs what's different. It gets through everything once a week.",
      gone: "Small differences stay until somebody reads that key. And the marks for deleted carts can't be removed safely, so they pile up.", hurts: ["b", "c"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One database for everybody", step: 0, on: ["shop", "one"],
      go: ["shop>one:Nora: add a teapot", "one!:400,000 a second", "one!x:not reachable", "shop!x:you can't add this now"],
      say: "Nora adds a teapot to her cart. All 500 million carts are in one database. On Friday evening, it gets 400,000 requests a second. It gives up, and nobody in the whole shop can put anything into a cart.",
      m: ["Carts that work", "0"] },
    { t: "Everybody can work out who has what", step: 1, on: ["door", "a", "b", "c"], off: ["one"],
      go: ["shop>door:cart:nora, add teapot", "door!:cart:nora is at place 71", "door>b:cart:nora: + teapot", "b>door:got it", "door>shop:got it"],
      say: "Now there are 60 machines. From the key, a formula makes a place on a ring, and each part of the ring belongs to a machine. So any machine can say where Nora's cart is, without asking anybody.",
      m: ["Carts that one failure hits", "1 in 60"] },
    { t: "Three copies, two answers", step: 2, on: [],
      go: ["shop>door:cart:nora, add teapot", ["door>a:+ teapot", "door>b:+ teapot", "door>c:+ teapot"], ["a>door:got it", "b>door:got it"], "door>shop:got it", "c>door:got it, a bit later"],
      say: "Nora's cart is on three machines in three buildings. A write goes to all of them, and two answers are enough. Reading works the same way. So among the two that answer a read, at least one has the last write.",
      m: ["Machines that may fail", "1, without anybody noticing"] },
    { t: "A is down, and Nora still shops", step: 3, on: ["d"],
      go: ["shop>door:add 2 cups", ["door>a:+ 2 cups", "door>b:+ 2 cups", "door>c:+ 2 cups"], "a!x:no answer", ["b>door:got it", "c>door:got it"], "door>shop:got it", "door>d:+ 2 cups, for A", "a!:back after 20 minutes", "d>a:this was for you"],
      say: "Machine A has lost its power. B and C take the cups. A's copy goes to the next machine on the ring, with a note: this is for A. After twenty minutes, A is back, and D hands over everything it has missed.",
      m: ["Writes that were refused", "0"] },
    { t: "Phone and laptop at the same time", step: 4, on: [],
      go: [["door>a:phone: + spoon", "door>b:phone: + spoon"], ["door>c:laptop: + lamp", "door>b:laptop: + lamp"], "b!:keeps both versions", "shop>door:Nora's cart?", ["a>door:with spoon, A:3 C:1", "c>door:with lamp, A:2 C:2"], "door>shop:two versions", "shop>door:both in one cart", "door>a:both in one cart", "a!:counts: A:4 C:2", ["door>b:both, A:4 C:2", "door>c:both, A:4 C:2"]],
      say: "In the train, Nora adds a spoon on her phone and a lamp on her laptop. Each change reaches two copies, but A and C each miss one. The counters show that neither knew of the other. So the shop gets both, and puts them together.",
      m: ["Things that got lost", "0"] },
    { t: "Inside machine B", step: 5, on: ["log", "files"],
      go: ["door>b:cart:nora: + tray, A:5 C:2", "b>log:add to the end", "log!:and into the table", "b>door:got it", "log>files:full: one sorted file", "files!:merge 4 files into 1"],
      say: "Machine B never searches for the old cart to change it. It adds the new one to the end of a file and puts it into a table in memory. When the table is full, it becomes a file. Later, small files are merged into large ones.",
      m: ["Jumps on the disk for this write", "0"] },
    { t: "Deleted, but not gone", step: 6, on: [],
      go: ["shop>door:delete Nora's cart", ["door>a:deleted, A:6 C:2", "door>b:deleted, A:6 C:2"], "c!:was away", "shop>door:Nora's cart?", ["b>door:deleted, A:6 C:2", "c>door:kettle, A:5 C:2"], "door>shop:no cart"],
      say: "Nora deletes her cart. If A and B simply forgot it, C would still have the kettle, and it would look like news. So they write down 'deleted'. That's newer than the kettle, so it wins. The mark stays for ten days.",
      m: ["The mark stays for", "10 days"] },
    { t: "Find what's different", on: ["cmp"],
      go: [["cmp>b:checksum of this piece?", "cmp>c:checksum of this piece?"], "cmp!:not the same", ["cmp>b:and of this half?", "cmp>c:and of this half?"], "cmp!:3 carts are different", "b>cmp:3 carts", "cmp>c:3 carts"],
      say: "C has missed three carts, and nobody has read them since. The comparer asks both for one number for a whole piece of the ring. They differ, so it asks for each half, and so on. In the end, only three carts travel.",
      m: ["Sent to find 3 of 83,000 carts", "a few KB"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "place", short: "Who has which key",
      ask: "There are 60 machines now, and next month 61. How does the shop find out where cart:nora is?",
      opts: [
        { t: "Turn the key into a number, and divide by 60. The rest is the machine", red: ["one"],
          go: ["shop!:cart:nora: 4,811", "shop!:rest of 4,811 / 60: 11", "shop!:now 61 machines", "shop!x:rest of 4,811 / 61: 53"],
          fx: "One line of code, nobody has to be asked, and the keys are spread evenly. If the number of machines never changes, it's the best way. But with 61 machines, nearly every key gets another rest. 60 of 61 items would have to move, in one night, while the shop is running." },
        { t: "A table that says for each key where it is", red: ["one", "shop"],
          go: ["shop>one:where's cart:nora?", "one>shop:machine 11", "one!:500 million rows", "one!x:down: nobody finds anything"],
          fx: "You're completely free: a large cart can go to a large machine. If there were a thousand large pieces, I'd do it. But with 500 million keys, the table is a large database itself, it's asked before every request, and if it's down, nothing works. That's the problem we had at the beginning." },
        { t: "A ring: each machine has many small pieces, and each key falls into one of them", best: true,
          go: ["shop>door:cart:nora, add teapot", "door!:cart:nora is at place 71", "door>b:cart:nora: + teapot", "b>door:got it", "door>shop:got it"],
          fx: "The ring has 6,000 pieces, about 100 for each machine. The list of who has which piece is so small that every machine knows it. Machine 61 takes about 98 pieces, a few from each of the others. So one of 61 items moves, and 60 machines share the work. This is called consistent hashing." }
      ],
      beats: [
        "The question isn't how to spread keys. It's how many have to move when a machine comes or goes.",
        "So I'd use a ring with 6,000 pieces, about 100 for each machine. A new machine takes a few pieces from each of the others.",
        "All machines need the same list of pieces. It changes rarely, but for a few seconds, two can have different ones. Then the wrong machine says: not mine, ask that one.",
        "If the number of machines were fixed, I'd divide and take the rest."
      ],
      real: { t: "Amazon's paper about Dynamo describes such a ring. Each machine takes many places on it, so that the work of a failed one is spread over all the others.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "copies", short: "How many have to answer", touch: ["a", "b", "c"],
      ask: "Each cart is on three machines. When does a write count as done, and whom do you ask when you read?",
      opts: [
        { t: "One copy leads. All writes go there, and the others follow", red: ["b", "door"],
          go: ["door>b:B leads: + teapot", "b>door:got it", "b!x:no power", "door!:who leads now?", "shop!x:wait 10 seconds"],
          fx: "Then there's one order for everything, and reading always gives the newest. Many databases work this way, and for bank accounts I'd choose it. But when the leader fails, somebody has to elect a new one. For about ten seconds, nobody can change these carts. We've heard that this mustn't happen." },
        { t: "Wait for all three when writing, then any one is right when reading", red: ["door", "c"],
          go: [["door>a:+ teapot", "door>b:+ teapot", "door>c:+ teapot"], ["a>door:got it", "b>door:got it"], "c!x:no answer", "door>shop:you can't add this now"],
          fx: "Reading is as fast as it can be, and always right. If something is written once and read a million times, that's good. But now all three have to be there for each write. Three machines fail three times as often as one. So the copies make it worse, just where it hurts most. A stand-in could take the missing copy, but then a single answer is no longer sure to be right." },
        { t: "Ask all three, and two answers are enough, for writing and for reading", best: true,
          go: [["door>a:+ teapot", "door>b:+ teapot", "door>c:+ teapot"], ["a>door:got it", "b>door:got it"], "door>shop:got it", "c>door:got it, a bit later"],
          fx: "The three are the next ones on the ring that stand in different buildings. Two have the write, and two are read: with three machines, at least one is in both groups. So a read sees the last write that was done. No machine is special, and one of them may fail or be slow. When a read finds an older copy, it's brought up to date on the way." }
      ],
      beats: [
        "I want to survive one failure without electing anybody. So no copy may be more important than the others.",
        "Each request goes to all three, and two answers are enough. Two and two overlap in at least one, so a read sees the last finished write.",
        "Each request makes three times the work. And if two people write at once, there's no order between them, so I'll need versions.",
        "If the newest value matters more than an answer, as with money, I'd take a leader and wait."
      ],
      real: { t: "For Dynamo, Amazon names just these numbers as the usual setting: three copies, two answers for reading, and two for writing.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "down", short: "When one is missing",
      ask: "A is down, and B is just restarting. Only C can take Nora's two cups. Two answers are needed. What do you tell her?",
      opts: [
        { t: "It doesn't work right now, please try again", red: ["door", "shop"],
          go: ["door>a:+ 2 cups", "a!x:no answer", "b!x:restarting", "door>shop:you can't add this now", "shop!x:Nora buys elsewhere"],
          fx: "That's honest, and for a bank transfer it's right: rather no answer than a wrong one. But a cart isn't a bank account. If two machines out of 60 are missing, that hits a small part of all customers. And there are thousands of them who can't buy anything." },
        { t: "Then one answer is enough, just this once", red: ["c", "door"],
          go: ["door>c:+ 2 cups", "c>door:got it", "door>shop:got it", "c!x:disk broken", "shop!x:the cups are gone"],
          fx: "She can go on, and usually it turns out well. But now her cups exist once, on one disk. And the promise that a read sees the last write no longer holds: if A and B are back and answer first, the cups are missing. Nobody has written down that something still has to be done." },
        { t: "The next machine on the ring takes it, with a note for whom", best: true,
          go: ["door>a:+ 2 cups", "a!x:no answer", ["door>c:+ 2 cups", "door>d:+ 2 cups, for A"], ["c>door:got it", "d>door:got it"], "door>shop:got it", "a!:back after 20 minutes", "d>a:this was for you"],
          fx: "D's answer counts as one of the two, so there are two copies before Nora hears 'got it'. The machine after D takes a note for B. D tries every few seconds to hand its note over, and only deletes it when A has it. If A is away for an hour, others take over its pieces, and its notes go to them. Reading works the same way: if only one of the three answers, D is asked, too." }
      ],
      beats: [
        "Nora has to be able to add something, also when two of her three machines are missing. But one copy is too few.",
        "So the next machine on the ring takes the write, with a note for whom it is. When that one is back, it's handed over.",
        "When A and B are back, they may answer a read before the notes arrive. Then she sees an older cart for a moment.",
        "If an older value could do harm, such as 'this card is blocked', I'd refuse the write instead."
      ],
      real: { t: "Amazon calls this hinted handoff. In the Dynamo paper, it says that customers must be able to change their cart even while machines and networks fail.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "both", short: "Two versions", touch: ["door", "shop"],
      ask: "Nora's phone added a spoon, and her laptop a lamp. The network was bad: the spoon only reached A and B, and the lamp only B and C. Which cart is right?",
      opts: [
        { t: "The one with the later time", red: ["a", "c"],
          go: ["a>door:with spoon, 14:02:07", "c>door:with lamp, 14:02:09", "door>shop:with lamp", "shop!x:where's my spoon?"],
          fx: "That's easy, and it always gives exactly one answer. For a profile picture or a setting, I'd do it. But here, a spoon disappears without a sound. A key of its own for each thing would save the spoon, but the clocks stay a problem. Those of two machines are never quite the same. If A's clock is a minute ahead, its writes win for a whole minute, even when they're older." },
        { t: "Lock the cart before anybody changes it", red: ["door", "shop"],
          go: [["door>a:lock cart:nora", "door>b:lock cart:nora", "door>c:lock cart:nora"], "a>door:locked", ["b!x:not reachable", "c!x:not reachable"], "shop!x:you can't add this now"],
          fx: "Then there are never two versions. For the last seat in an airplane, I'd do it. But a lock needs most of the machines, for each change. If they can't reach each other, nobody gets it, and Nora can't add anything. And if whoever has the lock dies, others have to wait until it runs out." },
        { t: "Each version says which changes it knows. If neither knows the other, the shop gets both", best: true,
          go: ["shop>door:Nora's cart?", ["a>door:with spoon, A:3 C:1", "c>door:with lamp, A:2 C:2"], "door>shop:two versions", "shop>door:both in one cart", "door>a:both in one cart", "a!:counts: A:4 C:2", ["door>b:both, A:4 C:2", "door>c:both, A:4 C:2"]],
          fx: "One of the three takes each change first. It gives it the next number of its own counter, saves it, and only then sends it to the others. A took the kettle and the teapot, and C the cups while A was down: A:2 C:1. With each change, the shop sends the counters it has read. So the spoon is A:3 C:1, and the lamp A:2 C:2. Neither contains the other, so B keeps both. The shop puts them together, and A counts once more: A:4 C:2. That contains both, so the older ones are thrown away." }
      ],
      beats: [
        "A clock can say what's later, but not whether somebody knew about the other change. That's what matters here.",
        "So each version carries small counters. If one contains the other, it wins. If not, the shop gets both and puts them together.",
        "Each application has to know how to put two versions together. For carts, you take both. But then something she'd removed can come back.",
        "For values where the last one is simply right, I'd compare times, and save everybody the trouble."
      ],
      real: { t: "Amazon measured this in its shop for a day. 99.94% of the requests saw exactly one version. When carts are put together, nothing that was added is lost, but something deleted can come back.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "disk", short: "How a machine writes",
      ask: "Machine B gets thousands of small writes a second, for keys all over its disk. How does it store them?",
      opts: [
        { t: "Find the place of each key, and change it there", red: ["b"],
          go: ["door>b:cart:nora: + tray", "b!:where's cart:nora?", "b!:read a page, change it", "b!:write the page back", "b!x:4 disk trips for 10 KB"],
          fx: "Most databases for bookkeeping work like this, with a tree that leads to each key. Reading is quick then, because each key has only one place. If there's much more reading than writing, I'd take it. But each write has to find its page, read it, and write it back, at a random place. A fast disk can bear 5,000 of those a second, but then it has less time for reading and for copying to new machines." },
        { t: "Keep everything in memory, and save a copy once a minute", red: ["b", "door"],
          go: ["door>b:cart:nora: + tray", "b>door:got it", "b!x:no power", "b!x:the last minute is gone"],
          fx: "Nothing's faster. As a cache in front of something else, that's right. But after a power cut, B has lost a minute, and it had said 'got it'. If B was one of the two answers, and C had missed the write, only A still has it. A log on the disk would solve that. What stays is the price: memory for 250 GB in each of 60 machines." },
        { t: "Only ever add at the end. Sort in memory, and merge files later", best: true,
          go: ["door>b:cart:nora: + tray", "b>log:add to the end", "log!:and into the table", "b>door:got it", "log>files:full: one sorted file", "files!:merge 4 files into 1"],
          fx: "A write is one line at the end of the log, and one entry in memory. B says 'got it' when the log is really on the disk, so after a power cut, it can build the table again. Reading looks into memory first, then into the newest files. A small filter for each file says 'surely not in here'. Versions are compared later, when somebody reads or files are merged. Only the machine that counts a change has to look up its last number first." }
      ],
      beats: [
        "The disk is quick when it writes in a row, and slow when it has to jump. So I'd never change anything in place.",
        "Each write goes to the end of a log and into a sorted table in memory. Full tables become files, and files are merged in the background.",
        "The merging writes everything several times, and needs time and space just when there's a lot to do. And a read may have to look into several files.",
        "If there's hardly any writing, I'd take a tree that changes values in place."
      ] },

    { id: "gone", short: "How to delete", touch: ["a", "b", "c"],
      ask: "Nora deletes her cart. A and B do it, but C is just restarting. Ten minutes later, C is back. What happens to the kettle?",
      opts: [
        { t: "Just remove it. C will hear about it", red: ["c", "door"],
          go: [["door>a:remove it", "door>b:remove it"], "c!:back, with the kettle", ["a>door:never heard of it", "c>door:a kettle"], "door>a:here, you're missing this", "a!x:the kettle is back"],
          fx: "It frees the space at once, and if there's only one copy, that's all you need. But A has nothing, and C has something. From outside, this looks just like a write that A has missed. So C repairs A, and the deleted cart is back. In a store of logins, that would be a blocked user." },
        { t: "Only delete when all three are there", red: ["door", "c"],
          go: ["door>a:ready to delete?", "a>door:yes", "door>c:ready to delete?", "c!x:no answer", "shop!x:you can't delete this"],
          fx: "Then none of them can be left behind. For rare and important deletions, such as a whole account, I'd wait for that. But one of three machines is missing now and then, and carts are deleted all the time. The answer would often be 'not now', and somebody has to remember to try again." },
        { t: "Write down 'deleted', like any other value, and clear it up after ten days", best: true,
          go: [["door>a:deleted, A:6 C:2", "door>b:deleted, A:6 C:2"], "shop>door:Nora's cart?", ["b>door:deleted, A:6 C:2", "c>door:kettle, A:5 C:2"], "door>shop:no cart"],
          fx: "'Deleted' is a version with counters, and it contains the kettle. So it wins, and C gets it, too. After ten days, the mark itself is removed, but only together with all older versions in that machine's files, and only if the comparer has been through with all three copies. That takes a week. So a machine that was away for more than three days isn't allowed back with its old data. It starts empty." }
      ],
      beats: [
        "Among several copies, 'I have nothing' can mean two things: deleted, or never heard of it. They have to look different.",
        "So a delete is a write: the mark 'deleted'. It beats older values, and is spread like them.",
        "The marks take up space, and a read has to skip them. If somebody deletes a lot, it gets slow. And a machine that was away for more than three days has to start from zero.",
        "If items run out by themselves, such as logins after an hour, I'd give them an end time and need no marks."
      ],
      real: { t: "Cassandra calls these marks tombstones, and keeps them for ten days if you don't change it. Its manual warns that deleted data can come back if a machine is away for longer.", u: "https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/tombstones.html" } },

    { id: "repair", short: "Find the differences",
      ask: "C has missed three carts while it was restarting, and D's notes got lost with its disk. Nobody has read those carts since. How do you notice?",
      opts: [
        { t: "When somebody reads them", red: ["c", "door"],
          go: ["shop>door:Omar's cart?", ["b>door:with pan", "c>door:without pan"], "door>c:here's the newer one", "c!:3 others nobody reads", "b!x:B fails: who has them?"],
          fx: "This costs nearly nothing, and what's used a lot is always in order. We do it anyway. But most carts aren't read for weeks. In the meantime, only two copies have the right version. If one of those is lost, there's only one. And after ten days, the marks for deleted ones are gone." },
        { t: "Every night, C fetches everything from B and compares", red: ["b", "c"],
          go: ["c!:midnight", "door>b:everything, please", "b!:250 GB", "b!x:busy half the night", "door!:slow for everybody"],
          fx: "It surely finds everything, and with a few GB I'd do it just like that. But a machine has 250 GB. At full speed, its disk does nothing else for 20 minutes. At a tenth of that, it takes three and a half hours. And all 60 together would send 15 TB through the network each night, to find a few carts. That grows with the data, and not with the number of mistakes." },
        { t: "Compare checksums, from the large to the small", best: true,
          go: [["cmp>b:checksum of this piece?", "cmp>c:checksum of this piece?"], "cmp!:not the same", ["cmp>b:and of this half?", "cmp>c:and of this half?"], "cmp!:3 carts are different", "b>cmp:3 carts", "cmp>c:3 carts"],
          fx: "Each machine has a tree of checksums for each piece of the ring, with about 83,000 carts: one for all, one for each half, and so on. If the top is the same, everything is the same, and it's done. If not, you follow the branches that differ. That runs slowly in the background, and gets through all pieces within a week." }
      ],
      beats: [
        "Copies drift apart without a sound. What nobody reads, nobody repairs. So something has to look actively.",
        "Two machines compare one checksum for a whole piece of the ring, then for the halves, and so on. Only what's different is sent.",
        "Building the trees means reading all data once. So it runs slowly, one piece after the other. It must be through before the ten days are over.",
        "If I had a leader with a numbered list of changes, a copy would simply ask for everything after number 880."
      ],
      real: { t: "Dynamo uses such trees of checksums, too. They're called Merkle trees. Copies compare the top first, and only follow the branches that differ.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "split", t: "The cable between two buildings is cut", red: ["a", "b", "c"],
      go: ["c!x:cut off from A and B", ["door>a:Nora: + tray", "door>b:Nora: + tray"], "door>c:from C's side: + mug", "c!:needs a second one there", "door>d:+ mug, for A and B"],
      ask: "One of three buildings is cut off from the other two. But some of the shop's servers are in there, and reach only the machines beside them. Do both sides go on? And what does Nora see?",
      a: ["Both go on, because that's what we've promised. On the large side, A and B are two of three. On the small side, only C is there, so another machine in the same building takes the second copy, with a note. And when a whole building is silent, nobody takes over its pieces after an hour, or both sides would do it.",
          "So for a while, there are two carts: one with a tray, and one with a mug. If Nora's phone reaches one side and her laptop the other, she sees two different ones. When the cable is repaired, the notes are handed over. The counters show that neither knew the other, and the shop puts them together: tray and mug.",
          "For other data, that would be wrong. Two people must not both get the last seat. Such keys are set to 'refuse': then only the side with two of the three may write, and those three vote on the order of the changes. The point is that somebody decides this for each kind of data, before the cable breaks."],
      line: "When the network splits, you choose: an answer, or the newest one." },
    { id: "zombie", t: "Machine C was gone for three weeks", red: ["c"],
      go: ["c!:back after 21 days", "c!:Nora's cart, with kettle", "a!:mark removed on day 10", "c>door:a kettle, for everybody?", "door>c:you're too old, start empty"],
      ask: "C stood in a repair shop for three weeks. Now a technician plugs it in again, with all its old data. In the meantime, Nora has deleted her cart, and the marks for that were cleared up after ten days. What happens?",
      a: ["Without protection, C has the kettle, and A and B have nothing. For the comparer, that looks like three weeks of news. It would bring back every cart that was deleted in the meantime, on all machines, within days.",
          "So a machine writes down every minute when it was last connected. If that's more than three days ago when it starts, it throws its data away and joins as an empty machine. It gets a new name, because its counters start again, too. Filling it takes about 20 minutes. Why three days? A mark stays for ten, and the comparer needs up to seven to get through after C is back.",
          "It also shouldn't take that long to notice. If a machine is away for an hour, others take over its pieces, so that there are three copies again. And the ten days only help if the comparer really gets through in a week. If it's behind, marks aren't removed. That's a number I'd watch, with an alarm."],
      line: "Whoever was away for too long starts from zero." },
    { id: "hot", t: "One key gets a third of all requests", red: ["a", "b", "c"],
      go: ["shop>door:item:console, please", "shop!:130,000 a second", ["door>a:item:console", "door>b:item:console", "door>c:item:console"], "a!x:planned for 20,000", "b!:the others here wait, too"],
      ask: "The shop also keeps the stock of a new game console here, under one key. On the first day, 130,000 requests a second go to it. That's three machines out of 60, and each is planned for 20,000. More machines don't help. Why not, and what does?",
      a: ["All requests for one key go to the same three machines. Machine 61 would take over other keys, but not a part of this one. And everything else on A, B and C gets slow, too, although it has nothing to do with it.",
          "Most of it is reading. So the machine that takes the request keeps the answer for one second, and only one request at a time fetches a new one. With 60 machines, that's at most 60 questions a second to the three, and no longer 130,000. The number is then up to a second old, and for 'still available' that's fine.",
          "If many people buy at once, I'd split the key: console:1 to console:20, each with a twentieth of the stock. Each buyer takes one at random, and if it's empty, another. For each sale, the three machines vote on the order, or two people get the last one. To notice it in time, each machine counts its ten most popular keys. Without that, you only see that A is slow."],
      line: "More machines help with many keys, but not with one." },
    { id: "merge", t: "The machine writes faster than it can tidy up", red: ["log", "files"],
      go: ["b>log:10,000 writes a second", "log>files:a new file each minute", "files!:4, 40, 200 files", "b!:a read looks into all", "files!x:the disk is 85% full"],
      ask: "Usually, 5,000 of the 20,000 requests a second on machine B are writes. During a sale, it's 10,000, with 10 KB each. After four hours, reading on some machines gets slower and slower, and the disks fill up. Nobody has changed anything. What's going on?",
      a: ["The merging can't keep up. 100 MB a second come in, and that's 1.4 TB in four hours, on a disk with 2 TB. The merging has to read and write each file several times, and shares the disk with everything else. So more and more small files are left, and a read has to look into more of them. Old versions and deleted things also stay until they're merged.",
          "In the moment, B takes only as many writes as it can tidy up. If A and C still keep up, nobody notices, and B gets the rest later from the notes and the comparer. If all three are behind, the shop has to wait a little longer for each write. That's annoying, but it's better than a full disk. If it goes on, new machines take over pieces, but copying needs the disk as well, so I'd do that early.",
          "Before the next sale, I'd look at two numbers: how many files a read touches, and how much is waiting to be merged. The disk should never be more than half full, because merging the largest files needs their size once more. And how much I can really write is the speed that lasts for hours, and not the one in the first minute."],
      line: "Measure what it can do for hours, not for a minute." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "strict", q: "Two and two of three overlap. So is reading always right now?",
      weak: "Yes, because at least one has the newest value.",
      strong: "Usually, but not always. If a write only reached one machine and then failed, one read may see it, and the next one may not. And with a note on D, the two that wrote may not be the two that are read. So I'd call it 'nearly always the newest', and not a guarantee. If somebody needs a real one, for example 'only if nobody has this name yet', two of three aren't enough. The three machines have to agree on an order, with a vote for each such change. I'd offer that as a separate command, for the few keys that need it." },
    { id: "gossip", q: "How do the 60 machines know who's there and who's dead?",
      weak: "A central server checks all of them.",
      strong: "Once a second, each machine talks to a random other one, and both compare what they know: who's there, who has which piece, who hasn't been heard from. After a few seconds, all 60 know the news. But 'I can't reach A' doesn't mean that A is dead. It only means that I send my writes to D for now. Giving its pieces to others for good is a different decision. It moves a lot of data, so it takes an hour of silence. If a whole building is silent, it's probably the cable, and then a person decides. Only one such change runs at a time.",
      real: { t: "In the Dynamo paper, each machine contacts a random other one every second, and they compare what they know about who belongs to the ring.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },
    { id: "range", q: "Now they also want 'all orders of this customer, newest first'. Can you do that?",
      weak: "We ask all machines and sort the answers.",
      strong: "Asking all 60 for each customer would work, but be slow. Better: the key gets two parts. The first is the customer, and only that decides which machine it is. The second is the order's time, and by that, things are sorted within the machine. The files are sorted anyway, so 'the last ten orders of Nora' is one read in a row. What still doesn't work is 'all orders from yesterday', because they're spread over all customers. For that, I'd keep a second table, with the day in front, filled from a stream of changes. So here, you decide about the questions first, and then about the keys." },
    { id: "add", q: "It's Friday evening, and you're running out of room. Do you add ten machines now?",
      weak: "Yes, it does that by itself.",
      strong: "Only if I have to. New machines first make more work: the others have to read their pieces and send them, while they're already busy. So each one sends slowly, for example with a tenth of its disk's speed. A new machine takes writes for its pieces from the start, but only answers reads when it has everything. Until then, the old one stays responsible. I'd add one after the other, and not ten at once. The right moment is much earlier: at 70% of what they can do. For the sale, I know the date, so I'd do it on Tuesday, and not on Friday evening." },
    { id: "postgres", q: "Why not simply Postgres? It can do much more.",
      weak: "Because it doesn't scale.",
      strong: "It goes further than most people think. One good machine manages tens of thousands of requests a second, and a few TB. I'd stay there as long as I can, because it answers questions of all kinds. I'd leave it for two reasons. The first is writing: with 400,000 requests a second, I'd have to split the data over many machines myself. The second is the first answer in this interview: a write must never be refused. With Postgres, one machine takes the writes, and if it fails, there's a gap. Carts split over 20 Postgres machines would be a good design, too, with short gaps when one fails." },
    { id: "regions", q: "Now it should also run in Europe and Asia. What changes?",
      weak: "We put one copy on each continent.",
      strong: "Then two answers always mean a trip across an ocean, about 100 milliseconds for each click. So each region gets three copies of its own, and two answers from the same region are enough. The changes are sent to the other regions afterwards, a second behind. If Nora flies to Tokyo, she may see an older cart for a moment. And if she changes it in two regions at once, there are two versions. We can already handle that. The question is what must not be copied. Some data has to stay in Europe by law, so that's part of the key or the table." },
    { id: "test", q: "How do you find out whether it really survives failures?",
      weak: "We have tests with 100% coverage.",
      strong: "Such mistakes only show when several things happen together, so normal tests hardly find them. I'd let a program play against it. It writes and reads thousands of keys and keeps a list of everything that was confirmed. At the same time, another one cuts cables, stops machines, changes clocks and fills disks, at random. In the end, it compares: is something missing that was confirmed? Did something deleted come back? Each run starts from one random number, so that I can repeat it exactly. In the real system, I'd switch off one machine every week, during the day, when everybody is there." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "A small version with three machines.",
      strong: "I wouldn't build one. A store like this takes years until it no longer loses anything. So I'd rent one, for example DynamoDB, or run Cassandra if it has to be our own machines. My work is what's around it: how keys are built, and what the shop does with two versions. With Cassandra, the later time wins, so I wouldn't store the cart as one value, but each thing in it under its own key. Then a spoon and a lamp don't get in each other's way. Below about 10,000 requests a second, I'd take one Postgres table with key, value and version." }
  ]
});
}
