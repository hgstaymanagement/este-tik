# Browser tests (responsive, accessibility, security headers, exports)

These run the production build in a real Chromium against a small stand-in for Supabase (`mock.js`) that serves sample data,
so no real data is touched. They check, on a 390px phone and a 1280px desktop, plus dark mode:
no horizontal overflow, WCAG 2.0/2.1 A and AA violations (including colour contrast) via axe-core, one `<main>` and one `<h1>` per page,
no console errors with the Content-Security-Policy active, the security headers, the signed-out redirect, and the CSV and backup downloads.

```bash
cd tests/e2e && npm init -y && npm i axe-core && pip install playwright && playwright install chromium && cd ../..
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test NEXT_PUBLIC_SITE_URL=http://localhost:3200
npm run build
node tests/e2e/mock.js &          # stand-in Supabase on :54321
npx next start -p 3200 &
python3 tests/e2e/run.py          # prints "DISTINCT PROBLEMS: 0" when clean; screenshots go to tests/e2e/shots
python3 tests/e2e/export_check.py
```
The sample cookie name (`sb-127-auth-token`) comes from the stand-in URL's host, so keep the URL as shown.
