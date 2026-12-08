"""Downloads every export from the running app (against the stand-in server) and checks the files."""
import base64, csv, io, json, time, urllib.request
BASE = "http://localhost:3200"; U = "b574914e-5f9d-4845-bb00-e50b6c1736fc"
b64 = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")
exp = int(time.time()) + 3600
jwt = ".".join([b64(b'{"alg":"HS256","typ":"JWT"}'), b64(json.dumps({"sub": U, "exp": exp, "role": "authenticated", "aud": "authenticated"}).encode()), "sig"])
session = {"access_token": jwt, "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "refresh_token": "r", "user": {"id": U, "aud": "authenticated", "role": "authenticated", "email": "agent@example.com", "app_metadata": {}, "user_metadata": {}}}
cookie = "sb-127-auth-token=base64-" + b64(json.dumps(session).encode())
def get(path):
    r = urllib.request.urlopen(urllib.request.Request(BASE + path, headers={"Cookie": cookie}))
    return r.headers, r.read().decode("utf-8")
ok = True
for slug in ["contacts", "properties", "requirements", "follow-ups", "deals"]:
    h, body = get(f"/export/{slug}")
    rows = list(csv.reader(io.StringIO(body.lstrip("\ufeff"))))
    good = h["Content-Type"].startswith("text/csv") and "attachment" in h["Content-Disposition"] and body.startswith("\ufeff") and len(rows) > 1 and h["Cache-Control"] == "no-store" and "user_id" not in rows[0]
    ok &= good; print("ok  " if good else "FAIL", slug, f"{len(rows)-1} rows, {len(rows[0])} columns")
h, body = get("/export/backup"); data = json.loads(body)
good = data["app"] == "estate-tik" and data["user_id"] == U and set(data["counts"]) >= {"contacts", "properties", "deals", "viewings"} and data["counts"]["contacts"] == 3
ok &= good; print("ok  " if good else "FAIL", "backup", data["counts"])
try: get("/export/nonsense"); ok = False; print("FAIL unknown export was served")
except Exception as e: print("ok   unknown export refused:", getattr(e, "code", e))
raise SystemExit(0 if ok else 1)
