// Web crawler. The format is described in CLAUDE.md.
{
// A page is 100 KB on the way and 20 KB stored. One fetch takes about a second. A machine keeps at most 1,000 fetches open and takes 40 MB a second.
const RATE = v => v.pages / (v.days * 86400);
const MACH = v => Math.max(1, Math.ceil(RATE(v) / 1000), Math.ceil(RATE(v) * v.kb / 1000 / 40));
const tb = x => x < 1 ? ABOUT(Math.max(1, Math.round(x * 1000))) + " GB" : x < 1000 ? ABOUT(x) + " TB" : ABOUT(x / 1000) + " PB";

// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const TURN = [
  { m: "front!:Bakery: may be visited at 10:00:05", c: "Each site has a line and a clock." },
  { m: "front>fetch:Fetch page 2 of the bakery", c: "It's due, so one fetcher gets it." },
  { m: "fetch!:robots.txt allows this page", c: "The site's rules are checked first." },
  { m: "fetch>web:Page 2, please", c: "One visitor, and no other." },
  { m: "web>fetch:Page 2, after 0.5 seconds", c: "The fetcher notes how long it took." },
  { m: "fetch>front:Next visit in 5 seconds", c: "Ten times as long as the page took." }
];
const KEEP = [
  { m: "fetch>web:Page 3, please", c: "A visit to the bakery." },
  { m: "web>fetch:Here's page 3", c: "The page arrives." },
  { m: "fetch>pages:Store it just as it came", c: "The fetcher does nothing else with it." },
  { m: "pages>parse:Read page 3", c: "A reader picks it up later." },
  { m: "parse>index:Rye bread, open till 6", c: "The text goes to the search index." },
  { m: "parse>front:3 new links to visit", c: "The links go back to the crawler." }
];
const KNOWN = [
  { m: "parse>seen:Bakery.example/bread?ad=5", c: "A reader found a link." },
  { m: "seen!:Cleaned up: bakery.example/bread", c: "One page, one spelling." },
  { m: "seen!:We know that one already", c: "So it goes no further." },
  { m: "parse>seen:bakery.example/jobs", c: "Another link." },
  { m: "seen>front:New: add /jobs to the line", c: "Only new addresses get into a line." }
];
const HOME = [
  { m: "seen>split:New: bakery.example/jobs", c: "A new address has to go somewhere." },
  { m: "split!:bakery.example belongs to machine 12", c: "The site's name decides." },
  { m: "split>front:Send it to machine 12", c: "It joins the other pages of the site." },
  { m: "front!:Machine 12 keeps the bakery's clock", c: "So only one machine visits Ada." }
];
const NEAR = [
  { m: "pages>parse:A recipe, from site 1", c: "A page to read." },
  { m: "parse>same:Fingerprint 9f3c...", c: "A short code for the text." },
  { m: "same!:Not seen before", c: "So it goes into the index." },
  { m: "pages>parse:The same recipe, from site 2", c: "With other advertisements around it." },
  { m: "parse>same:9f3d...: only 1 bit differs", c: "Nearly the same fingerprint." },
  { m: "parse!:A copy: keep just one", c: "The second one is left out." }
];
const BUDGET = [
  { m: "fetch>web:Courses in May 2031, please", c: "The calendar's button leads here." },
  { m: "web>fetch:Nothing there. Next month?", c: "Another empty page, with another link." },
  { m: "parse!:The 60th empty page in a row", c: "The reader notices." },
  { m: "front!:Addresses with ?month= must wait", c: "All of that pattern." },
  { m: "front!:Bakery: 100 visits left this month", c: "The site has a budget." },
  { m: "front>fetch:Spend one on a useful page", c: "The budget goes where it's worth it." }
];
const RHYTHM = [
  { m: "plan>front:News page: every 8 minutes", c: "It changes often." },
  { m: "front>fetch:The news page is due", c: "A fetcher takes it." },
  { m: "fetch>web:Has it changed since 10:05?", c: "A question, not a download." },
  { m: "web>fetch:No", c: "Nothing is sent." },
  { m: "plan!:Then look again in 12 minutes", c: "The wait gets longer." },
  { m: "same>plan:Bakery: the text is the same", c: "Ada's page hasn't changed." },
  { m: "plan>front:Bakery: come back in 3 weeks", c: "So we come less often." }
];

