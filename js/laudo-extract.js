// Leitura das fotos do relatório do ultrassom (tela do aparelho) → medidas do laudo.
// Motor principal: Gemini (visão), com a chave do próprio médico. Alternativa privada: OCR no navegador (Tesseract).
import { trunc1, num } from './laudo-model.js';

// ---------- mapeamento de rótulos do aparelho → campos do laudo (puro) ----------
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9*]/g, '');
const MAPA = { BPD: 'dbp', OFD: 'dof', HC: 'cc', AC: 'ca', FL: 'femur', HL: 'umero', RAD: 'radio', RADIUS: 'radio', ULNA: 'ulna', TIB: 'tibia', FIB: 'fibula',
  CEREB: 'cereb', TCD: 'cereb', CM: 'cm', CMAG: 'cm', VP: 'vl', VL: 'vl', NF: 'nf', NBL: 'nbl', EFW: 'efw' };
const UNID_APARELHO = { cereb: 'cm', cm: 'mm', vl: 'mm', nf: 'mm', nbl: 'mm', efw: 'g' }; // demais: cm
const UNID_LAUDO = { cereb: 'mm', cm: 'mm', vl: 'mm', prega: 'mm', nf: 'mm', nbl: 'mm' }; // demais: cm

function paraUnidadeLaudo(chave, valor, unidade) {
  let v = num(valor); if (v == null) return null;
  const de = String(unidade || '').toLowerCase().trim() || UNID_APARELHO[chave] || 'cm';
  const para = UNID_LAUDO[chave] || 'cm';
  if (de === 'cm' && para === 'mm') v *= 10; else if (de === 'mm' && para === 'cm') v /= 10;
  return Math.round(v * 1000) / 1000;
}

