// The basics, group "Survive failures"
BASIC({
  id: "retry", m: "Most calls coming back at once", at: 4300, box: [22, 214],
  a: ["Everyone waits one, two, four seconds", "Eight calls fail together, so they also come back together. That's more than four at once, and the server goes down again each time."],
  b: ["Everyone waits a random time", "The same eight each pick a random moment in the same seven seconds. Now there are never more than two at once, and everyone gets through."],
  async play(s, on) {
    const x = i => 36 + i * 36.5, floor = 200, n = {}; s.line(16, floor + 9, 388, floor + 9); s.line(16, 141, 384, 141, "thin", false); s.text(386, 134, "limit: 4", "small r"); s.text(36, 230, "now", "small"); s.text(x(9), 230, "later", "small");
    let most = 0; s.meter("", ""); const drop = async (slot, late) => { const k = n[slot] = (n[slot] || 0) + 1, d = s.dot(x(slot), 30); await d.to(x(slot), floor - (k - 1) * 15.5, 420); if (late) { if (k > most) s.meter(most = k, k > 4 ? "no" : "ok"); } return d; };
    const first = await s.all(s.n(8), 30, () => drop(0)); first.forEach(d => d.look("no")); await s.wait(600);
    if (!on) { for (const slot of [1, 3, 7]) { const all = await s.all(s.n(8), 30, () => drop(slot, true)); all.forEach(d => d.look("no")); await s.wait(slot * 160 + 200); } return; }
    await s.all([1, 2, 2, 4, 5, 6, 6, 7], 420, async slot => { const d = await drop(slot, true); d.look("ok"); }); await s.wait(300);
  },
  use: "A call can fail for a short time: the network, a restart, a limit at the provider.",
  cost: "Every new try is more work for a server that's already struggling. So there's an end to it: three tries, and then it's an error.",
  skip: "The error won't go away, such as 'card declined'. Or somebody else is already trying again for you.",
  say: "I'd try up to three times, and double the wait each time, with a random part in it. And only if it's safe to do it twice. If more than a tenth of all calls are second tries, I'd stop trying again, because then it's not a small problem anymore. This is called exponential backoff with jitter.",
  ask: "Four services call each other in a row. The first three try three times each. The last one is down. How many calls does it get for one click?",
  ans: ["27. The first one tries three times, each of those becomes three more, and each of those three more.", "So only one of them should try again, the one closest to the failure. The others pass the error on."]
});

BASIC({
  id: "idem", m: "Taken from the account", at: 4900, box: [14, 218],
  a: ["Without a key", "The payment went through, but the answer got lost. So the phone asks again, and the customer pays twice."],
  b: ["With a key", "The phone sends the same key again. The service finds it on its list, and returns the first answer."],
  async play(s, on) {
    s.node("caller", 50, 110, "Phone", 78); const sv = s.node("service", 340, 110, "Payments", 94); s.line(92, 104, 288, 104); s.line(288, 120, 92, 120); let paid = 0; s.meter("$0", "ok");
    const charge = async () => { sv.look("touch"); paid += 50; s.meter("$" + paid, paid > 50 ? "no" : "ok"); await s.wait(350); sv.look(); }, ask = on ? "pay $50, key 7f3" : "pay $50"; const list = on && (s.text(340, 164, "keys it has seen", "small"), s.cell(340, 188, 110, 28, "", "off"));
    await s.send(ask, [100, 70], [290, 70], 900); if (list) list.say("7f3: started").look("c5"); await charge(); if (list) list.say("7f3: paid").look("ok"); await s.wait(300);
    const lost = s.pill("paid", 290, 148); await lost.to(190, 148, 600); lost.look("no"); await lost.to(190, 214, 420); await s.wait(500); s.text(190, 184, "lost on the way", "small no"); await s.wait(500);
    await s.send(ask, [100, 70], [290, 70], 900); if (on) { list.look("c5"); await s.wait(500); const t = s.text(200, 34, "I know 7f3 already", "ok"); await s.wait(500); list.look("ok"); await s.send("paid", [290, 148], [110, 148], 800, "ok"); t.drop(); s.text(50, 160, "paid once", "ok"); } else { await charge(); await s.send("paid", [290, 148], [110, 148], 800, "ok"); s.text(50, 160, "paid twice", "no"); }
    await s.wait(300);
  },
  use: "Something must not happen twice, and the caller can't be sure that it has arrived: payments, orders, e-mails.",
  cost: "You have to save the key before the work, and the result after it. And everyone further down, such as the payment provider, has to get the key, too.",
  skip: "Twice does no harm anyway, such as reading something, or 'set the name to Maya'.",
  say: "The app makes up one key for each order, not for each press of 'Pay', and sends it with every try. The service first saves the key as 'started', and a key can only exist once. Then it charges, and passes the key on to the payment provider. If it crashes in between, the next try asks there with the same key, so nothing is charged twice. After that, every repeat gets the saved result.",
  ask: "Two requests with the same key arrive in the same millisecond. What happens?",
  ans: ["Both look, and neither finds anything. If looking is all you do, both of them charge.", "So don't look first. Insert the key, and the database lets only one of the two in. The other one waits for the result, or hears 'still working on it'."]
});

