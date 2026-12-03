// Cálculos clínicos: IMC, idade gestacional, DPP, ganho de peso, alertas do pré-natal.
import { parseDate, diffDays, addDays, localDate, todayStr } from './util.js';

export const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
export function imc(peso, altura) {
  const p = num(peso); let a = num(altura); if (!p || !a) return null; if (a > 3) a /= 100;
  return +(p / (a * a)).toFixed(1);
}
export function imcClass(v) {
  if (v == null) return ''; if (v < 18.5) return 'Baixo peso'; if (v < 25) return 'Eutrófico'; if (v < 30) return 'Sobrepeso';
  if (v < 35) return 'Obesidade I'; if (v < 40) return 'Obesidade II'; return 'Obesidade III';
}
export const parsePA = s => { const m = String(s || '').match(/(\d{2,3})\s*[x\/]\s*(\d{2,3})/i); return m ? { s: +m[1], d: +m[2] } : null; };
export const fmtIG = d => (d == null || isNaN(d) || d < 0 ? '—' : `${Math.floor(d / 7)}s ${d % 7}d`);

// Limites ACOG para trocar a DUM pela IG ultrassonográfica
export function discrepLimit(igDays) { const w = igDays / 7; if (w < 9) return 5; if (w < 16) return 7; if (w < 22) return 10; if (w < 28) return 14; return 21; }

export function pnInfo(pn, ref = todayStr()) {
  if (!pn) return null;
  const dum = pn.dum ? parseDate(pn.dum) : null;
  const sem = parseInt(pn.usgSem, 10), dd = parseInt(pn.usgDias, 10) || 0;
  const usgIg = !isNaN(sem) && pn.usgData ? sem * 7 + dd : null;
  const usgDum = usgIg != null ? addDays(parseDate(pn.usgData), -usgIg) : null;
  const usarUsg = (pn.usarUsg || !dum) && usgDum;
  const base = usarUsg ? usgDum : dum;
  let discr = null;
  if (dum && usgDum) { const igDumNaUsg = diffDays(dum, parseDate(pn.usgData)); const dias = Math.abs(igDumNaUsg - usgIg); const lim = discrepLimit(usgIg); discr = { dias, lim, excede: dias > lim }; }
  const igAt = dt => (base ? diffDays(base, parseDate(dt)) : null);
  const dpp = base ? addDays(base, 280) : null;
  const igHoje = igAt(ref);
  return { base, dum, usgDum, usgIg, dppDum: dum ? addDays(dum, 280) : null, dppUsg: usgDum ? addDays(usgDum, 280) : null, dpp, dppStr: dpp ? localDate(dpp) : '', fonte: usarUsg ? 'USG' : 'DUM', igAt, igHoje, tri: igHoje == null ? null : igHoje < 98 ? 1 : igHoje < 196 ? 2 : 3, discr };
}
export const visitInterval = ig => { const w = ig / 7; return w < 28 ? 28 : w < 36 ? 14 : 7; };

export function ganhoRec(imcPre) {
  if (imcPre == null) return null;
  if (imcPre < 18.5) return { min: 12.5, max: 18, taxa: 0.51, cls: 'Baixo peso' };
  if (imcPre < 25) return { min: 11.5, max: 16, taxa: 0.42, cls: 'Eutrófica' };
  if (imcPre < 30) return { min: 7, max: 11.5, taxa: 0.28, cls: 'Sobrepeso' };
  return { min: 5, max: 9, taxa: 0.22, cls: 'Obesidade' };
}

export function pnAlerts(enc, igDays) {
  const a = [], v = enc.pn || {}, pa = parsePA(enc.vitals?.pa);
  if (pa) {
    if (pa.s >= 160 || pa.d >= 110) a.push({ l: 'danger', t: `PA ${pa.s}/${pa.d}: nível grave — avaliar pré-eclâmpsia grave / encaminhar para urgência.` });
    else if (pa.s >= 140 || pa.d >= 90) a.push({ l: 'warn', t: `PA ${pa.s}/${pa.d}: ≥ 140/90 — investigar hipertensão gestacional / pré-eclâmpsia (proteinúria, sintomas).` });
  }
  const au = num(v.au);
  if (au != null && igDays != null && igDays >= 20 * 7 && igDays <= 34 * 7 + 6 && Math.abs(au - igDays / 7) > 2) a.push({ l: 'warn', t: `AU ${au} cm discordante da IG (${fmtIG(igDays)}): considerar USG (crescimento / líquido amniótico).` });
  const bcf = num(v.bcf); if (bcf != null && (bcf < 110 || bcf > 160)) a.push({ l: 'danger', t: `BCF ${bcf} bpm fora de 110–160: reavaliar / cardiotocografia.` });
  if (v.mf === 'ausentes' || (v.mf === 'diminuidos')) a.push({ l: 'danger', t: 'Movimentos fetais ausentes/diminuídos: avaliar vitalidade fetal.' });
  if (v.edema === '+++') a.push({ l: 'warn', t: 'Edema importante (+++): investigar pré-eclâmpsia.' });
  if (['+', '++', '+++'].includes(v.proteinuria)) a.push({ l: 'warn', t: `Proteinúria de fita ${v.proteinuria}: correlacionar com PA e sintomas.` });
  return a;
}
