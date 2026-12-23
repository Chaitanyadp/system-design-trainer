"""Walks through every case and every basic in a real browser: python3 tests/walk.py [case ids, or "basics"]
Needs Playwright with Chromium. Claude, saving and speech are replaced by stand-ins, so no usage is spent."""
import functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright

SITE = str(pathlib.Path(__file__).resolve().parent.parent / "site")
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=SITE))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/index.html"

STAND_IN = """window.SAVED={};window.SPOKE=[];window.claude={hot:null,use:async n=>{
 if(n=='sample'){const s=async(i,o)=>{window.ASKED=i;const t='How would you stop <b>duplicates</b>?';o.onText&&o.onText({text:t});return{text:t}};s.json=async()=>({marks:[4,3,2,3,4],good:'You asked about deadlines.',fix:'You never named a cost.'});return s}
 if(n=='user')return{id:async()=>'u1'};
 if(n=='db')return{collection:p=>({get:async()=>({metadata:{fromCache:false},docs:Object.keys(SAVED).map(id=>({id,exists:true,data:()=>SAVED[id]}))}),doc:id=>({set:async v=>{SAVED[id]=v;SAVED_AT=p}})})};
 if(n=='tts')return{speak:async t=>{SPOKE.push(t);if(window.CUT)throw{code:'stopped',reason:CUT}},onState:f=>{window.TALK=f},stop:async()=>{},pause:async()=>{},resume:async()=>{},setRate:()=>{}};
 if(n=='dictation'){let P,F,S;return{onPartial:f=>P=f,onFinal:f=>F=f,onState:f=>S=f,start:async()=>{P({text:'use a'});F({text:'use a queue'})},stop:async()=>S({state:'idle'})}}
 return null}}"""

# Runs in the page: every message of a case, at high speed, checking that its label stays inside the picture
MESSAGES = """async id => { const C = CASES[id], el = document.createElement('div'); el.style.cssText = 'position:fixed;left:0;top:0;width:1100px'; el.className = 'stage'; document.body.append(el);
 const st = new Diagram.Stage(el, C), out = [], n = C.decisions.length; st.clock.speed = 40;
 const put = st.put.bind(st); st.put = (g, x, y) => { put(g, x, y); const v = st.svg.viewBox.baseVal, m = /translate\\(([-\\d.]+) ([-\\d.]+)/.exec(g.getAttribute('transform')); const [a, b] = [+m[1], +m[2]]; if (a - g._w / 2 < v.x || a + g._w / 2 > v.x + v.width || b - 16 < v.y || b + 16 > v.y + v.height) out.push('label leaves the picture: ' + g.textContent); };
 for (const [i, w] of C.watch.entries()) { st.show({ step: w.step ?? n, vis: Diagram.shown(C, i), fit: Diagram.visible(C, n) }); await st.run(w.go); }
 for (let k = 0; k < n; k++) for (const o of C.decisions[k].opts) { st.show({ step: k + (o.best ? 1 : 0), fit: new Set([...Diagram.visible(C, k), ...Diagram.visible(C, k + 1)]) }); await st.run(o.go); }
 for (const b of C.breaks) { st.show({ cut: b.cut }); await st.run(b.go); }
 if (st.fly.childElementCount) out.push('labels left behind'); el.remove(); return [...new Set(out)]; }"""

# Runs in the page: names must fit their boxes, and labels must not sit on parts, on each other or outside the picture
LABELS = """id => { const C = CASES[id], out = [], el = document.createElement('div'); el.style.cssText = 'position:fixed;left:0;top:0;width:1100px'; el.className = 'stage'; document.body.append(el); const st = new Diagram.Stage(el, C);
 const over = (a, b, p = 0) => a.x < b.x + b.width - p && b.x < a.x + a.width - p && a.y < b.y + b.height - p && b.y < a.y + a.height - p;
 for (let s = 0; s <= C.decisions.length; s++) { st.show({ step: s }); const v = st.svg.viewBox.baseVal;
  const boxes = [...st.svg.querySelectorAll('.n')].map(g => { const n = C.N[g.dataset.n]; for (const t of g.querySelectorAll('text')) if (t.getBBox().width > n.w - 10) out.push(`"${t.textContent}" is too wide for its box`); return { id: n.id, x: n.x, y: n.y, width: n.w, height: n.h }; });
  const texts = [...st.svg.querySelectorAll('text.el,text.note')].map(t => ({ t: t.textContent, b: t.getBBox() }));
  texts.forEach(({ t, b }, i) => { if (b.x < v.x || b.x + b.width > v.x + v.width || b.y < v.y || b.y + b.height > v.y + v.height) out.push(`step ${s}: "${t}" leaves the picture`); for (const x of boxes) if (over(b, x, 3)) out.push(`step ${s}: "${t}" sits on ${x.id}`); for (const y of texts.slice(i + 1)) if (over(b, y.b, 3)) out.push(`step ${s}: "${t}" sits on "${y.t}"`); }); }
 el.remove(); return [...new Set(out)]; }"""

