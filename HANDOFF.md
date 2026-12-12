# Prompt de continuação — cadu-portfolio

Cole o bloco abaixo no início do próximo chat.

---

Estou continuando melhorias no meu portfólio (Next 16 + React 19 + Tailwind v4 + GSAP/ScrollTrigger/MorphSVG + Lenis), em `C:\Users\carlo\Downloads\cadu-portfolio`. Leia `lib/content/` (textos em `en.ts` e `pt.ts`), `components/Experience.tsx`, `app/globals.css` e a seção "Extras" do `README.md` para se situar antes de mudar algo.

**Regra de trabalho:** implemente TODAS as features primeiro, sem rodar Lighthouse a cada passo. Só no final faça uma rodada de auditoria e correções para garantir nota ≥ 90 em todas as categorias (mobile e desktop). No meio do caminho, valide só com `npm run typecheck` e um build.

## Já feito (não refazer)
- **Redesign "Neon Night City"** (paleta, fontes, linha SVG neon com pacote de dados, glitch, decode, chanfros, grid synthwave, scanlines).
- **Modo tracking fake (GA4/GTM)**, **seção Lighthouse ao vivo** (`/api/lighthouse` + gauges + Web Vitals), **terminal `~`**, **cursor em mira**, **robots/sitemap/canonical/Open Graph** (detalhes no README, seção "Extras").
- Seção Lighthouse é a `// 04`, **pipeline ao vivo ("ship log") é a `// 05`** (`/api/pipeline`), contato virou `// 06`. A linha vai: moldura do case 2 → 4 traços → anel em volta de cada gauge → 4 arestas entre as 5 caixas do pipeline → ponto → anéis → botões.
- CI/CD: repo `Arduke/cadu-portfolio`, `main` protegida (só PR com título Conventional Commits), deploy no Vercel pelo GitHub Actions. Ver README, seção "CI/CD".
- Última auditoria (2026-12-11, Lighthouse 13.7.0 local, `/` e `/pt`): mobile 98, desktop 100; acessibilidade, boas práticas e SEO 100 nos dois; CLS 0.
- **PT/EN**: `/` é inglês e `/pt` é português, cada um com seu root layout (`app/(en)`, `app/(pt)`) e `<html lang>` correto. Texto novo entra nos dois arquivos de `lib/content/`; o teste acusa o que faltar.
- **Menu no topo** com a seção atual, botão de pausar animações e links `#secao` (`components/Header.tsx`, `lib/nav.ts`, `lib/motion.ts`).
- **Botões "?"** com explicação simples ao lado dos números (`components/Hint.tsx`).
- **Botão Email** copia o endereço, mostra o aviso "Email copiado" e oferece Gmail ou app de email (`components/contact/EmailNotice.tsx`). O endereço só é montado no clique (`lib/contact.ts`).
- **Laboratório de anúncio**, aberto pelo "espaço vago" ao lado do case 01 (no celular, um botão abaixo do case) (`components/adlab/`, `lib/ad-lab.ts`): anúncio de teste do Google com medição real e leilão simulado, sempre rotulado como simulado. Só carrega no clique, e cada execução roda em um iframe próprio (`public/ad-lab.html`).
- **Avanço automático** (`components/tour/`, `lib/tour.ts`): sem interação pelo tempo de leitura da seção (14 a 45 s), aparece uma contagem de 6 s e a página desliza para a próxima parada. Rolar, clicar, digitar ou mexer o mouse recomeça a espera; "ficar aqui", Tab, o botão de pausar animações e reduced motion desligam.

