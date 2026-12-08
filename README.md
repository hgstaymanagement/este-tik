# Estate-Tik

Your Real Estate. Organized. A single-agent real estate CRM for property sales and leasing in the Philippines.
Built from `Estate-Tik_MVP_Specification.md`. **Current status: Stage 6 (Hardening and Handover) complete. All six roadmap stages are built.**

## What works in Stage 1
- Email and password sign-in, sign-out, and password recovery (Supabase Auth)
- Every route except `/login`, `/forgot-password` and `/auth/*` requires a signed-in user (`src/proxy.ts`)
- Responsive bento dashboard shell. Its figures are live database counts, so a new project shows zeros and empty states
- Database schema, row-level security (RLS) on every table, and a private storage bucket

## What works in Stage 2
- **Contacts:** create, edit, search (name, number, email, company), filter by status and role, multiple roles, status changes, archive and restore. Phone numbers are normalized (`+63 917…` equals `0917…`), and saving a contact whose number or email already exists shows a warning instead of merging. One-tap WhatsApp, Viber, Telegram, Messenger, Facebook, call and email links.
- **Properties:** create, edit, search and filter, multiple owners, category-specific fields, sale and lease pricing, authorization dates with expiry warnings, listing status changes, archive and restore.
- **Photos and documents (JPG, PNG, WebP, PDF, 10 MB each):** uploaded from the browser straight into the private bucket, shown through short-lived signed links.

## What works in Stage 3
- **Requirements:** several per contact, with budget range, multiple preferred locations, lot and floor area, bedrooms, bathrooms, parking, furnishing, required versus preferred features (preset tags plus custom ones), timeline and status.
- **Automatic suggestions:** saving a requirement, or creating, editing, re-statusing or archiving a property, recalculates matches. Only active requirements and open listings (Available, Reserved, Under Negotiation) are compared.
- **Transparent scores:** every match shows its percentage, a quality label, a per-criterion breakdown, and four lists: unmet mandatory requirements, conflicts, unknown or not listed, and what matches.
- **Your decisions are kept:** accept, record as sent, dismiss and restore are never reset by a recalculation. "Record as sent" only logs that you shared the details; nothing is ever sent automatically.
- **Manual matches:** add any property to a requirement even if criteria fail; the score still shows what does not fit.
- **Reverse matching:** a property page lists potential buyers and tenants; a requirement page lists matching properties.

### Scoring rules (`src/lib/matching.ts`)
Weights: location 30, budget 25, category 15, area 10, rooms and parking 10, other preferences 10.
- Only criteria the requirement states count. The score is points earned divided by the weight of those criteria.
- **Missing listing data is "unknown" and earns 0.** It is never treated as a match.
- **Hard requirements** (transaction type, category, budget above the maximum by more than 10%, minimum lot or floor area, bedrooms, bathrooms, parking) that fail on known data are listed as unmet mandatory and cap the label at "Has unmet requirements".
- **Required features** are looked up in the listing's amenities, inclusions, description and attributes. If not found they show as "required, but not listed" with the label "Check required features". A missing mention is not proof the feature is absent.
- **Soft conflicts** (up to 10% over budget, above a maximum area, furnishing mismatch, province-only location) lower the score and are listed.
- Related categories (for example Condominium and Townhouse) score 70%. Unrelated categories and the wrong transaction type are not suggested.
- Suggestions below 35% are not created automatically.
Run `npm test` for the 11 engine tests.

## What works in Stage 4
- **Follow-ups:** schedule with a contact, purpose, Manila date and time, method, priority, notes and optional property or requirement. Overdue, due-today and upcoming lists, plus history. Mark done, reschedule (the reschedule count is kept), cancel or edit.
- **Completing prompts the next step:** after "Done" you land on a pre-filled new follow-up form. Completing never changes the contact's status. An optional "what happened?" note is saved to the contact's activity.
- **Communication log:** record channel, direction, date and time, summary, client feedback, next action and related property or requirement. The contact page shows the timeline and can turn a "next action" into a follow-up. Estate-Tik does not read or sync external chats.
- **In-app notifications:** an overdue notice appears once each time a follow-up becomes overdue, plus a daily summary. The header shows the unread count.
- **Email reminders, sent server-side:** see below.

## Reminders: how they work
1. `pg_cron` runs `generate_reminders()` hourly. It writes the in-app notices and, in the three hours after each user's reminder time (default 8:00 Asia/Manila, set in Settings), one daily summary, only when something is overdue or due today. Every notification has a unique key, so repeats are impossible.
2. `pg_cron` calls the `send-reminders` Edge Function every 15 minutes when emails are queued. It sends through Resend, with the notification id as an idempotency key, and records `sent` or `failed` with the error. Failures retry up to 3 times. Delivery status is visible on the Notifications page.
3. Nothing depends on a browser being open or on where the app is hosted.

