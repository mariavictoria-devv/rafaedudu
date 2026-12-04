import { sb } from './config.js';
import { esc, num, brl, safeUrl, dataLonga, diasAte, toast, copiar, modal, msgErro } from './comum.js';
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
  app.innerHTML = `<div class="pagina">
  <header class="barra-topo vidro">
   <span class="marca">${nomesCasal(l.casal || l.titulo)}</span>
   <nav><a href="#presentes">presentes</a><a href="#presenca">presença</a></nav>
  </header>

  <section class="hero ${foto ? '' : 'sem-foto'}">
   <div class="txt">
    <div class="selos"><span class="selo-p"><i>${IC.presente}</i>${esc(l.tipo)}</span>${d !== null && d > 0 ? `<span class="selo-p so">faltam ${d} ${d === 1 ? 'dia' : 'dias'}</span>` : ''}</div>
    <h1>${nomesCasal(l.casal || l.titulo)}</h1>
    ${quandoTxt ? `<p class="quando">${esc(quandoTxt)}</p>` : ''}
    <div class="bts"><a class="btn" href="#presentes">ver a lista de presentes</a><a class="btn claro" href="#presenca">confirmar presença</a></div>
   </div>
   ${foto ? `<div class="foto"><img src="${esc(l.capa_url)}" alt="${esc(l.casal)}"></div>` : ''}
  </section>

  <div class="linha2">
   ${l.descricao ? `<div class="bemvindo vidro"><p class="citacao">${esc(l.descricao)}</p><p class="ass">${esc(l.casal)}</p></div>` : ''}
   <div class="infos" ${l.descricao ? '' : 'style="grid-column:1/-1;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))"'}>
    <div class="info vidro"><i>${IC.data}</i><div><small>quando</small><b>${l.data_evento ? esc(dataLonga(l.data_evento)) : 'em breve'}</b></div></div>
    <div class="info vidro"><i>${IC.hora}</i><div><small>horário</small><b>${esc(l.hora) || 'em breve'}</b></div></div>
    <div class="info vidro"><i>${IC.local}</i><div><small>onde</small><b>${esc(l.local_nome) || 'em breve'}</b>${l.endereco ? `<span class="end">${esc(l.endereco)}</span>` : ''}</div>${mapa ? `<a href="${esc(mapa)}" target="_blank" rel="noopener">como chegar</a>` : ''}</div>
   </div>
  </div>

  <section class="painel vidro" id="presentes">
   <div class="titulo"><div class="t"><i>${IC.presente}</i><div><h2>Lista de presentes</h2><p>Escolha um presente e avise a gente por aqui, assim ninguém repete.${temPix() ? ' Se preferir, dá pra ajudar com qualquer valor via Pix.' : ''}</p></div></div></div>
   <div class="filtros" id="filtros"></div>
   <div id="grade"></div>
  </section>

  <section class="rsvp" id="presenca">
   <div class="txt"><span class="selo-p so" style="align-self:flex-start">confirmação de presença</span><h2>Você vem?</h2><p>Confirme sua presença pra gente se organizar com carinho.${l.data_evento ? ' Responda até uns dias antes, tá?' : ''}</p></div>
   <form id="frsvp" autocomplete="on">
    <label class="f tudo">seu nome<input name="nome" required autocomplete="name" placeholder="nome e sobrenome"></label>
    <div class="tudo sn" role="group" aria-label="você vai?"><button type="button" class="on" data-vai="1">vou sim!</button><button type="button" data-vai="0">não vou poder</button></div>
    <label class="f" data-pess>quantas pessoas (com você)<input type="number" name="pessoas" min="1" max="30" value="1" inputmode="numeric"></label>
    <label class="f">telefone (opcional)<input name="contato" autocomplete="tel" inputmode="tel"></label>
    <label class="f tudo">recado pros noivos (opcional)<textarea name="mensagem"></textarea></label>
    <p class="erro tudo" id="rerr" hidden></p>
    <button class="btn tudo" type="submit">enviar resposta</button>
   </form>
  </section>
  <footer>${l.mensagem ? `<p class="ass">${esc(l.mensagem)}</p>` : `<p class="ass">com carinho, ${esc(l.casal)}</p>`}</footer>
  </div>`;
  desenharPresentes();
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
  const nomes = { todos: 'todos', disponiveis: 'disponíveis', presentes: 'presentes', vaquinhas: 'vaquinhas' };
  const cats = [...new Set(P.map(p => p.categoria).filter(Boolean))];
  const filtros = Object.keys(F).filter(k => k !== 'vaquinhas' || P.some(F.vaquinhas)).map(k => `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${nomes[k]}</button>`).join('')
    + cats.map(c => `<button class="chip ${filtro === 'c:' + c ? 'on' : ''}" data-f="c:${esc(c)}">${esc(c)}</button>`).join('');
  document.getElementById('filtros').innerHTML = P.length ? filtros : '';
  const fn = filtro.startsWith('c:') ? (p => p.categoria === filtro.slice(2)) : (F[filtro] || F.todos);
  const lista = P.filter(fn);
  document.getElementById('grade').innerHTML = !P.length
    ? '<div class="vazio">Os noivos ainda estão montando a lista. Volte daqui a pouquinho.</div>'
    : lista.length ? `<div class="grade">${lista.map(cartao).join('')}</div>` : '<div class="vazio">Nada nesse filtro.</div>';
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
   <div class="cp"><h3>${esc(p.nome)}</h3>${info}<div class="acao"><button class="btn ${feito ? 'sec' : ''}" data-abrir="${p.id}" ${feito && p.tipo !== 'vaquinha' ? 'disabled' : ''}>${rot}</button></div></div>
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
    <label class="f">seu nome<input name="nome" required autocomplete="name" placeholder="nome e sobrenome"></label>
    <label class="f">recado pros noivos (opcional)<textarea name="mensagem"></textarea></label>
    <p class="erro" id="ferr" hidden></p>
    <button class="btn" type="submit">${metodo === 'pix' ? 'avisar que mandei o Pix' : 'confirmar presente'}</button>
   </form>`;
  const f = box.querySelector('#fnome'); f.nome.focus();
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('[type=submit]'); btn.disabled = true;
    const { error } = await sb.rpc('reservar', { p_presente: p.id, p_nome: f.nome.value.trim(), p_mensagem: f.mensagem.value.trim(), p_contato: '', p_valor: valor, p_metodo: metodo });
    btn.disabled = false;
    if (error) { const er = box.querySelector('#ferr'); er.textContent = msgErro(error); er.hidden = false; return; }
    box.querySelector('#corpo').innerHTML = `<div class="obg"><div class="ok-ic">✓</div><h3>Obrigada!</h3><p>${metodo === 'pix' ? 'Os noivos vão confirmar assim que o Pix cair.' : 'Seu presente ficou marcado na lista.'}</p>${D.lista.mensagem ? `<p class="msg">${esc(D.lista.mensagem)}</p>` : ''}<div class="bts"><button class="btn" data-fechar>voltar pra lista</button></div></div>`;
    box.querySelector('.top img')?.remove();
    try { D = await carregar(); desenharPresentes(); } catch (x) {}
  };
}

/* ---------- presença ---------- */
function ligarRsvp() {
  const f = document.getElementById('frsvp'); let vai = true;
  f.querySelectorAll('[data-vai]').forEach(b => b.onclick = () => {
    vai = b.dataset.vai === '1';
    f.querySelectorAll('[data-vai]').forEach(x => x.classList.toggle('on', x === b));
    f.querySelector('[data-pess]').hidden = !vai;
  });
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('[type=submit]'), er = document.getElementById('rerr'); btn.disabled = true; er.hidden = true;
    const { error } = await sb.rpc('confirmar_presenca', { p_slug: slug, p_nome: f.nome.value.trim(), p_vai: vai, p_pessoas: vai ? Math.max(1, parseInt(f.pessoas.value) || 1) : 0, p_mensagem: f.mensagem.value.trim(), p_contato: f.contato.value.trim() });
    btn.disabled = false;
    if (error) { er.textContent = msgErro(error); er.hidden = false; return; }
    f.innerHTML = `<div class="ok"><h3>${vai ? 'Oba, te esperamos!' : 'Obrigada por avisar.'}</h3><p>${vai ? 'Sua presença foi confirmada.' : 'Vamos sentir sua falta.'}</p></div>`;
  };
}

app.addEventListener('click', e => {
  const ab = e.target.closest('[data-abrir]'); if (ab && !ab.disabled) return abrir(ab.dataset.abrir);
  const fl = e.target.closest('[data-f]'); if (fl) { filtro = fl.dataset.f; desenharPresentes(); }
});

iniciar();
