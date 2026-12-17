-- User-owned profile and saved-article data for the public archive.
-- Archive article content remains static and public; never store it in user tables.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_articles (
  user_id uuid not null references auth.users (id) on delete cascade,
  article_id text not null check (char_length(article_id) between 1 and 128),
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);

alter table public.profiles enable row level security;
alter table public.saved_articles enable row level security;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.saved_articles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, delete on table public.saved_articles to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can read their own saved articles" on public.saved_articles;
create policy "Users can read their own saved articles"
  on public.saved_articles for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can save articles to their own account" on public.saved_articles;
create policy "Users can save articles to their own account"
  on public.saved_articles for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove their own saved articles" on public.saved_articles;
create policy "Users can remove their own saved articles"
  on public.saved_articles for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_profile_updated_at() from public;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_profile_updated_at();

-- Create the profile row when Supabase Auth creates a new user.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
