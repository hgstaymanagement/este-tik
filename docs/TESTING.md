# Test report and checklists

## Automated (run these yourself)
| Command | What it covers | Result when written |
|---|---|---|
| `npm test` | 34 tests: matching engine, Manila date handling, deal rules, CSV export and injection safety, backup table order against the real foreign keys, secret and unsafe-code scans, link and search sanitisation | 34 pass |
| `npx tsc --noEmit` and `npm run lint` | Type and code checks | clean |
| `npm run build` | Production build | passes |
| `tests/e2e` (see its README) | Real Chromium against a stand-in Supabase: 25 pages x phone and desktop, plus sign-in pages and dark mode. Checks overflow, WCAG A/AA via axe-core (including colour contrast), one main and one h1, console errors with the CSP active, security headers, redirects, CSV and backup downloads | 0 problems |
| SQL files in `tests/` | RLS isolation, deals and stage history, reminder generator, security configuration audit (run in the Supabase SQL editor) | all pass; they roll back and leave no data |

Bugs found and fixed by Stage 6 testing: outlined buttons rendered white text on a light background (unreadable); the backup download would have failed on the five link tables; the sign-in page and Reports overflowed on phones; the dashboard lacked a page heading; page titles were missing.

## Not tested from here (please do these)
- [ ] **A real email.** Settings > Send a test email, after adding `RESEND_API_KEY`. Confirm it arrives and Notifications shows Sent. Then confirm a daily summary arrives at your reminder time.
- [ ] **A real restore drill** (see `BACKUP_RESTORE.md`).
- [ ] **A real phone.** Install nothing; open the deployed site on your phone: sign in, add a contact, schedule a follow-up, upload a photo from the camera roll, and tap through the tab bar. Check the keyboard does not hide form fields.
- [ ] **File upload end to end** with a real photo and a real PDF, including a file over 10 MB (should be refused) and a file type such as `.docx` (should be refused).
- [ ] **Password reset** through the real email link.
- [ ] Browsers: current Safari on iPhone, Chrome on Android, and one desktop browser.

## Feature acceptance checklist (use real records)
- [ ] A contact can hold several roles; saving a number or email that already exists warns and lets you choose.
- [ ] A property has several owners, photos and a PDF; a past-due or soon-due authorization is flagged.
- [ ] A requirement produces explained matches; an unmet requirement (for example too few bedrooms) is shown as unmet and the label is not "Strong match".
- [ ] Accepting, dismissing and "record as sent" survive a recalculation.
- [ ] A follow-up that passes its time shows as overdue, produces an in-app notice, and is included in the next daily summary email once.
- [ ] Completing a follow-up offers the next one and does not change the contact's status.
- [ ] A sales deal cannot use a lease stage; every stage change appears in the history with its note.
- [ ] Closing a deal sets the actual closing date; the dashboard and Reports counts change accordingly.
- [ ] Archive a contact, property and deal; they disappear from lists, stay in exports, and can be restored.
- [ ] Every CSV opens correctly in Excel (names with accents and the peso sign display properly).
