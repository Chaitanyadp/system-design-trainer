// Distributed cache. The format is described in CLAUDE.md.
{
// A cache machine has 50 GB for items and manages 100,000 requests a second. The database manages 20,000 reads a second.
const LEFT = v => v.asks * (100 - v.hit) / 100;
const MACH = v => Math.max(2, Math.ceil(v.items * 2 / 1e6 / 50), Math.ceil(v.asks / 100000));
// A fifth more for room, but at least two: 8 become 10. The rest of the case counts with these ten.
const RUN = v => MACH(v) + Math.max(2, Math.ceil(MACH(v) / 5));

// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const ASK = [
  { m: "app>cache:Do you have product 7?", c: "The shop asks the cache first." },
  { m: "cache>app:No, I don't have it", c: "This is called a miss." },
  { m: "app>db:Give me product 7", c: "So the shop asks the database." },
  { m: "db>app:A red kettle, $39", c: "The database answers." },
  { m: "app>cache:Keep this: $39", c: "A copy is left for the next visitor." }
];
const SAVE = [
  { m: "paul>app:The kettle now costs $29", c: "Paul changes the price." },
  { m: "app>db:Save $29", c: "The truth is changed first." },
  { m: "db>app:Saved", c: "Only now is it safe to touch the cache." },
  { m: "app>cache:Delete product 7", c: "The old copy is thrown away, not corrected." },
  { m: "app>cache:Do you have product 7?", c: "The next visitor finds nothing there." },
  { m: "app>db:Give me product 7", c: "So a fresh copy is fetched." },
  { m: "app>cache:Keep this: $29", c: "Now everyone sees the new price." }
];
const LOG = [
  { m: "paul>db:A script: all pans 10% cheaper", c: "An old script writes straight into the database." },
  { m: "db>tail:300 changes, from number 9,120", c: "The log reader follows the list of changes." },
  { m: "tail>cache:Delete those 300 products", c: "It deletes each changed key." },
  { m: "tail!:Done up to change 9,420", c: "Only now does it note how far it got." }
];
const TICKET = [
  { m: "app>cache:Product 7? (server 12)", c: "Server 12 asks the cache." },
  { m: "cache>app:I don't have it. Ticket 55", c: "Only the holder of this number may fill the gap." },
  { m: "app>db:Server 12 reads: $39", c: "It reads the old price, and is slow." },
  { m: "app>db:Meanwhile, save $29", c: "The price changes." },
  { m: "app>cache:Delete product 7", c: "The delete also cancels ticket 55." },
  { m: "app>cache:Keep $39. Here's ticket 55", c: "Server 12 arrives late." },
  { m: "cache!x:Refused: ticket 55 is void", c: "The old price doesn't get in." }
];
const ONE = [
  { m: "cache>app:Server 3, you get the ticket", c: "Only one server may fetch the new value." },
  { m: "cache>app:Others: take the old copy for now", c: "A delete only marks a copy old, for one second." },
  { m: "app>db:Server 3 reads the console", c: "One question instead of 250." },
  { m: "app>cache:Keep this. Here's ticket 56", c: "The new copy is in place." }
];
const TWICE = [
  { m: "app>cache:A robot reads every product once", c: "Two billion products, one after the other." },
  { m: "cache!:Read once: stays in the small part", c: "New copies start on a short probation." },
  { m: "cache!:Read twice: moves to the large part", c: "A second read is a sign of real interest." },
  { m: "cache!:The kettle stays", c: "The robot can't push it out." }
];
const SPARE = [
  { m: "app>cache:Product 7? (machine 4)", c: "The shop asks the usual machine." },
  { m: "cache!x:Machine 4 doesn't answer", c: "After 20 milliseconds, the shop gives up on it." },
  { m: "app>spare:Do you have product 7?", c: "It asks a spare machine instead." },
  { m: "spare>app:No, I don't have it", c: "The spare starts out empty." },
  { m: "app>db:Give me product 7", c: "This first read goes to the database." },
  { m: "app>spare:Keep this", c: "The next visitor is answered by the spare." },
  { m: "tail>spare:Deletes arrive here, too", c: "So the spare never holds old prices." }
];

