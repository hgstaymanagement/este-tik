"""Checks the loading indicators. Start the stand-in server with MOCK_DELAY=900 so loading states last long enough to see."""
import base64, json, os, time
from playwright.sync_api import sync_playwright
BASE = "http://localhost:3200"; U = "b574914e-5f9d-4845-bb00-e50b6c1736fc"; HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(HERE, "shots"), exist_ok=True)
b64 = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")
exp = int(time.time()) + 3600
jwt = ".".join([b64(b'{"alg":"HS256","typ":"JWT"}'), b64(json.dumps({"sub": U, "exp": exp, "role": "authenticated", "aud": "authenticated"}).encode()), "sig"])
session = {"access_token": jwt, "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "refresh_token": "r", "user": {"id": U, "aud": "authenticated", "role": "authenticated", "email": "agent@example.com", "app_metadata": {}, "user_metadata": {}}}
cookie = {"name": "sb-127-auth-token", "value": "base64-" + b64(json.dumps(session).encode()), "domain": "localhost", "path": "/"}
BTN_FX = "(() => { const b = document.querySelector('form button.btn'); const c = getComputedStyle(b, '::before'); return {disabled: b.disabled, text: b.textContent.trim(), dot: c.content, anim: c.animationName}; })()"
results = []
def check(name, ok, extra=""): results.append(ok); print(("ok   " if ok else "FAIL ") + name, extra)
with sync_playwright() as p:
    br = p.chromium.launch()
    # 1. sign-in shows a busy button with a spinner, then lands on the dashboard
    ctx = br.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page()
    pg.goto(BASE + "/login", wait_until="networkidle")
    pg.fill("input[name=email]", "agent@example.com"); pg.fill("input[name=password]", "a-long-password"); pg.click("form button.btn")
    pg.wait_for_timeout(350); fx = pg.evaluate(BTN_FX)
    check("sign-in button is disabled and shows a spinner while signing in", fx["disabled"] and fx["anim"] == "spin" and fx["dot"] == '""', fx)
    pg.locator(".auth-card").screenshot(path=os.path.join(HERE, "shots", "loading-login.png"))
    pg.wait_for_url("**/dashboard", timeout=10000)
    check("sign-in completes and opens the dashboard", pg.locator("h1.sr-only").inner_text() == "Dashboard"); ctx.close()
    # 2. tapping a tab shows the page spinner and a spinner on the tab, which disappear when the page arrives
    ctx = br.new_context(viewport={"width": 390, "height": 844}); ctx.add_cookies([cookie]); pg = ctx.new_page()
    pg.goto(BASE + "/dashboard", wait_until="networkidle")
    pg.click("nav.dock >> text=Contacts"); pg.wait_for_timeout(450)
    check("page-level loading indicator appears while a page loads", pg.locator("main .loading[role=status]").is_visible() and pg.locator("main .loading .spinner").count() == 1)
    pg.screenshot(path=os.path.join(HERE, "shots", "loading-page.png"))
    pg.wait_for_selector("h1:has-text('Contacts')", timeout=10000); pg.wait_for_timeout(200)
    check("indicators disappear once the page has loaded", pg.locator(".loading").count() == 0)
    # 3. a fast page never flashes the indicator (it only appears after a short delay)
    check("the loading indicator waits before appearing", pg.evaluate("getComputedStyle(document.createElement('div')).animationDelay") is not None and "0.15s" in " ".join(pg.evaluate("[...document.styleSheets].flatMap(s => [...s.cssRules]).filter(r => r.selectorText === '.loading').map(r => r.style.animation)")))
    ctx.close()
    # 4. reduced motion swaps spinning for a gentle pulse
    ctx = br.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce"); pg = ctx.new_page()
    pg.goto(BASE + "/login", wait_until="networkidle"); pg.fill("input[name=email]", "a@example.com"); pg.fill("input[name=password]", "a-long-password"); pg.click("form button.btn"); pg.wait_for_timeout(300)
    check("with reduced motion the spinner pulses instead of spinning", pg.evaluate(BTN_FX)["anim"] == "pulse"); ctx.close()
    br.close()
raise SystemExit(0 if all(results) else 1)
