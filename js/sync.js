// Sincronização com o Google Drive DO PRÓPRIO USUÁRIO (escopo drive.file: o app só enxerga
// os arquivos que ele mesmo criou na pasta "Prontuário Livre"). Não existe servidor intermediário.
import { state, saveMeta, putRemotePatient, putRemoteConfig, subscribe } from './db.js';
import { debounce } from './util.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER = 'Prontuário Livre';
export const syncInfo = { status: 'off', last: null, msg: '' };
const watchers = new Set();
export const onSync = fn => { watchers.add(fn); return () => watchers.delete(fn); };
const setStatus = (status, msg = '') => { syncInfo.status = status; syncInfo.msg = msg; if (status === 'idle') syncInfo.last = new Date(); watchers.forEach(f => f(syncInfo)); };

export const getClientId = () => localStorage.getItem('pl_cid') || window.APP_CONFIG?.googleClientId || '';
export const setClientId = v => (v ? localStorage.setItem('pl_cid', v.trim()) : localStorage.removeItem('pl_cid'));
export const getPickerKey = () => localStorage.getItem('pl_pk') || window.APP_CONFIG?.googlePickerKey || '';
export const wasConnected = () => localStorage.getItem('pl_drive') === '1';
export const folderUrl = () => (state.meta.drive?.folderId ? `https://drive.google.com/drive/folders/${state.meta.drive.folderId}` : '');

