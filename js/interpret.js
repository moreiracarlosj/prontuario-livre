// Interpreta o texto livre das fichas importadas e distribui nos campos estruturados do sistema:
// IG por consulta, exames (por trimestre), hipóteses com CID, prescrição, pedidos de exames, retorno e conduta.
import { CID, MEDS, ALL_EXAMS, PN_EXAMES, PN_RISCO } from './data.js';

const N = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const cleanL = s => String(s || '').replace(/^[\s•\-–*·]+/, '').replace(/\s+/g, ' ').trim();
// "ABORTO DE REPETIÇÃO" -> "Aborto de repetição" (mantém siglas curtas: SAAF, AAS, HAS…)
export const sentence = s => { const t = String(s || '').trim(); if (!t) return ''; const low = t.split(/(\s+)/).map(w => (/^[A-ZÀ-Ú]{2,4}$/.test(w) && !/^(DE|DA|DO|DAS|DOS|COM|SEM|EM|NA|NO|POR|PARA|OU|AO|UMA|UM)$/.test(w) ? w : w.toLowerCase())).join(''); return low.charAt(0).toUpperCase() + low.slice(1); };
const triOf = d => (d == null ? 1 : d < 14 * 7 ? 1 : d < 28 * 7 ? 2 : 3);
const pad = n => String(n).padStart(2, '0');

