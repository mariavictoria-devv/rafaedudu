// Gera o "Pix copia e cola" (BR Code estático do Banco Central) com o valor já preenchido.
// O dinheiro vai direto para a chave dos noivos: nenhum site no meio, nenhuma taxa.

const campo = (id, valor) => id + String(valor.length).padStart(2, '0') + valor;

function limpar(texto, max) {
  return String(texto || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .\-]/g, '')
    .trim().slice(0, max) || 'NA';
}

function crc16(payload) {
  let crc = 0xFFFF;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// Arruma a chave no formato que o Pix espera, de acordo com o tipo escolhido no painel.
export function normalizarChave(chave, tipo) {
  const c = String(chave || '').trim(), dig = c.replace(/\D/g, '');
  if (tipo === 'cpf' || tipo === 'cnpj') return dig;
  if (tipo === 'celular') return dig.startsWith('55') && dig.length >= 12 ? '+' + dig : '+55' + dig;
  if (tipo === 'email' || tipo === 'aleatoria') return c.toLowerCase();
  return c;
}

export function validarChave(chave, tipo) {
  const dig = String(chave || '').replace(/\D/g, '');
  if (tipo === 'cpf') return dig.length === 11;
  if (tipo === 'cnpj') return dig.length === 14;
  if (tipo === 'celular') return dig.length === 10 || dig.length === 11 || (dig.startsWith('55') && dig.length >= 12 && dig.length <= 13);
  if (tipo === 'email') return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(chave).trim());
  if (tipo === 'aleatoria') return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(chave).trim());
  return !!String(chave || '').trim();
}

export function pixCopiaECola({ chave, nome, cidade, valor, mensagem = '', txid = '***' }) {
  const k = String(chave || '').trim();
  let conta = campo('00', 'br.gov.bcb.pix') + campo('01', k);
  const info = limpar(mensagem, 40);
  if (mensagem && info !== 'NA' && conta.length + info.length + 4 <= 99) conta += campo('02', info);
  let p = campo('00', '01')
    + campo('26', conta)
    + campo('52', '0000')
    + campo('53', '986')
    + (valor ? campo('54', Number(valor).toFixed(2)) : '')
    + campo('58', 'BR')
    + campo('59', limpar(nome, 25))
    + campo('60', limpar(cidade || 'BRASIL', 15))
    + campo('62', campo('05', txid === '***' ? '***' : (String(txid).replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***')));
  p += '6304';
  return p + crc16(p);
}

// desenha o QR code (usa a biblioteca qrcode-generator carregada na página)
export function qrSvg(texto, tamanho = 220) {
  if (!window.qrcode) return '';
  const q = window.qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(), cel = tamanho / (n + 8);
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${((c + 4) * cel).toFixed(2)} ${((r + 4) * cel).toFixed(2)}h${cel.toFixed(2)}v${cel.toFixed(2)}h-${cel.toFixed(2)}z`;
  return `<svg viewBox="0 0 ${tamanho} ${tamanho}" width="${tamanho}" height="${tamanho}" role="img" aria-label="QR code do Pix"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#14203a"/></svg>`;
}
