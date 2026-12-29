# LSC Power Solutions

Landing page institucional da LSC Power Solutions com foco em serviços, segurança e solicitação de orçamento pelo WhatsApp. O front-end é estático (HTML, CSS e JavaScript sem frameworks) e o backend opcional usa apenas módulos nativos do Node.js, mantendo a rota `/api/chat` isolada do site.

## Requisitos

- Node.js 20.6 ou superior
- Nenhuma dependência externa de npm

## Configuração

Copie `.env.example` para `.env` e preencha os valores:

```bash
cp .env.example .env
```

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Sim para o chat | Chave da API da Anthropic. Sem ela, o site funciona, mas `/api/chat` responde 503. |
| `ANTHROPIC_MODEL` | Não | Modelo usado no chat. Padrão: `claude-3-5-haiku-latest`. |
| `ANTHROPIC_API_URL` | Não | URL do endpoint de mensagens. Padrão: `https://api.anthropic.com/v1/messages`. |
| `PORT` | Não | Porta HTTP. Padrão: `3000`. |
| `ALLOWED_ORIGIN` | Recomendada em produção | Origem permitida para chamadas ao chat (ex.: `https://lscpowersolution.com.br`). |
| `MAX_MESSAGE_LENGTH` | Não | Tamanho máximo de cada mensagem. Padrão: `1000`. |
| `MAX_HISTORY_MESSAGES` | Não | Máximo de mensagens de histórico aceitas no chat. Padrão: `10`. |
| `RATE_LIMIT_WINDOW_MS` | Não | Janela do rate limit em milissegundos. Padrão: `60000`. |
| `RATE_LIMIT_MAX_REQUESTS` | Não | Requisições permitidas por janela. Padrão: `20`. |
| `AI_TIMEOUT_MS` | Não | Tempo máximo de espera da IA. Padrão: `25000`. |

## Executar localmente

```bash
npm start
```

Para desenvolvimento com recarga automática:

```bash
npm run dev
```

Acesse `http://localhost:3000`.

## Testes e verificação

```bash
npm test
```

Os testes utilizam `node:test` e não dependem de rede nem de chave real da Anthropic. Para checar a sintaxe de todos os arquivos JavaScript:

```bash
find . -path ./node_modules -prune -o -name '*.js' -print -exec node --check {} \;
```

Não há linter, type-checker ou etapa de build configurados porque o projeto não usa dependências externas nem bundler.

## Estrutura

```text
server.js                 servidor HTTP nativo, estáticos, CSP e rota /api/chat
src/config.js             leitura e validação das variáveis de ambiente
src/prompts/systemPrompt.js  prompt do assistente (somente no servidor)
src/services/ai.js        integração com a API da Anthropic via fetch
src/middleware/validateChat.js  validação de payload e histórico
src/middleware/rateLimit.js     rate limit em memória
src/routes/chat.js        handler HTTP do chat e mapeamento de erros
public/                   arquivos servidos estaticamente
public/assets/js/         menu, scroll reveal, serviços e formulário de orçamento
tests/                    testes unitários e de integração (backend e landing page)
```

## Segurança e privacidade

- O prompt do sistema e a chave da API ficam apenas no servidor.
- O navegador envia `message` e um histórico curto validado; tamanhos e papéis são checados no backend.
- A rota de chat aplica rate limit por IP e limite de corpo da requisição.
- Headers de segurança e Content Security Policy são enviados pelo servidor; o hash do JSON-LD é calculado a partir do `index.html`.
- O formulário de orçamento não persiste dados no servidor: apenas valida e abre o WhatsApp com a mensagem formatada.
- A política de privacidade está em `public/privacidade.html` e cobre o formulário, a ausência de banco de dados e o envio pelo WhatsApp.
- Fontes e imagens ficam hospedadas no próprio domínio para evitar chamadas a terceiros.

## Deploy no GitHub Pages

O front-end é publicado a partir da branch `gh-pages`, que contém somente o conteúdo de `public/` na raiz. No GitHub, em **Settings → Pages**, selecione **Deploy from a branch**, branch `gh-pages` e pasta `/ (root)`.

A landing page é totalmente estática e não depende de backend no GitHub Pages. O assistente virtual foi removido do front-end; a rota `/api/chat` continua disponível apenas quando o servidor Node.js é executado e não é usada pela página publicada.

Para regenerar a branch `gh-pages` após alterações em `public/`, usando um índice temporário (sem criar worktree):

```bash
tmpdir=$(mktemp -d)
indexdir=$(mktemp -d)
repo_git_dir=$(git rev-parse --absolute-git-dir)
git archive main:public | tar -x -C "$tmpdir"
(cd "$tmpdir" && GIT_DIR="$repo_git_dir" GIT_INDEX_FILE="$indexdir/index" git add -A)
tree=$(GIT_INDEX_FILE="$indexdir/index" git write-tree)
commit=$(git commit-tree "$tree" -m "chore(deploy): publica conteúdo de public no GitHub Pages")
git branch -f gh-pages "$commit"
git push origin gh-pages --force
rm -rf "$tmpdir" "$indexdir"
```

## Deploy completo com backend

O site completo também pode ser hospedado em ambientes com Node.js, como Render, Railway, Fly.io ou VPS, mantendo `server.js`, `/api/chat`, CSP e headers de segurança.
