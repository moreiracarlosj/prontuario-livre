// Laudos de ultrassom: textos-modelo, formatação (puro, sem DOM) e montagem do HTML do laudo.
// Os textos seguem o modelo do próprio médico (inclusive a grafia); tudo é editável na tela.
import { esc, parseDate, addDays, diffDays, fmtDate, ageText } from './util.js';

export const LAUDO_TIPOS = {
  morf2: { label: 'US morfológica do 2º trimestre', curto: 'Morfológica 2º tri' },
  doppler: { label: 'Doppler materno (artérias uterinas)', curto: 'Doppler materno' },
};

// ---------- formatação ----------
// O aparelho mostra 2 casas; o laudo usa 1 casa, TRUNCADA (5,34 → 5,3), como nos laudos do médico.
export const trunc1 = n => { n = Number(n); if (!isFinite(n)) return ''; return (Math.floor(Math.abs(n) * 10 + 1e-9) / 10 * Math.sign(n || 1)).toFixed(1).replace('.', ','); };
export const num = s => { const n = parseFloat(String(s ?? '').replace(',', '.')); return isNaN(n) ? null : n; };
const p2 = n => String(n).padStart(2, '0');
export const igTxt = dias => { if (dias == null || isNaN(dias) || dias < 0) return ''; const s = Math.floor(dias / 7), d = dias % 7; return `${s} semana${s === 1 ? '' : 's'}${d ? ` e ${p2(d)} dia${d === 1 ? '' : 's'}` : ''}`; };
export const igUp = dias => igTxt(dias).toUpperCase();

// ---------- campos de medidas (chave, rótulo, unidade) ----------
export const MEDIDAS = [
  ['dbp', 'Diâmetro biparietal', 'cm'], ['dof', 'Diâmetro occipto-frontal', 'cm'], ['cc', 'Circunferência cefálica', 'cm'],
  ['cereb', 'Cerebelo', 'mm'], ['cm', 'Cisterna magna', 'mm'], ['vl', 'Ventrículo lateral', 'mm'], ['prega', 'Prega nucal', 'mm'],
  ['ca', 'Circunferência abdominal', 'cm'], ['femur', 'Fêmur', 'cm'], ['umero', 'Úmero', 'cm'], ['radio', 'Rádio', 'cm'],
  ['ulna', 'Ulna', 'cm'], ['tibia', 'Tíbia', 'cm'], ['fibula', 'Fíbula', 'cm'],
];

