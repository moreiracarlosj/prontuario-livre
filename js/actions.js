// Ações compartilhadas entre telas (criar paciente, iniciar consulta, receita rápida...)
import { $, esc, modal, toast, icon, todayStr } from './util.js';
import { newPatient, savePatient } from './db.js';
import { patientPicker } from './components.js';
import { DOC_TYPES, CONSULT_TEMPLATES } from './data.js';

export const go = h => { location.hash = h; };

export function newPatientModal({ sexo = 'F', nome = '', gestante = false } = {}) {
  const node = document.createElement('div');
  node.innerHTML = `<div class="grid g2"><label class="f" style="grid-column:1/-1"><span>Nome completo *</span><input id="np-n" value="${esc(nome)}" autocomplete="off"></label>
  <label class="f"><span>Data de nascimento</span><input id="np-d" type="date"></label>
  <label class="f"><span>Sexo</span><select id="np-s"><option value="F">Feminino</option><option value="M">Masculino</option><option value="O">Outro</option></select></label>
  <label class="f"><span>Telefone</span><input id="np-t" inputmode="tel"></label><label class="f"><span>CPF (opcional)</span><input id="np-c" inputmode="numeric"></label></div>
  <p class="hint">Os demais dados (alergias, comorbidades, endereço...) podem ser preenchidos depois, na ficha do paciente.</p>`;
  $('#np-s', node).value = sexo;
  const save = () => {
    const n = $('#np-n', node).value.trim(); if (!n) { toast('Informe o nome do paciente', 'err'); return false; }
    const p = newPatient({ nome: n, nascimento: $('#np-d', node).value, sexo: $('#np-s', node).value, telefone: $('#np-t', node).value, cpf: $('#np-c', node).value });
    if (gestante) p.prenatal = newPrenatal(); savePatient(p); toast('Paciente cadastrado');
    go(gestante ? `#/paciente/${p.id}?tab=prenatal` : `#/paciente/${p.id}`);
  };
  const m = modal({ title: gestante ? 'Nova gestante' : 'Novo paciente', node, actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Cadastrar e abrir', cls: 'pri', onClick: save }] });
  node.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { if (save() !== false) m.close(); } });
  return m;
}

export function newPrenatal() {
  return { dum: '', usgData: '', usgSem: '', usgDias: '', usarUsg: false, g: '', p: '', a: '', cesareas: '', tipagem: '', pesoPre: '', altura: '', risco: 'habitual', fatoresRisco: [], antObst: '', exames: {}, vacinas: {}, encerrada: false, desfecho: {}, procedencia: '', residencia: '', parceria: '', motivoEnc: '', emUso: '', planejada: '' };
}

export const startConsult = (p, tipo = 'geral', tpl = '') => go(`#/consulta/${p.id}/novo?tipo=${tipo}${tpl ? '&tpl=' + tpl : ''}`);

export function consultFlow() {
  patientPicker({ title: 'Nova consulta — quem é o paciente?', onPick: p => startConsult(p, p.prenatal && !p.prenatal.encerrada ? 'prenatal' : 'geral'), onNew: nome => newPatientModal({ nome }) });
}
export function prenatalFlow() {
  patientPicker({ title: 'Pré-natal — escolha a gestante', onPick: p => { if (!p.prenatal) { p.prenatal = newPrenatal(); savePatient(p); } go(`#/paciente/${p.id}?tab=prenatal`); }, onNew: nome => newPatientModal({ nome, gestante: true }) });
}
export function quickDocFlow(tipo) {
  patientPicker({ title: `${DOC_TYPES[tipo].label} — para quem?`, onPick: p => go(`#/doc/${p.id}/novo?tipo=${tipo}`), onNew: nome => newPatientModal({ nome }) });
}
export function docMenu(p) {
  const node = document.createElement('div'); node.className = 'quick';
  node.innerHTML = Object.entries(DOC_TYPES).map(([k, v]) => `<button data-t="${k}">${icon(v.ic, 22)}${esc(v.label)}</button>`).join('');
  const m = modal({ title: 'Novo documento', node }); node.onclick = e => { const b = e.target.closest('button'); if (b) { m.close(); go(`#/doc/${p.id}/novo?tipo=${b.dataset.t}`); } };
}
export function templateMenu(p) {
  const node = document.createElement('div');
  node.innerHTML = `<div class="quick" style="margin-bottom:12px"><button data-g="geral">${icon('stetho', 22)}Consulta em branco</button>${p.sexo === 'F' ? `<button data-g="gineco">${icon('heart', 22)}Ginecológica em branco</button><button data-g="prenatal">${icon('heart', 22)}Pré-natal</button>` : ''}</div>
  <h4>Ou comece de um modelo</h4><div class="chips">${CONSULT_TEMPLATES.filter(t => p.sexo === 'F' || t.tipo !== 'gineco').map(t => `<button class="chip" data-tpl="${t.id}">${esc(t.nome)}</button>`).join('')}</div>`;
  const m = modal({ title: 'Nova consulta', node });
  node.onclick = e => { const b = e.target.closest('button'); if (!b) return; m.close(); if (b.dataset.g) startConsult(p, b.dataset.g); else startConsult(p, '', b.dataset.tpl); };
}
