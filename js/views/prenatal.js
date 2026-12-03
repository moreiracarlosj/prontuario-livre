// Aba de pré-natal: dados da gestação, IG/DPP automáticos, consultas, gráficos, exames, vacinas.
import { $, esc, icon, fmtDate, bindForm, debounce, confirmBox, toast, todayStr, addDays, localDate, parseDate } from '../util.js';
import * as db from '../db.js';
import { PN_EXAMES, PN_VACINAS, PN_RISCO } from '../data.js';
import { pnInfo, fmtIG, imc, imcClass, ganhoRec, num, pnAlerts, visitInterval } from '../clinical.js';
import { lineChart } from '../components.js';
import { go } from '../actions.js';
import { previewModal } from '../paper.js';
import { prenatalSummaryBody } from '../docs.js';
import { fichaBody, exportarFicha, baixarFicha } from '../ficha.js';

export function pnVisits(p) { return p.encounters.filter(e => e.type === 'prenatal').sort((a, b) => a.date.localeCompare(b.date)); }

export function renderPrenatal(t, p) {
  const pn = p.prenatal;
  t.innerHTML = `<div id="pn-strip"></div><div id="pn-alerts"></div>
  <div class="card"><div class="card-h">${icon('calendar')}<h3>Consultas de pré-natal</h3><button class="btn pri right" id="pn-new">${icon('plus')} Nova consulta pré-natal</button><button class="btn" id="pn-ficha">${icon('printer')} Ficha completa</button><button class="btn" id="pn-drive">${icon('cloud')} Salvar no Drive</button><button class="btn" id="pn-doc">${icon('download')} Baixar .doc</button><button class="btn" id="pn-print">Resumo</button></div><div id="pn-visits"></div></div>
  <div class="grid g2" id="pn-charts"></div>
  <details class="card" open><summary class="card-h" style="cursor:pointer"><h3>Dados da gestação</h3></summary><div id="pn-form"></div></details>
  <details class="card"><summary class="card-h" style="cursor:pointer"><h3>Exames de rotina por trimestre</h3></summary><div id="pn-exams"></div></details>
  <details class="card"><summary class="card-h" style="cursor:pointer"><h3>Vacinas e suplementação</h3></summary><div id="pn-vac"></div></details>
  <details class="card"><summary class="card-h" style="cursor:pointer"><h3>Desfecho / puerpério</h3></summary><div id="pn-end"></div></details>
  <p class="hint">Referências: calendário e exames baseados nas recomendações do Ministério da Saúde para pré-natal de risco habitual. Confira sempre o protocolo vigente do seu serviço. Os alertas são auxiliares e não substituem o julgamento clínico.</p>`;

  const redraw = () => { strip(); visits(); charts(); };
  const strip = () => {
    const i = pnInfo(pn); const vs = pnVisits(p); const last = vs.at(-1);
    const bmi = imc(pn.pesoPre, pn.altura); const rec = ganhoRec(bmi);
    const lastPeso = [...vs].reverse().map(e => num(e.vitals?.peso)).find(x => x != null); const ganho = lastPeso != null && num(pn.pesoPre) != null ? +(lastPeso - num(pn.pesoPre)).toFixed(1) : null;
    let next = '—'; if (last && i.base) { const ig = i.igAt(last.date.slice(0, 10)); next = localDate(addDays(parseDate(last.date), visitInterval(ig))); next = fmtDate(next); }
    $('#pn-strip', t).innerHTML = `<div class="pn-strip"><div class="stat"><span>IG hoje</span><b>${fmtIG(i.igHoje)}</b></div><div class="stat"><span>DPP (${i.fonte})</span><b>${i.dpp ? i.dpp.toLocaleDateString('pt-BR') : '—'}</b></div><div class="stat"><span>Trimestre</span><b>${i.tri ? i.tri + 'º' : '—'}</b></div><div class="stat"><span>Risco</span><b>${pn.risco === 'alto' ? '<span style="color:var(--dan)">Alto</span>' : 'Habitual'}</b></div>
    <div class="stat"><span>IMC pré-gest.</span><b>${bmi ?? '—'}</b><span style="text-transform:none">${imcClass(bmi)}</span></div><div class="stat"><span>Ganho de peso</span><b>${ganho != null ? ganho + ' kg' : '—'}</b>${rec ? `<span style="text-transform:none">meta total ${rec.min}–${rec.max} kg</span>` : ''}</div><div class="stat"><span>Próx. consulta (sugestão)</span><b style="font-size:1.1rem">${next}</b></div></div>`;
    const al = []; if (i.discr?.excede) al.push({ l: 'warn', t: `Diferença de ${i.discr.dias} dias entre IG pela DUM e pela USG (limite ${i.discr.lim} d para essa IG): considere adotar a DPP da USG${pn.usarUsg ? '' : ' (marque "Usar IG da USG")'}.` });
    if (!pn.dum && !pn.usgData) al.push({ l: 'info', t: 'Informe a DUM (ou os dados da USG) para calcular IG e DPP automaticamente.' });
    if (last) pnAlerts(last, i.igAt(last.date.slice(0, 10))).forEach(a => al.push({ ...a, t: 'Última consulta: ' + a.t }));
    $('#pn-alerts', t).innerHTML = al.map(a => `<div class="alert ${a.l}">${icon(a.l === 'info' ? 'help' : 'alert', 16)} ${esc(a.t)}</div>`).join('');
  };
  const visits = () => {
    const i = pnInfo(pn); const vs = pnVisits(p);
    $('#pn-visits', t).innerHTML = vs.length ? `<div style="overflow:auto"><table class="tbl"><thead><tr><th>Data</th><th>IG</th><th>Peso</th><th>PA</th><th>AU</th><th>BCF</th><th>MF</th><th>Edema</th><th>Conduta</th><th></th></tr></thead><tbody>${[...vs].reverse().map(e => { const n = e.pn || {}, v = e.vitals || {}, ig = i.igAt(e.date.slice(0, 10)); const al = pnAlerts(e, ig).length;
      return `<tr class="click" data-id="${e.id}"><td>${fmtDate(e.date)}</td><td>${fmtIG(ig)}</td><td>${esc(v.peso || '')}</td><td>${esc(v.pa || '')}</td><td>${esc(n.au || '')}</td><td>${esc(n.bcf || '')}</td><td>${esc(n.mf || '')}</td><td>${esc(n.edema || '')}</td><td>${esc((e.conduta || '').slice(0, 60))}</td><td>${al ? '<span class="badge warn">alerta</span>' : ''}${e.status !== 'finalizada' ? ' <span class="badge gray">rascunho</span>' : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Nenhuma consulta de pré-natal registrada. Clique em “Nova consulta pré-natal”.</div>';
  };
  const weightCard = (pre, wt, pts, bandW, rec) => {
    if (pre != null) {
      const ys = wt.map(a => a.y), hi = Math.max(20, Math.ceil(Math.max(...ys, rec?.max ?? 0) + 2)), lo = Math.min(-2, Math.floor(Math.min(...ys, 0) - 1));
      return `<h3>Ganho de peso</h3>${wt.length ? lineChart({ points: wt, band: bandW, xd: [0, 42], yd: [lo, hi], xl: 'IG (semanas)', yl: 'Ganho (kg)' }) : '<p class="muted">Nenhuma consulta com peso registrado.</p>'}<p class="hint">Faixa orientativa (IOM) distribuída ao longo da gestação${rec ? `: ${rec.min}–${rec.max} kg no total para IMC ${rec.cls.toLowerCase()}` : ' (informe a altura para ver a faixa)'}.</p>`;
    }
    if (!pts.length) return '<h3>Ganho de peso</h3><p class="muted">Nenhuma consulta com peso registrado. Informe também o peso pré-gestacional para ver o ganho e a faixa recomendada.</p>';
    const ys = pts.map(a => a.y);
    return `<h3>Peso materno</h3>${lineChart({ points: pts, xd: [0, 42], yd: [Math.floor(Math.min(...ys) - 5), Math.ceil(Math.max(...ys) + 5)], xl: 'IG (semanas)', yl: 'Peso (kg)' })}<p class="hint">Mostrando o peso medido em cada consulta. Informe o <b>peso pré-gestacional</b> e a <b>altura</b> (acima, em “Dados da gestação”) para ver o ganho de peso e a faixa IOM.</p>`;
  };
  const charts = () => {
    const i = pnInfo(pn), vs = pnVisits(p); if (!i.base) { $('#pn-charts', t).innerHTML = '<div class="card" style="grid-column:1/-1"><p class="muted" style="margin:0">Informe a <b>DUM</b> (ou os dados da USG de datação) em “Dados da gestação” para ver os gráficos de altura uterina e de peso.</p></div>'; return; }
    const au = vs.map(e => ({ x: i.igAt(e.date.slice(0, 10)) / 7, y: num(e.pn?.au) })).filter(a => a.y != null && a.x >= 8 && a.x <= 44).sort((a, b) => a.x - b.x);
    const bmi = imc(pn.pesoPre, pn.altura), rec = ganhoRec(bmi), pre = num(pn.pesoPre);
    const pts = vs.map(e => ({ x: i.igAt(e.date.slice(0, 10)) / 7, y: num(e.vitals?.peso) })).filter(a => a.y != null && a.x >= 0 && a.x <= 44).sort((a, b) => a.x - b.x);
    const wt = pre != null ? pts.map(a => ({ x: a.x, y: +(a.y - pre).toFixed(1) })) : [];
    const f = w => (w <= 13 ? 0.12 * (w / 13) : 0.12 + 0.88 * ((w - 13) / 27));
    const bandW = rec ? [0, 13, 20, 27, 34, 40].map(x => ({ x, lo: +(rec.min * f(x)).toFixed(2), hi: +(rec.max * f(x)).toFixed(2) })) : null;
    $('#pn-charts', t).innerHTML = `<div class="card"><h3>Altura uterina × IG</h3>${lineChart({ points: au, ref: [{ x: 16, y: 16 }, { x: 40, y: 40 }], band: [20, 34].map(x => ({ x, lo: x - 2, hi: x + 2 })), xd: [12, 42], yd: [10, 44], xl: 'IG (semanas)', yl: 'AU (cm)' })}<p class="hint">Faixa sombreada: IG ± 2 cm (regra prática entre 20 e 34 semanas).</p></div>
    <div class="card">${weightCard(pre, wt, pts, bandW, rec)}</div>`;
  };

  // Formulário
  const sel = (path, opts) => `<select data-f="${path}"><option value=""></option>${opts.map(o => `<option>${o}</option>`).join('')}</select>`;
  $('#pn-form', t).innerHTML = `<div class="grid g4"><label class="f"><span>DUM</span><input type="date" data-f="dum"></label><label class="f"><span>Data da USG de datação</span><input type="date" data-f="usgData"></label><label class="f"><span>IG na USG (sem)</span><input type="number" min="0" max="42" data-f="usgSem"></label><label class="f"><span>IG na USG (dias)</span><input type="number" min="0" max="6" data-f="usgDias"></label></div>
  <label class="row" style="margin:8px 0"><input type="checkbox" data-f="usarUsg"> <span>Usar IG/DPP da USG (DUM incerta ou discordante)</span></label>
  <div class="grid g6"><label class="f"><span>Gestações</span><input data-f="g" inputmode="numeric"></label><label class="f"><span>Partos</span><input data-f="p" inputmode="numeric"></label><label class="f"><span>Abortos</span><input data-f="a" inputmode="numeric"></label><label class="f"><span>Cesáreas</span><input data-f="cesareas" inputmode="numeric"></label><label class="f"><span>Tipagem / Rh</span>${sel('tipagem', ['A positivo', 'A negativo', 'B positivo', 'B negativo', 'AB positivo', 'AB negativo', 'O positivo', 'O negativo'])}</label><label class="f"><span>Risco</span><select data-f="risco"><option value="habitual">Habitual</option><option value="alto">Alto risco</option></select></label></div>
  <div class="grid g4" style="margin-top:8px"><label class="f"><span>Peso pré-gestacional (kg)</span><input data-f="pesoPre" inputmode="decimal"></label><label class="f"><span>Altura (cm)</span><input data-f="altura" inputmode="numeric"></label></div>
  <h4 style="margin-top:12px">Fatores de risco / intercorrências</h4><div class="risk-grid">${PN_RISCO.map((r, k) => `<label><input type="checkbox" data-risk="${k}"> ${esc(r)}</label>`).join('')}</div>
  <div class="grid g3" style="margin-top:8px"><label class="f"><span>Procedência</span><input data-f="procedencia"></label><label class="f"><span>Residência</span><input data-f="residencia"></label><label class="f"><span>Parceria</span><input data-f="parceria"></label><label class="f" style="grid-column:1/-1"><span>Motivo do encaminhamento (alto risco)</span><input data-f="motivoEnc"></label><label class="f"><span>Em uso de</span><input data-f="emUso"></label><label class="f"><span>Gestação planejada</span><select data-f="planejada"><option value=""></option><option>SIM</option><option>NÃO</option></select></label></div>
  <label class="f" style="margin-top:8px"><span>Antecedentes obstétricos e observações</span><textarea data-f="antObst" rows="3" placeholder="Ex.: G1 parto normal 2019 a termo; G2 aborto 8 sem 2021…"></textarea></label>`;
  const save = debounce(() => { db.savePatient(p); }, 500);
  bindForm($('#pn-form', t), pn, () => { save(); redraw(); });
  (pn.fatoresRisco ||= []);
  t.querySelectorAll('[data-risk]').forEach(cb => { const r = PN_RISCO[+cb.dataset.risk]; cb.checked = pn.fatoresRisco.includes(r); cb.onchange = () => { pn.fatoresRisco = cb.checked ? [...pn.fatoresRisco, r] : pn.fatoresRisco.filter(x => x !== r); if (pn.fatoresRisco.length && pn.risco === 'habitual') { pn.risco = 'alto'; $('[data-f="risco"]', t).value = 'alto'; toast('Fatores de risco marcados: risco alterado para ALTO (revise)'); } save(); redraw(); }; });

  // Exames por trimestre
  const examsHtml = () => { const cur = pnInfo(pn).tri; return [1, 2, 3].map(tr => `<h4 style="margin:10px 0 4px">${tr}º trimestre ${cur === tr ? '<span class="badge">atual</span>' : ''}</h4>${PN_EXAMES.filter(x => x.t === tr).map(x => { const v = (pn.exames[x.k] ||= {}); return `<div class="chk-row"><input type="checkbox" data-ex="${x.k}" ${v.ok ? 'checked' : ''}><span>${esc(x.n)}</span><input type="date" data-ex-d="${x.k}" value="${esc(v.data || '')}"><input data-ex-r="${x.k}" placeholder="Resultado" value="${esc(v.res || '')}"></div>`; }).join('')}`).join(''); };
  $('#pn-exams', t).innerHTML = examsHtml();
  $('#pn-exams', t).addEventListener('input', e => { const k = e.target.dataset.ex || e.target.dataset.exD || e.target.dataset.exR; if (!k) return; const v = pn.exames[k]; if (e.target.dataset.ex) v.ok = e.target.checked; else if (e.target.dataset.exD) { v.data = e.target.value; if (v.data) { v.ok = true; $(`[data-ex="${k}"]`, t).checked = true; } } else v.res = e.target.value; save(); });
  $('#pn-vac', t).innerHTML = PN_VACINAS.map(x => { const v = (pn.vacinas[x.k] ||= {}); return `<div class="chk-row" style="grid-template-columns:auto 1fr 130px"><input type="checkbox" data-vk="${x.k}" ${v.ok ? 'checked' : ''}><span>${esc(x.n)}</span><input type="date" data-vd="${x.k}" value="${esc(v.data || '')}"></div>`; }).join('') + `<p class="hint">Suplementação: use os favoritos de medicamentos (ácido fólico, sulfato ferroso, cálcio, AAS) na prescrição da consulta.</p>`;
  $('#pn-vac', t).addEventListener('input', e => { const k = e.target.dataset.vk || e.target.dataset.vd; if (!k) return; const v = pn.vacinas[k]; if (e.target.dataset.vk) v.ok = e.target.checked; else { v.data = e.target.value; if (v.data) { v.ok = true; $(`[data-vk="${k}"]`, t).checked = true; } } save(); });

  const endDraw = () => {
    const d = pn.desfecho ||= {};
    $('#pn-end', t).innerHTML = `<div class="grid g4"><label class="f"><span>Data do desfecho</span><input type="date" data-f="desfecho.data"></label><label class="f"><span>Tipo</span><select data-f="desfecho.tipo"><option value=""></option><option>Parto vaginal</option><option>Cesárea</option><option>Fórceps</option><option>Aborto</option><option>Outro</option></select></label><label class="f"><span>Peso do RN (g)</span><input data-f="desfecho.pesoRN"></label><label class="f"><span>Apgar 1' / 5'</span><input data-f="desfecho.apgar"></label></div>
    <label class="f" style="margin-top:8px"><span>Observações (intercorrências, puerpério, aleitamento)</span><textarea data-f="desfecho.obs" rows="2"></textarea></label>
    <div class="row" style="margin-top:8px"><button class="btn ${pn.encerrada ? '' : 'pri'}" id="pn-close">${pn.encerrada ? 'Reabrir acompanhamento' : 'Encerrar acompanhamento'}</button>${pn.encerrada ? '<span class="badge gray">Encerrado</span>' : ''}</div>`;
    bindForm($('#pn-end', t), pn, () => save());
    $('#pn-close', t).onclick = () => { pn.encerrada = !pn.encerrada; db.savePatient(p); toast(pn.encerrada ? 'Acompanhamento encerrado' : 'Acompanhamento reaberto'); endDraw(); };
  };
  endDraw();

  $('#pn-new', t).onclick = () => go(`#/consulta/${p.id}/novo?tipo=prenatal`);
  $('#pn-ficha', t).onclick = () => previewModal({ title: 'Ficha de pré-natal (todas as consultas)', bodyFn: () => fichaBody(p) });
  $('#pn-drive', t).onclick = () => exportarFicha(p); $('#pn-doc', t).onclick = () => baixarFicha(p);
  $('#pn-print', t).onclick = () => previewModal({ title: 'Resumo do pré-natal', bodyFn: () => prenatalSummaryBody(p, pnVisits(p)) });
  $('#pn-visits', t).onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) go(`#/consulta/${p.id}/${tr.dataset.id}`); };
  redraw();
  return () => save.flush();
}
