-- Private bucket; files must live under <auth user id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('estate-tik-files', 'estate-tik-files', false, 10485760,
  array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy "own files select" on storage.objects for select to authenticated
  using (bucket_id = 'estate-tik-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'estate-tik-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files update" on storage.objects for update to authenticated
  using (bucket_id = 'estate-tik-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'estate-tik-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
