// Web crawler. The format is described in CLAUDE.md.
{
// A page is 100 KB on the way and 20 KB stored. One fetch takes about a second. A machine keeps at most 1,000 fetches open and takes 40 MB a second.
const RATE = v => v.pages / (v.days * 86400);
const MACH = v => Math.max(1, Math.ceil(RATE(v) / 1000), Math.ceil(RATE(v) * v.kb / 1000 / 40));
const tb = x => x < 1 ? ABOUT(Math.max(1, Math.round(x * 1000))) + " GB" : x < 1000 ? ABOUT(x) + " TB" : ABOUT(x / 1000) + " PB";

CASE({
  id: "crawler",
  name: "Web crawler",
  prompt: "Design a web crawler for a search engine: it finds and fetches billions of pages, brings changed ones up to date, and doesn't get in any website's way.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many pages, and in how much time?", key: true,
      a: "10 billion in 30 days.",
      why: "That's about 4,000 a second. It decides nearly everything about the size." },
    { q: "How many websites are they on?", key: true,
      a: "About 100 million. Some have 10 pages, a few have 100 million.",
      why: "Each site only wants to be visited slowly. So the work has to be sorted by site, and not by page." },
    { q: "How fresh do pages have to be?", key: true,
      a: "News within minutes. A page from 2009 that never changes, once in a few months.",
      why: "So 'fetch everything once a month' is wrong twice: too slow for news, and wasted on the rest." },
    { q: "What do we do with the pages?", key: true,
      a: "They go into a search index. And other teams want to work with them, too.",
      why: "So fetching and reading should be separate. Nobody wants to fetch 10 billion pages again because a program had a mistake." },
    { q: "What do websites expect from us?", key: true,
      a: "That we keep to their robots.txt, a file that says what crawlers should leave alone. That we say who we are, and don't slow them down.",
      why: "These aren't laws of physics, but without them we're blocked within a week." },
    { q: "Do we need pictures and videos?", key: false,
      a: "No, only the text of the pages.",
      why: "Good to know. It would be a hundred times as much data." },
    { q: "Do we have to log in anywhere?", key: false,
      a: "No, only what everybody can see.",
      why: "That keeps you out of a lot of trouble." },
    { q: "Where do we begin?", key: false,
      a: "With a list of a million well-known addresses.",
      why: "Everything else is found through links. The start matters less than people think." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "It's not the speed, it's the waiting",
    intro: "4,000 pages a second is no problem for a few machines. But each single website only wants to see you now and then. Move the days.",
    inputs: [
      { k: "pages", label: "Pages", min: 1000000, max: 100000000000, step: 1000000, val: 10000000000, f: v => ABOUT(v) },
      { k: "days", label: "Days for all of them", min: 1, max: 90, step: 1, val: 30, f: v => String(v) },
      { k: "kb", label: "Size of a page, in KB", min: 10, max: 1000, step: 10, val: 100, f: v => String(v) }
    ],
    out: [
      { f: v => ABOUT(Math.max(1, Math.round(RATE(v)))), t: "pages to fetch each second" },
      { f: v => tb(v.pages * v.kb / 5 / 1e9), t: "to store, pressed to a fifth" },
      { f: v => MACH(v) === 1 ? "1 machine" : N(MACH(v)) + " machines", t: "to fetch them, with 40 MB a second each" }
    ],
    say: v => `${ABOUT(v.pages)} pages in ${v.days === 1 ? "one day" : v.days + " days"} are about ${ABOUT(Math.max(1, Math.round(RATE(v))))} a second. With ${v.kb} KB each, that's ${RATE(v) * v.kb / 1000 < 1 ? "less than 1" : ABOUT(RATE(v) * v.kb / 1000)} MB a second. ${MACH(v) === 1 ? "One machine manages" : N(MACH(v)) + " machines manage"} that. Pressed to a fifth, the pages need ${tb(v.pages * v.kb / 5 / 1e9)}. So the machines aren't the problem. The problem is politeness: if I wait 5 seconds between two visits to the same site, I get at most ${ABOUT(v.days * 86400 / 5)} pages from it in that time. A site with 100 million pages would need ${ABOUT(Math.max(1, Math.round(1e8 * 5 / 86400 / 365)))} years. So I have to choose which pages are worth it.`,
    more: v => [
      `A fetch takes about a second, mostly waiting. So about ${ABOUT(Math.max(1, Math.round(RATE(v))))} connections are open at the same time, always to different sites.`,
      `Each page has about 50 links. That's ${ABOUT(Math.max(1, Math.round(RATE(v) * 50)))} addresses a second to look up: do we know this one already?`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "list", k: "queue", c: 0, r: 1, t: ["One long", "list"], from: 0, to: 0 },
    { id: "fetch", k: "worker", c: 1.4, r: 1, t: ["Fetchers"], from: 0 },
    { id: "web", k: "vendor", c: 1.4, r: 0, t: ["Websites"], from: 0 },
    { id: "front", k: "queue", c: 0, r: 1, t: ["A line for", "each site"], from: 1 },
    { id: "pages", k: "store", c: 2.8, r: 1, t: ["Raw pages"], from: 2 },
    { id: "parse", k: "worker", c: 4.2, r: 1, t: ["Readers"], from: 2 },
    { id: "index", k: "vendor", c: 5.6, r: 1, t: ["Search", "index"], from: 2 },
    { id: "seen", k: "store", c: 4.2, r: 2.15, t: ["Known", "addresses"], from: 3 },
    { id: "split", k: "service", c: 2.1, r: 2.15, t: ["Sorter", "by site"], from: 4 },
    { id: "same", k: "store", c: 4.2, r: 0, t: ["Finger-", "prints"], from: 5 },
    { id: "plan", k: "service", c: 0, r: 0, t: ["Planner"], from: 7 }
  ],
  edges: [
    ["list", "fetch", { to: 0 }], ["fetch", "web"], ["front", "fetch"], ["fetch", "pages"], ["pages", "parse"], ["parse", "index"],
    ["parse", "front", { r: "under", my: 338, from: 2, to: 2 }],
    ["parse", "seen"], ["seen", "front", { r: "hv", from: 3, to: 3 }], ["seen", "split"], ["split", "front", { r: "hv" }],
    ["parse", "same"], ["plan", "front"], ["same", "plan", { r: "over", my: -6 }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    fetch: { job: "Take the next address that's due, fetch the page, and store it. Each fetcher keeps hundreds of connections open, all to different sites. Each request says who we are, with a contact address.",
      gone: "The addresses it was working on come back into their lines after a minute, and another one takes them.", hurts: ["pages"] },
    web: { job: "100 million websites. One of them belongs to Ada's bakery. It has 40 pages, and runs on a small, cheap server." },
    front: { job: "A line of addresses for each site, with its robots.txt and a time before which nobody may go there. Among the sites that are due, the most important page goes first. Saved on disk, because it's months of work.",
      gone: "The sites of this machine aren't visited until another one has taken over their lines from the saved copy.", hurts: ["fetch"] },
    pages: { job: "Every page just as it came, with date and address. Nothing is changed here.",
      gone: "Fetchers stop, because a page that isn't stored would have to be fetched again.", hurts: ["parse"] },
    parse: { job: "Read the stored pages: text for the index, links for the crawler. If they have a mistake, they're simply run again.",
      gone: "Pages pile up in storage. When readers are back, they catch up. Meanwhile no new links are found.", hurts: ["index", "seen"] },
    index: { job: "Another team's system. It makes pages searchable." },
    seen: { job: "All addresses that we know, about 50 billion, as short numbers of 8 bytes each. A new link that's in here already goes no further.",
      gone: "New links wait. Known pages are still brought up to date.", hurts: ["split"] },
    split: { job: "Works out from the site's name which machine looks after it. So all addresses of a site end up in the same place. Its list of who looks after what is on three machines, which decide by majority.",
      gone: "One of the three may fail. If two are gone, new addresses wait. And after 30 seconds the visits stop, too, because nobody renews the machines' permission for their sites.", hurts: ["front"] },
    same: { job: "A fingerprint of 64 bits for each page's text. Similar texts have similar fingerprints. And for each address an exact checksum, which shows whether the page has changed.",
      gone: "Copies aren't noticed for a while, and get into the index. They're sorted out later.", hurts: ["index"] },
    plan: { job: "Decides when a page is visited again, and how many pages a site is worth. It learns from how often something had changed.",
      gone: "What's in the lines is still fetched. After a day or two, there's nothing new that's due.", hurts: ["front"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Follow every link", step: 0, on: ["list", "fetch", "web"],
      go: ["list>fetch:Ada's bakery, page 1", "fetch>web:page 1", "web>fetch:page 1, with 40 links", "fetch>list:40 links of the bakery", ["list>fetch:page 2", "list>fetch:page 3", "list>fetch:page 4"], "web!x:Ada's server gives up"],
      say: "Fetch a page, put its links at the end of the list, take the next one. But 40 links of Ada's bakery are next to each other in there. Forty fetchers knock on her door at once, and her small server falls over.",
      m: ["Visits to Ada at once", "40"] },
    { t: "One at a time, please", step: 1, on: ["front"], off: ["list"],
      go: ["front!:bakery: due at 10:00:05", "front>fetch:bakery, page 2", "fetch!:robots.txt allows it", "fetch>web:bakery, page 2", "web>fetch:page 2, took 0.5 s", "fetch>front:next one in 5 seconds"],
      say: "Now each site has a line of its own, and only one fetcher at a time may be there. How long we wait afterwards depends on the site: ten times as long as the last page took. A slow server gets more rest.",
      m: ["Visits to Ada", "1 every 5 seconds"] },
    { t: "First store, then read", step: 2, on: ["pages", "parse", "index"],
      go: ["fetch>web:bakery, page 3", "web>fetch:page 3", "fetch>pages:just as it is", "pages>parse:page 3", "parse>index:rye bread, open till 6", "parse>front:3 new links"],
      say: "The fetcher only stores the page. Others read it later: text for the search, links for us. When we find a mistake in our reading program after a month, we run it again over the stored pages, and nobody has to visit Ada again.",
      m: ["Pages to fetch again after a mistake", "0"] },
    { t: "Haven't we been here?", step: 3, on: ["seen"],
      go: ["parse>seen:Bakery.example/bread?ad=5", "seen!:clean: bakery.example/bread", "seen!:know that already", "parse>seen:bakery.example/jobs", "seen>front:new: /jobs"],
      say: "200,000 links are found every second, and nearly all of them are known. First, each address is cleaned up, because the same page has many spellings. Then we look it up. Only what's really new gets into a line.",
      m: ["New ones in 100 links", "about 2"] },
    { t: "Each site has a home", step: 4, on: ["split"],
      go: ["seen>split:new: bakery.example/jobs", "split!:bakery.example: machine 12", "split>front:for machine 12", "front!:machine 12 knows the clock"],
      say: "There are many crawling machines. If two of them had pages of the bakery, both would think that they're being polite. So the site's name decides which machine looks after it. That machine alone keeps the line and the clock.",
      m: ["Machines that visit Ada", "1"] },
    { t: "The same text, at 200 addresses", step: 5, on: ["same"],
      go: ["pages>parse:a recipe, at site 1", "parse>same:fingerprint 9f3c...", "same!:new", "pages>parse:the same one, at site 2", "parse>same:9f3d...: 1 bit differs", "parse!:a copy: keep one"],
      say: "A recipe for rye bread is on 200 websites, each with other advertisements around it. The text gets a fingerprint: 64 bits, and similar texts have similar bits. If at most three differ, it's a copy. Only one gets into the index.",
      m: ["In the index", "1 of 200"] },
    { t: "A calendar without an end", step: 6, on: [],
      go: ["fetch>web:bakery: courses, May 2031", "web>fetch:nothing. Next month?", "parse!:the 60th empty page", "front!:?month= has to wait", "front!:bakery: 100 visits left", "front>fetch:a page that's worth it"],
      say: "Ada's website has a calendar with a button: next month. It never ends. Each page is new, and each is empty. So each site gets a budget of pages. It grows with what's useful, and empty pages make it shrink.",
      m: ["Years of empty calendar", "5, not 5,000"] },
    { t: "When do we come back?", on: ["plan"],
      go: ["plan>front:news page: every 8 min", "front>fetch:news page", "fetch>web:changed since 10:05?", "web>fetch:no", "plan!:then in 12 minutes", "same>plan:bakery: same text", "plan>front:bakery: in 3 weeks"],
      say: "A news page changes every few minutes, and Ada's opening hours once a year. If a page has changed since the last visit, we come sooner next time. If not, later. And we ask politely: only send it if it's new.",
      m: ["Useful visits, once the rhythm fits", "about 4 in 10"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "line", short: "Who's next",
      ask: "There are millions of addresses to visit. 40 of them belong to Ada's bakery. In which order do you take them?",
      opts: [
        { t: "One long list: whoever is found first is fetched first", red: ["list", "web"],
          go: ["fetch>list:40 links of the bakery", ["list>fetch:page 2", "list>fetch:page 3", "list>fetch:page 4"], ["fetch>web:page 2", "fetch>web:page 3", "fetch>web:page 4"], "web!x:Ada's server gives up"],
          fx: "It's fair, and it can't be simpler. For your own website, it's enough. But links on a page usually lead to the same site. So they're next to each other in the list, and many fetchers take them at the same moment. Ada's server falls over, and she blocks us." },
        { t: "One list. Before each visit, look whether somebody was just there", red: ["list", "fetch"],
          go: ["list>fetch:bakery, page 2", "fetch!:was there 1 s ago", "fetch>list:back in the list", "list>fetch:bakery, page 3", "fetch!x:nothing but moving around"],
          fx: "Now Ada has her peace, and with a hundred sites I'd do it this way. But a large shop has millions of addresses in the list, one after the other. Fetchers take one, put it back, take the next, put it back. They're busy all day, and hardly fetch anything." },
        { t: "A line for each site, and a clock that says when it's due", best: true,
          go: ["front!:bakery: due at 10:00:05", "front>fetch:bakery, page 2", "fetch!:robots.txt allows it", "fetch>web:bakery, page 2", "web>fetch:page 2, took 0.5 s", "fetch>front:next one in 5 seconds"],
          fx: "Fetchers don't ask for the next address, but for the next site that's due. While one is there, nobody else can get this site. Afterwards, it's due again after ten times as long as the page took, but at least a second. A fetch is given up after 30 seconds. If a fetcher dies, its site is free again after a minute. Usually, far more sites are due than we can visit: one round through all 100 million takes seven hours. So the most important page goes first, and waiting makes a page more important." }
      ],
      beats: [
        "The scarce thing isn't my computers. It's the patience of each website. So the order has to follow the sites.",
        "Each site has a line, and a time when it's due. Among the sites that are due, the most important page goes first. One fetcher for each site.",
        "That's 100 million lines to look after, although only about 20,000 sites are busy at the same time. And large sites take very long.",
        "If I only crawled our own servers, one list would do, and I'd go as fast as they can take it."
      ],
      real: { t: "A textbook from Stanford describes how the crawler Mercator did it: lines for importance in front, and behind them a line for each site. As a rule of thumb, it waits about ten times as long as the last page took.", u: "https://nlp.stanford.edu/IR-book/html/htmledition/the-url-frontier-1.html" } },

    { id: "store", short: "Fetch and read",
      ask: "A page has arrived. Now somebody has to find the text and the links in it. Who does that, and when?",
      opts: [
        { t: "The fetcher, right away. Only text and links are kept", red: ["fetch", "web"],
          go: ["fetch>web:bakery, page 3", "fetch!:text and links", "fetch!:the page is thrown away", "fetch!x:a month later: a mistake", "fetch>web:10 billion pages, again"],
          fx: "It saves a lot of space and one step. If you only want one number from each page, I'd do it. But every program that reads web pages has mistakes, because the pages have them, too. If you find one after a month, the originals are gone. You'd have to visit 100 million sites again, and it takes another month." },
        { t: "The fetcher reads it, and also keeps the page", red: ["fetch"],
          go: ["fetch>web:bakery, page 3", "fetch!:a strange page: 9 seconds", "fetch!:400 others have to wait", "fetch!x:crashes, all 400 are lost"],
          fx: "Then you can correct mistakes later. But fetching is waiting, and reading is work. A fetcher has about 400 connections open. If one page is so odd that reading takes nine seconds or crashes the program, that hits all the others. A separate program on the same machine would solve that. But you still can't add machines for one without the other, and whenever you read everything again, fetching gets slower." },
        { t: "The fetcher only stores it. Others read it from there", best: true,
          go: ["fetch>web:bakery, page 3", "web>fetch:page 3", "fetch>pages:just as it is", "pages>parse:page 3", "parse>index:rye bread, open till 6", "parse>front:3 new links"],
          fx: "The page is stored as it came. Then a note goes into a queue: there's something to read. Only when both are saved does the fetcher report the visit as done. If it dies in between, the page is fetched once more. If a reader crashes, the page comes back, and after three times it's set aside. Other teams read the same pages, for other things. 200 TB is a lot, but it's cheap storage." }
      ],
      beats: [
        "Fetching is slow and annoys others. Reading is quick and can be repeated. So I don't want to mix them.",
        "Fetchers only store the raw page. Readers work through that, and can start again whenever the program gets better.",
        "Each version of all pages that I keep needs 200 TB. And new links are found a minute later, because the page waits in between.",
        "If the pages were our own and easy to get again, I'd read them right away and not keep them."
      ] },

    { id: "seen", short: "Do we know it?",
      ask: "Readers find 200,000 links a second. For each, you have to know whether it's new. We already know 50 billion addresses. How do you check?",
      opts: [
        { t: "Ask the database for each link", red: ["parse", "front"],
          go: ["parse!:200,000 links a second", "parse>front:known? known? known?", "front!x:200,000 disk trips", "front!:visits have to wait"],
          fx: "It's exact, and with a few million addresses it's the right way. Fast disks, spread over all machines, could even manage it here. But it's 200,000 single trips a second, to the same disks that hold the lines. And most are wasted: 98 of 100 answers are 'we know it', and many ask for the same address, because every page of a site links to its home page." },
        { t: "Keep them all in memory, in a small filter that says 'perhaps' or 'surely not'", red: ["parse", "index"],
          go: ["parse!:/jobs: perhaps known", "parse!:then leave it out", "parse!x:/jobs was new", "index!x:it's never found"],
          fx: "50 billion addresses need only about 60 GB that way, and it's very fast. If a few missing pages don't matter, that's enough. But 'perhaps' also comes for new addresses, for one in a hundred. Those pages would never be visited, and nobody would find out. Twice the memory makes it one in ten thousand, but those are still lost for good. The home page of a new company may be one of them." },
        { t: "Clean up the address. Then the filter, and only for 'perhaps' a look at the disk, many at once", best: true,
          go: ["parse>seen:Bakery.example/bread?ad=5", "seen!:clean: bakery.example/bread", "seen!:know that already", "parse>seen:bakery.example/jobs", "seen>front:new: /jobs"],
          fx: "First, one spelling for each page. Whether '?ad=5' can go, we learn for each site: fetch with and without it, and compare the texts. 'Surely not' is always true, so a new page gets into a line at once. But 98 of 100 links are known, and get 'perhaps'. Repeats and the most popular addresses are sorted out in memory. The rest is collected for a minute, sorted, and compared in one go with the sorted list on the disk. An address only counts as known once it's in its line, so a crash in between loses nothing. And a line takes each address only once." }
      ],
      beats: [
        "Nearly all links lead to something we know. So the common case has to be cheap, and the rare case must not be wrong.",
        "I'd bring each address into one form first. What a filter in memory calls surely new goes into a line at once. The rest waits a minute and is looked up on disk, many together.",
        "One new page in a hundred looks known to the filter, and waits that minute, too. And cleaning up can go too far: sometimes the part after the question mark does make it another page.",
        "As short numbers, all 50 billion need 400 GB. If the machines had that much memory to spare, I'd keep them there, without a filter."
      ] },

    { id: "home", short: "Many machines",
      ask: "You need 10 machines, and take 12, so that two may fail. How do you share the addresses between them?",
      opts: [
        { t: "Whoever has time takes the next one", red: ["front", "web"],
          go: [["front>fetch:machine 1: bakery, p. 5", "front>fetch:machine 9: bakery, p. 6"], ["fetch>web:page 5", "fetch>web:page 6"], "fetch!:both think they're alone", "web!x:12 polite machines"],
          fx: "Nobody is ever idle, and if one fails, the others just go on. For work that has nothing to do with each other, it's best. But each machine only knows its own visits to Ada. Twelve machines that each wait five seconds come every half second together. They could ask one shared clock before each visit, and 4,000 questions a second aren't many. But then every machine needs every site's robots.txt and network address, and if the clock is away, all twelve stop." },
        { t: "The page's address decides", red: ["front", "fetch"],
          go: ["parse!:/bread: machine 3", "parse!:/jobs: machine 8", "parse!:/cakes: machine 11", "front!x:the bakery is everywhere"],
          fx: "A formula makes a number from the address, so nobody has to ask, and it's spread evenly. For the pages in storage, that's just right. But the 40 pages of the bakery end up on 12 machines again. Politeness needs one place that knows about all visits to a site." },
        { t: "The site's name decides", best: true,
          go: ["seen>split:new: bakery.example/jobs", "split!:bakery.example: machine 12", "split>front:for machine 12", "front!:machine 12 knows the clock"],
          fx: "All addresses of a site are on one machine, with their line, their clock and their robots.txt. The machine only has to look at its own list. The names are divided into thousands of groups, and the sorter has a list of which machine has which group. If a machine fails, only its groups move, and the others take them over from the saved lines. A site is then visited a little later, or one page twice, and that does no harm." }
      ],
      beats: [
        "Politeness only works if one place knows about all visits to a site. So a site may not be split up.",
        "The site's name decides which machine looks after it. That one has the line, the clock and the site's rules.",
        "Sites aren't equally large. One machine may get two giants. But politeness limits those anyway, so it's about thousands of small ones, and they even out.",
        "If all pages came from one giant site that allows it, I'd split by address, and share its limit."
      ] },

    { id: "copies", short: "The same again",
      ask: "The same recipe is on 200 websites, with other advertisements and another date each time. How do you notice?",
      opts: [
        { t: "A checksum for each page. If it's the same, it's a copy", red: ["parse", "index"],
          go: ["parse!:site 1: checksum 7a10...", "parse!:site 2: checksum e4c2...", "parse!:one date is different", "parse>index:the recipe, 200 times", "index!x:10 times the same result"],
          fx: "It costs nothing, and finds exact copies, such as the same page with and without 'www'. I'd keep it as a first step. But if only one letter is different, the checksum is a completely different one. And there's always something: the date, an advertisement, 'you're visitor 5,012'." },
        { t: "Compare each text with those we have, word by word", red: ["parse"],
          go: ["parse!:compare with page 1", "parse!:compare with page 2", "parse!:9,999,999,998 to go", "parse!x:3 hours for one page"],
          fx: "It finds everything, and it can even say how similar two texts are. For a thousand essays at a school, I'd do it. But with 10 billion pages, each new one would have to be compared with all the others. Even at a million comparisons a second, that's three hours for one page." },
        { t: "A fingerprint that stays similar when the text stays similar", best: true,
          go: ["pages>parse:a recipe, at site 1", "parse>same:fingerprint 9f3c...", "same!:new", "pages>parse:the same one, at site 2", "parse>same:9f3d...: 1 bit differs", "parse!:a copy: keep one"],
          fx: "Each word votes on 64 bits. If only a few words are different, hardly any bit changes. Two pages with at most three different bits count as copies. To find them quickly, the 64 bits are cut into four blocks. If only three bits differ, at least one block is the same, and you can look that up. That still leaves about 600,000 of the 10 billion to compare, but they're only numbers, so it takes about a millisecond. The four sorted lists need 320 GB of memory, spread over several machines. The best-known site stays in the index. And a page is never a copy of its own older version." }
      ],
      beats: [
        "Exact copies are rare on the web. Most are nearly the same, with other advertisements around them.",
        "So I'd take a fingerprint of 64 bits in which similar texts have similar bits. Up to three different bits count as a copy.",
        "Short pages are difficult: two product pages can be the same except for the price. For those, I'd be stricter. And first, menus and advertisements have to be cut away.",
        "For exact copies alone, such as files in our own storage, a checksum is enough."
      ],
      real: { t: "Google's researchers tested such fingerprints with 8 billion pages. 64 bits worked well, with at most three different ones for pages that are nearly the same.", u: "https://www2007.cpsc.ucalgary.ca/paper215.php" } },

    { id: "trap", short: "Endless websites", touch: ["front", "parse"],
      ask: "Ada's calendar has a link to the next month, and that one to the next, forever. How do you keep the crawler from getting stuck in there?",
      opts: [
        { t: "Follow links only ten steps deep", red: ["front", "web"],
          go: ["front!:step 1, 2, ... 10: stop", "front>fetch:a shop: page 11 of 90", "front!x:step 11: never fetched", "fetch>web:filters: 3 steps, 1M pages"],
          fx: "It's one number, and the calendar really ends in ten months. I'd have such a limit, but a high one. But good pages can be deep: the last product of a large shop is on page 90. And a shop with 100 filters to click on has about a million addresses within three steps. Deep and useless aren't the same." },
        { t: "A list of patterns, such as 'calendar', kept by people", red: ["front"],
          go: ["front!:rule 1: /calendar", "front!:rule 2: ?month=", "front!:rule 5,214: ?sort=", "front!x:100 million websites"],
          fx: "For the few hundred largest sites, that's worth it, because each rule saves millions of visits. But there are 100 million sites, and each does it differently. For Ada's bakery, nobody will ever write a rule." },
        { t: "A budget for each site, which grows with what's useful", best: true,
          go: ["fetch>web:bakery: courses, May 2031", "web>fetch:nothing. Next month?", "parse!:the 60th empty page", "front!:?month= has to wait", "front!:bakery: 100 visits left", "front>fetch:a page that's worth it"],
          fx: "Each site starts with at most 200 visits a month. Most need fewer: 10 billion pages on 100 million sites are 100 for each. If its pages are new, different from each other and wanted by people, a site gets more. If they're empty or copies, it gets fewer. Within a site, addresses with the same pattern are counted together. If 60 pages with '?month=' brought nothing, the others like that have to wait. So a trap only costs its own site's budget." }
      ],
      beats: [
        "From outside, I can't know whether a site is endless. But I can see whether its pages are worth anything.",
        "So each site gets a budget. It grows with useful pages and shrinks with empty ones and copies. A trap then only wastes its own share.",
        "A good, new site starts slowly, and may wait weeks until it's complete. If it has a sitemap, or many others link to it, it gets more from the start.",
        "For a hundred sites that I know, I'd write rules by hand."
      ],
      real: { t: "Google works with such a budget, too. How much it fetches from a site depends on how well the server copes, and on how popular its pages are and how old the copies. Another page of its guide, about the structure of addresses, names calendars as an example of endless ones.", u: "https://developers.google.com/crawling/docs/crawl-budget" } },

    { id: "again", short: "When to come back",
      ask: "You have 10 billion pages. Some change every minute, and most never again. When do you visit each one the next time?",
      opts: [
        { t: "All of them, once a month", red: ["front", "index"],
          go: ["front>fetch:news page: 1st of the month", "front>fetch:page of 2009, unchanged", "index!:news from last month", "index!x:9 in 10 visits for nothing"],
          fx: "Everybody gets the same, and you know exactly how much work it is. For an archive, that's right. But news is worthless after a month. And most of the 10 billion visits find the same page as last time. That's work for us, and for the websites." },
        { t: "When the website says that something has changed", red: ["front", "index"],
          go: ["web>fetch:sitemap: all new today!", "front>fetch:50,000 pages", "fetch!:nothing has changed", "web!:Ada has no sitemap", "index!x:old opening hours"],
          fx: "Many sites have a file with the date of each page. When it's right, nothing's better, and I'd use it. But many put today's date everywhere, because they hope for more visits. And small sites like Ada's have none. So you have to check whom you can believe." },
        { t: "Learn from each visit: changed means sooner, unchanged means later", best: true,
          go: ["plan>front:news page: every 8 min", "front>fetch:news page", "fetch>web:changed since 10:05?", "web>fetch:no", "plan!:then in 12 minutes", "same>plan:bakery: same text", "plan>front:bakery: in 3 weeks"],
          fx: "If a page has changed, the time until the next visit is halved. If not, it gets one and a half times as long, between five minutes and six months. For a page that changes now and then, that settles where about 4 in 10 visits find something new. But all visits must fit into 3,900 a second. 9 billion quiet pages twice a year are 600 a second. A billion popular ones once a week are 1,700, 50 million daily ones 600, and 100,000 news pages every five minutes 300. The rest, about 700, is for new pages. If it doesn't fit, the least important ones wait longer. To see whether a page has changed, we compare an exact checksum of its text, without menus and advertisements. The fingerprint is no good for that: 'open till 6' and 'open till 7' look the same to it." }
      ],
      beats: [
        "Each visit costs something, for us and for the site. So I want to go where something has probably changed.",
        "Each page has its own rhythm. If it has changed, I come sooner next time, otherwise later. All visits together have to fit into 3,900 a second, so popular pages come first.",
        "A page that's been quiet for years and then changes is noticed late, up to six months. For pages that many people see, I'd set the limit at a week.",
        "If the sites told us reliably, for example because we have a contract, I'd wait for their message."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "shared", t: "1,000 polite lines, and one server that dies", red: ["front", "web"],
      go: [["front>fetch:bakery.example", "front>fetch:florist.example", "front>fetch:butcher.example"], "fetch!:each only once in 5 s", ["fetch>web:bakery", "fetch>web:florist", "fetch>web:butcher"], "web!x:all on one computer"],
      ask: "A small company in Ada's town makes websites. 1,000 shops are its customers, and all their sites run on one computer. Your crawler visits each site only every five seconds. The company calls you, very angry. What went wrong?",
      a: ["For us, these were 1,000 sites, each with a line and a clock. For the computer, it was 200 visits a second. Politeness has to protect the machine, and not the name.",
          "So there's a second clock, for the network address behind the names. A site is only due if both are. The problem is that the names are on different crawling machines. So the sites are shared out by network address, if many names have the same one, and all of them land on the same machine.",
          "And the crawler should have noticed by itself. If pages take longer and longer, or errors like 503 come back, the wait is doubled each time, for everything behind this address. It gets shorter only slowly. Large hosts with thousands of computers behind one address are an exception, and we learn that from how quickly they answer. Their sites may be on several of our machines, each with a share of the limit."],
      line: "Protect the computer behind the name, not only the name." },
    { id: "rules", t: "A site's rules can't be read", red: ["fetch", "front"],
      go: ["fetch>web:hospital: robots.txt?", "web>fetch:error 500", "fetch!:no rules: all allowed?", "fetch!x:no: then nothing is", "fetch>front:hospital: later"],
      ask: "Before the first visit, you fetch a site's robots.txt. It says what crawlers should leave alone. A hospital's server answers with error 500. Is everything allowed now, because there are no rules?",
      a: ["No. There's a difference between 'there's no such file' and 'I can't tell you right now'. If the file doesn't exist, everything may be visited. If the server has an error, we have to assume that everything is forbidden.",
          "So the hospital's line is stopped, and only this one file is asked for again, at first after a few minutes and then less often. If we've read the rules before, we go on using the old copy for a while. Normally, a copy is only good for a day, so that new rules count quickly. Reading the file daily at 100 million sites would be almost a third of all our visits. So the pages of a small site are visited together, right after its file.",
          "Rules can also change while thousands of addresses are waiting in the line. So they're checked right before each visit, and not only when an address is put in. And if something is now forbidden that's in our index, the index is told. robots.txt is a request and not a lock, but whoever ignores it will be locked out."],
      line: "'I can't tell you' isn't a yes." },
    { id: "home", t: "Machine 12 dies, with eight million sites", red: ["front", "fetch"],
      go: ["front!x:machine 12 is gone", "front!:its log is elsewhere", "split!:its sites: 1 to 11", "front>fetch:bakery, page 7", "fetch>web:page 7, a second time"],
      ask: "Machine 12 looked after eight million sites, with their lines and clocks. Now it's dead. What's lost, and what could happen if you just start again?",
      a: ["The lines are written to a log that's stored elsewhere, too: address added, visit begun, visit done. So the other machines can rebuild them, over 700,000 sites each. The last second may be missing. Then a page is visited twice, and that's harmless.",
          "The clocks are more important. Most waits are only a few seconds, so they're over by then. But an overloaded server may have been given an hour's rest, and sites on the same computer share a second clock. Without those, we'd run into exactly the ones that can't take it. So both are in the log, too, and sites on the same computer move together.",
          "And maybe machine 12 isn't dead, only cut off, and goes on crawling. Then two machines visit the same sites. So the sorter gives each machine a permission for its sites, which ends after 30 seconds unless it's renewed. Without it, a machine begins no more visits. The new one waits for a minute, because a visit that's under way can take another 30 seconds. Each permission also has a number, and the log refuses entries with an old one."],
      line: "Pages may be fetched twice. Sites may not be overrun." },
    { id: "farm", t: "A million websites that all praise the same pill", red: ["seen", "front"],
      go: ["parse>seen:pill-1.example", "parse>seen:pill-2.example", "seen!:1,000,000 new sites", "front!x:200 pages each: 200M", "index!x:full of pills"],
      ask: "Somebody has rented a million names, and a program fills each with invented texts and links between them. Each site only has its small starting budget. But together, they take 2% of everything you can fetch. How do you notice, and what do you do?",
      a: ["A budget for each site doesn't help if somebody has a million sites. So a new site doesn't get 200 pages just because it exists. It gets ten, and the million names get 10 million visits instead of 200 million. More comes when sites that we've known for a while link to it, and not only its own neighbors.",
          "Then I'd look at what they have in common: the same network addresses, the same day of registration, the same page layout, links only among each other. If one of these groups is suspicious, it gets one budget for all of them together.",
          "The text can look good, because AI writes it. So I wouldn't rely on that. What's hard to fake is that real people come and stay. And a wrong decision hits somebody's shop, so nobody is thrown out completely. They're visited less, and a person can look at it."],
      line: "A limit for each site is no limit for somebody who has a million of them." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "script", q: "Many pages are empty until a script has run in the browser. What do you do?",
      weak: "We open every page in a real browser.",
      strong: "A real browser needs perhaps fifty times as much processor time as a simple fetch, plus twenty more files for each page. For 10 billion pages, that's too much. So first comes the simple fetch. A quick look decides: is there text, or only an empty frame with a script? The empty ones go into a second line, for machines that run real browsers. They get a few seconds each, no pictures, and scripts from a cache. The site's rules count for those files, too. The browser runs strangers' programs, so it's locked in a box, without access to our network." },
    { id: "news", q: "Now build a news page that shows what's happened in the last hour. What changes?",
      weak: "We crawl all news sites once an hour.",
      strong: "It's no longer about 100 million sites, but about 20,000, and about speed. Most of them have a feed or a sitemap with the newest articles. I'd ask for that every minute, with 'only if it's changed'. That's 330 requests a second. New articles are fetched at once. The hard part comes after that: 300 articles about the same storm should be one story. The fingerprint finds copies of the same agency report. For different texts about the same thing, I'd compare what they mean, with embeddings, within the last two days. For the order, I'd look at how many independent sources report it, and not only at clicks." },
    { id: "dns", q: "Before each fetch, somebody has to look up the site's network address. Is that a problem?",
      weak: "No, that's done by the operating system.",
      strong: "It's a problem that surprises people. A lookup can take from a millisecond to several seconds, and with the usual function of the operating system, whoever asks stands still until the answer's there. That can hold up hundreds of open fetches. So I'd run my own lookup service that does many at once, and keeps the answers. A site stays on the same computer for a while, so nine of ten answers come from memory. I'd look an address up a minute before a site is due. And before connecting, I'd check that the address isn't inside our own network. Somebody might try that on purpose." },
    { id: "ai", q: "What changes if the pages are used to train an AI model, and not for search?",
      weak: "Nothing. A page is a page.",
      strong: "Technically, less than you'd think. Freshness hardly matters, and quality matters more: copies have to go, because a model repeats what it has seen often. The real difference is with the owners. Search sends them visitors, and training doesn't. So many allow one and forbid the other. Our crawler needs a name of its own for each purpose, so that a site can decide. That choice is stored with each page, with the date, because somebody will ask for it later. Raw pages collected for search must not be used for training without looking at it. What's allowed depends on the country, so I'd ask a lawyer." },
    { id: "delete", q: "Somebody wants their page to disappear from your system. How do you do that?",
      weak: "We delete it from the index.",
      strong: "That's the first step, and it has to take minutes. But the page is in more places: raw pages from several visits, fingerprints, links that others found on it, and copies that other teams have taken. So I'd keep a list of blocked addresses that's checked in three places: before a visit, before the index, and when other teams read raw pages. Then a job deletes it from storage. Large files aren't rewritten for one page. They're cleaned once a week, and the block holds until then. And there's a form where owners can ask for a new visit right away." },
    { id: "good", q: "How do you know whether your crawler is any good?",
      weak: "By the number of pages a day.",
      strong: "That number is easy to push up with useless pages. I'd ask three questions. How much of what people want do we have? I'd take 10,000 pages that people have clicked on in other ways, and look how many we know. How old is our copy? I'd fetch 10,000 random pages from the index now, and count how many have changed. And what did a visit bring? For each 100 fetches: how many were new or changed, how many were copies, errors or empty? Then there's the other side: how often do sites slow down while we're there, how many block us, and how many complaints come in." },
    { id: "simple", q: "You have two weeks, two engineers, and 5,000 websites. What do you ship?",
      weak: "The same with fewer machines.",
      strong: "One machine. 5,000 sites with 1,000 pages each are 5 million pages. In a week, that's eight a second. I'd use Scrapy, a free Python library that can already do waiting times, robots.txt and links. The addresses are in a Postgres table: address, site, due at, last checksum. A unique index says what's known. Raw pages go into cheap file storage. A Celery job reads them, so I can run it again after a mistake. I'd set one visit every five seconds, and put our name and a contact address into each request. No budgets, no filter, no second machine." }
  ]
});
}
