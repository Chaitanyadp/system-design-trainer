// The basics, group "Store and find"
BASIC({
  id: "index", m: "Places it looked at", at: 2500, box: [14, 218],
  a: ["Without an index", "The rows are in no useful order. So the database has to look at all 60. Even after it has found Maya, there could be a second one."],
  b: ["With an index", "A sorted tree says where to go. Three steps down, and there's Maya."],
  async play(s, on) {
    s.meter(0, "ok"); s.pill("Where's Maya?", 200, 34); let seen = 0; const look = () => s.meter(++seen, seen > 9 ? "no" : "ok");
    if (!on) {
      const c = s.n(60, i => s.cell(35 + i % 10 * 36.7, 76 + Math.floor(i / 10) * 27, 31, 21));
      for (let i = 0; i < 60; i++) { c[i].look(i === 46 ? "ok" : "c5"); if (i === 46) c[i].say("M"); look(); await s.wait(62); if (i !== 46) c[i].look("past"); } return;
    }
    const lv = [[["A to Z", 200, 80, 84]], [["A to G", 72, 128, 84], ["H to P", 200, 128, 84], ["Q to Z", 328, 128, 84]], [["H I J", 112, 176, 72], ["K L M", 200, 176, 72], ["N O P", 288, 176, 72]]];
    s.n(3, i => s.line(200, 91, 72 + i * 128, 116, "", false)); s.n(3, i => s.line(200, 139, 112 + i * 88, 164, "", false)); const cells = lv.map(l => l.map(([t, x, y, w]) => s.cell(x, y, w, 24, t)));
    const d = s.dot(200, 56); await s.wait(400);
    for (const [k, i] of [[0, 0], [1, 1], [2, 1]]) { await d.to(lv[k][i][1] - lv[k][i][3] / 2 - 10, lv[k][i][2], 420); cells[k][i].look("c5"); look(); await s.wait(520); }
    s.line(200, 188, 200, 206); await d.to(156, 218, 420); look(); d.look("ok"); s.cell(200, 218, 64, 24, "Maya", "ok"); await s.wait(500);
  },
  use: "You often look for rows by the same column, and only want a few of them.",
  cost: "Every new row has to be put into the tree, too. So each index makes writing slower, and takes space.",
  skip: "The table is small, or you want most of its rows anyway.",
  say: "This query asks for one customer's orders, newest first, on every page view. So I'd add an index on customer and date, in that order. With a million rows, that's about four looks to the newest order, and the others come right after it. Without the index, the database reads the whole table.",
  ask: "There's an index on customer and date. Does it help to find all orders from last Monday?",
  ans: ["Hardly. The tree is sorted by customer first, so last Monday's orders are spread all over it.", "It's like a phone book: sorted by last name, it doesn't help you find everyone whose first name is Maya. That question needs an index that starts with the date."]
});

