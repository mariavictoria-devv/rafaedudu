// Função "link-preview": recebe o link de um produto (Shopee, Amazon, Magalu, Mercado Livre…)
// e devolve nome, foto, preço e descrição, lendo as informações que a loja publica na página.
// Várias lojas bloqueiam esse tipo de leitura. Por isso ela tenta de alguns jeitos diferentes
// e, se nada der certo, pelo menos tira o nome do produto do próprio link.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Dados = { titulo: string; imagem: string; preco: number | null; descricao: string };

const decode = (s: string) => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).trim();

function meta(html: string, ...nomes: string[]): string {
  for (const n of nomes) {
    const a = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html);
    if (a?.[1]) return decode(a[1]);
    const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, 'i').exec(html);
    if (b?.[1]) return decode(b[1]);
  }
  return '';
}

function normPreco(p: unknown): number | null {
  if (p == null || p === '') return null;
  if (typeof p === 'number') return p > 0 ? Math.round(p * 100) / 100 : null;
  let s = String(p).replace(/[^\d.,]/g, '');
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) || n <= 0 ? null : Math.round(n * 100) / 100;
}

// dados estruturados de produto (schema.org) que muitas lojas colocam na página
function jsonLd(html: string): Partial<Dados> {
  const blocos = html.match(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) || [];
  const achar = (o: any): any => {
    if (!o || typeof o !== 'object') return null;
    if (Array.isArray(o)) { for (const x of o) { const r = achar(x); if (r) return r; } return null; }
    const t = o['@type']; if (t === 'Product' || (Array.isArray(t) && t.includes('Product'))) return o;
    if (o['@graph']) return achar(o['@graph']);
    return null;
  };
  for (const b of blocos) {
    const txt = b.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '');
    let p: any; try { p = achar(JSON.parse(txt)); } catch { continue; }
    if (!p) continue;
    const of = Array.isArray(p.offers) ? p.offers[0] : p.offers;
    let img = p.image; if (Array.isArray(img)) img = img[0]; if (img && typeof img === 'object') img = img.url;
    return {
      titulo: typeof p.name === 'string' ? decode(p.name) : '',
      imagem: typeof img === 'string' ? img : '',
      preco: normPreco(of?.price ?? of?.lowPrice),
      descricao: typeof p.description === 'string' ? decode(p.description).slice(0, 400) : '',
    };
  }
  const m = /"price"\s*:\s*"?([\d.,]+)"?/i.exec(blocos.join(''));
  return m ? { preco: normPreco(m[1]) } : {};
}

// títulos que não são do produto (nome da loja, página de bloqueio, erro…)
const GENERICO = /^(mercado ?libre|mercado ?livre|amazon(\.com)?(\.br)?|shopee( brasil)?|magazine ?luiza|magalu|americanas|casas bahia|carrefour|submarino|shein|aliexpress|kabum!?|leroy merlin|tok ?& ?stok|westwing|camicado|extra|ponto|fast ?shop|netshoes|centauro|mobly|madeiramadeira|zara|renner|riachuelo|c ?& ?a|error|erro|entrar|login|sign in|404|403)$|n[ãa]o (foi|[ée]) poss[íi]vel|verification|verifica[çc][ãa]o|acessar a p[áa]gina|blocked|bloquead|unavailable|indispon[íi]vel|p[áa]gina n[ãa]o encontrada|page not found|access denied|acesso negado|robot check|are you a (robot|human)|captcha|attention required|just a moment|security check|fa[çc]a (o )?login/i;
const LOJA_NO_COMECO = /^(shopee( brasil)?|mercado ?li[vb]re|amazon(\.com)?(\.br)?|magazine ?luiza|magalu|americanas|casas bahia|aliexpress|shein)\s*[|\-–:]/i;
const generico = (t: string) => !t || t.trim().length < 4 || GENERICO.test(t.trim()) || LOJA_NO_COMECO.test(t.trim());

