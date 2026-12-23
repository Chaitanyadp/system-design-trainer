# Takes one picture of one page: python3 tests/shot.py <hash> <light|dark> <width> [selector or milliseconds ...]
import sys, threading, http.server, pathlib
from playwright.sync_api import sync_playwright
site = str(pathlib.Path(__file__).parent.parent / "site")
class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=site, **k)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet); threading.Thread(target=srv.serve_forever, daemon=True).start()
page, theme, width, *acts = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": int(width), "height": 900}, color_scheme=theme); pg.on("pageerror", lambda e: print("error:", e))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html#{page}", wait_until="domcontentloaded"); pg.wait_for_timeout(600)
    for a in acts: pg.wait_for_timeout(int(a)) if a.isdigit() else pg.click(a, timeout=4000)
    pg.screenshot(path="/tmp/shot.png"); wide = pg.evaluate("document.documentElement.scrollWidth-innerWidth"); print("/tmp/shot.png", "too wide" if wide > 0 else "ok"); b.close()
