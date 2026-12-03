// Lê o texto de fichas de pré-natal no formato "NOME: … / nª CONSULTA / GPA. IG … / EF / HD / CD".
// Função pura (sem DOM): recebe texto, devolve estrutura para conferência antes de importar.
const MESES = null;
const LABELS = [
  ['nome', /^NOME\s*:\s*(.*)$/i], ['sus', /^CART[ÃA]O\s*(?:DO\s*)?SUS\s*:\s*(.*)$/i], ['idade', /^IDADE\s*:\s*(.*)$/i], ['proc', /^PROCED[ÊE]NCIA\s*:\s*(.*)$/i], ['resid', /^RESID[ÊE]NCIA\s*:\s*(.*)$/i],
  ['parceria', /^PARCERIA\s*:\s*(.*)$/i], ['motivo', /^MOTIVO DO ENCAMINHAMENTO\s*:\s*(.*)$/i], ['emuso', /^EM USO DE\s*:?\s*(.*)$/i],
  ['gpa', /^(G\s*\d+(?:\s*P[NCF]?\s*\d+)*(?:\s*C\s*\d+)?(?:\s*A\s*\d+)?|G[A-Z\s]{0,6}(?=\s*\.\s*IG\b))\b\W*(.*)$/i], ['gs', /^GS\s*\/?\s*RH\s*:\s*(.*)$/i], ['toxo', /^TOXOPLASMOSE\s*:\s*(.*)$/i], ['plan', /^GESTA[ÇC][ÃA]O PLANEJADA\s*:\s*(.*)$/i],
  ['vacinas', /^VACINAS\s*:\s*(.*)$/i], ['hepb', /^HEP\s*B\s*:\s*(.*)$/i], ['dtpa', /^DTPA\s*:\s*(.*)$/i], ['influenza', /^INFLUENZA\s*:\s*(.*)$/i], ['covid', /^COVID(?:-?19)?\s*:\s*(.*)$/i], ['vsr', /^VSR\s*:\s*(.*)$/i],
  ['exames', /^EXAMES\s*:\s*(.*)$/i], ['hpp', /^HPP\s*:\s*(.*)$/i], ['queixas', /^QUEIXAS?\s*:\s*(.*)$/i], ['ef', /^EF\s*:\s*(.*)$/i],
  ['peso', /^P\s*:\s*(.*)$/i], ['pa', /^PA\s*:\s*(.*)$/i], ['abdome', /^(ABDOME\b.*)$/i], ['tv', /^TV\s*:\s*(.*)$/i], ['edema', /^((?:SEM\s+)?EDEMA\b.*)$/i],
  ['hd', /^HD\s*:\s*(.*)$/i], ['cd', /^CD\s*:\s*(.*)$/i], ['sep', /^[—–\-_=]{4,}$/],
];
const MULTI = new Set(['motivo', 'emuso', 'exames', 'hpp', 'queixas', 'ef', 'hd', 'cd']);
const clean = s => String(s || '').replace(/\*\*/g, '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim();
const num = s => { const m = String(s || '').match(/\d+(?:[.,]\d+)?/); return m ? m[0].replace(',', '.') : ''; };
const pad = n => String(n).padStart(2, '0');
function dm(str, year) { // "27/08" | "29/10/26" | "29/10/2026" -> {d,m,y|null}
  const m = String(str || '').match(/(\d{1,2})\s*[\/.-]\s*(\d{1,2})(?:\s*[\/.-]\s*(\d{2,4}))?/); if (!m) return null;
  let y = m[3] ? +m[3] : null; if (y != null && y < 100) y += 2000; return { d: +m[1], m: +m[2], y: y ?? year ?? null };
}
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const fromDate = dt => iso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());

function sections(lines) {
  const f = {}; let cur = null;
  for (const raw of lines) {
    const line = clean(raw); if (!line) continue;
    let hit = null;
    for (const [k, re] of LABELS) { const m = line.match(re); if (m) { hit = [k, m]; break; } }
    if (hit) {
      const [k, m] = hit;
      if (k === 'sep') { cur = null; continue; }
      if (k === 'proc') { const parts = m[1].split(/RESID[ÊE]NCIA\s*:/i); (f.proc ||= []).push(clean(parts[0])); if (parts[1] != null) (f.resid ||= []).push(clean(parts[1])); cur = null; continue; }
      if (k === 'vacinas') { cur = null; continue; }
      (f[k] ||= []).push(k === 'gpa' ? line : clean(m[1] ?? m[0]));
      cur = MULTI.has(k) ? k : null;
    } else if (cur) (f[cur] ||= []).push(line);
  }
  return f;
}
const first = (f, k) => clean((f[k] || [])[0] || '');
const joined = (f, k, sep = '\n') => (f[k] || []).map(clean).filter(Boolean).join(sep);

