# Agenda Inteligente

Sistema de gestão para escritório de advocacia: clientes, processos, honorários, atendimentos e, nas próximas fases, prazos, agenda, financeiro e intimações automáticas.

## Como está organizado

| Parte | Pasta | Tecnologia | Onde roda |
|---|---|---|---|
| Telas (frontend) | `frontend-cliente-app/` | Next.js 15 + React 19 + styled-components | Vercel — https://agenda-inteligente.vercel.app |
| API (backend) | `backend-cliente-app/` | Node.js + Express 5 + Mongoose 9 | Render — https://agenda-inteligente.onrender.com |
| Banco de dados | — | MongoDB | MongoDB Atlas |

Cada commit no `main` publica sozinho: a Vercel atualiza o frontend e o Render atualiza a API.

## Variáveis de ambiente

### Backend (Render → serviço *Agenda-Inteligente* → Environment)

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `MONGO_URI` | sim | Endereço do banco no Atlas. |
| `JWT_SECRET` | sim | Chave que assina os logins. **Pelo menos 32 caracteres aleatórios.** Sem ela o servidor não sobe. |
| `SETUP_TOKEN` | só na instalação | Código pedido na tela `/setup` para criar o primeiro administrador. Pode ser apagado depois. |
| `CORS_ORIGINS` | não | Sites que podem chamar a API. Padrão: `https://agenda-inteligente.vercel.app,http://localhost:3000`. |
| `JWT_EXPIRES_IN` | não | Duração do login. Padrão: `12h`. |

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
| Advogado(a) | Clientes, processos e anotações; pode excluir registros. |
| Assistente | Cadastra e consulta, mas não exclui (secretária, estagiário). |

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
- [ ] **Fase 1 — Uso diário:** prazos com contagem em dias úteis (CPC art. 219, recesso e feriados), agenda de audiências e compromissos, honorários com parcelas.
- [ ] **Fase 2 — Produtividade:** avisos por e-mail/WhatsApp, Google Agenda, documentos anexados, modelos de documentos, app instalável no celular.
- [ ] **Fase 3 — Automação:** intimações pelo DJEN, andamentos pelo DataJud, relatórios financeiros e repasses.
