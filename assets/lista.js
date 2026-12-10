import { sb } from './config.js';
import { esc, num, brl, safeUrl, dataLonga, diasAte, toast, copiar, modal, msgErro, ordemCat, porCategoria } from './comum.js';
import { pixCopiaECola, qrSvg } from './pix.js';
import { aplicarTema } from './tema.js';

const sv = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  presente: sv('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>'),
  data: sv('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>'),
  hora: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  local: sv('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  copiar: sv('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>'),
  loja: sv('<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>'),
};

const app = document.getElementById('app');
const slug = new URLSearchParams(location.search).get('l') || '';
let D = null, filtro = 'todos';
const temPix = () => !!(D.lista.pix_chave && D.lista.pix_nome);

async function carregar() {
  const { data, error } = await sb.rpc('lista_publica', { p_slug: slug });
  if (error) throw error;
  return data;
}

async function iniciar() {
  if (!slug) { app.innerHTML = '<div class="carregando"><div class="vazio">Esse link está incompleto. Peça o link certinho pros noivos.</div></div>'; return; }
  try { D = await carregar(); }
  catch (e) { app.innerHTML = `<div class="carregando"><div class="vazio">Não consegui abrir a lista agora. Tente de novo daqui a pouco.<br><small>${esc(msgErro(e))}</small></div></div>`; return; }
  if (!D || !D.lista) { app.innerHTML = '<div class="carregando"><div class="vazio">Essa lista não existe ou ainda não está aberta.</div></div>'; return; }
  document.title = (D.lista.titulo || D.lista.tipo + ' · ' + D.lista.casal);
  aplicarTema(D.lista.tema);
  desenhar();
  if (location.hash === '#presenca' || location.hash === '#presentes') setTimeout(() => document.querySelector(location.hash)?.scrollIntoView(), 50);
}

const nomesCasal = c => esc(c).replace(/\s(&amp;|e)\s/i, ' <em>&amp;</em> ');
const escolhidoTodo = p => p.tipo !== 'vaquinha' && p.escolhidos >= p.quantidade;
const vaqCompleta = p => p.tipo === 'vaquinha' && Number(p.confirmado) >= Number(p.valor || 0);

