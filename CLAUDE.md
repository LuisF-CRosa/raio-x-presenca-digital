@AGENTS.md

# Raio-x de presença digital (Remy)

Para qualquer mudança, abra a skill `raio-x-workflow` (`.claude/skills/raio-x-workflow/SKILL.md`). Produto e marca: `PRODUCT.md`. Decisões técnicas: `DECISOES.md` (curto) e `docs/decisoes-detalhe.md`.

## Mapa

- `src/lib/places.ts`: Google Places API (New): autocomplete, detalhes, vizinhos (Nearby Search) e evidências E/R.
- `src/lib/sources/`: fontes extras: `reviews-full.ts` (SerpApi), `instagram.ts` (Apify), `ai-search.ts` (Claude com pesquisa na web).
- `src/lib/extra-evidence.ts`: fontes extras viram evidências T/I/B/V.
- `src/lib/score.ts`: nota geral e dimensões, calculadas em código; dimensão sem dado sai da média.
- `src/lib/metrics.ts`: funções puras (respostas, Instagram, nome citado pela IA, piores avaliações, comparação do histórico).
- `src/lib/analyze.ts` e `src/lib/kit.ts`: Claude com saída estruturada (temas e 3 ações; respostas, bio e post).
- `src/lib/validate.ts`: descarta item sem fonte ou com número fora das fontes citadas.
- `src/lib/report.ts`: orquestra as etapas, emite o progresso e guarda no histórico.
- `src/lib/db.ts` + `supabase/migrations/`: histórico no Supabase (opcional).
- `src/app/api/report/route.ts`: responde em NDJSON (um evento por linha) para a tela de espera.
- `src/components/`: busca, tela de espera (`progress.tsx`), apresentação em cards (`presentation.tsx`) e gráfico de barras (`bar-chart.tsx`).

## Estado atual

- 2026-11-20: primeira versão publicada em https://raio-x-de-presenca-digital-de-resta.vercel.app, com a identidade do site do Remy.
- 2026-11-20: avaliações completas, Instagram, busca por IA, vizinhos, coisas prontas, tela de espera e histórico. SerpApi, Apify e Supabase dependem das chaves na Vercel.
- 2026-11-20: Instagram procurado sozinho (Google e site); se não achar, a apresentação pede o @ e completa só essa parte. Apresentação um assunto por tela para o público mais velho.
- 2026-11-20: cache do dia no cache de execução da Vercel (mesmo restaurante no mesmo dia não gasta API nem conta no limite). Baralho: card da frente vai para o fundo do monte, sem rolagem interna, setas sticky.
- 2026-11-20: busca aceita qualquer comércio de comida; logo volta ao início; 8 cards (ações, avaliações e Instagram agrupados) com gráficos de avaliações e posts por período.
- 2026-11-21: celular revisado a partir do iPhone SE (375 x 667), com a lista de assuntos toda à vista, sem rolar para o lado; recarregar a página não perde o raio-x; revisão gramatical dos textos do site.
- 2026-11-22: polimento visual com a skill `unslop`, sem trocar a direção; respostas prontas com anterior e próxima lado a lado, junto dos botões da sugestão, menores que eles, com contador no canto e troca mais fluida.
- 2026-11-29: testes nos 5 restaurantes do case em `DECISOES.md`; `db.ts` aceita `SUPABASE_URL` com ou sem `/rest/v1`; histórico funcionando depois de reativar o projeto do Supabase.
- 2026-11-29: 3 ações garantidas (até 3 tentativas), textos prontos depois da análise e sem item reclamado; consumo e custo da Claude guardados em cada relatório (`usage.ts`); Instagram com limite de 40 s.
- 2026-11-29: `DECISOES.md` curto, com o detalhe em `docs/decisoes-detalhe.md`; "avaliações completas" virou "amostra das avaliações mais recentes"; a fonte E8 traz a data da avaliação mais recente.