### Turning on email (one-time)
1. Create a Resend account and an API key. To send to any address, verify a sending domain in Resend. Without one, Resend only delivers to the account owner's own email.
2. Supabase dashboard, Edge Functions, Secrets: add `RESEND_API_KEY`, and optionally `REMINDER_FROM` (for example `Estate-Tik <reminders@yourdomain.com>`) and `SITE_URL` (your app URL, for the link in each email).
3. Until the key exists, queued emails stay "waiting" with a clear message and go out automatically once it is set.
Migration 5 contains placeholders for a fresh project; the estate-tik project already has the job scheduled.
Tests: `npm test` (34 tests), the browser suite in `tests/e2e`, and the SQL checks in `tests/`. See `docs/TESTING.md`.

## What works in Stage 5
- **Separate pipelines:** sales (9 stages) and leasing (10 stages), exactly as in the spec. The database rejects a stage that does not belong to the deal's pipeline.
- **Deals link, they do not copy:** a deal needs an existing contact and property. A sale needs a property listed for sale; a lease needs one listed for lease. The owner or lessor is read from the property.
- **Stage changes and history:** one database call (`move_deal_stage`) changes the stage and a database trigger records the history, so history cannot be skipped by any code path. Closing sets the actual closing date; reopening clears it. A one-tap advance never closes a deal.
- **Commission:** rate, expected commission (calculated from amount and rate when left empty) and actual commission, plus deal amount, expected and actual closing dates, notes, activities, viewings and documents on each deal.
- **Viewings:** schedule against a contact and property (optionally a requirement or deal), record the outcome, cancel or mark no-show. Completing logs the visit to the contact's history and offers the next follow-up.
- **Dashboard:** all nine metrics from the spec, calculated from live records, with overdue and today's follow-ups first, upcoming viewings, deals needing attention (closing within 7 days, past its expected closing date, or no stage change for 7 days), recent activity, recently added contacts and properties, and the six quick actions.
- **Reports:** contacts by status, role and lead source; listings by type and status; requirements; follow-ups; matches; deals by stage per pipeline; closed sales and leases; expected and actual commission (all time and this year).

## What Stage 6 added
- **Export your data** (header menu: Settings > Export): CSV for contacts, properties, requirements, follow-ups and deals (Excel-safe, formula-injection-safe), plus a full JSON backup in restore order. Exports are logged in an append-only audit trail (counts only).
- **Backup and restore:** `scripts/restore-backup.mjs`, `supabase/restore_post.sql` and `docs/BACKUP_RESTORE.md`, including a restore drill.
- **Security hardening:** Content-Security-Policy and other headers, friendly error pages that never show details, a locked-down platform function, a database security audit (`tests/rls_audit.sql`) and automated secret and unsafe-code scans. See `docs/SECURITY.md`.
- **Accessibility and responsiveness:** found and fixed unreadable buttons, sideways overflow on phones, a missing heading and missing page titles; added a skip link and proper landmarks. Verified in a real browser (`tests/e2e`).
- **Loading indicators:** a spinner while any page loads (it waits 150ms so fast pages never flash it) and a spinner inside every busy button, including sign-in. With reduced motion it pulses instead of spinning.
- **Send a test email** button in Settings for end-to-end delivery checks.
- **Handover documents:** `docs/DEPLOYMENT.md` (Vercel, Cloudflare, Supabase), `docs/BACKUP_RESTORE.md`, `docs/SECURITY.md`, `docs/TESTING.md`.

Excluded from the MVP by your spec and not built: message ingestion, social posting, a public portal, teams, e-signatures, advanced commission accounting, native apps. A PWA install option is deliberately left for later.

## Setup
1. `npm install`
2. `cp .env.example .env.local` and fill in your Supabase URL and publishable key (Project Settings, API).
3. In Supabase, Authentication: create your user (Users, Add user) and **turn off "Allow new users to sign up"**.
4. Set the Site URL to your app URL and add `<site>/auth/callback` to the redirect URLs.
5. `npm run dev` and open http://localhost:3000

## Database
SQL lives in `supabase/migrations/`. The estate-tik project already has both files applied.
For a fresh project: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
Timestamps are stored in UTC and shown in Asia/Manila (`src/lib/dates.ts`).

## Checks
`npm run lint`, `npx tsc --noEmit`, `npm run build`
`tests/stage2_rls_test.sql` checks user isolation and storage rules; it always rolls back. Replace `:user_a` with a real user id and run it in the Supabase SQL editor.

## Security notes
- Only the publishable key is used in the browser. Never put the service-role key in a `NEXT_PUBLIC_` variable.
- RLS scopes every row to `auth.uid()`. Stage 6 adds automated RLS tests.
- Storage paths must start with the user's ID; the bucket is private (use signed URLs for display).

## Deploy (Vercel)
Import the repo, add the three `NEXT_PUBLIC_*` variables, then point your Cloudflare domain at it.
Backup, export and restore instructions are added in Stage 6.