function lerPagina(html: string): Dados {
  const ld = jsonLd(html);
  let titulo = meta(html, 'og:title', 'twitter:title');
  if (generico(titulo) && ld.titulo) titulo = ld.titulo;
  if (generico(titulo)) titulo = decode((/<title[^>]*>([^<]*)<\/title>/i.exec(html) || [])[1] || '');
  if (generico(titulo)) { const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html); if (h1) titulo = decode(h1[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')); }
  titulo = titulo.replace(/\s*[|\-–:]\s*(Shopee Brasil|Shopee|Amazon\.com\.br|Amazon|Magazine Luiza|Magalu|Mercado Livre|Mercado Libre|Americanas|Casas Bahia)\b.*$/i, '').trim();
  if (generico(titulo)) titulo = '';
  let imagem = meta(html, 'og:image', 'og:image:secure_url', 'twitter:image', 'image') || ld.imagem || '';
  if (imagem.startsWith('//')) imagem = 'https:' + imagem;
  if (imagem && !/^https:\/\//i.test(imagem)) imagem = '';
  const preco = normPreco(meta(html, 'product:price:amount', 'og:price:amount', 'price')) ?? ld.preco ?? null;
  let descricao = meta(html, 'og:description', 'description', 'twitter:description') || ld.descricao || '';
  if (!titulo) descricao = '';
  return { titulo, imagem: titulo ? imagem : '', preco: titulo ? preco : null, descricao };
}

// o nome do produto costuma estar escrito no próprio link
function nomeDoLink(u: URL): string {
  const partes = u.pathname.split('/').map(p => { try { return decodeURIComponent(p); } catch { return p; } });
  let melhor = '';
  for (let p of partes) {
    p = p.replace(/\.(html?|aspx?|php)$/i, '')
      .replace(/^MLB-?\d+-?/i, '').replace(/-_JM$|_JM$/i, '')
      .replace(/-i\.\d+\.\d+$/i, '')            // shopee
      .replace(/[-_]?(MLB|MLU|MLA)\d+$/i, '');
    if (!/[a-zà-ú]{3,}.*[-_ ].*[a-zà-ú]{3,}/i.test(p)) continue;
    const t = p.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (t.replace(/[^a-zà-ú]/gi, '').length > melhor.replace(/[^a-zà-ú]/gi, '').length) melhor = t;
  }
  if (!melhor) return '';
  melhor = melhor.toLowerCase().slice(0, 140);
  return melhor.charAt(0).toUpperCase() + melhor.slice(1);
}

const AGENTES = [
  'Mozilla/5.0 (compatible; facebookexternalhit/1.1; +http://www.facebook.com/externalhit_uatext.php)',
  'WhatsApp/2.24.6.77 A',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
];

async function buscar(url: string, agente: string): Promise<{ html: string; final: string }> {
  const r = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': agente, 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9' },
    signal: AbortSignal.timeout(8000),
  });
  return { html: (await r.text()).slice(0, 1_500_000), final: r.url || url };
}

// Mercado Livre tem uma consulta pública com os dados do anúncio
async function mercadoLivre(u: URL): Promise<Dados | null> {
  if (!/mercadoli[vb]re\./i.test(u.hostname)) return null;
  const s = u.pathname + u.search;
  const prod = /\/p\/(MLB\d+)/i.exec(s);
  const item = /(MLB)-?(\d{6,})/i.exec(s) || /item_id[=:](MLB\d+)/i.exec(s);
  const tentar = async (end: string) => {
    try { const r = await fetch('https://api.mercadolibre.com' + end, { signal: AbortSignal.timeout(6000) }); return r.ok ? await r.json() : null; } catch { return null; }
  };
  if (prod) {
    const d = await tentar('/products/' + prod[1]);
    if (d && d.name && !generico(d.name)) return { titulo: d.name, imagem: d.pictures?.[0]?.url || '', preco: normPreco(d.buy_box_winner?.price), descricao: '' };
  }
  if (item) {
    const id = item[2] ? 'MLB' + item[2] : item[1];
    const d = await tentar('/items/' + id);
    if (d && d.title && !generico(d.title)) return { titulo: d.title, imagem: d.pictures?.[0]?.secure_url || d.thumbnail || '', preco: normPreco(d.price), descricao: '' };
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let url = '';
  try { ({ url } = await req.json()); } catch { /* */ }
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return json({ error: 'link inválido' }, 400);
  let u: URL; try { u = new URL(url); } catch { return json({ error: 'link inválido' }, 400); }
  const host = u.hostname;
  if (/^(localhost|[\d.]+|\[.*\])$/i.test(host) || host.endsWith('.internal') || host.endsWith('.local')) return json({ error: 'link inválido' }, 400);

  let melhor: Dados = { titulo: '', imagem: '', preco: null, descricao: '' };
  let final = u;
  const juntar = (d: Dados) => {
    if (!melhor.titulo && d.titulo) melhor = { ...d };
    else if (melhor.titulo) { melhor.imagem ||= d.imagem; melhor.preco ??= d.preco; melhor.descricao ||= d.descricao; }
  };
  for (const ag of AGENTES) {
    try {
      const r = await buscar(url, ag);
      try { final = new URL(r.final); } catch { /* */ }
      juntar(lerPagina(r.html));
    } catch { /* tenta o próximo */ }
    if (melhor.titulo && melhor.imagem && melhor.preco) break;
  }
  if (!melhor.titulo || !melhor.preco) { const ml = await mercadoLivre(final).catch(() => null) || await mercadoLivre(u).catch(() => null); if (ml) juntar(ml); }
  if (generico(melhor.titulo)) melhor = { titulo: '', imagem: '', preco: null, descricao: '' };
  if (!melhor.titulo) melhor.titulo = nomeDoLink(u) || nomeDoLink(final);
  return json(melhor);
});
