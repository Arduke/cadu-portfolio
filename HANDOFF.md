# Prompt de continuação — cadu-portfolio

Cole o bloco abaixo no início do próximo chat.

---

Estou continuando melhorias no meu portfólio (Next 16 + React 19 + Tailwind v4 + GSAP/ScrollTrigger/MorphSVG + Lenis), em `C:\Users\carlo\Downloads\cadu-portfolio`. Leia `lib/content.ts`, `components/Experience.tsx`, `app/globals.css` e a seção "Extras" do `README.md` para se situar antes de mudar algo.

**Regra de trabalho:** implemente TODAS as features primeiro, sem rodar Lighthouse a cada passo. Só no final faça uma rodada de auditoria e correções para garantir nota ≥ 90 em todas as categorias (mobile e desktop). No meio do caminho, valide só com `npm run typecheck` e um build.

## Já feito (não refazer)
- **Redesign "Neon Night City"** (paleta, fontes, linha SVG neon com pacote de dados, glitch, decode, chanfros, grid synthwave, scanlines).
- **Modo tracking fake (GA4/GTM)**, **seção Lighthouse ao vivo** (`/api/lighthouse` + gauges + Web Vitals), **terminal `~`**, **cursor em mira**, **robots/sitemap/canonical/Open Graph** (detalhes no README, seção "Extras").
- Seção Lighthouse é a `// 04`, contato virou `// 05`. A linha vai: moldura do case 2 → 4 traços → anel em volta de cada gauge → ponto → anéis → botões.
- Última auditoria (2026-12-02, Lighthouse 13.7.0 local): mobile 97–99, desktop 100; acessibilidade, boas práticas e SEO 100 nos dois; CLS 0.

## Decisões que NÃO podem ser desfeitas
1. Setup do ScrollTrigger roda em `requestIdleCallback` depois de `document.fonts.ready`, ou na hora no primeiro wheel/touch/keydown/scroll (`init()` em `Experience.tsx`). O pulso do hero é desenhado antes.
2. Pins + driver + `ScrollTrigger.refresh()` ficam na MESMA tarefa: se um frame for pintado entre criar os pins e o refresh, seções aparecem na tela por um frame (layout shift). Só o parse dos morphs vai para a tarefa seguinte (`later()` em `build`).
3. Os pins usam `pinSpacer` com os `<div data-spacer="...">` renderizados no servidor (senão o LCP atrasa ~300 ms).
4. `pinType` é `"transform"` quando o Lenis dirige o scroll (mouse/trackpad) e `"fixed"` em touch puro ou reduced motion. Pin `fixed` conta como layout shift no Chrome a cada vez que engata (o CLS real da visita ia a 1.0); transform não conta.
5. A entrada do hero é CSS puro (`[data-intro]` + `--i`), nunca começando 100% escondida. O subtítulo do hero (LCP no mobile) não é animado.
6. A vibração do pulso usa `transform` CSS no `<svg>`.
7. Só animar `transform`/`opacity`; nada de `filter`/`backdrop-filter` animado; tudo desliga com `prefers-reduced-motion`.
8. Tracking, terminal e mira são chunks separados carregados sob demanda; a seção Lighthouse só busca a API quando chega perto da tela; `web-vitals` carrega em idle. Nada disso pode ir para o carregamento inicial.
9. Painel dataLayer tem altura fixa (crescer para cima gerava layout shift).

## Pendências
- Links de contato ainda são `TODO` em `lib/content.ts`.
- Configurar no host: `NEXT_PUBLIC_SITE_URL` e `PSI_API_KEY` (ver `.env.example`).
- CLS em touch (pins `fixed`) ainda pode subir quando um pin engata no meio de um scroll rápido; não afeta o Lighthouse de laboratório.

## Auditoria
`npm run build`, `npm run start -- -p 3100`, depois `npx -y lighthouse@13.7.0 http://localhost:3100 --chrome-flags="--headless=new"` (e `--preset=desktop`) com `CHROME_PATH` apontando para o Chrome.
