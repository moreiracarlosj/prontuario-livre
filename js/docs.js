// Geração do conteúdo dos documentos (receitas, atestados, pedidos etc.) e da impressão da consulta.
import { esc, fmtDate, fmtDT, ageText, extenso, parseDate, todayStr, fmtCPF } from './util.js';
import { state } from './db.js';
import { signatureHTML } from './paper.js';
import { imc, imcClass, fmtIG, pnInfo } from './clinical.js';

const nl2br = s => esc(s).replace(/\n/g, '<br>');
export function patientLine(p, extra = '') {
  const idade = ageText(p.nascimento);
  const bits = [idade, p.nascimento ? 'DN ' + fmtDate(p.nascimento) : '', p.cpf ? 'CPF ' + fmtCPF(p.cpf) : '', p.cns ? 'CNS ' + esc(p.cns) : ''].filter(Boolean).join(' · ');
  return `<div class="pt-box"><div><b>Paciente:</b> ${esc(p.nome)}</div>${bits ? `<div class="sm">${bits}</div>` : ''}${p.endereco ? `<div class="sm">${esc(p.endereco)}</div>` : ''}${extra}</div>`;
}
const title = t => `<h2 class="doc-title">${esc(t)}</h2>`;

function rxItems(items) {
  const list = (items || []).filter(i => i.nome?.trim());
  if (!list.length) return '<p class="muted">(nenhum item adicionado)</p>';
  return list.map((i, k) => `<div class="rx-item"><div class="rx-head"><b>${k + 1}) ${esc(i.nome)}</b><span class="dots"></span><span>${esc(i.qtd || '')}</span></div>${i.pos ? `<div class="rx-pos">${nl2br(i.pos)}</div>` : ''}</div>`).join('');
}

export const BUILDERS = {
  receita: (d, p) => `${title('RECEITUÁRIO')}${patientLine(p)}<div class="rx">${rxItems(d.itens)}</div>${d.obs ? `<p class="sm">${nl2br(d.obs)}</p>` : ''}${signatureHTML(parseDate(d.data))}`,
  receita_especial: (d, p) => {
    const pr = state.config.profile;
    return `<div class="via-label">1ª via — Retenção da farmácia</div>${title('RECEITA DE CONTROLE ESPECIAL')}
    <div class="pt-box sm"><b>Emitente:</b> ${esc(pr.nome)} · CRM${pr.uf ? '-' + esc(pr.uf) : ''} ${esc(pr.crm)}<br>${esc(pr.servico)} ${esc(pr.endereco)} ${esc(pr.telefone)}</div>
    ${patientLine(p)}<div class="rx">${rxItems(d.itens)}</div>${d.obs ? `<p class="sm">${nl2br(d.obs)}</p>` : ''}
    <div class="two-box"><div class="box"><b>IDENTIFICAÇÃO DO COMPRADOR</b><br>Nome: ____________________________<br>RG/Órgão: _______________ Tel.: __________<br>Endereço: _________________________</div>
    <div class="box"><b>IDENTIFICAÇÃO DO FORNECEDOR</b><br><br>_______________________________<br>Assinatura do farmacêutico<br>Data: ____/____/______</div></div>${signatureHTML(parseDate(d.data))}`;
  },
  exames: (d, p) => `${title('SOLICITAÇÃO DE EXAMES')}${patientLine(p)}${d.indicacao ? `<p><b>Indicação clínica / hipótese diagnóstica:</b> ${nl2br(d.indicacao)}</p>` : ''}
    <p><b>Solicito:</b></p><ol class="ex">${(d.itens || []).filter(Boolean).map(i => `<li>${esc(i)}</li>`).join('') || '<li class="muted">(nenhum exame)</li>'}</ol>${d.obs ? `<p class="sm">${nl2br(d.obs)}</p>` : ''}${signatureHTML(parseDate(d.data))}`,
  atestado: (d, p) => {
    const n = parseInt(d.dias, 10) || 0; const ini = d.inicio ? fmtDate(d.inicio) : fmtDate(d.data);
    let txt;
    if (d.finalidade === 'acompanhante') txt = `Atesto, para os devidos fins, que ${esc(d.acompanhante || '______________')} necessitou acompanhar ${esc(p.nome)}${p.cpf ? ', CPF ' + fmtCPF(p.cpf) : ''}, em atendimento médico realizado em ${fmtDate(d.data)}${n ? `, devendo permanecer afastado(a) de suas atividades por ${n} (${extenso(n)}) ${n === 1 ? 'dia' : 'dias'}` : ''}.`;
    else txt = `Atesto, para os devidos fins, que ${esc(p.nome)}${p.nascimento ? ', nascido(a) em ' + fmtDate(p.nascimento) : ''}${p.cpf ? ', portador(a) do CPF ' + fmtCPF(p.cpf) : ''}, esteve sob meus cuidados médicos em ${fmtDate(d.data)}, necessitando de afastamento de suas atividades ${n ? `por ${n} (${extenso(n)}) ${n === 1 ? 'dia' : 'dias'}, a partir de ${ini}` : 'por tempo a determinar'}.`;
    return `${title('ATESTADO MÉDICO')}<p class="body-txt">${txt}</p>${d.cidOn && d.cid ? `<p class="body-txt">CID-10: ${esc(d.cid)}</p>` : ''}${d.obs ? `<p class="body-txt">${nl2br(d.obs)}</p>` : ''}${signatureHTML(parseDate(d.data))}`;
  },
  declaracao: (d, p) => `${title('DECLARAÇÃO DE COMPARECIMENTO')}<p class="body-txt">Declaro, para os devidos fins, que ${esc(d.acompanhante || p.nome)}${!d.acompanhante && p.cpf ? ', CPF ' + fmtCPF(p.cpf) : ''}, compareceu a esta unidade de saúde em ${fmtDate(d.data)}${d.hi ? ', no período das ' + esc(d.hi) : ''}${d.hf ? ' às ' + esc(d.hf) + ' horas' : ''}, ${d.acompanhante ? `acompanhando o(a) paciente ${esc(p.nome)}, ` : ''}para ${esc(d.motivo || 'consulta médica')}.</p>${signatureHTML(parseDate(d.data))}`,
  encaminhamento: (d, p) => `${title('ENCAMINHAMENTO MÉDICO')}${patientLine(p)}<p><b>Ao(À) colega — ${esc(d.destino || 'especialidade / serviço')}</b></p>
    <p class="body-txt">Encaminho o(a) paciente acima identificado(a) para avaliação e conduta especializadas.</p>
    ${d.resumo ? `<p><b>Resumo clínico:</b><br>${nl2br(d.resumo)}</p>` : ''}${d.hipotese ? `<p><b>Hipótese diagnóstica / CID:</b> ${esc(d.hipotese)}</p>` : ''}${d.tratamento ? `<p><b>Tratamento / exames realizados:</b><br>${nl2br(d.tratamento)}</p>` : ''}${d.pergunta ? `<p><b>Questão a ser respondida:</b> ${nl2br(d.pergunta)}</p>` : ''}
    <p>Atenciosamente,</p>${signatureHTML(parseDate(d.data))}`,
  relatorio: (d, p) => `${title('RELATÓRIO MÉDICO')}${patientLine(p)}<div class="body-txt">${nl2br(d.texto || '')}</div>${signatureHTML(parseDate(d.data))}`,
  livre: (d, p) => `${d.titulo ? title(d.titulo) : ''}${d.incluirPaciente ? patientLine(p) : ''}<div class="body-txt">${nl2br(d.texto || '')}</div>${d.assinar ? signatureHTML(parseDate(d.data)) : ''}`,
};