function desenhar() {
  const l = D.lista, d = diasAte(l.data_evento);
  const quandoTxt = [l.data_evento ? dataLonga(l.data_evento) : '', l.hora].filter(Boolean).join(' · ');
  const foto = safeUrl(l.capa_url);
  const mapa = safeUrl(l.mapa_url) || (l.endereco ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.endereco)}` : '');
  const ini = (l.casal || '').split(/\s*(?:&|\be\b)\s*/i).map(x => x.trim()[0] || '').join('').toUpperCase().slice(0, 2) || '♡';
  const tipoTxt = [l.tipo, d !== null && d > 0 ? `faltam ${d} ${d === 1 ? 'dia' : 'dias'}` : ''].filter(Boolean).join(' · ');
  app.innerHTML = `<div class="pagina">
  <header class="topo-l">
   <span class="marca">${foto ? `<img src="${esc(l.capa_url)}" alt="">` : `<i>${esc(ini)}</i>`}<b>${esc(l.casal || l.titulo)}</b></span>
   <nav><a href="#presenca">confirmar presença</a><a href="#presentes">lista de presentes</a></nav>
  </header>

  <section class="perfil cartao">
   <div class="avatar">${foto ? `<img src="${esc(l.capa_url)}" alt="${esc(l.casal)}">` : `<span>${esc(ini)}</span>`}</div>
   <h1>${nomesCasal(l.casal || l.titulo)}</h1>
   ${tipoTxt ? `<p class="tipo">${esc(tipoTxt)}</p>` : ''}
   ${l.descricao ? `<p class="desc">${esc(l.descricao)}</p>` : ''}
   <div class="infos">
    <div class="info"><i>${IC.data}</i><div><small>quando</small><b>${l.data_evento ? esc(dataLonga(l.data_evento)) : 'em breve'}</b></div></div>
    <div class="info"><i>${IC.hora}</i><div><small>horário</small><b>${esc(l.hora) || 'em breve'}</b></div></div>
    <div class="info onde"><i>${IC.local}</i><div><small>onde</small><b>${esc(l.local_nome) || 'em breve'}</b>${l.endereco ? `<span class="end">${esc(l.endereco)}</span>` : ''}${mapa ? `<a class="chegar" href="${esc(mapa)}" target="_blank" rel="noopener">como chegar</a>` : ''}</div></div>
   </div>
  </section>

  <section class="rsvp cartao" id="presenca">
   <div class="txt"><h2>Confirme sua presença</h2><p>Pra gente se organizar com carinho.</p></div>
   <div class="rbox" id="rbox"></div>
  </section>

  <section class="painel cartao" id="presentes">
   <div class="titulo"><div class="t"><i>${IC.presente}</i><div><h2>Lista de presentes</h2><p>Escolha um presente e avise a gente por aqui, assim ninguém repete.${temPix() ? ' Se preferir, dá pra ajudar com qualquer valor via Pix.' : ''}</p></div></div><button class="btn suave" id="meus">${IC.presente} eu escolhi</button></div>
   <div class="filtros" id="filtros"></div>
   <div id="grade"></div>
  </section>

  <footer>${l.mensagem ? `<p class="ass">${esc(l.mensagem)}</p>` : `<p class="ass">com carinho, ${esc(l.casal)}</p>`}</footer>
  </div>`;
  desenharPresentes();
  document.getElementById('meus').onclick = () => meusPresentes();
  ligarRsvp();
}

function desenharPresentes() {
  const P = D.presentes;
  const F = {
    todos: () => true,
    disponiveis: p => !escolhidoTodo(p) && !vaqCompleta(p),
    presentes: p => p.tipo !== 'vaquinha',
    vaquinhas: p => p.tipo === 'vaquinha',
  };
  const nomes = { todos: 'todos', disponiveis: 'disponíveis', presentes: 'só presentes', vaquinhas: 'só vaquinhas' };
  const cats = [...new Map(P.filter(p => String(p.categoria || '').trim()).map(p => [String(p.categoria).trim().toLowerCase(), String(p.categoria).trim()])).values()].sort(ordemCat);
  const filtros = Object.keys(F).filter(k => (k !== 'vaquinhas' && k !== 'presentes') || (P.some(F.vaquinhas) && P.some(F.presentes))).map(k => `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${nomes[k]}</button>`).join('')
    + cats.map(c => `<button class="chip ${filtro === 'c:' + c ? 'on' : ''}" data-f="c:${esc(c)}">${esc(c)}</button>`).join('');
  document.getElementById('filtros').innerHTML = P.length ? filtros : '';
  const fn = filtro.startsWith('c:') ? (p => String(p.categoria || '').trim().toLowerCase() === filtro.slice(2).toLowerCase()) : (F[filtro] || F.todos);
  // por lugar (a-z, "outros" no fim); dentro de cada lugar, por nome (a-z), com os já escolhidos no fim
  const feito = p => (escolhidoTodo(p) || vaqCompleta(p)) ? 1 : 0;
  const sel = P.filter(fn), algumaCat = sel.some(p => String(p.categoria || '').trim());
  const grupos = porCategoria(algumaCat ? sel.map(p => String(p.categoria || '').trim() ? p : { ...p, categoria: 'outros' }) : sel, (a, b) => feito(a) - feito(b));
  const lista = grupos.flatMap(g => g.itens);
  const temCats = grupos.some(g => g.cat);
  document.getElementById('grade').innerHTML = !P.length
    ? '<div class="vazio">Os noivos ainda estão montando a lista. Volte daqui a pouquinho.</div>'
    : lista.length ? (temCats ? grupos.map(g => `<h3 class="catT">${esc(g.cat || 'outros')}</h3><div class="grade">${g.itens.map(cartao).join('')}</div>`).join('') : `<div class="grade">${lista.map(cartao).join('')}</div>`) : '<div class="vazio">Nada nesse filtro.</div>';
}

function cartao(p) {
  const feito = escolhidoTodo(p) || vaqCompleta(p);
  let info, rot;
  if (p.tipo === 'vaquinha') {
    const t = Number(p.valor) || 1, c = Number(p.confirmado), pe = Number(p.pendente);
    info = `<span class="pr"><b>${brl(c)}</b> de ${brl(p.valor)}</span><div class="barra" title="${Math.round(c / t * 100)}%"><i style="width:${Math.min(100, c / t * 100)}%"></i><i class="p" style="width:${Math.min(100 - Math.min(100, c / t * 100), pe / t * 100)}%"></i></div>`;
    rot = vaqCompleta(p) ? 'completa ✓' : 'contribuir';
  } else {
    const resta = p.quantidade - p.escolhidos;
    info = `<span class="pr">${p.valor ? `<b>${brl(p.valor)}</b>` : ''}${p.quantidade > 1 ? `${p.valor ? ' · ' : ''}${resta > 0 ? `faltam ${resta} de ${p.quantidade}` : 'todos escolhidos'}` : ''}</span>`;
    rot = feito ? 'já escolhido' : 'presentear';
  }
  return `<article class="pres ${feito ? 'feito' : ''}">
   <button class="ft" data-abrir="${p.id}" aria-label="ver ${esc(p.nome)}">${safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="" loading="lazy">` : IC.presente}${p.tipo === 'vaquinha' ? '<span class="selo">vaquinha</span>' : ''}</button>
   <div class="cp"><h3>${esc(p.nome)}</h3>${info}<div class="acao"><button class="btn suave" data-abrir="${p.id}" ${feito && p.tipo !== 'vaquinha' ? 'disabled' : ''}>${rot}</button></div></div>
  </article>`;
}

