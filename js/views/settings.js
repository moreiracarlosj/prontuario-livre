// Configurações, ajuda e assistente de primeiro acesso
import { $, $$, esc, icon, bindForm, toast, confirmBox, debounce, downloadFile, readText, imageToDataURL, todayStr } from '../util.js';
import * as db from '../db.js';
import { go } from '../actions.js';
import { syncInfo, onSync, connect, disconnect, syncNow, getClientId, setClientId, folderUrl, isConnected } from '../sync.js';
import { loadDemo } from './dashboard.js';

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const profileFields = () => `<div class="grid g2"><label class="f"><span>Nome completo (como no CRM) *</span><input data-f="profile.nome" placeholder="Dra. Maria Souza"></label>
  <div class="grid g2"><label class="f"><span>CRM *</span><input data-f="profile.crm" inputmode="numeric"></label><label class="f"><span>UF</span><select data-f="profile.uf"><option value=""></option>${UFS.map(u => `<option>${u}</option>`).join('')}</select></label></div>
  <label class="f"><span>Especialidade</span><input data-f="profile.especialidade" list="dl-esp" placeholder="Ginecologia e Obstetrícia"><datalist id="dl-esp"><option>Clínica Médica</option><option>Medicina de Família e Comunidade</option><option>Ginecologia e Obstetrícia</option><option>Médico(a) generalista</option></datalist></label><label class="f"><span>RQE (opcional)</span><input data-f="profile.rqe"></label></div>`;
const serviceFields = () => `<div class="grid g2"><label class="f"><span>Onde você atende (clínica, UBS, hospital)</span><input data-f="profile.servico" placeholder="UBS Centro / Clínica Vida"></label><label class="f"><span>Cidade (aparece na data da assinatura)</span><input data-f="profile.cidade"></label>
  <label class="f"><span>Endereço</span><input data-f="profile.endereco"></label><label class="f"><span>Telefone</span><input data-f="profile.telefone"></label></div>`;

export function onboardingView(view) {
  const cfg = db.state.config; let step = 1;
  const draw = () => {
    view.innerHTML = `<div class="wiz"><div class="steps">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
    <div class="card"><h1>${step === 1 ? 'Bem-vindo(a)! Vamos começar 👋' : step === 2 ? 'Onde você atende?' : 'Onde guardar seus dados?'}</h1>
    ${step === 1 ? `<p class="muted">Leva 1 minuto. Esses dados saem impressos no cabeçalho e na assinatura de receitas, atestados e consultas.</p>${profileFields()}` : ''}
    ${step === 2 ? `${serviceFields()}<div class="row" style="margin-top:10px"><label class="btn">${icon('upload')} Enviar logo (opcional)<input type="file" id="logo" accept="image/*" hidden></label><span class="muted sm" id="logo-s"></span></div><p class="hint">Dica: depois você pode copiar o layout de papéis de prefeituras e hospitais em “Papéis e logos”.</p>` : ''}
    ${step === 3 ? `<div class="alert info">Seus dados ficam <b>no seu navegador</b> e, se você quiser, <b>no seu próprio Google Drive</b> (pasta “Prontuário Livre”). Nenhum servidor nosso guarda informações de pacientes.</div>
      <div class="row"><button class="btn pri" id="drive">${icon('cloud')} Conectar Google Drive</button><button class="btn" id="later">Usar só neste navegador por enquanto</button></div><p class="hint">Você pode conectar o Drive depois, em Configurações. ${getClientId() ? '' : 'O administrador deste site ainda não configurou o login do Google (veja README).'}</p>` : ''}
    <div class="row" style="margin-top:16px">${step > 1 ? '<button class="btn ghost" id="back">Voltar</button>' : ''}<span class="grow"></span>${step < 3 ? '<button class="btn pri" id="next">Continuar</button>' : ''}</div></div>
    ${step === 3 ? '<p class="muted sm" style="text-align:center">Quer só olhar? <a href="#" id="demo">Explorar com uma paciente de exemplo</a></p>' : ''}</div>`;
    if (step < 3) bindForm(view, cfg, () => { });
    $('#back', view)?.addEventListener('click', () => { db.saveConfig(); step--; draw(); });
    $('#next', view)?.addEventListener('click', () => { if (step === 1 && !(cfg.profile.nome.trim() && cfg.profile.crm.trim())) return toast('Informe seu nome e CRM', 'err'); db.saveConfig(); step++; draw(); });
    $('#logo', view)?.addEventListener('change', async ev => { const f = ev.target.files[0]; if (!f) return; const url = await imageToDataURL(f, { maxW: 600, maxH: 600, type: 'image/png' }); cfg.layouts.forEach(l => { if (['l_simples', 'l_pref', 'l_hosp'].includes(l.id)) l.logo = url; }); db.saveConfig(); $('#logo-s', view).textContent = 'Logo adicionado ✔'; });
    const finish = () => { db.saveConfig(); go('#/'); toast('Tudo pronto! Cadastre seu primeiro paciente.'); };
    $('#later', view)?.addEventListener('click', finish);
    $('#drive', view)?.addEventListener('click', async () => { db.saveConfig(); if (!getClientId()) { toast('Login do Google não configurado neste site', 'err'); return; } try { await connect(); finish(); } catch (e) { toast(e.message, 'err'); } });
    $('#demo', view)?.addEventListener('click', ev => { ev.preventDefault(); db.saveConfig(); loadDemo(); go('#/pacientes'); });
  };
  draw();
}

