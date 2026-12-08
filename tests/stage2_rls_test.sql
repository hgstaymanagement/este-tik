-- Stage 2 database test. Always rolls back (the final RAISE aborts the transaction), so it leaves no data.
-- Replace :user_a with the UUID of a real user in auth.users. A throwaway user B is created and discarded.
do $$
declare
  a uuid := ':user_a'::uuid; b uuid := gen_random_uuid(); cid uuid; n int; res text := '';
begin
  insert into auth.users (id, email, aud, role) values (b, 'rls-test-b@example.invalid', 'authenticated', 'authenticated');

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.contacts (full_name, phone, email) values ('RLS Test A', '+63 917 555 0101', ' Test.A@Example.com ') returning id into cid;
  select count(*) into n from public.contacts where phone_normalized = '09175550101'; res := res || 'phone normalised match=' || n || '; ';
  select count(*) into n from public.contacts where email_normalized = 'test.a@example.com'; res := res || 'email normalised match=' || n || '; ';
  begin insert into public.documents (storage_path, file_name) values ('x', 'x'); res := res || 'doc without link ALLOWED(bad); ';
  exception when check_violation then res := res || 'doc without link blocked; '; end;
  begin insert into storage.objects (bucket_id, name, owner) values ('estate-tik-files', a || '/ok.png', a); res := res || 'A upload own folder ok; ';
  exception when others then res := res || 'A upload own folder BLOCKED(bad); '; end;
  begin insert into storage.objects (bucket_id, name, owner) values ('estate-tik-files', b || '/bad.png', a); res := res || 'A upload B folder ALLOWED(bad); ';
  exception when others then res := res || 'A upload B folder blocked; '; end;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.contacts where id = cid; res := res || 'B sees A contact=' || n || '; ';
  update public.contacts set full_name = 'hacked' where id = cid; get diagnostics n = row_count; res := res || 'B updated A rows=' || n || '; ';
  delete from public.contacts where id = cid; get diagnostics n = row_count; res := res || 'B deleted A rows=' || n || '; ';
  select count(*) into n from storage.objects where bucket_id = 'estate-tik-files' and name like a || '/%'; res := res || 'B sees A files=' || n || '; ';
  begin insert into public.contact_roles (contact_id, role, user_id) values (cid, 'Seller', a); res := res || 'B insert as A ALLOWED(bad); ';
  exception when others then res := res || 'B insert as A blocked; '; end;

  reset role;
  raise exception 'TEST RESULT: %', res;
end $$;
