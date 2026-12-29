# Alterações realizadas

## Deploy automático no GitHub Pages

- Adicionado workflow `.github/workflows/pages.yml` para testar e publicar `public/` no GitHub Pages a cada push na `main` ou execução manual.
- Configuradas permissões de `pages: write` e `id-token: write`, ambiente `github-pages` e concorrência para evitar deploys simultâneos.
- Removido `Disallow: /api/` do `robots.txt`, já que o site não possui mais backend.
- Atualizada a documentação para orientar a seleção de **GitHub Actions** em **Settings → Pages**.

## Remoção de backend e botão flutuante

- Removido o botão flutuante de WhatsApp da parte inferior da página; o contato permanece no CTA do header e no formulário de orçamento.
- Removido o backend Node.js (`server.js`, `src/`), a rota `/api/chat`, os testes de backend e o `.env.example`, pois o site é totalmente estático.
- Removido o redirecionamento legado `empresa.html`, que dependia do servidor.
- Simplificado `package.json` para manter apenas o script de testes e atualizada a documentação para pré-visualização com servidor HTTP estático.

## Refatoração da landing page

- Reestruturado `public/index.html` na ordem solicitada: header fixo, hero em tela cheia, `#sobre`, `#servicos`, `#seguranca`, `#horario`, `#orcamento` e rodapé em três colunas.
- Removidos ticker/marquee, badges decorativas, códigos comentados e o widget de assistente virtual; adicionado botão flutuante discreto de WhatsApp.
- Hero reformulado com fundo animado sutil, imagem tratada e botões para `#orcamento` e `#servicos`.
- Cards de serviço passaram a pré-selecionar o serviço no formulário e rolar até `#orcamento`.
- Adicionado scroll reveal com `IntersectionObserver`, stagger nos cards e respeito a `prefers-reduced-motion`.
- Formulário revalidado com nome, telefone (incluindo caracteres permitidos e formatação da mensagem) e serviço; abertura síncrona do WhatsApp da LSC.
- Reescrito CSS mobile-first com variáveis, contraste WCAG AA, foco visível e rodapé responsivo.
- Atualizada a Política de Privacidade para refletir o formulário sem banco de dados e o envio apenas pelo WhatsApp.
- Removidos assets não utilizados (`eletrica.webp`, `hidraulica.webp`, `manutencao.webp`, `solar.webp`, fonte JetBrains Mono e `chat.js` do front-end).
- Adicionada suíte `tests/site.test.js` cobrindo ordem das seções, CTAs, remoção de artefatos, reveal, validação e privacidade.

## Estrutura e organização

- O conteúdo de `empresa.html` foi migrado para `public/index.html`, com CSS e JavaScript separados.
- `empresa.html` foi mantido apenas como redirecionamento para `/`; o servidor também responde `301` para `/empresa.html`.
- Criada a estrutura `src/` para servidor, configuração, rotas, middlewares, prompt e serviço de IA.
- Criados `public/privacidade.html`, `public/robots.txt` e `public/sitemap.xml`.
- Criados `README.md` e este `ALTERACOES.md`.
- `AGENTS.md` foi incluído no `.gitignore` para não ser versionado.
- Nenhuma dependência externa foi instalada: o backend usa somente módulos nativos do Node.js.

## Segurança

- O prompt do assistente foi movido para `src/prompts/systemPrompt.js` e não é mais enviado pelo cliente.
- A rota `POST /api/chat` agora valida formato, tamanho da mensagem, quantidade de histórico, papéis e alternância de mensagens.
- Adicionado limite de corpo da requisição, verificação de `Content-Type`, timeout da IA e rate limit em memória por IP.
- Chave da API e URL de integração ficam somente em variáveis de ambiente.
- Adicionados headers de segurança: CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e `Cross-Origin-Opener-Policy`.
- A CSP usa hash SHA-256 do JSON-LD do `index.html`, permitindo manter os dados estruturados sem liberar scripts inline arbitrários.
- Adicionada proteção contra path traversal no servidor de arquivos estáticos.
- Formulário de orçamento valida nome, telefone com DDD e serviço antes de abrir o WhatsApp; a abertura ocorre de forma síncrona, com fallback para a mesma aba.
- Adicionada política de privacidade cobrindo formulário, chat, IA e WhatsApp.

## Performance

- CSS e JavaScript deixaram de ser inline e passaram a ser arquivos estáticos com cache de 1 hora.
- Fontes do Google foram baixadas e auto-hospedadas em `public/assets/fonts/`.
- Imagens do Unsplash foram baixadas e convertidas para WebP em `public/assets/img/`, com dimensões explícitas, `decoding="async"` e `loading="lazy"` nos cards.
- Imagem principal do hero recebeu `preload`, `fetchpriority="high"` e dimensões explícitas.
- O histórico do chat é limitado a 10 mensagens no cliente e no servidor, reduzindo custo e latência da API.

## Casos de borda e acessibilidade

- Chat bloqueia envios concorrentes, trata timeout, resposta HTTP inválida, JSON inválido e erro do provedor sem corromper o histórico.
- Fluxo de energia solar também é registrado no histórico do chat.
- Chat fechado recebe `inert` e `aria-hidden="true"`; launcher e botão de fechar atualizam `aria-expanded`; `Esc` fecha o painel e devolve o foco ao launcher.
- Botão de chat do hero foi conectado via `data-open-chat`, sem `onclick` inline.
- Menu mobile passou a funcionar com toggle, fechamento por clique em link, clique fora e `Esc`.
- Links de âncora receberam `scroll-margin-top` para não ficarem sob o header fixo.
- Formulário recebeu labels, `name`, `autocomplete`, `inputmode="tel"`, mensagem de erro com `role="alert"` e estado de envio.
- Adicionado suporte a `prefers-reduced-motion` também para `scroll-behavior`.
- Textos e foco do chat usam elementos do DOM e `textContent` para o conteúdo dinâmico.

## SEO e conteúdo

- Dados estruturados foram completados com cidade, estado e CEP (`Macaé`, `RJ`, `27965-055`).
- O prompt do assistente agora cita Macaé/RJ em vez de São Paulo/SP.
- Adicionados `robots.txt`, `sitemap.xml` e imagem `og-image.jpg` local.
- Adicionadas descrições alternativas (`alt`) nas imagens e `aria-hidden="true"` nos ícones decorativos.

## GitHub Pages

- Caminhos de assets, privacidade, `sitemap.xml`, `robots.txt` e metadados foram ajustados para caminhos relativos e para a URL `https://adriel-veiga.github.io/lsc/`.
- Adicionado `public/.nojekyll`.
- Criada a branch `gh-pages` com o conteúdo de `public/` na raiz para publicação no GitHub Pages.
- O chat continua indisponível no Pages por depender do servidor Node.js.

## Testes

- Criada suíte em `tests/chat.test.js` com `node:test` cobrindo:
  - validação de payload e histórico;
  - rate limit e reset de janela;
  - integração com IA via `fetch` mockado, incluindo erros e timeout;
  - rota `POST /api/chat` e mapeamento de erros;
  - arquivos estáticos, headers de segurança, redirecionamento de `empresa.html` e rota inexistente.
