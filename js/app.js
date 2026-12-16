// Ponto de entrada: roteador, menu lateral, paleta de comandos (Ctrl+K), expansão de atalhos de texto.
import { $, $$, esc, icon, modal, toast, norm } from './util.js';
import * as db from './db.js';
import { initDatalists } from './components.js';
import { syncInfo, onSync, connect, syncNow, startAutoSync, getClientId, isConnected } from './sync.js';
import { go, newPatientModal, consultFlow, prenatalFlow, quickDocFlow } from './actions.js';
import { dashboard } from './views/dashboard.js';
import { patientList, patientView } from './views/patient.js';
import { encounterView } from './views/encounter.js';
import { docView } from './views/doc.js';
import { layoutView } from './views/layouts.js';
import { settingsView, helpView, onboardingView } from './views/settings.js';
import { importarView } from './views/importar.js';
import { laudosView, laudoView, fotoView } from './views/laudos.js';

const routes = [
  [/^$/, dashboard], [/^pacientes$/, patientList], [/^paciente\/([^/]+)$/, patientView], [/^consulta\/([^/]+)\/([^/]+)$/, encounterView],
  [/^doc\/([^/]+)\/([^/]+)$/, docView], [/^layouts(?:\/([^/]+))?$/, layoutView], [/^config$/, settingsView], [/^ajuda$/, helpView], [/^inicio$/, onboardingView], [/^importar$/, importarView], [/^laudos$/, laudosView], [/^laudo\/([^/]+)\/([^/]+)$/, laudoView], [/^foto\/([^/]+)$/, fotoView],
];
let cleanup = null;

