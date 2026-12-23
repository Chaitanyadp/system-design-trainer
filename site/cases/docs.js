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
  { m: "rui>doc:Connect me, I have version 44", c: "Rui has received all of Lena's edits by now, so he has version 44, too. The directory gave his browser the same answer, so both are on the same server." }
];
const SAVE = [
  { m: "lena>doc:Insert \"Team: \" at position 0", c: "Lena writes \"Team: \" at the very beginning. Position 0 means before the first character." },
  { m: "doc>log:Add this edit as version 45", c: "The server adds the edit to the end of the log. Nothing that's already there is changed." },
  { m: "log>doc:Written on 2 of 3 disks", c: "The log keeps three copies, called <b>replicas</b>, on three machines. As soon as two of them have the edit, losing one machine can't lose it." },
  { m: ["doc>lena:Version 45 is saved", "doc>rui:Insert \"Team: \" at position 0"], c: "Only now does Lena see \"Saved\", and only now does Rui get the edit." },
  { m: "log>full:Version 500: save the full text", c: "Later, at version 500, a helper stores the whole text once. That's a <b>snapshot</b>." }
];
const CURSOR = [
  { m: "rui>doc:My cursor is at position 20", c: "Rui clicks right after \"Monday\", at position 20. His browser sends only this number and the version it belongs to, 45." },
  { m: "doc>here:Rui: position 20", c: "The server keeps it in memory. It writes nothing to a disk." },
  { m: "doc>lena:Rui's cursor is at position 20", c: "Lena sees a small coloured line with Rui's name at that place." },
  { m: "lena!:Types \" HR\" before Rui's cursor", c: "Lena changes \"Team:\" to \"Team HR:\". She adds 3 characters (a space, H and R), and they're before Rui's cursor." },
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
    { id: "full", k: "store", c: 4.2, r: 1, t: ["Snapshots"], s: "a saved full text", from: 4 },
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
      why: "This is called a <b>lost update</b>: two people save at the same time (their edits are <b>concurrent</b>), and the second save deletes the first one's work.",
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
      why: "One server sees all edits of this document, so it can put them in order without asking anyone. Other documents are on other servers, so the system can still grow. Splitting the data over servers like this is called <b>sharding</b>.",
      tell: "I shard by document. Each document has a single owner that orders its edits, and a directory maps documents to owners. An epoch number protects against two owners.",
      m: ["Servers that order this document's edits", "1"] },
    { t: "When is it really saved?", step: 4, on: ["log", "full"], off: ["db"],
      say: "So far, the server overwrites the full text for each small edit. That's slow for long documents, and old versions are gone. Now it adds each edit to a list instead, the <b>edit log</b>. It only ever adds to the end. That's called append-only.",
      go: SAVE,
      why: "To open a document, the server loads the latest snapshot and applies the edits after it. That's never more than 500, even if the document has 40,000 edits.",
      tell: "Edits go to an append-only log. I confirm a write when two of three replicas have it. Snapshots every 500 edits keep loading fast.",
      m: ["Edits to apply when opening", "at most 500"] },
    { t: "Showing where other people are", step: 5, on: ["here"],
      say: "Lena wants to see where Rui is in the text. The document now says \"Team: Meet on Monday at 9 in room 4\". A cursor can move 20 times a second, and tomorrow nobody needs to know where it was. So cursor positions are <b>never saved</b>. They're only in the server's memory. Data that you're allowed to lose like this is called <b>ephemeral</b>.",
      go: CURSOR,
      why: "If the server is busy, it can skip some cursor positions. The next one comes a moment later anyway. It could never do that with an edit.",
      tell: "Cursors are ephemeral data: kept in memory only, sent at a limited rate, and the first thing I drop under load.",
      m: ["Cursor positions saved to disk", "0"] },
    { t: "Two hours without a network", step: 6, on: ["own"],
      say: "Rui sits on a train and loses his connection. He wants to go on writing. Lena keeps working in the same document. When Rui is back online, both people's work has to be there.",
      go: TRAIN,
      why: "For the server, this is the same situation as in step 2, only with a longer delay. In step 2, Rui's edit was based on version 40 and arrived a moment late. Now his edits are based on version 45 and arrive two hours late.",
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
    { id: "merge", short: "Two edits at the same time",
      ask: "The text says \"Meet Monday\". In the same second, Lena adds \"on\" in the middle and Rui adds \"at 9\" at the end. How do you make sure that both edits survive?",
      opts: [
        { t: "Lock the paragraph while somebody types in it", red: ["web", "rui"],
          go: ["lena>web:Lock this paragraph for me", "web>rui:Locked by Lena", "rui!:Has to wait", "lena!:Goes to get a coffee", "rui!x:Still locked"],
          fx: "With a lock, only one person can type in a paragraph, so two edits can never meet. It's easy to build, and for a form with separate fields I'd do it. But people in a meeting want to write in the same paragraph. And if Lena goes for a coffee without releasing the lock, Rui waits. You'd also need a rule for when her lock ends." },
        { t: "Send the whole text, and let the server compare the versions", red: ["web", "db"],
          go: ["lena>web:My text: \"Meet on Monday\"", "rui>web:My text: \"Meet Monday at 9\"", "web!:Compares both with the old text", "web>db:Save \"Meet on Monday at 9\"", "web!x:Next time it may have to guess"],
          fx: "The server compares both texts with the old one, finds out what each person changed, and merges the changes. It's called a three-way merge, because it uses three texts: the old one and the two new ones. Programmers merge code this way, and it works in this example. But programmers merge a few times a day, not four times a second. Sending the full text for every small edit is a lot of data. And if both change the same word, the server can only guess what each of them did." },
        { t: "Send only the edits. One server orders them and adjusts their positions", best: true,
          go: OT,
          fx: "Each edit says what to insert, at which position, and based on which version. The server adjusts the position for everything saved since that version, so 11 becomes 14. If both insert at exactly the same position, a fixed rule decides: the edit that was saved first comes first. The browsers use the same rules for their own unconfirmed edits, so everybody ends up with the same text. This is <b>operational transformation</b>, or OT." }
      ],
      beats: [
        "A position in the text is only correct for the version in which the person saw it. By the time the edit reaches the server, other edits may have moved the text.",
        "I'd use operational transformation. Each edit carries the version it's based on. One server orders the edits and adjusts each position for the edits saved in between.",
        "The adjustment rules are hard to get right, especially with bold text, lists and tables. It also needs a central server that decides the order.",
        "I'd switch to a CRDT if devices had to merge their edits without a central server. In a CRDT, each character has its own permanent ID, so no position ever needs adjusting."
      ],
      real: { t: "Google explained in 2010 how its editor does this. The server keeps a numbered list of all changes. A new one is adapted to everything that was saved since the version that this browser knew.", u: "https://drive.googleblog.com/2010/09/whats-different-about-new-google-docs.html" } },

    { id: "echo", short: "See your own typing", touch: ["lena", "rui"],
      ask: "A message to the server and back takes about 100 milliseconds, and on a phone sometimes a second. When should Lena see the character she has just typed?",
      opts: [
        { t: "When the server has confirmed it", red: ["lena"],
          go: ["lena>doc:Insert \"T\"", "doc!:Saved as version 43", "doc>lena:Version 43: insert \"T\"", "lena!x:Every character appears late"],
          fx: "Then everybody always sees the same text, and the browser never has to adjust anything. For a button, that's fine. But if each character appears a tenth of a second late, typing feels slow. On a phone with a weak signal, it can take a second for each character, and nobody would use it." },
        { t: "At once, and send each character immediately", red: ["doc", "lena"],
          go: ["lena>doc:Insert \"T\", based on v42", "lena>doc:Insert \"e\", based on v42 + \"T\"", "lena>doc:Insert \"a\", based on v42 + \"Te\"", "doc!:Rui's edit became version 43", "doc!x:Has to adjust each one differently"],
          fx: "Now typing feels right. But Lena may have ten edits on the way that nobody has confirmed. Each is based on a text that only exists in her browser. If an edit from Rui is saved in between, the server has to work out each of those texts to adjust her edits correctly. It can be done, but it's complicated, and that's where bugs come from." },
        { t: "At once, but send only one edit at a time and collect the rest", best: true,
          go: ECHO,
          fx: "The browser keeps three things: the text confirmed by the server, the one edit that's on the way, and everything typed since. When an edit from Rui arrives, the browser adjusts it to Lena's unconfirmed typing. The server only ever gets edits based on a version it knows. On a slow network, there are fewer but larger edits." }
      ],
      beats: [
        "Typing has to feel instant, so for a moment the browser has to be ahead of the server.",
        "I'd show each character at once, which is an optimistic update. The browser keeps only one unconfirmed edit on the way, and collects the rest until the confirmation arrives.",
        "Other people see my typing a little later than they could. At 100 milliseconds nobody notices. At two seconds, my text appears in larger pieces.",
        "For a drawing app with thousands of points per second, I'd send without waiting and accept that the last write wins, because one lost point doesn't matter."
      ],
      real: { t: "Google Docs does just this. Your own changes appear without waiting for the server, and the browser never has more than one unconfirmed change on the way.", u: "https://drive.googleblog.com/2010/09/whats-different-about-new-google-docs.html" } },

    { id: "home", short: "Who decides the order",
      ask: "There are 50 servers. Lena is connected to server 7 and Rui to server 12. Both edit the same document. Which server gives out the version numbers?",
      opts: [
        { t: "Any server. The database makes sure the numbers are in order", red: ["doc", "db"],
          go: ["lena>doc:Server 7 gets Lena's edit, based on v44", "rui>doc:Server 12 gets Rui's edit, based on v44", "doc>db:Save as 45, if 44 is still the latest", "doc>db:Save as 45, if 44 is still the latest", "db!x:The second one fails and starts again"],
          fx: "This is correct. A server may save version 45 only if 44 is still the latest version. If another server was faster, it has to adjust its edit and try again. With one edit a minute, I'd do it, because no server is special. But we promised 100 people, which is about 400 edits per second in one document. Reading, adjusting and saving takes about 10 milliseconds, and four new edits arrive in that time. So most attempts fail and start again. The servers would also have to tell each other about every edit." },
        { t: "The browser of the first person who opened it", red: ["lena", "doc"],
          go: ["rui>doc:Pass this edit on to Lena", "doc>lena:Rui: insert \" at 9\" at position 11", "lena!:Her browser makes it version 45", "lena!x:Closes her laptop"],
          fx: "Then we hardly need any servers, and some two-player games work like this. But everybody would have to wait for Lena's connection. When she closes her laptop, another browser has to take over in the middle of a sentence. We also can't trust a browser: a changed one could make up edits in Rui's name." },
        { t: "One server for each document. A directory says which one", best: true,
          go: HOME,
          fx: "Everybody who opens this document is connected to the same server. It has the text in memory and gives out version numbers without asking anyone. The 400 edits per second from 100 people are easy for it. If it dies, the directory gives the document to another server and raises the epoch by one. Other documents are on other servers, so adding servers adds capacity." }
      ],
      beats: [
        "Two edits at the same moment need an order. The fastest way is one server that decides without asking anyone.",
        "I'd shard by document: each document has exactly one owner server at a time. A small, reliable directory says which server it is and in which epoch.",
        "If that server dies, its documents can't save for about ten seconds, until another server takes over. And one document can never be busier than one server can handle.",
        "If the order didn't matter, for example when counting likes, I'd let any server accept the write."
      ],
      real: { t: "Figma's design tool does it in the same way: each open document has a server process of its own, and that one decides the order.", u: "https://www.figma.com/blog/how-figmas-multiplayer-technology-works/" } },

    { id: "save", short: "What gets stored",
      ask: "The document has 40 pages. Lena types a single comma. What does the server write to the disk?",
      opts: [
        { t: "The whole document, after every edit", red: ["db", "doc"],
          go: ["lena>doc:Insert \",\"", "doc>db:Save all 40 pages", "lena>doc:Insert \" \"", "doc>db:Save all 40 pages again", "db!x:480 KB per second for 4 characters"],
          fx: "It's simple, and there's always exactly one current text. For a notes app that saves when you close the note, it's the best choice. But 40 pages are about 120 KB. With four edits per second, that's 480 KB per second for one person typing. And each save overwrites the old text, so you can't answer \"what did it say yesterday?\"" },
        { t: "The whole document, every 30 seconds", red: ["doc", "lena"],
          go: ["lena>doc:Two new sentences", "doc!:Keeps them only in memory", "doc!x:Crashes after 20 seconds", "lena!x:They're gone, but it said \"Saved\""],
          fx: "That's much less work for the disk, and usually it goes well. But if the server crashes between two saves, up to 30 seconds of typing are lost. You could show \"Saved\" only after each real save. Then somebody who wants to close the laptop has to wait up to 30 seconds for it." },
        { t: "Add each edit to a log, and store the full text now and then", best: true,
          go: SAVE,
          fx: "An edit takes only 100 bytes, and adding to the end of a file is the fastest thing a disk can do. The server first saves the edit and then sends it to the others. We promised that others see an edit within half a second, and this fits: Lena's browser collects characters for up to 250 ms, because it sends at most four edits per second. Then 50 ms to the server, about 20 ms until two of three machines have written it, and 50 ms to Rui. That's 370 ms. Every 500 edits, a helper builds a new snapshot. If it fails, nothing is lost, because it can be built again from the log." }
      ],
      beats: [
        "An edit is tiny and the document is large. I also need to know later who changed what.",
        "I'd use an append-only log. An edit counts as saved when two of three replicas have it. Every 500 edits, I store a snapshot of the full text, so opening a document stays fast.",
        "An edit takes about 100 bytes but often holds one character, so the log is up to a hundred times larger than the text. After a month, I'd combine old edits and keep only one version per minute.",
        "If only one person edited each document and nobody needed old versions, I'd simply store the full text when it's closed."
      ] },

    { id: "here", short: "Show other people's cursors",
      ask: "Lena wants to see where Rui's cursor is. A cursor can move up to 20 times per second. How does Lena's browser find out?",
      opts: [
        { t: "Like every edit: with a version number, saved in the log", red: ["log", "doc"],
          go: ["rui>doc:My cursor is at position 20", "doc>log:Version 46: Rui's cursor at 20", "rui>doc:My cursor is at position 21", "doc>log:Version 47: Rui's cursor at 21", "log!x:Most entries are now cursors"],
          fx: "Then there's one way for everything, and the order is always right. But cursors move far more often than people type. With 20 movements and 4 edits per second, five of six entries in the log would be cursor positions. They'd be stored on three disks, although they're worthless after a second. The history would also show where Rui's cursor was last Tuesday, which nobody needs." },
        { t: "Not at all. It's only decoration", red: ["lena", "rui"],
          go: ["lena!:Rewrites the first sentence", "rui!:Rewrites the same sentence", "lena>doc:Her new sentence", "rui>doc:His new sentence", "lena!x:Now both sentences are there"],
          fx: "It saves work, and the text is still the same for everybody. But OT only guarantees that both see the same text, not that the text makes sense. If Lena and Rui rewrite the same sentence at the same time, the document ends up with two versions of it. Cursors prevent that: Lena sees that Rui is there, and waits or talks to him." },
        { t: "Separately: only in memory, only the latest position", best: true,
          go: CURSOR,
          fx: "Cursor positions use the same connection as edits, but they get no version number and are never saved. The server sends at most five per second for each person, always the latest one. If one gets lost, the next one replaces it. If the server hears nothing from Rui for 30 seconds, his cursor disappears." }
      ],
      beats: [
        "An edit has to be kept forever. A cursor position is worthless after a second. So I'd treat them differently.",
        "Cursors are ephemeral data. I'd keep only the latest position of each person, only in memory, and send it at most five times per second. Under heavy load, I'd drop cursors first.",
        "After a restart, all cursors are gone for a moment. With 100 people, the screen also gets confusing, so I'd show only those who are typing.",
        "If somebody later needed to know where people had looked, for example in a training course, I'd save cursor positions, but in a separate store."
      ] },

    { id: "train", short: "Without a network",
      ask: "Rui sits on a train without a network for two hours and rewrites a paragraph. In the meantime, Lena makes 45 edits. What happens when Rui is back online?",
      opts: [
        { t: "Without a network, he can only read", red: ["rui"],
          go: ["rui!:No network, so read only", "rui!:Writes in another program", "rui>doc:Pastes his text over the paragraph", "doc!x:Lena's edits are gone"],
          fx: "Nothing can go wrong in our system, and for a contract I'd do it. But Rui won't stop working. He writes in another program and later pastes his text over the paragraph. That deletes Lena's edits, so we've only moved the problem out of our system." },
        { t: "He gets his own copy and merges it by hand later", red: ["rui", "lena"],
          go: ["rui!:Works on \"Offsite (Rui's copy)\"", "rui>doc:Uploads his copy", "doc>lena:There are two documents now", "lena!x:Which one is right?"],
          fx: "Nobody overwrites anybody. For photos or files from other programs, there's often no better way. But now there are two documents, with 45 edits in one and 60 in the other. Somebody has to compare them by hand, and usually nobody does." },
        { t: "His browser stores the edits and sends them later with their old version", best: true,
          go: TRAIN,
          fx: "It works like step 2, only with more time in between. All 60 edits are sent as one batch with an ID. If the connection breaks, the browser sends the same batch again, and the ID shows the server whether it's already saved. So nothing appears twice. If Lena and Rui changed the same paragraph, Rui sees it highlighted and can go back. If he was offline for more than 30 days, his text is added as a suggestion instead." }
      ],
      beats: [
        "For the server, two hours offline is the same as a very slow message. The edit still says which version it's based on.",
        "So the browser stores edits on the laptop's disk and sends them as one batch when it reconnects. The server transforms them against everything that happened since.",
        "Everybody ends up with the same text, but no algorithm can guarantee that a sentence still makes sense. So I'd highlight paragraphs that both people changed.",
        "If two people's text must never be mixed, as in a contract, I'd turn offline edits into suggestions that somebody has to accept."
      ],
      real: { t: "Figma goes another way. After a break, the app loads a fresh copy of the document, and then puts its own offline changes on top.", u: "https://www.figma.com/blog/how-figmas-multiplayer-technology-works/" } },

    { id: "undo", short: "What undo means", touch: ["lena", "doc"],
      ask: "Lena wrote \"Draft: \" at the top. That was version 151. Since then, Rui has written two paragraphs, up to version 400. Now Lena presses undo. What should disappear?",
      opts: [
        { t: "The latest edit in the document", red: ["rui", "doc"],
          go: ["lena!:Presses undo", "lena>doc:Take back version 400", "doc>rui:Version 400 is removed", "rui!x:Who deleted my word?"],
          fx: "In a program for one person, undo works exactly like this: go back one edit. But here, the latest edit belongs to Rui. He's typing, and his last word disappears in front of him. He types it again, and Lena presses undo again." },
        { t: "Everything since her edit: go back to version 150", red: ["rui", "doc"],
          go: ["lena!:Presses undo", "lena>doc:Go back to version 150", "doc>log:Version 401: same text as version 150", "doc>rui:Two paragraphs are removed", "rui!x:My work is gone"],
          fx: "Going back to an old version is useful when somebody has ruined the whole document, and the history page offers it. But it also removes everything that came later. Lena wants to remove one word, and Rui loses two paragraphs." },
        { t: "Only her own last edit", best: true,
          go: UNDO,
          fx: "Lena's browser keeps a list of her own edits. Undo creates the opposite of the last one: \"insert 'Draft: ' at position 0\" becomes \"delete 7 characters at position 0\". The server adjusts it to everything saved since then. If Rui has already deleted those characters, nothing happens. His own words are never touched." }
      ],
      beats: [
        "When Lena presses undo, she means \"take back what I did\". She doesn't mean what Rui did in the meantime.",
        "So each browser remembers its own edits. Undo sends the inverse of the last one as a new edit, and the server transforms it like any other.",
        "The result can be surprising. If Lena deleted a sentence and Rui wrote something in its place, undo brings her sentence back next to his.",
        "If only one person can edit at a time, undo can simply remove the latest edit."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "dies", t: "The document's server crashes while three people are typing", red: ["doc"],
      go: [{ m: "lena>doc:Batch 18: a new sentence", c: "Lena's browser sends a batch of edits. Each batch has an ID, and this one is 18." }, { m: "doc>log:Save as version 402", c: "The server saves it as version 402." }, { m: "doc!x:Crashes before it can answer", c: "Then it crashes. Lena never hears that her batch was saved." },
        { m: "who!:Now server 31, epoch 4", c: "The directory gives the document to server 31 and raises the epoch to 4." }, { m: "lena>doc:Batch 18 again: a new sentence", c: "Lena's browser got no answer, so it sends the same batch again." }, { m: "doc!:Batch 18 is already version 402", c: "The new server finds batch 18 in the log, so it doesn't save it twice." },
        { m: ["doc>lena:Batch 18 is saved", "doc>rui:Version 402, which you missed"], c: "Lena gets her confirmation, and Rui gets the edit he missed." }],
      ask: "The server has just saved Lena's sentence, and crashes before it can tell her. What do the three people see? And how do you make sure that her sentence doesn't appear twice?",
      a: ["<b>What they see:</b> they can go on typing, and it says \"Not saved yet\". After about ten seconds, the directory notices that the server no longer answers. It gives the document to another server, with epoch 4. The new server loads the latest snapshot and at most 500 edits from the log. That takes less than a second.",
          "<b>Why nothing appears twice:</b> the browsers reconnect. Each says which version it has and which batch isn't confirmed yet. Every edit in the log also has the browser's name and the batch ID. So the new server sees that Lena's batch 18 is already version 402, and only sends the confirmation. This is called <b>idempotency</b>: sending the same thing twice has the same effect as sending it once.",
          "<b>If the old server had crashed before saving:</b> batch 18 wouldn't be in the log, and the new server would save it now. Either way, it's there exactly once. One more thing: all 10,000 documents of the dead server need a new home at the same moment. So each browser waits a short random time before it reconnects, and the documents are spread over all servers."],
      line: "Send it again with the same ID. The log knows whether it's new." },
    { id: "two", t: "Two servers both think they own the document", red: ["doc", "who"],
      go: [{ m: "who!:Server 7 doesn't answer", c: "Server 7 loses its network connection. To the directory, it looks dead." }, { m: "who!:Now server 31, epoch 4", c: "The directory gives the document to server 31, with epoch 4." }, { m: "doc>log:Server 31: epoch 4 starts now", c: "Before it reads anything, server 31 tells the log that epoch 4 has started." },
        { m: "doc!:Server 7 is back online", c: "Server 7 wasn't dead. It's back, and still thinks it owns the document." }, { m: "doc>log:Server 7: save version 403, epoch 3", c: "It tries to save an edit with its old epoch, 3." }, { m: "log>doc:Refused: epoch 4 has started", c: "The log refuses it, because it already knows about epoch 4." }],
      ask: "Server 7 wasn't dead. It was only cut off from the network for 20 seconds. Now servers 7 and 31 both think the document is theirs. Lena is connected to one and Rui to the other. Do they now write two different documents?",
      a: ["<b>No, nothing wrong is saved.</b> For a moment, Lena and Rui see different texts. But before server 31 reads the log, it tells the log that epoch 4 starts now. It then reads everything server 7 saved before that. Anything that arrives later with epoch 3 is refused.",
          "<b>How server 7 finds out:</b> its next save is refused, so it knows it's no longer the owner. It closes all connections for this document. Lena's browser asks the directory, connects to server 31, and sends its unconfirmed edits there. The whole time, she saw \"Not saved yet\", which was true.",
          "<b>Why the order matters:</b> a server first saves an edit and only then sends it to other people. If server 7 had already shown Lena's edit to somebody, it would now have to disappear from their screen again. This situation is called <b>split brain</b>, and a number like our epoch is called a <b>fencing token</b>."],
      line: "The storage decides who's the owner, not the server itself." },
    { id: "crowd", t: "20,000 people open the same document", red: ["doc"],
      go: [{ m: "lena>doc:Insert \",\"", c: "One person types one comma." }, { m: "doc!:Sends it to 20,000 people", c: "The server has to send it to everybody who has the document open: 20,000 messages." }, { m: "doc!x:12 edits a second: 240,000 messages", c: "Three people make about 12 edits per second. That's 240,000 messages per second from a single server." },
        { m: "rui>doc:Insert another word", c: "Rui types something, too." }, { m: "doc!:Rui's edit has to wait", c: "The server is so busy sending that Rui's edit waits in line." }],
      ask: "At 10 o'clock, the boss shares a document with 20,000 employees. Three people are still typing in it, and every edit has to reach everybody. What breaks, and what do you change?",
      a: ["<b>What breaks:</b> three people make only about 12 edits per second. But 12 times 20,000 is 240,000 messages per second, all from one server. It also has to send the full text 20,000 times at 10 o'clock. The server that decides the order has no time left for its real job.",
          "<b>The fix:</b> give people who only read their own servers, called <b>read replicas</b> or relays. Each relay gets every edit once from the document server and passes it on to 2,000 readers. So ten relays are enough. The document server now only talks to the three writers and ten relays.",
          "<b>What gets worse:</b> readers get new edits once per second instead of within half a second. The first full text comes from a cache, a fast memory that holds a ready copy, together with its version number, and the reader then gets the edits after it. Above 100 people, we don't show cursors. If a reader starts typing, their connection moves to the document server. At most 100 people can write at once, as we promised, so number 101 has to wait."],
      line: "One server decides the order. Many servers can pass it on." },
    { id: "apart", t: "Lena and Rui see different texts, and nobody notices", red: ["lena", "rui"],
      go: [{ m: "doc>lena:Version 500: a list with bold text", c: "Lena gets version 500, a list with bold text." }, { m: "doc>rui:Version 500: a list with bold text", c: "Rui gets exactly the same edit." }, { m: "lena!:Adjusts it wrongly by 1 position", c: "Lena's browser has a new program version with a bug. It adjusts the position by one too many." }, { m: "rui!:Adjusts it correctly", c: "Rui's browser does it correctly. From now on, they see different texts." },
        { m: "lena>doc:My checksum at version 500", c: "Lena's browser sends a checksum: a short number calculated from her whole text." }, { m: "doc>lena:It doesn't match. Load the text again", c: "The server's own checksum is different, so her browser loads the text again." }],
      ask: "A new version of the browser program has a bug: for bold text in a list, it adjusts positions wrongly by one. Since this morning, Lena and Rui have seen different texts, without any error message. How do you notice it before somebody signs the wrong text?",
      a: ["<b>How to notice it:</b> every 100 versions, each browser calculates a <b>checksum</b>, a short number that changes if even one character is different. It leaves out its own unconfirmed edits, because the server doesn't know them yet. The server compares it with the checksum of its own text at the same version. If they differ, the browser loads the text again and puts the unconfirmed edits back on top.",
          "<b>How to stop it:</b> loading again only helps until the next bold list. So if many checksums are wrong and all come from the new program version, we go back to the old version. The server's text is always the correct one, because it's built from the log and can be built again at any time.",
          "<b>How to prevent it:</b> bugs like this are in the rules that adjust two edits to each other. So before each release, a test program creates millions of random pairs of edits, applies each pair in both orders, and checks that the text is the same both times. When a real document goes wrong, we ask the owner before looking at the text, because it's private."],
      line: "Copies can become different without an error. Compare checksums." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "crdt", q: "Many new editors use CRDTs. Why don't you?",
      weak: "Because Google doesn't use them either.",
      strong: "A CRDT is a data structure whose copies can be merged in any order and still end up the same. For text, each character gets a permanent ID. Rui then says \"insert after character 88\" instead of \"insert at position 11\", so no position ever needs adjusting. The big advantage is that devices can merge without a central server. That's useful if phones talk directly to each other, or if the server mustn't be able to read the text. The price is memory, because each character needs an ID, and deleted characters leave a marker behind. Here, I need a server anyway, for permissions and for saving, so OT is enough. But if I started today with a small team, I might use a finished CRDT library, because correct OT rules are hard to write." },
    { id: "rights", q: "Rui loses his right to edit while he's typing. What happens?",
      weak: "It takes effect the next time he opens the document.",
      strong: "That could be days later, so it has to work while the document is open. The permission service tells the document server as soon as something changes. The server also checks once a minute, in case that message gets lost. From then on, it refuses Rui's edits, and his editor becomes read-only. What he has typed since isn't saved, but it stays on his screen, so he can copy it. If he was offline, his edits arrive after he lost the right, so they're refused, too. I use the time when they arrive, not the time on his laptop, because its clock could be wrong. If he may no longer even read the document, the server closes his connection." },
    { id: "comment", q: "A comment belongs to a sentence. What happens to it when somebody changes the sentence?",
      weak: "We save the comment with its position in the text.",
      strong: "A saved position would be wrong as soon as somebody types before it. So the comment has a start position and an end position, and the server adjusts both with every edit, just like a cursor. If somebody types in the middle of the sentence, the marked part gets longer. If the whole sentence is deleted, the comment has no place in the text anymore. I wouldn't delete it. I'd show it at the side and quote the old sentence. If somebody undoes the deletion, the comment goes back to its place, because the edit remembers what was there." },
    { id: "history", q: "How do you show the document as it was last Tuesday?",
      weak: "We store a copy every night.",
      strong: "The log has every edit, with a time and a name. So I load the last snapshot before Tuesday noon and apply the edits up to noon. That's at most 500 edits, so it's fast. To show who wrote what, I compare two versions and colour the differences. For the list of versions, I group edits into sessions, such as \"Lena, 9:10 to 9:40\". To save space, I keep only one version per minute after a month, and one per session after a year. One case needs extra planning: if somebody has to delete something for good, such as a password, it also has to disappear from the old edits and from all snapshots that contain it." },
    { id: "ai", q: "An AI assistant should write in the document, too. How do you add it?",
      weak: "It reads the text and replaces it with a better one.",
      strong: "To the server, the assistant is one more person with a cursor. It gets the text with its version number and sends edits based on that version. The difference is time: it needs about ten seconds, and people keep typing meanwhile. If it sent back the whole text, it would overwrite their work. So I compare its answer with the version it read and turn the differences into small edits. The server then adjusts them, like Rui's edits from the train. If somebody has changed the same paragraph in the meantime, I'd show the AI's text as a suggestion instead of mixing the two. It also has its own name in the history, so one undo can take back everything it did." },
    { id: "picture", q: "Now add pictures and tables. Does your design still work?",
      weak: "Yes, a picture is also just data.",
      strong: "Mostly. A picture is uploaded separately. In the text, one special character stands for it and holds its ID, so it moves along when somebody types before it. If two people change its size at the same time, the last one wins, because mixing two sizes makes no sense. Tables are harder. If Lena adds a row while Rui deletes a column, both edits have to work. So the document is no longer one long line of characters, but a tree: table, row, cell, text. Each edit says in which cell it happens. I also need a rule for each pair of edit types, such as \"add row\" and \"delete column\". That's why I'd keep the number of edit types small." },
    { id: "simple", q: "You have two weeks and two engineers. What do you build?",
      weak: "The same system with fewer servers.",
      strong: "I wouldn't write the merging rules myself. There are good free libraries, for example Yjs, which is a CRDT and already works with several text editors. One small server keeps the connections open and passes edits on. At first, everything runs on one machine, so I don't need a directory. Each edit is a row in a Postgres table: document, number, content. Every few hundred edits, I also save the full text. Cursors come with the library. I'd leave out offline work and the history page. When one machine is no longer enough, I'd split the documents over several machines by document ID." }
  ],

  /* ---------- Questions people ask ---------- */
  faq: {
    watch: [
      ["What exactly is a position?", "The number of characters before the place where you insert. In \"Meet Monday\", position 0 is before the \"M\" of \"Meet\". Position 5 is before \"Monday\", because \"Meet\" and the space after it are 5 characters. Position 11 is the end."],
      ["What exactly is a version?", "A counter for the document. Each saved edit raises it by one. \"Version 41\" means the text after 41 saved edits. When a browser says \"based on version 40\", the server knows it hasn't seen edit 41 yet."],
      ["What if Lena and Rui both type at exactly the same position?", "The edit that the server saves first comes first in the text. It doesn't matter much which one wins. What matters is that all browsers use the same rule, so everybody sees the same result."],
      ["What if Rui deletes a word while Lena is typing inside it?", "Rui's deletion removes only the characters he saw. Lena's new characters stay, and her position moves to where the word was. The remaining text may look odd, but nobody's new typing is lost."],
      ["How do edits get from the server to the browser?", "Over an open connection, usually a WebSocket. Both sides can send at any time, so the browser doesn't have to keep asking whether there's something new. The basic \"Open connection\" shows how it works."]
    ],
    clarify: [
      ["How many questions should I ask in a real interview?", "Usually four to six, in about five minutes. Ask those whose answer would change your drawing, and say why you're asking. That already shows how you think."],
      ["What if the interviewer says \"you decide\"?", "Then state an assumption and go on, for example: \"I'll assume up to 100 people per document. Tell me if you want more.\""],
      ["Which question matters most here?", "Whether people edit the same sentence at the same time. If not, you could lock paragraphs, and most of this design wouldn't be needed."]
    ],
    size: [
      ["Do I have to calculate this exactly?", "No. Round generously and say so. The interviewer wants to see that you know which number matters and what you conclude from it."],
      ["What do I conclude from these numbers?", "Two things. A single document gets few edits, so one server per document is enough. And edits need far more space than the text, so old ones have to be combined at some point."],
      ["Where do the 100 bytes come from?", "It's an estimate: a document ID, a user ID, a version, a position, a time, and the text itself. Together, that's roughly 100 bytes, even for one character."]
    ],
    decide: [
      ["What's the difference between OT and a CRDT?", "Both make sure that everybody ends up with the same text. OT uses positions and adjusts them, usually with a central server that decides the order. A CRDT gives each character a permanent ID, so edits can be merged in any order without a central server. It needs more memory."],
      ["Do I have to explain the OT rules in detail?", "Usually not. Explain one example, like 11 becoming 14, and say that you'd test the rules with random edits. Few interviewers expect you to write them down."],
      ["Isn't one server per document a single point of failure?", "For one document, yes, for about ten seconds. No data is lost, because every confirmed edit is in the log on at least two machines. Another server takes over, and people can keep typing in the meantime."],
      ["Why not send every character as its own edit?", "It would work, but a fast typist would send many more messages. Collecting characters for a moment saves messages and disk space, and nobody notices the short delay."]
    ],
    break: [
      ["What's the most important failure to mention?", "The crash of the document server, because it's the one part that exists only once per document. Explain who notices it, who takes over, and why no edit is lost or saved twice."],
      ["What's the difference between a batch ID and a version?", "The browser chooses the batch ID before it sends something. The server gives out the version when it saves it. After a crash, the browser knows only the batch ID, so that's what it uses to ask."],
      ["How can the directory know that a server is really dead?", "It can't. It only knows that the server doesn't answer. That's why we need the epoch: even if the old server is still alive, the log no longer accepts its edits."]
    ],
    mock: [
      ["How should I divide 45 minutes?", "Roughly: 5 minutes for questions, 5 for numbers, 10 for the simple design, 20 for the hard parts, and 5 for failures and a summary. Here, the hard parts are merging edits and one owner per document."],
      ["What if I forget the term \"operational transformation\"?", "Explain the idea: \"the server adjusts the position for edits that were saved before\". The idea counts more than the name. But the name shows that you know the field, so it's worth learning."],
      ["What's a good first sentence?", "For example: \"The hard part is that two people can edit the same sentence at the same time, so I'll start with how edits are merged, and then talk about saving and scaling.\""]
    ],
    recall: [
      ["Which three ideas should I remember?", "Send edits with a position and a version. Let one server per document decide the order. Save each edit in a log before you confirm it. You can work out the rest from these three."],
      ["Why do the cards come back?", "Because recalling something after a break makes you remember it for longer than reading it again. Cards you know wait longer each time."]
    ]
  }
});
}
