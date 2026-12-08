# Deploying Estate-Tik (Vercel + Cloudflare + Supabase)

## 1. What goes where
| Setting | Where to set it | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel, Environment Variables | Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel | Safe for browsers. This is the only Supabase key the app uses |
| `NEXT_PUBLIC_SITE_URL` | Vercel | Your final address, for example `https://crm.yourdomain.com` (used in password-reset emails) |
| `RESEND_API_KEY`, `REMINDER_FROM`, `SITE_URL` | **Supabase** > Edge Functions > Secrets | Used only by the `send-reminders` function. Never put these in Vercel or the repo |
| Service-role key | **Nowhere in the app** | Only used on your own computer when running `scripts/restore-backup.mjs` |

## 2. Steps
1. Push the project to a private GitHub repository (`.env.local` is ignored by git).
2. In Vercel: Add New > Project > import the repo. Framework is detected as Next.js. Add the three `NEXT_PUBLIC_*` variables, then Deploy.
3. In Supabase > Authentication:
   - URL Configuration: set **Site URL** to your final address and add `https://<your address>/auth/callback` to **Redirect URLs**.
   - Providers > Email: keep the provider **enabled** and **turn off "Allow new users to sign up"**. Create your own user once under Users.
   - Consider enabling a leaked-password check and a minimum password length of 12.
4. Custom domain: Vercel > Settings > Domains > add your domain, then create the DNS record Vercel shows (usually a CNAME for a subdomain).
   In Cloudflare DNS, start with the record set to **DNS only** (grey cloud). If you later turn the orange proxy on, set SSL/TLS mode to **Full (strict)**.
5. Email reminders: follow "Turning on email" in the README (Resend key, verified sending domain, `REMINDER_FROM`, `SITE_URL`).
6. Run the smoke test below.

## 3. Smoke test after every deployment
- [ ] `/login` loads; a signed-out visit to `/dashboard` redirects to `/login`.
- [ ] Sign in; the dashboard shows. Sign out and back in.
- [ ] Forgot password: the email arrives and the reset link lands on the "Choose a new password" page.
- [ ] Add a contact, a property and a requirement; the match appears with its explanation.
- [ ] Schedule a follow-up; mark it done and see the next-follow-up prompt.
- [ ] Upload a photo to a property; it displays. Remove it.
- [ ] Settings > Send a test email; Notifications shows it as Sent within 15 minutes.
- [ ] Export > Download contacts (CSV) opens correctly in Excel or Sheets.

## 4. Updating and rolling back
- Code: push to GitHub and Vercel redeploys. To undo, Vercel > Deployments > pick the previous one > Promote to Production.
- Database: migrations in `supabase/migrations` only move forward. **Download a full backup (Export page) before applying any new migration.**
- Check the Supabase project is not paused: free projects can pause after a period of inactivity, which also stops the reminder jobs. Open the project (or upgrade) if reminders stop.

## 5. Costs to expect
Vercel and Supabase both have free tiers that suit a single user. Resend has a free tier with a monthly email allowance. The free Supabase tier does not include automatic daily backups, so the weekly export routine in `BACKUP_RESTORE.md` matters.
