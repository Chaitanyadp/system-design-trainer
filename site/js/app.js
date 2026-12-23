{
const $ = s => document.querySelector(s), main = $("#main"), { esc, still, Stage } = Diagram, { BEATS } = AI;
const STAGES = { watch: "Watch", clarify: "Clarify", size: "Size", decide: "Decide", break: "Break", mock: "Mock", recall: "Recall" };
const RUBRIC = ["Clarified the goal", "Used numbers", "Explained trade-offs", "Handled failure", "Communicated clearly"];
const KIND = { caller: "Who uses it", service: "Your own service", store: "Storage", queue: "Queue", worker: "Workers", vendor: "Outside your control" };
const DAY = 864e5, READY = CATALOG.flatMap(g => g.lines.flatMap(l => l.cases.filter(c => c.ready).map(c => ({ ...c, hue: l.hue, area: l.name }))));
const START = "rag"; // suggested first case

let C = null, S = null, stage = null; // open case, what you've done in it, its live diagram
let U = { page: "home", id: "", st: "", speed: 1, voice: false, hear: false, len: 15 }; // this visit only
const fresh = () => ({ k: 0, b: 0, scene: 0, part: null, gone: false, playing: false, paused: false, ended: false, loop: 0, seen: {}, card: null, flip: false, open: {}, fb: {}, busy: {}, ctl: {}, mock: null, chat: [], err: "" });

/* ---------- cases load when you open them ---------- */
const waits = {};
const script = src => waits[src] ??= new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { delete waits[src]; s.remove(); no(); }; document.body.append(s);
});
const load = async id => { if (!CASES[id]) await script(`cases/${id}.js`); return Diagram.prepare(CASES[id]); };
const loadBasics = () => Promise.all(Basics.files.map(f => script(`basics/${f}.js`)));

/* ---------- cards ---------- */
const cardsOf = c => [...c.decisions.map(d => ({ case: c, id: d.id, t: d.short, q: d.ask, beats: d.beats })), ...c.breaks.map(b => ({ case: c, id: "b-" + b.id, t: b.t, q: `${b.t}. ${b.ask}`, a: b.a }))];
const dueAt = (r, now = Date.now()) => !r || r.due <= now;
// A card joins the daily review once you've seen its answer
const GROUND = { id: "basics", name: "Basics" }; // keeps the cards of the basics, in the same way as a case does
function reviewList() {
  const known = (c, cards) => { const s = Store.of(c.id); return cards.filter(k => s.shown[k.id] || s.cards[k.id]).map(k => ({ ...k, case: c, r: s.cards[k.id] })); };
  return [...READY.filter(c => CASES[c.id]).flatMap(c => known(CASES[c.id], cardsOf(CASES[c.id]))), ...known(GROUND, Basics.list.filter(b => BASIC.all[b.id]).map(b => ({ id: b.id, t: b.name, q: `${b.name}. ${BASIC.all[b.id].ask}`, a: BASIC.all[b.id].ans })))];
}
const progress = id => { const s = Store.of(id), n = Object.keys(s.shown).filter(k => !/^[bp]-/.test(k)).length; return { s, n, began: s.watched || s.asked || n || s.scores.length }; };

/* ---------- shared pieces ---------- */
const beats = b => `<dl class="beats">${b.map((t, i) => `<div><dt>${BEATS[i]}</dt><dd>${t}</dd></div>`).join("")}</dl>`;
const list = a => `<ol class="ans">${a.map(x => `<li>${x}</li>`).join("")}</ol>`;
const real = r => r ? `<p class="real"><b>Seen in practice.</b> ${r.t} <a href="${r.u}" target="_blank" rel="noopener">Read more</a></p>` : "";
const answerBox = (id, label, ph) => `<div class="field"><label for="t-${id}">${label}</label><textarea id="t-${id}" data-t="${id}" placeholder="${ph}">${esc(S.text[id])}</textarea></div>`;
const micBtn = id => AI.dict ? `<button data-act="mic" data-v="${id}" aria-pressed="${mic === id}">${mic === id ? "Stop listening" : "Speak"}</button>` : "";
const askBtn = id => AI.sample ? U.busy[id] ? `<button data-act="stop" data-v="${id}">Stop</button>` : `<button data-act="check" data-v="${id}">Get Claude's feedback</button>` : "";
const fbBox = id => `<div class="fb" id="fb-${id}" aria-live="polite"${U.fb[id] ? "" : " hidden"}>${esc(U.fb[id])}</div>`;
const marks = s => `<div class="score">${RUBRIC.map((r, i) => `<div class="s"><span>${r}</span><span class="bar"><i style="width:${s.marks[i] * 20}%"></i></span><b>${s.marks[i]}/5</b></div>`).join("")}</div><p><b>What worked:</b> ${esc(s.good)}</p><p><b>Fix this next:</b> ${esc(s.fix)}</p>`;
const link = (st, text, cls = "go") => `<a class="btn ${cls}" href="#${C.id}-${st}">${text}</a>`;