async function route() {
  const [path, qs] = (location.hash.slice(2) || '').split('?'); const q = Object.fromEntries(new URLSearchParams(qs || ''));
  if (db.needsSetup() && path !== 'inicio' && !path.startsWith('foto/')) return go('#/inicio');
  if (cleanup) { try { await cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  const view = $('#view'); view.innerHTML = ''; $('#sidebar').classList.remove('open');
  for (const [re, fn] of routes) {
    const m = path.match(re); if (m) {
      document.body.dataset.route = path.split('/')[0] || 'home';
      try { cleanup = (await fn(view, m.slice(1).map(decodeURIComponent), q)) || null; } catch (e) { console.error(e); view.innerHTML = `<div class="card"><h3>Ops, algo deu errado</h3><p>${esc(e.message)}</p><a class="btn" href="#/">Voltar ao início</a></div>`; }
      drawNav(path); window.scrollTo(0, 0); return;
    }
  }
  view.innerHTML = '<div class="empty">Página não encontrada. <a href="#/">Início</a></div>';
}

function drawNav(path = '') {
  const items = [['', 'home', 'Início'], ['pacientes', 'users', 'Pacientes'], ['laudos', 'file', 'Laudos'], ['importar', 'upload', 'Importar fichas'], ['layouts', 'layout', 'Papéis e logos'], ['config', 'settings', 'Configurações'], ['ajuda', 'help', 'Ajuda']];
  const root = path.split('/')[0];
  $('#nav').innerHTML = items.map(([h, ic, t]) => `<a href="#/${h}" class="${root === h || (h === 'pacientes' && ['paciente', 'consulta', 'doc'].includes(root)) || (h === 'laudos' && root === 'laudo') ? 'on' : ''}">${icon(ic)}${t}</a>`).join('');
  $('#btn-search').innerHTML = `${icon('search')} <span>Buscar paciente ou ação…</span> <kbd>Ctrl K</kbd>`;
  $('#btn-new-consult').innerHTML = `${icon('plus')}<span> Nova consulta</span>`;
  $('#btn-menu').innerHTML = icon('menu', 22);
}

function drawSync() {
  const el = $('#sync-pill'); const s = syncInfo.status; const cid = getClientId();
  const txt = { off: 'Dados só neste navegador', syncing: 'Sincronizando com o Drive…', idle: `Drive sincronizado${syncInfo.last ? ' ' + syncInfo.last.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}`, auth: 'Reconectar ao Google Drive', error: 'Erro de sincronização' }[s];
  el.className = 'sync-pill ' + s; el.title = syncInfo.msg || (s === 'off' ? 'Clique para conectar seu Google Drive' : ''); el.innerHTML = `<span class="dot"></span><span>${txt}</span>`;
}
async function syncClick() {
  if (!getClientId()) { toast('Primeiro configure o Google Drive em Configurações', 'err'); return go('#/config'); }
  try { if (syncInfo.status === 'off' || syncInfo.status === 'auth' || syncInfo.status === 'error') await connect(); else await syncNow({ interactive: true }); if (syncInfo.status === 'idle') toast('Sincronizado com o Google Drive'); } catch (e) { toast(e.message || 'Falha ao conectar', 'err'); }
}

// ───────── Paleta de comandos ─────────
function openPalette() {
  const actions = [
    ['Nova consulta', 'plus', consultFlow], ['Novo paciente', 'users', () => newPatientModal()], ['Consulta de pré-natal', 'heart', prenatalFlow],
    ['Receita rápida', 'pill', () => quickDocFlow('receita')], ['Pedido de exames rápido', 'flask', () => quickDocFlow('exames')], ['Atestado rápido', 'file', () => quickDocFlow('atestado')],
    ['Importar fichas de pré-natal', 'upload', () => go('#/importar')], ['Papéis e logos (layouts)', 'layout', () => go('#/layouts')], ['Configurações / Google Drive', 'settings', () => go('#/config')], ['Ajuda e atalhos', 'help', () => go('#/ajuda')],
  ];
  const node = document.createElement('div'); node.innerHTML = '<input class="big-input" placeholder="Digite um nome de paciente ou uma ação…" id="cp-q" autocomplete="off"><div class="pp-list" id="cp-l"></div>';
  let items = [], sel = 0;
  const draw = () => {
    const q = $('#cp-q', node).value; const n = norm(q);
    items = [...(n ? db.searchPatients(q, 6).map(p => ({ t: p.nome, s: 'Paciente', ic: 'users', fn: () => go('#/paciente/' + p.id) })) : []), ...actions.filter(a => !n || norm(a[0]).includes(n)).map(a => ({ t: a[0], s: 'Ação', ic: a[1], fn: a[2] }))];
    sel = 0; $('#cp-l', node).innerHTML = items.map((it, i) => `<button class="pp-item ${i === sel ? 'on' : ''}" data-i="${i}"><span>${icon(it.ic)} <b>${esc(it.t)}</b></span><span class="muted sm">${it.s}</span></button>`).join('') || '<p class="muted">Nada encontrado</p>';
  };
  const m = modal({ title: 'O que você quer fazer?', node, onOpen: draw });
  const run = i => { const it = items[i]; if (it) { m.close(); it.fn(); } };
  node.addEventListener('input', draw); node.addEventListener('click', e => { const b = e.target.closest('.pp-item'); if (b) run(+b.dataset.i); });
  node.addEventListener('keydown', e => {
    const els = $$('.pp-item', node);
    if (e.key === 'ArrowDown') sel = Math.min(sel + 1, els.length - 1); else if (e.key === 'ArrowUp') sel = Math.max(sel - 1, 0); else if (e.key === 'Enter') { e.preventDefault(); return run(sel); } else return;
    els.forEach((x, i) => x.classList.toggle('on', i === sel)); e.preventDefault();
  });
}

// Atalhos de texto: digitar ";efn" + espaço expande para o texto salvo em Configurações
function setupMacros() {
  document.addEventListener('input', e => {
    const t = e.target; if (!(t instanceof HTMLTextAreaElement) && !(t instanceof HTMLInputElement && t.type === 'text')) return;
    if (e.data !== ' ' && e.inputType !== 'insertLineBreak') return;
    const pos = t.selectionStart; const before = t.value.slice(0, pos - 1); const m = before.match(/(?:^|\s);(\w+)$/); if (!m) return;
    const mac = db.state.config.macros.find(x => x.k === m[1]); if (!mac) return;
    const start = pos - 1 - m[1].length - 1; t.setRangeText(mac.v, start, pos, 'end'); t.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('.modal-back')) openPalette(); }
  if (e.key === 'Escape') { const ms = $$('.modal-back'); ms.at(-1)?.remove(); }
});

async function main() {
  await db.init(); initDatalists(); drawNav(); drawSync(); setupMacros();
  onSync(drawSync); startAutoSync();
  $('#btn-search').onclick = openPalette; $('#btn-new-consult').onclick = consultFlow;
  $('#sync-pill').onclick = syncClick; $('#btn-menu').onclick = () => $('#sidebar').classList.toggle('open');
  window.addEventListener('hashchange', route); await route();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => { });
  if (isConnected()) { /* reconexão silenciosa: só funciona se a sessão do Google ainda estiver ativa */ syncNow({ interactive: false }); }
}
main();
