// Draws a case's architecture and moves messages through it.
// Shapes carry meaning: pill = a person or caller, drum = storage, tube = queue,
// stacked = a pool of workers, dashed = outside your control, plain box = your own service.
{
const G = { col: 178, row: 108, w: 146, h: 60, m: 18, pad: 16 };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- geometry ---------- */
function prepare(C) {
  if (C._ready) return C;
  C.N = {};
  for (const n of C.nodes) { n.x = G.m + n.c * G.col; n.y = G.m + (C.top || 0) + n.r * (C.pitch || G.row); n.w = G.w; n.h = G.h; C.N[n.id] = n; }
  for (const f of C.frames || []) { f.frame = true; C.N[f.id] = f; }
  C.E = C.edges.map(([a, b, o = {}]) => {
    const own = id => { const n = C.N[id]; return n.frame ? { from: Math.max(n.from || 0, Math.min(...n.over.map(i => C.N[i].from))), to: Infinity } : { from: n.from || 0, to: n.to ?? Infinity }; };
    const A = own(a), B = own(b);
    return { a, b, ...o, from: Math.max(o.from ?? 0, A.from, B.from), to: Math.min(o.to ?? Infinity, A.to, B.to) };
  });
  C.W = Math.max(...C.nodes.map(n => n.x + n.w)) + G.m;
  C._ready = true;
  return C;
}
// A frame wraps whichever of its members are visible
function box(C, id, vis) {
  const n = C.N[id];
  if (!n.frame) return { l: n.x, r: n.x + n.w, t: n.y, b: n.y + n.h, cx: n.x + n.w / 2, cy: n.y + n.h / 2 };
  const m = n.over.filter(i => !vis || vis.has(i)).map(i => box(C, i)), p = G.pad;
  const l = Math.min(...m.map(b => b.l)) - p, r = Math.max(...m.map(b => b.r)) + p, t = Math.min(...m.map(b => b.t)) - p, b = Math.max(...m.map(b => b.b)) + p;
  return { l, r, t, b, cx: (l + r) / 2, cy: (t + b) / 2, frame: true };
}
function route(C, e, vis) {
  const a = box(C, e.a, vis), b = box(C, e.b, vis);
  // Straight lines into or out of a frame line up with the other end
  if (a.frame && b.cy > a.t && b.cy < a.b) a.cy = b.cy; else if (a.frame && b.cx > a.l && b.cx < a.r) a.cx = b.cx;
  if (b.frame && a.cy > b.t && a.cy < b.b) b.cy = a.cy; else if (b.frame && a.cx > b.l && a.cx < b.r) b.cx = a.cx;
  const dx = b.cx - a.cx, dy = b.cy - a.cy, right = dx >= 0, down = dy >= 0;
  const kind = e.r || (Math.abs(dy) < 3 ? "h" : Math.abs(dx) < 3 ? "v" : "hvh");
  const ax = right ? a.r : a.l, bx = right ? b.l : b.r, ay = down ? a.b : a.t, by = down ? b.t : b.b;
  if (kind === "h") return [[ax, a.cy], [bx, b.cy]];
  if (kind === "v") return [[a.cx, ay], [b.cx, by]];
  if (kind === "hv") return [[ax, a.cy], [b.cx, a.cy], [b.cx, by]];
  if (kind === "vh") return [[a.cx, ay], [a.cx, b.cy], [bx, b.cy]];
  if (kind === "under") return [[a.cx, a.b], [a.cx, e.my], [b.cx, e.my], [b.cx, b.b]];
  if (kind === "over") return [[a.cx, a.t], [a.cx, e.my], [b.cx, e.my], [b.cx, b.t]];
  if (kind === "vhv") { const my = e.my ?? (ay + by) / 2; return [[a.cx, ay], [a.cx, my], [b.cx, my], [b.cx, by]]; }
  const mx = e.mx ?? (ax + bx) / 2;
  return [[ax, a.cy], [mx, a.cy], [mx, b.cy], [bx, b.cy]];
}
function line(P, r = 12) {
  let d = `M${P[0]}`;
  for (let i = 1; i < P.length - 1; i++) {
    const [p, c, n] = [P[i - 1], P[i], P[i + 1]], q = (from, to) => { const L = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, k = Math.min(r, L / 2) / L; return [to[0] - (to[0] - from[0]) * k, to[1] - (to[1] - from[1]) * k]; };
    d += `L${q(p, c)}Q${c} ${q(n, c)}`;
  }
  return d + `L${P.at(-1)}`;
}
const edgeOn = (e, step, vis) => step >= e.from && step <= e.to && seen(e.a, vis) && seen(e.b, vis);
let CC = null; // the case being drawn, for frame lookups
const seen = (id, vis) => CC.N[id].frame ? CC.N[id].over.some(i => vis.has(i)) : vis.has(id);

/* ---------- drawing ---------- */
// One small sign for each kind of part, 14 units wide, around its centre
const ICON = { caller: "M0-6a3 3 0 1 1 0 6a3 3 0 1 1 0-6M-6 7a6 5 0 0 1 12 0", service: "M-6-6h12v5h-12zM-6 1.5h12v5h-12zM-3-3.5h.1M-3 4h.1", store: "M-6-4a6 2.4 0 1 0 12 0a6 2.4 0 1 0-12 0v8a6 2.4 0 0 0 12 0v-8M-6 0a6 2.4 0 0 0 12 0",
  queue: "M-7-4v8M-2.5-4v8M2-4v8M5 0h3M6-2l2 2l-2 2", worker: "M0-3a3 3 0 1 1 0 6a3 3 0 1 1 0-6M0-7v3M0 4v3M-7 0h3M4 0h3M-5-5l2 2M3 3l2 2M-5 5l2-2M3-3l2-2", vendor: "M-4 5h8a3.3 3.3 0 0 0 .4-6.5a4.8 4.8 0 0 0-9-.8A3.7 3.7 0 0 0-4 5z" };
function shape(n) {
  const { x, y, w, h } = n, rect = (r, a = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${a}/>`;
  if (n.k === "caller") return rect(h / 2);
  if (n.k === "vendor") return rect(10, ' stroke-dasharray="6 5"');
  if (n.k === "worker") return `<rect x="${x + 5}" y="${y - 6}" width="${w}" height="${h}" rx="10"/>` + rect(10);
  if (n.k === "store") return `<path d="M${x} ${y + 7}v${h - 14}a${w / 2} 7 0 0 0 ${w} 0v-${h - 14}"/><ellipse cx="${x + w / 2}" cy="${y + 7}" rx="${w / 2}" ry="7"/>`;
  if (n.k === "queue") return `<path d="M${x + w - 8} ${y}h-${w - 16}a8 ${h / 2} 0 0 0 0 ${h}h${w - 16}"/><ellipse cx="${x + w - 8}" cy="${y + h / 2}" rx="8" ry="${h / 2}"/>`;
  return rect(10);
}
const steps = C => C.decisions.length;
// Parts on show after scene i of the walkthrough. A scene can add parts (on) and take some away (off).
const shown = (C, i) => { const v = new Set(); for (const w of C.watch.slice(0, i + 1)) { w.on.forEach(x => v.add(x)); (w.off || []).forEach(x => v.delete(x)); } return v; };
const visible = (C, step) => new Set(C.nodes.filter(n => n.from <= step && step <= (n.to ?? Infinity)).map(n => n.id));

/* o: step, vis, fresh, touch, bad, gone, cut, blind (hide names), open (ids shown while blind), pick (ids can be pressed), sel, ghosts, fit (ids that set the height) */
function draw(C, o) {
  CC = prepare(C);
  const step = o.step ?? steps(C), vis = o.vis || visible(C, step), has = (s, id) => !!s && (s.has ? s.has(id) : s.includes(id));
  const E = C.E.filter(e => edgeOn(e, step, vis));
  const cut = e => has(o.cut, `${e.a}>${e.b}`) || has(o.gone, e.a) || has(o.gone, e.b);
  let svg = "";
  for (const f of C.frames || []) if (step >= (f.from || 0) && seen(f.id, vis)) { const b = box(C, f.id, vis); svg += `<rect class="fr" x="${b.l}" y="${b.t}" width="${b.r - b.l}" height="${b.b - b.t}" rx="16"/>`; }
  if (o.ghosts) svg += C.nodes.filter(n => !vis.has(n.id) && (n.to ?? 99) >= step).map(n => `<g class="ghost">${shape(n)}</g>`).join("");
  svg += E.map(e => `<path class="e${cut(e) ? " cut" : has(o.freshEdges, e) ? " new" : ""}" d="${line(route(C, e, vis))}" marker-end="url(#ar)"/>`).join("");
  svg += C.nodes.filter(n => vis.has(n.id)).map(n => {
    const hid = o.blind && !has(o.open, n.id), t = hid ? ["?"] : n.t, cx = n.x + n.w / 2 - (n.k === "queue" ? 4 : 0), dy = n.k === "store" ? 5 : 0;
    const cls = ["n", n.k, has(o.bad, n.id) && "bad", has(o.fresh, n.id) && "new", has(o.touch, n.id) && "touch", has(o.gone, n.id) && "gone", o.sel === n.id && "sel"].filter(Boolean).join(" ");
    const press = hid ? ` data-act="peek" data-v="${n.id}" role="button" tabindex="0" aria-label="Hidden part. Press to reveal"` : has(o.pick, n.id) ? ` data-act="part" data-v="${n.id}" role="button" tabindex="0" aria-pressed="${o.sel === n.id}" aria-label="${esc(n.t.join(" "))}. Press for details"` : "";
    return `<g class="${cls}" data-n="${n.id}"${press}>${shape(n)}` + (hid ? "" : `<g class="ic" transform="translate(${n.x + 4} ${n.y + 2})"><circle r="14"/><path d="${ICON[n.k]}"/></g>`) + (n.s && !hid ? `<text class="sub" x="${n.x + n.w / 2}" y="${n.y + n.h + 21}">${esc(n.s)}</text>` : "") +
      t.map((l, i) => `<text x="${cx}" y="${n.y + dy + (t.length > 1 ? 26 + i * 21 : 37)}">${esc(l)}</text>`).join("") +
      (has(o.bad, n.id) ? `<circle class="mk" cx="${n.x + n.w - 6}" cy="${n.y + 2}" r="11"/><text class="mk" x="${n.x + n.w - 6}" y="${n.y + 8}">!</text>` : "") + "</g>";
  }).join("");
  if (!o.blind) {
    svg += E.filter(e => e.l && step >= (e.lf ?? 0) && !cut(e)).map(e => {
      const P = route(C, e, vis); let best = 0, k = 0;
      for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (L > best) { best = L; k = i; } }
      const [p, q] = [P[k - 1], P[k]], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, flat = Math.abs(p[1] - q[1]) < 1, left = e.la === "l";
      return flat ? `<text class="el" x="${mx}" y="${my - 9}">${esc(e.l)}</text>` : `<text class="el" x="${mx + (left ? -10 : 10)}" y="${my + 6}" style="text-anchor:${left ? "end" : "start"}">${esc(e.l)}</text>`;
    }).join("");
    svg += (C.notes || []).filter(n => step >= n.from && step <= (n.to ?? Infinity) && seen(n.n, vis) && !has(o.gone, n.n)).map(n => { const b = box(C, n.n, vis);
      return C.N[n.n].frame ? `<text class="note" x="${b.cx}" y="${b.t - 9}">${esc(n.t)}</text>` : `<text class="note" x="${b.cx}" y="${b.b + 21}">${esc(n.t)}</text>`; }).join("");
  }
  // Height follows the parts and lines that are (or will be) shown, so nothing jumps
  const fit = o.fit || vis, B = [...fit].map(i => box(C, i)), Y = [];
  for (const e of C.E) if (/over|under/.test(e.r) && fit.has(e.a) && fit.has(e.b)) Y.push(e.r === "over" ? e.my - 30 : e.my + 26);
  for (const f of C.frames || []) if (step >= (f.from || 0) - 1 && f.over.some(i => fit.has(i))) { const b = box(C, f.id, fit); Y.push(b.t - ((C.notes || []).some(n => n.n === f.id) ? 28 : 4), b.b + 4); }
  const notesLow = (C.notes || []).filter(n => !C.N[n.n].frame && fit.has(n.n)).map(n => box(C, n.n).b + 30);
  const y0 = Math.min(...B.map(b => b.t - 44), ...Y), y1 = Math.max(...B.map(b => b.b + (C.pitch ? 34 : 14)), ...Y, ...notesLow);
  const names = C.nodes.filter(n => vis.has(n.id)).map(n => o.blind && !has(o.open, n.id) ? "hidden" : n.t.join(" ")).join(", ");
  return { svg: `<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path class="ah" d="M0 1L9 5L0 9z"/></marker></defs>${svg}<g class="fly"></g>`, view: `0 ${y0} ${C.W} ${y1 - y0}`, names };
}

/* ---------- a clock that can be paused, sped up or cancelled. Moved by hand, it gives a still picture of any moment ---------- */
function Clock(byHand) {
  let gen = 0, run = true, last = 0, raf = 0;
  const jobs = new Set(), me = { speed: 1, time: 0 }; // time: how much of its own time has passed. It stands still on pause
  const frame = now => { const dt = Math.min(60, now - last) * (run ? me.speed : 0); last = now; me.time += dt; for (const j of [...jobs]) j(dt); raf = jobs.size ? requestAnimationFrame(frame) : 0; };
  me.during = (ms, f) => new Promise(done => {
    const g = gen; let t = 0;
    const job = dt => { if (g !== gen) { jobs.delete(job); return done(false); } t += dt; f?.(Math.min(1, t / ms)); if (t >= ms) { jobs.delete(job); done(true); } };
    jobs.add(job); if (!raf && !byHand) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  me.advance = async ms => { for (let t = 0; t < ms; t += 20) { for (const j of [...jobs]) j(20); for (let i = 0; i < 12; i++) await null; } };
  me.cancel = () => { gen++; }; me.pause = () => { run = false; }; me.resume = () => { run = true; };
  Object.defineProperty(me, "running", { get: () => run });
  return me;
}

/* ---------- a live diagram ---------- */
class Stage {
  constructor(el, C) { this.el = el; this.C = prepare(C); this.clock = Clock(); this.o = {}; }
  show(o) {
    this.o = o; const d = draw(this.C, o), left = this.scroller?.scrollLeft || 0;
    this.vis = o.vis || visible(this.C, o.step ?? steps(this.C)); this.step = o.step ?? steps(this.C);
    this.el.innerHTML = `<div class="scroll" tabindex="-1"><svg viewBox="${d.view}" role="${o.blind || o.pick ? "group" : "img"}" aria-label="Architecture diagram: ${esc(d.names)}">${d.svg}</svg></div>`;
    this.svg = this.el.querySelector("svg"); this.fly = this.svg.querySelector(".fly"); this.scroller = this.el.firstChild; this.scroller.scrollLeft = left;
    const eye = [...(o.bad || o.fresh || o.touch || o.gone || [])].filter(i => this.vis.has(i)); if (eye.length) this.pan(eye.reduce((t, i) => t + box(this.C, i, this.vis).cx, 0) / eye.length);
    return this;
  }
  stop() { this.clock.cancel(); if (this.fly) this.fly.innerHTML = ""; }
  // Runs hops one after another. A nested list runs together.
  async run(go) {
    this.stop();
    for (const g of go || []) {
      const set = Diagram.msgs([g]), used = {}; this.hold = g?.c ? g.c.split(" ").length / 3 * 1000 : 0; this.on?.(g, false);
      const ok = (await Promise.all(set.map(s => { const a = /^\w+/.exec(s)[0]; used[a] = (used[a] ?? -1) + 1; return this.hop(s, used[a]); }))).every(Boolean);
      if (!ok) return false; this.on?.(g, true);
    }
    return true;
  }
  parse(s) {
    const pop = /^(\w+)!(x?):(.*)$/s.exec(s); if (pop) return { at: pop[1], bad: !!pop[2], text: pop[3] };
    const m = /^(\w+)>(\w+)(?::(.*))?$/s.exec(s); return { a: m[1], b: m[2], text: m[3] || "" };
  }
  pill(text, bad) {
    const w = Math.max(34, text.length * 9.1 + 24), g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "pk" + (bad ? " x" : "")); g.innerHTML = `<rect x="${-w / 2}" y="-16" width="${w}" height="32" rx="16"/><text y="6">${esc(text)}</text>`; g.style.opacity = 0;
    this.fly.append(g); g._w = w; return g;
  }
  // Keep a moving label inside the picture
  put(g, x, y) { const v = this.svg.viewBox.baseVal; y = Math.min(v.y + v.height - 18, y); x = Math.max(v.x + g._w / 2 + 4, Math.min(v.x + v.width - g._w / 2 - 4, x)); g.setAttribute("transform", `translate(${x} ${Math.max(v.y + 18, y)})`); }
  glow(id, bad) { const e = this.svg.querySelector(`[data-n="${id}"]`); if (e) { e.classList.add(bad ? "hurt" : "hit"); if (!bad) setTimeout(() => e.classList.remove("hit"), 700); } }
  get wide() { return this.scroller.scrollWidth > this.scroller.clientWidth + 4; }
  at(x) { const s = this.scroller; return x / this.svg.viewBox.baseVal.width * s.scrollWidth - s.clientWidth / 2; }
  pan(x) { if (this.wide) this.scroller.scrollTo({ left: this.at(x), behavior: still ? "auto" : "smooth" }); }
  // The label stands still beside the sender, so it can be read. A dot travels along the line.
  async hop(s, nth = 0) {
    const h = this.parse(s), C = this.C; CC = C;
    if (h.at) {
      const b = box(C, h.at, this.vis), g = this.pill(h.text, h.bad); this.pan(b.cx); this.glow(h.at, h.bad);
      const y = b.t - 20; this.put(g, b.cx, y);
      const ok = await this.clock.during(Math.max(this.hold || 0, 1300 + h.text.length * 42), t => { g.style.opacity = Math.min(1, t * 8, (1 - t) * 8); if (!still) this.put(g, b.cx, y - 6 * Math.min(1, t * 5)); });
      g.remove(); return ok;
    }
    const fits = e => edgeOn(e, this.step, this.vis), e = C.E.find(e => fits(e) && e.a === h.a && e.b === h.b) || C.E.find(e => fits(e) && e.a === h.b && e.b === h.a);
    if (!e) { console.error(`${C.id}: no line for "${s}" at step ${this.step}`); return true; }
    const P = route(C, e, this.vis), end = (id, p) => { const b = box(C, id, this.vis); return b.frame ? p : [b.cx, b.cy]; };
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path"); path.setAttribute("d", `M${end(e.a, P[0])}L` + line(P).slice(1) + `L${end(e.b, P.at(-1))}`);
    const L = path.getTotalLength(), back = e.a !== h.a, g = this.pill(h.text), dot = document.createElementNS("http://www.w3.org/2000/svg", "circle"), wide = this.wide; let sx = this.scroller.scrollLeft; if (wide) this.scroller.scrollTo({ left: sx, behavior: "auto" });
    const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    const S = box(C, nth > 1 ? h.b : h.a, this.vis), ly = nth === 1 ? S.b + 20 : S.t - 20; dot.setAttribute("class", "dot"); dot.setAttribute("r", 8); this.fly.prepend(dot); this.glow(h.a);
    const ok = await this.clock.during(Math.max(this.hold || 0, 1300 + h.text.length * 42), t => {
      const k = still ? .5 : ease(Math.min(1, t * 1.25)), p = path.getPointAtLength(L * (back ? 1 - k : k)); dot.setAttribute("cx", p.x); dot.setAttribute("cy", p.y); this.put(g, S.cx, ly); g.style.opacity = Math.min(1, t * 7, (1 - t) * 7);
      if (wide) this.scroller.scrollLeft = sx += (this.at(p.x) - sx) * (still ? 1 : .12);
    });
    g.remove(); dot.remove(); if (ok) this.glow(h.b); return ok;
  }
}
window.Diagram = { msgs: go => (go || []).flatMap(g => g?.m ? g.m : g).flat(), Stage, Clock, shape, draw, prepare, visible, shown, steps, box, route, line, G, edgeOn(C, e, step, vis) { CC = C; return edgeOn(e, step, vis); }, parse: Stage.prototype.parse, esc, still };
}