export function dataISO(s) {
  s = String(s || '').trim(); let m;
  if ((m = s.match(/(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

// itens: [{rotulo, valor, unidade}] ; extra: {nome, data_exame, efw_g, efw_dp_g, percentil_peso, ga_aua:{semanas,dias}, bcf}
export function mapearLeitura(itens = [], extra = {}) {
  const r = { nome: String(extra.nome || '').trim(), data: dataISO(extra.data_exame), medidas: {}, nf: null, nbl: null, pfe: '', pfeDp: '', perc: '', gaAuaDias: null, bcf: String(extra.bcf || '').replace(/\D/g, ''), avisos: [], lidos: [] };
  for (const it of itens) {
    const rot = norm(it.rotulo); if (!rot) continue;
    if (rot.includes('*')) continue; // HC* (outra fórmula) não é usado no laudo
    const base = rot.replace(/\*/g, ''); const chave = MAPA[base]; if (!chave) continue;
    if (chave === 'efw') { const g = num(it.valor); if (g != null) r.pfe = String(Math.round(g)); continue; }
    const v = paraUnidadeLaudo(chave, it.valor, it.unidade); if (v == null) continue;
    if (chave === 'nf') r.nf = v; else if (chave === 'nbl') r.nbl = v; else r.medidas[chave] = v;
    r.lidos.push(chave);
  }
  // Prega nucal: no modelo preenchido do médico o valor vem de NBL (a leitura fica editável); NF fica como alternativa
  const pre = r.nbl ?? r.nf; if (pre != null) r.medidas.prega = pre;
  if (r.nf != null && r.nbl != null && trunc1(r.nf) !== trunc1(r.nbl)) r.avisos.push(`Prega nucal: a tela traz NBL ${trunc1(r.nbl)} mm e NF ${trunc1(r.nf)} mm. Usei NBL (como no seu modelo); troque se preferir NF.`);
  if (extra.efw_g != null && !r.pfe) r.pfe = String(Math.round(num(extra.efw_g) || 0) || '');
  if (extra.efw_dp_g != null) r.pfeDp = String(Math.round(num(extra.efw_dp_g) || 0) || '');
  if (extra.percentil_peso != null && extra.percentil_peso !== '') r.perc = String(Math.floor(num(extra.percentil_peso) ?? 0));
  const g = extra.ga_aua; if (g && num(g.semanas) != null) r.gaAuaDias = Math.round(num(g.semanas) * 7 + (num(g.dias) || 0));
  const falt = ['dbp', 'dof', 'cc', 'ca', 'femur'].filter(k => r.medidas[k] == null);
  if (falt.length) r.avisos.push('Não consegui ler: ' + falt.join(', ') + '. Preencha à mão ou envie outra foto.');
  return r;
}

// ---------- Gemini (visão) ----------
export const GEMINI_PADRAO = 'gemini-2.5-flash';
export const keyPropria = () => { try { return localStorage.getItem('pl_gemini') || ''; } catch { return ''; } };
export const getGeminiKey = () => keyPropria() || window.APP_CONFIG?.geminiKey || '';
export const setGeminiKey = k => { try { k ? localStorage.setItem('pl_gemini', k.trim()) : localStorage.removeItem('pl_gemini'); } catch { } };
export const getGeminiModel = () => { try { return localStorage.getItem('pl_gemini_m') || GEMINI_PADRAO; } catch { return GEMINI_PADRAO; } };
export const setGeminiModel = m => { try { m ? localStorage.setItem('pl_gemini_m', m.trim()) : localStorage.removeItem('pl_gemini_m'); } catch { } };

const PROMPT = `Você lê fotos da tela de um relatório de ultrassom obstétrico (aparelho GE). Extraia SOMENTE o que está visível, sem inventar.
Responda em JSON com estas chaves:
{"nome": string|null (campo Nome do paciente), "data_exame": string|null (campo Data de exame, como aparece), "bcf": number|null,
 "efw_g": number|null (peso fetal estimado EFW em gramas), "efw_dp_g": number|null (± do EFW em gramas),
 "percentil_peso": number|null (GP/percentil do peso, ex 21.7), "ga_aua": {"semanas": number, "dias": number}|null (GA(AUA) / idade gestacional ultrassonográfica média),
 "medidas": [{"rotulo": string, "valor": number, "unidade": "cm"|"mm"|"g"}]}
Em "medidas" inclua cada linha de medida da tabela com o rótulo exato (BPD, OFD, HC, HC*, AC, FL, HL, RAD, Ulna, TIB, FIB, Cereb, CM, Vp, NF, NBL etc.) e o valor numérico mostrado na coluna da medida (não a idade gestacional nem o percentil). Mantenha as casas decimais como na tela. Se um número estiver ilegível, omita a linha.`;

function lerBlobComoB64(blob) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); }); }
export async function reduzirImagem(file, max = 1800, q = 0.85) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não foi possível abrir a imagem.')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    return { mime: 'image/jpeg', b64: await lerBlobComoB64(blob), blob };
  } finally { URL.revokeObjectURL(url); }
}

export function erroGemini(status, corpo = '') {
  const t = String(corpo).toLowerCase();
  if (status === 400 && (t.includes('api key') || t.includes('api_key'))) return 'A chave do Gemini não é válida. Confira em Configurações.';
  if (status === 401 || status === 403) return 'A chave do Gemini foi recusada. Confira a chave em Configurações (ou se a API está habilitada para ela).';
  if (status === 429) return 'Limite gratuito do Gemini atingido por agora. Aguarde um minuto e tente de novo.';
  if (status === 404) return 'O modelo do Gemini informado não existe. Ajuste o nome do modelo em Configurações.';
  if (status >= 500) return 'O Gemini está instável no momento. Tente de novo em instantes.';
  return 'Não foi possível ler as fotos com o Gemini (erro ' + status + ').';
}

export async function lerComGemini(imagens, { key = getGeminiKey(), model = getGeminiModel(), fetchFn = fetch } = {}) {
  if (!key) throw Object.assign(new Error('Falta a chave do Gemini (Configurações → Leitura de laudos).'), { semChave: true });
  const parts = [{ text: PROMPT }, ...imagens.map(i => ({ inline_data: { mime_type: i.mime, data: i.b64 } }))];
  let r;
  try {
    r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
    });
  } catch { throw new Error('Sem conexão com a internet para ler as fotos.'); }
  if (!r.ok) { const b = await r.text().catch(() => ''); console.warn('Gemini', r.status, b.slice(0, 300)); throw new Error(erroGemini(r.status, b)); }
  const j = await r.json(); const txt = j.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  let o; try { o = JSON.parse(txt.replace(/^```json\s*|```$/g, '')); } catch { throw new Error('O Gemini respondeu num formato inesperado. Tente de novo com fotos mais nítidas.'); }
  return mapearLeitura(o.medidas || [], o);
}