/* ---------- home: the map ---------- */
function home() {
  const all = CATALOG.flatMap(g => g.lines.flatMap(l => l.cases)), due = reviewList().filter(c => dueAt(c.r)).length;
  const last = READY.map(c => ({ c, ...progress(c.id) })).filter(p => p.began).sort((a, b) => b.s.at - a.s.at)[0], up = last?.c || READY.find(c => c.id === START);
  const station = c => {
    if (!c.ready) return `<li class="st${c.next ? " next" : ""}"><i></i><b>${c.name}</b>${c.next ? "<em>Up next</em>" : ""}${tw(c)}</li>`;
    const p = progress(c.id), n = CASES[c.id]?.decisions.length;
    return `<li class="st ready${n && p.n >= n ? " done" : ""}"><a href="#${c.id}-${p.s.watched ? "decide" : "watch"}"><i></i><b>${c.name}</b><em>${n && p.n >= n ? "All decisions made" : p.n ? `${p.n}${n ? " of " + n : ""} decisions made` : p.began ? "Started" : "Ready"}</em></a>${tw(c)}</li>`;
  }, tw = c => c.twists ? `<small>${c.twists.map(t => "+ " + t).join("<br>")}</small>` : "";
  return `<section class="band hero"><div class="in hgrid"><div class="stackv">
    <h1>${all.length} systems to design, ${READY.length} ready now</h1>
    <p class="lead">Each one starts with a walkthrough. Then you make the decisions, break the design, and defend it out loud.</p>
    <div class="row"><a class="btn go" href="#${up.id}-${last ? (last.s.watched ? "decide" : "watch") : "watch"}">${last ? "Continue" : "Start"} with ${last ? "" : "the "}${up.name}</a>${READY.length > 1 ? `<button data-act="surprise">Surprise mock interview</button>` : ""}</div>
    <p>${due ? `<a href="#review">${due} card${due > 1 ? "s" : ""} to review today</a><br>` : ""}<a href="#basics">${Basics.list.length} basics, each in one short animation</a></p></div>
    <a class="peek" id="peek" href="#${up.id}-watch" data-id="${up.id}" aria-label="Watch the walkthrough: ${up.name}"></a></div></section>
  <section class="band map"><div class="in">${CATALOG.map(g => `<h2 class="grp">${g.group}</h2>${g.lines.map(l => `<div class="ln" style="--h:${l.hue}"><h3>${l.name}</h3><ol class="sts">${l.cases.map(station).join("")}</ol></div>`).join("")}`).join("")}
    <p class="mute small foot">A line starting with + is a twist: the interviewer changes one requirement, and you redo only what changes. The people and numbers in the cases are invented for practice. "Seen in practice" links go to real engineering write-ups.</p></div></section>`;
}
function peek() { const el = $("#peek"); if (!el) return; load(el.dataset.id).then(c => { if (!el.isConnected) return; const d = Diagram.draw(c, {}); el.innerHTML = `<svg class="mini" viewBox="${d.view}" aria-hidden="true">${d.svg}</svg><span>${c.name}: ${c.watch.length} steps, about ${Math.round(c.watch.reduce((t, w) => t + w.say.split(" ").length, 0) / 170 + 1)} minutes</span>`; }).catch(() => {}); }

