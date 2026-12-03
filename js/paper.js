// Motor de "papel": monta cabeçalho/rodapé/fundo conforme o layout escolhido e imprime em A4/A5.
// O mesmo HTML serve para a pré-visualização na tela e para a impressão.
import { $, esc, modal, icon, toast } from './util.js';
import { state, getLayout } from './db.js';

export const PAGES = { A4: [210, 297], A5: [148, 210] };
const FONTS = { sans: '"Helvetica Neue", Arial, sans-serif', serif: 'Georgia, "Times New Roman", serif' };

export function vars(s, pr) {
  const map = { medico: pr.nome, crm: pr.crm, uf: pr.uf, especialidade: pr.especialidade, servico: pr.servico, endereco: pr.endereco, telefone: pr.telefone, cidade: pr.cidade, rqe: pr.rqe };
  return esc(String(s || '').replace(/\{\{(\w+)\}\}/g, (m, k) => map[k] || '')).replace(/^[\s·—-]+|[\s·—-]+$/g, '').replace(/\s*(·|—)\s*(·|—)\s*/g, ' $1 ');
}

function headerHTML(l, pr) {
  if (l.headerMode === 'nenhum') return '';
  if (l.headerImage) return `<img class="hdr-img" src="${l.headerImage}" alt="">`;
  const logo = l.logo ? `<img class="hdr-logo" style="height:${+l.logoH || 20}mm" src="${l.logo}" alt="">` : '';
  const lines = [[l.h1, 'h1'], [l.h2, 'h2'], [l.h3, 'h3']].map(([t, c]) => [vars(t, pr), c]).filter(([t]) => t);
  const txt = lines.length ? `<div class="hdr-txt">${lines.map(([t, c]) => `<div class="${c}">${t}</div>`).join('')}</div>` : '';
  if (!logo && !txt) return '';
  const pos = l.logoPos || 'left';
  return `<div class="hdr hdr-${pos}" style="border-bottom:0.6mm solid ${l.accent || '#000'};color:${l.accent || '#000'}">${pos === 'right' ? txt + logo : logo + txt}</div>`;
}
function footerHTML(l, pr) {
  if (l.footerImage) return `<img class="ftr-img" src="${l.footerImage}" alt="">`;
  const t = vars(l.footer, pr); return t ? `<div class="ftr" style="border-top:0.3mm solid ${l.accent || '#000'}">${t}</div>` : '';
}

export function paperHTML(layout, bodyHtml, { editable = false, noBg = false, bodyId = '' } = {}) {
  const l = layout, pr = state.config.profile, [w, h] = PAGES[l.pageSize] || PAGES.A4, m = l.margins;
  const bg = l.bgImage && !noBg ? `<div class="paper-bg" style="background-image:url('${l.bgImage}')"></div>` : '';
  return `<div class="paper" style="width:${w}mm;--pw:${w}mm;--ph:${h}mm;font-family:${FONTS[l.font] || FONTS.sans};font-size:${+l.fontSize || 11}pt;--accent:${l.accent || '#000'}">${bg}
  <table class="paper-t"><thead><tr><td style="padding:${m.t}mm ${m.r}mm 0 ${m.l}mm">${headerHTML(l, pr)}</td></tr></thead>
  <tbody><tr><td class="paper-body" ${bodyId ? `id="${bodyId}"` : ''} ${editable ? 'contenteditable="true" spellcheck="true"' : ''} style="padding:4mm ${m.r}mm 2mm ${m.l}mm">${bodyHtml}</td></tr></tbody>
  <tfoot><tr><td style="padding:2mm ${m.r}mm ${m.b}mm ${m.l}mm">${footerHTML(l, pr)}</td></tr></tfoot></table></div>`;
}

// Mostra o papel na tela, reduzindo o zoom para caber na largura disponível
export function fitPaper(container) {
  const wrap = $('.paper', container); if (!wrap) return;
  const avail = container.clientWidth - 40; const pxW = wrap.offsetWidth || 794;
  container.style.setProperty('--z', Math.min(1, avail / pxW).toFixed(3));
}

export async function printPapers(layout, htmls) {
  const root = $('#print-root'); const [w, h] = PAGES[layout.pageSize] || PAGES.A4;
  root.innerHTML = htmls.map((b, i) => `<div class="print-page">${paperHTML(layout, b, { noBg: i > 0 })}</div>`).join('');
  let st = $('#page-style'); if (!st) { st = document.createElement('style'); st.id = 'page-style'; document.head.append(st); }
  st.textContent = `@page{size:${w}mm ${h}mm;margin:0}`;
  await Promise.all([...root.querySelectorAll('img')].map(i => i.decode?.().catch(() => { })));
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => { try { window.print(); } catch (e) { toast('Não foi possível abrir a impressão', 'err'); } if (!('onafterprint' in window)) done(); }, 60);
}

// Janela de pré-visualização com escolha de layout (usada para consultas e resumos)
export function previewModal({ title, body, layoutId, copies = 1, bodyFn }) {
  const cfg = state.config; let cur = layoutId || cfg.defaultLayoutId;
  const node = document.createElement('div');
  node.innerHTML = `<div class="pv-bar"><label>Layout do papel <select id="pv-l">${cfg.layouts.map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></label>
    <label>Cópias <select id="pv-c">${[1, 2, 3].map(n => `<option>${n}</option>`).join('')}</select></label><span class="muted sm">Dica: no diálogo de impressão escolha "Salvar como PDF" para guardar digitalmente.</span></div><div class="pv-paper" id="pv-paper"></div>`;
  const draw = () => { const l = getLayout(cur); $('#pv-paper', node).innerHTML = paperHTML(l, bodyFn ? bodyFn() : body); fitPaper($('#pv-paper', node)); };
  $('#pv-l', node).value = cur; $('#pv-c', node).value = String(copies);
  $('#pv-l', node).onchange = e => { cur = e.target.value; draw(); };
  return modal({ title, node, wide: true, onOpen: draw, actions: [
    { label: 'Fechar', cls: 'ghost' },
    { label: 'Imprimir', cls: 'pri', onClick: () => { const n = +$('#pv-c', node).value; const b = bodyFn ? bodyFn() : body; printPapers(getLayout(cur), Array(n).fill(b)); return false; } }] });
}

export function signatureHTML(date = new Date()) {
  const pr = state.config.profile; const cidade = pr.cidade ? esc(pr.cidade) + ', ' : '';
  return `<div class="sig-wrap"><div class="sig-date">${cidade}${date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
  <div class="sig"><div class="sig-line"></div><div><b>${esc(pr.nome || 'Nome do(a) médico(a)')}</b></div><div>CRM${pr.uf ? '-' + esc(pr.uf) : ''} ${esc(pr.crm || '')}${pr.rqe ? ' · RQE ' + esc(pr.rqe) : ''}</div>${pr.especialidade ? `<div class="muted">${esc(pr.especialidade)}</div>` : ''}</div></div>`;
}
