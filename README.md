# Agenda Inteligente

Sistema de gestão para escritório de advocacia: clientes, processos, prazos em dias úteis, agenda (também no Google Agenda/iPhone), honorários com parcelas, cobrança por Pix, recibos e documentos (procuração, contrato, declarações) preenchidos sozinhos. Instalável no celular.

## Como está organizado

| Parte | Pasta | Tecnologia | Onde roda |
|---|---|---|---|
| Telas (frontend) | `frontend-cliente-app/` | Next.js 15 + React 19 + styled-components | Vercel — https://agenda-inteligente.vercel.app |
| API (backend) | `backend-cliente-app/` | Node.js + Express 5 + Mongoose 9 | Render — https://agenda-inteligente.onrender.com |
| Banco de dados | — | MongoDB | MongoDB Atlas |

Cada commit no `main` publica sozinho: a Vercel atualiza o frontend e o Render atualiza a API.

## O que o sistema faz

### Prazos
- Calcula o vencimento em **dias úteis** (CPC arts. 219, 220 e 224): a contagem começa no primeiro dia útil depois da publicação, e um vencimento em dia sem expediente passa para o próximo dia útil.
- Se a data informada for a de **disponibilização** no DJe, a publicação é considerada no dia útil seguinte (Lei 11.419, art. 4º, § 3º).
- Pula fins de semana, feriados nacionais (inclusive Carnaval, Sexta-feira Santa e Corpus Christi) e o **recesso de 20/12 a 20/01**.
- Opções: prazo em dobro, prazo em dias corridos e vencimento informado à mão.
- A tela mostra o passo a passo do cálculo (dias pulados e o motivo de cada um). **Confira sempre:** o cálculo ajuda, mas a responsabilidade pelo prazo continua sendo do advogado.

### Feriados (Configurações → Feriados)
- Feriados opcionais que cada tribunal adota ou não: Quarta-feira de Cinzas, Quinta-feira Santa, Dia do Advogado (11/08), Dia do Servidor (28/10), Todos os Santos (01/11) e Dia da Justiça (08/12).
- Feriados estaduais, municipais e do tribunal, de uma vez ou todo ano.
- Se faltar um feriado, o prazo calculado sai **antes** do real, nunca depois. Alterar feriados não muda prazos já cadastrados: para recalcular, abra o prazo e salve de novo.

### Agenda
- Audiências, reuniões, perícias e outros compromissos, ligados a um processo ou cliente.
- Calendário do mês com feriados, prazos e compromissos juntos.

### Financeiro, Pix e recibos
- Honorários, consultas, despesas e outros lançamentos, com vencimento e situação (em aberto, atrasado, pago).
- **Gerar parcelas:** entrada opcional mais N parcelas mensais a partir do contrato do processo.
- **Pix:** cada parcela gera um QR Code e um "copia e cola" com o valor já preenchido, na chave do advogado que recebe. Há um botão para mandar a cobrança pelo WhatsApp do cliente.
- O Pix é **estático**: o dinheiro vai direto para a conta do advogado, sem taxas, mas o sistema não sabe sozinho que o cliente pagou. Quem confere no banco clica em **Recebido**.
- Formas de pagamento: Pix, espécie (dinheiro), transferência, boleto, cartão, cheque.
- **Recibo** numerado por ano (1/2026, 2/2026…), com valor por extenso, pronto para imprimir ou salvar em PDF. Um pagamento desfeito nunca tem o número reaproveitado.

#### Cadastrar a chave Pix
Cada advogado cadastra a própria chave em **Configurações → Minha conta → Dados para receber pagamentos**: CPF, tipo e valor da chave, nome e cidade (como aparecem no banco). Salvar pede a senha e fica registrado no histórico. O botão **Testar QR Code (R$ 1,00)** gera um Pix de teste para conferir no app do banco.

A chave nunca fica no código nem no repositório: fica só no banco de dados, e só o próprio usuário vê.

### Documentos (menu Documentos)
- Modelos prontos: **procuração ad judicia et extra**, **contrato de honorários**, **declaração de hipossuficiência** e **substabelecimento**. São pontos de partida: revise o texto antes de usar.
- **Gerar documento:** escolha o modelo e o processo (ou só o cliente). A qualificação do cliente, a OAB dos advogados, o número do processo, os honorários (com valor por extenso) e a data entram sozinhos. Também dá para gerar a partir da tela do processo ou do cliente, pelo botão **Documento**.
- O que faltar no cadastro vira uma lacuna destacada em amarelo, e o sistema lista o que falta. Dá para ajustar o texto só daquela via antes de imprimir ou salvar em PDF.
- **Modelos do escritório:** use "Copiar para editar" num modelo do sistema, ou crie um do zero. Variáveis como `{{cliente.nome}}` são inseridas com um clique. Trechos entre `{{#se variavel}}…{{/se}}` só aparecem se o dado existir (e `{{#sem variavel}}…{{/sem}}` só se não existir).

