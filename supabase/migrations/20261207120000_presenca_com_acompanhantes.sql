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
