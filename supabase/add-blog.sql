-- Blog: posts Derrick writes in the admin Blog tab, and their photos.
-- Run this once in Supabase → SQL Editor (safe to run again).
-- It's also at the end of schema.sql, for new setups.

create table if not exists public.blog_posts (
  id           text primary key default gen_random_uuid()::text,
  title        text not null check (char_length(trim(title)) between 1 and 160),
  -- The end of the post's web address: /blog/<slug>
  slug         text not null unique check (char_length(slug) <= 80 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  summary      text not null default '' check (char_length(summary) <= 300),
  cover_path   text check (char_length(cover_path) <= 200),   -- a file in the blog-images bucket
  -- The post itself as structured data (never HTML). See lib/blog/content.ts.
  body         jsonb not null check (octet_length(body::text) <= 400000),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  -- Boise date. A published post with a future date stays hidden until then.
  publish_date date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (status = 'draft' or publish_date is not null)
);
create index if not exists blog_posts_live_idx on public.blog_posts (status, publish_date desc);

-- Visitors can read a post only once it's published and its date has come.
-- Only Derrick can see drafts, or add, change and delete posts.
alter table public.blog_posts enable row level security;
drop policy if exists "Anyone can read published" on public.blog_posts;
create policy "Anyone can read published" on public.blog_posts
  for select to anon, authenticated
  using (status = 'published' and publish_date <= (now() at time zone 'America/Boise')::date);
drop policy if exists "Admin can do everything" on public.blog_posts;
create policy "Admin can do everything" on public.blog_posts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.blog_posts from anon;
grant select on public.blog_posts to anon;
grant select, insert, update, delete on public.blog_posts to authenticated;

-- Photos for posts. "public" means a photo can be shown on the site by its
-- web address; it does not let visitors list, add or delete files.
-- Images only, 5 MB each at most.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog-images', 'blog-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Blog images: admin only" on storage.objects;
create policy "Blog images: admin only" on storage.objects
  for all to authenticated
  using (bucket_id = 'blog-images' and public.is_admin())
  with check (bucket_id = 'blog-images' and public.is_admin());

-- Tell Supabase's API about the change right away (otherwise it can say
-- "Could not find the table ... in the schema cache" for a while).
notify pgrst, 'reload schema';