BASIC({
  id: "breaker", m: "Free places in the shop", at: 4300, box: [14, 216],
  a: ["Without it", "The service for ratings doesn't answer. Every page waits until its time limit, and new pages come faster than that. Soon no place is free, and the whole shop stands still."],
  b: ["With it", "After three failures the switch opens. Pages come without ratings, but at once. Later, one call tests if it's back."],
  async play(s, on) {
    s.node("caller", 36, 90, "Pages", 62); const shop = s.node("service", 172, 90, "Shop", 118, 104, 30), rate = s.node("service", 350, 90, "Ratings", 80).look("bad"); s.line(68, 90, 110, 90); const spots = s.n(6, i => [140 + i % 3 * 32, 84 + (i > 2) * 30]); spots.forEach(p => s.spot(...p, 10));
    const wire = s.line(232, 90, 307, 90, "", false), lever = new_(s), state = s.text(270, 60, on ? "closed" : "", "small"); const used = s.n(6, () => null); let lost = 0; const count = () => { const f = used.filter(x => !x).length; s.meter(`${f} of 6`, f ? "ok" : "no"); }; count();
    const enter = async () => { const d = s.dot(72, 90, "", 8), i = used.findIndex(x => !x); if (i < 0) { await d.to(104, 90, 200); d.look("no"); await d.to(60 + lost++ * 19, 206, 420); return null; } used[i] = d; count(); await d.to(...spots[i], 320); return [d, i]; };
    const leave = async ([d, i], look) => { d.look(look); used[i] = null; count(); await d.to(d.x, 178, 300); await d.fade(200); };
    if (!on) { lever.look("gone"); for (let i = 0; i < 10; i++) { const e = await enter(); if (e) { const w = s.dot(232, 90, "off", 5, true); w.to(300, 90, 420); } if (i === 5) shop.look("bad"); await s.wait(210); } s.text(172, 166, "all of them are waiting", "no small"); await s.wait(1500); return; }
    const three = []; for (let i = 0; i < 3; i++) { three.push(await enter()); s.dot(232, 90, "off", 5, true).to(300, 90, 420).then(d => d.drop()); await s.wait(160); } await s.wait(500); await Promise.all(three.map(e => leave(e, "no")));
    await lever.turn(-32); state.say("open").look("no small"); wire.look("thin");
    for (let i = 0; i < 6; i++) { const e = await enter(); await s.wait(60); leave(e, "ok"); await s.wait(170); } const note = s.text(172, 208, "pages without ratings, at once", "ok small"); await s.wait(700);
    rate.look(); state.say("one test").look("small"); await lever.turn(0); wire.look(); const t = s.dot(232, 90, "", 6, true); await t.to(305, 90, 420); t.look("ok"); await t.to(232, 90, 420); t.drop(); state.say("closed").look("ok small"); note.say("ratings are back");
    for (let i = 0; i < 2; i++) { const e = await enter(); await s.wait(120); leave(e, "ok"); } await s.wait(500);
    function new_(s) { const g = s.line(262, 90, 282, 90, "sw", false); g.turn = a => s.tween(260, t => { const from = a ? 0 : -32, d = from + (a - from) * t; g.el.firstChild.setAttribute("d", `M256 90L${256 + 28 * Math.cos(d * Math.PI / 180)} ${90 + 28 * Math.sin(d * Math.PI / 180)}`); }); g.look = c => { g.el.style.display = c === "gone" ? "none" : ""; }; g.el.firstChild.setAttribute("d", "M256 90L284 90"); return g; }
  },
  use: "You depend on something that can be slow or down, and there's something useful to show without it.",
  cost: "More things to set: after how many failures, and for how long? If it's too nervous, it switches off something that works.",
  skip: "There's no way to go on without it. Then a short time limit and an honest error are enough.",
  say: "The ratings get 200 milliseconds. If half of the last 20 calls have failed, I'd stop calling for 30 seconds, and show the page without them. Then one call tests it, which is called half-open. A slow service is worse than a dead one, because waiting uses up everything I have.",
  ask: "Why isn't a time limit enough?",
  ans: ["With a limit of two seconds and a hundred pages a second, 200 places are taken by waiting. With 200 milliseconds it's still 20, and every page is slower for nothing.", "The switch makes a failure cheap. And it leaves the broken service in peace, so it can recover."]
});

