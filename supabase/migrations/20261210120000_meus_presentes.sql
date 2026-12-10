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
