// Laudos de ultrassom: fotos do relatório do aparelho (galeria, câmera ou QR code) → laudo preenchido, revisável e imprimível.
import { $, $$, esc, icon, uid, nowISO, todayStr, toast, debounce, confirmBox, modal, fmtDate } from '../util.js';
import * as db from '../db.js';
import { paperHTML, fitPaper, printPapers } from '../paper.js';
import { patientPicker } from '../components.js';
import { go, newPatientModal } from '../actions.js';
import { LAUDO_TIPOS, MEDIDAS, VARIANTES, novoLaudo, datacao, buildLaudoHTML, trunc1, num, igTxt } from '../laudo-model.js';
import { reduzirImagem, lerComGemini, lerComOCR, getGeminiKey, keyPropria, setGeminiKey, getGeminiModel, setGeminiModel, GEMINI_PADRAO } from '../laudo-extract.js';
import * as sync from '../sync.js';

export const handoff = { data: null }; // leitura feita em #/laudos, usada ao abrir o editor

const novoSid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const fotoUrl = sid => `${location.origin}${location.pathname}#/foto/${sid}`;
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar um componente do app. Verifique a internet.')); document.head.append(s); });
let qrLib = null, peerLib = null;
const carregarQR = () => window.qrcode ? Promise.resolve() : (qrLib ||= loadScript('js/vendor/qrcode.js'));
const carregarPeer = () => window.Peer ? Promise.resolve() : (peerLib ||= loadScript('js/vendor/peerjs.min.js'));
const peerOpts = () => ({ debug: 0, ...(window.APP_CONFIG?.peer || {}) });
const PREF = 'plv-'; // prefixo dos ids de pareamento

