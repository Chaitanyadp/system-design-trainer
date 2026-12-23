// URL shortener. The format is described in CLAUDE.md.
{
// Codes use small letters, capital letters and digits: 62 characters.
const USED = v => v.news * 365 * v.years;
const TWO = n => n < 10 ? String(Number(n.toPrecision(2))) : ABOUT(n); // two digits, also below ten
const BIG = n => n >= 1e15 ? TWO(n / 1e15) + " quadrillion" : n >= 1e12 ? TWO(n / 1e12) + " trillion" : ABOUT(n);
const ONEIN = v => { const r = 62 ** v.len / USED(v); return r < 1 ? "" : "1 in " + (r < 10 ? r.toFixed(1) : BIG(r)); };

CASE({
  id: "shortener",
  name: "URL shortener",
  prompt: "Design a URL shortener: people paste a long address, get a short link, and everybody who clicks on it lands in the right place.",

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
    { id: "felix", k: "caller", c: 0, r: 0, t: ["Felix"], from: 0 },
    { id: "make", k: "service", c: 1.5, r: 0, t: ["Make", "links"], from: 0 },
    { id: "links", k: "store", c: 2.9, r: 1.05, t: ["Links"], from: 0 },
    { id: "noor", k: "caller", c: 0, r: 2.15, t: ["Noor"], from: 0 },
    { id: "redir", k: "service", c: 2.9, r: 2.15, t: ["Redirect", "service"], from: 0 },
    { id: "near", k: "store", c: 1.5, r: 2.15, t: ["Caches in", "200 cities"], from: 4 },
    { id: "log", k: "queue", c: 4.3, r: 2.15, t: ["Clicks"], from: 5 },
    { id: "stats", k: "store", c: 4.3, r: 1.05, t: ["Counts"], from: 5 },
    { id: "check", k: "service", c: 1.5, r: 1.05, t: ["Checks"], from: 6 },
    { id: "names", k: "store", c: 4.3, r: 0, t: ["Chosen", "names"], from: 7 }
  ],
  edges: [
    ["felix", "make"], ["make", "links", { r: "hv" }], ["noor", "redir", { to: 3 }], ["redir", "links"],
    ["noor", "near"], ["near", "redir"], ["near", "log", { r: "under", my: 342 }], ["log", "stats"],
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
  watch: [
    { t: "The same address, the same code", step: 0, on: ["felix", "make", "links", "noor", "redir"],
      go: ["felix>make:the festival program", "make!:fingerprint: k7Rm2Qx", "make>links:k7Rm2Qx", "make!:Mia, the same address", "make!x:the same code, too"],
      say: "Felix shortens the address of his festival program. The code is worked out from the address. Then Mia, who sells tickets, shortens the same page and gets the same link. Whose clicks are these, and who may change it?",
      m: ["Owners of this link", "2"] },
    { t: "Draw a code", step: 1, on: [],
      go: ["felix>make:the festival program", "make!:draws k7Rm2Qx", "make>links:k7Rm2Qx, if it's free", "links>make:done", "make>felix:short.example/k7Rm2Qx"],
      say: "Now each link gets seven random characters. There are 3.5 trillion possibilities, so nearly every draw hits a free one. If not, the database says so, and another one is drawn. Felix prints his link on 20,000 posters.",
      m: ["Codes taken after five years", "1 in 390"] },
    { t: "One question, one row", step: 2, on: [],
      go: ["noor>redir:k7Rm2Qx?", "redir>links:k7Rm2Qx?", "links!:machine 3 of 16", "links>redir:festival.example/2026"],
      say: "Noor scans the poster. A click asks only one question: what's behind this code? So the links are split over 16 machines by their code. Since the codes are random, each machine gets the same share.",
      m: ["Rows read for a click", "1"] },
    { t: "For now, and not forever", step: 3, on: [],
      go: ["redir>noor:for now: festival page", "felix>make:the page has moved", "make>links:k7Rm2Qx: new address", "noor>redir:k7Rm2Qx?", "redir>noor:for now: the new page"],
      say: "The answer says: for now, it's there. So Noor's browser asks again the next time. When Felix moves his page a week later, he changes one row, and all 20,000 posters lead to the right place.",
      m: ["Posters to print again", "0"] },
    { t: "Close to Noor", on: ["near"],
      go: ["noor>near:k7Rm2Qx?", "near>redir:I don't know it", "redir>links:k7Rm2Qx?", "redir>near:the new page", "near>noor:for now: the new page", "near!:remembers it for a minute"],
      say: "Now a cache in her city answers. It remembers each answer for one minute. When the festival is on TV, 10,000 people in her city click in the same second. The cache asks us once, and all the others wait for that one answer.",
      m: ["Questions to us for 10,000 clicks", "1"] },
    { t: "Send her on first, count later", on: ["log", "stats"],
      go: ["near>noor:for now: the new page", "near>log:k7Rm2Qx, 18:04, Portugal", "log>stats:1,000 clicks at once", "stats!:Felix: 412 today"],
      say: "Noor is already on the festival page when the cache writes its note: this link, 18:04, Portugal. The notes are added up every minute. If the counting stops working, nobody who clicks will ever notice.",
      m: ["Time that Noor waits for it", "0 ms"] },
    { t: "A page that changes at night", on: ["check"],
      go: ["make>check:new link b8Wq4Zt", "check!:harmless, for now", "stats!:b8Wq4Zt: 100 clicks", "check!x:asks for passwords", "check>links:b8Wq4Zt is blocked", "check>near:block b8Wq4Zt"],
      say: "Somebody else makes a link to a harmless page. In the evening, the page turns into a copy of a bank. After 100 clicks, it's checked again, and this time it's noticed. Seconds later, all 200 cities show a warning.",
      m: ["Blocked everywhere after", "5 seconds"] },
    { t: "Two want the same name", on: ["names"],
      go: ["felix>make:/summer, please", "make>names:summer, if it's free", "names>make:it's yours", "make>links:summer, if it's free", "make!:Mia in Sydney: /summer", "make>names:summer, if it's free", "names!x:no, Felix has it"],
      say: "For next year, Felix wants a link that people can remember: /summer. In the same second, Mia asks for it in Sydney. For chosen names, one place in the world decides. Felix was first, so Mia takes /summer-tickets.",
      m: ["Owners of /summer", "1"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "code", short: "How to make a code", touch: ["make", "links"],
      ask: "Felix pastes a long address. How do you get to something short like k7Rm2Qx?",
      opts: [
        { t: "Work it out from the address, and take the first seven characters", red: ["make", "links"],
          go: ["make!:fingerprint: k7Rm2Qx", "make>links:k7Rm2Qx", "make!:Mia, the same address", "make!x:the same code, too"],
          fx: "The same address always gives the same code, so nothing has to be drawn. But Felix and Mia then share one link. Whose clicks are these, and who may change it? And with billions of links, different addresses end up at the same seven characters, so you have to check anyway." },
        { t: "Count up, and write the number with letters and digits", red: ["make"],
          go: ["make!:the next number", "make>links:9xTb3a", "make!:and the next one", "make>links:9xTb3b", "links!x:everybody can count along"],
          fx: "No two links ever get the same code, and nothing has to be checked. But after 9xTb3a comes 9xTb3b, so anybody can walk through all our links. You can scramble the numbers with a secret, and give each server a block of them. But sooner or later a number turns into /summer, which somebody has chosen. So you have to check after all, and then drawing is simpler." },
        { t: "Draw seven random characters, and save them if they're still free", best: true,
          go: ["felix>make:the festival program", "make!:draws k7Rm2Qx", "make>links:k7Rm2Qx, if it's free", "links>make:done", "make>felix:short.example/k7Rm2Qx"],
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
          go: ["redir>links:k7Rm2Qx?", "links!:4.6 TB on one machine", "links!x:a new copy takes hours"],
          fx: "For the first billion links, that's just what I'd do, and an index finds a row among nine billion, too. But everything around it gets slow: a new copy takes hours, and so does a new index. If the machine fails, everything hangs on the second one until there's a third." },
        { t: "All of it in memory, because that's fastest", red: ["links"],
          go: ["redir>links:k7Rm2Qx?", "links!:4.6 TB of memory", "links!x:for links nobody clicks"],
          fx: "Nothing is faster. But memory costs many times as much as disks, and most links are hardly ever clicked after a few weeks. You'd keep billions of forgotten links in the most expensive place there is. And after a power cut, they have to come from somewhere." },
        { t: "In a store that finds a row by its key, and is split by the code", best: true,
          go: ["noor>redir:k7Rm2Qx?", "redir>links:k7Rm2Qx?", "links!:machine 3 of 16", "links>redir:festival.example/2026"],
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
          go: ["noor>redir:k7Rm2Qx?", "redir>noor:for good: the old page", "noor!:remembers that", "felix>make:the page has moved", "noor!x:still goes to the old one"],
          fx: "The fastest way for Noor: the next time, her browser may not even ask us. It also saves us work. But when Felix moves his page, her phone goes on opening the old one, and we can't reach it. And when she clicks a second time, nobody counts it. You can give a 301 a time limit, too. But then the advantage is gone, and 302 says what's true." },
        { t: "Show a page of our own, and pass her on after a moment", red: ["noor"],
          go: ["noor>redir:k7Rm2Qx?", "redir>noor:a page with a script", "noor!:3 seconds", "noor!x:chat previews stay empty"],
          fx: "There you can show advertising, count exactly, and warn about dangerous pages. But it's a whole page instead of one short line, and on a slow phone that takes seconds. And programs that read links, such as the preview in a chat, often don't get any further." },
        { t: "For now (302). Her browser asks again each time", best: true,
          go: ["noor>redir:k7Rm2Qx?", "redir>noor:for now: festival page", "felix>make:the page has moved", "make>links:k7Rm2Qx: new address", "noor>redir:k7Rm2Qx?", "redir>noor:for now: the new page"],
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
          go: ["noor>redir:k7Rm2Qx?", "redir>links:k7Rm2Qx?", "links!x:10,000 a second, one row", "noor!x:waits"],
          fx: "Then every answer is up to date, and 16 machines can manage 29,000 a second if they're spread evenly. But for the link on TV, all of them ask the same machine for the same row. And somebody far from our servers waits a quarter of a second for each trip there and back." },
        { t: "Caches all over the world, which keep each answer for a day", red: ["redir", "noor"],
          go: ["felix>make:the page has moved", "make>links:k7Rm2Qx: new address", "noor!:gets yesterday's answer", "noor!x:still goes to the old one"],
          fx: "Very fast, and our own servers have hardly anything to do. But when Felix changes the address, some cities still send people to the old page tomorrow. You can tell all 200 caches about each change. But if one of them misses the message, it stays wrong for a day, and nobody notices. With one minute, that repairs itself." },
        { t: "Caches in 200 cities, for one minute. When it's over, only one asks again", best: true,
          go: ["noor>near:k7Rm2Qx?", "near>redir:I don't know it", "redir>links:k7Rm2Qx?", "redir>near:the new page", "near>noor:for now: the new page", "near!:remembers it for a minute"],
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
          go: ["noor>near:k7Rm2Qx?", "near!:writes down the click", "near!x:the counter hangs", "noor!x:waits"],
          fx: "Then no click is ever missing. If somebody paid for each click, I'd think about it. A note on the cache's own disk isn't enough for that, because a disk can break. So every click waits for the counting. And when that's down, no link in the world works anymore. Suddenly, the counting is more important than the link." },
        { t: "Add one in the row of the link", red: ["links"],
          go: ["near>redir:one more click", "redir>links:k7Rm2Qx: plus one", "links!x:10,000 a second, one row"],
          fx: "Easy to understand, and the number is always there. But the caches then have to pass on every single click, and that's just what they were meant to prevent. The link on TV changes one row 10,000 times a second. And you only know how many, and not when or from where." },
        { t: "Send Noor on, and then put a note into a queue", best: true,
          go: ["near>noor:for now: the new page", "near>log:k7Rm2Qx, 18:04, Portugal", "log>stats:1,000 clicks at once", "stats!:Felix: 412 today"],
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
          go: ["make!:a thief's new link", "make!:on the list? no", "make>links:b8Wq4Zt", "links!x:the page changes at night"],
          fx: "Do it, because it's cheap and stops the lazy ones. But the list only knows what somebody has already reported. And clever thieves wait: in the morning the page is harmless, and in the evening, after the e-mails have gone out, it asks for your password." },
        { t: "People report bad links, and somebody looks at each one", red: ["noor"],
          go: ["noor!:typed in her password", "noor!:tells us about it", "links!:still works", "noor!x:and so did 300 others"],
          fx: "People notice things that no program finds, so there should be a button for it. But before the first one reports a page, a few hundred may have typed in their password. And with 5,000 bad links a day, you need many people just to look at them." },
        { t: "Check when it's made, check again when many click, and block it everywhere at once", best: true,
          go: ["make>check:new link b8Wq4Zt", "check!:harmless, for now", "stats!:b8Wq4Zt: 100 clicks", "check!x:asks for passwords", "check>links:b8Wq4Zt is blocked", "check>near:block b8Wq4Zt"],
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
          go: ["make!:Lisbon: Felix has it", "make!:Sydney: Mia has it", "links!x:two owners of /summer"],
          fx: "Quick everywhere, and for random codes that's right, because two regions practically never draw the same one in the same second. But many people want /summer. A second later, two have it, and both have told their friends. Whoever loses it again is rightly angry." },
        { t: "All links are made in one region", red: ["make"],
          go: ["make!:Lisbon, for the whole world", "make!x:Lisbon is down", "felix!x:no links, anywhere"],
          fx: "Then there's only one truth, and nobody can argue. For a small service, I'd do just that. But if this region is down, nobody in the world can make a link, although 99 of 100 people only want a random code. And from Sydney, each one takes a quarter of a second longer." },
        { t: "Random codes anywhere. Chosen names in one place", best: true,
          go: ["felix>make:/summer, please", "make>names:summer, if it's free", "names>make:it's yours", "make>links:summer, if it's free", "make>felix:short.example/summer"],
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
      go: ["links!x:down for 20 minutes", "noor>near:k7Rm2Qx?", "near>redir:the minute is over", "redir>near:can't ask right now", "near>noor:the answer from before", "make>felix:please try again later"],
      ask: "A wrong setting goes to all three regions at once. For 20 minutes, nobody can reach the store with the links. All over the world, people click on posters, and Felix wants to make a new link. What still works?",
      a: ["Clicks are more important than new links. For each new one there are a hundred clicks, and the links are printed on paper. So everything is arranged for them.",
          "Normally, a cache asks again after a minute. If nobody answers, it goes on using the old answer, for up to a day. Nearly always, that's still the right address, and even an old one is better than an error. Blocked codes stay blocked, because each cache has its own list of those.",
          "Links that nobody has clicked for a while aren't in any cache, so they don't work for these 20 minutes. New links have to wait, too. I could take them in and save them later. But then Felix prints a code that may turn out to be taken."],
      line: "An old answer is better than none. A promise you can't keep isn't." },
    { id: "reuse", t: "Somebody gives away old codes again", red: ["links", "noor"],
      go: ["links!:no clicks in three years", "links!:m4Tz9Lc is free again", "felix>make:a new page", "make>links:m4Tz9Lc", "noor!x:an old book, a strange page"],
      ask: "To save space, somebody has a good idea: links without a click for three years are deleted, and their codes are given out again. What happens?",
      a: ["Noor finds a link in an old book, and lands on a stranger's page. At best, that's confusing. At worst, somebody has collected such codes on purpose, because people trust a book.",
          "And there's no need for it. Of 3.5 trillion codes, nine billion are in use. That's a quarter of a percent. If they ever get scarce, new ones get eight characters.",
          "So a code is given out once, and never again. If somebody deletes a link, a mark stays behind: 'this link has ended'. That's a few bytes. And the check 'is it still free?' has to see that mark, or it doesn't help."],
      line: "A code that has been printed is taken forever.",
      real: { t: "Google wanted to switch off all links of its old service goo.gl in August 2025. More than 99% of them hadn't been used in a month. Still, three weeks before the date, Google changed its plan, and keeps the links that are in use.", u: "https://developers.googleblog.com/google-url-shortener-links-will-no-longer-be-available/" } },
    { id: "guess", t: "A program tries out millions of codes", red: ["near", "links"],
      go: ["near!:20,000 odd codes a second", "near>redir:a2Xk9Pq? I don't know it", "redir>links:a2Xk9Pq?", "links!x:asked for nothing"],
      ask: "Somebody lets a program click on random codes, 20,000 a second. 1 in 390 is a real link. What do they find, and what does it cost you?",
      a: ["They find about 50 real links a second. Behind some of them is something that wasn't meant for everybody: a shared folder, an invitation, a bill. People believe that a link nobody knows is a secret.",
          "For us, each miss is expensive. The caches never keep a 'no', because somebody may make that link a minute later. So all questions reach the store. That's why each region keeps a Bloom filter, a very compact set of all codes, about 11 GB in memory. A new code goes in before Felix gets his link. For 99 of 100 wrong ones, all three regions say 'surely not', and nobody has to look.",
          "And there's a limit for each sender: after 20 different wrong codes in a minute, it has to wait. I don't limit clicks, because a whole mobile network can share one address. For links that should stay private, I'd offer codes with 20 characters, or a password. Seven characters are made for posters, and not for secrets."],
      line: "Hard to guess isn't the same as secret." },
    { id: "stolen", t: "Somebody steals Felix's account, and 20,000 posters lead to a trap", red: ["make", "links"],
      go: ["felix!:his password is stolen", "felix>make:k7Rm2Qx: a new address", "make>links:k7Rm2Qx: a new address", "noor!x:lands on the wrong page", "make>check:an old link, a new page"],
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
  ]
});
}