BASIC({
  id: "replica", m: "Longest line", at: 2300, box: [4, 236],
  a: ["One database", "Reads and changes all go to one machine, and stand in one line."],
  b: ["One main database, two copies", "Changes go to the main one, which passes them on. Reads go to the copies. For a moment, a copy is behind."],
  async play(s, on) {
    s.node("service", 40, 122, "Shop", 66); let most = 0; const line = n => { if (n > most) s.meter(most = n, n > 4 ? "no" : "ok"); }; s.meter(0, "ok");
    const make = (x, y, t, v) => ({ n: s.node("store", x, y, t, 80, 46), x, y, q: [], v: s.text(x, y + 39, v, "small") });
    const db = on ? [make(338, 32, "Main", "name: Mia"), make(338, 112, "Copy", "name: Mia"), make(338, 192, "Copy", "name: Mia")] : [make(338, 116, "Database", "name: Mia")];
    for (const b of db) s.line(75, on ? 122 + (b.y - 122) / 9 : 122, 294, on ? b.y : 122);
    const spot = (b, i) => [282 - i * 16, on ? b.y + (122 - b.y) * i * 16 / 300 : 122]; let left = 13, t = 0;
    const serve = async b => { while (left > 0 || b.q.length) { const d = b.q[0]; if (!d) { await s.wait(60); continue; } await d.to(b.x, b.y, 130); b.n.look("hit"); await s.wait(230); b.n.look(); b.q.shift(); b.q.forEach((e, i) => e.to(...spot(b, i), 110));
        if (d.write) { b.v.say("name: Maya").look("ok"); if (on) for (const c of db.slice(1)) { const m = s.dot(b.x + 52, b.y + 6, "job", 5); m.to(c.x + 52, c.y, c === db[1] ? 900 : 1400).then(() => { m.drop(); c.v.say("name: Maya").look("ok"); }); } }
        if (on && !d.write && b.v.el.textContent.endsWith("Mia") && db[0].v.el.textContent.endsWith("Maya")) { const p = s.pill("still Mia", 200, b.y + 26, "no"); s.wait(1300).then(() => p.drop()); }
        d.look("ok"); d.fade(200); } };
    const arrive = async i => { const w = i === 4, d = s.dot(78, 122, w ? "job" : "", 7, true), b = on ? w ? db[0] : db[1 + t++ % 2] : db[0]; d.write = w; b.q.push(d); left--; line(b.q.length); await d.to(...spot(b, b.q.length - 1), 380); };
    await Promise.all([s.all(s.n(13), 150, arrive), ...db.map(serve)]); await s.wait(400);
  },
  use: "People read much more than they write.",
  cost: "A copy is a moment behind. Someone changes their name, loads the page again, and sees the old one.",
  skip: "It's the writing that's too much. Every copy has to do all the writes as well, so more copies don't help.",
  say: "We read ten times more than we write. So I'd send reads to copies, called read replicas, and changes to the main database. For a few seconds after someone has saved something, their own reads go to the main one, so they see what they just did. And a copy that's further behind than that gets no reads until it has caught up.",
  ask: "The main database fails, and a copy takes over. What can be lost?",
  ans: ["The last changes that hadn't reached the copy yet. Usually that's less than a second.", "If that's too much, as with money, a change only counts as saved when a copy has it, too. That makes every write a little slower."]
});

BASIC({
  id: "shard", m: "Customers on the fullest machine", at: 4200, box: [2, 244],
  a: ["One machine", "Every customer is on the same machine. One day it's full, and there's no larger one."],
  b: ["Four machines, split by name", "Here the first letter decides. A real system takes a hash of the customer number, because names aren't spread evenly. But 'how many are there?' has to go to all four."],
  async play(s, on) {
    s.node("service", 42, 122, "Shop", 68); s.meter(0, "ok"); const names = [..."KATBSDHPWEMN"], group = c => c < "G" ? 0 : c < "N" ? 1 : c < "T" ? 2 : 3, look = ["c1", "c2", "c3", "c4"]; let most = 0; const max = n => { if (n > most) s.meter(most = n, n > 8 ? "no" : "ok"); };
    if (!on) {
      const db = s.node("store", 322, 122, "", 120, 156); s.text(322, 80, "Database"); s.line(80, 122, 258, 122); let k = 0; const at = i => [289 + i % 3 * 33, 184 - Math.floor(i / 3) * 27];
      for (const c of names) { const d = s.cell(82, 122, 26, 22, c, "c5", 2), i = k++; d.to(...at(i), 420).then(() => { max(i + 1); if (i === 8) db.look("bad"); }); await s.wait(300); }
      await s.wait(500); s.text(322, 222, "no room left", "no"); return;
    }
    const y = i => 34 + i * 59, box = s.n(4, i => { s.node("store", 326, y(i), "", 132, 48); s.text(231, y(i) + 5, ["A to F", "G to M", "N to S", "T to Z"][i], "small"); s.line(80, 122 + (y(i) - 122) / 8, 204, y(i)); return []; });
    for (const c of names) { const g = group(c), i = box[g].length, d = s.cell(82, 122, 26, 22, c, look[g], 2); box[g].push(d); d.to(281 + i * 30, y(g) + 4, 460).then(() => max(i + 1)); await s.wait(300); }
    await s.wait(500); const p = s.pill("how many are there?", 92, 228); await s.wait(700); await Promise.all(s.n(4, async i => { const d = s.dot(80, 122, "", 7, true); await d.to(262, y(i), 480); await s.wait(200); d.look("ok"); await d.to(80, 122, 480); d.drop(); })); p.say("4 + 3 + 3 + 2 = 12").look("ok"); await s.wait(300);
  },
  use: "The data or the writes don't fit on one machine anymore, not even on a large one.",
  cost: "Everything that touches several machines gets slow and hard. And it's difficult to change the key later.",
  skip: "A larger machine, an index or read copies would do. For a long time, they nearly always do.",
  say: "I'd split by customer, because almost every question is about one customer, so it stays on one machine. A hash of the customer number decides which one, so the machines fill evenly. I'd start with many small parts on a few machines. Then growing means moving parts, and not cutting them again.",
  ask: "You split orders by month, and each month has its own machine. What goes wrong?",
  ans: ["All new orders go to the machine of the current month. The others have nothing to do.", "The key has to spread the work, not only the data. Splitting by customer does both, unless one customer is huge."]
});

