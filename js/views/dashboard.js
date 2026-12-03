import { $, esc, icon, fmtDate, fmtTime, todayStr, ageText } from '../util.js';
import * as db from '../db.js';
import { pnInfo, fmtIG } from '../clinical.js';
import { go, consultFlow, newPatientModal, prenatalFlow, quickDocFlow } from '../actions.js';
import { syncInfo, getClientId } from '../sync.js';

const typeBadge = e => (e.type === 'prenatal' ? '<span class="badge">Pré-natal</span>' : e.type === 'gineco' ? '<span class="badge">GO</span>' : '');
export function dashboard(view) {
  const pr = db.state.config.profile, h = new Date().getHours();
  const hi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; const pts = db.listPatients(), today = todayStr();
  const todays = [], drafts = [];
  pts.forEach(p => p.encounters.forEach(e => { if (e.date.slice(0, 10) === today) todays.push({ p, e }); if (e.status !== 'finalizada') drafts.push({ p, e }); }));
  todays.sort((a, b) => a.e.date.localeCompare(b.e.date)); drafts.sort((a, b) => b.e.date.localeCompare(a.e.date));
  const gest = pts.filter(p => p.prenatal && !p.prenatal.encerrada).map(p => ({ p, i: pnInfo(p.prenatal) })).sort((a, b) => (a.i.dppStr || '9').localeCompare(b.i.dppStr || '9'));
  const row = ({ p, e }) => `<a class="list-item" href="#/consulta/${p.id}/${e.id}"><span class="avatar">${esc(p.nome[0] || '?')}</span><span class="grow"><b>${esc(p.nome)}</b><br><span class="muted sm">${fmtDate(e.date)} ${fmtTime(e.date)} · ${esc((e.queixa || 'sem queixa registrada').slice(0, 50))}</span></span>${typeBadge(e)}${e.status !== 'finalizada' ? '<span class="badge warn">rascunho</span>' : ''}</a>`;
  view.innerHTML = `<h1>${hi}${pr.nome ? ', ' + esc(pr.nome.split(' ').slice(0, 2).join(' ')) : ''} 👋</h1>
  <div class="hero"><div class="card"><label class="f"><span>Buscar paciente (nome, CPF ou telefone)</span><input class="big-input" id="d-q" placeholder="Comece a digitar…" autocomplete="off" style="margin:0"></label><div id="d-res"></div></div>
  <div class="card"><div class="quick" style="grid-template-columns:1fr 1fr"><button id="q-c">${icon('stetho', 22)}Nova consulta</button><button id="q-p">${icon('users', 22)}Novo paciente</button><button id="q-g">${icon('heart', 22)}Pré-natal</button><button id="q-r">${icon('pill', 22)}Receita rápida</button><button id="q-i" style="grid-column:1/-1">${icon('upload', 22)}Importar fichas antigas</button></div></div></div>
  <div class="grid g3" style="align-items:start">
    <div class="card"><div class="card-h">${icon('calendar')}<h3>Atendimentos de hoje</h3><span class="badge right">${todays.length}</span></div>${todays.map(row).join('') || '<p class="muted">Nenhum atendimento registrado hoje.</p>'}</div>
    <div class="card"><div class="card-h">${icon('edit')}<h3>Rascunhos em aberto</h3><span class="badge warn right">${drafts.length}</span></div>${drafts.slice(0, 6).map(row).join('') || '<p class="muted">Tudo finalizado ✔</p>'}</div>
    <div class="card"><div class="card-h">${icon('heart')}<h3>Gestantes em acompanhamento</h3><span class="badge right">${gest.length}</span></div>${gest.slice(0, 8).map(({ p, i }) => `<a class="list-item" href="#/paciente/${p.id}?tab=prenatal"><span class="avatar">${esc(p.nome[0])}</span><span class="grow"><b>${esc(p.nome)}</b><br><span class="muted sm">IG ${fmtIG(i.igHoje)} · DPP ${i.dpp ? i.dpp.toLocaleDateString('pt-BR') : '—'}</span></span>${p.prenatal.risco === 'alto' ? '<span class="badge dan">alto risco</span>' : ''}</a>`).join('') || '<p class="muted">Nenhuma gestante cadastrada.</p>'}</div>
  </div>
  ${pts.length === 0 ? `<div class="card"><h3>Primeiros passos</h3><ol><li>Clique em <b>Novo paciente</b> e cadastre só o nome — o resto pode vir depois.</li><li>Use <b>Nova consulta</b>: escolha um modelo (HAS, DM, IVAS, pré-natal…) e ajuste.</li><li>Gere <b>receita, exames e atestado</b> com 1 clique e imprima no papel timbrado do seu serviço.</li></ol><button class="btn" id="demo">Carregar paciente de exemplo</button></div>` : ''}
  ${!db.state.config.updatedAt || (getClientId() && syncInfo.status === 'off') || !getClientId() ? `<div class="alert info">${icon('cloud')} Seus dados estão salvos <b>somente neste navegador</b>. Conecte seu Google Drive em <a href="#/config">Configurações</a> para ter backup automático e acessar de outros computadores.</div>` : ''}`;
  const q = $('#d-q', view), res = $('#d-res', view);
  q.oninput = () => { const r = q.value ? db.searchPatients(q.value, 6) : []; res.innerHTML = r.map(p => `<a class="list-item" href="#/paciente/${p.id}"><span class="avatar">${esc(p.nome[0])}</span><span class="grow"><b>${esc(p.nome)}</b> <span class="muted sm">${esc(ageText(p.nascimento))}</span></span><span class="btn sm pri" data-c="${p.id}">Consulta</span></a>`).join('') + (q.value && !r.length ? `<p class="muted">Ninguém encontrado. <a href="#" id="d-new">Cadastrar “${esc(q.value)}”</a></p>` : ''); };
  q.onkeydown = e => { if (e.key === 'Enter') { const p = db.searchPatients(q.value, 1)[0]; if (p) go('#/paciente/' + p.id); } };
  res.onclick = e => { const c = e.target.closest('[data-c]'); if (c) { e.preventDefault(); go(`#/consulta/${c.dataset.c}/novo?tipo=geral`); } if (e.target.id === 'd-new') { e.preventDefault(); newPatientModal({ nome: q.value }); } };
  $('#q-c', view).onclick = consultFlow; $('#q-p', view).onclick = () => newPatientModal(); $('#q-g', view).onclick = prenatalFlow; $('#q-r', view).onclick = () => quickDocFlow('receita'); $('#q-i', view).onclick = () => go('#/importar');
  const demo = $('#demo', view); if (demo) demo.onclick = () => { loadDemo(); go('#/pacientes'); };
  q.focus();
}

export function loadDemo() {
  const p = db.newPatient({ nome: 'Maria da Silva (exemplo)', nascimento: '1992-04-12', sexo: 'F', telefone: '(11) 99999-0000', alergias: 'Dipirona (urticária)', comorbidades: 'Nenhuma', medsEmUso: 'Ácido fólico 5 mg/dia' });
  const d = new Date(); d.setDate(d.getDate() - 20 * 7 - 3); const dum = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  p.prenatal = { dum, usgData: '', usgSem: '', usgDias: '', usarUsg: false, g: '2', p: '1', a: '0', cesareas: '0', tipagem: 'O positivo', pesoPre: '62', altura: '163', risco: 'habitual', fatoresRisco: [], antObst: '', exames: {}, vacinas: {}, encerrada: false, desfecho: {} };
  db.savePatient(p);
}
