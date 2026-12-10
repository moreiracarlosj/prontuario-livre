// Tela de consulta (clínica geral, ginecologia e pré-natal) com autosave, modelos e geração de documentos.
import { $, $$, esc, icon, uid, nowLocal, nowISO, fmtDate, fmtDT, ageText, bindForm, debounce, toast, confirmBox, addDays, parseDate, localDate, getPath, setPath } from '../util.js';
import * as db from '../db.js';
import { CONSULT_TEMPLATES } from '../data.js';
import { medsEditor, examsEditor, cidEditor } from '../components.js';
import { imc, imcClass, pnInfo, fmtIG, pnAlerts, visitInterval } from '../clinical.js';
import { previewModal } from '../paper.js';
import { encounterBody } from '../docs.js';
import { fichaBody, exportarFicha } from '../ficha.js';
import { go } from '../actions.js';

const expand = txt => String(txt || '').replace(/;(\w+)/g, (m, k) => db.state.config.macros.find(x => x.k === k)?.v ?? m);
const clone = x => JSON.parse(JSON.stringify(x));

function draft(p, q) {
  const e = { id: uid(), type: q.tipo || 'geral', date: nowLocal(), status: 'rascunho', queixa: '', hda: '', antecedentes: '', vitals: {}, exameFisico: '', hipoteses: [], conduta: '', prescricao: [], exames: [], retorno: '', pn: {}, log: [], createdAt: nowISO() };
  const tpl = CONSULT_TEMPLATES.find(t => t.id === q.tpl);
  if (tpl) { e.type = q.tipo || tpl.tipo; for (const k of ['queixa', 'hda', 'antecedentes', 'exameFisico', 'conduta']) if (tpl[k]) e[k] = expand(tpl[k]); if (tpl.hipoteses) e.hipoteses = clone(tpl.hipoteses); }
  const from = p.encounters.find(x => x.id === q.from);
  if (from) { e.type = from.type; e.conduta = from.conduta; e.prescricao = clone(from.prescricao || []); e.exames = [...(from.exames || [])]; e.hipoteses = clone(from.hipoteses || []); e.antecedentes = from.antecedentes || ''; }
  const prev = [...p.encounters].sort((a, b) => b.date.localeCompare(a.date)).find(x => x.vitals?.altura);
  e.vitals.altura = prev?.vitals.altura || p.prenatal?.altura || '';
  if (e.type === 'prenatal' && !tpl && !from) { e.queixa = ''; }
  return e;
}

const CLR = {
  'Queixa principal': ['queixa'], 'História da doença atual / interrogatório': ['hda'], 'Antecedentes relevantes nesta consulta': ['antecedentes'],
  'Sinais vitais e antropometria': ['vitals.pa', 'vitals.fc', 'vitals.fr', 'vitals.temp', 'vitals.sat', 'vitals.peso', 'vitals.glic'],
  'Dados obstétricos': ['pn.au', 'pn.bcf', 'pn.mf', 'pn.edema', 'pn.apres', 'pn.proteinuria', 'pn.toque'], 'Exames e resultados (entram na ficha)': ['exResult'],
  'Exame físico': ['exameFisico'], 'Hipóteses diagnósticas (CID-10)': ['@cid'], 'Conduta / plano': ['conduta'], 'Prescrição': ['@meds'], 'Exames solicitados': ['@exams'], 'Retorno': ['retorno'],
};
const LIST = { '@cid': 'hipoteses', '@meds': 'prescricao', '@exams': 'exames' };

