import { sb, SUPABASE_URL } from './config.js';
import { esc, num, brl, safeUrl, dataLonga, diasAte, quando, toast, copiar, modal, msgErro } from './comum.js';
import { pixCopiaECola, normalizarChave, validarChave, qrSvg } from './pix.js';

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
  foto: sv('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>'),
};
const ANEIS = `<svg class="aneis" viewBox="0 0 200 140" fill="none" stroke="currentColor" stroke-width="2"><circle cx="78" cy="78" r="48"/><circle cx="122" cy="78" r="48"/><path d="M110 24l12-14 12 14-12 10z"/></svg>`;

const NAV = [['inicio', 'início'], ['presentes', 'presentes'], ['movimentacoes', 'quem deu o quê'], ['presencas', 'presenças'], ['evento', 'evento e lista']];
const TIPOS_LISTA = ['chá de panela', 'chá de casa nova', 'chá bar', 'casamento', 'noivado', 'aniversário', 'outro'];
const CATS = ['cozinha', 'sala', 'quarto', 'banheiro', 'lavanderia', 'decoração', 'eletros', 'mesa posta', 'lua de mel', 'outros'];
const TIPO_PRES = { livre: 'presente livre', link: 'link de loja', vaquinha: 'vaquinha' };

/* ---------- estado ---------- */
const root = document.getElementById('app');
let sess = null, LISTAS = [], L = null, PRES = [], RES = [], PRS = [];
let rota = 'inicio', busca = '', fMov = 'todos', fPres = 'todos', menuAberto = false;
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const ler = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

const urlLista = l => new URL('../lista/?l=' + encodeURIComponent(l.slug), location.href).href;
const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const nomePres = id => (PRES.find(p => p.id === id) || {}).nome || 'presente removido';
const slugify = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'e').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const tot = (arr, f) => arr.filter(f).reduce((a, r) => a + (Number(r.valor) || 0), 0);

/* ---------- início ---------- */
async function boot() {
  root.innerHTML = '<div class="carregando">carregando…</div>';
  if (!sess) return telaEntrar();
  const { data, error } = await sb.from('listas').select('*').order('criada_em');
  if (error) return telaErro(error);
  LISTAS = data || [];
  if (!LISTAS.length) return telaCriar(true);
  L = LISTAS.find(l => l.id === ler('listaAtual')) || LISTAS[0];
  await carregar();
  rota = (location.hash || '#inicio').slice(1);
  if (!NAV.some(n => n[0] === rota)) rota = 'inicio';
  desenhar();
}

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
  root.innerHTML = `<div class="login"><div class="vazio" style="max-width:520px"><h3 style="margin-bottom:8px">Não consegui falar com o banco de dados</h3><p>${esc(msgErro(e))}</p><p class="nota" style="margin-top:10px">Se for a primeira vez, confira se o arquivo <b>supabase/schema.sql</b> já foi rodado no Supabase.</p><button class="btn" style="margin-top:16px" data-a="recarregar">tentar de novo</button></div></div>`;
}

/* ---------- entrar / criar conta ---------- */
function telaEntrar(modo = 'entrar') {
  const criar = modo === 'criar';
  root.innerHTML = `<div class="login"><div class="box">
    <div class="arte"><div><p>painel dos noivos</p><h1>Sua lista,<br>do seu jeito.</h1></div>
      <p>Presentes, vaquinhas, Pix sem taxa e confirmações de presença num lugar só.</p>
      <svg viewBox="0 0 200 140" fill="none" stroke="#fff" stroke-width="2"><circle cx="78" cy="78" r="48"/><circle cx="122" cy="78" r="48"/><path d="M110 24l12-14 12 14-12 10z"/></svg></div>
    <form id="fl" autocomplete="on">
      <h2>${criar ? 'Criar conta' : 'Entrar'}</h2>
      <label class="f">e-mail<input type="email" name="email" required autocomplete="email"></label>
      <label class="f">senha<input type="password" name="senha" required minlength="6" autocomplete="${criar ? 'new-password' : 'current-password'}"></label>
      <p class="erro" id="err" hidden></p>
      <button class="btn" type="submit" style="justify-content:center">${criar ? 'criar conta' : 'entrar'}</button>
      ${criar ? '' : '<button type="button" class="nota" data-a="esqueci" style="text-align:center">esqueci minha senha</button>'}
      <p class="troca">${criar ? 'já tem conta? <button type="button" data-a="modo-entrar">entrar</button>' : 'primeira vez? <button type="button" data-a="modo-criar">criar conta</button>'}</p>
    </form></div></div>`;
  const f = document.getElementById('fl'), err = document.getElementById('err');
  f.onsubmit = async e => {
    e.preventDefault(); err.hidden = true;
    const btn = f.querySelector('[type=submit]'); btn.disabled = true;
    const email = f.email.value.trim(), password = f.senha.value;
    const r = criar
      ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })
      : await sb.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    if (r.error) { err.textContent = msgErro(r.error); err.hidden = false; return; }
    if (criar && !r.data.session) { err.style.color = 'var(--okt)'; err.textContent = 'conta criada! enviamos um link pro seu e-mail. clique nele e depois entre aqui.'; err.hidden = false; }
  };
}

