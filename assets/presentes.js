// Área de presentes dentro do site do casamento (aba “presentes”).
import { sb } from './config.js';
import { exportarPDF } from './pdf.js';
import { esc, num, brl, safeUrl, dataLonga, diasAte, quando, toast, copiar, modal, msgErro, ordemCat, porCategoria } from './comum.js';
import { pixCopiaECola, normalizarChave, validarChave, qrSvg } from './pix.js';
import { PADRAO, PALETAS, FONTES_TITULO, FONTES_TEXTO, normalizar, aplicarTema, carregarFontes, contraste } from './tema.js';

/* ---------- ícones ---------- */
const sv = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  inicio: sv('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  presentes: sv('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>'),
  movimentacoes: sv('<path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/>'),
  presencas: sv('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7M16 11l2 2 4-4"/>'),
  evento: sv('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>'),
  abrir: sv('<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>'),
  sair: sv('<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 16l4-4-4-4M19 12H9"/>'),
  mais: sv('<path d="M12 5v14M5 12h14"/>'),
  copiar: sv('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>'),
  check: sv('<path d="m5 12 5 5 9-10"/>'),
  pix: sv('<path d="M12 3l9 9-9 9-9-9z"/><path d="M8.5 12h7"/>'),
  busca: sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  aparencia: sv('<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z"/>'),
  desfazer: sv('<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>'),
  foto: sv('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>'),
};

const NAV = [['inicio', 'resumo'], ['presentes', 'presentes'], ['movimentacoes', 'quem deu o quê'], ['presencas', 'presenças'], ['evento', 'evento e lista'], ['aparencia', 'aparência']];
const TIPOS_LISTA = ['chá de panela', 'chá de casa nova', 'chá bar', 'casamento', 'noivado', 'aniversário', 'outro'];
const CATS = ['cozinha', 'sala', 'quarto', 'banheiro', 'lavanderia', 'decoração', 'eletros', 'mesa posta', 'lua de mel', 'outros'].sort(ordemCat);
const TIPO_PRES = { livre: 'presente livre', link: 'link de loja', vaquinha: 'vaquinha' };

/* ---------- estado ---------- */
let root = null, opcoes = {};
let sess = null, LISTAS = [], L = null, PRES = [], RES = [], PRS = [];
let rota = 'inicio', busca = '', fMov = 'todos', fPres = 'todos', carregado = false, carregando = null;
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const ler = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

const urlLista = l => new URL('lista/?l=' + encodeURIComponent(l.slug), location.href.split('#')[0]).href;
const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const nomePres = id => (PRES.find(p => p.id === id) || {}).nome || 'presente removido';
const slugify = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'e').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const tot = (arr, f) => arr.filter(f).reduce((a, r) => a + (Number(r.valor) || 0), 0);

/* ---------- início ---------- */
const sub = () => { const r = (location.hash.split('/')[1] || 'inicio'); return NAV.some(n => n[0] === r) ? r : 'inicio'; };
const vivo = () => root && root.isConnected;
const go = k => '#presentes' + (k && k !== 'inicio' ? '/' + k : '');

// chamado pelo site sempre que a aba “presentes” é desenhada
export function montar(el, op = {}) {
  root = el; opcoes = op; rota = sub();
  if (carregado) return desenhar();
  root.innerHTML = '<div class="carregando">carregando a lista de presentes…</div>';
  if (!carregando) carregando = boot().finally(() => { carregando = null; });
}
export function definirSessao(s) {
  if ((s?.user?.id || null) !== (sess?.user?.id || null)) { LISTAS = []; L = null; PRES = []; RES = []; PRS = []; carregado = false; }
  sess = s;
}
async function boot() {
  const { data, error } = await sb.from('listas').select('*').order('criada_em');
  if (error) { carregado = false; if (vivo()) telaErro(error); return; }
  LISTAS = data || [];
  if (!LISTAS.length) { carregado = false; if (vivo()) telaCriar(); return; }
  L = LISTAS.find(l => l.id === ler('listaAtual')) || LISTAS[0];
  await carregar();
  carregado = true;
  if (vivo()) { rota = sub(); desenhar(); }
}

// números que aparecem no topo da página
const st = (v, l) => `<div class="stat"><b>${v}</b><span class="mono">${l}</span></div>`;
export function stats() {
  if (!L) return '';
  const itens = PRES.filter(p => p.tipo !== 'vaquinha' && p.ativo);
  const totalU = itens.reduce((a, p) => a + p.quantidade, 0);
  const escolh = RES.filter(r => r.status !== 'cancelado' && itens.some(p => p.id === r.presente_id)).length;
  const pessoas = PRS.filter(p => p.vai).reduce((a, p) => a + p.pessoas, 0);
  return st(brl(tot(RES, r => r.status === 'confirmado' && r.metodo === 'pix')), 'recebido no pix')
    + st(brl(tot(RES, r => r.status === 'pendente')), 'pix pra conferir')
    + st(escolh + ' / ' + totalU, 'presentes escolhidos')
    + st(pessoas, 'presenças confirmadas');
}
function atualizarStats() { const e = document.getElementById('stats'); if (e) e.innerHTML = stats(); }

async function carregar() {
  const [p, r, s] = await Promise.all([
    sb.from('presentes').select('*').eq('lista_id', L.id).order('ordem').order('criado_em'),
    sb.from('reservas').select('*').eq('lista_id', L.id).order('criada_em', { ascending: false }),
    sb.from('presencas').select('*').eq('lista_id', L.id).order('criada_em', { ascending: false }),
  ]);
  const e = p.error || r.error || s.error;
  if (e) { toast(msgErro(e)); }
  PRES = p.data || []; RES = r.data || []; PRS = s.data || [];
}

function telaErro(e) {
  root.innerHTML = `<div class="bloco" style="max-width:620px"><h3>Não consegui falar com o banco de dados</h3><p>${esc(msgErro(e))}</p><p class="nota" style="margin-top:10px">Se for a primeira vez, confira se o arquivo <b>supabase/schema.sql</b> já foi rodado no Supabase.</p><button class="btn" style="margin-top:16px" data-a="recarregar">tentar de novo</button></div>`;
}