CASE({
  id: "crawler",
  name: "Web crawler",
  prompt: "Design a web crawler for a search engine: it finds and fetches billions of pages, brings changed ones up to date, and doesn't get in any website's way.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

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
    { id: "list", k: "queue", c: 0, r: 1, t: ["One long", "list"], s: "all addresses", from: 0, to: 0 },
    { id: "fetch", k: "worker", c: 1.4, r: 1, t: ["Fetchers"], s: "fetch pages", from: 0 },
    { id: "web", k: "vendor", c: 1.4, r: 0, t: ["Websites"], from: 0 },
    { id: "front", k: "queue", c: 0, r: 1, t: ["A line for", "each site"], from: 1 },
    { id: "pages", k: "store", c: 2.8, r: 1, t: ["Raw pages"], s: "as they came", from: 2 },
    { id: "parse", k: "worker", c: 4.2, r: 1, t: ["Readers"], from: 2 },
    { id: "index", k: "vendor", c: 5.6, r: 1, t: ["Search", "index"], s: "another team", from: 2 },
    { id: "seen", k: "store", c: 4.2, r: 2.15, t: ["Known", "addresses"], s: "seen before?", from: 3 },
    { id: "split", k: "service", c: 2.1, r: 2.15, t: ["Sorter", "by site"], s: "picks a machine", from: 4 },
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
      say: "The simplest crawler fetches a page, puts its links at the end of a list, and takes the next one. But the 40 links of Ada's bakery sit next to each other in there. Forty fetchers knock at once, and her small server falls over.",
      go: [{ m: "list>fetch:Fetch Ada's bakery, page 1", c: "The first address is taken." },
        { m: "fetch>web:Page 1, please", c: "The page is asked for." },
        { m: "web>fetch:Page 1, with 40 links", c: "All lead to the same site." },
        { m: "fetch>list:40 more links of the bakery", c: "They go to the end of the list." },
        { m: ["list>fetch:Page 2", "list>fetch:Page 3", "list>fetch:Page 4"], c: "Many fetchers take them at the same moment." },
        { m: "web!x:Ada's server gives up", c: "Too many visitors at once." }],
      why: "Links of one site arrive together, so they're fetched together.",
      tell: "A plain queue of addresses ignores politeness and hammers single hosts.",
      m: ["Visits to Ada at once", "40"] },
    { t: "One at a time, please", step: 1, on: ["front"], off: ["list"],
      say: "Now each site has a <b>line of its own</b>, and only one fetcher at a time may be there. How long we wait afterwards depends on the site: ten times as long as the last page took. A slow server gets more rest.",
      go: TURN,
      why: "The order follows what each website can take.",
      tell: "I keep one queue per host, each with the earliest time of the next visit. That's called a URL frontier.",
      m: ["Visits to Ada", "1 every 5 seconds"] },
    { t: "First store, then read", step: 2, on: ["pages", "parse", "index"],
      say: "If the fetcher read each page itself and threw it away, every mistake would mean fetching again. So it only stores the page. <b>Readers</b> take it from there later. A better reading program can run over the stored pages, without visiting Ada.",
      go: KEEP,
      why: "Fetching is slow and can't be repeated cheaply. Reading can.",
      tell: "I separate fetching from parsing, with raw pages in storage between them.",
      m: ["Pages to fetch again after a mistake", "0"] },
    { t: "Haven't we been here?", step: 3, on: ["seen"],
      say: "200,000 links are found every second, and nearly all of them are known. So each address is first <b>cleaned up</b>, because one page has many spellings. Then we look it up. Only what's really new gets into a line.",
      go: KNOWN,
      why: "Known pages don't get fetched again just because another page links to them.",
      tell: "I normalise each URL, then check it against the set of seen URLs.",
      m: ["New ones in 100 links", "about 2"] },
    { t: "Each site has a home", step: 4, on: ["split"],
      say: "One machine isn't enough. But if two machines had pages of the bakery, both would think that they're being polite. So the <b>site's name</b> decides which machine looks after it. That machine alone keeps the line and the clock.",
      go: HOME,
      why: "One owner per site means one clock per site.",
      tell: "I partition the frontier by host, so politeness needs no coordination between machines.",
      m: ["Machines that visit Ada", "1"] },
    { t: "The same text, at 200 addresses", step: 5, on: ["same"],
      say: "A recipe for rye bread is on 200 websites, each with other advertisements around it. The text gets a <b>fingerprint</b> of 64 bits, and similar texts have similar bits. If at most three differ, it's a copy. Only one gets into the index.",
      go: NEAR,
      why: "Small changes around a text hardly change its fingerprint.",
      tell: "I find near-duplicates with SimHash and compare by the number of differing bits.",
      m: ["In the index", "1 of 200"] },
    { t: "A calendar without an end", step: 6, on: [],
      say: "Ada's website has a calendar with a button for the next month. It never ends. Each page is new, and each is empty. So each site gets a <b>budget</b> of pages. It grows with what's useful. After 60 empty months, that's 5 years, the rest has to wait.",
      go: BUDGET,
      why: "A site without an end can only use up its own share.",
      tell: "Crawl budgets per host, driven by page quality, contain endless sites, called spider traps.",
      m: ["Years of empty calendar", "5, then it stops"] },
    { t: "When do we come back?", on: ["plan"],
      say: "A news page changes every few minutes, and Ada's opening hours once a year. So a <b>planner</b> learns each page's rhythm. If a page has changed, we come sooner next time. If not, later. And we only download it if it has changed.",
      go: RHYTHM,
      why: "Visits go where something has probably changed.",
      tell: "I adapt the revisit interval per page and use conditional requests.",
      m: ["Useful visits, once the rhythm fits", "about 4 in 10"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "line", short: "Who's next",
      ask: "There are millions of addresses to visit. 40 of them belong to Ada's bakery. In which order do you take them?",
      opts: [
        { t: "One long list: whoever is found first is fetched first", red: ["list", "web"],
          go: [{ m: "fetch>list:40 links of the bakery", c: "They're added one after the other." },
            { m: ["list>fetch:Page 2", "list>fetch:Page 3", "list>fetch:Page 4"], c: "Many fetchers take them at once." },
            { m: ["fetch>web:Page 2, please", "fetch>web:Page 3, please", "fetch>web:Page 4, please"], c: "All knock on the same door." },
            { m: "web!x:Ada's server gives up", c: "She blocks us." }],
          fx: "It's fair, and it can't be simpler. For your own website, it's enough. But links on a page usually lead to the same site. So they're next to each other in the list, and many fetchers take them at the same moment. Ada's server falls over, and she blocks us." },
        { t: "One list. Before each visit, look whether somebody was just there", red: ["list", "fetch"],
          go: [{ m: "list>fetch:Bakery, page 2", c: "The next in the list." },
            { m: "fetch!:Somebody was there 1 second ago", c: "Too soon." },
            { m: "fetch>list:Put it back in the list", c: "To be taken again later." },
            { m: "list>fetch:Bakery, page 3", c: "The next one is from the same site." },
            { m: "fetch!x:Busy all day, fetching nothing", c: "Addresses only go round." }],
          fx: "Now Ada has her peace, and with a hundred sites I'd do it this way. But a large shop has millions of addresses in the list, one after the other. Fetchers take one, put it back, take the next, put it back. They're busy all day, and hardly fetch anything." },
        { t: "A line for each site, and a clock that says when it's due", best: true,
          go: TURN,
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
          go: [{ m: "fetch>web:Page 3, please", c: "A visit." },
            { m: "fetch!:Keep only text and links", c: "The fetcher reads it at once." },
            { m: "fetch!:Throw the page away", c: "The original is gone." },
            { m: "fetch!x:A month later: we find a mistake", c: "The text was read wrongly." },
            { m: "fetch>web:Fetch all 10 billion pages again", c: "There's no other way." }],
          fx: "It saves a lot of space and one step. If you only want one number from each page, I'd do it. But every program that reads web pages has mistakes, because the pages have them, too. If you find one after a month, the originals are gone. You'd have to visit 100 million sites again, and it takes another month." },
        { t: "The fetcher reads it, and also keeps the page", red: ["fetch"],
          go: [{ m: "fetch>web:Page 3, please", c: "A visit." },
            { m: "fetch!:A strange page takes 9 seconds", c: "Reading keeps the fetcher busy." },
            { m: "fetch!:400 other fetches have to wait", c: "They're open in the same program." },
            { m: "fetch!x:It crashes, and all 400 are lost", c: "One page hits all the others." }],
          fx: "Then you can correct mistakes later. But fetching is waiting, and reading is work. A fetcher has about 400 connections open. If one page is so odd that reading takes nine seconds or crashes the program, that hits all the others. A separate program on the same machine would solve that. But you still can't add machines for one without the other, and whenever you read everything again, fetching gets slower." },
        { t: "The fetcher only stores it. Others read it from there", best: true,
          go: KEEP,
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
          go: [{ m: "parse!:200,000 links a second", c: "Each one needs an answer." },
            { m: "parse>front:Known? Known? Known?", c: "One question for each link." },
            { m: "front!x:200,000 trips to the disk", c: "Every second, one for each link." },
            { m: "front!:Visits have to wait", c: "The same disks hold the lines." }],
          fx: "It's exact, and with a few million addresses it's the right way. Fast disks, spread over all machines, could even manage it here. But it's 200,000 single trips a second, to the same disks that hold the lines. And most are wasted: 98 of 100 answers are 'we know it', and many ask for the same address, because every page of a site links to its home page." },
        { t: "Keep them all in memory, in a small filter that says 'perhaps' or 'surely not'", red: ["parse", "index"],
          go: [{ m: "parse!:The filter says /jobs: perhaps known", c: "It can't say for sure." },
            { m: "parse!:So it's left out", c: "Perhaps means yes here." },
            { m: "parse!x:But /jobs was new", c: "One in a hundred new ones." },
            { m: "index!x:That page is never found", c: "Nobody notices." }],
          fx: "50 billion addresses need only about 60 GB that way, and it's very fast. If a few missing pages don't matter, that's enough. But 'perhaps' also comes for new addresses, for one in a hundred. Those pages would never be visited, and nobody would find out. Twice the memory makes it one in ten thousand, but those are still lost for good. The home page of a new company may be one of them." },
        { t: "Clean up the address. Then the filter, and only for 'perhaps' a look at the disk, many at once", best: true,
          go: KNOWN,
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
          go: [{ m: ["front>fetch:Machine 1: bakery, page 5", "front>fetch:Machine 9: bakery, page 6"], c: "Two machines take pages of one site." },
            { m: ["fetch>web:Page 5, please", "fetch>web:Page 6, please"], c: "Both visit." },
            { m: "fetch!:Each thinks it's alone", c: "Each only knows its own visits." },
            { m: "web!x:12 polite machines at once", c: "Together they aren't polite." }],
          fx: "Nobody is ever idle, and if one fails, the others just go on. For work that has nothing to do with each other, it's best. But each machine only knows its own visits to Ada. Twelve machines that each wait five seconds come every half second together. They could ask one shared clock before each visit, and 4,000 questions a second aren't many. But then every machine needs every site's robots.txt and network address, and if the clock is away, all twelve stop." },
        { t: "The page's address decides", red: ["front", "fetch"],
          go: [{ m: "parse!:/bread goes to machine 3", c: "The whole address decides." },
            { m: "parse!:/jobs goes to machine 8", c: "Same site, another machine." },
            { m: "parse!:/cakes goes to machine 11", c: "And another." },
            { m: "front!x:The bakery is everywhere", c: "No machine knows all visits." }],
          fx: "A formula makes a number from the address, so nobody has to ask, and it's spread evenly. For the pages in storage, that's just right. But the 40 pages of the bakery end up on 12 machines again. Politeness needs one place that knows about all visits to a site." },
        { t: "The site's name decides", best: true,
          go: HOME,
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
          go: [{ m: "parse!:Site 1: checksum 7a10...", c: "A code for the exact bytes." },
            { m: "parse!:Site 2: checksum e4c2...", c: "A completely different one." },
            { m: "parse!:Only one date is different", c: "That's enough to change it." },
            { m: "parse>index:The recipe, 200 times", c: "Every one looks new." },
            { m: "index!x:10 results that are all the same", c: "Searching gets useless." }],
          fx: "It costs nothing, and finds exact copies, such as the same page with and without 'www'. I'd keep it as a first step. But if only one letter is different, the checksum is a completely different one. And there's always something: the date, an advertisement, 'you're visitor 5,012'." },
        { t: "Compare each text with those we have, word by word", red: ["parse"],
          go: [{ m: "parse!:Compare with page 1", c: "Word by word." },
            { m: "parse!:Compare with page 2", c: "And again." },
            { m: "parse!:9,999,999,998 still to go", c: "For this one new page." },
            { m: "parse!x:3 hours for one page", c: "It never catches up." }],
          fx: "It finds everything, and it can even say how similar two texts are. For a thousand essays at a school, I'd do it. But with 10 billion pages, each new one would have to be compared with all the others. Even at a million comparisons a second, that's three hours for one page." },
        { t: "A fingerprint that stays similar when the text stays similar", best: true,
          go: NEAR,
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
          go: [{ m: "front!:Steps 1 to 10, then stop", c: "A limit on the depth." },
            { m: "front>fetch:A shop: page 11 of 90", c: "A real page, deeper down." },
            { m: "front!x:Step 11 is never fetched", c: "Good pages are lost." },
            { m: "fetch>web:Filters: 3 steps, a million pages", c: "A shallow trap still gets through." }],
          fx: "It's one number, and the calendar really ends in ten months. I'd have such a limit, but a high one. But good pages can be deep: the last product of a large shop is on page 90. And a shop with 100 filters to click on has about a million addresses within three steps. Deep and useless aren't the same." },
        { t: "A list of patterns, such as 'calendar', kept by people", red: ["front"],
          go: [{ m: "front!:Rule 1: skip /calendar", c: "Written by a person." },
            { m: "front!:Rule 2: skip ?month=", c: "Another one." },
            { m: "front!:Rule 5,214: skip ?sort=", c: "The list keeps growing." },
            { m: "front!x:And there are 100 million sites", c: "Nobody can write them all." }],
          fx: "For the few hundred largest sites, that's worth it, because each rule saves millions of visits. But there are 100 million sites, and each does it differently. For Ada's bakery, nobody will ever write a rule." },
        { t: "A budget for each site, which grows with what's useful", best: true,
          go: BUDGET,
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
          go: [{ m: "front>fetch:News page: on the 1st of the month", c: "Every page, once a month." },
            { m: "front>fetch:A page of 2009: still the same", c: "Fetched all the same." },
            { m: "index!:The news is a month old", c: "Far too late." },
            { m: "index!x:9 visits in 10 are wasted", c: "Nothing had changed." }],
          fx: "Everybody gets the same, and you know exactly how much work it is. For an archive, that's right. But news is worthless after a month. And most of the 10 billion visits find the same page as last time. That's work for us, and for the websites." },
        { t: "When the website says that something has changed", red: ["front", "index"],
          go: [{ m: "web>fetch:Sitemap: everything changed today", c: "The site's own claim." },
            { m: "front>fetch:So fetch all 50,000 pages", c: "We believe it." },
            { m: "fetch!:Nothing has changed", c: "The dates were wrong." },
            { m: "web!:Ada has no sitemap at all", c: "Small sites often don't." },
            { m: "index!x:Her old opening hours stay", c: "We never come back." }],
          fx: "Many sites have a file with the date of each page. When it's right, nothing's better, and I'd use it. But many put today's date everywhere, because they hope for more visits. And small sites like Ada's have none. So you have to check whom you can believe." },
        { t: "Learn from each visit: changed means sooner, unchanged means later", best: true,
          go: RHYTHM,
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
      go: [{ m: ["front>fetch:bakery.example", "front>fetch:florist.example", "front>fetch:butcher.example"], c: "Three sites, each with its own clock." },
        { m: "fetch!:Each only once in 5 seconds", c: "Polite, as far as we know." },
        { m: ["fetch>web:The bakery", "fetch>web:The florist", "fetch>web:The butcher"], c: "1,000 such sites are visited." },
        { m: "web!x:All run on one computer", c: "It gets 200 visits a second." }],
      ask: "A small company in Ada's town makes websites. 1,000 shops are its customers, and all their sites run on one computer. Your crawler visits each site only every five seconds. The company calls you, very angry. What went wrong?",
      a: ["For us, these were 1,000 sites, each with a line and a clock. For the computer, it was 200 visits a second. Politeness has to protect the machine, and not the name.",
          "So there's a second clock, for the network address behind the names. A site is only due if both are. The problem is that the names are on different crawling machines. So the sites are shared out by network address, if many names have the same one, and all of them land on the same machine.",
          "And the crawler should have noticed by itself. If pages take longer and longer, or errors like 503 come back, the wait is doubled each time, for everything behind this address. It gets shorter only slowly. Large hosts with thousands of computers behind one address are an exception, and we learn that from how quickly they answer. Their sites may be on several of our machines, each with a share of the limit."],
      line: "Protect the computer behind the name, not only the name." },
    { id: "rules", t: "A site's rules can't be read", red: ["fetch", "front"],
      go: [{ m: "fetch>web:Hospital: your robots.txt?", c: "The rules come first." },
        { m: "web>fetch:Error 500", c: "The server can't say." },
        { m: "fetch!:No rules, so is all allowed?", c: "That's the question." },
        { m: "fetch!x:No: for now nothing is", c: "An error isn't a yes." },
        { m: "fetch>front:Hospital: try again later", c: "The line is stopped." }],
      ask: "Before the first visit, you fetch a site's robots.txt. It says what crawlers should leave alone. A hospital's server answers with error 500. Is everything allowed now, because there are no rules?",
      a: ["No. There's a difference between 'there's no such file' and 'I can't tell you right now'. If the file doesn't exist, everything may be visited. If the server has an error, we have to assume that everything is forbidden.",
          "So the hospital's line is stopped, and only this one file is asked for again, at first after a few minutes and then less often. If we've read the rules before, we go on using the old copy for a while. Normally, a copy is only good for a day, so that new rules count quickly. Reading the file daily at 100 million sites would be almost a third of all our visits. So the pages of a small site are visited together, right after its file.",
          "Rules can also change while thousands of addresses are waiting in the line. So they're checked right before each visit, and not only when an address is put in. And if something is now forbidden that's in our index, the index is told. robots.txt is a request and not a lock, but whoever ignores it will be locked out."],
      line: "'I can't tell you' isn't a yes." },
    { id: "home", t: "Machine 12 dies, with eight million sites", red: ["front", "fetch"],
      go: [{ m: "front!x:Machine 12 is gone", c: "With eight million sites." },
        { m: "front!:Its log is stored elsewhere", c: "The others can rebuild the lines." },
        { m: "split!:Its sites go to machines 1 to 11", c: "Each takes over a share." },
        { m: "front>fetch:Bakery, page 7", c: "The last second was missing." },
        { m: "fetch>web:Page 7, a second time", c: "Fetching twice does no harm." }],
      ask: "Machine 12 looked after eight million sites, with their lines and clocks. Now it's dead. What's lost, and what could happen if you just start again?",
      a: ["The lines are written to a log that's stored elsewhere, too: address added, visit begun, visit done. So the other machines can rebuild them, over 700,000 sites each. The last second may be missing. Then a page is visited twice, and that's harmless.",
          "The clocks are more important. Most waits are only a few seconds, so they're over by then. But an overloaded server may have been given an hour's rest, and sites on the same computer share a second clock. Without those, we'd run into exactly the ones that can't take it. So both are in the log, too, and sites on the same computer move together.",
          "And maybe machine 12 isn't dead, only cut off, and goes on crawling. Then two machines visit the same sites. So the sorter gives each machine a permission for its sites, which ends after 30 seconds unless it's renewed. Without it, a machine begins no more visits. The new one waits for a minute, because a visit that's under way can take another 30 seconds. Each permission also has a number, and the log refuses entries with an old one."],
      line: "Pages may be fetched twice. Sites may not be overrun." },
    { id: "farm", t: "A million websites that all praise the same pill", red: ["seen", "front"],
      go: [{ m: "parse>seen:pill-1.example", c: "A link to a new site." },
        { m: "parse>seen:pill-2.example", c: "And another." },
        { m: "seen!:1,000,000 new sites", c: "All look separate." },
        { m: "front!x:200 pages each: 200 million", c: "A large bite out of the crawl." },
        { m: "index!x:The index fills with pills", c: "Real pages lose their place." }],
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
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a crawler?", "A program that fetches web pages, finds the links in them, and fetches those pages too."],
      ["What is robots.txt?", "A small file at the top of a website that says which parts crawlers should leave alone."],
      ["What is politeness here?", "Not visiting one website so often or so fast that it slows down. Here that means one visit at a time, with a pause after it."]
    ],
    clarify: [
      ["Which question matters most here?", "How many websites the pages are on. Each site limits how fast you may go, so the work has to be sorted by site."]
    ],
    size: [
      ["Why aren't the machines the problem?", "A few machines can fetch 4,000 pages a second. What limits us is how rarely each single site wants to be visited."]
    ],
    decide: [
      ["What's the difference between the filter and the fingerprint?", "The filter answers whether an address was seen before. The fingerprint answers whether two texts are nearly the same."]
    ],
    break: [
      ["Which failure should I mention first?", "Many sites on one computer. It shows that politeness has to protect the server, not just the name."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"Fetching 4,000 pages a second is easy. Being polite to 100 million sites is the design problem.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "One line and one clock per site. Store raw pages before reading them. Give each site a budget."]
    ]
  }
});
}