BASIC({
  id: "ring", m: "Keys that have to move", at: 5200, box: [2, 246],
  a: ["Key number modulo servers", "With three servers, key 5 is on server 5 modulo 3. Then there are four, the sum comes out differently, and three of every four keys have to move."],
  b: ["A ring", "Each key belongs to the next server clockwise. The new one only takes over the keys right before its two places."],
  async play(s, on) {
    s.meter("0 of 24", "ok"); let moved = 0; const move = () => s.meter(`${++moved} of 24`, moved > 8 ? "no" : "ok"), look = i => "c" + (i + 1), news = s.text(200, 18, "three servers");
    if (!on) {
      const k = s.n(24, i => s.cell(42 + i % 8 * 45, 104 + Math.floor(i / 8) * 40, 36, 28, String(i % 3 + 1), look(i % 3))); const sv = s.n(3, i => s.cell(110 + i * 60, 56, 44, 28, String(i + 1), look(i))); await s.wait(1500);
      news.say("a fourth one joins"); s.cell(290, 56, 44, 28, "4", look(3)); await s.wait(900);
      for (let i = 0; i < 24; i++) { if (i % 3 !== i % 4) { const c = k[i], y = c.y; c.look(look(i % 4)).say(String(i % 4 + 1)); move(); await c.to(c.x, y - 7, 70); await c.to(c.x, y, 70); } else await s.wait(60); }
      return;
    }
    const cx = 200, cy = 138, R = 74, pt = (a, r = R) => [cx + r * Math.sin(a * Math.PI / 12), cy - r * Math.cos(a * Math.PI / 12)]; // 24 keys, one per hour
    s.line(0, 0, 0, 0, "", false).el.innerHTML = `<circle class="e" cx="${cx}" cy="${cy}" r="${R}"/>`;
    const at = [[4, 0], [8, 1], [12, 2], [16, 0], [20, 1], [24, 2]], owner = (h, l) => l.filter(([a]) => a >= h).sort((x, y) => x[0] - y[0])[0][1], mark = ([a, o]) => s.cell(...pt(a, 97), 26, 22, String(o + 1), look(o));
    const own = s.n(24, i => owner(i + 1, at)), d = own.map((o, i) => { const e = s.cell(...pt(i + 1 - .5), 15, 15, "", look(o), 2); return e; }); at.forEach(mark); await s.wait(1500);
    news.say("a fourth one joins"); const more = [[11, 3], [19, 3]]; more.forEach(([a, o]) => mark([a - .35, o])); await s.wait(900); const now = [...at, ...more];
    for (let i = 0; i < 24; i++) { const o = owner(i + 1, now); if (o !== own[i]) { d[i].look(look(o)); move(); const [x, y] = [d[i].x, d[i].y]; await d[i].to(...pt(i + .5, R + 9), 110); await d[i].to(x, y, 110); } else await s.wait(50); }
  },
  use: "Servers come and go, and moving data is expensive: caches, or stores with many machines.",
  cost: "It's harder to understand than a table. And chance isn't fair, so every server needs many places on the ring.",
  skip: "There are only a few servers, and they hardly ever change. A small table that says who has what is simpler.",
  say: "With 'hash modulo number of servers', one more server moves most of the keys, so most of the cache is useless at once. On a ring, the new server takes about its fair share, and everything else stays. I'd give each server a hundred places, called virtual nodes, so that the shares are nearly even.",
  ask: "Each server has just one place on the ring, and one of them fails. Who gets its keys?",
  ans: ["All of them go to the next server on the ring. It suddenly has twice the work, and may be the next one to fail.", "With a hundred places for each server, the keys of the failed one are spread over all the others."]
});