/* ---------- primeira lista ---------- */
function formLista(primeira) {
  return `<h3>${primeira ? 'Vamos criar a sua lista' : 'Nova lista'}</h3>
   <p class="nota" style="margin:6px 0 16px">Dá pra mudar tudo isso depois, em “evento e lista”.</p>
   <form id="fc" class="form">
    <label class="f">tipo de lista<select name="tipo">${TIPOS_LISTA.map(t => `<option ${t === 'casamento' ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="f">nome do casal<input name="casal" value="${esc(primeira ? opcoes.casal || '' : '')}" placeholder="como vai aparecer na lista" required></label>
    <label class="f">data do evento<input type="date" name="data" value="${esc(primeira ? opcoes.data || '' : '')}"></label>
    <label class="f">horário<input name="hora" placeholder="15h"></label>
    <div class="macts tudo">${primeira ? '' : '<button type="button" class="btn claro" data-fechar>cancelar</button>'}<button class="btn" type="submit">criar lista</button></div>
   </form>`;
}
async function criarLista(f) {
  const casal = f.casal.value.trim(), tipo = f.tipo.value;
  const slug = slugify(tipo + '-' + casal) + '-' + Math.random().toString(36).slice(2, 6);
  const { data, error } = await sb.from('listas').insert({ tipo, casal, titulo: tipo + ' ' + casal, data_evento: f.data.value || null, hora: f.hora.value.trim(), slug }).select().single();
  if (error) { toast(msgErro(error)); return null; }
  guardar('listaAtual', data.id);
  return data;
}
function telaCriar() {
  root.innerHTML = `<div class="bloco" style="max-width:680px">${formLista(true)}</div>`;
  document.getElementById('fc').onsubmit = async e => { e.preventDefault(); if (await criarLista(e.target)) { location.hash = go('evento'); boot(); } };
}

/* ---------- moldura ---------- */
function desenhar() {
  if (!vivo()) return;
  const pend = RES.filter(r => r.status === 'pendente').length;
  root.innerHTML = `<div class="pzbar">
    <nav class="subnav" aria-label="lista de presentes">${NAV.map(([k, t]) => `<a href="${go(k)}" class="${k === rota ? 'on' : ''}">${t}${k === 'movimentacoes' && pend ? ` <span class="nb">${pend}</span>` : ''}</a>`).join('')}</nav>
    <div class="pzferr">
     <label class="busca">${IC.busca}<input id="busca" placeholder="buscar convidado ou presente…" value="${esc(busca)}"></label>
     ${LISTAS.length > 1 ? `<select id="trocaLista" class="fi">${LISTAS.map(l => `<option value="${l.id}" ${l.id === L.id ? 'selected' : ''}>${esc(l.tipo)} · ${esc(l.casal)}</option>`).join('')}</select>` : ''}
     <button class="btn claro" data-a="pdf">exportar PDF</button>
     <a class="btn claro" href="${esc(urlLista(L))}" target="_blank" rel="noopener">${IC.abrir} ver como convidado</a>
    </div></div>
   <div id="pg">${PAG[rota]()}</div>`;
  atualizarStats();
  if (rota === 'aparencia') montarAparencia();
}
function subtitulo() {
  const d = diasAte(L.data_evento);
  if (d === null) return `${L.tipo} · data a definir`;
  if (d > 1) return `faltam ${d} dias para o ${L.tipo}`;
  if (d === 1) return `o ${L.tipo} é amanhã!`;
  if (d === 0) return `o ${L.tipo} é hoje!`;
  return `${L.tipo} · ${dataLonga(L.data_evento)}`;
}

/* ---------- páginas ---------- */
const PAG = {};
const filtraBusca = (r, ...campos) => !busca || campos.some(c => String(c || '').toLowerCase().includes(busca.toLowerCase()));

const linhaMov = (r, acoes) => `<div class="linha mov ${acoes ? 'comacoes' : ''}">
  <div class="quem"><span class="ini">${esc(ini(r.nome))}</span><div><b>${esc(r.nome)}</b><small>${esc([r.mensagem, r.contato].filter(Boolean).join(' · ') || (r.metodo === 'pix' ? 'via pix' : 'vai comprar o presente'))}${r.comprado_em ? ' · já comprou ✓' : ''}</small></div></div>
  <div class="c2">${esc(nomePres(r.presente_id))}</div>
  <div class="dt c3">${esc(quando(r.criada_em))}</div>
  <div><span class="pill ${r.status}">${r.status === 'reservado' ? 'vai dar' : r.status}</span></div>
  <div class="vl">${r.valor ? brl(r.valor) : '—'}</div>
  ${acoes ? `<div class="acts">${acoesMov(r)}</div>` : ''}
 </div>`;
const acoesMov = r => {
  const b = (a, t, c = 'claro') => `<button class="btn peq ${c}" data-a="${a}" data-id="${r.id}">${t}</button>`;
  return b('editar-res', 'editar') + acoesStatus(r, b);
};
const acoesStatus = (r, b) => {
  if (r.status === 'pendente') return b('st-confirmado', 'recebi o pix', '') + b('st-cancelado', 'não caiu');
  if (r.status === 'reservado') return b('st-cancelado', 'cancelar');
  if (r.status === 'confirmado') return b(r.metodo === 'pix' ? 'st-pendente' : 'st-reservado', 'desfazer');
  return b(r.metodo === 'pix' ? 'st-pendente' : 'st-reservado', 'reativar') + b('del-res', 'excluir', 'perigo');
};

PAG.inicio = () => {
  const conf = tot(RES, r => r.status === 'confirmado' && r.metodo === 'pix');
  const pend = tot(RES, r => r.status === 'pendente');
  const nPend = RES.filter(r => r.status === 'pendente').length, nConf = RES.filter(r => r.status === 'confirmado' && r.metodo === 'pix').length;
  const ult = RES.filter(r => filtraBusca(r, r.nome, nomePres(r.presente_id))).slice(0, 6);
  // resumo dos presentes
  const itens = PRES.filter(p => p.tipo !== 'vaquinha' && p.ativo);
  const totalU = itens.reduce((a, p) => a + p.quantidade, 0);
  const escolh = RES.filter(r => r.status !== 'cancelado' && itens.some(p => p.id === r.presente_id)).length;
  const C = 2 * Math.PI * 70, frac = totalU ? Math.min(1, escolh / totalU) : 0;
  const vaqs = PRES.filter(p => p.tipo === 'vaquinha');
  const pessoas = PRS.filter(p => p.vai).reduce((a, p) => a + p.pessoas, 0);
  return `<div class="grid"><div>
   <div class="sec"><h2>Arrecadação</h2><a href="#presentes/movimentacoes">ver tudo</a></div>
   <div class="cards">
    <div class="cartao escuro"><span class="rot">recebido via Pix · confirmado</span><span class="val">${brl(conf)}</span><div class="pe"><span>${nConf} ${nConf === 1 ? 'contribuição' : 'contribuições'}</span><span>${esc(L.tipo)}</span></div></div>
    <div class="cartao claro"><span class="rot muted">Pix aguardando você conferir</span><span class="val">${brl(pend)}</span><div class="pe"><span class="muted">${nPend} ${nPend === 1 ? 'pix pendente' : 'pix pendentes'}</span>${nPend ? '<a class="btn peq" href="#presentes/movimentacoes" data-a="ver-pend">conferir</a>' : ''}</div></div>
   </div>
   <div class="acoes">
    <button class="acao dest" data-a="novo-presente"><i>${IC.mais}</i>novo presente</button>
    <button class="acao" data-a="copiar-link"><i>${IC.copiar}</i>copiar link</button>
    <a class="acao" href="${esc(urlLista(L))}" target="_blank" rel="noopener"><i>${IC.abrir}</i>abrir a lista</a>
    <a class="acao" href="#presentes/evento"><i>${IC.evento}</i>evento</a>
   </div>
   <div class="sec"><h2>Últimas movimentações</h2><a href="#presentes/movimentacoes">ver todas</a></div>
   <div class="cab mov"><span>quem</span><span class="c2">presente</span><span class="c3">quando</span><span>situação</span><span style="text-align:right">valor</span></div>
   ${ult.map(r => linhaMov(r)).join('') || `<div class="vazio">${busca ? 'nada encontrado.' : 'ainda ninguém escolheu presente. quando alguém escolher, aparece aqui.'}</div>`}
  </div>
  <aside class="lado">
   <h2>Presentes</h2>
   <div class="donut"><svg width="190" height="190" viewBox="0 0 190 190"><circle cx="95" cy="95" r="70" fill="none" stroke="#e8e6e1" stroke-width="22"/><circle cx="95" cy="95" r="70" fill="none" stroke="#3a2720" stroke-width="22" stroke-linecap="round" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 95 95)" ${frac ? '' : 'opacity="0"'}/></svg>
    <div class="meio"><small>escolhidos</small><b>${escolh}/${totalU}</b></div></div>
   <div class="leg"><span><i style="background:#3a2720"></i>já escolhidos</span><span><i style="background:#e8e6e1"></i>disponíveis</span></div>
   <h2 style="font-size:20px">Vaquinhas</h2>
   ${vaqs.map(p => { const c = tot(RES, r => r.presente_id === p.id && r.status === 'confirmado'), pe = tot(RES, r => r.presente_id === p.id && r.status === 'pendente'), t = Number(p.valor) || 1;
     return `<div class="vaq"><div class="ic">${safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="">` : IC.pix}</div><div class="tx"><b>${esc(p.nome)}</b><small>${brl(c)} de ${brl(p.valor)}</small><div class="barra"><i style="width:${Math.min(100, c / t * 100)}%"></i><i class="p" style="width:${Math.min(100 - Math.min(100, c / t * 100), pe / t * 100)}%"></i></div></div><span class="pc">${Math.round(c / t * 100)}%</span></div>`; }).join('') || '<p class="nota" style="padding:10px 0">nenhuma vaquinha ainda.</p>'}
   <div class="vaq" style="margin-top:8px;border-top:1px solid var(--line);padding-top:16px"><div class="ic esc">${IC.presencas}</div><div class="tx"><b>${pessoas} ${pessoas === 1 ? 'pessoa confirmada' : 'pessoas confirmadas'}</b><small>${PRS.filter(p => !p.vai).length} não vão poder ir</small></div><a class="btn peq claro" href="#presentes/presencas">ver</a></div>
  </aside></div>`;
};

PAG.presentes = () => {
  const usados = p => RES.filter(r => r.presente_id === p.id && r.status !== 'cancelado').length;
  const F = {
    todos: () => true, livre: p => p.tipo === 'livre', link: p => p.tipo === 'link', vaquinha: p => p.tipo === 'vaquinha',
    disponiveis: p => p.ativo && (p.tipo === 'vaquinha' ? tot(RES, r => r.presente_id === p.id && r.status === 'confirmado') < (Number(p.valor) || 0) : usados(p) < p.quantidade),
    escolhidos: p => p.tipo !== 'vaquinha' && usados(p) >= p.quantidade, ocultos: p => !p.ativo,
  };
  const nomesF = { todos: 'todos', livre: 'presente livre', link: 'link de loja', vaquinha: 'vaquinhas', disponiveis: 'disponíveis', escolhidos: 'já escolhidos', ocultos: 'ocultos' };
  const lista = PRES.filter(F[fPres]).filter(p => filtraBusca(p, p.nome, p.categoria, p.descricao));
  const card = p => {
    let info;
    if (p.tipo === 'vaquinha') { const c = tot(RES, r => r.presente_id === p.id && r.status === 'confirmado'), pe = tot(RES, r => r.presente_id === p.id && r.status === 'pendente'), t = Number(p.valor) || 1;
      info = `<span class="info">${brl(c)} de ${brl(p.valor)}${pe ? ` · ${brl(pe)} pendente` : ''}</span><div class="barra"><i style="width:${Math.min(100, c / t * 100)}%"></i><i class="p" style="width:${Math.min(100 - Math.min(100, c / t * 100), pe / t * 100)}%"></i></div>`; }
    else info = `<span class="info">${p.valor ? brl(p.valor) + ' · ' : ''}${usados(p)} de ${p.quantidade} ${p.quantidade === 1 ? 'escolhido' : 'escolhidos'}${p.categoria ? ' · ' + esc(p.categoria) : ''}</span>`;
    const quem = RES.filter(r => r.presente_id === p.id && r.status !== 'cancelado');
    if (quem.length) info += `<div class="quem-deu">${IC.presencas}<span>${p.tipo === 'vaquinha' ? 'quem ajudou' : quem.length > 1 ? 'quem escolheu' : 'escolhido por'}: <b>${quem.map(r => esc(r.nome) + (p.tipo === 'vaquinha' && r.valor ? ' (' + brl(r.valor) + ')' : '') + (r.comprado_em ? ' (já comprou ✓)' : '')).join(', ')}</b></span></div>`;
    return `<div class="pres ${p.ativo ? '' : 'off'}"><div class="ft">${safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="" loading="lazy">` : IC.presentes}<span class="tp">${TIPO_PRES[p.tipo]}</span></div>
      <div class="cp"><h3>${esc(p.nome) || 'sem nome'}</h3>${info}
       <div class="bt"><button class="btn peq" data-a="editar-presente" data-id="${p.id}">editar</button><button class="btn peq claro" data-a="dar-presente" data-id="${p.id}">${p.tipo === 'vaquinha' ? 'registrar pix' : 'marcar como dado'}</button><button class="btn peq claro" data-a="ativo" data-id="${p.id}">${p.ativo ? 'ocultar' : 'mostrar'}</button><button class="btn peq perigo" data-a="del-pres" data-id="${p.id}">excluir</button></div></div></div>`;
  };
  return `<div class="titulo"><div><h2>Presentes</h2><p>${PRES.length} na lista · ${PRES.filter(p => p.tipo === 'vaquinha').length} vaquinhas</p></div><button class="btn" data-a="novo-presente">${IC.mais} novo presente</button></div>
   <div class="filtros">${Object.keys(F).map(k => `<button class="chip ${fPres === k ? 'on' : ''}" data-a="fpres" data-v="${k}">${nomesF[k]}<span>${PRES.filter(F[k]).length}</span></button>`).join('')}</div>
   ${lista.length ? porCategoria(lista).map(g => `<h4 class="catT">${esc(g.cat || 'sem categoria')}<span>${g.itens.length}</span></h4><div class="pgrid">${g.itens.map(card).join('')}</div>`).join('') : `<div class="vazio">${PRES.length ? 'nada nesse filtro.' : 'sua lista ainda está vazia. clique em “novo presente” pra começar.'}</div>`}`;
};

PAG.movimentacoes = () => {
  const S = { todos: () => true, pendente: r => r.status === 'pendente', confirmado: r => r.status === 'confirmado', reservado: r => r.status === 'reservado', cancelado: r => r.status === 'cancelado' };
  const nomes = { todos: 'todas', pendente: 'pix pra conferir', confirmado: 'confirmadas', reservado: 'vão dar o presente', cancelado: 'canceladas' };
  const lista = RES.filter(S[fMov]).filter(r => filtraBusca(r, r.nome, nomePres(r.presente_id), r.mensagem));
  return `<div class="titulo"><div><h2>Quem deu o quê</h2><p>Quando um Pix cair na sua conta, clique em “recebi o pix”. Até lá ele fica pendente.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn claro" data-a="exportar">${IC.copiar} copiar tudo</button><button class="btn" data-a="nova-res">${IC.mais} registrar presente</button></div></div>
   <div class="filtros">${Object.keys(S).map(k => `<button class="chip ${fMov === k ? 'on' : ''}" data-a="fmov" data-v="${k}">${nomes[k]}<span>${RES.filter(S[k]).length}</span></button>`).join('')}</div>
   <div class="cab mov comacoes"><span>quem</span><span class="c2">presente</span><span class="c3">quando</span><span>situação</span><span style="text-align:right">valor</span><span></span></div>
   ${lista.map(r => linhaMov(r, true)).join('') || '<div class="vazio">nada por aqui.</div>'}`;
};

PAG.presencas = () => {
  const vao = PRS.filter(p => p.vai), pess = vao.reduce((a, p) => a + p.pessoas, 0);
  const lista = PRS.filter(p => filtraBusca(p, p.nome, p.mensagem, (p.acompanhantes || []).join(' ')));
  return `<div class="titulo"><div><h2>Presenças</h2><p>${pess} ${pess === 1 ? 'pessoa confirmada' : 'pessoas confirmadas'} em ${vao.length} ${vao.length === 1 ? 'resposta' : 'respostas'} · ${PRS.length - vao.length} não vão</p></div><button class="btn claro" data-a="copiar-link-presenca">${IC.copiar} copiar link pra confirmar</button></div>
   <div class="cab mov comacoes"><span>quem</span><span class="c2">quem vai junto · recado</span><span class="c3">quando</span><span>resposta</span><span style="text-align:right">pessoas</span><span></span></div>
   ${lista.map(p => `<div class="linha mov comacoes"><div class="quem"><span class="ini">${esc(ini(p.nome))}</span><div><b>${esc(p.nome)}</b><small>${esc(p.contato)}</small></div></div><div class="c2">${p.vai && (p.acompanhantes || []).length ? `<b style="font-weight:600">com ${esc(p.acompanhantes.join(', '))}</b>${p.mensagem ? '<br>' : ''}` : ''}${esc(p.mensagem) || (p.vai && (p.acompanhantes || []).length ? '' : '<span class="muted">—</span>')}</div><div class="dt c3">${esc(quando(p.criada_em))}</div><div><span class="pill ${p.vai ? 'confirmado' : 'cancelado'}">${p.vai ? 'vai' : 'não vai'}</span></div><div class="vl">${p.vai ? p.pessoas : '—'}</div><div class="acts"><button class="btn peq perigo" data-a="del-presenca" data-id="${p.id}">excluir</button></div></div>`).join('') || '<div class="vazio">ninguém respondeu ainda.</div>'}`;
};

PAG.evento = () => `<div class="titulo"><div><h2>Evento e lista</h2><p>Tudo o que aparece pros convidados.</p></div></div>
  <div class="bloco"><h3>Link da lista</h3><p>Mande esse link pros convidados.</p>
   <div class="linkbox"><code>${esc(urlLista(L))}</code><button class="btn peq" data-a="copiar-link">${IC.copiar} copiar</button><a class="btn peq claro" href="${esc(urlLista(L))}" target="_blank" rel="noopener">abrir</a></div>
   <label class="ck" style="margin-top:14px"><input type="checkbox" id="publicada" ${L.publicada ? 'checked' : ''}> lista visível pros convidados</label></div>
  <form id="fe">
  <div class="bloco"><h3>Sobre a lista</h3><p>Nome, texto de boas-vindas e a foto de vocês (ela aparece pequenininha e redonda, como foto de perfil).</p><div class="form">
   <label class="f">tipo<select name="tipo">${TIPOS_LISTA.map(t => `<option ${t === L.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
   <label class="f">nome do casal<input name="casal" value="${esc(L.casal)}" placeholder="como vai aparecer na lista"></label>
   <label class="f tudo">título da lista<input name="titulo" value="${esc(L.titulo)}" placeholder="aparece na aba do navegador e quando o link é compartilhado"></label>
   <label class="f tudo">texto de boas-vindas<textarea name="descricao" placeholder="Conte um pouquinho sobre vocês e sobre a lista…">${esc(L.descricao)}</textarea></label>
   <label class="f tudo">mensagem de agradecimento (aparece depois que a pessoa escolhe)<input name="mensagem" value="${esc(L.mensagem)}" placeholder="Obrigada por fazer parte disso com a gente!"></label>
   <div class="tudo fotoprev"><div class="f0" id="capaPrev">${safeUrl(L.capa_url) ? `<img src="${esc(L.capa_url)}" alt="">` : IC.foto}</div><div><label class="btn claro peq" style="cursor:pointer">${IC.foto} enviar foto de vocês<input type="file" accept="image/*" id="capaArq" hidden></label>${L.capa_url ? ' <button type="button" class="btn peq perigo" data-a="tirar-capa">tirar</button>' : ''}<p class="nota" style="margin-top:6px">uma foto de vocês fica linda no topo da lista.</p></div></div>
   <label class="f tudo">endereço do link (só letras, números e traço)<input name="slug" value="${esc(L.slug)}" pattern="[a-z0-9\\-]{3,60}"></label>
  </div></div>
  <div class="bloco"><h3>O evento</h3><p>Data, horário e local.</p><div class="form">
   <label class="f">data<input type="date" name="data_evento" value="${esc(L.data_evento || '')}"></label>
   <label class="f">horário<input name="hora" value="${esc(L.hora)}" placeholder="15h"></label>
   <label class="f">nome do local<input name="local_nome" value="${esc(L.local_nome)}" placeholder="ex.: salão de festas"></label>
   <label class="f">endereço<input name="endereco" value="${esc(L.endereco)}" placeholder="Rua, número, bairro, cidade"></label>
   <label class="f tudo">link do Google Maps (opcional)<input name="mapa_url" value="${esc(L.mapa_url)}" placeholder="https://maps.app.goo.gl/…"></label>
  </div></div>
  <div class="bloco"><h3>Pix pra receber</h3><p>O dinheiro cai direto nessa chave, sem taxa. Dica: crie uma caixinha no banco só pra isso.</p><div class="form">
   <label class="f">tipo de chave<select name="pix_tipo">${[['celular', 'celular'], ['cpf', 'CPF'], ['email', 'e-mail'], ['aleatoria', 'aleatória'], ['cnpj', 'CNPJ']].map(([v, t]) => `<option value="${v}" ${v === L.pix_tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
   <label class="f">chave Pix<input name="pix_chave" value="${esc(L.pix_chave)}" placeholder="(21) 99999-9999"></label>
   <label class="f">nome de quem recebe<input name="pix_nome" value="${esc(L.pix_nome)}" placeholder="igual ao cadastro no banco" maxlength="60"></label>
   <label class="f">cidade<input name="pix_cidade" value="${esc(L.pix_cidade)}" placeholder="cidade de quem recebe" maxlength="40"></label>
   <div class="tudo"><button type="button" class="btn claro peq" data-a="pix-teste">${IC.pix} testar com um Pix de R$ 1,00</button></div>
  </div></div>
  <div class="macts" style="position:sticky;bottom:10px"><button class="btn" type="submit">${IC.check} salvar</button></div>
  </form>
  <div class="bloco" style="margin-top:26px"><h3>Apagar esta lista</h3><p>Apaga a lista, os presentes, as movimentações e as presenças. Não dá pra desfazer.</p><button class="btn perigo" data-a="del-lista">apagar lista</button></div>
  <div class="bloco"><h3>Outra lista</h3><p>Quer fazer também um chá de panela ou chá bar? Cada lista tem o seu link.</p><button class="btn claro" data-a="nova-lista">${IC.mais} nova lista</button></div>`;

/* ---------- aparência: cores e fontes do site dos convidados ---------- */
let TEMA = null; // rascunho enquanto a pessoa mexe; só vai pro banco ao salvar
const igualTema = (a, b) => JSON.stringify(normalizar(a)) === JSON.stringify(normalizar(b));

PAG.aparencia = () => {
  if (!TEMA || TEMA._lista !== L.id) TEMA = { ...normalizar(L.tema), _lista: L.id };
  const t = normalizar(TEMA), mudou = !igualTema(TEMA, L.tema);
  const baixo = contraste(t.principal, t.fundo) < 3.5;
  return `<div class="titulo"><div><h2>Aparência</h2><p>Cores e fontes do site que os convidados abrem.</p></div>
   <div style="display:flex;gap:8px">${igualTema(TEMA, PADRAO) ? '' : `<button class="btn claro" data-a="tema-padrao">${IC.desfazer} voltar ao padrão</button>`}<button class="btn" data-a="tema-salvar" ${mudou ? '' : 'disabled'}>${IC.check} ${mudou ? 'salvar' : 'salvo'}</button></div></div>
  <div class="apar">
   <div>
    <div class="bloco"><h3>Paletas prontas</h3><p>Escolha uma para começar. Dá pra ajustar cada cor depois.</p>
     <div class="paletas">${PALETAS.map(pl => `<button type="button" class="paleta ${pl.principal === t.principal && pl.destaque === t.destaque && pl.fundo === t.fundo ? 'on' : ''}" data-a="tema-paleta" data-id="${pl.nome}"><span class="bolas"><i style="background:${pl.fundo}"></i><i style="background:${pl.destaque}"></i><i style="background:${pl.principal}"></i></span>${pl.nome}</button>`).join('')}</div>
    </div>
    <div class="bloco"><h3>Cores</h3><p>Os tons mais claros e mais escuros são calculados a partir dessas três.</p>
     <div class="cores">
      ${[['principal', 'cor principal', 'títulos, textos e botões'], ['destaque', 'cor de destaque', 'o degradê do topo e detalhes'], ['fundo', 'cor de fundo', 'o fundo da página']].map(([k, n, d]) => `<label class="cor"><input type="color" data-tema="${k}" value="${t[k]}"><span><b>${n}</b><small>${d}</small></span><code>${t[k]}</code></label>`).join('')}
     </div>
     ${baixo ? '<p class="aviso" style="margin-top:12px">A cor principal está muito parecida com o fundo. Os textos podem ficar difíceis de ler.</p>' : ''}
    </div>
    <div class="bloco"><h3>Fonte dos títulos</h3><p>Usada no nome do casal e nos títulos.</p>
     <div class="fontes">${FONTES_TITULO.map(f => `<button type="button" class="fonte ${f.nome === t.fonte_titulo ? 'on' : ''}" data-a="tema-ftitulo" data-id="${esc(f.nome)}"><span class="aa" style="font-family:'${f.nome}',${f.tipo}">Aa</span>${esc(f.nome)}</button>`).join('')}</div>
    </div>
    <div class="bloco"><h3>Fonte dos textos</h3><p>Usada nos textos, botões e formulários.</p>
     <div class="fontes">${FONTES_TEXTO.map(f => `<button type="button" class="fonte ${f.nome === t.fonte_texto ? 'on' : ''}" data-a="tema-ftexto" data-id="${esc(f.nome)}"><span class="aa" style="font-family:'${f.nome}',${f.tipo}">Aa</span>${esc(f.nome)}</button>`).join('')}</div>
    </div>
   </div>
   <div class="previa-col"><p class="nota" style="margin:0 0 8px 4px">prévia</p>
    <div class="previa" id="previa">
     <div class="pv-hero">
      <div class="pv-av">${safeUrl(L.capa_url) ? `<img src="${esc(L.capa_url)}" alt="">` : '♡'}</div>
      <h1>${esc(L.casal || 'Nome do casal').replace(/\s(&amp;|e)\s/i, ' <em>&amp;</em> ')}</h1>
      <p>${L.data_evento ? esc(dataLonga(L.data_evento)) : 'data do evento'}${L.hora ? ' · ' + esc(L.hora) : ''}</p>
      <div class="pv-bts"><span class="pv-btn">confirmar presença</span></div>
     </div>
     <div class="pv-lista"><h2>Lista de presentes</h2>
      <div class="pv-grade">${[0, 1].map(i => { const p = PRES[i]; return `<div class="pv-pres"><div class="pv-ft">${p && safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="">` : ''}</div><b>${p ? esc(p.nome) : 'Presente'}</b><small>${p && p.valor ? brl(p.valor) : 'R$ 0,00'}</small><span class="pv-btn">presentear</span></div>`; }).join('')}</div>
     </div>
    </div>
   </div>
  </div>`;
};

function montarAparencia() {
  const pv = document.getElementById('previa'); if (!pv) return;
  carregarFontes(FONTES_TITULO.map(f => f.nome), FONTES_TEXTO.map(f => f.nome));
  aplicarTema(TEMA, pv);
}
function mudarTema(m) { TEMA = { ...TEMA, ...m }; desenhar(); }

/* ---------- exportar PDF ---------- */
function exportarPresentes() {
  const usados = p => RES.filter(r => r.presente_id === p.id && r.status !== 'cancelado').length;
  const ST = { confirmado: 'ok', pendente: 'wait', reservado: 'nil', cancelado: 'no' };
  const vao = PRS.filter(p => p.vai), pess = vao.reduce((a, p) => a + p.pessoas, 0);
  const itens = PRES.filter(p => p.tipo !== 'vaquinha' && p.ativo), totalU = itens.reduce((a, p) => a + p.quantidade, 0);
  const escolh = RES.filter(r => r.status !== 'cancelado' && itens.some(p => p.id === r.presente_id)).length;
  exportarPDF({
    titulo: 'Presentes', casal: L.casal || opcoes.casal || '', arquivo: 'presentes · ' + String(L.casal || '').toLowerCase(),
    sub: [L.tipo, L.data_evento ? dataLonga(L.data_evento) : '', L.local_nome].filter(Boolean).join(' · '),
    resumo: [[brl(tot(RES, r => r.status === 'confirmado' && r.metodo === 'pix')), 'recebido no pix'], [brl(tot(RES, r => r.status === 'pendente')), 'pix pra conferir'], [escolh + ' / ' + totalU, 'presentes escolhidos'], [pess, 'presenças confirmadas']],
    secoes: [
      { titulo: 'A lista', colunas: ['presente', 'tipo', 'categoria', 'valor', 'situação'], larguras: ['34%'],
        linhas: PRES.map(p => {
          let s;
          if (p.tipo === 'vaquinha') { const c = tot(RES, r => r.presente_id === p.id && r.status === 'confirmado'); s = { t: brl(c) + ' de ' + brl(p.valor), c: c >= (Number(p.valor) || 0) && c > 0 ? 'ok' : 'wait' }; }
          else { const u = usados(p); s = { t: u + ' de ' + p.quantidade + (p.quantidade === 1 ? ' escolhido' : ' escolhidos'), c: u >= p.quantidade ? 'ok' : 'nil' }; }
          return [p.nome + (p.ativo ? '' : ' (oculto)'), TIPO_PRES[p.tipo], p.categoria, p.valor ? brl(p.valor) : '', s];
        }), vazio: 'a lista ainda está vazia.' },
      { titulo: 'Quem deu o quê', colunas: ['quem', 'presente', 'quando', 'situação', 'valor', 'recado'], larguras: ['20%', '20%'],
        linhas: RES.map(r => [r.nome, nomePres(r.presente_id), quando(r.criada_em), { t: r.status === 'reservado' ? 'vai dar' : r.status, c: ST[r.status] }, r.valor ? brl(r.valor) : '', [r.mensagem, r.contato].filter(Boolean).join(' · ')]), vazio: 'ninguém escolheu presente ainda.' },
      { titulo: 'Presenças', nota: pess + (pess === 1 ? ' pessoa confirmada' : ' pessoas confirmadas') + ' · ' + (PRS.length - vao.length) + ' não vão', colunas: ['quem', 'resposta', 'pessoas', 'quem vai junto', 'recado', 'contato'], larguras: ['20%'],
        linhas: PRS.map(p => [p.nome, p.vai ? { t: 'vai', c: 'ok' } : { t: 'não vai', c: 'no' }, p.vai ? String(p.pessoas) : '', p.vai ? (p.acompanhantes || []).join('\n') : '', p.mensagem, p.contato]), vazio: 'ninguém respondeu ainda.' },
    ],
  });
}

/* ---------- presente: criar / editar ---------- */
// quando a loja bloqueia a leitura, ela devolve só o próprio nome; aí o nome do produto sai do link
const nomeGenerico = t => /^(mercado ?libre|mercado ?livre|amazon(\.com)?(\.br)?|shopee( brasil)?|magazine ?luiza|magalu|americanas|casas bahia|carrefour|submarino|shein|aliexpress|kabum!?|error|erro|entrar|login)$|n[ãa]o (foi|[ée]) poss[íi]vel|verification|verifica[çc][ãa]o|acessar a p[áa]gina|blocked|bloquead|unavailable|indispon[íi]vel|p[áa]gina n[ãa]o encontrada|page not found|access denied|robot check|captcha|just a moment|attention required/i.test(String(t).trim()) || String(t).trim().length < 4 || /^(shopee( brasil)?|mercado ?li[vb]re|amazon(\.com)?(\.br)?|magazine ?luiza|magalu|americanas|casas bahia|aliexpress|shein)\s*[|\-–:]/i.test(String(t).trim());
function nomeDoLink(link) {
  let u; try { u = new URL(link); } catch (e) { return ''; }
  let melhor = '';
  for (let p of u.pathname.split('/')) {
    try { p = decodeURIComponent(p); } catch (e) {}
    p = p.replace(/\.(html?|aspx?|php)$/i, '').replace(/^MLB-?\d+-?/i, '').replace(/-?_JM$/i, '').replace(/-i\.\d+\.\d+$/i, '').replace(/[-_]?MLB\d+$/i, '');
    if (!/[a-zà-ú]{3,}.*[-_ ].*[a-zà-ú]{3,}/i.test(p)) continue;
    const t = p.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (t.replace(/[^a-zà-ú]/gi, '').length > melhor.replace(/[^a-zà-ú]/gi, '').length) melhor = t;
  }
  melhor = melhor.toLowerCase().slice(0, 140);
  return melhor.charAt(0).toUpperCase() + melhor.slice(1);
}

function abrirPresente(id) {
  const p = id ? { ...PRES.find(x => x.id === id) } : { tipo: 'livre', nome: '', descricao: '', foto_url: '', link: '', valor: '', quantidade: 1, categoria: '', ativo: true };
  modal(`<h3>${id ? 'Editar presente' : 'Novo presente'}</h3>
   <div class="abas">
    <button type="button" class="aba" data-t="livre"><b>Presente livre</b>foto, nome e descrição. a pessoa compra onde quiser.</button>
    <button type="button" class="aba" data-t="link"><b>Link de loja</b>cole o link e eu puxo foto, nome e valor.</button>
    <button type="button" class="aba" data-t="vaquinha"><b>Vaquinha</b>valor total; cada um ajuda com quanto quiser via Pix.</button>
   </div>
   <form id="fp" class="form">
    <div class="tudo" data-so="link"><label class="f">link do produto<div style="display:flex;gap:8px"><input name="link" value="${esc(p.link)}" placeholder="https://shopee.com.br/…"><button type="button" class="btn peq" data-puxar style="height:auto">puxar dados</button></div></label><p class="nota" id="puxarMsg" style="margin-top:6px"></p></div>
    <div class="tudo fotoprev"><div class="f0" id="fotoPrev">${safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="">` : IC.foto}</div><div style="flex:1"><label class="btn claro peq" style="cursor:pointer">${IC.foto} enviar foto<input type="file" accept="image/*" id="fotoArq" hidden></label><label class="f" style="margin-top:8px">ou link de uma imagem<input name="foto_url" value="${esc(p.foto_url)}" placeholder="https://…"></label></div></div>
    <label class="f tudo">nome<input name="nome" value="${esc(p.nome)}" required placeholder="Jogo de panelas"></label>
    <label class="f tudo">descrição<textarea name="descricao" placeholder="cor, tamanho, modelo…">${esc(p.descricao)}</textarea></label>
    <label class="f"><span data-rot-valor>valor</span><input name="valor" value="${p.valor != null && p.valor !== '' ? String(p.valor).replace('.', ',') : ''}" inputmode="decimal" placeholder="0,00"></label>
    <label class="f" data-nao="vaquinha">quantidade<input type="number" name="quantidade" min="1" max="99" value="${p.quantidade || 1}"></label>
    <label class="f">categoria<input name="categoria" value="${esc(p.categoria)}" list="cats" placeholder="cozinha"></label>
    <datalist id="cats">${[...new Set([...CATS, ...PRES.map(x => String(x.categoria || '').trim()).filter(Boolean)])].sort(ordemCat).map(c => `<option>${esc(c)}</option>`).join('')}</datalist>
    <label class="f tudo" data-so="livre">onde encontrar (opcional)<input name="link_livre" value="${p.tipo === 'livre' ? esc(p.link) : ''}" placeholder="link de referência, se quiser"></label>
    <div class="macts tudo"><button type="button" class="btn claro" data-fechar>cancelar</button><button class="btn" type="submit">${IC.check} salvar</button></div>
   </form>`, { largura: 680, onOpen: (box, fechar) => {
    const f = box.querySelector('#fp');
    const setTipo = t => {
      p.tipo = t;
      box.querySelectorAll('.aba').forEach(a => a.classList.toggle('on', a.dataset.t === t));
      box.querySelectorAll('[data-so]').forEach(e => e.hidden = e.dataset.so !== t);
      box.querySelectorAll('[data-nao]').forEach(e => e.hidden = e.dataset.nao === t);
      box.querySelector('[data-rot-valor]').textContent = t === 'vaquinha' ? 'valor total da vaquinha' : t === 'link' ? 'preço' : 'valor de referência (opcional)';
      f.valor.required = t !== 'livre';
    };
    setTipo(p.tipo);
    box.querySelectorAll('.aba').forEach(a => a.onclick = () => setTipo(a.dataset.t));
    const prev = u => box.querySelector('#fotoPrev').innerHTML = safeUrl(u) ? `<img src="${esc(u)}" alt="">` : IC.foto;
    f.foto_url.oninput = () => prev(f.foto_url.value.trim());
    box.querySelector('#fotoArq').onchange = async e => {
      const arq = e.target.files[0]; if (!arq) return;
      box.querySelector('#fotoPrev').innerHTML = '<span class="nota">enviando…</span>';
      try { const u = await enviarFoto(arq); f.foto_url.value = u; prev(u); } catch (x) { toast(msgErro(x)); prev(f.foto_url.value); }
    };
    box.querySelector('[data-puxar]').onclick = async () => {
      const link = f.link.value.trim(), msg = box.querySelector('#puxarMsg');
      if (!/^https?:\/\//i.test(link)) { msg.textContent = 'cole um link começando com https://'; return; }
      msg.textContent = 'buscando…';
      let data = {};
      try {
        const r = await sb.functions.invoke('link-preview', { body: { url: link } });
        if (r.error) throw r.error;
        data = r.data || {};
      } catch (x) { data = {}; }
      const loja = !data.titulo || nomeGenerico(data.titulo);
      const titulo = loja ? nomeDoLink(link) : data.titulo;
      if (titulo) f.nome.value = titulo.slice(0, 140);
      if (!loja && data.imagem) { f.foto_url.value = data.imagem; prev(data.imagem); }
      if (!loja && data.preco) f.valor.value = String(data.preco).replace('.', ',');
      if (!loja && data.descricao && !f.descricao.value) f.descricao.value = data.descricao.slice(0, 300);
      const falta = [!(!loja && data.imagem) && 'a foto', !(!loja && data.preco) && 'o preço'].filter(Boolean);
      msg.textContent = !titulo ? 'a loja não deixou ler esse link. preencha nome, foto e valor na mão, tá?'
        : falta.length ? `peguei o nome. a loja não mostrou ${falta.join(' e ')}, então coloque na mão, tá?` : 'pronto! confira os dados abaixo.';
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const d = {
        tipo: p.tipo, nome: f.nome.value.trim(), descricao: f.descricao.value.trim(), foto_url: f.foto_url.value.trim(),
        link: p.tipo === 'link' ? f.link.value.trim() : p.tipo === 'livre' ? f.link_livre.value.trim() : '',
        valor: f.valor.value.trim() ? num(f.valor.value) : null,
        quantidade: p.tipo === 'vaquinha' ? 1 : Math.max(1, parseInt(f.quantidade.value) || 1),
        categoria: f.categoria.value.trim(),
      };
      if (p.tipo !== 'livre' && !(d.valor > 0)) { toast('coloque o valor'); return; }
      if (d.link && !/^https?:\/\//i.test(d.link)) { toast('o link precisa começar com https://'); return; }
      const r = id ? await sb.from('presentes').update(d).eq('id', id) : await sb.from('presentes').insert({ ...d, lista_id: L.id, ordem: PRES.length });
      if (r.error) { toast(msgErro(r.error)); return; }
      fechar(); toast(id ? 'presente atualizado' : 'presente adicionado'); await recarregar();
    };
  } });
}

// os próprios noivos anotam quem deu o quê (mesmas informações que o convidado preenche na lista)
function abrirReserva(resId, presId) {
  const r = resId ? { ...RES.find(x => x.id === resId) } : { presente_id: presId || '', nome: '', contato: '', mensagem: '', valor: '', metodo: '', status: '' };
  const pres = PRES.filter(p => p.ativo || p.id === r.presente_id);
  if (!pres.length) { toast('cadastre um presente primeiro'); return; }
  if (!r.presente_id) r.presente_id = pres[0].id;
  modal(`<h3>${resId ? 'Editar' : 'Registrar presente'}</h3>
   <p class="nota" style="margin:6px 0 14px">Anote aqui quem deu o presente. Ele passa a aparecer como escolhido na lista dos convidados.</p>
   <form id="fr" class="form">
    <label class="f tudo">presente<select name="presente_id">${pres.map(p => `<option value="${p.id}" ${p.id === r.presente_id ? 'selected' : ''}>${esc(p.nome || 'sem nome')}${p.tipo === 'vaquinha' ? ' (vaquinha)' : ''}</option>`).join('')}</select></label>
    <label class="f tudo">nome de quem deu<input name="nome" required value="${esc(r.nome)}" placeholder="nome e sobrenome"></label>
    <label class="f">telefone (opcional)<input name="contato" value="${esc(r.contato)}" inputmode="tel"></label>
    <label class="f" data-forma>como vai dar<select name="metodo"><option value="loja">vai comprar o presente</option><option value="pix">pix</option></select></label>
    <label class="f" data-valor>valor<input name="valor" value="${r.valor != null && r.valor !== '' ? String(r.valor).replace('.', ',') : ''}" inputmode="decimal" placeholder="0,00"></label>
    <label class="f">situação<select name="status"></select></label>
    <label class="f tudo">recado pros noivos (opcional)<textarea name="mensagem">${esc(r.mensagem)}</textarea></label>
    <div class="macts tudo"><button type="button" class="btn claro" data-fechar>cancelar</button><button class="btn" type="submit">${IC.check} salvar</button></div>
   </form>`, { largura: 620, onOpen: (box, fechar) => {
    const f = box.querySelector('#fr');
    const OP = { loja: [['reservado', 'vai dar'], ['confirmado', 'já recebi'], ['cancelado', 'cancelado']], pix: [['confirmado', 'pix recebido'], ['pendente', 'pix pra conferir'], ['cancelado', 'cancelado']] };
    const ajustar = () => {
      const p = PRES.find(x => x.id === f.presente_id.value), vaq = p && p.tipo === 'vaquinha';
      if (vaq) f.metodo.value = 'pix';
      box.querySelector('[data-forma]').hidden = vaq;
      const pix = f.metodo.value === 'pix';
      box.querySelector('[data-valor]').hidden = !pix; f.valor.required = pix;
      const atual = f.status.value || r.status;
      f.status.innerHTML = OP[f.metodo.value].map(([v, t]) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${t}</option>`).join('');
    };
    f.metodo.value = r.metodo || 'loja';
    f.presente_id.onchange = ajustar; f.metodo.onchange = () => { f.status.value = ''; ajustar(); };
    ajustar();
    f.onsubmit = async e => {
      e.preventDefault();
      const p = PRES.find(x => x.id === f.presente_id.value), pix = f.metodo.value === 'pix';
      const d = { presente_id: p.id, nome: f.nome.value.trim().slice(0, 120), contato: f.contato.value.trim().slice(0, 120), mensagem: f.mensagem.value.trim().slice(0, 1000),
        metodo: pix ? 'pix' : 'loja', status: f.status.value, valor: pix ? num(f.valor.value) : (p.valor ?? null) };
      if (!d.nome) { toast('escreva o nome'); return; }
      if (pix && !(d.valor > 0)) { toast('coloque o valor do pix'); return; }
      if (!pix && d.status !== 'cancelado' && p.tipo !== 'vaquinha') {
        const usados = RES.filter(x => x.presente_id === p.id && x.status !== 'cancelado' && x.id !== resId).length;
        if (usados >= p.quantidade && !confirm('Esse presente já está todo escolhido. Quer registrar mesmo assim?')) return;
      }
      const q = resId ? await sb.from('reservas').update(d).eq('id', resId) : await sb.from('reservas').insert({ ...d, lista_id: L.id });
      if (q.error) { toast(msgErro(q.error)); return; }
      fechar(); toast(resId ? 'atualizado' : 'presente registrado ♡'); await recarregar();
    };
  } });
}

async function enviarFoto(arq) {
  const blob = await reduzir(arq, 1100);
  const caminho = `${sess.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await sb.storage.from('fotos').upload(caminho, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return sb.storage.from('fotos').getPublicUrl(caminho).data.publicUrl;
}
function reduzir(arq, max) {
  return new Promise((ok, erro) => {
    const img = new Image(), u = URL.createObjectURL(arq);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : erro(new Error('não consegui ler a foto')), 'image/jpeg', .85);
    };
    img.onerror = () => erro(new Error('não consegui ler a foto'));
    img.src = u;
  });
}

async function recarregar() { await carregar(); desenhar(); }

/* ---------- cliques ---------- */
const confirmar2 = (btn, txt = 'certeza?') => { if (btn.dataset.ok) return true; btn.dataset.ok = 1; const o = btn.textContent; btn.textContent = txt; setTimeout(() => { if (btn.isConnected) { delete btn.dataset.ok; btn.textContent = o; } }, 3000); return false; };

const dentro = e => root && e.target.closest && e.target.closest('.pz') === root;
document.addEventListener('click', async e => {
  if (!dentro(e)) return;
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id;
  if (a === 'recarregar') { root.innerHTML = '<div class="carregando">carregando…</div>'; return boot(); }
  if (a === 'sair') { await sb.auth.signOut(); return; }
  if (a === 'tema-paleta') { const pl = PALETAS.find(x => x.nome === id); if (pl) mudarTema({ principal: pl.principal, destaque: pl.destaque, fundo: pl.fundo }); return; }
  if (a === 'tema-ftitulo') return mudarTema({ fonte_titulo: id });
  if (a === 'tema-ftexto') return mudarTema({ fonte_texto: id });
  if (a === 'tema-padrao') return mudarTema({ ...PADRAO });
  if (a === 'tema-salvar') {
    const tema = normalizar(TEMA);
    const { error } = await sb.from('listas').update({ tema }).eq('id', L.id);
    if (error) { toast(/tema/i.test(error.message) ? 'falta atualizar o banco: rode o arquivo supabase/schema.sql de novo no Supabase.' : msgErro(error)); return; }
    L.tema = tema; LISTAS = LISTAS.map(l => l.id === L.id ? L : l);
    toast('aparência salva! os convidados já veem o novo visual'); return desenhar();
  }
  if (a === 'nova-lista') { modal(formLista(false), { onOpen: (box, fechar) => box.querySelector('#fc').onsubmit = async ev => { ev.preventDefault(); if (await criarLista(ev.target)) { fechar(); carregado = false; location.hash = go('evento'); boot(); } } }); return; }
  if (a === 'pdf') { exportarPresentes(); toast('na janela que abrir, escolha “salvar como PDF”'); return; }
  if (a === 'novo-presente') return abrirPresente(null);
  if (a === 'editar-presente') return abrirPresente(id);
  if (a === 'dar-presente') return abrirReserva(null, id);
  if (a === 'nova-res') return abrirReserva(null, null);
  if (a === 'editar-res') return abrirReserva(id, null);
  if (a === 'fpres') { fPres = b.dataset.v; return desenhar(); }
  if (a === 'fmov') { fMov = b.dataset.v; return desenhar(); }
  if (a === 'ver-pend') { fMov = 'pendente'; return; }
  if (a === 'copiar-link') { toast(await copiar(urlLista(L)) ? 'link copiado!' : urlLista(L)); return; }
  if (a === 'copiar-link-presenca') { const u = urlLista(L) + '#presenca'; toast(await copiar(u) ? 'link copiado!' : u); return; }
  if (a === 'ativo') { const p = PRES.find(x => x.id === id); const { error } = await sb.from('presentes').update({ ativo: !p.ativo }).eq('id', id); if (error) toast(msgErro(error)); return recarregar(); }
  if (a === 'del-pres') { if (!confirmar2(b)) return; const { error } = await sb.from('presentes').delete().eq('id', id); if (error) toast(msgErro(error)); else toast('presente excluído'); return recarregar(); }
  if (a.startsWith('st-')) { const { error } = await sb.from('reservas').update({ status: a.slice(3) }).eq('id', id); if (error) toast(msgErro(error)); else toast(a === 'st-confirmado' ? 'pix confirmado ♡' : 'atualizado'); return recarregar(); }
  if (a === 'del-res') { if (!confirmar2(b)) return; const { error } = await sb.from('reservas').delete().eq('id', id); if (error) toast(msgErro(error)); return recarregar(); }
  if (a === 'del-presenca') { if (!confirmar2(b)) return; const { error } = await sb.from('presencas').delete().eq('id', id); if (error) toast(msgErro(error)); return recarregar(); }
  if (a === 'exportar') {
    const linhas = RES.map(r => [quando(r.criada_em), r.nome, nomePres(r.presente_id), r.status, r.valor ? brl(r.valor) : '', r.mensagem].join('\t'));
    toast(await copiar(['quando\tquem\tpresente\tsituação\tvalor\trecado', ...linhas].join('\n')) ? 'copiado! cole numa planilha' : 'não consegui copiar'); return;
  }
  if (a === 'tirar-capa') { const { error } = await sb.from('listas').update({ capa_url: '' }).eq('id', L.id); if (error) return toast(msgErro(error)); L.capa_url = ''; return desenhar(); }
  if (a === 'pix-teste') {
    const f = document.getElementById('fe');
    const chave = normalizarChave(f.pix_chave.value, f.pix_tipo.value);
    if (!validarChave(f.pix_chave.value, f.pix_tipo.value)) { toast('confira a chave Pix e o tipo de chave'); return; }
    const cod = pixCopiaECola({ chave, nome: f.pix_nome.value, cidade: f.pix_cidade.value, valor: 1 });
    modal(`<h3>Pix de teste</h3><p class="nota" style="margin:6px 0 14px">Pague R$ 1,00 com outro banco pra ver se cai certinho na sua conta.</p><div style="display:grid;place-items:center;background:#fff;border-radius:20px;padding:14px">${qrSvg(cod, 220)}</div><label class="f" style="margin-top:14px">pix copia e cola<textarea readonly style="min-height:110px;font-size:12px">${esc(cod)}</textarea></label><div class="macts"><button class="btn claro" data-fechar>fechar</button><button class="btn" data-copiar>${IC.copiar} copiar código</button></div>`, { onOpen: box => box.querySelector('[data-copiar]').onclick = async () => toast(await copiar(cod) ? 'código copiado' : 'não consegui copiar') });
    return;
  }
  if (a === 'del-lista') {
    if (!confirmar2(b, 'clique de novo pra apagar tudo')) return;
    const { error } = await sb.from('listas').delete().eq('id', L.id);
    if (error) return toast(msgErro(error));
    guardar('listaAtual', ''); toast('lista apagada'); carregado = false; location.hash = '#presentes'; return boot();
  }
});

document.addEventListener('input', e => {
  if (!dentro(e)) return;
  if (e.target.id === 'busca') {
    busca = e.target.value; const pos = e.target.selectionStart;
    if (rota === 'evento') { rota = 'movimentacoes'; history.replaceState(null, '', go('movimentacoes')); }
    desenhar(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(pos, pos);
  }
});

document.addEventListener('input', e => {
  if (!dentro(e)) return;
  const k = e.target.dataset?.tema; if (!k) return;
  TEMA = { ...TEMA, [k]: e.target.value };
  e.target.closest('.cor').querySelector('code').textContent = e.target.value;
  aplicarTema(TEMA, document.getElementById('previa'));
});

document.addEventListener('change', async e => {
  if (!dentro(e)) return;
  if (e.target.id === 'trocaLista') { guardar('listaAtual', e.target.value); carregado = false; root.innerHTML = '<div class="carregando">carregando…</div>'; return boot(); }
  if (e.target.dataset?.tema) return desenhar();
  if (e.target.id === 'publicada') {
    const { error } = await sb.from('listas').update({ publicada: e.target.checked }).eq('id', L.id);
    if (error) { toast(msgErro(error)); e.target.checked = !e.target.checked; return; }
    L.publicada = e.target.checked; toast(L.publicada ? 'lista visível pros convidados' : 'lista escondida');
  }
  if (e.target.id === 'capaArq') {
    const arq = e.target.files[0]; if (!arq) return;
    document.getElementById('capaPrev').innerHTML = '<span class="nota">enviando…</span>';
    try { const u = await enviarFoto(arq); const { error } = await sb.from('listas').update({ capa_url: u }).eq('id', L.id); if (error) throw error; L.capa_url = u; toast('capa atualizada'); desenhar(); }
    catch (x) { toast(msgErro(x)); desenhar(); }
  }
});

document.addEventListener('submit', async e => {
  if (!dentro(e) || e.target.id !== 'fe') return;
  e.preventDefault();
  const f = e.target, d = {};
  ['tipo', 'casal', 'titulo', 'descricao', 'mensagem', 'slug', 'hora', 'local_nome', 'endereco', 'mapa_url', 'pix_tipo', 'pix_nome', 'pix_cidade'].forEach(k => d[k] = f[k].value.trim());
  d.data_evento = f.data_evento.value || null;
  d.slug = slugify(d.slug) || L.slug;
  if (f.pix_chave.value.trim()) {
    if (!validarChave(f.pix_chave.value, d.pix_tipo)) { toast('a chave Pix não combina com o tipo escolhido'); return; }
    d.pix_chave = normalizarChave(f.pix_chave.value, d.pix_tipo);
  } else d.pix_chave = '';
  if (d.mapa_url && !/^https:\/\//i.test(d.mapa_url)) { toast('o link do mapa precisa começar com https://'); return; }
  const { data, error } = await sb.from('listas').update(d).eq('id', L.id).select().single();
  if (error) { toast(/duplicate|unique/i.test(error.message) ? 'esse endereço de link já existe. escolha outro.' : msgErro(error)); return; }
  Object.assign(L, data); LISTAS = LISTAS.map(l => l.id === L.id ? L : l);
  toast('salvo!'); desenhar();
});

/* ---------- sessão ---------- */
// trocar senha pelo link do e-mail: o site chama isto quando o Supabase avisa
export function pedirSenhaNova() {
  modal(`<h3>Criar senha nova</h3><form id="fs" class="form" style="margin-top:14px"><label class="f tudo">nova senha<input type="password" name="s" minlength="6" required autocomplete="new-password"></label><div class="macts tudo"><button class="btn" type="submit">salvar senha</button></div></form>`,
    { onOpen: (box, fechar) => box.querySelector('#fs').onsubmit = async ev2 => { ev2.preventDefault(); const { error } = await sb.auth.updateUser({ password: ev2.target.s.value }); if (error) return toast(msgErro(error)); fechar(); toast('senha atualizada'); } });
}
