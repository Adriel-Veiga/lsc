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

O deploy é feito automaticamente pelo GitHub Actions a partir da branch `main`. O workflow `.github/workflows/pages.yml` roda os testes, empacota a pasta `public/` e publica o site no GitHub Pages a cada push na `main` ou execução manual em **Actions**.

Configuração inicial no GitHub:

1. Acesse **Settings → Pages**.
2. Em **Build and deployment → Source**, selecione **GitHub Actions**.
3. Faça um push na `main` ou execute o workflow manualmente na aba **Actions**.

O site fica disponível em `https://adriel-veiga.github.io/lsc/`. A branch `gh-pages` não é mais necessária para esse fluxo.
