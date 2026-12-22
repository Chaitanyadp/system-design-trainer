// The basics, group "Handle the load". How a file like this works is described in CLAUDE.md.
BASIC({
  id: "queue", m: "Orders lost", at: 3300, box: [34, 200],
  a: ["Without a queue", "Twelve orders arrive at once, and there's only room for three. The other nine are turned away."],
  b: ["With a queue", "The same twelve wait in line. The worker takes one after the other, and nobody is turned away."],
  async play(s, on) {
    s.node("caller", 46, 125, "Shop", 72); const w = s.node("worker", 346, 125, "Worker", 88, 58, 11); s.meter(0, on ? "ok" : "");
    const done = i => [304 + i % 6 * 16, 52 + (i > 5) * 17];
    if (!on) {
      s.line(84, 125, 266, 125); s.n(3, i => s.spot(282, 101 + i * 24)); let lost = 0;
      const d = await s.all(s.n(12), 45, async i => {
        const x = s.dot(88, 125); if (i < 3) return x.to(282, 101 + i * 24, 620);
        await x.to(256 - i % 3 * 7, 125 + (i * 7 % 5 - 2) * 10, 640); x.look("no"); s.meter(++lost, "no"); await x.to(98 + (i - 3) * 18, 218, 420); return x;
      });
      for (const i of [0, 1, 2]) { await d[i].to(346, 138, 260); w.look("hit"); await s.wait(260); w.look(); d[i].look("ok"); await d[i].to(...done(i), 260); }
      return;
    }
    s.node("queue", 190, 125, "", 186, 42); s.line(84, 125, 96, 125); s.line(284, 125, 300, 125);
    const d = await s.all(s.n(12), 45, i => s.dot(88, 125).to(266 - i * 14, 125, 640));
    for (const [i, x] of d.entries()) {
      d.slice(i + 1).forEach((e, j) => e.to(266 - j * 14, 125, 200)); await x.to(346, 138, 200); w.look("hit"); await s.wait(170); w.look(); x.look("ok"); x.to(...done(i), 260);
    }
    await s.wait(300);
  },
  use: "Work comes in bursts, and nobody has to see the result at once: e-mails, invoices, preview pictures.",
  cost: "The result comes later. And the same job can come twice, so the worker has to be able to deal with that.",
  skip: "Someone is waiting for the answer. Or more work arrives all day long than you can do, because then the line only grows.",
  say: "I'd put a queue in between. It takes the burst, and the workers empty it at their own speed. The price is a delay, so I'd watch how old the oldest job is.",
  ask: "The queue gets longer all day, every day. What does that tell you?",
  ans: ["More work arrives than the workers can do. A queue helps with bursts, but not with too much work.", "So add workers, make each job cheaper, or let less in. And decide which jobs may be dropped when they're too old."]
});

