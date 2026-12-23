// Search autocomplete. The format is described in CLAUDE.md.
{
// A search has about 6 letters typed before somebody picks something. The busiest moment has 2.5 times the average. A phrase needs about 200 bytes with everything around it. A machine answers 20,000 a second.
const ASK = v => v.searches * v.letters / 86400 * 2.5;
const REST = v => ASK(v) * 0.3;
const gb = v => v.phrases * 200 / 1e9;

CASE({
  id: "autocomplete",
  name: "Search autocomplete",
  prompt: "Design the suggestions under a search box: with each letter you type, ten fitting searches appear, faster than you can think.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How fast does it have to be?", key: true,
      a: "Within a tenth of a second for common beginnings, including the way through the network. Rare ones may take a fifth of a second.",
      why: "People type a letter every fifth of a second. If the answer comes later than that, it's for something they've already typed past." },
    { q: "Where do the suggestions come from?", key: true,
      a: "From what other people have searched for. The most popular come first.",
      why: "So it's about counting, and not about understanding. But you have to count billions of searches." },
    { q: "How new do they have to be?", key: true,
      a: "If something happens, it should be there within ten minutes.",
      why: "So a list that's made once a night isn't enough. But nearly everything else can wait for the night." },
    { q: "Are there things we must never suggest?", key: true,
      a: "Yes: insults, instructions for harm, and private things about people.",
      why: "A suggestion looks as if we were saying it. That's different from a search result." },
    { q: "Is it the same for everybody?", key: true,
      a: "Mostly. Depending on language and country, and with your own last searches on top.",
      why: "Then most answers can be shared by many people. The personal part is small." },
    { q: "How many searches a day?", key: false,
      a: "2 billion. People type about 6 letters before they pick something.",
      why: "You need it for the size: each search is six questions to us." },
    { q: "Do we correct typing errors?", key: false,
      a: "Later. First only what starts with these letters.",
      why: "Good to leave out at first. It makes each question much more expensive." },
    { q: "On phones, too?", key: false,
      a: "Yes, more than half.",
      why: "Their network is slower. That's one more reason to answer from nearby." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Everything fits into one machine's memory",
    intro: "Many people start with 'we split the data over a hundred machines'. Work out first how much there is. Look at the last number.",
    inputs: [
      { k: "searches", label: "Searches a day", min: 1000000, max: 20000000000, step: 1000000, val: 2000000000, f: v => ABOUT(v) },
      { k: "letters", label: "Letters until somebody picks", min: 1, max: 20, step: 1, val: 6, f: v => String(v) },
      { k: "phrases", label: "Different searches to keep", min: 100000, max: 2000000000, step: 100000, val: 100000000, f: v => ABOUT(v) }
    ],
    out: [
      { f: v => ABOUT(Math.max(1, Math.round(ASK(v)))), t: "questions a second, at the busiest moment" },
      { f: v => ABOUT(Math.max(1, Math.round(REST(v)))), t: "of them reach our own machines" },
      { f: v => gb(v) < 1 ? "less than 1 GB" : ABOUT(gb(v)) + " GB", t: "for all suggestions, in all languages" }
    ],
    say: v => `${ABOUT(v.searches)} searches a day with ${v.letters === 1 ? "one letter" : v.letters + " letters"} each are ${ABOUT(v.searches * v.letters / 86400)} questions a second, and ${ABOUT(Math.max(1, Math.round(ASK(v))))} at the busiest moment, if that's two and a half times the average. If nearby servers and browsers answer seven of ten, ${ABOUT(Math.max(1, Math.round(REST(v))))} are left for us. At 20,000 for each machine, that's ${N(Math.max(1, Math.ceil(REST(v) / 20000)))} ${REST(v) <= 20000 ? "machine" : "machines"}. ${ABOUT(v.phrases)} phrases with 200 bytes each are ${gb(v) < 1 ? "less than one" : ABOUT(gb(v))} GB. ${gb(v) <= 200 ? "That fits into the memory of one machine. So I don't split it. Each machine has everything." : "That's more than I'd like to have in one machine, so here I'd split it, or keep fewer phrases."}`,
    more: v => [
      "Where 200 bytes come from: the text itself has about 25. The rest is the tree, and the ready lists of ten for each beginning.",
      `Most of the ${ABOUT(v.searches)} searches are rare ones. If a phrase has been typed by fewer than 50 people in a month, it isn't kept. That also protects private things.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "jonas", k: "caller", c: 0, r: 1, t: ["Jonas"], from: 0 },
    { id: "api", k: "service", c: 2.8, r: 1, t: ["Suggest", "servers"], from: 0 },
    { id: "db", k: "store", c: 4.2, r: 1, t: ["Table of", "searches"], from: 0, to: 0 },
    { id: "tree", k: "store", c: 4.2, r: 1, t: ["Ready", "lists"], from: 1 },
    { id: "log", k: "queue", c: 2.8, r: 2.15, t: ["Finished", "searches"], from: 2 },
    { id: "build", k: "worker", c: 4.2, r: 2.15, t: ["Counters"], from: 2 },
    { id: "hot", k: "store", c: 5.6, r: 1, t: ["Last", "hour"], from: 3 },
    { id: "edge", k: "vendor", c: 1.4, r: 1, t: ["Nearby", "servers"], from: 4 },
    { id: "ban", k: "store", c: 2.8, r: 0, t: ["Never", "show"], from: 6 },
    { id: "own", k: "store", c: 1.4, r: 0, t: ["In Jonas'", "browser"], from: 7 }
  ],
  edges: [
    ["jonas", "api", { to: 3 }], ["jonas", "edge"], ["edge", "api"], ["api", "db", { to: 0 }], ["api", "tree"], ["api", "log"], ["log", "build"], ["build", "tree"],
    ["build", "hot", { r: "hv" }], ["hot", "api", { r: "over", my: 102 }], ["ban", "api"], ["ban", "build", { r: "hvh" }], ["jonas", "own", { r: "vh" }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    jonas: { job: "Wants to order a pizza. He types p, i, z, and would like to stop there." },
    edge: { job: "Rented servers in many cities. They keep answers for common beginnings for five minutes, so most questions never travel far.",
      gone: "All questions come to us: 350,000 a second, and seven machines manage 140,000. So each answers what it can and refuses the rest at once, until more machines are running. Jonas gets a list after some letters, and none after others.", hurts: ["jonas", "api"] },
    api: { job: "Looks up the ready list for what's been typed, adds what's new, takes out what mustn't be shown, and answers.",
      gone: "No suggestions. Searching still works, because the search page doesn't wait for us.", hurts: ["jonas"] },
    tree: { job: "For each beginning, such as 'piz', the ten best endings, worked out beforehand. It's in the memory of each suggest server.",
      gone: "A server without it doesn't take part. It loads the file again, and that takes a minute.", hurts: ["api"] },
    log: { job: "Every finished search, without a name: what was typed or picked, in which language, country and network, and when. A code tells different people apart for one phrase, but not who they are.",
      gone: "News is missing at once. The nightly lists stay as they are, and get a bit older each day.", hurts: ["build"] },
    build: { job: "Counts. Once a night, it makes new lists from the last 30 days. And every minute, it counts what's suddenly popular.",
      gone: "Yesterday's lists go on. News is missing until it's back and has read the last hour again from the log.", hurts: ["tree", "hot"] },
    hot: { job: "The few thousand searches that are much more common in the last hour than usual.",
      gone: "Only the lists of last night are shown. What's happened today isn't in them.", hurts: ["api"] },
    ban: { job: "Words and phrases that are never suggested. It's checked with each answer, so a new entry counts within a minute. The counters read it, too. Entries stay on it, so that older lists can't bring anything back.",
      gone: "The servers keep their last copy in memory. Without any copy, a server doesn't start.", hurts: ["api"] },
    own: { job: "Jonas' own last 100 searches. They stay in his browser, and he can delete them.",
      gone: "He only sees what everybody sees.", hurts: ["jonas"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Look it up with each letter", step: 0, on: ["jonas", "api", "db"],
      go: ["jonas>api:p", "api>db:all that start with 'p'", "db!:4 million of them", "db!:sort by popularity", "db!x:2 seconds", "jonas!:has typed 'pizza' by now"],
      say: "Jonas types a p. The database looks for all searches that start with p, and finds 4 million. It sorts them and takes the best ten. When the answer comes, he's already done typing. And the next letter asks again.",
      m: ["Time for 'p'", "2 seconds"] },
    { t: "Do the work beforehand", step: 1, on: ["tree"], off: ["db"],
      go: ["jonas>api:piz", "api>tree:piz", "tree>api:the ten best, ready", "api>jonas:pizza near me, ..."],
      say: "There aren't many beginnings that people really type. So for each of them, the ten best endings are worked out beforehand. When Jonas types 'piz', nobody searches or sorts. It's one look into the memory.",
      m: ["Time for 'piz'", "0.1 ms"] },
    { t: "Count at night", step: 2, on: ["log", "build"],
      go: ["jonas>api:searched: pizza near me", "api>log:pizza near me", "log>build:2 billion of today", "build!:last 30 days, by phrase", "build>tree:new lists, version 212"],
      say: "Which are the best ten? That's counted once a night, from the finished searches of the last 30 days. The result is one file with all lists. The servers load it one after the other, and nobody changes anything in the running tree.",
      m: ["Writes while Jonas types", "0"] },
    { t: "Something has just happened", step: 3, on: ["hot"],
      go: ["api>log:earthquake lisbon", "log>build:9,000 in 2 minutes", "build!:usually 2", "build>hot:earthquake lisbon", "hot>api:fresh: 'ear...'", "api>jonas:ear: earthquake lisbon"],
      say: "At 14:03, the earth shakes in Lisbon. Tonight's lists would be too late. So a second counter looks at the last hour, and compares it with what's normal. What's suddenly far above goes into a small list, which is mixed in.",
      m: ["From the event to the suggestion", "4 minutes"] },
    { t: "Close to Jonas", step: 4, on: ["edge"],
      go: ["jonas>edge:piz", "edge>jonas:known: pizza near me", "jonas>edge:pizza n", "edge>api:pizza n", "api>edge:keep for 5 minutes"],
      say: "Everybody in a country gets the same answer for 'piz'. So a server in Jonas' city keeps it for five minutes, and answers in 30 milliseconds. The way to us takes 150. And his browser keeps what it's got, so deleting a letter needs no question.",
      m: ["Questions that reach us", "3 in 10"] },
    { t: "One more machine, with everything", step: 5, on: [],
      go: ["api!:machine 1: all of it", "api!:machine 2: all of it", "api!:machine 7: all of it", "jonas>edge:pizza n", "edge>api:to any of them"],
      say: "All lists, in all languages, are 20 GB together. That fits into every machine. So nothing is split, and any machine can answer any question. If one fails, the others just get a little more. If there's more to do, one more is added.",
      m: ["Machines asked for one letter", "1"] },
    { t: "What we don't say", step: 6, on: ["ban"],
      go: ["jonas>edge:is mayor", "edge>api:is mayor", "tree>api:10 ready ones", "ban>api:not 3 and 7", "api>edge:8 suggestions", "ban>build:tonight: leave them out"],
      say: "People search for ugly things. If many do, those would be among the ten best. So each phrase is checked before it gets into a list. For what turns up during the day, there's a short list. It leaves gaps until the night, then there are ten again.",
      m: ["From 'take it out' to gone", "6 minutes at most"] },
    { t: "Jonas has been here before", on: ["own"],
      go: ["jonas>own:pi", "own>jonas:pip install pandas", "jonas>edge:pi", "edge>jonas:pizza, pictures, ...", "jonas!:his own on top"],
      say: "Jonas is a programmer. If he types 'pi', he often means 'pip install'. His last searches are in his own browser, and that puts the fitting ones on top. We don't have to keep a list about him, and the answer for everybody else stays the same.",
      m: ["Extra data sent to us for this", "none"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "find", short: "Ten out of millions",
      ask: "Jonas has typed 'p'. 4 million known searches start with that. How do you get the ten most popular in a thousandth of a second?",
      opts: [
        { t: "An index in the database, sorted by letters", red: ["db"],
          go: ["jonas>api:p", "api>db:from 'p' up to 'q'", "db!:finds the start at once", "db!:reads 4 million", "db!x:sorts them: 2 seconds"],
          fx: "The index finds the place where 'p' begins very quickly. For 'pizza near', where only a few follow, that's enough, and a small shop needs no more. But they're sorted by letters, and not by popularity. The best ten can be anywhere among the 4 million, so it has to look at all of them." },
        { t: "A tree of letters, and collect everything below 'p'", red: ["api", "db"],
          go: ["jonas>api:p", "api!:root, then branch 'p'", "api!:walks through all below", "api!x:4 million again"],
          fx: "A tree has one branch for each letter, so 'p' is one step, and 'piz' is three. That's the picture most people have in mind, and it's in memory, so it's faster. But finding the branch was never the problem. Below 'p', there are still 4 million endings. One repair makes it good: at each branch, write down how popular its best ending is, and always follow the strongest. That needs less memory, and if memory were short, I'd take it. But it's still a small search for each letter. With the lists, it's one look." },
        { t: "The tree, and at each branch the ten best are already written down", best: true,
          go: ["jonas>api:piz", "api>tree:piz", "tree>api:the ten best, ready", "api>jonas:pizza near me, ..."],
          fx: "At each branch, there's a list with the numbers of its ten best endings. So a question is a few steps and one short list, whether it's 'p' or 'pizza n'. That costs memory. So branches with ten endings or fewer get no list, they're just read. There's nothing left to work out while somebody's typing." }
      ],
      beats: [
        "The short beginnings are the hardest, because millions of endings fit. And they're the ones that everybody types.",
        "So I'd do the work beforehand. At each branch of a tree, the ten best endings are written down. A question is then one look into memory.",
        "It needs several times the memory of the plain text. And if one phrase gets more popular, the lists of all its beginnings have to change.",
        "With 10,000 products in a small shop, I'd use an index in the database and sort."
      ],
      real: { t: "Apache Lucene, a free search library, has a ready-made part for suggestions. It keeps a compact form of such a tree in memory, follows the letters, and then finds the best endings by their weight. So it's close to the second option with its repair, and has no ready lists.", u: "https://lucene.apache.org/core/8_1_0/suggest/org/apache/lucene/search/suggest/fst/WFSTCompletionLookup.html" } },

    { id: "count", short: "Who counts, and when",
      ask: "Jonas has searched for 'pizza near me'. That's one more. When does the tree find out?",
      opts: [
        { t: "At once: add one, and correct the lists", red: ["api", "tree"],
          go: ["jonas>api:searched: pizza near me", "api>tree:+1", "tree!:13 beginnings to check", "tree!:23,000 a second", "tree!x:readers have to wait"],
          fx: "Then the lists are always right, to the second. For a game with a top ten, that's what you want. But 'pizza near me' has 13 beginnings, and each one's list has to be checked. With 23,000 searches a second on average, that's 300,000 small changes a second, in each copy of the tree, while others are reading it. And it hardly ever changes the order." },
        { t: "Add one in a database, and build the lists from that every hour", red: ["api", "tree"],
          go: ["jonas>api:searched: pizza near me", "api!:+1 in the database", "api!:58,000 writes at the peak", "api!x:the same row: 'youtube'"],
          fx: "Now nobody disturbs the tree. That's a clear step forward. But each search is a write to a row, 58,000 a second at the peak, and the most popular phrases are always the same rows, so they wait for each other. You could add up in memory first, and write once a minute. But then there's still only a number. It doesn't say how many different people it was. And if a program has pushed a phrase, or there was a mistake, you can't count again." },
        { t: "Write it to a log. Count once a night, and replace all lists at once", best: true,
          go: ["jonas>api:searched: pizza near me", "api>log:pizza near me", "log>build:2 billion of today", "build!:last 30 days, by phrase", "build>tree:new lists, version 212"],
          fx: "Adding a line to a log is cheap. At night, the counters go through the day, and add up the last 30, with recent days counting more. The result is a file with a version number. Before it's used, it's tested. Then the servers load it, one after the other. The tree itself is never changed, so it needs no locks." }
      ],
      beats: [
        "The ten best for 'piz' are nearly the same today as yesterday. So there's no reason to count while people are waiting.",
        "Finished searches go into a log. Once a night, I count the last 30 days and build all lists new, as one file.",
        "What's new today is missing until tomorrow, and needs a way of its own. And for a while during loading, some servers have the old lists and some the new ones.",
        "If the order had to be right to the second, as in a game, I'd count at once, but only for a few thousand names."
      ] },

    { id: "fresh", short: "What's new today",
      ask: "At 14:03, there's an earthquake in Lisbon. Tonight's count will know. But people are typing 'ear' now. How does it get into the suggestions?",
      opts: [
        { t: "Build all lists every ten minutes", red: ["build", "tree"],
          go: ["log>build:the last 10 minutes", "build!:adds them to 30 days", "build>tree:20 GB to each server", "tree!x:up to 17 minutes late"],
          fx: "Then there'd be only one way for everything, and I'd like that. With a tenth of the data, I'd do it. You needn't even count all 30 days again, only add what's new. But it's too late: up to ten minutes until the next lists, and then each server needs a minute to load 20 GB. With seven servers, one after the other, that's 17, and we have ten. And 9,000 searches are nothing beside what 'earth' has had in 30 days, so they'd have to count extra anyway." },
        { t: "Let people enter news by hand", red: ["build"],
          go: ["build!:an editor reads the news", "build>tree:add: earthquake lisbon", "build!:in 40 languages?", "build!x:at 4 in the morning?"],
          fx: "People know what matters, and don't fall for tricks. For the front page of a newspaper, that's right. But things happen in 40 languages and at any hour: a football match in Peru, a new song, a power cut in one town. Most of it, no editor would ever hear of." },
        { t: "A second, small counter for the last hour. It looks for what's far above normal", best: true,
          go: ["api>log:earthquake lisbon", "log>build:9,000 in 2 minutes", "build!:usually 2", "build>hot:earthquake lisbon", "hot>api:fresh: 'ear...'", "api>jonas:ear: earthquake lisbon"],
          fx: "Every minute, the counter compares the last minutes with the same hour on other days. What matters isn't how many there are, but how many more than usual. A few thousand phrases at most go to all servers, and get at most three of the ten places. After an hour without news, they disappear. All that takes four minutes: two until enough people have typed it, one until the next count, and one until all servers have it." }
      ],
      beats: [
        "Two different questions: what do people usually want, and what's different right now? One count can't answer both.",
        "So beside the nightly lists, there's a small one for the last hour. It has what's far above normal, and gets up to three places.",
        "It's easier to trick, because a few hundred people are enough. So it needs stricter checks than the nightly lists.",
        "For suggestions in a dictionary, where nothing happens suddenly, I'd leave it out."
      ],
      real: { t: "Google writes that its predictions come from common and trending searches that match what somebody has typed.", u: "https://blog.google/products-and-platforms/products/search/how-google-autocomplete-predictions-work/" } },

    { id: "near", short: "The way there and back",
      ask: "Your server needs a tenth of a millisecond. But the way from Jonas' phone to it and back takes 150 milliseconds. And he types a letter every 200. What do you do?",
      opts: [
        { t: "Ask with each letter, and make the servers faster", red: ["api", "jonas"],
          go: ["jonas>api:p", "jonas>api:pi", "jonas>api:piz", "api!:0.1 ms, but 150 on the way", "jonas!x:next letter 50 ms later"],
          fx: "It's simple, always up to date, and within one building I'd do it. But the server is already a thousand times faster than the way. Each list takes 150 milliseconds, and we have a tenth of a second. It's there for a moment, and then he types the next letter. And we'd need three times as many machines for that." },
        { t: "Load all suggestions into the app", red: ["jonas"],
          go: ["api>jonas:20 GB, please wait", "jonas!:or only the best 10,000", "jonas>api:pizza n: not in there", "jonas!x:earthquake? unknown"],
          fx: "Then there's no way at all, and it even works in a tunnel. For the list of all airports, that's perfect. But 20 GB don't fit into a phone. The best 10,000 do, and they'd help with the first two letters. Everything longer or newer is missing, so we'd need the other way as well." },
        { t: "Servers nearby keep the common answers, and the browser asks only for what it doesn't have", best: true,
          go: ["jonas>edge:piz", "edge>jonas:known: pizza near me", "jonas>edge:pizza n", "edge>api:pizza n", "api>edge:keep for 5 minutes"],
          fx: "A server in his city answers in 30 milliseconds. Short beginnings are nearly always there, because everybody types them. The rest takes 150, still before the next letter. The browser keeps what it's got, so deleting a letter needs no question. Each answer says when we made it, and after five minutes, neither the city nor the browser uses it. Waiting for a pause before asking would save more questions. But a wait of 100 milliseconds would use up the whole tenth of a second. The key is letters, language and country, and nothing about Jonas." }
      ],
      beats: [
        "Our machine isn't slow, the way is. So the answer has to be closer, and some questions shouldn't be asked at all.",
        "A server in his city answers all common beginnings, in 30 milliseconds. Only the rest comes to us, and takes 150. The browser doesn't ask for what it already has.",
        "Those copies are up to five minutes old. So news takes nine minutes instead of four, and a correction six instead of one.",
        "Inside a company, where the server is in the same building, I'd ask with each letter and skip the copies."
      ] },

    { id: "split", short: "Does it need splitting?", touch: ["api", "tree"],
      ask: "Now 100,000 questions a second are left for your own machines, and one manages 20,000. All lists, in all languages, have 20 GB together. How do you spread the work?",
      opts: [
        { t: "By the first letter: a to e, f to j, and so on", red: ["api", "tree"],
          go: ["edge>api:p: machine 4", "edge>api:x: machine 6", "api!:machine 4: at its limit", "api!x:machine 6: nothing to do"],
          fx: "Everybody understands it at once, and it's the answer in many books. If the lists were too large for one machine, you'd have to do something like it. But letters aren't equally popular. Machine 4 has p and s and is at its limit, while x, y and z get nearly nothing. And if machine 4 fails, nobody gets suggestions for 'pizza'." },
        { t: "By a number worked out from the beginning, spread evenly", red: ["api", "tree"],
          go: ["edge>api:p: machine 2", "edge>api:pi: machine 5", "edge>api:piz: machine 1", "api!:machine 5 fails", "api!x:'pi': no answer"],
          fx: "That spreads the beginnings much better, and with 2 TB of lists I'd do it. But then each machine only has a part, so each part needs copies in case one fails. Somebody has to know who has what, and the fresh list has to be sorted in the same way. All that, although everything would fit into each machine." },
        { t: "Not at all. Each machine has everything, and there are seven of them", best: true,
          go: ["api!:machine 1: all of it", "api!:machine 2: all of it", "api!:machine 7: all of it", "jonas>edge:pizza n", "edge>api:to any of them"],
          fx: "20 GB fit into the memory of an ordinary machine. So each one can answer everything, and a question goes to any of them. Six can do the work, and one more is there for a failure. If there's twice as much to do, I add five more. And as all languages are on each machine, it doesn't matter who's awake." }
      ],
      beats: [
        "Before I split something, I ask whether it's too large. 20 GB isn't. So here it's only about the number of questions, not about the data.",
        "Each machine gets everything, and any of them can answer. That's the simplest thing that can fail without anybody noticing.",
        "Each has to load all 20 GB, and during the nightly change it has two versions in memory. So it needs 50 GB, and they load one after the other.",
        "If the lists grew to more than about 200 GB, I'd split by a number worked out from the beginning."
      ] },

    { id: "never", short: "What we never suggest",
      ask: "Many people type 'is mayor Berg' and add something nasty that isn't true. It's popular enough for the ten best. How do you keep it out?",
      opts: [
        { t: "A list of forbidden words", red: ["api", "tree"],
          go: ["tree>api:is mayor berg a th...", "api!:no forbidden word in it", "api>edge:10 suggestions", "jonas!x:we've said it, not he"],
          fx: "For insults, it works well, and it's the first thing I'd have. But here, no single word is forbidden. It's the name together with the claim. And if you forbid too much, 'breast cancer' and the town of Scunthorpe disappear, because there are forbidden letters in them." },
        { t: "A model checks each answer while somebody's typing", red: ["api", "jonas"],
          go: ["edge>api:is mayor", "tree>api:10 ready ones", "api!:is this okay? 300 ms", "api!x:100,000 a second", "jonas!x:has typed on"],
          fx: "A model understands that a name with a claim is delicate. That's just what we need. But it takes 300 milliseconds, and we have a tenth of a second in total. And it would be asked 100,000 times a second, about the same few million phrases, over and over." },
        { t: "Check each phrase once, when the lists are built. And a short list for emergencies", best: true,
          go: ["jonas>edge:is mayor", "edge>api:is mayor", "tree>api:10 ready ones", "ban>api:not 3 and 7", "api>edge:8 suggestions", "ban>build:tonight: leave them out"],
          fx: "Whatever gets into the lists, at night or fresh, is checked before that, and only once. So at night, the model only has to read what's new. For names of people, only harmless endings are allowed. What has to go during the day is put on the short list. Every server has it within a minute, and nearby copies are gone after five. Until the night, Jonas sees eight instead of ten. Then the counters leave those two out and fill the places." }
      ],
      beats: [
        "A suggestion is something we say, and not only something we find. So the limit is stricter than for search results.",
        "Each phrase is checked when the lists are built, by rules and by a model. During the day, there's a short list that's looked at with each answer.",
        "Harmless things get lost, too, and nobody complains about a missing suggestion. So I'd check a sample of what was taken out. Searching itself is never blocked.",
        "If all suggestions came from our own product catalog, a small list would be enough."
      ],
      real: { t: "Google has rules for removing predictions, and automatic filters that try to catch what breaks them. Its page of search trends isn't filtered in the same way.", u: "https://support.google.com/trends/answer/4365533?hl=en" } },

    { id: "own", short: "Jonas is a programmer",
      ask: "Jonas searches for 'pip install pandas' every week. When he types 'pi', he gets pizza, pictures and pink. How can he get his own searches on top?",
      opts: [
        { t: "A tree of his own for each person", red: ["build", "tree"],
          go: ["build!:Jonas' own lists", "build!:for 500 million people", "tree!x:20 GB becomes petabytes", "edge!x:nothing to share"],
          fx: "Then each list could fit perfectly. But most people have only a few dozen searches that matter, and the rest would be the same for everybody, 500 million times. And no answer could be kept by nearby servers, because each is different. So all questions would come to us again." },
        { t: "Send who he is along, and mix it on our server", red: ["api", "edge"],
          go: ["jonas>edge:pi, from Jonas", "edge>api:pi, from Jonas", "api!:his last searches: +2 ms", "edge!x:can't keep this answer"],
          fx: "That's how it's done if people want the same on all their devices, and it's a good second step. But every letter now carries his name, and we have to store what he's searched for. And nearby servers can no longer help, because the answer is only for him. That's three times the load." },
        { t: "His last searches stay in his browser. It puts them on top itself", best: true,
          go: ["jonas>own:pi", "own>jonas:pip install pandas", "jonas>edge:pi", "edge>jonas:pizza, pictures, ...", "jonas!:his own on top"],
          fx: "The browser knows his last 100 searches. It looks there first, that's instant, and shows up to three on top. Below come the ones for everybody. Our server doesn't notice any of it, and nearby copies still work. He can delete single ones, or all of them, and they never come up again. In our log, his searches stay for up to 30 days, like everybody's, without his name." }
      ],
      beats: [
        "The personal part is tiny, and the common part is huge. So I'd keep them apart, and put them together at the last moment.",
        "His last searches are in his browser, and it puts the fitting ones on top. The answer from us is the same for everybody.",
        "On a new phone, he starts from zero. If he wants to have it everywhere, he can log in, and then the list is copied, encrypted, and with his permission.",
        "If nearly everything were personal, as in an address book, I'd have a small list for each person on the server."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "late", t: "The answer to 'pi' arrives after the one to 'piz'", red: ["jonas", "edge"],
      go: ["jonas>edge:pi", "edge>api:pi", "jonas>edge:piz", "edge>jonas:piz: pizza near me", "api>edge:pi: pictures, pink", "edge>jonas:pi: pictures, pink", "jonas!x:under 'piz'?"],
      ask: "Jonas has typed 'piz', and sees the right suggestions for a moment. Then they jump, and it says 'pictures' and 'pink'. He wanted to press 'pizza near me', and hits 'pink'. What happened?",
      a: ["The nearby copy of 'pi' had just run out, so that question had to go all the way to us. His phone network hung for a moment, too, and it took 400 milliseconds instead of 150. 'piz' was asked 200 later, but was there nearby, and took 30. The browser simply showed whatever came last. In a network, answers don't come in the order of the questions.",
          "So each answer says which letters it belongs to. The browser only shows it if that's still what's in the box, or a beginning of it and nothing better is there yet. In that case, it takes out what no longer fits: from the answer to 'pi', only what starts with 'piz'.",
          "And a list under somebody's finger mustn't jump. So once the answer for exactly these letters is shown, it stays until he types on, even if something newer arrives. And while his finger is on the list, nothing is swapped."],
      line: "Each answer says which question it belongs to." },
    { id: "bots", t: "A company wants to be suggested", red: ["log", "build", "hot"],
      go: ["api>log:best pills buyquick", "api>log:the same, 40,000 times", "log>build:far above normal", "build>hot:best pills buyquick", "hot>api:shown for 'best p'"],
      ask: "Since this morning, 'best p' suggests a shop that nobody knows. Somebody has let 40,000 searches run by programs. The counter took it for news. How do you prevent that?",
      a: ["What counts isn't how many searches there are, but how many different people. The log has no names. But each line has a code, worked out from the device, the phrase and a secret number. So a device counts once a day for a phrase, and nobody can see what else it has searched for. Before a phrase counts as fresh, it needs at least 500 different codes, and from many networks, because a program can pretend to be many devices.",
          "Real news looks different. People type it in many ways: 'earthquake lisbon', 'lisbon earthquake now', 'was that an earthquake'. 40,000 times exactly the same phrase, from a handful of networks, isn't news.",
          "And showing something makes it stronger: people pick it because it's there, and then it's counted again. So a search that somebody picked from the list counts less than one that was typed. If a shop still gets in, it goes on the short list, and is gone within minutes. Then I'd look at what the pattern was."],
      line: "Count people, not searches." },
    { id: "bad", t: "Since 3 o'clock, there are no suggestions for anything with an accent", red: ["build", "tree"],
      go: ["build>tree:version 213", "tree!:'caf\u00e9' isn't in there", "api>edge:caf\u00e9: nothing", "tree!:version 212 is still here", "api!:back to 212"],
      ask: "Last night, the counters had a new version. With it, all phrases with accents got lost. It passed the test, because that only looked whether the file can be read. All servers have loaded it. In France, the box stays empty. How do you get out of this, and how would you have noticed before?",
      a: ["Out of it: each server still has the file from the night before on its disk. One command, and all go back to version 212, one after the other, in under ten minutes. Nearby, the empty answers run out five minutes later. Suggestions a day older hurt nobody. And what was taken out since then stays out, because it's still on the short list. So the last seven versions are kept.",
          "Before: the test has to look at what's in the file. For 100,000 common beginnings in each language, the new lists are compared with the old ones. If more than a small part is different, or a list is empty that wasn't before, it isn't used, and somebody looks at it. The old one just goes on.",
          "Then only one server gets it at first, for ten minutes. There, I'd watch how often people pick something from the list. If that falls, it stops. Empty lists give no error, so nobody would have been called. The number of empty answers for each language belongs on the chart."],
      line: "Yesterday's lists are always better than broken ones." },
    { id: "private", t: "Somebody's phone number is among the suggestions", red: ["log", "tree"],
      go: ["jonas>edge:anna berg", "edge>api:anna berg", "tree>api:anna berg 555 0199", "api>edge:anna berg 555 0199", "edge>jonas:anna berg 555 0199", "jonas!x:who wanted that?"],
      ask: "Anna Berg finds her own phone number when she types her name. Somebody posted it, and since then, 60 people have searched for it. That was enough for the lists. How do you deal with that?",
      a: ["At once: the number goes on the short list, and not only this one phrase. So it's gone within six minutes behind every beginning, with or without spaces. A long number is hidden as soon as somebody reports it, and a person looks at it afterwards. For other reports, a person decides first. If one report were always enough, anybody could hide a rival's name.",
          "Then the rule: 60 people are enough for a kettle, but not for something about a person. Phrases with a full name need far more people, and only endings of certain kinds are allowed, such as a job or 'songs'. Long numbers, addresses and e-mail addresses are never suggested, with or without a name.",
          "And it shouldn't be in our data for that long. The log has no names or accounts of those who search, only a code that's different for each phrase. Single searches are deleted after 30 days, and only the counts stay. What was typed by fewer than 50 people is never counted into a list. For names, I'd test that every night with invented people."],
      line: "Few people searching for something is a reason not to show it." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "typo", q: "Jonas types 'piza'. Can he still get pizza?",
      weak: "We look for all words that are similar.",
      strong: "Not with every letter, because then I'd have to look at thousands of branches. First comes the exact way. If it gives fewer than three suggestions, I'd look for beginnings that are one step away: one letter too many, one missing, two swapped, or a neighbor on the keyboard. That's about 150 looks into memory, so it's still quick. The much more popular one wins. What helps more is learning: people type 'piza', get nothing, and then type 'pizza'. The browser sends such pairs along with the finished search, and the nightly count puts common ones into the lists. Then 'piza' is just another beginning with ten ready endings." },
    { id: "shop", q: "Now it's the search box of an online shop. What do you change?",
      weak: "Nothing, we count the shop's searches.",
      strong: "The goal is different: people should find something they can buy. So the suggestions don't come only from searches, but also from the catalog: products, brands, categories. If nothing's in stock, it isn't suggested, and that changes by the minute. So stock is checked with each answer, like the short list, and isn't built into the tree. For the order, I'd count what was bought afterwards, and not only what was typed. A shop has few searches to count, so rare phrases have to come from the product names. And I'd show a picture with some of them. That often brings more than a better order." },
    { id: "japan", q: "Does that also work for Japanese or Arabic?",
      weak: "Yes, a letter is a letter.",
      strong: "The tree does, but not what's in front of it. In Japanese, people type sounds first, and the keyboard turns them into other characters. So each phrase also gets its sounds as a second beginning, and both lead to the same endings. In German, some type 'ue' for a letter with dots. In Arabic, short vowels are often left out. So before counting and before looking up, everything goes through the same clean-up for that language. If the two differ even a little, nothing's found. I'd build it with somebody who speaks the language. And each language has its own lists, because 'gift' means something else in German." },
    { id: "good", q: "How do you know whether your suggestions are good?",
      weak: "We look at how often people click on them.",
      strong: "That's part of it, but people also click on something because it's on top. I'd rather count what they're spared: how many letters did they have to type until they had what they wanted? If that goes from 6 to 5, it's better. Then: do they find something afterwards, or do they come back and type something else? And how often is the thing they typed in the end not in the list, although we know it? To compare two ways of sorting, I'd show each to half of the people for two weeks. I'd look at each country separately, because an average hides who got worse." },
    { id: "llm", q: "Couldn't a language model simply write the suggestions?",
      weak: "Yes, that would be much smarter.",
      strong: "For rare beginnings, such as 'why does my sourdough', a small model could go on with something sensible. But for 'piz', it's worse, and needs a thousand times as long. The larger problem is what it says. A list only has phrases that many real people have typed, and that we've checked once. A model can put any name together with any claim, and nobody has seen that before. So I'd let it write at night: for beginnings with few suggestions, it proposes some, they're checked like all the others, and end up in the same lists. Then nothing new is made up while somebody's typing." },
    { id: "start", q: "A new country, and you have no searches at all. What do you show?",
      weak: "Nothing, until there's enough data.",
      strong: "An empty box is a bad start, because nobody gets used to it. I'd begin with what exists without searches: titles of well-known articles, names of towns, shops and films, from public sources in that language, sorted by how often they're read. Searches in the same language from other countries help, too, but prices and places have to go. As people come, their searches count more and more. With so few people, my limit of 50 would leave out nearly everything, so I'd lower it, but not for names and numbers. And I'd have people from there look at the first thousand lists." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "A small version of the tree.",
      strong: "For a few million phrases, Redis or even Postgres is enough. Every night, a Celery job runs: it counts the searches of the last 30 days, leaves out what fewer than 20 people have typed, and then writes for each beginning of up to 15 letters its ten best endings, under one key. So 'piz' leads straight to a finished list. A FastAPI service reads that and checks a list of forbidden words. In front of it, there's a cache that keeps answers for five minutes. The browser remembers what it's got, and ignores answers that come too late. No fresh news, no typing errors, nothing personal." }
  ]
});
}