/* ---------- janela do presente ---------- */
function abrir(id) {
  const p = D.presentes.find(x => x.id === id); if (!p) return;
  const topo = `<div class="top"><button class="x" data-fechar aria-label="fechar">×</button>${safeUrl(p.foto_url) ? `<img src="${esc(p.foto_url)}" alt="">` : ''}</div>`;
  if (p.tipo === 'vaquinha') return abrirVaquinha(p, topo);
  const feito = escolhidoTodo(p);
  modal(`${topo}<div class="cp" id="corpo">
    <h3>${esc(p.nome)}</h3>
    ${p.valor ? `<p class="pr">valor de referência: <b>${brl(p.valor)}</b></p>` : ''}
    ${p.descricao ? `<p class="desc">${esc(p.descricao)}</p>` : ''}
    <div class="bts">
     ${feito ? '<p class="nota" style="text-align:center">Esse presente já foi escolhido.</p>' : `
     ${safeUrl(p.link) ? `<a class="btn sec" href="${esc(p.link)}" target="_blank" rel="noopener">${IC.loja} ${p.tipo === 'link' ? 'ver na loja' : 'ver onde encontrar'}</a>` : ''}
     <button class="btn" data-acao="reservar">vou dar esse presente</button>
     ${temPix() && p.valor ? `<button class="btn sec" data-acao="pix">prefiro mandar o valor por Pix</button>` : ''}`}
    </div></div>`, {
    onOpen: (box, fechar) => {
      box.addEventListener('click', e => {
        const a = e.target.closest('[data-acao]')?.dataset.acao;
        if (a === 'reservar') formNome(box, fechar, p, 'loja', null);
        if (a === 'pix') telaPix(box, fechar, p, Number(p.valor));
      });
    }
  });
}