BASIC({
  id: "bloom", m: "Questions to the database", at: 5000, box: [14, 218],
  a: ["Always ask the database", "Four people each want a user name. Every time, the database has to look whether it's taken."],
  b: ["Ask the filter first", "Each name points to three bits. If one of them is 0, nobody has that name. Only when all three are 1 does the database have to look."],
  async play(s, on) {
    const names = [["maya92", [3, 6, 9], "free"], ["leo", [1, 4, 10], "free"], ["kim", [1, 7, 12], "taken"], ["omar7", [2, 5, 9], "free"]]; let asked = 0; s.meter(0, "ok"); const y = on ? 192 : 120;
    s.node("store", 346, y, "Database", 90, 48); s.line(on ? 150 : 116, y, 296, y); const ask = () => s.meter(++asked, asked > 1 ? "no" : "ok");
    if (!on) { for (const [n, , a] of names) { const p = s.pill(n, 70, y); await s.wait(300); const d = s.dot(118, y, "", 7, true); await d.to(340, y, 420); ask(); await s.wait(350); d.look("ok"); await d.to(118, y, 420); d.drop(); p.say(a).look(a === "free" ? "ok" : "no"); await s.wait(500); p.drop(); } s.text(200, 60, "all four had to go to the database", "no"); return; }
    const set = [1, 3, 4, 7, 9, 12], x = i => 24 + i * 27, bit = s.n(14, i => s.cell(x(i), 50, 23, 26, set.includes(i) ? "1" : "0", set.includes(i) ? "" : "off"));
    for (const [n, bits, a] of names) {
      const p = s.pill(n, 90, 120); await s.wait(350); const l = bits.map(i => s.line(90, 104, x(i), 65, "thin")); await s.wait(250); bits.forEach(i => bit[i].look(set.includes(i) ? "c1" : "no")); await s.wait(900);
      if (bits.some(i => !set.includes(i))) { p.look("ok"); const t = s.text(230, 125, "one 0: surely free"); await s.wait(900); t.drop(); }
      else { const t = s.text(230, 125, "all 1: perhaps taken"); await p.to(90, y, 400); const d = s.dot(152, y, "", 7, true); await d.to(340, y, 420); ask(); await s.wait(400); d.look("ok"); await d.to(152, y, 420); d.drop(); p.say(a).look("no"); await s.wait(700); t.drop(); }
      l.forEach(e => e.drop()); bits.forEach(i => bit[i].look(set.includes(i) ? "" : "off")); p.drop();
    }
    s.text(200, 125, "three of four never reached the database", "ok");
  },
  use: "Most answers are 'no', and finding that out is expensive: has the crawler seen this page, is this key in that file?",
  cost: "Sometimes it says 'perhaps', and the answer is no. And you can't take a name out again, because its bits may belong to others, too.",
  skip: "The whole list fits into memory. Then a normal set gives you a clear answer.",
  say: "Before I go to disk, I'd ask a Bloom filter. Its 'no' is always right. For about one in a hundred things that it has never seen, it says 'perhaps' by mistake, so after a 'perhaps' I look it up. That takes ten bits for each entry, so a billion entries need a bit more than one gigabyte.",
  ask: "For a page that the crawler has never seen, the filter says 'perhaps'. What happens if you simply believe it?",
  ans: ["The crawler skips a page that it should have fetched, and nobody notices.", "So either that's fine for one page in a hundred, or you look it up for every 'perhaps'. It can't happen the other way round: a page it has seen never gets a 'no'."]
});

