// Utilitários gerais: DOM, datas, modal, toasts, formulários, imagens
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const nowISO = () => new Date().toISOString();
const p2 = n => String(n).padStart(2, '0');
export const localDate = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const localDateTime = d => `${localDate(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const todayStr = () => localDate(new Date());
export const nowLocal = () => localDateTime(new Date());
export function parseDate(s) { if (!s) return null; const [y, m, d] = s.slice(0, 10).split('-').map(Number); if (!y) return null; return new Date(y, m - 1, d, 12); }
export const fmtDate = s => { const d = parseDate(s); return d ? d.toLocaleDateString('pt-BR') : ''; };
export const fmtTime = s => (s && s.length >= 16 ? s.slice(11, 16) : '');
export const fmtDT = s => s ? `${fmtDate(s)} ${fmtTime(s)}`.trim() : '';
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const diffDays = (a, b) => Math.round((b - a) / 864e5);
export function ageParts(nasc, ref = new Date()) {
  const d = parseDate(nasc); if (!d) return null;
  let anos = ref.getFullYear() - d.getFullYear(), meses = ref.getMonth() - d.getMonth();
  if (ref.getDate() < d.getDate()) meses--;
  if (meses < 0) { anos--; meses += 12; }
  return { anos, meses };
}
export function ageText(nasc, ref) {
  const a = ageParts(nasc, ref); if (!a) return '';
  if (a.anos >= 2) return `${a.anos} anos`;
  if (a.anos === 1) return `1 ano${a.meses ? ` e ${a.meses} m` : ''}`;
  return `${a.meses} meses`;
}
export const debounce = (fn, ms = 400) => { let t, pend = false; const f = (...a) => { clearTimeout(t); pend = true; t = setTimeout(() => { pend = false; fn(...a); }, ms); }; f.flush = (...a) => { clearTimeout(t); if (pend) { pend = false; fn(...a); } }; f.cancel = () => { clearTimeout(t); pend = false; }; return f; };
export const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export function setPath(o, p, v) { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v; }
export const onlyDigits = s => String(s ?? '').replace(/\D/g, '');
export const fmtCPF = s => { const d = onlyDigits(s); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : s || ''; };

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .7 3.5 2.7 3.5 5.5"/>',
  file: '<path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h8"/>',
  printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  cloud: '<path d="M7 18a4 4 0 010-8 5.5 5.5 0 0110.7 1.5A3.3 3.3 0 0117 18z"/>', check: '<path d="M5 12l5 5L20 7"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.5-9 9-9 9z"/>', layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', pill: '<rect x="2" y="8" width="20" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M9 9l6 6"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', upload: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
  stetho: '<path d="M6 3v6a4 4 0 008 0V3M10 13v2a5 5 0 0010 0v-2"/><circle cx="20" cy="11" r="2"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', chevron: '<path d="M9 6l6 6-6 6"/>',
};
export const icon = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

export function toast(msg, type = '') {
  const root = $('#toast-root'); const el = document.createElement('div');
  el.className = 'toast ' + type; el.textContent = msg; root.append(el);
  setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3100);
}

// Modal genérico. actions: [{label, cls, onClick(el) -> false para manter aberto}]
export function modal({ title, html, node, actions = [], wide = false, onOpen }) {
  const el = document.createElement('div'); el.className = 'modal-back';
  el.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-h"><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="Fechar">${icon('x')}</button></div><div class="modal-b"></div>${actions.length ? '<div class="modal-f"></div>' : ''}</div>`;
  const body = $('.modal-b', el); if (node) body.append(node); else body.innerHTML = html || '';
  const close = () => el.remove();
  el.addEventListener('mousedown', e => { if (e.target === el) close(); });
  $('[data-x]', el).onclick = close;
  const foot = $('.modal-f', el);
  actions.forEach(a => {
    const b = document.createElement('button'); b.className = 'btn ' + (a.cls || ''); b.textContent = a.label;
    b.onclick = async () => { const r = a.onClick ? await a.onClick(el, close) : undefined; if (r !== false) close(); };
    foot.append(b);
  });
  $('#modal-root').append(el);
  const first = $('input:not([type=hidden]),textarea,select', body); if (first) setTimeout(() => first.focus(), 30);
  onOpen?.(el, close);
  return { el, close };
}
export const confirmBox = (msg, okLabel = 'Confirmar', danger = false) => new Promise(res => {
  modal({ title: 'Confirmar', html: `<p style="margin:0">${esc(msg)}</p>`, actions: [
    { label: 'Cancelar', cls: 'ghost', onClick: () => res(false) },
    { label: okLabel, cls: danger ? 'danger' : 'pri', onClick: () => res(true) }] });
});

// Liga inputs [data-f="caminho.no.objeto"] a um objeto
export function bindForm(root, obj, onChange) {
  $$('[data-f]', root).forEach(el => {
    const path = el.dataset.f; const v = getPath(obj, path);
    if (el.type === 'checkbox') el.checked = !!v; else if (el.type === 'radio') el.checked = el.value === v; else el.value = v ?? '';
    const h = () => {
      const val = el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'radio' && !el.checked) return;
      setPath(obj, path, val); onChange?.(path, val, el);
    };
    el.addEventListener('input', h); el.addEventListener('change', h);
  });
}

export function downloadFile(name, content, mime = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const readText = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(f); });
export const readDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });

// Reduz imagem (logo, papel timbrado) para economizar espaço no Drive/navegador
export async function imageToDataURL(file, { maxW = 1240, maxH = 1754, type = 'image/jpeg', quality = 0.85 } = {}) {
  const url = await readDataURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const k = Math.min(1, maxW / img.width, maxH / img.height);
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const ctx = c.getContext('2d'); if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(type, quality);
}

// Primeira página de um PDF -> imagem (pdf.js carregado sob demanda)
export async function pdfToDataURL(file, maxW = 1240) {
  if (!window.pdfjsLib) {
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar o leitor de PDF (sem internet?). Use uma imagem PNG/JPG.')); document.head.append(s); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const page = await pdf.getPage(1); const vp0 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: maxW / vp0.width });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  return c.toDataURL('image/jpeg', 0.85);
}

const UN = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CT = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
export function extenso(n) {
  n = Math.floor(Number(n)); if (isNaN(n) || n < 0 || n > 999) return String(n);
  if (n < 20) return UN[n]; if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, parts = [];
  if (c) parts.push(CT[c]);
  if (r) parts.push(r < 20 ? UN[r] : DZ[Math.floor(r / 10)] + (r % 10 ? ' e ' + UN[r % 10] : ''));
  return parts.join(' e ');
}
export const dataExtenso = (d = new Date()) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