let token = null, tokenExp = 0, running = false;
function loadGIS() {
  return new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = res;
    s.onerror = () => rej(new Error('Não foi possível carregar o login do Google. Verifique sua internet ou se algum bloqueador de anúncios está impedindo.')); document.head.append(s);
  });
}
function getToken(interactive) {
  if (token && Date.now() < tokenExp - 60000) return Promise.resolve(token);
  const cid = getClientId(); if (!cid) return Promise.reject(new Error('Falta configurar o Client ID do Google (veja Configurações).'));
  return loadGIS().then(() => new Promise((res, rej) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: cid, scope: SCOPE, prompt: interactive ? '' : 'none',
      callback: r => { if (r.error) return rej(new Error(friendlyError(r))); token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000; localStorage.setItem('pl_drive', '1'); res(token); },
      error_callback: e => rej(new Error(friendlyError(e))),
    });
    c.requestAccessToken();
  }));
}
// Traduz erros técnicos do Google/rede em mensagens claras em português
export function friendlyError(e, status, body = '') {
  const raw = String(body || (e && (e.error_description || e.message || e.type || e.error)) || e || '');
  const t = raw.toLowerCase();
  if (t.includes('storagequotaexceeded') || t.includes('storage quota')) return 'Seu Google Drive está cheio. Libere espaço em drive.google.com/settings/storage (esvazie a lixeira do Drive e do Gmail) e sincronize de novo. Seus dados continuam salvos neste navegador.';
  if (t.includes('ratelimit') || t.includes('quota exceeded') || status === 429) return 'O Google limitou temporariamente as requisições. Aguarde alguns minutos; a sincronização tenta de novo sozinha.';
  if (t.includes('accessnotconfigured') || t.includes('has not been used') || t.includes('api has not been enabled')) return 'A API do Google Drive não está ativada no projeto do Google Cloud. Ative “Google Drive API” e tente de novo.';
  if (t.includes('insufficientpermissions') || t.includes('insufficient permission') || t.includes('insufficient authentication scopes')) return 'Faltou permissão para acessar o Drive. Desconecte e conecte de novo, marcando a permissão de acesso aos arquivos do app.';
  if (t.includes('access_denied')) return 'Você não autorizou o acesso ao Google Drive. Clique em Conectar e aceite a permissão para ativar o backup.';
  if (t.includes('popup_closed') || t.includes('popup closed') || t.includes('cancel')) return 'A janela de login do Google foi fechada antes de terminar. Tente conectar novamente.';
  if (t.includes('popup_failed') || t.includes('popup')) return 'O navegador bloqueou a janela de login do Google. Permita pop-ups para este site e tente de novo.';
  if (t.includes('origin') || t.includes('redirect_uri') || t.includes('invalid_client') || t.includes('unauthorized_client')) return 'O login do Google não está liberado para este endereço. Confira a “origem JavaScript autorizada” e o Client ID no Google Cloud.';
  if (t.includes('invalid_grant') || t.includes('login_required') || t.includes('interaction_required') || t.includes('consent_required') || status === 401) return 'Sua sessão do Google expirou. Clique em “Reconectar ao Drive”.';
  if (status === 404) return 'Um arquivo do Drive não foi encontrado (talvez apagado). Sincronize de novo.';
  if (status === 403) return 'O Google recusou o acesso ao Drive. Reconecte sua conta; se continuar, verifique permissões e espaço disponível.';
  if (status >= 500) return 'O Google Drive está instável no momento. Tente de novo em alguns minutos.';
  if (t.includes('failed to fetch') || t.includes('networkerror') || t.includes('load failed') || t.includes('internet') || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 'Sem conexão com a internet. Seus dados estão salvos neste navegador e serão enviados ao Drive quando a conexão voltar.';
  return 'Não foi possível sincronizar com o Google Drive. Tente novamente; se persistir, desconecte e conecte a conta.';
}
async function g(url, opts = {}) {
  let r;
  try { r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token, ...(opts.headers || {}) } }); }
  catch (e) { throw Object.assign(new Error(friendlyError(e)), { net: true }); }
  if (r.status === 401) { token = null; throw Object.assign(new Error(friendlyError(null, 401)), { auth: true }); }
  if (!r.ok) { const b = await r.text(); console.warn('Drive', r.status, b.slice(0, 300)); throw Object.assign(new Error(friendlyError(null, r.status, b)), { status: r.status }); }
  return r;
}
async function ensureFolder() {
  const m = (state.meta.drive ||= { files: {} });
  if (m.folderId) return m.folderId;
  const q = encodeURIComponent(`name='${FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const j = await (await g(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&spaces=drive`)).json();
  if (j.files?.length) m.folderId = j.files[0].id;
  else m.folderId = (await (await g('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' }) })).json()).id;
  saveMeta(); return m.folderId;
}
async function listRemote(folderId) {
  const out = new Map(); let pageToken = '';
  do {
    const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
    const j = await (await g(`https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,modifiedTime,appProperties)${pageToken ? '&pageToken=' + pageToken : ''}`)).json();
    for (const f of j.files || []) out.set(f.name, { id: f.id, updatedAt: f.appProperties?.updatedAt || f.modifiedTime });
    pageToken = j.nextPageToken || '';
  } while (pageToken);
  return out;
}
async function upload(name, folderId, obj, fileId) {
  const b = 'plb' + Date.now(); const props = { updatedAt: obj.updatedAt || new Date().toISOString() };
  const meta = fileId ? { appProperties: props } : { name, parents: [folderId], mimeType: 'application/json', appProperties: props };
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(obj)}\r\n--${b}--`;
  const url = fileId ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart&fields=id` : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
  const j = await (await g(url, { method: fileId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
  return j.id;
}
const download = async id => (await g(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json();

async function ensureSub(parent, name) {
  const subs = ((state.meta.drive ||= { files: {} }).subs ||= {}); if (subs[name]) return subs[name];
  const q = encodeURIComponent(`name='${name}' and mimeType='application/vnd.google-apps.folder' and '${parent}' in parents and trashed=false`);
  const j = await (await g(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`)).json();
  subs[name] = j.files?.[0]?.id || (await (await g('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) })).json()).id;
  saveMeta(); return subs[name];
}
// Cria/atualiza um Google Doc (convertido do HTML) com a ficha da paciente, na subpasta "Pré-natal"
export async function exportDocToDrive(key, nome, html, subNome = 'Pré-natal') {
  await getToken(false).catch(e => { throw Object.assign(new Error('Reconecte ao Google Drive (Configurações) para exportar.'), { auth: true }); });
  const folder = await ensureFolder(); const sub = await ensureSub(folder, subNome);
  const ex = ((state.meta.drive.exports) ||= {}); let id = ex[key];
  if (id) { try { await g(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'text/html; charset=UTF-8' }, body: html }); } catch { id = null; } }
  if (!id) {
    const b = 'plx' + Date.now(); const meta = { name: nome, parents: [sub], mimeType: 'application/vnd.google-apps.document' };
    const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n${html}\r\n--${b}--`;
    id = (await (await g('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json()).id;
    ex[key] = id;
  }
  saveMeta(); return `https://docs.google.com/document/d/${id}/edit`;
}

// ---- Importação a partir do Drive: seletor oficial do Google (Picker) ----
// Com o escopo drive.file o app só acessa o que o usuário escolhe aqui (arquivos ou pastas).
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar o seletor do Google Drive. Verifique sua internet.')); document.head.append(s); });
}
export async function pickFromDrive() {
  const key = getPickerKey(), cid = getClientId();
  if (!cid) throw new Error('O login do Google não está configurado neste site.');
  if (!key) throw Object.assign(new Error('O seletor do Drive ainda não foi configurado (falta a chave de API do Google Picker).'), { noKey: true });
  await getToken(true);
  if (!window.gapi?.load) await loadScript('https://apis.google.com/js/api.js');
  await new Promise(r => gapi.load('picker', { callback: r }));
  return new Promise((res, rej) => {
    const P = google.picker;
    const files = new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(true).setMode(P.DocsViewMode.LIST);
    const recent = new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(true).setOwnedByMe(true).setMode(P.DocsViewMode.LIST);
    new P.PickerBuilder().setAppId(cid.split('-')[0]).setOAuthToken(token).setDeveloperKey(key).setLocale('pt-BR')
      .setTitle('Escolha as fichas ou a pasta com as fichas').addView(files).addView(recent).enableFeature(P.Feature.MULTISELECT_ENABLED)
      .setCallback(d => {
        if (d.action === P.Action.PICKED) res(d.docs.map(x => ({ id: x.id, name: x.name, mimeType: x.mimeType, modified: x.lastEditedUtc })));
        else if (d.action === P.Action.CANCEL) res([]);
      }).build().setVisible(true);
  });
}
// Baixa os itens escolhidos como objetos File (Google Docs viram texto; .docx/.zip/.txt vêm como estão)
export async function downloadPicked(docs, onProgress = () => { }) {
  await getToken(false); const out = []; let emptyFolders = 0;
  const FOLDER_T = 'application/vnd.google-apps.folder', GDOC = 'application/vnd.google-apps.document';
  const list = [];
  for (const d of docs) {
    if (d.mimeType === FOLDER_T) {
      let n = 0, pt = '';
      do {
        const q = encodeURIComponent(`'${d.id}' in parents and trashed=false`);
        const j = await (await g(`https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,modifiedTime)${pt ? '&pageToken=' + pt : ''}`)).json();
        for (const f of j.files || []) if (f.mimeType !== FOLDER_T) { list.push({ id: f.id, name: f.name, mimeType: f.mimeType, modified: f.modifiedTime }); n++; }
        pt = j.nextPageToken || '';
      } while (pt);
      if (!n) emptyFolders++;
    } else list.push(d);
  }
  let i = 0;
  for (const d of list) {
    onProgress(++i, list.length, d.name);
    const lm = d.modified ? new Date(d.modified).getTime() : Date.now();
    try {
      if (d.mimeType === GDOC) { const t = await (await g(`https://www.googleapis.com/drive/v3/files/${d.id}/export?mimeType=text/plain`)).text(); out.push(new File([t], /\.\w{2,4}$/.test(d.name) ? d.name : d.name + '.txt', { lastModified: lm })); }
      else if (d.mimeType?.startsWith('application/vnd.google-apps.')) continue;
      else out.push(new File([await (await g(`https://www.googleapis.com/drive/v3/files/${d.id}?alt=media`)).blob()], d.name, { lastModified: lm }));
    } catch (e) { if (e.status === 404 || e.status === 403) continue; throw e; }
  }
  return { files: out, emptyFolders };
}

export async function syncNow({ interactive = false } = {}) {
  if (running) return; if (!getClientId() || (!wasConnected() && !interactive)) return;
  running = true; setStatus('syncing');
  try {
    await getToken(interactive).catch(e => { throw Object.assign(e, { auth: true }); });
    const folderId = await ensureFolder(); const remote = await listRemote(folderId); let up = 0, down = 0;
    const doOne = async (name, local, apply) => {
      const r = remote.get(name);
      if (!r && local) { await upload(name, folderId, local); up++; }
      else if (r && !local) { apply(await download(r.id)); down++; }
      else if (r && local) {
        if ((local.updatedAt || '') > (r.updatedAt || '')) { await upload(name, folderId, local, r.id); up++; }
        else if ((local.updatedAt || '') < (r.updatedAt || '')) { apply(await download(r.id)); down++; }
      }
      remote.delete(name);
    };
    await doOne('config.json', state.config.updatedAt ? state.config : null, putRemoteConfig);
    for (const p of [...state.patients.values()]) await doOne(`pac_${p.id}.json`, p, putRemotePatient);
    for (const name of [...remote.keys()]) if (name.startsWith('pac_')) await doOne(name, null, putRemotePatient);
    saveMeta(); setStatus('idle', `${up} enviados, ${down} recebidos`);
  } catch (e) { setStatus(e.auth ? 'auth' : 'error', e.message); }
  finally { running = false; }
}
export async function connect() { setStatus('syncing'); try { await getToken(true); } catch (e) { setStatus('error', e.message); throw e; } await syncNow({ interactive: true }); }
export function disconnect() { try { if (token) google.accounts.oauth2.revoke(token); } catch { } token = null; localStorage.removeItem('pl_drive'); setStatus('off'); }
export const isConnected = () => wasConnected() && getClientId();

export function startAutoSync() {
  if (wasConnected()) setStatus('auth', 'Clique para reconectar ao Drive');
  const deb = debounce(() => { if (isConnected() && token) syncNow(); }, 5000);
  subscribe(ev => { if (ev.type !== 'remote') deb(); });
  setInterval(() => { if (isConnected() && token && document.visibilityState === 'visible') syncNow(); }, 180000);
  window.addEventListener('beforeunload', e => { if (isConnected() && syncInfo.status !== 'idle' && syncInfo.status !== 'off') { /* aviso leve */ } });
}

// ---- Ponte de fotos (QR code): o celular envia fotos para uma pasta do SEU Drive e o computador as recolhe ----
// Nada passa por servidor nosso: ambos usam a mesma conta Google (escopo drive.file).
export async function relayAuth(interactive) { await getToken(interactive); }
async function relayFolder() { return ensureSub(await ensureFolder(), 'Fotos'); }
export async function relayUpload(sid, blob, nome) {
  const folder = await relayFolder(); const b = 'plr' + Date.now();
  const meta = JSON.stringify({ name: `${sid}_${nome}`, parents: [folder], mimeType: blob.type || 'image/jpeg' });
  const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${blob.type || 'image/jpeg'}\r\n\r\n`, blob, `\r\n--${b}--`]);
  return (await (await g('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json());
}
export async function relayList(sid) {
  const folder = await relayFolder();
  const q = encodeURIComponent(`name contains '${sid}_' and '${folder}' in parents and trashed=false`);
  return (await (await g(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,createdTime)&orderBy=createdTime&pageSize=50`)).json()).files || [];
}
export async function relayDownload(id) { return (await g(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).blob(); }
export async function relayDelete(id) { try { await g(`https://www.googleapis.com/drive/v3/files/${id}`, { method: 'DELETE' }); } catch { } }
