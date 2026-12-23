// Google Docs. The format is described in CLAUDE.md.
{
// An edit takes about 100 bytes when it's saved, and usually holds one character.
const IN = v => v.people * v.rate;
const size = mb => mb < 1 ? "less than 1 MB" : mb < 1000 ? ABOUT(mb) + " MB" : ABOUT(mb / 1000) + " GB";

// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption, see: what each one has afterwards.
const OT = [
  { m: "lena>doc:Insert \"on \" at position 5", c: "Lena's browser sends her edit: insert \"on \" at position 5, just before \"Monday\"." },
  { m: "doc!:Saved as version 41", c: "The server applies it. The document was at version 40, so now it's version 41.", see: { server: "Meet on Monday" } },
  { m: "rui>doc:Insert \" at 9\" at position 11, based on v40", c: "Rui's edit arrives: insert \" at 9\" at position 11, the end of the text he sees. It's based on version 40, so he hasn't seen Lena's word yet." },
  { m: "doc!:Lena added 3 characters: 11 becomes 14", c: "Used as it is, position 11 would now be in the middle of \"Monday\". Lena added 3 characters before it, so the server changes 11 to 14. Then it saves version 42.", see: { server: "Meet on Monday at 9" } },
  { m: "doc>lena:Insert \" at 9\" at position 14", c: "Lena gets the corrected edit.", see: { lena: "Meet on Monday at 9" } },
  { m: "doc>rui:Insert \"on \" at position 5", c: "Rui gets Lena's edit. Now all three have the same text.", see: { rui: "Meet on Monday at 9" } }
];
const ECHO = [
  { m: "lena!:\" in\" appears on her screen at once", c: "Lena types \" in\". Her browser shows it at once, without asking the server.", see: { lena: "Meet on Monday at 9 in" } },
  { m: "lena>doc:Edit 1: insert \" in\"", c: "The browser sends this edit. It's now \"on the way\": sent, but not confirmed yet." },
  { m: "lena!:Keeps \" room 4\" back for now", c: "She types on. The new characters are on her screen too, but the browser holds them back until edit 1 is confirmed.", see: { lena: "Meet on Monday at 9 in room 4" } },
  { m: "doc>lena:Edit 1 is saved as version 43", c: "The server confirms edit 1.", see: { server: "Meet on Monday at 9 in" } },
  { m: "lena>doc:Edit 2: insert \" room 4\", based on v43", c: "Now everything she typed in the meantime goes out together, as one edit. It becomes version 44.", see: { server: "Meet on Monday at 9 in room 4" } }
];
const HOME = [
  { m: "lena>who:Which server has this document?", c: "Lena's browser asks the directory where this document is open." },
  { m: "who>lena:Server 7, epoch 3", c: "The answer: server 7. The <b>epoch</b> is a counter. It goes up by one each time the document moves to another server, and this is the third." },
  { m: "lena>doc:Connect me, I have version 44", c: "Lena connects to server 7 and says which version she has, so she only gets what she's missing." },
  { m: "rui>doc:Connect me, I have version 44", c: "Rui's browser got the same answer from the directory. So both are on the same server." }
];
const SAVE = [
  { m: "lena>doc:Insert \"Team: \" at position 0", c: "Lena writes \"Team: \" at the very beginning. Position 0 means before the first character." },
  { m: "doc>log:Add this edit as version 45", c: "The server adds the edit to the end of the log. Nothing that's already there is changed." },
  { m: "log>doc:Written on 2 of 3 disks", c: "The log keeps three copies on three machines. As soon as two of them have the edit, losing one machine can't lose it." },
  { m: ["doc>lena:Version 45 is saved", "doc>rui:Insert \"Team: \" at position 0"], c: "Only now does Lena see \"Saved\", and only now does Rui get the edit." },
  { m: "log>full:Version 500: save the full text", c: "Later, at version 500, a helper stores the whole text once. That's a <b>snapshot</b>." }
];
const CURSOR = [
  { m: "rui>doc:My cursor is at position 20", c: "Rui clicks right after \"Monday\", at position 20. His browser sends only this number and the version it belongs to, 45." },
  { m: "doc>here:Rui: position 20", c: "The server keeps it in memory. It writes nothing to a disk." },
  { m: "doc>lena:Rui's cursor is at position 20", c: "Lena sees a small coloured line with Rui's name at that place." },
  { m: "lena!:Types \" HR\" before Rui's cursor", c: "Lena writes \" HR\" after \"Team\". That's 3 characters before Rui's cursor." },
  { m: "lena!:Moves Rui's cursor from 20 to 23", c: "Her browser moves his cursor along by 3, so it stays right after \"Monday\". It's the same calculation as for edits." }
];
const TRAIN = [
  { m: "rui!:No network", c: "Rui's train enters a tunnel. The last version he received is 45." },
  { m: "rui>own:60 edits, based on version 45", c: "He types on. His browser stores his 60 edits on the laptop, together with the number 45." },
  { m: "own>rui:Here are your 60 edits", c: "Two hours later the network is back. The browser reads the edits from the laptop's disk." },
  { m: "rui>doc:60 edits, based on version 45", c: "It sends all 60 together. Meanwhile, Lena has brought the document to version 90." },
  { m: "doc!:Adjusts them to versions 46 to 90", c: "The server adjusts Rui's positions to Lena's 45 edits, one after the other. That's what it did in step 2 for a single edit." },
  { m: "doc>log:Save as versions 91 to 150", c: "All 60 are saved together or not at all. So a broken connection can't leave half of them." },
  { m: ["doc>rui:Lena's 45 edits, and yours are saved", "doc>lena:Rui's 60 edits"], c: "Each of them gets what they were missing." }
];
const UNDO = [
  { m: "lena!:Presses undo", c: "Lena wants \"Draft: \" gone. It was saved as version 151. Since then, Rui's typing has brought the document to version 400." },
  { m: "lena>doc:Undo my edit 151: delete 7 characters", c: "Her browser finds her own last edit and sends the opposite. \"Insert 'Draft: ' at position 0\" becomes \"delete 7 characters at position 0\"." },
  { m: "doc!:Adjusts it to versions 152 to 400", c: "The server adjusts it to everything saved since then, as with every late edit." },
  { m: "doc>log:Save as version 401", c: "The undo is saved as a new edit. Nothing is removed from the log." },
  { m: "doc>rui:Delete \"Draft: \"", c: "Rui sees \"Draft: \" disappear. His own words stay." }
];

CASE({
  id: "docs",
  name: "Google Docs",
  prompt: "Design a text editor like Google Docs: several people type in the same document at the same time, and all of them end up with the same text.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,
  has: { lena: "Lena's screen", server: "Server", rui: "Rui's screen" },

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many people type in one document at the same time?", key: true,
      a: "Usually two or three. We promise that 100 works.",
      why: "100 people are few enough for one server. So one server can handle all edits of a document and decide their order, which makes the hardest part of this problem much simpler." },
    { q: "Do people edit the same sentence at the same time?", key: true,
      a: "Yes, all the time. In a meeting, for example.",
      why: "The simple rule \"the last save wins\" would then delete somebody's words. So the system has to merge edits made at the same moment." },
    { q: "How quickly must typed characters appear?", key: true,
      a: "Your own at once. Those of other people within half a second.",
      why: "A trip to the server takes too long for \"at once\". So your browser has to show your typing before the server knows about it. For a moment, two people see different texts, and the design has to bring them back together." },
    { q: "Does it have to work without a network?", key: true,
      a: "Yes, on a train for example. When you're back online, your work is merged.",
      why: "Then edits can arrive hours late, when the document has already changed a lot. The browser also needs to store them on the laptop." },
    { q: "Can we ever lose text after showing \"Saved\"?", key: true,
      a: "Never.",
      why: "So the server may only say \"Saved\" when the edit is on more than one machine. Keeping it in memory isn't enough." },
    { q: "Do we need old versions?", key: false,
      a: "Yes. Who changed what, and going back to last week.",
      why: "It's a real requirement, but it doesn't change the design. If you store every edit anyway, you get most of the history for free." },
    { q: "Do we need pictures and tables?", key: false,
      a: "Yes, but let's start with text.",
      why: "Merging text is the hard part. A picture can be treated as one special character in the text. You can come back to it later." },
    { q: "Who is allowed to open a document?", key: false,
      a: "Another service handles that. It tells you who may read and who may write.",
      why: "You can use that service as it is, so it doesn't change your drawing. But be ready for the follow-up question: what happens when somebody loses access while typing?" }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "How much work is it, and how much storage?",
    intro: "A browser doesn't send every single character on its own. It collects what you type for a moment and sends it as one small message, an <b>edit</b>. An edit says who changed what, at which position, and based on which version. That takes about 100 bytes. Move the sliders and see which number becomes large.",
    inputs: [
      { k: "people", label: "People typing right now", min: 10000, max: 5000000, step: 10000, val: 500000, f: v => ABOUT(v) },
      { k: "rate", label: "Edits each of them sends per second", min: 1, max: 10, step: 1, val: 4, f: v => String(v) },
      { k: "others", label: "Other people who have the same document open", min: 1, max: 20, step: 1, val: 2, f: v => String(v) }
    ],
    out: [
      { f: v => ABOUT(IN(v)), t: "edits arrive per second, over all documents" },
      { f: v => ABOUT(IN(v) * v.others), t: "messages go out per second to the other people" },
      { f: v => size(IN(v) * 100 / 1e6 * 3600), t: "of edits to store in a busy hour" }
    ],
    say: v => `${ABOUT(v.people)} people are typing, and each sends ${v.rate === 1 ? "one edit" : v.rate + " edits"} per second. That's ${ABOUT(IN(v))} edits per second in total. Each edit goes to ${v.others === 1 ? "one other person" : v.others + " other people"}, so ${ABOUT(IN(v) * v.others)} messages per second go out. That sounds like a lot, but it's spread over very many documents. A single document only gets a few edits per second. So I can split the load by document: each server takes some of them. Storage is the larger problem. An edit takes about 100 bytes but often holds just one character, so a busy hour adds ${size(IN(v) * 100 / 1e6 * 3600)}. The text itself is about a hundredth of that. So I'd store the edits, and combine old ones later.`,
    more: v => [
      `How many servers is that? Say one server keeps 10,000 open documents in memory, and one person types in each. Then ${ABOUT(v.people)} people typing need ${N(Math.ceil(v.people / 10000))} ${Math.ceil(v.people / 10000) === 1 ? "server" : "servers"}, plus some spare ones.`,
      "Why are edits so much larger than the text? A page has about 3,000 characters, which is 3 KB. If each character was sent as an edit of 100 bytes, the edits of that page take 300 KB."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "lena", k: "caller", c: 0, r: 0, t: ["Lena's", "browser"], s: "has her own copy", from: 0 },
    { id: "rui", k: "caller", c: 0, r: 2, t: ["Rui's", "browser"], s: "has his own copy", from: 0 },
    { id: "web", k: "service", c: 1.4, r: 1, t: ["Web", "server"], s: "passes the text on", from: 0, to: 0 },
    { id: "db", k: "store", c: 2.8, r: 1, t: ["Documents"], s: "the full text", from: 0, to: 3 },
    { id: "doc", k: "service", c: 1.4, r: 1, t: ["Document", "server"], s: "decides the order", from: 1 },
    { id: "who", k: "store", c: 1.4, r: 0, t: ["Document", "directory"], from: 3 },
    { id: "log", k: "store", c: 2.8, r: 1, t: ["Edit log"], s: "every edit, in order", from: 4 },
    { id: "full", k: "store", c: 4.2, r: 1, t: ["Snapshots"], s: "sometimes the full text", from: 4 },
    { id: "here", k: "store", c: 2.8, r: 0, t: ["Cursor", "positions"], s: "only in memory", from: 5 },
    { id: "own", k: "store", c: 1.4, r: 2, t: ["Local", "storage"], s: "on Rui's laptop", from: 6 }
  ],
  edges: [
    ["lena", "web", { r: "hvh", to: 0 }], ["rui", "web", { r: "hvh", to: 0 }], ["web", "db", { to: 0 }],
    ["lena", "doc", { r: "hvh" }], ["rui", "doc", { r: "hvh" }], ["doc", "db", { from: 1, to: 3 }],
    ["lena", "who"], ["who", "doc"], ["doc", "log"], ["log", "full"], ["doc", "here", { r: "hvh" }], ["rui", "own"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    lena: { job: "Shows Lena what she types at once. It also remembers which of her edits the server has confirmed, and adjusts the edits that arrive from other people to the ones that aren't confirmed yet." },
    rui: { job: "Does the same for Rui. For a moment, Rui can see a slightly different text than Lena. As soon as all edits have arrived, both see the same." },
    doc: { job: "Decides the order of the edits. Each open document has exactly one such server. For each edit, it adjusts the position, gives it the next version number, saves it, and sends it to the other people.",
      gone: "People can go on typing, but they see \"Not saved yet\". After about ten seconds, another server takes over the document.", hurts: ["lena", "rui"] },
    who: { job: "A small, reliable list that says which server has which document. It also keeps the epoch, a counter that goes up each time a document moves to another server.",
      gone: "Documents that are already open keep working. Others can't be opened until another copy of the directory answers.", hurts: ["doc"] },
    log: { job: "Keeps every edit of a document in order: version 41, 42, 43. There are copies on three machines. It accepts an edit only if it has the next version number and comes from the server with the newest epoch.",
      gone: "The server can't save anything, so it can't confirm anything. People can go on typing and see \"Not saved yet\".", hurts: ["doc"] },
    full: { job: "Keeps the whole text as it was at version 500, 1,000 and so on. To open a document, the server loads the latest snapshot and applies only the edits after it.",
      gone: "Documents open slowly, because the server has to apply every edit since the first one.", hurts: ["doc"] },
    here: { job: "Remembers where each person's cursor is and who is online. It's only in memory, because after a few seconds this information is worthless.",
      gone: "The coloured cursors disappear. Typing still works.", hurts: ["lena", "rui"] },
    own: { job: "Keeps the text as Rui last received it, its version number, and everything he has typed since then. It's on the laptop's disk, so he can close the laptop and go on later without a network.",
      gone: "If Rui closes the window while he's offline, everything he typed offline is lost.", hurts: ["rui"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "The simple version loses words", step: 0, on: ["lena", "rui", "web", "db"],
      at: { lena: "Meet Monday", server: "Meet Monday", rui: "Meet Monday" },
      say: "Lena and Rui have the same document open. It says \"Meet Monday\". At the same moment, Lena adds \"on\" and Rui adds \"at 9\". In this first version, each browser sends the <b>whole text</b> to the server.",
      go: [{ m: "lena>web:Save \"Meet on Monday\"", c: "Lena's browser sends her whole text.", see: { lena: "Meet on Monday" } },
        { m: "web>db:Save \"Meet on Monday\"", c: "The server stores it.", see: { server: "Meet on Monday" } },
        { m: "rui>web:Save \"Meet Monday at 9\"", c: "Rui's browser sends his whole text. He hasn't seen Lena's word, so it isn't in there.", see: { rui: "Meet Monday at 9" } },
        { m: "web>db:Save \"Meet Monday at 9\"", c: "The server replaces the stored text with Rui's.", see: { server: "Meet Monday at 9" } },
        { m: "lena!x:My \"on\" is gone", c: "Lena's word is lost, and nobody gets an error message." }],
      why: "This is called a <b>lost update</b>: two people save at the same time, and the second save deletes the first one's work.",
      tell: "If each client saves the whole document, the last write wins and concurrent edits are lost. So clients should send edits, not documents.",
      m: ["Edits that survived", "1 of 2"] },
    { t: "Send the edit, not the whole text", step: 1, on: ["doc"], off: ["web"],
      at: { lena: "Meet on Monday", server: "Meet Monday", rui: "Meet Monday at 9" },
      say: "Now each browser sends only what changed: an <b>edit</b>. It has three parts: the text to insert, the <b>position</b> (how many characters come before it), and the <b>version</b> of the document that this person was looking at. We start again with \"Meet Monday\", version 40.",
      go: OT,
      why: "The version number is the key. It tells the server which edits Rui hadn't seen, so the server knows how far to move his position.",
      tell: "This is operational transformation, or OT. The server adjusts the position of each edit for the edits that were saved before it, so everybody ends up with the same text.",
      m: ["Edits that survived", "2 of 2"] },
    { t: "Your own typing appears at once", step: 2, on: [],
      at: { lena: "Meet on Monday at 9", server: "Meet on Monday at 9", rui: "Meet on Monday at 9" },
      say: "A trip to the server and back takes about 100 milliseconds, and on a phone up to a second. If Lena had to wait that long for each character, typing would feel slow. So her browser shows her typing at once and tells the server afterwards. This is called an <b>optimistic update</b>.",
      go: ECHO,
      why: "Only one edit is on the way at a time. That keeps things simple: the server never has to deal with a long chain of edits it hasn't confirmed. If an edit from Rui arrives in between, Lena's browser adjusts it to her own unconfirmed typing.",
      tell: "The client applies edits optimistically, and keeps at most one unconfirmed edit in flight. Everything typed in the meantime goes out as one batch.",
      m: ["Lena's edits on the way", "at most 1"] },
    { t: "One server for each document", step: 3, on: ["who"],
      say: "In step 2, one server gave out the version numbers. But a large system has many servers. If Lena were on server 7 and Rui on server 12, both could give out version 45 for different edits. So each document belongs to exactly <b>one</b> server at a time. A small list, the <b>directory</b>, says which one.",
      go: HOME,
      why: "One server sees all edits of this document, so it can put them in order without asking anyone. Other documents are on other servers, so the system can still grow.",
      tell: "I shard by document. Each document has a single owner that orders its edits, and a directory maps documents to owners. An epoch number protects against two owners.",
      m: ["Servers that order this document's edits", "1"] },
    { t: "When is it really saved?", step: 4, on: ["log", "full"], off: ["db"],
      say: "So far, the server overwrites the full text for each small edit. That's slow for long documents, and old versions are gone. Now it adds each edit to a list instead, the <b>edit log</b>. It only ever adds to the end. That's called append-only.",
      go: SAVE,
      why: "To open a document, the server loads the latest snapshot and applies the edits after it. That's never more than 500, even if the document has 40,000 edits.",
      tell: "Edits go to an append-only log. I confirm a write when two of three replicas have it. Snapshots every 500 edits keep loading fast.",
      m: ["Edits to apply when opening", "at most 500"] },
    { t: "Showing where other people are", step: 5, on: ["here"],
      say: "Lena wants to see where Rui is in the text. The document now says \"Team: Meet on Monday at 9 in room 4\". A cursor can move 20 times a second, and tomorrow nobody needs to know where it was. So cursor positions are <b>never saved</b>. They're only in the server's memory.",
      go: CURSOR,
      why: "If the server is busy, it can skip some cursor positions. The next one comes a moment later anyway. It could never do that with an edit.",
      tell: "Cursors are ephemeral data: kept in memory only, sent at a limited rate, and the first thing I drop under load.",
      m: ["Cursor positions saved to disk", "0"] },
    { t: "Two hours without a network", step: 6, on: ["own"],
      say: "Rui sits on a train and loses his connection. He wants to go on writing. Lena keeps working in the same document. When Rui is back online, both people's work has to be there.",
      go: TRAIN,
      why: "For the server, two hours offline work just like the half second in step 2. The edits only say \"based on version 45\" and arrive later than usual.",
      tell: "Offline edits are stored locally with their base version. On reconnect, they're sent as one batch and transformed against everything that happened since.",
      m: ["Words lost", "0"] },
    { t: "Undo takes back only your own edit", on: [],
      say: "Lena wrote \"Draft: \" at the top a while ago. Rui has been typing ever since. Now Lena presses undo. The <b>latest</b> edit in the document is Rui's, so taking back the latest edit would delete his work. Undo has to mean: take back <b>my</b> last edit.",
      go: UNDO,
      why: "Because undo is just one more edit, it needs no special rules. The history also still shows that \"Draft: \" was once there.",
      tell: "Undo is per user. The client sends the inverse of its own last edit, and the server transforms it like any other edit.",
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
          go: OT,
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
          go: ECHO,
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
          go: HOME,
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
          go: SAVE,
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
          go: CURSOR,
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
          go: TRAIN,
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
          go: UNDO,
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