/* ---------- the basics ---------- */
const seenIt = id => Store.of("basics").shown["seen-" + id], pics = {};
function basics() {
  const n = Basics.list.filter(b => seenIt(b.id)).length;
  return `<section class="band hero"><div class="in stackv"><h1>${Basics.list.length} basics, each in one short animation</h1>
    <p class="lead">You see the same work twice: once without the idea, and once with it. The cases on the map are built from these.${n ? ` You've watched ${n} of them.` : ""}</p></div></section>
  <section class="band">${BASICS.map(g => `<div class="in bgrp" style="--h:${g.hue}"><h2 class="grp">${g.group}</h2><div class="cards">${g.items.map(b => `<a class="bcard" href="#basics-${b.id}"><span class="pic" data-b="${b.id}">${pics[b.id] || ""}</span><b>${b.name}</b><span>${b.line}</span>${seenIt(b.id) ? "<em>Watched</em>" : ""}</a>`).join("")}</div></div>`).join("")}</section>`;
}
async function drawPics() { // one after the other, so that the page stays quick
  try { await loadBasics(); } catch { return; }
  for (const el of main.querySelectorAll(".pic:empty")) { if (!el.isConnected) return; const b = BASIC.all[el.dataset.b]; el.innerHTML = Basics.small(b); await Basics.still(b, el.firstChild, true); pics[b.id] = el.innerHTML; await new Promise(r => setTimeout(r)); }
}
const bAnswer = b => Store.of("basics").shown[b.id] ? `${list(b.ans)}<p class="mute">This question comes back in your daily review.</p>` : `<div class="row"><button class="go" data-act="bshow">Show the answer</button><span class="mute">Say yours first.</span></div>`;
function basic() {
  const i = Basics.list.findIndex(b => b.id === U.basic), info = Basics.list[i], b = BASIC.all[info.id], [prev, next] = [Basics.list[i - 1], Basics.list[i + 1]], used = READY.filter(c => info.cases.includes(c.id));
  return `<section class="band"><div class="in stackv basic"><div><span class="count">${info.group}</span><h1>${info.name}</h1><p class="lead">${info.line}</p></div>
    <div class="row bctl"><button class="go" data-act="bplay" id="bplay">Play</button><label for="speed" class="mute">Speed <select id="speed">${[.5, .75, 1, 1.5].map(v => `<option value="${v}"${v === U.speed ? " selected" : ""}>${v}×</option>`).join("")}</select></label></div>
    <div class="pairs" id="pair">${Basics.panels(b)}</div></div></section>
  <section class="band tint"><div class="in basic wide"><dl class="beats"><div><dt>Use it when</dt><dd>${b.use}</dd></div><div><dt>It costs</dt><dd>${b.cost}</dd></div><div><dt>Skip it when</dt><dd>${b.skip}</dd></div></dl>
    <div class="stackv"><h2>How to say it</h2><p class="lead">“${b.say}”</p></div></div></section>
  <section class="band"><div class="in stackv basic"><h2>Quick question</h2><p class="lead">${b.ask}</p><div id="bans" class="stackv">${bAnswer(b)}</div>
    <p>${used.length ? `You'll meet it in ${used.map(c => `<a href="#${c.id}-watch">${c.name}</a>`).join(", ")}.` : `You'll need it for a case that's still to come: ${info.later}.`}</p>
    <div class="row apart">${prev ? `<a class="btn" href="#basics-${prev.id}">Back: ${prev.name}</a>` : `<a class="btn" href="#basics">All basics</a>`}${next ? `<a class="btn go" href="#basics-${next.id}">Next: ${next.name}</a>` : `<a class="btn go" href="#home">To the cases</a>`}</div></div></section>`;
}

/* ---------- review across cases ---------- */
function flash(cur, empty) {
  return cur ? `<div class="card">${cur.from ? `<span class="count">${cur.from}</span>` : ""}<p>${cur.q}</p></div>
    ${U.flip ? `${cur.beats ? beats(cur.beats) : list(cur.a)}<div class="row"><button data-act="rate" data-v="0">Missed it</button><button data-act="rate" data-v="1">Shaky</button><button class="go" data-act="rate" data-v="2">Solid</button></div>`
      : `<div class="row"><button class="go" data-act="flip">Turn the card</button><span class="mute">Say your answer first. ${cur.beats ? "Aim for four parts: because, choose, costs, switch." : ""}</span></div>`}` : empty;
}
const pick = l => l.find(c => c.case.id + "/" + c.id === U.card) || l.find(c => dueAt(c.r));
function review() {
  const all = reviewList(), due = all.filter(c => dueAt(c.r)), cur = pick(all); U.cur = cur;
  return `<section class="band"><div class="in stackv narrow"><h1>${due.length ? `${due.length} card${due.length > 1 ? "s" : ""} to answer today` : "Nothing to review today"}</h1>
    <p>${all.length ? "Cards come from the cases and basics you've worked on. The ones you miss come back tomorrow. The ones you know wait longer each time." : "Cards appear here after you've seen their answers in a case. Make a few decisions first."}</p>
    ${flash(cur && { ...cur, from: cur.case.name }, "")}
    <div class="row">${all.length ? "" : `<a class="btn go" href="#home">Choose a case</a>`}<button data-act="surprise">Surprise mock interview</button></div></div></section>`;
}

/* ---------- a case, stage by stage ---------- */
const two = (caption, more = "") => `<section class="band"><div class="in two${more ? " tour" : ""}"><div class="stagebox"><div class="stage" id="stage"></div>${caption}</div><div class="side stackv" id="side"></div>${more}</div></section>`;
const capRow = `<div class="cap"><span id="cap"></span><button class="mini" data-act="replay" id="replay">Replay</button></div>`;
const V = {
  watch: () => two(`<p class="now" id="now" hidden></p><dl class="have" id="have" hidden></dl><div class="ctl" role="group" aria-label="Walkthrough controls"><button data-act="step" data-v="-1" id="prev">Back</button><button class="go" data-act="play" id="play">Play</button><button data-act="step" data-v="1" id="next">Next</button>
    <label for="speed"><span>Speed</span> <select id="speed">${[.5, .75, 1, 1.5].map(v => `<option value="${v}"${v === U.speed ? " selected" : ""}>${v}×</option>`).join("")}</select></label>${AI.tts ? `<button data-act="voice" id="voice" aria-pressed="${U.voice}">${U.voice ? "Reading aloud" : "Read aloud"}</button>` : ""}</div>`, `<div class="stackv"><ol class="chap" id="chap" aria-label="Steps"></ol><p class="mute">Basics in this case: ${Basics.list.filter(b => b.cases.includes(C.id)).map(b => `<a href="#basics-${b.id}">${b.name}</a>`).join(", ")}</p></div>`),
  decide: () => two(capRow), break: () => two(capRow),

  clarify() {
    const n = S.ask.length, need = C.pick, right = S.ask.filter(i => C.questions[i].key).length;
    return `<section class="band tint"><div class="in"><p class="quote">“${C.prompt}”</p><p class="mute">You're the candidate. Before drawing anything, find out what you're really building. You have time for ${need} questions.</p></div></section>
    <section class="band"><div class="in stackv narrow"><h2>${S.asked ? `${right} of your ${need} questions change the design` : `Choose ${need} questions to ask`}</h2>
    <p class="mute">${S.asked ? "A good clarifying question has an answer that would make you draw something different. Read the reasons, including for the ones you skipped." : "Test each one: would a different answer change my design?"}</p>
    <div class="qs">${C.questions.map((q, i) => { const on = S.ask.includes(i);
      return `<label class="q"><input type="checkbox" id="q${i}" data-q="${i}"${on ? " checked" : ""}${S.asked || (!on && n >= need) ? " disabled" : ""}><b>${q.q}</b>${S.asked ? `<span class="re"><span>“${q.a}”</span><span class="mute"><b class="tag${q.key ? (on ? "" : " bad") : " off"}">${q.key ? (on ? "Changes the design." : "You missed this one.") : "Skip it."}</b> ${q.why}</span></span>` : ""}</label>`; }).join("")}</div>
    <div class="row">${S.asked ? `${link("size", "Size the system")}<button data-act="reask">Try again</button>` : `<button class="go" data-act="asked"${n < need ? " disabled" : ""}>Ask the interviewer</button><span class="mute">${n} of ${need} chosen</span>`}</div></div></section>`;
  },
  size() {
    const z = C.size;
    return `<section class="band"><div class="in stackv"><h2>${z.title}</h2><p>${z.intro}</p>
    <div class="big">${z.out.map((o, i) => `<div><output id="o${i}"></output>${o.t}</div>`).join("")}</div>
    <div class="sl">${z.inputs.map(x => `<label for="s-${x.k}">${x.label}: <b id="l-${x.k}"></b><input type="range" id="s-${x.k}" data-s="${x.k}" min="${x.min}" max="${x.max}" step="${x.step}" value="${S.size[x.k] ?? x.val}"></label>`).join("")}</div></div></section>
    <section class="band tint"><div class="in stackv narrow"><h3>How to say it</h3><p class="lead" id="say"></p><div id="more" class="stackv"></div><p class="mute small">The traffic figures are invented for practice.</p><div class="row">${link("decide", "Make the decisions")}</div></div></section>`;
  },
  mock() {
    const m = U.mock, last = S.scores.at(-1);
    const top = !m ? `<h2>Say it out loud, against the clock</h2><p>Claude plays the interviewer. It asks one thing at a time, pushes on your weakest point, and doesn't help. At the end it scores you and names the one thing to fix.</p>
      <div class="row"><label for="len">Length <select id="len">${[15, 35].map(v => `<option value="${v}"${U.len === v ? " selected" : ""}>${v} minutes</option>`).join("")}</select></label>${AI.tts ? `<label class="chk"><input type="checkbox" id="hear"${U.hear ? " checked" : ""}> Hear the questions</label>` : ""}
      <button class="go" data-act="start"${AI.sample ? "" : " disabled"}>Start the interview</button></div>
      ${AI.sample ? "" : `<p class="mute">${AI.known ? "Claude isn't available in this view, so practise with the follow-up questions below." : "Connecting to Claude. The follow-up questions below work without it."}</p>`}`
      : `<div class="row apart"><div class="clock" id="clock" role="timer"></div><div class="row">${m.done ? `<button class="go" data-act="again">New interview</button>` : U.busy.mock ? `<button data-act="stop" data-v="mock">Stop</button>` : `<button data-act="finish"${U.chat.length < 3 ? " disabled" : ""}>Finish and score</button>`}</div></div>
      <div class="chat">${U.chat.slice(1).map(c => `<div class="msg ${c.role === "user" ? "me" : ""}">${c.role === "user" ? "" : "<b>Interviewer</b>\n"}${esc(c.content)}</div>`).join("")}<div class="msg mute" id="live" aria-live="polite"${U.busy.mock ? "" : " hidden"}>${U.busy.mock ? "Thinking" : ""}</div></div>
      ${U.err ? `<p class="bad">${esc(U.err)}</p>` : ""}${m.done ? marks(m.done) : `${answerBox("mock", "Your answer", "Talk through it as you would in the room")}<div class="row"><button class="go" data-act="send"${U.busy.mock ? " disabled" : ""}>Answer</button>${micBtn("mock")}<button id="hush" data-act="hush"${U.talking ? "" : " hidden"}>Stop reading aloud</button></div>`}`;
    return `<section class="band"><div class="in stackv narrow">${top}${!m && last ? `<h3>Your last score, ${new Date(last.at).toLocaleDateString()}</h3>${marks(last)}` : ""}</div></section>
    ${m && !m.done ? "" : `<section class="band tint"><div class="in"><h2>Questions they'll push on</h2><p class="mute">Answer out loud in under a minute, then compare.</p><div class="items">${C.pushes.map((p, i) => { const id = "p-" + p.id, open = S.shown[id];
      return `<details class="item" data-push="${id}"${U.open[id] ?? i === 0 ? " open" : ""}><summary><span>${p.q}</span>${open ? "<small>Answered</small>" : ""}</summary><div class="stackv">${open ? `${S.text[id] ? `<p><b>You said:</b> ${esc(S.text[id])}</p>` : ""}<div class="pair"><p class="mute"><b>Weak.</b> “${p.weak}”</p><p><b>Strong.</b> “${p.strong}”</p></div>${real(p.real)}`
        : `${answerBox(id, "Your answer", "The main points are enough")}<div class="row"><button class="go" data-act="show" data-v="${id}">Compare answers</button>${micBtn(id)}</div>`}</div></details>`; }).join("")}</div></div></section>`}`;
  },
  recall() {
    const all = cardsOf(C).map(c => ({ ...c, r: S.cards[c.id] })), due = all.filter(c => dueAt(c.r)), cur = pick(all), now = Date.now(); U.cur = cur;
    const when = c => !c.r ? "New" : c.r.due <= now ? "Due now" : Math.ceil((c.r.due - now) / DAY) === 1 ? "Tomorrow" : `In ${Math.ceil((c.r.due - now) / DAY)} days`;
    const left = C.nodes.filter(n => n.to === undefined && !U.seen[n.id]).length;
    return `<section class="band"><div class="in stackv narrow"><h2>${due.length ? `${due.length} to answer today` : "Nothing due in this case"}</h2><p>Answer from memory first, then turn the card. Cards you miss come back tomorrow. Cards you know wait longer each time.</p>
    ${flash(cur, "")}<div>${all.map(c => `<div class="due"><span>${c.t}</span><button data-act="card" data-v="${C.id}/${c.id}">${when(c)}</button></div>`).join("")}</div></div></section>
    <section class="band tint"><div class="in stackv"><h2>Rebuild the diagram from memory</h2><p>Name each part, then press it to check. ${left ? `${left} still hidden.` : "All revealed."}</p><div class="stagebox"><div class="stage" id="stage"></div><div class="cap"><span>Better still, draw it on paper before you press anything.</span><button class="mini" data-act="rehide">Hide them all again</button></div></div></div></section>`;
  }
};

/* ---------- captions, and what each one has at that moment ---------- */
const caps = w => (w.go || []).map(g => g?.c).filter(Boolean), plain = h => h.replace(/<[^>]*>/g, "");
const have = (at, was) => { const e = $("#have"); if (!e) return; e.hidden = !at; if (at) e.innerHTML = Object.keys(at).map(k => `<div class="${was && was[k] !== at[k] ? "new" : ""}"><dt>${C.has[k]}</dt><dd>${at[k]}</dd></div>`).join(""); };
function follow(w) {
  const all = caps(w), cap = $("#now"); let at = w.at; have(at); if (cap) { cap.hidden = !all.length; cap.textContent = all.length ? "Press Play to see the messages one by one." : ""; }
  stage.on = (g, done) => { const i = all.indexOf(g?.c); if (i < 0) return;
    if (!done) { if (cap) cap.innerHTML = `<b>${i + 1}</b> ${g.c}`; $("#how")?.querySelectorAll("li").forEach((l, j) => l.classList.toggle("on", i === j)); }
    else { if (g.see && at) { const was = at; at = { ...at, ...g.see }; have(at, was); } if (i === all.length - 1) $("#how li.on")?.classList.remove("on"); } };
}
const faq = () => { const l = C.faq?.[U.st]; return l ? `<section class="band faqs"><div class="in narrow"><details class="faq"><summary>Questions people ask here <small>${l.length}</small></summary><div class="items">${l.map(([q, a]) => `<details class="item"><summary><span>${q}</span></summary><p>${a}</p></details>`).join("")}</div></details></div></section>` : ""; };

/* ---------- side panels next to a live diagram ---------- */
const SIDE = {
  watch() {
    if (U.part) {
      const p = C.parts[U.part], n = C.N[U.part];
      return `<span class="count">${KIND[n.k]}</span><h2>${n.t.join(" ")}</h2><p class="lead">${p.job}</p>
      ${p.gone && U.gone ? `<p class="lead"><b class="bad">Without it.</b> ${p.gone}</p>` : ""}<div class="row">${p.gone ? `<button class="${U.gone ? "" : "go"}" data-act="gone">${U.gone ? "Put it back" : "Take it out"}</button>` : ""}<button data-act="unpart">Back to the walkthrough</button></div>`;
    }
    const w = C.watch[U.scene], end = U.scene === C.watch.length - 1;
    return `<div class="scene"><span class="count">Step ${U.scene + 1} of ${C.watch.length}</span><h2>${w.t}</h2><p class="lead" aria-live="polite">${w.say}</p>${caps(w).length ? `<ol class="how" id="how">${caps(w).map(t => `<li>${t}</li>`).join("")}</ol>` : ""}${w.why ? `<p>${w.why}</p>` : ""}${w.tell ? `<p class="keep"><b>Say it in the interview</b>“${w.tell}”</p>` : ""}<div class="meter"><span>${w.m[0]}</span><b>${w.m[1]}</b></div></div>
    ${end ? `<div class="row">${link("clarify", "Now design it yourself")}</div>` : ""}
    <p class="mute small">Press any part of the diagram to see why it's there, or take it out.</p>`;
  },
  decide() {
    const d = C.decisions[U.k], p = S.picks[d.id], done = p !== undefined, o = d.opts[p], best = d.opts.findIndex(x => x.best), open = S.shown[d.id], n = C.decisions.length;
    return `<div class="steps" role="group" aria-label="Decisions">${C.decisions.map((x, i) => `<button data-act="k" data-v="${i}" class="${S.shown[x.id] ? "done" : ""}"${i === U.k ? ' aria-current="step"' : ""} aria-label="Decision ${i + 1}: ${x.short}">${i + 1}</button>`).join("")}</div>
    <h2 class="ask">${d.ask}</h2><div class="opts">${d.opts.map((x, i) => `<button data-act="pick" data-v="${i}" class="${p === i ? "on" : ""}${i === best && (open || p === best) ? " best" : ""}" aria-pressed="${p === i}">${x.t}</button>`).join("")}</div>
    ${done ? `<p aria-live="polite">${o.best ? "<b>This holds up.</b>" : `<b class="bad">This breaks.</b>`} ${o.fx}</p>${!o.best && open ? `<p><b>The stronger choice:</b> ${d.opts[best].t}. ${d.opts[best].fx}</p>` : ""}
    ${answerBox(d.id, open ? "Your answer" : "Now defend the stronger choice, as if I had just asked you", "Because… I'd choose… It costs… I'd switch if…")}
    <div class="row">${open ? "" : `<button class="go" data-act="show" data-v="${d.id}">Show a strong answer</button>`}${micBtn(d.id)}${askBtn(d.id)}</div>${fbBox(d.id)}
    ${open ? `<h3>A strong answer, in under a minute</h3>${beats(d.beats)}${real(d.real)}<div class="row">${U.k < n - 1 ? `<button class="go" data-act="k" data-v="${U.k + 1}">Next decision</button>` : link("break", "Now break it")}</div>` : ""}`
      : `<p class="mute">Choose the one you'd defend in the room. Picking a weak one is useful: you'll see how it fails.</p>`}`;
  },
  break() {
    const b = C.breaks[U.b], id = "b-" + b.id, open = S.shown[id];
    return `<h2>Your design works. Now something fails.</h2><div class="opts">${C.breaks.map((x, i) => `<button data-act="b" data-v="${i}" class="${i === U.b ? "on" : ""}" aria-pressed="${i === U.b}">${x.t}</button>`).join("")}</div>
    <h3>${b.ask}</h3>${answerBox(id, "Your prediction", "What happens first, then what you'd do")}
    <div class="row">${open ? "" : `<button class="go" data-act="show" data-v="${id}">Show what happens</button>`}${micBtn(id)}${askBtn(id)}</div>${fbBox(id)}
    ${open ? `${list(b.a)}<p class="keep"><b>The line to remember</b>“${b.line}”</p>${real(b.real)}<div class="row">${U.b < C.breaks.length - 1 ? `<button class="go" data-act="b" data-v="${U.b + 1}">Next failure</button>` : link("mock", "Try a mock interview")}</div>` : ""}`;
  }
};