# Runs in the page: every animation of the basics, both sides, from the start to the end. Nothing may leave the picture, and no two texts may cover each other for long
BASICS = """async ENDS => { const out = []; await Promise.all(Basics.files.map(f => new Promise(r => { const s = document.createElement('script'); s.src = `basics/${f}.js`; s.onload = r; s.onerror = r; document.body.append(s); })));
 for (const i of Basics.list) for (const on of [false, true]) { const b = BASIC.all[i.id], who = `${i.id} ${on ? 'with' : 'without'}`, el = document.createElement('div'); el.style.cssText = 'position:fixed;left:0;top:0;width:400px'; el.innerHTML = Basics.small(b).replace(' tiny', '') + '<b></b>'; document.body.append(el);
  const svg = el.firstChild, meter = el.lastChild, clock = Diagram.Clock(true), s = new Basics.Scene(svg, clock, meter), v = svg.viewBox.baseVal, near = {}; let done = false, t = 0; b.play(s, on).then(() => { done = true; });
  while (!done && t < 30000) { await clock.advance(100); t += 100;
   const seen = [...svg.querySelectorAll('g > g, g > g > g')].filter(g => g.getAttribute('transform') && g.isConnected && g.style.display !== 'none' && +getComputedStyle(g).opacity > .3), at = (g, e) => { const m = /translate\\(([-\\d.]+) ([-\\d.]+)/.exec(g.getAttribute('transform')), r = e.getBBox(); return { x: r.x + +m[1], y: r.y + +m[2], w: r.width, h: r.height }; };
   for (const g of seen) if (!g.classList.contains('dt')) { const r = at(g, g); if (r.w && (r.x < -1 || r.x + r.w > v.width + 1 || r.y < v.y - 1 || r.y + r.h > v.y + v.height + 1)) out.push(`${who}: "${g.textContent || g.getAttribute('class')}" leaves the picture`); }
   const T = seen.flatMap(g => [...g.querySelectorAll('text')].filter(e => e.textContent).map(e => ({ g, t: e.textContent, ...at(g, g.classList.contains('pk') ? g : e) })));
   T.forEach((a, k) => T.slice(k + 1).forEach(c => { const key = a.t + ' / ' + c.t; if (a.g !== c.g && a.x < c.x + c.w - 3 && c.x < a.x + a.w - 3 && a.y < c.y + c.h - 5 && c.y < a.y + a.h - 5) { if ((near[key] = (near[key] || 0) + 1) === 7) out.push(`${who}: "${key}" cover each other at ${t} ms`); } else near[key] = 0; })); }
  if (!done) out.push(`${who}: never ends`); if (meter.textContent !== ENDS[i.id]?.[+on]) out.push(`${who}: ends with ${meter.textContent}`); if (t > 15000) out.push(`${who}: takes ${t / 1000} seconds`); el.remove(); }
 return [...new Set(out)]; }"""

# The number at the end of each animation, without the idea and with it. The captions count on them
ENDS = {
    "queue": ["9", "0"], "balancer": ["10", "3"], "backpressure": ["9", "0"], "cache": ["8", "2"], "flight": ["9", "1"], "little": ["20", "0"],
    "push": ["10", "1"], "index": ["60", "4"], "log": ["0", "8"], "replica": ["9", "2"], "shard": ["12", "4"], "ring": ["18 of 24", "6 of 24"],
    "bloom": ["4", "1"], "retry": ["8", "2"], "idem": ["$100", "$50"], "breaker": ["0 of 6", "6 of 6"], "outbox": ["1", "0"], "wal": ["$90", "$120"],
    "version": ["4, but it should be 3", "3"], "lease": ["from A, out of date", "from B"], "quorum": ["2", "1"], "testset": ["4", "2"],
    "context": ["no", "yes"], "embed": ["Money transfer fees", "Refunds and returns"], "chunk": ["40 pages", "1 paragraph"], "rerank": ["5", "1"],
    "reuse": ["30", "14"], "gpu": ["17", "11"], "loop": ["0", "1"]
}

