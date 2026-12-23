// Checks every case and every basic without a browser: node tests/check.mjs
// Catches the mistakes that are easy to make by hand: a message with no line to travel on, a missing part,
// overlapping boxes, a line running through a box, two "best" options, or text that is too long.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { runInThisContext } from "node:vm";
const root = new URL("../site/", import.meta.url), run = f => runInThisContext(readFileSync(new URL(f, root), "utf8"), { filename: f });
globalThis.window = globalThis; globalThis.matchMedia = () => ({ matches: false });
run("js/catalog.js"); run("js/diagram.js"); run("js/basics.js");
for (const f of readdirSync(new URL("cases/", root))) run("cases/" + f);
for (const f of readdirSync(new URL("basics/", root))) run("basics/" + f);

let bad = 0; const fail = (c, m) => { bad++; console.log(`  ${c.id}: ${m}`); };
const words = t => t.split(/\s+/).length, all = CATALOG.flatMap(g => g.lines.flatMap(l => l.cases));
for (const c of all) if (!!c.ready !== !!CASES[c.id]) fail(c, c.ready ? "is marked ready but has no file" : "has a file but isn't marked ready");
if (new Set(all.map(c => c.id)).size !== all.length) fail({ id: "catalog" }, "two cases share an id");

for (const C of Object.values(CASES)) {
  const D = Diagram.prepare(C), n = C.decisions.length, ids = new Set(Object.keys(C.N)), real = new Set(C.nodes.map(x => x.id));
  const known = (list, where) => (list || []).forEach(i => { if (!ids.has(i)) fail(C, `${where}: unknown part "${i}"`); });
  // Every message needs a visible part or line
  const hops = (go, step, vis, where) => Diagram.msgs(go).forEach(s => {
    let h; try { h = Diagram.parse(s); } catch { return fail(C, `${where}: can't read "${s}"`); }
    const on = i => C.N[i] && (C.N[i].frame ? C.N[i].over.some(j => vis.has(j)) : vis.has(i));
    if (h.text.length > (C.plain ? 46 : 27)) fail(C, `${where}: label too long (${h.text.length}): "${h.text}"`);
    if (h.at) { if (!on(h.at)) fail(C, `${where}: "${h.at}" isn't visible at step ${step}`); return; }
    if (!C.E.some(e => Diagram.edgeOn(C, e, step, vis) && (e.a === h.a && e.b === h.b || e.a === h.b && e.b === h.a))) fail(C, `${where}: no line for "${s}" at step ${step}`);
  });
  if (C.questions.filter(q => q.key).length !== C.pick) fail(C, "the number of key questions differs from pick");
  C.decisions.forEach((d, k) => {
    const where = `decision ${k + 1} (${d.id})`; if (d.opts.filter(o => o.best).length !== 1) fail(C, `${where}: needs exactly one best option`);
    if (d.beats.length !== 4) fail(C, `${where}: needs four beats`); known(d.touch, where);
    if (!C.nodes.some(x => x.from === k + 1) && !d.touch) fail(C, `${where}: adds nothing and highlights nothing`);
    for (const o of d.opts) { const at = o.best ? k + 1 : k; hops(o.go, at, Diagram.visible(C, at), `${where}, "${o.t.slice(0, 30)}"`); if (!o.best && !o.red) fail(C, `${where}: weak option marks no part`); known(o.red, where); for (const r of o.red || []) if (!Diagram.visible(C, k).has(r)) fail(C, `${where}: marks "${r}", which isn't visible yet`); }
    if (words(d.beats.join(" ")) > (C.plain ? 175 : 125)) fail(C, `${where}: the spoken answer has ${words(d.beats.join(" "))} words`);
    if (d.real && !/^https:\/\//.test(d.real.u)) fail(C, `${where}: source link`);
  });
  const ever = new Set(); C.watch.forEach((w, i) => { const where = `scene ${i + 1}`, vis = Diagram.shown(C, i); known(w.on, where); known(w.off, where); w.on.forEach(x => ever.add(x)); hops(w.go, w.step ?? n, vis, where); known(w.hot, where); if (words(w.say) > (C.plain ? 80 : 48)) fail(C, `${where}: ${words(w.say)} words`); if (w.m?.length !== 2) fail(C, `${where}: meter`); });
  for (const x of Diagram.visible(C, n)) if (!ever.has(x)) fail(C, `the walkthrough never shows "${x}"`);
  C.breaks.forEach(b => { known(b.red, b.id); hops(b.go, n, Diagram.visible(C, n), `break ${b.id}`); });
  for (const x of Diagram.visible(C, n)) if (!C.parts[x]) fail(C, `no description for part "${x}"`);
  for (const [k, p] of Object.entries(C.parts)) { if (!real.has(k)) fail(C, `describes unknown part "${k}"`); known(p.hurts, `part ${k}`); if (p.gone && !p.hurts) fail(C, `part ${k}: gone without hurts`); }
  C.pushes.forEach(p => { if (p.real && !/^https:\/\//.test(p.real.u)) fail(C, `follow-up ${p.id}: source link`); if (words(p.strong) > (C.plain ? 150 : 110)) fail(C, `follow-up ${p.id}: ${words(p.strong)} words`); });
  // Overlaps while the walkthrough plays, when parts have moved in and out
  C.watch.forEach((w, i) => { const B = [...Diagram.shown(C, i)].map(id => [id, Diagram.box(C, id)]); B.forEach(([a, x], m) => B.slice(m + 1).forEach(([b, y]) => { if (x.l < y.r + 4 && y.l < x.r + 4 && x.t < y.b + 4 && y.t < x.b + 4) fail(C, `scene ${i + 1}: "${a}" and "${b}" overlap`); })); });
  // Layout at every step
  for (let s = 0; s <= n; s++) {
    const v = Diagram.visible(C, s), B = [...v].map(i => [i, Diagram.box(C, i)]);
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const [a, x] = B[i], [b, y] = B[j]; if (x.l < y.r + 4 && y.l < x.r + 4 && x.t < y.b + 4 && y.t < x.b + 4) fail(C, `step ${s}: "${a}" and "${b}" overlap`); }
    for (const e of C.E.filter(e => Diagram.edgeOn(C, e, s, v))) { const P = Diagram.route(C, e, v);
      for (let i = 1; i < P.length; i++) for (const [id, b] of B) { if (id === e.a || id === e.b || C.N[e.a].over?.includes(id) || C.N[e.b].over?.includes(id)) continue;
        const [l, r] = [P[i - 1][0], P[i][0]].sort((p, q) => p - q), [t, o] = [P[i - 1][1], P[i][1]].sort((p, q) => p - q); if (l < b.r - 1 && r > b.l + 1 && t < b.b - 1 && o > b.t + 1) fail(C, `step ${s}: the line ${e.a} to ${e.b} runs through "${id}"`); } }
  }
  const v = {}; for (const x of C.size.inputs) v[x.k] = x.val;
  const texts = [...C.size.out.map(o => o.f(v)), C.size.say(v), ...C.size.more(v)]; if (texts.some(t => /NaN|undefined|Infinity/.test(String(t)))) fail(C, "a sizing formula gives a broken number");
  for (const x of C.size.inputs) for (const val of [x.min, x.max]) { const w = { ...v, [x.k]: val }; if (/NaN|undefined|Infinity/.test([...C.size.out.map(o => o.f(w)), C.size.say(w), ...C.size.more(w)].join(" "))) fail(C, `sizing breaks at ${x.k}=${val}`); }
  if (/—|–/.test(JSON.stringify(C))) fail(C, "has a long dash");
  console.log(`${C.name}: ${n} decisions, ${C.watch.length} scenes, ${C.breaks.length} failures, ${C.pushes.length} follow-ups, ${C.nodes.length} parts`);
}
// The basics: complete, short, and linked to cases that exist
for (const i of Basics.list) {
  const b = BASIC.all[i.id], c = { id: "basic " + i.id }; if (!b) { fail(c, "has no animation"); continue; }
  for (const k of ["m", "at", "use", "cost", "skip", "say", "ask"]) if (!b[k]) fail(c, `"${k}" is missing`);
  for (const k of ["a", "b"]) if (b[k]?.length !== 2) fail(c, `"${k}" needs a title and a text`); else if (words(b[k][1]) > 34) fail(c, `the text of "${k}" has ${words(b[k][1])} words`);
  if (words(b.say) > 75) fail(c, `the spoken answer has ${words(b.say)} words`); if (b.ans?.length !== 2) fail(c, "the question needs two answers");
  for (const x of i.cases) if (!CASES[x]) fail(c, `points to "${x}", which isn't a finished case`);
  if (!i.cases.length) { const k = all.find(x => x.name === i.later); if (!k) fail(c, "no case uses it, and none is announced"); else if (k.ready) fail(c, `"${i.later}" is finished, so link it`); }
  if (/—|–/.test(JSON.stringify([b, i]))) fail(c, "has a long dash");
}
for (const id in BASIC.all) if (!Basics.list.some(b => b.id === id)) fail({ id: "basic " + id }, "isn't on the list in catalog.js");
console.log(`Basics: ${Basics.list.length}`);
console.log(bad ? `\n${bad} problem${bad > 1 ? "s" : ""}` : "\nAll cases and basics pass"); process.exit(bad ? 1 : 0);