BASIC({
  id: "outbox", m: "Orders without an e-mail", at: 4700, box: [10, 226],
  a: ["First save, then send", "The order is saved. Then the app crashes, before it has sent the message. The customer never gets an e-mail."],
  b: ["Save both together", "The order and the message are saved in one step. A second program sends what's on the list, crash or no crash."],
  async play(s, on) {
    const app = s.node("service", 46, 70, "App", 70); s.node("store", 190, 88, "", 128, 110); s.text(190, 66, "Database"); s.node("queue", 342, on ? 190 : 70, "Queue", 92); const box = s.cell(190, 92, 112, 26, "", "off"), box2 = on && s.cell(190, 122, 112, 26, "", "off"); s.line(84, 70, 122, 70); if (!on) s.line(68, 48, 0, 0).el.innerHTML = '<path class="e" d="M60 47C90 14 280 14 326 46" marker-end="url(#br)"/>'; else { s.node("worker", 190, 196, "Sender", 88); s.line(190, 170, 190, 146, "", true); s.line(238, 194, 292, 191); }
    s.meter(0, "ok"); await s.wait(300);
    if (!on) { const p = s.pill("order 812", 122, 104); await p.to(190, 92, 700); p.drop(); box.say("order 812").look("ok"); s.meter(1, "no"); await s.wait(500); const m = s.pill("tell the queue", 74, 32); await s.wait(300); app.look("bad"); m.look("no"); const t = s.text(46, 116, "crash", "no"); await s.wait(900); await m.fade(400); await s.wait(500); app.look(); t.say("back again").look("small"); await s.wait(700); s.text(342, 116, "empty, for ever", "no small"); await s.wait(700); return; }
    const p = s.pill("order 812 + message", 104, 128); await p.to(190, 106, 800); p.drop(); box.say("order 812").look("ok"); box2.say("to send: 812").look("c2"); s.meter(1, "no"); await s.wait(500); app.look("bad"); const t = s.text(46, 116, "crash", "no"); await s.wait(900);
    const d = s.dot(190, 172, "job"); await d.to(190, 148, 350); await d.to(190, 172, 350); d.at(238, 194); await d.to(292, 191, 500); d.drop(); s.meter(0, "ok"); s.text(342, 232, "812", "ok"); box2.say("sent: 812").look("ok"); await s.wait(500); app.look(); t.say("back again").look("small"); await s.wait(600);
  },
  use: "You change something in the database, and another service has to hear about it for sure.",
  cost: "A message can go out twice, if the sender crashes right after sending. So the receiver has to recognise it by its number.",
  skip: "It doesn't matter if a message gets lost now and then, such as a statistic.",
  say: "I can't save to Postgres and send to the queue in one step. So I save the order and the message in one transaction, the message into a table called outbox. A small worker sends what's in there, and marks it as sent. It can happen twice, but never not at all.",
  ask: "Why not send the message first, and then save the order?",
  ans: ["Then it breaks the other way round. The message is out, and the order isn't saved. The customer gets an e-mail for an order that doesn't exist.", "Whichever comes first, a crash in between leaves one without the other. Only a single transaction prevents that."]
});

BASIC({
  id: "wal", m: "Money in total", at: 4300, box: [10, 226],
  a: ["Change it directly", "$30 goes from Ana to Ben. After the first half, the power fails. When it's back, the money is gone."],
  b: ["Write it down first", "The new amounts are in the log before anything changes. After the crash, the database reads the log and writes them again. Writing $70 twice does no harm."],
  async play(s, on) {
    const y = 178, ana = s.cell(110, y, 124, 58, "Ana: $100", "c5"), ben = s.cell(290, y, 124, 58, "Ben: $20", "c5"), dark = () => [ana, ben].forEach(c => c.look("gone")), light = () => [ana, ben].forEach(c => c.look("c5")); s.meter("$120", "ok");
    let log = null; if (on) { s.text(200, 74, "log", "small"); log = s.cell(200, 98, 250, 30, "", "off"); }
    const p = s.pill("$30 from Ana to Ben", 200, 32); await s.wait(900);
    if (on) { const c = s.pill("$30 from Ana to Ben", 200, 32); await c.to(200, 98, 500); c.drop(); log.say("Ana is $70, Ben is $50").look("c2"); await s.wait(700); }
    ana.say("Ana: $70").look("ok"); s.meter("$90", "no"); await s.wait(600); const t = s.pill("the power fails", 200, on ? 136 : 100, "no"); dark(); await s.wait(1300); t.say("it's back").look(""); light(); await s.wait(900);
    if (on) { t.say("what does the log say?"); t.el.querySelector("rect").setAttribute("width", 196); t.el.querySelector("rect").setAttribute("x", -98); log.look("ok"); await s.wait(1000); ben.say("Ben: $50").look("ok"); ana.look("ok"); s.meter("$120", "ok"); await s.wait(500); log.look("past"); t.drop(); } else { await s.wait(500); ana.look("no"); t.say("$30 is missing").look("no"); }
    p.look("off"); await s.wait(500);
  },
  use: "Several things have to change together, and a crash can come at any moment. Nearly every serious database does this.",
  cost: "Everything is written twice. It's still fast, because the log only ever grows at its end.",
  skip: "You're not building a database yourself. Then use one that does it for you.",
  say: "Postgres writes each change to its log first, and to the tables later. When it says 'saved', the log is on the disk. After a crash, it reads the log and repeats what's missing. The copies read the same log, so that's also how they keep up.",
  ask: "The database says 'saved', and a second later the power fails. The table on the disk hasn't been changed yet. Is the data lost?",
  ans: ["No. 'Saved' means that the log is on the disk, not the table.", "At the next start, the database goes through its log and repeats whatever is missing in the tables. Each page of a table notes how far it has got, so nothing is done twice."]
});
