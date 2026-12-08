-- Stage 5 database test. Always rolls back (the final RAISE aborts the transaction), so it leaves no data.
-- Replace :user_a with the UUID of a real user in auth.users. A throwaway user B is created and discarded.
do $$
declare a uuid := ':user_a'::uuid; b uuid := gen_random_uuid(); cid uuid; pid uuid; did uuid; vid uuid; res text := ''; n int; d date; hnote text;
begin
  insert into auth.users (id, email, aud, role) values (b, 'deal-test-b@example.invalid', 'authenticated', 'authenticated');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.contacts (full_name) values ('Deal Test') returning id into cid;
  insert into public.properties (title, category, transaction_type) values ('Deal house', 'House and Lot', 'For Sale') returning id into pid;
  insert into public.deals (contact_id, pipeline, stage, deal_amount, commission_rate, expected_commission)
    values (cid, 'sales', 'Offer / Negotiation', 6000000, 3, 180000) returning id into did;
  select count(*) into n from public.deal_stage_history h where h.deal_id = did and h.from_stage is null; res := res || 'history on create=' || n || '; ';

  perform public.move_deal_stage(did, 'Reservation / Documentation', 'Reservation fee received');
  select h.note into hnote from public.deal_stage_history h where h.deal_id = did and h.to_stage = 'Reservation / Documentation'; res := res || 'history note=[' || coalesce(hnote, '') || ']; ';
  perform public.move_deal_stage(did, 'Closed Won');
  select actual_closing into d from public.deals where id = did; res := res || 'closing date set=' || (d is not null) || '; ';
  perform public.move_deal_stage(did, 'Property Viewing', 'Reopened');
  select actual_closing into d from public.deals where id = did; res := res || 'closing cleared on reopen=' || (d is null) || '; ';
  begin perform public.move_deal_stage(did, 'Contract Signing'); res := res || 'lease stage on sales deal ALLOWED(bad); ';
  exception when check_violation then res := res || 'lease stage on sales deal blocked; '; end;
  update public.deals set deal_amount = 7000000 where id = did;
  select count(*) into n from public.deal_stage_history h where h.deal_id = did; res := res || 'history rows (expect 4)=' || n || '; ';
  begin update public.deals set commission_rate = 140 where id = did; res := res || 'rate 140 ALLOWED(bad); ';
  exception when check_violation then res := res || 'rate 140 blocked; '; end;
  insert into public.viewings (contact_id, property_id, deal_id, scheduled_at) values (cid, pid, did, now() + interval '1 day') returning id into vid;
  begin update public.viewings set status = 'maybe' where id = vid; res := res || 'bad viewing status ALLOWED(bad); ';
  exception when check_violation then res := res || 'bad viewing status blocked; '; end;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.deals where id = did; res := res || 'B sees A deal=' || n || '; ';
  select count(*) into n from public.deal_stage_history h where h.deal_id = did; res := res || 'B sees history=' || n || '; ';
  select count(*) into n from public.viewings where id = vid; res := res || 'B sees viewing=' || n || '; ';
  begin perform public.move_deal_stage(did, 'Closed Lost'); res := res || 'B moved A deal(bad); ';
  exception when others then res := res || 'B cannot move A deal; '; end;
  reset role;
  raise exception 'TEST RESULT: %', res;
end $$;
