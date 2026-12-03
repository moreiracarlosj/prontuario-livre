// Armazenamento local (IndexedDB) — a "cópia de trabalho" que funciona offline.
// O Google Drive (sync.js) espelha esses mesmos registros na conta do próprio médico.
import { nowISO, uid, norm, onlyDigits } from './util.js';
import { defaultConfig } from './data.js';

const mem = new Map(); let _db = null, useMem = false;
function open() {
  if (_db) return _db;
  _db = new Promise((res, rej) => {
    try { const r = indexedDB.open('prontuario-livre', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); }
  }).catch(() => { useMem = true; return null; });
  return _db;
}
async function tx(mode, fn) {
  const db = await open(); if (useMem || !db) return memOp(fn);
  return new Promise((res, rej) => { const t = db.transaction('kv', mode); const r = fn(t.objectStore('kv')); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); });
}
function memOp() { return undefined; }
export async function kvGet(k) { await open(); if (useMem) return mem.get(k); return tx('readonly', s => s.get(k)); }
export async function kvSet(k, v) { await open(); if (useMem) { mem.set(k, structuredClone(v)); return; } return tx('readwrite', s => s.put(v, k)); }
export async function kvDel(k) { await open(); if (useMem) { mem.delete(k); return; } return tx('readwrite', s => s.delete(k)); }
export async function kvAll(prefix) { await open(); if (useMem) return [...mem.entries()].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v); return tx('readonly', s => s.getAll(IDBKeyRange.bound(prefix, prefix + '￿'))); }
export const isMemoryOnly = () => useMem;

export const state = { config: null, patients: new Map(), meta: {}, firstRun: false };
const subs = new Set();
export const subscribe = fn => { subs.add(fn); return () => subs.delete(fn); };
const emit = ev => subs.forEach(f => { try { f(ev); } catch (e) { console.error(e); } });

export async function init() {
  let cfg = await kvGet('config'); state.meta = (await kvGet('meta')) || {};
  if (!cfg) { cfg = defaultConfig(); state.firstRun = true; }
  state.config = migrate(cfg);
  for (const p of (await kvAll('p:')) || []) state.patients.set(p.id, p);
}
function migrate(c) { const d = defaultConfig(); for (const k of Object.keys(d)) if (c[k] === undefined) c[k] = d[k]; for (const k of Object.keys(d.profile)) if (c.profile[k] === undefined) c.profile[k] = ''; return c; }

export const needsSetup = () => !state.config.profile.nome;
export function saveConfig() { state.config.updatedAt = nowISO(); kvSet('config', state.config); emit({ type: 'config' }); }
export function savePatient(p) { if (!p.deleted && state.patients.get(p.id)?.deleted) return; /* paciente excluído: ignora gravações atrasadas de telas abertas */ p.updatedAt = nowISO(); state.patients.set(p.id, p); kvSet('p:' + p.id, p); emit({ type: 'patient', id: p.id }); }
export function saveMeta() { kvSet('meta', state.meta); }
// gravação vinda do Drive: não altera updatedAt e não dispara nova sincronização
export function putRemotePatient(p) { state.patients.set(p.id, p); kvSet('p:' + p.id, p); emit({ type: 'remote' }); }
export function putRemoteConfig(c) { state.config = migrate(c); kvSet('config', state.config); emit({ type: 'remote' }); }

export const getPatient = id => { const p = state.patients.get(id); return p && !p.deleted ? p : null; };
export function listPatients() { return [...state.patients.values()].filter(p => !p.deleted).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); }
export function searchPatients(q, limit = 30) {
  const n = norm(q).trim(); const d = onlyDigits(q); const all = listPatients();
  if (!n) return all.slice(0, limit);
  return all.filter(p => norm(p.nome).includes(n) || (d.length >= 3 && [p.cpf, p.cns, p.telefone].some(x => onlyDigits(x).includes(d))) || norm(p.prontuario || '').includes(n)).slice(0, limit);
}
export function newPatient(d = {}) {
  return { id: uid(), nome: '', nascimento: '', sexo: 'F', cpf: '', cns: '', telefone: '', email: '', endereco: '', convenio: '', profissao: '', alergias: '', comorbidades: '', medsEmUso: '', antecedentes: '', obs: '', encounters: [], documents: [], prenatal: null, createdAt: nowISO(), ...d };
}
export function deletePatient(id) { const t = { id, deleted: true, nome: '', encounters: [], documents: [], prenatal: null }; savePatient(t); }
export const getLayout = id => state.config.layouts.find(l => l.id === id) || state.config.layouts.find(l => l.id === state.config.defaultLayoutId) || state.config.layouts[0];

export function exportAll() {
  return JSON.stringify({ format: 'prontuario-livre', version: 1, exportedAt: nowISO(), config: state.config, patients: [...state.patients.values()].filter(p => !p.deleted) });
}
export function importAll(text) {
  const j = JSON.parse(text); if (j.format !== 'prontuario-livre') throw new Error('Arquivo não é um backup do Prontuário Livre.');
  let n = 0;
  if (j.config && (!state.config.updatedAt || (j.config.updatedAt || '') > state.config.updatedAt)) putRemoteConfig(j.config);
  for (const p of j.patients || []) { const cur = state.patients.get(p.id); if (!cur || (p.updatedAt || '') > (cur.updatedAt || '')) { putRemotePatient(p); n++; } }
  emit({ type: 'import' }); return n;
}
export async function wipeLocal() {
  for (const k of [...state.patients.keys()]) await kvDel('p:' + k);
  await kvDel('config'); await kvDel('meta'); state.patients.clear();
}
