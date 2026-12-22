// The basics, group "Work with language models"
BASIC({
  id: "context", m: "Does it still know the task?", at: 5600, box: [6, 240],
  a: ["Throw out the oldest", "Every step adds a block. When the window is full, the program throws out the oldest one to make room. And that was the task."],
  b: ["Shorten the middle", "The task stays at the top. Older steps shrink to one block of notes, and the newest ones stay as they are."],
  async play(s, on) {
    const y = i => 48 + i * 27, n = 7; s.cell(160, y(3), 176, n * 27 + 8, "", "off"); s.text(160, 24, "what the model sees", "small"); s.meter("yes", "ok"); let win = [s.cell(160, y(0), 158, 23, "the task", "c5", 2)]; await s.wait(400);
    for (let k = 1; k <= 11; k++) {
      if (win.length === n) {
        if (!on) { const o = win.shift(); if (k === 7) { o.look("no"); s.meter("no", "no"); o.to(319, o.y, 420); s.text(322, 82, "thrown out", "no small"); } else { o.look("past"); o.to(160, 34, 200).then(t => t.fade(120)); } }
        else { const old = win.splice(1, 4); old.forEach(o => o.look("c2")); await Promise.all(old.map(o => o.to(160, y(1), 420))); old.slice(1).forEach(o => o.drop()); old[0].say("notes: 1 to " + (k - 3)); win.splice(1, 0, old[0]); await s.wait(250); }
        win.forEach((o, i) => o.to(160, y(i), 260)); await s.wait(280);
      }
      const b = s.cell(88, y(6), 158, 23, "step " + k, "", 2); b.to(160, y(win.length), 340); win.push(b); await s.wait(430);
    }
    await s.wait(300);
  },
  use: "Conversations or tasks get long: chats, agents, large documents.",
  cost: "What has been shortened is gone, unless you save it somewhere. The notes take a call of their own, and after that the model reads everything afresh once. So do it rarely, and a lot at a time.",
  skip: "Everything fits easily, and the answers aren't getting worse. Then send it as it is.",
  say: "The model remembers nothing between two calls. So for each call I choose what it sees: the task, notes on what has happened, the last few steps, and what I've looked up for this question. More text isn't better, because the important part can get lost in it. Shortening the older steps is called compaction.",
  ask: "The newest models take a million tokens. Do you still need this?",
  ans: ["Yes. You pay for the whole window with every call. Prompt reuse makes that cheaper, but not free. And the more there is, the more easily the model overlooks the part that counts.", "A large window is good for one long document. It doesn't choose for you."]
});

BASIC({
  id: "embed", m: "Best hit", at: 4600, box: [6, 240],
  a: ["Search by words", "The question has the words 'money' and 'back' in it. So it finds transfer fees and back pain, but not the page about refunds."],
  b: ["Search by meaning", "Every page is a point, and so is the question. What's close to it is about the same thing, whatever the words are."],
  async play(s, on) {
    const q = s.pill("How do I get my money back?", 200, 26); s.meter("", ""); await s.wait(600);
    if (!on) {
      const rows = [["Refunds and returns"], ["Money transfer fees", "money"], ["Back pain at work", "back"], ["Delivery times"], ["Holiday rules"]].map(([t, w], i) => ({ w, c: s.cell(146, 74 + i * 36, 210, 28, t), y: 74 + i * 36 }));
      for (const r of rows) { r.c.look("c5"); await s.wait(520); r.c.look(r.w ? "no" : "past"); if (r.w) s.text(262, r.y + 5, `has '${r.w}'`, "no l"); } s.meter("Money transfer fees", "no"); await s.wait(400); return;
    }
    s.cell(200, 142, 376, 196, "", "off"); const pts = [["Refunds and returns", 264, 102, 25], ["Money transfer fees", 104, 84, 24], ["Back pain at work", 100, 176, 24], ["Delivery times", 316, 150, 24], ["Holiday rules", 210, 214, -14]];
    const d = await s.all(pts, 160, async ([t, x, y, dy]) => { const p = s.dot(x, y, "off"); s.text(x, y + dy, t, "small"); return p; }); await s.wait(700);
    const m = s.dot(200, 40, "job", 9); await m.to(228, 74, 900); const ring = s.spot(228, 74, 1), c = ring.el.querySelector("circle"); await s.tween(900, t => c.setAttribute("r", 1 + 42 * t)); d[0].look("ok"); s.meter("Refunds and returns", "ok"); q.look("off"); await s.wait(500);
  },
  use: "People ask in their own words: questions about documents, similar products, the same ticket twice.",
  cost: "It's bad at exact things such as order numbers, names and error codes. It always finds something, even if no page fits. And with a new model, every point has to be worked out again.",
  skip: "People search for exact terms. Then a search by words is better, cheaper and easier to explain.",
  say: "A model turns each text into a list of numbers, which is a point in space. I save those, and for a question I look for the closest ones. For product codes and names I'd search by words as well, and merge the two lists.",
  ask: "Somebody searches for 'error E4017'. What does a search by meaning find?",
  ans: ["Pages about errors in general, and perhaps the one about E4018. To the model, all these codes look much the same.", "So use both: words for what has to match exactly, and meaning for everything else."]
});

