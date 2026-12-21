# bff-dashboard

Serviço que fica entre o dashboard do Switchboard e o `api-gateway`. Ele cuida do login e guarda os tokens: o navegador recebe apenas um cookie de sessão.

NestJS 12, TypeScript, Node 26 e Redis.

## Como funciona

```
navegador ──cookie──▶ bff-dashboard ──token──▶ api-gateway ──▶ microsserviços
                            │
                          Redis (sessões cifradas)
```

1. O dashboard envia usuário e senha em `POST /auth/login`. O BFF os repassa ao ms-auth pelo gateway, com o próprio secret, e abre a sessão. A senha não é gravada nem aparece nos logs.
2. Em cada chamada, a sessão é conferida. Se o token estiver a menos de 30 s de vencer, ele é renovado antes, uma única vez por sessão, mesmo com chamadas simultâneas.
3. Nas rotas de um workspace, o BFF troca o token do login por um que só vale naquele workspace, com o papel da pessoa. Ele é reaproveitado por até 1 minuto, então uma mudança de papel demora no máximo isso para valer.
4. `POST /auth/logout` apaga a sessão e revoga o refresh token.

## Rotas

| Rota | Sessão | Resposta |
|---|---|---|
| `POST /auth/register` com `{ username, email, password, fullName }` em JSON | não | 201 com `{ username, email }`, ou 409 se já existirem; não abre a sessão |
| `POST /auth/login` com `{ username, password }` em JSON | não | `{ user: { id, name, email } }` e o cookie de sessão |
| `GET /api/session` | sim | `{ user: { id, name, email }, csrfToken }` |
| `GET /api/sessions` | sim | sessões abertas da pessoa: `[{ id, current, browser, system, address, openedAt, lastUsedAt }]` |
| `DELETE /api/sessions/{id}` | sim | encerra uma sessão; 204, ou 404 se não for da pessoa |
| `DELETE /api/sessions/others` | sim | encerra todas, menos a atual; 204 |
| `POST /auth/logout` | não | 204 |
| `GET /health` | não | `{ status: "UP" }`, ou 503 sem o Redis |

Em `/api/workspaces`, todas com sessão:

| Rota | Uso |
|---|---|
| `GET` e `POST /api/workspaces` | listar, com o último usado primeiro, e criar |
| `POST /{id}/access` | registrar a entrada no workspace |
| `GET /{id}/members`, `PATCH /{id}/members/{userId}/role`, `DELETE /{id}/members/{userId}` | membros |
| `GET` e `POST /{id}/invites`, `POST /{id}/invites/{inviteId}/resend`, `DELETE /{id}/invites/{inviteId}` | convites |
| `GET` e `POST /{id}/applications`, `POST /{id}/applications/{applicationId}/secret`, `DELETE /{id}/applications/{applicationId}` | aplicações; o secret só aparece ao criar ou renovar |
| `GET /{id}/flags?service=&env=&q=`, `POST /{id}/flags`, `PATCH` e `DELETE /{id}/flags/{flagName}` | flags; o `PATCH` altera `tags`, `owner` e `expiresAt` |
| `PUT /{id}/flags/{flagName}/environments/{environment}` com `{ enabled }` | ligar ou desligar em um ambiente |
| `GET /{id}/audit-events?source=&action=&actorId=&resourceId=&from=&to=&page=&size=`, `GET /{id}/audit-events/{eventId}` | auditoria, do mais recente ao mais antigo |

Para quem recebeu um convite:

| Rota | Sessão | Uso |
|---|---|---|
| `POST /api/invites/info` | não | ver o convite (`{"token": "..."}` no corpo) |
| `POST /api/invites/accept` | sim | aceitar (`{"token": "..."}` no corpo); responde `{"workspaceId": "..."}` |

As recusas dos serviços (403, 404, 409, 410) chegam ao dashboard com o mesmo status e motivo.

| Erro | Motivo |
|---|---|
| 400 | endereço, filtro ou corpo inválido |
| 401 | usuário ou senha incorretos, ou sessão ausente ou encerrada |
| 403 | chamada de outro site, sem o token CSRF ou sem permissão no workspace |
| 429 | muitas chamadas ou tentativas de login; `Retry-After` diz quantos segundos esperar |
| 503 | ms-auth ou outro serviço fora do ar; as sessões abertas continuam |

Toda chamada que altera algo, menos o login e o cadastro, precisa do cabeçalho `X-CSRF-Token` com o valor recebido em `/api/session`.

## Segurança

