-- Row-level security: default deny for every table. Supabase exposes the
-- public schema through its Data API to the `anon` and `authenticated` roles;
-- with RLS enabled and no permissive policy, those roles can read nothing.
-- The application server connects with a privileged role (table owner) and
-- performs all writes through validated, rate-limited endpoints.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('revoke all on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;

revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from anon, authenticated;

-- The only public read: published content (and the revision it points to).
grant select on public.content_pages, public.content_revisions, public.service_categories, public.countries to anon, authenticated;

create policy public_read_published_pages on public.content_pages
  for select to anon, authenticated using (status = 'published');
create policy public_read_published_revisions on public.content_revisions
  for select to anon, authenticated using (
    exists (select 1 from public.content_pages p where p.current_revision_id = content_revisions.id and p.status = 'published')
  );
create policy public_read_categories on public.service_categories for select to anon, authenticated using (true);
create policy public_read_countries on public.countries for select to anon, authenticated using (true);

-- Future tables are default-deny too.
alter default privileges in schema public revoke all on tables from anon, authenticated;