STAGES = ["watch", "clarify", "size", "decide", "break", "mock", "recall"]
bad = []
def fail(m): bad.append(m); print("  " + m)

with sync_playwright() as p:
    b = p.chromium.launch()
    def page(w, h, theme, who, stand_in=True, **k):
        pg = b.new_context(viewport={"width": w, "height": h}, color_scheme=theme, **k).new_page(); pg.set_default_timeout(5000)
        pg.on("pageerror", lambda e: fail(f"{who}: {e}"))
        pg.on("console", lambda m: fail(f"{who}: {m.text}") if m.type == "error" and "ERR_" not in m.text and "Failed to load" not in m.text else None)
        if stand_in: pg.add_init_script(STAND_IN)
        return pg
    pg = page(1280, 900, "dark", "desktop")
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_selector(".st.ready")
    ids = [a for a in sys.argv[1:] if a != "basics"] if len(sys.argv) > 1 else pg.evaluate("CATALOG.flatMap(g=>g.lines.flatMap(l=>l.cases.filter(c=>c.ready).map(c=>c.id)))")
    def go(pg, h): pg.evaluate("h=>{location.hash=h}", h); pg.wait_for_function("h=>h.startsWith('basics-')?!!document.querySelector('#bplay'):document.querySelector('#tabs [aria-current]')?.hash==='#'+h||!h.includes('-')", arg=h); pg.wait_for_timeout(60)
    for c in ids:
        print(c); before = len(bad)
        go(pg, f"{c}-watch"); pg.wait_for_selector(".scene"); C = pg.evaluate("""id=>{const c=CASES[id];return{scenes:c.watch.map(w=>w.t),n:c.decisions.length,opts:c.decisions.map(d=>d.opts.map(o=>!!o.best)),breaks:c.breaks.length,pick:c.pick,q:c.questions.length,gone:Object.entries(c.parts).filter(([,p])=>p.gone).map(([k,p])=>[k,p.hurts.length]),pushes:c.pushes.length,inputs:c.size.inputs.map(i=>[i.k,i.min,i.max])}}""", c)
        # Watch: every step, every part, taking parts out
        for i, t in enumerate(C["scenes"]):
            if pg.inner_text(".scene h2") != t: fail(f"{c}: step {i+1} shows the wrong text")
            if i < len(C["scenes"]) - 1: pg.click("#next")
        if not pg.is_disabled("#next"): fail(f"{c}: Next still works after the last step")
        if not pg.locator("text=Now design it yourself").is_visible(): fail(f"{c}: no way on from the walkthrough")
        pg.wait_for_function("n=>document.querySelectorAll('#chap .was').length===n", arg=len(C["scenes"]), timeout=240000)
        for k, hurts in C["gone"]:
            pg.click(f'g[data-v="{k}"]'); pg.click("text=Take it out")
            if not pg.locator("svg .gone").count() or pg.locator("svg .bad").count() != hurts: fail(f"{c}: taking out {k} shows the wrong damage")
        pg.keyboard.press("Escape")
        if not pg.locator(".scene").count(): fail(f"{c}: Escape doesn't return to the walkthrough")
        # Clarify
        go(pg, f"{c}-clarify")
        for i in range(C["pick"]): pg.click(f"#q{i}")
        if C["q"] > C["pick"] and not pg.is_disabled(f"#q{C['pick']}"): fail(f"{c}: too many questions can be chosen")
        pg.click("text=Ask the interviewer");
        if pg.locator(".re").count() != C["q"]: fail(f"{c}: some answers are missing")
        # Size
        go(pg, f"{c}-size")
        for k, lo, hi in C["inputs"]:
            for v in (lo, hi):
                pg.fill(f"#s-{k}", str(v)); t = pg.inner_text("main")
                if "NaN" in t or "undefined" in t or "Infinity" in t: fail(f"{c}: broken number at {k}={v}")
        # Decide: every option, then the strong answer
        go(pg, f"{c}-decide")
        for k in range(C["n"]):
            order = [i for i, x in enumerate(C["opts"][k]) if not x] + [i for i, x in enumerate(C["opts"][k]) if x]
            for i in order:
                pg.click(f"#side .opts button:nth-child({i+1})"); marks = pg.locator("svg .bad").count(); best = C["opts"][k][i]
                if best == bool(marks): fail(f"{c}: decision {k+1}, option {i+1} is marked wrongly")
                if not pg.locator(".opts .best").count() == int(best): fail(f"{c}: decision {k+1} highlights the wrong option")
            if k == 0:
                pg.click("button:text-is('Speak')"); pg.wait_for_timeout(50)
                if "use a queue" not in pg.input_value("#side textarea"): fail(f"{c}: speech didn't arrive")
                pg.click("button:text-is('Stop listening')"); pg.click("text=Get Claude's feedback"); pg.wait_for_selector(".fb:not([hidden])")
                if "<b>" not in pg.inner_text(".fb"): fail(f"{c}: feedback isn't shown as plain text")
            pg.click("text=Show a strong answer")
            if pg.locator(".beats dd").count() != 4: fail(f"{c}: decision {k+1} has no strong answer")
            pg.click("text=Next decision" if k < C["n"] - 1 else "text=Now break it"); pg.wait_for_timeout(60)
        # Break
        for k in range(C["breaks"]):
            if not pg.locator("svg .bad").count(): fail(f"{c}: failure {k+1} marks nothing")
            pg.click("text=Show what happens"); pg.click("text=Next failure" if k < C["breaks"] - 1 else "text=Try a mock interview"); pg.wait_for_timeout(60)
        # Mock
        pg.wait_for_selector("text=Start the interview")
        for k in range(C["pushes"]):
            d = pg.locator("details.item").nth(k)
            if d.get_attribute("open") is None: d.locator("summary").click()
            d.locator("text=Compare answers").click()
            if not pg.locator("details.item").nth(k).locator(".pair").is_visible(): fail(f"{c}: follow-up {k+1} shows no answer")
        pg.click("text=Start the interview"); pg.wait_for_selector("#t-mock"); pg.fill("#t-mock", "I would use a queue"); pg.click("button:text-is('Answer')"); pg.wait_for_selector(".msg.me")
        pg.click("text=Finish and score"); pg.wait_for_selector(".score")
        # Recall
        go(pg, f"{c}-recall"); pg.click("button:text-is('Turn the card')"); pg.click("button:text-is('Solid')"); pg.locator("g[data-act]").first.click()
        if not pg.locator("text=In 7 days").count(): fail(f"{c}: a known card didn't move on")
        for m in pg.evaluate(MESSAGES, c) + pg.evaluate(LABELS, c): fail(f"{c}: {m}")
        pg.wait_for_timeout(1000); s = pg.evaluate("id=>SAVED[id]", c)
        if not s or len(s["cards"]) != 1 or len(s["scores"]) != 1 or s["watched"] != len(C["scenes"]): fail(f"{c}: progress wasn't saved: {s and [len(s['cards']), len(s['scores']), s['watched']]}")
        print("  walked through" if len(bad) == before else f"  {len(bad)-before} problems")
    # The basics: every animation, the list, and one page from Play to the daily review
    if "basics" in sys.argv or len(sys.argv) == 1:
        print("basics"); before = len(bad)
        for m in pg.evaluate(BASICS, ENDS): fail(m)
        go(pg, "basics"); pg.wait_for_function("()=>document.querySelectorAll('.pic svg').length===Basics.list.length", timeout=30000)
        go(pg, "basics-gpu"); pg.wait_for_selector("#bplay"); pg.select_option("#speed", "1.5"); pg.click("#bplay"); pg.wait_for_timeout(400); a = pg.inner_text("#bm0"); pg.click("text=Pause"); pg.wait_for_timeout(150); a = pg.inner_text("#bm0"); pg.wait_for_timeout(700)
        if pg.inner_text("#bm0") != a: fail("basics: Pause doesn't stop the animation")
        pg.click("text=Resume"); pg.wait_for_selector("text=Play again", timeout=240000)
        if (pg.inner_text("#bm0"), pg.inner_text("#bm1")) != ("17", "11"): fail("basics: the numbers at the end are wrong")
        pg.click("text=Show the answer"); pg.wait_for_selector("#bans li"); go(pg, "basics"); pg.wait_for_selector(".bcard em")
        pg.wait_for_timeout(1000)
        if not pg.evaluate("SAVED.basics?.shown['seen-gpu'] && SAVED.basics.shown.gpu"): fail("basics: progress wasn't saved")
        for i in pg.evaluate("Basics.list.map(b=>b.id)"):
            go(pg, f"basics-{i}"); pg.wait_for_function("()=>document.querySelector('#bm0')?.textContent!==undefined&&document.querySelectorAll('.panel svg g').length>6", timeout=5000)
        ph = page(390, 844, "dark", "phone"); ph.goto(URL + "#basics-gpu", wait_until="domcontentloaded"); ph.wait_for_selector("#bplay"); ph.select_option("#speed", "1.5"); ph.click("#bplay"); ph.wait_for_timeout(1500)
        if ph.inner_text("#bm1") == ph.inner_text("#bm0"): fail("basics: on a phone, both sides run at once")
        ph.wait_for_selector("text=Play again", timeout=30000)
        if (ph.inner_text("#bm0"), ph.inner_text("#bm1")) != ("17", "11"): fail("basics: the numbers at the end are wrong on a phone")
        ph.context.close()
        go(pg, "basics-queue"); pg.wait_for_selector("#bplay"); pg.click("#bplay"); pg.wait_for_timeout(100); go(pg, "home"); pg.wait_for_selector(".st.ready")
        if pg.evaluate("Basics.playing"): fail("basics: an animation runs on after you leave")
        print("  walked through" if len(bad) == before else f"  {len(bad)-before} problems")
    if not ids: b.close(); print(f"\n{len(bad)} problems" if bad else "\nEverything works"); sys.exit(1 if bad else 0)
    # Review collects cards from every case, and the map shows progress
    go(pg, "review"); pg.wait_for_selector("text=Turn the card"); n = int(pg.inner_text("#due")); pg.click("text=Turn the card"); pg.click("text=Missed it"); pg.wait_for_timeout(60)
    if int(pg.inner_text("#due")) != n - 1: fail("review: the count didn't go down")
    go(pg, "home"); pg.wait_for_selector(".st.ready")
    if pg.locator(".st.done").count() != len(ids): fail("home: finished cases aren't marked")
    # A second visit in the same browser remembers, without the saved copy
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_selector(".st.done")
    # Read aloud speaks the text of each step
    go(pg, f"{ids[0]}-watch"); pg.click("#voice"); pg.wait_for_timeout(300)
    if not pg.evaluate("SPOKE.length"): fail("read aloud: nothing was spoken")
    # A reading cut short by the browser must stop the walkthrough, not race through it
    pg.evaluate("window.CUT='hidden'"); n = pg.evaluate("SPOKE.length"); pg.wait_for_function("()=>document.querySelector('#play').textContent.startsWith('Play')", timeout=240000); pg.wait_for_timeout(900)
    if pg.evaluate("SPOKE.length") > n + 1: fail("read aloud: it carried on after being cut off")
    # Layout at three widths in both themes, without Claude, and with reduced motion on the phone
    for w, h, theme in [(390, 844, "light"), (390, 844, "dark"), (820, 1100, "dark"), (1280, 900, "light"), (1920, 1080, "dark")]:
        q = page(w, h, theme, f"{w}px {theme}", False, reduced_motion="reduce" if w == 390 else "no-preference"); q.goto(URL, wait_until="domcontentloaded"); q.wait_for_selector(".st.ready")
        for h2 in ["home", "review", "basics"] + ["basics-" + i for i in q.evaluate("Basics.list.map(b=>b.id)")] + [f"{c}-{s}" for c in ids for s in STAGES]:
            q.evaluate("h=>{location.hash=h}", h2); q.wait_for_timeout(90)
            wide = q.evaluate("document.documentElement.scrollWidth-innerWidth")
            if wide > 0: fail(f"{w}px {theme} {h2}: {wide}px too wide")
            clip = q.evaluate("""()=>[...document.querySelectorAll('main button,main a,main p,main h1,main h2,main h3,header a')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!='inline').map(e=>e.textContent.slice(0,40))""")
            if clip: fail(f"{w}px {theme} {h2}: text is cut off: {clip}")
            small = q.evaluate("""()=>[...document.querySelectorAll('button,a.btn,nav a,summary')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<40).map(e=>e.textContent.slice(0,30))""")
            if small: fail(f"{w}px {theme} {h2}: hard to press: {small[:3]}")
        q.context.close()
    b.close()
print(f"\n{len(bad)} problems" if bad else "\nEverything works"); sys.exit(1 if bad else 0)
