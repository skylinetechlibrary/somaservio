-- Ensure public bucket for video thumbnails exists and policies allow secure access
-- 1) Create bucket if it doesn't already exist
insert into storage.buckets (id, name, public)
values ('video-thumbnails', 'video-thumbnails', true)
on conflict (id) do nothing;

-- 2) Policies for storage.objects limited to the video-thumbnails bucket
-- Public can read thumbnails
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'Video thumbnails are publicly accessible'
  ) then
    create policy "Video thumbnails are publicly accessible"
    on storage.objects for select
    using (bucket_id = 'video-thumbnails');
  end if;
end $$;

-- Only authenticated users can upload to their own folder (first folder = user id)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users can upload their own video thumbnails'
  ) then
    create policy "Users can upload their own video thumbnails"
    on storage.objects for insert
    with check (
      bucket_id = 'video-thumbnails'
      and auth.role() = 'authenticated'
      and auth.uid()::text = (storage.foldername(name))[1]
    );
  end if;
end $$;

-- Users can update their own thumbnails
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users can update their own video thumbnails'
  ) then
    create policy "Users can update their own video thumbnails"
    on storage.objects for update
    using (
      bucket_id = 'video-thumbnails'
      and auth.role() = 'authenticated'
      and auth.uid()::text = (storage.foldername(name))[1]
    );
  end if;
end $$;

-- Users can delete their own thumbnails
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users can delete their own video thumbnails'
  ) then
    create policy "Users can delete their own video thumbnails"
    on storage.objects for delete
    using (
      bucket_id = 'video-thumbnails'
      and auth.role() = 'authenticated'
      and auth.uid()::text = (storage.foldername(name))[1]
    );
  end if;
end $$;