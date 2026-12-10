-- =====================================================================
-- Lista de presentes + painel dos noivos
-- Cole este arquivo inteiro no Supabase: SQL Editor -> New query -> Run.
-- Pode rodar de novo sem problema (ele não apaga dados).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- tabelas ----------

create table if not exists public.listas (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug        text not null unique,
  tipo        text not null default 'chá de panela',
  titulo      text not null default '',
  casal       text not null default '',
  descricao   text not null default '',
  data_evento date,
  hora        text not null default '',
  local_nome  text not null default '',
  endereco    text not null default '',
  mapa_url    text not null default '',
  pix_chave   text not null default '',
  pix_nome    text not null default '',
  pix_cidade  text not null default '',
  capa_url    text not null default '',
  mensagem    text not null default '',
  publicada   boolean not null default true,
  criada_em   timestamptz not null default now()
);

create table if not exists public.presentes (
  id         uuid primary key default gen_random_uuid(),
  lista_id   uuid not null references public.listas(id) on delete cascade,
  tipo       text not null default 'livre' check (tipo in ('livre','link','vaquinha')),
  nome       text not null default '',
  descricao  text not null default '',
  foto_url   text not null default '',
  link       text not null default '',
  valor      numeric(12,2),
  quantidade int not null default 1 check (quantidade >= 1),
  categoria  text not null default '',
  ordem      int not null default 0,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- quem tirou o quê / contribuições via pix
create table if not exists public.reservas (
  id          uuid primary key default gen_random_uuid(),
  lista_id    uuid not null references public.listas(id) on delete cascade,
  presente_id uuid references public.presentes(id) on delete set null,
  nome        text not null,
  contato     text not null default '',
  mensagem    text not null default '',
  valor       numeric(12,2),
  metodo      text not null default 'loja' check (metodo in ('loja','pix')),
  status      text not null default 'reservado' check (status in ('reservado','pendente','confirmado','cancelado')),
  criada_em   timestamptz not null default now()
);

-- confirmações de presença
create table if not exists public.presencas (
  id        uuid primary key default gen_random_uuid(),
  lista_id  uuid not null references public.listas(id) on delete cascade,
  nome      text not null,
  vai       boolean not null default true,
  pessoas   int not null default 1 check (pessoas between 0 and 30),
  contato   text not null default '',
  mensagem  text not null default '',
  criada_em timestamptz not null default now()
);

-- colunas novas (para quem já rodou uma versão anterior)
alter table public.listas add column if not exists pix_tipo text not null default 'celular';
-- cores e fontes do site dos convidados (escolhidas em "aparência" no painel)
alter table public.listas add column if not exists tema jsonb not null default '{}'::jsonb;

create index if not exists presentes_lista_idx on public.presentes(lista_id);
create index if not exists reservas_lista_idx  on public.reservas(lista_id);
create index if not exists reservas_pres_idx   on public.reservas(presente_id);
create index if not exists presencas_lista_idx on public.presencas(lista_id);

-- ---------- segurança: só os noivos mexem nos próprios dados ----------

alter table public.listas    enable row level security;
alter table public.presentes enable row level security;
alter table public.reservas  enable row level security;
alter table public.presencas enable row level security;

drop policy if exists "dono lista" on public.listas;
create policy "dono lista" on public.listas for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists "dono presentes" on public.presentes;
create policy "dono presentes" on public.presentes for all to authenticated
  using (exists (select 1 from public.listas l where l.id = lista_id and l.owner = auth.uid()))
  with check (exists (select 1 from public.listas l where l.id = lista_id and l.owner = auth.uid()));

drop policy if exists "dono reservas" on public.reservas;
create policy "dono reservas" on public.reservas for all to authenticated
  using (exists (select 1 from public.listas l where l.id = lista_id and l.owner = auth.uid()))
  with check (exists (select 1 from public.listas l where l.id = lista_id and l.owner = auth.uid()));

drop policy if exists "dono presencas" on public.presencas;
create policy "dono presencas" on public.presencas for all to authenticated
  using (exists (select 1 from public.listas l where l.id = lista_id and l.owner = auth.uid()))
  with check (exists (select 1 from public.listas l where l.id = lista_id and l.owner = auth.uid()));

-- ---------- o que os convidados podem fazer (sem login) ----------

-- 1. ver a lista publicada (sem nomes de quem deu o quê)
create or replace function public.lista_publica(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'lista', (select json_build_object(
        'id', l.id, 'slug', l.slug, 'tipo', l.tipo, 'titulo', l.titulo, 'casal', l.casal,
        'descricao', l.descricao, 'data_evento', l.data_evento, 'hora', l.hora,
        'local_nome', l.local_nome, 'endereco', l.endereco, 'mapa_url', l.mapa_url,
        'pix_chave', l.pix_chave, 'pix_nome', l.pix_nome, 'pix_cidade', l.pix_cidade,
        'capa_url', l.capa_url, 'mensagem', l.mensagem, 'tema', l.tema)
      from public.listas l where l.slug = p_slug and l.publicada),
    'presentes', coalesce((select json_agg(json_build_object(
        'id', p.id, 'tipo', p.tipo, 'nome', p.nome, 'descricao', p.descricao,
        'foto_url', p.foto_url, 'link', p.link, 'valor', p.valor,
        'quantidade', p.quantidade, 'categoria', p.categoria,
        'escolhidos', (select count(*) from public.reservas r where r.presente_id = p.id and r.status <> 'cancelado' and (p.tipo <> 'vaquinha')),
        'confirmado', (select coalesce(sum(r.valor),0) from public.reservas r where r.presente_id = p.id and r.status = 'confirmado'),
        'pendente',   (select coalesce(sum(r.valor),0) from public.reservas r where r.presente_id = p.id and r.status = 'pendente')
      ) order by p.ordem, p.criado_em)
      from public.presentes p join public.listas l on l.id = p.lista_id
      where l.slug = p_slug and l.publicada and p.ativo), '[]'::json)
  );
$$;

-- 2. escolher um presente ou avisar que mandou um pix
create or replace function public.reservar(
  p_presente uuid, p_nome text, p_mensagem text default '', p_contato text default '',
  p_valor numeric default null, p_metodo text default 'loja')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_p public.presentes; v_ok boolean; v_usados int; v_id uuid;
begin
  if coalesce(trim(p_nome),'') = '' then raise exception 'informe seu nome'; end if;
  if p_metodo not in ('loja','pix') then raise exception 'forma inválida'; end if;
  select * into v_p from public.presentes where id = p_presente and ativo;
  if not found then raise exception 'presente não encontrado'; end if;
  select publicada into v_ok from public.listas where id = v_p.lista_id;
  if not coalesce(v_ok,false) then raise exception 'lista indisponível'; end if;
  if p_metodo = 'pix' and (p_valor is null or p_valor <= 0) then raise exception 'informe o valor'; end if;
  if v_p.tipo = 'vaquinha' and p_metodo <> 'pix' then raise exception 'vaquinha é só por pix'; end if;
  if v_p.tipo <> 'vaquinha' then
    select count(*) into v_usados from public.reservas where presente_id = v_p.id and status <> 'cancelado';
    if v_usados >= v_p.quantidade then raise exception 'esse presente já foi escolhido'; end if;
  end if;
  insert into public.reservas(lista_id, presente_id, nome, mensagem, contato, valor, metodo, status)
  values (v_p.lista_id, v_p.id, left(trim(p_nome),120), left(coalesce(p_mensagem,''),1000),
          left(coalesce(p_contato,''),120),
          case when p_metodo = 'pix' then round(p_valor,2) else v_p.valor end,
          p_metodo, case when p_metodo = 'pix' then 'pendente' else 'reservado' end)
  returning id into v_id;
  return v_id;
end $$;

-- 3. confirmar presença no evento
create or replace function public.confirmar_presenca(
  p_slug text, p_nome text, p_vai boolean default true, p_pessoas int default 1,
  p_mensagem text default '', p_contato text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_lista uuid; v_id uuid;
begin
  if coalesce(trim(p_nome),'') = '' then raise exception 'informe seu nome'; end if;
  select id into v_lista from public.listas where slug = p_slug and publicada;
  if v_lista is null then raise exception 'lista indisponível'; end if;
  insert into public.presencas(lista_id, nome, vai, pessoas, mensagem, contato)
  values (v_lista, left(trim(p_nome),120), coalesce(p_vai,true),
          greatest(0, least(30, coalesce(p_pessoas,1))),
          left(coalesce(p_mensagem,''),1000), left(coalesce(p_contato,''),120))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.lista_publica(text) from public;
revoke all on function public.reservar(uuid,text,text,text,numeric,text) from public;
revoke all on function public.confirmar_presenca(text,text,boolean,int,text,text) from public;
grant execute on function public.lista_publica(text) to anon, authenticated;
grant execute on function public.reservar(uuid,text,text,text,numeric,text) to anon, authenticated;
grant execute on function public.confirmar_presenca(text,text,boolean,int,text,text) to anon, authenticated;

-- ---------- fotos dos presentes ----------

insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

drop policy if exists "fotos leitura" on storage.objects;
create policy "fotos leitura" on storage.objects for select
  using (bucket_id = 'fotos');

drop policy if exists "fotos envio" on storage.objects;
create policy "fotos envio" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos apagar" on storage.objects;
create policy "fotos apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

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

-- ===== presença com acompanhantes (migração 20261207120000) =====
-- Confirmação de presença com acompanhantes e "login" por nome + telefone.
-- Cada telefone confirma uma vez só por lista; se a pessoa voltar, ela vê (e pode mudar) a resposta dela.

alter table public.presencas add column if not exists acompanhantes text[] not null default '{}';
alter table public.presencas add column if not exists telefone text not null default '';
alter table public.presencas add column if not exists atualizada_em timestamptz;

-- só os números do telefone, sem o 55 do Brasil
create or replace function public._so_telefone(p text)
returns text language sql immutable set search_path = public as $$
  select case
    when length(d) in (12, 13) and d like '55%' then substr(d, 3)
    else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x;
$$;

-- primeiro nome sem acento e em minúsculas (pra "Júlia" e "julia silva" darem certo)
create or replace function public._primeiro_nome(p text)
returns text language sql immutable set search_path = public as $$
  select translate(lower(split_part(trim(coalesce(p, '')), ' ', 1)),
    'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
$$;

update public.presencas set telefone = public._so_telefone(contato) where telefone = '' and contato <> '';
create index if not exists presencas_tel_idx on public.presencas(lista_id, telefone);

-- a pessoa "entra" com nome e telefone e vê se já respondeu
create or replace function public.minha_presenca(p_slug text, p_nome text, p_telefone text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_lista uuid; v_tel text := public._so_telefone(p_telefone); r public.presencas;
begin
  select id into v_lista from public.listas where slug = p_slug and publicada;
  if v_lista is null then raise exception 'lista indisponível'; end if;
  if length(v_tel) < 10 then raise exception 'informe seu telefone com DDD'; end if;
  select * into r from public.presencas
   where lista_id = v_lista and telefone = v_tel
   order by coalesce(atualizada_em, criada_em) desc limit 1;
  if not found then return null; end if;
  if public._primeiro_nome(r.nome) <> public._primeiro_nome(p_nome) then
    raise exception 'esse telefone já confirmou presença com outro nome. use o mesmo nome da primeira vez.';
  end if;
  return json_build_object('nome', r.nome, 'vai', r.vai, 'pessoas', r.pessoas,
    'acompanhantes', r.acompanhantes, 'mensagem', r.mensagem, 'criada_em', r.criada_em);
end $$;

-- confirmar (ou mudar) a presença; o telefone é obrigatório e não deixa duplicar
create or replace function public.confirmar_presenca2(
  p_slug text, p_nome text, p_telefone text, p_vai boolean default true, p_pessoas int default 1,
  p_acompanhantes text[] default '{}', p_mensagem text default '')
returns json language plpgsql security definer set search_path = public as $$
declare v_lista uuid; v_tel text := public._so_telefone(p_telefone); v_id uuid; v_nome_antigo text;
        v_pess int; v_acomp text[]; v_novo boolean := true;
begin
  if coalesce(trim(p_nome), '') = '' then raise exception 'informe seu nome'; end if;
  if length(v_tel) < 10 then raise exception 'informe seu telefone com DDD'; end if;
  select id into v_lista from public.listas where slug = p_slug and publicada;
  if v_lista is null then raise exception 'lista indisponível'; end if;

  if coalesce(p_vai, true) then
    v_pess := greatest(1, least(30, coalesce(p_pessoas, 1)));
    select coalesce(array_agg(left(trim(a), 120)), '{}') into v_acomp
      from unnest(coalesce(p_acompanhantes, '{}')) a where trim(coalesce(a, '')) <> '';
    if coalesce(array_length(v_acomp, 1), 0) <> v_pess - 1 then
      raise exception 'escreva o nome de cada pessoa que vai com você';
    end if;
  else
    v_pess := 0; v_acomp := '{}';
  end if;

  -- uma confirmação por telefone em cada lista (trava pra dois cliques ao mesmo tempo não duplicarem)
  perform pg_advisory_xact_lock(hashtext(v_lista::text || v_tel));
  select id, nome into v_id, v_nome_antigo from public.presencas
   where lista_id = v_lista and telefone = v_tel
   order by coalesce(atualizada_em, criada_em) desc limit 1;

  if v_id is not null then
    if public._primeiro_nome(v_nome_antigo) <> public._primeiro_nome(p_nome) then
      raise exception 'esse telefone já confirmou presença com outro nome. use o mesmo nome da primeira vez.';
    end if;
    v_novo := false;
    update public.presencas set nome = left(trim(p_nome), 120), vai = coalesce(p_vai, true), pessoas = v_pess,
      acompanhantes = v_acomp, mensagem = left(coalesce(p_mensagem, ''), 1000),
      contato = left(trim(p_telefone), 120), atualizada_em = now()
     where id = v_id;
  else
    insert into public.presencas(lista_id, nome, vai, pessoas, acompanhantes, mensagem, contato, telefone)
    values (v_lista, left(trim(p_nome), 120), coalesce(p_vai, true), v_pess, v_acomp,
            left(coalesce(p_mensagem, ''), 1000), left(trim(p_telefone), 120), v_tel)
    returning id into v_id;
  end if;
  return json_build_object('id', v_id, 'novo', v_novo);
end $$;

revoke all on function public.minha_presenca(text, text, text) from public;
revoke all on function public.confirmar_presenca2(text, text, text, boolean, int, text[], text) from public;
grant execute on function public.minha_presenca(text, text, text) to anon, authenticated;
grant execute on function public.confirmar_presenca2(text, text, text, boolean, int, text[], text) to anon, authenticated;

-- "eu escolhi": a pessoa digita nome e telefone e vê os presentes que escolheu (com o link da loja)
create index if not exists reservas_lista_idx on public.reservas(lista_id);

create or replace function public.meus_presentes(p_slug text, p_nome text, p_telefone text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_lista uuid; v_tel text := public._so_telefone(p_telefone); v_res json; v_algum boolean;
begin
  select id into v_lista from public.listas where slug = p_slug and publicada;
  if v_lista is null then raise exception 'lista indisponível'; end if;
  if length(v_tel) < 10 then raise exception 'informe seu telefone com DDD'; end if;
  select exists(select 1 from public.reservas r where r.lista_id = v_lista and r.status <> 'cancelado'
                and public._so_telefone(r.contato) = v_tel) into v_algum;
  select coalesce(json_agg(json_build_object(
      'id', r.id, 'presente_id', p.id, 'nome', coalesce(p.nome, 'presente removido da lista'),
      'tipo', p.tipo, 'foto_url', coalesce(p.foto_url, ''), 'link', coalesce(p.link, ''),
      'valor', r.valor, 'metodo', r.metodo, 'status', r.status, 'criada_em', r.criada_em)
      order by r.criada_em), '[]'::json)
    into v_res
    from public.reservas r left join public.presentes p on p.id = r.presente_id
   where r.lista_id = v_lista and r.status <> 'cancelado'
     and public._so_telefone(r.contato) = v_tel
     and public._primeiro_nome(r.nome) = public._primeiro_nome(p_nome);
  if v_algum and json_array_length(v_res) = 0 then
    raise exception 'esse telefone escolheu presentes com outro nome. use o mesmo nome da primeira vez.';
  end if;
  return v_res;
end $$;

grant execute on function public.meus_presentes(text, text, text) to anon, authenticated;
