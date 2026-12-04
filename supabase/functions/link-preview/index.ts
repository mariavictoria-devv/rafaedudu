// Função "link-preview": recebe o link de um produto (Shopee, Amazon, Magalu…)
// e devolve nome, foto, preço e descrição, lendo as informações que a loja publica na página.
// Algumas lojas bloqueiam esse tipo de leitura; nesse caso o painel pede pra preencher na mão.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const decode = (s: string) => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();

function meta(html: string, ...nomes: string[]): string {
  for (const n of nomes) {
    const a = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html);
    if (a?.[1]) return decode(a[1]);
    const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, 'i').exec(html);
    if (b?.[1]) return decode(b[1]);
  }
  return '';
}

function precoJsonLd(html: string): string {
  const blocos = html.match(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const b of blocos) {
    const m = /"price"\s*:\s*"?([\d.,]+)"?/i.exec(b) || /"lowPrice"\s*:\s*"?([\d.,]+)"?/i.exec(b);
    if (m) return m[1];
  }
  return '';
}

function normPreco(p: string): number | null {
  if (!p) return null;
  let s = p.replace(/[^\d.,]/g, '');
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) || n <= 0 ? null : Math.round(n * 100) / 100;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { url } = await req.json();
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return json({ error: 'link inválido' }, 400);
    const host = new URL(url).hostname;
    if (/^(localhost|[\d.]+|\[.*\])$/i.test(host) || host.endsWith('.internal') || host.endsWith('.local')) return json({ error: 'link inválido' }, 400);
    const r = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; facebookexternalhit/1.1; +http://www.facebook.com/externalhit_uatext.php)',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
      signal: AbortSignal.timeout(12000),
    });
    const html = (await r.text()).slice(0, 1_500_000);
    let titulo = meta(html, 'og:title', 'twitter:title');
    if (!titulo) titulo = decode((/<title[^>]*>([^<]*)<\/title>/i.exec(html) || [])[1] || '');
    titulo = titulo.replace(/\s*[|\-–]\s*(Shopee Brasil|Shopee|Amazon\.com\.br|Magazine Luiza|Mercado Livre).*$/i, '').trim();
    let imagem = meta(html, 'og:image', 'og:image:secure_url', 'twitter:image', 'image');
    if (imagem.startsWith('//')) imagem = 'https:' + imagem;
    if (imagem && !/^https:\/\//i.test(imagem)) imagem = '';
    const preco = normPreco(meta(html, 'product:price:amount', 'og:price:amount', 'price') || precoJsonLd(html));
    const descricao = meta(html, 'og:description', 'description', 'twitter:description');
    return json({ titulo, imagem, preco, descricao });
  } catch (e) {
    return json({ error: 'não consegui ler esse link' }, 200);
  }
});
