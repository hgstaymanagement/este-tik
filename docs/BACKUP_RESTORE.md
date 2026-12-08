# Backup and restore

## What to back up, and how often
| Layer | How | How often |
|---|---|---|
| Records (everything in the database) | Export > **Download full backup** (JSON) | Weekly, and before every migration |
| Spreadsheets for reading or sharing | Export > the five CSV files | When you need them |
| Photos and documents | Supabase > Storage > `estate-tik-files` > select the folder > Download | Monthly, and after large uploads |
| Whole database (optional, extra safety) | Supabase paid plans include daily backups; on any plan you can run `supabase db dump` | Per your plan |

Store backups somewhere other than the laptop you work on (an encrypted drive or private cloud folder). They contain personal information of your clients, so protect and eventually delete old copies in line with your own privacy obligations.

## Restore drill (do this once, now, into a scratch project)
A backup you have never restored is a guess. Create a free scratch Supabase project and rehearse:
1. Apply the migrations in `supabase/migrations` in order (`npx supabase link --project-ref <scratch ref>` then `npx supabase db push`).
2. From your computer:
   ```bash
   npm install
   SUPABASE_URL=https://<scratch ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<scratch service-role key> \
   RESTORE_EMAIL=you@example.com RESTORE_PASSWORD='a strong password' \
   node scripts/restore-backup.mjs estate-tik-backup-YYYY-MM-DD.json
   ```
   The script creates your user with the **original user id** (so every record and file path stays valid), refuses to run on a project that already has data, inserts tables in an order that respects every relationship, and prints expected versus found row counts for each table.
3. In the scratch project's SQL editor, run `supabase/restore_post.sql` (moves the ET-, RQ- and DL- reference counters past the restored records).
4. Upload the files you downloaded back into `estate-tik-files`, keeping the folder structure (`<user id>/properties/...`, `<user id>/deals/...`).
5. Sign in to the scratch project through the app and spot-check contacts, a deal's stage history, and a property photo.
6. Delete the scratch project, and its service-role key, when you are done.

**Restoring for real** is the same, into a new project, followed by updating the three `NEXT_PUBLIC_*` values in Vercel and the Supabase Auth URL settings, and re-adding the Edge Function secrets.

## What is and is not included
- Included in the backup: contacts and roles, properties and owners, requirements and locations, matches and your decisions on them, deals with full stage history, follow-ups, communication log, viewings, document records, tags, and the audit trail.
- Not included: the photo and document files themselves (copy them as above), in-app notifications and email delivery logs (they regenerate), and your login password (recreated during restore).

## Honest status of this procedure
The table order used by the backup and the script is verified by an automated test against the real foreign keys of the live database, the backup download is tested end to end, and the script has been syntax-checked. **The restore script has not been executed against a live Supabase project from here**, because that needs your credentials. Run the drill above once before you rely on it.
