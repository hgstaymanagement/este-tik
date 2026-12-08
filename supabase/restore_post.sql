-- Run once after restoring a backup. Moves the reference counters past the restored records so new records
-- (ET-, RQ-, DL- numbers) never collide with them.
select setval('public.property_ref_seq', greatest(1, coalesce((select max(substring(listing_ref from 4)::int) from public.properties where listing_ref ~ '^ET-[0-9]+$'), 0)));
select setval('public.requirement_ref_seq', greatest(1, coalesce((select max(substring(reference from 4)::int) from public.requirements where reference ~ '^RQ-[0-9]+$'), 0)));
select setval('public.deal_ref_seq', greatest(1, coalesce((select max(substring(reference from 4)::int) from public.deals where reference ~ '^DL-[0-9]+$'), 0)));
