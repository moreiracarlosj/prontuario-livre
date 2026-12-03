// "Ficha de pré-natal": mesmo formato dos documentos que o serviço já usa
// (cabeçalho da gestante + blocos "nª CONSULTA" empilhados). Usada para imprimir e exportar ao Drive.
import { esc, fmtDate, parseDate, ageText, diffDays } from './util.js';
import { state } from './db.js';
import { pnInfo, imc, num } from './clinical.js';
import { exportDocToDrive, isConnected } from './sync.js';
import { toast, downloadFile } from './util.js';

const cfgUp = () => state.config.settings?.fichaUpper !== false;
const up = s => (cfgUp() ? String(s ?? '').toUpperCase() : String(s ?? ''));
const E = s => esc(up(s));
const short = s => { const d = parseDate(s); return d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : ''; };
const full = s => { const d = parseDate(s); return d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : ''; };
const sd = days => (days == null || days < 0 ? 'S + D' : `${Math.floor(days / 7)}S + ${days % 7}D`);
export const pnVisitsOf = p => p.encounters.filter(e => e.type === 'prenatal').sort((a, b) => a.date.localeCompare(b.date));
const row = (label, val) => `<p style="margin:0 0 3pt"><b>${label}</b> ${val ?? ''}</p>`;
const blank = '<p style="margin:0;font-size:5pt;line-height:5pt">&nbsp;</p>';
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);

export function fichaTitulo(p) {
  const pr = state.config.profile, t = state.config.settings?.fichaTitulo;
  const risco = p.prenatal?.risco === 'alto' ? 'DE ALTO RISCO' : 'DE RISCO HABITUAL';
  const base = t ? t.replace(/\{\{risco\}\}/g, risco).replace(/\{\{servico\}\}/g, pr.servico || '') : `PRÉ-NATAL ${risco} ${pr.servico || ''}`;
  return E(base.trim());
}

export function fichaHeader(p) {
  const pn = p.prenatal || {};
  return `<p style="margin:0 0 6pt;font-size:12pt"><b>${fichaTitulo(p)}</b></p>${blank}
  ${row('NOME:', E(p.nome))}${row('CARTÃO SUS:', esc(p.cns || ''))}${row('IDADE:', esc(ageText(p.nascimento).replace(' anos', '')))}
  ${row('PROCEDÊNCIA:', E(pn.procedencia || ''))}${row('RESIDÊNCIA:', E(pn.residencia || p.endereco || ''))}${row('PARCERIA:', E(pn.parceria || ''))}
  ${row('MOTIVO DO ENCAMINHAMENTO:', E(pn.motivoEnc || ''))}${blank}${row('EM USO DE', E(pn.emUso || p.medsEmUso || ''))}`;
}

function hppDefault(p) {
  const bits = [p.comorbidades && `COMORBIDADES: ${p.comorbidades}`, p.medsEmUso && `USO DE: ${p.medsEmUso}`, p.alergias && `ALERGIAS: ${p.alergias}`].filter(Boolean);
  return bits.length ? bits.join('; ') : 'NEGA COMORBIDADES, USO DE MEDICAMENTOS, ALERGIAS E VÍCIOS.';
}

