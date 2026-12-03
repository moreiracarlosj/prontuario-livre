// Componentes reutilizáveis: editor de medicamentos/exames/CID, seletor de paciente, gráficos.
import { $, $$, esc, icon, modal, toast, norm } from './util.js';
import { state, searchPatients, saveConfig } from './db.js';
import { MEDS, ALL_EXAMS, EXAM_PACKS, CID } from './data.js';
import { ageText } from './util.js';

export function initDatalists() {
  const el = document.createElement('div'); el.hidden = true;
  el.innerHTML = `<datalist id="dl-meds">${MEDS.map(m => `<option value="${esc(m[0])}">`).join('')}</datalist>
  <datalist id="dl-exams">${ALL_EXAMS.map(m => `<option value="${esc(m)}">`).join('')}</datalist>
  <datalist id="dl-cid">${CID.map(c => `<option value="${esc(c[0] + ' — ' + c[1])}">`).join('')}</datalist>`;
  document.body.append(el);
}
const medByName = n => MEDS.find(m => m[0] === n);

// ── Medicamentos ──
export function medsEditor(items, onChange) {
  const root = document.createElement('div'); root.className = 'meds';
  const favs = () => state.config.favMeds;
  const render = () => {
    root.innerHTML = `<div class="med-list">${items.map((it, i) => `<div class="med-row" data-i="${i}">
      <div class="med-n"><span class="num">${i + 1}</span><input data-k="nome" value="${esc(it.nome)}" placeholder="Medicamento e apresentação"><input data-k="qtd" class="qtd" value="${esc(it.qtd || '')}" placeholder="Quantidade"></div>
      <textarea data-k="pos" rows="2" placeholder="Posologia: como tomar, frequência, duração">${esc(it.pos || '')}</textarea>
      <div class="med-a"><button type="button" class="icon-btn" data-a="fav" title="Salvar nos favoritos">${icon('check', 16)}★</button><button type="button" class="icon-btn" data-a="up" title="Subir">↑</button><button type="button" class="icon-btn" data-a="del" title="Remover">${icon('trash', 16)}</button></div></div>`).join('')}</div>
    <div class="add-row"><input class="grow" list="dl-meds" id="med-in" placeholder="＋ Digite o nome do medicamento e pressione Enter" autocomplete="off"><button type="button" class="btn sm" id="med-add">Adicionar</button></div>
    ${favs().length ? `<div class="chips"><span class="muted sm">Favoritos:</span> ${favs().map((f, i) => `<button type="button" class="chip" data-fav="${i}" title="${esc(f.pos)}">${esc(f.nome)}</button>`).join('')}</div>` : ''}`;
  };
  let lastAdd = 0;
  const add = name => {
    name = name.trim(); if (!name || Date.now() - lastAdd < 400) return; lastAdd = Date.now(); const m = medByName(name);
    items.push({ nome: name, pos: m ? m[1] : '', qtd: m ? m[2] : '' }); onChange?.(); render(); $('#med-in', root).focus();
  };
  root.addEventListener('input', e => { const row = e.target.closest('.med-row'); if (!row || !e.target.dataset.k) return; items[+row.dataset.i][e.target.dataset.k] = e.target.value; onChange?.(true); });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'med-add') return add($('#med-in', root).value);
    if (b.dataset.fav != null) { const f = favs()[+b.dataset.fav]; items.push({ ...f }); onChange?.(); return render(); }
    const row = b.closest('.med-row'); if (!row) return; const i = +row.dataset.i;
    if (b.dataset.a === 'del') { items.splice(i, 1); onChange?.(); render(); }
    if (b.dataset.a === 'up' && i > 0) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; onChange?.(); render(); }
    if (b.dataset.a === 'fav') { const it = items[i]; if (!it.nome) return; if (!favs().some(f => f.nome === it.nome)) { favs().push({ nome: it.nome, pos: it.pos, qtd: it.qtd }); saveConfig(); toast('Salvo nos favoritos'); render(); } }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'med-in') { e.preventDefault(); add(e.target.value); } });
  root.addEventListener('change', e => { if (e.target.id === 'med-in' && medByName(e.target.value)) add(e.target.value); });
  render(); root.refresh = render; return root;
}

