// The basics, group "Keep one truth"
BASIC({
  id: "version", m: "In stock after two sales", at: 3600, box: [8, 230],
  a: ["The last one wins", "Ana and Ben both see 5 in stock, and both write 4. Two were sold, but only one was counted."],
  b: ["Save only if nothing has changed", "Ana is first. Ben's save is refused, because it's version 8 by now. He reads again, and writes 3."],
  async play(s, on) {
    const ana = s.node("caller", 48, 76, "Ana", 70), ben = s.node("caller", 48, 174, "Ben", 70); s.node("store", 330, 125, "", 120, 96); s.text(330, 108, "Stock"); const v = s.cell(330, 130, 96, 26, "5", "c5"), ver = s.text(330, 160, on ? "version 7" : "", "small"); s.line(86, 80, 266, 114); s.line(86, 170, 266, 136); s.meter("5", ""); const A = [104, 36], B = [104, 214], S = [262, 58], T = [262, 192];
    await Promise.all([s.send(on ? "5, version 7" : "5 left", S, A, 700), s.send(on ? "5, version 7" : "5 left", T, B, 700)]); s.text(48, 113, "sells one", "small"); s.text(48, 147, "sells one", "small"); await s.wait(500);
    await s.send(on ? "4, if it's still 7" : "now 4", A, S, 900); v.say("4").look("ok"); if (on) ver.say("version 8"); s.meter("4", ""); await s.wait(600);
    if (!on) { await s.send("now 4", B, T, 900); v.say("4").look("no"); s.meter("4, but it should be 3", "no"); await s.wait(900); return; }
    await s.send("4, if it's still 7", B, T, 900); v.look("no"); await s.send("no, it's 8", T, B, 800, "no"); v.look("ok"); await s.send("4, version 8", T, B, 800); await s.wait(200); await s.send("3, if it's still 8", B, T, 900); v.say("3"); ver.say("version 9"); s.meter("3", "ok"); await s.wait(500);
  },
  use: "Two people or programs can change the same thing, but it doesn't happen often.",
  cost: "The slower one has to start again. If many change the same row all the time, most of them only ever start again.",
  skip: "Everyone wants the same row, such as the last ticket. Then let them stand in line.",
  say: "Every row has a version. My update says 'set version 8, where version is 7'. If that changes no row, somebody was faster, so I read again and try once more. Nobody has to hold a lock while a person is thinking. This is called optimistic locking.",
  ask: "For the stock, is there a way that's simpler still?",
  ans: ["Yes, let the database do the sum: 'set stock to stock minus 1, where stock is greater than 0'. That's one step, so nobody can get in between.", "The version check is for changes that don't fit into one statement, such as a text that somebody has edited for ten minutes."]
});

BASIC({
  id: "lease", m: "Result in the store", at: 5200, box: [2, 238],
  a: ["Only a time limit", "Worker A falls asleep with the job. When its time is up, B takes over and finishes. Then A wakes up, and writes its old result on top."],
  b: ["A time limit and a number", "Every new owner gets a higher number. The store has already seen 13. So when A comes with 12, it says no."],
  async play(s, on) {
    const a = s.node("worker", 62, 62, on ? ["Worker A", "12"] : "Worker A", 94, 48), b = s.node("worker", 62, 186, "Worker B", 94, 48); s.node("store", 330, 125, "", 122, 98); s.text(330, 108, "Store"); const v = s.cell(330, 132, 104, 26, "", "off"), seen = s.text(330, 162, "", "small"); s.line(112, 66, 264, 112); s.line(112, 182, 264, 138); s.meter("nothing yet", "");
    const bar = s.cell(62, 27, 94, 9, "", "c2"), rect = bar.el.querySelector("rect"), run = (from, to, ms) => s.tween(ms, t => rect.setAttribute("width", Math.max(0, 94 * (from + (to - from) * t)))); s.text(62, 16, "time left", "small");
    await run(1, .8, 600); a.look("gone"); const z = s.text(62, 108, "asleep", "small no"); await run(.8, 0, 1500); if (on) b.el.querySelector("text").setAttribute("y", -4); if (on) { const t = document.createElementNS("http://www.w3.org/2000/svg", "text"); t.setAttribute("y", 15); t.textContent = "13"; b.el.append(t); } b.look("touch"); s.text(62, 230, "takes over", "small"); await s.wait(700);
    await s.send(on ? "result of B, 13" : "result of B", [190, 212], [280, 196], 900); v.say("from B").look("ok"); if (on) seen.say("seen: 13"); s.meter("from B", "ok"); await s.wait(700);
    a.look(); z.say("awake again").look("small"); await s.wait(700); await s.send(on ? "result of A, 12" : "result of A", [190, 34], [280, 54], 900);
    if (on) { v.look("c1"); await s.send("no, 12 is too old", [280, 54], [200, 34], 900, "no"); z.say("gives up"); v.look("ok"); } else { v.say("from A").look("no"); s.meter("from A, out of date", "no"); } await s.wait(700);
  },
  use: "Exactly one worker should do something, and workers can hang or lose the network.",
  cost: "The store has to check the number. If it can't, such as a service for e-mails, an old worker can still do harm.",
  skip: "It doesn't matter if two do the same work, because the result is the same.",
  say: "A lock without an end is dangerous, because its owner can die. So the lock runs out after 30 seconds, and a healthy worker keeps renewing it. But a worker that hangs doesn't know that its time is up. So every lease has a number that only grows, and the store refuses anything with a lower one. That number is called a fencing token.",
  ask: "Can't worker A simply check whether the job is still its own, right before it writes?",
  ans: ["It can. But it can also fall asleep between the check and the write. That gap can't be closed from A's side.", "So the check has to be where the write happens: in the store, and in the same step."]
});