export function fichaConsulta(p, e, n) {
  const pn = p.prenatal || {}, d = e.date.slice(0, 10), info = pnInfo(pn, d), v = e.vitals || {}, x = e.pn || {};
  const igUs = e.snap?.igUs ?? (info.usgDum ? diffDays(info.usgDum, parseDate(d)) : null), igDum = e.snap?.igDum ?? (info.dum ? diffDays(info.dum, parseDate(d)) : null);
  const gpa = `G${esc(pn.g || '')}P${esc(pn.p || '')}${pn.a ? 'A' + esc(pn.a) : ''}`;
  const igTxt = `${gpa}. IG: ${igUs != null ? sd(igUs) : sd(info.igAt(d))} ${info.usgDum ? `(US ${short(pn.usgData)} COM ${esc(pn.usgSem)}+${esc(pn.usgDias || 0)})` : '(US COM)'} IG: ${igDum != null ? sd(igDum) : 'S + D'} ${info.dum ? `(DUM ${short(pn.dum)})` : '(DUM)'}`;
  const sn = e.snap; const vac = k => { if (sn) return E(sn.vac?.[k] || ''); const t = pn.vacinas?.[k] || {}; return E(t.ok ? 'OK' + (t.data ? ' ' + short(t.data) : '') : (t.obs || '')); };
  const exLines = lines(e.exResult).length || e.imported ? lines(e.exResult) : PN_EX_RES(pn, d);
  const im = v.peso && v.altura ? imc(v.peso, v.altura) : null;
  const edema = x.edema === 'ausente' || !x.edema ? 'SEM EDEMA DE MMII' : `EDEMA DE MMII ${x.edema}`;
  const cd = [...lines(e.conduta)];
  if (!cd.some(l => /^ORIENT/i.test(l))) cd.unshift('ORIENTO');
  if (e.prescricao?.some(i => i.nome)) cd.push('PRESCRIÇÃO: ' + e.prescricao.filter(i => i.nome).map(i => (i.acao ? i.acao + ' ' : '') + i.nome).join('; '));
  if (e.exames?.length) cd.push('SOLICITO: ' + e.exames.join('; '));
  if (e.retorno) cd.push(e.retorno.replace(/\.$/, ''));
  const hd = (e.hipoteses || []).map(h => h.desc);
  return `<p style="margin:0;${n > 1 ? 'page-break-before:always;' : ''}font-size:5pt">&nbsp;</p><p style="margin:0 0 3pt"><b>${n}ª CONSULTA</b> &nbsp;<b>${full(d)}</b></p>${blank}
  <p style="margin:0 0 3pt"><b>${igTxt.replace(/(\(US|\(DUM)/g, '<span>$1')}</b></p>
  ${row('GS RH:', E(sn ? sn.gs : pn.tipagem || ''))}${row('TOXOPLASMOSE:', E(sn ? sn.toxo : pn.exames?.toxo1?.res || ''))}${row('GESTAÇÃO PLANEJADA:', E(sn ? sn.planejada : pn.planejada || ''))}
  <p style="margin:0 0 3pt">———————————</p>${row('VACINAS:', '')}${row('HEP B:', vac('hepb'))}${row('DTPA:', vac('dtpa'))}${row('INFLUENZA:', vac('influenza'))}${row('COVID-19:', vac('covid'))}${row('VSR:', vac('vsr'))}
  <p style="margin:0 0 3pt">————————————</p>${row('EXAMES:', '')}${exLines.map(l => `<p style="margin:0 0 3pt"><b>${E(l)}</b></p>`).join('')}${blank}
  ${row('HPP:', E(e.antecedentes || hppDefault(p)))}${blank}${row('QUEIXAS:', E(e.queixa || ''))}${blank}
  ${row('EF:', E(e.exameFisico || 'BEG, HIDRATADA, CORADA.'))}
  <p style="margin:0 0 3pt">${E(`P: ${v.peso ? v.peso + ' KG' : 'KG'}  H: ${v.altura || ''}  IMC: ${im || ''}`)}</p>
  <p style="margin:0 0 3pt">${E(`PA: ${v.pa ? v.pa.replace('/', ' X ') : 'X'} MMHG`)}</p>
  <p style="margin:0 0 3pt">${E(`ABDOME NORMOTENSO, GRAVÍDICO. UF: ${x.au || ''}CM  BCF: ${x.bcf || ''}BPM, SEM DESACELERAÇÕES AO SONAR.`)}</p>
  <p style="margin:0 0 3pt">${E(`TV: ${x.toque || 'NR'}`)}</p><p style="margin:0 0 3pt">${E(edema)}</p>${blank}
  ${row('HD:', E(hd[0] || ''))}${hd.slice(1).map(h => `<p style="margin:0 0 3pt;padding-left:24pt">${E(h)}</p>`).join('')}${blank}
  ${row('CD:', E(cd[0]))}${cd.slice(1).map(l => `<p style="margin:0 0 3pt;padding-left:24pt">${E(l)}</p>`).join('')}`;
}
const PN_EX_RES = (pn, d) => Object.entries(pn.exames || {}).filter(([, v]) => v.res && (!v.data || v.data <= d)).map(([k, v]) => `${k.replace(/\d$/, '').toUpperCase()}: ${v.res}${v.data ? ' (' + short(v.data) + ')' : ''}`);

// onlyId: imprime só uma consulta (a recém-finalizada); sem onlyId: ficha completa
export function fichaBody(p, onlyId) {
  const vs = pnVisitsOf(p); const list = onlyId ? vs.filter(e => e.id === onlyId) : vs;
  return '<div style="font-size:10pt">' + fichaHeader(p) + list.map(e => fichaConsulta(p, e, vs.indexOf(e) + 1)).join('') + '</div>';
}
// Documento HTML autônomo (vira Google Doc no Drive / arquivo .doc para baixar)
export const fichaDocumento = p => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.nome)}</title></head><body style="font-family:Arial,sans-serif;font-size:11pt">${fichaBody(p)}</body></html>`;

export async function exportarFicha(p, { quiet = false } = {}) {
  try {
    if (!isConnected()) { if (!quiet) toast('Drive não conectado: use “Baixar .doc” ou conecte em Configurações', 'err'); return null; }
    const url = await exportDocToDrive(p.id, p.nome.trim(), fichaDocumento(p)); toast('Ficha salva no Google Drive (pasta Prontuário Livre / Pré-natal)'); return url;
  } catch (e) { toast(e.message || 'Falha ao exportar para o Drive', 'err'); return null; }
}
export const baixarFicha = p => { downloadFile(`${p.nome.trim().replace(/[^\w\- ]+/g, '')} - pre-natal.doc`, fichaDocumento(p), 'application/msword'); };
