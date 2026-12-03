# Plano do projeto — Prontuário Livre

**Objetivo:** prontuário prático, intuitivo e gratuito para generalistas e GO, com impressão para assinatura/arquivo físico, layouts copiados de prefeituras e hospitais, e IA opcional sem custo.

## 1. Princípios
1. **Zero custo de operação**: site estático + dados no Google Drive do usuário. Sem servidor, sem banco, sem conta paga.
2. **Privacidade por arquitetura**: o desenvolvedor nunca recebe dados de pacientes (o médico é o controlador, LGPD).
3. **Intuitivo no 1º contato**: assistente de 3 passos, "Nova consulta" sempre visível, Ctrl+K, tudo com autosave.
4. **Menos digitação**: modelos, atalhos de texto, favoritos, pacotes de exames, copiar consulta anterior, documentos gerados da consulta.
5. **Papel é cidadão de 1ª classe**: tudo imprime bem em A4/A5 com o layout do serviço.

## 2. Arquitetura
| Camada | Escolha | Motivo |
|---|---|---|
| Front-end | HTML/JS ES modules, sem build | Publicável em qualquer hospedagem estática; fácil de contribuir |
| Dados locais | IndexedDB (offline) | Funciona sem internet; cópia de trabalho |
| Dados na nuvem | Google Drive, escopo `drive.file`, pasta "Prontuário Livre", 1 arquivo JSON por paciente + `config.json` | Gratuito, dado fica com o médico, escopo mínimo |
| Sincronização | Last-write-wins por `updatedAt` por arquivo | Simples; 1 médico por conta |
| Impressão | HTML + `@page`, cabeçalho/rodapé em `thead/tfoot`, fundo fixo | Testado: papel timbrado repete em todas as páginas |
| Hospedagem | GitHub Pages / Cloudflare Pages | Gratuito |

**Limites conhecidos:** conflito simultâneo em 2 dispositivos no mesmo paciente (vence o mais recente); token do Google expira em 1 h (reconexão com 1 clique); tudo no navegador (sem PIN ainda).

## 3. Roadmap
**v0.1 (entregue)** cadastro, consulta (geral/GO/pré-natal), CID-10, modelos, atalhos, documentos, layouts com papel timbrado, impressão, Drive, backup, offline.

**v0.2 — Uso real e segurança** (2–4 semanas)
- Bloqueio por PIN/senha com criptografia local (WebCrypto) e criptografia dos JSON no Drive.
- Agenda simples do dia + lista de espera; retorno com lembrete.
- Imunizações e curva de crescimento infantil (se houver demanda); puerpério.
- Biblioteca de modelos compartilháveis (exportar/importar layouts, modelos de consulta e atalhos) — comunidade de prefeituras.
- Trilha de auditoria completa e histórico de versões da consulta.
- Testes automatizados (Playwright) e acessibilidade.

**v0.3 — IA opcional (ver §4)**

**v0.4 — Integrações**
- Receita digital (Memed/Nexodata ou ICP-Brasil), assinatura digital opcional.
- Exportar para PDF/A com assinatura; importação de CSV de pacientes.
- Painel de indicadores (pré-natal: início precoce, nº consultas, sífilis/HIV tratados, vacinação).
- Cartão da gestante e partograma.

## 4. IA gratuita — estratégia
**Regra de ouro:** IA é sempre opcional, sugere e o médico confirma; nada vai para o prontuário sem ação do médico. Antes de qualquer envio a terceiros, **desidentificar** (remover nome, CPF, telefone, endereço, datas de nascimento exatas).

### 4.1 Transcrição da conduta (voz → texto)
1. **Web Speech API** do navegador (pt-BR): custo zero, imediato; no Chrome o áudio vai ao Google → exibir aviso.
2. **Whisper no navegador** (transformers.js / whisper-web, WebGPU, modelo `small`/`base`): 100 % local, gratuito, privado; baixa ~100–250 MB uma vez (cache). Melhor opção para privacidade.
3. Pós-processamento: pontuação e organização em S/O/A/P por LLM (4.2) ou regras simples (`;efn` etc.).
Fluxo: botão 🎙 na conduta → ditar → texto editável → inserir.