CASE({
  id: "cache",
  name: "Distributed cache",
  prompt: "Design a distributed cache in front of a database: it answers nearly all reads from memory, it doesn't show old prices for long, and the database survives when part of it fails.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How often is something read, compared to how often it changes?", key: true,
      a: "500,000 reads a second, and about 500 changes.",
      why: "A cache only pays off if the same thing is read many times before it changes. Here it's a thousand to one." },
    { q: "How old may an answer be?", key: true,
      a: "On a product page, a second or two is fine. At checkout, the price has to be right.",
      why: "So the cache may be slightly behind, and checkout doesn't use it at all." },
    { q: "How much can the database manage without a cache?", key: true,
      a: "About 20,000 reads a second.",
      why: "That's 4% of what comes in. So the cache isn't a luxury: if it's gone, the shop is gone." },
    { q: "Are some things much more popular than others?", key: true,
      a: "Yes. A few hundred products get half of all visits.",
      why: "Good for a cache, because little memory catches a lot. Bad for the one machine that has the most popular key." },
    { q: "May the cache lose data?", key: true,
      a: "Yes. Everything in it is also in the database.",
      why: "So nothing needs a second copy, and nobody has to wait for a disk. That makes it fast and simple." },
    { q: "How large is an item?", key: false,
      a: "About 2 KB. There are 2 billion products, from many sellers. Most are hardly ever looked at.",
      why: "That's 4 TB, too much for memory. So the cache only holds the popular ones, perhaps one in ten." },
    { q: "Who changes the products?", key: false,
      a: "The price team, imports at night, and some old scripts that write straight into the database.",
      why: "Keep that in mind. Not everybody who changes something will think of your cache." },
    { q: "Which language is the shop written in?", key: false,
      a: "Python.",
      why: "It doesn't change anything here." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The last two percent decide",
    intro: "Set the second control from 98 to 95, and look at the first number. The database manages 20,000 reads a second.",
    inputs: [
      { k: "asks", label: "Reads a second", min: 10000, max: 5000000, step: 10000, val: 500000, f: v => ABOUT(v) },
      { k: "hit", label: "Answered by the cache", min: 50, max: 99, step: 1, val: 98, f: v => v + "%" },
      { k: "items", label: "Items in the cache", min: 1000000, max: 1000000000, step: 1000000, val: 200000000, f: v => ABOUT(v) }
    ],
    out: [
      { f: v => ABOUT(Math.round(LEFT(v))), t: "reads a second are left for the database" },
      { f: v => { const g = v.items * 2 / 1e6; return g < 1000 ? ABOUT(g) + " GB" : (g / 1000).toFixed(1) + " TB"; }, t: "of memory, with 2 KB for each item" },
      { f: v => N(MACH(v)) + " machines", t: "at least, with 50 GB and 100,000 reads a second each" }
    ],
    say: v => { const l = LEFT(v);
      return `Of ${ABOUT(v.asks)} reads a second, the cache answers ${v.hit}%. So ${ABOUT(Math.round(l))} are left for the database, and it manages 20,000. ${l > 20000 ? "That's too much. I need a better hit rate, or a stronger database." : l > 10000 ? "That works, but it's tight: a few percent fewer hits, and it's too much." : "That leaves some room."} ${ABOUT(v.items)} items with 2 KB are ${ABOUT(v.items * 2 / 1e6)} GB, so I need at least ${N(MACH(v))} machines. To have some room, I'd run ${N(RUN(v))}. If one of them fails, ${(100 / RUN(v)).toFixed(RUN(v) > 10 ? 1 : 0)}% of all reads suddenly have no cache. That's ${ABOUT(Math.round(v.asks / RUN(v)))} a second, on top of the rest. So a failed cache machine is the real test.`; },
    more: v => [
      "Not everything has to fit in. If the most popular tenth of the products gets 98 of 100 visits, a tenth of the 4 TB is enough.",
      `Each copy that runs out has to be fetched again. If all copies last a day, that's up to ${ABOUT(Math.round(v.items / 86400))} reads a second for the database. If they last an hour, it's up to ${ABOUT(Math.round(v.items / 3600))}.`,
      `With ${v.hit}%, the database gets one read in ${ABOUT(Math.round(100 / (100 - v.hit)))}. One percent fewer hits means ${ABOUT(Math.round(v.asks / 100))} reads a second more.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "mina", k: "caller", c: 0, r: 1, t: ["Mina"], s: "a visitor", from: 0 },
    { id: "app", k: "service", c: 1.5, r: 1, t: ["Shop", "servers"], from: 0 },
    { id: "db", k: "store", c: 3, r: 1, t: ["Products"], from: 0 },
    { id: "paul", k: "caller", c: 0, r: 2.15, t: ["Paul,", "price team"], s: "changes prices", from: 0 },
    { id: "cache", k: "store", c: 3, r: 0, t: ["Cache", "machines"], s: "memory only", from: 1 },
    { id: "tail", k: "service", c: 4.5, r: 1, t: ["Log", "reader"], s: "reads changes", from: 3 },
    { id: "spare", k: "store", c: 1.5, r: 0, t: ["Spare", "machines"], from: 7 }
  ],
  edges: [
    ["mina", "app"], ["app", "db"], ["paul", "app", { r: "hv" }], ["app", "cache", { r: "hvh" }],
    ["paul", "db", { r: "hv", from: 2 }], ["db", "tail"], ["tail", "cache", { r: "vh" }], ["app", "spare"], ["tail", "spare", { r: "over", my: -8 }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    mina: { job: "Looks at a red kettle. It costs $39, and a moment later $29." },
    paul: { job: "Changes prices. Today, he makes the red kettle cheaper. At night, old scripts of his team write straight into the database." },
    app: { job: "200 servers. Each one asks the cache first, then the database, and puts the answer into the cache for the next one.",
      gone: "Others take over, because they don't keep anything that matters.", hurts: ["mina"] },
    db: { job: "The truth. Every price is here, and checkout always asks here. It also keeps a list of all changes, in order.",
      gone: "Pages still open, with what's in the cache. Nobody can buy, and nothing can be changed.", hurts: ["app", "tail"] },
    cache: { job: "Ten machines with nothing but memory. From the key, each shop server can work out which one to ask.",
      gone: "If one fails, the spare ones step in. If all fail, most visitors get an error page, so that the database survives.", hurts: ["app", "db"] },
    tail: { job: "Reads the database's list of changes, and deletes each changed key from the cache. For each cache machine, it remembers how far it's got.",
      gone: "Changes made in the shop still delete their key right away. Those by scripts stay old, until the entry runs out after a day.", hurts: ["cache"] },
    spare: { job: "Two machines that are empty on normal days. They take over the keys of a machine that doesn't answer. They always get the deletes, too, so nothing old stays in them.",
      gone: "On a normal day, nobody notices. If a cache machine fails now, too, its keys go to the database, but only as many as it can take.", hurts: ["db"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Everybody asks the database", step: 0, on: ["mina", "app", "db", "paul"],
      say: "Mina opens the page of a red kettle that costs $39. Half a million reads like hers arrive each second, mostly for the same few hundred products. The database works out the same answer again and again. It manages 20,000 reads a second.",
      go: [{ m: "mina>app:Show me the red kettle", c: "One read among half a million a second." },
        { m: "app>db:Give me product 7", c: "Every read goes to the database." },
        { m: "db!:500,000 such reads a second", c: "Mostly the same few products." },
        { m: "db!x:It manages only 20,000", c: "25 times too many." },
        { m: "mina!x:Please try again later", c: "Mina gets an error page." }],
      why: "The same work is repeated for every visitor.",
      tell: "The read load is far beyond the database, and highly repetitive, so it can be cached.",
      m: ["Reads it can answer", "4 in 100"] },
    { t: "Ask the memory first", step: 1, on: ["cache"],
      say: "Now the shop asks a <b>cache</b> first: machines that keep copies in memory. The first time, it doesn't have the kettle. So the shop reads the database and leaves a copy. The next thousand visitors get that copy, in half a millisecond.",
      go: [{ m: "mina>app:Show me the red kettle", c: "Mina opens the page." }, ...ASK, { m: "app>mina:The red kettle, $39", c: "She sees the page." }],
      why: "About 98 of 100 reads now find a copy, so each answer is worked out once and used many times.",
      tell: "This is cache-aside: read the cache, on a miss read the database, then fill the cache.",
      m: ["Reads left for the database", "2 in 100"] },
    { t: "Paul changes the price", step: 2, on: [],
      say: "Without care, the cache would go on showing $39. So the shop saves the new price first, and then <b>deletes</b> the copy. It doesn't write $29 into the cache. The next visitor finds nothing there, and brings a fresh copy.",
      go: [...SAVE.slice(0, 4), { m: "mina>app:Show me the red kettle", c: "Mina reloads the page." }, ...SAVE.slice(4)],
      why: "Deleting gives the same result however often it happens, so it can't go wrong.",
      tell: "On a write, I update the database and then invalidate the key.",
      m: ["The old price is shown for", "a few milliseconds"] },
    { t: "And if somebody forgets?", step: 3, on: ["tail"],
      say: "At night, a script makes 300 pans cheaper and knows nothing of the cache. But the database writes down every change anyway, in its <b>log</b>. A small program reads that log and deletes the keys. After a crash, it goes on where it was.",
      go: LOG,
      why: "No change can slip past, whoever made it.",
      tell: "I drive invalidation from the database's change log, which is called change data capture.",
      m: ["Changes that are forgotten", "0"] },
    { t: "The old price comes back", step: 4, on: [],
      say: "Server 12 reads $39, and is slow. In the meantime the price changes and the key is deleted. Then server 12 tries to store its old $39. But filling a gap needs a <b>ticket</b>, and the delete has made it void.",
      go: TICKET,
      why: "A late writer is refused, however slow it was.",
      tell: "The cache hands out a lease on a miss, and a delete cancels it.",
      m: ["Old prices that stay", "0"] },
    { t: "5,000 ask, one goes", step: 5, on: [],
      say: "A new game console gets 5,000 visits a second. When its key is deleted, 250 of them would run to the database in the 50 milliseconds it needs to answer. Now only <b>one</b> gets a ticket. The others get the old copy for a moment.",
      go: [{ m: "cache!:The console's copy was deleted", c: "Its price has just changed." },
        { m: ["mina>app:Show me the game console", "app>cache:Do you have the console?"], c: "Many visitors ask at once, and each server asks the cache." },
        ...ONE],
      why: "A popular key that goes missing causes one database read, not hundreds.",
      tell: "To stop a thundering herd, one request refills and the others get stale data.",
      m: ["Reads for the console", "1, not 250"] },
    { t: "What has to go?", step: 6, on: [],
      say: "The memory is full, so something has to go. A robot is reading all 2 billion products, once each. If those copies stayed for hours, there'd be less room for what people come back to. So new copies start in a small part, and only what's read <b>twice</b> gets into the large one.",
      go: [{ m: "cache!:The memory is full", c: "Every new copy pushes one out." }, ...TWICE],
      why: "Things read once can't crowd out things read all the time.",
      tell: "A segmented LRU, a memory in two parts, keeps one-time scans from flushing the popular keys.",
      m: ["Memory the robot can fill", "a tenth at most"] },
    { t: "One cache machine dies", on: ["spare"],
      say: "Machine 4 has a tenth of all keys. Without it, 50,000 reads a second would hit the database. So the shop asks a <b>spare</b> machine. It starts empty, but soon has the popular products. Until then, at most 5,000 of these reads a second may go to the database. It gets every delete too.",
      go: SPARE,
      why: "The keys of a dead machine get a new home, without overloading a healthy one.",
      tell: "A small pool of standby machines takes over failed keys, instead of rehashing, which means moving them to the other machines.",
      m: ["Extra reads that reach the database", "5,000 at most"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "where", short: "Where the copies are",
      ask: "There are 200 shop servers. Where do you keep the copies of popular products?",
      opts: [
        { t: "In the memory of each shop server", red: ["app", "db"],
          go: [{ m: "mina>app:Server 12: the kettle, please", c: "Mina reaches server 12." },
            { m: "app!:Server 12 has its own copy: $39", c: "It answers from its own memory." },
            { m: "app>db:The price is now $29", c: "Paul changes the price." },
            { m: "app!:199 other servers still say $39", c: "Nobody tells them." },
            { m: "mina!x:She sees $39, then $29, then $39", c: "Each reload reaches another server." }],
          fx: "Nothing's faster, because nothing has to travel. For things that hardly ever change, such as a list of countries, I'd do it. But each of the 200 servers has to fetch each product itself, so the database gets 200 reads for each. And when a price changes, 200 copies are wrong. Mina reloads the page, and the price jumps." },
        { t: "In more copies of the database", red: ["db"],
          go: [{ m: "app>db:Copy 1: give me product 7", c: "One server asks the first copy." },
            { m: "app>db:Copy 2: give me product 7", c: "Another asks the second." },
            { m: "db!:At least 25 full databases", c: "Each holds all the data." },
            { m: "db!x:Each works it out again", c: "No work is shared." }],
          fx: "That's a good first step, and with 40,000 reads a second I'd stop there: three copies, so that one may fail, and nothing new to learn. But for 500,000, we'd need at least 25 full databases. Each has all the data on its disk, and works out the same query again. The changes have to go to all 25." },
        { t: "In a few machines of their own, that only have memory. The shop asks them first", best: true,
          go: ASK,
          fx: "All 200 servers share the same copies. Each key has one place, so there's one thing to delete when a price changes. Which of the ten machines has it is worked out from the key, on a ring. So if one is added, only a tenth of the keys have to move. The database only sees what nobody has asked for lately." }
      ],
      beats: [
        "The same few hundred products are read all the time. So each answer should be worked out once, and be shared by all servers.",
        "I'd use separate machines with only memory. The shop asks them first, then the database, and leaves a copy.",
        "Now there are two places that can disagree. And the whole shop depends on the cache, because the database can't do this alone anymore.",
        "With 40,000 reads a second, I'd take three copies of the database instead, and have one problem less."
      ],
      real: { t: "Facebook described such a cache in 2013. Web servers ask the memory first. If it's not there, they read the database and put the answer into the cache.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "change", short: "When something changes", touch: ["app", "cache"],
      ask: "Paul sets the kettle from $39 to $29. The database has the new price. What happens in the cache?",
      opts: [
        { t: "Nothing. Each copy runs out after five minutes", red: ["cache", "mina"],
          go: [{ m: "paul>app:The kettle now costs $29", c: "Paul changes the price." },
            { m: "app>db:Save $29", c: "The database has it." },
            { m: "mina>app:Show me the red kettle", c: "Mina looks." },
            { m: "cache>app:$39", c: "The old copy is still there." },
            { m: "mina!x:At checkout it says $29", c: "The page and checkout disagree." }],
          fx: "It's the simplest way, and it can't go wrong. For the number of reviews, I'd do it. But for up to five minutes, the page says $39 and checkout says $29. The other way round is worse. Make it five seconds, and each product is fetched again every five seconds, though hardly any has changed." },
        { t: "Write the new price into the cache, too", red: ["cache", "app"],
          go: [{ m: "app>db:First save $29", c: "One change." },
            { m: "app>db:Then save $25", c: "A second change, right after." },
            { m: "app>cache:Keep $25", c: "The second one reaches the cache first." },
            { m: "app>cache:Keep $29 (it arrives late)", c: "It was overtaken, and lands last." },
            { m: "cache!x:$29 stays for a day", c: "The database says $25." }],
          fx: "Then the next reader has it right away, and nobody has to fetch it. But two changes can overtake each other on their way: the database has $25, and the cache $29. It stays wrong until somebody changes it again, or it runs out. With a version number on each entry you could prevent that. But then everybody who changes something has to build the complete entry, even an old script. For a delete, the key is enough." },
        { t: "Save it in the database, then delete the copy", best: true,
          go: SAVE,
          fx: "Deleting can't be wrong: twice, too late or in another order, the result is the same, an empty place. The next reader fetches the truth. The order matters. If you delete first, somebody can put back the old price before the new one is saved. As a safety net, each copy also runs out after a day." }
      ],
      beats: [
        "The database is the truth, and the cache only has copies. It's safer to throw a copy away than to correct it.",
        "So I'd save first, and then delete the key. The next reader brings a fresh copy. And each copy runs out after a day, in case a delete gets lost.",
        "After each change, one reader has to wait for the database. For very popular things, that needs some care.",
        "If something changes all the time and is read right after, such as a counter, I'd write it into the cache with a version number."
      ],
      real: { t: "Facebook's paper gives this reason, too: they delete and don't update, because it does no harm to delete twice.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "sure", short: "Never forget a delete",
      ask: "A shop server saves the new price, and crashes before it can delete the key. And at night, scripts change prices without the shop. How do you make sure that the old copy goes?",
      opts: [
        { t: "Try the delete a few times, and tell all teams to do it as well", red: ["app", "cache"],
          go: [{ m: "app>db:Save $29", c: "The price is saved." },
            { m: "app!x:The server crashes right here", c: "The delete is never sent." },
            { m: "cache!:The copy still says $39", c: "Nobody will remove it." },
            { m: "paul>db:A script changes a price", c: "It doesn't know about the cache." },
            { m: "cache!x:$39 for a whole day", c: "Until the copy runs out." }],
          fx: "Trying again helps against a short network problem, and I'd do that in any case. But a server that has crashed can't try again. And of ten teams, one will forget it, or write a script that nobody knows about. The mistake is quiet, too: a price is wrong for a day, and then it's right again." },
        { t: "Save the price and delete the key in one transaction", red: ["app", "db"],
          go: [{ m: "app>db:Start a transaction: $29", c: "The row is locked." },
            { m: "app>cache:Delete product 7", c: "The delete is sent inside it." },
            { m: "cache!:This machine doesn't answer", c: "The shop has to wait." },
            { m: "db!x:The row stays locked", c: "The transaction can't end." },
            { m: "paul!x:Paul can't change the price", c: "A cache fault now blocks writes." }],
          fx: "That's what you'd like to have: both or neither. But the cache knows nothing of transactions. So the database keeps the row locked until the cache has answered. If one cache machine doesn't answer, nobody can change the prices of its products. And between the delete and the end of the transaction, a reader still finds $39 in the database, and puts it back." },
        { t: "A program reads the database's own list of changes, and deletes the keys", best: true,
          go: LOG,
          fx: "The database writes every change into its log before it's valid, whoever has made it. The log reader follows, half a second behind. It notes its place for each cache machine, and only after the deletes. If it crashes, it deletes some keys twice, and that does no harm. If a machine doesn't answer, its deletes wait, and the others go on. The shop still deletes by itself, because that's faster. This is the net below it." }
      ],
      beats: [
        "Between saving and deleting, anything can crash. And not everybody who changes a price knows that there's a cache.",
        "But the database knows about every change. A program reads its log, and deletes the keys. It notes how far it's got, but only after the work.",
        "That's one more thing to run, and it's half a second behind. If it stands still, we have to notice, so I'd watch how far behind it is.",
        "If all changes went through one single service and a day of old data did no harm, I'd leave it out."
      ],
      real: { t: "Facebook has such programs on its databases. They read the log of changes, and send out the deletes.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "race", short: "Too late with the old price", touch: ["app", "cache"],
      ask: "Server 12 has read $39 from the database, and is a little slow. In the meantime, the price becomes $29, and the key is deleted. Now server 12 puts its $39 into the cache. What do you do?",
      opts: [
        { t: "Nothing. It's very rare, and after a day it's gone", red: ["cache", "mina"],
          go: [{ m: "app>db:Server 12 reads: $39", c: "It reads the old price." },
            { m: "app>db:Save $29", c: "The price changes." },
            { m: "app>cache:Delete product 7", c: "There's nothing to delete yet." },
            { m: "app>cache:Server 12: keep $39", c: "The old price goes in." },
            { m: "cache!x:$39 for a day", c: "Until the copy runs out." }],
          fx: "For one product, it really is rare. For the name of a kettle, I'd leave it. But it happens when something is read a lot and changed at the same time, and that's just the case when a sale begins. With half a million reads a second, rare things happen every day." },
        { t: "Delete a second time, two seconds later", red: ["app", "cache"],
          go: [{ m: "app>cache:Delete product 7", c: "The first delete." },
            { m: "app>cache:Server 12: keep $39", c: "The old price slips in." },
            { m: "app!:2 seconds later", c: "The shop tries again." },
            { m: "app>cache:Delete product 7", c: "The second delete." },
            { m: "app!x:Server 12 needed 3 seconds", c: "It can still arrive after that." }],
          fx: "That's popular, because it's one line, and it catches nearly everything. The log reader even does something like it. But 'nearly' depends on a guess. A server that's cleaning up its memory can stand still for three seconds. And until the second delete, the old price is there for everybody." },
        { t: "Whoever may fill a gap gets a ticket. A delete makes it void", best: true,
          go: TICKET,
          fx: "When the cache doesn't have something, it gives out a number. Only with that number may you fill the place. A delete cancels the open number. So it doesn't matter how slow server 12 is: its $39 is refused. The next reader gets a new ticket and brings $29." }
      ],
      beats: [
        "Reading from the database and storing in the cache are two steps. In between, the truth can change.",
        "So the cache gives out a ticket with each miss, and a delete makes it void. Whoever comes too late is refused.",
        "The cache has to remember open tickets, and not every product can do that. And if the database has copies that are behind, a fresh ticket can still bring an old value. So after a change, I'd read from the main database for ten seconds.",
        "If a wrong value did no harm for a day, I'd save myself the trouble."
      ],
      real: { t: "Facebook built this into its cache and calls it a lease. A miss gives out a token for the key, and a delete makes that token invalid.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "crowd", short: "5,000 at once", touch: ["cache", "db"],
      ask: "The page of a new game console gets 5,000 visits a second. Its price has just changed, so the key is gone. The database needs 50 milliseconds to answer. What happens in that time?",
      opts: [
        { t: "Everybody who doesn't find it asks the database", red: ["db", "app"],
          go: [{ m: "cache!:The console's copy was deleted", c: "Its price has changed." },
            { m: ["app>db:Give me the console", "app>db:Give me the console", "app>db:Give me the console"], c: "Server after server asks the database." },
            { m: "db!:250 times the same question", c: "All within 50 milliseconds." },
            { m: "db!x:It slows down: now 2,000 times", c: "A slower answer lets more requests pile up." },
            { m: "mina!x:Mina waits and waits", c: "The whole shop feels it." }],
          fx: "With ten visits a second, nobody would notice, and that's the case for nearly all products. But here, 250 requests come in during those 50 milliseconds. That makes the database slower, so it takes longer, and still more come in. One popular product can bring everything down." },
        { t: "One fetches it, and the others wait", red: ["app", "mina"],
          go: [{ m: "cache>app:Wait, server 3 is fetching it", c: "Only one reads the database." },
            { m: "app>cache:Is it there yet?", c: "The others ask again." },
            { m: "app>cache:Is it there yet?", c: "And again." },
            { m: "db!:Busy: it needs a whole second", c: "Now the wait is long." },
            { m: "app!x:5,000 requests are waiting", c: "They fill up the shop servers." }],
          fx: "The database only gets one question, and everybody sees the newest value. For a bank balance, I'd do it like this. In 50 milliseconds, 250 visitors wait, and that's nothing. But when the database is busy and needs a whole second, it's 5,000, and each one holds a connection in the shop. Then all other pages get slow, too. And here, nobody has to wait, because a price may be a second old." },
        { t: "One gets the ticket. The others take the old copy for a moment", best: true,
          go: ONE,
          fx: "A delete doesn't throw the old copy away at once. It's only marked as old, and stays for one more second. One server gets a ticket. If it isn't back after half a second, the next one gets a ticket, too, and whoever comes first fills the place. The others show the old price for 50 milliseconds, and never for more than a second. Checkout reads from the database anyway." }
      ],
      beats: [
        "The more popular something is, the more people run to the database when it's gone. That's just the wrong way round.",
        "So only one gets a ticket to fetch it. The others get the old copy, for a few milliseconds.",
        "Some people see the old price a moment longer. And if there's no old copy, because the product is new, they have to wait and ask again.",
        "If nobody may see an old value, I'd let them wait, but at most a second."
      ],
      real: { t: "At Facebook, the cache gives out such a token only once every ten seconds for each key. For keys that suffered from this, the reads at the database fell from 17,000 a second to 1,300, at the busiest time.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "full", short: "What has to go", touch: ["cache"],
      ask: "The memory is full, and a new product should go in. Which old one is thrown out? At the moment, a robot of a search engine is reading all products, one after the other.",
      opts: [
        { t: "The one that's been there the longest", red: ["cache"],
          go: [{ m: "cache!:The kettle's copy is 4 hours old", c: "It's one of the oldest." },
            { m: "app>cache:Keep this: product 9,001", c: "A new copy needs room." },
            { m: "cache!x:The kettle is thrown out", c: "Age was all that counted." },
            { m: "app>db:Give me the kettle again", c: "A very popular product has to be fetched." }],
          fx: "It needs nearly no work: a line, first in, first out. With things that are all equally popular, it's good enough. But age says nothing about whether something is needed. The kettle is out just because it was one of the first, though it's read a hundred times a second. The next visitor brings it back, but the same happens to every popular product, again and again." },
        { t: "The one that hasn't been read for the longest time", red: ["cache", "db"],
          go: [{ m: "app>cache:Robot: products 1, 2, 3 ...", c: "The robot reads each one once." },
            { m: "cache!:All of them count as just read", c: "So they look valuable." },
            { m: "cache!x:A third of memory is robot copies", c: "Useful copies are pushed out." },
            { m: "db!x:98% hits fall to 97%", c: "That's 5,000 more reads a second." }],
          fx: "This is what many caches do, and it's often right. The kettle is safe, because it's read all the time. But the robot reads 5,000 products a second, each one once, for nearly five days. Normally, 10,000 new copies come in each second. Now it's 15,000, so in the end a third of the memory is the robot's. What people read every few hours is pushed out. One percent fewer hits means 5,000 more reads. With the robot's own 5,000, the database is at its limit." },
        { t: "New ones go into a small part first. Whoever is read a second time gets into the large one", best: true,
          go: TWICE,
          fx: "A tenth of the memory is for new ones, and there, the oldest goes first, after about 20 minutes. If something is read again by then, it moves to the large part. The cache also remembers for some hours which numbers it has thrown out. So if something comes back an hour later, it goes straight to the large part. There, the one that hasn't been read for the longest time has to go. The robot's products only push each other out." }
      ],
      beats: [
        "Being read once says little. Being read twice says that somebody will probably come a third time.",
        "So new things go into a small part first, and only move to the large one when they're read again.",
        "Something that's suddenly popular has to be fetched, and proves itself with the second visit. And two parts mean one more number to choose, the size of the small one.",
        "If everything fits into the memory, nothing has to go, and I wouldn't think about it."
      ],
      real: { t: "Memcached, a free cache, works much like this. New entries are on probation first. Only what's been read twice gets into its protected part, and its makers name web crawlers as a reason.", u: "https://memcached.org/blog/modern-lru/" } },

    { id: "down", short: "A cache machine dies",
      ask: "Machine 4 of 10 doesn't answer anymore. It had a tenth of all keys, and got 50,000 reads a second. Where do those go now?",
      opts: [
        { t: "To the database, until machine 4 is back", red: ["db", "app"],
          go: [{ m: "app>cache:Product 7? (machine 4)", c: "The shop asks." },
            { m: "cache!x:Machine 4 doesn't answer", c: "It's gone." },
            { m: "app>db:50,000 reads a second", c: "All its keys go to the database." },
            { m: "db!x:It manages only 20,000", c: "The database is overloaded." },
            { m: "mina!x:The whole shop is down", c: "Not only a tenth of it." }],
          fx: "It's what happens by itself if nobody thinks about it. With 30 machines and a strong database, it would even work. But here, one of ten machines means more than twice what the database can take. So a tenth of the cache fails, and the whole shop is down." },
        { t: "Spread its keys over the other nine", red: ["cache", "db"],
          go: [{ m: "app>cache:Product 7? (machine 5)", c: "The keys move to the other nine." },
            { m: "cache>app:I don't have it", c: "Machine 5 starts without them." },
            { m: "app>db:Give me product 7", c: "It's read once." },
            { m: "cache!:Machine 5 now has the console", c: "The very popular key moves too." },
            { m: "cache!x:Machine 5 dies as well", c: "The problem moves along." }],
          fx: "The ring makes this easy, and the nine have enough room. If machine 4 just broke, all is well again soon. But if it died because of one very popular product, all those reads now go to machine 5. Then that one dies, and takes a lot of other keys with it. If a spare machine dies from it, the other nine still have everything they had." },
        { t: "To two spare machines, which always get the deletes, too", best: true,
          go: SPARE,
          fx: "Whoever gets no answer within 20 milliseconds asks a spare. It's empty, but the popular products are there after the first question. The rest comes bit by bit: at most 5,000 of these reads a second may go to the database, 25 for each shop server. At first, up to 20,000 others a second get a page without the price. That's 4 reads in 100, and fewer every minute. Each delete always goes to both, the machine and the spare. With 500 changes a second, that costs next to nothing. So it does no harm if one server already asks the spare, and another still asks machine 4." }
      ],
      beats: [
        "The cache hides a load that the database can't take. So when a part of it fails, something has to stand in between.",
        "Two spare machines take over the keys of a dead one. They get every delete all the time, so they never show older prices than the others.",
        "They do nothing most of the time. And they start empty, so I need a limit in front of the database as well. For some minutes, a few visitors in a hundred don't see a price.",
        "With a hundred cache machines and a database at half its limit, I'd let the one percent go through."
      ],
      real: { t: "Facebook keeps about one machine in a hundred for this, and calls the group gutter. The paper explains why they don't spread the keys: a single one can make up a fifth of a machine's requests, and could overload the next one, too.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "hot", t: "One product gets more reads than a machine can take", red: ["cache"],
      go: [{ m: "mina>app:Show me the console!", c: "150,000 a second want this page." },
        { m: "app>cache:Do you have the console?", c: "All ask the same machine." },
        { m: "cache!:150,000 a second for one key", c: "One key lives on one machine." },
        { m: "cache!x:Machine 6 manages 100,000 at most", c: "It can't keep up." },
        { m: "app!:Other keys on machine 6 wait too", c: "Bystanders get slow." }],
      ask: "A famous person shows a game console. Now 150,000 people a second want to see that one page. Its key is on machine 6, and that manages 100,000. The other nine have nothing to do. What now?",
      a: ["A new machine doesn't help, because one key is always on one machine. And everything else that's on machine 6 gets slow, too, although nobody has done anything to it.",
          "So for the most popular keys, each shop server keeps its own copy, but only for one second. With 200 servers, that's about 200 reads a second for machine 6, and no longer 150,000. A copy that's marked as old isn't kept. So a price is at most a second and a half too old: half a second until the log reader's delete comes, and then one more. That's within what we've agreed on.",
          "Which keys those are, nobody knows beforehand. Each cache machine counts a sample, one of a hundred reads. If a key has more than 10,000 a second, it says so with the answer: 'keep this for a second'. From then on, it only sees 200 of these reads, so by itself it can't tell when things get quieter. That's why the servers tell it how often they've used their own copy."],
      line: "For the most popular things, each server may keep a copy for a second." },
    { id: "cold", t: "The power was off, and the whole cache is empty", red: ["cache", "db"],
      go: [{ m: "cache!:All ten are empty", c: "The power was off." },
        { m: "mina>app:Show me the red kettle", c: "Visitors arrive." },
        { m: "app>cache:Do you have product 7?", c: "Nothing is there." },
        { m: "app>db:500,000 reads a second", c: "Everything goes through." },
        { m: "db!x:It manages only 20,000", c: "It's swamped." }],
      ask: "After a power cut, everything starts again: shop, database, cache. The cache is completely empty. The shop opens its doors, and is down again after two seconds. Why, and how do you get it open?",
      a: ["Without copies, everything goes to the database, 25 times what it can take. It answers so slowly that the servers give up, before they've put anything into the cache. So the cache stays empty, and it never gets better by itself.",
          "So I'd open the doors slowly. The shop lets at most 15,000 reads a second through to the database, 75 for each of the 200 servers. Whoever doesn't get one sees a simple page: please wait a moment. As half of the visits go to a few hundred products, those are there after the first second.",
          "For the other half, that's too slow: 200 million copies at 15,000 a second take nearly four hours. So once an hour, each cache machine notes its place in the list of changes, and then writes its copies into a file. After a power cut, it loads those 40 GB in a few minutes, and the log reader deletes what has changed since. Then the doors open. I'd practice this once a year. A cache that's always been full hides how weak the database behind it has become."],
      line: "An empty cache is the most dangerous moment. Fill it from a file, and open slowly." },
    { id: "none", t: "Somebody asks for products that don't exist", red: ["cache", "db"],
      go: [{ m: "mina>app:Show me product 999000001", c: "A number that never existed." },
        { m: "app>cache:Do you have it?", c: "No." },
        { m: "app>db:Do you have it?", c: "No, again." },
        { m: "app!:So there's nothing to keep", c: "The next time, the same happens." },
        { m: "db!x:30,000 of those a second", c: "All reach the database." }],
      ask: "A badly written program goes through product numbers that have never existed, 30,000 a second. The hit rate falls, and the database is at its limit. But isn't that just what the cache is for?",
      a: ["The cache only keeps what exists. So for each of these numbers, it says 'don't have it', the database says so as well, and nothing is stored. The next question for the same number goes the same way.",
          "First: 'doesn't exist' is also an answer. I'd keep it, but only for a minute, and in a small part of its own, so that it doesn't push out real products. When a product is created, its key is deleted like with any change.",
          "But if each number is a different one, that doesn't help. Then a filter comes in: a small table in each server that says 'surely not' or 'perhaps', for all 2 billion real numbers. It needs about 2.5 GB. New products are added to it before they go online. And whoever asks for 30,000 things that don't exist gets a limit."],
      line: "'There's no such thing' is an answer, too. Keep it." },
    { id: "behind", t: "The price is old again, although everything was deleted", red: ["cache", "db"],
      go: [{ m: "app>db:Main database: save $29", c: "The change." },
        { m: "app>cache:Delete product 7", c: "Correctly deleted." },
        { m: "app>cache:I missed. Ticket, please", c: "A reader gets a valid ticket." },
        { m: "app>db:A copy, 1 second behind: $39", c: "It honestly answers with the old price." },
        { m: "app>cache:Keep $39. Here's ticket 57", c: "The ticket is valid, so it's stored." }],
      ask: "To take some load off it, the database got two copies for reading. Since then, some prices stay old for up to a day. Each change is deleted correctly, and no ticket is void. Where does the old price come from?",
      a: ["From the copy. The key is deleted, a reader gets a fresh, valid ticket, and asks a copy that's one second behind. That one honestly says $39. So the old price gets into the cache with a new ticket, and stays.",
          "The delete was too early for this copy. So after each delete, the cache remembers for ten seconds: this key has just changed. Whoever gets a ticket in that time is told to ask the main database. There are only 500 changes a second, so it can take that. And checkout always asks the main one.",
          "Changes by scripts only have the log reader's delete. So it waits with each one until both copies have the new price. Such a change shows up about a second later. A copy that's more than two seconds behind isn't asked anymore, and nobody waits for it. It has to catch up before it's used again."],
      line: "A fresh ticket doesn't help if you ask somebody who's behind." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "redis", q: "Redis or Memcached?",
      weak: "Redis, because everybody uses it.",
      strong: "For this design, I'd take Memcached. I only need 'get', 'set' and 'delete', and it does just that, on all processors of a machine. It already prefers things that were read twice. And newer versions can mark a copy as old, and let only one fetch the new one. Redis can do more: lists, counters, small programs inside. The tickets would be such a program. If the shop already runs Redis, I'd stay with it. The risk is that people then store things in it that exist nowhere else, such as open orders. Those need a group of their own that saves to disk.",
      real: { t: "The manual of Memcached describes it: an entry can be marked as stale. Everybody can go on using it, while the first one who asks fetches a new value.", u: "https://docs.memcached.org/protocols/meta/" } },
    { id: "not", q: "What would you never put into this cache?",
      weak: "Large things.",
      strong: "Things where an old value does harm: the price at checkout, the last piece in stock, whether somebody may see something. They come from the database, and that's few enough reads. Then things that hardly anybody asks for twice, such as search results with ten filters. And things that belong to one person need care. If the key is only 'cart', the next visitor sees somebody else's. So the person is part of the key, and I'd test that with two invented people all the time. And errors: if 'please wait' is kept for a day, one bad second becomes a bad day." },
    { id: "measure", q: "Which numbers do you watch?",
      weak: "The hit rate.",
      strong: "The hit rate is the first, but alone it can mislead. If it goes from 98 to 96%, that looks harmless, and the database gets twice as much. So I'd watch the reads that reach the database, and what it could still take. Then I'd split it by kind: search results may only be at 20%, and shouldn't be in there. How old is what we show? A small program takes 100 random keys a minute and compares them with the database. That finds mistakes that nobody reports. How far behind is the log reader?" },
    { id: "ttl", q: "Why does each copy run out after a day, if you delete everything anyway?",
      weak: "To save memory.",
      strong: "It's for the mistakes I don't know yet. If a bug loses a delete, the wrong price is there for a day, and not until somebody complains. Why not an hour? Each copy that runs out has to be fetched again, if somebody still wants it. With 200 million copies, an hour means up to 56,000 reads a second, and the database manages 20,000. A day means 2,300. I'd add some chance: between 20 and 28 hours. Otherwise everything that was loaded in the morning runs out in the same second. For the few hundred most popular ones, somebody fetches them again shortly before they run out." },
    { id: "write", q: "Could the cache also take the writes, and pass them on to the database later?",
      weak: "Yes, that makes writing faster.",
      strong: "For some things, that's good. The number of views of a product can go up a thousand times a second in memory, and be saved every ten seconds. If the machine dies, ten seconds of views are missing, and nobody cares. For prices or orders, I wouldn't do it. 'Saved' would then only mean that it's in the memory of one machine. To be safe, I'd need copies and a log, and then I'd have built a second database. Checkout would also have to ask the cache, because only that has the newest value. We have 500 changes a second. The database manages those easily, so there's nothing to gain." },
    { id: "regions", q: "Now there's a second data center in Europe, with a copy of the database. What about the cache?",
      weak: "It gets a copy of our cache.",
      strong: "It gets a cache of its own, filled by its own visitors, from the copy of the database there. What has to travel are the deletes. If the delete arrives in Europe before the new price has reached the database's copy there, the next reader brings the old one back. So the deletes must come from the log of the copy in Europe, and not from here. Then they can't be too early. A person who changes something in Europe writes to the main database here, and should see the change. So for a few seconds, their own reads go here, too." },
    { id: "back", q: "Machine 4 is back after ten minutes. Can the shop simply use it again?",
      weak: "Yes, it still has all its copies.",
      strong: "If only its network was down, that's the problem: some copies are ten minutes old. But the log reader has kept its place for machine 4. So it first gets the 30,000 deletes it has missed, 50 for each second. Only then does the shop use it. If it was restarted, it's empty, and 50,000 reads a second would find nothing. So for each gap, the shop asks the spare first, and then the database. Each delete goes to the spare first, so that no old copy moves over after it. I'd fill an eleventh machine the same way, from those that had its keys." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "Redis with three machines.",
      strong: "First I'd look at what's really slow. Often it's one query without an index, and then nobody needs a cache. If we do need one: ten machines, ready-made from the cloud provider. A small Python function wraps it all: look into the cache, else the database, then store. A lock lets only one fetch the same thing. After each change, the key is deleted, and each copy runs out after a day. The scripts have to call that delete, too. I'd leave out the log reader, the spares and the two-part memory. But from the start, I'd limit how many reads a second may go to the database." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a cache?", "A fast store that holds copies of answers, so the same work isn't done again. Here the copies are kept in memory."],
      ["What's a key, a hit and a miss?", "The key is the name a copy is stored under, such as product 7. A hit means the cache has it. A miss means it doesn't, and the database is asked."],
      ["What is a ring?", "A way to work out from a key which machine holds it, so that adding or removing a machine moves only a small share of the keys. It's called consistent hashing."]
    ],
    clarify: [
      ["Which question matters most here?", "How old an answer may be. It decides what may come from the cache at all, and why checkout doesn't."]
    ],
    size: [
      ["Why does a small change in the hit rate matter so much?", "The database only gets the misses. From 98% to 96% hits, the misses double."]
    ],
    decide: [
      ["Why delete and not update?", "Two updates can arrive in the wrong order. A delete gives the same result however often and whenever it arrives."]
    ],
    break: [
      ["Which failure should I mention first?", "An empty or failed cache. Say how you protect the database, because it can't take the full load."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"It's read-heavy with a few very popular items, so I'll cache in memory and spend my time on staleness and failure.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Save, then delete the key. Give out tickets so late writers are refused. Protect the database when the cache fails."]
    ]
  }
});
}