export function settingsView(view) {
  const cfg = db.state.config;
  view.innerHTML = `<h1>Configurações</h1>
  <div class="card"><h3>Seus dados profissionais</h3>${profileFields()}<h4 style="margin-top:14px">Local de atendimento</h4>${serviceFields()}<div class="row" style="margin-top:8px"><span class="save-ind" id="sv">Salvo ✔</span></div></div>
  <div class="card"><div class="card-h">${icon('cloud')}<h3>Google Drive (seu banco de dados)</h3></div><div id="drive-box"></div></div>
  <div class="card"><h3>Atalhos de texto</h3><p class="muted sm" style="margin-top:0">Digite <kbd>;</kbd> + atalho + espaço em qualquer campo (ex.: <kbd>;efn</kbd>) para inserir o texto completo.</p><div id="macros"></div><button class="btn sm" id="mac-add">${icon('plus', 15)} Novo atalho</button></div>
  <div class="card" id="ficha-cfg"><h3>Ficha de pré-natal (impressão e Drive)</h3><p class="muted sm" style="margin-top:0">Ao finalizar uma consulta de pré-natal, a ficha (modelo do serviço, consultas empilhadas) é impressa e, com o Drive conectado, salva como Google Doc em “Prontuário Livre / Pré-natal”.</p>
  <label class="row" style="margin-bottom:8px"><input type="checkbox" data-f="settings.fichaUpper"> Texto em MAIÚSCULAS (como nos modelos atuais)</label>
  <label class="f"><span>Título da ficha (opcional) — variáveis {{risco}} e {{servico}}</span><input data-f="settings.fichaTitulo" placeholder="PRÉ-NATAL {{risco}} {{servico}}"></label></div>
  <div class="card"><h3>Medicamentos favoritos</h3><div id="favs"></div></div>
  <div class="card"><h3>Backup e privacidade</h3><div class="row"><button class="btn" id="exp">${icon('download')} Baixar backup (.json)</button><label class="btn">${icon('upload')} Restaurar backup<input type="file" id="imp" accept=".json,application/json" hidden></label><button class="btn danger right" id="wipe">Apagar dados deste navegador</button></div>
  <p class="hint">Em computador compartilhado, sincronize com o Drive e depois use “Apagar dados deste navegador”. Dados de pacientes são sensíveis (LGPD): use senha e verificação em duas etapas na sua conta Google.</p></div>
  <div class="card"><div class="card-h"><h3>Assistente de IA</h3><span class="badge warn">em breve</span></div><p style="margin:0">Transcrição da conduta por voz e sugestões de exames, medicações e hipóteses diagnósticas estão no plano do projeto (veja PLANO.md). Funcionará de forma opcional e gratuita, usando modelos gratuitos ou rodando no próprio navegador.</p></div>`;
  const sv = debounce(() => { db.saveConfig(); $('#sv', view).textContent = 'Salvo ✔'; }, 500);
  bindForm(view.querySelector('.card'), cfg, () => { $('#sv', view).textContent = 'Salvando…'; sv(); });
  bindForm($('#ficha-cfg', view), cfg, () => sv());

  const driveDraw = () => {
    const box = $('#drive-box', view); if (!box) return; const s = syncInfo.status; const cid = getClientId();
    box.innerHTML = `<p style="margin-top:0">Status: <b>${{ off: 'não conectado', syncing: 'sincronizando…', idle: 'conectado e sincronizado', auth: 'precisa reconectar', error: 'erro' }[s]}</b>${syncInfo.msg ? ` <span class="muted sm">(${esc(syncInfo.msg)})</span>` : ''}</p>
    <div class="row">${s === 'off' || s === 'auth' || s === 'error' ? `<button class="btn pri" id="d-conn">${icon('cloud')} ${s === 'off' ? 'Conectar' : 'Reconectar'} ao Google Drive</button>` : `<button class="btn" id="d-sync">Sincronizar agora</button><button class="btn" id="d-off">Desconectar</button>`}${folderUrl() ? `<a class="btn" target="_blank" rel="noopener" href="${folderUrl()}">Abrir pasta no Drive ↗</a>` : ''}</div>
    <details style="margin-top:12px" ${cid ? '' : 'open'}><summary class="sm"><b>Client ID do Google</b> ${cid ? '(configurado)' : '(necessário)'}</summary><p class="hint">Se o administrador do site já configurou, não precisa mexer. Caso contrário, crie um “ID do cliente OAuth” (aplicativo da Web) no Google Cloud Console, autorize esta origem (<code>${esc(location.origin)}</code>) e cole aqui. Passo a passo no README.</p>
    <div class="add-row"><input id="d-cid" value="${esc(localStorage.getItem('pl_cid') || '')}" placeholder="${cid ? 'usando o ID do site' : 'xxxxxxxx.apps.googleusercontent.com'}"><button class="btn sm" id="d-cid-s">Salvar ID</button></div></details>
    <p class="hint">O app só enxerga a pasta “Prontuário Livre” que ele mesmo cria (permissão <code>drive.file</code>). Seus pacientes ficam em arquivos na SUA conta.</p>`;
    $('#d-conn', box)?.addEventListener('click', async () => { if (!getClientId()) return toast('Cole primeiro o Client ID do Google', 'err'); try { await connect(); toast('Conectado ao Drive'); } catch (e) { toast(e.message, 'err'); } });
    $('#d-sync', box)?.addEventListener('click', () => syncNow({ interactive: true }));
    $('#d-off', box)?.addEventListener('click', () => { disconnect(); });
    $('#d-cid-s', box)?.addEventListener('click', () => { setClientId($('#d-cid', box).value); toast('Client ID salvo'); driveDraw(); });
  };
  const off = onSync(driveDraw); driveDraw();

  const macros = () => { $('#macros', view).innerHTML = cfg.macros.map((m, i) => `<div class="row" style="align-items:flex-start;margin-bottom:6px"><input style="width:110px" data-mk="${i}" value="${esc(m.k)}" placeholder="atalho"><textarea class="grow" rows="2" data-mv="${i}">${esc(m.v)}</textarea><button class="icon-btn" data-md="${i}">${icon('trash', 16)}</button></div>`).join(''); };
  macros();
  $('#macros', view).addEventListener('input', e => { const i = e.target.dataset.mk ?? e.target.dataset.mv; if (i == null) return; if (e.target.dataset.mk != null) cfg.macros[i].k = e.target.value.replace(/\W/g, ''); else cfg.macros[i].v = e.target.value; sv(); });
  $('#macros', view).addEventListener('click', e => { const b = e.target.closest('[data-md]'); if (b) { cfg.macros.splice(+b.dataset.md, 1); db.saveConfig(); macros(); } });
  $('#mac-add', view).onclick = () => { cfg.macros.push({ k: 'novo', v: '' }); macros(); };
  const favs = () => { $('#favs', view).innerHTML = cfg.favMeds.map((f, i) => `<div class="list-item"><span class="grow"><b>${esc(f.nome)}</b><br><span class="muted sm">${esc(f.pos)}</span></span><button class="icon-btn" data-fd="${i}">${icon('trash', 16)}</button></div>`).join('') || '<p class="muted sm" style="margin:0">Na prescrição, clique em ★ ao lado de um medicamento para guardá-lo aqui com a posologia que você usa.</p>'; };
  favs(); $('#favs', view).onclick = e => { const b = e.target.closest('[data-fd]'); if (b) { cfg.favMeds.splice(+b.dataset.fd, 1); db.saveConfig(); favs(); } };

  $('#exp', view).onclick = () => { downloadFile(`prontuario-livre-backup-${todayStr()}.json`, db.exportAll()); toast('Backup baixado — guarde em local seguro'); };
  $('#imp', view).onchange = async ev => { const f = ev.target.files[0]; if (!f) return; try { const n = db.importAll(await readText(f)); toast(`Backup restaurado (${n} pacientes atualizados)`); settingsView(view); } catch (e) { toast(e.message, 'err'); } };
  $('#wipe', view).onclick = async () => { if (await confirmBox('Apagar TODOS os dados deste navegador? Se não estiverem sincronizados com o Drive ou em backup, serão perdidos.', 'Apagar tudo', true)) { await db.wipeLocal(); localStorage.removeItem('pl_drive'); location.hash = '#/'; location.reload(); } };
  return () => { off(); sv.flush(); };
}