BASIC({
  id: "balancer", m: "Requests that failed", at: 3150, box: [6, 238],
  a: ["One server", "It's fine until the rush comes. Then it goes down, and takes everyone with it."],
  b: ["A load balancer and three servers", "Each server gets a part. When one fails, the next requests go to the other two."],
  async play(s, on) {
    s.node("caller", 40, 125, "People", 68); let failed = 0; s.meter(0, "ok");
    const server = (x, y) => { const n = s.node("service", x, y, "Server", 104, 56, 11), spots = s.n(5, i => [x - 36 + i * 18, y + 13]); spots.forEach(p => s.spot(...p, 7.5)); return { n, x, y, spots, in: [], down: false }; };
    const all = on ? [server(340, 42), server(340, 125), server(340, 208)] : [server(320, 125)];
    if (on) { s.node("service", 164, 125, ["Load", "balancer"], 96, 52); s.line(76, 125, 114, 125); for (const v of all) s.line(214, 125 + (v.y - 125) / 6, 286, v.y); } else s.line(76, 125, 266, 125);
    const lose = d => { d.look("no"); s.meter(++failed, "no"); }, fall = v => { v.down = true; v.n.look("bad"); v.in.forEach(d => d && lose(d)); };
    const at = [0, 400, 800, 1200, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400, 2500, 2600]; let turn = 0;
    const rest = on ? s.wait(2660).then(() => fall(all[1])) : null;
    await Promise.all(at.map(async t => {
      if (t) await s.wait(t); const d = s.dot(78, 125);
      if (on) { await d.to(116, 125, 200); d.at(212, 125); }
      const up = all.filter(v => !v.down), v = up.length ? up[turn++ % up.length] : all[0]; await d.to(v.x - 58, v.y, on ? 260 : 460);
      if (v.down) { lose(d); return d.to(v.x - 80 - failed * 14, 212, 360); }
      const p = v.in.findIndex(x => !x) + 1 || v.in.length + 1; if (p > 5) { fall(v); lose(d); return d.to(v.x - 80 - failed * 14, 212, 360); }
      v.in[p - 1] = d; await d.to(...v.spots[p - 1], 120); await s.wait(780); if (v.down) return; v.in[p - 1] = null; d.look("ok"); await d.fade(260);
    })); await rest;
  },
  use: "One server isn't enough, or it must not take everyone with it when it fails. So nearly always.",
  cost: "The servers may not remember anything about a person, or the next request lands where nobody knows them. And the balancer itself needs a second one.",
  skip: "One small server is enough, and a few minutes without it don't hurt anyone.",
  say: "I'd run at least three copies of the service behind a load balancer. It asks each of them every few seconds whether it's healthy. When one dies, a few requests fail until the balancer notices, so the app sends those again if that's safe. Before an update, a copy gets no new requests, and nobody notices. That only works if sessions are kept in Redis, and not in the server.",
  ask: "Three servers, each of them 80% busy. One fails. What happens?",
  ans: ["Its work goes to the other two, and they'd need 120%. So they go down as well, one after the other.", "So I plan with one less. At 66% each, the other two would be at 100%, and a full server is a slow server. So at the peak, I'd keep each of the three near 50%."]
});

BASIC({
  id: "backpressure", m: "Rows that never got saved", at: 2700, box: [42, 190],
  a: ["Without it", "The import reads faster than the database can write. What's waiting fills the memory, until the program dies."],
  b: ["With it", "When the memory is nearly full, the import hears 'slower', and waits. Nothing is lost."],
  async play(s, on) {
    const src = s.node("service", 46, 125, "Import", 76); const db = s.node("store", 354, 125, "Database", 84, 48); s.meter(0, "ok");
    s.line(86, 125, 114, 125); s.line(290, 125, 310, 125); const x = i => 278 - i * 22, cells = s.n(8, i => s.cell(x(i), 125, 20, 30)); s.text(202, 96, "memory", "small");
    const buf = []; let made = 0, pace = 150, dead = false, done = 0, gone = false;
    const settle = () => buf.forEach((d, i) => d.to(x(i), 125, 150));
    const send = async () => {
      while (made < 12 && !dead) {
        made++; const d = s.dot(88, 125), i = buf.length; buf.push(d); d.to(x(Math.min(i, 8)), 125, 240);
        if (!on && buf.length > 8) { await s.wait(240); dead = true; src.look("bad"); cells.forEach(c => c.look("no")); s.meter(buf.length, "no"); buf.forEach((e, j) => { e.look("no"); e.to(x(j) + (j % 2 ? 5 : -5), 188 + j % 3 * 14, 420); }); return; }
        if (on && buf.length >= 6 && !gone) { gone = true; await s.wait(200); src.look("touch"); await s.send("slower", [202, 70], [60, 86], 700); pace = 560; }
        await s.wait(pace);
      }
      src.look();
    };
    const take = async () => { await s.wait(500); while (!dead && (made < 12 || buf.length)) { const d = buf.shift(); if (d) { settle(); await d.to(354, 128, 190); if (dead) return; db.look("hit"); d.look("ok"); d.to(319 + done % 6 * 14, 62 + (done > 5) * 16, 260); done++; } await s.wait(330); db.look(); } };
    await Promise.all([send(), take()]); await s.wait(500);
  },
  use: "Something fast feeds something slow: an import, a stream of events, many agents that call one model.",
  cost: "The waiting moves to the front. So the sender needs something sensible to do: wait, slow down, or say 'try again later'.",
  skip: "The sender can't slow down, such as a sensor. Then decide what may be dropped, and count it.",
  say: "Every buffer gets a limit. When it's nearly full, the sender hears 'not now' and slows down. I'd rather be a bit slower at the front than lose everything in the middle.",
  ask: "Why don't you simply make the memory larger?",
  ans: ["Because then it only takes longer until it's full. If the sender is always faster, every buffer is too small.", "A long buffer also hides the problem. What comes out is minutes old, and when the program dies, everything in it is gone."]
});