### Agenda no celular (Configurações → Minha conta)
- Cada usuário cria um **link de assinatura** (.ics) e adiciona no Google Agenda, no Calendário do iPhone ou no Outlook. Aparecem audiências e compromissos (com lembrete) e prazos pendentes (lembrete às 9h da véspera). Prazo cumprido sai da agenda.
- Pode mostrar só os compromissos e prazos do usuário ou os do escritório inteiro.
- O link funciona sem login (é assim que os apps de calendário funcionam). Por isso o sistema guarda só um código embaralhado (hash), o link aparece uma única vez e pode ser trocado ou desativado. Usuário desativado perde o link na hora.
- Quem atualiza é o Google ou a Apple, e pode levar algumas horas. Para o que é urgente, vale o que está no sistema.

### Avisos de prazo por e-mail (Configurações → Minha conta)
- De segunda a sexta, às 7h, cada usuário recebe um e-mail com os prazos pendentes sob a responsabilidade dele (ou que ele cadastrou sem responsável): **atrasados**, **que vencem hoje** e **dos próximos dias** (3 por padrão, de 1 a 15).
- Quem não tem prazo nessa janela não recebe e-mail. Cada um pode desligar os avisos ou mudar a antecedência, e há um botão **Enviar e-mail de teste**.
- O envio é feito pelo **Brevo** (grátis até 300 e-mails por dia). Quem dispara é o GitHub Actions (`.github/workflows/avisos.yml`), porque o plano grátis do Render dorme quando ninguém usa e bloqueia o envio direto por Gmail/SMTP.
- Se o disparo rodar duas vezes no mesmo dia, ninguém recebe repetido. Se o envio falhar, a próxima execução tenta de novo.

#### Ligar os avisos
1. Crie uma conta grátis em brevo.com. Em **Senders, Domains & Dedicated IPs → Senders**, adicione e confirme o e-mail que vai aparecer como remetente (pode ser um Gmail do escritório).
2. Em **SMTP & API → API Keys**, gere uma chave.
3. No Render, adicione `BREVO_API_KEY`, `EMAIL_REMETENTE` (o e-mail confirmado) e `AVISOS_TOKEN` (use **Generate**).
4. No GitHub (**Settings → Secrets and variables → Actions**), crie o segredo `AVISOS_TOKEN` com o mesmo valor do Render.
5. Teste em Configurações → Minha conta → **Enviar e-mail de teste**, e depois em GitHub → Actions → "Avisos de prazo por e-mail" → **Run workflow**.

O GitHub pausa tarefas agendadas de repositórios sem nenhum commit há 60 dias; se isso acontecer, ele avisa por e-mail e basta reativar em Actions.

### Instalar no celular
O sistema pode ser instalado como app, sem loja: no Android, menu ⋮ → "Instalar app"; no iPhone, Compartilhar → "Adicionar à Tela de Início". As instruções também estão em Configurações → Minha conta. De propósito, nenhuma tela fica guardada para uso offline, porque os dados são sigilosos.

## Variáveis de ambiente

### Backend (Render → serviço *Agenda-Inteligente* → Environment)

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `MONGO_URI` | sim | Endereço do banco no Atlas. |
| `JWT_SECRET` | sim | Chave que assina os logins. **Pelo menos 32 caracteres aleatórios.** Sem ela o servidor não sobe. |
| `SETUP_TOKEN` | só na instalação | Código pedido na tela `/setup` para criar o primeiro administrador. Pode ser apagado depois. |
| `CORS_ORIGINS` | não | Sites que podem chamar a API. Padrão: `https://agenda-inteligente.vercel.app,http://localhost:3000`. |
| `JWT_EXPIRES_IN` | não | Duração do login. Padrão: `12h`. |
| `FRONTEND_URL` | não | Endereço das telas, usado nos links dos eventos da agenda e dos e-mails. Padrão: o primeiro de `CORS_ORIGINS`. |
| `BREVO_API_KEY` | para avisos | Chave da API do Brevo. Sem ela, nenhum e-mail é enviado. |
| `EMAIL_REMETENTE` | com a chave | E-mail confirmado no Brevo que aparece como remetente. |
| `EMAIL_REMETENTE_NOME` | não | Nome do remetente. Padrão: `Agenda Inteligente`. |
| `AVISOS_TOKEN` | para avisos | Código (32+ caracteres) que o GitHub Actions usa para disparar os avisos do dia. O mesmo valor vai no segredo `AVISOS_TOKEN` do GitHub. |