export function encounterView(view, [pid, eid], q) {
  const p = db.getPatient(pid); if (!p) { view.innerHTML = '<div class="empty">Paciente não encontrado.</div>'; return; }
  let e = eid === 'novo' ? draft(p, q) : p.encounters.find(x => x.id === eid);
  if (!e) { view.innerHTML = '<div class="empty">Consulta não encontrada. <a href="#/paciente/' + p.id + '">Voltar</a></div>'; return; }
  let saved = eid !== 'novo', dirty = false;
  e.pn ||= {}; e.vitals ||= {}; e.hipoteses ||= []; e.prescricao ||= []; e.exames ||= []; e.log ||= [];
  const persist = () => { if (!saved) { p.encounters.push(e); saved = true; history.replaceState(null, '', `#/consulta/${p.id}/${e.id}`); } db.savePatient(p); dirty = false; };
  const save = debounce(() => { persist(); const s = $('#sv', view); if (s) s.textContent = 'Salvo ✔'; }, 600);
  const touch = () => { dirty = true; const s = $('#sv', view); if (s) s.textContent = 'Salvando…'; save(); };
  const locked = () => e.status === 'finalizada';
  const bodyOf = () => { if (e.type === 'prenatal' && p.prenatal) { persist(); return fichaBody(p, e.id); } return encounterBody(p, e); };

  const render = () => {
    const isPN = e.type === 'prenatal', lk = locked();
    const prev = [...p.encounters].filter(x => x.id !== e.id).sort((a, b) => b.date.localeCompare(a.date));
    const last = prev[0];
    const macro = k => db.state.config.macros.find(m => m.k === k) ? `<button type="button" class="chip" data-ins="${k}">${esc(k === 'efn' ? 'exame normal' : k === 'pnef' ? 'exame normal (gestante)' : k === 'ginef' ? 'exame ginecológico normal' : k === 'nega' ? 'nega sintomas' : k === 'alarme' ? 'sinais de alarme' : k === 'retorno' ? 'retorno' : k === 'pnorient' ? 'orientações gestação' : k)}</button>` : '';
    const sec = (t, inner, ic = '') => { const clr = CLR[t] || []; return `<div class="sec fld"${clr.length ? ` data-clr='${JSON.stringify(clr)}'` : ''}>${t === 'Atendimento' ? '' : `<div class="fld-h"><label>${ic}${t}</label>${clr.length && !lk ? '<button type="button" class="clr" title="Apagar tudo o que foi escrito neste campo">Limpar</button>' : ''}</div>`}${inner}</div>`; };
    const open = (n, t, clearable = true) => `<section class="step"><div class="step-h"><span class="step-n">${n}</span><h3>${t}</h3>${clearable && !lk ? '<button type="button" class="clr-step" title="Apagar tudo o que foi escrito nesta etapa">Limpar etapa</button>' : ''}</div>`;
    const info = p.prenatal ? pnInfo(p.prenatal, e.date.slice(0, 10)) : null;
    const sel = (f, opts) => `<select data-f="${f}"><option value=""></option>${opts.map(o => `<option>${o}</option>`).join('')}</select>`;
    view.innerHTML = `<div class="row" style="margin-bottom:10px"><a class="btn sm" href="#/paciente/${p.id}">← ${esc(p.nome)}</a><h2 class="grow" style="margin:0">${isPN ? 'Consulta de pré-natal' : e.type === 'gineco' ? 'Consulta ginecológica' : 'Consulta médica'}</h2>${lk ? '<span class="badge gray">finalizada</span>' : '<button type="button" class="clr" id="clr-all" title="Apagar tudo o que foi escrito nesta consulta">Limpar tudo</button><span class="badge warn">rascunho</span>'}</div>
    ${lk ? `<div class="alert info">${icon('lock', 16)} Consulta finalizada em ${fmtDT(e.finalizadaEm || e.date)}. Para alterar, reabra a edição (a alteração fica registrada). <button class="btn sm" id="reopen">Reabrir edição</button></div>` : ''}
    <div class="cons"><fieldset style="border:0;padding:0;margin:0;min-width:0" ${lk ? 'disabled' : ''}><div id="main-col">
      ${open(1, 'Dados do atendimento', false)}${sec('Atendimento', `<div class="grid g3"><label class="f"><span>Data e hora</span><input type="datetime-local" data-f="date"></label><label class="f"><span>Tipo</span><select data-f="type"><option value="geral">Clínica geral</option><option value="gineco">Ginecologia</option><option value="prenatal">Pré-natal</option></select></label>
        <label class="f"><span>Aplicar modelo de consulta</span><select id="tpl"><option value="">Escolher modelo…</option>${CONSULT_TEMPLATES.filter(t => p.sexo === 'F' || t.tipo !== 'gineco').map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join('')}</select></label></div>
        ${isPN ? (info?.base ? `<div class="alert info">${icon('heart', 16)} <b>IG nesta data: ${fmtIG(info.igAt(e.date.slice(0, 10)))}</b> (${info.fonte}) · DPP ${info.dpp.toLocaleDateString('pt-BR')} · ${info.igAt(e.date.slice(0, 10)) < 98 ? '1º' : info.igAt(e.date.slice(0, 10)) < 196 ? '2º' : '3º'} trimestre</div>` : `<div class="alert warn">Informe a DUM na <a href="#/paciente/${p.id}?tab=prenatal">aba Pré-natal</a> para calcular a IG automaticamente.</div>`) : ''}`)}
      </section>${open(2, 'Queixa e história')}${sec('Queixa principal', '<input data-f="queixa" placeholder="Ex.: dor de cabeça há 3 dias / consulta de rotina pré-natal">', icon('stetho'))}
      ${sec('História da doença atual / interrogatório', `<textarea data-f="hda" rows="3"></textarea><div class="chips">${macro('nega')}<span class="hint">Dica: digite <kbd>;nega</kbd> + espaço para expandir atalhos</span></div>`)}
      ${sec('Antecedentes relevantes nesta consulta', '<textarea data-f="antecedentes" rows="2" placeholder="Alergias, comorbidades e medicações já ficam na ficha (painel ao lado)"></textarea>')}
      </section>${open(3, 'Exame')}${sec('Sinais vitais e antropometria', `<div class="vit"><label class="f"><span>PA (mmHg)</span><input data-f="vitals.pa" placeholder="120/80"></label><label class="f"><span>FC (bpm)</span><input data-f="vitals.fc" inputmode="numeric"></label><label class="f"><span>FR (irpm)</span><input data-f="vitals.fr" inputmode="numeric"></label><label class="f"><span>Temp (°C)</span><input data-f="vitals.temp" inputmode="decimal"></label><label class="f"><span>SpO₂ (%)</span><input data-f="vitals.sat" inputmode="numeric"></label><label class="f"><span>Peso (kg)</span><input data-f="vitals.peso" inputmode="decimal"></label><label class="f"><span>Altura (cm)</span><input data-f="vitals.altura" inputmode="numeric"></label><label class="f"><span>Glicemia capilar</span><input data-f="vitals.glic" inputmode="numeric"></label><div class="f"><span>IMC</span><b id="imc" style="display:block;padding:7px 0">—</b></div></div>`)}
      ${isPN ? sec('Dados obstétricos', `<div class="vit"><label class="f"><span>AU (cm)</span><input data-f="pn.au" inputmode="decimal"></label><label class="f"><span>BCF (bpm)</span><input data-f="pn.bcf" inputmode="numeric"></label><label class="f"><span>Mov. fetais</span>${sel('pn.mf', ['presentes', 'diminuidos', 'ausentes', 'ainda não percebe'])}</label><label class="f"><span>Edema</span>${sel('pn.edema', ['ausente', '+', '++', '+++'])}</label><label class="f"><span>Apresentação</span>${sel('pn.apres', ['cefálica', 'pélvica', 'córmica', 'indeterminada'])}</label><label class="f"><span>Proteinúria (fita)</span>${sel('pn.proteinuria', ['negativa', 'traços', '+', '++', '+++'])}</label><label class="f"><span>Toque / colo</span><input data-f="pn.toque" placeholder="se realizado"></label></div><div id="pn-al"></div>`, icon('heart')) : ''}
      ${isPN ? sec('Exames e resultados (entram na ficha)', '<textarea data-f="exResult" rows="3" placeholder="Ex.: MORFO 1º TRI - SEM ALTERAÇÕES&#10;TOTG: NORMAL"></textarea>', icon('flask')) : ''}
      ${sec('Exame físico', `<textarea data-f="exameFisico" rows="3"></textarea><div class="chips">${macro(isPN ? 'pnef' : e.type === 'gineco' ? 'ginef' : 'efn')}${e.type === 'gineco' ? macro('efn') : ''}</div>`)}
      </section>${open(4, 'Conclusão e plano')}${sec('Hipóteses diagnósticas (CID-10)', '<div id="cid"></div>')}
      ${sec('Conduta / plano', `<textarea data-f="conduta" rows="3"></textarea><div class="chips">${isPN ? macro('pnorient') : ''}${macro('alarme')}${macro('retorno')}</div>`)}
      ${sec('Prescrição', '<div id="meds"></div>', icon('pill'))}
      ${sec('Exames solicitados', '<div id="exams"></div>', icon('flask'))}
      ${sec('Retorno', `<input data-f="retorno" placeholder="Ex.: retorno em 15 dias com exames"><div class="chips">${[['7 dias', 7], ['15 dias', 15], ['30 dias', 30], ['3 meses', 90]].map(([t]) => `<button type="button" class="chip" data-ret="Retorno em ${t}.">${t}</button>`).join('')}${isPN && info?.base ? `<button type="button" class="chip" data-ret="Retorno em ${visitInterval(info.igAt(e.date.slice(0, 10))) / 7} semanas (${fmtDate(localDate(addDays(parseDate(e.date), visitInterval(info.igAt(e.date.slice(0, 10))))))}).">sugerido pela IG</button>` : ''}</div>`)}
      </section>
    </div></fieldset>
    <aside class="cons-side"><div class="card"><h3>${esc(p.nome)}</h3><div class="muted sm">${esc(ageText(p.nascimento))} · ${p.sexo === 'F' ? 'F' : p.sexo === 'M' ? 'M' : 'O'}</div>
      ${p.alergias ? `<div class="alert danger" style="margin:8px 0">⚠ <b>Alergias:</b> ${esc(p.alergias)}</div>` : '<div class="muted sm" style="margin:6px 0">Sem alergias registradas</div>'}
      ${p.comorbidades ? `<p class="sm"><b>Comorbidades:</b> ${esc(p.comorbidades)}</p>` : ''}${p.medsEmUso ? `<p class="sm"><b>Em uso:</b> ${esc(p.medsEmUso)}</p>` : ''}<a class="sm" href="#/paciente/${p.id}" target="_blank">Editar ficha ↗</a></div>
      ${last ? `<div class="card"><h3>Última consulta</h3><div class="sm"><b>${fmtDate(last.date)}</b> ${last.hipoteses?.length ? '— ' + esc(last.hipoteses.map(h => h.desc).join('; ')) : ''}</div><p class="sm muted">${esc((last.conduta || last.hda || '').slice(0, 160))}</p>${last.vitals?.pa ? `<p class="sm">PA ${esc(last.vitals.pa)} · Peso ${esc(last.vitals.peso || '—')} kg</p>` : ''}<button class="btn sm" id="copy-last" ${lk ? 'disabled' : ''}>${icon('copy', 15)} Copiar conduta e prescrição</button></div>
      <div class="card"><h3>Histórico</h3>${prev.slice(0, 6).map(x => `<a class="list-item sm" href="#/consulta/${p.id}/${x.id}" target="_blank"><span>${fmtDate(x.date)}</span><span class="muted grow">${esc((x.queixa || x.hipoteses?.[0]?.desc || '').slice(0, 30))}</span></a>`).join('')}</div>` : ''}
    </aside></div>
    <div class="actionbar"><span class="save-ind" id="sv">${saved ? 'Salvo ✔' : 'Nada digitado ainda'}</span><span class="grow"></span>
      <button class="btn" id="b-print">${icon('printer')} Imprimir consulta</button><button class="btn" data-doc="receita">${icon('pill')} Receita</button><button class="btn" data-doc="exames">${icon('flask')} Exames</button><button class="btn" data-doc="atestado">${icon('file')} Atestado</button><button class="btn" data-doc="encaminhamento">Encaminhar</button>
      ${lk ? '' : `<button class="btn pri" id="b-fin">${icon('check')} Finalizar consulta</button>`}</div>`;
    wire();
  };

  const filled = path => (LIST[path] ? e[LIST[path]].length > 0 : String(getPath(e, path) ?? '').trim() !== '');
  const wipe = path => { if (LIST[path]) e[LIST[path]].splice(0); else setPath(e, path, ''); };
  const clearSecs = async (secs, label) => {
    const used = [...new Set(secs.flatMap(x => JSON.parse(x.dataset.clr || '[]')))].filter(filled);
    if (!used.length) return toast('Nada para limpar aqui');
    const big = secs.length > 1 || used.some(x => LIST[x] || String(getPath(e, x)).length > 120);
    if (big && !(await confirmBox(`${label}? Tudo o que foi escrito será apagado.`, 'Limpar', true))) return;
    const y = window.scrollY; used.forEach(wipe); touch(); render(); window.scrollTo(0, y); toast('Limpo');
  };
  const anyFilled = f => JSON.parse(f.dataset.clr).some(filled);
  const updClr = () => {
    const main = $('#main-col', view); if (!main) return;
    $$('.fld[data-clr]', main).forEach(f => f.querySelector('.clr')?.classList.toggle('off', !anyFilled(f)));
    $$('.step', main).forEach(st => st.querySelector('.clr-step')?.classList.toggle('off', !$$('.fld[data-clr]', st).some(anyFilled)));
    $('#clr-all', view)?.classList.toggle('off', !$$('.fld[data-clr]', main).some(anyFilled));
  };
  const grow = ta => { ta.style.height = 'auto'; ta.style.height = Math.max(64, ta.scrollHeight + 2) + 'px'; };

  const wire = () => {
    const main = $('#main-col', view);
    bindForm(main, e, (path, v) => {
      if (path === 'type') { touch(); return render(); }
      if (path === 'date' && e.type === 'prenatal') { touch(); return render(); }
      if (path.startsWith('vitals.')) updImc(); if (path.startsWith('pn.') || path === 'vitals.pa') updPN(); touch();
    });
    $('#cid', main).append(cidEditor(e.hipoteses, touch)); $('#meds', main).append(medsEditor(e.prescricao, touch)); $('#exams', main).append(examsEditor(e.exames, touch));
    const updImc = () => { const v = imc(e.vitals.peso, e.vitals.altura); $('#imc', main).textContent = v ? `${v} (${imcClass(v)})` : '—'; };
    const updPN = () => { const box = $('#pn-al', main); if (!box || !p.prenatal) return; const i = pnInfo(p.prenatal, e.date.slice(0, 10)); box.innerHTML = pnAlerts(e, i.igAt(e.date.slice(0, 10))).map(a => `<div class="alert ${a.l}">${icon('alert', 16)} ${esc(a.t)}</div>`).join(''); };
    updImc(); updPN();
    $$('textarea', main).forEach(ta => { grow(ta); ta.addEventListener('input', () => grow(ta)); });
    updClr(); ['input', 'change', 'keyup', 'click'].forEach(t => main.addEventListener(t, () => setTimeout(updClr, 0)));
    $('#clr-all', view)?.addEventListener('click', () => clearSecs($$('.fld[data-clr]', main), 'Limpar toda a consulta'));
    main.addEventListener('click', ev => {
      const cb = ev.target.closest('.clr'); if (cb) return clearSecs([cb.closest('.fld')], 'Limpar este campo');
      const cs = ev.target.closest('.clr-step'); if (cs) return clearSecs($$('.fld[data-clr]', cs.closest('.step')), 'Limpar esta etapa');
      const ins = ev.target.closest('[data-ins]'); if (ins) { const m = db.state.config.macros.find(x => x.k === ins.dataset.ins); const ta = ins.closest('.sec').querySelector('textarea'); if (m && ta) { ta.value += (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + m.v; ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); } }
      const rt = ev.target.closest('[data-ret]'); if (rt) { const inp = $('[data-f="retorno"]', main); inp.value = rt.dataset.ret; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    });
    $('#tpl', main).onchange = async ev => {
      const t = CONSULT_TEMPLATES.find(x => x.id === ev.target.value); if (!t) return;
      if ((e.hda || e.conduta || e.queixa) && !(await confirmBox('Aplicar o modelo vai substituir queixa, HDA, exame físico e conduta atuais. Continuar?', 'Aplicar'))) { ev.target.value = ''; return; }
      for (const k of ['queixa', 'hda', 'antecedentes', 'exameFisico', 'conduta']) if (t[k] !== undefined) e[k] = expand(t[k]);
      if (t.hipoteses) t.hipoteses.forEach(h => { if (!e.hipoteses.some(x => x.cid === h.cid)) e.hipoteses.push(clone(h)); }); touch(); render();
    };
    $('#reopen', view)?.addEventListener('click', () => { e.status = 'rascunho'; e.log.push({ at: nowISO(), acao: 'reaberta para edição' }); persist(); render(); });
    $('#copy-last', view)?.addEventListener('click', () => {
      const last = [...p.encounters].filter(x => x.id !== e.id).sort((a, b) => b.date.localeCompare(a.date))[0]; if (!last) return;
      e.conduta = last.conduta || e.conduta; e.prescricao = clone(last.prescricao || []); e.exames = [...(last.exames || [])]; e.hipoteses = clone(last.hipoteses || []); touch(); render(); toast('Conduta e prescrição copiadas da última consulta');
    });
    $('#b-print', view).onclick = () => { if (dirty) persist(); previewModal({ title: e.type === 'prenatal' ? 'Imprimir consulta (ficha de pré-natal)' : 'Imprimir consulta', bodyFn: bodyOf }); };
    $$('[data-doc]', view).forEach(b => b.onclick = () => { persist(); go(`#/doc/${p.id}/novo?tipo=${b.dataset.doc}&enc=${e.id}`); });
    $('#b-fin', view)?.addEventListener('click', () => {
      if (!e.queixa && !e.hda && !e.conduta && !e.hipoteses.length) return toast('Preencha ao menos queixa, HDA, hipótese ou conduta antes de finalizar', 'err');
      if (e.type === 'prenatal' && p.prenatal) { const pn = p.prenatal; e.snap = { gs: pn.tipagem || '', toxo: pn.exames?.toxo1?.res || '', planejada: pn.planejada || '', vac: Object.fromEntries(Object.entries(pn.vacinas || {}).filter(([, v]) => v.ok || v.obs).map(([k, v]) => [k, v.ok ? 'OK' + (v.data ? ' ' + v.data.slice(8) + '/' + v.data.slice(5, 7) : '') : v.obs])) }; }
      e.status = 'finalizada'; e.finalizadaEm = nowISO(); e.log.push({ at: nowISO(), acao: 'finalizada' }); persist(); render(); toast('Consulta finalizada');
      previewModal({ title: 'Consulta finalizada — imprimir para assinatura', bodyFn: bodyOf });
      if (e.type === 'prenatal' && p.prenatal) exportarFicha(p);
    });
  };
  const key = ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'p') { ev.preventDefault(); $('#b-print', view)?.click(); } };
  document.addEventListener('keydown', key);
  render();
  return () => { document.removeEventListener('keydown', key); if (dirty) persist(); };
}
