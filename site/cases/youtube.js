// YouTube. The format is described in CLAUDE.md.
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const CUTUP = [
  { m: "up>q:150 pieces of 4 seconds each", c: "The video is cut up, and each piece becomes a job." },
  { m: "q>conv:Piece 1", c: "One machine takes the first piece." },
  { m: "q>conv:Piece 2", c: "Another takes the second, at the same time." },
  { m: "q>conv:Piece 150", c: "And so on, up to the last." },
  { m: "conv>vids:150 finished pieces", c: "All are saved." }
];
const SIMPLEFIRST = [
  { m: "conv>vids:Small, medium and large", c: "Three sizes, in a format every device knows." },
  { m: "kofi!:I can watch it now", c: "It is online quickly." },
  { m: "vids!:Watched in full 110 times", c: "It has become popular enough." },
  { m: "orig>q:Its pieces once more", c: "The original is cut up again." },
  { m: "q>conv:Now in the newer format", c: "This takes much more computing." },
  { m: "conv>vids:A third less data", c: "Every later view saves data." }
];
const PIECEWISE = [
  { m: "vids>kofi:The list of all pieces", c: "His player learns where each piece is." },
  { m: "kofi>vids:Piece 1, large", c: "It asks for one piece at a time." },
  { m: "kofi!:The network gets slow", c: "The player notices." },
  { m: "kofi>vids:Piece 9, small", c: "So it asks for a smaller size." },
  { m: "kofi>vids:Piece 12, large", c: "When the network is better, it goes back up." }
];
const EDGECACHE = [
  { m: "kofi>near:Piece 13, large", c: "The player asks a cache close by." },
  { m: "near>vids:I don't have piece 13", c: "The cache asks the far data center." },
  { m: "vids>near:Here is piece 13", c: "The piece travels the long way once." },
  { m: "near>kofi:Here is piece 13", c: "Kofi gets it." },
  { m: "near!:Keeps a copy", c: "The next viewer gets it from here." }
];
const SCREEN = [
  { m: "q>check:Picture and sound", c: "The pieces are also checked while they are converted." },
  { m: "check!:A film somebody owns? No", c: "It is compared with known films and music." },
  { m: "check!:Something not allowed? No", c: "Another check." },
  { m: "check>vids:It may be shown", c: "Only now do others see it." }
];
const TWOCOUNTS = [
  { m: "kofi>plays:I watched 31 seconds", c: "The player reports the view." },
  { m: "plays>counts:1,000 views at once", c: "Views are added up in bunches." },
  { m: "counts!:Quick number: 40,312", c: "This is shown under the video." },
  { m: "counts!:At night: 38,905", c: "The careful count, without fakes." }
];