No Render, ao adicionar `JWT_SECRET` e `SETUP_TOKEN`, use o botão **Generate** para gerar valores aleatórios.

### Frontend (Vercel → projeto → Settings → Environment Variables)

| Variável | Para que serve |
|---|---|
| `NEXT_PUBLIC_API_URL` | Endereço da API, ex.: `https://agenda-inteligente.onrender.com` |

## Primeira instalação

1. Configure `JWT_SECRET` e `SETUP_TOKEN` no Render (veja acima).
2. Abra `https://agenda-inteligente.vercel.app/setup`.
3. Informe o código (`SETUP_TOKEN`), o nome do escritório e os seus dados de administrador.
4. Pronto: você entra no sistema. Os outros usuários são cadastrados em **Configurações → Usuários**.

A instalação só funciona enquanto não existir nenhum usuário. Depois disso, a tela `/setup` fica bloqueada.

**Dados da versão antiga:** na primeira vez que a API nova sobe, as coleções antigas (`clientes`, `acaos`, `usuarios`) são renomeadas para `legado_*` (ou apagadas, se estiverem vazias). Nada com conteúdo é apagado; dá para consultar no Atlas.

## Papéis de usuário

| Papel | Pode |
|---|---|
| Administrador | Tudo, inclusive cadastrar usuários, alterar o escritório e ver o histórico. |
| Advogado(a) | Clientes, processos, prazos, agenda e financeiro; pode excluir registros e desfazer pagamentos. |
| Assistente | Cadastra, consulta e registra pagamentos, mas não exclui nem desfaz (secretária, estagiário). |

## Rodando no seu computador

Precisa do Node.js 20 ou mais novo e de um MongoDB (pode ser o próprio Atlas, num banco separado, ex.: `agenda_dev`).

```bash
# API
cd backend-cliente-app
cp .env.example .env      # preencha MONGO_URI, JWT_SECRET e SETUP_TOKEN
npm install
npm run dev               # http://localhost:5000
```

```bash
# Telas (em outro terminal)
cd frontend-cliente-app
cp .env.example .env.local
npm install
npm run dev               # http://localhost:3000
```

Para gerar uma chave aleatória:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

> Use um banco de desenvolvimento diferente do de produção, para testes nunca mexerem nos dados reais do escritório.

## Testes

Os testes do backend rodam contra um MongoDB de verdade (por padrão `mongodb://127.0.0.1:27017`; mude com `MONGO_URI_TESTE`). Cada arquivo usa um banco temporário, apagado no final.

```bash
cd backend-cliente-app
npm test
```

O GitHub Actions roda os testes do backend e o build do frontend em todo pull request.

## Segurança

- Sem cadastro público: só administradores criam usuários.
- Senhas com bcrypt; login limitado a 10 tentativas erradas a cada 15 minutos.
- Trocar a senha, desativar um usuário ou usar "sair de todos os aparelhos" derruba as sessões abertas na hora.
- Todo dado é separado por escritório; um escritório nunca enxerga o outro.
- Histórico de auditoria: quem cadastrou, alterou, excluiu ou entrou, e quando.

## Roteiro

- [x] **Fase 0 — Base:** segurança, novo modelo de dados, reorganização, testes.
- [x] **Fase 1 — Uso diário:** prazos em dias úteis (CPC art. 219, recesso e feriados), agenda, honorários com parcelas, Pix com QR Code e recibos.
- [x] **Fase 2A — Sem serviços externos:** modelos de documentos, agenda no Google Agenda/iPhone, app instalável no celular.
- [ ] **Fase 2B — Com serviços externos:** ~~avisos de prazo por e-mail~~ (feito), avisos por WhatsApp, documentos anexados (armazenamento de arquivos), cobrança com confirmação automática (Asaas ou API Pix do banco).
- [ ] **Fase 3 — Automação:** intimações pelo DJEN, andamentos pelo DataJud, relatórios financeiros e repasses.