## Decisões que NÃO podem ser desfeitas
1. Setup do ScrollTrigger roda em `requestIdleCallback` depois de `document.fonts.ready`, ou na hora no primeiro wheel/touch/keydown/scroll (`init()` em `Experience.tsx`). O pulso do hero é desenhado antes.
2. Pins + driver + `ScrollTrigger.refresh()` ficam na MESMA tarefa: se um frame for pintado entre criar os pins e o refresh, seções aparecem na tela por um frame (layout shift). Só o parse dos morphs vai para a tarefa seguinte (`later()` em `build`).
3. Os pins usam `pinSpacer` com os `<div data-spacer="...">` renderizados no servidor (senão o LCP atrasa ~300 ms).
4. `pinType` é `"transform"` quando o Lenis dirige o scroll (mouse/trackpad) e `"fixed"` em touch puro ou reduced motion. Pin `fixed` conta como layout shift no Chrome a cada vez que engata (o CLS real da visita ia a 1.0); transform não conta.
5. A entrada do hero é CSS puro (`[data-intro]` + `--i`), nunca começando 100% escondida. O subtítulo do hero (LCP no mobile) não é animado.
6. A vibração do pulso usa `transform` CSS no `<svg>`.
7. Só animar `transform`/`opacity`; nada de `filter`/`backdrop-filter` animado; tudo desliga com `prefers-reduced-motion`.
8. Tracking, terminal e mira são chunks separados carregados sob demanda; as seções Lighthouse e Pipeline só buscam a API quando chegam perto da tela (e o Pipeline só faz polling enquanto está na tela); `web-vitals` carrega em idle. Nada disso pode ir para o carregamento inicial.
9. Painel dataLayer tem altura fixa (crescer para cima gerava layout shift).
10. Os reveals usam `opacity`, nunca `autoAlpha`/`visibility`: com `visibility: hidden` o leitor de tela e o Tab perdiam quase toda a página (3 de 17 controles alcançáveis), e o Lighthouse não percebe isso.
11. Foco de teclado em uma seção fora do descanso leva a página até ela (`onFocusIn` em `Experience.tsx`).
12. Seções `flex` precisam de `w-full`: o ScrollTrigger copia o `display` para o spacer e a seção encolhia ao redimensionar.
13. Os cards dos cases se sobrepõem: o invisível fica com `pointer-events: none` (timeline em `Experience.tsx`) e as âncoras também, senão o botão do case 1 não recebe o clique.
14. Janelas largas e baixas (768 px ou mais de largura, até 760 px de altura) usam a variante `low:` do `globals.css`. Ao mexer em uma seção, confira 768x560, 822x561, 1024x600, 1280x640 e 1366x657 em PT e EN: nada pode cortar nem sobrepor.
15. Pins e descansos são curtos de propósito (`PINS` e `RESTS` em `Experience.tsx`): rolar dentro de um descanso não muda nada na tela, e descansos longos davam a sensação de "marcha leve".
16. Ao abrir em `#secao` (também na troca de idioma), o `<main>` fica com `visibility: hidden` até a página chegar ao lugar (`data-jump`, em `RootShell.tsx` e `Experience.tsx`). Sem isso a seção é pintada antes dos pins e pula: CLS 1.0. No celular o pulo é intermitente: meça mais de uma vez. É a única exceção à regra 10, e dura uma fração de segundo.

## Pendências
- Zoom de 200% (ou janela com cerca de 360 px de altura) corta conteúdo das seções fixas, que têm `h-svh` e `overflow-hidden`.
- Com domínio próprio, trocar `PRODUCTION_URL` em `lib/site.ts`: o build roda no GitHub Actions, sem as variáveis da Vercel, e o canonical já foi publicado como localhost por isso.
- Configurar no host: `PSI_API_KEY` e `GH_PIPELINE_TOKEN` (ver `.env.example`).
- CLS em touch (pins `fixed`) ainda pode subir quando um pin engata no meio de um scroll rápido; não afeta o Lighthouse de laboratório.

## Auditoria
`npm run build`, `npm run start -- -p 3100`, depois `npx -y lighthouse@13.7.0 http://localhost:3100 --chrome-flags="--headless=new"` (e `--preset=desktop`) com `CHROME_PATH` apontando para o Chrome.