export function newDocData(type, patient, enc) {
  const d = { data: todayStr() };
  if (type === 'receita' || type === 'receita_especial') d.itens = enc?.prescricao?.length ? enc.prescricao.map(x => ({ ...x })) : [];
  if (type === 'exames') { d.itens = enc?.exames ? [...enc.exames] : []; d.indicacao = enc?.hipoteses?.map(h => h.desc).join('; ') || ''; }
  if (type === 'atestado') { d.dias = 1; d.finalidade = 'repouso'; d.inicio = todayStr(); d.cidOn = false; d.cid = enc?.hipoteses?.[0]?.cid || ''; }
  if (type === 'declaracao') { d.hi = ''; d.hf = ''; d.motivo = 'consulta médica'; }
  if (type === 'encaminhamento') { d.resumo = enc ? [enc.queixa, enc.hda].filter(Boolean).join('\n') : ''; d.hipotese = enc?.hipoteses?.map(h => `${h.desc}${h.cid ? ' (' + h.cid + ')' : ''}`).join('; ') || ''; }
  if (type === 'relatorio') d.texto = `Paciente ${patient.nome}, ${ageText(patient.nascimento)}, em acompanhamento nesta unidade.\n\nHistória clínica:\n\nExame físico:\n\nDiagnóstico:\n\nTratamento / conduta:\n\nConclusão:`;
  if (type === 'livre') { d.titulo = ''; d.texto = ''; d.incluirPaciente = true; d.assinar = true; }
  return d;
}

