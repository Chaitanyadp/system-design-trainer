// YouTube. The format is described in CLAUDE.md.
CASE({
  id: "youtube",
  name: "YouTube",
  prompt: "Design YouTube: somebody uploads a video, and a minute later the whole world can watch it, without waiting and without stopping.",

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
      a: "All over the world. In the evening, 80 million watch at the same time.",
      why: "Then distance and the lines between countries matter more than your servers." },
    { q: "May everything go online?", key: true,
      a: "No. Some uploads are stolen films, and some show things that nobody should see.",
      why: "So you need a step before 'online'. And it has to work for 500 hours a minute." },
    { q: "Do we need comments and playlists?", key: false,
      a: "Not in this conversation.",
      why: "Good to leave them out. They're ordinary web pages, and wouldn't change the hard part." },
    { q: "What depends on the number of views?", key: true,
      a: "Money. Creators are paid by it. And viewers look at it, too.",
      why: "A number for show may be a bit late or a bit wrong. A number for money may not." },
    { q: "Which devices upload?", key: false,
      a: "Mostly phones, sometimes cameras and studios.",
      why: "They all make different files. But you convert everything anyway, so the design stays the same." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Watching is 270 times as much data as uploading",
    intro: "Move the last control from 3 to 2, as if a new format needed a third less data. Then you see why somebody would build one.",
    inputs: [
      { k: "up", label: "Hours uploaded every minute", min: 10, max: 2000, step: 10, val: 500, f: v => N(v) },
      { k: "work", label: "Machine time for an hour of video", min: 0.5, max: 6, step: 0.5, val: 1, f: v => v === 1 ? "1 hour" : v + " hours" },
      { k: "watch", label: "Hours watched a day", min: 1e7, max: 5e9, step: 1e7, val: 1e9, f: v => ABOUT(v) },
      { k: "rate", label: "Data for watching", min: 1, max: 10, step: 0.5, val: 3, f: v => v + " Mbit a second" }
    ],
    // In the evening, twice as many watch as on average. An hour of video makes about 7 GB of files: 4 for the original, 3 for all versions.
    out: [
      { f: v => ABOUT(v.up * 60 * v.work), t: "machines that convert, at any moment" },
      { f: v => ABOUT(v.watch / 24 * 2 * v.rate / 1e6), t: "terabits a second in the evening" },
      { f: v => { const p = v.up * 1440 * 7 / 1e6; return p < 1 ? p.toFixed(1) : ABOUT(p); }, t: "petabytes of new files every day" }
    ],
    say: v => `${N(v.up)} hours a minute means that ${ABOUT(v.up * 60)} minutes of video arrive every minute. If a machine needs ${v.work === 1 ? "an hour" : v.work + " hours"} for an hour of video, ${ABOUT(v.up * 60 * v.work)} machines are busy all day. In the evening, about ${ABOUT(v.watch / 24 * 2)} people watch at the same time, with ${v.rate} megabits a second each. That's ${ABOUT(v.watch / 24 * 2 * v.rate / 1e6)} terabits a second, and no single data center can send that. So I'd bring the videos close to the viewers, and save data wherever I can.`,
    more: v => { const day = v.watch * v.rate * 3600 / 8 / 1e9, fresh = v.up * 1440 * 7 / 1e6; return [
      `In a day, ${N(Math.max(1, Math.round(day)))} petabytes are watched, and ${fresh < 1 ? fresh.toFixed(1) : ABOUT(fresh)} are added. So nearly all the data is for watching.`,
      `At an example price of half a cent for a gigabyte, watching costs $${ABOUT(day * 1e6 * 0.005)} a day. The machines that convert cost $${ABOUT(v.up * 60 * v.work * 24 * 0.05)}, at 5 cents an hour.`
    ]; }
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "zoe", k: "caller", c: 0, r: 0, t: ["Zoe"], from: 0 },
    { id: "up", k: "service", c: 1.3, r: 0, t: ["Upload"], from: 0 },
    { id: "q", k: "queue", c: 2.6, r: 0, t: ["Pieces", "to do"], from: 1 },
    { id: "conv", k: "worker", c: 3.9, r: 0, t: ["Converters"], from: 0 },
    { id: "orig", k: "store", c: 1.3, r: 1.05, t: ["Originals"], from: 0 },
    { id: "check", k: "service", c: 2.6, r: 1.05, t: ["Checks"], from: 5 },
    { id: "vids", k: "store", c: 3.9, r: 1.05, t: ["Finished", "pieces"], from: 0 },
    { id: "kofi", k: "caller", c: 0, r: 2.15, t: ["Kofi's", "player"], from: 0 },
    { id: "near", k: "store", c: 2, r: 2.15, t: ["Cache", "nearby"], from: 4 },
    { id: "plays", k: "queue", c: 1.3, r: 3.25, t: ["Views,", "one by one"], from: 6 },
    { id: "counts", k: "store", c: 2.6, r: 3.25, t: ["Counts"], from: 6 }
  ],
  edges: [
    ["zoe", "up"], ["up", "orig"], ["up", "conv", { to: 0 }], ["up", "q"], ["q", "conv"], ["conv", "vids"],
    ["vids", "kofi", { r: "vh", to: 3 }], ["vids", "near", { r: "vh" }], ["near", "kofi"],
    ["q", "check"], ["check", "vids"], ["kofi", "plays", { r: "vh" }], ["plays", "counts"]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    zoe: { job: "Shows how to fix a bicycle chain. Ten minutes of video, 3 GB, straight from her phone." },
    up: { job: "Takes the video in parts, so that a broken connection doesn't cost everything. It puts each piece on the list as soon as it's there.",
      gone: "Nobody can upload. Watching goes on.", hurts: ["zoe"] },
    orig: { job: "Every video exactly as it came. The one thing that can't be made again.",
      gone: "Nothing new can be converted. Everything that's finished can still be watched.", hurts: ["conv"] },
    q: { job: "The list of pieces that somebody still has to convert and to check. If a machine dies, its piece goes back on the list.",
      gone: "New videos have to wait. The list is made again from the originals.", hurts: ["conv", "check"] },
    conv: { job: "30,000 machines that turn pieces of video into sizes and formats that every device can play.",
      gone: "New videos come online later. Watching goes on.", hurts: ["zoe"] },
    check: { job: "Compares picture and sound with films and music that somebody owns, and looks for things that aren't allowed.",
      gone: "New videos stay invisible until it's back. Otherwise, everything would get through.", hurts: ["zoe"] },
    vids: { job: "Every video in pieces of four seconds, in several sizes. And a list for each video that says which pieces there are.",
      gone: "Whatever is in the caches can still be watched. That's 95 of 100 pieces, but players can't get new lists.", hurts: ["near"] },
    near: { job: "A thousand caches in the networks of the internet providers. Each keeps what's watched in its region.",
      gone: "Players in this region ask the next cache. It's farther away, so the picture may get worse.", hurts: ["kofi"] },
    kofi: { job: "Watches on the train. His player asks for one piece after the other, and chooses the size for each." },
    plays: { job: "One line for each view: which video, who, and how long. Kept for 30 days.",
      gone: "Players keep their messages for a while. The numbers stand still, and the videos go on.", hurts: ["counts"] },
    counts: { job: "Two numbers for each video: a quick one for show, and a careful one for money.",
      gone: "The page shows the last number it had.", hurts: ["zoe"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One machine, one video", step: 0, on: ["zoe", "up", "orig", "conv", "vids", "kofi"],
      go: ["zoe>up:10 minutes of video", "up>orig:3 GB", "up>conv:the whole video", "conv!:10 minutes later", "conv>vids:one file", "vids>kofi:one file"],
      say: "Zoe shows how to fix a bicycle chain. Her phone makes a file of 3 GB that many devices can't play. One machine converts it, and that takes about as long as the video. If it dies after nine minutes, it starts again.",
      m: ["Ready after", "10 minutes"] },
    { t: "150 pieces at once", step: 1, on: ["q"],
      go: ["up>q:150 pieces of 4 seconds", "q>conv:piece 1", "q>conv:piece 2", "q>conv:piece 150", "conv>vids:150 finished pieces"],
      say: "Now the video is cut into 150 pieces of four seconds. Each goes to another machine, and all of them work at the same time. If one machine dies, one piece is done again. After 20 seconds, everything is ready.",
      m: ["Ready after", "20 seconds"] },
    { t: "First what works everywhere", step: 2, on: [],
      go: ["conv>vids:small, medium, large", "kofi!:can watch now", "vids!:110 views", "q>conv:now the better format", "conv>vids:a third smaller"],
      say: "First, each piece is made in three sizes, in an old format that every device knows. A newer format needs a third less data, but five times as much computing. So a video only gets it when enough people watch.",
      m: ["Worth it after", "about 110 views"] },
    { t: "The player chooses", step: 3, on: [],
      go: ["vids>kofi:list of all pieces", "kofi>vids:piece 1, large", "kofi!:the network gets slow", "kofi>vids:piece 9, small", "kofi>vids:piece 12, large"],
      say: "Kofi watches on the train. His player gets a list of the pieces, and asks for one after the other. Before the tunnel, the network gets slow, so it takes the small size. The picture is less sharp for a while, but it never stops.",
      m: ["Times the video stopped", "0"] },
    { t: "From around the corner", on: ["near"],
      go: ["kofi>near:piece 13, large", "near>vids:I don't have it", "vids>near:piece 13", "near>kofi:piece 13", "near!:keeps a copy"],
      say: "The data center is 3,000 kilometers away. So there are caches close to the viewers, in the networks of their internet providers. The first one who asks has to wait a little. For the next 5,000 in this city, the piece is already there.",
      m: ["Pieces from nearby", "95 of 100"] },
    { t: "A look before it goes online", on: ["check"],
      go: ["q>check:picture and sound", "check!:a known film? no", "check!:something bad? no", "check>vids:may be shown"],
      say: "While the pieces are being converted, they're also compared with films and music that somebody owns, and checked for things that aren't allowed. Zoe's video is fine. It costs her no time, because both happen side by side.",
      m: ["Extra time for Zoe", "0 seconds"] },
    { t: "Count without slowing down", on: ["plays", "counts"],
      go: ["kofi>plays:watched 31 seconds", "plays>counts:1,000 views at once", "counts!:40,312 views"],
      say: "After half a minute, Kofi's player sends a short message: somebody has watched this. The messages are collected and added up every few seconds. The number under the video is a little late, and nobody minds.",
      m: ["Behind by", "10 seconds"] },
    { t: "The right number comes at night", on: [],
      go: ["plays!:all lines are still there", "plays>counts:without the programs", "counts!:38,905 views"],
      say: "At night, the same messages are counted again, slowly and carefully. Programs that only pretend to watch are taken out. This number decides how much Zoe earns. So there are two: a quick one for show, and a right one for money.",
      m: ["Taken out", "1,407 views"] },
    { t: "Three years later", on: [],
      go: ["vids!:no views for 90 days", "vids!:only the small size stays", "kofi>near:piece 1", "near>vids:piece 1", "vids>near:small, but at once", "q>conv:make the others again"],
      say: "Three years later, hardly anybody watches it. The large sizes are deleted. The original stays, and one small version. When somebody does come, it plays at once in the small size, and the others are made again from the original.",
      m: ["Fast storage for it", "50 MB, not 1 GB"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "pieces", short: "Cut it into pieces",
      ask: "Zoe's phone makes a file that many devices can't play. It has to be converted, and that takes about as long as the video. How do you get it online within a minute?",
      opts: [
        { t: "One machine converts the whole video", red: ["conv"],
          go: ["up>conv:the whole video", "conv!:minute 9 of 10", "conv!x:dies", "conv!:starts again"],
          fx: "Simple, and for clips of 30 seconds I'd do it. But a film of two hours takes two hours. And the longer it runs, the more likely it is that something goes wrong. After a crash, it starts again at the first second." },
        { t: "One very large machine for each video", red: ["conv"],
          go: ["up>conv:the whole video", "conv!:16 cores, 1 minute", "up>conv:a film of 2 hours", "conv!x:still 12 minutes"],
          fx: "The usual programs can use many cores at once, so without any cutting it's already ten times as fast. But it doesn't go on like that: at some point, more cores don't help with one video. Films still take long, and a crash still costs everything." },
        { t: "Cut it into pieces of four seconds, and convert them all at the same time", best: true,
          go: ["up>q:150 pieces of 4 seconds", "q>conv:piece 1", "q>conv:piece 2", "q>conv:piece 150", "conv>vids:150 finished pieces"],
          fx: "Each piece starts with a whole picture, so it can be converted and played without the others. 150 machines need about 20 seconds, with all the waiting. A crash costs one piece. And they can start while Zoe is still uploading." }
      ],
      beats: [
        "Converting takes about as long as the video, and people want to be online in a minute.",
        "So I'd cut the video into pieces of four seconds, and put them on a list. Any machine takes the next one. A piece that fails is simply done again.",
        "The files get a little larger, because each piece has to start with a whole picture. And if the pieces were converted with different settings, you'd see the cuts. So the settings are fixed first, for the whole video.",
        "For clips of a few seconds, I'd take one machine."
      ],
      real: { t: "YouTube says that more than 500 hours of video are uploaded every minute. It has built a chip of its own for converting. For this work, it's up to 20 to 33 times as efficient as the ordinary servers before.", u: "https://blog.youtube/inside-youtube/new-era-video-infrastructure/" } },

    { id: "versions", short: "Which versions to make", touch: ["conv", "vids"],
      ask: "A newer format needs a third less data for the same picture, but five times as much computing. Which videos get it?",
      opts: [
        { t: "All of them, in all sizes, right away", red: ["conv"],
          go: ["q>conv:both formats, all sizes", "conv!x:180,000 machines busy", "vids!:watched by 12 people"],
          fx: "Then everybody gets the best version from the first second. But most videos are hardly ever watched. If all of them get the new format, 180,000 machines are busy, and not 30,000. And most of that work is for videos that a handful of people will see." },
        { t: "Each version only when somebody asks for it", red: ["conv", "kofi"],
          go: ["kofi>vids:piece 1, large", "vids!:I don't have it", "q>conv:piece 1, quickly!", "kofi!x:waits"],
          fx: "Then nothing's made for nothing. For old videos that are rarely opened, I'd do it. But a new video has its first viewers after a minute, and each of them would wait for a piece that's only being made now. And when somebody famous uploads, a million ask at once." },
        { t: "Three simple versions for all, and the expensive ones when enough people watch", best: true,
          go: ["conv>vids:small, medium, large", "kofi!:can watch now", "vids!:110 views", "q>conv:now the better format", "conv>vids:a third smaller"],
          fx: "Every device plays the old format, and it's made quickly. The new one costs about 4 cents for Zoe's video. It saves 75 MB for each view, and that's worth about 0.04 cents. So it pays after about 110 views. Famous channels get it right away." }
      ],
      beats: [
        "Computing is paid once, and data is paid for each view. So it depends on how often a video is watched.",
        "Every video gets three sizes in the old format at once. The new format comes after about 110 views, because then the saved data has paid for the computing.",
        "The first hundred viewers use more data than they'd have to. And there's a second round of converting, which has to wait when there's a lot to do.",
        "If computing got five times cheaper, for example with chips of our own, I'd convert nearly everything right away."
      ],
      real: { t: "YouTube describes the same choice: its format VP9 looks better than the old H.264, and takes five times as much computing.", u: "https://blog.youtube/inside-youtube/new-era-video-infrastructure/" } },

    { id: "adapt", short: "Who picks the quality", touch: ["kofi", "vids"],
      ask: "Kofi watches on a train. His network is good, then bad, and gone for a few seconds in a tunnel. What does he get?",
      opts: [
        { t: "One file in good quality, from start to end", red: ["kofi"],
          go: ["vids>kofi:the large version", "kofi!:the network gets slow", "kofi!x:stops and loads"],
          fx: "At home with a fast line, that's perfect, and no player is simpler. But the file needs 5 megabits a second, and on the train there's sometimes only one. So the picture stops every few seconds. Kofi could take a smaller file, but then he has to start again." },
        { t: "Our servers measure his line, and send what fits", red: ["vids"],
          go: ["vids!:measures Kofi's line", "vids>kofi:medium", "kofi!:a tunnel", "vids!:notices it later", "kofi!x:stops"],
          fx: "That can work, and video calls do something like it. But our side would have to remember 80 million viewers at the same time. And it only notices the tunnel when nothing comes back. The player knows more: it sees how many seconds it still has." },
        { t: "The player asks for one piece after the other, each in the size that fits", best: true,
          go: ["vids>kofi:list of all pieces", "kofi>vids:piece 1, large", "kofi!:the network gets slow", "kofi>vids:piece 9, small", "kofi>vids:piece 12, large"],
          fx: "The player keeps about 30 seconds in store. If that shrinks, the next piece is a smaller one. If it grows, a larger one. The pieces are ordinary files, so any web server or cache can deliver them, without knowing who Kofi is." }
      ],
      beats: [
        "Only the player knows how fast its line is, and how many seconds it has in store.",
        "So it gets a list of all pieces in all sizes, and decides anew every four seconds. The servers only deliver files, and don't have to remember anybody.",
        "The quality changes now and then, and a badly made player jumps back and forth. And our side can't tell all players to save data. It can only take the large sizes off the list.",
        "In a video call, nobody has 30 seconds in store. There, the sender has to react."
      ] },

    { id: "near", short: "Close to the viewers",
      ask: "In the evening, 80 million people watch at the same time. That's 250 terabits a second. Where does it come from?",
      opts: [
        { t: "From our data centers, over very thick lines", red: ["vids", "kofi"],
          go: ["kofi>vids:piece 13", "vids!x:250 terabits a second", "kofi!x:waits"],
          fx: "Every video is in one place, and nothing is ever out of date. But all the data goes through a few lines across the world, and those are the most expensive ones. Kofi is 3,000 kilometers away, so each piece takes longer. And each fault on the way hits millions." },
        { t: "Copies of everything, everywhere", red: ["vids"],
          go: ["vids!:2 petabytes a day", "vids!x:times 1,000 places"],
          fx: "Then everything is always nearby. A film service with a few thousand titles can nearly do that. But here, 2 petabytes of finished pieces are added every day. A thousand places would each have to keep all of it, and most videos would never be watched there." },
        { t: "Caches near the viewers, which keep what's watched there", best: true,
          go: ["kofi>near:piece 13, large", "near>vids:I don't have it", "vids>near:piece 13", "near>kofi:piece 13", "near!:keeps a copy"],
          fx: "The first viewer in a city fetches the piece from far away, and the cache keeps it. What nobody asks for is thrown out after a while. Since most people watch the same few videos, 95 of 100 pieces come from around the corner. Only 5 go through the long lines." }
      ],
      beats: [
        "The data is huge, and most people watch the same few videos.",
        "So I'd put caches into the networks of the internet providers. They keep what's watched there. What's missing comes from a larger cache in the region, and only then from us.",
        "Rare videos start more slowly. And copies are hard to call back. So the addresses of the pieces come from us, and are only valid for five minutes.",
        "If I had a few thousand films and knew what people will watch tonight, I'd copy them there the night before."
      ],
      real: { t: "Netflix does just that. It can predict well what its members will watch, so it copies most of it to its servers in advance, at quiet hours.", u: "https://netflixtechblog.com/netflix-and-fill-c43a32b490c0" } },

    { id: "publish", short: "When it goes online",
      ask: "Among 500 hours a minute, there are stolen films, and things that nobody should see. When may others watch a new video?",
      opts: [
        { t: "At once. We take it down if somebody complains", red: ["vids", "kofi"],
          go: ["conv>vids:everything's ready", "vids!:a stolen film", "vids!:2 million views", "kofi!x:only now, a complaint"],
          fx: "Nobody has to wait, and most uploads are harmless. But the few that aren't can spread fast. A stolen film has two million views before its owner finds it. And some things shouldn't be seen even by the first hundred people." },
        { t: "After a person has watched it", red: ["zoe", "vids"],
          go: ["vids!:waits for a person", "vids!x:30,000 hours every hour", "zoe!x:waits for days"],
          fx: "People understand jokes, and what belongs together. For a small site, I'd do it. But 30,000 hours of video arrive every hour. Just to watch them, 30,000 people would have to work at any time of the day. With shifts, that's more than 130,000." },
        { t: "After an automatic check, which runs while the video is being converted", best: true,
          go: ["q>check:picture and sound", "check!:a known film? no", "check!:something bad? no", "check>vids:may be shown"],
          fx: "Each piece gets a kind of fingerprint, which is compared with films and music that somebody owns. A model looks for things that aren't allowed. Clear cases are stopped, clear good ones go online, and the few doubtful ones wait for a person. It runs side by side with the converting." }
      ],
      beats: [
        "Once it's online, a mistake spreads within minutes. Before that, it only costs one person some time.",
        "So every video is checked while it's being converted, and becomes visible when both are done. Only doubtful cases go to people.",
        "The check makes mistakes. Some good videos are stopped, so people need a way to complain, and a person who answers. And some bad ones get through, so we look again when a video becomes popular.",
        "If only film studios could upload, I'd put everything online at once, and check afterwards."
      ] },

    { id: "count", short: "Two million views",
      ask: "A new video gets two million views in an hour. How do you count them?",
      opts: [
        { t: "Add one in the database for each view", red: ["vids"],
          go: ["kofi>near:piece 1", "near>vids:one more view", "vids!x:one row, 555 a second"],
          fx: "Always exact, and for nearly all videos it's fine. But this one gets 555 views a second, and all of them change the same number. Only one can do that at a time, so the others wait in line. And somebody who presses 'reload' a hundred times makes a hundred views." },
        { t: "Each cache counts for itself, and reports once a minute", red: ["near"],
          go: ["near!:512 views in memory", "near!x:crashes", "near!:who were they?"],
          fx: "That takes away the crowd, and for a number that's only for show, it's good. But a crash loses a minute of views. And all you have later is a number. If a program has watched the video 100,000 times, you can't take that out anymore." },
        { t: "Write down every view, and add them up twice: quickly for show, carefully for money", best: true,
          go: ["kofi>plays:watched 31 seconds", "plays>counts:1,000 views at once", "counts!:quick: 40,312", "counts!:at night: 38,905"],
          fx: "Each view is a line in a long list: which video, who, how long. A program adds up thousands of them at once, every few seconds. That's the number under the video. At night, the same list is counted again, without the programs that only pretend to watch." }
      ],
      beats: [
        "Viewers want a quick number, and creators want a right one, because they're paid by it. One number can't be both.",
        "So every view goes into a log, and two programs read it. One adds up every ten seconds, for show. The other takes its time, takes out the fakes, and decides about the money.",
        "The two numbers differ, and people ask why. And the log is large, so I keep the lines for 30 days, and after that only the sums.",
        "If nothing depended on the number, as with likes on a photo, I'd only keep the quick one."
      ] },

    { id: "cold", short: "What to keep", touch: ["orig", "vids"],
      ask: "Every day, 5 petabytes are added. Most old videos are hardly ever watched. What do you throw away?",
      opts: [
        { t: "Nothing. Storage is cheap", red: ["vids"],
          go: ["vids!:5 petabytes every day", "vids!x:5,500 after 3 years"],
          fx: "Then you never delete the wrong thing, and in the first year I'd do it. But every size of every video stands ready on fast disks, day and night. After three years, that's 5,500 petabytes, and most of it hasn't been opened for months." },
        { t: "The originals, because no viewer ever sees them", red: ["orig"],
          go: ["orig!:the largest files", "orig!x:deleted", "conv!:a new format comes", "conv!x:made from a copy"],
          fx: "They're the largest files, and nobody ever watches one. But they're the only thing that can't be made again. When a new format comes, you'd have to convert from a version that has already lost some of the picture, and it gets worse each time." },
        { t: "The large sizes of videos that nobody watches. They can be made again", best: true,
          go: ["vids!:no views for 90 days", "vids!:only the small size stays", "orig!:stays, on cheap storage"],
          fx: "The original moves to cheap storage that needs a few minutes to answer. One small size stays ready. If somebody opens the video after all, it plays at once in the small size. The larger ones are made again from the original, and are there a few minutes later." }
      ],
      beats: [
        "Some things can be made again, and others can't. That decides, and not the size.",
        "So the original stays forever, on cheap storage. The sizes made from it only stay as long as somebody watches. After 90 days without a view, the small one is enough.",
        "The first viewer after a long time gets a less sharp picture for a few minutes. And if an old video suddenly becomes famous, there's a lot to convert at once.",
        "If storage got ten times cheaper, I'd keep everything, and save myself the trouble."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "star", t: "A star uploads, and everybody presses play in the same second", red: ["near", "vids"],
      go: ["kofi>near:piece 1", "near!:40,000 want piece 1", "near>vids:piece 1, 40,000 times", "vids!x:from 1,000 cities at once"],
      ask: "A singer with 90 million fans publishes a video. In the first second, 40,000 people in one city ask the same cache for piece 1, and it isn't there yet. What does the cache do?",
      a: ["If it passes on every request, 40,000 of them go to the data center, and that from a thousand cities at the same time. That's just what the cache was meant to prevent.",
          "So only the first request fetches the piece, and the other 39,999 wait for its answer. That's a fraction of a second for them, and one single request for us. The larger caches in the regions do the same.",
          "And we know that it's coming. A channel with 90 million fans doesn't surprise anybody. So the first pieces are copied to all caches before the video becomes visible. The rest comes by itself, because nobody watches faster than one piece in four seconds."],
      line: "When everybody wants the same thing, one goes to get it." },
    { id: "bad", t: "One piece crashes every machine that touches it", red: ["q", "conv"],
      go: ["q>conv:piece 88", "conv!x:crashes", "q>conv:piece 88, once more", "conv!x:the next one, too", "q!x:and again, and again"],
      ask: "Zoe's phone has written a broken picture at 5:50. Every machine that gets piece 88 crashes. The list gives it to the next one. What happens to your converters, and to Zoe?",
      a: ["Without a limit, piece 88 wanders from machine to machine, and each one is gone for a minute. A few hundred such videos, and nobody converts anything anymore.",
          "So after three tries, the piece is put aside, with the error. The other 149 go on as normal. And each conversion runs in a closed box with limits for time and memory. A strange file from outside can do damage, and sometimes that's what it was made for.",
          "For Zoe, I'd first try it more gently, with another program that skips broken pictures. A small jump in the video is better than none. If that fails, too, she hears where the problem is: at 5:50. 'Failed' alone doesn't help anybody."],
      line: "Try three times, then put it aside. One bad piece mustn't stop the rest." },
    { id: "gone", t: "A video has to disappear, and it's in a thousand caches", red: ["near"],
      go: ["vids!:blocked at 14:02", "kofi>near:piece 40", "near>kofi:here you are", "near!x:hasn't heard of it"],
      ask: "At 14:02, a court forbids a video. At 14:04, it's still playing in Kofi's city, because the pieces are in the cache there. How fast can you really be?",
      a: ["Telling a thousand caches to delete something works, but never for sure. One of them is just restarting, another can't be reached. So I can't rely on it.",
          "But no player gets anywhere without the addresses of the pieces, and those come from us. Each has an end time and a signature in it, and is valid for five minutes. The cache checks that, and needs no news for it. So at 14:07, it's over everywhere.",
          "The message to delete still goes out, so in most places it's over after seconds. And the video's fingerprint goes onto the list of the check. Otherwise it's back ten minutes later, under another name."],
      line: "You can't call back a copy. But you can let its ticket run out." },
    { id: "full", t: "A whole country watches at once, and the lines are full", red: ["near", "kofi"],
      go: ["near!:sends all it can", "kofi>near:piece 7, large", "near!x:every second one waits", "vids>near:a list without 'large'", "kofi>near:piece 9, medium"],
      ask: "Sunday evening, and it's snowing. In one country, twice as many people watch as usual. The lines of the internet providers are full, and every second player stops and loads. What can you do in the next five minutes?",
      a: ["I can't get new lines in five minutes, so each viewer has to use less. The large size is taken off the lists for this country. The players notice it with their next list, five minutes later at the latest, and nobody has to install anything.",
          "The caches also stop everything that isn't urgent: copying in advance, and everything for old videos. That waits until the night.",
          "And I'd write down the order before such a day comes. The quality goes first, then the little previews, and then the next video that starts by itself. The video that somebody has chosen comes last."],
      line: "A bit worse for everyone is better than nothing for half of them." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "resume", q: "Zoe's connection breaks at 80 percent of the upload. Does she start again?",
      weak: "Yes, but her connection is usually good.",
      strong: "No. Her phone cuts the file into parts of 8 MB, each with a number. After a break, it asks which ones have arrived, and sends the rest. Each part has a checksum, so a broken one is noticed. The parts go straight to the storage, with a permission that we give her for a few hours. And I don't wait for the end. As soon as enough is there for the first pieces, the converters start. When the last part arrives, most of the video is already done. If she never comes back, the parts are deleted after a week." },
    { id: "four", q: "Why four seconds? Why not one, or thirty?",
      weak: "Four seconds is what everybody uses.",
      strong: "Short pieces react faster. If the network gets worse, the player can change the size after a second, and not after thirty. The video also starts sooner, because the first piece is small. But each piece has to start with a whole picture, and that needs a lot of data. With one-second pieces, that's four times as many whole pictures, and the video gets much larger. There are also four times as many requests. With thirty seconds, the files are small, but in a tunnel the player sits on the wrong size for half a minute. Four is a compromise. For live streams, I'd go down to one or two." },
    { id: "live", q: "And live streams? What changes?",
      weak: "Nothing. A live stream is a video that isn't finished yet.",
      strong: "The parts are the same, but there's no time. The camera sends a piece every one or two seconds. It's converted at once, and the list grows by one line. So viewers are about ten seconds behind. Everybody wants the same piece in the same moment, and it's only a second old. So the caches have to let one request through and make the others wait. The expensive format is out, because it takes too long. The check runs along, and can only stop something that has already been seen. And if a converter fails, a second one has to be running already, because nobody can wait for a restart." },
    { id: "money", q: "Where does most of the money go?",
      weak: "Into storage, because every video is kept forever.",
      strong: "Let me work it out with example prices. People watch a billion hours a day, at 3 megabits a second. That's 1,350 petabytes, and at half a cent for a gigabyte, nearly $7 million a day. Converting takes 30,000 machines at 5 cents an hour, so $36,000. Storage grows by 5 petabytes a day. After three years, that's 5,500, and at a cent for a gigabyte a month, about $1.8 million a day. So watching is by far the most expensive part. One percent less data saves about $68,000 a day, more than all the converting costs. That's why a better format pays, although it needs so much computing." },
    { id: "happy", q: "How do you know whether people can watch without trouble?",
      weak: "We look at whether the servers are running.",
      strong: "The servers can all be fine while Kofi looks at a spinning wheel. So the player measures, and not the server: how long until the first picture, how often and how long the video stops, and which size it could play. I'd look at the share of time spent waiting, separately for each country and internet provider. The average hides a provider where everything's bad. When we change something in the player, only 1 of 100 people gets it at first, and we compare them with the others. The best sign that something's wrong is simple: people stop watching earlier than usual." },
    { id: "subs", q: "Now every video should have subtitles in 20 languages, made by a model. What do you do?",
      weak: "We send each video to the model 20 times when it's uploaded.",
      strong: "Speech to text is one more job on the list, and works piece by piece, side by side with converting. The pieces overlap a little, so that no word is cut in half. So the text in the original language is there for every video, and the search can use it, too. I'd only translate when somebody asks for that language, and then keep it. For popular channels, the usual languages are made in advance. Subtitles are marked as automatic, and Zoe can correct them. If she does, the translations are made again. And names and numbers get a check, because that's where models go wrong and nobody notices." },
    { id: "find", q: "How soon can people find Zoe's video in the search?",
      weak: "As soon as it's in the database.",
      strong: "The search has an index of its own, so there's a small delay. When the video becomes visible, a message goes out, and a few seconds later it can be found by its title and description. What takes longer is a good place in the list. A new video has no views yet, so it would always be at the bottom. I'd show it to a few people who like such videos, and see whether they stay. If a video is blocked, it has to disappear from the search at once. So the page asks again before it shows a result, because the index may be a few seconds behind." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer converters.",
      strong: "Uploads go straight to cloud storage. A Celery job runs ffmpeg, and makes three sizes in the old format, in pieces of four seconds with a list for the player. One job for each video is enough at first. A CDN that we rent delivers the pieces. Postgres knows the videos and their states: uploaded, converting, visible. I'd use a finished player. Views go into a table, one row each, and every minute a query adds them up. A person looks at new videos before they're visible. Then I'd build the pieces side by side, because long videos will be the first complaint." }
  ]
});
