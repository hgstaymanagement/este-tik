import base64, json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(HERE, "shots"), exist_ok=True)
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3200"
U = "b574914e-5f9d-4845-bb00-e50b6c1736fc"
i = lambda p, n: f"{p}0000000-0000-4000-8000-00000000000{n}"
C, P, R, D = i("c", 1), i("a", 1), i("e", 1), i("d", 1)
PAGES = ["/dashboard", "/contacts", f"/contacts/{C}", "/contacts/new", f"/contacts/{C}/log", "/properties", f"/properties/{P}", "/properties/new",
         "/matching", f"/matching/{R}", "/matching/new", "/follow-ups", f"/follow-ups/{i('f', 0)}", "/follow-ups/new", "/deals", f"/deals/{D}", "/deals/new",
         "/viewings", "/viewings/new", "/reports", "/notifications", "/settings", "/export", "/activities/new", "/login"]
AXE = open(os.path.join(HERE, "node_modules/axe-core/axe.min.js")).read()
b64 = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")
exp = int(time.time()) + 3600
jwt = ".".join([b64(b'{"alg":"HS256","typ":"JWT"}'), b64(json.dumps({"sub": U, "exp": exp, "role": "authenticated", "aud": "authenticated"}).encode()), "sig"])
session = {"access_token": jwt, "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "refresh_token": "r",
           "user": {"id": U, "aud": "authenticated", "role": "authenticated", "email": "agent@example.com", "app_metadata": {}, "user_metadata": {}}}
cookie = {"name": "sb-127-auth-token", "value": "base64-" + b64(json.dumps(session).encode()), "domain": "localhost", "path": "/"}
SHOTS = {"/dashboard", f"/deals/{D}", "/follow-ups", f"/matching/{R}", "/reports", f"/properties/{P}"}

problems, summary = [], []
with sync_playwright() as p:
    br = p.chromium.launch()
    # 1. security headers and the auth guard (no cookie)
    ctx0 = br.new_context(); r = ctx0.request.get(BASE + "/login")
    h = {k.lower(): v for k, v in r.headers.items()}
    need = ["content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "strict-transport-security"]
    print("HEADERS:", {k: (k in h) for k in need}, "| x-powered-by present:", "x-powered-by" in h)
    print("CSP:", h.get("content-security-policy"))
    rr = ctx0.request.get(BASE + "/dashboard", max_redirects=0); print("signed-out /dashboard ->", rr.status, rr.headers.get("location"))
    re_ = ctx0.request.get(BASE + "/export/contacts", max_redirects=0); print("signed-out /export/contacts ->", re_.status, re_.headers.get("location"))
    ctx0.close()
    for name, vp in [("mobile", {"width": 390, "height": 844}), ("desktop", {"width": 1280, "height": 900})]:
        ctx = br.new_context(viewport=vp, device_scale_factor=1); ctx.add_cookies([cookie])
        for path in PAGES:
            pg = ctx.new_page(); errs = []
            pg.on("console", lambda m, errs=errs: errs.append(m.text[:160]) if m.type == "error" else None)
            pg.on("pageerror", lambda e, errs=errs: errs.append("pageerror: " + str(e)[:160]))
            pg.goto(BASE + path, wait_until="networkidle")
            over = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            pg.evaluate(AXE)
            res = pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes[0].target.join(' '),h:v.nodes[0].failureSummary.slice(0,150)})))")
            title = pg.title(); mains = pg.locator("main").count(); h1 = pg.locator("h1").count()
            if path in SHOTS: pg.screenshot(path=os.path.join(HERE, "shots", f"{name}-{path.strip('/').replace('/','_')[:28]}.png"), full_page=True)
            summary.append((name, path, over, len(res), title, mains, h1, len(errs)))
            for v in res: problems.append((name, path, v))
            for e in errs: problems.append((name, path, {"id": "CONSOLE", "impact": "error", "n": 1, "t": "", "h": e}))
            if path.endswith(("/login",)) is False and over > 1: problems.append((name, path, {"id": "OVERFLOW", "impact": "layout", "n": 1, "t": "", "h": f"{over}px wider than the viewport"}))
            if over > 1:
                culprits = pg.evaluate("""() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0,4).map(e => e.tagName + '.' + (e.className||'').toString().slice(0,40) + ' w=' + Math.round(e.getBoundingClientRect().width) + ' "' + (e.textContent||'').trim().slice(0,30) + '"')""")
                print("OVERFLOW", name, path, over, culprits)
            pg.close()
        ctx.close()
    # signed-out sign-in pages, and dark mode on a few pages
    for scheme, paths, ck in [("light", ["/login", "/forgot-password"], False), ("dark", ["/dashboard", "/contacts", f"/deals/{D}", "/follow-ups", "/matching/" + R], True)]:
        ctx = br.new_context(viewport={"width": 390, "height": 844}, color_scheme=scheme)
        if ck: ctx.add_cookies([cookie])
        for path in paths:
            pg = ctx.new_page(); pg.goto(BASE + path, wait_until="networkidle"); pg.evaluate(AXE)
            res = pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes[0].target.join(' '),h:v.nodes[0].failureSummary.slice(0,170)})))")
            summary.append((scheme, path, pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"), len(res), pg.title(), pg.locator("main").count(), pg.locator("h1").count(), 0))
            for v in res: problems.append((scheme, path, v))
            if scheme == "dark" and path == "/dashboard": pg.screenshot(path=os.path.join(HERE, "shots", "dark-dashboard.png"), full_page=True)
            pg.close()
        ctx.close()
    br.close()
print("\nPAGES CHECKED:", len(summary), "| with horizontal overflow:", sum(1 for x in summary if x[2] > 1), "| without exactly one <main>:", sum(1 for x in summary if x[5] != 1), "| without an <h1>:", [x[1] for x in summary if x[6] == 0][:6])
groups = {}
for vp, path, v in problems:
    g = groups.setdefault((v["id"], v["t"][:70]), {"impact": v["impact"], "pages": set(), "msg": v["h"]}); g["pages"].add(f"{vp}:{path[:24]}")
print("\nDISTINCT PROBLEMS:", len(groups))
for (vid, t), g in groups.items(): print(f"- {vid} [{g['impact']}] on {len(g['pages'])} page(s), e.g. {sorted(g['pages'])[0]} | target: {t} | {g['msg'][:170]!r}")