// ---------- textos-modelo da morfológica (editáveis) ----------
export const TXT_MORF = {
  situacao: 'Feto único, situação logitudinal, apresentação cefálica com dorso anterior.',
  craneo: 'Crânio: com contornos regulares, íntegro e com ecogenicidade habitual. Hemisférios cerebrais normais. Linha média sem alterações. Cavum do septo pelúcido visibilizado. Sistema ventricular sem sinais de dilatação. Fossa posterior sem alterações. Cerebelo visibilizado e sem alterações',
  face: 'Face: avaliação de perfil da face sem alterações aparentes. Lábios superior e inferior aparentemente íntegros. Órbitas simétricas e normo posicionadas. Diâmetros interno e externo dentro da normalidade. Osso nasal presente e sem alterações.',
  coluna: 'Região cervical e coluna: não visualizado espessamento nucal ou tumorações. Corpos vertebrais de ecotextura característica não se observando anormalidades.',
  torax: 'Tórax: forma característica e de dimensões normais. Pulmões visibilizados e com ecogenicidade normal. Diafragma aparentemente íntegro. Não evidenciado coleções líquidas ou formações císticas',
  coracao: 'Coração: área cardíaca de dimensões normais. Corte de 4 câmaras normal e simétrico. Saída de grandes vasos sem alterações. Anomalias como CIA, CIV e coarctação de aorta não foram evidenciadas durante o exame.',
  abdome: 'Abdome: parede abdominal íntegra. Inserção de cordão umbilical sem alterações. Parênquima hepático com ecotextura habitual. Estomago identificado em topografia usual. Rins de topografia, dimensões e ecogenicidade normais. Não evidenciado dilatação de sistema pielo-calicial. Bexiga visibilizada.',
  membros: 'Membros: ossos longos com aspecto ecográfico normal. Mãos e pés aparentemente bem posicionados.',
  cordao: 'Cordão umbilical: aspecto característico. Inserção normal em parede abdominal. Evidenciado 2 artérias e 1 veia',
  placenta: 'Placenta corporal anterior, grau 0 de Grannun com implantação alta. Com inserção para central do cordão umbilical.',
  liquido: 'Liquido amniótico: volume de líquido amniótico dentro da normalidade.',
  conclusaoFinal: 'NÃO FORAM EVIDENCIADAS ALTERAÇÕES MORFOLÓGICAS GROSSEIRAS AO NÍVEL DOS ÓRGÃOS QUE PUDERAM SER AVALIADOS DURANTE O EXAME, O QUE REDUZ A POSSIBILIDADE DE ALTERAÇÕES ESTRUTURAIS, APESAR DE NÃO SE PODER EXCLUÍ-LAS TOTALMENTE À ECOGRAFIA.',
  rodape: 'Segundo boletim da ACOG a sensibilidade do exame morfológico quando realizado entre 20 e 24 semanas é de aproximadamente 83% para detecção de anomalias estruturais e 50% para cromossomopatias. O exame realizado fora desse período tem sua sensibilidade reduzida, visto que o método varia a cada órgão de acordo com a idade gestacional, posição fetal, quantidade de líquido amniótico, espessura do panículo adiposo materno, número de fetos. Portanto um exame normal não exclui a possibilidade de anomalias estruturais e/ou cromossômicas.',
};
// Variantes rápidas (botões) para os trechos que mais mudam de um exame para outro
export const VARIANTES = {
  coracao: [
    ['Normal', TXT_MORF.coracao],
    ['Não avaliado (biotipo/posição)', 'Coração: área cardíaca de dimensões normais. Corte de 4 câmaras, saída de grandes vasos e demais estruturas cardíacas não puderam ser avaliadas durante este exame devido biotipo materno e posição fetal.'],
  ],
  abdome: [
    ['Normal', TXT_MORF.abdome],
    ['Pielectasia direita', TXT_MORF.abdome.replace('Não evidenciado dilatação de sistema pielo-calicial.', 'Evidenciado dilatação de sistema pielo-calicial em rim direito.')],
    ['Pielectasia esquerda', TXT_MORF.abdome.replace('Não evidenciado dilatação de sistema pielo-calicial.', 'Evidenciado dilatação de sistema pielo-calicial em rim esquerdo.')],
    ['Pielectasia bilateral', TXT_MORF.abdome.replace('Não evidenciado dilatação de sistema pielo-calicial.', 'Evidenciado dilatação de sistema pielo-calicial bilateral.')],
  ],
  placenta: [
    ['Corporal anterior', TXT_MORF.placenta],
    ['Corporal posterior', TXT_MORF.placenta.replace('corporal anterior', 'corporal posterior')],
    ['Fúndica', TXT_MORF.placenta.replace('corporal anterior', 'fúndica')],
    ['Prévia/baixa (descrever)', 'Placenta ______, grau 0 de Grannun, com implantação baixa. Com inserção ______ do cordão umbilical. Distância da borda placentária ao orifício interno do colo: ____ cm.'],
  ],
};

export const TXT_DOPPLER = {
  tecnica: 'Exame realizado em modo bidimensional, com equipamento dinâmico de varredura convexa, na freqüência de 3,9 - 5,2 Mhz.',
  conclusaoNormal: 'DOPPLER MATERNO DENTRO DOS VALORES DA NORMALIDADE DOS VASOS ESTUDADOS.*GRATACOS',
  rodape: 'Este é um diagnóstico de probabilidade, com limitações inerentes ao método, devendo ser confrontado com dados clínicos e com outro exames de imagem e laboratoriais, prévios e subsequentes. Somente seu médico tem condições de interpretar corretamente este relatório.',
};

// ---------- dados do laudo ----------
export function novoLaudo(tipo = 'morf2') {
  const base = { tipo, data: '', dum: '', cronoDias: null, nome: '', bcf: '', medidas: {}, nfMm: '', obs: '', conclusaoExtra: '' };
  if (tipo === 'doppler') return { ...base, ipD: '', ipE: '', ipM: '', vr: '1,61', txt: { ...TXT_DOPPLER }, conclusao: TXT_DOPPLER.conclusaoNormal };
  return { ...base, pfe: '', pfeDp: '', perc: '', gaAuaDias: null, genitalia: '', colo: '', usg: null, txt: { ...TXT_MORF }, conclusaoOn: { colo: false } };
}