CASE({
  id: "youtube",
  name: "YouTube",
  prompt: "Design YouTube: somebody uploads a video, and a minute later the whole world can watch it, without waiting and without stopping.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How soon after the upload does a video have to be online?", key: true,
      a: "Within a minute for normal videos. For a film of two hours, a few minutes are fine.",
      why: "Converting takes about as long as the video itself. So one machine for each video isn't enough." },
    { q: "How much is uploaded, and how much is watched?", key: false,
      a: "500 hours of video every minute. People watch a billion hours a day.",
      why: "You need it for the size. For each hour that's uploaded, about 1,400 are watched, so watching decides about the cost." },
    { q: "Where do people watch?", key: true,
      a: "Everywhere: on a TV with a fast line, and on a phone in a train.",
      why: "So one file isn't enough. The quality has to change while somebody's watching." },
    { q: "Where are the viewers?", key: true,
      a: "All over the world. In the evening, more than 80 million watch at the same time.",
      why: "Then distance and the lines between countries matter more than your servers." },
    { q: "May everything go online?", key: true,
      a: "No. Some uploads are stolen films, and some show things that nobody should see.",
      why: "So you need a step before 'online'. And it has to work for 500 hours a minute." },
    { q: "Do we need comments and playlists?", key: false,
      a: "Not in this conversation.",
      why: "Good to leave them out. They're ordinary web pages, and wouldn't change the hard part." },
    { q: "What depends on the number of views?", key: true,
      a: "Money. Creators are paid by it. And viewers look at it, too.",
      why: "A number for show has to be quick, and may be a bit wrong. A number for money may come later, but it has to be right." },
    { q: "Which devices upload?", key: false,
      a: "Mostly phones, sometimes cameras and studios.",
      why: "They all make different files. But you convert everything anyway, so the design stays the same." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "For each gigabyte that's added, 270 are watched",
    intro: "Move the last control from 3 to 2, as if a new format needed a third less data. Then you see why somebody would build one.",
    inputs: [
      { k: "up", label: "Hours uploaded every minute", min: 10, max: 2000, step: 10, val: 500, f: v => N(v) },
      { k: "work", label: "Machine time for an hour of video", min: 0.5, max: 6, step: 0.5, val: 1, f: v => v === 1 ? "1 hour" : v + " hours" },
      { k: "watch", label: "Hours watched a day", min: 1e7, max: 5e9, step: 1e7, val: 1e9, f: v => ABOUT(v) },
      { k: "rate", label: "Data for watching", min: 1, max: 10, step: 0.5, val: 3, f: v => v + " Mbit a second" }
    ],
    // In the evening, twice as many watch as on average. An hour of video makes about 7 GB of files: 4 for the original, 3 for all versions.
    out: [
      { f: v => ABOUT(v.up * 60 * v.work), t: "machines that convert, on average" },
      { f: v => ABOUT(v.watch / 24 * 2 * v.rate / 1e6), t: "terabits a second in the evening" },
      { f: v => { const p = v.up * 1440 * 7 / 1e6; return p < 1 ? p.toFixed(1) : ABOUT(p); }, t: "petabytes of new files every day" }
    ],
    say: v => `${N(v.up)} hours a minute means that ${ABOUT(v.up * 60)} minutes of video arrive every minute. If a machine needs ${v.work === 1 ? "an hour" : v.work + " hours"} for an hour of video, ${ABOUT(v.up * 60 * v.work)} machines are busy on average. In the evening, I'd expect twice as much of everything. So I'd plan for ${ABOUT(v.up * 120 * v.work)} machines. And about ${ABOUT(v.watch / 24 * 2)} people watch at the same time, with ${v.rate} megabits a second each. That's ${ABOUT(v.watch / 24 * 2 * v.rate / 1e6)} terabits a second${v.watch / 24 * 2 * v.rate > 5e7 ? ", and no single data center can send that" : ""}. So I'd bring the videos close to the viewers, and save data wherever I can.`,
    more: v => { const day = v.watch * v.rate * 3600 / 8 / 1e9, fresh = v.up * 1440 * 7 / 1e6; return [
      `In a day, ${N(Math.max(1, Math.round(day)))} petabytes are watched, and ${fresh < 1 ? fresh.toFixed(1) : ABOUT(fresh)} are added: for each new hour, 4 GB for the original and 3 for its three sizes.${day > fresh * 10 ? " So nearly all the data is for watching." : ""}`,
      `At an example price of half a cent for a gigabyte, watching costs $${ABOUT(day * 1e6 * 0.005)} a day. The machines that convert cost $${ABOUT(v.up * 60 * v.work * 24 * 0.05)}, at 5 cents an hour.`
    ]; }
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "zoe", k: "caller", c: 0, r: 0, t: ["Zoe"], s: "uploads", from: 0 },
    { id: "up", k: "service", c: 1.3, r: 0, t: ["Upload"], from: 0 },
    { id: "q", k: "queue", c: 2.6, r: 0, t: ["Pieces", "to do"], from: 1 },
    { id: "conv", k: "worker", c: 3.9, r: 0, t: ["Converters"], from: 0 },
    { id: "orig", k: "store", c: 1.3, r: 1.05, t: ["Originals"], from: 0 },
    { id: "check", k: "service", c: 2.6, r: 1.05, t: ["Checks"], from: 5 },
    { id: "vids", k: "store", c: 3.9, r: 1.05, t: ["Finished", "pieces"], from: 0 },
    { id: "kofi", k: "caller", c: 0, r: 2.15, t: ["Kofi's", "player"], s: "watches", from: 0 },
    { id: "near", k: "store", c: 2, r: 2.15, t: ["Cache", "nearby"], from: 4 },
    { id: "plays", k: "queue", c: 1.3, r: 3.25, t: ["Views,", "one by one"], from: 6 },
    { id: "counts", k: "store", c: 2.6, r: 3.25, t: ["Counts"], from: 6 }
  ],
  edges: [
    ["zoe", "up"], ["up", "orig"], ["up", "conv", { to: 0 }], ["up", "q"], ["q", "conv"], ["conv", "vids"],
    ["vids", "kofi", { r: "vh", to: 3 }], ["vids", "near", { r: "vh" }], ["near", "kofi"],
    ["orig", "q", { from: 2 }], ["q", "check"], ["check", "vids"], ["kofi", "plays", { r: "vh" }], ["plays", "counts"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    zoe: { job: "Shows how to fix a bicycle chain. Ten minutes of video, 700 MB, straight from her phone." },
    up: { job: "Takes the video in parts, so that a broken connection doesn't cost everything. Each piece is saved as soon as it's there, and then goes into the queue.",
      gone: "Nobody can upload. Watching goes on.", hurts: ["zoe"] },
    orig: { job: "Every video exactly as it came. The one thing that can't be made again, so the storage keeps it in more than one place.",
      gone: "Nothing new can be converted. Everything that's finished can still be watched.", hurts: ["conv"] },
    q: { job: "The pieces that somebody still has to convert and to check. If a machine dies, its piece comes back. Every minute, a small program looks for pieces that were saved but never got here, and puts them in.",
      gone: "New videos have to wait. The queue is filled again from the originals.", hurts: ["conv", "check"] },
    conv: { job: "30,000 machines on average, and twice as many in the evening. They turn pieces of video into sizes and formats that every device can play.",
      gone: "New videos come online later. Watching goes on.", hurts: ["zoe"] },
    check: { job: "Compares picture and sound with films and music that somebody owns, and looks for things that aren't allowed.",
      gone: "New videos stay invisible until it's back. Otherwise, everything would get through.", hurts: ["zoe"] },
    vids: { job: "Every video in pieces of four seconds, in several sizes. And a list for each video, with the addresses of its pieces in the nearest cache. No cache keeps that list, and nobody gets it before the video may be shown.",
      gone: "The caches still have 95 of 100 pieces. But the addresses only come from here, and run out after five minutes. So the lists have to be kept in a second place, too.", hurts: ["near", "kofi"] },
    near: { job: "A thousand caches in the networks of the internet providers. Each keeps what's watched in its region. Behind them are a few larger ones, which the picture leaves out.",
      gone: "Players in this region ask the next cache. It's farther away, so the picture may get worse.", hurts: ["kofi"] },
    kofi: { job: "Watches on the train. His player asks for one piece after the other, and chooses the size for each." },
    plays: { job: "One line for each view: a number of its own, which video, who, and how long. The same one twice counts once. Kept for 30 days.",
      gone: "Players keep their messages for a while. The numbers stand still, and the videos go on.", hurts: ["counts"] },
    counts: { job: "Two numbers for each video: a quick one for show, and a careful one for money. If the careful count runs twice, it replaces its number, and doesn't add to it.",
      gone: "The page shows the last number it had.", hurts: ["zoe"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One machine, one video", step: 0, on: ["zoe", "up", "orig", "conv", "vids", "kofi"],
      say: "Zoe shows how to fix a bicycle chain. Her phone makes a file of 700 MB that many devices can't play. One machine <b>converts</b> it, rewrites it in a form they can play, and that takes about as long as the video. If it dies after nine minutes, it starts again.",
      go: [{ m: "zoe>up:A video of 10 minutes", c: "Zoe uploads from her phone." },
        { m: "up>orig:The original, 700 MB", c: "It is saved exactly as it came." },
        { m: "up>conv:The whole video", c: "One machine has to convert it." },
        { m: "conv!:10 minutes later", c: "That takes about as long as the video." },
        { m: "conv>vids:One finished file", c: "The result is saved." },
        { m: "vids>kofi:One file", c: "Only now can Kofi watch." }],
      why: "One machine for a whole video is slow and fragile.",
      tell: "Converting a whole file on one machine is too slow.",
      m: ["Ready after", "10 minutes"] },
    { t: "150 pieces at once", step: 1, on: ["q"],
      say: "Now the video is cut into 150 <b>pieces</b> of four seconds. Each goes into a <b>queue</b>, a waiting line of jobs, and from there to its own machine. All of them work at the same time. If one dies, one piece is done again. After 20 seconds, everything is ready.",
      go: CUTUP,
      why: "Many machines share the work, and a failure costs one piece.",
      tell: "I split the video into pieces and convert them at the same time.",
      m: ["Ready after", "20 seconds"] },
    { t: "First what works everywhere", step: 2, on: [],
      say: "First, each piece is made in three sizes, in an old format that every device knows. A newer format needs a third less data, but five times as much computing. So a video only gets it when enough people watch.",
      go: SIMPLEFIRST,
      why: "The expensive work is spent where it pays off.",
      tell: "Cheap formats first, the efficient one for popular videos.",
      m: ["Worth it after", "110 full views"] },
    { t: "The player chooses", step: 3, on: [],
      say: "Kofi watches on the train. His <b>player</b>, the part of the app that shows video, gets a list of the pieces, and asks for one after the other. Before the tunnel, the network gets slow, so it takes the small size. The picture is less sharp for a while, but it never stops.",
      go: PIECEWISE,
      why: "Each piece can come in a different size.",
      tell: "The player picks the quality piece by piece, called adaptive bitrate.",
      m: ["Times the video stopped", "0"] },
    { t: "From around the corner", on: ["near"],
      say: "The data center is 3,000 kilometers away. So there are <b>caches</b>, servers that keep copies, close to the viewers, in the networks of their internet providers. The first one who asks has to wait a little. For the next 5,000 in this city, the piece is already there.",
      go: EDGECACHE,
      why: "Popular pieces travel the long way only once.",
      tell: "A CDN, a network of caches, serves the pieces from close to the viewer.",
      m: ["Pieces from nearby", "95 of 100"] },
    { t: "A look before it goes online", on: ["check"],
      say: "While the pieces are being converted, they're also compared with films and music that somebody owns, and checked for things that aren't allowed. Zoe's video is fine. It costs her no time, because both happen side by side.",
      go: SCREEN,
      why: "Nothing is public before it has been checked.",
      tell: "Checks run alongside converting, and nothing is public until they pass.",
      m: ["Extra time for Zoe", "0 seconds"] },
    { t: "Count without slowing down", on: ["plays", "counts"],
      say: "After half a minute, or at the end of a shorter clip, Kofi's player sends a message: somebody has watched this. The messages are collected and added up every few seconds. The number under the video is a little late, and nobody minds.",
      go: [{ m: "kofi>plays:I watched 31 seconds", c: "The player sends a message about the view." },
        { m: "plays>counts:1,000 views at once", c: "Messages are collected and added up." },
        { m: "counts!:40,312 views", c: "The number under the video moves on." }],
      why: "Counting never slows the video down.",
      tell: "View events go to a queue and are aggregated.",
      m: ["Behind by", "10 seconds"] },
    { t: "The right number comes at night", on: [],
      say: "At night, the same messages are counted again, slowly and carefully. Programs that only pretend to watch are taken out. This number decides how much Zoe earns. So there are two: a quick one for show, and a right one for money.",
      go: [{ m: "plays!:Every view message is still there", c: "They were all kept." },
        { m: "plays>counts:All of them, without the fakes", c: "Programs that pretend to watch are removed." },
        { m: "counts!:38,905 views", c: "This number is the one that pays." }],
      why: "Speed and accuracy are handled separately.",
      tell: "A batch job recounts from the raw events.",
      m: ["Taken out", "1,407 views"] },
    { t: "Three years later", on: [],
      say: "Three years later, nobody has watched it for 90 days. So the large sizes are deleted. The <b>original</b>, the file as Zoe sent it, stays on cheap storage, and one small version on fast storage. Whoever comes now can watch that at once. When ten people come in a day, the others are made again from the original.",
      go: [{ m: "vids!:No views for 90 days", c: "Nobody is watching it any more." },
        { m: "vids!:Only the small size stays", c: "The large sizes are deleted to save space." },
        { m: "kofi>near:Piece 1, please", c: "Much later, somebody presses play." },
        { m: "near>vids:Piece 1, please", c: "The cache has to fetch it." },
        { m: "vids>near:The small one, at once", c: "It can be watched straight away." },
        { m: "vids!:Ten views in a day", c: "It is wanted again." },
        { m: "orig>q:Make the large sizes again", c: "The original is still there." },
        { m: "q>conv:Piece 1", c: "The machines rebuild them." }],
      why: "Storage shrinks without losing anything for good.",
      tell: "I drop the large sizes of old videos and make them again when needed.",
      m: ["Fast storage for it", "50 MB, not 800 MB"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "pieces", short: "Cut it into pieces",
      ask: "Zoe's phone makes a file that many devices can't play. It has to be converted, and that takes about as long as the video. How do you get it online within a minute?",
      opts: [
        { t: "One machine converts the whole video", red: ["conv"],
          go: [{ m: "up>conv:The whole video", c: "One machine gets all of it." },
            { m: "conv!:At minute 9 of 10", c: "Nearly done." },
            { m: "conv!x:The machine dies", c: "Everything done so far is lost." },
            { m: "conv!:Starts again", c: "From the beginning." }],
          fx: "Simple, and for clips of 30 seconds I'd do it. But a film of two hours takes two hours. And the longer it runs, the more likely it is that something goes wrong. After a crash, it starts again at the first second." },
        { t: "One very large machine for each video", red: ["conv"],
          go: [{ m: "up>conv:The whole video", c: "A very large machine gets it." },
            { m: "conv!:16 cores, 1 minute", c: "A short video is quick." },
            { m: "up>conv:A film of 2 hours", c: "A long one arrives." },
            { m: "conv!x:Still 12 minutes", c: "Bigger machines don't keep up." }],
          fx: "The usual programs can use many cores at once, so without any cutting it's already ten times as fast. But it doesn't go on like that: at some point, more cores don't help with one video. Films still take long, and a crash still costs everything." },
        { t: "Cut it into pieces of four seconds, and convert them all at the same time", best: true,
          go: CUTUP,
          fx: "Most pictures in a video only say what has changed. Each piece starts with a whole one, so it can be converted and played without the others. One takes about four seconds, and with fetching, waiting and saving, all 150 are done after 20. A crash costs one piece. And they can start while Zoe is still uploading." }
      ],
      beats: [
        "Converting takes about as long as the video, and people want to be online in a minute.",
        "So I'd cut the video into pieces of four seconds, and put them into a queue. Any machine takes the next one. A piece that fails is simply done again. It's always saved under the same name, so doing it twice changes nothing.",
        "The files get a little larger, because each piece has to start with a whole picture. And if the pieces were converted with different settings, you'd see the cuts. So the settings are fixed first, for the whole video.",
        "For clips of a few seconds, I'd take one machine."
      ],
      real: { t: "YouTube says that more than 500 hours of video are uploaded every minute. It has built a chip of its own for converting. For this work, it's up to 20 to 33 times as efficient as the ordinary servers before.", u: "https://blog.youtube/inside-youtube/new-era-video-infrastructure/" } },

    { id: "versions", short: "Which versions to make", touch: ["conv", "vids"],
      ask: "A newer format needs a third less data for the same picture, but five times as much computing. Which videos get it?",
      opts: [
        { t: "All of them, in all sizes, right away", red: ["conv"],
          go: [{ m: "q>conv:Both formats, all sizes", c: "Everything for every video." },
            { m: "conv!x:180,000 machines busy", c: "The cost is enormous." },
            { m: "vids!:Watched by 12 people", c: "Most of that work is never used." }],
          fx: "Then everybody gets the best version from the first second. It would even pay, because data is so expensive. But 180,000 machines are busy, and not 30,000, mostly for videos that a handful of people will see. The few popular ones alone bring nearly all of the saving." },
        { t: "Each version only when somebody asks for it", red: ["conv", "kofi"],
          go: [{ m: "kofi>vids:Piece 1, large", c: "Kofi presses play." },
            { m: "vids!:I don't have it yet", c: "Nothing was prepared." },
            { m: "q>conv:Piece 1, quickly!", c: "It has to be made now." },
            { m: "kofi!x:Waits", c: "The video doesn't start." }],
          fx: "Then nothing's made for nothing. For old videos that are rarely opened, I'd do it. But a piece takes about as long to make as to watch. So the first viewers of each new video wait, and wait again after each change of size. And for a video like Zoe's, that saves less than a cent." },
        { t: "Three simple versions for all, and the expensive ones when enough people watch", best: true,
          go: SIMPLEFIRST,
          fx: "Every device plays the old format, and it's made quickly. The new one costs about 4 cents for Zoe's video. It saves 75 MB each time somebody watches all of it, and that's worth about 0.04 cents. So it pays after about 110 full views. Famous channels get it right away." }
      ],
      beats: [
        "Computing is paid once, and data is paid for each view. So it depends on how often a video is watched.",
        "Every video gets three sizes in the old format at once. The new format comes after about 110 full views, because then the saved data has paid for the computing.",
        "The first hundred viewers use more data than they'd have to. And there's a second round of converting, which has to wait when there's a lot to do.",
        "If computing got twenty times cheaper, for example with chips of our own, the new format would pay after six views. Then I'd convert nearly everything right away."
      ],
      real: { t: "YouTube says that the format VP9 has better quality than the older H.264, but takes five times as much computing.", u: "https://blog.youtube/inside-youtube/new-era-video-infrastructure/" } },

    { id: "adapt", short: "Who picks the quality", touch: ["kofi", "vids"],
      ask: "Kofi watches on a train. His network is good, then bad, and gone for a few seconds in a tunnel. What does he get?",
      opts: [
        { t: "One file in good quality, from start to end", red: ["kofi"],
          go: [{ m: "vids>kofi:The large version", c: "One file from start to end." },
            { m: "kofi!:The network gets slow", c: "The file is too big for it." },
            { m: "kofi!x:Stops and loads", c: "He stares at a spinner." }],
          fx: "At home with a fast line, that's perfect, and no player is simpler. But the file needs 5 megabits a second, and on the train there's sometimes only one. So the picture stops every few seconds. Kofi could change to a smaller file, but he'd have to do it himself, again and again." },
        { t: "Our servers measure his line, and send what fits", red: ["vids"],
          go: [{ m: "vids!:Measures Kofi's line", c: "The server guesses." },
            { m: "vids>kofi:Medium", c: "It sends what seemed right." },
            { m: "kofi!:A tunnel", c: "The network drops." },
            { m: "vids!:Notices it later", c: "The server is behind." },
            { m: "kofi!x:Stops", c: "The video halts." }],
          fx: "That can work, and video calls do something like it. But our side would have to remember 80 million viewers at the same time. And it only notices the tunnel when nothing comes back. The player knows more: it sees how many seconds it still has." },
        { t: "The player asks for one piece after the other, each in the size that fits", best: true,
          go: PIECEWISE,
          fx: "The player keeps about 30 seconds in store. If that shrinks, the next piece is a smaller one. If it grows, a larger one. The pieces are ordinary files, so any web server or cache can deliver them, without knowing who Kofi is." }
      ],
      beats: [
        "Only the player knows how fast its line is, and how many seconds it has in store.",
        "So it gets a list of all pieces in all sizes, and decides anew every four seconds. The servers only deliver files, and don't have to remember anybody.",
        "The quality changes now and then, and a badly made player jumps back and forth. And our side can't tell all players to save data. It can only take the large sizes off the list.",
        "In a video call, nobody has 30 seconds in store. There, the sender has to react."
      ] },

    { id: "near", short: "Close to the viewers",
      ask: "In the evening, more than 80 million people watch at the same time. Even if all of them got the new format, that's about 170 terabits a second. Where does it come from?",
      opts: [
        { t: "From our data centers, over very thick lines", red: ["vids", "kofi"],
          go: [{ m: "kofi>vids:Piece 13", c: "Every viewer asks the data center." },
            { m: "vids!x:170 terabits a second", c: "Far more than its lines carry." },
            { m: "kofi!x:Waits", c: "The video stalls." }],
          fx: "Every video is in one place, and nothing is ever out of date. But all the data goes through a few lines across the world, and those are the most expensive ones. Kofi is 3,000 kilometers away, so each piece takes longer. And each fault on the way hits millions." },
        { t: "Copies of everything, everywhere", red: ["vids"],
          go: [{ m: "vids!:2 petabytes a day", c: "Everything new." },
            { m: "vids!x:Times 1,000 places", c: "Copying it everywhere is far too much." }],
          fx: "Then everything is always nearby. A film service with a few thousand titles comes closer to that. But here, 2 petabytes of finished pieces are added every day. A thousand places would each have to keep all of it, and most videos would never be watched there." },
        { t: "Caches near the viewers, which keep what's watched there", best: true,
          go: EDGECACHE,
          fx: "The first viewer in a city fetches the piece from far away, and the cache keeps it. What nobody asks for is thrown out after a while. Since most people watch the same few videos, 95 of 100 pieces come from around the corner. Only 5 go through the long lines." }
      ],
      beats: [
        "The data is huge, and most people watch the same few videos.",
        "So I'd build a CDN: caches in the networks of the internet providers. They keep what's watched there. What's missing comes from a larger cache in the region, and only then from us.",
        "Rare videos start more slowly. And copies are hard to call back. So the addresses of the pieces come from us, and are only valid for five minutes. In the evening, that's 280,000 new lists a second.",
        "If I had a few thousand films and knew what people will watch tonight, I'd copy them there the night before."
      ],
      real: { t: "Netflix does just that. It can predict what its members will watch, so most updates are copied to its servers in advance, at quiet hours.", u: "https://netflixtechblog.com/netflix-and-fill-c43a32b490c0" } },

    { id: "publish", short: "When it goes online",
      ask: "Among 500 hours a minute, there are stolen films, and things that nobody should see. When may others watch a new video?",
      opts: [
        { t: "At once. We take it down if somebody complains", red: ["vids", "kofi"],
          go: [{ m: "conv>vids:Everything is ready", c: "It goes online at once." },
            { m: "vids!:It's a stolen film", c: "Nobody has looked." },
            { m: "vids!:2 million views", c: "People watch it." },
            { m: "kofi!x:Only now, a complaint", c: "Far too late." }],
          fx: "Nobody has to wait, and most uploads are harmless. But the few that aren't can spread fast. A stolen film has two million views before its owner finds it. And some things shouldn't be seen even by the first hundred people." },
        { t: "After a person has watched it", red: ["zoe", "vids"],
          go: [{ m: "vids!:Waits for a person", c: "Every video is queued for review." },
            { m: "vids!x:30,000 hours arrive every hour", c: "Nobody can watch that much." },
            { m: "zoe!x:Waits for days", c: "Her video isn't online." }],
          fx: "People understand jokes, and what belongs together. For a small site, I'd do it. But 30,000 hours of video arrive every hour. Just to watch them, 30,000 people would have to work at any time of the day. With shifts, that's about 130,000." },
        { t: "After an automatic check, which runs while the video is being converted", best: true,
          go: SCREEN,
          fx: "Each piece gets a kind of fingerprint, which is compared with films and music that somebody owns. A model looks for things that aren't allowed. Clear cases are stopped, clear good ones go online, and the few doubtful ones wait for a person. Players only get the list of a video when all its pieces are there and the check has said yes. So 'online' isn't a step that could get lost." }
      ],
      beats: [
        "Once it's online, a mistake spreads within minutes. Before that, it only costs one person some time.",
        "So every video is checked while it's being converted, and becomes visible when both are done. Only doubtful cases wait for a person, often for hours. If that's 1 of 100, about 1,300 people are enough.",
        "The check makes mistakes. Some good videos are stopped, so people need a way to complain, and a person who answers. And some bad ones get through, so we look again when a video becomes popular.",
        "If only film studios could upload, I'd put everything online at once, and check afterwards."
      ] },

    { id: "count", short: "Two million views",
      ask: "A new video gets two million views in an hour. How do you count them?",
      opts: [
        { t: "Add one in the database for each view", red: ["vids"],
          go: [{ m: "kofi>near:Piece 1", c: "A view starts." },
            { m: "near>vids:One more view", c: "Each view is added at once." },
            { m: "vids!x:One row, 555 changes a second", c: "One row can't take that." }],
          fx: "Always up to date, and for nearly all videos it's fine. But this one gets 555 views a second, and all of them change the same number, one after the other. You could split it over a hundred rows. But it's still just a number. Somebody who presses 'reload' a hundred times makes a hundred views, and nobody can take them out later." },
        { t: "Each cache counts for itself, and reports once a minute", red: ["near"],
          go: [{ m: "near!:512 views in memory", c: "Each cache keeps a count." },
            { m: "near!x:The cache crashes", c: "The memory is gone." },
            { m: "near!:Who were they?", c: "The views can't be recovered." }],
          fx: "That takes away the crowd, and for a number that's only for show, it's good. But a crash loses a minute of views. And all you have later is a number. If a program has watched the video 100,000 times, you can't take that out anymore." },
        { t: "Write down every view, and add them up twice: quickly for show, carefully for money", best: true,
          go: TWOCOUNTS,
          fx: "Each view is a line in a long log: which video, who, how long. A program adds up thousands of them at once, every few seconds. That's the number under the video. At night, the same log is counted again, without fakes, and without messages that came twice." }
      ],
      beats: [
        "Viewers want a quick number, and creators want a right one, because they're paid by it. One number can't be both.",
        "So every view goes into a log, and two programs read it. One adds up every ten seconds, for show. The other takes its time, takes out fakes and doubles, and decides about the money.",
        "The two numbers differ, and people ask why. And the log is large, so I keep the lines for 30 days, and after that only the sums.",
        "If nothing depended on the number, as with likes on a photo, I'd only keep the quick one."
      ] },

    { id: "cold", short: "What to keep", touch: ["orig", "vids"],
      ask: "Every day, 5 petabytes are added. Most old videos are hardly ever watched. What do you throw away?",
      opts: [
        { t: "Nothing. Storage is cheap", red: ["vids"],
          go: [{ m: "vids!:5 petabytes every day", c: "Everything is kept." },
            { m: "vids!x:5,500 after 3 years", c: "Petabytes, mostly never watched." }],
          fx: "Then you never delete the wrong thing, and in the first year I'd do it. But after three years, that's 5,500 petabytes, and most of it hasn't been opened for months. Cheaper disks help. But of every 7 GB, 3 can be made again from the other 4. Why pay for them forever?" },
        { t: "The originals, because no viewer ever sees them", red: ["orig"],
          go: [{ m: "orig!:The largest files", c: "No viewer sees them." },
            { m: "orig!x:Deleted", c: "To save space." },
            { m: "conv!:A new format comes", c: "Everything has to be converted again." },
            { m: "conv!x:Made from a copy", c: "Quality gets worse." }],
          fx: "They're the largest files, and nobody ever watches one. But they're the only thing that can't be made again. When a new format comes, you'd have to convert from a version that has already lost some of the picture, and it gets worse each time." },
        { t: "The large sizes of videos that nobody watches. They can be made again", best: true,
          go: [{ m: "vids!:No views for 90 days", c: "Nobody watches it." },
            { m: "vids!:Only the small size stays", c: "The rest is deleted." },
            { m: "orig!:Stays, on cheap storage", c: "So the large sizes can be made again." }],
          fx: "The original moves to cheap storage that needs a few minutes to answer. One small size stays ready, so whoever opens the video can watch at once. The larger ones are made again from the original when ten people come in a day. For a single visitor, that would cost seven times as much as the view." }
      ],
      beats: [
        "Some things can be made again, and others can't. That decides, and not the size.",
        "So the original stays forever, on cheap storage. The sizes made from it only stay as long as somebody watches. After 90 days without a view, the small one is enough.",
        "The first viewers after a long time get a less sharp picture. And if an old video suddenly becomes famous, there's a lot to convert at once.",
        "If storage got ten times cheaper, I'd keep everything, and save myself the trouble."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "star", t: "A star uploads, and everybody presses play in the same second", red: ["near", "vids"],
      go: [{ m: "kofi>near:Piece 1", c: "Everyone presses play." },
        { m: "near!:4,000 people want piece 1", c: "The cache doesn't have it yet." },
        { m: "near>vids:Piece 1, 4,000 times", c: "It passes every request on." },
        { m: "vids!x:And from 1,000 cities at once", c: "The data center is flooded." }],
      ask: "A singer with 90 million fans publishes a video. In the first second, 4,000 people in one city ask the same cache for piece 1, and it isn't there yet. What does the cache do?",
      a: ["If it passes on every request, 4,000 of them go to the data center, and that from a thousand cities at the same time. That's just what the cache was meant to prevent.",
          "So only the first request fetches the piece, and the other 3,999 wait for its answer. That's a fraction of a second for them, and one single request for us. If no answer comes within a second, the next one goes. The larger caches in the regions do the same.",
          "And we know that it's coming. A channel with 90 million fans doesn't surprise anybody. So the first 30 seconds are copied to all caches before the video becomes visible, because that's what each player loads at the start. After that, it only asks for one piece every four seconds, and the rest comes by itself."],
      line: "When everybody wants the same thing, one goes to get it." },
    { id: "bad", t: "One piece crashes every machine that touches it", red: ["q", "conv"],
      go: [{ m: "q>conv:Piece 88", c: "A machine takes it." },
        { m: "conv!x:It crashes", c: "The piece is broken." },
        { m: "q>conv:Piece 88, once more", c: "The queue gives it to another." },
        { m: "conv!x:That one crashes too", c: "The same again." },
        { m: "q!x:And again, and again", c: "Machines keep dying." }],
      ask: "Zoe's phone has written a broken picture at 5:50. Every machine that gets piece 88 crashes. The queue gives it to the next one. What happens to your converters, and to Zoe?",
      a: ["Without a limit, piece 88 wanders from machine to machine, and each one is gone for a minute. And it never leaves the queue. So such pieces pile up, until the machines do nothing but crash and start again.",
          "So after three tries, the piece is put aside, with the error. The other 149 go on as normal. And each conversion runs in a closed box with limits for time and memory. A strange file from outside can do damage, and sometimes that's what it was made for.",
          "For Zoe, I'd first try it more gently, with another program that skips broken pictures. A small jump in the video is better than none. If that fails, too, she hears where the problem is: at 5:50. 'Failed' alone doesn't help anybody."],
      line: "Try three times, then put it aside. One bad piece mustn't stop the rest." },
    { id: "gone", t: "A video has to disappear, and it's in a thousand caches", red: ["near"],
      go: [{ m: "vids!:Blocked at 14:02", c: "The data center obeys." },
        { m: "kofi>near:Piece 40", c: "Kofi is still watching." },
        { m: "near>kofi:Here you are", c: "The cache has a copy." },
        { m: "near!x:It hasn't heard of the block", c: "The video plays on." }],
      ask: "At 14:02, a court forbids a video. At 14:04, it's still playing in Kofi's city, because the pieces are in the cache there. How fast can you really be?",
      a: ["Telling a thousand caches to delete something works, but never for sure. One of them is just restarting, another can't be reached. So I can't rely on it.",
          "But no player gets anywhere without the addresses of the pieces, and those come from us. Each has an end time in it, at most five minutes away, and a signature, so that nobody can change it. The cache checks that, and needs no news for it. So at 14:07, it's over everywhere. To find the piece, the cache leaves out time and signature. Otherwise, each new address would be a new piece, and nothing would ever be nearby.",
          "The message to delete still goes out, so in most places it's over after seconds. And the check gets the video's fingerprint. Otherwise it's back ten minutes later, under another name."],
      line: "You can't call back a copy. But you can let its ticket run out." },
    { id: "full", t: "A whole country watches at once, and the lines are full", red: ["near", "kofi"],
      go: [{ m: "near!:Sends all it can", c: "The lines are full." },
        { m: "kofi>near:Piece 7, large again", c: "Players jump back to large." },
        { m: "near!x:Every second one waits", c: "There isn't room for all." },
        { m: "vids>near:A list without 'large'", c: "The list the players get no longer offers it." },
        { m: "kofi>near:Piece 9, medium", c: "The players take what fits." }],
      ask: "Sunday evening, and it's snowing. In one country, twice as many people watch as usual, and the lines of the internet providers are full. The players take smaller pieces. But as soon as there's room, thousands go back to the large ones at once, and every second one stops and loads. What can you do in the next five minutes?",
      a: ["I can't get new lines in five minutes, so each viewer has to use less. A player only sees its own line, so they can't agree on that. But we can: the large size is taken off the lists for this country. The players notice it with their next list, five minutes later at the latest, and nobody has to install anything.",
          "The caches also stop everything that isn't urgent, such as copying in advance. That waits until the night.",
          "And I'd write down the order before such a day comes. The quality goes first, then the little previews, and then the next video that starts by itself. The video that somebody has chosen comes last."],
      line: "A bit worse for everyone is better than nothing for half of them." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "resume", q: "Zoe's connection breaks at 80 percent of the upload. Does she start again?",
      weak: "Yes, but her connection is usually good.",
      strong: "No. Her phone cuts the file into parts of 8 MB, each with a number. After a break, it asks which ones have arrived, and sends the rest. Each part has a checksum, so a broken one is noticed, and we only say 'arrived' once it's saved. And I don't wait for the end. Phones usually write the file's table of contents last, and without it, nobody can cut the video into pieces. So the phone sends that part first. Then the converters can start, and when the last part arrives, most of the video is already done. If she never comes back, the parts are deleted after a week." },
    { id: "four", q: "Why four seconds? Why not one, or thirty?",
      weak: "Four seconds is what everybody uses.",
      strong: "Short pieces react faster. If the network gets worse, the player can change the size after a second, and not after thirty. The video also starts sooner, because the first piece is small. But each piece has to start with a whole picture, and that needs a lot of data. With one-second pieces, that's four times as many whole pictures, and the video gets much larger. There are also four times as many requests. With thirty seconds, the files are small, but in a tunnel the player sits on the wrong size for half a minute. Four is a compromise. For live streams, I'd go down to one or two." },
    { id: "live", q: "And live streams? What changes?",
      weak: "Nothing. A live stream is a video that isn't finished yet.",
      strong: "The parts are the same, but there's no time. The camera sends a piece every one or two seconds. It's converted at once, and the list grows by one line. So viewers are about ten seconds behind. Everybody wants the same piece in the same moment, and it's only a second old. So the caches have to let one request through and make the others wait. The expensive format is out, because it takes too long. The check runs along, and can only stop something that has already been seen. And if a converter fails, a second one has to be running already, because nobody can wait for a restart." },
    { id: "money", q: "Where does most of the money go?",
      weak: "Into storage, because every video is kept forever.",
      strong: "With example prices: people watch a billion hours a day, at 3 megabits a second. That's 1,350 petabytes, and at half a cent for a gigabyte, nearly $7 million a day. Converting takes 30,000 machines at 5 cents an hour, so $36,000. With the new format for every video, that's $216,000. Storage grows by 5 petabytes a day. Without cleaning up, that's 5,500 after three years, and at a cent for a gigabyte a month, about $1.8 million a day. So watching is by far the most expensive part. One percent less data saves about $68,000 a day. That's why a better format pays, although it needs so much computing." },
    { id: "happy", q: "How do you know whether people can watch without trouble?",
      weak: "We look at whether the servers are running.",
      strong: "The servers can all be fine while Kofi looks at a spinning wheel. So the player measures, and not the server: how long until the first picture, how often and how long the video stops, and which size it could play. I'd look at the share of time spent waiting, separately for each country and internet provider. The average hides a provider where everything's bad. When we change something in the player, only 1 of 100 people gets it at first, and we compare them with the others. The best sign that something's wrong is simple: people stop watching earlier than usual." },
    { id: "subs", q: "Now every video should have subtitles in 20 languages, made by a model. What do you do?",
      weak: "We send each video to the model 20 times when it's uploaded.",
      strong: "Speech to text is one more job in the queue, side by side with converting. It gets half a minute of sound at a time, with a little overlap, so that no word is cut in half. So the text in the original language is there for every video, and the search can use it, too. I'd only translate when somebody asks for that language, and then keep it. For popular channels, the usual languages are made in advance. Subtitles are marked as automatic, and Zoe can correct them. If she does, the translations are made again. Models often get names wrong, so those are compared with the title." },
    { id: "find", q: "How soon can people find Zoe's video in the search?",
      weak: "As soon as it's in the database.",
      strong: "The search has an index of its own, so there's a small delay. When the video becomes visible, a message goes out, and a few seconds later it can be found by its title and description. What takes longer is a good place in the list. A new video has no views yet, so it would always be at the bottom. I'd show it to a few people who like such videos, and see whether they stay. If a video is blocked, it has to disappear from the search at once. So the page asks again before it shows a result, because the index may be a few seconds behind." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer converters.",
      strong: "Uploads go straight to cloud storage. A Celery job runs ffmpeg, and makes three sizes in the old format, in pieces of four seconds with a list for the player. One job for each video is enough at first. A CDN that we rent delivers the pieces. Postgres knows the videos and their states: uploaded, converting, visible. I'd use a finished player. Views go into a table, one row each, and every minute a query adds them up. A person looks at new videos before they're visible. Then I'd build the pieces side by side, because long videos will be the first complaint." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What does converting mean?", "Rewriting a video in a format and size that a device can play."],
      ["What is a piece?", "Four seconds of video. Cutting it up lets many machines work at once."],
      ["What is a cache here?", "A server close to viewers that keeps copies of popular pieces."]
    ],
    clarify: [
      ["Which question matters most here?", "How fast a new video must be online. It decides that the work is split into pieces."]
    ],
    size: [
      ["What is the biggest cost?", "Sending video to viewers, and storing it. Not the number of requests."]
    ],
    decide: [
      ["Why not make every version right away?", "Most videos are watched by few people, so the work would be wasted."]
    ],
    break: [
      ["Which failure should I mention first?", "A cache missing a suddenly popular piece. It can flood the data center."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"Uploading is a processing pipeline, and watching is mostly a matter of caches.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Cut videos into pieces. Let the player choose the size. Serve from caches near viewers."]
    ]
  }
});
