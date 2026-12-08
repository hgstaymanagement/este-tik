# Security and privacy review (Stage 6)

## Verified in this build
| Safeguard (spec section 8) | Evidence |
|---|---|
| RLS on every private table | Audit query `tests/rls_audit.sql` on the live project: all 20 tables have RLS and at least one policy; no always-true policies; no policy for anonymous or public roles; every policy is scoped to the signed-in user |
| Cross-user isolation | Rollback-only SQL tests with a second throwaway user (`tests/stage2_rls_test.sql`, `stage5_deals_test.sql`): the other user can read, change and delete nothing and cannot call the reminder generator |
| Private storage, size and type limits | Bucket is private, 10 MB, JPEG/PNG/WebP/PDF only; per-user folder policies tested; the app also checks type, size and path before recording a file |
| Time-limited file links | Files are shown through signed links that expire after one hour |
| Secure authentication | Supabase Auth; every page and download requires a verified session (`getUser`, not a cached cookie); signed-out requests redirect to login or return 401 |
| No service-role key in the app | Automated scan of all source files; only three public variables exist |
| Safe error handling | Friendly error pages show a reference code only; save failures show generic messages; no `console` logging anywhere (automated scan) |
| No unsafe HTML | No `dangerouslySetInnerHTML`, `eval` or `innerHTML` (automated scan); contact links accept only `https`, `http`, `tel`, `viber` and `mailto` |
| Search cannot alter queries | Search text is stripped of filter-syntax characters before use (tested) |
| CSV formula injection | Cells starting with `= + - @` are neutralised in exports (tested) |
| Security headers | Content-Security-Policy, HSTS, X-Frame-Options (deny), nosniff, Referrer-Policy, Permissions-Policy; `X-Powered-By` removed. Verified in a real browser with no console errors |
| Dependencies | `npm audit --omit=dev`: 0 known vulnerabilities at build time |
| Audit-relevant history | Stage history is written by a database trigger; communication log and viewings are timestamped; exports are recorded in an append-only audit table (counts only, no personal data) |
| Reminder generator and Edge Function | Generator cannot be called by clients; the function only sends rows already queued for the account owner and uses idempotency keys |
| Locked-down helper function | A Supabase platform function that clients could call was revoked (migration 8); new tables still receive RLS automatically (tested) |

## Known limits and recommendations
- **Script CSP:** `script-src` allows `'unsafe-inline'` because Next.js injects inline bootstrap scripts. A per-request nonce policy is the stricter upgrade.
- **Turn on multi-factor sign-in and use a long unique password.** This app is single-user and the Supabase account is the key to everything.
- **Sign-ups are off** in Supabase; keep it that way. Login attempts are rate limited by Supabase Auth.
- **Email** contains client names (the daily summary). Use a mailbox you control and a verified sending domain.
- **Exports and backups** contain personal data; store and delete them carefully.
- Third-party processors: Supabase (database, storage, auth), Vercel (hosting), Resend (email), Cloudflare (DNS). Check their data-location and data-processing terms for your obligations.
- A browser extension or a stolen unlocked phone can still expose data: lock your phone and sign out on shared devices.

## Philippine Data Privacy Act of 2012 (practical notes, not legal advice)
Estate-Tik stores personal information of clients. As the person deciding what is collected and why, you are likely a personal information controller, and your brokerage may have its own policies and obligations. In practice:
- Collect only what you need and tell clients why (a short privacy notice and consent line on your inquiry form or first message).
- Keep records only as long as needed. **Archive** contacts and properties you no longer need; use the exports to give a client a copy of their data on request.
- Keep exports and backups secure; delete old copies.
- Know your steps if data is lost or exposed (change passwords, review Supabase Auth logs, notify those affected and the National Privacy Commission where required).
- Confirm with your brokerage and a qualified adviser whether registration or other duties apply to you.