function parseGpa(line) {
  if (!line) return {};
  const gm = line.match(/G\s*(\d*)((?:\s*P[NCF]?\s*\d+)*)(\s*C\s*\d+)?(\s*A\s*\d+)?/i); const g1 = gm?.[1] === '1';
  let pt = 0, ces = 0, temP = false; for (const m of (gm?.[2] || '').matchAll(/P([NCF]?)\s*(\d+)/gi)) { temP = true; pt += +m[2]; if (/C/i.test(m[1])) ces += +m[2]; }
  if (gm?.[3]) ces += +gm[3].replace(/\D/g, '');
  const out = { g: gm?.[1] || '', p: temP ? String(pt) : (g1 ? '0' : ''), a: gm?.[4] ? gm[4].replace(/\D/g, '') : (g1 ? '0' : ''), cesareas: ces ? String(ces) : '' };
  const us = line.match(/US\s*(\d{1,2}\s*[\/.]\s*\d{1,2}(?:\s*[\/.]\s*\d{2,4})?)?\s*COM\s*(\d+)\s*\+\s*(\d+)/i); if (us) { out.usData = us[1] || ''; out.usSem = us[2]; out.usDias = us[3]; }
  const dum = line.match(/DUM\s*(\d{1,2}\s*[\/.]\s*\d{1,2}(?:\s*[\/.]\s*\d{2,4})?)/i); if (dum) out.dum = dum[1];
  const igRe = /IG\s*:\s*(\d+)\s*S\s*\+?\s*(\d+)?\s*D?\s*(?:\(\s*(US|USG|DUM))?/gi; const igs = [];
  for (const m of line.matchAll(igRe)) igs.push({ d: (+m[1]) * 7 + (+(m[2] || 0)), tag: (m[3] || '').toUpperCase() });
  if (igs.length) {
    out.igFirst = igs[0].d; out.igSecond = igs[1]?.d ?? null;
    for (const x of igs) { if (x.tag === 'DUM') out.igDum ??= x.d; else if (x.tag.startsWith('US')) out.igUs ??= x.d; }
    if (out.igDum == null && out.igUs == null) { if (igs.length > 1) { out.igUs = igs[0].d; out.igDum = igs[1].d; } else if (dum) out.igDum = igs[0].d; else if (us) out.igUs = igs[0].d; else out.igDum = igs[0].d; }
  }
  return out;
}
export function tipagemFrom(s) { const t = clean(s).toUpperCase().replace(/\s/g, ''); const m = t.match(/^(AB|A|B|O)\s*([+-]|POS|NEG)/i); if (!m) return ''; return `${m[1]} ${/[+]|POS/.test(m[2]) ? 'positivo' : 'negativo'}`; }
const vacStatus = s => { const t = clean(s); return t ? { ok: /\bOK\b|FEITA|COMPLETA|VACINAD/i.test(t) && !/FALTA/i.test(t), obs: t } : null; };

function consultFields(f) {
  const gpa = parseGpa((f.gpa || [])[0]);
  const ef = joined(f, 'ef', ' '); const pesoL = first(f, 'peso'); const paL = first(f, 'pa'); const abd = first(f, 'abdome') + ' ' + (f.abdome || []).slice(1).join(' ');
  const pa = paL.match(/(\d{2,3})\s*[X\/]\s*(\d{2,3})/i);
  const cd = (f.cd || []).map(clean).filter(Boolean); const ret = cd.filter(l => /^RETORNO\b/i.test(l)); const cdRest = cd.filter(l => !/^RETORNO\b/i.test(l));
  const edemaL = first(f, 'edema'); const cruz = edemaL.match(/(\d)\s*\+/); const edema = /^SEM\s+EDEMA/i.test(edemaL) ? 'ausente' : cruz ? '+'.repeat(Math.max(1, Math.min(3, +cruz[1]))) : (edemaL.match(/\+{1,3}/)?.[0] || (edemaL ? '+' : ''));
  return {
    gpa, tipagem: tipagemFrom(first(f, 'gs')), gsRaw: first(f, 'gs'), toxo: first(f, 'toxo'), planejada: first(f, 'plan'),
    vac: { hepb: vacStatus(first(f, 'hepb')), dtpa: vacStatus(first(f, 'dtpa')), influenza: vacStatus(first(f, 'influenza')), covid: vacStatus(first(f, 'covid')), vsr: vacStatus(first(f, 'vsr')) },
    exames: (f.exames || []).map(clean).filter(Boolean), hpp: joined(f, 'hpp', ' '), queixa: joined(f, 'queixas', ' '), ef,
    vitals: { peso: num(pesoL.match(/^[^H]*?(\d+(?:[.,]\d+)?)\s*KG/i)?.[1] || ''), altura: (h => (h && +h < 3 ? String(Math.round(+h * 100)) : h))(num(pesoL.match(/H\s*:\s*(\d+(?:[.,]\d+)?)/i)?.[1] || '')), pa: pa ? `${pa[1]}/${pa[2]}` : '' },
    au: num(abd.match(/U[FA]\s*:\s*(\d+(?:[.,]\d+)?)/i)?.[1] || ''), bcf: num(abd.match(/BCF\s*:\s*(\d+)/i)?.[1] || ''), toque: first(f, 'tv').replace(/^NR$/i, ''), edema,
    hd: (f.hd || []).map(clean).filter(Boolean), cd: cdRest, retorno: ret.join('; '),
  };
}

export function parseFicha(text, { fileName = '', modifiedYear = null, modified = null } = {}) {
  const raw = String(text || '').replace(/\r/g, '');
  const lines = raw.split('\n'); const warnings = [];
  const markers = []; lines.forEach((l, i) => { const m = clean(l).match(/^(\d+)\s*[ªaº°]?\s*CONSULTA\b\s*(.*)$/i); if (m) markers.push({ i, n: +m[1], rest: m[2] }); });
  const headLines = lines.slice(0, markers.length ? markers[0].i : lines.length);
  const head = sections(headLines);
  const title = clean(headLines.find(l => /PR[ÉE]-?NATAL/i.test(l)) || '');
  const titleDate = dm(title.match(/\d{1,2}\/\d{1,2}\/\d{2,4}/)?.[0] || '');
  const refYear = titleDate?.y || modifiedYear || new Date().getFullYear();
  const blocks = markers.length ? markers.map((mk, k) => ({ n: mk.n, rest: mk.rest, f: sections(lines.slice(mk.i + 1, markers[k + 1]?.i ?? lines.length)) })) : [{ n: 1, rest: '', f: sections(lines) }];
  const nome = first(head, 'nome') || first(blocks[0].f, 'nome');
  if (!nome) warnings.push('Nome não encontrado (campo NOME:)');
  const cons = blocks.map(b => ({ n: b.n, dateRaw: clean(b.rest), ...consultFields(b.f) })).filter(c => c.queixa || c.ef || c.hd.length || c.cd.length || c.vitals.pa || c.gpa.g || c.exames.length);
  if (!cons.length) warnings.push('Nenhuma consulta reconhecida');
  // gestação: dados da primeira consulta que os tem
  const gp = cons.map(c => c.gpa).find(g => g.g) || {};
  const usRaw = cons.map(c => c.gpa).find(g => g.usSem) || {}; const dumRaw = cons.map(c => c.gpa).find(g => g.dum)?.dum || '';
  // datas das consultas (sem ano): usa o ano do título; mantém ordem crescente
  let prev = null; const dated = cons.map(c => { const d = dm(c.dateRaw, refYear); if (!d) return null; let dt = toDate(iso(d.y, d.m, d.d)); if (prev && dt < prev && !/\d{2,4}\s*$/.test(c.dateRaw.replace(/\d{1,2}\/\d{1,2}$/, ''))) dt = toDate(iso(d.y + 1, d.m, d.d)); prev = dt; return dt; });
  const lastDate = [...dated].reverse().find(Boolean) || null;
  // DUM: escolhe o ano que fica entre 0 e 300 dias antes da última consulta datada
  let dumIso = '';
  const dd = dm(dumRaw, null);
  if (dd) { const ref = lastDate || toDate(iso(refYear, 12, 31)); const cand = [ref.getFullYear(), ref.getFullYear() - 1].map(y => toDate(iso(dd.y || y, dd.m, dd.d))).filter(x => (ref - x) / 864e5 >= 0 && (ref - x) / 864e5 <= 300); dumIso = cand.length ? fromDate(cand[0]) : fromDate(toDate(iso(dd.y || refYear, dd.m, dd.d))); }
  let usIso = ''; const ud = dm(usRaw.usData, null);
  if (ud) { const ref = lastDate || toDate(iso(refYear, 12, 31)); const cand = [ref.getFullYear(), ref.getFullYear() - 1].map(y => toDate(iso(ud.y || y, ud.m, ud.d))).filter(x => (ref - x) / 864e5 >= 0 && (ref - x) / 864e5 <= 300); usIso = cand.length ? fromDate(cand[0]) : ''; }
  const dumDate = dumIso ? toDate(dumIso) : null, usBase = usIso && usRaw.usSem != null ? new Date(toDate(usIso).getTime() - (+usRaw.usSem * 7 + +usRaw.usDias) * 864e5) : null;
  let dumFromIG = false, dumD = dumDate;
  if (!dumD && !usBase) {
    const igOf = c => c.gpa.igDum ?? c.gpa.igSecond ?? c.gpa.igFirst; let k = cons.findIndex((c, i) => dated[i] && igOf(c) != null), anchor = k >= 0 ? dated[k] : null, viaMod = false;
    if (k < 0 && modified) { for (let i = cons.length - 1; i >= 0; i--) if (!dated[i] && igOf(cons[i]) != null) { k = i; break; } if (k >= 0) { const m = new Date(modified); anchor = toDate(iso(m.getFullYear(), m.getMonth() + 1, m.getDate())); viaMod = true; } }
    if (k >= 0) { dumD = new Date(anchor.getTime() - igOf(cons[k]) * 864e5); dumFromIG = true; warnings.push(viaMod ? `DUM/USG sem data na ficha: calculada pela IG da ${cons[k].n}ª consulta, usando a data de modificação do arquivo como data dessa consulta (confira)` : 'DUM não informada: calculada a partir da IG registrada na ' + cons[k].n + 'ª consulta (confira)'); }
  }
  const base = dumD || usBase;
  const consultas = cons.map((c, i) => {
    let dt = dated[i], est = false;
    if (!dt) {
      est = true;
      const igd = c.gpa.igSecond ?? c.gpa.igFirst; // IG pela DUM; senão pela primeira
      if (base && igd != null) dt = new Date(base.getTime() + igd * 864e5);
      else if (lastDate) dt = new Date(lastDate.getTime() - (cons.length - i) * 30 * 864e5);
      else dt = toDate(iso(refYear, titleDate?.m || 1, titleDate?.d || 1));
      warnings.push(`${c.n}ª consulta sem data: estimada em ${fromDate(dt).split('-').reverse().join('/')} (confira)`);
    }
    return { ...c, date: fromDate(dt), dateEstimated: est };
  });
  const igA = gp.igFirst != null && gp.igSecond != null && gp.igFirst !== gp.igSecond;
  return {
    ok: !!nome && consultas.length > 0, fileName, warnings, raw,
    title, risco: /ALTO\s+RISCO/i.test(title) ? 'alto' : 'habitual',
    paciente: { nome: nome.replace(/\s+/g, ' ').trim(), sus: first(head, 'sus').replace(/\D/g, ''), idade: num(first(head, 'idade')), proc: first(head, 'proc'), resid: first(head, 'resid'), parceria: first(head, 'parceria'), motivo: joined(head, 'motivo', ' '), emuso: joined(head, 'emuso', '; ') },
    gestacao: { g: gp.g || '', p: gp.p || '', a: gp.a || '', cesareas: cons.map(c => c.gpa.cesareas).find(Boolean) || '', dum: dumIso || (dumFromIG ? fromDate(dumD) : ''), usData: usIso, usSem: usRaw.usSem ?? '', usDias: usRaw.usDias ?? '', usarUsg: !!(usBase && (igA || !dumDate)), planejada: consultas.map(c => c.planejada).find(Boolean) || '' },
    consultas,
  };
}
