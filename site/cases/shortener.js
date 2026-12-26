// URL shortener. The format is described in CLAUDE.md.
{
// Codes use small letters, capital letters and digits: 62 characters.
const USED = v => v.news * 365 * v.years;
const TWO = n => n < 10 ? String(Number(n.toPrecision(2))) : ABOUT(n); // two digits, also below ten
const BIG = n => n >= 1e15 ? TWO(n / 1e15) + " quadrillion" : n >= 1e12 ? TWO(n / 1e12) + " trillion" : ABOUT(n);
const ONEIN = v => { const r = 62 ** v.len / USED(v); return r < 1 ? "" : "1 in " + (r < 10 ? r.toFixed(1) : BIG(r)); };

// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const DRAW = [
  { m: "felix>make:Shorten festival.example/2026", c: "Felix pastes his long address and asks for a short one." },
  { m: "make!:Picks 7 random characters: k7Rm2Qx", c: "Our server makes up a code by chance. It has nothing to do with the address." },
  { m: "make>links:Save k7Rm2Qx, only if it is free", c: "The server asks the database to save the code and the address together, unless the code is taken." },
  { m: "links>make:Saved, it was free", c: "The code was free, so the new row is in the database.", see: { row: "k7Rm2Qx → festival.example/2026" } },
  { m: "make>felix:Your link: short.example/k7Rm2Qx", c: "Felix gets his short link and prints it on his posters." }
];
const LOOKUP = [
  { m: "noor>redir:Where does k7Rm2Qx lead?", c: "Noor scans the poster. Her phone asks us what is behind the code." },
  { m: "redir>links:Find the row for k7Rm2Qx", c: "Our server needs just one row from the database." },
  { m: "links!:The code says: machine 3 of 16", c: "The rows are shared out over 16 machines. The code itself tells which one has it." },
  { m: "links>redir:It leads to festival.example/2026", c: "Machine 3 sends back the long address." },
  { m: "redir>noor:Go to festival.example/2026", c: "Noor's phone opens the festival page.", see: { noor: "The 2026 page" } }
];
const FORNOW = [
  { m: "noor>redir:Where does k7Rm2Qx lead?", c: "Noor scans the poster, and her phone asks us." },
  { m: "redir>noor:For now, go to festival.example/2026", c: "Our answer says \"for now\" (a 302 answer), so her phone goes there but doesn't remember it.", see: { noor: "The 2026 page" } },
  { m: "felix>make:The page moved to a new address", c: "A week later, the festival page moves." },
  { m: "make>links:Change the row for k7Rm2Qx", c: "Only the address in that one row changes. The code stays the same.", see: { row: "k7Rm2Qx → festival.example/new" } },
  { m: "noor>redir:Where does k7Rm2Qx lead?", c: "Noor scans the same poster again. Her phone has to ask, because it didn't remember." },
  { m: "redir>noor:For now, go to the new page", c: "She lands on the right page, and no poster was printed again.", see: { noor: "The new page" } }
];
const NEAR = [
  { m: "noor>near:Where does k7Rm2Qx lead?", c: "Noor's phone now asks a small server in her own city, called a cache." },
  { m: "near>redir:I don't have it yet, where is it?", c: "The cache has not seen this code lately, so it asks our servers." },
  { m: "redir>links:Find the row for k7Rm2Qx", c: "Our server reads the row." },
  { m: "redir>near:It leads to the new page", c: "The answer travels back to the cache." },
  { m: "near!:Keeps the answer for one minute", c: "The cache writes the answer down and may use it for 60 seconds.", see: { cache: "k7Rm2Qx → new page, 60 s" } },
  { m: "near>noor:For now, go to the new page", c: "Noor is sent on." },
  { m: "noor>near:Another phone asks for k7Rm2Qx", c: "Seconds later, somebody else in her city clicks the same link." },
  { m: "near>noor:Answered from the cache's memory", c: "The cache already knows. Our servers are not asked at all." }
];
const COUNT = [
  { m: "near>noor:First, send Noor to the page", c: "The cache answers Noor before it does anything else.", see: { noor: "The new page" } },
  { m: "near>log:Note: k7Rm2Qx, 18:04, Portugal", c: "Afterwards, it puts a short note about the click into a queue, a waiting line." },
  { m: "log>stats:1,000 notes, added up together", c: "A program takes the notes in bunches and adds them up." },
  { m: "stats!:Felix sees: 412 clicks today", c: "Felix's report is a little behind, and that is fine." }
];
const CHECK = [
  { m: "make>check:Please check the new link b8Wq4Zt", c: "A stranger has made a link. A program opens the page behind it." },
  { m: "check!:The page looks harmless, for now", c: "It passes, so the link works." },
  { m: "stats!:b8Wq4Zt reaches 100 clicks", c: "Many people are using it now, so it is worth a second look." },
  { m: "check!x:Now it asks for bank passwords", c: "The owner has swapped the page for a copy of a bank." },
  { m: "check>links:Mark b8Wq4Zt as blocked", c: "The row in the database is marked." },
  { m: "check>near:Block b8Wq4Zt in every city", c: "All caches are told at once, and show a warning instead." }
];