BASIC({
  id: "chunk", m: "What the model gets to read", at: 4700, box: [10, 230],
  a: ["The whole handbook", "40 pages become one point: a little of everything, and close to nothing. The question about days off is far away from it."],
  b: ["In pieces", "Each piece is about one thing, so it gets a place of its own. The question lands right next to 'Holidays'."],
  async play(s, on) {
    const parts = [["Holidays", "c1", 316, 74], ["Expenses", "c2", 166, 66], ["Laptops", "c3", 172, 186], ["Parking", "c4", 322, 184], ["Sick days", "c5", 250, 128]]; s.meter("", ""); s.cell(252, 130, 276, 196, "", "off", 0);
    s.cell(56, 130, 84, 168, "", "off"); s.text(56, 32, "handbook", "small"); const strip = parts.map(([t, c], i) => s.cell(56, 72 + i * 29, 70, 22, "", c, 2)); await s.wait(700);
    if (!on) { await Promise.all(strip.map((p, i) => p.to(252 - 4 + i * 2, 134, 900))); strip.slice(1).forEach(p => p.drop()); strip[0].drop(); s.dot(252, 134, "off", 10); s.text(252, 164, "the whole handbook", "small"); }
    else await s.all(parts, 200, async ([t, , x, y], i) => { const p = strip[i]; await p.to(x, y, 700); p.say(t); });
    await s.wait(500); const q = s.pill("how many days off?", 200, 232 - 6), d = s.dot(200, 212, "job", 9); await s.wait(400); await d.to(368, 52, 900);
    if (on) { s.line(361, 58, 350, 65, "open", false); strip[0].look("ok"); s.meter("1 paragraph", "ok"); } else { s.line(361, 58, 261, 128, "bad", false); s.text(240, 98, "far away", "no small"); s.meter("40 pages", "no"); } await s.wait(500);
  },
  use: "You search in documents that are longer than a page or two.",
  cost: "A piece can lose what's around it. 'This doesn't apply to interns' is no use if the rule itself is in the piece before.",
  skip: "The documents are short, such as support tickets. Then each one is a piece already.",
  say: "I'd cut at headings and paragraphs, not after a fixed number of letters, and aim for 300 to 500 tokens. Every piece starts with the title of its document and section. And I'd try a few sizes with real questions, because the best one depends on the documents.",
  ask: "Why not make the pieces as small as possible, one sentence each?",
  ans: ["Because a sentence alone often doesn't say what it's about. 'It's five days.' Five days of what?", "There's a way to have both: search with small pieces, but give the model the whole section around the hit."]
});