// ───────── Impressão da consulta (evolução) ─────────
const sec = (t, c) => (c && String(c).trim() ? `<div class="ev-sec"><div class="ev-t">${t}</div><div>${nl2br(c)}</div></div>` : '');
export function encounterBody(p, e) {
  const v = e.vitals || {}; const im = imc(v.peso, v.altura);
  const vit = [v.pa && `PA ${esc(v.pa)} mmHg`, v.fc && `FC ${esc(v.fc)} bpm`, v.fr && `FR ${esc(v.fr)} irpm`, v.temp && `T ${esc(v.temp)} °C`, v.sat && `SpO₂ ${esc(v.sat)}%`, v.peso && `Peso ${esc(v.peso)} kg`, v.altura && `Altura ${esc(v.altura)} cm`, im && `IMC ${im} (${imcClass(im)})`, v.glic && `Glicemia capilar ${esc(v.glic)} mg/dL`].filter(Boolean).join(' · ');
  const tit = e.type === 'prenatal' ? 'CONSULTA DE PRÉ-NATAL' : e.type === 'gineco' ? 'CONSULTA GINECOLÓGICA' : 'EVOLUÇÃO CLÍNICA — CONSULTA MÉDICA';
  let pnBlock = '';
  if (e.type === 'prenatal' && p.prenatal) {
    const info = pnInfo(p.prenatal, e.date.slice(0, 10)); const n = e.pn || {};
    pnBlock = `<div class="pt-box sm"><b>IG:</b> ${fmtIG(info.igAt(e.date.slice(0, 10)))} (${info.fonte}) · <b>DPP:</b> ${info.dpp ? info.dpp.toLocaleDateString('pt-BR') : '—'} · <b>DUM:</b> ${fmtDate(p.prenatal.dum) || '—'} · G${esc(p.prenatal.g || '?')}P${esc(p.prenatal.p || '?')}A${esc(p.prenatal.a || '?')}${p.prenatal.tipagem ? ' · ' + esc(p.prenatal.tipagem) : ''}</div>
    <table class="mini"><tr><th>AU (cm)</th><th>BCF (bpm)</th><th>Mov. fetais</th><th>Edema</th><th>Apresentação</th><th>Proteinúria</th></tr><tr><td>${esc(n.au || '—')}</td><td>${esc(n.bcf || '—')}</td><td>${esc(n.mf || '—')}</td><td>${esc(n.edema || '—')}</td><td>${esc(n.apres || '—')}</td><td>${esc(n.proteinuria || '—')}</td></tr></table>`;
  }
  const rx = (e.prescricao || []).filter(i => i.nome).map((i, k) => `<div>${k + 1}) <b>${esc(i.nome)}</b> — ${esc(i.pos || '')} ${i.qtd ? `<i>(${esc(i.qtd)})</i>` : ''}</div>`).join('');
  const ex = (e.exames || []).length ? (e.exames || []).map(x => esc(x)).join('; ') : '';
  const hip = (e.hipoteses || []).map(h => `${esc(h.desc)}${h.cid ? ` <span class="sm">(${esc(h.cid)})</span>` : ''}`).join('; ');
  return `${title(tit)}${patientLine(p, `<div class="sm"><b>Data/hora do atendimento:</b> ${fmtDT(e.date)}</div>`)}${pnBlock}
  ${sec('Queixa principal', e.queixa)}${sec('História da doença atual', e.hda)}${sec('Antecedentes / alergias / medicações', e.antecedentes)}${vit ? `<div class="ev-sec"><div class="ev-t">Sinais vitais / antropometria</div><div>${vit}</div></div>` : ''}${sec('Exame físico', e.exameFisico)}
  ${hip ? `<div class="ev-sec"><div class="ev-t">Hipóteses diagnósticas</div><div>${hip}</div></div>` : ''}${sec('Conduta / plano', e.conduta)}${rx ? `<div class="ev-sec"><div class="ev-t">Prescrição</div>${rx}</div>` : ''}${ex ? `<div class="ev-sec"><div class="ev-t">Exames solicitados</div><div>${ex}</div></div>` : ''}${sec('Retorno', e.retorno)}
  ${signatureHTML(parseDate(e.date.slice(0, 10)))}`;
}

export function prenatalSummaryBody(p, encs) {
  const pn = p.prenatal, info = pnInfo(pn);
  const rows = encs.map(e => { const n = e.pn || {}, v = e.vitals || {}; return `<tr><td>${fmtDate(e.date)}</td><td>${fmtIG(info.igAt(e.date.slice(0, 10)))}</td><td>${esc(v.peso || '')}</td><td>${esc(v.pa || '')}</td><td>${esc(n.au || '')}</td><td>${esc(n.bcf || '')}</td><td>${esc(n.mf || '')}</td><td>${esc(n.edema || '')}</td><td>${esc((e.conduta || '').slice(0, 90))}</td></tr>`; }).join('');
  return `${title('RESUMO DO PRÉ-NATAL')}${patientLine(p)}
  <div class="pt-box sm"><b>DUM:</b> ${fmtDate(pn.dum) || '—'} · <b>DPP:</b> ${info.dpp ? info.dpp.toLocaleDateString('pt-BR') : '—'} (${info.fonte}) · <b>IG hoje:</b> ${fmtIG(info.igHoje)} · G${esc(pn.g || '?')}P${esc(pn.p || '?')}A${esc(pn.a || '?')} · Tipagem: ${esc(pn.tipagem || '—')} · Risco: ${pn.risco === 'alto' ? 'ALTO' : 'habitual'}${pn.fatoresRisco?.length ? `<br>Fatores: ${pn.fatoresRisco.map(esc).join('; ')}` : ''}</div>
  <table class="mini"><tr><th>Data</th><th>IG</th><th>Peso</th><th>PA</th><th>AU</th><th>BCF</th><th>MF</th><th>Edema</th><th>Conduta</th></tr>${rows || '<tr><td colspan="9">Sem consultas registradas</td></tr>'}</table>${signatureHTML()}`;
}
