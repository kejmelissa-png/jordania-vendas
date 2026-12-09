-- Rode isto no Supabase: SQL Editor → New query → colar → Run.
-- Pode rodar quantas vezes quiser: ele cria o que faltar e refaz as permissões.
create table if not exists public.dados (
  user_id uuid primary key references auth.users(id) on delete cascade,
  doc jsonb not null,
  atualizado timestamptz not null default now()
);
alter table public.dados add column if not exists atualizado timestamptz not null default now();
alter table public.dados enable row level security;
grant select, insert, update on public.dados to authenticated;
drop policy if exists "dono le"     on public.dados;
drop policy if exists "dono cria"   on public.dados;
drop policy if exists "dono altera" on public.dados;
create policy "dono le"     on public.dados for select to authenticated using (auth.uid() = user_id);
create policy "dono cria"   on public.dados for insert to authenticated with check (auth.uid() = user_id);
create policy "dono altera" on public.dados for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