BASIC({
  id: "log", m: "Messages the new reader gets", at: 5200, box: [6, 230],
  a: ["A queue", "Each message goes to one reader, and then it's gone. The statistics come later, and find nothing."],
  b: ["A log with bookmarks", "Messages stay in a numbered list, and each reader has a bookmark of its own. So the statistics can start at number 1."],
  async play(s, on) {
    const x = i => 64 + i * 39, y = 112; s.meter(0, ""); s.text(200, 78, on ? "the log" : "the queue", "small"); s.cell(200, y, 330, 46, "", "off", 0); const inv = s.node("worker", 90, 196, "Invoices", 88, 40), cells = [];
    const mark = (c, dx) => { const g = s.line(0, 0, 0, 0, "", false); g.el.innerHTML = '<path class="bm" d="M-7 -12H7V6L0 0L-7 6Z"/>'; g.at(x(-.7) + dx, y + 34); g.el.firstChild.setAttribute("class", "bm " + c); g.go = i => g.to(x(i) + dx, y + 34, 130); return g; }, bm = on && mark("one", -8);
    const write = s.all(s.n(8), 420, async i => { const c = cells[i] = s.cell(x(i), 30, 31, 28, String(i + 1), "c5", 2); await c.to(x(i), y, 320); });
    const read = (async () => { await s.wait(700); for (let i = 0; i < 8; i++) { inv.look("hit"); if (on) { cells[i].look("ok"); await s.wait(130); bm.go(i); await s.wait(130); } else { await cells[i].to(90, 176, 260); cells[i].drop(); } inv.look(); await s.wait(170); } })();
    await Promise.all([write, read]); await s.wait(500); const st = s.node("worker", 310, 196, "Statistics", 96, 40); s.text(310, 232, "new since today", "small"); st.look("touch"); await s.wait(700);
    if (!on) { s.text(200, y + 5, "empty", "no"); s.meter(0, "no"); await s.wait(700); return; }
    const two = mark("two", 8); await s.wait(300); for (let i = 0; i < 8; i++) { st.look("hit"); cells[i].look("c2"); s.meter(i + 1, "ok"); await s.wait(130); two.go(i); await s.wait(130); } st.look(); await s.wait(300);
  },
  use: "Several readers need the same messages, or you want to read them again: after a bug, or for a new service.",
  cost: "The list takes space, so old messages have to go some day. A large log is split into partitions, and the order only holds inside one of them. To keep it, each partition has just one reader from each service. So ten partitions mean at most ten readers.",
  skip: "Each job has to be done once, by anybody, and then it's over. A queue is simpler for that. Any number of workers can take from it, and one stuck job doesn't hold up the others.",
  say: "For jobs I'd use a queue, such as RabbitMQ. For news that several services need, I'd use a log, such as Kafka. The messages stay for some days, and each service keeps its own bookmark, called an offset. After a bug I can move it back, and a new service can start with the oldest message that's still there. With a queue for each service, it would get nothing old.",
  ask: "A reader handles message 5, and crashes before it has moved its bookmark. What happens?",
  ans: ["It starts again at 5, so message 5 is handled twice.", "That's the safe way round. If it moved the bookmark first, a crash would skip 5 for good. So handling a message twice has to be harmless, or the bookmark is saved together with the result."]
});
