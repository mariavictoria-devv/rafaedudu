// Funções usadas pelo painel e pela lista.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = v => { const n = parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
export const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const safeUrl = u => /^https:\/\//i.test(String(u || '')) ? String(u) : '';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function dataLonga(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
}
export function diasAte(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const alvo = new Date(y, m - 1, d), hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((alvo - hoje) / 864e5);
}
export function quando(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) + ' · ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800);
}

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = texto; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (x) {}
    ta.remove(); return ok;
  }
}

// janelinha (modal) simples
export function modal(html, { onOpen, largura } = {}) {
  const bg = document.createElement('div');
  bg.className = 'mdl';
  bg.innerHTML = `<div class="box" role="dialog" aria-modal="true" ${largura ? `style="width:min(${largura}px,100%)"` : ''}>${html}</div>`;
  document.body.appendChild(bg);
  document.body.classList.add('travado');
  const fechar = () => { bg.remove(); document.removeEventListener('keydown', k); if (!document.querySelector('.mdl')) document.body.classList.remove('travado'); };
  const k = e => { if (e.key === 'Escape') fechar(); };
  document.addEventListener('keydown', k);
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-fechar]')) fechar(); });
  onOpen && onOpen(bg.querySelector('.box'), fechar);
  return fechar;
}

export const msgErro = e => {
  const m = String(e?.message || e || '');
  if (/Failed to fetch|NetworkError/i.test(m)) return 'sem conexão com o servidor. tente de novo.';
  if (/Invalid login credentials/i.test(m)) return 'e-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/User already registered/i.test(m)) return 'esse e-mail já tem conta. é só entrar.';
  if (/Password should be/i.test(m)) return 'a senha precisa ter pelo menos 6 caracteres.';
  return m.replace(/^.*?ERROR:\s*/, '') || 'algo deu errado.';
};
