// News feed. The format is described in CLAUDE.md.
{
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const SAVE = [
  { m: "maya>post:A photo: my new bike", c: "Maya sends her photo." },
  { m: "post>posts:Save it as post 5120, with a to-do note", c: "The post is saved once, with a note that it still has to be handed out." },
  { m: "post>maya:It's posted", c: "Maya is done. She only waited for the saving." }
];
const FANOUT = [
  { m: "post>queue:Post 5120 needs handing out", c: "The post service puts the post's number into a queue." },
  { m: "queue>work:Hand out post 5120", c: "A free worker takes it." },
  { m: "work>follows:Who follows Maya?", c: "The worker asks for her followers." },
  { m: "follows>work:300, of whom 180 are active", c: "Only those who were here in the last 30 days count." },
  { m: "work>lists:Add 5120 to these 180 lists", c: "It adds the number to each list. The photo isn't copied." }
];
const BIG = [
  { m: "post>posts:A singer's post, number 5200", c: "The singer's post is saved like any other." },
  { m: "posts>cache:Keep post 5200 in memory", c: "A copy goes into the cache, where it can be read very often." },
  { m: "queue>work:5200 is from a big account", c: "The worker sees that, and writes it into no list at all." }
];
const RANKED = [
  { m: "feed>rank:1,000 posts Leo could see", c: "The feed service hands over all candidates, without those he has seen." },
  { m: "rank!:Quick pass: keeps 100", c: "A small, fast model throws out most of them." },
  { m: "rank!:Careful pass: puts them in order", c: "A large model looks closely at those 100." },
  { m: "rank>feed:First the bike, then the concert", c: "The result comes back in order." }
];
const CHECK = [
  { m: "feed>follows:Has any of these authors blocked Leo?", c: "Right before showing, the follow store is asked about blocks." },
  { m: "feed>cache:Do these 15 posts still exist?", c: "And the cache is asked about the best 15 posts." },
  { m: "cache>feed:14 do, one was deleted", c: "One was deleted a minute ago, so it's left out." },
  { m: "feed>leo:The best ten of the rest", c: "The next one moves up, and Leo gets ten." }
];
const SCROLL = [
  { m: "feed>open:Keep Leo's order for 30 minutes", c: "When the feed was opened, its ranked order was saved." },
  { m: "leo>feed:Ten more, after post 5107", c: "Leo scrolls, and says which post he saw last." },
  { m: "open>feed:The next 15 in that order", c: "They come from the saved order, without ranking again." },
  { m: "feed>follows:Has any of these authors blocked Leo?", c: "They're checked again, because a lot can happen in half an hour." },
  { m: "feed>cache:Do these 15 posts still exist?", c: "Deleted posts are dropped here too." },
  { m: "feed>leo:Ten more", c: "Nothing repeats and nothing jumps." }
];
const DELETE = [
  { m: "maya>post:Delete post 5120", c: "Maya deletes the photo." },
  { m: "post>posts:Mark 5120 as deleted", c: "It's saved as deleted, with a note to tell the cache." },
  { m: "posts>cache:5120 is gone", c: "The cache is told." },
  { m: "cache>posts:Got it", c: "It confirms." },
  { m: "post>maya:Deleted", c: "Only now does Maya see that it's done." },
  { m: "lists!:180 lists still hold number 5120", c: "Nobody cleans up the lists right away." },
  { m: "feed>cache:Does 5120 still exist?", c: "The next time a feed is put together, the last check asks." },
  { m: "cache>feed:No, it's gone", c: "So the post is left out." }
];

CASE({
  id: "feed",
  name: "News feed",
  prompt: "Design the home feed of a social app: you open it, and you see posts from the people you follow, the best ones first.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many people use it, and how often do they open the feed and post?", key: true,
      a: "200 million people a day. Each opens the feed ten times. One in four writes a post that day.",
      why: "People open the feed 40 times more often than they post. That decides when the work should be done." },
    { q: "How many people does someone follow, and how many followers do people have?", key: true,
      a: "About 300 on average. But a few accounts have 50 million followers.",
      why: "The average is easy. The few extreme accounts break whatever design you make for the average." },
    { q: "Do posts contain videos?", key: false,
      a: "Yes, but another team stores and plays them. A post only holds a link.",
      why: "Leave it out. The feed moves small numbers around, not videos." },
    { q: "How fresh and how fast does it have to be?", key: true,
      a: "A friend's post should be there within ten seconds. And the feed has to open within 300 milliseconds.",
      why: "The first number gives you a little time to prepare things. The second gives you hardly any once somebody has opened the app." },
    { q: "Newest first, or best first?", key: true,
      a: "Best first, ranked by a model. Another team sends about 400 suggestions from accounts the person doesn't follow. Mix a few of them in.",
      why: "Ranking means putting posts in order of how much the person will care. It needs many candidates and costs time and money, so it needs steps of its own." },
    { q: "Do we show ads?", key: false,
      a: "Later. Another team puts them in.",
      why: "It wouldn't change how the feed is built." },
    { q: "What must never appear?", key: true,
      a: "Deleted posts, and posts from someone who has blocked you or gone private. Not even for a minute.",
      why: "So lists that were prepared earlier can't be the last word. Something has to check right before a post is shown." },
    { q: "Should I use Redis or a database for the feed?", key: false,
      a: "What would you pick, and why?",
      why: "That's your decision to make. Ask first how big the lists are, and what happens when they get lost." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Prepare the feed in advance, or gather it on demand? Count both",
    intro: "You can do the work when somebody opens the app, or when somebody posts. Move the sliders and see which is less work. The peak is three times the average.",
    inputs: [
      { k: "dau", label: "People using it per day", min: 1, max: 1000, step: 1, val: 200, f: v => v >= 1000 ? "1 billion" : v + " million" },
      { k: "opens", label: "Times each one opens the feed", min: 1, max: 50, step: 1, val: 10, f: v => String(v) },
      { k: "fol", label: "Accounts each one follows", min: 50, max: 1000, step: 50, val: 300, f: v => N(v) },
      { k: "share", label: "Share of people who post that day", min: 5, max: 100, step: 5, val: 25, f: v => v + "%" }
    ],
    out: [
      { f: v => ABOUT(v.dau * 1e6 * v.opens / 86400 * 3), t: "times a second the feed is opened at the peak" },
      { f: v => ABOUT(v.dau * 1e6 * v.opens / 86400 * 3 * v.fol), t: "look-ups a second if you gather posts when it's opened" },
      { f: v => ABOUT(v.dau * 1e6 * v.share / 100 / 86400 * 3 * v.fol), t: "small writes a second if you prepare it when somebody posts" }
    ],
    say: v => { const opens = v.dau * 1e6 * v.opens / 86400 * 3, posts = v.dau * 1e6 * v.share / 100 / 86400 * 3, k = opens / posts;
      return `${v.dau >= 1000 ? "1 billion" : v.dau + " million"} people open the feed ${v.opens === 1 ? "once" : v.opens + " times"} a day, so about ${ABOUT(opens)} times a second at the peak. If each time I gather posts from ${N(v.fol)} accounts, that's ${ABOUT(opens * v.fol)} look-ups a second. ${k >= 2 ? "But only" : "And"} ${ABOUT(posts)} posts a second are written. Putting each one into ${N(v.fol)} lists is ${ABOUT(posts * v.fol)} small writes a second. ${k >= 2 ? `So preparing the feed is ${ABOUT(k)} times less work than gathering it.` : "Here the two cost about the same, so I'd gather, because it's simpler."}`; },
    more: v => [
      `The lists fit in memory. 500 entries of 20 bytes are 10 KB for each person. If one and a half times as many people come in a month as in a day, that's ${v.dau * 1.5e6 * 1e4 >= 1e12 ? ABOUT(v.dau * 1.5e6 * 1e4 / 1e12) + " TB" : ABOUT(v.dau * 1.5e6 * 1e4 / 1e9) + " GB"} in all, and twice that with a second copy.`,
      `The average hides the extremes. One post by an account with 50 million followers is as many writes as ${ABOUT(50e6 / v.fol)} ordinary posts.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "maya", k: "caller", c: 0, r: 0, t: ["Maya"], s: "posts", from: 0 },
    { id: "post", k: "service", c: 1, r: 0, t: ["Post", "service"], from: 0 },
    { id: "posts", k: "store", c: 1, r: 1.1, t: ["Posts"], from: 0 },
    { id: "queue", k: "queue", c: 2, r: 0, t: ["New", "posts"], s: "waiting", from: 1 },
    { id: "work", k: "worker", c: 3, r: 0, t: ["Fan-out", "workers"], from: 1 },
    { id: "follows", k: "store", c: 4, r: 0, t: ["Who follows", "whom"], from: 0 },
    { id: "lists", k: "store", c: 3, r: 1.1, t: ["Ready", "lists"], s: "one per person", from: 1 },
    { id: "feed", k: "service", c: 4, r: 1.1, t: ["Feed", "service"], from: 0 },
    { id: "leo", k: "caller", c: 5, r: 1.1, t: ["Leo"], s: "reads", from: 0 },
    { id: "cache", k: "store", c: 4, r: 2.2, t: ["Post", "cache"], s: "posts in memory", from: 2 },
    { id: "rank", k: "service", c: 5, r: 0, t: ["Ranker"], s: "orders posts", from: 5 },
    { id: "open", k: "store", c: 5, r: 2.2, t: ["Open", "feeds"], s: "this visit's order", from: 6 }
  ],
  edges: [
    ["maya", "post"], ["post", "posts"], ["post", "queue"], ["queue", "work"],
    ["work", "follows"], ["work", "lists"], ["lists", "feed"],
    ["leo", "feed"], ["feed", "follows"],
    ["posts", "feed", { r: "under", my: 262, to: 1 }],
    ["posts", "cache", { r: "vh" }], ["cache", "feed"],
    ["feed", "rank", { r: "hvh" }], ["feed", "open", { r: "hvh" }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    maya: { job: "Posts a photo of her new bike. She has 300 followers, and 180 of them were here this month." },
    post: { job: "Saves a post together with a note, 'still to hand out', and crosses the note off when the queue has the post's number. If it dies in between, another server finds the note. Maya only waits for the saving.",
      gone: "Nobody can post. Feeds still open, with what's already there.", hurts: ["queue"] },
    posts: { job: "Every post, stored once, sorted by author and time. The only place where a post really lives.",
      gone: "New posts can't be saved. The feed still works from the lists and the cache for a while.", hurts: ["post", "cache"] },
    queue: { job: "Holds the numbers of new posts until a worker has time. On busy evenings it gets long.",
      gone: "Posting has to wait until every follower's list is written.", hurts: ["post"] },
    work: { job: "Put a post's number into the list of each follower. A list holds each number only once, so starting again after a crash does no harm. Really big accounts are left out. Handing one post out to many lists is called fan-out.",
      gone: "New posts from normal accounts don't show up, but feeds still open. The queue keeps growing until the workers are back.", hurts: ["lists"] },
    follows: { job: "Who follows whom, stored both ways round, because the workers and the feed service ask from opposite ends. Also who has blocked whom, and which accounts are big ones.",
      gone: "Workers don't know where to put a post, and the last check can't answer. So we show less.", hurts: ["work", "feed"] },
    lists: { job: "For everyone who was here in the last 30 days: the numbers of the newest 500 posts from the people they follow, and which posts they've already seen.",
      gone: "Every feed has to be gathered from 300 accounts again, all at the same moment.", hurts: ["feed"] },
    feed: { job: "Puts one feed together: takes the list, adds the big accounts, has it ranked, and checks each post before it's shown." },
    leo: { job: "Follows 300 accounts, four of them big ones. He opens the app ten times a day and scrolls through a few screens." },
    cache: { job: "The posts themselves, kept in memory: recent ones by their number, and the latest from every big account. A cache is a fast copy of data that lives elsewhere.",
      gone: "Every screen asks the database for its posts. It wouldn't survive a busy evening.", hurts: ["feed", "posts"] },
    rank: { job: "Guesses what Leo would like. A quick pass throws out most candidates, and a careful one puts the rest in order.",
      gone: "The feed falls back to newest first. It's less good, but it's there.", hurts: ["feed"] },
    open: { job: "The order that Leo's feed had when he opened it, kept for 30 minutes, so he can scroll without surprises.",
      gone: "Every further screen has to be ranked again, and the order jumps.", hurts: ["leo"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Gather everything, every time", step: 0, on: ["leo", "feed", "follows", "posts"],
      say: "Leo uses a social app and follows 300 accounts. In this first version, nothing is prepared. Whenever he opens the app, we ask for the latest posts of all 300 and sort them. He does that ten times a day, and so do 200 million others.",
      go: [{ m: "leo>feed:Show me my feed", c: "Leo opens the app." },
        { m: "feed>follows:Whom does Leo follow?", c: "The feed service looks up his 300 accounts." },
        { m: "feed>posts:The latest posts of these 300", c: "It asks the database for each of them." },
        { m: "posts>feed:Here are 300 answers", c: "Only now can it sort them and show something." }],
      why: "It's simple and always up to date, but the same gathering is repeated for every single open.",
      tell: "Gathering at read time is called fan-out on read. It's cheap to write and expensive to read.",
      m: ["Look-ups for one open", "300"] },
    { t: "Maya posts a photo", on: ["maya", "post"],
      say: "Maya posts a photo of her new bike. It's saved once, as post 5120, together with a note that it still has to be handed out to her followers. Then she can put her phone away.",
      go: SAVE,
      why: "Maya doesn't wait for the handing out. And because the note is saved with the post, a crash can't make the system forget it.",
      tell: "I write the post and a to-do record together (a transactional outbox), and do the rest in the background.",
      m: ["Maya waits", "0.2 seconds"] },
    { t: "Into every follower's list", on: ["queue", "work", "lists"],
      say: "Each person gets a <b>ready list</b> of post numbers, waiting for their next visit. In the background, a worker looks up who follows Maya and was here this month, and adds 5120 to each of those lists. This is called <b>fan-out on write</b>.",
      go: FANOUT,
      why: "The work happens once, when she posts, and not every time a follower opens the app.",
      tell: "I fan out on write, and only for followers who were active in the last 30 days.",
      m: ["Small writes", "180"] },
    { t: "The singer is different", on: ["cache"],
      say: "A singer with 50 million followers posts, too. Copying that into 50 million lists would block the workers for more than a minute. So her post stays in one place, in a <b>cache</b>: a store in memory that can be read very fast.",
      go: BIG,
      why: "One post causes no list writes at all, however famous the account is.",
      tell: "For very large accounts I switch to fan-out on read: a hybrid.",
      m: ["Lists written", "0"] },
    { t: "Leo opens the app", on: [],
      say: "Now Leo opens the app. His list is already there, so that's one quick read. He follows four big accounts, and their latest posts are read from the cache and mixed in.",
      go: [{ m: "leo>feed:Show me my feed", c: "Leo opens the app." },
        { m: "lists>feed:His 500 newest post numbers", c: "His ready list is read in one go." },
        { m: "cache>feed:Latest posts of his 4 big accounts", c: "The big accounts are added from the cache." }],
      why: "The hard work was done earlier, so opening is fast.",
      tell: "A read merges the precomputed list with the posts of the few large accounts.",
      m: ["Look-ups for one open", "5, not 300"] },
    { t: "The best ones first", on: ["rank"],
      say: "His list gives 500 posts, the four big accounts about 100, and 400 are suggestions from another team. What he has already seen is left out. A <b>ranker</b> puts them in order. Maya's bike comes first, because Leo always answers her.",
      go: RANKED,
      why: "The careful, expensive model only looks at 100 posts instead of 1,000.",
      tell: "I rank in two stages: a light model for recall, then a heavy model for the final order.",
      m: ["Time for ranking", "150 ms"] },
    { t: "One last look before showing", on: [],
      say: "Lists can be a little out of date. So the best 15 are checked once more, five more than the first screen needs. Has the author blocked Leo? Does the post still exist? The cache, which holds all recent posts, can tell. One was deleted a minute ago, so it's left out.",
      go: CHECK,
      why: "Whatever changed since the list was written is caught at the last moment.",
      tell: "Lists are only candidates. Privacy and deletes are checked at read time.",
      m: ["From tap to feed", "230 ms"] },
    { t: "Scrolling without surprises", on: ["open"],
      say: "The order of this visit is kept for half an hour. When Leo scrolls, he gets the next ten from it. He says which post he saw last, a <b>cursor</b>, instead of asking for page 2. New posts wait behind a small button.",
      go: SCROLL,
      why: "New posts can't push old ones down under his thumb, so he sees nothing twice.",
      tell: "I use cursor-based pagination over a snapshot of the ranked list.",
      m: ["Posts he sees twice", "0"] },
    { t: "Maya changes her mind", on: [],
      say: "Maya deletes the photo. The number 5120 is still in 180 lists, but that does no harm. Whoever opens the app now gets a feed without it, because the last check finds that it's gone. From her tap until the cache knows takes about a second.",
      go: DELETE,
      why: "One change in one place takes effect everywhere, without touching 180 lists.",
      tell: "Deletes are enforced at read time, and cleaning up the lists can wait.",
      m: ["Until new feeds leave it out", "1 second"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "build", short: "When to do the work",
      ask: "Leo follows 300 accounts and opens the app. Where do his posts come from?",
      opts: [
        { t: "Gather them now: ask for the latest posts of all 300", red: ["posts", "feed"],
          go: ["leo>feed:Show me my feed", "feed>follows:Whom does Leo follow?", "feed>posts:The latest posts of these 300", "posts!x:21 million reads a second"],
          fx: "Nothing is stored twice, and it's always up to date. For a small app I'd start like this. But people open the app 40 times more often than they post. At peak that's 21 million questions a second, too many for a database, so you'd have to build an index of your own in memory." },
        { t: "Build everyone's feed every ten minutes", red: ["feed", "leo"],
          go: ["feed!:Building 200 million feeds", "maya>post:A photo: my new bike", "leo!x:Sees it 10 minutes later"],
          fx: "Opening is quick, because the feed is ready. But a friend's post can take ten minutes to show up, and we promised ten seconds. And most of the feeds are built for people who aren't looking." },
        { t: "When Maya posts, put it into each follower's list", best: true,
          go: [...SAVE.slice(0, 2), FANOUT[0], FANOUT[1], { m: "work>lists:Add 5120 to 300 lists", c: "The number goes into every follower's list." }, { m: "leo>feed:Show me my feed", c: "Later, Leo opens the app." }, { m: "lists>feed:5120, 5107 and more", c: "His list is already there." }],
          fx: "The work is done once, when Maya posts. Leo's list is ready before he opens the app, so opening is one quick read. This is <b>fan-out on write</b>." }
      ],
      beats: [
        "People open their feed 40 times more often than they post. So I'd do the work when somebody posts: fan-out on write.",
        "The post is saved with a note, 'still to hand out', and Maya waits for nothing else. Workers take it from a queue and add its number to every follower's list. If something crashes on the way, the note or the queue still has it, and adding a number twice does no harm.",
        "The price is that one post becomes 300 small writes, many for people who won't look today. And the lists are always a few seconds behind.",
        "If people wrote more than they read, as machines do with their logs, I'd gather when someone looks."
      ] },

    { id: "star", short: "50 million followers",
      ask: "A singer with 50 million followers posts. What do your workers do?",
      opts: [
        { t: "The same as for Maya: write it into 50 million lists", red: ["work", "queue"],
          go: ["queue>work:Hand out the singer's post, 5200", "work>lists:Add 5200 to 50 million lists", "queue!x:Maya's post is stuck behind it"],
          fx: "Our workers can do about a million writes a second, and at peak half of that is in use. So one post keeps them busy for well over a minute, and Maya's waits behind it. A queue of its own would end the waiting, but not the 50 million writes, mostly for people who aren't looking." },
        { t: "Add ten times as many workers", red: ["lists"],
          go: ["queue>work:Hand out the singer's post, 5200", "work>lists:Ten times as fast", "lists!x:The store can't take that much"],
          fx: "Now the store with the lists is the bottleneck, with ten million writes a second. You'd pay for that around the clock, for a few posts a day. And most of those 50 million people won't open the app in the next hour." },
        { t: "Don't copy it. Fetch it when a follower opens the app", best: true,
          go: [...BIG, { m: "leo>feed:Show me my feed", c: "Later, Leo opens the app." }, { m: "lists>feed:5120, 5107 and more", c: "His list is read." }, { m: "cache>feed:Latest posts of his 4 big accounts", c: "The big accounts are mixed in." }],
          fx: "Accounts with more than 100,000 followers aren't copied into lists. Leo follows four of those. When he opens the app, their latest posts are read from a cache and mixed in. That's four more look-ups for each open, but never 50 million writes at once." }
      ],
      beats: [
        "The average account has 300 followers. But one post to 50 million is as much writing as 170,000 ordinary posts, and most of those people won't look in the next hour.",
        "I'd treat the two differently. Posts of normal accounts are copied into lists. Above 100,000 followers a post stays in one place, and is mixed in when somebody opens the app. That's a hybrid of fan-out on write and on read.",
        "The price is two ways into a feed, and a bit more work on every open. And when the singer posts, millions open the app within minutes and read the same entry, so the cache needs several copies of it.",
        "If nobody had more than a few thousand followers, as in a company's network, I'd copy for everyone."
      ],
      real: { t: "Twitter described this in 2013. A post by an account with a million followers typically arrived within 3.5 seconds, but the slowest 1% took up to five minutes. For its largest accounts it was moving to mixing posts in when somebody reads.", u: "https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/" } },

    { id: "entry", short: "What's in a list", touch: ["lists", "cache"],
      ask: "What exactly do you write into Leo's list?",
      opts: [
        { t: "The whole post: text, link to the photo, number of likes", red: ["lists", "work"],
          go: ["work>lists:The text, the photo link, 12 likes", "lists!:300 full copies of the post", "maya>post:Fix a typo in my post", "lists!x:All 300 copies are now wrong"],
          fx: "One read, and everything is there. But every post is stored 300 times. And when Maya fixes a typo, or somebody likes the photo, 300 copies are out of date." },
        { t: "Only its number, with no limit on the length", red: ["lists"],
          go: ["work>lists:Add 5120 to 300 lists", "lists!x:Leo's list holds 27,000 posts"],
          fx: "Entries are small, and Leo could scroll back for years. But he gets about 75 new posts a day, so after a year his list holds 27,000. Memory fills up with posts that nobody ever scrolls to." },
        { t: "Its number, author and time, and only the newest 500", best: true,
          go: ["work>lists:5120, by Maya, at 9:02", "lists!:More than 500? Drop the oldest", "lists>feed:500 post numbers", "feed>cache:Give me the posts for these", "cache>feed:Text, photo link and likes"],
          fx: "An entry is about 20 bytes, so 500 of them are 10 KB. For Leo that's about a week of posts. The posts themselves live in one place, so when Maya fixes a typo, that's one change." }
      ],
      beats: [
        "The list answers one question: which posts might Leo want to see? Everything else can be looked up.",
        "I'd keep post number, author and time in Redis, the newest 500 for each person. For 300 million people that's 3 TB, and 6 with a second copy, spread over many machines. The posts come from a cache, all asked for at once.",
        "The price is that every screen needs that second step, and whoever scrolls past 500 waits for the database. And 20 bytes only holds for Redis's compact form. By default that ends at 128 entries, so I'd raise the limit, or a list takes five times the room.",
        "If posts were tiny and never changed, such as temperature readings, I'd copy them whole."
      ],
      real: { t: "Twitter's lists looked much the same in 2013: at most 800 entries, each with the post's number, its author and a few flags, kept in memory on three machines.", u: "https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/" } },

    { id: "idle", short: "Who gets a list", touch: ["lists", "work"],
      ask: "There are a billion accounts, and 300 million of them were here in the last 30 days. Who gets a list?",
      opts: [
        { t: "Everyone, so that nobody ever has to wait", red: ["lists", "work"],
          go: ["work>lists:Add 5120 for all 300 followers", "lists!x:7 lists in 10 are never read"],
          fx: "The simplest rule, and it needs no second way of building a feed. But seven lists out of ten belong to people who haven't been here for a month. That's more than three times the memory, for nobody." },
        { t: "Only people who have the app open right now", red: ["feed", "leo"],
          go: ["leo>feed:Show me my feed", "feed>lists:Is there a list for Leo?", "lists>feed:No, there isn't one", "leo!x:Waits 2 seconds"],
          fx: "The smallest store you can have. But nearly every open comes from someone who wasn't online a minute ago. So almost everyone would wait while their list is built, at the very moment they want to see it." },
        { t: "Everyone who was here in the last 30 days", best: true,
          go: FANOUT.slice(2),
          fx: "Only 180 of Maya's 300 followers were here this month, and only their lists are written. Someone who returns after a year waits about two seconds, once, while their list is built: 300 look-ups in the database, 30 at a time." }
      ],
      beats: [
        "Most accounts are asleep, and a list for them costs as much as one for Leo.",
        "I'd only keep lists for people who opened the app in the last 30 days. When someone comes back, I start an empty list first, so new posts already land in it, and then add the latest from everyone they follow. It counts as complete only at the end, so a crash can't leave half a list behind.",
        "The price is that this first open is slow. When big news breaks, many people come back at once, so building has a limit of its own, and they see popular posts while they wait.",
        "If the lists cost next to nothing, I'd keep one for everybody and save myself the second way."
      ],
      real: { t: "Twitter drew the same line in 2013. Only people who had logged in within 30 days had a list in memory, and all others were rebuilt when they came back.", u: "https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/" } },

    { id: "rank", short: "The best ones first",
      ask: "There are 1,000 posts that Leo could see, and his screen shows ten. Which ones, and in which order?",
      opts: [
        { t: "Newest first", red: ["feed", "leo"],
          go: ["lists>feed:500 post numbers", "feed>leo:The newest ten", "leo!x:Never gets to see the bike"],
          fx: "Simple and fair, and nobody can complain about it. I'd offer it as a setting. But one account that posts 40 times a day fills his screen, and the photo from last night is 60 posts further down." },
        { t: "Have the best model score all 1,000", red: ["feed"],
          go: ["feed!:1,000 candidates for each open", "feed!x:69 million scores a second"],
          fx: "The best order you can get, and with enough machines it works. But with 1,000 candidates for 69,000 opens a second, the large model has to give 69 million scores a second. Leo looks at about 50 posts. Most of the others could have been thrown out by a much simpler model." },
        { t: "A quick pass down to 100, then a careful one", best: true,
          go: RANKED,
          fx: "What Leo has already seen is left out. A small, fast model keeps the best 100 of the rest. The large one guesses for each of those: will he like it, answer it, or hide it? Rules come last: at most two suggestions in ten, and never two in a row from the same person." }
      ],
      beats: [
        "Good ranking is expensive, and most candidates are clearly not for Leo.",
        "I'd leave out what he has already seen, and rank the rest in two passes. A small model scores up to 1,000 in a few milliseconds and keeps 100. A large one scores those with care, and a few rules mix them, so the feed isn't all one person or one topic.",
        "The price is that the small model can throw out something Leo would have loved. And 'best' needs a definition. If only clicks count, people get what makes them angry.",
        "If people follow 20 accounts and want to see everything, newest first is the better product."
      ],
      real: { t: "Twitter published its numbers in 2023. For each feed, a model with 48 million parameters ranked about 1,500 candidates, five billion times a day. One run needed 220 seconds of CPU time, and was done in under 1.5 seconds on average. So the expensive way is possible, if a feed may take longer than our 0.3 seconds.", u: "https://blog.twitter.com/engineering/en_us/topics/open-source/2023/twitter-recommendation-algorithm" } },

    { id: "scroll", short: "The next screen",
      ask: "Leo scrolls past the first ten posts. Meanwhile, three new ones have arrived. What does he get next?",
      opts: [
        { t: "Posts 11 to 20 of the order as it is now", red: ["feed", "leo"],
          go: ["leo>feed:Give me page 2", "rank>feed:The order now, with 3 new posts", "feed>leo:Posts 11 to 20", "leo!x:Three of them he has seen"],
          fx: "Many websites do it like this, and for a list that doesn't change it works. But three new posts have pushed everything down. So Leo sees three posts for the second time." },
        { t: "Rank everything again, without what he has seen", red: ["rank"],
          go: ["leo>feed:I have seen these ten", "feed>rank:1,000 candidates, all over again", "rank!x:5 times as much ranking"],
          fx: "No repeats, and always the freshest order. In a video app, where each screen should react to the last one, I'd do it. But Leo goes through about five screens, so that's five times the ranking, and he waits for the ranker at every one of them." },
        { t: "Keep the order he started with, and a bookmark", best: true,
          go: [{ m: "rank>feed:The best 100, in order", c: "The ranker delivers the order." }, ...SCROLL.slice(0, 3), { m: "feed>leo:Ten more, and a '3 new' button", c: "New posts are offered at the top." }],
          fx: "The ranked order is kept for half an hour. The app doesn't ask for 'page 2'. It asks for 'ten more, after post 5107'. New posts wait behind a small button that says '3 new posts'." }
      ],
      beats: [
        "While Leo scrolls, the feed behind him keeps changing. If I count positions, he sees things twice or misses them.",
        "I'd keep the ranked numbers of this visit for 30 minutes. The app asks for the next ten after the last post it has. New posts are offered with a button at the top.",
        "The price is one more small store: 100 numbers for everyone who's scrolling. And after 30 minutes he gets a new order, with a jump.",
        "For a list that's simply newest first, the last post's number is enough as a bookmark, and nothing has to be kept."
      ] },

    { id: "hide", short: "Never show this", touch: ["feed", "cache", "follows"],
      ask: "Maya deletes the photo, or she blocks Leo. Her post is already in 180 lists. What now?",
      opts: [
        { t: "Take it out of every list", red: ["lists", "open"],
          go: ["maya>post:Delete post 5120", "post>queue:Remove post 5120", "queue>work:Remove post 5120", "work>lists:Remove it from 180 lists", "open!x:Leo's open feed still has 5120", "open>feed:The next ten", "feed>leo:The bike"],
          fx: "Tidy, and I'd do it later, to save room. With a queue of its own it's even quick. But it has to find every copy. Leo's open feed holds one too, and a worker may still be adding 5120 while another takes it out. Miss one, and someone she has just blocked can still see her." },
        { t: "Let it run out. The cache forgets it after ten minutes", red: ["cache", "leo"],
          go: ["maya>post:Delete post 5120", "cache!:Keeps 5120 until 9:20", "cache>feed:Post 5120", "feed>leo:The bike", "leo!x:Takes a screenshot of it"],
          fx: "For a new profile picture, ten minutes would be fine. But people delete things because it matters to them. A private photo that stays visible for ten more minutes can be saved by anyone." },
        { t: "Check every post right before it's shown", best: true,
          go: [...DELETE.slice(0, 3), { m: "leo>feed:Show me my feed", c: "Leo opens the app." }, ...CHECK.slice(0, 2), { m: "feed>leo:Ten posts, without the bike", c: "The deleted post is left out." }],
          fx: "The lists are only a first guess, and they may be out of date. For the posts it's about to show, the feed service asks: does it still exist, and may Leo see it? Whatever fails the check is left out." }
      ],
      beats: [
        "The lists are copies, and copies are always a little behind. For 'may he see this?' that isn't good enough.",
        "I'd check at the last moment, for every screen, and only the posts on it: deleted, private, blocked. That's one question to the post cache and one to the follow store. Maya sees 'deleted' or 'blocked' only when every machine that answers them has heard of it.",
        "The price is a few milliseconds on every screen. If the check can't answer, I'd show fewer posts instead of guessing. What's already on Leo's phone stays there until the app asks again.",
        "For things that can't hurt anyone, such as a like count that's a bit old, I wouldn't check at all."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "behind", t: "It's New Year's Eve, and the queue is 20 minutes behind", red: ["queue", "work"],
      go: [{ m: "post>queue:Ten times as many posts", c: "At midnight, everybody posts at once." },
        { m: "queue!x:20 minutes behind", c: "The workers can't keep up." },
        { m: "leo>feed:Show me my feed", c: "Leo opens the app." },
        { m: "lists>feed:Nothing newer than 23:40", c: "His list hasn't received anything since." }],
      ask: "Everyone posts at the same time. What does Leo see, and what do you do?",
      a: ["<b>His feed still opens,</b> but his friends' newest posts in it are 20 minutes old. Only the big accounts are up to date, because they come from the cache. Nothing is lost: each post was saved with its note, and the queue keeps it until a worker has finished.",
        "<b>Do first the writes that somebody will notice.</b> Followers who are online right now come first. Those who haven't been here for days can wait. If I skip them altogether, I also throw away their lists, so that they get a complete one when they come back.",
        "<b>Cover the close friends.</b> For the ten people Leo cares about most, the feed service can fetch the latest posts itself until the workers have caught up. That's 700,000 look-ups a second in all, too many for the database. So on such a night the cache keeps everyone's latest posts, not only those of big accounts."],
      line: "When I can't do all the copying, I copy for the people who are looking." },
    { id: "lost", t: "A machine with five million lists dies", red: ["lists", "feed"],
      go: [{ m: "lists!x:Five million lists are gone", c: "One machine of the list store fails." },
        { m: "leo>feed:Show me my feed", c: "Leo opens the app." },
        { m: "feed!x:There is no list for Leo", c: "His list was on that machine." },
        { m: "posts>cache:The latest posts of his 300", c: "It would have to be gathered from the posts." },
        { m: "cache>feed:A newly built list", c: "That's possible for one person, but not for millions at once." }],
      ask: "Every list can be built again from the posts. So why is this dangerous?",
      a: ["<b>Because of the timing.</b> At peak about 1,200 of those people open the app every second. Each list takes 300 look-ups to build, so the database suddenly gets about 350,000 more a second. It would go down next.",
        "<b>So every list has a second copy</b> (a replica) on another machine, and we switch to that one. Building lists again is the last resort, not the plan.",
        "<b>If both copies are gone,</b> build only a limited number at a time, and only for people who open the app. The others see popular posts until it's their turn, not an error. A list with only the posts since the crash isn't complete, so it doesn't count as one."],
      line: "Something I can rebuild still needs a copy, if everyone needs it at the same moment." },
    { id: "slow", t: "The ranker gets slow, and every feed takes four seconds", red: ["rank", "feed"],
      go: [{ m: "feed>rank:1,000 candidates", c: "The feed service asks for an order, as always." },
        { m: "rank!x:Still calculating", c: "The answer doesn't come." },
        { m: "feed!:The 150 ms are over", c: "The feed service stops waiting." },
        { m: "feed>leo:Newest first, for now", c: "Leo gets a simpler feed, on time." }],
      ask: "Do you wait for it?",
      a: ["<b>No.</b> The feed service gives it 150 milliseconds. After that it shows the newest posts first, from the list it already has. Most people won't notice that on a single visit.",
        "<b>Stop asking for a while.</b> After several such failures in a row, it doesn't ask for a few seconds. Otherwise requests pile up, and the feed service goes down together with the ranker. This is called a <b>circuit breaker</b>.",
        "<b>Count how often it happens,</b> and treat it as an outage. A feed that's quietly worse for a week does more harm than ten bad minutes."],
      line: "The ranker makes the feed better. It must never decide whether there is one." },
    { id: "famous", t: "Maya passes 100,000 followers at noon", red: ["work", "feed"],
      go: [{ m: "queue>work:Maya's post 5300: a big account now", c: "Her new post isn't copied into lists anymore." },
        { m: "lists>feed:Holds 5120, but not 5300", c: "Her older posts are still in the lists." },
        { m: "cache>feed:5300, and 5120 again", c: "The cache now delivers her posts as a big account's." },
        { m: "feed!x:The bike shows up twice", c: "Unless something notices the repeat." }],
      ask: "Her older posts are in people's lists, and the new ones aren't. What can go wrong?",
      a: ["<b>Leo could see a post twice:</b> once from his list, and once from the cache with the big accounts. So the feed service drops repeats by their number.",
        "<b>Worse, he could miss one.</b> If the workers stop copying at noon, and the feed service hears a minute later that she's big, post 5300 is in no list, and nobody fetches it. So the change has two steps: first the feed service starts fetching her posts, and two minutes later the workers stop copying.",
        "<b>The way back takes longer.</b> She counts as small again only below 80,000, so she doesn't flip every day. Then copying starts at once, but fetching goes on for a week, because her posts from before are in no list."],
      line: "When a rule changes, I let the old and the new one overlap. A repeat is easy to drop, but nobody notices a gap." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "budget", q: "The feed has to open within 300 milliseconds. Where do they go?",
      weak: "Most of it is the database.",
      strong: "About 50 for the network. Then the feed service asks for Leo's list, his four big accounts and the suggestions, all at once, so that's 10. Suggestions that come later are left out. Ranking gets 150, with a hard limit: after that, I show the newest first. Loading the posts for one screen and checking whether he may see them takes 20. That's 230, and it leaves 70 for bad moments. The photos aren't part of it. They come from servers near him, while he's already reading. I'd watch the slowest 1 in 20, not the average." },
    { id: "memory", q: "Why not keep a week of posts in memory, sorted by author, and gather from there?",
      weak: "Gathering is always slower, so I'd stay with the lists.",
      strong: "At this size it would work. A week is 350 million posts. At 20 bytes each that's 7 GB, so every feed server could hold it all, and 300 look-ups in its own memory take less than a millisecond. I'd need no lists, and no second way for big accounts. The price is an index that I'd have to build and run myself. Every server fills it again after a restart, and has to hear of every post and every delete. Ready lists only need Redis and some workers. If people followed mostly big accounts, I'd switch, because then the lists would save very little." },
    { id: "many", q: "Somebody follows 200,000 accounts. Do they need a perfect list?",
      weak: "Yes, everyone gets the same service.",
      strong: "No, and nobody could read it. That's about 50,000 posts a day, so a list of 500 covers less than 15 minutes. I'd limit how much we write for such a person. Above 5,000 accounts, each post is only copied with a certain chance, so the amount of work stays the same however many they follow. They miss posts that they'd never have seen anyway. And one strange account can't slow down a machine that holds other people's lists as well.",
      real: { t: "Bluesky does this, and calls it lossy timelines. After the change, the slowest 1% of its fan-out work got over 90% faster.", u: "https://jazco.dev/2025/02/19/imperfection/" } },
    { id: "halfway", q: "A worker dies after 100 of Maya's 180 lists. What happens to the other 80?",
      weak: "Another worker carries on where the first one stopped.",
      strong: "The first worker never confirmed the job, so the queue gives it to another one. That one starts from the beginning, so 100 lists get 5120 a second time. That has to be harmless, so a list may hold each number only once. In Redis that's a sorted set, where adding the same number again changes nothing. For someone just under 100,000 followers I'd cut the job into 100 parts of 1,000 lists. Then many workers share it, and a crash repeats only one part. In Celery I'd turn on acks_late and reject_on_worker_lost, because by default a job is confirmed before it runs." },
    { id: "missed", q: "Maya's delete is saved, but the cache never hears of it. What does your last check say?",
      weak: "It finds out when the cache entry runs out.",
      strong: "It would say 'still there', and Leo would see the photo. So the delete is saved with a note, just like a new post, and sent again until every copy of the cache has confirmed. Only then does Maya see 'deleted'. The cache doesn't forget 5120. It keeps the word 'gone' in its place, so a server that read the old photo a moment ago can't put it back. And an empty place means 'ask the database', never 'fine'. Blocks work the same way: the check may ask any copy of the follow store, so Maya sees 'blocked' only once they all have it." },
    { id: "likes", q: "A post gets a million likes in an hour. How do you count them?",
      weak: "Add one to the number in the post's row.",
      strong: "There are two things to store. Who liked it is one row for each like, so nobody counts twice, and Leo's heart stays filled. The total is the hard one, because 300 people a second want to change the same number. So I'd put likes into a stream, add them up each second, and write one change. The number on the screen is a second or two old, and nobody minds. With money I'd never do that. Now and then a job counts the rows again and corrects the total." },
    { id: "unfollow", q: "Leo unfollows someone. Are their posts still in his list?",
      weak: "We delete them from his list right away.",
      strong: "Yes, and I'd leave them there. For posts from his list, the last check also asks whether he still follows the author, so they're gone from the next screen on. Suggestions skip that question. Within a week the old numbers fall out by themselves. The other direction needs more care. When he follows someone new, he expects to see them at once. So I'd save the follow first, and then add their latest ten posts, each with its own time. In that order no post can slip through. With a big account there's nothing to add, because the next open fetches its posts anyway." },
    { id: "again", q: "Leo opens the app again an hour later. Does he see the bike a second time?",
      weak: "No, because his order is still in the open feed.",
      strong: "He would, if I did nothing. The open feed lasts 30 minutes, and mostly the same candidates give the same winner. So the app reports which posts were on his screen. I keep those numbers for a week, next to his list, and leave them out before ranking. Ten opens with five screens are 500 posts a day, so I'd use a Bloom filter, a very compact set. It needs about 4 KB a person, and now and then it says 'seen' for a new post. But only 75 new posts a day come from people he follows. When they're used up, the screen says so, and suggestions follow." },
    { id: "empty", q: "A new person follows nobody. What's on the screen?",
      weak: "Nothing yet. They should follow someone first.",
      strong: "Popular posts in their language and country, and a few topics to choose from. That list is the same for many people, so it's cheap. What they read, like or skip in the first minutes says more than any form, so the ranker uses it at once. Then I'd suggest people they may know, if they agree to share their contacts, because a feed only gets good with friends in it. I'd measure how many of them come back a week later, not how long they scroll on the first day." },
    { id: "know", q: "What does the ranker know about a post, and how old is that?",
      weak: "It's all in a feature store, so it's up to date.",
      strong: "Three kinds. What Leo did just now comes from a stream, about a minute old. Numbers about the post, such as its likes, are a few seconds old. Habits, such as whose posts he answers, are worked out every night. If one of them is late, I'd rank with the old value, because the feed only gets a bit worse. But I'd watch how old each one is, or nobody notices when one stops. The trap is in training. I'd save the values as they were when Leo saw the post. With today's likes, the model would learn from the future, and look better in tests than it is." },
    { id: "better", q: "How do you know that a new way of ranking is better?",
      weak: "People click more.",
      strong: "I'd give it to 1% of people, and compare them with another 1%. Clicks and time go up easily, even when people feel worse. So I'd also watch how often they hide a post, report one, or stop coming back, and I'd ask some of them. If it wins on clicks and loses on those, it doesn't go out. And a small group keeps the old ranking for months, because some effects only show slowly. An average can hide a lot, too, so I'd look at new people separately." },
    { id: "far", q: "Maya lives in Berlin and Leo in Sydney. Where's his list?",
      weak: "In one central place, so that everything stays in order.",
      strong: "In Sydney. He opens it ten times a day, and every trip to Berlin would cost him about a quarter of a second. Maya's post is saved in Berlin. A stream carries it to the other regions, and workers there fill the lists of the people who live there. So it reaches Sydney about a second later, and nobody notices. Deletes and blocks have a lane of their own, so they never wait behind new posts. But then a delete can arrive before its post. So Sydney keeps a note, '5120 is gone', and throws the post away when it comes. If Berlin goes down, Leo's feed still opens." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer machines.",
      strong: "Gathering when somebody opens the app. Postgres with four tables: people, follows, blocks and posts, and an index on author and time. With 10,000 people that's three or four opens a second at peak, and one query each is nothing for Postgres. So I don't need Redis yet. Newest first, no ranker. From day one I'd keep two things: the check right before showing, and a bookmark for scrolling instead of page numbers. When that query takes more than 100 milliseconds, I'd switch to ready lists. The app wouldn't notice, because it still asks the same question." }
  ],

  /* ---------- Questions people ask ---------- */
  faq: {
    watch: [
      ["What does fan-out mean?", "One thing is handed out to many places. Here, one new post goes into the lists of many followers."],
      ["Why does a list hold numbers and not posts?", "A number is tiny, and the post then exists only once. When it's edited or deleted, one change is enough."],
      ["How does the system know an account is big?", "The follow store keeps a mark on every account with more than 100,000 followers. The workers and the feed service both read it."],
      ["Is the list the same as the feed?", "No. The list is only the raw material. The feed is what's left after adding, ranking and checking."]
    ],
    clarify: [
      ["How many questions should I ask in a real interview?", "Usually four to six, in about five minutes. Ask those whose answer would change your drawing, and say why you're asking."],
      ["What if the interviewer says \"you decide\"?", "State an assumption and go on, for example: \"I'll assume that people read far more than they post. Tell me if not.\""],
      ["Which question matters most here?", "How uneven the follower counts are. It decides that one method isn't enough."]
    ],
    size: [
      ["Do I have to calculate this exactly?", "No. Round generously and say so. What counts is the comparison: how much work at read time against how much at write time."],
      ["Why is a peak of three times the average assumed?", "People aren't spread evenly over the day. It's a common rule of thumb, so say it out loud as an assumption."]
    ],
    decide: [
      ["Where does the limit of 100,000 followers come from?", "It's a choice for this design, not a law. Set it where copying would start to block other posts, and say that you'd tune it."],
      ["What's a cursor?", "A bookmark that names the last item you got, such as post 5107. A page number counts positions, which move when new items arrive."],
      ["Why not delete from all lists?", "It takes many writes and may miss a copy. The check before showing is needed anyway."]
    ],
    break: [
      ["Which failure should I mention first?", "The list store losing a machine, because rebuilding everything at once can take the database down with it."],
      ["What should I monitor?", "How far the queue is behind, how long a feed takes to open, how often the ranker is skipped, and how often the last check drops a post."]
    ],
    mock: [
      ["How should I divide 45 minutes?", "Roughly 5 minutes for questions, 5 for numbers, 10 for the simple design, 20 for the hard parts, and 5 for failures and a summary. Here the hard parts are big accounts, ranking and never showing what's hidden."],
      ["What's a good first sentence?", "For example: \"People read far more than they write, so I'll prepare feeds when posts are made, with an exception for huge accounts.\""]
    ],
    recall: [
      ["Which three ideas should I remember?", "Prepare lists when somebody posts. Fetch huge accounts when somebody reads. Check every post right before showing it."],
      ["Why do the cards come back?", "Recalling something after a break makes it stick longer than reading it again. Cards you know wait longer each time."]
    ]
  }
});
}