// ---------- OCR local (Tesseract) — mais simples e menos preciso, mas nada sai do navegador ----------
export function itensDeTextoOCR(texto) {
  const itens = []; const extra = {};
  const t = String(texto || '').replace(/\r/g, '');
  const re = /\b(BPD|OFD|HC\*?|AC|FL|HL|RAD|ULNA|TIB|FIB|CEREB|CM|VP|NF|NBL|EFW)\b[^0-9\n]{0,14}?(\d{1,4}[.,]\d{1,2}|\d{3,4})\s*(cm|mm|g)?/gi;
  let m; while ((m = re.exec(t))) { const rot = m[1]; const v = m[2]; itens.push({ rotulo: rot, valor: num(v), unidade: (m[3] || '').toLowerCase() || (/^efw$/i.test(rot) ? 'g' : '') }); }
  const gp = t.match(/GP[^0-9\n]{0,6}(\d{1,3}[.,]\d)\s*%/i); if (gp) extra.percentil_peso = num(gp[1]);
  const ga = t.match(/GA\s*\(?\s*AUA\s*\)?[^0-9\n]{0,10}(\d{1,2})\s*w\s*(\d)\s*d/i); if (ga) extra.ga_aua = { semanas: +ga[1], dias: +ga[2] };
  const pm = t.match(/(?:\+\/-|±)\s*(\d{2,3})\s*g/); if (pm) extra.efw_dp_g = +pm[1];
  const nm = t.match(/Nome\s*[:=]?\s*([^\n]{3,60})/i); if (nm) extra.nome = nm[1].replace(/[^A-Za-zÀ-ÿ' ]/g, ' ').replace(/\s+/g, ' ').trim();
  const dt = t.match(/Data\s*(?:de\s*)?exame\s*[:=]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4})/i); if (dt) extra.data_exame = dt[1];
  return { itens, extra };
}
function carregarScript(src) { return new Promise((res, rej) => { if (window.Tesseract) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar o leitor de texto (OCR). Verifique a internet.')); document.head.append(s); }); }
async function prepararParaOCR(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(2, 2400 / Math.max(img.naturalWidth, img.naturalHeight)); const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height); let soma = 0;
    for (let i = 0; i < d.data.length; i += 4) { const g = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2]; d.data[i] = d.data[i + 1] = d.data[i + 2] = g; soma += g; }
    const invert = soma / (d.data.length / 4) < 110; // tela escura com letras claras
    for (let i = 0; i < d.data.length; i += 4) { let g = d.data[i]; if (invert) g = 255 - g; g = Math.max(0, Math.min(255, (g - 40) * 1.4)); d.data[i] = d.data[i + 1] = d.data[i + 2] = g; }
    x.putImageData(d, 0, 0); return c;
  } finally { URL.revokeObjectURL(url); }
}
export async function lerComOCR(arquivos, onProgress) {
  await carregarScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  const todos = []; let extra = {}; let k = 0;
  for (const f of arquivos) {
    onProgress?.(`Lendo foto ${++k} de ${arquivos.length}…`);
    const c = await prepararParaOCR(f); const { data } = await window.Tesseract.recognize(c, 'eng', { tessedit_pageseg_mode: '6' });
    const { itens, extra: e } = itensDeTextoOCR(data.text); todos.push(...itens); extra = { ...extra, ...Object.fromEntries(Object.entries(e).filter(([, v]) => v != null)) };
  }
  const r = mapearLeitura(todos, extra); r.avisos.unshift('Leitura por OCR local: menos precisa que o Gemini. Confira cada valor com a foto.'); return r;
}