### 4.2 Sugestão de exames, medicações e hipóteses
Camadas, da mais barata para a mais "inteligente":
1. **Regras locais determinísticas (custo 0, sem IA):** modelos e pacotes já existentes + regras por CID/IG (ex.: pré-natal por trimestre, rastreamentos por idade). Já parcialmente implementado.
2. **LLM local no navegador (WebLLM/WebGPU, ex.: Qwen/Llama/Gemma pequenos):** gratuito e privado, mas exige GPU e baixa qualidade em pt-BR médico → modo "experimental".
3. **BYOK — cada médico usa sua própria chave gratuita**: Google AI Studio (Gemini, cota gratuita), Groq, OpenRouter (modelos `:free`), chamadas direto do navegador, chave guardada só localmente/Drive do médico. O projeto não paga nada e não vê nada. Avisos: cotas gratuitas mudam e alguns provedores podem usar dados para treino → só enviar dados desidentificados e deixar claro na tela.
4. **Proxy opcional (Cloudflare Workers, plano gratuito)** apenas para ocultar chave compartilhada com limite por usuário — só se houver patrocínio; sem armazenar conteúdo.
5. **Ollama local** (computador do médico) como opção avançada.

Saídas estruturadas (JSON): `hipoteses[{cid,justificativa}]`, `exames[]`, `medicacoes[{nome,posologia}]`, `alertas[]`, sempre com "possíveis interações/alergias do paciente" checadas contra a ficha, e botão "adicionar" item a item. Incluir as diretrizes públicas (MS, FEBRASGO) como contexto (RAG simples) quando viável.
Validação: lista local de medicamentos/CID impede nomes inventados; doses sempre marcadas "conferir".

### 4.3 Como manter gratuito (sustentabilidade)
- Hospedagem e dados: R$ 0 (estático + Drive do usuário).
- IA: BYOK + local → custo do projeto R$ 0.
- Se quiser oferecer IA "pronta": patrocínio de prefeituras/associações/sociedades médicas, doações (Apoia.se/GitHub Sponsors), ou versão institucional paga opcional (suporte, modelos de layout, treinamento) mantendo o app central gratuito e open source.

## 5. Conformidade e riscos
- **LGPD:** dados de saúde são sensíveis. Política de privacidade clara; o médico é controlador; sem servidor do projeto; orientar 2FA no Google; criptografia (v0.2).
- **CFM:** prontuário em papel assinado é válido; para **eliminar o papel** é preciso sistema com certificação NGS2 (SBIS/CFM) e ICP-Brasil (Res. CFM 1.821/2007 e atualizações). Este projeto mantém o fluxo "imprimir, assinar e arquivar". Verificar normas vigentes do CFM sobre IA e prontuário antes da v0.3.
- **Receituário:** controlados (A/B, C1/C2) têm regras próprias (talonário oficial, notificação). O modelo de 2 vias é auxiliar; antimicrobianos seguem a RDC vigente da Anvisa.
- **Responsabilidade clínica:** doses, alertas e sugestões editáveis e com aviso; revisão por médicos (generalista e GO) do conteúdo embutido (`js/data.js`) antes da divulgação ampla e revisão anual.
- **Autenticação Google:** app em "produção" com escopo `drive.file` (não sensível); manter política de privacidade pública.
- **Perda de dados:** backup JSON, versões do Drive, aviso de "não sincronizado".

## 6. Validação com usuários
1. Piloto com 3–5 médicos (UBS e consultório GO) por 2 semanas; medir tempo de consulta documentada e nº de cliques para receita.
2. Coletar layouts reais (prefeituras/hospitais) para a biblioteca de modelos (com autorização e sem logos protegidos).
3. Revisão clínica do conteúdo pré-natal com obstetra e do conteúdo geral com médico de família.

## 7. Backlog de ideias
Calculadoras (Framingham/ASCVD, CKD-EPI, escore de Bishop, Apgar), tabelas de crescimento, CID-11, CIAP-2, e-SUS (exportação), teleconsulta, cartão de vacinas, pedidos de USG com texto padrão por IG, impressão em lote, modo escuro, app instalável (PWA).
