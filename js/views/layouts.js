// Gerenciador de layouts de papel: logos, cabeçalhos, rodapés e papel timbrado (imagem/PDF de fundo).
import { $, $$, esc, icon, bindForm, toast, confirmBox, modal, imageToDataURL, pdfToDataURL, debounce, todayStr } from '../util.js';
import * as db from '../db.js';
import { LAYOUT_PRESETS, newLayout } from '../data.js';
import { paperHTML, fitPaper, printPapers } from '../paper.js';
import { BUILDERS } from '../docs.js';
import { go } from '../actions.js';

const SAMPLE_P = { nome: 'Paciente de Exemplo', nascimento: '1985-06-15', cpf: '12345678900', endereco: 'Rua Exemplo, 100 — Centro' };
const sampleBody = () => BUILDERS.receita({ data: todayStr(), itens: [{ nome: 'Dipirona 500 mg comprimido', pos: 'Tomar 1 comprimido por via oral a cada 6 horas, se dor ou febre.', qtd: '1 caixa' }, { nome: 'Omeprazol 20 mg cápsula', pos: 'Tomar 1 cápsula em jejum por 30 dias.', qtd: '30 cápsulas' }] }, SAMPLE_P);

export function layoutView(view, [id]) {
  const cfg = db.state.config;
  const cur = id ? cfg.layouts.find(l => l.id === id) : null;
  if (!cur) {
    view.innerHTML = `<div class="row" style="margin-bottom:12px"><h1 class="grow" style="margin:0">Papéis e logos</h1><button class="btn pri" id="new">${icon('plus')} Novo layout</button></div>
    <div class="alert info">Aqui você cria os modelos de papel usados nas receitas, atestados, pedidos de exames e impressão das consultas: com logo e cabeçalho de prefeitura/hospital <b>ou</b> enviando uma foto/PDF do papel timbrado que já existe.</div>
    <div class="grid g3">${cfg.layouts.map(l => `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${esc(l.name)}</h3>${l.id === cfg.defaultLayoutId ? '<span class="badge">padrão</span>' : ''}</div><div class="muted sm" style="margin:6px 0">${l.pageSize} · ${l.bgImage ? 'papel timbrado (imagem)' : l.logo ? 'com logo' : 'só texto'}</div><a class="btn sm" href="#/layouts/${l.id}">${icon('edit', 15)} Editar</a> <button class="btn sm" data-dup="${l.id}">${icon('copy', 15)} Duplicar</button></div>`).join('')}</div>`;
    $('#new', view).onclick = () => {
      const node = document.createElement('div'); node.className = 'quick';
      node.innerHTML = Object.entries(LAYOUT_PRESETS).map(([k, v]) => `<button data-p="${k}"><b>${esc(v.name)}</b></button>`).join('');
      const m = modal({ title: 'Começar de qual modelo?', node }); node.onclick = e => { const b = e.target.closest('button'); if (!b) return; const l = newLayout(b.dataset.p, { name: LAYOUT_PRESETS[b.dataset.p].name.replace(/ \(.*\)/, '') + ' — novo' }); cfg.layouts.push(l); db.saveConfig(); m.close(); go('#/layouts/' + l.id); };
    };
    view.onclick = e => { const b = e.target.closest('[data-dup]'); if (!b) return; const l = JSON.parse(JSON.stringify(cfg.layouts.find(x => x.id === b.dataset.dup))); l.id = 'l' + Math.random().toString(36).slice(2, 8); l.name += ' (cópia)'; cfg.layouts.push(l); db.saveConfig(); go('#/layouts/' + l.id); };
    return;
  }
  const l = cur; l.margins ||= { t: 15, r: 18, b: 18, l: 18 };
  view.innerHTML = `<div class="row" style="margin-bottom:12px"><a class="btn sm" href="#/layouts">← Layouts</a><h2 class="grow" style="margin:0">Editar papel</h2><span class="save-ind" id="sv">Salvo ✔</span><button class="btn" id="test">${icon('printer')} Imprimir página de teste</button></div>
  <div class="lay-ed"><div class="card"><label class="f"><span>Nome do layout</span><input data-f="name"></label>
    <div class="grid g2" style="margin-top:8px"><label class="f"><span>Tamanho</span><select data-f="pageSize"><option>A4</option><option>A5</option></select></label><label class="f"><span>Fonte</span><select data-f="font"><option value="sans">Sem serifa</option><option value="serif">Com serifa</option></select></label>
    <label class="f"><span>Tamanho da letra (pt)</span><input type="number" min="8" max="16" data-f="fontSize"></label><label class="f"><span>Cor de destaque</span><input type="color" data-f="accent" style="padding:2px;height:36px"></label></div>
    <h4 style="margin-top:14px">① Copiar um papel já existente</h4><p class="hint" style="margin-top:0">Envie uma <b>foto, imagem ou PDF</b> de um documento/papel timbrado da prefeitura ou hospital. Ele vira o fundo da página — depois ajuste as margens para o texto cair na área em branco.</p>
    <div class="row"><label class="btn sm">${icon('upload', 15)} Fundo da página (imagem/PDF)<input type="file" id="f-bg" accept="image/*,application/pdf" hidden></label>${l.bgImage ? '<button class="btn sm" id="rm-bg">Remover fundo</button>' : ''}</div>
    <div class="row" style="margin-top:6px"><label class="btn sm">Faixa de cabeçalho (imagem)<input type="file" id="f-hi" accept="image/*" hidden></label>${l.headerImage ? '<button class="btn sm" id="rm-hi">Remover</button>' : ''}<label class="btn sm">Faixa de rodapé<input type="file" id="f-fi" accept="image/*" hidden></label>${l.footerImage ? '<button class="btn sm" id="rm-fi">Remover</button>' : ''}</div>
    <h4 style="margin-top:14px">② Ou montar cabeçalho com logo e texto</h4>
    <div class="row"><label class="btn sm">${icon('upload', 15)} Logo (PNG/JPG)<input type="file" id="f-logo" accept="image/*" hidden></label>${l.logo ? '<button class="btn sm" id="rm-logo">Remover logo</button>' : ''}</div>
    <div class="grid g3" style="margin-top:6px"><label class="f"><span>Posição do logo</span><select data-f="logoPos"><option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option></select></label><label class="f"><span>Altura do logo (mm)</span><input type="number" min="8" max="50" data-f="logoH"></label><label class="f"><span>Cabeçalho de texto</span><select data-f="headerMode"><option value="texto">Mostrar</option><option value="nenhum">Ocultar</option></select></label></div>
    <label class="f" style="margin-top:6px"><span>Linha 1 (título)</span><input data-f="h1"></label><label class="f"><span>Linha 2</span><input data-f="h2"></label><label class="f"><span>Linha 3 (endereço, telefone…)</span><input data-f="h3"></label><label class="f"><span>Rodapé</span><input data-f="footer"></label>
    <p class="hint">Variáveis: {{servico}} {{medico}} {{crm}} {{especialidade}} {{endereco}} {{telefone}} {{cidade}}</p>
    <h4 style="margin-top:14px">③ Margens da área de texto (mm)</h4><div class="grid g4"><label class="f"><span>Topo</span><input type="number" data-f="margins.t"></label><label class="f"><span>Direita</span><input type="number" data-f="margins.r"></label><label class="f"><span>Base</span><input type="number" data-f="margins.b"></label><label class="f"><span>Esquerda</span><input type="number" data-f="margins.l"></label></div>
    <label class="row" style="margin-top:8px"><input type="checkbox" id="area"> Mostrar área de escrita na prévia</label>
    <div class="row" style="margin-top:14px"><button class="btn pri sm" id="def">Usar como padrão</button>${cfg.layouts.length > 1 ? '<button class="btn danger sm right" id="del">Excluir layout</button>' : ''}</div></div>
    <div><div class="paper-stage" id="stage"></div><p class="hint">Prévia com receita de exemplo. A impressão usa exatamente este desenho.</p></div></div>`;
  const stage = $('#stage', view);
  const draw = () => { stage.innerHTML = paperHTML(l, sampleBody()); fitPaper(stage); stage.classList.toggle('show-area', $('#area', view).checked); };
  const save = debounce(() => { db.saveConfig(); $('#sv', view).textContent = 'Salvo ✔'; }, 500);
  bindForm(view.querySelector('.card'), l, () => { l.margins.t = +l.margins.t || 0; $('#sv', view).textContent = 'Salvando…'; save(); draw(); });
  $('#area', view).onchange = draw;
  const upload = (id, key, opts, rm) => $('#' + id, view)?.addEventListener('change', async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try { l[key] = f.type === 'application/pdf' ? await pdfToDataURL(f) : await imageToDataURL(f, opts); db.saveConfig(); toast('Imagem aplicada'); layoutView(view, [l.id]); } catch (e) { toast(e.message || 'Não foi possível ler o arquivo', 'err'); }
  });
  upload('f-bg', 'bgImage', { maxW: 1240, maxH: 1754 }); upload('f-hi', 'headerImage', { maxW: 1400, maxH: 400, type: 'image/png' }); upload('f-fi', 'footerImage', { maxW: 1400, maxH: 400, type: 'image/png' }); upload('f-logo', 'logo', { maxW: 600, maxH: 600, type: 'image/png' });
  [['rm-bg', 'bgImage'], ['rm-hi', 'headerImage'], ['rm-fi', 'footerImage'], ['rm-logo', 'logo']].forEach(([b, k]) => $('#' + b, view)?.addEventListener('click', () => { l[k] = null; db.saveConfig(); layoutView(view, [l.id]); }));
  $('#def', view).onclick = () => { cfg.defaultLayoutId = l.id; db.saveConfig(); toast('Layout definido como padrão'); };
  $('#del', view)?.addEventListener('click', async () => { if (await confirmBox('Excluir este layout?', 'Excluir', true)) { cfg.layouts = cfg.layouts.filter(x => x.id !== l.id); if (cfg.defaultLayoutId === l.id) cfg.defaultLayoutId = cfg.layouts[0].id; db.saveConfig(); go('#/layouts'); } });
  $('#test', view).onclick = () => printPapers(l, [sampleBody()]);
  const onResize = () => fitPaper(stage); window.addEventListener('resize', onResize); draw();
  return () => { window.removeEventListener('resize', onResize); save.flush(); };
}