function abrirVaquinha(p, topo) {
  const t = Number(p.valor) || 0, c = Number(p.confirmado), pe = Number(p.pendente), falta = Math.max(0, t - c - pe);
  const sug = [50, 100, 200, 300].filter(v => !falta || v <= Math.max(falta, 50));
  modal(`${topo}<div class="cp" id="corpo">
    <h3>${esc(p.nome)}</h3>
    ${p.descricao ? `<p class="desc">${esc(p.descricao)}</p>` : ''}
    <p class="pr" style="margin-top:12px"><b>${brl(c)}</b> de ${brl(t)}${pe ? ` · ${brl(pe)} a confirmar` : ''}</p>
    <div class="barra"><i style="width:${Math.min(100, c / (t || 1) * 100)}%"></i><i class="p" style="width:${Math.min(100 - Math.min(100, c / (t || 1) * 100), pe / (t || 1) * 100)}%"></i></div>
    ${temPix() ? `<p class="pergunta">Com quanto você quer ajudar?</p>
    <div class="valores">${sug.map(v => `<button type="button" data-v="${v}">${brl(v).replace(',00', '')}</button>`).join('')}</div>
    <label class="f" style="margin-top:10px">outro valor<input id="vOutro" inputmode="decimal" placeholder="R$ 0,00"></label>
    <p class="erro" id="verr" hidden></p>
    <div class="bts"><button class="btn" data-acao="gerar">gerar Pix</button></div>` : '<p class="nota" style="margin-top:16px">Os noivos ainda não cadastraram a chave Pix.</p>'}
  </div>`, {
    onOpen: (box, fechar) => {
      let val = 0;
      const outro = box.querySelector('#vOutro');
      box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { val = +b.dataset.v; outro.value = ''; box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); });
      outro && (outro.oninput = () => { val = num(outro.value); box.querySelectorAll('[data-v]').forEach(x => x.classList.remove('on')); });
      box.querySelector('[data-acao=gerar]')?.addEventListener('click', () => {
        const err = box.querySelector('#verr');
        if (!(val >= 1)) { err.textContent = 'escolha ou escreva um valor (mínimo R$ 1,00)'; err.hidden = false; return; }
        telaPix(box, fechar, p, Math.round(val * 100) / 100);
      });
    }
  });
}

function telaPix(box, fechar, p, valor) {
  const l = D.lista;
  const cod = pixCopiaECola({ chave: l.pix_chave, nome: l.pix_nome, cidade: l.pix_cidade, valor, mensagem: p.nome });
  box.querySelector('#corpo').innerHTML = `<h3>Pix de ${brl(valor)}</h3>
   <p class="pr">${esc(p.nome)} · para ${esc(l.pix_nome)}</p>
   <div class="pixbox">${qrSvg(cod, 230)}<div class="cod">${esc(cod)}</div>
    <button class="btn" style="width:100%;margin-top:12px" data-copiar>${IC.copiar} copiar código Pix</button></div>
   <ol class="passos"><li>Abra o app do seu banco e escolha <b>Pix copia e cola</b> (ou leia o QR code).</li><li>Cole o código e confira o valor e o nome de quem recebe.</li><li>Depois de pagar, volte aqui e toque em “já fiz o Pix”.</li></ol>
   <div class="bts"><button class="btn sec" data-pago>já fiz o Pix</button></div>`;
  box.querySelector('[data-copiar]').onclick = async () => toast(await copiar(cod) ? 'código copiado! agora cole no app do banco' : 'não consegui copiar. segure o código pra copiar.');
  box.querySelector('[data-pago]').onclick = () => formNome(box, fechar, p, 'pix', valor);
  box.scrollTop = 0;
}

