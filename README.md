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
3. `POST /auth/logout` apaga a sessão e revoga o refresh token.

## Rotas

| Rota | Sessão | Resposta |
|---|---|---|
| `POST /auth/login` com `{ username, password }` em JSON | não | `{ user: { id, name, email } }` e o cookie de sessão |
| `GET /api/session` | sim | `{ user: { id, name, email }, csrfToken }` |
| `POST /auth/logout` | não | 204 |
| `GET /health` | não | `{ status: "UP" }`, ou 503 sem o Redis |

| Erro | Motivo |
|---|---|
| 400 | corpo do login incompleto ou que não é JSON |
| 401 | usuário ou senha incorretos, ou sessão ausente ou encerrada |
| 403 | chamada de outro site, ou sem o token CSRF |
| 429 | muitas tentativas de login; `Retry-After` diz quantos segundos esperar |
| 503 | ms-auth fora do ar; as sessões abertas continuam |

Toda chamada que altera algo, menos o login, precisa do cabeçalho `X-CSRF-Token` com o valor recebido em `/api/session`.

## Segurança

- **Tokens:** cifrados no Redis (AES-256-GCM). A chave do Redis é o hash do id da sessão, então ler o Redis não dá acesso a nenhuma sessão.
- **Cookies:** `HttpOnly` e `SameSite=Strict`. Com `PUBLIC_URL` em https, também são `Secure` e usam o prefixo `__Host-`.
- **Duração:** a sessão termina com 30 min sem uso ou 12 h no total.
- **Senhas erradas:** depois de 5 seguidas para o mesmo usuário, novas tentativas esperam 1 minuto.
- **Endereço da pessoa:** vai ao gateway em `X-Forwarded-For`, para o limite por IP. O BFF só aceita esse cabeçalho dos proxies em `TRUSTED_PROXIES`; sem nenhum, usa o endereço da conexão.

## Estrutura

Módulos por funcionalidade, no padrão do NestJS:

```
src/
├── auth/       # login, logout e limite de senhas erradas
├── session/    # sessão no Redis, renovação dos tokens e guard
├── identity/   # chamadas ao ms-auth, pelo gateway
├── csrf/       # token CSRF e guard
├── cookies/    # nomes e opções dos cookies
├── redis/      # conexão
├── health/
├── config/     # variáveis de ambiente
└── common/     # filtro de erros, logs, correlator e cifra
```

## Configuração

| Variável | Padrão | Uso |
|---|---|---|
| `AUTH_CLIENT_SECRET` | obrigatória | secret do client no ms-auth |
| `SESSION_SECRET` | obrigatória | pelo menos 32 bytes em base64: `openssl rand -base64 32` |
| `PORT` | `3000` | porta do serviço |
| `PUBLIC_URL` | `http://localhost:3000` | endereço do dashboard no navegador |
| `GATEWAY_URL` | `http://localhost:8090` | endereço do gateway |
| `AUTH_ISSUER_URI` | `http://ms-auth:9000` | emissor dos tokens |
| `AUTH_CLIENT_ID` | `bff-dashboard` | client no ms-auth |
| `REDIS_URL` | `redis://localhost:6379` | |
| `TRUSTED_PROXIES` | vazio | endereços ou faixas, separados por vírgula: `10.42.0.0/16` |
| `SESSION_IDLE_SECONDS` | `1800` | tempo máximo sem uso |
| `SESSION_LIFETIME_SECONDS` | `43200` | duração máxima da sessão |
| `LOGIN_MAXIMUM_FAILURES` | `5` | senhas erradas antes da espera |
| `LOGIN_BLOCK_SECONDS` | `60` | duração da espera |

Trocar o `SESSION_SECRET` encerra todas as sessões.

## Desenvolvimento

```bash
npm ci
npm run start:dev
npm run verify
```

`verify` roda formatação, lint, tipos, testes e build. Os testes usam Redis em container, então o Docker precisa estar ativo.