// Datação (DUM + US de datação do pré-natal) → IGs na data do exame
export function datacao(p, dataExame) {
  const pn = p?.prenatal; const ex = parseDate(dataExame); const out = { dum: pn?.dum || '', cronoDias: null, usg: null };
  if (!ex) return out;
  if (pn?.dum) out.cronoDias = diffDays(parseDate(pn.dum), ex);
  const sem = parseInt(pn?.usgSem, 10), dd = parseInt(pn?.usgDias, 10) || 0;
  if (pn?.usgData && !isNaN(sem)) { const ig0 = sem * 7 + dd; out.usg = { data: pn.usgData, ig0, igHoje: ig0 + diffDays(parseDate(pn.usgData), ex) }; }
  return out;
}

const up = s => esc(s || '').toUpperCase();
const medLn = (rot, v, un, extra = '') => { const t = trunc1(v); return t ? `<div class="lm-m">${rot}: ${t} ${un}${extra}</div>` : ''; };

function cabecalho(d, p) {
  const dum = d.dum ? fmtDate(d.dum) : '';
  return `<div class="lm-id"><div><b>NOME:</b> ${up(d.nome || p?.nome)}</div><div><b>DATA:</b> ${fmtDate(d.data)}</div>
  <div><b>IDADE:</b> ${p?.nascimento ? up(ageText(p.nascimento, parseDate(d.data))) : ''}</div>
  <div><b>DUM:</b> ${dum}${d.cronoDias != null && d.cronoDias >= 0 ? `&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>CRONOLOGIA:</b> ${igUp(d.cronoDias)}.` : ''}</div></div>`;
}
const par = t => (t ? `<p class="lm-p">${esc(t).replace(/\n/g, '<br>')}</p>` : '');

// Assinatura do laudo (usa os dados do perfil; RQE US pode ser incluído no campo RQE)
function assinatura(pr) {
  return `<div class="lm-sig"><div class="sig-line"></div><div><b>${esc(pr.nome || 'Nome do(a) médico(a)')}</b></div>${pr.especialidade ? `<div>${up(pr.especialidade)}</div>` : ''}<div>CRM${pr.uf ? ' ' + esc(pr.uf) : ''} ${esc(pr.crm || '')}</div>${pr.rqe ? `<div>RQE ${esc(pr.rqe)}</div>` : ''}</div>`;
}

export function conclusaoMorf(d) {
  const L = []; const ex = d.data;
  const u = d.usg;
  if (u && u.igHoje != null) L.push(`GESTAÇÃO EUTÓPICA SIMPLES DE ${igUp(u.igHoje)}, CALCULADO PELO US REALIZADO DIA ${fmtDate(u.data)} COM ${igUp(u.ig0)};`);
  else if (d.cronoDias != null) L.push(`GESTAÇÃO EUTÓPICA SIMPLES DE ${igUp(d.cronoDias)}, CALCULADO PELA DUM;`);
  else if (d.gaAuaDias != null) L.push(`GESTAÇÃO EUTÓPICA SIMPLES DE ${igUp(d.gaAuaDias)}, CALCULADO PELA BIOMETRIA FETAL;`);
  if (d.perc !== '' && d.perc != null) L.push(`PESO FETAL NO PERCENTIL ${Math.floor(num(d.perc))} *HADLOCK;`);
  if (d.conclusaoOn?.colo && d.colo) L.push(`MEDIDA DE COLO DE ÚTERO: ${String(d.colo).replace('.', ',').toUpperCase()} CM.`);
  if (d.conclusaoExtra?.trim()) d.conclusaoExtra.trim().split('\n').forEach(l => L.push(l.trim().toUpperCase()));
  L.push(d.txt.conclusaoFinal);
  return L;
}