function formNome(box, fechar, p, metodo, valor) {
  box.querySelector('#corpo').innerHTML = `<h3>${metodo === 'pix' ? 'Quase lá!' : 'Que presente lindo!'}</h3>
   <p class="desc">${metodo === 'pix' ? 'Deixe seu nome pros noivos saberem de quem é o Pix. Ele aparece como “a confirmar” até eles conferirem.' : 'Deixe seu nome pra marcarmos esse presente como escolhido.'}</p>
   <form id="fnome" style="display:grid;gap:12px;margin-top:16px">
    <label class="f">seu nome<input name="nome" required autocomplete="name" placeholder="nome e sobrenome" value="${esc(quemSou().nome)}"></label>
    <label class="f">seu telefone (com DDD)<input name="telefone" required autocomplete="tel" inputmode="tel" placeholder="(21) 99999-9999" value="${esc(quemSou().telefone)}"></label>
    <p class="nota">Com esse nome e telefone você vê depois, em “eu escolhi”, os presentes que escolheu e o link pra comprar.</p>
    <label class="f">recado pros noivos (opcional)<textarea name="mensagem"></textarea></label>
    <p class="erro" id="ferr" hidden></p>
    <button class="btn" type="submit">${metodo === 'pix' ? 'avisar que mandei o Pix' : 'confirmar presente'}</button>
   </form>`;
  const f = box.querySelector('#fnome'); f.nome.focus();
  f.telefone.oninput = () => { f.telefone.value = mascara(f.telefone.value); };
  f.onsubmit = async e => {
    e.preventDefault();
    const er = box.querySelector('#ferr');
    const nome = f.nome.value.trim().replace(/\s+/g, ' '), telefone = mascara(f.telefone.value);
    if (soNum(telefone).length < 10) { er.textContent = 'escreva o telefone com DDD, tá?'; er.hidden = false; return; }
    const btn = f.querySelector('[type=submit]'); btn.disabled = true;
    const { error } = await sb.rpc('reservar', { p_presente: p.id, p_nome: nome, p_mensagem: f.mensagem.value.trim(), p_contato: telefone, p_valor: valor, p_metodo: metodo });
    if (!error) guardarQuem({ nome, telefone });
    btn.disabled = false;
    if (error) { const er = box.querySelector('#ferr'); er.textContent = msgErro(error); er.hidden = false; return; }
    box.querySelector('#corpo').innerHTML = `<div class="obg"><div class="ok-ic">✓</div><h3>Obrigada!</h3><p>${metodo === 'pix' ? 'Os noivos vão confirmar assim que o Pix cair.' : 'Seu presente ficou marcado na lista.'}</p><p class="nota" style="margin-top:10px">Pra ver de novo o que você escolheu e o link da loja, toque em <b>eu escolhi</b>, lá na lista.</p>${D.lista.mensagem ? `<p class="msg">${esc(D.lista.mensagem)}</p>` : ''}<div class="bts"><button class="btn" data-fechar>voltar pra lista</button></div></div>`;
    box.querySelector('.top img')?.remove();
    try { D = await carregar(); desenharPresentes(); } catch (x) {}
  };
}

