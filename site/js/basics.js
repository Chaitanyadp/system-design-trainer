// The basics: short animations, each shown twice with the same work. On the left without the idea, on the right with it.
// The animations are in basics/<file>.js. The list of names is in catalog.js.
{
const { Clock, shape, esc, still } = Diagram, NS = "http://www.w3.org/2000/svg", W = 400, H = 250;
window.BASIC = b => { BASIC.all[b.id] = b; }; BASIC.all = {};
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

// Everything on a picture is a thing: it has a centre, a look and perhaps a text, and it can move and leave
class Thing {
  constructor(s, layer, cls, html, x, y) {
    this.s = s; this.cls = cls; this.el = document.createElementNS(NS, "g"); this.el.setAttribute("class", cls); this.el.innerHTML = html;
    s.layers[layer].append(this.el); this.at(x, y);
  }
  at(x, y) { this.x = x; this.y = y; this.el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`); return this; }
  look(c = "") { this.el.setAttribute("class", `${this.cls} ${c}`); return this; }
  say(t) { this.el.querySelector("text").textContent = t; return this; }
  async to(x, y, ms = 450) {
    const a = this.x, b = this.y, me = this.trip = {}; // a newer move takes over
    if (still) { this.at(x, y); await this.s.wait(ms); } else await this.s.tween(ms, t => { if (this.trip === me) this.at(a + (x - a) * ease(t), b + (y - b) * ease(t)); });
    return this;
  }
  async fade(ms = 260) { await this.s.tween(ms, t => { this.el.style.opacity = 1 - t; }); this.el.remove(); }
  drop() { this.el.remove(); }
}
class Scene {
  constructor(svg, clock, meter) {
    this.clock = clock; this.out = meter;
    svg.innerHTML = `<defs><marker id="br" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="ah" d="M0 1L9 5L0 9z"/></marker></defs><g></g><g></g><g></g>`;
    this.layers = [...svg.children].slice(1); // lines, parts, and whatever moves
  }
  // After a stop these never come back, so an old run can't disturb a new one
  tween(ms, f) { return new Promise(ok => this.clock.during(ms, f).then(done => done && ok())); }
  wait(ms) { return this.tween(ms); }
  n(n, f = i => i) { return Array.from({ length: n }, (_, i) => f(i)); }
  // Starts f for each item, with a gap between the starts, and waits for all of them
  all(list, gap, f) { return Promise.all(list.map(async (x, i) => { if (i && gap) await this.wait(i * gap); return f(x, i); })); }
  meter(v, look = "") { if (this.out) { this.out.textContent = v; this.out.className = look; } this.last = v; }
  // x and y are always the centre. up moves the name towards the top, to make room below it
  node(k, x, y, t, w = 92, h = 44, up = 0) {
    const text = [].concat(t).map((l, i, a) => `<text x="${k === "queue" ? -4 : 0}" y="${(a.length > 1 ? -4 + i * 19 : 6) + (k === "store" ? 3 : 0) - up}">${esc(l)}</text>`).join("");
    return new Thing(this, 1, "n " + k, shape({ k, x: -w / 2, y: -h / 2, w, h }) + text, x, y);
  }
  line(x1, y1, x2, y2, c = "", arrow = true) { const t = new Thing(this, 0, "", `<path class="e ${c}" d="M${x1} ${y1}L${x2} ${y2}"${arrow ? ' marker-end="url(#br)"' : ""}/>`, 0, 0); t.look = v => { t.el.firstChild.setAttribute("class", "e " + v); return t; }; return t; }
  // A request, a row, a job. It gets a tick when it's done and a cross when it's lost
  // under: it slips behind the parts, so their names stay readable
  dot(x, y, c = "", r = 7, under = false) { return new Thing(this, under ? 0 : 2, "dt", `<circle r="${r}"/><path class="v" d="M-3 0L-1 2.5L3.5 -2.5"/><path class="w" d="M-2.8 -2.8L2.8 2.8M2.8 -2.8L-2.8 2.8"/>`, x, y).look(c); }
  spot(x, y, r = 8.5) { return new Thing(this, 1, "sp", `<circle r="${r}"/>`, x, y); }
  cell(x, y, w, h, t = "", c = "", layer = 1) { return new Thing(this, layer, "cl", `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(5, h / 4)}"/><text y="5.5">${esc(t)}</text>`, x, y).look(c); }
  text(x, y, t, c = "") { return new Thing(this, 1, "tx", `<text>${esc(t)}</text>`, x, y).look(c); }
  pill(t, x, y, c = "") { const w = t.length * 8.1 + 20, p = new Thing(this, 2, "pk", `<rect x="${-w / 2}" y="-14" width="${w}" height="28" rx="14"/><text y="5.5">${esc(t)}</text>`, x, y).look(c); p.w = w; return p; }
  // A label that travels from one place to another, and is gone when it has arrived
  async send(t, a, b, ms = 800, c = "") {
    const w = (t.length * 8.1 + 20) / 2 + 3, fit = x => Math.max(w, Math.min(W - w, x)), p = this.pill(t, fit(a[0]), a[1], c);
    await p.to(fit(b[0]), b[1], ms); await this.wait(still ? 300 : 120); p.drop();
  }
}

const alt = (b, on) => `${b[on ? "b" : "a"][0]}: ${b[on ? "b" : "a"][1]}`;
const frame = (b, on, small) => `<svg class="bs${small ? " tiny" : ""}" viewBox="0 ${(b.box || [0, H])[0]} ${W} ${(b.box || [0, H])[1]}" ${small ? 'aria-hidden="true"' : `role="img" aria-label="${esc(alt(b, on))}"`}></svg>`;
let live = null; // the clock and state of the pair that's on the page

window.Basics = {
  W, H, Scene, alt,
  list: BASICS.flatMap(g => g.items.map(i => ({ ...i, group: g.group, hue: g.hue }))),
  files: [...new Set(BASICS.map(g => g.file))],
  panels: b => [false, true].map(on => { const [t, c] = b[on ? "b" : "a"]; return `<section class="panel"><h2>${t}</h2>${frame(b, on)}<p>${c}</p><div class="meter"><span>${b.m}</span><b id="bm${+on}">?</b></div></section>`; }).join(""),
  small: b => frame(b, true, true),
  // A still picture: runs the animation by hand up to one moment
  async still(b, svg, on, meter, ms = b.at) { const c = Clock(true), s = new Scene(svg, c, meter); b.play(s, on); for (let i = 0; i < 12; i++) await null; await c.advance(ms); return s; },
  // Before Play you see a moment from the middle, and a question mark where the number will be
  async show(b, root) { this.stop(); const svgs = root.querySelectorAll("svg.bs"); await Promise.all([false, true].map(on => this.still(b, svgs[+on], on))); },
  async play(b, root, speed, onEnd) {
    this.stop(); const clock = Clock(), me = live = { clock }; clock.speed = speed; const svgs = root.querySelectorAll("svg.bs");
    const side = on => b.play(new Scene(svgs[+on], clock, root.querySelector("#bm" + +on)), on);
    if (innerWidth < 720) for (const on of [false, true]) { svgs[+on].closest(".panel").scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); await side(on); } // a phone has room for one at a time
    else await Promise.all([side(false), side(true)]);
    if (live === me) { live = null; onEnd?.(); }
  },
  get playing() { return !!live; }, get paused() { return !!live && !live.clock.running; },
  pause(on) { if (live) on ? live.clock.pause() : live.clock.resume(); },
  speed(v) { if (live) live.clock.speed = v; },
  stop() { live?.clock.cancel(); live = null; }
};
}
