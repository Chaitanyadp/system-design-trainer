// Google Docs. The format is described in CLAUDE.md.
{
// A saved change has about 100 bytes, and usually one letter in it.
const IN = v => v.people * v.rate;
const size = mb => mb < 1 ? "less than 1 MB" : mb < 1000 ? ABOUT(mb) + " MB" : ABOUT(mb / 1000) + " GB";

CASE({
  id: "docs",
  name: "Google Docs",
  prompt: "Design a text editor like Google Docs: several people type in the same document at the same time, and all of them end up with the same text.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many people type in one document at the same time?", key: true,
      a: "Usually two or three. We promise that 100 works.",
      why: "So one server can handle a whole document. That makes the hardest question much easier." },
    { q: "Do they work in the same sentence?", key: true,
      a: "It happens all the time, for example in a meeting.",
      why: "So 'the last one to save wins' would throw away somebody's words." },
    { q: "How quickly do you see your own letters?", key: true,
      a: "At once. And those of the others within half a second.",
      why: "Your own letters can't wait for a server. So for a moment, two people see different texts." },
    { q: "Does it have to work without a network?", key: true,
      a: "Yes, on a train for example. When you're back, it's put together.",
      why: "Then a change can be hours old when it arrives." },
    { q: "May a letter get lost once it says 'saved'?", key: true,
      a: "Never.",
      why: "So 'saved' may only appear when the change is on several disks." },
    { q: "Do we need old versions?", key: false,
      a: "Yes. Who changed what, and back to last week.",
      why: "Good news: if you store changes anyway, you nearly get this for free." },
    { q: "What about pictures and tables?", key: false,
      a: "Yes, but let's talk about text first.",
      why: "Text is the hard part. A picture is just one more thing with a place in the text." },
    { q: "Who may open a document?", key: false,
      a: "We have a service for that. It says who may read and who may write.",
      why: "You can use it and leave it out. But it's worth asking what happens when a right is taken away." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "One letter becomes a hundred bytes",
    intro: "Every few letters, a small message goes to the server. It says who changed what, where, and in which version. Look at the last number.",
    inputs: [
      { k: "people", label: "People typing right now", min: 10000, max: 5000000, step: 10000, val: 500000, f: v => ABOUT(v) },
      { k: "rate", label: "Messages a second from each", min: 1, max: 10, step: 1, val: 4, f: v => String(v) },
      { k: "others", label: "Others who have it open", min: 1, max: 20, step: 1, val: 2, f: v => String(v) }
    ],
    out: [
      { f: v => ABOUT(IN(v)), t: "changes arrive each second" },
      { f: v => ABOUT(IN(v) * v.others), t: "messages go out to the others each second" },
      { f: v => size(IN(v) * 100 / 1e6 * 3600), t: "of changes to store in a busy hour" }
    ],
    say: v => `${ABOUT(v.people)} people who type send ${v.rate === 1 ? "one message" : v.rate + " messages"} a second each. That's ${ABOUT(IN(v))} changes a second. ${v.others === 1 ? "One other person has" : v.others + " others have"} the document open, so ${ABOUT(IN(v) * v.others)} messages go out. For one document, that's nothing: a few messages a second. So this is easy to split by document. A change needs about 100 bytes for usually one letter, so ${size(IN(v) * 100 / 1e6 * 3600)} come together in a busy hour. The text itself is a hundredth of that. So I'd store changes, but I'd have to press them together at some point.`,
    more: v => [
      `If one server holds 10,000 open documents, and each has ${v.others + 1} people in it, one of whom is typing, that's ${N(Math.ceil(v.people / 10000))} ${Math.ceil(v.people / 10000) === 1 ? "server" : "servers"}, plus some in reserve.`,
      "A page of text has about 3,000 letters. Written letter by letter, its changes are 300 KB. The finished page is 3 KB."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "lena", k: "caller", c: 0, r: 0, t: ["Lena's", "browser"], from: 0 },
    { id: "rui", k: "caller", c: 0, r: 2.15, t: ["Rui's", "browser"], from: 0 },
    { id: "web", k: "service", c: 1.6, r: 1, t: ["Web", "server"], from: 0, to: 0 },
    { id: "db", k: "store", c: 3.2, r: 1, t: ["Documents"], from: 0, to: 3 },
    { id: "doc", k: "service", c: 1.6, r: 1, t: ["Document", "server"], from: 1 },
    { id: "who", k: "store", c: 1.6, r: 0, t: ["Who has", "which one"], from: 3 },
    { id: "log", k: "store", c: 3.2, r: 1, t: ["Changes"], from: 4 },
    { id: "full", k: "store", c: 4.8, r: 1, t: ["Full", "copies"], from: 4 },
    { id: "here", k: "store", c: 3.2, r: 0, t: ["Cursors"], from: 5 },
    { id: "own", k: "store", c: 1.6, r: 2.15, t: ["Kept in", "his browser"], from: 6 }
  ],
  edges: [
    ["lena", "web", { r: "hvh", to: 0 }], ["rui", "web", { r: "hvh", to: 0 }], ["web", "db", { to: 0 }],
    ["lena", "doc", { r: "hvh" }], ["rui", "doc", { r: "hvh" }], ["doc", "db", { from: 1, to: 3 }],
    ["lena", "who"], ["who", "doc"], ["doc", "log"], ["log", "full"], ["doc", "here", { r: "hvh" }], ["rui", "own"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    lena: { job: "Shows Lena her own letters at once. It keeps in mind which of them the server has confirmed, and adapts what comes from others." },
    rui: { job: "Does the same for Rui. For a moment, he sees a slightly different text than Lena. A moment later, both see the same." },
    doc: { job: "Decides the order. For this document, there's exactly one such server. It gives each change a number, adapts it to the ones before, saves it, and sends it on.",
      gone: "Everybody can go on typing, but it says 'not saved yet'. After about ten seconds, another server takes over the document.", hurts: ["lena", "rui"] },
    who: { job: "Knows which server has which document at the moment, and since which round. Each new owner gets a higher round number.",
      gone: "Documents that are open go on. New ones can't be opened until another copy of the list answers.", hurts: ["doc"] },
    log: { job: "Every change of a document, in order: number 41, 42, 43. It's on three machines, and only takes a change if its number is really the next one and it comes from the latest round.",
      gone: "Nothing can be confirmed. Everybody can go on typing, and it says 'not saved yet'.", hurts: ["doc"] },
    full: { job: "The whole text as it was after change 500, 1,000 and so on. Opening a document starts from the last one.",
      gone: "Documents open more slowly, because all changes have to be played from the beginning.", hurts: ["doc"] },
    here: { job: "Where everybody's cursor is, and who's here. Only in memory, because it's worthless after a few seconds.",
      gone: "The colored cursors disappear. Typing goes on.", hurts: ["lena", "rui"] },
    own: { job: "The text as Rui last got it, its number, and what he's typed since. It's on his disk, so he can close the laptop and open the document again without a network.",
      gone: "Without a network, his changes would be gone when he closes the window.", hurts: ["rui"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Two people, one sentence", step: 0, on: ["lena", "rui", "web", "db"],
      go: ["lena>web:Meet on Monday", "web>db:Meet on Monday", "rui>web:Meet Monday at 9", "web>db:Meet Monday at 9", "lena!x:where's my 'on'?"],
      say: "The document says 'Meet Monday'. Lena adds 'on', and Rui adds 'at 9', at the same moment. Each browser sends the whole text. Rui's arrives last, and Lena's word is gone. Nobody gets an error.",
      m: ["Changes that survived", "1 of 2"] },
    { t: "Send changes, not texts", step: 1, on: ["doc"], off: ["web"],
      go: ["lena>doc:at 5: 'on '", "doc!:number 41", "rui>doc:at 11: ' at 9', after 40", "doc!:41 added 3: so at 14", "doc>lena:42: at 14: ' at 9'", "doc>rui:41: at 5: 'on '"],
      say: "Now the browsers only say what changed. Rui means place 11, but he hasn't seen Lena's word yet. The server knows that, because he says 'after 40'. Lena has added three letters before it, so 11 becomes 14.",
      m: ["The text now", "Meet on Monday at 9"] },
    { t: "Your own letters don't wait", step: 2, on: [],
      go: ["lena!:shows it at once", "lena>doc:first bundle", "lena!:collects the next ones", "doc>lena:first one is number 43", "lena>doc:second bundle, after 43"],
      say: "Lena sees each letter the moment she types it. Her browser sends one bundle, and collects the next letters until the server has confirmed it. If something comes from Rui in between, it adapts both: his change to her open letters, and hers to his.",
      m: ["Bundles on the way", "at most 1"] },
    { t: "One server for each document", step: 3, on: ["who"],
      go: ["lena>who:where's 'Offsite'?", "who>lena:server 7, round 3", "lena>doc:I'm at 44", "rui>doc:I'm at 44"],
      say: "Somebody has to decide which change comes first. For each document, that's exactly one server. A list knows which. Lena and Rui end up at the same one, and another document may be somewhere else.",
      m: ["Servers that decide here", "1"] },
    { t: "Saved means saved", step: 4, on: ["log", "full"], off: ["db"],
      go: ["lena>doc:at 0: 'Team: '", "doc>log:number 45", "log>doc:on two of three disks", ["doc>lena:45 is saved", "doc>rui:45: 'Team: '"], "log>full:after 500: the whole text"],
      say: "Each change is added to a list, and nothing is overwritten. Only when it's on two of three disks does Lena see 'saved'. After 500 changes, the whole text is stored once. So opening a document never means playing 40,000 changes.",
      m: ["Changes to play when opening", "at most 500"] },
    { t: "Where are the others?", step: 5, on: ["here"],
      go: ["rui>doc:cursor at 20, after 45", "doc>here:Rui: 20", "doc>lena:Rui: 20", "lena!:types 3 letters before it", "lena!:Rui: 23"],
      say: "Lena sees a small colored line where Rui is. His cursor moves many times a second, and nobody needs to know tomorrow where it was. So it's never saved, and when the server is busy, positions are simply skipped.",
      m: ["Cursor positions stored", "0"] },
    { t: "Two hours on the train", step: 6, on: ["own"],
      go: ["rui>own:60 changes, after 45", "rui!:no network", "own>rui:here they are", "rui>doc:60 changes, after 45", "doc!:adapts them to 46 to 90", "doc>log:91 to 150, in one go", ["doc>rui:91 to 150, and 46 to 90", "doc>lena:91 to 150"]],
      say: "Rui types in the train. His browser keeps everything, and remembers the last number that it knew: 45. Two hours later, Lena is at 90. The server adapts his 60 changes to hers, just like it does for half a second.",
      m: ["Words lost", "0"] },
    { t: "Undo, but only mine", on: [],
      go: ["lena!:undo", "lena>doc:take back my 151", "doc!:adapted to 152 to 400", "doc>log:number 401", "doc>rui:401: without 'Draft: '"],
      say: "Lena writes 'Draft:' at the top. That's 151. Rui goes on typing, up to 400. Now she presses undo. The last change isn't hers, so her browser looks for her own and turns it around. That's a new change: 401.",
      m: ["Rui's words that disappear", "0"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "merge", short: "Two at the same time",
      ask: "The text is 'Meet Monday'. Lena adds 'on' in the middle, and Rui adds 'at 9' at the end, in the same second. What should be there, and how do you get there?",
      opts: [
        { t: "One at a time: whoever types locks the paragraph", red: ["web", "rui"],
          go: ["lena>web:I'm in this paragraph", "web>rui:locked by Lena", "rui!:waits", "lena!:gets a coffee", "rui!x:still locked"],
          fx: "Nothing can collide, and it's easy to build. For a form with fields, I'd do it. But people in a meeting want to work in the same paragraph. And if Lena goes for a coffee, somebody has to decide when her lock ends. In Rui's browser, the most common word is then 'locked'." },
        { t: "Send the whole text, and compare on the server", red: ["web", "db"],
          go: ["lena>web:Meet on Monday", "rui>web:Meet Monday at 9", "web!:compares three texts", "web>db:Meet on Monday at 9", "web!x:next time it has to guess"],
          fx: "With the old text next to it, a server can find out what each of them did. That's how programmers put code together, and here it even works. But they save every hour, and not four times a second. A whole text for each letter is a lot. And if both change the same word, a comparison can only guess what they did." },
        { t: "Send only what changed. One server puts it in order, and adapts the places", best: true,
          go: ["lena>doc:at 5: 'on '", "doc!:number 41", "rui>doc:at 11: ' at 9', after 40", "doc!:41 added 3: so at 14", "doc>lena:42: at 14: ' at 9'", "doc>rui:41: at 5: 'on '"],
          fx: "Each change says what, where, and after which number. If others were saved in between, the server shifts the place: 11 becomes 14. If both type at exactly the same place, the change with the lower number stands first. The browsers follow the same rules for what they've typed themselves. So all of them get the same text. This is called operational transformation." }
      ],
      beats: [
        "A place in the text is only true for the version in which somebody saw it. By the time it arrives, it may have moved.",
        "So a change says after which number it was made. One server gives numbers, and shifts the place by everything that came in between.",
        "The rules for shifting are hard to get right, above all with bold text and lists. And there has to be a server that decides.",
        "If devices had to work together without any server, I'd give each letter a fixed name of its own instead. That's called a CRDT."
      ],
      real: { t: "Google explained in 2010 how its editor does this. The server keeps a numbered list of all changes. A new one is adapted to everything that was saved since the version that this browser knew.", u: "https://drive.googleblog.com/2010/09/whats-different-about-new-google-docs.html" } },

    { id: "echo", short: "See your own letters", touch: ["lena", "rui"],
      ask: "The way to the server and back takes 100 milliseconds, and on a phone sometimes a second. When does Lena see the letter that she's just typed?",
      opts: [
        { t: "When the server has confirmed it", red: ["lena"],
          go: ["lena>doc:'T'", "doc!:number 43", "doc>lena:43: 'T'", "lena!x:every letter, late"],
          fx: "Then everybody always sees the same text, and there's nothing to adapt in the browser. That's how old terminals worked, and for a button it's fine. But if letters come a tenth of a second late, typing feels sticky. On a phone with a weak signal, it's unusable." },
        { t: "At once, and each letter is sent immediately", red: ["doc", "lena"],
          go: ["lena>doc:'T', after 42", "lena>doc:'e', after 42 and 1", "lena>doc:'a', after 42 and 2", "doc!:Rui's 43 came between", "doc!x:adapts each for each state"],
          fx: "Now it feels right. But Lena may have ten letters on the way that nobody has confirmed. Each of them was typed on top of a state that only her browser knows. If something from Rui arrives in between, the server and the browser have to keep track of all these states. It's possible, but it's where the mistakes are." },
        { t: "At once. But only one bundle is on the way, and the rest waits", best: true,
          go: ["lena!:shows it at once", "lena>doc:first bundle", "lena!:collects the next ones", "doc>lena:first one is number 43", "lena>doc:second bundle, after 43"],
          fx: "The browser has three things: what's confirmed, one bundle on the way, and what was typed since. When something comes from Rui, it's adapted to the last two, and they are adapted to it. So the server only ever sees changes that follow a state it knows. With a slow network, bundles get larger, and not more." }
      ],
      beats: [
        "Your own letters have to be there at once. So for a moment, the browser is ahead of the server.",
        "I'd show them right away, but never have more than one bundle on the way. The rest is collected until the answer comes.",
        "The others see my letters one round trip later than they could. With 100 milliseconds, nobody notices. With two seconds, text appears in chunks.",
        "For a drawing with thousands of points a second, I'd send without waiting, and accept that the last one wins."
      ],
      real: { t: "Google Docs does just this. Your own changes appear without waiting for the server, and the browser never has more than one unconfirmed change on the way.", u: "https://drive.googleblog.com/2010/09/whats-different-about-new-google-docs.html" } },

    { id: "home", short: "Who decides the order",
      ask: "There are 50 servers. Lena's connection ends at server 7, and Rui's at server 12. Both send a change to the same document. Who gives the numbers?",
      opts: [
        { t: "Any server. The database keeps them in order", red: ["doc", "db"],
          go: ["lena>doc:server 7: after 44", "rui>doc:server 12: after 44", "doc>db:45, if 44 is the last", "doc>db:45, if 44 is the last", "db!x:one has to start again"],
          fx: "This is correct, and no server is special. With one change a minute, I'd do it. But we promised 100 people, and that's 400 changes a second for one document. Reading, adapting and saving takes about 10 milliseconds, and in that time four others arrive. So nearly each one finds that another was faster, and starts again. And the servers still have to tell each other what's new." },
        { t: "The first person's browser", red: ["lena", "doc"],
          go: ["rui>doc:for Lena, please", "doc>lena:Rui: at 11: ' at 9'", "lena!:gives it number 45", "lena!x:closes her laptop"],
          fx: "Then we hardly need any servers, and some games between two players work like that. But Lena's laptop has a weak connection, and everybody waits for it. When she closes it, somebody else has to take over in the middle of a sentence. And her browser could make up what Rui has written." },
        { t: "For each document, one server. A list says which", best: true,
          go: ["lena>who:where's 'Offsite'?", "who>lena:server 7, round 3", "lena>doc:I'm at 44", "rui>doc:I'm at 44"],
          fx: "All connections for one document end at the same server. It has the text in memory, and gives out numbers without asking anybody. The 400 changes a second from 100 people are no problem for it. If it dies, the list gives the document to another one, with a higher round number. Other documents are on other servers, so all of it can grow." }
      ],
      beats: [
        "Two changes need an order, and somebody has to decide it. The fastest is one server that asks nobody.",
        "So each document has exactly one home at a time. A small, reliable list knows which server that is, and since which round.",
        "If that server dies, this document stands still for about ten seconds. And a document can't be busier than one server can manage.",
        "If each change stood for itself, such as a like, I'd let any server take it."
      ],
      real: { t: "Figma's design tool does it in the same way: each open document has a server process of its own, and that one decides the order.", u: "https://www.figma.com/blog/how-figmas-multiplayer-technology-works/" } },

    { id: "save", short: "What gets stored",
      ask: "The document has 40 pages. Lena types a comma. What do you write to the disk?",
      opts: [
        { t: "The whole document, each time", red: ["db", "doc"],
          go: ["lena>doc:a comma", "doc>db:40 pages", "lena>doc:a space", "doc>db:40 pages", "db!x:480 KB a second for 4 B"],
          fx: "It's simple, and there's always exactly one truth. For notes that are saved when you close them, that's best. But 40 pages are 120 KB, and she types four letters a second. And yesterday's text is overwritten, so 'what was here before?' has no answer." },
        { t: "The whole document, every 30 seconds", red: ["doc", "lena"],
          go: ["lena>doc:two sentences", "doc!:only in memory", "doc!x:dies after 20 seconds", "lena!x:it said 'saved'"],
          fx: "Now that's little work, and most of the time it goes well. But if the server dies in between, up to 30 seconds are gone. You could say 'saved' only every 30 seconds. Then somebody who closes the laptop after the last word has to wait for it." },
        { t: "Add each change to a list. Store the whole text now and then", best: true,
          go: ["lena>doc:at 0: 'Team: '", "doc>log:number 45", "log>doc:on two of three disks", ["doc>lena:45 is saved", "doc>rui:45: 'Team: '"], "log>full:after 500: the whole text"],
          fx: "A change has 100 bytes, and adding to the end is the fastest thing a disk can do. First it's stored, and then everybody hears of it. That still fits into our half second: up to 250 milliseconds in the bundle, 50 to the server, about 20 to save and 50 to Rui make 370. Only with a weak signal, it takes longer. Every 500 changes, a helper builds the whole text from the last copy and the changes since. If that fails, nothing's lost: it's done again. After a month, old changes are pressed together, a minute at a time." }
      ],
      beats: [
        "A change is tiny and the text is large. And I want to know later who changed what.",
        "So each change is added to a list. It's 'saved' when two of three disks have it. Every 500 changes, the whole text is stored as well.",
        "The list is a hundred times larger than the text. So after a month, I'd press old changes together, and keep one version for each minute.",
        "If nobody worked together and nobody needed old versions, I'd store the text when it's closed."
      ] },

    { id: "here", short: "Where the others are",
      ask: "Lena wants to see where Rui is in the text. His cursor moves up to 20 times a second. How does she hear about it?",
      opts: [
        { t: "Like every other change, with a number, in the list", red: ["log", "doc"],
          go: ["rui>doc:cursor at 20", "doc>log:number 46: Rui at 20", "rui>doc:cursor at 21", "doc>log:number 47: Rui at 21", "log!x:6 times as much to store"],
          fx: "There's only one way for everything, and the order is always right. But a cursor moves far more often than somebody types, also when they're only reading. With 20 movements and 4 letters a second, five of six entries would be cursors, on three disks, and worthless after a second. And in the history, you'd find where Rui was on Tuesday." },
        { t: "Not at all. It's only decoration", red: ["lena", "rui"],
          go: ["lena!:rewrites a sentence", "rui!:rewrites the same one", "lena>doc:a new sentence", "rui>doc:a new sentence", "lena!x:now it's there twice"],
          fx: "It saves a lot, and the texts still come out the same. But what the rules put together isn't always what people wanted. If both rewrite the same sentence, there are two of them. The cursor is what prevents that: people see that somebody's there, and wait or talk to each other." },
        { t: "Beside the changes: only in memory, only the latest, and it may get lost", best: true,
          go: ["rui>doc:cursor at 20, after 45", "doc>here:Rui: 20", "doc>lena:Rui: 20", "lena!:types 3 letters before it", "lena!:Rui: 23"],
          fx: "Cursors take the same connection, but are never stored and get no number of their own. They only say after which change the place was true, so that it can be shifted. The server passes on at most five a second for each person, and only the latest one. Lena's browser moves it along when she types before it. If nothing is heard from Rui for 30 seconds, his cursor disappears." }
      ],
      beats: [
        "A letter has to be kept forever. A cursor is worthless after a second. So they shouldn't share a lane.",
        "Cursors stay in memory, only the latest for each person, at most five times a second. If the server is busy, they're the first thing to be left out.",
        "After a restart, all cursors are gone for a moment. And with 100 people, it gets confusing, so I'd only show those who are typing.",
        "If it mattered later where somebody had looked, as in a training course, I'd record it, but separately."
      ] },

    { id: "train", short: "Without a network",
      ask: "Rui sits on a train for two hours and rewrites a paragraph. In the meantime, Lena has added 45 changes. What happens when his laptop is back?",
      opts: [
        { t: "Without a network, he can only read", red: ["rui"],
          go: ["rui!:no network", "rui!:read only", "rui!:writes in another program", "rui>doc:pastes everything over it", "doc!x:Lena's changes are gone"],
          fx: "Nothing can go wrong, and for a contract that's just been signed I'd do it. But people don't stop working. Rui writes in another program, and afterwards pastes everything back. Then Lena's changes are overwritten, and this time by hand." },
        { t: "He gets a copy, and puts it together himself later", red: ["rui", "lena"],
          go: ["rui!:'Offsite (Rui's copy)'", "rui>doc:upload the copy", "doc>lena:two documents now", "lena!x:which one is right?"],
          fx: "Nobody overwrites anybody, and with photos or tables from another program there's no better way. But then there are two documents, with 45 changes in one and 60 in the other. Somebody has to compare them, and usually nobody does." },
        { t: "His browser collects the changes, and sends them later with the old number", best: true,
          go: ["rui>own:60 changes, after 45", "rui!:no network", "own>rui:here they are", "rui>doc:60 changes, after 45", "doc!:adapts them to 46 to 90", "doc>log:91 to 150, in one go", ["doc>rui:91 to 150, and 46 to 90", "doc>lena:91 to 150"]],
          fx: "It's the same as with half a second, only longer. The changes are on his disk, with the number they're based on. When he's back, all 60 go as one bundle and are adapted to everything that has happened. They're saved together or not at all. So if the connection breaks, he sends the same bundle again, and nothing is there twice or half. If both have changed the same paragraph, he sees it, marked in color, with a way back. After 30 days, his text comes as a suggestion." }
      ],
      beats: [
        "To the server, two hours without a network are the same as a slow half second. The change says which number it follows.",
        "So the browser keeps everything on the disk, and sends it when it can. The server adapts it, as always.",
        "The letters come out the same for everybody. Whether the sentence still makes sense, no rule can say. So I'd show Rui what both have changed.",
        "If the content must not be mixed, as in a contract, I'd turn his changes into suggestions."
      ],
      real: { t: "Figma goes another way. After a break, the app loads a fresh copy of the document, and then puts its own offline changes on top.", u: "https://www.figma.com/blog/how-figmas-multiplayer-technology-works/" } },

    { id: "undo", short: "What undo means", touch: ["lena", "doc"],
      ask: "Lena wrote 'Draft: ' at the top, as number 151. Since then, Rui has written two paragraphs, up to number 400. Now she presses undo. What disappears?",
      opts: [
        { t: "The last change in the document", red: ["rui", "doc"],
          go: ["lena!:undo", "lena>doc:take back 400", "doc>rui:400 is gone", "rui!x:who deleted that?"],
          fx: "In a program for one person, undo means just that, and it's easy: the list goes backwards. But here, the last change is Rui's. He's typing, and his last word disappears before his eyes. He writes it again, and Lena presses undo once more." },
        { t: "Everything since her change: back to version 150", red: ["rui", "doc"],
          go: ["lena!:undo", "lena>doc:back to 150", "doc>log:number 401: as in 150", "doc>rui:two paragraphs are gone", "rui!x:my work!"],
          fx: "That's a useful button when somebody has ruined the whole document, and we have it in the history. But it takes everything along that came afterwards. Lena wanted to get rid of one word, and Rui loses two paragraphs." },
        { t: "Her own last change, turned around, and adapted to all that came later", best: true,
          go: ["lena!:undo", "lena>doc:take back my 151", "doc!:adapted to 152 to 400", "doc>log:number 401", "doc>rui:401: without 'Draft: '"],
          fx: "Her browser keeps a list of her own changes. Undo makes the opposite of the last one: 'insert Draft: at 0' becomes 'delete 7 letters at 0'. That's adapted to everything since, and then it's a normal change. If Rui has deleted those letters already, nothing happens. His words are never touched." }
      ],
      beats: [
        "For Lena, undo means 'take back what I did'. She doesn't mean what somebody else did in the meantime.",
        "So each browser remembers its own changes. Undo sends the opposite of the last one, adapted to everything since, as a new change.",
        "It can have odd results. If she deleted a sentence and Rui wrote something in that place, her sentence comes back beside his.",
        "If only one person can write at a time, undo is simply the last change."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "dies", t: "The document's server dies while three people are typing", red: ["doc"],
      go: ["lena>doc:bundle 18", "doc>log:number 402", "doc!x:dies before it answers", "who!:server 31, round 4", "lena>doc:bundle 18 again", "doc!:that's 402 already", ["doc>lena:18 is saved", "doc>rui:402, which you missed"]],
      ask: "The server has just saved Lena's bundle, and dies before it can tell her. What do the three see, and how do you make sure that her sentence isn't there twice?",
      a: ["They can go on typing, and it says 'not saved yet'. The list of servers notices after about ten seconds that this one is silent, and gives the document to another, with round 4. That one tells the list of changes that round 4 starts, and loads the last full copy and at most 500 changes, which takes less than a second.",
          "Then the browsers come back. Each says: I know everything up to 401, and my bundle 18 is still open. The new server looks into the list of changes. Each one there has the name of the browser and its bundle number. So it sees that Lena's bundle 18 is already number 402, and only answers. Rui only knows 401, so he gets 402 now.",
          "If the old server had died before saving, bundle 18 wouldn't be there, and it would be saved now. In both cases it's there exactly once. All 10,000 documents of this server have to find a new home at the same time, so the browsers wait a random moment, and the documents are spread over all servers."],
      line: "Send it again, with the same bundle number. The list of changes knows whether it's new." },
    { id: "two", t: "Two servers both think that the document is theirs", red: ["doc", "who"],
      go: ["who!:server 7 is silent", "who!:server 31, round 4", "doc>log:round 4 starts now", "doc!:server 7 is alive after all", "doc>log:403, from round 3", "log>doc:no, we're in round 4"],
      ask: "Server 7 wasn't dead, only cut off for 20 seconds. Now server 31 has the document, and server 7 as well. Lena is connected to one, and Rui to the other. Do they write two different documents?",
      a: ["For a moment, they see different texts. But nothing wrong is stored. Before server 31 reads anything, it tells the list of changes: round 4 starts now. What server 7 saved before that, server 31 reads. What comes afterwards with round 3 is refused.",
          "So server 7 knows that it's no longer in charge. It closes all connections for this document. Lena's browser asks the list of servers, gets to server 31, and sends its open bundle there. For that bundle, she has seen 'not saved yet' the whole time, and that was the truth.",
          "That's why a change is stored first, and only then sent to the others. If server 7 had already shown Lena's letters to somebody, they'd now have to disappear again. Whoever is allowed to show something has to be able to save it first."],
      line: "The storage decides who's in charge, and not the server itself." },
    { id: "crowd", t: "The boss shares a document with 20,000 people", red: ["doc"],
      go: ["lena>doc:a comma", "doc!:20,000 messages for it", "doc!x:4 commas: 80,000 a second", "rui>doc:another word", "doc!:waits in line"],
      ask: "At 10 o'clock, 20,000 employees open the same document, in which three people are still typing. Each letter has to go to everybody. What breaks, and what do you change?",
      a: ["The three who type only make a dozen changes a second. But times 20,000, that's 240,000 messages a second from one server, plus 20,000 full texts at 10 o'clock. The one server that decides the order shouldn't do that.",
          "So readers get servers of their own. Those take the changes from the document's server, just once each, and pass them on to 2,000 people. Ten of them are enough. The document's server then only knows the three who write, and these ten servers.",
          "With so many, I'd give up the half second for those who only read. They get a bundle once a second. The first full text comes from a cache, with its number, and then the changes after that number. Above 100 people, there are no cursors. If a reader may write and starts to, their connection moves to the document's server. But only 100 can write at once, as promised. Number 101 has to wait."],
      line: "One server decides. Many can pass it on." },
    { id: "apart", t: "Lena and Rui see different texts, and nobody notices", red: ["lena", "rui"],
      go: ["doc>lena:500: list and bold", "doc>rui:500: list and bold", "lena!:text A", "rui!:text B", "lena>doc:my checksum at 500", "doc>lena:not the same: load again"],
      ask: "A new version of the browser program has a mistake: with bold text inside a list, it shifts one place too far. Since this morning, Lena's text is different from Rui's. How do you find out, before somebody signs the wrong text?",
      a: ["Every 100 changes, each browser works out a checksum: a short number that comes out different if a single letter is different. It leaves out its own open letters, because the server doesn't know them yet. The server compares it with its own text at that same number. If they differ, this browser loads the text again, and the open changes are put on top.",
          "Loading again only helps until the next bold list. So if many differ and all of them have the new version, that version is taken back. Until then, the server's text counts. It's built from the list of changes, and can be built again at any time. The full copies are checked in the same way: a second program builds them once more, and compares.",
          "Every difference is reported, with both texts' changes, but only with the owner's permission, because it's their content. Such mistakes are in the rules for two changes that meet. So before each release, a program makes millions of random pairs, applies them in both orders, and checks whether the same text comes out."],
      line: "Texts can drift apart silently. Compare checksums." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "crdt", q: "Many new editors use CRDTs. Why don't you?",
      weak: "Because Google doesn't use them either.",
      strong: "With a CRDT, each letter gets a fixed name that never changes. Rui then says 'after letter 88', and not 'at place 11'. Nothing has to be shifted, and devices can put their changes together without a server. That's its strength: phones that talk directly to each other, or data that the server mustn't be able to read. The price is memory, because each letter has a name, and deleted ones leave a trace. Here, I have a server anyway, for rights and for saving, so shifting is enough. If I started today with a small team, I might take a finished CRDT library, because shifting is hard to write." },
    { id: "rights", q: "Rui's right to write is taken away while he's typing. What happens?",
      weak: "It works the next time he opens the document.",
      strong: "That could be days later. So the service for rights tells the document's server when something changes, and the server also asks by itself every minute, in case the message gets lost. From then on, it refuses his bundles, and his editor becomes read-only. What he's typed since isn't saved. It stays on his screen, and he can copy it. If he was on a train, his 60 changes arrive after he has lost the right. Then what counts is the moment when they arrive, and not when he typed them, because his clock can be wrong. If he may no longer read, the connection is closed." },
    { id: "comment", q: "A comment belongs to a sentence. What happens when the sentence is changed?",
      weak: "We save the comment with the place in the text.",
      strong: "A place alone would be wrong after the next letter. So the comment has a start and an end, and both are shifted with every change, just like a cursor. The document's server does that, because it sees all changes. If somebody types in the middle, the marked part gets longer. If the whole sentence is deleted, the comment has no place anymore. I wouldn't throw it away. It's shown at the side, with the old sentence as a quote. And if somebody undoes the delete, it goes back to its place, because the change knows what was there." },
    { id: "history", q: "How do you show the document as it was last Tuesday?",
      weak: "We store a copy every night.",
      strong: "The changes are all there, with a time and a name. So I take the last full copy before Tuesday noon, and play the changes up to noon on top. That's at most 500, so it's fast. For the colors that show who wrote what, I compare two versions. Changes are put together into sessions: Lena, from 9:10 to 9:40. After a month, I only keep one version for each minute, and after a year one for each session. If somebody deletes something for good, for example a password, it also has to go from the old changes and from every full copy since. That has to be planned." },
    { id: "ai", q: "An AI assistant should write in the document, too. How do you add it?",
      weak: "It replaces the text with a better one.",
      strong: "To the server, it's one more person with a cursor. It gets the text with a number, and sends changes that follow that number. But it needs ten seconds, and people go on typing. If it sent back the whole text, it would overwrite them. So its answer is compared with the version it had read, and becomes small changes. They're adapted like Rui's from the train. If somebody has worked in the same paragraph, it's better to show a suggestion than to mix two sentences. And it has its own name in the history, so undo can take back everything it did in one step." },
    { id: "picture", q: "Now add pictures and tables. Does your design still hold?",
      weak: "Yes, a picture is also just data.",
      strong: "Mostly. A picture is uploaded separately, and in the text there's one character that stands for it, with its number. So it moves along when somebody types before it. If its size is changed by two people at once, the last one wins, because half of each makes no sense. A table is harder. If Lena adds a row while Rui deletes a column, both have to work. So the document becomes a tree, and a change says in which cell it happens. The rules for shifting get more: each kind of change against each other kind. That's why I'd keep the number of kinds as small as possible." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same with fewer servers.",
      strong: "I wouldn't write the rules for shifting myself. There are good free libraries, for example Yjs, a CRDT, with editors that already work with it. One small server keeps the open connections and passes changes on. All of it runs on one machine at first, so 'which server has this document' isn't a question. Each change goes into a Postgres table: document, number, content. Every few hundred, the whole text is saved as well. Cursors come with the library. I'd leave out working without a network and the history. When one machine isn't enough, documents are split by their number." }
  ]
});
}