/* ---------- presença ---------- */
// a pessoa "entra" com nome e telefone; assim ela não confirma duas vezes e, quando volta, vê o que respondeu
const CHAVE_RSVP = 'rsvp:' + slug;
const soNum = t => { let d = String(t || '').replace(/\D/g, ''); if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2); return d; };
const mascara = t => { const d = soNum(t).slice(0, 11); if (d.length <= 2) return d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
const semFuncao = e => e && (e.code === 'PGRST202' || /could not find the function|does not exist/i.test(e.message || ''));
let EU = null;
try { EU = JSON.parse(localStorage.getItem(CHAVE_RSVP)); } catch (e) {}
const lembrar = v => { EU = v; try { v ? localStorage.setItem(CHAVE_RSVP, JSON.stringify(v)) : localStorage.removeItem(CHAVE_RSVP); } catch (e) {} };

async function ligarRsvp() {
  if (EU && EU.nome && EU.telefone) {
    document.getElementById('rbox').innerHTML = '<form class="rform"><p class="nota tudo">carregando…</p></form>';
    const { data, error } = await sb.rpc('minha_presenca', { p_slug: slug, p_nome: EU.nome, p_telefone: EU.telefone });
    if (!error && data) return rsvpFeito(data);
    if (error && !semFuncao(error)) { lembrar(null); return rsvpEntrar(); }
    return rsvpForm(null);
  }
  rsvpEntrar();
}

function rsvpEntrar(aviso) {
  const box = document.getElementById('rbox');
  box.innerHTML = `<form class="rform" id="fentrar" autocomplete="on">
    <p class="tudo intro">Pra começar, diga quem é você. Se voltar aqui depois, use o mesmo nome e telefone pra ver sua resposta.</p>
    <label class="f tudo">seu nome<input name="nome" required autocomplete="name" placeholder="nome e sobrenome" value="${esc(EU?.nome || '')}"></label>
    <label class="f tudo">seu telefone (com DDD)<input name="telefone" required autocomplete="tel" inputmode="tel" placeholder="(21) 99999-9999" value="${esc(EU?.telefone || '')}"></label>
    <p class="erro tudo" id="rerr" ${aviso ? '' : 'hidden'}>${esc(aviso || '')}</p>
    <button class="btn tudo" type="submit">continuar</button>
  </form>`;
  const f = box.querySelector('form');
  f.telefone.oninput = () => { f.telefone.value = mascara(f.telefone.value); };
  f.onsubmit = async e => {
    e.preventDefault();
    const er = f.querySelector('#rerr'), btn = f.querySelector('[type=submit]');
    const nome = f.nome.value.trim().replace(/\s+/g, ' '), telefone = mascara(f.telefone.value);
    if (soNum(telefone).length < 10) { er.textContent = 'escreva o telefone com DDD, tá?'; er.hidden = false; return; }
    btn.disabled = true; er.hidden = true;
    const { data, error } = await sb.rpc('minha_presenca', { p_slug: slug, p_nome: nome, p_telefone: telefone });
    btn.disabled = false;
    if (error && !semFuncao(error)) { er.textContent = msgErro(error); er.hidden = false; return; }
    lembrar({ nome, telefone });
    if (data) rsvpFeito(data); else rsvpForm(null);
  };
}

function rsvpForm(antes) {
  const box = document.getElementById('rbox');
  let vai = antes ? !!antes.vai : true;
  const acomp = antes && antes.acompanhantes ? [...antes.acompanhantes] : [];
  box.innerHTML = `<form class="rform" id="frsvp">
    <div class="tudo oi"><span>Olá, <b>${esc((EU.nome || '').split(' ')[0])}</b>!</span><button type="button" class="link" data-trocar>não é você?</button></div>
    <div class="tudo sn" role="group" aria-label="você vai?"><button type="button" data-vai="1">vou sim!</button><button type="button" data-vai="0">não vou poder</button></div>
    <label class="f tudo" data-pess>quantas pessoas vão, contando com você<input type="number" name="pessoas" min="1" max="30" value="${antes && antes.vai ? Math.max(1, antes.pessoas) : 1}" inputmode="numeric"></label>
    <div class="tudo acomp" data-acomp></div>
    <label class="f tudo">recado pros noivos (opcional)<textarea name="mensagem">${esc(antes?.mensagem || '')}</textarea></label>
    <p class="erro tudo" id="rerr" hidden></p>
    <button class="btn tudo" type="submit">${antes ? 'salvar minha resposta' : 'enviar resposta'}</button>
    ${antes ? '<button type="button" class="link tudo" data-voltar>cancelar</button>' : ''}
  </form>`;
  const f = box.querySelector('form'), area = f.querySelector('[data-acomp]');
  const guardarNomes = () => area.querySelectorAll('input').forEach((x, i) => acomp[i] = x.value);
  const campos = () => {
    guardarNomes();
    const n = vai ? Math.max(1, Math.min(30, parseInt(f.pessoas.value) || 1)) : 1;
    area.innerHTML = n > 1 ? `<p class="rot">quem vai com você? <small>(obrigatório)</small></p>` +
      Array.from({ length: n - 1 }, (_, i) => `<label class="f">${n > 2 ? `acompanhante ${i + 1}` : 'nome do acompanhante'}<input name="acomp" required placeholder="nome e sobrenome" value="${esc(acomp[i] || '')}"></label>`).join('') : '';
    area.hidden = n <= 1;
  };
  const marcar = () => {
    f.querySelectorAll('[data-vai]').forEach(x => x.classList.toggle('on', (x.dataset.vai === '1') === vai));
    f.querySelector('[data-pess]').hidden = !vai; f.pessoas.required = vai; campos();
  };
  f.querySelectorAll('[data-vai]').forEach(b => b.onclick = () => { vai = b.dataset.vai === '1'; marcar(); });
  f.pessoas.oninput = campos;
  f.querySelector('[data-trocar]').onclick = () => { lembrar(null); rsvpEntrar(); };
  const v = f.querySelector('[data-voltar]'); if (v) v.onclick = () => rsvpFeito(antes);
  marcar();
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('[type=submit]'), er = f.querySelector('#rerr');
    const pessoas = vai ? Math.max(1, Math.min(30, parseInt(f.pessoas.value) || 1)) : 0;
    const nomes = vai ? [...area.querySelectorAll('input')].map(x => x.value.trim().replace(/\s+/g, ' ')) : [];
    if (nomes.some(x => !x)) { er.textContent = 'escreva o nome de cada pessoa que vai com você'; er.hidden = false; return; }
    btn.disabled = true; er.hidden = true;
    const mensagem = f.mensagem.value.trim();
    let { error } = await sb.rpc('confirmar_presenca2', { p_slug: slug, p_nome: EU.nome, p_telefone: EU.telefone, p_vai: vai, p_pessoas: pessoas, p_acompanhantes: nomes, p_mensagem: mensagem });
    if (semFuncao(error)) ({ error } = await sb.rpc('confirmar_presenca', { p_slug: slug, p_nome: EU.nome, p_vai: vai, p_pessoas: pessoas, p_mensagem: [nomes.length ? 'vai com: ' + nomes.join(', ') : '', mensagem].filter(Boolean).join(' · '), p_contato: EU.telefone }));
    btn.disabled = false;
    if (error) { er.textContent = msgErro(error); er.hidden = false; return; }
    rsvpFeito({ nome: EU.nome, vai, pessoas, acompanhantes: nomes, mensagem }, true);
  };
}

