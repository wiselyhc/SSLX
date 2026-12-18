-- Private correction requests. Users can create pending requests and read only their own.
-- All status changes and moderation use the authenticated Edge Function with service role.
create table if not exists public.edit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id text not null check (char_length(article_id) between 1 and 128),
  article_title text not null check (char_length(article_title) between 1 and 500),
  proposed_correction text not null check (char_length(proposed_correction) between 1 and 5000),
  reason_and_sources text not null default '' check (char_length(reason_and_sources) <= 3000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text not null default '' check (char_length(admin_note) <= 2000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  admin_notified_at timestamptz
);
create index if not exists edit_requests_user_created_idx on public.edit_requests(user_id,created_at desc);
create index if not exists edit_requests_pending_idx on public.edit_requests(status,created_at) where status='pending';
alter table public.edit_requests enable row level security;
revoke all on table public.edit_requests from anon, authenticated;
grant select on table public.edit_requests to authenticated;
grant insert (user_id,article_id,article_title,proposed_correction,reason_and_sources) on table public.edit_requests to authenticated;
drop policy if exists "Users can read their own edit requests" on public.edit_requests;
create policy "Users can read their own edit requests" on public.edit_requests for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users can submit pending edit requests" on public.edit_requests;
create policy "Users can submit pending edit requests" on public.edit_requests for insert to authenticated with check ((select auth.uid())=user_id and status='pending' and admin_note='' and reviewed_at is null and admin_notified_at is null);

-- Per-account insert throttling prevents noisy queues and email-notification abuse.
create or replace function public.limit_edit_request_submissions()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pending_count integer; recent_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
  select count(*) into pending_count from public.edit_requests where user_id=new.user_id and status='pending';
  select count(*) into recent_count from public.edit_requests where user_id=new.user_id and created_at > now()-interval '24 hours';
  if pending_count>=10 or recent_count>=20 then raise exception 'Edit request rate limit reached'; end if;
  return new;
end;
$$;
revoke all on function public.limit_edit_request_submissions() from public, anon, authenticated;
drop trigger if exists limit_edit_request_submissions on public.edit_requests;
create trigger limit_edit_request_submissions before insert on public.edit_requests for each row execute function public.limit_edit_request_submissions();