export function buildLaudoHTML(d, p, profile = {}) {
  const dop = d.tipo === 'doppler';
  const titulo = dop ? 'Relatório de Doppler Materno' : 'ULTRASSONOGRAFIA OBSTÉTRICA MORFOLÓGICA<br>SEGUNDO TRIMESTRE';
  let corpo = '';
  if (dop) {
    const ipM = d.ipM !== '' ? d.ipM : (num(d.ipD) != null && num(d.ipE) != null ? ((num(d.ipD) + num(d.ipE)) / 2).toFixed(2).replace('.', ',') : '');
    corpo = `${par(d.txt.tecnica)}
    <div class="lm-sec">DOPPLER MATERNO:</div>
    <div class="lm-m">ARTÉRIA UTERINA DIREITA:&nbsp;&nbsp;&nbsp;&nbsp;IP&nbsp;&nbsp;${esc(d.ipD)}</div><div class="lm-m">ARTÉRIA UTERINA ESQUERDA:&nbsp;&nbsp;IP&nbsp;&nbsp;${esc(d.ipE)}</div>
    <div class="lm-m">IP MÉDIO DAS ARTÉRIAS UTERINAS:&nbsp;&nbsp;${esc(ipM)}${d.vr ? ` ( VR &lt; ${esc(d.vr)} )` : ''}</div>
    <div class="lm-sec">CONCLUSÃO:</div><div class="lm-c">- ${esc(d.conclusao)}</div>${d.obs ? par(d.obs) : ''}`;
  } else {
    const M = d.medidas || {}; const t = d.txt;
    const bcf = d.bcf ? ` (BCF: ${esc(d.bcf)} bpm)` : '';
    corpo = `${par(t.situacao)}<p class="lm-p">Batimentos cardíacos presente e rítmicos.${bcf} Movimentos fetais presentes.</p>
    ${par(t.craneo)}<div class="lm-g">${['dbp', 'dof', 'cc'].map(k => medLn(MEDIDAS.find(m => m[0] === k)[1], M[k], 'cm')).join('')}${medLn('Cerebelo', M.cereb, 'mm')}${medLn('Cisterna magna', M.cm, 'mm', ' (normal entre 2 e 10 mm)')}${medLn('Ventrículo lateral', M.vl, 'mm', ' (normal até 10 mm)')}</div>
    ${par(t.face)}${par(t.coluna)}<div class="lm-g">${medLn('Prega Nucal', M.prega, 'mm')}</div>${par(t.torax)}${par(t.coracao)}${par(t.abdome)}<div class="lm-g">${medLn('Circunferência abdominal', M.ca, 'cm')}</div>
    ${par(t.membros)}<div class="lm-g">${[['femur', 'Fêmur'], ['umero', 'Úmero'], ['radio', 'Rádio'], ['ulna', 'Ulna'], ['tibia', 'Tíbia'], ['fibula', 'Fíbula']].map(([k, r]) => medLn(r, M[k], 'cm')).join('')}</div>
    ${d.pfe ? `<p class="lm-p"><b>Peso fetal estimado:</b> ${esc(d.pfe)} g.${d.pfeDp ? `(+/- ${esc(d.pfeDp)} g)*` : ''}</p>` : ''}${d.gaAuaDias != null ? `<p class="lm-p">Biometria fetal atual compatível com ${igTxt(d.gaAuaDias)}.</p>` : ''}
    ${par(t.cordao)}${par(t.placenta)}${par(t.liquido)}${d.genitalia ? par('Genitália provável: sexo ' + d.genitalia + '.') : ''}${d.colo ? par('Medida de colo de útero: ' + String(d.colo).replace('.', ',') + ' cm.') : ''}
    <div class="lm-sec">CONCLUSÃO:</div>${conclusaoMorf(d).map(l => `<div class="lm-c">- ${esc(l)}</div>`).join('')}${d.obs ? par(d.obs) : ''}`;
  }
  const rod = dop ? d.txt.rodape : d.txt.rodape;
  return `<div class="laudo">${cabecalho(d, p)}<h2 class="lm-t">${titulo}</h2>${corpo}${assinatura(profile)}<p class="lm-foot">${esc(rod)}</p></div>`;
}

// Versão simples para o Google Docs (HTML convertido)
export const laudoDocHTML = (d, p, profile) => `<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:11pt">${buildLaudoHTML(d, p, profile)}</body></html>`;