/* ---------- live diagrams ---------- */
let goNow = null; // what Replay runs
const steps = () => C.decisions.length;
function paintWatch() {
  const w = C.watch[U.scene], end = Diagram.visible(C, steps());
  if (U.gone) return stage.show({ gone: [U.part], bad: C.parts[U.part].hurts, pick: end, sel: U.part });
  const vis = Diagram.shown(C, U.scene);
  stage.show({ step: w.step ?? steps(), vis, fresh: U.part ? null : w.on, touch: w.hot, cut: w.cut, pick: vis, sel: U.part, fit: end }); follow(w);
}
function paintDecide(run) {
  const d = C.decisions[U.k], p = S.picks[d.id], done = p !== undefined, best = d.opts.find(x => x.best), fixed = done && (d.opts[p].best || S.shown[d.id]), now = U.k + (fixed ? 1 : 0);
  const added = C.nodes.filter(n => n.from === U.k + 1).map(n => n.id);
  stage.show({ step: now, fresh: fixed ? added : null, freshEdges: fixed ? C.E.filter(e => e.from === U.k + 1) : null, touch: fixed ? d.touch : null, bad: done && !fixed ? d.opts[p].red : null, fit: new Set([...Diagram.visible(C, U.k), ...Diagram.visible(C, U.k + 1)]) });
  $("#cap").textContent = !done ? "The design so far. Your choice changes it." : !fixed ? "The marked parts are where your choice breaks." : added.length ? "The brighter parts are what this decision added." : "The highlighted part is what this decision changed.";
  stage.on = (g, before) => { if (g?.c && !before) $("#cap").innerHTML = g.c; };
  goNow = done ? (fixed ? best : d.opts[p]).go : null; $("#replay").hidden = !goNow; if (run && goNow) stage.run(goNow);
}
function paintBreak(run) { const b = C.breaks[U.b]; stage.show({ bad: b.red, cut: b.cut }); $("#cap").textContent = "The marked parts are where the trouble starts."; stage.on = (g, before) => { if (g?.c && !before) $("#cap").innerHTML = g.c; }; goNow = b.go; if (run) stage.run(goNow); }