BASIC({
  id: "quorum", m: "Prices at the same time", at: 3300, box: [8, 232],
  a: ["Everyone decides alone", "The network is cut in two. Both sides carry on, and now the same thing costs $5 here and $7 there."],
  b: ["More than half have to agree", "Two of five aren't enough, so that side says no. Three are. When the network is back, the two copy what they've missed."],
  async play(s, on) {
    const x = [46, 116, 214, 284, 354], y = 128, m = x.map(v => s.cell(v, y, 58, 46, "$4", "c5")); s.n(4, i => s.line(x[i] + 29, y, x[i + 1] - 29, y, "", false)); s.meter("1", "ok"); await s.wait(900);
    const cut = s.line(165, 84, 165, 172, "bad", false), t = s.text(165, 60, "the network is cut", "no small"); await s.wait(900); const L = s.pill("set it to $5", 81, 30), R = s.pill("set it to $7", 284, 30); await s.wait(500);
    await Promise.all([L.to(81, 86, 600), R.to(284, 86, 600)]);
    if (!on) { L.drop(); R.drop(); m.forEach((c, i) => c.say(i < 2 ? "$5" : "$7").look(i < 2 ? "c2" : "c3")); s.meter("2", "no"); s.text(81, 176, "yes!", "small"); s.text(284, 176, "yes!", "small"); await s.wait(1700); cut.drop(); t.say("it's back").look("small"); await s.wait(700); s.text(200, 214, "and which one is right?", "no"); await s.wait(500); return; }
    m[0].look("c4"); m[1].look("c4"); [2, 3, 4].forEach(i => m[i].look("c1")); s.text(81, 176, "2 of 5", "small"); s.text(284, 176, "3 of 5", "small"); await s.wait(900); L.look("no"); const no = s.text(81, 196, "not enough: no", "no small"); R.drop(); [2, 3, 4].forEach(i => m[i].say("$7").look("ok")); s.text(284, 196, "enough: yes", "ok small"); m[0].say("?").look("gone"); m[1].say("?").look("gone"); await s.wait(1500); L.drop();
    cut.drop(); t.say("it's back").look("small"); await s.wait(500); const d = s.dot(x[2] - 32, y, "ok"); await d.to(x[1] + 30, y, 400); d.drop(); m[1].say("$7").look("ok"); await s.wait(250); m[0].say("$7").look("ok"); no.say("caught up").look("ok small"); await s.wait(500);
  },
  use: "Something must have exactly one answer: who's in charge, who holds the lock, which version is the newest.",
  cost: "The smaller side can't do anything until the network is back. And every decision needs a trip to other machines.",
  skip: "Both sides may carry on, and you can put things together later, such as likes or a shopping cart.",
  say: "With five machines, every decision needs three. That's called a quorum. Two groups of three always have at least one machine in common, so they can't decide differently. Reading has to ask the majority, too, or the small side would still hand out the old price. I can lose two machines, and it still works. I wouldn't write this myself. I'd use something that has proved itself, such as etcd.",
  ask: "Why five machines, and not four?",
  ans: ["With four you need three votes, just as with five. So with four you may lose one machine, and with five you may lose two.", "Four are no safer than three, and they cost one more. That's why it's nearly always an odd number."]
});
