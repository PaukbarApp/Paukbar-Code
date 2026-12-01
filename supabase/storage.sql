-- Paukbar storage for "Materialbörse" images. Run after schema.sql in the Supabase SQL editor.
-- Public bucket: everyone may view images by URL. Uploads only into your own folder <user-id>/…,
-- JPEG only, max. 600 KB; banned users cannot upload. Delete: own files, or admins.
-- (Supabase needs a SELECT policy for list() and remove(); it only covers own files and admins,
-- the public bucket URL is how everyone else sees a picture.)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zettel', 'zettel', true, 600000, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 600000, allowed_mime_types = array['image/jpeg'];

drop policy if exists "zettel upload own folder" on storage.objects;
create policy "zettel upload own folder" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'zettel'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not coalesce((select banned from public.profiles where id = auth.uid()), true)
  );

drop policy if exists "zettel delete own or admin" on storage.objects;
create policy "zettel delete own or admin" on storage.objects for delete to authenticated
  using (bucket_id = 'zettel' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "zettel read own or admin" on storage.objects;
create policy "zettel read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'zettel' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