BASIC({
  id: "cache", m: "Questions to the database", at: 4700, box: [54, 180],
  a: ["Without a cache", "Eight people look at the same price, one after the other. The database has to answer eight times."],
  b: ["With a cache", "The first one asks the database, and the next ones get the copy. When the price changes, two people still see the old one, until the copy runs out."],
  async play(s, on) {
    s.node("service", 46, 92, "Shop", 72); const db = s.node("store", 350, 92, "Database", 88, 48), price = s.text(350, 142, "price: $5"); let asked = 0, seen = 0; s.meter(0, "ok");
    const query = () => { db.look("hit"); s.meter(++asked, asked > 2 ? "no" : "ok"); }, shows = (v, c = "ok") => s.cell(45 + seen++ * 44, 208, 38, 28, v, c); s.text(18, 180, "what people see", "small l");
    if (!on) {
      s.line(84, 92, 302, 92);
      for (let i = 0; i < 8; i++) { if (i === 5) price.say("price: $6").look("now"); const d = s.dot(88, 92, "", 7, true); await d.to(350, 92, 320); query(); await s.wait(150); db.look(); d.look("ok"); await d.to(88, 92, 320); d.drop(); shows(i < 5 ? "$5" : "$6"); }
      return;
    }
    const c = s.node("store", 196, 92, "Cache", 84, 48), copy = s.text(196, 142, "empty", "small"); s.line(84, 92, 150, 92); s.line(240, 92, 302, 92);
    const miss = async v => { const d = s.dot(88, 92, "", 7, true); await d.to(196, 92, 260); await d.to(350, 92, 330); query(); await s.wait(200); db.look(); d.look("ok"); await d.to(196, 92, 330); copy.say("price: " + v).look(); c.look("hit"); await d.to(88, 92, 260); c.look(); d.drop(); shows(v); };
    const hit = async old => { const d = s.dot(88, 92, "", 7, true); await d.to(196, 92, 230); c.look("hit"); d.look(old ? "no" : "ok"); await d.to(88, 92, 230); c.look(); d.drop(); shows("$5", old ? "no" : "ok"); };
    await miss("$5"); for (let i = 0; i < 4; i++) await hit(); price.say("price: $6").look("now"); await s.wait(400); copy.say("still $5").look("no"); await hit(true); await hit(true);
    copy.say("too old, gone").look("small"); await s.wait(500); await miss("$6");
  },
  use: "The same thing is read far more often than it changes: a product page, a profile, a popular post.",
  cost: "The copy can be out of date. So you have to decide how old it may get, and who removes it when something changes.",
  skip: "Every question is different. Or an old value does harm, such as the balance of an account.",
  say: "I'd keep the result in Redis for 60 seconds, so most readers never reach the database. When the price changes, I delete the copy as well. If that delete gets lost, somebody sees the old price for a minute at most. At the checkout I always ask the database.",
  ask: "What happens when Redis is down?",
  ans: ["The app asks the database directly, so it still works. But the database now gets all the questions that the cache used to answer.", "So I'd limit how many go through at the same time, and I'd have tried it out before. If you can't live without your cache anymore, it has become a second database."]
});

