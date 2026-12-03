// Editor de documentos: formulário à esquerda, papel editável à direita, impressão no layout escolhido.
import { $, $$, esc, icon, uid, nowISO, todayStr, bindForm, toast, debounce, confirmBox } from '../util.js';
import * as db from '../db.js';
import { DOC_TYPES } from '../data.js';
import { BUILDERS, newDocData } from '../docs.js';
import { medsEditor, examsEditor } from '../components.js';
import { paperHTML, fitPaper, printPapers } from '../paper.js';
import { go } from '../actions.js';

export function docView(view, [pid, did], q) {
  const p = db.getPatient(pid); if (!p) { view.innerHTML = '<div class="empty">Paciente não encontrado.</div>'; return; }
  const cfg = db.state.config; let saved = did !== 'novo';
  let d = saved ? p.documents.find(x => x.id === did) : null;
  if (!saved) {
    const type = q.tipo in DOC_TYPES ? q.tipo : 'receita'; const enc = p.encounters.find(x => x.id === q.enc);
    d = { id: uid(), type, title: DOC_TYPES[type].label.split(' (')[0], date: todayStr(), createdAt: nowISO(), layoutId: p.lastLayoutId || cfg.defaultLayoutId, data: newDocData(type, p, enc), html: '', manual: false, encounterId: enc?.id || '' };
    d.html = BUILDERS[type](d.data, p);
  }
  if (!d) { view.innerHTML = '<div class="empty">Documento não encontrado.</div>'; return; }
  const type = d.type;
  const persist = () => { d.date = d.data.data || d.date; if (!saved) { p.documents.push(d); saved = true; history.replaceState(null, '', `#/doc/${p.id}/${d.id}`); } p.lastLayoutId = d.layoutId; db.savePatient(p); const s = $('#sv', view); if (s) s.textContent = 'Salvo ✔'; };
  const autosave = debounce(() => { if (saved) persist(); }, 800);

  const layout = () => db.getLayout(d.layoutId);
  const drawPaper = () => {
    const st = $('#stage', view); st.innerHTML = paperHTML(layout(), d.html, { editable: true, bodyId: 'doc-body' }); fitPaper(st);
    $('#doc-body', st).addEventListener('input', ev => { d.html = ev.currentTarget.innerHTML; if (!d.manual) { d.manual = true; $('#manual', view).hidden = false; } autosave(); });
  };
  const rebuild = () => { if (d.manual) { $('#manual', view).hidden = false; return; } d.html = BUILDERS[type](d.data, p); drawPaper(); autosave(); };

  const F = (k, label, attrs = '') => `<label class="f"><span>${label}</span><input data-f="${k}" ${attrs}></label>`;
  const T = (k, label, rows = 3) => `<label class="f"><span>${label}</span><textarea data-f="${k}" rows="${rows}"></textarea></label>`;
  const forms = {
    receita: () => '<div id="items"></div><div id="obs">' + T('obs', 'Observações (opcional)', 2) + '</div>',
    receita_especial: () => '<div class="alert warn" style="margin-top:0">Modelo auxiliar em 2 vias (C1/C2 e antimicrobianos). Notificações A/B (azul/amarela) exigem talonário oficial da Vigilância Sanitária.</div><div id="items"></div>' + T('obs', 'Observações (opcional)', 2),
    exames: () => '<div id="items"></div>' + T('indicacao', 'Indicação clínica / hipótese', 2) + T('obs', 'Observações', 2),
    atestado: () => `<div class="grid g2">${F('dias', 'Dias de afastamento', 'type="number" min="0"')}${F('inicio', 'A partir de', 'type="date"')}</div><label class="f"><span>Finalidade</span><select data-f="finalidade"><option value="repouso">Repouso / afastamento do paciente</option><option value="acompanhante">Acompanhante de paciente</option></select></label>
      ${F('acompanhante', 'Nome do acompanhante (se aplicável)')}<label class="row"><input type="checkbox" data-f="cidOn"> Incluir CID-10 (só com autorização do paciente)</label>${F('cid', 'CID-10')}${T('obs', 'Observações', 2)}`,
    declaracao: () => `<div class="grid g2">${F('hi', 'Horário de chegada', 'type="time"')}${F('hf', 'Horário de saída', 'type="time"')}</div>${F('motivo', 'Finalidade (consulta, exame…)')}${F('acompanhante', 'Nome do acompanhante (se declaração for dele)')}`,
    encaminhamento: () => `${F('destino', 'Especialidade / serviço de destino')}${T('resumo', 'Resumo clínico', 4)}${F('hipotese', 'Hipótese diagnóstica / CID')}${T('tratamento', 'Tratamento / exames já realizados', 2)}${T('pergunta', 'Questão a ser respondida', 2)}`,
    relatorio: () => T('texto', 'Texto do relatório', 14),
    livre: () => `${F('titulo', 'Título')}${T('texto', 'Texto', 10)}<label class="row"><input type="checkbox" data-f="incluirPaciente"> Incluir identificação do paciente</label><label class="row"><input type="checkbox" data-f="assinar"> Incluir assinatura</label>`,
  };

  const lastDocOf = () => [...p.documents].filter(x => x.type === type && x.id !== d.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  view.innerHTML = `<div class="row" style="margin-bottom:10px"><a class="btn sm" href="#/paciente/${p.id}?tab=documentos">← ${esc(p.nome)}</a><h2 class="grow" style="margin:0">${icon(DOC_TYPES[type].ic)} ${esc(DOC_TYPES[type].label)}</h2>
    <label class="row sm muted">Papel: <select id="lay" style="width:auto">${cfg.layouts.map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></label><span class="save-ind" id="sv">${saved ? 'Salvo ✔' : 'Não salvo'}</span>
    <button class="btn" id="b-save">Salvar</button><button class="btn pri" id="b-print">${icon('printer')} Imprimir</button></div>
  <div class="doc-ed"><div class="doc-side card"><h3>Dados do documento</h3>${F('data', 'Data do documento', 'type="date"')}<div style="height:8px"></div><div id="form">${forms[type]()}</div>
    ${(type === 'receita' || type === 'receita_especial') && lastDocOf() ? '<button class="btn sm" id="rep" style="margin-top:8px">Repetir última receita</button>' : ''}
    <p class="hint">Você também pode clicar no papel ao lado e editar o texto livremente. <a href="#/layouts" target="_blank">Gerenciar papéis e logos ↗</a></p></div>
    <div><div class="alert warn" id="manual" hidden>Você editou o texto diretamente no papel; alterações do formulário não serão aplicadas. <button class="btn sm" id="rebuild">Reconstruir a partir do formulário</button></div><div class="paper-stage" id="stage"></div></div></div>`;
  $('#lay', view).value = d.layoutId; if (d.manual) $('#manual', view).hidden = false;
  const form = $('#form', view); bindForm(view.querySelector('.doc-side'), d.data, () => rebuild());
  const items = $('#items', form);
  if (items) items.append(type === 'exames' ? examsEditor(d.data.itens, rebuild) : medsEditor(d.data.itens, () => rebuild()));
  $('#lay', view).onchange = ev => { d.layoutId = ev.target.value; drawPaper(); if (saved) persist(); };
  $('#rebuild', view).onclick = () => { d.manual = false; $('#manual', view).hidden = true; rebuild(); };
  $('#rep', view)?.addEventListener('click', () => { d.data.itens = lastDocOf().data.itens.map(x => ({ ...x })); items.innerHTML = ''; items.append(medsEditor(d.data.itens, () => rebuild())); rebuild(); });
  $('#b-save', view).onclick = () => { persist(); toast('Documento salvo'); };
  const doPrint = async () => {
    persist(); const body = d.html;
    const copies = type === 'receita_especial' ? [body, body.replace('1ª via — Retenção da farmácia', '2ª via — Paciente')] : [body];
    printPapers(layout(), copies);
  };
  $('#b-print', view).onclick = doPrint;
  const key = ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'p') { ev.preventDefault(); doPrint(); } if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); persist(); toast('Documento salvo'); } };
  const onResize = () => fitPaper($('#stage', view)); window.addEventListener('resize', onResize); document.addEventListener('keydown', key);
  drawPaper();
  return () => { document.removeEventListener('keydown', key); window.removeEventListener('resize', onResize); if (saved) persist(); };
}
