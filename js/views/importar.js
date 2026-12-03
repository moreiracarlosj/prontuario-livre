// Importação de fichas de pré-natal já existentes (.docx/.txt/.html/.zip ou texto colado)
import { $, $$, esc, icon, toast, fmtDate } from '../util.js';
import { readFiles, parseText, commitFicha, findExisting } from '../importer.js';
import { go } from '../actions.js';

export function importarView(view) {
  let items = [];
  view.innerHTML = `<h1>Importar consultas anteriores</h1>
  <div class="card"><p style="margin-top:0">Traga o histórico que você já tem para dentro do sistema: cada documento vira uma paciente com o pré-natal e todas as consultas já registradas. Formato reconhecido: <b>NOME / CARTÃO SUS / MOTIVO… / “1ª CONSULTA” / G_P_A, IG (US e DUM) / EF / HD / CD</b> (o mesmo modelo usado no serviço).</p>
  <ol class="sm" style="padding-left:18px"><li>No Google Drive, selecione os documentos da pasta → clique direito → <b>Fazer download</b> (o Drive entrega um .zip com arquivos .docx).</li><li>Escolha o .zip (ou os .docx) abaixo, ou arraste para esta página. Também vale colar o texto de um documento.</li><li>Confira a prévia (datas, IG, pacientes) e clique em <b>Importar</b>.</li></ol>
  <label class="btn pri">${icon('upload')} Escolher arquivos (.zip, .docx, .txt)<input type="file" id="files" multiple accept=".zip,.docx,.txt,.html,.htm,.md" hidden></label>
  <details style="margin-top:10px"><summary class="sm">Ou colar o texto de um documento</summary><textarea id="paste" rows="7" placeholder="Cole aqui o conteúdo do documento…" style="margin-top:6px"></textarea><button class="btn sm" id="go-paste" style="margin-top:6px">Analisar texto</button></details>
  <p class="hint">Os arquivos são lidos no seu navegador; nada é enviado a servidores. Já existe uma paciente com o mesmo nome? As consultas são <b>somadas</b> à ficha dela (datas repetidas são ignoradas).</p></div><div id="res"></div>`;
  view.addEventListener('dragover', e => e.preventDefault());
  view.addEventListener('drop', e => { e.preventDefault(); handle([...e.dataTransfer.files]); });
  $('#files', view).onchange = e => handle([...e.target.files]);
  $('#go-paste', view).onclick = () => { const t = $('#paste', view).value.trim(); if (!t) return; items = [{ f: parseText(t, 'texto colado'), on: true }]; draw(); };
  async function handle(files) {
    if (!files.length) return; toast('Lendo arquivos…');
    try { const docs = await readFiles(files); items = docs.map(d => ({ f: parseText(d.text, d.name, d.year), on: true })); if (!items.length) toast('Nenhum arquivo .docx/.txt encontrado', 'err'); draw(); } catch (e) { toast(e.message, 'err'); }
  }
  function draw() {
    const ok = items.filter(i => i.f.ok).length;
    $('#res', view).innerHTML = `<div class="card"><div class="card-h"><h3>Prévia: ${items.length} arquivo(s), ${ok} reconhecido(s)</h3><button class="btn pri right" id="do" ${ok ? '' : 'disabled'}>Importar selecionados</button></div>
    ${items.map((it, k) => { const f = it.f, ex = f.ok && findExisting(f.paciente.nome); return `<details class="sec" ${items.length <= 3 ? 'open' : ''}><summary class="row" style="cursor:pointer"><input type="checkbox" data-on="${k}" ${it.on && f.ok ? 'checked' : ''} ${f.ok ? '' : 'disabled'}><b>${esc(f.paciente.nome || f.fileName || 'sem nome')}</b>
      ${f.ok ? `<span class="badge">${f.consultas.length} consulta(s)</span>${f.risco === 'alto' ? '<span class="badge dan">alto risco</span>' : ''}${ex ? '<span class="badge warn">já existe — será mesclada</span>' : '<span class="badge gray">nova paciente</span>'}` : '<span class="badge dan">não reconhecido</span>'}<span class="muted sm">${esc(f.fileName)}</span></summary>
      ${f.warnings.map(w => `<div class="alert warn">${esc(w)}</div>`).join('')}
      ${f.ok ? `<div class="sm muted" style="margin:6px 0">G${esc(f.gestacao.g)}P${esc(f.gestacao.p)}A${esc(f.gestacao.a)} · DUM ${f.gestacao.dum ? fmtDate(f.gestacao.dum) : '—'} · USG ${f.gestacao.usData ? fmtDate(f.gestacao.usData) + ' (' + f.gestacao.usSem + '+' + f.gestacao.usDias + ')' : '—'} · idade ${esc(f.paciente.idade || '—')}</div>
      <table class="tbl"><thead><tr><th>#</th><th>Data</th><th>Queixa / HD</th><th>PA</th><th>Peso</th><th>AU</th><th>BCF</th></tr></thead><tbody>${f.consultas.map((c, j) => `<tr><td>${c.n}</td><td><input type="date" value="${c.date}" data-d="${k}.${j}" style="width:145px"></td><td class="sm">${esc((c.queixa || c.hd.join('; ')).slice(0, 70))}</td><td>${esc(c.vitals.pa)}</td><td>${esc(c.vitals.peso)}</td><td>${esc(c.au)}</td><td>${esc(c.bcf)}</td></tr>`).join('')}</tbody></table>` : ''}</details>`; }).join('')}</div>`;
    $$('[data-on]', view).forEach(c => c.onchange = () => { items[+c.dataset.on].on = c.checked; });
    $$('[data-d]', view).forEach(c => c.onchange = () => { const [k, j] = c.dataset.d.split('.').map(Number); items[k].f.consultas[j].date = c.value; items[k].f.consultas[j].dateEstimated = false; });
    $('#do', view)?.addEventListener('click', () => {
      let np = 0, nc = 0, ig = 0, last = null; const sel = items.filter(i => i.on && i.f.ok);
      for (const it of sel) { const r = commitFicha(it.f); np += r.criado ? 1 : 0; nc += r.novas; ig += r.ignoradas; last = r.patient; }
      toast(`Importado: ${np} paciente(s) nova(s), ${nc} consulta(s)${ig ? `, ${ig} já existiam` : ''}`);
      go(sel.length === 1 && last ? `#/paciente/${last.id}?tab=prenatal` : '#/pacientes');
    });
  }
}
