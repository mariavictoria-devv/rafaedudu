-- Aparência da lista: cores e fontes escolhidas no painel.
alter table public.listas add column if not exists tema jsonb not null default '{}'::jsonb;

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
