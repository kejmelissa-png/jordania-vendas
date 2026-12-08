-- Rode isto uma vez no Supabase: SQL Editor → New query → colar → Run.
create table if not exists public.dados (
  user_id uuid primary key references auth.users(id) on delete cascade,
  doc jsonb not null,
  atualizado timestamptz not null default now()
);
alter table public.dados enable row level security;
create policy "dono le"      on public.dados for select using (auth.uid() = user_id);
create policy "dono cria"    on public.dados for insert with check (auth.uid() = user_id);
create policy "dono altera"  on public.dados for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