BASIC({
  id: "flight", m: "Questions to the database", at: 1750, box: [64, 126],
  a: ["Everyone asks", "A popular entry has just run out. Nine requests notice it at the same moment, and all nine ask the database."],
  b: ["One asks for all", "The first one goes. The other eight wait for its answer, and share it."],
  async play(s, on) {
    const c = s.node("store", 166, 125, "Cache", 84, 48), db = s.node("store", 350, 125, "Database", 88, 48), copy = s.text(166, 175, "run out", "no small"); s.line(212, 125, 302, 125); s.meter(0, "ok");
    const place = i => [92 - Math.floor(i / 3) * 20, 105 + i % 3 * 20], d = s.n(9, i => s.dot(-10, place(i)[1], "", 7, true)); await s.all(d, 25, (x, i) => x.to(...place(i), 600));
    if (on) {
      d.slice(1).forEach(x => x.look("off")); await d[0].to(166, 125, 200); await d[0].to(350, 125, 420); s.meter(1, "ok"); db.look("hit"); await s.wait(500); db.look(); d[0].look("ok"); await d[0].to(166, 125, 420);
    } else {
      await s.all(d, 40, async (x, i) => { await x.to(166, 125, 200); await x.to(270 + i % 3 * 14, 95 + Math.floor(i / 3) * 30, 420); s.meter(i + 1, "no"); }); db.look("bad"); await s.wait(1900); db.look();
      await s.all(d, 60, async x => { x.look("ok"); await x.to(166, 125, 420); });
    }
    copy.say("fresh again").look("ok small"); c.look("hit"); await s.wait(250); c.look();
    await s.all(d, 30, async (x, i) => { x.look("ok"); await x.to(...place(i), 300); });
  },
  use: "An entry in the cache is popular, and expensive to work out.",
  cost: "If the one that went fails, the others have waited for nothing. So the waiting has a limit, and then the next one goes.",
  skip: "The question is cheap, or hardly ever asked twice at the same time.",
  say: "When a popular entry runs out, all requests would ask the database at the same moment. So the first one takes a short lock and works it out. The others wait for its result, or get the old value for a few seconds longer. The rush itself is called a cache stampede.",
  ask: "Thousands of entries were saved in the same second, so they all run out in the same second. What now?",
  ans: ["One flight for each entry doesn't help, because they're all different.", "So give each entry a slightly different lifetime, such as 60 seconds plus or minus ten. Then they run out one after the other."]
});

BASIC({
  id: "push", m: "Trips over the network", at: 3700, box: [22, 196],
  a: ["Asking again and again", "The phone asks every second, and mostly there's nothing. When there is something, it still has to wait for the next question."],
  b: ["One open line", "The phone keeps a line open. When there's something new, the server sends it at once."],
  async play(s, on) {
    s.node("caller", 50, 95, "Phone", 78); const sv = s.node("service", 346, 95, "Server", 84); let trips = 0; s.meter(0, "ok"); s.line(92, 95, 300, 95, on ? "open" : "", !on);
    s.text(200, 158, on ? "nothing to say, so it's quiet" : "what the phone hears", "small"); const news = 3000, end = 4300;
    const fresh = s.wait(news).then(() => { sv.look("touch"); return s.pill("new message", 330, 45); });
    if (on) { await fresh.then(async p => { await s.wait(120); s.meter(1, "ok"); await p.to(66, 45, 520); p.look("ok"); sv.look(); }); await s.wait(end - 3640); return; }
    for (let i = 0; i < 5; i++) {
      const d = s.dot(96, 95), has = i === 4; await d.to(300, 95, 260); s.meter(++trips, "no"); d.look(has ? "ok" : "off"); if (has) { const p = await fresh; p.to(66, 45, 260); p.look("ok"); sv.look(); }
      await d.to(96, 95, 260); s.meter(++trips, "no"); d.drop(); s.cell(80 + i * 60, 192, 50, 28, has ? "new" : "no", has ? "ok" : "off"); if (!has) await s.wait(360);
    }
  },
  use: "News has to arrive within a second or so, and you never know when: a chat, a taxi, an answer that's being written.",
  cost: "The server has to keep every line open, and remember who is on it. When it restarts, everyone connects again at once.",
  skip: "Once a minute is fast enough. Asking is simpler, and nobody has to remember anything.",
  say: "For a chat I'd use a WebSocket, because both sides talk. For a model's answer, server-sent events are enough, because only the server talks. And after every break the phone asks what it has missed, because an open line is no promise.",
  ask: "The line breaks for ten seconds. How does the phone get what was sent in between?",
  ans: ["Not over the line, because what was sent is gone. So every message has a number, and it's in the database as well.", "When the phone is back, it says 'my last one was 1042', and gets everything after that. The line is only there for speed. The database is the truth."]
});