BASIC({
  id: "rerank", m: "Place of the right page", at: 6200, box: [10, 226],
  a: ["Only the fast search", "It compares points, so it's quick but rough. The right page is in fifth place, and only three go to the model."],
  b: ["A careful second look", "A second model reads each page together with the question. The right one moves up to first place."],
  async play(s, on) {
    const y = i => 46 + i * 29, t = ["page C", "page F", "page A", "page H", "the right page", "page B", "page D"], score = [.31, .12, .44, .08, .93, .27, .05]; const head = s.text(104, 24, "fast search", "small"); s.meter(5, "no"); const r = await s.all(t, 110, async (n, i) => s.cell(104, y(i), 150, 23, n, i === 4 ? "c1" : "", 2)); await s.wait(600);
    if (on) {
      const m = s.node("vendor", 322, 176, ["Careful", "model"], 92, 52), sc = []; s.line(226, 176, 274, 176);
      for (let i = 0; i < 7; i++) { const c = r[i]; c.look(i === 4 ? "ok" : "c5"); m.look("hit"); await s.wait(330); c.look(i === 4 ? "c1" : ""); sc.push(s.text(202, y(i) + 5, String(score[i]).replace("0.", "."), i === 4 ? "ok" : "small")); } m.look(); await s.wait(400);
      const order = score.map((v, i) => i).sort((a, b) => score[b] - score[a]); await Promise.all(order.flatMap((i, k) => [r[i].to(104, y(k), 800), sc[i].to(202, y(k) + 5, 800)])); head.say("after the second look"); s.meter(1, "ok"); await s.wait(500); order.forEach((i, k) => { r[i].pos = k; });
    } else r.forEach((c, i) => { c.pos = i; });
    s.line(22, y(2) + 14.5, 226, y(2) + 14.5, "thin", false); r.forEach(c => { if (c.pos > 2) c.look("gone"); }); const llm = s.node("vendor", 322, 75, ["Answering", "model"], 92, 52); s.line(228, 75, 274, 75); await s.wait(400);
    await Promise.all(r.filter(c => c.pos < 3).map(async c => { const d = s.dot(230, y(c.pos), c.cls && score[r.indexOf(c)] > .9 ? "ok" : "off"); await d.to(276, 75, 600); d.drop(); })); llm.look("hit"); await s.wait(500); llm.look(); s.text(322, 124, on ? "found it" : "never saw it", on ? "ok" : "no"); await s.wait(500);
  },
  use: "The right page is usually among the first 50 hits, but not among the first five.",
  cost: "The second look adds one to three tenths of a second, depending on how many pages it reads. And it's one more model to run.",
  skip: "The first search has it near the top already. Measure that before you add anything.",
  say: "The first search goes through a million pieces, so it has to be cheap. It returns 50. Then a reranker reads each of them together with the question, and I keep the best five. It can't find what the first step has missed, so I measure the two steps separately.",
  ask: "The right page isn't even among the first 50. Does a better second step help?",
  ans: ["No. It can only sort what it gets.", "So look at the first step: search by words as well, cut the pieces differently, or fetch 200. That's why each step gets its own number."]
});

BASIC({
  id: "reuse", m: "Blocks it had to read", at: 3900, box: [14, 214],
  a: ["Read everything, every time", "Three calls. Each has the same eight blocks of instructions, and two new ones at the end. The model reads all thirty."],
  b: ["Keep the start", "The first call reads all ten. The next two find the first eight already worked out, and only read what's new."],
  async play(s, on) {
    const x = i => 88 + i * 31.5, y = k => 62 + k * 62; let read = 0; s.meter(0, "ok"); s.text(214, 34, "always the same", "small"); s.text(356, 34, "new", "small"); const rows = s.n(3, k => { s.text(36, y(k) + 5, "call " + (k + 1), "small"); return s.n(10, i => s.cell(x(i), y(k), 26, 34, "", "off")); }); await s.wait(400);
    for (let k = 0; k < 3; k++) {
      let from = 0; if (on && k) { rows[k].slice(0, 8).forEach(c => c.look("ok")); s.text(200, y(k) + 34, "known already", "ok small"); from = 8; await s.wait(450); }
      for (let i = from; i < 10; i++) { rows[k][i].look(i < 8 ? "c5" : "c2"); s.meter(++read, read > 15 ? "no" : "ok"); await s.wait(170); }
      await s.wait(on && k ? 700 : 350);
    }
  },
  use: "Many calls begin with the same text: instructions, tools, a long document, the chat so far.",
  cost: "The start has to be the same to the last letter. With a ticket number in the first line, nothing after it can be reused. And after some minutes without a call, it's forgotten.",
  skip: "Every prompt is different from its first line on, or there's only one call.",
  say: "What never changes goes to the top: rules, tools, examples. What's new goes to the end. Then the provider can reuse the start, which is faster, and with some it costs only a tenth. It's often the biggest saving you can get without changing a single answer. It's called prompt caching.",
  ask: "You want to tell the model what time it is. Where in the prompt does that go?",
  ans: ["To the end, next to the question. At the top, it would change every minute, and from then on everything after it has to be read again.", "The order is: first what never changes, then what rarely changes, then what's new."]
});