// ======================= #/laudos : captura, leitura e lista =======================
export function laudosView(view) {
  let fotos = []; // {file, url}
  let leitura = null; let tipo = 'morf2'; let sid = null;
  const listaLaudos = () => db.listPatients().flatMap(p => p.documents.filter(d => d.type === 'laudo').map(d => ({ p, d }))).sort((a, b) => b.d.createdAt.localeCompare(a.d.createdAt));

  const draw = () => {
    const key = getGeminiKey();
    view.innerHTML = `<h2>${icon('file')} Laudos de ultrassom</h2>
    <div class="card"><h3>1. Fotos do relatório do aparelho</h3>
      <p class="muted sm">Fotografe as telas do relatório do ultrassom (todas as páginas com as medidas). O sistema lê os valores e preenche o laudo; você revisa antes de imprimir.</p>
      <div class="row" style="flex-wrap:wrap;gap:8px">
        <label class="btn pri">${icon('plus')} Tirar foto<input type="file" id="f-cam" accept="image/*" capture="environment" hidden></label>
        <label class="btn">${icon('upload')} Escolher da galeria<input type="file" id="f-gal" accept="image/*" multiple hidden></label>
        <button class="btn" id="b-qr">${icon('search')} Receber do celular (QR code)</button></div>
      <div class="lz-thumbs" id="thumbs">${fotos.map((f, i) => `<div class="lz-th"><img src="${f.url}" alt="Foto ${i + 1}"><button class="icon-btn" data-rm="${i}" aria-label="Remover foto">${icon('x', 14)}</button></div>`).join('') || '<div class="muted sm">Nenhuma foto ainda.</div>'}</div>
      <details class="lz-set" ${key ? '' : 'open'}><summary>Leitura das fotos ${key ? (keyPropria() ? '(Gemini com a sua chave)' : '(Gemini ativo)') : '— configurar'}</summary>
        <label class="f"><span>Sua chave de API do Gemini (opcional; grátis no Google AI Studio)</span><input id="gk" type="password" value="${esc(keyPropria())}" placeholder="${key && !keyPropria() ? 'Usando a chave do site. Cole a sua para trocar' : 'Cole sua chave'}" autocomplete="off"></label>
        <label class="f"><span>Modelo</span><input id="gm" value="${esc(getGeminiModel())}" placeholder="${GEMINI_PADRAO}"></label>
        <p class="hint">Sua chave fica só neste navegador. <b>Atenção (LGPD):</b> as fotos contêm o nome da paciente e são enviadas ao Google (Gemini) para leitura. Sem chave, o app usa OCR no próprio navegador (nada sai do aparelho, porém menos preciso).</p></details>
      <div class="row" style="margin-top:10px"><label class="row sm muted">Tipo de laudo: <select id="tp" style="width:auto">${Object.entries(LAUDO_TIPOS).map(([k, v]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
        <span class="grow"></span><button class="btn" id="b-manual">Preencher sem fotos</button><button class="btn pri" id="b-ler" ${fotos.length && tipo === 'morf2' ? '' : 'disabled'}>Ler fotos e montar laudo</button></div>
      ${tipo === 'doppler' ? '<p class="hint">No Doppler materno os IPs das artérias uterinas são digitados no laudo (a leitura por foto é só para a morfológica).</p>' : ''}
      <div id="lz-status" class="muted sm" role="status"></div></div>
    <div id="rev"></div>
    <div class="card"><h3>Laudos emitidos</h3>${listaLaudos().map(({ p, d }) => `<div class="list-item" data-go="#/laudo/${p.id}/${d.id}"><div class="grow"><b>${esc(d.title)}</b> — ${esc(p.nome)}<br><span class="muted sm">${fmtDate(d.date)}</span></div></div>`).join('') || '<div class="empty">Nenhum laudo salvo ainda.</div>'}</div>`;
    bind(); if (leitura) revisao();
  };

  const addFiles = fl => { [...fl].filter(f => f.type.startsWith('image/')).forEach(f => fotos.push({ file: f, url: URL.createObjectURL(f) })); leitura = null; draw(); };
  const bind = () => {
    $('#f-cam', view).onchange = e => addFiles(e.target.files); $('#f-gal', view).onchange = e => addFiles(e.target.files);
    $('#tp', view).onchange = e => { tipo = e.target.value; draw(); };
    $$('[data-rm]', view).forEach(b => b.onclick = () => { URL.revokeObjectURL(fotos[+b.dataset.rm].url); fotos.splice(+b.dataset.rm, 1); leitura = null; draw(); });
    $$('[data-go]', view).forEach(b => b.onclick = () => go(b.dataset.go));
    $('#gk', view).onchange = e => { setGeminiKey(e.target.value); toast('Chave salva neste navegador'); };
    $('#gm', view).onchange = e => setGeminiModel(e.target.value);
    $('#b-qr', view).onclick = abrirQR;
    $('#b-manual', view).onclick = () => { handoff.data = { ...novoLaudo(tipo) }; escolherPaciente(null); };
    $('#b-ler', view).onclick = ler;
  };
  const status = t => { const s = $('#lz-status', view); if (s) s.textContent = t; };

  async function ler() {
    const btn = $('#b-ler', view); btn.disabled = true; status('Lendo as fotos…');
    try {
      if (getGeminiKey()) { const imgs = []; for (const f of fotos) imgs.push(await reduzirImagem(f.file)); leitura = await lerComGemini(imgs); }
      else leitura = await lerComOCR(fotos.map(f => f.file), status);
      status(''); draw();
    } catch (e) { status(''); btn.disabled = false; toast(e.message, 'err'); }
  }

  // ---- revisão dos valores lidos + escolha da paciente ----
  function revisao() {
    const r = leitura; const box = $('#rev', view); const sug = r.nome ? db.searchPatients(r.nome, 5) : [];
    const campos = MEDIDAS.map(([k, rot, un]) => `<label class="f ${r.medidas[k] == null ? 'lz-miss' : ''}"><span>${rot} (${un})</span><input data-m="${k}" inputmode="decimal" value="${r.medidas[k] != null ? trunc1(r.medidas[k]) : ''}"></label>`).join('');
    box.innerHTML = `<div class="card"><h3>2. Confira o que foi lido</h3>
      ${r.avisos.map(a => `<div class="alert warn">${esc(a)}</div>`).join('')}
      <div class="grid g3"><label class="f"><span>Nome na foto</span><input id="r-nome" value="${esc(r.nome)}"></label><label class="f"><span>Data do exame</span><input type="date" id="r-data" value="${esc(r.data || todayStr())}"></label>
        <label class="f"><span>IG pela biometria (sem + dias)</span><div class="row"><input id="r-gs" inputmode="numeric" value="${r.gaAuaDias != null ? Math.floor(r.gaAuaDias / 7) : ''}" style="width:70px"><input id="r-gd" inputmode="numeric" value="${r.gaAuaDias != null ? r.gaAuaDias % 7 : ''}" style="width:70px"></div></label></div>
      <div class="grid g3 lz-grid">${campos}</div>
      <div class="grid g3"><label class="f"><span>Peso fetal estimado (g)</span><input id="r-pfe" inputmode="numeric" value="${esc(r.pfe)}"></label><label class="f"><span>± (g)</span><input id="r-dp" inputmode="numeric" value="${esc(r.pfeDp)}"></label><label class="f"><span>Percentil do peso (Hadlock)</span><input id="r-perc" inputmode="numeric" value="${esc(r.perc)}"></label></div>
      <p class="hint">Valores em branco (em destaque) não foram lidos — você pode preencher agora ou no laudo. As medidas aparecem truncadas em 1 casa, como nos seus laudos.</p>
      <h3>Paciente</h3><div class="row" style="flex-wrap:wrap;gap:6px">${sug.map(p => `<button class="btn" data-pp="${p.id}">${esc(p.nome)}</button>`).join('')}<button class="btn" id="b-outra">Escolher outra paciente…</button><button class="btn" id="b-nova">Cadastrar nova</button></div>
      ${r.nome && !sug.length ? '<p class="hint">Nenhuma paciente cadastrada com esse nome.</p>' : ''}</div>`;
    const colher = () => {
      const m = {}; $$('[data-m]', box).forEach(i => { const v = num(i.value); if (v != null) m[i.dataset.m] = v; });
      const gs = num($('#r-gs', box).value), gd = num($('#r-gd', box).value) || 0;
      return { nome: $('#r-nome', box).value.trim(), data: $('#r-data', box).value, medidas: m, pfe: $('#r-pfe', box).value.trim(), pfeDp: $('#r-dp', box).value.trim(), perc: $('#r-perc', box).value.trim(), gaAuaDias: gs != null ? Math.round(gs * 7 + gd) : null };
    };
    const seguir = p => { const c = colher(); const d = novoLaudo(tipo); Object.assign(d, { nome: c.nome, data: c.data, medidas: c.medidas, pfe: c.pfe, pfeDp: c.pfeDp, perc: c.perc, gaAuaDias: c.gaAuaDias }); handoff.data = d; go(`#/laudo/${p.id}/novo?tipo=${tipo}`); };
    $$('[data-pp]', box).forEach(b => b.onclick = () => seguir(db.getPatient(b.dataset.pp)));
    $('#b-outra', box).onclick = () => patientPicker({ title: 'Laudo para qual paciente?', onPick: seguir, onNew: n => newPatientModal({ nome: n || $('#r-nome', box).value }) });
    $('#b-nova', box).onclick = () => newPatientModal({ nome: $('#r-nome', box).value });
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function escolherPaciente() { patientPicker({ title: 'Laudo para qual paciente?', onPick: p => go(`#/laudo/${p.id}/novo?tipo=${tipo}`), onNew: n => newPatientModal({ nome: n }) }); }

  // ---- QR code: o celular envia as fotos direto ao computador (WebRTC), sem login e sem passar pelo Drive ----
  async function abrirQR() {
    try { await Promise.all([carregarQR(), carregarPeer()]); } catch (e) { toast(e.message, 'err'); return; }
    sid = novoSid(); const qr = window.qrcode(0, 'M'); qr.addData(fotoUrl(sid)); qr.make();
    const node = document.createElement('div');
    node.innerHTML = `<div class="lz-qr" data-url="${esc(fotoUrl(sid))}">${qr.createSvgTag(5, 2)}</div><p class="sm muted" style="text-align:center;word-break:break-all">Ou abra no celular: ${esc(fotoUrl(sid))}</p><p class="muted sm" style="text-align:center">Aponte a câmera do celular para o QR code e tire as fotos. Elas aparecem aqui na hora. Mantenha esta janela aberta.</p><div id="qr-st" class="sm" style="text-align:center" role="status">Aguardando o celular…</div>`;
    const m = modal({ title: 'Receber fotos do celular', node, actions: [{ label: 'Concluir', cls: 'pri' }] });
    const st = t => { const e = $('#qr-st', m.el); if (e) e.textContent = t; }; let n = 0;
    const peer = new window.Peer(PREF + sid, peerOpts());
    peer.on('error', e => st(['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) ? 'Sem conexão com o serviço de pareamento. Verifique a internet.' : 'Erro de conexão: ' + e.type));
    peer.on('connection', c => {
      c.on('open', () => st('Celular conectado. Tire as fotos.'));
      c.on('data', d => {
        if (!d?.buf) return; n++; const file = new File([d.buf], d.name || `foto${n}.jpg`, { type: d.type || 'image/jpeg' });
        fotos.push({ file, url: URL.createObjectURL(file) }); leitura = null; st(`${n} foto${n > 1 ? 's' : ''} recebida${n > 1 ? 's' : ''}. Pode tirar mais.`);
      });
      c.on('close', () => st('Celular desconectado.'));
    });
    const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); peer.destroy(); if (n) draw(); } }); obs.observe(document.body, { childList: true, subtree: true });
  }
  draw();
  return () => fotos.forEach(f => URL.revokeObjectURL(f.url));
}