BASIC({
  id: "little", m: "Requests turned away", at: 3900, box: [22, 196],
  a: ["Five a second, so five places", "One request comes every 0.2 seconds, and stays for three seconds. After one second all five places are taken, and two of every three requests are turned away."],
  b: ["Five a second, times three seconds", "The same requests, but with 15 places. When the sixteenth comes, the first one is just leaving. So everybody fits, as long as they come this evenly."],
  async play(s, on) {
    const stay = 2910, n = 30, // a little less than three seconds, so that nobody arrives in the instant when another one leaves
      places = s.n(on ? 15 : 5, i => [160 + i % 5 * 26, (on ? 82 : 118) + Math.floor(i / 5) * 36]), used = []; let lost = 0, done = 0; s.meter(0, "ok");
    s.node("caller", 40, 118, "People", 68); s.node("service", 212, 118, "", 176, 128); s.text(212, 46, "your service", "small"); s.line(76, 118, 120, 118); s.line(302, 118, 328, 118); places.forEach(p => s.spot(...p)); const out = s.text(394, 123, "0 done", "small r");
    s.text(40, 164, "5 a second", "small"); s.text(256, 206, on ? "5 a second × 3 seconds = 15 places" : "5 a second, so 5 places?", "small");
    await s.all(s.n(n), 200, async () => {
      const i = places.findIndex((_, k) => !used[k]), d = s.dot(80, 118, "", i < 0 ? 6 : 7);
      if (i < 0) { const k = lost++; await d.to(112, 118, 120); d.look("no"); s.meter(lost, "no"); await d.to(14 + k % 10 * 12, 190 + (k > 9) * 14, 360); return; }
      used[i] = true; d.to(...places[i], 150); await s.wait(stay); used[i] = false; d.look("ok"); await d.to(328, 118, 200); d.drop(); out.say(++done + " done");
    });
  },
  use: "You want to know how many workers, connections or open requests you need.",
  cost: "It's an average. People don't come evenly, so an average of 15 is more than 20 now and then. Plan with the busiest minute, and leave some room.",
  skip: "More comes in than gets done. Then the number never settles down, it only grows.",
  say: "Little's law says: the average number inside is how many come in a second, times how long each one stays. 100 calls a second to a model that takes 8 seconds are 800 open calls. So I need async code, and a connection pool with room for more than 800. The provider usually counts by the minute instead: 6,000 calls, and all their tokens.",
  ask: "Your database allows 100 connections, and each request holds one for 50 milliseconds. How many requests a second can you serve at most?",
  ans: ["2,000. 50 milliseconds fit into a second 20 times, so one connection serves 20 requests a second, and 100 of them serve 2,000.", "If a slow query suddenly holds them for half a second, it's only 200. That's how one slow query takes down a whole app."]
});
