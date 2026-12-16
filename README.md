# Prontuário Livre

Prontuário eletrônico **gratuito** para médicos generalistas e ginecologistas-obstetras.
Site estático (HTML + JavaScript puro, sem servidor, sem build): os dados ficam no navegador e,
opcionalmente, **no Google Drive do próprio médico** (pasta "Prontuário Livre").

## Funcionalidades (v0.1)
- Cadastro de pacientes (alergias, comorbidades, medicações em uso em destaque).
- Consulta (clínica geral, ginecologia, pré-natal): autosave, modelos (HAS, DM2, IVAS, lombalgia, ITU, corrimento…), CID-10, atalhos de texto (`;efn` + espaço), copiar conduta da consulta anterior, finalizar/reabrir com registro.
- **Pré-natal**: DUM/USG → IG, DPP, trimestre, ganho de peso (IOM), retorno sugerido, alertas (PA, AU, BCF, MF, edema, proteinúria), gráficos AU×IG e peso, exames por trimestre, vacinas, desfecho, resumo para impressão.
- **Documentos**: receita simples, receita 2 vias, pedido de exames (pacotes), atestado, declaração, encaminhamento, relatório, documento livre — gerados da consulta em 1 clique, editáveis no papel.
- **Impressão A4/A5** de toda consulta e documento (para assinatura e arquivo físico).
- **Layouts de papel**: logo + cabeçalho/rodapé, faixas de imagem, ou **foto/PDF de papel timbrado existente como fundo** (prefeitura, hospital). Margens ajustáveis e página de teste.
- Ctrl+K (busca/ações), funciona offline, backup/restauração em JSON.

## Rodar localmente
```bash
python3 -m http.server 8000   # abra http://localhost:8000
```

## Publicar de graça (GitHub Pages)
1. Crie um repositório e envie estes arquivos.
2. Settings → Pages → Deploy from branch → `main` / root.
3. (Netlify, Cloudflare Pages ou Vercel também servem: é só uma pasta estática.)

## Ligar o Google Drive (uma vez, pelo administrador do site)
1. [Google Cloud Console](https://console.cloud.google.com) → novo projeto → **APIs e serviços → Biblioteca → Google Drive API → Ativar**.
2. **Tela de consentimento OAuth** → Externo → preencha nome do app, e-mail e link de política de privacidade. Adicione o escopo `.../auth/drive.file` (não sensível: dispensa verificação pesada). Publique o app ("Em produção").
3. **Credenciais → Criar → ID do cliente OAuth → Aplicativo da Web**. Em *Origens JavaScript autorizadas* coloque a URL do site (ex.: `https://usuario.github.io`).
4. Copie o ID e cole em `config.js` (`googleClientId`). Pronto: cada médico clica em "Conectar Google Drive" e os dados vão para **o Drive dele**. Você, administrador, nunca tem acesso aos dados.
Alternativa: cada médico cola o próprio Client ID em Configurações.

## Aviso
Sugestões de doses, exames e alertas são auxiliares e editáveis; a decisão é do médico. Documentos são impressos para assinatura manuscrita; o sistema não emite receita digital com ICP-Brasil nem substitui prontuário com certificação SBIS/CFM (NGS2) caso se pretenda eliminar o papel. Veja PLANO.md.

## Importar fichas direto do Google Drive (Google Picker)

O botão **Importar do Google Drive** (menu *Importar fichas*) usa o seletor oficial do Google. Com o escopo `drive.file`, o app só enxerga o que o usuário escolhe ali (documentos ou pasta).

Configuração (uma vez, no mesmo projeto do Google Cloud do login):
1. **APIs e serviços → Biblioteca →** ative **Google Picker API**.
2. **APIs e serviços → Credenciais → Criar credenciais → Chave de API.**
3. Em *Restrições*: **Sites** com `https://SEU-USUARIO.github.io/*` e **Restringir chave** à *Google Picker API*.
4. Cole a chave em `config.js` (`googlePickerKey`) e publique. A chave é pública por natureza.

Se uma pasta escolhida não entregar os arquivos de dentro, abra a pasta no seletor e selecione os documentos (Ctrl+A).

## Laudos de ultrassom (v0.3)
Menu **Laudos**: fotografe (ou escolha da galeria, ou envie pelo celular via **QR code**) as telas do relatório do ultrassom; o sistema lê as medidas e preenche o laudo (morfológica do 2º trimestre; Doppler materno é digitado). A leitura usa o **Gemini** com a chave gratuita do próprio médico (Configurações na tela de Laudos) ou, sem chave, OCR no navegador (menos preciso). O QR code envia as fotos direto do celular para o computador (WebRTC, sem login e sem Drive; usa o serviço público de pareamento do PeerJS só para conectar). Opcionalmente, `geminiKey` em `config.js` define uma chave compartilhada (restrinja-a ao site no Google Cloud); cada médico pode usar a sua. Sempre revise os valores antes de imprimir. Valores do aparelho são truncados em 1 casa, como nos laudos do médico.
