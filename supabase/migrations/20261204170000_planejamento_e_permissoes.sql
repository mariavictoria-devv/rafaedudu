-- Permissões que faltavam: deixa quem entrou com login mexer nas próprias listas
-- (as regras de segurança continuam valendo: cada um só vê o que é seu).
grant select, insert, update, delete
  on public.listas, public.presentes, public.reservas, public.presencas
  to authenticated;

-- Planejamento do casamento (convidados, mesas, madrinhas, orçamento...).
-- Um registro por conta; só o dono lê e altera.
create table if not exists public.planejamentos (
  dono uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
alter table public.planejamentos enable row level security;
drop policy if exists "dono do planejamento" on public.planejamentos;
create policy "dono do planejamento" on public.planejamentos
  for all to authenticated
  using (dono = auth.uid()) with check (dono = auth.uid());
grant select, insert, update, delete on public.planejamentos to authenticated;
