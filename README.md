# LSC Power Solutions

Landing page institucional da LSC Power Solutions com foco em serviços, segurança e solicitação de orçamento pelo WhatsApp. O projeto é 100% estático (HTML, CSS e JavaScript sem frameworks) e não possui backend, banco de dados nem dependências externas.

## Pré-visualizar localmente

Como o site usa módulos JavaScript, abra por um servidor HTTP local em vez de `file://`:

```bash
python3 -m http.server 3000 --directory public
```

Acesse `http://localhost:3000`.

## Testes e verificação

Requer Node.js 20.6 ou superior. Os testes usam apenas `node:test` e não dependem de rede.

```bash
npm test
```

Para checar a sintaxe de todos os arquivos JavaScript:

```bash
find . -path ./node_modules -prune -o -name '*.js' -print -exec node --check {} \;
```

Não há linter, type-checker ou etapa de build configurados porque o projeto não usa dependências externas nem bundler.

## Estrutura

```text
public/                   arquivos publicados no GitHub Pages
public/index.html         landing page
public/privacidade.html   Política de Privacidade
public/assets/css/        estilos
public/assets/js/         menu, scroll reveal, serviços e formulário
public/assets/fonts/      fontes auto-hospedadas
public/assets/img/        imagens locais
tests/site.test.js        testes da página, formulário e privacidade
```

## Privacidade e segurança

- O site é estático e não possui backend, área administrativa nem armazenamento de dados.
- O formulário de orçamento valida os campos no navegador e abre o WhatsApp com a mensagem formatada; nenhum dado é enviado ou salvo no site.
- A Política de Privacidade fica em `public/privacidade.html` e detalha o uso dos dados, a ausência de banco de dados e o envio pelo WhatsApp.
- Fontes e imagens ficam hospedadas no próprio domínio para evitar chamadas a terceiros.

## Deploy no GitHub Pages

O site é publicado a partir da branch `gh-pages`, que contém somente o conteúdo de `public/` na raiz. No GitHub, em **Settings → Pages**, selecione **Deploy from a branch**, branch `gh-pages` e pasta `/ (root)`.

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
