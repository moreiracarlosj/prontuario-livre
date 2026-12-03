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
export const wasConnected = () => localStorage.getItem('pl_drive') === '1';
export const folderUrl = () => (state.meta.drive?.folderId ? `https://drive.google.com/drive/folders/${state.meta.drive.folderId}` : '');

let token = null, tokenExp = 0, running = false;
function loadGIS() {
  return new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = res;
    s.onerror = () => rej(new Error('Não foi possível carregar o login do Google. Verifique sua internet.')); document.head.append(s);
  });
}
function getToken(interactive) {
  if (token && Date.now() < tokenExp - 60000) return Promise.resolve(token);
  const cid = getClientId(); if (!cid) return Promise.reject(new Error('Falta configurar o Client ID do Google (veja Configurações).'));
  return loadGIS().then(() => new Promise((res, rej) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: cid, scope: SCOPE, prompt: interactive ? '' : 'none',
      callback: r => { if (r.error) return rej(new Error(r.error_description || r.error)); token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000; localStorage.setItem('pl_drive', '1'); res(token); },
      error_callback: e => rej(new Error(e.message || e.type || 'login cancelado')),
    });
    c.requestAccessToken();
  }));
}
async function g(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token, ...(opts.headers || {}) } });
  if (r.status === 401) { token = null; throw Object.assign(new Error('Sessão do Google expirada'), { auth: true }); }
  if (!r.ok) throw new Error(`Drive ${r.status}: ${(await r.text()).slice(0, 200)}`);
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
export async function exportDocToDrive(key, nome, html) {
  await getToken(false).catch(e => { throw Object.assign(new Error('Reconecte ao Google Drive (Configurações) para exportar.'), { auth: true }); });
  const folder = await ensureFolder(); const sub = await ensureSub(folder, 'Pré-natal');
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
