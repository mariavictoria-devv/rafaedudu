// Exportar para PDF: monta uma página de impressão com as cores e fontes que estão no site
// (as da aparência escolhida) e abre a janela de imprimir, onde dá pra escolher "Salvar como PDF".

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// cada célula pode ser um texto ou { t: 'texto', c: 'ok' | 'wait' | 'no' | 'nil' } pra virar etiqueta
const celula = x => {
  if (x && typeof x === 'object') return `<span class="bd ${esc(x.c || 'nil')}">${esc(x.t)}</span>`;
  const t = String(x ?? '').trim();
  return t ? esc(t).replace(/\n/g, '<br>') : '<span class="nada">—</span>';
};

export function exportarPDF({ titulo, casal = '', sub = '', resumo = [], secoes = [], arquivo = '' }) {
  const cs = getComputedStyle(document.documentElement), v = (n, d) => cs.getPropertyValue(n).trim() || d;
  const c = {
    ink: v('--ink', '#3a2720'), choc: v('--choc', '#3a2720'), cream: v('--cream', '#f4ece1'), text: v('--text', '#262421'),
    muted: v('--muted', '#8a847c'), line: v('--line', '#e7e3dd'), panel: v('--panel', '#f8f7f4'), field: v('--field', '#e8e6e1'), acc: v('--acc', '#c9a24a'),
  };
  const ft = v('--ft', '"EBG",Georgia,serif'), fx = v('--fx', '"Inter",system-ui,sans-serif');
  const cursivo = document.documentElement.classList.contains('titulo-cursivo');

  // leva junto as fontes do site (as que vêm dentro da página e as do Google)
  let faces = '';
  for (const sh of document.styleSheets) {
    let regras; try { regras = sh.cssRules; } catch (e) { continue; }
    for (const r of regras) if (r.constructor && r.constructor.name === 'CSSFontFaceRule') faces += r.cssText + '\n';
  }
  const links = [...document.querySelectorAll('link[href*="fonts.googleapis"]')].map(l => `<link rel="stylesheet" href="${esc(l.href)}">`).join('');

  const tabela = s => {
    if (!s.linhas || !s.linhas.length) return `<p class="vazio">${esc(s.vazio || 'nada por aqui ainda.')}</p>`;
    return `<table><thead><tr>${s.colunas.map((h, i) => `<th style="${s.larguras && s.larguras[i] ? 'width:' + s.larguras[i] : ''}">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${s.linhas.map(l => `<tr>${l.map(x => `<td>${celula(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  };
  const corpo = secoes.map(s => `<section>${s.titulo ? `<h2>${esc(s.titulo)}</h2>` : ''}${s.nota ? `<p class="nota">${esc(s.nota)}</p>` : ''}${tabela(s)}</section>`).join('');

  const hoje = new Date().toLocaleDateString('pt-BR');
  const html = `<!DOCTYPE html><html lang="pt-br"><head><meta charset="utf-8"><title>${esc(arquivo || titulo)}</title>${links}<style>
${faces}
@page{size:A4;margin:12mm 11mm 14mm}
*{box-sizing:border-box;margin:0;padding:0}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fff}
body{font-family:${fx};color:${c.text};font-size:9.5pt;line-height:1.4}
.capa{background:${c.choc};color:${c.cream};border-radius:16px;padding:22px 26px 20px;margin-bottom:6px}
.capa .casal{font-size:8pt;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
.capa h1{font-family:${ft};font-weight:400;font-size:30pt;letter-spacing:.16em;text-transform:uppercase;line-height:1.1;margin:6px 0 4px}
.capa .sub{font-size:8.5pt;opacity:.75}
.stats{display:flex;gap:7px;flex-wrap:wrap;margin-top:14px}
.stat{background:rgba(255,255,255,.1);border-radius:10px;padding:7px 12px}
.stat b{display:block;font-size:12.5pt;font-weight:600}
.stat span{font-size:6.8pt;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
h2{font-family:${ft};font-weight:400;font-size:14pt;letter-spacing:.14em;text-transform:uppercase;color:${c.ink};margin:20px 2px 8px;break-after:avoid}
.nota{color:${c.muted};font-size:8pt;margin:-4px 2px 8px}
table{width:100%;border-collapse:separate;border-spacing:0;background:${c.panel};border-radius:12px;overflow:hidden}
thead{display:table-header-group}
th{font-size:6.8pt;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${c.muted};text-align:left;padding:9px 8px 7px;border-bottom:1px solid ${c.line}}
td{padding:7px 8px;border-bottom:1px solid ${c.line};vertical-align:top}
th:first-child,td:first-child{padding-left:12px}
tbody tr:last-child td{border-bottom:none}
tr{break-inside:avoid}
td:first-child{font-weight:600;color:${c.ink}}
.bd{display:inline-block;padding:2px 8px;border-radius:99px;font-size:8pt;font-weight:500;background:${c.field};color:#5d5750;white-space:nowrap}
.bd.ok{background:#e2ede2;color:#2f6b3a}.bd.wait{background:#f3ead6;color:#86621f}.bd.no{background:#f5e2dd;color:#a03c2c}
.nada{color:${c.muted}}
.vazio{color:${c.muted};background:${c.panel};border-radius:12px;padding:14px}
.rodape{margin-top:16px;font-size:7pt;color:${c.muted};display:flex;justify-content:space-between}
.rodape i{display:inline-block;width:6px;height:6px;border-radius:50%;background:${c.acc};margin-right:6px}
.cursivo h1,.cursivo h2{text-transform:none;letter-spacing:.02em}
</style></head><body class="${cursivo ? 'cursivo' : ''}">
<div class="capa">${casal ? `<div class="casal">${esc(casal)}</div>` : ''}<h1>${esc(titulo)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}
 ${resumo.length ? `<div class="stats">${resumo.map(([n, l]) => `<div class="stat"><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}</div>
${corpo}
<div class="rodape"><span><i></i>${esc(casal || 'nosso casamento')}</span><span>gerado em ${hoje}</span></div>
</body></html>`;

  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(fr);
  const d = fr.contentDocument;
  d.open(); d.write(html); d.close();
  const imprimir = async () => {
    try { await Promise.race([d.fonts.ready, new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
    setTimeout(() => {
      fr.contentWindow.focus();
      fr.contentWindow.print();
      setTimeout(() => fr.remove(), 60000);
    }, 150);
  };
  if (d.readyState === 'complete') imprimir(); else fr.onload = imprimir;
}
