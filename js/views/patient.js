// Lista de pacientes e ficha do paciente (resumo, consultas, pré-natal, documentos)
import { $, $$, esc, icon, fmtDate, fmtDT, ageText, bindForm, debounce, confirmBox, toast, fmtTime } from '../util.js';
import * as db from '../db.js';
import { DOC_TYPES } from '../data.js';
import { go, newPatientModal, templateMenu, docMenu } from '../actions.js';
import { printPapers, previewModal } from '../paper.js';
import { encounterBody } from '../docs.js';
import { pnInfo, fmtIG } from '../clinical.js';
import { renderPrenatal } from './prenatal.js';

async function excluirPaciente(p, depois) {
  if (await confirmBox(`Excluir ${p.nome} e TODO o histórico (consultas, pré-natal e documentos)? Esta ação não pode ser desfeita.`, 'Excluir', true)) { db.deletePatient(p.id); toast('Paciente excluído'); depois(); }
}
export function patientList(view) {
  const draw = q => {
    const list = db.searchPatients(q, 200);
    $('#pl-body', view).innerHTML = list.map(p => { const last = p.encounters.map(e => e.date).sort().at(-1);
      return `<tr class="click" data-id="${p.id}"><td><b>${esc(p.nome)}</b> ${p.prenatal && !p.prenatal.encerrada ? '<span class="badge">gestante</span>' : ''}${p.alergias ? ' <span class="badge dan" title="Alergias">alergia</span>' : ''}</td><td>${esc(ageText(p.nascimento))}</td><td>${esc(p.telefone)}</td><td>${last ? fmtDate(last) : '—'}</td><td style="text-align:right"><button class="btn sm danger" data-del-p="${p.id}" title="Excluir paciente">${icon('trash', 15)} Excluir</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">Nenhum paciente. Clique em “Novo paciente”.</td></tr>';
  };
  view.innerHTML = `<div class="row" style="margin-bottom:12px"><h1 class="grow" style="margin:0">Pacientes</h1><button class="btn pri" id="pl-new">${icon('plus')} Novo paciente</button></div>
  <div class="card"><input class="big-input" id="pl-q" placeholder="Buscar por nome, CPF ou telefone…" autocomplete="off"><table class="tbl"><thead><tr><th>Nome</th><th>Idade</th><th>Telefone</th><th>Último atendimento</th><th></th></tr></thead><tbody id="pl-body"></tbody></table></div>`;
  draw(''); $('#pl-q', view).oninput = e => draw(e.target.value); $('#pl-new', view).onclick = () => newPatientModal();
  $('#pl-body', view).onclick = e => { const dl = e.target.closest('[data-del-p]'); if (dl) { e.stopPropagation(); const pp = db.getPatient(dl.dataset.delP); if (pp) excluirPaciente(pp, () => draw($('#pl-q', view).value)); return; } const tr = e.target.closest('tr[data-id]'); if (tr) go('#/paciente/' + tr.dataset.id); };
  $('#pl-q', view).focus();
}

export function patientView(view, [id], q) {
  const p = db.getPatient(id); if (!p) { view.innerHTML = '<div class="empty">Paciente não encontrado. <a href="#/pacientes">Voltar</a></div>'; return; }
  const tab = q.tab || 'resumo'; const isF = p.sexo === 'F'; const gest = p.prenatal && !p.prenatal.encerrada;
  const info = p.prenatal ? pnInfo(p.prenatal) : null;
  view.innerHTML = `<div class="pt-head"><div class="avatar">${esc(p.nome[0] || '?')}</div><div class="grow"><h1 style="margin:0">${esc(p.nome)}</h1><span class="muted">${esc(ageText(p.nascimento))}${p.nascimento ? ' · ' + fmtDate(p.nascimento) : ''} · ${p.sexo === 'F' ? 'Feminino' : p.sexo === 'M' ? 'Masculino' : 'Outro'}${p.telefone ? ' · ' + esc(p.telefone) : ''}</span>
    <div class="chips" style="margin:4px 0 0">${p.alergias ? `<span class="badge dan">⚠ Alergia: ${esc(p.alergias)}</span>` : ''}${gest ? `<span class="badge">Gestante · IG ${fmtIG(info.igHoje)}</span>` : ''}${gest && p.prenatal.risco === 'alto' ? '<span class="badge dan">Alto risco</span>' : ''}</div></div>
    <div class="row"><button class="btn pri" id="a-cons">${icon('stetho')} Nova consulta</button><button class="btn" id="a-doc">${icon('file')} Documento</button><button class="btn danger" id="a-del" title="Excluir este paciente">${icon('trash', 16)} Excluir</button>${isF && !p.prenatal ? `<button class="btn" id="a-pn">${icon('heart')} Iniciar pré-natal</button>` : ''}</div></div>
  <div class="tabs">${[['resumo', 'Resumo e cadastro'], ['consultas', `Consultas (${p.encounters.length})`], ...(isF && p.prenatal ? [['prenatal', 'Pré-natal']] : []), ['documentos', `Documentos (${p.documents.length})`]].map(([k, t]) => `<a href="#/paciente/${p.id}?tab=${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div><div id="tab"></div>`;
  $('#a-cons', view).onclick = () => (gest ? go(`#/consulta/${p.id}/novo?tipo=prenatal`) : templateMenu(p)); $('#a-doc', view).onclick = () => docMenu(p);
  $('#a-pn', view)?.addEventListener('click', async () => { const { newPrenatal } = await import('../actions.js'); p.prenatal = newPrenatal(); db.savePatient(p); go(`#/paciente/${p.id}?tab=prenatal`); });
  $('#a-del', view).onclick = () => excluirPaciente(p, () => go('#/pacientes'));
  const t = $('#tab', view);
  if (tab === 'resumo') return resumo(t, p); if (tab === 'consultas') return consultas(t, p); if (tab === 'prenatal') return renderPrenatal(t, p); if (tab === 'documentos') return documentos(t, p);
}

function resumo(t, p) {
  const F = (path, label, extra = '', type = 'text') => `<label class="f"><span>${label}</span><input data-f="${path}" type="${type}" ${extra}></label>`;
  const T = (path, label, rows = 2) => `<label class="f"><span>${label}</span><textarea data-f="${path}" rows="${rows}"></textarea></label>`;
  t.innerHTML = `<div class="card"><h3>Dados pessoais</h3><div class="grid g3">${F('nome', 'Nome completo')}${F('nascimento', 'Nascimento', '', 'date')}<label class="f"><span>Sexo</span><select data-f="sexo"><option value="F">Feminino</option><option value="M">Masculino</option><option value="O">Outro</option></select></label>
    ${F('cpf', 'CPF', 'inputmode="numeric"')}${F('cns', 'Cartão SUS (CNS)')}${F('telefone', 'Telefone')}${F('email', 'E-mail', '', 'email')}${F('profissao', 'Profissão')}${F('convenio', 'Convênio / origem')}<div style="grid-column:1/-1">${F('endereco', 'Endereço')}</div></div></div>
  <div class="card"><h3>Informações clínicas permanentes</h3><div class="grid g2">${T('alergias', '⚠ Alergias', 2)}${T('comorbidades', 'Comorbidades / problemas ativos', 2)}${T('medsEmUso', 'Medicações de uso contínuo', 2)}${T('antecedentes', 'Antecedentes pessoais e familiares, cirurgias, hábitos', 2)}</div>${T('obs', 'Observações', 2)}</div>
  <div class="row"><span class="save-ind" id="sv">Salvo automaticamente</span><button class="btn danger right sm" id="del">Excluir paciente</button></div>`;
  const save = debounce(() => { db.savePatient(p); $('#sv', t).textContent = 'Salvo ✔'; }, 500);
  bindForm(t, p, () => { $('#sv', t).textContent = 'Salvando…'; save(); });
  const apagar = () => excluirPaciente(p, () => { save.cancel(); go('#/pacientes'); });
  $('#del', t).onclick = apagar;
  return () => save.flush();
}

function consultas(t, p) {
  const list = [...p.encounters].sort((a, b) => b.date.localeCompare(a.date));
  t.innerHTML = `<div class="card">${list.map(e => `<div class="list-item" data-id="${e.id}"><div class="grow"><b>${fmtDT(e.date)}</b> ${e.type === 'prenatal' ? '<span class="badge">Pré-natal</span>' : e.type === 'gineco' ? '<span class="badge">GO</span>' : ''} ${e.status === 'finalizada' ? '<span class="badge gray">finalizada</span>' : '<span class="badge warn">rascunho</span>'}<br><span class="muted sm">${esc((e.queixa || '').slice(0, 90))}${e.hipoteses?.length ? ' — ' + esc(e.hipoteses.map(h => h.desc).join('; ').slice(0, 90)) : ''}</span></div>
      <button class="btn sm" data-print="${e.id}">${icon('printer', 15)} Imprimir</button><button class="btn sm" data-copy="${e.id}" title="Nova consulta copiando conduta e prescrição">${icon('copy', 15)} Repetir</button></div>`).join('') || '<div class="empty">Nenhuma consulta ainda. Clique em “Nova consulta”.</div>'}</div>`;
  t.onclick = e => {
    const pr = e.target.closest('[data-print]'); if (pr) { const enc = p.encounters.find(x => x.id === pr.dataset.print); return previewModal({ title: 'Imprimir consulta', bodyFn: () => encounterBody(p, enc) }); }
    const cp = e.target.closest('[data-copy]'); if (cp) return go(`#/consulta/${p.id}/novo?tipo=${p.encounters.find(x => x.id === cp.dataset.copy).type}&from=${cp.dataset.copy}`);
    const it = e.target.closest('.list-item'); if (it) go(`#/consulta/${p.id}/${it.dataset.id}`);
  };
}

function documentos(t, p) {
  const list = [...p.documents].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  t.innerHTML = `<div class="card"><div class="row" style="margin-bottom:8px">${['receita', 'exames', 'atestado', 'encaminhamento'].map(k => `<button class="btn sm" data-n="${k}">${icon(DOC_TYPES[k].ic, 15)} ${DOC_TYPES[k].label.split(' (')[0]}</button>`).join('')}<button class="btn sm" id="more">Outros…</button></div>
  ${list.map(d => `<div class="list-item" data-id="${d.id}"><div class="grow"><b>${esc(d.title)}</b><br><span class="muted sm">${fmtDate(d.date)}</span></div><button class="btn sm" data-del="${d.id}" title="Excluir">${icon('trash', 15)}</button></div>`).join('') || '<div class="empty">Nenhum documento emitido.</div>'}</div>`;
  t.onclick = async e => {
    const n = e.target.closest('[data-n]'); if (n) return go(`#/doc/${p.id}/novo?tipo=${n.dataset.n}`);
    if (e.target.closest('#more')) return docMenu(p);
    const d = e.target.closest('[data-del]'); if (d) { e.stopPropagation(); if (await confirmBox('Excluir este documento?', 'Excluir', true)) { p.documents = p.documents.filter(x => x.id !== d.dataset.del); db.savePatient(p); documentos(t, p); } return; }
    const it = e.target.closest('.list-item'); if (it) go(`#/${p.documents.find(x => x.id === it.dataset.id)?.type === 'laudo' ? 'laudo' : 'doc'}/${p.id}/${it.dataset.id}`);
  };
}
