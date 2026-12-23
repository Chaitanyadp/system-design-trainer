// Distributed cache. The format is described in CLAUDE.md.
{
// A cache machine has 50 GB for items and manages 100,000 requests a second. The database manages 20,000 reads a second.
const LEFT = v => v.asks * (100 - v.hit) / 100;
const MACH = v => Math.max(2, Math.ceil(v.items * 2 / 1e6 / 50), Math.ceil(v.asks / 100000));

CASE({
  id: "cache",
  name: "Distributed cache",
  prompt: "Design a distributed cache in front of a database: it answers nearly all reads from memory, it doesn't show old prices for long, and the database survives when part of it fails.",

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
      why: "So you don't need copies on disks. That makes it fast and simple." },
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
      { f: v => N(MACH(v)) + " machines", t: "with 50 GB and 100,000 reads a second each" }
    ],
    say: v => { const l = LEFT(v);
      return `Of ${ABOUT(v.asks)} reads a second, the cache answers ${v.hit}%. So ${ABOUT(Math.round(l))} are left for the database, and it manages 20,000. ${l > 20000 ? "That's too much. I need a better hit rate, or a stronger database." : l > 10000 ? "That works, but it's tight: a few percent fewer hits, and it's too much." : "That leaves some room."} ${ABOUT(v.items)} items with 2 KB are ${ABOUT(v.items * 2 / 1e6)} GB, so I need ${N(MACH(v))} machines, and I'd add a few. If one of them fails, ${(100 / MACH(v)).toFixed(MACH(v) > 10 ? 1 : 0)}% of all reads suddenly have no cache. That's ${ABOUT(Math.round(v.asks / MACH(v)))} a second, on top of the rest. So a failed cache machine is the real test.`; },
    more: v => [
      "Not everything has to fit in. If the most popular tenth gets nine of ten visits, a tenth of the memory already catches a lot.",
      `With ${v.hit}%, the database gets one read in ${ABOUT(Math.round(100 / (100 - v.hit)))}. One percent fewer hits means ${ABOUT(Math.round(v.asks / 100))} reads a second more.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "mina", k: "caller", c: 0, r: 1, t: ["Mina"], from: 0 },
    { id: "app", k: "service", c: 1.5, r: 1, t: ["Shop", "servers"], from: 0 },
    { id: "db", k: "store", c: 3, r: 1, t: ["Products"], from: 0 },
    { id: "paul", k: "caller", c: 0, r: 2.15, t: ["Paul,", "price team"], from: 0 },
    { id: "cache", k: "store", c: 3, r: 0, t: ["Cache", "machines"], from: 1 },
    { id: "tail", k: "service", c: 4.5, r: 1, t: ["Log", "reader"], from: 3 },
    { id: "spare", k: "store", c: 1.5, r: 0, t: ["Spare", "machines"], from: 7 }
  ],
  edges: [
    ["mina", "app"], ["app", "db"], ["paul", "app", { r: "hv" }], ["app", "cache", { r: "hvh" }],
    ["db", "tail"], ["tail", "cache", { r: "vh" }], ["app", "spare"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    mina: { job: "Looks at a red kettle. It costs $39, and a moment later $29." },
    paul: { job: "Changes prices. Today, he makes the red kettle cheaper." },
    app: { job: "200 servers. Each one asks the cache first, then the database, and puts the answer into the cache for the next one.",
      gone: "Others take over, because they don't keep anything that matters.", hurts: ["mina"] },
    db: { job: "The truth. Every price is here, and checkout always asks here. It also keeps a list of all changes, in order.",
      gone: "Pages still open, with what's in the cache. Nobody can buy, and nothing can be changed.", hurts: ["app", "tail"] },
    cache: { job: "Ten machines with nothing but memory. From the key, each shop server can work out which one to ask.",
      gone: "If one fails, the spare ones step in. If all fail, most visitors get an error page, so that the database survives.", hurts: ["app", "db"] },
    tail: { job: "Reads the database's list of changes, and deletes each changed key from the cache. It remembers how far it's got.",
      gone: "Changes made in the shop still delete their key right away. Those by scripts stay old, until the entry runs out after an hour.", hurts: ["cache"] },
    spare: { job: "Two machines that are empty on normal days. They take over the keys of a machine that doesn't answer. What's in them lasts for ten seconds.",
      gone: "On a normal day, nobody notices. If a cache machine fails now, too, its keys go to the database, but only as many as it can take.", hurts: ["db"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Everybody asks the database", step: 0, on: ["mina", "app", "db", "paul"],
      go: ["mina>app:red kettle?", "app>db:product 7", "db!:500,000 a second", "db!x:manages 20,000", "mina!x:please try again"],
      say: "Mina opens the page of a red kettle. Half a million such reads arrive each second, and most are for the same few hundred products. The database works out the same answer again and again, until it can't anymore.",
      m: ["Reads it can answer", "4 in 100"] },
    { t: "Ask the memory first", step: 1, on: ["cache"],
      go: ["mina>app:red kettle?", "app>cache:product 7?", "cache>app:don't have it", "app>db:product 7", "db>app:kettle, $39", "app>cache:keep this: $39", "app>mina:$39"],
      say: "Now the shop asks a machine with a lot of memory first. The first time, it doesn't have the kettle. So the shop gets it from the database, and leaves a copy. The next thousand visitors get that copy, in half a millisecond.",
      m: ["Reads left for the database", "2 in 100"] },
    { t: "Paul changes the price", step: 2, on: [],
      go: ["paul>app:kettle: $29", "app>db:save $29", "db>app:saved", "app>cache:delete product 7", "mina>app:red kettle?", "app>cache:product 7?", "app>db:product 7", "app>cache:keep this: $29"],
      say: "Paul makes the kettle cheaper. The shop saves the new price, and then deletes the copy. It doesn't write the new price into the cache. The next visitor doesn't find anything there, and brings a fresh one.",
      m: ["The old price is shown for", "a few milliseconds"] },
    { t: "And if somebody forgets?", step: 3, on: ["tail"],
      go: ["paul>app:script: all kettles -10%", "app>db:save 300 prices", "db>tail:300 changes, from 9,120", "tail>cache:delete those 300", "tail!:done up to 9,420"],
      say: "At night, a script changes 300 prices and knows nothing of the cache. But the database writes down every change anyway. A small program reads that list and deletes the keys. If it crashes, it goes on where it was.",
      m: ["Changes that are forgotten", "0"] },
    { t: "The old price comes back", step: 4, on: [],
      go: ["app>cache:product 7? (server 12)", "cache>app:no. Ticket 55", "app>db:server 12 reads $39", "app>db:now it's $29", "app>cache:delete product 7", "app>cache:keep $39, ticket 55", "cache!x:ticket 55 is void"],
      say: "Server 12 reads $39, and is slow. In the meantime, the price changes and the key is deleted. Now server 12 comes with its old $39. But whoever fills a gap needs a ticket, and the delete has made it void.",
      m: ["Old prices that stay", "0"] },
    { t: "5,000 ask, one goes", step: 5, on: [],
      go: ["cache!:console: deleted", ["mina>app:game console?", "app>cache:console?"], "cache>app:ticket for server 3", "cache>app:others: the old one", "app>db:server 3 reads it", "app>cache:keep this, ticket 56"],
      say: "The page of a new game console gets 5,000 visits a second. When its key is deleted, 250 of them would run to the database before the first answer is back. But there's only one ticket. The others get the old copy.",
      m: ["Reads for the console", "1, not 250"] },
    { t: "What has to go?", step: 6, on: [],
      go: ["cache!:full", "app>cache:a robot reads everything", "cache!:asked once: small part", "cache!:asked twice: large part", "cache!:the kettle stays"],
      say: "The memory is full, so something has to go. A robot is just reading all 2 billion products once. If each new one pushed out an old one, all popular ones would be gone. So only what's asked twice gets a place in the large part.",
      m: ["Popular products pushed out", "hardly any"] },
    { t: "One cache machine dies", on: ["spare"],
      go: ["app>cache:product 7?", "cache!x:machine 4: silence", "app>spare:product 7?", "spare>app:don't have it", "app>db:product 7", "app>spare:keep it for 10 seconds"],
      say: "Machine 4 has a tenth of all keys. Without it, 50,000 reads a second would hit the database. So the shop asks a spare machine. That one is empty, but after a second, it has the most popular ones. Old prices last ten seconds at most.",
      m: ["Extra reads that reach the database", "a few thousand"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "where", short: "Where the copies are",
      ask: "There are 200 shop servers. Where do you keep the copies of popular products?",
      opts: [
        { t: "In the memory of each shop server", red: ["app", "db"],
          go: ["mina>app:server 12: kettle?", "app!:has it: $39", "app>db:now it's $29", "app!:199 others: still $39", "mina!x:$39, $29, $39"],
          fx: "Nothing's faster, because nothing has to travel. For things that hardly ever change, such as a list of countries, I'd do it. But each of the 200 servers has to fetch each product itself, so the database gets 200 reads for each. And when a price changes, 200 copies are wrong. Mina reloads the page, and the price jumps." },
        { t: "In more copies of the database", red: ["db"],
          go: ["app>db:copy 1: product 7", "app>db:copy 2: product 7", "db!:25 copies of everything", "db!x:each works it out again"],
          fx: "That's a good first step, and with 60,000 reads a second I'd stop there: three copies, and nothing new to learn. But for 500,000, we'd need 25 full databases. Each has all the data on its disk, and works out the same query again. The changes have to go to all 25." },
        { t: "In a few machines of their own, that only have memory. The shop asks them first", best: true,
          go: ["app>cache:product 7?", "cache>app:don't have it", "app>db:product 7", "db>app:kettle, $39", "app>cache:keep this: $39"],
          fx: "All 200 servers share the same copies. Each key has one place, so there's one thing to delete when a price changes. Which of the ten machines has it is worked out from the key, on a ring. So if one is added, only a tenth of the keys have to move. The database only sees what nobody has asked for lately." }
      ],
      beats: [
        "The same few hundred products are read all the time. So each answer should be worked out once, and be shared by all servers.",
        "I'd use separate machines with only memory. The shop asks them first, then the database, and leaves a copy.",
        "Now there are two places that can disagree. And the whole shop depends on the cache, because the database can't do this alone anymore.",
        "With 60,000 reads a second, I'd take three copies of the database instead, and have one problem less."
      ],
      real: { t: "Facebook described such a cache in 2013. Web servers ask the memory first. If it's not there, they read the database and put the answer into the cache.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "change", short: "When something changes", touch: ["app", "cache"],
      ask: "Paul sets the kettle from $39 to $29. The database has the new price. What happens in the cache?",
      opts: [
        { t: "Nothing. Each copy runs out after five minutes", red: ["cache", "mina"],
          go: ["paul>app:kettle: $29", "app>db:save $29", "mina>app:red kettle?", "cache>app:$39", "mina!x:$29 at checkout"],
          fx: "It's the simplest way, and it can't go wrong. For the number of reviews, I'd do it. But for up to five minutes, the page says $39 and checkout says $29. The other way round is worse. Make it five seconds, and each product is fetched again every five seconds, though hardly any has changed." },
        { t: "Write the new price into the cache, too", red: ["cache", "app"],
          go: ["app>db:first $29", "app>db:then $25", "app>cache:$25", "app>cache:$29, a bit late", "cache!x:$29 stays for an hour"],
          fx: "Then the next reader has it right away, and nobody has to fetch it. But two changes can overtake each other on their way: the database has $25, and the cache $29. It stays wrong until the next change. With a version number on each entry you could prevent that. But most changed products aren't read soon, and you'd fill the memory with them." },
        { t: "Save it in the database, then delete the copy", best: true,
          go: ["paul>app:kettle: $29", "app>db:save $29", "db>app:saved", "app>cache:delete product 7", "app>cache:product 7?", "app>db:product 7", "app>cache:keep this: $29"],
          fx: "Deleting can't be wrong: twice, too late or in another order, the result is the same, an empty place. The next reader fetches the truth. The order matters. If you delete first, somebody can put back the old price before the new one is saved. As a safety net, each copy also runs out after an hour." }
      ],
      beats: [
        "The database is the truth, and the cache only has copies. It's safer to throw a copy away than to correct it.",
        "So I'd save first, and then delete the key. The next reader brings a fresh copy. And each copy runs out after an hour, in case a delete gets lost.",
        "After each change, one reader has to wait for the database. For very popular things, that needs some care.",
        "If something changes all the time and is read right after, such as a counter, I'd write it into the cache with a version number."
      ],
      real: { t: "Facebook's paper gives this reason, too: they delete and don't update, because it does no harm to delete twice.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "sure", short: "Never forget a delete",
      ask: "A shop server saves the new price, and crashes before it can delete the key. And at night, scripts change prices without the shop. How do you make sure that the old copy goes?",
      opts: [
        { t: "Try the delete a few times, and tell all teams to do it as well", red: ["app", "cache"],
          go: ["app>db:save $29", "app!x:crashes right here", "cache!:still has $39", "paul>app:a script, no delete", "cache!x:$39 for an hour"],
          fx: "Trying again helps against a short network problem, and I'd do that in any case. But a server that has crashed can't try again. And of ten teams, one will forget it, or write a script that nobody knows about. The mistake is quiet, too: a price is wrong for an hour, and then it's right again." },
        { t: "Save the price and delete the key in one transaction", red: ["app", "db"],
          go: ["app>db:start: $29", "app>cache:delete product 7", "cache!:doesn't answer", "db!x:keeps the row locked", "paul!x:can't change any price"],
          fx: "That's what you'd like to have: both or neither. But the cache knows nothing of transactions. So the database keeps the row locked until the cache has answered. If one cache machine is slow, nobody can change prices. And if the delete works and saving fails, somebody puts the old price back." },
        { t: "A program reads the database's own list of changes, and deletes the keys", best: true,
          go: ["app>db:save 300 prices", "db>tail:300 changes, from 9,120", "tail>cache:delete those 300", "tail!:done up to 9,420"],
          fx: "The database writes every change into its log before it's valid, whoever has made it. The log reader follows, half a second behind. It remembers its place only after the deletes. If it crashes, it deletes some keys twice, and that does no harm. The shop still deletes by itself, because that's faster. This is the net below it." }
      ],
      beats: [
        "Between saving and deleting, anything can crash. And not everybody who changes a price knows that there's a cache.",
        "But the database knows about every change. A program reads its log, and deletes the keys. It notes how far it's got, but only after the work.",
        "That's one more thing to run, and it's half a second behind. If it stands still, we have to notice, so I'd watch how far behind it is.",
        "If all changes went through one single service and an hour of old data did no harm, I'd leave it out."
      ],
      real: { t: "Facebook has such programs on its databases. They read the log of changes, and send the deletes to all cache machines that could have a copy.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "race", short: "Too late with the old price", touch: ["app", "cache"],
      ask: "Server 12 has read $39 from the database, and is a little slow. In the meantime, the price becomes $29, and the key is deleted. Now server 12 puts its $39 into the cache. What do you do?",
      opts: [
        { t: "Nothing. It's very rare, and after an hour it's gone", red: ["cache", "mina"],
          go: ["app>db:server 12 reads $39", "app>db:now it's $29", "app>cache:delete product 7", "app>cache:server 12: keep $39", "cache!x:$39, for an hour"],
          fx: "For one product, it really is rare. For the name of a kettle, I'd leave it. But it happens when something is read a lot and changed at the same time, and that's just the case when a sale begins. With half a million reads a second, rare things happen every day." },
        { t: "Delete a second time, two seconds later", red: ["app", "cache"],
          go: ["app>cache:delete product 7", "app>cache:server 12: keep $39", "app!:2 seconds later", "app>cache:delete product 7", "app!x:server 12 needed 3 seconds"],
          fx: "That's popular, because it's one line, and it catches nearly everything. The log reader even does something like it. But 'nearly' depends on a guess. A server that's cleaning up its memory can stand still for three seconds. And until the second delete, the old price is there for everybody." },
        { t: "Whoever may fill a gap gets a ticket. A delete makes it void", best: true,
          go: ["app>cache:product 7? (server 12)", "cache>app:no. Ticket 55", "app>db:server 12 reads $39", "app>db:now it's $29", "app>cache:delete product 7", "app>cache:keep $39, ticket 55", "cache!x:ticket 55 is void"],
          fx: "When the cache doesn't have something, it gives out a number. Only with that number may you fill the place. A delete cancels the open number. So it doesn't matter how slow server 12 is: its $39 is refused. The next reader gets a new ticket and brings $29." }
      ],
      beats: [
        "Reading from the database and storing in the cache are two steps. In between, the truth can change.",
        "So the cache gives out a ticket with each miss, and a delete makes it void. Whoever comes too late is refused.",
        "The cache has to remember open tickets, and our own small addition has to run in it. And if the database's copies are behind, a fresh ticket can still bring an old value. So after a change, I'd read from the main database for a few seconds.",
        "If a wrong value did no harm for an hour, I'd save myself the trouble."
      ],
      real: { t: "Facebook built this into its cache and calls it a lease. A miss gives out a token for the key, and a delete makes that token invalid.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } },

    { id: "crowd", short: "5,000 at once", touch: ["cache", "db"],
      ask: "The page of a new game console gets 5,000 visits a second. Its price has just changed, so the key is gone. The database needs 50 milliseconds to answer. What happens in that time?",
      opts: [
        { t: "Everybody who doesn't find it asks the database", red: ["db", "app"],
          go: ["cache!:console: deleted", ["app>db:console?", "app>db:console?", "app>db:console?"], "db!:250 times the same", "db!x:slower: 2,000 times", "mina!x:waits"],
          fx: "With ten visits a second, nobody would notice, and that's the case for nearly all products. But here, 250 requests come in during those 50 milliseconds. That makes the database slower, so it takes longer, and still more come in. One popular product can bring everything down." },
        { t: "One fetches it, and the others wait", red: ["app", "mina"],
          go: ["cache>app:server 3 is fetching", "app>cache:there yet?", "app>cache:there yet?", "app!:250 requests wait", "app!x:server 3 has crashed"],
          fx: "The database only gets one question, and everybody sees the newest value. For a bank balance, I'd do it like this. But 250 visitors wait, and their servers with them. If the one who's fetching dies, all of them wait until somebody notices." },
        { t: "One gets the ticket. The others take the old copy for a moment", best: true,
          go: ["cache>app:ticket for server 3", "cache>app:others: the old one", "app>db:server 3 reads it", "app>cache:keep this, ticket 56"],
          fx: "A delete doesn't throw the old copy away at once. It's only marked as old, and stays for ten seconds. There's one ticket at a time, and it's good for two seconds. If server 3 dies, the next one gets a new ticket. The others show the old price for 50 milliseconds. Checkout reads from the database anyway." }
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
          go: ["cache!:the kettle: 50 minutes", "app>cache:keep: product 9,001", "cache!x:the kettle is out", "app>db:the kettle, again"],
          fx: "It needs nearly no work: a line, first in, first out. With things that are all equally popular, it's good enough. But age says nothing about whether something is needed. The kettle is out just because it was one of the first, though it's read a hundred times a second." },
        { t: "The one that hasn't been read for the longest time", red: ["cache", "db"],
          go: ["app>cache:robot: product 1, 2, 3...", "cache!:all of them 'just read'", "cache!x:popular ones pushed out", "db!x:98% becomes 80%"],
          fx: "This is what most caches do, and on a normal day it's right: what was read lately will be read again. But the robot reads each product exactly once, 2 billion of them. All of them look new. They push out what people really want, although nobody will ever ask for them again." },
        { t: "New ones go into a small part first. Whoever is read a second time gets into the large one", best: true,
          go: ["app>cache:a robot reads everything", "cache!:asked once: small part", "cache!:asked twice: large part", "cache!:the kettle stays"],
          fx: "A tenth of the memory is for new ones, and there, the oldest goes first. If something is read again while it's in there, it moves to the large part. There, the one that hasn't been read for the longest time has to go. The robot's products only push each other out." }
      ],
      beats: [
        "Being read once says little. Being read twice says that somebody will probably come a third time.",
        "So new things go into a small part first, and only move to the large one when they're read again.",
        "Something that's suddenly popular has to be fetched, and proves itself with the second visit. And two parts mean one more number to choose, the size of the small one.",
        "If everything fits into the memory, nothing has to go, and I wouldn't think about it."
      ] },

    { id: "down", short: "A cache machine dies",
      ask: "Machine 4 of 10 doesn't answer anymore. It had a tenth of all keys, and got 50,000 reads a second. Where do those go now?",
      opts: [
        { t: "To the database, until machine 4 is back", red: ["db", "app"],
          go: ["app>cache:product 7?", "cache!x:machine 4: silence", "app>db:50,000 reads a second", "db!x:manages 20,000", "mina!x:the whole shop is down"],
          fx: "It's what happens by itself if nobody thinks about it. With 30 machines and a strong database, it would even work. But here, one of ten machines means more than twice what the database can take. So a tenth of the cache fails, and the whole shop is down." },
        { t: "Spread its keys over the other nine", red: ["cache", "db"],
          go: ["app>cache:product 7? (machine 5)", "cache>app:don't have it", "app>db:product 7", "cache!:machine 5: the console", "cache!x:machine 5 dies, too"],
          fx: "The ring makes this easy, and after a minute, all is well again. But it's a reaction to a guess. If machine 4 is back after ten seconds, all keys move twice, and old copies stay behind on the others. And if it died because of one very popular key, that key now goes to the next machine. Then that one dies." },
        { t: "To a few spare machines, where copies only last ten seconds", best: true,
          go: ["app>cache:product 7?", "cache!x:machine 4: silence", "app>spare:product 7?", "spare>app:don't have it", "app>db:product 7", "app>spare:keep it for 10 seconds"],
          fx: "Whoever gets no answer within 20 milliseconds asks a spare. It's empty, but the popular products are there after the first question. The rest is limited: at most 5,000 of these reads a second may go to the database, and others get a page without the price. Deletes aren't sent to the spares. That's why copies last only ten seconds. It's older than we've agreed on, but only while a machine is down." }
      ],
      beats: [
        "The cache hides a load that the database can't take. So when a part of it fails, something has to stand in between.",
        "Two spare machines take over the keys of a dead one. Their copies only last ten seconds, because they don't get any deletes.",
        "They do nothing most of the time. And in the first second, they're empty, so I need a limit in front of the database as well.",
        "With a hundred cache machines and a database at half its limit, I'd let the one percent go through."
      ],
      real: { t: "Facebook keeps about one machine in a hundred for this, and calls the group gutter. The paper explains why they don't spread the keys: a single one can make up a fifth of a machine's requests, and would bring down the next one.", u: "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "hot", t: "One product gets more reads than a machine can take", red: ["cache"],
      go: ["mina>app:the console!", "app>cache:console?", "cache!:150,000 for one key", "cache!x:machine 6: 100,000 at most", "app!:others on machine 6 wait"],
      ask: "A famous person shows a game console. Now 150,000 people a second want to see that one page. Its key is on machine 6, and that manages 100,000. The other nine have nothing to do. What now?",
      a: ["A new machine doesn't help, because one key is always on one machine. And everything else that's on machine 6 gets slow, too, although nobody has done anything to it.",
          "So for the most popular keys, each shop server keeps its own copy, but only for one second. With 200 servers, that's at most 200 reads a second for machine 6, and no longer 150,000. The price can then be a second older. That's within what we've agreed on.",
          "Which keys those are, nobody knows beforehand. Each cache machine counts a sample, one of a hundred reads. If a key has more than 10,000 a second, it says so with the answer: 'keep this for a second'. When it gets quieter, it stops saying that."],
      line: "For the most popular things, each server may keep a copy for a second." },
    { id: "cold", t: "The power was off, and the whole cache is empty", red: ["cache", "db"],
      go: ["cache!:empty, all ten", "mina>app:red kettle?", "app>cache:don't have it", "app>db:500,000 reads a second", "db!x:manages 20,000"],
      ask: "After a power cut, everything starts again: shop, database, cache. The cache is completely empty. The shop opens its doors, and is down again after two seconds. Why, and how do you get it open?",
      a: ["Without copies, everything goes to the database, 25 times what it can take. It answers so slowly that the servers give up, before they've put anything into the cache. So the cache stays empty, and it never gets better by itself.",
          "So I'd open the doors slowly. The shop lets at most 15,000 reads a second through to the database. Whoever doesn't get one sees a simple page: please wait a moment. As half of the visits go to a few hundred products, those are there after the first second. After a few minutes, nearly everybody gets in.",
          "Before opening, a program can also load the 100,000 most popular products from yesterday's list. At 15,000 a second, that takes seven seconds. And I'd practice this once a year. A cache that's always been full hides how weak the database behind it has become."],
      line: "An empty cache is the most dangerous moment. Open slowly." },
    { id: "none", t: "Somebody asks for products that don't exist", red: ["cache", "db"],
      go: ["mina>app:product 999000001?", "app>cache:don't have it", "app>db:don't have it either", "app!:nothing to keep", "db!x:30,000 of those a second"],
      ask: "A badly written program goes through product numbers that have never existed, 30,000 a second. The hit rate falls, and the database is at its limit. But isn't that just what the cache is for?",
      a: ["The cache only keeps what exists. So for each of these numbers, it says 'don't have it', the database says so as well, and nothing is stored. The next question for the same number goes the same way.",
          "First: 'doesn't exist' is also an answer. I'd keep it, but only for a minute, and in a small part of its own, so that it doesn't push out real products. When a product is created, its key is deleted like with any change.",
          "But if each number is a different one, that doesn't help. Then a filter comes in: a small table in each server that says 'surely not' or 'perhaps', for all 2 billion real numbers. It needs about 2.5 GB. New products are added to it before they go online. And whoever asks for 30,000 things that don't exist gets a limit."],
      line: "'There's no such thing' is an answer, too. Keep it." },
    { id: "behind", t: "The price is old again, although everything was deleted", red: ["cache", "db"],
      go: ["app>db:main one: $29", "app>cache:delete product 7", "app>cache:new ticket, please", "app>db:copy, 2 s behind: $39", "app>cache:keep $39, ticket 57"],
      ask: "To take some load off it, the database got two copies for reading. Since then, some prices stay old for up to an hour. Each change is deleted correctly, and no ticket is void. Where does the old price come from?",
      a: ["From the copy. The key is deleted, a reader gets a fresh, valid ticket, and asks a copy that's two seconds behind. That one honestly says $39. So the old price gets into the cache with a new ticket, and stays.",
          "The delete was too early for this copy. So after each delete, the cache remembers for ten seconds: this key has just changed. Whoever gets a ticket in that time is told to ask the main database. That's only 500 changes a second, so it can take that.",
          "And the log reader reads from the slowest copy, and not from the main database. So its delete comes when all copies have the new price. If a copy is more than ten seconds behind, nobody may read from it."],
      line: "A fresh ticket doesn't help if you ask somebody who's behind." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "redis", q: "Redis or Memcached?",
      weak: "Redis, because everybody uses it.",
      strong: "For this design, both would work, because I only need 'get', 'set' and 'delete'. Memcached does just that, uses all processors of a machine, and is hard to break. Redis can do more: lists, counters, sorted sets, small programs that run inside. The tickets are such a small program, so I'd take Redis here. The risk is that people then store things in it that exist nowhere else. A cache may be emptied at any time. A list of open orders may not. So I'd have two separate groups: one that may lose everything, and one that saves to disk. " },
    { id: "not", q: "What would you never put into this cache?",
      weak: "Large things.",
      strong: "Things where an old value does harm: the price at checkout, the last piece in stock, whether somebody may see something. They come from the database, and that's few enough reads. Then things that hardly anybody asks for twice, such as search results with ten filters. And things that belong to one person need care. If the key is only 'cart', the next visitor sees somebody else's. So the person is part of the key, and I'd test that with two invented people all the time. And errors: if 'please wait' is kept for an hour, one bad second becomes a bad hour." },
    { id: "measure", q: "Which numbers do you watch?",
      weak: "The hit rate.",
      strong: "The hit rate is the first, but alone it can mislead. If it goes from 98 to 96%, that looks harmless, and the database gets twice as much. So I'd watch the reads that reach the database, and what it could still take. Then I'd split it by kind: search results may only be at 20%, and shouldn't be in there. How old is what we show? A small program takes 100 random keys a minute and compares them with the database. That finds mistakes that nobody reports. How far behind is the log reader?" },
    { id: "ttl", q: "Why does each copy run out after an hour, if you delete everything anyway?",
      weak: "To save memory.",
      strong: "It's for the mistakes I don't know yet. Somewhere there's a bug, and a delete gets lost. Then the wrong price is there for an hour, and not until somebody complains. Why an hour, and not a minute? Each product that runs out has to be fetched again. With 200 million copies, that's up to 55,000 a second, if all of them are read all the time.  I'd add some chance: between 50 and 70 minutes. Otherwise everything that was loaded in the morning runs out in the same second. For the few hundred most popular ones, somebody fetches them again shortly before they run out." },
    { id: "write", q: "Could the cache also take the writes, and pass them on to the database later?",
      weak: "Yes, that makes writing faster.",
      strong: "For some things, that's good. The number of views of a product can go up a thousand times a second in memory, and be saved every ten seconds. If the machine dies, ten seconds of views are missing, and nobody cares. For prices or orders, I wouldn't do it. 'Saved' would then only mean that it's in the memory of one machine. To be safe, I'd need copies and a log, and then I'd have built a second database. Checkout would also have to ask the cache, because only that has the newest value. We have 500 changes a second. The database manages those easily, so there's nothing to gain." },
    { id: "regions", q: "Now there's a second data center in Europe, with a copy of the database. What about the cache?",
      weak: "It gets a copy of our cache.",
      strong: "It gets a cache of its own, filled by its own visitors, from the copy of the database there. What has to travel are the deletes. If the delete arrives in Europe before the new price has reached the database's copy there, the next reader brings the old one back. So the deletes must come from the log of the copy in Europe, and not from here. Then they can't be too early. A person who changes something in Europe writes to the main database here, and should see the change. So for a few seconds, their own reads go here, too." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "Redis with three machines.",
      strong: "First I'd look at what's really slow. Often it's one query without an index, and then nobody needs a cache. If it is: one Redis, with a second one that takes over. A small Python function wraps it all: look into the cache, else the database, then store. All teams use that one. After each change, the key is deleted, and each copy runs out after ten minutes. The function also has a lock, so that only one fetches the same thing. I'd leave out the log reader, the spares and the two-part memory. But from the start, I'd limit how many reads a second may go to the database." }
  ]
});
}
