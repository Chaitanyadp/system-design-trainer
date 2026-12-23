// Distributed key-value store. The format is described in CLAUDE.md.
{
// Every item is there three times. A machine has a disk of 2 TB and fills half of it: merging files needs the rest.
// It could do 30,000 reads or writes a second. We plan 20,000, so that a failure doesn't push the others to their limit.
const TB = v => v.items * v.kb * 3 / 1e9;
const OPS = v => v.asks * 3;
const MACH = v => Math.max(3, Math.ceil(TB(v)), Math.ceil(OPS(v) / 20000));
const tb = x => x < 1 ? ABOUT(Math.max(1, Math.round(x * 1000))) + " GB" : ABOUT(x) + " TB";

// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption, see: what each one has afterwards.
const RING = [
  { m: "shop>door:Add a teapot to cart:nora", c: "Nora's shop sends the change to any one of the machines." },
  { m: "door!:cart:nora is at place 71 on the ring", c: "That machine works out from the key where it belongs. It doesn't ask anybody." },
  { m: "door>b:Save the teapot in cart:nora", c: "Place 71 belongs to machine B, so it passes the change there." },
  { m: "b>door:Got it", c: "B saves it and confirms." },
  { m: "door>shop:Got it", c: "The shop hears that the teapot is in the cart." }
];
const TWO = [
  { m: "shop>door:Add a teapot to cart:nora", c: "The shop sends the change to any machine." },
  { m: ["door>a:Add the teapot", "door>b:Add the teapot", "door>c:Add the teapot"], c: "That machine passes it to all three that hold Nora's cart." },
  { m: ["a>door:Got it", "b>door:Got it"], c: "Two of them answer." },
  { m: "door>shop:Got it", c: "Two answers are enough, so the shop doesn't wait for the third." },
  { m: "c>door:Got it, a little later", c: "C's answer arrives afterwards. It has the teapot, too." }
];
const HINT = [
  { m: "shop>door:Add 2 cups to cart:nora", c: "Nora adds two cups." },
  { m: ["door>a:Add 2 cups", "door>b:Add 2 cups", "door>c:Add 2 cups"], c: "The change goes to all three machines." },
  { m: "a!x:No answer", c: "A has lost its power." },
  { m: ["b>door:Got it", "c>door:Got it"], c: "B and C answer. That's two." },
  { m: "door>shop:Got it", c: "Nora hears that the cups are in her cart." },
  { m: "door>d:2 cups, with a note: this is for A", c: "A third copy goes to the next machine on the ring, D, with a note." },
  { m: "a!:Back after 20 minutes", c: "A gets its power back." },
  { m: "d>a:These 2 cups were meant for you", c: "D hands over what A has missed." }
];
const VERSIONS = [
  { m: ["door>a:From the phone: add a spoon", "door>b:From the phone: add a spoon"], c: "The spoon from her phone reaches A and B, but not C.", see: { a: "+ spoon (A:3 C:1)", b: "+ spoon (A:3 C:1)" } },
  { m: ["door>c:From the laptop: add a lamp", "door>b:From the laptop: add a lamp"], c: "The lamp from her laptop reaches B and C, but not A.", see: { c: "+ lamp (A:2 C:2)" } },
  { m: "b!:Keeps both versions", c: "B sees that neither version knows of the other, so it keeps both.", see: { b: "+ spoon, or + lamp" } },
  { m: "shop>door:What's in Nora's cart?", c: "Later, the shop reads the cart." },
  { m: ["a>door:With the spoon, A:3 C:1", "c>door:With the lamp, A:2 C:2"], c: "A and C answer with different versions, each with its counters." },
  { m: "door>shop:Here are two versions", c: "The shop gets both of them." },
  { m: "shop>door:Save one cart with both things", c: "The shop puts them together: spoon and lamp." },
  { m: "door>a:One cart with both things", c: "A takes the change first." },
  { m: "a!:Counts it: A:4 C:2", c: "It raises its own counter. This version knows about both earlier ones.", see: { a: "spoon + lamp (A:4 C:2)" } },
  { m: ["door>b:Both things, A:4 C:2", "door>c:Both things, A:4 C:2"], c: "B and C get it, and throw the older versions away.", see: { b: "spoon + lamp (A:4 C:2)", c: "spoon + lamp (A:4 C:2)" } }
];
const WRITE = [
  { m: "door>b:Add a tray to cart:nora, A:5 C:2", c: "A change arrives at machine B." },
  { m: "b>log:Add it to the end of the log", c: "B writes it at the end of a file on its disk." },
  { m: "log!:And into the sorted table in memory", c: "It also puts it into a table in memory, sorted by key." },
  { m: "b>door:Got it", c: "Now B can confirm." },
  { m: "log>files:Table is full: write one sorted file", c: "When the table is full, it's written out as one file." },
  { m: "files!:Later, merge 4 small files into 1", c: "In the background, small files are merged into larger ones." }
];
const TOMB = [
  { m: "shop>door:Delete Nora's cart", c: "Nora deletes her cart." },
  { m: ["door>a:Mark it as deleted, A:6 C:2", "door>b:Mark it as deleted, A:6 C:2"], c: "A and B don't remove it. They save a new version that says \"deleted\".", see: { a: "deleted (A:6 C:2)", b: "deleted (A:6 C:2)" } },
  { m: "c!:Was away, still has the old cart", c: "C was restarting and missed it. Its cart still has the kettle in it." },
  { m: "shop>door:What's in Nora's cart?", c: "The shop reads the cart." },
  { m: ["b>door:Deleted, A:6 C:2", "c>door:The old cart with the kettle, A:5 C:2"], c: "B says deleted, C still shows the cart. B's counters are higher, so it's the newer one." },
  { m: "door>shop:There's no cart", c: "The shop gets the right answer." }
];
const MERKLE = [
  { m: ["cmp>b:Checksum of this piece of the ring?", "cmp>c:Checksum of this piece of the ring?"], c: "The comparer asks B and C for one number that stands for a whole piece." },
  { m: "cmp!:The two numbers are different", c: "So something in this piece isn't the same." },
  { m: ["cmp>b:And of just this half?", "cmp>c:And of just this half?"], c: "It asks for each half, and follows only the half that differs." },
  { m: "cmp!:Found it: 3 carts are different", c: "Step by step, it narrows this down to three carts." },
  { m: "b>cmp:Here are those 3 carts", c: "Only those three are fetched from B." },
  { m: "cmp>c:Here are the 3 you missed", c: "And handed to C." }
];

CASE({
  id: "kv",
  name: "Key-value store",
  prompt: "Design a distributed key-value store: you give it a key and get back the value. It grows by adding machines, and it stays there when some of them fail.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,
  has: { a: "Machine A's cart", b: "Machine B's cart", c: "Machine C's cart" },

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What's more important: always an answer, or always the newest one?", key: true,
      a: "It's for shopping carts. Nobody must ever hear 'you can't add this now'.",
      why: "This decides everything. During a failure you can't always have both, and you've just heard which one to give up." },
    { q: "How do people look for something?", key: true,
      a: "Only by the exact key, for example the customer's number.",
      why: "A key is the name under which a value is stored. If that's the only way to search, each item can live on a different machine. A question like 'all carts over $100' would need another design." },
    { q: "How much data, and how large is an item?", key: true,
      a: "500 million carts, about 10 KB each.",
      why: "That's too much for one machine. So the first problem is to decide which machine holds what." },
    { q: "How often does a machine fail?", key: true,
      a: "With 60 machines, something is broken every few weeks. A whole building, once a year.",
      why: "So a failure is a normal day. The system can't wait for a person to fix it." },
    { q: "May two people change the same item at once?", key: true,
      a: "Yes. The same customer, on the phone and on the laptop.",
      why: "Then two different versions of one cart can exist, and somebody has to put them together." },
    { q: "How fast does it have to be?", key: false,
      a: "A few milliseconds. Also for the slowest one in a hundred.",
      why: "It means you can't wait for the slowest machine every time." },
    { q: "Do we need changes to several keys that belong together?", key: false,
      a: "No.",
      why: "Good to hear. That's the most expensive wish you can have in a store like this." },
    { q: "Does it run in one country?", key: false,
      a: "Yes, in three buildings of one region.",
      why: "So a message between machines takes about a millisecond, not a hundred." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "What decides the number of machines: space or speed?",
    intro: "Each item is stored three times, and each request asks all three of its copies. Move the sliders, and see what decides the number of machines.",
    inputs: [
      { k: "items", label: "Number of items", min: 10000000, max: 10000000000, step: 10000000, val: 500000000, f: v => ABOUT(v) },
      { k: "kb", label: "Size of one item, in KB", min: 1, max: 100, step: 1, val: 10, f: v => String(v) },
      { k: "asks", label: "Requests per second, at the peak", min: 1000, max: 5000000, step: 1000, val: 400000, f: v => ABOUT(v) }
    ],
    out: [
      { f: v => tb(TB(v)), t: "of data, counting all three copies" },
      { f: v => ABOUT(OPS(v)), t: "reads and writes on the machines per second" },
      { f: v => N(MACH(v)) + " machines", t: "with 1 TB of data and 20,000 requests a second each" }
    ],
    say: v => `${ABOUT(v.items)} items of ${v.kb} KB each are ${tb(TB(v) / 3)}, and ${tb(TB(v))} with three copies. For the space alone, I'd need ${N(Math.max(1, Math.ceil(TB(v))))} ${Math.ceil(TB(v)) <= 1 ? "machine" : "machines"}. But each of the ${ABOUT(v.asks)} requests a second asks three copies, so that's ${ABOUT(OPS(v))} a second, and that needs ${N(Math.max(1, Math.ceil(OPS(v) / 20000)))}. So ${OPS(v) / 20000 > TB(v) ? "the speed decides, and not the space" : "the space decides, and not the speed"}: ${N(MACH(v))} machines${MACH(v) === 3 ? ", because three copies need three" : ""}. I only plan 20,000 requests a second for each machine, although it could do 30,000. So when one fails, the others aren't pushed to their limit.`,
    more: v => [
      `A machine has a disk of 2 TB, but I only fill half of it. Merging the files needs the other half for a while.`,
      `If one of ${N(MACH(v))} machines fails, its work goes to the others. With ${N(MACH(v))}, each of them gets about ${(100 / (MACH(v) - 1)).toFixed(MACH(v) > 20 ? 1 : 0)}% more, if it's spread evenly.`,
      `Making a new copy of one machine's ${tb(TB(v) / MACH(v))} takes ${TB(v) / MACH(v) * 1e6 / 200 / 60 < 1.5 ? "about a minute" : "about " + ABOUT(Math.round(TB(v) / MACH(v) * 1e6 / 200 / 60)) + " minutes"} at 200 MB a second. If many machines help, it's faster.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "shop", k: "caller", c: 0, r: 1, t: ["The shop"], s: "reads and writes", from: 0 },
    { id: "one", k: "store", c: 2.8, r: 1, t: ["One", "database"], s: "holds everything", from: 0, to: 0 },
    { id: "door", k: "service", c: 1.4, r: 1, t: ["Any", "machine"], s: "takes the request", from: 1 },
    { id: "a", k: "store", c: 2.8, r: 0, t: ["Machine A"], s: "first copy", from: 1 },
    { id: "b", k: "store", c: 2.8, r: 1, t: ["Machine B"], s: "second copy", from: 1 },
    { id: "c", k: "store", c: 2.8, r: 2.15, t: ["Machine C"], s: "third copy", from: 1 },
    { id: "d", k: "store", c: 4.2, r: 0, t: ["Machine D"], s: "next on the ring", from: 3 },
    { id: "log", k: "store", c: 4.2, r: 1, t: ["B's log", "and memory"], s: "newest writes", from: 5 },
    { id: "files", k: "store", c: 5.5, r: 1, t: ["B's sorted", "files"], s: "older writes", from: 5 },
    { id: "cmp", k: "worker", c: 4.2, r: 2.15, t: ["Comparer"], s: "repairs copies", from: 7 }
  ],
  edges: [
    ["shop", "one", { to: 0 }], ["shop", "door"], ["door", "a", { r: "hvh" }], ["door", "b"], ["door", "c", { r: "hvh" }],
    ["door", "d", { r: "over", my: -6 }], ["d", "a"], ["b", "log"], ["log", "files"], ["cmp", "c"], ["cmp", "b", { r: "hvh" }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    shop: { job: "Reads a whole cart, changes it, and writes it back. We follow Nora's cart, stored under the key cart:nora. There's a kettle in it." },
    door: { job: "Every machine can take a request. It works out which machines hold the key, asks those three, and waits for two answers.",
      gone: "The shop asks another machine. All of them can do this job.", hurts: ["shop"] },
    a: { job: "One of the three machines that hold Nora's cart. It has many other keys too, and their copies are spread elsewhere.",
      gone: "B and C still answer. That's two of three, so nobody notices.", hurts: ["door"] },
    b: { job: "Also holds Nora's cart. With this one we look inside, to see what a machine does with a write.",
      gone: "A and C still answer. If one of those fails too, D steps in, and for a moment a read may return an older cart.", hurts: ["door"] },
    c: { job: "The third copy. A, B and C stand in three different buildings.",
      gone: "A and B still answer.", hurts: ["door"] },
    d: { job: "The next machine on the ring. If A doesn't answer, D takes the write with a note saying it's for A, and hands it over when A is back.",
      gone: "Then the machine after D takes the note. If D's disk is lost, the note is lost too, and the comparer finds the difference later.", hurts: ["a"] },
    log: { job: "Every write is added to the end of a file on the disk, and put into a sorted table in memory. Then it's done.",
      gone: "Without the log, the last writes would be lost after a power cut. B could no longer say 'got it'.", hurts: ["b"] },
    files: { job: "When the table in memory is full, it's written to the disk as one sorted file. Later, files are merged.",
      gone: "B has lost its data. It gets everything again from A and C, and from the other machines that share keys with it.", hurts: ["b"] },
    cmp: { job: "Compares two copies with each other without sending all the data, and repairs what differs. It gets through everything once a week.",
      gone: "Small differences stay until somebody reads that key. And the marks for deleted carts can't be removed safely, so they pile up.", hurts: ["b", "c"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One database for everybody", step: 0, on: ["shop", "one"],
      say: "Nora adds a teapot to her cart in an online shop. In this first version, all 500 million carts are in one database, on one machine. It's Friday evening, the busiest time.",
      go: [{ m: "shop>one:Add a teapot to Nora's cart", c: "The shop sends the change to the database." },
        { m: "one!:400,000 requests a second arrive", c: "At the same time, everybody else is shopping too." },
        { m: "one!x:The database can't be reached", c: "The machine can't cope, and stops answering." },
        { m: "shop!x:Sorry, you can't add this now", c: "Nobody in the whole shop can put anything into a cart." }],
      why: "One machine has to hold everything and answer everything. When it fails, all carts fail together.",
      tell: "A single database is both a capacity limit and a single point of failure.",
      m: ["Carts that work", "0"] },
    { t: "Everybody can work out who has what", step: 1, on: ["door", "a", "b", "c"], off: ["one"],
      say: "Now there are 60 machines, and each holds a part of the carts. Picture a circle, called a <b>ring</b>. A calculation turns every key into a place on it, and each stretch of the ring belongs to one machine.",
      go: RING,
      why: "Any machine can work out where a cart is, so there's no central list to ask. If one machine fails, only its share of the carts is affected.",
      tell: "I partition the keys with consistent hashing on a ring.",
      m: ["Carts that one failure hits", "1 in 60"] },
    { t: "Three copies, two answers", step: 2, on: [],
      say: "One copy on one machine is lost when that machine dies. So each cart is stored on <b>three</b> machines, in three buildings. A write goes to all three, but we only wait for two answers. Reading works the same way.",
      go: TWO,
      why: "Two machines have the write, and a read asks until two answer. With only three machines, at least one is in both groups, so the read sees the last write.",
      tell: "I use replication factor 3 with quorum reads and writes of 2, so the two sets always overlap.",
      m: ["Machines that may fail", "1, without anybody noticing"] },
    { t: "A is down, and Nora still shops", step: 3, on: ["d"],
      say: "Machine A has lost its power. B and C can still take Nora's cups, which gives two answers. A third copy goes to the next machine on the ring, with a note that it belongs to A. This is called <b>hinted handoff</b>.",
      go: HINT,
      why: "Nobody had to decide anything or wake up, and when A returns, it catches up by itself.",
      tell: "If a replica is down, another node accepts the write with a hint, and hands it back later.",
      m: ["Writes that were refused", "0"] },
    { t: "Phone and laptop at the same time", step: 4, on: [],
      at: { a: "kettle, teapot, cups (A:2 C:1)", b: "kettle, teapot, cups (A:2 C:1)", c: "kettle, teapot, cups (A:2 C:1)" },
      say: "On a train, Nora adds a spoon on her phone and a lamp on her laptop. The network is bad, and each change reaches only two machines. Every version carries small counters, a <b>vector clock</b>: how many changes from each machine it has seen. One machine takes each change first, and raises its own number. Her cart already holds a kettle, a teapot and cups.",
      go: VERSIONS,
      why: "The counters show that neither change knew about the other. So nothing is thrown away: the shop gets both and combines them.",
      tell: "I detect concurrent writes with version vectors, and let the application merge the versions.",
      m: ["Things that got lost", "0"] },
    { t: "Inside machine B", step: 5, on: ["log", "files"],
      say: "What does B do with a write? It never looks for the old cart to change it in place. It adds the new one to the end of a file, the <b>log</b>, and puts it into a sorted table in memory.",
      go: WRITE,
      why: "Writing one thing after the other is what a disk does fastest. All the sorting and tidying happens later, in the background.",
      tell: "The storage engine is a log-structured merge tree: write-ahead log, memtable, sorted files and compaction.",
      m: ["Jumps on the disk for this write", "0"] },
    { t: "Deleted, but not gone", step: 6, on: [],
      at: { a: "whole cart (A:5 C:2)", b: "whole cart (A:5 C:2)", c: "whole cart (A:5 C:2)" },
      say: "Nora deletes her cart. If A and B simply removed it, C, which missed this, would still have the kettle, and it would look like something new. So they save a note that says \"deleted\". Such a mark is called a <b>tombstone</b>.",
      go: TOMB,
      why: "The mark is a newer version than the kettle, so it wins. It stays for ten days, long enough to reach every copy.",
      tell: "A delete is a write of a tombstone, which is kept until all replicas must have seen it.",
      m: ["The mark stays for", "10 days"] },
    { t: "Find what's different", on: ["cmp"],
      say: "C has missed three carts, and nobody has read them since. A <b>comparer</b> looks for such differences. It doesn't send all the data. It compares <b>checksums</b>: short numbers that change when anything in the data changes.",
      go: MERKLE,
      why: "If two numbers match, that whole part is the same and can be skipped. So in the end, only three carts travel.",
      tell: "Replicas run anti-entropy with Merkle trees, and transfer only the ranges that differ.",
      m: ["Sent to find 3 of 83,000 carts", "a few KB"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "place", short: "Which machine has a key",
      ask: "There are 60 machines now, and next month there will be 61. How does the shop find out where cart:nora is?",
      opts: [
        { t: "Turn the key into a number, divide by 60, and take the rest", red: ["one"],
          go: ["shop!:cart:nora becomes 4,811", "shop!:4,811 divided by 60 leaves 11", "shop!:Now there are 61 machines", "shop!x:4,811 divided by 61 leaves 53"],
          fx: "It's one line of code, nobody has to be asked, and keys are spread evenly. The rest is the machine's number. If the number of machines never changes, it's the best way. But with 61 machines, nearly every key gets a different rest. 60 of 61 items would have to move, in one night, while the shop is running." },
        { t: "A table that says for each key where it is", red: ["one", "shop"],
          go: ["shop>one:Where is cart:nora?", "one>shop:On machine 11", "one!:The table has 500 million rows", "one!x:It's down: nobody finds anything"],
          fx: "You're completely free: a large cart can go to a large machine. With a thousand large pieces, I'd do it. But with 500 million keys, the table is a large database of its own, it's asked before every request, and if it's down, nothing works. That's the problem we started with." },
        { t: "A ring: each machine owns many small pieces of it", best: true,
          go: RING,
          fx: "The ring has 6,000 pieces, about 100 for each machine. The list of who owns which piece is so small that every machine knows it. Machine 61 takes about 98 pieces, a few from each of the others. So only one in 61 items moves, and 60 machines share the work. This is <b>consistent hashing</b>." }
      ],
      beats: [
        "The real question isn't how to spread keys. It's how many have to move when a machine joins or leaves.",
        "So I'd use a ring with 6,000 pieces, about 100 for each machine. A new machine takes a few pieces from each of the others. That's consistent hashing.",
        "The price is that all machines need the same list of pieces. It changes rarely, but for a few seconds two machines can have different lists. Then the wrong one says: not mine, ask that one.",
        "If the number of machines were fixed, I'd simply divide and take the rest."
      ],
      real: { t: "Amazon's paper about Dynamo describes such a ring. Each machine takes many places on it, so that the work of a failed one is spread over all the others.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "copies", short: "How many must answer", touch: ["a", "b", "c"],
      ask: "Each cart is on three machines. When does a write count as done, and whom do you ask when you read?",
      opts: [
        { t: "One copy is the leader. All writes go there, the others follow", red: ["b", "door"],
          go: ["door>b:B is the leader: add the teapot", "b>door:Got it", "b!x:B loses power", "door!:Who is the leader now?", "shop!x:Nora has to wait 10 seconds"],
          fx: "Then there's one order for everything, and a read always gives the newest value. Many databases work this way, and for bank accounts I'd choose it. But when the leader fails, a new one has to be elected. For about ten seconds, nobody can change these carts, and we've heard that this mustn't happen." },
        { t: "Wait for all three when writing, then any one is right to read", red: ["door", "c"],
          go: [["door>a:Add the teapot", "door>b:Add the teapot", "door>c:Add the teapot"], ["a>door:Got it", "b>door:Got it"], "c!x:No answer", "door>shop:You can't add this now"],
          fx: "Reading is as fast as it can be, and always right, which is good if something is written once and read a million times. But now all three have to be there for every write, and with three machines, one fails three times as often. The copies make writing worse, just where it hurts most. A stand-in could take the missing copy, but then a single answer is no longer sure to be right." },
        { t: "Ask all three. Two answers are enough, to write and to read", best: true,
          go: TWO,
          fx: "The three are the next machines on the ring that stand in different buildings. Two have the write and two are read, so at least one is in both groups. A read therefore sees the last finished write. No machine is special, and any one may fail or be slow. When a read finds an older copy, it's brought up to date on the way. This is a <b>quorum</b>." }
      ],
      beats: [
        "I want to survive one failure without electing anybody. So no copy may be more important than the others.",
        "Each request goes to all three, and two answers are enough. Two and two overlap in at least one, so a read sees the last finished write.",
        "The price is that each request causes three times the work. And if two people write at once, there's no order between them, so I'll need versions.",
        "If the newest value matters more than getting an answer, as with money, I'd have a leader and wait."
      ],
      real: { t: "For Dynamo, Amazon names just these numbers as the usual setting: three copies, two answers for reading, and two for writing.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "down", short: "When a copy is missing",
      ask: "A is down, and B is just restarting. Only C can take Nora's two cups, and two answers are needed. What do you tell her?",
      opts: [
        { t: "It doesn't work right now, please try again", red: ["door", "shop"],
          go: ["door>a:Add 2 cups", "a!x:No answer", "b!x:Just restarting", "door>shop:You can't add this now", "shop!x:Nora buys somewhere else"],
          fx: "That's honest, and for a bank transfer it's right: better no answer than a wrong one. But a cart isn't a bank account. If two machines out of 60 are missing, that hits only a small part of all customers, but those are still thousands of people who can't buy anything." },
        { t: "Just this once, one answer is enough", red: ["c", "door"],
          go: ["door>c:Add 2 cups", "c>door:Got it", "door>shop:Got it", "c!x:C's disk breaks", "shop!x:The cups are gone"],
          fx: "She can go on, and usually it turns out well. But now her cups exist once, on one disk. And the promise that a read sees the last write no longer holds: if A and B come back and answer first, the cups are missing. Nobody has noted that something still has to be done." },
        { t: "The next machine on the ring takes it, with a note for whom", best: true,
          go: ["door>a:Add 2 cups", "a!x:No answer", ["door>c:Add 2 cups", "door>d:2 cups, with a note: for A"], ["c>door:Got it", "d>door:Got it"], "door>shop:Got it", "a!:Back after 20 minutes", "d>a:These 2 cups were meant for you"],
          fx: "D's answer counts as one of the two, so there are two copies before Nora hears 'got it'. For B, the machine after D takes a note. D tries every few seconds to hand its note over, and only deletes it once A has it. If A is away for an hour, others take over its pieces, and its notes go to them. Reading works the same way: if only one of the three answers, D is asked too." }
      ],
      beats: [
        "Nora has to be able to add something even when two of her three machines are missing. But one copy is too few.",
        "So the next machine on the ring takes the write, with a note saying whom it's for. When that machine is back, it gets it. That's hinted handoff.",
        "The price is that when A and B are back, they may answer a read before the notes arrive. Then she sees an older cart for a moment.",
        "If an older value could do harm, such as 'this card is blocked', I'd refuse the write instead."
      ],
      real: { t: "Amazon calls this hinted handoff. In the Dynamo paper, it says that customers must be able to change their cart even while machines and networks fail.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "both", short: "Two versions", touch: ["door", "shop"],
      ask: "Nora's phone added a spoon, and her laptop a lamp. The network was bad: the spoon reached only A and B, and the lamp only B and C. Which cart is right?",
      opts: [
        { t: "The one with the later time", red: ["a", "c"],
          go: ["a>door:With the spoon, saved at 14:02:07", "c>door:With the lamp, saved at 14:02:09", "door>shop:The one with the lamp", "shop!x:Where is my spoon?"],
          fx: "It's easy and always gives exactly one answer. For a profile picture or a setting, I'd do it. But here a spoon disappears without a sound. A key of its own for each thing would save the spoon, but the clocks stay a problem, because those of two machines are never quite the same. If A's clock is a minute ahead, its writes win for a whole minute, even when they're older. This rule is called <b>last write wins</b>." },
        { t: "Lock the cart before anybody changes it", red: ["door", "shop"],
          go: [["door>a:Lock cart:nora", "door>b:Lock cart:nora", "door>c:Lock cart:nora"], "a>door:Locked", ["b!x:Can't be reached", "c!x:Can't be reached"], "shop!x:You can't add this now"],
          fx: "Then there are never two versions, and for the last seat on a plane, I'd do it. But a lock needs most of the machines, for every change. If they can't reach each other, nobody gets it, and Nora can't add anything. And if whoever holds the lock dies, others have to wait until it runs out." },
        { t: "Each version says which changes it knows. If neither knows the other, keep both", best: true,
          go: VERSIONS.slice(3),
          fx: "One of the three takes each change first. It gives it the next number of its own counter, saves it, and only then sends it on. A took the kettle and the teapot, and C took the cups while A was down: A:2 C:1. With each change, the shop sends back the counters it has read. So the spoon is A:3 C:1 and the lamp A:2 C:2. Neither contains the other, so B keeps both. The shop combines them, and A counts once more: A:4 C:2. That contains both, so the older ones are thrown away." }
      ],
      beats: [
        "A clock can say what's later, but not whether somebody knew about the other change. That's what matters here.",
        "So each version carries small counters, a version vector. If one contains the other, it wins. If not, the shop gets both and combines them.",
        "The price is that each application has to know how to combine two versions. For carts, you take both. But then something she had removed can come back.",
        "For values where the last one is simply right, I'd compare times, and save everybody the trouble."
      ],
      real: { t: "Amazon measured this in its shop for a day. 99.94% of the requests saw exactly one version. When carts are put together, nothing that was added is lost, but something deleted can come back.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },

    { id: "disk", short: "How a machine writes",
      ask: "Machine B gets thousands of small writes a second, for keys all over its disk. How does it store them?",
      opts: [
        { t: "Find the place of each key, and change it there", red: ["b"],
          go: ["door>b:Add a tray to cart:nora", "b!:Where on the disk is cart:nora?", "b!:Reads that page and changes it", "b!:Writes the page back", "b!x:4 trips to the disk for 10 KB"],
          fx: "Most databases for bookkeeping work like this, with a tree (a B-tree) that leads to each key. Reading is quick then, because each key has only one place, so if there's much more reading than writing, I'd take it. But each write has to find its page, read it and write it back, at a random spot. A fast disk can bear 5,000 of those a second, but then it has less time for reading and for copying to new machines." },
        { t: "Keep everything in memory, and save a copy once a minute", red: ["b", "door"],
          go: ["door>b:Add a tray to cart:nora", "b>door:Got it", "b!x:The power goes out", "b!x:The last minute of writes is gone"],
          fx: "Nothing's faster, and as a cache in front of something else, that's right. But after a power cut, B has lost a minute of writes, and it had said 'got it'. If B was one of the two answers and C had missed the write, only A still has it. A log on the disk would solve that. What remains is the price: memory for 250 GB in each of 60 machines." },
        { t: "Only ever add at the end. Sort in memory, and merge files later", best: true,
          go: WRITE,
          fx: "A write is one line at the end of the log and one entry in memory. B says 'got it' once the log is really on the disk, so after a power cut it can build the table again. A read looks into memory first, then into the newest files. A small filter for each file (a <b>Bloom filter</b>) can say 'surely not in here'. Versions are compared later, when somebody reads or files are merged. Only the machine that counts a change has to look up its last number first." }
      ],
      beats: [
        "A disk is quick when it writes one thing after the other, and slow when it has to jump. So I'd never change anything in place.",
        "Each write goes to the end of a log and into a sorted table in memory. Full tables become files, and files are merged in the background. That's an LSM tree.",
        "The price is that merging writes everything several times, and needs time and space just when there's a lot to do. And a read may have to look into several files.",
        "If there's hardly any writing, I'd take a tree that changes values in place."
      ] },

    { id: "gone", short: "How to delete", touch: ["a", "b", "c"],
      ask: "Nora deletes her cart. A and B do it, but C is just restarting. Ten minutes later, C is back. What happens to the kettle?",
      opts: [
        { t: "Just remove it. C will hear about it", red: ["c", "door"],
          go: [["door>a:Remove cart:nora", "door>b:Remove cart:nora"], "c!:Back, still has the kettle", ["a>door:I've never heard of it", "c>door:There's a kettle in it"], "door>a:You're missing this, here", "a!x:The deleted kettle is back"],
          fx: "It frees the space at once, and with a single copy, that's all you need. But A has nothing, and C has something. From outside, that looks just like a write that A has missed. So C 'repairs' A, and the deleted cart is back. In a store of logins, that would be a blocked user returning." },
        { t: "Only delete when all three are there", red: ["door", "c"],
          go: ["door>a:Are you ready to delete?", "a>door:Yes", "door>c:Are you ready to delete?", "c!x:No answer", "shop!x:You can't delete this now"],
          fx: "Then none of them can be left behind. For rare and important deletions, such as a whole account, I'd wait for that. But now and then one of three machines is missing, and carts are deleted all the time. The answer would often be 'not now', and somebody has to remember to try again." },
        { t: "Save 'deleted' like any other value, and clear it up after ten days", best: true,
          go: TOMB.slice(1),
          fx: "'Deleted' is a version with counters, and it contains the kettle. So it wins, and C gets it too. After ten days the mark itself is removed, but only together with all older versions in that machine's files, and only if the comparer has been through all three copies. That takes a week. So a machine that was away for more than three days isn't allowed back with its old data. It starts empty." }
      ],
      beats: [
        "Among several copies, 'I have nothing' can mean two things: deleted, or never heard of it. They have to look different.",
        "So a delete is a write: a mark that says 'deleted', called a tombstone. It beats older values, and is spread like them.",
        "The price is that the marks take up space, and a read has to skip over them. If somebody deletes a lot, it gets slow. And a machine that was away for more than three days has to start from zero.",
        "If items expire by themselves, such as logins after an hour, I'd give them an end time and need no marks."
      ],
      real: { t: "Cassandra calls these marks tombstones, and keeps them for ten days if you don't change it. Its manual warns that deleted data can come back if a machine is away for longer.", u: "https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/tombstones.html" } },

    { id: "repair", short: "Find the differences",
      ask: "C has missed three carts while it was restarting, and D's notes were lost with its disk. Nobody has read those carts since. How do you notice?",
      opts: [
        { t: "When somebody reads them", red: ["c", "door"],
          go: ["shop>door:What's in Omar's cart?", ["b>door:There's a pan in it", "c>door:There's no pan in it"], "door>c:Here's the newer version", "c!:3 other carts are never read", "b!x:B fails: who has them now?"],
          fx: "This costs nearly nothing, and what's used a lot is always in order, so we do it anyway. But most carts aren't read for weeks. In the meantime, only two copies have the right version, and if one of those is lost, there's just one. And after ten days, the marks for deleted carts are gone." },
        { t: "Every night, C fetches everything from B and compares", red: ["b", "c"],
          go: ["c!:It's midnight", "door>b:Send me everything, please", "b!:250 GB to send", "b!x:B is busy half the night", "door!:Slow for everybody"],
          fx: "It surely finds everything, and with a few GB I'd do it just like that. But a machine holds 250 GB. At full speed, its disk would do nothing else for 20 minutes, and at a tenth of that speed it takes three and a half hours. All 60 together would send 15 TB through the network every night, to find a few carts. The cost grows with the data, not with the number of mistakes." },
        { t: "Compare checksums, from large pieces down to small ones", best: true,
          go: MERKLE,
          fx: "Each machine keeps a tree of checksums for each piece of the ring, with about 83,000 carts: one for all of them, one for each half, and so on. If the top numbers match, everything is the same, and it's done. If not, you follow only the branches that differ. This runs slowly in the background, and gets through all pieces within a week. It's called a <b>Merkle tree</b>." }
      ],
      beats: [
        "Copies drift apart without a sound. What nobody reads, nobody repairs. So something has to look actively.",
        "Two machines compare one checksum for a whole piece of the ring, then for the halves, and so on. Only what's different is sent. The tree of checksums is called a Merkle tree.",
        "The price is that building the trees means reading all data once. So it runs slowly, one piece after the other, and it must be through before the ten days are over.",
        "If I had a leader with a numbered list of changes, a copy would simply ask for everything after number 880."
      ],
      real: { t: "Dynamo uses such trees of checksums, too. They're called Merkle trees. Copies compare the top first, and only follow the branches that differ.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "split", t: "The cable between two buildings is cut", red: ["a", "b", "c"],
      go: [{ m: "c!x:Cut off from A and B", c: "C's building loses its connection to the other two." },
        { m: ["door>a:Nora adds a tray", "door>b:Nora adds a tray"], c: "On the large side, A and B take a change." },
        { m: "door>c:On C's side, Nora adds a mug", c: "On the small side, only C gets a change." },
        { m: "c!:Needs a second answer on its side", c: "It can't reach A or B." },
        { m: "door>d:The mug, with a note for A and B", c: "So another machine in the same building takes the second copy." }],
      ask: "One of three buildings is cut off from the other two. Some of the shop's servers are in there, and reach only the machines beside them. Do both sides carry on? And what does Nora see?",
      a: ["<b>Both sides carry on,</b> because that's what we've promised. On the large side, A and B are two of three. On the small side there's only C, so another machine in the same building takes the second copy, with a note. And when a whole building is silent, nobody takes over its pieces after an hour, or both sides would do it.",
        "<b>For a while there are two carts:</b> one with a tray, and one with a mug. If Nora's phone reaches one side and her laptop the other, she sees two different carts. When the cable is repaired, the notes are handed over. The counters show that neither knew of the other, and the shop combines them: tray and mug.",
        "<b>For other data, that would be wrong.</b> Two people must not both get the last seat. Such keys are set to 'refuse': then only the side with two of the three may write, and those three vote on the order of the changes. What matters is that somebody decides this for each kind of data before the cable breaks."],
      line: "When the network splits, you choose: an answer, or the newest one." },
    { id: "zombie", t: "Machine C was away for three weeks", red: ["c"],
      go: [{ m: "c!:Back after 21 days", c: "C is switched on again." },
        { m: "c!:Still has Nora's cart with the kettle", c: "It has all its old data." },
        { m: "a!:Removed its 'deleted' mark on day 10", c: "A and B no longer even remember that the cart was deleted." },
        { m: "c>door:Here's a kettle for everybody", c: "To a comparer, the old cart would look like news." },
        { m: "door>c:You're too old, start empty", c: "So C must not be allowed to share it." }],
      ask: "C stood in a repair shop for three weeks. Now a technician plugs it in again, with all its old data. In the meantime Nora has deleted her cart, and the mark for that was cleared up after ten days. What happens?",
      a: ["<b>Without protection,</b> C has the kettle, and A and B have nothing. To the comparer, that looks like three weeks of news. Within days it would bring back, on all machines, every cart that was deleted in the meantime.",
        "<b>The fix:</b> each machine notes every minute when it was last connected. If that's more than three days ago when it starts, it throws its data away and joins as an empty machine. It gets a new name, because its counters start again too. Filling it takes about 20 minutes. Why three days? A mark stays for ten, and the comparer needs up to seven to get through after C is back.",
        "<b>Don't wait that long to react.</b> If a machine is away for an hour, others take over its pieces, so there are three copies again. And the ten days only help if the comparer really gets through in a week. If it's behind, marks aren't removed. I'd watch that number, with an alarm."],
      line: "Whoever was away for too long starts from zero." },
    { id: "hot", t: "One key gets a third of all requests", red: ["a", "b", "c"],
      go: [{ m: "shop>door:Read item:console, please", c: "Everybody asks about one product." },
        { m: "shop!:130,000 times a second", c: "That's a third of all requests." },
        { m: ["door>a:Read item:console", "door>b:Read item:console", "door>c:Read item:console"], c: "All of them go to the same three machines." },
        { m: "a!x:It was planned for 20,000 a second", c: "A can't keep up." },
        { m: "b!:Its other keys get slow too", c: "And so does everything else on these machines." }],
      ask: "The shop also keeps the stock of a new game console here, under one key. On the first day, 130,000 requests a second go to it. That's three machines out of 60, each planned for 20,000. More machines don't help. Why not, and what does?",
      a: ["<b>Why not:</b> all requests for one key go to the same three machines. Machine 61 would take over other keys, but not a part of this one. And everything else on A, B and C gets slow, although it has nothing to do with it. This is called a <b>hot key</b>.",
        "<b>Most of it is reading.</b> So the machine that takes the request keeps the answer for one second, and only one request at a time fetches a new one. With 60 machines, that's at most 60 questions a second to the three, not 130,000. The number is then up to a second old, and for 'still available' that's fine.",
        "<b>If many buy at once,</b> I'd split the key into console:1 to console:20, each with a twentieth of the stock. Each buyer takes one at random, and if it's empty, another. For each sale the three machines vote on the order, or two people get the last one. To spot a hot key in time, each machine counts its ten most popular keys. Without that, you only see that A is slow."],
      line: "More machines help with many keys, but not with one." },
    { id: "merge", t: "A machine writes faster than it can tidy up", red: ["log", "files"],
      go: [{ m: "b>log:10,000 writes a second", c: "Twice as many writes as usual arrive." },
        { m: "log>files:A new file every minute", c: "Full tables turn into files all the time." },
        { m: "files!:4 files, then 40, then 200", c: "Merging can't keep up, so files pile up." },
        { m: "b!:Each read looks into all of them", c: "Reads get slower." },
        { m: "files!x:The disk is 85% full", c: "And the disk is filling up." }],
      ask: "Usually 5,000 of the 20,000 requests a second on machine B are writes. During a sale it's 10,000, with 10 KB each. After four hours, reading gets slower and slower on some machines, and their disks fill up. Nobody has changed anything. What's going on?",
      a: ["<b>The merging can't keep up.</b> 100 MB a second come in, which is 1.4 TB in four hours, on a disk with 2 TB. Merging has to read and write each file several times, and shares the disk with everything else. So more and more small files are left, and a read has to look into more of them. Old versions and deleted things also stay until they're merged. This merging is called <b>compaction</b>.",
        "<b>Right now,</b> B takes only as many writes as it can tidy up. If A and C still keep up, nobody notices, and B gets the rest later from the notes and the comparer. If all three are behind, the shop waits a little longer for each write. That's annoying, but better than a full disk. If it goes on, new machines take over pieces, but copying needs the disk as well, so I'd do that early.",
        "<b>Before the next sale,</b> I'd look at two numbers: how many files a read touches, and how much is waiting to be merged. The disk should never be more than half full, because merging the largest files needs their size once more. And what a machine can really take is the speed it holds for hours, not in the first minute."],
      line: "Measure what it can do for hours, not for a minute." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "strict", q: "Two and two of three overlap. So is reading always right now?",
      weak: "Yes, because at least one has the newest value.",
      strong: "Usually, but not always. If a write reached only one machine and then failed, one read may see it and the next one may not. And with a note on D, the two that wrote may not be the two that are read. So I'd call it 'nearly always the newest', not a guarantee. If somebody needs a real one, such as 'only if nobody has this name yet', two of three aren't enough. The three machines have to agree on an order, with a vote for each such change. I'd offer that as a separate command, for the few keys that need it." },
    { id: "gossip", q: "How do the 60 machines know who's there and who's dead?",
      weak: "A central server checks all of them.",
      strong: "Once a second, each machine talks to another one picked at random, and the two compare what they know: who's there, who has which piece, who hasn't been heard from. After a few seconds all 60 know the news. This is called a <b>gossip protocol</b>. But 'I can't reach A' doesn't mean A is dead. It only means I send my writes to D for now. Giving A's pieces to others for good is a different decision. It moves a lot of data, so it takes an hour of silence. If a whole building is silent, it's probably the cable, and then a person decides. Only one such change runs at a time.",
      real: { t: "In the Dynamo paper, each machine contacts a random other one every second, and they compare what they know about who belongs to the ring.", u: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf" } },
    { id: "range", q: "Now they also want 'all orders of this customer, newest first'. Can you do that?",
      weak: "We ask all machines and sort the answers.",
      strong: "Asking all 60 for each customer would work, but it'd be slow. Better: give the key two parts. The first is the customer, and only that decides which machine it is (the <b>partition key</b>). The second is the order's time, and things are sorted by it within the machine (the <b>sort key</b>). The files are sorted anyway, so 'Nora's last ten orders' is one read in a row. What still doesn't work is 'all orders from yesterday', because they're spread over all customers. For that, I'd keep a second table with the day in front, filled from a stream of changes. So you decide about the questions first, and then about the keys." },
    { id: "add", q: "It's Friday evening, and you're running out of room. Do you add ten machines now?",
      weak: "Yes, it does that by itself.",
      strong: "Only if I have to. New machines first make more work: the others have to read their pieces and send them, while they're already busy. So each one sends slowly, for example with a tenth of its disk's speed. A new machine takes writes for its pieces from the start, but answers reads only when it has everything. Until then the old one stays responsible. I'd add them one after the other, not ten at once. The right moment is much earlier: at 70% of what they can do. For a sale I know the date, so I'd do it on Tuesday, not on Friday evening." },
    { id: "postgres", q: "Why not simply Postgres? It can do much more.",
      weak: "Because it doesn't scale.",
      strong: "It goes further than most people think. One good machine manages tens of thousands of requests a second, and a few TB. I'd stay there as long as I can, because it answers questions of all kinds. I'd leave it for two reasons. The first is writing: with 400,000 requests a second, I'd have to split the data over many machines myself. The second is the first answer in this interview: a write must never be refused. With Postgres, one machine takes the writes, and if it fails, there's a gap. Carts split over 20 Postgres machines would be a good design too, with short gaps when one fails." },
    { id: "regions", q: "Now it should also run in Europe and Asia. What changes?",
      weak: "We put one copy on each continent.",
      strong: "Then two answers always mean a trip across an ocean, about 100 milliseconds for each click. So each region gets three copies of its own, and two answers from the same region are enough. Changes are sent to the other regions afterwards, a second behind. If Nora flies to Tokyo, she may see an older cart for a moment. And if she changes it in two regions at once, there are two versions, which we can already handle. The question is what must not be copied. Some data has to stay in Europe by law, so that's part of the key or the table." },
    { id: "test", q: "How do you find out whether it really survives failures?",
      weak: "We have tests with 100% coverage.",
      strong: "Such mistakes only show when several things happen together, so normal tests hardly find them. I'd let one program play against it. It writes and reads thousands of keys and keeps a list of everything that was confirmed. At the same time, another program cuts cables, stops machines, changes clocks and fills disks, at random. In the end it compares: is something missing that was confirmed? Did something deleted come back? Each run starts from one random number, so I can repeat it exactly. In the real system, I'd switch off one machine every week, during the day, when everybody is there." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "A small version with three machines.",
      strong: "I wouldn't build one. A store like this takes years until it no longer loses anything. So I'd rent one, for example DynamoDB, or run Cassandra if it has to be on our own machines. My work is what's around it: how keys are built, and what the shop does with two versions. With Cassandra the later time wins, so I wouldn't store the cart as one value, but each thing in it under its own key. Then a spoon and a lamp don't get in each other's way. Below about 10,000 requests a second, I'd take one Postgres table with key, value and version." }
  ],

  /* ---------- Questions people ask ---------- */
  faq: {
    watch: [
      ["What is a key-value store?", "A very simple database. You save a value under a name, the key, and later get it back by that name. Here the key is cart:nora, and the value is what's in her cart."],
      ["How does a key become a place on the ring?", "A calculation called a hash turns any text into a number. The same text always gives the same number, and different texts are spread evenly over the ring."],
      ["How do I read the counters, such as A:3 C:1?", "It means: this version includes 3 changes first taken by machine A, and 1 first taken by machine C. A version contains another if none of its counters is lower."],
      ["Which three machines hold a key?", "Starting at the key's place, you walk along the ring and take the next three machines that stand in different buildings."]
    ],
    clarify: [
      ["How many questions should I ask in a real interview?", "Usually four to six, in about five minutes. Ask those whose answer would change your drawing, and say why you're asking."],
      ["What if the interviewer says \"you decide\"?", "State an assumption and go on, for example: \"I'll assume that a shopper must always be able to add to the cart. Tell me if not.\""],
      ["Which question matters most here?", "Whether an answer or the newest value matters more. It decides between a leader with strict order and copies that are all equal."]
    ],
    size: [
      ["Do I have to calculate this exactly?", "No. Round generously and say so. What counts is that you check both space and speed, and say which one decides."],
      ["Why are only 20,000 of 30,000 requests planned?", "To leave room. When a machine fails or there's a rush, the others can take more without reaching their limit."]
    ],
    decide: [
      ["Is this the CAP theorem?", "Yes, that's the usual name. When the network is split, a system has to choose between answering everyone and always giving the newest value. Carts choose answering."],
      ["What if I set 3 to write and 1 to read?", "Reads get faster, but a single missing machine stops all writing. The numbers are a dial between fast reads, fast writes and surviving failures."],
      ["Are version vectors and vector clocks the same?", "Close enough for an interview. Both are small counters per machine that show whether one version has seen another."]
    ],
    break: [
      ["Which failure should I mention first?", "One machine going down. Say that two copies still answer, another machine takes notes, and nobody has to act."],
      ["What should I monitor?", "The slowest requests, how many notes are waiting, how far merging is behind, how full the disks are, and the most popular keys."]
    ],
    mock: [
      ["How should I divide 45 minutes?", "Roughly 5 minutes for questions, 5 for numbers, 10 for the simple design, 20 for the hard parts, and 5 for failures and a summary. Here the hard parts are the ring, the quorum and two versions."],
      ["What's a good first sentence?", "For example: \"Since a shopper must always be able to write, I'll favour answering over strict order, and handle conflicting versions.\""]
    ],
    recall: [
      ["Which three ideas should I remember?", "Spread keys on a ring. Keep three copies and wait for two. When two changes don't know of each other, keep both and combine them."],
      ["Why do the cards come back?", "Recalling something after a break makes it stick longer than reading it again. Cards you know wait longer each time."]
    ]
  }
});
}