/* ---------- the walkthrough player ---------- */
function controls() {
  const p = $("#play"); if (!p) return;
  p.textContent = U.playing && !U.paused ? "Pause" : U.paused ? "Resume" : U.ended ? "Play again" : "Play";
  keep(() => { $("#chap").innerHTML = C.watch.map((s, i) => `<li><button data-act="scene" data-v="${i}"${i === U.scene && !U.part ? ' aria-current="step"' : ""}${i < S.watched ? ' class="was"' : ""}><i>${i + 1}</i>${s.t}</button></li>`).join(""); });
  $("#prev").disabled = U.scene === 0; $("#next").disabled = U.scene === C.watch.length - 1;
}
const hush = () => { AI.tts?.stop().catch(() => {}); };
// Speech didn't finish: stop the walkthrough if you or the browser ended it, otherwise carry on at reading speed
function unsaid(e) {
  if (["not_granted", "unavailable", "rate_limited"].includes(e?.code)) { U.voice = false; if (e.code === "not_granted") AI.tts = null; const b = $("#voice"); if (b) { b.setAttribute("aria-pressed", false); b.textContent = "Read aloud"; b.hidden = !AI.tts; } }
  return e?.code === "stopped" && !["stopped", "replaced"].includes(e.reason) ? "stop" : "silent";
}
AI.onTts = t => t.onState?.(({ state }) => { U.talking = state !== "idle"; const b = $("#hush"); if (b) b.hidden = !U.talking; });
async function runFrom(auto) {
  const me = ++U.loop; Object.assign(U, { playing: auto, paused: false, ended: false, part: null, gone: false }); stage.stop(); stage.clock.resume(); stage.clock.speed = U.speed;
  for (;;) {
    const w = C.watch[U.scene]; paintWatch(); side(); controls();
    const long = caps(w).length > 0, time = t => plain(t).split(" ").length / 3.1 * 1000, text = plain([w.say, ...caps(w), w.why || ""].join(" ")).slice(0, 1900); let read = time(w.say), t0 = stage.clock.time;
    const spoken = U.voice && AI.tts ? AI.tts.speak(text, { rate: Math.min(1.5, U.speed), language: "en" }).then(() => "said", unsaid) : "silent";
    // Movement starts right away, and the time for reading the step comes after it
    if (long && auto && spoken === "silent") { await stage.clock.during(500); if (me !== U.loop) return; }
    let ok = await stage.run(w.go); if (me !== U.loop) return; if (long) { read = time([w.say, w.why || "", w.tell || ""].join(" ")); t0 = stage.clock.time; }
    const how = await spoken; if (me !== U.loop) return;
    if (how === "stop") U.playing = false; else if (how === "silent" && U.playing) ok = await stage.clock.during(Math.max(900, read - (stage.clock.time - t0)));
    if (me !== U.loop || !ok) return;
    if (S.watched <= U.scene) { S.watched = U.scene + 1; Store.save(C.id); }
    if (U.playing && U.scene < C.watch.length - 1) { await stage.clock.during(350); if (me !== U.loop) return; U.scene++; continue; }
    U.ended = U.playing && U.scene === C.watch.length - 1; U.playing = false; controls(); return;
  }
}
// Another step plays by itself only while the walkthrough is playing. Otherwise it stands still until Play is pressed
function toScene(i) {
  const auto = U.playing && !U.paused; U.scene = Math.max(0, Math.min(C.watch.length - 1, i));
  if (auto) { hush(); return runFrom(true); }
  halt(); Object.assign(U, { ended: false, part: null, gone: false });
  if (U.scene === C.watch.length - 1 && S.watched === U.scene) { S.watched++; Store.save(C.id); } // reached the end by hand
  paintWatch(); side(); controls();
}
function pause(on) { U.paused = on; if (on) { stage.clock.pause(); AI.tts?.pause().catch(() => {}); } else { stage.clock.resume(); AI.tts?.resume().catch(() => {}); } controls(); }
function halt() { Basics.stop(); U.loop++; U.playing = U.paused = U.ended = false; if (stage) { stage.stop(); stage.clock.resume(); } hush(); }