function rsvpFeito(r, agora) {
  const box = document.getElementById('rbox');
  const acomp = (r.acompanhantes || []).filter(Boolean);
  box.innerHTML = `<form class="rform feito">
    <div class="ok tudo">
      <span class="selo-ok">${r.vai ? '✓ presença confirmada' : 'resposta enviada'}</span>
      <h3>${agora ? (r.vai ? 'Oba, te esperamos!' : 'Obrigada por avisar.') : (r.vai ? 'Você já confirmou!' : 'Você já respondeu.')}</h3>
      <p>${r.vai ? (r.pessoas > 1 ? `${r.pessoas} pessoas: você${acomp.length ? ', ' + acomp.map(esc).join(', ') : ''}.` : 'Só você. Te esperamos!') : 'Você avisou que não vai poder ir. Vamos sentir sua falta.'}</p>
      ${r.mensagem ? `<p class="rec">“${esc(r.mensagem)}”</p>` : ''}
    </div>
    <button type="button" class="btn claro tudo" data-mudar>mudar minha resposta</button>
    <button type="button" class="link tudo" data-sair>não é você? sair</button>
  </form>`;
  box.querySelector('[data-mudar]').onclick = () => rsvpForm(r);
  box.querySelector('[data-sair]').onclick = () => { lembrar(null); rsvpEntrar(); };
}

app.addEventListener('click', e => {
  const ab = e.target.closest('[data-abrir]'); if (ab && !ab.disabled) return abrir(ab.dataset.abrir);
  const fl = e.target.closest('[data-f]'); if (fl) { filtro = fl.dataset.f; desenharPresentes(); }
});

iniciar();

/* ---------- "eu escolhi": a pessoa vê os presentes que ela escolheu ---------- */
const CHAVE_QUEM = 'presenteou:' + slug;
function quemSou() {
  try { const q = JSON.parse(localStorage.getItem(CHAVE_QUEM)); if (q && q.nome) return q; } catch (e) {}
  return { nome: EU?.nome || '', telefone: EU?.telefone || '' };
}
const guardarQuem = v => { try { localStorage.setItem(CHAVE_QUEM, JSON.stringify(v)); } catch (e) {} };