CASE({
  id: "shortener",
  name: "URL shortener",
  prompt: "Design a URL shortener: people paste a long address, get a short link, and everybody who clicks on it lands in the right place.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many new links are there, and how many clicks?", key: false,
      a: "5 million new links a day, and about 100 clicks for each.",
      why: "You need it for the size. For each link that's written, a hundred are read, so reading decides." },
    { q: "May somebody change where a link leads?", key: true,
      a: "Yes. Many links are printed on posters. If the page moves, the link has to move along.",
      why: "So nobody else may remember the answer forever, not even the browser." },
    { q: "How long does a link have to work?", key: true,
      a: "As long as we exist. Some are in books.",
      why: "So a code can never be used again. And there have to be enough of them." },
    { q: "Do customers want numbers about the clicks?", key: true,
      a: "Yes: how many, when, and from which country. A little delay is fine.",
      why: "So you have to see the clicks. But counting mustn't slow them down." },
    { q: "Can people choose their own name for a link?", key: true,
      a: "Yes, such as /summer. About 1 of 100 does.",
      why: "Two people can want the same name in the same second. Then one place has to decide." },
    { q: "Which device do people use?", key: false,
      a: "Mostly phones, often with a camera and a QR code on a poster.",
      why: "It doesn't matter for the design. A browser opens the link in the end." },
    { q: "Could somebody use it for something bad?", key: true,
      a: "All the time. A short link hides where it leads, and thieves like that.",
      why: "So you have to look behind the link, and be able to switch it off everywhere within seconds." },
    { q: "Does it need an app?", key: false,
      a: "No, a page and an interface for programs are enough.",
      why: "Good to know, but the hard part is behind that." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "A hundred clicks for each new link",
    intro: "The last control is the length of a code. Take away one character, and watch the last number.",
    inputs: [
      { k: "news", label: "New links a day", min: 10000, max: 50000000, step: 10000, val: 5000000, f: v => ABOUT(v) },
      { k: "clicks", label: "Clicks for each link", min: 1, max: 1000, step: 1, val: 100, f: v => N(v) },
      { k: "years", label: "Years", min: 1, max: 20, step: 1, val: 5, f: v => String(v) },
      { k: "len", label: "Characters in a code", min: 5, max: 9, step: 1, val: 7, f: v => String(v) }
    ],
    // Busiest moment: five times the day's average. A link takes about 500 bytes.
    out: [
      { f: v => { const c = v.news * v.clicks / 86400 * 5; return c < 1 ? "under 1" : ABOUT(c); }, t: "clicks a second at the busiest moment" },
      { f: v => { const t = USED(v) * 500 / 1e12; return t < 1 ? ABOUT(t * 1000) + " GB" : t < 10 ? t.toFixed(1) + " TB" : ABOUT(t) + " TB"; }, t: "of links, after all these years" },
      { f: v => ONEIN(v) || "1 in 1", t: "random codes is already taken by then" }
    ],
    say: v => { const c = v.news * v.clicks / 86400 * 5, t = USED(v) * 500 / 1e12, one = ONEIN(v);
      return `${ABOUT(v.news)} new links a day are ${v.news / 86400 < 1.5 ? "about one" : "about " + ABOUT(v.news / 86400)} a second. That's easy. But at the busiest moment, there ${c < 1 ? "is less than one click" : "are " + ABOUT(c) + " clicks"} a second, five times the average. After ${v.years === 1 ? "a year" : v.years + " years"}, there are ${BIG(USED(v))} links, about ${t < 1 ? ABOUT(t * 1000) + " gigabytes" : (t < 10 ? t.toFixed(1) : ABOUT(t)) + " terabytes"} at 500 bytes each. With ${v.len} characters, there are ${BIG(62 ** v.len)} codes. ${one ? `So ${one} random codes is already taken, and then I draw again.` : "That isn't enough, so I need a longer code."} The clicks are the hard part, so I'd bring the answers close to the people who click.`; },
    more: v => [
      `Each additional character makes 62 times as many codes. With 6, there are 57 billion. With 7, it's 3.5 trillion.`,
      `A cache near the user only helps when many people click the same link at about the same time. If that's half of all clicks, ${ABOUT(Math.max(1, v.news * v.clicks / 86400 * 5 / 2))} a second are left for our own servers.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "felix", k: "caller", c: 0, r: 0, t: ["Felix"], s: "prints posters", from: 0 },
    { id: "make", k: "service", c: 1.5, r: 0, t: ["Make", "links"], s: "new links", from: 0 },
    { id: "links", k: "store", c: 2.9, r: 1.05, t: ["Links"], from: 0 },
    { id: "noor", k: "caller", c: 0, r: 2.15, t: ["Noor"], s: "scans a poster", from: 0 },
    { id: "redir", k: "service", c: 2.9, r: 2.15, t: ["Redirect", "service"], s: "answers clicks", from: 0 },
    { id: "near", k: "store", c: 1.5, r: 2.15, t: ["Caches in", "200 cities"], from: 4 },
    { id: "log", k: "queue", c: 4.3, r: 2.15, t: ["Clicks"], from: 5 },
    { id: "stats", k: "store", c: 4.3, r: 1.05, t: ["Counts"], s: "totals", from: 5 },
    { id: "check", k: "service", c: 1.5, r: 1.05, t: ["Checks"], s: "opens pages", from: 6 },
    { id: "names", k: "store", c: 4.3, r: 0, t: ["Chosen", "names"], s: "one for all", from: 7 }
  ],
  edges: [
    ["felix", "make"], ["make", "links", { r: "hv" }], ["noor", "redir", { to: 3 }], ["redir", "links"],
    ["noor", "near"], ["near", "redir"], ["near", "log", { r: "under", my: 396 }], ["log", "stats"],
    ["make", "check"], ["check", "near"], ["check", "links"], ["make", "names"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    felix: { job: "Organizes a street festival. He prints a short link on 20,000 posters, and that can't be changed anymore." },
    noor: { job: "Sees a poster at the bus stop, scans it with her phone, and wants to see the program." },
    make: { job: "Takes a long address, draws a code and saves both. It runs in three regions of the world.",
      gone: "Nobody can make new links in this region. Another one takes over. All links that exist go on working.", hurts: ["felix"] },
    links: { job: "One row for each link: the code, the address, who owns it, and whether it's blocked. Split over 16 machines by the code. Every region has all links, and gets new ones and changes from the others within seconds.",
      gone: "New links have to wait. The caches keep giving their old answers.", hurts: ["make", "redir"] },
    redir: { job: "Knows for each code where it leads. The caches ask it if they don't know, and so do the other regions.",
      gone: "Links that are clicked often go on working, from the caches. Rare ones don't.", hurts: ["near"] },
    near: { job: "Small servers in 200 cities. They remember an answer for a minute, and send people on within 20 milliseconds.",
      gone: "If one city is down, its people are sent to the next one. That's a little slower.", hurts: ["noor"] },
    log: { job: "One short note for each click: which link, when, from which country.",
      gone: "The caches keep the notes for a while. The links go on working, even if nobody counts.", hurts: ["stats"] },
    stats: { job: "Adds up the notes every minute, for each link, hour and country.",
      gone: "Felix sees old numbers, and Checks doesn't hear which links are clicked a lot. The links go on working.", hurts: ["felix", "check"] },
    check: { job: "Looks at the page behind a link: once when it's made, and again when many people click on it. It can block a code everywhere within seconds.",
      gone: "New customers have to wait for their links. Everybody else goes on, and the checks are done later.", hurts: ["make"] },
    names: { job: "One database for the whole world. It gives away each chosen name once, and keeps the address with it, in case a server crashes before the link is saved.",
      gone: "Nobody can choose a name for a few minutes. Random codes still work, and that's what 99 of 100 people take.", hurts: ["make"] }
  },

  /* ---------- Watch ---------- */
  has: { row: "In the database", cache: "Cache in Noor's city", noor: "Noor sees" },
  watch: [
    { t: "First idea: make the code from the address", step: 0, on: ["felix", "make", "links", "noor", "redir"],
      at: {"row": "Empty", "noor": "The poster", "cache": "Nothing yet"},
      say: "Felix wants a short link for his long festival address. The short part is called the <b>code</b>. A first idea is to calculate the code from the address. But Mia, who sells tickets, shortens the same page and gets the <b>same</b> code. Now two people share one link.",
      go: [
        { m: "felix>make:Shorten festival.example/2026", c: "Felix asks for a short link." },
        { m: "make!:Calculated from the address: k7Rm2Qx", c: "The code is worked out from the letters of the address." },
        { m: "make>links:Save k7Rm2Qx for Felix", c: "One row is saved: this code leads to that address.", see: { row: "k7Rm2Qx → festival.example/2026 (Felix)" } },
        { m: "make!:Mia asks for the same address", c: "The same address goes into the same calculation." },
        { m: "make!x:Out comes the same code", c: "Whose clicks are these, and who may change where it leads? Nobody can say.", see: { row: "k7Rm2Qx → festival.example/2026 (Felix? Mia?)" } }],
      why: "A code must belong to one link and one owner.",
      tell: "Calculating the code from the address, called hashing, makes two users share one link.",
      m: ["Owners of this link", "2"] },
    { t: "Better: pick the code by chance", step: 1, on: [],
      at: {"row": "Empty", "noor": "The poster", "cache": "Nothing yet"},
      say: "So the server picks seven characters <b>by chance</b> and saves them only if no link has them yet. There are 3.5 trillion possible codes, so it is nearly always free. If it isn't, the server simply picks again.",
      go: [...DRAW],
      why: "Every link gets its own code, and nobody can guess the next one.",
      tell: "I draw a random code and insert it only if it's unused.",
      m: ["Codes taken after five years", "1 in 390"] },
    { t: "Noor clicks: look up one row", step: 2, on: [],
      at: {"row": "k7Rm2Qx → festival.example/2026", "noor": "The poster", "cache": "Nothing yet"},
      say: "Noor scans the poster. All we have to find out is what address belongs to k7Rm2Qx. There are billions of rows, so they are split over 16 machines, which is called <b>sharding</b>. A quick sum on the code itself tells us which machine to ask.",
      go: LOOKUP,
      why: "One click means one row from one machine.",
      tell: "It's a key lookup, so I shard by the code.",
      m: ["Rows read for a click", "1"] },
    { t: "Say 'for now', so the link can change", step: 3, on: [],
      at: {"row": "k7Rm2Qx → festival.example/2026", "noor": "The poster", "cache": "Nothing yet"},
      say: "We could tell Noor's phone \"this has moved for good\". Then it would remember, and never ask again. Instead we say \"<b>for now</b>\". So it asks every time, and when Felix moves his page, the printed posters still work.",
      go: FORNOW,
      why: "What is printed can't change, so what is behind it must be able to.",
      tell: "I redirect with 302, so browsers keep asking.",
      m: ["Posters to print again", "0"] },
    { t: "Answer from a cache near Noor", on: ["near"],
      at: {"row": "k7Rm2Qx → festival.example/new", "noor": "The poster", "cache": "Nothing yet"},
      say: "Asking our servers far away takes time, and a popular link is asked thousands of times. So small servers in 200 cities, called <b>caches</b>, keep each answer for one minute. The first click fetches it, and the clicks after it get it from nearby.",
      go: NEAR,
      why: "Popular links are answered close by, and a change still arrives within a minute.",
      tell: "Servers close to users keep each answer for 60 seconds.",
      m: ["Questions from one city for 10,000 clicks", "1"] },
    { t: "Send her on first, count later", on: ["log", "stats"],
      at: {"row": "k7Rm2Qx → festival.example/new", "noor": "The poster", "cache": "k7Rm2Qx → new page, 60 s"},
      say: "Felix wants to know how often his link is clicked. Noor shouldn't wait for that. So the cache sends her on <b>first</b>, and only then puts a note about the click in a queue. The notes are added up every minute.",
      go: COUNT,
      why: "If counting breaks, the links still work.",
      tell: "Clicks go to a queue and are added up in bunches.",
      m: ["Time that Noor waits for it", "0 ms"] },
    { t: "A good page turns bad", on: ["check"],
      at: {"row": "b8Wq4Zt → a harmless page", "noor": "Nothing yet", "cache": "Nothing yet"},
      say: "A short link hides where it leads, and thieves like that. A page can be harmless when the link is made and dangerous in the evening. So it is checked again once many people click, and a bad link is blocked in every city within about 5 seconds.",
      go: CHECK,
      why: "One check at the start is not enough.",
      tell: "I check popular links again and block bad ones in every city.",
      m: ["Blocked everywhere after", "5 seconds"] },
    { t: "Two people want the same name", on: ["names"],
      at: {"row": "No /summer yet", "noor": "Nothing yet", "cache": "Nothing yet"},
      say: "Links are made in three parts of the world, called <b>regions</b>. Felix wants a link people can remember, /summer. In the same second, Mia in Sydney asks for it too. Random codes can be made anywhere, but a chosen name needs <b>one place</b> in the world that decides. Felix was first.",
      go: [
        { m: "felix>make:I'd like /summer, please", c: "Felix asks for a name of his own." },
        { m: "make>names:Give /summer to Felix, if free", c: "Every region asks the same single database." },
        { m: "names>make:Yes, it's yours", c: "Nobody had it." },
        { m: "make>links:Save summer → festival page", c: "The link is saved like any other.", see: { row: "summer → the festival page (Felix)" } },
        { m: "make!:Mia in Sydney asks for /summer", c: "She asks in the same second." },
        { m: "make>names:Give /summer to Mia, if free", c: "Her region asks the same database." },
        { m: "names!x:No, Felix has it", c: "So Mia picks another name, /summer-tickets." }],
      why: "One place decides, so a name can't get two owners.",
      tell: "Chosen names go through one database.",
      m: ["Owners of /summer", "1"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "code", short: "How to make a code", touch: ["make", "links"],
      ask: "Felix pastes a long address. How do you get to something short like k7Rm2Qx?",
      opts: [
        { t: "Work it out from the address, and take the first seven characters", red: ["make", "links"],
          go: [{ m: "make!:Calculated from the address: k7Rm2Qx", c: "The code is worked out from the address." },
            { m: "make>links:Save k7Rm2Qx", c: "It is saved." },
            { m: "make!:Mia asks for the same address", c: "The same input again." },
            { m: "make!x:Out comes the same code", c: "Two people now share one link." }],
          fx: "The same address always gives the same code, so nothing has to be drawn. But Felix and Mia then share one link. Whose clicks are these, and who may change it? And with billions of links, different addresses end up at the same seven characters, so you have to check anyway." },
        { t: "Count up, and write the number with letters and digits", red: ["make"],
          go: [{ m: "make!:Takes the next number", c: "Codes are handed out in order." },
            { m: "make>links:Save it as 9xTb3a", c: "The first link gets it." },
            { m: "make!:Takes the number after it", c: "Another link is made." },
            { m: "make>links:Save it as 9xTb3b", c: "It differs by one character." },
            { m: "links!x:Anybody can guess the next one", c: "Someone can walk through every link." }],
          fx: "No two links ever get the same code, and nothing has to be checked. But after 9xTb3a comes 9xTb3b, so anybody can walk through all our links. You can scramble the numbers with a secret, and give each server a block of them. But sooner or later a number turns into /summer, which somebody has chosen. So you have to check after all, and then drawing is simpler." },
        { t: "Draw seven random characters, and save them if they're still free", best: true,
          go: DRAW,
          fx: "With seven characters, there are 3.5 trillion codes. After five years, nine billion are in use, so 1 in 390 draws hits a taken one. The database refuses it, and we draw again. Any server can do that by itself, and nobody can guess the code of the next link." }
      ],
      beats: [
        "A code has to be unique and short enough to type. And it shouldn't tell anything about its neighbors.",
        "So I'd draw seven characters at random, and save them only if they're still free. That's one step in the database. 1 in 390 draws has to be repeated.",
        "It's one more character than I'd need with a counter. And random doesn't mean secret: whoever tries enough codes will find links.",
        "For links that are only used inside a company, I'd count up. That's shorter and simpler."
      ] },

    { id: "store", short: "Where nine billion links live", touch: ["links"],
      ask: "After five years, there are nine billion links, about 4.6 terabytes. A click knows the code, and needs the address. Where do they live?",
      opts: [
        { t: "In one Postgres database, like everything else", red: ["links"],
          go: [{ m: "redir>links:Find the row for k7Rm2Qx", c: "A click arrives." },
            { m: "links!:4.6 TB sits on one machine", c: "Everything is in one database." },
            { m: "links!x:Making a spare copy takes hours", c: "Upkeep of one huge machine is slow and risky." }],
          fx: "For the first billion links, that's just what I'd do, and an index finds a row among nine billion, too. But everything around it gets slow: a new copy takes hours, and so does a new index. If the machine fails, everything hangs on the second one until there's a third." },
        { t: "All of it in memory, because that's fastest", red: ["links"],
          go: [{ m: "redir>links:Find the row for k7Rm2Qx", c: "A click arrives." },
            { m: "links!:4.6 TB of memory is needed", c: "Every link is kept in memory." },
            { m: "links!x:Mostly for links nobody clicks", c: "Expensive space is filled with forgotten links." }],
          fx: "Nothing is faster. But memory costs many times as much as disks, and most links are hardly ever clicked after a few weeks. You'd keep billions of forgotten links in the most expensive place there is. And after a power cut, they have to come from somewhere." },
        { t: "In a store that finds a row by its key, and is split by the code", best: true,
          go: LOOKUP,
          fx: "Every click asks the same simple question, and it's never about two links at once. So nothing speaks against splitting. Random codes spread evenly over 16 machines, and each part has three copies. When there are more links, you add machines, and only some of the rows move." }
      ],
      beats: [
        "There's one question, asked millions of times a day: code in, address out.",
        "So I'd take a store that finds a row by its key, and splits itself by that key. Because the codes are random, no machine gets more than the others.",
        "Everything else gets harder. 'All links of Felix' would have to ask all 16 machines. So there's a second table, sorted by customer, which is filled a moment later from the store's own list of changes.",
        "With one billion links, I'd stay with Postgres. That's one thing less to learn."
      ] },

    { id: "type", short: "For now, or forever", touch: ["redir", "noor"],
      ask: "Noor's browser asks for k7Rm2Qx, and gets the real address. You can say it in two ways: 'it has moved for good' or 'it's there for now'. Which one do you send?",
      opts: [
        { t: "For good (301). Her browser may remember it", red: ["redir", "noor"],
          go: [{ m: "noor>redir:Where does k7Rm2Qx lead?", c: "Noor's first scan." },
            { m: "redir>noor:Moved for good: the old page", c: "This is the answer called 301." },
            { m: "noor!:Her phone remembers that", c: "It won't ask again." },
            { m: "felix>make:The page moved to a new address", c: "Felix changes it." },
            { m: "noor!x:She still lands on the old page", c: "We can't reach the memory in her phone." }],
          fx: "The fastest way for Noor: the next time, her browser may not even ask us. It also saves us work. But when Felix moves his page, her phone goes on opening the old one, and we can't reach it. And when she clicks a second time, nobody counts it. You can give a 301 a time limit, too. But then the advantage is gone, and 302 says what's true." },
        { t: "Show a page of our own, and pass her on after a moment", red: ["noor"],
          go: [{ m: "noor>redir:Where does k7Rm2Qx lead?", c: "A scan." },
            { m: "redir>noor:Here is a page with a script", c: "We send a whole page of our own." },
            { m: "noor!:Waits 3 seconds", c: "It passes her on after a moment." },
            { m: "noor!x:Chat previews stay empty", c: "Programs that read links get stuck there." }],
          fx: "There you can show advertising, count exactly, and warn about dangerous pages. But it's a whole page instead of one short line, and on a slow phone that takes seconds. And programs that read links, such as the preview in a chat, often don't get any further." },
        { t: "For now (302). Her browser asks again each time", best: true,
          go: FORNOW,
          fx: "Browsers don't keep this answer unless we tell them to. So Felix can change what's behind the link, even if it's printed on 20,000 posters. And each click is counted. It costs us one small request for each click, and Noor a short wait." }
      ],
      beats: [
        "A printed link can't be changed. So what's behind it has to be.",
        "I'd answer with 302: it's there for now. Browsers don't keep that, so every click comes to us, and a change works for everyone.",
        "That's more requests, and a short wait each time. And if we're down, even people who have clicked before get nowhere.",
        "If links could never be changed and nobody wanted numbers, I'd send 301."
      ],
      real: { t: "Bitly has decided the other way. Its help page says that it sends a 301, because it doesn't reuse or change its links. So it depends on what you promise your customers.", u: "https://support.bitly.com/hc/en-us/articles/230897368-How-does-a-shortened-link-work" } },

    { id: "near", short: "Close to the clicks",
      ask: "At the busiest moment, there are 29,000 clicks a second, from all over the world. And when a link is shown on TV, 10,000 a second come for this one alone. Who answers them?",
      opts: [
        { t: "Our own servers, for every click", red: ["links", "redir"],
          go: [{ m: "noor>redir:Where does k7Rm2Qx lead?", c: "A scan." },
            { m: "redir>links:Find the row for k7Rm2Qx", c: "Every click reads the database." },
            { m: "links!x:10,000 reads a second of one row", c: "A link shown on TV hits one machine." },
            { m: "noor!x:And Noor waits", c: "The answer is far away." }],
          fx: "Then every answer is up to date, and 16 machines can manage 29,000 a second if they're spread evenly. But for the link on TV, all of them ask the same machine for the same row. And somebody far from our servers waits a quarter of a second for each trip there and back." },
        { t: "Caches all over the world, which keep each answer for a day", red: ["redir", "noor"],
          go: [{ m: "felix>make:The page moved to a new address", c: "Felix changes it." },
            { m: "make>links:Change the row for k7Rm2Qx", c: "The database is right at once." },
            { m: "noor!:Her city's cache has yesterday's answer", c: "It may keep it for a day." },
            { m: "noor!x:She still lands on the old page", c: "The change doesn't reach her." }],
          fx: "Very fast, and our own servers have hardly anything to do. But when Felix changes the address, some cities still send people to the old page tomorrow. You can tell all 200 caches about each change. But if one of them misses the message, it stays wrong for a day, and nobody notices. With one minute, that repairs itself." },
        { t: "Caches in 200 cities, for one minute. When it's over, only one asks again", best: true,
          go: NEAR,
          fx: "A link that's clicked a lot is answered nearby, within 20 milliseconds. After a minute, one request fetches the answer again, and all the others wait for it. So even the link on TV causes at most 200 questions a minute, one for each city." }
      ],
      beats: [
        "A few links get most of the clicks, and they come from everywhere.",
        "So I'd keep the answers in caches close to people, for one minute. After that, only one request in each city goes to our servers, however many are waiting.",
        "A change needs up to a minute to arrive everywhere. And a link that's hardly ever clicked isn't in any cache, so its first click is slower.",
        "If a change had to work within a second, I'd send it to all caches, and not wait for the minute to end."
      ],
      real: { t: "Facebook has measured what it brings when only one may ask. In a test with values that many wanted at the same time, up to 17,000 questions a second reached the database. After only one server every ten seconds was allowed to fetch a value, it was 1,300.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "count", short: "Count the clicks",
      ask: "Felix wants to know how many people come from the posters, and when. There are 500 million clicks a day. How do you count them?",
      opts: [
        { t: "Write the click down first, and then send Noor on", red: ["near", "noor"],
          go: [{ m: "noor>near:Where does k7Rm2Qx lead?", c: "A click." },
            { m: "near!:Writes the click down first", c: "Noor has to wait for this." },
            { m: "near!x:The counting hangs", c: "Something is wrong with it." },
            { m: "noor!x:So Noor waits, and gets nowhere", c: "Counting has stopped the link." }],
          fx: "Then no click is ever missing. If somebody paid for each click, I'd think about it. A note on the cache's own disk isn't enough for that, because a disk can break. So every click waits for the counting. And when that's down, no link in the world works anymore. Suddenly, the counting is more important than the link." },
        { t: "Add one in the row of the link", red: ["links"],
          go: [{ m: "near>redir:One more click", c: "The cache passes on every click." },
            { m: "redir>links:Add one to the row of k7Rm2Qx", c: "The row is changed." },
            { m: "links!x:10,000 changes a second to one row", c: "The cache no longer protects the database." }],
          fx: "Easy to understand, and the number is always there. But the caches then have to pass on every single click, and that's just what they were meant to prevent. The link on TV changes one row 10,000 times a second. And you only know how many, and not when or from where." },
        { t: "Send Noor on, and then put a note into a queue", best: true,
          go: COUNT,
          fx: "First comes the answer, then a short note: which link, when, from which country. The notes are added up every minute. If the queue is down, the caches keep them for a while, and drop the oldest when they run out of room. The link works, even if nobody's counting." }
      ],
      beats: [
        "The link has to work. The number is nice to have. So the number must never stop the link.",
        "The cache sends Noor on, and puts a note into a queue afterwards. A program adds them up by link, hour and country.",
        "In a bad moment, some clicks are lost, and a note can arrive twice. For a report that's fine, and we say so.",
        "If an advertiser paid for each click, I'd save every note safely before the answer goes out, and take out the double ones later."
      ] },

    { id: "abuse", short: "Links that lie",
      ask: "1 in 1,000 new links leads to a page that steals passwords. That's 5,000 a day. What do you do about it?",
      opts: [
        { t: "Compare each new address with a list of known bad pages", red: ["make", "links"],
          go: [{ m: "make!:A thief makes a link", c: "Its page is not yet known to be bad." },
            { m: "make!:Is it on the list of bad pages? No", c: "The list only has pages reported before." },
            { m: "make>links:Save b8Wq4Zt", c: "The link works." },
            { m: "links!x:At night the page changes", c: "The list never notices." }],
          fx: "Do it, because it's cheap and stops the lazy ones. But the list only knows what somebody has already reported. And clever thieves wait: in the morning the page is harmless, and in the evening, after the e-mails have gone out, it asks for your password." },
        { t: "People report bad links, and somebody looks at each one", red: ["noor"],
          go: [{ m: "noor!:Types her password into a fake page", c: "She was tricked." },
            { m: "noor!:Reports the link", c: "Somebody has to look at the report." },
            { m: "links!:The link still works meanwhile", c: "Nothing has happened yet." },
            { m: "noor!x:300 others were tricked too", c: "Help came too late." }],
          fx: "People notice things that no program finds, so there should be a button for it. But before the first one reports a page, a few hundred may have typed in their password. And with 5,000 bad links a day, you need many people just to look at them." },
        { t: "Check when it's made, check again when many click, and block it everywhere at once", best: true,
          go: CHECK,
          fx: "Most links are hardly ever clicked, so a quick look at the start is enough. At 100 clicks, at 1,000 and so on, a program opens the page again, and at least once a day from then on. Otherwise a thief's script clicks 1,000 times, and the page changes after that. If it's bad, the code goes to all caches at once, and people see a warning." }
      ],
      beats: [
        "A link is a promise about a page that isn't ours, and that page can change at any time.",
        "So I'd check it when it's made, and again when it gets popular. A blocked code is marked in its row and sent to all 200 caches at once. One that misses the message hears it from the row, within a minute.",
        "Sometimes a good page gets blocked, and somebody's campaign stands still. So a person has to answer complaints quickly. And new customers start with few links a day. A clever page shows our program something harmless, so people can report it, too.",
        "If only our own staff could make links, the list of known bad pages would be enough."
      ] },

    { id: "names", short: "Two want the same name",
      ask: "New links are made in three regions of the world. Felix in Lisbon wants /summer. Mia in Sydney wants it, too, in the same second. Who gets it?",
      opts: [
        { t: "Each region decides for itself, and they compare notes later", red: ["make", "links"],
          go: [{ m: "make!:Lisbon says Felix has /summer", c: "Lisbon decides for itself." },
            { m: "make!:Sydney says Mia has /summer", c: "So does Sydney." },
            { m: "links!x:/summer now has two owners", c: "They find out only when the regions compare." }],
          fx: "Quick everywhere, and for random codes that's right, because two regions practically never draw the same one in the same second. But many people want /summer. A second later, two have it, and both have told their friends. Whoever loses it again is rightly angry." },
        { t: "All links are made in one region", red: ["make"],
          go: [{ m: "make!:All links are made in Lisbon", c: "One region does it for everyone." },
            { m: "make!x:Lisbon is down", c: "A failure in one place." },
            { m: "felix!x:Nobody can make a link anywhere", c: "Even random codes have stopped." }],
          fx: "Then there's only one truth, and nobody can argue. For a small service, I'd do just that. But if this region is down, nobody in the world can make a link, although 99 of 100 people only want a random code. And from Sydney, each one takes a quarter of a second longer." },
        { t: "Random codes anywhere. Chosen names in one place", best: true,
          go: [{ m: "felix>make:I'd like /summer, please", c: "Felix asks for a name." },
            { m: "make>names:Give /summer to Felix, if free", c: "One database decides." },
            { m: "names>make:Yes, it's yours", c: "Nobody had it." },
            { m: "make>links:Save summer → festival page", c: "The link is saved." },
            { m: "make>felix:Your link: short.example/summer", c: "Felix has his name." }],
          fx: "Each region's codes start with different characters, a third of the 62 for each, so two regions never draw the same one. Only a chosen name goes to one database, and whoever comes first gets it. The address is saved with the name, so a program can finish the link if a server crashes in between. And if a random code already looks like the name, the store refuses it." }
      ],
      beats: [
        "Where many people want the same thing, one place has to decide. Where nobody does, it doesn't have to.",
        "So random codes are made in each region, and copied to the others within seconds. A region that doesn't know a code asks the others before it says no. Only names that somebody has chosen go through one database, which gives each name away once.",
        "If that database is down, nobody can choose a name for a few minutes. Random codes still work, and that's what most people take.",
        "If all customers lived on one continent, I'd have one region, and this question wouldn't come up."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "down", t: "The place with all the links is down", red: ["links"],
      go: [{ m: "links!x:The database is gone for 20 minutes", c: "No region can reach it." },
        { m: "noor>near:Where does k7Rm2Qx lead?", c: "A click, as usual." },
        { m: "near>redir:My minute is over, ask again", c: "The cache wants a fresh answer." },
        { m: "redir>near:I can't find out right now", c: "The database doesn't respond." },
        { m: "near>noor:Use the answer from before", c: "An old answer beats an error." },
        { m: "make>felix:Please try again later", c: "New links have to wait." }],
      ask: "A wrong setting goes to all three regions at once. For 20 minutes, nobody can reach the store with the links. All over the world, people click on posters, and Felix wants to make a new link. What still works?",
      a: ["Clicks are more important than new links. For each new one there are a hundred clicks, and the links are printed on paper. So everything is arranged for them.",
          "Normally, a cache asks again after a minute. If nobody answers, it goes on using the old answer, for up to a day. Nearly always, that's still the right address, and even an old one is better than an error. Blocked codes stay blocked, because each cache has its own list of those.",
          "Links that nobody has clicked for a while aren't in any cache, so they don't work for these 20 minutes. New links have to wait, too. I could take them in and save them later. But then Felix prints a code that may turn out to be taken."],
      line: "An old answer is better than none. A promise you can't keep isn't." },
    { id: "reuse", t: "Somebody gives away old codes again", red: ["links", "noor"],
      go: [{ m: "links!:m4Tz9Lc had no clicks in 3 years", c: "It looks forgotten." },
        { m: "links!:So the code is set free", c: "To save space." },
        { m: "felix>make:Shorten a new page", c: "A new link is asked for." },
        { m: "make>links:Give it m4Tz9Lc", c: "The old code is used again." },
        { m: "noor!x:An old book now leads to a stranger", c: "The printed link changed its meaning." }],
      ask: "To save space, somebody has a good idea: links without a click for three years are deleted, and their codes are given out again. What happens?",
      a: ["Noor finds a link in an old book, and lands on a stranger's page. At best, that's confusing. At worst, somebody has collected such codes on purpose, because people trust a book.",
          "And there's no need for it. Of 3.5 trillion codes, nine billion are in use. That's a quarter of a percent. If they ever get scarce, new ones get eight characters.",
          "So a code is given out once, and never again. If somebody deletes a link, a mark stays behind: 'this link has ended'. That's a few bytes. And the check 'is it still free?' has to see that mark, or it doesn't help."],
      line: "A code that has been printed is taken forever.",
      real: { t: "Google wanted to switch off all links of its old service goo.gl in August 2025. More than 99% of them hadn't been used in a month. Still, three weeks before the date, Google changed its plan, and keeps the links that are in use.", u: "https://developers.googleblog.com/google-url-shortener-links-will-no-longer-be-available/" } },
    { id: "guess", t: "A program tries out millions of codes", red: ["near", "links"],
      go: [{ m: "near!:20,000 made-up codes a second", c: "A program is guessing." },
        { m: "near>redir:Where does a2Xk9Pq lead?", c: "The cache doesn't know, so it asks." },
        { m: "redir>links:Find the row for a2Xk9Pq", c: "The database is asked." },
        { m: "links!x:There is no such row", c: "All that work was for nothing." }],
      ask: "Somebody lets a program click on random codes, 20,000 a second. 1 in 390 is a real link. What do they find, and what does it cost you?",
      a: ["They find about 50 real links a second. Behind some of them is something that wasn't meant for everybody: a shared folder, an invitation, a bill. People believe that a link nobody knows is a secret.",
          "For us, each miss is expensive. The caches never keep a 'no', because somebody may make that link a minute later. So all questions reach the store. That's why each region keeps a Bloom filter, a very compact set of all codes, about 11 GB in memory. A new code goes in before Felix gets his link. For 99 of 100 wrong ones, all three regions say 'surely not', and nobody has to look.",
          "And there's a limit for each sender: after 20 different wrong codes in a minute, it has to wait. I don't limit clicks, because a whole mobile network can share one address. For links that should stay private, I'd offer codes with 20 characters, or a password. Seven characters are made for posters, and not for secrets."],
      line: "Hard to guess isn't the same as secret." },
    { id: "stolen", t: "Somebody steals Felix's account, and 20,000 posters lead to a trap", red: ["make", "links"],
      go: [{ m: "felix!:His password is stolen", c: "A thief is in his account." },
        { m: "felix>make:Point k7Rm2Qx somewhere else", c: "The thief changes the address." },
        { m: "make>links:Change the row for k7Rm2Qx", c: "Every poster now leads to the trap." },
        { m: "noor!x:Noor lands on a fake ticket shop", c: "She trusts the poster." },
        { m: "make>check:Check this changed link again", c: "Only a check of the new page can catch this." }],
      ask: "Links can be changed. That was a good thing, until somebody else is in Felix's account. In five minutes, all the posters lead to a copy of the ticket shop. What protects Noor?",
      a: ["What Felix can change, a thief can change, too. So changing a link that many people click on isn't like making a new one. It needs a second proof, such as a number on his phone. And he gets a message about each change at once.",
          "A changed link is also a new page. So it's checked again from the start, as if it had just been made, and a quick look isn't enough for one with thousands of clicks. For those, the old address stays in use until the check is done.",
          "And every change is kept: from where to where, when, and by whom. So 'back to yesterday' is one click, and we can say how many people clicked in the meantime. For a warning, that's the first thing Felix needs."],
      line: "What the owner can change, a thief can change, too." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "bots", q: "The numbers say 3,000 clicks, but only 900 people came to the page. What's wrong?",
      weak: "Nothing. The others closed the page too quickly.",
      strong: "Many clicks aren't from people. When somebody sends the link in a chat, the chat program opens it to show a preview. Mail programs open it to look for traps. So I'd note with each click what kind of program it was, and whether it only asked for the preview. The report then shows two numbers: 900 people, and 2,100 programs. It isn't exact, because some programs pretend to be a browser. I'd say so in the report, and not hide it. And I'd keep the raw notes for a month. Then I can count again when we've learned to recognize another program." },
    { id: "end", q: "Felix wants a link that stops working on Sunday at midnight. Where do you put that?",
      weak: "A program deletes it on Sunday at midnight.",
      strong: "The end time belongs in the row of the link. Whoever answers a click compares it with the clock. Then it's right even if no program runs at midnight. But the caches keep an answer for a minute, so the link would work a little too long. So we send them the end time as well, and they keep the answer until then at most. After that, Noor sees a page that says that the offer is over. The row stays, because the code must never be given to anybody else. And midnight needs a time zone. I'd ask Felix for his, and save the exact moment." },
    { id: "domain", q: "A big customer wants links with their own domain, such as go.shop.example. What changes?",
      weak: "We'd set up a separate system for them.",
      strong: "Not much, if I plan for it. The key is no longer just the code, but the domain and the code together. So /summer can exist once for each customer, and they can't take names away from each other. The customer points their domain to our caches, and we get a certificate for it, automatically, and renew it every few weeks. That renewal is the part that will break one day, so I'd watch it. There's also an advantage: if a thief gets one of our links blocked by the browsers, the customer's domain isn't affected. And if the customer leaves, they need a list of all their links." },
    { id: "fast", q: "How long does a click take, and what's the slowest part?",
      weak: "The database. So we make it faster.",
      strong: "The database is hardly involved. On a first click, the phone asks for the address of our domain, then it opens a secure connection, and that takes a few trips back and forth. If each trip takes 100 milliseconds, that's 300 to 400 before we've even heard which link it is. Our answer needs one more, and looking up the code a few milliseconds. That's why the caches are near people: a trip to the next city takes 10 milliseconds, and everything shrinks along with it. Then the phone does all of it again for the festival page, and we can't change that." },
    { id: "move", q: "You've started with Postgres. How do you move a billion links to the new store without a break?",
      weak: "At night. We switch off for a few hours and copy everything.",
      strong: "Links are printed on posters, so there's no night. I'd take five steps. First, Postgres saves each new link and each change together with a note, and a program carries the notes over. If I wrote to both, a crash could lose one. Then a program copies the old links, and never overwrites something newer. Then Postgres still answers each click, but 1 of 100 also asks the new store, and we compare. After a week without a difference, clicks move over: 1 percent, 10, 50, all. Postgres keeps getting all changes for a month, so we can go back. Comparing matters most, because it shows what you've forgotten." },
    { id: "same", q: "Felix shortens the same address twice. Does he get the same link or two?",
      weak: "The same one. It saves space.",
      strong: "Two, if he doesn't say anything else. A link isn't just an address. Perhaps one is for the posters and the other for the newsletter, and he wants to know which one brings more people. Space isn't an argument: 500 bytes cost nearly nothing. But there's another case. His program sends the request, the connection breaks, and it asks again. Then he'd have two by accident. So his program can send a number along, and if Felix asks twice with the same number, he gets the same answer. That way, both are right: two links if he wants two, and one if it was just a second try." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design in one region.",
      strong: "One Postgres with one table: code, address, owner, blocked or not. The code is the key, so a taken one is refused, and we draw again. FastAPI has two paths: make a link, and answer a click with 302. In front of it, I'd rent a CDN, caches around the world that keep answers for a minute and ask only once. It answers many clicks alone. So it sends us its list of clicks, and a Celery job adds them up. Each new address is compared with a list of known bad pages, and people can report one. There's only one region. That should last for the first billion links." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is the code?", "The short part at the end of the link, such as k7Rm2Qx. We keep a table that says which long address each code leads to."],
      ["What does the database row hold?", "The code, the long address, who owns it, and whether it is blocked."],
      ["What is a cache?", "A store of recent answers, close to the person asking. Ours forgets each answer after a minute."],
      ["What are 301 and 302?", "The two ways to send a browser elsewhere. 301 means moved for good, so it may remember. 302 means there for now, so it asks again."]
    ],
    clarify: [
      ["Which question matters most here?", "Whether a link's target may change. It decides what browsers and caches may remember."]
    ],
    size: [
      ["Which is harder, making links or clicking them?", "Clicking. There are about a hundred clicks for every new link."]
    ],
    decide: [
      ["Why not count up: 1, 2, 3?", "Then anybody can work out the next code and look through other people's links."]
    ],
    break: [
      ["What matters most when something fails?", "Clicks on links that are already printed. New links can wait."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"It is a lookup from a short code to a long address, read far more often than written.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Random codes. Answer \"for now\" and cache for a minute. Send the person on first, count afterwards."]
    ]
  }
});
}