/* ---------- dark or light: your choice is kept, until then the device decides ---------- */
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : matchMedia("(prefers-color-scheme:dark)").matches; };
$("#theme").addEventListener("click", () => { const t = dark() ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("theme", t); } catch {} });

/* ---------- render ---------- */
// Runs a repaint without losing the reader's place in a field or on a button
function keep(f) {
  const a = document.activeElement, id = a?.id, act = a?.dataset?.act, v = a?.dataset?.v, at = a?.tagName === "TEXTAREA" ? a.selectionStart : null;
  f(); if (!a || a.isConnected) return;
  const e = id && document.getElementById(id) || act && document.querySelector(`[data-act="${act}"]${v !== undefined ? `[data-v="${CSS.escape(v)}"]` : ""}`);
  if (e) { e.focus({ preventScroll: true }); if (at !== null) e.setSelectionRange(at, at); }
}
const side = () => { const el = $("#side"); if (el && SIDE[U.st]) keep(() => { el.innerHTML = SIDE[U.st](); }); };
function render(top) {
  keep(() => {
    const live = SIDE[U.st] && U.page === "case";
    main.innerHTML = U.page === "home" ? home() : U.page === "review" ? review() : U.page === "basics" ? basics() : U.page === "basic" ? basic() : V[U.st]() + faq();
    stage = null;
    if (U.page === "case" && $("#stage")) stage = new Stage($("#stage"), C);
    if (live) { $("#side").innerHTML = SIDE[U.st](); ({ watch: () => { paintWatch(); controls(); }, decide: () => paintDecide(false), break: () => paintBreak(top) })[U.st](); }
    if (U.st === "recall" && stage) stage.show({ blind: true, open: Object.keys(U.seen) });
    if (U.st === "size" && U.page === "case") sizes();
    if (U.st === "mock" && U.page === "case") tick();
  });
  chrome(); if (U.page === "home") peek(); if (U.page === "basics") drawPics(); if (U.page === "basic") Basics.show(BASIC.all[U.basic], $("#pair")); if (top) scrollTo(0, 0);
}
function chrome() {
  const inCase = U.page === "case"; $("#where").textContent = inCase ? C.name : ""; $("#where").hidden = !inCase; $("#tabs").hidden = !inCase;
  if (inCase) { const made = C.decisions.filter(d => S.shown[d.id]).length, broke = C.breaks.filter(b => S.shown["b-" + b.id]).length, extra = { decide: made && `${made}/${C.decisions.length}`, break: broke && `${broke}/${C.breaks.length}` };
    $("#tabs .in").innerHTML = Object.entries(STAGES).map(([k, n]) => `<a href="#${C.id}-${k}"${k === U.st ? ' aria-current="page"' : ""}>${n}${extra[k] ? ` <small>${extra[k]}</small>` : ""}</a>`).join("");
    const cur = $("#tabs [aria-current]"), box = $("#tabs .in"); if (cur) box.scrollLeft = cur.offsetLeft - box.clientWidth / 2 + cur.offsetWidth / 2; }
  for (const a of document.querySelectorAll(".site a[href^='#']")) a.hash === "#" + (U.page === "basic" ? "basics" : U.page) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  const due = reviewList().filter(c => dueAt(c.r)).length; $("#due").textContent = due || ""; $("#due").hidden = !due;
}
function sizes() {
  const v = {}; for (const x of C.size.inputs) { v[x.k] = Number(S.size[x.k] ?? x.val); $("#l-" + x.k).textContent = x.f(v[x.k]); }
  C.size.out.forEach((o, i) => { $("#o" + i).textContent = o.f(v); }); $("#say").textContent = `“${C.size.say(v)}”`; $("#more").innerHTML = C.size.more(v).map(t => `<p>${t}</p>`).join("");
}