function meusPresentes() {
  const q = quemSou();
  modal(`<div class="top"><button class="x" data-fechar aria-label="fechar">×</button></div><div class="cp" id="corpo">
    <h3>O que eu escolhi</h3>
    <p class="desc">Use o mesmo nome e telefone que você colocou quando escolheu o presente.</p>
    <form id="fmeus" style="display:grid;gap:12px;margin-top:16px">
     <label class="f">seu nome<input name="nome" required autocomplete="name" placeholder="nome e sobrenome" value="${esc(q.nome)}"></label>
     <label class="f">seu telefone (com DDD)<input name="telefone" required autocomplete="tel" inputmode="tel" placeholder="(21) 99999-9999" value="${esc(q.telefone)}"></label>
     <p class="erro" id="merr" hidden></p>
     <button class="btn" type="submit">ver meus presentes</button>
    </form></div>`, {
    onOpen: box => {
      const f = box.querySelector('#fmeus');
      f.telefone.oninput = () => { f.telefone.value = mascara(f.telefone.value); };
      (q.nome ? f.telefone : f.nome).focus();
      f.onsubmit = async e => {
        e.preventDefault();
        const er = box.querySelector('#merr'), btn = f.querySelector('[type=submit]');
        const nome = f.nome.value.trim().replace(/\s+/g, ' '), telefone = mascara(f.telefone.value);
        if (soNum(telefone).length < 10) { er.textContent = 'escreva o telefone com DDD, tá?'; er.hidden = false; return; }
        btn.disabled = true; er.hidden = true;
        const { data, error } = await sb.rpc('meus_presentes', { p_slug: slug, p_nome: nome, p_telefone: telefone });
        btn.disabled = false;
        if (error) { er.textContent = semFuncao(error) ? 'essa parte ainda está sendo ligada pelos noivos. tente mais tarde.' : msgErro(error); er.hidden = false; return; }
        guardarQuem({ nome, telefone });
        mostrarMeus(box, data || [], nome, telefone);
      };
    }
  });
}

function mostrarMeus(box, itens, nome, telefone) {
  const sit = r => r.metodo === 'pix' ? (r.status === 'confirmado' ? `Pix de ${brl(r.valor)} · recebido ✓` : `Pix de ${brl(r.valor)} · os noivos vão confirmar`) : r.comprado ? 'você já comprou esse presente ✓' : 'você vai comprar esse presente';
  box.querySelector('#corpo').innerHTML = `<h3>O que eu escolhi</h3>
   ${itens.length ? `<div style="display:grid;gap:12px;margin-top:16px">${itens.map(r => `
    <div style="display:flex;gap:12px;align-items:center;padding:12px;border-radius:var(--r-sm);background:rgba(var(--rgb),.05)">
     ${safeUrl(r.foto_url) ? `<img src="${esc(r.foto_url)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px;flex:none">` : `<span style="width:64px;height:64px;display:grid;place-items:center;flex:none">${IC.presente}</span>`}
     <div style="flex:1;min-width:0"><b style="display:block">${esc(r.nome)}</b><span class="nota">${esc(sit(r))}</span>
      ${r.metodo !== 'pix' ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${r.comprado
        ? `<button class="btn sec" style="padding:8px 14px;font-size:13.5px" data-comprei="${r.id}" data-v="0">desfazer</button>`
        : `${safeUrl(r.link) ? `<a class="btn sec" style="padding:8px 14px;font-size:13.5px" href="${esc(r.link)}" target="_blank" rel="noopener">${IC.loja} ver na loja</a>` : ''}<button class="btn" style="padding:8px 14px;font-size:13.5px" data-comprei="${r.id}" data-v="1">✓ já comprei</button>`}</div>` : ''}</div>
    </div>`).join('')}</div>`
    : '<p class="desc" style="margin-top:12px">Não achei nenhum presente com esse nome e telefone. Confira se são os mesmos que você usou quando escolheu.</p>'}
   <div class="bts"><button class="btn sec" data-fechar>voltar pra lista</button></div>`;
  box.querySelectorAll('[data-comprei]').forEach(b => b.onclick = async () => {
    const r = itens.find(x => x.id === b.dataset.comprei), sim = b.dataset.v === '1';
    b.disabled = true;
    const { error } = await sb.rpc('marcar_comprado', { p_slug: slug, p_nome: nome, p_telefone: telefone, p_reserva: r.id, p_comprado: sim });
    if (error) { b.disabled = false; toast(semFuncao(error) ? 'essa parte ainda está sendo ligada pelos noivos. tente mais tarde.' : msgErro(error)); return; }
    r.comprado = sim; toast(sim ? 'anotado! obrigada ♡' : 'pronto, desfeito'); mostrarMeus(box, itens, nome, telefone);
  });
}