// ── Exames ──
export function examsEditor(items, onChange) {
  const root = document.createElement('div'); root.className = 'exams';
  const packs = () => [...EXAM_PACKS, ...(state.config.customPacks || [])];
  const render = () => {
    root.innerHTML = `<div class="chips">${items.map((x, i) => `<span class="chip sel">${esc(x)} <button type="button" data-del="${i}" aria-label="Remover">×</button></span>`).join('') || '<span class="muted sm">Nenhum exame selecionado</span>'}</div>
    <div class="add-row"><input class="grow" list="dl-exams" id="ex-in" placeholder="＋ Digite o exame e pressione Enter (aceita texto livre)" autocomplete="off"><button type="button" class="btn sm" id="ex-add">Adicionar</button></div>
    <div class="chips"><span class="muted sm">Pacotes:</span> ${packs().map((p, i) => `<button type="button" class="chip" data-pack="${i}">${esc(p.nome)}</button>`).join('')}</div>`;
  };
  const add = v => { v = v.trim(); if (v && !items.includes(v)) { items.push(v); onChange?.(); } render(); $('#ex-in', root).focus(); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'ex-add') return add($('#ex-in', root).value);
    if (b.dataset.del != null) { items.splice(+b.dataset.del, 1); onChange?.(); render(); }
    if (b.dataset.pack != null) { packs()[+b.dataset.pack].itens.forEach(x => { if (!items.includes(x)) items.push(x); }); onChange?.(); render(); }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ex-in') { e.preventDefault(); add(e.target.value); } });
  root.addEventListener('change', e => { if (e.target.id === 'ex-in' && ALL_EXAMS.includes(e.target.value)) add(e.target.value); });
  render(); root.refresh = render; return root;
}

// ── CID / hipóteses ──
export function cidEditor(items, onChange) {
  const root = document.createElement('div'); root.className = 'cid';
  const render = () => {
    root.innerHTML = `<div class="chips">${items.map((h, i) => `<span class="chip sel">${h.cid ? `<b>${esc(h.cid)}</b> ` : ''}${esc(h.desc)} <button type="button" data-del="${i}" aria-label="Remover">×</button></span>`).join('')}</div>
    <div class="add-row"><input class="grow" list="dl-cid" id="cid-in" placeholder="＋ Hipótese diagnóstica: digite o código ou nome (ex.: I10, diabetes, gestação)" autocomplete="off"><button type="button" class="btn sm" id="cid-add">Adicionar</button></div>`;
  };
  const add = v => {
    v = v.trim(); if (!v) return; const m = v.match(/^([A-Z]\d{2}(?:\.\d)?)\s*—\s*(.+)$/);
    let h; if (m) h = { cid: m[1], desc: m[2] }; else { const c = CID.find(c => c[0].toLowerCase() === v.toLowerCase()); h = c ? { cid: c[0], desc: c[1] } : { cid: '', desc: v }; }
    if (!items.some(x => x.cid === h.cid && x.desc === h.desc)) { items.push(h); onChange?.(); } render(); $('#cid-in', root).focus();
  };
  root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'cid-add') return add($('#cid-in', root).value); if (b.dataset.del != null) { items.splice(+b.dataset.del, 1); onChange?.(); render(); } });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'cid-in') { e.preventDefault(); add(e.target.value); } });
  root.addEventListener('change', e => { if (e.target.id === 'cid-in' && / — /.test(e.target.value)) add(e.target.value); });
  render(); return root;
}