// ======================= #/foto/<sessão> : página do celular (sem login) =======================
export function fotoView(view, [sid]) {
  const enviados = []; let conn = null, peer = null, pronto = false; let msg = 'Conectando ao computador…';
  const draw = () => {
    view.innerHTML = `<div class="card" style="max-width:520px;margin:0 auto"><h2>${icon('upload')} Enviar fotos para o computador</h2>
      <p class="muted sm">As fotos vão direto para o computador onde o laudo está aberto. Mantenha aquela tela aberta.</p>
      <div class="row" style="flex-wrap:wrap;gap:8px"><label class="btn pri ${pronto ? '' : 'off'}">${icon('plus')} Tirar foto<input type="file" id="f-cam" accept="image/*" capture="environment" hidden ${pronto ? '' : 'disabled'}></label><label class="btn ${pronto ? '' : 'off'}">${icon('upload')} Escolher da galeria<input type="file" id="f-gal" accept="image/*" multiple hidden ${pronto ? '' : 'disabled'}></label></div>
      <div class="sm" role="status" style="margin-top:10px">${esc(msg)}</div><ul class="lz-sent">${enviados.map(e => `<li>${e.ok ? '✔' : '…'} ${esc(e.nome)}</li>`).join('')}</ul></div>`;
    const env = async fl => {
      for (const f of fl) {
        const it = { nome: `Foto ${enviados.length + 1}`, ok: false }; enviados.push(it); msg = `Enviando ${it.nome}…`; draw();
        try { const im = await reduzirImagem(f, 2200, 0.9); conn.send({ name: `${Date.now()}.jpg`, type: 'image/jpeg', buf: await im.blob.arrayBuffer() }); it.ok = true; }
        catch (e) { msg = 'Falha ao enviar: ' + e.message; draw(); return; }
      }
      msg = 'Enviado! Veja no computador. Pode tirar mais fotos.'; draw();
    };
    $('#f-cam', view)?.addEventListener('change', e => env([...e.target.files])); $('#f-gal', view)?.addEventListener('change', e => env([...e.target.files]));
  };
  draw();
  carregarPeer().then(() => {
    peer = new window.Peer(peerOpts());
    peer.on('error', e => { msg = e.type === 'peer-unavailable' ? 'Não encontrei o computador. Confira se a janela do QR code continua aberta e leia o código de novo.' : 'Erro de conexão: ' + e.type; pronto = false; draw(); });
    peer.on('open', () => {
      conn = peer.connect(PREF + sid, { reliable: true });
      conn.on('open', () => { pronto = true; msg = 'Conectado. Tire as fotos das telas do relatório.'; draw(); });
      conn.on('close', () => { pronto = false; msg = 'Conexão encerrada. Leia o QR code de novo.'; draw(); });
    });
  }).catch(e => { msg = e.message; draw(); });
  return () => { try { peer?.destroy(); } catch { } };
}