/* ---------- Claude ---------- */
function itemFor(id) { const d = C.decisions.find(x => x.id === id), b = C.breaks.find(x => "b-" + x.id === id); return d ? { q: d.ask, beats: d.beats } : { q: `${b.t}. ${b.ask}`, a: b.a }; }
async function check(id) {
  const t = (S.text[id] || "").trim(), my = C; if (!t) { U.fb[id] = "Write or say an answer first, even a rough one."; return side(); }
  const ctl = U.ctl[id] = new AbortController(); U.busy[id] = 1; U.fb[id] = "Thinking"; side();
  try { U.fb[id] = (await AI.feedback(my, itemFor(id), t, { signal: ctl.signal, onText: ({ text }) => { U.fb[id] = text; const e = document.getElementById("fb-" + id); if (e) e.textContent = text; } })).text; }
  catch (e) { U.fb[id] = e?.code === "cancelled" ? e.text || "" : AI.why(e); if (AI.gone(e)) AI.sample = null; }
  delete U.busy[id]; if (C === my) side();
}
async function turn() {
  const m = U.mock, my = C, ctl = U.ctl.mock = new AbortController(); U.busy.mock = 1; U.err = ""; render();
  try {
    const msgs = U.chat.map(c => ({ ...c })); msgs.at(-1).content += `\n[Time left: ${Math.max(0, Math.round((m.end - Date.now()) / 6e4))} minutes]`;
    const r = await AI.sample(msgs, { cache: false, signal: ctl.signal, onText: ({ text }) => { const e = $("#live"); if (e) { e.textContent = text; e.classList.remove("mute"); } } });
    if (U.mock !== m) return; U.chat.push({ role: "assistant", content: r.text });
    if (U.hear && AI.tts) AI.tts.speak(r.text.slice(0, 1900), { language: "en" }).catch(() => {});
  } catch (e) {
    if (U.mock !== m) return; U.err = e?.code === "cancelled" ? "" : AI.why(e);
    if (U.chat.length > 1) S.text.mock = U.chat.pop().content; else { U.mock = null; U.chat = []; }
    if (AI.gone(e)) AI.sample = null;
  }
  delete U.busy.mock; if (C === my && U.st === "mock") { render(); $("#t-mock")?.focus({ preventScroll: true }); $("#t-mock")?.scrollIntoView({ block: "nearest" }); }
}
async function finish() {
  const m = U.mock, my = C; U.busy.mock = 1; U.err = ""; hush(); render();
  try { const v = await AI.score(my, U.chat.slice(1), RUBRIC); if (U.mock !== m) return; m.done = v; S.scores = [...S.scores, v].slice(-30); Store.save(my.id); } catch (e) { U.err = AI.why(e); }
  delete U.busy.mock; if (C === my && U.st === "mock") render();
}
function tick() {
  const c = $("#clock"), m = U.mock; if (!c || !m) return;
  const s = Math.round(((m.done ? m.done.at : Date.now()) - m.end) / 1000), a = Math.abs(s);
  c.textContent = `${s > 0 ? "+" : ""}${Math.floor(a / 60)}:${String(a % 60).padStart(2, "0")}`; c.classList.toggle("bad", s > 0);
}
setInterval(tick, 1000);

/* ---------- speech to text ---------- */
let mic = null, base = "";
const field = () => document.getElementById("t-" + mic), again = () => SIDE[U.st] ? side() : render();
function heard(text, final) { if (!mic) return; const t = (base + " " + text).trim(), e = field(); if (final) { base = t; S.text[mic] = t; Store.save(C.id); } if (e) e.value = t; }
AI.onDict = d => { d.onPartial(({ text }) => heard(text)); d.onFinal(({ text }) => heard(text, true)); d.onState(({ state }) => { if (state === "idle" && mic) { mic = null; again(); } }); };
function speakTo(id) {
  if (mic) { const same = mic === id; AI.dict.stop().catch(() => {}); if (same) return; }
  hush(); mic = id; base = S.text[id] || ""; const p = AI.dict.start(); again();
  p.catch(e => { mic = null; if (e?.code === "not_granted") AI.dict = null; again(); });
}

