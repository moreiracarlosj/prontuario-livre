// Leitura de arquivos (.docx, .txt, .html, .zip) e gravação das fichas importadas no prontuário.
import { norm, uid, nowISO } from './util.js';
import * as db from './db.js';
import { newPrenatal } from './actions.js';
import { parseFicha } from './parse-ficha.js';
import { interpretar, sentence } from './interpret.js';

const JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
async function jszip() {
  if (!window.JSZip) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = JSZIP; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar o leitor de arquivos (sem internet?). Cole o texto manualmente.')); document.head.append(s); });
  return window.JSZip;
}
async function docxText(buf) {
  const zip = await (await jszip()).loadAsync(buf); const xml = await zip.file('word/document.xml').async('string');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return [...doc.getElementsByTagName('w:p')].map(p => { let t = ''; const walk = n => { for (const c of n.childNodes) { if (c.nodeName === 'w:t') t += c.textContent; else if (c.nodeName === 'w:tab') t += ' '; else if (c.nodeName === 'w:br') t += '\n'; else walk(c); } }; walk(p); return t; }).join('\n');
}
const htmlText = h => { const d = new DOMParser().parseFromString(h.replace(/<\/(p|div|li|tr|h\d)>/gi, '\n$&').replace(/<br\s*\/?>/gi, '\n'), 'text/html'); return d.body.textContent; };

// -> [{name, text, year}]
export async function readFiles(fileList) {
  const out = [];
  const handle = async (name, getBuf, getText, mod) => {
    const year = new Date(mod).getFullYear();
    const low = name.toLowerCase();
    if (low.endsWith('.zip')) { const zip = await (await jszip()).loadAsync(await getBuf()); for (const [n, f] of Object.entries(zip.files)) { if (f.dir || n.startsWith('__MACOSX')) continue; await handle(n.split('/').pop(), () => f.async('arraybuffer'), () => f.async('string'), year); } }
    else if (low.endsWith('.docx')) out.push({ name, text: await docxText(await getBuf()), year });
    else if (low.endsWith('.html') || low.endsWith('.htm')) out.push({ name, text: htmlText(await getText()), year, modified: mod });
    else if (low.endsWith('.txt') || low.endsWith('.md')) out.push({ name, text: await getText(), year, modified: mod });
  };
  for (const f of fileList) await handle(f.name, () => f.arrayBuffer(), () => f.text(), f.lastModified || Date.now());
  return out;
}
export const parseText = (text, name = '', year = null, modified = null) => interpretar(parseFicha(text, { fileName: name, modifiedYear: year, modified }));

const small = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
const titleCase = s => s.toLowerCase().split(' ').map((w, i) => (i && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
export const findExisting = nome => db.listPatients().find(p => norm(p.nome).replace(/\s+/g, ' ') === norm(nome).replace(/\s+/g, ' '));

// Grava uma ficha já conferida. Retorna {patient, novas, ignoradas, criado}
export function commitFicha(f, { merge = true } = {}) {
  const x = f.paciente; let p = merge ? findExisting(x.nome) : null; const criado = !p;
  if (!p) {
    const ref = f.consultas[0]?.date ? +f.consultas[0].date.slice(0, 4) : new Date().getFullYear();
    p = db.newPatient({ nome: titleCase(x.nome), sexo: 'F', cns: x.sus, nascimento: x.idade ? `${ref - Math.round(+x.idade)}-07-01` : '', obs: x.idade ? `Data de nascimento aproximada (importada a partir da idade ${x.idade} anos). Corrigir quando possível.` : '', medsEmUso: x.emuso, antecedentes: sentence(f.consultas.map(c => c.hpp).find(Boolean) || ''), ...(/NEGA\s+COMORBIDADES.*ALERGIAS/i.test(f.consultas.map(c => c.hpp).find(Boolean) || '') ? { comorbidades: 'Nenhuma' } : {}) });
  } else { if (!p.cns && x.sus) p.cns = x.sus; if (!p.medsEmUso && x.emuso) p.medsEmUso = x.emuso; }
  const g = f.gestacao; const pn = (p.prenatal ||= newPrenatal());
  const setIf = (k, v) => { if (v !== '' && v != null && !pn[k]) pn[k] = v; };
  setIf('g', g.g); setIf('p', g.p); setIf('a', g.a); setIf('cesareas', g.cesareas); setIf('dum', g.dum); setIf('usgData', g.usData); setIf('usgSem', g.usSem); setIf('usgDias', g.usDias); setIf('planejada', g.planejada); if (g.usarUsg) pn.usarUsg = true;
  setIf('procedencia', x.proc); setIf('residencia', x.resid); setIf('parceria', x.parceria); setIf('motivoEnc', x.motivo); setIf('emUso', x.emuso);
  if (f.risco === 'alto') pn.risco = 'alto';
  const tip = [...f.consultas].reverse().map(c => c.tipagem).find(Boolean); if (tip && !pn.tipagem) pn.tipagem = tip;
  const alt = [...f.consultas].reverse().map(c => c.vitals.altura).find(Boolean); if (alt && !pn.altura) pn.altura = alt;
  const toxo = [...f.consultas].reverse().map(c => c.toxo).find(Boolean); if (toxo) (pn.exames.toxo1 ||= {}).res ||= toxo;
  for (const c of f.consultas) for (const [k, v] of Object.entries(c.vac)) if (v) { const cur = (pn.vacinas[k] ||= {}); if (v.ok) cur.ok = true; cur.obs = v.obs; }
  for (const [k, v] of Object.entries(f.examesPN || {})) { const cur = (pn.exames[k] ||= {}); if (!cur.res && !cur.data) Object.assign(cur, v); }
  if (f.examesPN?.abo === undefined && tip) (pn.exames.abo ||= {}).res ||= f.consultas.map(c => c.gsRaw).find(Boolean) || tip;
  if (f.fatoresRisco?.length) pn.fatoresRisco = [...new Set([...(pn.fatoresRisco || []), ...f.fatoresRisco])];
  let novas = 0, ignoradas = 0;
  for (const c of f.consultas) {
    if (p.encounters.some(e => e.type === 'prenatal' && e.date.slice(0, 10) === c.date)) { ignoradas++; continue; }
    p.encounters.push({
      id: uid(), type: 'prenatal', date: `${c.date}T08:00`, status: 'finalizada', finalizadaEm: nowISO(), imported: true, dateEstimated: c.dateEstimated, createdAt: nowISO(),
      queixa: sentence(c.queixa), hda: '', antecedentes: sentence(c.hpp), exameFisico: sentence(c.ef), vitals: { ...c.vitals, altura: c.vitals.altura || '' }, pn: { au: c.au, bcf: c.bcf, edema: c.edema, toque: c.toque },
      snap: { gs: c.gsRaw, toxo: c.toxo, planejada: c.planejada, igUs: c.i.igUs, igDum: c.i.igDum, vac: Object.fromEntries(Object.entries(c.vac).filter(([, v]) => v).map(([k, v]) => [k, v.obs])) },
      hipoteses: c.i.hipoteses, conduta: c.i.texto.join('\n'), prescricao: c.i.prescricao, exames: c.i.exames, exResult: c.i.exTexto.join('\n'), retorno: c.i.retorno || c.retorno, log: [{ at: nowISO(), acao: `importada de ${f.fileName || 'texto colado'}` }],
    }); novas++;
  }
  db.savePatient(p); return { patient: p, novas, ignoradas, criado };
}