// ======================= #/laudo/<paciente>/<id|novo> : editor =======================
export function laudoView(view, [pid, did], q) {
  const p = db.getPatient(pid); if (!p) { view.innerHTML = '<div class="empty">Paciente não encontrada.</div>'; return; }
  const cfg = db.state.config; let saved = did !== 'novo';
  let doc = saved ? p.documents.find(x => x.id === did) : null;
  if (!saved) {
    const tipo = q.tipo in LAUDO_TIPOS ? q.tipo : 'morf2'; const h = handoff.data && handoff.data.tipo === tipo ? handoff.data : novoLaudo(tipo); handoff.data = null;
    const data = { ...h, nome: p.nome, data: h.data || todayStr() }; Object.assign(data, datacao(p, data.data));
    doc = { id: uid(), type: 'laudo', title: `Laudo — ${LAUDO_TIPOS[tipo].curto}`, date: data.data, createdAt: nowISO(), layoutId: p.lastLayoutId || cfg.defaultLayoutId, data, html: '', manual: false };
  }
  if (!doc) { view.innerHTML = '<div class="empty">Laudo não encontrado.</div>'; return; }
  const d = doc.data, dop = d.tipo === 'doppler';
  const layout = () => db.getLayout(doc.layoutId);
  const montar = () => buildLaudoHTML(d, p, cfg.profile);
  doc.html = doc.manual && saved ? doc.html : montar();
  const persist = () => { doc.date = d.data || doc.date; if (!saved) { p.documents.push(doc); saved = true; history.replaceState(null, '', `#/laudo/${p.id}/${doc.id}`); } p.lastLayoutId = doc.layoutId; db.savePatient(p); const s = $('#sv', view); if (s) s.textContent = 'Salvo ✔'; };
  const autosave = debounce(() => { if (saved) persist(); }, 800);
  const drawPaper = () => { const st = $('#stage', view); st.innerHTML = paperHTML(layout(), doc.html, { editable: true, bodyId: 'doc-body' }); fitPaper(st); $('#doc-body', st).addEventListener('input', ev => { doc.html = ev.currentTarget.innerHTML; if (!doc.manual) { doc.manual = true; $('#manual', view).hidden = false; } autosave(); }); };
  const rebuild = () => { Object.assign(d, datacaoMant()); if (doc.manual) { $('#manual', view).hidden = false; return; } doc.html = montar(); drawPaper(); autosave(); };
  // reavalia IG/cronologia quando data ou DUM mudam, preservando US de datação editado à mão
  const datacaoMant = () => { const x = datacao({ prenatal: { dum: d.dum, usgData: d.usg?.data, usgSem: d.usg ? Math.floor(d.usg.ig0 / 7) : '', usgDias: d.usg ? d.usg.ig0 % 7 : '' } }, d.data); return { cronoDias: x.cronoDias, usg: x.usg }; };

  const set = (path, v) => { const ks = path.split('.'); let o = d; ks.slice(0, -1).forEach(k => (o = o[k] ||= {})); o[ks.at(-1)] = v; };
  const I = (path, label, attrs = '') => `<label class="f"><span>${label}</span><input data-p="${path}" ${attrs}></label>`;
  const get = path => path.split('.').reduce((o, k) => o?.[k], d);

  const cab = `<div class="grid g3">${I('data', 'Data do exame', 'type="date"')}${I('dum', 'DUM', 'type="date"')}<div class="f"><span>Cronologia</span><div class="lz-ro" id="crono"></div></div></div>
  <div class="grid g3"><label class="f"><span>US de datação (data)</span><input type="date" id="u-d"></label><label class="f"><span>IG nesse US (sem)</span><input id="u-s" inputmode="numeric"></label><label class="f"><span>dias</span><input id="u-x" inputmode="numeric"></label></div>`;
  const morf = () => `<h3>Medidas</h3><div class="grid g3 lz-grid">${MEDIDAS.map(([k, r, u]) => `<label class="f"><span>${r} (${u})</span><input data-m="${k}" inputmode="decimal"></label>`).join('')}</div>
    <div class="grid g3">${I('bcf', 'BCF (bpm)', 'inputmode="numeric"')}${I('pfe', 'Peso fetal estimado (g)', 'inputmode="numeric"')}${I('pfeDp', '± (g)', 'inputmode="numeric"')}${I('perc', 'Percentil do peso (Hadlock)', 'inputmode="numeric"')}${I('colo', 'Colo do útero (cm, opcional)', 'inputmode="decimal"')}
      <label class="f"><span>Genitália provável (opcional)</span><select data-p="genitalia"><option value="">— não informar —</option><option>masculino</option><option>feminino</option></select></label></div>
    <label class="row"><input type="checkbox" data-c="conclusaoOn.colo"> Incluir medida do colo na conclusão</label>
    <h3>Textos do laudo</h3>${[['situacao', 'Situação fetal'], ['craneo', 'Crânio'], ['face', 'Face'], ['coluna', 'Região cervical e coluna'], ['torax', 'Tórax'], ['coracao', 'Coração'], ['abdome', 'Abdome'], ['membros', 'Membros'], ['cordao', 'Cordão umbilical'], ['placenta', 'Placenta'], ['liquido', 'Líquido amniótico'], ['conclusaoFinal', 'Conclusão (frase final)'], ['rodape', 'Nota de rodapé']].map(([k, t]) => `<details class="lz-tx"><summary>${t}</summary>${VARIANTES[k] ? `<div class="row" style="flex-wrap:wrap;gap:4px;margin:6px 0">${VARIANTES[k].map(([n], i) => `<button class="btn sm" data-var="${k}:${i}">${n}</button>`).join('')}</div>` : ''}<textarea data-p="txt.${k}" rows="3"></textarea></details>`).join('')}
    <label class="f"><span>Achados adicionais na conclusão (um por linha)</span><textarea data-p="conclusaoExtra" rows="2"></textarea></label>
    <label class="f"><span>Observações (opcional)</span><textarea data-p="obs" rows="2"></textarea></label>`;
  const dopp = () => `<div class="grid g3">${I('ipD', 'IP artéria uterina direita', 'inputmode="decimal"')}${I('ipE', 'IP artéria uterina esquerda', 'inputmode="decimal"')}${I('ipM', 'IP médio (vazio = calcula a média)', 'inputmode="decimal"')}${I('vr', 'Valor de referência (VR <)', 'inputmode="decimal"')}</div>
    <p class="hint">O VR varia com a idade gestacional (referência de Gratacós) — confira o valor para a IG desta paciente.</p>
    <label class="f"><span>Técnica</span><textarea data-p="txt.tecnica" rows="2"></textarea></label><label class="f"><span>Conclusão</span><textarea data-p="conclusao" rows="2"></textarea></label><label class="f"><span>Observações (opcional)</span><textarea data-p="obs" rows="2"></textarea></label>`;

  view.innerHTML = `<div class="row" style="margin-bottom:10px;flex-wrap:wrap"><a class="btn sm" href="#/paciente/${p.id}?tab=documentos">← ${esc(p.nome)}</a><h2 class="grow" style="margin:0">${icon('file')} ${esc(LAUDO_TIPOS[d.tipo].label)}</h2>
    <label class="row sm muted">Papel: <select id="lay" style="width:auto">${cfg.layouts.map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></label><span class="save-ind" id="sv">${saved ? 'Salvo ✔' : 'Não salvo'}</span>
    <button class="btn" id="b-save">Salvar</button><button class="btn" id="b-doc">Baixar .doc</button><button class="btn" id="b-drive">Salvar no Drive</button><button class="btn pri" id="b-print">${icon('printer')} Imprimir</button></div>
  <div class="doc-ed"><div class="doc-side card"><h3>Dados do laudo</h3>${cab}${dop ? dopp() : morf()}</div>
    <div><div class="alert warn" id="manual" hidden>Você editou o texto direto no papel; alterações do formulário não serão aplicadas. <button class="btn sm" id="rebuild">Reconstruir a partir do formulário</button></div><div class="paper-stage" id="stage"></div></div></div>`;

  const side = $('.doc-side', view);
  const fill = () => {
    $$('[data-p]', side).forEach(i => { const v = get(i.dataset.p); i.value = v ?? ''; });
    $$('[data-m]', side).forEach(i => { const v = d.medidas?.[i.dataset.m]; i.value = v != null ? trunc1(v) : ''; });
    $$('[data-c]', side).forEach(i => { i.checked = !!get(i.dataset.c); });
    $('#crono', side).textContent = d.cronoDias != null && d.cronoDias >= 0 ? igTxt(d.cronoDias) : '—';
    if (d.usg) { $('#u-d', side).value = d.usg.data; $('#u-s', side).value = Math.floor(d.usg.ig0 / 7); $('#u-x', side).value = d.usg.ig0 % 7; }
  };
  fill();
  side.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.p) set(t.dataset.p, t.value);
    else if (t.dataset.m) { const v = num(t.value); (d.medidas ||= {})[t.dataset.m] = v; if (v == null) delete d.medidas[t.dataset.m]; }
    else if (t.dataset.c) set(t.dataset.c, t.checked);
    else if (['u-d', 'u-s', 'u-x'].includes(t.id)) { const dt = $('#u-d', side).value, s = num($('#u-s', side).value), x = num($('#u-x', side).value) || 0; d.usg = dt && s != null ? { data: dt, ig0: s * 7 + x, igHoje: null } : null; }
    else return;
    if (t.dataset.p === 'data') { d.usg = d.usg || null; }
    rebuild(); $('#crono', side).textContent = d.cronoDias != null && d.cronoDias >= 0 ? igTxt(d.cronoDias) : '—';
  });
  side.addEventListener('click', e => { const b = e.target.closest('[data-var]'); if (!b) return; const [k, i] = b.dataset.var.split(':'); d.txt[k] = VARIANTES[k][+i][1]; const ta = $(`[data-p="txt.${k}"]`, side); ta.value = d.txt[k]; rebuild(); });

  $('#lay', view).value = doc.layoutId; if (doc.manual) $('#manual', view).hidden = false;
  $('#lay', view).onchange = ev => { doc.layoutId = ev.target.value; drawPaper(); if (saved) persist(); };
  $('#rebuild', view).onclick = () => { doc.manual = false; $('#manual', view).hidden = true; rebuild(); };
  $('#b-save', view).onclick = () => { persist(); toast('Laudo salvo'); };
  $('#b-print', view).onclick = () => { persist(); printPapers(layout(), [doc.html]); };
  $('#b-doc', view).onclick = () => {
    const blob = new Blob(['﻿', `<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:11pt">${doc.html}</body></html>`], { type: 'application/msword' }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `Laudo ${p.nome} ${d.data}.doc`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#b-drive', view).onclick = async () => {
    if (!sync.isConnected()) return toast('Conecte o Google Drive em Configurações.', 'err');
    persist(); try { const url = await sync.exportDocToDrive('laudo:' + doc.id, `Laudo ${LAUDO_TIPOS[d.tipo].curto} — ${p.nome} — ${d.data}`, `<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:11pt">${doc.html}</body></html>`, 'Laudos'); window.open(url, '_blank'); toast('Laudo salvo no Drive (pasta Laudos)'); } catch (e) { toast(e.message, 'err'); }
  };
  const onResize = () => fitPaper($('#stage', view)); window.addEventListener('resize', onResize); drawPaper();
  return () => { window.removeEventListener('resize', onResize); if (saved) persist(); };
}