BASIC({
  id: "gpu", m: "Steps until all eight are done", at: 5200, box: [16, 208],
  a: ["Fixed groups", "Four answers start together. The short ones are done early, but their places stay empty until the longest one is finished."],
  b: ["Regroup after every step", "As soon as an answer is done, the next one takes its place. Places only stay empty at the end, when nobody is waiting anymore."],
  async play(s, on) {
    const jobs = [["A", 2, "c1"], ["B", 9, "c2"], ["C", 3, "c3"], ["D", 4, "c4"], ["E", 3, "c5"], ["F", 8, "c1"], ["G", 2, "c3"], ["H", 4, "c4"]].map(([t, n, c]) => ({ t, n, c })), x = i => 50 + i * 20.6, y = r => 62 + r * 35; s.meter(0, ""); s.text(12, 34, "places on the GPU", "small l"); s.n(4, r => s.text(22, y(r) + 5, String(r + 1), "small"));
    s.line(40, 196, 390, 196); s.text(214, 216, "steps of the model", "small"); let slot = [null, null, null, null], next = 0, step = 0; await s.wait(400);
    for (;;) {
      if (on) slot = slot.map(j => j && j.n ? j : jobs[next] ? jobs[next++] : null); else if (slot.every(j => !j || !j.n)) slot = slot.map(() => jobs[next] ? jobs[next++] : null);
      if (slot.every(j => !j)) break; slot.forEach((j, r) => { if (j && j.n) { s.cell(x(step), y(r), 18, 29, j.t, j.c); j.n--; } else s.cell(x(step), y(r), 18, 29, "", "gone"); });
      s.meter(++step, on || step < 12 ? "ok" : "no"); await s.wait(400);
    }
    await s.wait(300);
  },
  use: "You run a model yourself, and many people use it at the same time.",
  cost: "The more answers share a step, the slower each one gets. So you need a limit at which it still feels fast.",
  skip: "You call the model through somebody's API. Then they do this for you.",
  say: "In every step, the GPU goes through the whole model to write one token. It can do that for many answers at once, with nearly the same effort. So I'd use an engine that regroups after every step, such as vLLM. It's called continuous batching.",
  ask: "It's a job for the night, and nobody is waiting for a single answer. Does regrouping still help?",
  ans: ["Yes, because all the work is done sooner, and GPUs cost money by the hour.", "And you can fill each step as far as the memory allows. How fast one answer is doesn't matter at night."]
});

BASIC({
  id: "loop", m: "Facts it has looked up", at: 5200, box: [22, 212],
  a: ["The model alone", "It has never seen order 812. A careful model says so. A careless one writes something that sounds right. Either way, you don't know where your order is."],
  b: ["The model with a tool", "It asks for the order, your program looks it up, and the model answers with what's really there. If it needs more, it asks again."],
  async play(s, on) {
    s.node("caller", 40, 84, "You", 62); const pr = s.node("service", 186, 84, "Program", 88), llm = s.node("vendor", 186, 200, "Model", 88), db = s.node("store", 348, 84, "Orders", 80, 48); if (!on) db.look("gone"); s.line(74, 84, 138, 84); s.line(186, 108, 186, 175); if (on) s.line(232, 84, 304, 84); s.meter(0, "no");
    const You = [66, 44], P = [186, 44], M = [186, 142], D = [330, 44]; await s.wait(300);
    await s.send("Where's order 812?", You, P, 900); await s.send("Where's order 812?", [186, 118], [186, 164], 600); llm.look("hit"); await s.wait(700); llm.look();
    if (!on) { await s.send("It should be there soon.", [186, 164], [186, 118], 700, "no"); await s.send("It should be there soon.", P, You, 900, "no"); s.text(100, 134, "made up", "no"); await s.wait(500); return; }
    await s.send("look up 812", [186, 164], [186, 118], 700); pr.look("hit"); const may = s.text(262, 130, "is it your order? yes", "small"); await s.wait(700); pr.look(); await s.send("812", P, D, 700); db.look("hit"); s.meter(1, "ok"); await s.wait(400); db.look(); may.drop(); await s.send("in Lyon since Tuesday", D, P, 900, "ok"); await s.send("in Lyon since Tuesday", [186, 118], [186, 164], 700, "ok");
    llm.look("hit"); await s.wait(600); llm.look(); await s.send("It's in Lyon.", [186, 164], [186, 118], 600, "ok"); await s.send("It's in Lyon.", P, You, 800, "ok"); s.text(62, 134, "looked up", "ok"); await s.wait(400);
  },
  use: "The answer is in your own systems, or something has to be done: look up, book, change.",
  cost: "Every round is one more call, so it takes longer and costs more. And a model can ask for the wrong thing.",
  skip: "You always need the same data. Then fetch it first, and make a single call.",
  say: "The model never touches my systems. It only writes down what it wants, such as 'look up order 812'. My program checks whether this person may do that, does it, and gives back the result. That goes on until there's an answer, or until a limit of, say, ten rounds. This is called tool calling, or function calling.",
  ask: "The model asks for a refund of $5,000. Who decides?",
  ans: ["Your program, with ordinary code: is it this customer's order, is the amount allowed, does somebody have to approve it?", "What the model writes is a wish, not an order. And a rule that only stands in the prompt is a request."]
});