- **Tokens:** cifrados no Redis (AES-256-GCM). A chave do Redis é o hash do id da sessão, então ler o Redis não dá acesso a nenhuma sessão.
- **Cookies:** `HttpOnly` e `SameSite=Strict`. Com `PUBLIC_URL` em https, também são `Secure` e usam o prefixo `__Host-`.
- **Cadastro:** o nome de usuário tem de 3 a 50 letras minúsculas, números, `.`, `_` ou `-`, e começa com letra ou número. A senha tem pelo menos 8 caracteres e no máximo 72 bytes, o limite do BCrypt.
- **Dispositivos:** o `id` da lista é o hash do valor do cookie, então não serve para entrar na sessão. O navegador e o sistema vêm do `User-Agent`, e ficam `null` quando não são reconhecidos.
- **Duração:** a sessão termina com 30 min sem uso ou 12 h no total.
- **Senhas erradas:** depois de 5 seguidas para o mesmo usuário, novas tentativas esperam 1 minuto.
- **Endereço da pessoa:** vai ao gateway em `X-Forwarded-For`, para o limite por IP. O BFF só aceita esse cabeçalho dos proxies em `TRUSTED_PROXIES`; sem nenhum, usa o endereço da conexão.

## Estrutura

Módulos por funcionalidade, no padrão do NestJS:

```
src/
├── auth/       # cadastro, login, logout e limite de senhas erradas
├── session/    # sessão no Redis, renovação dos tokens e guard
├── identity/   # chamadas ao ms-auth, pelo gateway
├── gateway/    # chamadas aos outros serviços e token do workspace
├── workspaces/ members/ invites/ applications/ flags/ audit/
├── csrf/       # token CSRF e guard
├── cookies/    # nomes e opções dos cookies
├── redis/      # conexão
├── health/
├── config/     # variáveis de ambiente
└── common/     # filtro de erros, logs, correlator e cifra
```

## Configuração

Todas as variáveis são obrigatórias, e o código não tem valores padrão. O BFF as lê do arquivo `.env`, que não vai para o git; as definidas no ambiente têm prioridade, e é assim que o Kubernetes as fornece. Se faltar alguma, ele não inicia e diz qual.

| Variável | No `.env.example` | Uso |
|---|---|---|
| `PORT` | `3000` | porta do serviço |
| `PUBLIC_URL` | `http://localhost:3000` | endereço do dashboard no navegador |
| `GATEWAY_URL` | `http://localhost:8090` | endereço do gateway, por onde passam as chamadas a todos os serviços |
| `REDIS_URL` | `redis://localhost:6379` | endereço do Redis |
| `TRUSTED_PROXIES` | vazio | endereços ou faixas, separados por vírgula: `10.42.0.0/16` |
| `AUTH_ISSUER_URI` | `http://ms-auth:9000` | emissor dos tokens |
| `AUTH_CLIENT_ID` | `bff-dashboard` | client no ms-auth |
| `AUTH_CLIENT_SECRET` | preencher | secret do client no ms-auth |
| `SESSION_SECRET` | preencher | pelo menos 32 bytes em base64: `openssl rand -base64 32` |
| `SESSION_IDLE_SECONDS` | `1800` | tempo máximo sem uso |
| `SESSION_LIFETIME_SECONDS` | `43200` | duração máxima da sessão |
| `LOGIN_MAXIMUM_FAILURES` | `5` | senhas erradas antes da espera |
| `LOGIN_BLOCK_SECONDS` | `60` | duração da espera |

### No cluster

As variáveis que não são segredo ficam em `k8s/` e são publicadas junto com a imagem:

| Arquivo | Conteúdo |
|---|---|
| `k8s/common.env` | o que vale em todos os ambientes |
| `k8s/dev.env`, `k8s/e2e.env`, `k8s/prod.env` | o que muda em cada um |

- **Variável nova:** inclua em `configuration.ts`, em `k8s/`, no `.env.example` e em `test/support/variables.ts`. Se ela faltar em algum, os testes falham antes do deploy.
- **Só mudar um valor:** Para mudar só um valor, faça o merge na `main` com um commit `chore` (não gera versão) e rode o job `deploy` do Jenkins com o serviço e a versão em branco. Todo deploy, automático ou manual, usa as variáveis da `main` daquele momento.
- **Segredos:** nunca entram em `k8s/`. `AUTH_CLIENT_SECRET` e `SESSION_SECRET` vêm dos Secrets do cluster.

Trocar o `SESSION_SECRET` encerra todas as sessões.

## Desenvolvimento

```bash
cp .env.example .env   # preencha os dois secrets
npm ci
npm run start:dev
npm run verify
```

`verify` roda formatação, lint, tipos, testes e build. Os testes usam Redis em container, então o Docker precisa estar ativo.