/* ---------- what each button does ---------- */
// On a narrow screen the picture may be out of view when you press something below it
const toStage = () => { const b = $(".stagebox"), r = b?.getBoundingClientRect(); if (r && (r.top < 50 || r.top > innerHeight * .5)) b.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" }); };
const ACT = {
  play() { if (U.playing) pause(!U.paused); else { if (U.ended) U.scene = 0; runFrom(true); } },
  step(v) { if (v > 0 && S.watched === U.scene) { S.watched++; Store.save(C.id); } toScene(U.scene + +v); }, scene(v) { toScene(+v); toStage(); },
  voice() { U.voice = !U.voice; const b = $("#voice"); b.setAttribute("aria-pressed", U.voice); b.textContent = U.voice ? "Reading aloud" : "Read aloud"; if (!U.voice) hush(); else runFrom(true); },
  part(v) { if (U.playing || U.paused) halt(); else stage.stop(); U.part = v; U.gone = false; paintWatch(); side(); controls(); },
  gone() { U.gone = !U.gone; paintWatch(); side(); }, unpart() { U.part = null; U.gone = false; paintWatch(); side(); controls(); },
  k(v) { U.k = +v; paintDecide(false); side(); if (innerWidth < 1240) toStage(); else scrollTo(0, 0); },
  pick(v) { S.picks[C.decisions[U.k].id] = +v; Store.save(C.id); side(); paintDecide(true); if (innerWidth < 1240) toStage(); },
  b(v) { U.b = +v; side(); paintBreak(true); if (innerWidth < 1240) toStage(); }, replay() { stage.run(goNow); },
  show(v) { S.shown[v] = true; Store.save(C.id); if (U.st === "decide") { const weak = !C.decisions[U.k].opts[S.picks[v]].best; side(); if (weak) paintDecide(true); } else if (U.st === "break") side(); else render(); chrome(); },
  asked() { S.asked = true; Store.save(C.id); render(); }, reask() { S.asked = false; S.ask = []; Store.save(C.id); render(); },
  check, hush, mic: speakTo, stop(v) { U.ctl[v]?.abort(); },
  start() { U.len = +$("#len").value; U.hear = !!$("#hear")?.checked; U.chat = [{ role: "user", content: AI.brief(C, U.len) }]; U.mock = { end: Date.now() + U.len * 6e4 }; S.text.mock = ""; turn(); },
  send() { const t = (S.text.mock || "").trim(); if (!t || U.busy.mock) return; if (mic) AI.dict.stop().catch(() => {}); hush(); U.chat.push({ role: "user", content: t }); S.text.mock = ""; base = ""; Store.save(C.id); turn(); },
  finish, again() { U.mock = null; U.chat = []; render(true); },
  card(v) { U.card = v; U.flip = false; render(); scrollTo(0, 0); }, flip() { U.card = U.cur.case.id + "/" + U.cur.id; U.flip = true; render(); },
  rate(v) { const c = U.cur, s = Store.of(c.case.id), gap = v === "0" ? 1 : v === "1" ? 3 : Math.min(60, Math.max(7, (s.cards[c.id]?.gap || 0) * 2)); s.cards[c.id] = { gap, at: Date.now(), due: Date.now() + gap * DAY - 4 * 36e5 }; Store.save(c.case.id); U.card = null; U.flip = false; render(true); },
  peek(v) { U.seen[v] = 1; render(); }, rehide() { U.seen = {}; render(); },
  bplay() {
    const p = $("#bplay"), id = U.basic; if (Basics.playing) { const on = !Basics.paused; Basics.pause(on); p.textContent = on ? "Resume" : "Pause"; return; }
    p.textContent = "Pause"; Basics.play(BASIC.all[id], $("#pair"), U.speed, () => { p.textContent = "Play again"; if (!seenIt(id)) { Store.of("basics").shown["seen-" + id] = true; Store.save("basics"); } });
  },
  bshow() { Store.of("basics").shown[U.basic] = true; Store.save("basics"); $("#bans").innerHTML = bAnswer(BASIC.all[U.basic]); chrome(); },
  surprise() { const l = READY.filter(c => c.id !== U.id || READY.length === 1), c = l[Math.floor(Math.random() * l.length)]; location.hash = c.id + "-mock"; }
};
const press = e => { const b = e.target.closest("[data-act]"); if (b && !b.disabled) { ACT[b.dataset.act](b.dataset.v); return true; } };
main.addEventListener("click", press);
main.addEventListener("toggle", e => { const id = e.target.dataset?.push; if (id) U.open[id] = e.target.open; }, true);
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.closest?.("g[data-act]")) { e.preventDefault(); press(e); return; }
  if (U.page !== "case" || U.st !== "watch" || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === "ArrowRight") ACT.step(1); else if (e.key === "ArrowLeft") ACT.step(-1); else if (e.key === "Escape" && U.part) { e.preventDefault(); ACT.unpart(); }
});
main.addEventListener("input", e => { const d = e.target.dataset;
  if (d.t) { S.text[d.t] = e.target.value; if (mic === d.t) base = e.target.value; Store.save(C.id); }
  if (d.s) { S.size[d.s] = +e.target.value; sizes(); Store.save(C.id); }
  if (d.q) { const i = +d.q; S.ask = e.target.checked ? [...S.ask, i] : S.ask.filter(x => x !== i); Store.save(C.id); render(); } });
main.addEventListener("change", e => { if (e.target.id === "speed") { U.speed = +e.target.value; if (stage) stage.clock.speed = U.speed; Basics.speed(U.speed); AI.tts?.setRate?.(Math.min(1.5, U.speed)); } if (e.target.id === "len") U.len = +e.target.value; if (e.target.id === "hear") U.hear = e.target.checked; });

/* ---------- which page is open: #home, #basics, #basics-<id>, #review or #<case>-<stage> ---------- */
function where() {
  const h = location.hash.slice(1), i = h.lastIndexOf("-"), id = h.slice(0, i), st = h.slice(i + 1);
  if (id === "basics" && Basics.list.some(b => b.id === st)) return { page: "basic", basic: st };
  return h === "review" || h === "basics" ? { page: h } : i > 0 && READY.some(c => c.id === id) && STAGES[st] ? { page: "case", id, st } : { page: "home" };
}
const begun = () => Promise.all([...READY.filter(c => Store.of(c.id).at).map(c => load(c.id)), Store.of("basics").at && loadBasics()].map(p => Promise.resolve(p).catch(() => {})));
async function route() {
  halt(); if (mic) AI.dict?.stop().catch(() => {});
  const w = where(), at = location.hash; let changed = false;
  if (w.page === "case") {
    changed = w.id !== U.id; if (changed) Object.assign(U, fresh()); if (!CASES[w.id]) main.innerHTML = `<p class="band mute">Opening the case</p>`;
    try { C = await load(w.id); } catch { main.innerHTML = `<div class="band stackv"><h1>This case didn't load</h1><p>Check your connection, then try again.</p><div class="row"><a class="btn go" href="#home">Back to the map</a></div></div>`; U.id = ""; return; }
    if (at !== location.hash) return;
    S = Store.of(w.id); if (changed) U.scene = S.watched < C.watch.length ? S.watched : 0;
  } else {
    await begun();
    if (w.page === "basic") try { await loadBasics(); } catch { main.innerHTML = `<div class="band stackv"><h1>The animations didn't load</h1><p>Check your connection, then try again.</p><div class="row"><a class="btn go" href="#home">Back to the map</a></div></div>`; return; }
  }
  if (at !== location.hash) return;
  if (w.page !== U.page || w.page === "review") Object.assign(U, { card: null, flip: false });
  Object.assign(U, { st: "" }, w); render(true);
}
addEventListener("hashchange", route);

/* ---------- start ---------- */
function boot(h) {
  Object.assign(U, fresh()); const back = h?.U;
  if (back && back.id === where().id) { Object.assign(U, { k: back.k, b: back.b, scene: back.scene, fb: back.fb, chat: back.chat, mock: back.mock, len: back.len, speed: back.speed, id: back.id }); if (U.chat.at(-1)?.role === "user" && U.chat.length > 1) Store.of(U.id).text.mock = U.chat.pop().content; }
  route();
}
const hot = window.claude?.hot; hot?.snapshot?.(() => JSON.parse(JSON.stringify({ U: { id: U.id, k: U.k, b: U.b, scene: U.scene, fb: U.fb, chat: U.chat, mock: U.mock, len: U.len, speed: U.speed } })));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
AI.connect(all => { // a feature arrived: add its button without disturbing what's on screen
  if (all) { if (U.page !== "case") return begun().then(() => render()); S = Store.of(U.id); chrome(); }
  if (U.page !== "case") return;
  if (U.st === "watch") { if (AI.tts && !$("#voice")) $(".ctl")?.insertAdjacentHTML("beforeend", `<button data-act="voice" id="voice" aria-pressed="false">Read aloud</button>`); }
  else if (SIDE[U.st]) side(); else render();
});
}