BASIC({
  id: "testset", m: "Wrong answers that people get", at: 6000, box: [6, 236],
  a: ["Try the one that failed", "The new prompt gets question 5 right, so it goes out. Nobody has looked at the others, and four of them are wrong now."],
  b: ["Run the whole test set", "The same twelve questions run with both prompts. Question 5 is better, but 2, 7 and 11 got worse. So people keep the old prompt until we know why."],
  async play(s, on) {
    const at = i => [62 + i % 6 * 55, 92 + Math.floor(i / 6) * 48], head = s.text(200, 26, "old prompt"), before = i => i !== 4 && i !== 8, after = i => ![1, 6, 8, 10].includes(i); s.meter("", "");
    const c = s.n(12, i => s.cell(...at(i), 44, 34, String(i + 1), "off")), line = s.text(200, 56, "", "small"); await s.wait(500); const show = (i, ok) => c[i].look(ok ? "ok" : "no");
    if (!on) {
      show(4, false); line.say("people complain about question 5"); await s.wait(1300); head.say("new prompt"); c[4].look("c5"); await s.wait(700); show(4, true); line.say("question 5 is right now"); await s.wait(1200); s.pill("looks good, send it out", 200, 200); await s.wait(1300);
      line.say("what people get from today on"); s.meter(0, ""); let bad = 0; for (let i = 0; i < 12; i++) { show(i, after(i)); if (!after(i)) s.meter(++bad, "no"); await s.wait(170); } await s.wait(400); return;
    }
    let n = 0; for (let i = 0; i < 12; i++) { show(i, before(i)); n += before(i); line.say(`${n} right`); await s.wait(130); } const old = s.text(110, 218, `old: ${n} of 12`, "small"); await s.wait(600); head.say("new prompt"); c.forEach(x => x.look("off")); await s.wait(400);
    n = 0; for (let i = 0; i < 12; i++) { show(i, after(i)); n += after(i); line.say(`${n} right`); await s.wait(130); } s.text(290, 218, `new: ${n} of 12`, "small"); await s.wait(500); line.say("which ones have changed?"); for (const i of [4, 1, 6, 10]) { const [x, y] = at(i); await c[i].to(x, y - 8, 160); await c[i].to(x, y, 160); await s.wait(250); }
    s.pill("three got worse: not yet", 200, 184, "no"); await s.wait(1300); head.say("old prompt"); line.say("what people get from today on"); s.meter(0, ""); let bad = 0; for (let i = 0; i < 12; i++) { show(i, before(i)); if (!before(i)) s.meter(++bad, "ok"); await s.wait(130); } await s.wait(400);
  },
  use: "Every time you change a prompt, a model, or the way you search.",
  cost: "Somebody has to collect real questions, write down what a good answer is, and keep both up to date. And a model may answer differently each time, so one run isn't enough.",
  skip: "You're still finding out what the thing should do. Then read every answer yourself.",
  say: "I'd start with about 100 real questions and good answers, and every failure that people report joins them. Each change to the prompt, the model or the search runs against all of them before it goes out. Code checks what it can, a second model judges the rest, and now and then I check the judge. I look at which ones got worse, and not only at the total.",
  ask: "The old prompt gets 81 of 100 right, and the new one 84. Is it better?",
  ans: ["You can't tell yet. If seven got better and four got worse, that can easily be luck.", "So look at the ones that have changed, and run each question several times. If it's still close, add more questions before you decide. And check if the four that got worse are the ones that hurt."]
});