/* ---------- primeira lista ---------- */
function formLista(primeira) {
  return `<h3>${primeira ? 'Vamos criar a sua lista' : 'Nova lista'}</h3>
   <p class="nota" style="margin:6px 0 16px">Dá pra mudar tudo isso depois, em “evento e lista”.</p>
   <form id="fc" class="form">
    <label class="f">tipo de lista<select name="tipo">${TIPOS_LISTA.map(t => `<option>${t}</option>`).join('')}</select></label>
    <label class="f">nome do casal<input name="casal" placeholder="Rafa & Dudu" required></label>
    <label class="f">data do evento<input type="date" name="data"></label>
    <label class="f">horário<input name="hora" placeholder="15h"></label>
    <div class="macts tudo">${primeira ? '<button type="button" class="btn claro" data-a="sair">sair</button>' : '<button type="button" class="btn claro" data-fechar>cancelar</button>'}<button class="btn" type="submit">criar lista</button></div>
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
  root.innerHTML = `<div class="login"><div class="bloco" style="width:min(620px,100%)">${formLista(true)}</div></div>`;
  document.getElementById('fc').onsubmit = async e => { e.preventDefault(); if (await criarLista(e.target)) { location.hash = '#evento'; boot(); } };
}

/* ---------- moldura ---------- */
function desenhar() {
  const pend = RES.filter(r => r.status === 'pendente').length;
  root.innerHTML = `<div class="app">
   <nav class="side" aria-label="menu">
    <div class="mono" title="${esc(L.casal)}">${esc(ini(L.casal.replace(/&|e /g, ' ')) || 'L')}</div>
    ${NAV.map(([k, t]) => `<a href="#${k}" class="${k === rota ? 'on' : ''}" aria-label="${t}">${IC[k]}<span class="tip">${t}${k === 'movimentacoes' && pend ? ` · ${pend} pix pra conferir` : ''}</span></a>`).join('')}
    <a href="${esc(urlLista(L))}" target="_blank" rel="noopener" aria-label="ver a lista">${IC.abrir}<span class="tip">ver a lista como convidado</span></a>
    <button class="fim" data-a="sair" aria-label="sair">${IC.sair}<span class="tip">sair</span></button>
   </nav>
   <main>
    <div class="top">
     <div class="ola"><div class="av">${esc(ini(L.casal.replace(/&|e /g, ' ')))}</div><div><h1>Olá, ${esc(L.casal || 'noivos')}</h1><p>${esc(subtitulo())}</p></div></div>
     <label class="busca">${IC.busca}<input id="busca" placeholder="buscar convidado ou presente…" value="${esc(busca)}"></label>
     <div class="conta"><button data-a="menu"><i>${esc(ini(sess.user.email))}</i>minha conta ▾</button>
      ${menuAberto ? `<div class="menu">${LISTAS.map(l => `<button data-a="trocar" data-id="${l.id}" class="${l.id === L.id ? 'on' : ''}">${esc(l.tipo)} · ${esc(l.casal)}</button>`).join('')}<button data-a="nova-lista">+ nova lista</button><hr><button disabled class="nota">${esc(sess.user.email)}</button><button data-a="sair">sair</button></div>` : ''}
     </div>
    </div>
    <div id="pg">${PAG[rota]()}</div>
   </main></div>`;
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
  <div class="quem"><span class="ini">${esc(ini(r.nome))}</span><div><b>${esc(r.nome)}</b><small>${esc([r.mensagem, r.contato].filter(Boolean).join(' · ') || (r.metodo === 'pix' ? 'via pix' : 'vai comprar o presente'))}</small></div></div>
  <div class="c2">${esc(nomePres(r.presente_id))}</div>
  <div class="dt c3">${esc(quando(r.criada_em))}</div>
  <div><span class="pill ${r.status}">${r.status === 'reservado' ? 'vai dar' : r.status}</span></div>
  <div class="vl">${r.valor ? brl(r.valor) : '—'}</div>
  ${acoes ? `<div class="acts">${acoesMov(r)}</div>` : ''}
 </div>`;
const acoesMov = r => {
  const b = (a, t, c = 'claro') => `<button class="btn peq ${c}" data-a="${a}" data-id="${r.id}">${t}</button>`;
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
   <div class="sec"><h2>Arrecadação</h2><a href="#movimentacoes">ver tudo</a></div>
   <div class="cards">
    <div class="cartao escuro">${ANEIS}<span class="rot">recebido via Pix · confirmado</span><span class="val">${brl(conf)}</span><div class="pe"><span>${nConf} ${nConf === 1 ? 'contribuição' : 'contribuições'}</span><span>${esc(L.tipo)}</span></div></div>
    <div class="cartao claro">${ANEIS}<span class="rot muted">Pix aguardando você conferir</span><span class="val">${brl(pend)}</span><div class="pe"><span class="muted">${nPend} ${nPend === 1 ? 'pix pendente' : 'pix pendentes'}</span>${nPend ? '<a class="btn peq" href="#movimentacoes" data-a="ver-pend">conferir</a>' : ''}</div></div>
   </div>
   <div class="acoes">
    <button class="acao dest" data-a="novo-presente"><i>${IC.mais}</i>novo presente</button>
    <button class="acao" data-a="copiar-link"><i>${IC.copiar}</i>copiar link</button>
    <a class="acao" href="${esc(urlLista(L))}" target="_blank" rel="noopener"><i>${IC.abrir}</i>abrir a lista</a>
    <a class="acao" href="#evento"><i>${IC.evento}</i>evento</a>
   </div>
   <div class="sec"><h2>Últimas movimentações</h2><a href="#movimentacoes">ver todas</a></div>
   <div class="cab mov"><span>quem</span><span class="c2">presente</span><span class="c3">quando</span><span>situação</span><span style="text-align:right">valor</span></div>
   ${ult.map(r => linhaMov(r)).join('') || `<div class="vazio">${busca ? 'nada encontrado.' : 'ainda ninguém escolheu presente. quando alguém escolher, aparece aqui.'}</div>`}
  </div>
  <aside class="lado">
   <h2>Presentes</h2>
   <div class="donut"><svg width="190" height="190" viewBox="0 0 190 190"><circle cx="95" cy="95" r="70" fill="none" stroke="#dfe8f6" stroke-width="22"/><circle cx="95" cy="95" r="70" fill="none" stroke="#16233f" stroke-width="22" stroke-linecap="round" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 95 95)" ${frac ? '' : 'opacity="0"'}/></svg>
    <div class="meio"><small>escolhidos</small><b>${escolh}/${totalU}</b></div></div>
   <div class="leg"><span><i style="background:#16233f"></i>já escolhidos</span><span><i style="background:#dfe8f6"></i>disponíveis</span></div>
   <h2 style="font-size:20px">Vaquinhas</h2>
   ${vaqs.map(p => { const c = tot(RES, r => r.presente_id === p.id && r.status === 'confirmado'), pe = tot(RES, r => r.presente_id === p.id && r.status === 'pendente'), t = Number(p.valor) || 1;
     return `<div class="vaq"><div class="ic">${safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="">` : IC.pix}</div><div class="tx"><b>${esc(p.nome)}</b><small>${brl(c)} de ${brl(p.valor)}</small><div class="barra"><i style="width:${Math.min(100, c / t * 100)}%"></i><i class="p" style="width:${Math.min(100 - Math.min(100, c / t * 100), pe / t * 100)}%"></i></div></div><span class="pc">${Math.round(c / t * 100)}%</span></div>`; }).join('') || '<p class="nota" style="padding:10px 0">nenhuma vaquinha ainda.</p>'}
   <div class="vaq" style="margin-top:8px;border-top:1px solid var(--line);padding-top:16px"><div class="ic esc">${IC.presencas}</div><div class="tx"><b>${pessoas} ${pessoas === 1 ? 'pessoa confirmada' : 'pessoas confirmadas'}</b><small>${PRS.filter(p => !p.vai).length} não vão poder ir</small></div><a class="btn peq claro" href="#presencas">ver</a></div>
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
    return `<div class="pres ${p.ativo ? '' : 'off'}"><div class="ft">${safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="" loading="lazy">` : IC.presentes}<span class="tp">${TIPO_PRES[p.tipo]}</span></div>
      <div class="cp"><h3>${esc(p.nome) || 'sem nome'}</h3>${info}
       <div class="bt"><button class="btn peq" data-a="editar-presente" data-id="${p.id}">editar</button><button class="btn peq claro" data-a="ativo" data-id="${p.id}">${p.ativo ? 'ocultar' : 'mostrar'}</button><button class="btn peq perigo" data-a="del-pres" data-id="${p.id}">excluir</button></div></div></div>`;
  };
  return `<div class="titulo"><div><h2>Presentes</h2><p>${PRES.length} na lista · ${PRES.filter(p => p.tipo === 'vaquinha').length} vaquinhas</p></div><button class="btn" data-a="novo-presente">${IC.mais} novo presente</button></div>
   <div class="filtros">${Object.keys(F).map(k => `<button class="chip ${fPres === k ? 'on' : ''}" data-a="fpres" data-v="${k}">${nomesF[k]}<span>${PRES.filter(F[k]).length}</span></button>`).join('')}</div>
   ${lista.length ? `<div class="pgrid">${lista.map(card).join('')}</div>` : `<div class="vazio">${PRES.length ? 'nada nesse filtro.' : 'sua lista ainda está vazia. clique em “novo presente” pra começar.'}</div>`}`;
};

PAG.movimentacoes = () => {
  const S = { todos: () => true, pendente: r => r.status === 'pendente', confirmado: r => r.status === 'confirmado', reservado: r => r.status === 'reservado', cancelado: r => r.status === 'cancelado' };
  const nomes = { todos: 'todas', pendente: 'pix pra conferir', confirmado: 'confirmadas', reservado: 'vão dar o presente', cancelado: 'canceladas' };
  const lista = RES.filter(S[fMov]).filter(r => filtraBusca(r, r.nome, nomePres(r.presente_id), r.mensagem));
  return `<div class="titulo"><div><h2>Quem deu o quê</h2><p>Quando um Pix cair na sua conta, clique em “recebi o pix”. Até lá ele fica pendente.</p></div><button class="btn claro" data-a="exportar">${IC.copiar} copiar tudo</button></div>
   <div class="filtros">${Object.keys(S).map(k => `<button class="chip ${fMov === k ? 'on' : ''}" data-a="fmov" data-v="${k}">${nomes[k]}<span>${RES.filter(S[k]).length}</span></button>`).join('')}</div>
   <div class="cab mov comacoes"><span>quem</span><span class="c2">presente</span><span class="c3">quando</span><span>situação</span><span style="text-align:right">valor</span><span></span></div>
   ${lista.map(r => linhaMov(r, true)).join('') || '<div class="vazio">nada por aqui.</div>'}`;
};

PAG.presencas = () => {
  const vao = PRS.filter(p => p.vai), pess = vao.reduce((a, p) => a + p.pessoas, 0);
  const lista = PRS.filter(p => filtraBusca(p, p.nome, p.mensagem));
  return `<div class="titulo"><div><h2>Presenças</h2><p>${pess} ${pess === 1 ? 'pessoa confirmada' : 'pessoas confirmadas'} em ${vao.length} ${vao.length === 1 ? 'resposta' : 'respostas'} · ${PRS.length - vao.length} não vão</p></div><button class="btn claro" data-a="copiar-link-presenca">${IC.copiar} copiar link pra confirmar</button></div>
   <div class="cab mov comacoes"><span>quem</span><span class="c2">recado</span><span class="c3">quando</span><span>resposta</span><span style="text-align:right">pessoas</span><span></span></div>
   ${lista.map(p => `<div class="linha mov comacoes"><div class="quem"><span class="ini">${esc(ini(p.nome))}</span><div><b>${esc(p.nome)}</b><small>${esc(p.contato)}</small></div></div><div class="c2">${esc(p.mensagem) || '<span class="muted">—</span>'}</div><div class="dt c3">${esc(quando(p.criada_em))}</div><div><span class="pill ${p.vai ? 'confirmado' : 'cancelado'}">${p.vai ? 'vai' : 'não vai'}</span></div><div class="vl">${p.vai ? p.pessoas : '—'}</div><div class="acts"><button class="btn peq perigo" data-a="del-presenca" data-id="${p.id}">excluir</button></div></div>`).join('') || '<div class="vazio">ninguém respondeu ainda.</div>'}`;
};

PAG.evento = () => `<div class="titulo"><div><h2>Evento e lista</h2><p>Tudo o que aparece pros convidados.</p></div></div>
  <div class="bloco"><h3>Link da lista</h3><p>Mande esse link pros convidados.</p>
   <div class="linkbox"><code>${esc(urlLista(L))}</code><button class="btn peq" data-a="copiar-link">${IC.copiar} copiar</button><a class="btn peq claro" href="${esc(urlLista(L))}" target="_blank" rel="noopener">abrir</a></div>
   <label class="ck" style="margin-top:14px"><input type="checkbox" id="publicada" ${L.publicada ? 'checked' : ''}> lista visível pros convidados</label></div>
  <form id="fe">
  <div class="bloco"><h3>Sobre a lista</h3><p>Nome, texto de boas-vindas e capa.</p><div class="form">
   <label class="f">tipo<select name="tipo">${TIPOS_LISTA.map(t => `<option ${t === L.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
   <label class="f">nome do casal<input name="casal" value="${esc(L.casal)}" placeholder="Rafa & Dudu"></label>
   <label class="f tudo">título da lista<input name="titulo" value="${esc(L.titulo)}" placeholder="Chá de panela da Rafa e do Dudu"></label>
   <label class="f tudo">texto de boas-vindas<textarea name="descricao" placeholder="Conte um pouquinho sobre vocês e sobre a lista…">${esc(L.descricao)}</textarea></label>
   <label class="f tudo">mensagem de agradecimento (aparece depois que a pessoa escolhe)<input name="mensagem" value="${esc(L.mensagem)}" placeholder="Obrigada por fazer parte disso com a gente!"></label>
   <div class="tudo fotoprev"><div class="f0" id="capaPrev">${safeUrl(L.capa_url) ? `<img src="${esc(L.capa_url)}" alt="">` : IC.foto}</div><div><label class="btn claro peq" style="cursor:pointer">${IC.foto} enviar foto de capa<input type="file" accept="image/*" id="capaArq" hidden></label>${L.capa_url ? ' <button type="button" class="btn peq perigo" data-a="tirar-capa">tirar</button>' : ''}<p class="nota" style="margin-top:6px">uma foto de vocês fica linda no topo da lista.</p></div></div>
   <label class="f tudo">endereço do link (só letras, números e traço)<input name="slug" value="${esc(L.slug)}" pattern="[a-z0-9\\-]{3,60}"></label>
  </div></div>
  <div class="bloco"><h3>O evento</h3><p>Data, horário e local.</p><div class="form">
   <label class="f">data<input type="date" name="data_evento" value="${esc(L.data_evento || '')}"></label>
   <label class="f">horário<input name="hora" value="${esc(L.hora)}" placeholder="15h"></label>
   <label class="f">nome do local<input name="local_nome" value="${esc(L.local_nome)}" placeholder="Casa da Rafa"></label>
   <label class="f">endereço<input name="endereco" value="${esc(L.endereco)}" placeholder="Rua, número, bairro, cidade"></label>
   <label class="f tudo">link do Google Maps (opcional)<input name="mapa_url" value="${esc(L.mapa_url)}" placeholder="https://maps.app.goo.gl/…"></label>
  </div></div>
  <div class="bloco"><h3>Pix pra receber</h3><p>O dinheiro cai direto nessa chave, sem taxa. Dica: crie uma caixinha no banco só pra isso.</p><div class="form">
   <label class="f">tipo de chave<select name="pix_tipo">${[['celular', 'celular'], ['cpf', 'CPF'], ['email', 'e-mail'], ['aleatoria', 'aleatória'], ['cnpj', 'CNPJ']].map(([v, t]) => `<option value="${v}" ${v === L.pix_tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
   <label class="f">chave Pix<input name="pix_chave" value="${esc(L.pix_chave)}" placeholder="(21) 99999-9999"></label>
   <label class="f">nome de quem recebe<input name="pix_nome" value="${esc(L.pix_nome)}" placeholder="Rafaela Silva" maxlength="60"></label>
   <label class="f">cidade<input name="pix_cidade" value="${esc(L.pix_cidade)}" placeholder="Rio de Janeiro" maxlength="40"></label>
   <div class="tudo"><button type="button" class="btn claro peq" data-a="pix-teste">${IC.pix} testar com um Pix de R$ 1,00</button></div>
  </div></div>
  <div class="macts" style="position:sticky;bottom:10px"><button class="btn" type="submit">${IC.check} salvar</button></div>
  </form>
  <div class="bloco" style="margin-top:26px"><h3>Apagar esta lista</h3><p>Apaga a lista, os presentes, as movimentações e as presenças. Não dá pra desfazer.</p><button class="btn perigo" data-a="del-lista">apagar lista</button></div>`;

/* ---------- presente: criar / editar ---------- */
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
    <datalist id="cats">${CATS.map(c => `<option>${c}</option>`).join('')}</datalist>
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
      try {
        const { data, error } = await sb.functions.invoke('link-preview', { body: { url: link } });
        if (error) throw error;
        if (data.error) throw new Error(data.error);
        if (data.titulo) f.nome.value = data.titulo.slice(0, 140);
        if (data.imagem) { f.foto_url.value = data.imagem; prev(data.imagem); }
        if (data.preco) f.valor.value = String(data.preco).replace('.', ',');
        if (data.descricao && !f.descricao.value) f.descricao.value = data.descricao.slice(0, 300);
        msg.textContent = data.titulo ? 'pronto! confira os dados abaixo.' : 'a loja não mostrou os dados. preencha na mão, tá?';
      } catch (x) { msg.textContent = 'não consegui puxar desse link. preencha nome, foto e valor na mão, tá?'; }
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

root.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) { if (menuAberto && !e.target.closest('.conta')) { menuAberto = false; desenhar(); } return; }
  const a = b.dataset.a, id = b.dataset.id;
  if (a === 'recarregar') return boot();
  if (a === 'modo-criar') return telaEntrar('criar');
  if (a === 'modo-entrar') return telaEntrar('entrar');
  if (a === 'esqueci') {
    const email = document.querySelector('#fl [name=email]').value.trim();
    if (!email) { toast('escreva seu e-mail primeiro'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    toast(error ? msgErro(error) : 'enviamos um link pra você criar uma senha nova'); return;
  }
  if (a === 'sair') { await sb.auth.signOut(); return; }
  if (a === 'menu') { menuAberto = !menuAberto; return desenhar(); }
  if (a === 'trocar') { guardar('listaAtual', id); menuAberto = false; return boot(); }
  if (a === 'nova-lista') { menuAberto = false; desenhar(); modal(formLista(false), { onOpen: (box, fechar) => box.querySelector('#fc').onsubmit = async ev => { ev.preventDefault(); if (await criarLista(ev.target)) { fechar(); location.hash = '#evento'; boot(); } } }); return; }
  if (a === 'novo-presente') return abrirPresente(null);
  if (a === 'editar-presente') return abrirPresente(id);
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
    guardar('listaAtual', ''); toast('lista apagada'); location.hash = '#inicio'; return boot();
  }
});

root.addEventListener('input', e => {
  if (e.target.id === 'busca') {
    busca = e.target.value; const pos = e.target.selectionStart;
    if (rota === 'evento') { rota = 'movimentacoes'; history.replaceState(null, '', '#movimentacoes'); }
    desenhar(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(pos, pos);
  }
});

root.addEventListener('change', async e => {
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

root.addEventListener('submit', async e => {
  if (e.target.id !== 'fe') return;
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

window.addEventListener('hashchange', () => {
  if (!L) return;
  const r = location.hash.slice(1);
  if (NAV.some(n => n[0] === r)) { rota = r; menuAberto = false; desenhar(); window.scrollTo(0, 0); }
});

/* ---------- sessão ---------- */
sb.auth.onAuthStateChange((ev, s) => {
  const antes = sess?.user?.id; sess = s;
  if (ev === 'PASSWORD_RECOVERY') {
    modal(`<h3>Criar senha nova</h3><form id="fs" class="form" style="margin-top:14px"><label class="f tudo">nova senha<input type="password" name="s" minlength="6" required autocomplete="new-password"></label><div class="macts tudo"><button class="btn" type="submit">salvar senha</button></div></form>`,
      { onOpen: (box, fechar) => box.querySelector('#fs').onsubmit = async ev2 => { ev2.preventDefault(); const { error } = await sb.auth.updateUser({ password: ev2.target.s.value }); if (error) return toast(msgErro(error)); fechar(); toast('senha atualizada'); } });
  }
  if (ev === 'INITIAL_SESSION' || (s?.user?.id || null) !== (antes || null)) boot();
});

window.__SUPABASE_URL = SUPABASE_URL;