export function helpView(view) {
  view.innerHTML = `<h1>Ajuda rápida</h1><div class="help-grid">
  <div class="card"><h3>${icon('bolt')} Atalhos de teclado</h3><p><kbd>Ctrl</kbd>+<kbd>K</kbd> busca paciente ou executa qualquer ação<br><kbd>Ctrl</kbd>+<kbd>P</kbd> imprime a consulta/documento aberto<br><kbd>Ctrl</kbd>+<kbd>S</kbd> salva o documento<br><kbd>Enter</kbd> adiciona medicamento/exame digitado<br><kbd>Esc</kbd> fecha janelas<br><kbd>;efn</kbd>+espaço insere exame físico normal (e outros atalhos de texto)</p></div>
  <div class="card"><h3>${icon('stetho')} Fluxo de uma consulta</h3><ol style="padding-left:18px;margin:0"><li><b>Nova consulta</b> → escolha o paciente e (opcional) um modelo.</li><li>Preencha; tudo é salvo sozinho.</li><li>Adicione prescrição e exames na própria consulta.</li><li><b>Receita / Exames / Atestado</b> geram o documento já preenchido.</li><li><b>Finalizar</b> e imprimir para assinar e arquivar.</li></ol></div>
  <div class="card"><h3>${icon('heart')} Pré-natal</h3><p style="margin:0">Na ficha de uma paciente, “Iniciar pré-natal”: informe a DUM e o app calcula IG, DPP, trimestre, ganho de peso e sugere o retorno. Cada consulta marca alertas (PA, AU, BCF, edema…). Gráficos e resumo para impressão ficam na aba Pré-natal.</p></div>
  <div class="card"><h3>${icon('layout')} Copiar o papel de prefeituras e hospitais</h3><p style="margin:0">Em <a href="#/layouts">Papéis e logos</a> envie a foto/PDF do papel timbrado (vira fundo da página) ou monte um cabeçalho com logo e texto. Ajuste as margens, imprima a página de teste e salve. Escolha o papel em cada documento.</p></div>
  <div class="card"><h3>${icon('lock')} Privacidade</h3><p style="margin:0">Não existe servidor com seus dados. Eles ficam neste navegador e na sua pasta do Google Drive. Faça backup periódico e use verificação em duas etapas na conta Google.</p></div>
  <div class="card"><h3>${icon('alert')} Aviso importante</h3><p style="margin:0">Doses, sugestões de exames e alertas são auxiliares e editáveis; a decisão clínica é sempre do médico. Este sistema imprime documentos para <b>assinatura manuscrita</b>; ele não substitui receita digital com certificado ICP-Brasil.</p></div></div>`;
}