// ---------- exames ----------
const EXMAP = [
  [/MORFO.*(1|PRIMEIR)|TRANSLUC|\bTN\b|(US|USG|ULTRA\w*).*\b1\s*(O|º)?\s*TRI/, () => 'usg1'],
  [/MORFO.*(2|SEGUND)|(US|USG|ULTRA\w*).*\b2\s*(O|º)?\s*TRI/, () => 'usg2'],
  [/MORFO/, t => (t < 2 ? 'usg1' : 'usg2')],
  [/(US|USG|ULTRA\w*).*\b3\s*(O|º)?\s*TRI|DOPPLER|PERFIL BIOF/, () => 'usg3'],
  [/^(US|USG|ULTRA\w*)\b/, t => 'usg' + t],
  [/UROCULT|\bURC\b/, t => (t === 1 ? 'urocultura1' : 'eas' + t)], [/\bEAS\b|URINA|\bEQU\b/, t => 'eas' + t],
  [/HEMOGRAMA|\bHMG\b/, t => (t < 3 ? 'hemograma1' : 'hemograma3')], [/GLICEMIA|\bGJ\b/, t => (t < 3 ? 'glicemia1' : 'glicemia3')],
  [/VDRL|SIFILIS|\bFTA\b|TESTE RAPIDO SIF/, t => (t < 3 ? 'vdrl1' : 'vdrl3')], [/\bHIV\b/, t => (t < 3 ? 'hiv1' : 'hiv3')], [/HBSAG|HEP\w* B/, t => (t < 3 ? 'hbsag1' : 'hbsag3')],
  [/\bHCV\b|HEPATITE C/, () => 'hcv'], [/TOXO/, t => (t < 2 ? 'toxo1' : 'toxo2')], [/RUBEOLA/, () => 'rubeola'], [/\bTSH\b/, () => 'tsh'],
  [/TOTG|CURVA GLIC|TTGO|75\s*G/, () => 'totg'], [/\bEGB\b|STREP|SWAB/, () => 'egb'], [/COOMBS/, () => 'coombs2'], [/TIPAGEM|\bABO\b|GS\s*\/?\s*RH/, () => 'abo'], [/CITO|PAPANICOLAU|PREVENTIVO/, () => 'cito'],
];
const exKey = (name, tri) => { const t = N(name); for (const [re, f] of EXMAP) if (re.test(t)) return f(tri); return null; };
function exDate(str, y, mo) {
  const m = String(str).match(/(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?/); if (!m || +m[1] > 31 || +m[2] > 12) return null;
  let yy = m[3] ? +m[3] : y; if (m[3] && yy < 100) yy += 2000; if (!m[3] && +m[2] > mo) yy--; return { iso: `${yy}-${pad(m[2])}-${pad(m[1])}`, txt: m[0] };
}
export function interpretaExames(lines, tri, consDate) {
  const [y, mo] = [+consDate.slice(0, 4), +consDate.slice(5, 7)]; const found = [], outros = [], texto = [];
  for (const raw of lines) {
    const l = cleanL(raw); if (!l) continue;
    const sp = l.search(/\s*(:|\s[-–—]\s)\s*/); const name = sp > 0 ? l.slice(0, sp) : l; const res = sp > 0 ? l.slice(sp).replace(/^\s*(:|[-–—])\s*/, '') : '';
    const d = exDate(name, y, mo); const nome = name.replace(d?.txt || '§', '').replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
    const key = exKey(nome, tri);
    texto.push(`${nome.toUpperCase()}${d ? ' ' + d.iso.split('-').reverse().join('/') : ''}${res ? ': ' + res.toUpperCase() : ''}`);
    if (key && PN_EXAMES.some(x => x.k === key)) found.push({ key, data: d?.iso || '', res: res || '', nome }); else outros.push(l);
  }
  return { found, outros, texto };
}

// ---------- conduta ----------
const norm = s => N(s).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const EXREQ = [
  [/TOTG|CURVA GLIC|TTGO/, 'TOTG'], [/MORFO.*(1|PRIMEIR)|TRANSLUC/, 'translucência'], [/MORFO/, 'morfológica 2º'], [/(US|USG|ULTRA\w*).*DOPPLER/, 'Doppler'],
  [/^(US|USG|ULTRA\w*)( OBST\w*)?( \d TRI)?$/, 'Ultrassonografia obstétrica'], [/UROCULT/, 'Urocultura'], [/\bEAS\b|URINA/, 'Urina tipo I'], [/HEMOGRAMA/, 'Hemograma completo'], [/GLICEMIA/, 'Glicemia de jejum'],
  [/VDRL|SIFILIS/, 'VDRL'], [/\bHIV\b/, 'Anti-HIV'], [/HBSAG/, 'HBsAg'], [/\bHCV\b/, 'Anti-HCV'], [/TOXO/, 'Toxoplasmose'], [/RUBEOLA/, 'Rubéola'], [/\bTSH\b/, 'TSH'], [/\bEGB\b|STREP|SWAB/, 'Streptococcus'],
  [/COOMBS/, 'Coombs'], [/TIPAGEM|\bABO\b/, 'Tipagem'], [/CITO|PAPANICOLAU/, 'Citopatológico'], [/HBA1C|GLICADA/, 'glicada'], [/FERRITINA/, 'Ferritina'], [/\bT4\b/, 'T4 livre'],
];
const examName = tok => { const t = norm(tok); for (const [re, kw] of EXREQ) if (re.test(t)) { const k = N(kw); return ALL_EXAMS.find(x => N(x).includes(k)) || null; } return null; };
const ALIAS = { AAS: 'acetilsalic', UTROGESTAN: 'progesterona micronizada', CALCIO: 'carbonato de calcio', 'SULFATO FERROSO': 'sulfato ferroso', 'AC FOLICO': 'folico', 'ACIDO FOLICO': 'folico', 'ÁCIDO FOLICO': 'folico' };
const KNOWN_RX = /\b(AAS|UTROGESTAN|PROGESTERONA|ENOXAPARINA|CLEXANE|HEPARINA|PREDNISONA|METFORMINA|INSULINA|LEVOTIROXINA|NIFEDIPINO|METILDOPA|CALCIO|FERRO|SULFATO|FOLICO|MATERNA|OMEGA|AZITROMICINA|CEFALEXINA|AMOXICILINA|NITROFURANTOINA)\b/;
function medMatch(tok) {
  const t = norm(tok).replace(/\b\d+\s*(MG|MCG|G|UI)\b.*$/, '').replace(/\b\d-\d-\d\b.*$/, '').trim(); if (!t) return null;
  const al = Object.entries(ALIAS).find(([k]) => t === norm(k) || t.startsWith(norm(k) + ' ')); const kw = al ? N(al[1]) : t.split(' ').find(w => w.length >= 4);
  const hit = kw && MEDS.find(m => N(m[0]).includes(kw)); return { raw: t, nome: hit ? hit[0] : null, known: KNOWN_RX.test(t) };
}
const title = s => s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
const VERBO = /^(IN[ÍI]CIO|INICIAR|MANTENHO|MANTER|INTRODUZO|INTRODUZIR|SUSPENDO|SUSPENDER|AUMENTO|REDUZO|PROP(?:ONHO)?|PRESCREVO|ORIENTO|SOLICITO|SOLICITAR|PE[ÇC]O|ENCAMINHO|RETORNO)\b\s*:?\s*(.*)$/i;
const retornoFrom = s => { const m = N(s).match(/(\d+)\s*(DIA|SEMANA|MES)/); if (!m) return ''; const u = { DIA: 'DIAS', SEMANA: 'SEMANAS', MES: 'MESES' }[m[2]]; return `RETORNO EM ${m[1]} ${+m[1] === 1 ? u.replace(/S$/, '').replace('ME', 'MÊS').replace(/^MÊSE$/, 'MÊS') : u}`; };
export function interpretaConduta(cd) {
  const out = { orient: false, prescricao: [], exames: [], retorno: '', texto: [] };
  for (const raw of cd) {
    const l = cleanL(raw); if (!l) continue; const mv = l.match(VERBO); const verbo = mv ? N(mv[1]) : ''; const resto = mv ? mv[2] : l;
    if (/NO RETORNO|PROXIMA CONSULTA|NA PROXIMA/.test(N(l)) && verbo !== 'RETORNO') { out.texto.push(l); continue; }
    if (verbo === 'ORIENTO') { if (resto) out.texto.push(`ORIENTO ${resto}`); else out.orient = true; continue; }
    if (verbo === 'RETORNO' || (/SOLICIT|PECO/.test(verbo) && /^RETORNO/.test(N(resto)))) {
      const [a, ...rest] = l.replace(/^(SOLICITO|SOLICITAR|PE[ÇC]O)\s+/i, '').split(/\s+[-–—]\s+/); out.retorno = retornoFrom(a) || a.toUpperCase(); if (rest.length) out.texto.push(rest.join(' - ')); continue;
    }
    const toks = resto.split(/\s*(?:\+|,|;|\be\b)\s*/i).map(s => s.trim()).filter(Boolean);
    if (/^(SOLICITO|SOLICITAR|PECO)$/.test(verbo)) {
      const sobra = []; for (const t of toks) { const n = examName(t); if (n) { if (!out.exames.includes(n)) out.exames.push(n); } else sobra.push(t); }
      if (sobra.length) out.texto.push(`${mv[1].toUpperCase()} ${sobra.join(' + ')}`); continue;
    }
    if (/^(INICIO|INICIAR|MANTENHO|MANTER|INTRODUZO|INTRODUZIR|AUMENTO|REDUZO|PROP|PROPONHO|PRESCREVO)$/.test(verbo)) {
      const acao = { INICIO: 'INÍCIO', INICIAR: 'INÍCIO', MANTENHO: 'MANTENHO', MANTER: 'MANTENHO', INTRODUZO: 'INTRODUZO', INTRODUZIR: 'INTRODUZO', AUMENTO: 'AUMENTO', REDUZO: 'REDUZO', PROP: 'PROP', PROPONHO: 'PROP', PRESCREVO: '' }[verbo];
      const forte = !/^PROP/.test(verbo); const sobra = [];
      for (const t of toks) { const m = medMatch(t); if (m && (m.nome || m.known || forte)) { if (!out.prescricao.some(x => x.nome === (m.nome || title(m.raw)))) out.prescricao.push({ nome: m.nome || title(m.raw), qtd: '', pos: '', acao }); } else sobra.push(t); }
      if (sobra.length) out.texto.push(`${mv[1].toUpperCase()} ${sobra.join(' + ')}`); continue;
    }
    out.texto.push(l);
  }
  return out;
}

// ---------- hipóteses / risco ----------
const HDMAP = [[/AMEACA DE ABORTO/, 'O20.0'], [/OBESIDADE/, 'E66.9'], [/HIPERTENSAO.*(CRONICA|PREEXIST|PRE EXIST)|\bHAS\b/, 'O10.0'], [/HIPERTENSAO GESTACIONAL/, 'O13'], [/DIABETES GESTACIONAL|\bDMG\b/, 'O24.4'],
  [/DIABETES.*(TIPO 2|DM ?2)|\bDM ?2\b/, 'O24.1'], [/\bITU\b|INFECCAO URINARIA|INFECCAO DO TRATO URINARIO/, 'O23.4'], [/ANEMIA/, 'O99.0'], [/HIPOTIREOIDISMO/, 'E03.9'], [/HIPEREMESE/, 'O21.0']];
export function interpretaHD(lines) {
  return lines.map(cleanL).filter(Boolean).map(l => { const t = N(l); const hit = HDMAP.find(([re, c]) => re.test(t) && CID.some(x => x[0] === c)); return { cid: hit ? hit[1] : '', desc: sentence(l) }; });
}
const RISCO_KW = [[/HIPERTENS|\bHAS\b/, 'Hipertensão crônica'], [/OBESIDADE/, 'Obesidade'], [/ABORTO DE REPETICAO|ABORTAMENTO (HABITUAL|DE REPETICAO)|PERDA GESTACIONAL/, 'Perda fetal'], [/DIABETES|\bDM/, 'Diabetes'], [/\bSAAF\b|TROMBOFILIA/, 'tromboembólica'], [/CARDIOPATIA/, 'Cardiopatia'], [/NEFROPATIA/, 'Nefropatia'], [/HIV|SIFILIS|HEPATITE/, 'HIV / sífilis']];
export const riscoFrom = textos => { const t = N(textos.join(' ; ')); const out = new Set(); for (const [re, kw] of RISCO_KW) if (re.test(t)) { const f = PN_RISCO.find(x => N(x).includes(N(kw))); if (f) out.add(f); } return [...out]; };

// ---------- ficha inteira ----------
export function interpretar(f) {
  if (!f.ok) return f;
  const dur = d => (d == null ? null : d);
  for (const c of f.consultas) {
    const igDia = c.gpa.igDum ?? c.gpa.igUs ?? c.gpa.igSecond ?? c.gpa.igFirst ?? null; const tri = triOf(igDia);
    const ex = interpretaExames(c.exames, tri, c.date); const cd = interpretaConduta([...c.cd, ...String(c.retorno || '').split('; ').filter(Boolean)]);
    c.i = { igUs: dur(c.gpa.igUs ?? null), igDum: dur(c.gpa.igDum ?? null), igDia, tri, resultados: ex.found, exTexto: ex.texto, exOutros: ex.outros, ...cd, hipoteses: interpretaHD(c.hd) };
  }
  const agg = {}; for (const c of f.consultas) for (const x of c.i.resultados) { const cur = agg[x.key]; if (!cur || (!cur.res && x.res) || (!cur.data && x.data && !cur.res)) agg[x.key] = { ok: true, data: x.data, res: x.res }; }
  f.examesPN = agg; f.fatoresRisco = riscoFrom([f.paciente.motivo, ...f.consultas.flatMap(c => c.hd)]);
  return f;
}