// ── Seletor de paciente ──
export function patientPicker({ title = 'Escolher paciente', onPick, allowNew = true, onNew }) {
  const node = document.createElement('div');
  node.innerHTML = `<input class="big-input" id="pp-q" placeholder="Digite nome, CPF ou telefone…" autocomplete="off"><div class="pp-list" id="pp-l"></div>${allowNew ? `<button class="btn" id="pp-new">${icon('plus')} Cadastrar novo paciente</button>` : ''}`;
  let m, sel = 0, res = [];
  const draw = () => {
    res = searchPatients($('#pp-q', node).value, 8); sel = 0;
    $('#pp-l', node).innerHTML = res.map((p, i) => `<button class="pp-item ${i === 0 ? 'on' : ''}" data-i="${i}"><b>${esc(p.nome)}</b><span class="muted sm">${esc(ageText(p.nascimento))}${p.sexo === 'F' && p.prenatal && !p.prenatal.encerrada ? ' · gestante' : ''}</span></button>`).join('') || '<p class="muted">Nenhum paciente encontrado.</p>';
  };
  const pick = i => { const p = res[i]; if (p) { m.close(); onPick(p); } };
  m = modal({ title, node, onOpen: draw });
  node.addEventListener('input', draw);
  node.addEventListener('click', e => { const b = e.target.closest('.pp-item'); if (b) pick(+b.dataset.i); if (e.target.closest('#pp-new')) { m.close(); onNew?.($('#pp-q', node).value); } });
  node.addEventListener('keydown', e => {
    const items = $$('.pp-item', node);
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); } else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); } else if (e.key === 'Enter') { e.preventDefault(); return pick(sel); } else return;
    items.forEach((x, i) => x.classList.toggle('on', i === sel)); e.preventDefault();
  });
  return m;
}

// ── Gráfico de linhas simples (SVG) ──
export function lineChart({ points, band, ref, xd, yd, xl, yl, w = 420, h = 220 }) {
  const m = { l: 36, r: 10, t: 10, b: 30 }, W = w - m.l - m.r, H = h - m.t - m.b;
  const X = x => m.l + (x - xd[0]) / (xd[1] - xd[0]) * W, Y = y => m.t + H - (y - yd[0]) / (yd[1] - yd[0]) * H;
  let s = `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img">`;
  for (let x = Math.ceil(xd[0] / 4) * 4; x <= xd[1]; x += 4) s += `<line x1="${X(x)}" x2="${X(x)}" y1="${m.t}" y2="${m.t + H}" class="grid"/><text x="${X(x)}" y="${h - 14}" class="ax" text-anchor="middle">${x}</text>`;
  const ystep = (yd[1] - yd[0]) > 30 ? 10 : 5;
  for (let y = Math.ceil(yd[0] / ystep) * ystep; y <= yd[1]; y += ystep) s += `<line x1="${m.l}" x2="${m.l + W}" y1="${Y(y)}" y2="${Y(y)}" class="grid"/><text x="${m.l - 5}" y="${Y(y) + 3}" class="ax" text-anchor="end">${y}</text>`;
  if (band) { const up = band.map(b => `${X(b.x)},${Y(b.hi)}`), lo = band.map(b => `${X(b.x)},${Y(b.lo)}`).reverse(); s += `<polygon points="${up.concat(lo).join(' ')}" class="band"/>`; }
  if (ref) s += `<polyline points="${ref.map(r => `${X(r.x)},${Y(r.y)}`).join(' ')}" class="ref"/>`;
  if (points.length) { s += `<polyline points="${points.map(p => `${X(p.x)},${Y(p.y)}`).join(' ')}" class="ln"/>${points.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3.5" class="pt"><title>${p.x.toFixed(1)} sem: ${p.y}</title></circle>`).join('')}`; }
  s += `<text x="${m.l + W / 2}" y="${h - 1}" class="ax" text-anchor="middle">${xl}</text><text x="8" y="${m.t + H / 2}" class="ax" transform="rotate(-90 8 ${m.t + H / 2})" text-anchor="middle">${yl}</text></svg>`;
  return s;
}
