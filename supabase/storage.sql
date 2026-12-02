-- Paukbar storage for the Börse. Run after schema.sql in the Supabase SQL editor (it can run again safely).
-- Bucket "zettel" (public, old pictures from before the update): stays exactly as public as it was; nobody
-- uploads there any more. Delete: own files, or admins.
-- Bucket "materials" (private, everything new: PDFs and pictures): only signed-in users may open a file, and only
-- while its entry is readable (public.can_read_zettel – classes play no role). Nobody uploads or deletes with the
-- app key: the Edge Function "materials" does that with signed upload links after checking the files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zettel', 'zettel', true, 600000, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 600000, allowed_mime_types = array['image/jpeg'];

drop policy if exists "zettel upload own folder" on storage.objects; -- new uploads go to "materials"

drop policy if exists "zettel delete own or admin" on storage.objects;
create policy "zettel delete own or admin" on storage.objects for delete to authenticated
  using (bucket_id = 'zettel' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "zettel read own or admin" on storage.objects;
create policy "zettel read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'zettel' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 10485760, array['application/pdf', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf', 'image/jpeg'];

drop policy if exists "materials read when entry readable" on storage.objects;
create policy "materials read when entry readable" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'materials'
    and exists (select 1 from public.zettel z
                 where z.bucket = 'materials'
                   and (name = z.file_path or name = z.thumb_path or name = z.image_path or name = any(z.more_paths))
                   and public.can_read_zettel(z.owner, z.status, z.bucket))
  );
