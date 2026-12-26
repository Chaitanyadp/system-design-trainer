// Google Drive. The format is described in CLAUDE.md.
{
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const DIRECT = [
  { m: "laptop>api:I want to upload movie.mp4, 3 GB", c: "The laptop tells the service what it wants to send." },
  { m: "api>laptop:Here's a link, good for 1 hour", c: "The service checks that she may, and signs a link." },
  { m: "laptop>blocks:The 3 GB, in parts", c: "The contents go straight into the storage." },
  { m: "laptop>api:It's all there", c: "The laptop reports that it's done." },
  { m: "api>meta:movie.mp4 is version 1", c: "Only now does the file appear in the list." }
];
const DIFF = [
  { m: "laptop!:pitch.pptx is 25 blocks", c: "The laptop cuts the file into pieces and names each one by its contents." },
  { m: "laptop>api:Do you have these 25?", c: "It sends only the 25 names." },
  { m: "api>laptop:2 of them are missing", c: "23 are already stored from version 7." },
  { m: "laptop>blocks:The 2 missing blocks, 8 MB", c: "Only those travel." }
];
const COMMIT = [
  { m: "laptop>blocks:The 2 new blocks", c: "First the contents go into the storage." },
  { m: "laptop>api:Version 8 is these 25 blocks", c: "Then the laptop asks to save the new version." },
  { m: "api>blocks:Have the 2 new ones arrived?", c: "The service checks instead of believing it." },
  { m: "blocks>api:Yes", c: "Both are there." },
  { m: "api>meta:All 25 there: save version 8", c: "In one step, version 8 becomes the newest." }
];
const CONFLICT = [
  { m: "ben>api:Save: based on version 8", c: "Ben saves first." },
  { m: "api>meta:8 is the newest, so this is 9", c: "His save is accepted." },
  { m: "laptop>api:Save: based on version 8", c: "Sofia saves a little later." },
  { m: "api>laptop:No, 9 is the newest now", c: "Her version is out of date, so it isn't overwritten." },
  { m: "laptop>api:Save it as pitch (Sofia's copy)", c: "Her work is kept as a second file." }
];
const NUDGE = [
  { m: "api>notify:Something is new in Launch", c: "The file service tells the notifier." },
  { m: "notify>ben:There's something new", c: "The notifier nudges Ben's laptop. It sends no contents." },
  { m: "ben>api:What's new since change 1042?", c: "His laptop asks, naming the last change it has finished." },
  { m: "api>ben:1043: pitch.pptx is now version 8", c: "It learns what changed." },
  { m: "ben>blocks:The 2 new blocks, please", c: "It fetches only what it doesn't have." }
];
const AGREED = [
  { m: "laptop>rec:What did we last agree on?", c: "Her laptop looks at its own record." },
  { m: "rec>laptop:notes.txt, and no plan.txt", c: "So notes.txt existed then, and plan.txt didn't." },
  { m: "laptop!:So I deleted notes.txt", c: "It was there, and now it's gone on this side." },
  { m: "laptop>api:Delete notes.txt", c: "The delete is carried over." },
  { m: "api>laptop:Here's plan.txt, which is new", c: "Ben's file comes down." },
  { m: "laptop>rec:We agree again", c: "The record is updated." }
];
const MEMBERS = [
  { m: "laptop>api:Share Launch with 500 people", c: "Sofia shares the folder." },
  { m: "api>folders:Launch has these 500 members", c: "One short list says who belongs." },
  { m: "ben>api:What's new in Launch?", c: "Ben's laptop asks." },
  { m: "api>folders:Is Ben a member?", c: "Every request checks the list first." },
  { m: "folders>api:Yes", c: "He is." },
  { m: "api>ben:1043: pitch.pptx is now version 8", c: "So he gets the answer." }
];
const SWEEP = [
  { m: "sweep>meta:Which blocks does no version use?", c: "The sweeper looks at all the lists." },
  { m: "sweep>meta:Mark these two", c: "It marks them and deletes nothing yet." },
  { m: "sweep!:Waits for a week", c: "Time for any save that's still running." },
  { m: "sweep>meta:Are they still unused?", c: "It looks a second time." },
  { m: "sweep>blocks:Delete these two", c: "Only now are they gone." }
];

CASE({
  id: "drive",
  name: "Google Drive",
  prompt: "Design a service like Google Drive or Dropbox: people have a folder on their laptop, it's the same on all their devices, and they can share parts of it.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 6,
  questions: [
    { q: "How many people, how many files, and how big are they?", key: true,
      a: "100 million people with 2,000 files each, 5 MB on average. But a single file can have 50 GB.",
      why: "That's an exabyte of contents, which is a billion GB, and a list with 200 billion files. The two need different stores. And an upload of 50 GB will be interrupted." },
    { q: "What if two people change the same file at the same time?", key: true,
      a: "Keep both, and tell them. Nobody's work may get lost.",
      why: "So a save can't simply overwrite what's there. It has to know what it's based on." },
    { q: "Can several people type in the same document together?", key: false,
      a: "No, that's Google Docs.",
      why: "Typing together means merging every keystroke. That's a different design, so leave it out." },
    { q: "How fast should a change show up on other devices?", key: true,
      a: "Within ten seconds after it's uploaded, if they're online.",
      why: "That's too fast for asking now and then. But it doesn't have to be instant, either." },
    { q: "Does it have to work without a network?", key: true,
      a: "Yes. People work on planes, and everything comes together later.",
      why: "Then both sides change without knowing of each other. That's the hardest part of the whole service." },
    { q: "Should I build my own storage for the contents?", key: false,
      a: "Would you?",
      why: "Object storage, such as S3, is a rented service that keeps any number of files, with copies in several buildings. What's interesting is everything around it." },
    { q: "What happens to old versions and deleted files?", key: true,
      a: "People can go back to how a file was on any of the last 30 days. After that it has to be really gone.",
      why: "So nothing is ever overwritten, and somebody has to clean up without deleting too much." },
    { q: "How does sharing work?", key: true,
      a: "You share a folder. When someone is removed, they can't open anything in it from that moment on. Some folders have 100,000 files.",
      why: "The rights belong to the folder, not to each file. Otherwise removing one person means 100,000 changes." }
  ],

  /* ---------- 2. Size ---------- */
  size: (() => {
    const two = n => Number(n.toPrecision(2)), per = (n, u, t) => +(two(n) / u).toFixed(1) + t; // 1.5 EB stays 1.5 EB
    const B = b => two(b) >= 1e18 ? per(b, 1e18, " EB") : two(b) >= 1e15 ? per(b, 1e15, " PB") : two(b) >= 1e12 ? per(b, 1e12, " TB") : per(b, 1e9, " GB");
    const F = n => two(n) >= 1e12 ? per(n, 1e12, " trillion") : ABOUT(n);
    const old = v => v.ch * 30 / v.files * 100; // old versions of 30 days, in % of today's files, if each change stored the whole file
    const peak = v => v.people * 1e6 * v.ch / 86400 * 3;
    return {
      title: "Huge contents, and a much smaller list",
      intro: "A file service has two halves: the contents, and the list of what exists. See how different they are. Peak, the busiest time, is three times the average.",
      inputs: [
        { k: "people", label: "People", min: 1, max: 1000, step: 1, val: 100, f: v => v >= 1000 ? "1 billion" : v + " million" },
        { k: "files", label: "Files for each of them", min: 100, max: 10000, step: 100, val: 2000, f: v => N(v) },
        { k: "mb", label: "Average size of a file", min: 1, max: 50, step: 1, val: 5, f: v => v + " MB" },
        { k: "ch", label: "Changes a day for each person", min: 1, max: 50, step: 1, val: 5, f: v => String(v) }
      ],
      out: [
        { f: v => B(v.people * v.files * v.mb * 1e12), t: "of contents" },
        { f: v => B(v.people * 1e6 * v.files * 500), t: "for the list, with 500 bytes for each file" },
        { f: v => ABOUT(peak(v)), t: "changes a second at peak" }
      ],
      say: v => `${v.people >= 1000 ? "1 billion" : v.people + " million"} people with ${N(v.files)} files each are ${F(v.people * 1e6 * v.files)} files. At ${v.mb} MB, that's ${B(v.people * v.files * v.mb * 1e12)} of contents. The list of those files, with 500 bytes for each, is only ${B(v.people * 1e6 * v.files * 500)}. So the contents go into object storage, and the list into a database${v.people * v.files * 5e8 > 1e13 ? " that I have to split over many machines" : ""}. At peak there are about ${ABOUT(peak(v))} changes a second.`,
      more: v => [
        `If every device asked every five seconds whether there's something new, that would be ${ABOUT(v.people * 2e5)} questions a second, for ${ABOUT(peak(v))} changes. So the devices shouldn't ask. They should be told.`,
        `The contents cost the most. At an example price of 2 cents a month for a GB, that's $${ABOUT(v.people * v.files * v.mb * 20)} a month. If every change stored the whole file again, the old versions of 30 days would add ${old(v) < 1 ? "less than 1%" : "about " + ABOUT(old(v)) + "%"}.${old(v) < 50 ? " But that's the average. One pitch of 100 MB, saved 20 times a day, adds 60 GB. So blocks, which are small pieces of a file, pay off for the big files that change all day." : " So a small change shouldn't store the whole file again."}`
      ]
    };
  })(),

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "laptop", k: "caller", c: 0, r: 1, t: ["Sofia's", "laptop"], from: 0 },
    { id: "ben", k: "caller", c: 4, r: 1, t: ["Ben's", "laptop"], from: 0 },
    { id: "api", k: "service", c: 2, r: 1, t: ["File", "service"], from: 0 },
    { id: "blocks", k: "vendor", c: 2, r: 0, t: ["Object", "storage"], from: 0 },
    { id: "meta", k: "store", c: 2, r: 2.15, t: ["File", "versions"], s: "the list", from: 0 },
    { id: "notify", k: "service", c: 4, r: 2.15, t: ["Notifier"], s: "sends nudges", from: 5 },
    { id: "rec", k: "store", c: 0, r: 2.15, t: ["Last agreed", "state"], s: "on her laptop", from: 6 },
    { id: "folders", k: "store", c: 1, r: 2.15, t: ["Folder", "members"], s: "who may see", from: 7 },
    { id: "sweep", k: "worker", c: 3, r: 2.15, t: ["Sweeper"], s: "cleans up", from: 8 }
  ],
  edges: [
    ["laptop", "api"], ["ben", "api"], ["api", "meta"],
    ["api", "blocks", { to: 0 }], ["api", "blocks", { from: 3 }],
    ["laptop", "blocks", { r: "vh", from: 1 }], ["ben", "blocks", { r: "vh", from: 1 }],
    ["api", "notify", { r: "hvh", mx: 714 }], ["notify", "ben"],
    ["laptop", "rec"], ["api", "folders", { r: "hvh", mx: 358 }],
    ["sweep", "meta"], ["sweep", "blocks", { r: "vh" }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    laptop: { job: "Sofia prepares a pitch, a slide show for a customer. Her folder Launch has 500 members, and Ben is one of them. A small program watches it and sends what changes." },
    ben: { job: "Is also a member of Launch. His laptop fetches what's new, and he sends changes of his own." },
    api: { job: "Checks who may do what, gives out links to the storage, and saves new versions. The contents never pass through it.",
      gone: "Another server takes over. It remembers nothing itself, so nothing gets lost.", hurts: ["laptop", "ben"] },
    blocks: { job: "Object storage with the contents, in blocks of about 4 MB. A block never changes, and its name is the fingerprint of what's inside.",
      gone: "Contents can't be sent or fetched. Everyone keeps working with what's on their laptop.", hurts: ["laptop", "ben"] },
    meta: { job: "Which files there are, for each version the list of its blocks, and which blocks have arrived. Every change in a folder gets the next number.",
      gone: "Nobody can save or fetch anything. What's on the laptops can still be opened and changed.", hurts: ["api"] },
    notify: { job: "Keeps a line open to every laptop that's online, and only ever says one thing: there's something new.",
      gone: "Nothing is lost. Laptops also ask by themselves every ten minutes, so changes just arrive later.", hurts: ["ben"] },
    rec: { job: "A small database on Sofia's laptop. It knows how each file looked when her laptop and the service last agreed.",
      gone: "The laptop can't tell 'new here' from 'deleted there'. It compares everything, and when in doubt it keeps the file.", hurts: ["laptop"] },
    folders: { job: "Who belongs to which folder, and what they may do there. Every request asks here first.",
      gone: "Nobody can prove that they may see something, so nobody gets in. The answer is 'try later' and never 'you're out', or every laptop would remove the folder.", hurts: ["api"] },
    sweep: { job: "Looks for blocks that no version needs anymore, and deletes them after waiting for a week.",
      gone: "Nothing breaks. We just pay for more and more storage.", hurts: [] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Everything, every time", step: 0, on: ["laptop", "api", "blocks", "meta"],
      say: "Sofia changes one slide of her pitch and saves it. The whole file goes through our server, all 100 MB of it. On her connection that takes 80 seconds, and a break means starting again. The pitch is in her folder Launch, which she shares with Ben and others.",
      go: [{ m: "laptop>api:The whole pitch.pptx, 100 MB", c: "Her laptop sends the complete file to our server." },
        { m: "api>blocks:Store these 100 MB", c: "The server passes it on into the storage." },
        { m: "laptop!x:The upload breaks off at 90%", c: "The network drops, and everything is sent again." }],
      why: "A tiny change costs a full upload, and a break throws away all of the work.",
      tell: "Uploading whole files through the application server doesn't scale and can't resume.",
      m: ["Her laptop sends", "100 MB"] },
    { t: "Straight into the storage", step: 1, on: [],
      say: "Now the service only checks that it's her, and gives her laptop a <b>signed link</b>: an address that allows exactly one upload, for a limited time. The contents go straight into object storage, in parts. After a break, only the missing parts are sent.",
      go: [{ m: "laptop>api:I want to upload pitch.pptx", c: "The laptop only says what it wants to send." },
        { m: "api>laptop:Here's a link, good for 1 hour", c: "The service checks her rights and signs a link." },
        { m: "laptop>blocks:The 100 MB, in parts", c: "The contents go straight into the storage." }],
      why: "Our servers carry a few small requests, and the storage carries the heavy bytes.",
      tell: "Clients upload directly to object storage with presigned URLs and multipart uploads.",
      m: ["What our servers carry", "a few KB"] },
    { t: "Only what has changed", step: 2, on: [],
      say: "The laptop cuts the file into <b>blocks</b> of about 4 MB, and works out a <b>fingerprint</b> for each, a short code that depends only on the contents. 23 blocks are already there. So it sends two, and that takes six seconds.",
      go: DIFF,
      why: "A changed slide touches only a couple of blocks. The rest is already stored.",
      tell: "I split files into content-addressed blocks and upload only the missing ones.",
      m: ["Her laptop sends", "8 MB, not 100"] },
    { t: "Version 8, all at once", on: [],
      say: "The service asks the storage whether both blocks have arrived. Then, in a single step, it checks its own list for all 25 and saves version 8. Before that step, everyone gets version 7, and after it, everyone gets 8.",
      go: COMMIT.slice(1),
      why: "Nobody can ever see a file that's half old and half new.",
      tell: "Blocks are written first, then the new version is committed in one transaction.",
      m: ["The newest version", "8"] },
    { t: "Ben gets a nudge", on: ["notify", "ben"],
      say: "Ben's laptop keeps a line open to a <b>notifier</b>, and gets a nudge. It asks what's new in Launch since change number 1042, and fetches the two new blocks. At 50 megabits a second, that's 1.3 of the three seconds. The other 23 blocks are already on his disk.",
      go: NUDGE,
      why: "He hears about it within seconds, and his laptop only asks when there's something to ask about.",
      tell: "A long-lived connection sends a notification, and the client pulls changes after its cursor.",
      m: ["After her upload is done", "3 seconds"] },
    { t: "Both at the same time", on: [],
      say: "In the evening, both change the pitch. Ben saves first, so his is version 9. Then Sofia's laptop says 'based on version 8', and that isn't the newest anymore. So her work is saved next to it, as a copy.",
      go: CONFLICT,
      why: "A save can only replace the version it started from, so nobody's work is overwritten.",
      tell: "I use optimistic concurrency on the base version, and keep a conflicted copy.",
      m: ["Work that got lost", "None"] },
    { t: "Without a network", on: ["rec"],
      say: "On a plane, Sofia deletes notes.txt. Meanwhile, Ben adds plan.txt. Back online, her laptop compares both sides with the <b>last agreed state</b>, its record of the last time both matched. So it knows what was deleted here, and what's new there.",
      go: [{ m: "laptop!:Sofia deletes notes.txt", c: "There's no network, so only her disk knows." },
        { m: "ben>api:plan.txt is new", c: "Ben adds a file meanwhile." }, AGREED[0], AGREED[1], AGREED[3], AGREED[4]],
      why: "With a third point to compare with, 'deleted here' and 'added there' no longer look the same.",
      tell: "Sync is a three-way comparison between local, remote and the last synced state.",
      m: ["Deleted files that come back", "0"] },
    { t: "Kim leaves", on: ["folders"],
      say: "Launch has 500 members and 100,000 files. When Kim leaves the project, Sofia takes her out, and that's a single row. The next time Kim's laptop asks for something in Launch, the answer is no.",
      go: [{ m: "laptop>api:Take Kim out of Launch", c: "Sofia removes her." },
        { m: "api>folders:Remove one row", c: "Only the list of members changes." },
        { m: "api!:Kim's laptop asks for a file", c: "A little later, a request from Kim arrives." },
        { m: "api>folders:Is Kim a member?", c: "Every request is checked." },
        { m: "folders>api:No", c: "So she gets nothing." }],
      why: "The right to see is stored once for the folder, not on every file.",
      tell: "A shared folder is a namespace with a membership list that every request checks.",
      m: ["Rows to change", "1, not 100,000"] },
    { t: "Back to version 7", on: [],
      say: "The customer liked the old pitch better, so Sofia goes back to version 7. That becomes version 10, with the same list of blocks as version 7. All of them are still there, so nothing has to be sent.",
      go: [{ m: "laptop>api:Version 7 was better", c: "Sofia picks the old version." },
        { m: "api>meta:Version 10, with the blocks of 7", c: "Only a list of names is written." },
        { m: "api>notify:Something is new in Launch", c: "The others are told." },
        { m: "notify>ben:There's something new", c: "Ben's laptop will fetch it." }],
      why: "Blocks are never overwritten, so an old version is just an old list.",
      tell: "Restoring a version creates a new version that points to the old blocks.",
      m: ["Her laptop sends", "0 MB"] },
    { t: "Taking out the trash", on: ["sweep"],
      say: "30 days after a version was replaced, or its file deleted, it may go. Most of its blocks are part of newer versions too, and those stay. The <b>sweeper</b> marks the ones that nobody uses, waits for a week, looks again, and only then deletes them.",
      go: SWEEP,
      why: "Waiting and looking twice protects a save that started in between.",
      tell: "Unreferenced blocks are garbage collected with mark, a grace period, and a second check.",
      m: ["Blocks deleted by mistake", "0"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "path", short: "The way of the contents", touch: ["laptop", "blocks"],
      ask: "Sofia uploads a video of 3 GB. Her connection sends 10 megabits a second. Which way do the contents take?",
      opts: [
        { t: "Through our service, in parts", red: ["api"],
          go: [{ m: "laptop>api:movie.mp4, in parts", c: "The laptop sends the video to our server." },
            { m: "api>blocks:The same parts again", c: "The server passes each one on." },
            { m: "api!x:85 GB a second at peak", c: "All contents of all people go through our machines." }],
          fx: "One door for everything, and we could look at the contents on the way. Sent in parts, even a restart of our server costs only one of them. But at peak that's 17,000 changes of 5 MB, so 85 GB a second. We'd pay for machines that do nothing but pass it on." },
        { t: "Into the database, next to the name", red: ["meta"],
          go: [{ m: "laptop>api:movie.mp4, 3 GB", c: "The video goes to our server." },
            { m: "api>meta:3 GB, cut into rows", c: "It's stored in the database." },
            { m: "meta!:3 GB more in the database's log", c: "Every byte is written there as well." },
            { m: "meta!x:And in every backup from now on", c: "The database grows by all the contents." }],
          fx: "Name and contents are saved together, so one can't be there without the other. For tiny files I'd do it. A field in Postgres ends at 1 GB, but you could cut the file into rows. What stays: every byte goes into the database's log, the second copy and each backup, and that for an exabyte." },
        { t: "Straight into object storage, with a link from us", best: true,
          go: DIRECT,
          fx: "The service checks that Sofia may do this, and signs a link that's only good for this one upload. The storage takes the contents in parts. After a break, or when the hour is over, the laptop gets a new link and sends only what's missing." }
      ],
      beats: [
        "The contents are huge, and nobody has to think about them. The thinking is in the small part: who may do what, and which version is the newest.",
        "So I'd split the two. Our service checks the rights and signs a link. The laptop sends the contents straight to object storage, in parts, so a break costs one part and not 40 minutes.",
        "Now there are two places, and one can be there without the other. I have to choose the order of the steps with care.",
        "If files were small, such as profile pictures, or if we had to check each one on the way, I'd take them through our service and skip the links."
      ],
      real: { t: "Google Cloud's storage keeps an unfinished upload open for up to a week, so it can carry on after a lost connection or a restart.", u: "https://docs.cloud.google.com/storage/docs/xml-api/resumable-upload" } },

    { id: "blocks", short: "Send only what changed", touch: ["laptop", "blocks"],
      ask: "Sofia changes one slide in a pitch of 100 MB. What does her laptop send?",
      opts: [
        { t: "The whole file again", red: ["laptop", "blocks"],
          go: [{ m: "laptop>blocks:The whole file, 100 MB", c: "She saves." },
            { m: "laptop!:She changes one more slide", c: "A tiny change." },
            { m: "laptop>blocks:The whole file, 100 MB again", c: "Everything is sent once more." },
            { m: "blocks!x:2 GB a day for one pitch", c: "20 saves, each kept for 30 days." }],
          fx: "Nothing can go wrong with it, and for a photo it's the right way. But each save takes 80 seconds. She saves 20 times a day, and every version is kept for 30 days. That's 2 GB a day for one pitch." },
        { t: "Only the difference to the version before", red: ["api", "ben"],
          go: [{ m: "laptop>api:Here's what changed since 39", c: "Only the difference is sent." },
            { m: "api!:Has to rebuild all 100 MB", c: "The storage can't change a file in place." },
            { m: "ben>api:I still have version 37", c: "Ben's laptop was off for a while." },
            { m: "api!x:37 to 40 was never worked out", c: "There's no difference ready for him." }],
          fx: "The smallest upload there is. But the storage can't change a file. So either our servers rebuild 100 MB for each save, or version 40 stays version 1 plus 39 changes. And if Ben still has 37, he needs a difference that nobody has worked out." },
        { t: "Cut it into blocks, and send the ones we don't have", best: true,
          go: DIFF,
          fx: "Each block is named by its fingerprint, a short number worked out from the contents. The same contents always have the same name. So a version is just a list of 25 names, and 23 of them were already in version 7. Ben only has to fetch two, as well." }
      ],
      beats: [
        "People save again and again, and most of the file stays the same.",
        "I'd cut files into blocks of about 4 MB, and name each one by its fingerprint. The laptop sends the list of names, hears which ones are missing, and sends only those. Every version is complete, but shared blocks are stored once.",
        "That's a lot of bookkeeping: a file of 50 GB is a list of 12,500 names. And an insert at the front moves everything, so I'd cut where the contents say so, not after exactly 4 MB.",
        "If files never changed, such as photos, I'd only cut them so that an upload can carry on after a break."
      ],
      real: { t: "Dropbox described this in 2014. Files are cut into blocks of 4 MB, and each block is known by its SHA-256 fingerprint.", u: "https://dropbox.tech/infrastructure/streaming-file-synchronization" } },

    { id: "commit", short: "A version counts all at once", touch: ["api", "meta"],
      ask: "The blocks go into one store, and the list of versions is in another. In which order do you save?",
      opts: [
        { t: "Block by block. What has arrived belongs to the file", red: ["meta", "ben"],
          go: [{ m: "laptop>blocks:Block 7", c: "The first changed block is sent." },
            { m: "laptop>api:Block 7 is new", c: "The laptop reports it." },
            { m: "api>meta:Replace block 7 in the file", c: "The file changes at once." },
            { m: "laptop!x:The network is gone", c: "The other blocks never arrive." },
            { m: "ben>api:pitch.pptx, please", c: "Ben opens the file." },
            { m: "ben!x:He gets half old, half new", c: "The file is broken." }],
          fx: "No waiting for the end, and nothing is sent twice. But when the network goes after the first block, the pitch is half from today and half from yesterday. For a PowerPoint file that means it can't be opened." },
        { t: "First the new version, then the blocks", red: ["meta", "blocks"],
          go: [{ m: "laptop>api:Version 8 is these 25 blocks", c: "The list is sent first." },
            { m: "api>meta:Save version 8", c: "It's saved before the contents exist." },
            { m: "ben>api:pitch.pptx, please", c: "Ben opens the file." },
            { m: "api>ben:Version 8", c: "He gets the list." },
            { m: "ben>blocks:Block 19, please", c: "He asks for a block." },
            { m: "blocks!x:There's no block 19 yet", c: "Sofia never sent it." }],
          fx: "Ben hears about it at once, even while Sofia is still sending. But if she closes her laptop now, version 8 points to blocks that never come. And everyone who opens the pitch gets an error until she's back." },
        { t: "First the blocks, then the version, in one step", best: true,
          go: COMMIT,
          fx: "Until the very last moment, version 7 is the one that counts. If the laptop dies before that, two blocks are left over that nobody points to. They do no harm. And if Sofia saves again while her laptop is still reading the file, it starts over. So a half-finished version can't exist." }
      ],
      beats: [
        "No transaction covers both the storage and the database. So I choose an order in which a crash does no harm.",
        "Blocks go first, and they never change, because new contents have a new name. The service keeps its own list of the blocks that have arrived. It checks that list and saves the new version in one transaction.",
        "After a crash there can be blocks that belong to nobody, and somebody has to clean them up. To find them, the service writes down each block before it gives out the link.",
        "If the contents were small enough for the database, one transaction would do it, and I'd have none of this."
      ],
      real: { t: "At Dropbox, the laptop first tries to save the list of blocks. The server answers which ones it still needs. The laptop sends those, and saves again.", u: "https://dropbox.tech/infrastructure/streaming-file-synchronization" } },

    { id: "conflict", short: "Two changes at once", touch: ["meta", "laptop"],
      ask: "Ben and Sofia both have version 8 open, and both change it. Ben saves first. What happens when Sofia saves?",
      opts: [
        { t: "The last one wins", red: ["meta", "ben"],
          go: [{ m: "ben>api:Here's my pitch.pptx", c: "Ben saves." },
            { m: "api>meta:That's version 9", c: "It's accepted." },
            { m: "laptop>api:Here's my pitch.pptx", c: "Sofia saves afterwards." },
            { m: "api>meta:That's version 10", c: "It replaces his without a word." },
            { m: "ben!x:My slides are gone", c: "Nobody told him." }],
          fx: "Simple, and for a setting such as 'dark mode' it's right. Ben's work is still there, as version 9. But nobody tells him. He finds out in front of the customer." },
        { t: "Lock the file while someone has it open", red: ["api", "ben"],
          go: [{ m: "laptop>api:Lock pitch.pptx for me", c: "Sofia opens the file." },
            { m: "laptop!:She closes the lid", c: "The lock is still hers." },
            { m: "ben>api:pitch.pptx, please", c: "Ben wants to work on it." },
            { m: "api>ben:Sofia has it", c: "He's turned away." },
            { m: "ben!x:He waits until Monday", c: "Nobody can release the lock." }],
          fx: "For files that nobody can put together, such as construction plans, some teams want exactly this. But Sofia closes her laptop and goes into the weekend. And on a plane nobody can ask for a lock at all." },
        { t: "Every save says what it's based on. If that's old, keep both", best: true,
          go: CONFLICT,
          fx: "The database only accepts a save if the version it's based on is still the newest. Sofia's isn't. So her laptop saves her work as a second file next to the first, and both get a message." }
      ],
      beats: [
        "Losing somebody's work is the worst thing that this service can do.",
        "So every save names the version it started from. The database takes it only if that's still the newest, which is one update with a condition. If not, the work is saved next to it as a copy, and both people are told.",
        "Now there are two files, and a person has to put them together. The service can't do that with a PowerPoint file.",
        "For plain text I'd try to merge line by line, as git does, and only ask when both have changed the same line."
      ] },

    { id: "hear", short: "Tell the other laptops",
      ask: "Version 8 is saved. How does Ben's laptop find out within ten seconds?",
      opts: [
        { t: "It asks every five seconds", red: ["api", "ben"],
          go: [{ m: "ben>api:Anything new?", c: "His laptop asks." },
            { m: "api>meta:Anything new for Ben?", c: "The database is asked." },
            { m: "api>ben:No", c: "Nearly always the answer." },
            { m: "ben>api:Anything new?", c: "Five seconds later, again." },
            { m: "api!:20 million such questions a second", c: "Every device of everybody does this." },
            { m: "ben!x:Awake every five seconds, all day", c: "That drains the battery for nothing." }],
          fx: "Hard to get wrong, and for a small company I'd do just that. Here it's 20 million questions a second for 17,000 changes. A cache could even answer them. But every laptop and phone would wake up every five seconds, all day long, and nearly always hear 'no'." },
        { t: "Send the new file to all his devices", red: ["api", "ben"],
          go: [{ m: "api>ben:Here's pitch.pptx, version 8", c: "The service pushes the file." },
            { m: "ben!x:Asleep, so he has missed it", c: "The laptop's lid is closed." },
            { m: "api!:Who has missed what?", c: "The service would need a list for every device." }],
          fx: "The fastest way, if a device is there. But laptops sleep. Then somebody has to keep a list of what each device has missed. And his phone doesn't want a video of 3 GB while he's on the train." },
        { t: "Give it a nudge. Then it asks what's new since the last time", best: true,
          go: NUDGE,
          fx: "Each change in Launch gets the next number, strictly one after the other. Ben's laptop remembers the last one it has finished, so after a crash it just asks again. If a nudge gets lost, it still asks by itself every ten minutes. And his phone fetches the list, but not the video." }
      ],
      beats: [
        "Most of the time nothing happens, so asking is a waste. But a device that was asleep has to be able to catch up.",
        "I'd use both. Every laptop keeps one line open to a notifier, and that only says 'there's something new'. The laptop then asks for all changes after the last one it has finished.",
        "That's 100 million open lines, so a few hundred servers that do nothing else. Each one only knows which folders its laptops follow, and listens for news about those. If it fails, its laptops connect to another and ask.",
        "For an office with 200 people, asking every five seconds is good enough."
      ],
      real: { t: "Dropbox built it this way: a list of changes with numbers that only grow, a bookmark on every laptop, and one open connection that says when to look.", u: "https://dropbox.tech/infrastructure/streaming-file-synchronization" } },

    { id: "offline", short: "Work without a network",
      ask: "On a plane, Sofia deletes notes.txt. Meanwhile, Ben adds plan.txt. Back online, each file is only on one side. What should her laptop do?",
      opts: [
        { t: "Compare the dates, and the newer one wins", red: ["laptop"],
          go: [{ m: "api>laptop:We have notes.txt, from Monday", c: "The service reports its file and date." },
            { m: "laptop!:When did I delete it?", c: "The laptop has no file to look at." },
            { m: "laptop!x:No file means no date", c: "There's nothing to compare with." }],
          fx: "It works while only one side has changed a file, and both clocks are right. If both have changed it, the older work is gone. And a file that has been deleted has no date at all. You could write down when it went, but that's already a third list." },
        { t: "Copy whatever is missing on one side", red: ["laptop"],
          go: [{ m: "api>laptop:We have plan.txt", c: "Ben's new file." },
            { m: "laptop!:Missing here, so fetch it", c: "That's correct." },
            { m: "api>laptop:We have notes.txt", c: "The file she deleted." },
            { m: "laptop!x:notes.txt is back again", c: "The same rule brings it back." }],
          fx: "Nothing ever gets lost, so for a backup it's fine. But 'Ben has added it' and 'Sofia has deleted it' look exactly the same: the file is there and not here. So deleted files keep coming back." },
        { t: "Keep a third list: how it was when both last agreed", best: true,
          go: AGREED,
          fx: "notes.txt was there the last time, and now it's gone here. So Sofia has deleted it. plan.txt wasn't there the last time, and now it's there. So Ben has added it. The third list turns 'different' into 'who did what'." }
      ],
      beats: [
        "If a file is only on one side, it was either added there or deleted here. Looking at the two sides, nobody can tell which.",
        "So the laptop keeps a third list, the last state that both sides agreed on, and compares each side with that. If one side changed something, it's carried over. If both changed a file, we keep both, and a change beats a delete.",
        "A file goes into that list only when it's done. After a crash right before that, both sides are the same, and that's no conflict. If the list gets lost, everything has to be compared, and in doubt we keep a file.",
        "If only one side can change things, as with a backup, two lists are enough."
      ],
      real: { t: "Dropbox's new sync engine does it this way. It keeps three trees: the files on the server, the files on the disk, and the last state in which both were the same.", u: "https://dropbox.tech/infrastructure/-testing-our-new-sync-engine" } },

    { id: "share", short: "Share a folder",
      ask: "Sofia shares the folder Launch with 500 people. There are 100,000 files in it. Where do you write that down?",
      opts: [
        { t: "Give each member a list with all the files", red: ["meta"],
          go: [{ m: "laptop>api:Share Launch with 500 people", c: "Sofia shares the folder." },
            { m: "api>meta:100,000 rows for Ben", c: "Ben gets a copy of the whole list." },
            { m: "api>meta:100,000 rows for Kim", c: "And so does every other member." },
            { m: "meta!x:50 million rows for one folder", c: "500 times 100,000." }],
          fx: "Reading is as fast as it gets, because everything that Ben can see is in one place. But that's 50 million rows for one folder. And every time somebody saves, 500 lists have to change." },
        { t: "Write next to every file who may see it", red: ["meta"],
          go: [{ m: "laptop>api:Take Kim out of Launch", c: "Sofia removes her." },
            { m: "api>meta:Take Kim off 100,000 files", c: "Every file's list has to change." },
            { m: "ben>api:budget.xlsx is new", c: "Ben adds a file at that moment." },
            { m: "meta!x:Kim can still open this one", c: "It got the old list of people." }],
          fx: "Very precise, and you can make exceptions for a single file. One transaction could even change all 100,000 rows in a few seconds. But it's one fact, written down 100,000 times. If Ben adds a file at that moment with the old list, Kim can still open it next year, and nobody notices." },
        { t: "Make the folder a space of its own, with members", best: true,
          go: MEMBERS,
          fx: "Launch has one list of files and its own change numbers. Its 100,000 rows move there once, when Sofia shares it. In Ben's folder there's only a pointer to it. Who may come in is one short list. When Kim leaves, that's one row, and her next request gets a 'no'." }
      ],
      beats: [
        "The files in a shared folder belong together. The same people see them, and they change together.",
        "So I'd make it a space of its own: one list of files, its own change numbers, and a table of its members. Every request checks that table first, so taking someone out is one row.",
        "Each laptop now follows several spaces, and moving a file between two of them is a copy and a delete, not a simple rename. And whoever is taken out can still use the links they already have, for up to a minute, so I'd ask you whether that's all right.",
        "If people mostly shared single files, I'd keep the rights with the file."
      ],
      real: { t: "Dropbox calls these spaces namespaces. Each person has one, each shared folder is one, and it's hung into the folders of everyone who belongs to it.", u: "https://dropbox.tech/infrastructure/streaming-file-synchronization" } },

    { id: "clean", short: "Clean up safely",
      ask: "Version 3 of the pitch was replaced more than 30 days ago, and nobody can go back to it anymore. How do its blocks get deleted?",
      opts: [
        { t: "Delete the version together with its blocks", red: ["blocks", "meta"],
          go: [{ m: "meta!:Version 3 was replaced 30 days ago", c: "It's time to remove it." },
            { m: "api>blocks:Delete its 25 blocks", c: "All of them are deleted." },
            { m: "blocks!x:Version 4 needs 23 of them", c: "Newer versions can't be opened." }],
          fx: "That's what you'd do if every version had its own copy. But blocks are shared, and that was the whole point. Version 4 uses 23 of the same ones, and so do later ones. None of them could be opened anymore." },
        { t: "Never delete anything", red: ["blocks"],
          go: [{ m: "blocks!:1 EB this year", c: "Everything is kept." },
            { m: "blocks!:2 EB next year", c: "It only grows." },
            { m: "blocks!x:$20 million a month, per EB", c: "And data that should be gone is still there." }],
          fx: "You can't delete the wrong thing if you delete nothing. If old versions were allowed to stay, I might even do it for the first year. But 'really gone' was a requirement, for good reasons such as privacy laws. And at 2 cents a GB, an exabyte costs $20 million a month." },
        { t: "A sweeper marks what nobody uses, waits a week, and looks again", best: true,
          go: SWEEP,
          fx: "Two blocks belonged only to version 3. They get a mark, and every save counts a marked block as missing. A laptop that needs one sends it again, and the new copy gets an address of its own: the fingerprint plus a number. So the delete can only hit the old copy." }
      ],
      beats: [
        "A block can be part of twenty versions, so no single version may delete it.",
        "I'd run a sweeper that marks blocks no version points to, waits a week, checks once more, and deletes. It leaves this week's blocks alone, because their upload may still be running. A save counts a marked block as missing, so the laptop sends a new copy with its own address, and the delete only hits the old one.",
        "'Really gone' now takes 37 days, not 30, so I'd agree on that with you first. And it's the most dangerous program we have, so for a month it only writes down what it would delete.",
        "If nothing were shared between versions, I'd delete the blocks with the version."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "virus", t: "A virus encrypts 2,000 files on Sofia's laptop", red: ["laptop", "ben"],
      go: [{ m: "laptop!x:Every file is unreadable", c: "The virus scrambles them." },
        { m: "laptop>api:2,000 changed files", c: "The sync program does its job." },
        { m: "api>meta:2,000 new versions", c: "They're saved." },
        { m: "api>notify:Something is new in Launch", c: "The others are told." },
        { m: "notify>ben:There's something new", c: "His laptop fetches the files." },
        { m: "ben!x:They're broken here, too", c: "The damage has spread." }],
      ask: "Every part does exactly what it should, and that's the problem. How does Sofia get her files back?",
      a: ["A version stays for 30 days after it was replaced, so there's a good one even for last year's files. She picks a moment, 'Tuesday, 9:55', and everything that her laptop changed since then goes back. That's 2,000 new versions that point to old blocks: seconds for us, but 10 GB for her to fetch, half an hour at 50 megabits a second.",
          "But stop it first. Her laptop needs over two hours to send 10 GB of ruined files. If a laptop changes hundreds of files within minutes, and none of the old blocks fit anymore, the service pauses it and asks: was that you?",
          "The virus may also have her password. So nobody can delete old versions before their 30 days are over, not even Sofia herself."],
      line: "Keeping things the same everywhere isn't a backup. The old versions are." },
    { id: "return", t: "The notifier was down for ten minutes, and now everyone comes back", red: ["notify", "api"],
      go: [{ m: "notify!x:All open lines are gone", c: "Nobody can be nudged." },
        { m: "laptop>api:What's new since 1043?", c: "Every laptop comes back and asks." },
        { m: "ben>api:What's new since 1042?", c: "All at the same moment." },
        { m: "api!x:100 million questions at once", c: "The file service is swamped." }],
      ask: "Have any changes been lost? And what's dangerous about the moment it comes back?",
      a: ["Nothing is lost. A nudge never held any news, it only said 'look'. Each laptop knows the last change it has finished, and asks for what came after.",
          "The danger is that 100 million laptops do that in the same second. So each one waits for a random time of up to ten minutes. Someone who presses 'sync now' doesn't have to wait.",
          "That's still 170,000 questions a second, ten times more than there are changes. It's also the load of any normal day, because every laptop asks by itself every ten minutes. So the question has to be cheap: one number for each space, in a cache. For most of them it hasn't moved, and that's already the answer."],
      line: "After an outage, everybody comes back at the same moment, unless I've told them not to." },
    { id: "rot", t: "One wrong byte arrives, in a photo from five years ago", red: ["blocks"],
      go: [{ m: "ben>blocks:Block 4f2a, please", c: "Ben opens an old photo." },
        { m: "blocks>ben:4 MB", c: "The block arrives." },
        { m: "ben!x:Its fingerprint isn't 4f2a", c: "Something in it is wrong." },
        { m: "ben>blocks:Block 4f2a, once more", c: "His laptop asks again." },
        { m: "blocks>ben:4 MB, and now it fits", c: "The second copy is right." }],
      ask: "Nobody has touched that photo in years. How does anybody notice?",
      a: ["The name of a block is the fingerprint of its contents. Ben's laptop works it out again from what it got. It doesn't match, so the laptop throws the block away and asks again.",
          "S3 checks its own disks, also in blocks that nobody asks for, and repairs a bad copy with a good one. So the wrong byte was more likely picked up on the way: in a CDN, a network card, or a laptop's memory. That's why the last one in line has to check.",
          "The same goes for the way in. The link is signed for one fingerprint, and the storage refuses contents that don't match it. So nothing can be stored under a wrong name."],
      line: "A block's name is also its test." },
    { id: "rewind", t: "The database fails right after change 1043, and its copy only knows 1042", red: ["meta", "ben"],
      go: [{ m: "api>meta:Change 1043: pitch.pptx", c: "A change is saved." },
        { m: "api>ben:1043: pitch.pptx, version 8", c: "Ben's laptop hears of it." },
        { m: "meta!x:The copy only has up to 1042", c: "The database fails, and the copy is behind." },
        { m: "laptop>api:plan.txt is new", c: "The next change arrives." },
        { m: "api>meta:Change 1043: plan.txt", c: "The number is used a second time." },
        { m: "ben>api:What's new since 1043?", c: "Ben's laptop asks." },
        { m: "api>ben:Nothing", c: "He never hears of plan.txt." }],
      ask: "Now there are two different changes with the number 1043. What does Ben miss, and how do you prevent it?",
      a: ["He has already seen 'a 1043', so he never hears about plan.txt. No error, no alarm. That's the bad kind of failure.",
          "So a change only counts as saved when a second machine has it, too. That costs a few milliseconds for each save. Then the copy that takes over knows everything we've ever confirmed.",
          "And if we do have to go back, for example to a backup, every space gets a new era number. A laptop with the old one throws away its third list and compares both sides from scratch. Otherwise a file that the database has forgotten looks like 'deleted there', and the laptop deletes the last copy. A few deleted files come back, but no work is lost."],
      line: "A bookmark only works if nobody tears pages out of the book." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "same", q: "Two strangers upload the same movie. Do you store it once?",
      weak: "Yes, the fingerprint is the same, so it's free.",
      strong: "Within one space, yes. Between strangers, I'd be careful. If the service says 'I have that block', a stranger learns that somebody here has this file. And if a fingerprint were enough to get the contents, they could collect files that they never had. So a stranger has to send the contents, even if we have them. When Sofia moves a file from her folder into Launch, the service knows that she may read it, and copies the blocks itself. Behind the scenes, strangers could share one copy. But then one lost block hurts many people, and the sweeper has to ask every machine. I'd measure first what it saves." },
    { id: "rename", q: "Sofia renames a folder with 100,000 files. What happens?",
      weak: "We update the path of every file.",
      strong: "One row changes. A file doesn't store its path. It has a number of its own, a name, and the number of the folder it's in. The other laptops also hear about one change, and rename one folder. If files were known by their paths, this would be 100,000 deletes and 100,000 new files. What I have to rule out is a circle: Sofia moves A into B while Ben moves B into A. One transaction each isn't enough, because both check before either has saved. So a move first locks the space, and only then checks that the target isn't inside the folder itself.",
      real: { t: "Dropbox's old program knew files by their paths, so renaming a folder became a delete and an add for everything inside. In the new one, every file has a number, and a move is one step.", u: "https://dropbox.tech/infrastructure/-testing-our-new-sync-engine" } },
    { id: "front", q: "She inserts a slide at the front. Is every block new now?",
      weak: "Yes, because everything has moved.",
      strong: "If I cut after exactly 4 MB, yes. A few more bytes at the front push everything along, and no block looks like before. So I'd let the contents decide where to cut. A small window slides over the file, and wherever the fingerprint of those few bytes ends in a certain way, there's a cut. So the same contents give the same cuts, wherever they are. Only the blocks around the new slide change. I'd add limits, such as at least 1 MB and at most 8. The laptop has more to compute. For files that only grow at the end, exactly 4 MB is just as good." },
    { id: "leak", q: "A download link ends up in a public chat. How bad is that?",
      weak: "It's signed, so it's safe.",
      strong: "Whoever has the link gets the contents, because the storage checks the signature and not the person. So a download link for our program is only good for one block and one minute. By the time it's in a chat, it's dead. That minute is also the gap when Kim is taken out: she gets no new links, but the few she has work until it's over. To close it, the blocks would have to go through our service. Links that people share on purpose lead to our service, which looks each time whether the link still counts. So Sofia can switch it off or add a password." },
    { id: "disk", q: "Kim is out, but the whole folder is still on her laptop. Can you delete it there?",
      weak: "Yes, we remove it from all her devices.",
      strong: "I can try. When her laptop is online, our program hears that she's out, and removes the folder from her disk. What she has changed but not sent yet goes into her own folder first, because no work may get lost. But she may have copied everything to a stick. What she was able to read, she can keep. So I'd tell Sofia the truth: Kim gets nothing new from now on. If a company needs more, it has to manage the laptops themselves, and lock a whole disk from afar. And what must never leave can be shown in the browser only. Even then, somebody can take a photo." },
    { id: "viral", q: "A shared file goes viral. A million people open it within an hour. Can you take that?",
      weak: "Object storage can take anything.",
      strong: "The storage probably can. But it's far away for most people, and every GB that leaves it costs money. A million times 100 MB is 100 TB. So popular files go through a CDN, which keeps copies on servers close to the people. Blocks are perfect for that. They never change, so a copy can't be out of date. Our own service isn't the problem. A million in an hour is 280 questions a second, so it can look each time whether the link still counts. And I'd limit how much one link may deliver in a day. Somebody always tries to run a video site on a free account." },
    { id: "tiny", q: "Someone moves 200,000 tiny files into the folder. It takes all night. Why?",
      weak: "The network is slow.",
      strong: "No, the network is mostly idle. Every tiny file needs three trips: ask what's missing, send one block, save the version. With 100 milliseconds for each trip, that's 0.3 seconds for a file, and nearly 17 hours one after the other. So I'd ask about 1,000 fingerprints at once, and save 1,000 files at once. That's 400 trips, or 40 seconds. The storage takes only one block at a time, but I can send 100 side by side, so 200,000 take a bit over three minutes. That's four minutes instead of a night, plus the time for the contents. And bigger files that someone's waiting for can overtake." },
    { id: "split", q: "200 billion rows don't fit into one database. How do you split them?",
      weak: "By file number, so that it's even.",
      strong: "By space, because nearly everything stays inside one: list a folder, save a version, give out the next change number. The number comes from the space's row, which stays locked until the change is saved, so nobody sees 1043 before 1042. Split by file number, a folder would be spread over all machines. But spaces differ. A company with a billion files has 500 GB of list, and may need its own machine, so a table says which space is where. Moving a file between two spaces touches two machines: first a copy, then a delete. The old space notes the move first, so a crash in between gets finished." },
    { id: "key", q: "A company says: 'You must not be able to read our files.' What do you offer?",
      weak: "We encrypt everything, so that's already done.",
      strong: "Then we still have the key. There are two honest ways. In the first one, the company holds the key, and our servers have to ask for it each time. They see who asked, and can lock us out at any moment. Search and previews keep working. In the second one, only their laptops have the key. Then we really can't read anything. But there's no preview in a browser, no search inside files and no virus check, and if they lose the key, everything is gone. I'd ask what they're worried about. Most companies need the first one." },
    { id: "retry", q: "Her laptop saves version 8, but the answer gets lost, so it tries again. What happens?",
      weak: "It hears that 8 is the newest, and saves a copy next to it.",
      strong: "Then Sofia would have a conflict with herself. So each save carries an ID that her laptop made up, and the service stores it with the version. When the same ID comes again, the answer is 'that's already version 8', and nothing is saved twice. It works even if Ben has saved version 9 in the meantime. A new file needs such an ID, too, or a retry would create it twice. On the way down, Ben's laptop moves its bookmark only when a change is done. If it crashes before that, it asks for the same change again. So every step can be repeated without harm." },
    { id: "meet", q: "On the plane, Sofia deletes a file. Meanwhile, Ben changes it. Who wins?",
      weak: "The delete, because it came last.",
      strong: "Ben. A delete can be done again, but lost work doesn't come back. So a delete also names the version it's based on. If that's old, the service refuses it, and the file comes back to Sofia's laptop. If she renames the file while he changes it, both go through, because the name and the contents are saved apart. And if both create a budget.xlsx, that's two files with two numbers and one name. No disk can hold that. So the database takes each name only once in a folder, and the second one becomes 'budget (Sofia's copy)'." },
    { id: "trash", q: "Ben needs space, and drags the whole folder Launch into the trash. What do the others see?",
      weak: "It's shared, so it's gone for everyone.",
      strong: "Nothing changes for them. In Ben's own folder there's only a pointer to Launch. So the program asks him what he means: leave Launch, or only take it off this laptop. What it must never do is report 100,000 deleted files. If he goes into Launch and deletes files there, that's different. Those are changes to the space, so they're gone for all 500, and can be brought back for 30 days. And if a laptop reports thousands of deletes at once, the service pauses it and asks. Perhaps somebody has only unplugged a disk." },
    { id: "count", q: "Why a sweeper? You could count how many versions use each block, and delete it at zero.",
      weak: "Counting is too slow.",
      strong: "It works, if each count changes in the same transaction as the version. It even finds unused blocks at once, without a search. But a count that's wrong once stays wrong, and nobody notices. Too high, and we pay for nothing. Too low, and we delete a block that someone needs. A sweeper looks at the real lists each time, so a mistake is gone in the next round. And at zero I'd still need the mark, the wait and the second look, because a laptop may be about to use that block. So I'd use counts to find candidates quickly, and never to delete." },
    { id: "drawer", q: "A laptop was in a drawer for three months. What happens when Sofia switches it on?",
      weak: "It asks what's new since its last number, as always.",
      strong: "We can't answer that anymore. Deleted files are really gone by then, and so are the changes that say so. So for each space we remember the oldest number that we can still answer. If a bookmark is older, the laptop gets the whole list, and compares it with its third list. A file that's in the third list but not on the server was deleted there, so it goes here, too, unless Sofia has changed it. That's the opposite of a database that has gone back to a backup. There the laptop must throw its third list away. Here it's exactly what it needs." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer servers.",
      strong: "A web page and an API, but no program that keeps laptops in sync. That alone takes months. Files go straight to S3 with signed links. Postgres has three tables: files, versions and members. No blocks yet: at 5 MB on average, sending the whole file is fine. But three things I'd do right from the start, because they're hard to add later. A new version is always a new object. Every save names the version it's based on. And folders have numbers, not paths. Then blocks, the nudge and the laptop program can come one after the other, without moving any data." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is object storage?", "A rented service, such as S3, that keeps any number of files under a name each. You can add, read and delete them, but not change one in place."],
      ["What is a fingerprint here?", "A short code worked out from the contents, called a hash. The same contents always give the same code, so it works as a name and as a check."],
      ["What's the difference between a file's contents and its metadata?", "The contents are the bytes of the file. The metadata is everything about it: name, folder, versions and who may see it."]
    ],
    clarify: [
      ["Which question matters most here?", "What happens when two people change one file. It decides that every save has to say which version it started from."]
    ],
    size: [
      ["Why split contents and list?", "They're very different in size and use. The contents are huge and only stored and fetched. The list is far smaller and is read and changed all the time."]
    ],
    decide: [
      ["How is this different from Google Docs?", "Drive syncs whole files and keeps both copies on a clash. Docs merges single keystrokes, so there's never a second copy."]
    ],
    break: [
      ["Which failure should I mention first?", "Two people, or a virus, changing files at once. Say that nothing is overwritten and old versions stay for 30 days."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"I'll split it in two: huge contents that go straight to object storage, and a small list where the real thinking is.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Send only missing blocks. Commit a version after its blocks. Every save names the version it's based on."]
    ]
  }
});
}
