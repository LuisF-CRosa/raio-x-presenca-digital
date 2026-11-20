@AGENTS.md

# Raio-x de presença digital (Remy)

Para qualquer mudança, abra a skill `raio-x-workflow` (`.claude/skills/raio-x-workflow/SKILL.md`). Produto e marca: `PRODUCT.md`. Decisões técnicas: `DECISOES.md`.

## Mapa

- `src/lib/places.ts`: Google Places API (New): autocomplete, detalhes e conversão em evidências numeradas.
- `src/lib/score.ts`: nota geral e dimensões, calculadas em código.
- `src/lib/analyze.ts`: Claude lê as evidências e devolve temas e as 3 ações (saída estruturada em Zod).
- `src/lib/validate.ts`: descarta item sem fonte ou com número que não está nas fontes citadas.
- `src/lib/report.ts`: monta o relatório e guarda por 24 h por restaurante.
- `src/app/api/*`: rotas com limite de uso por IP.
- `src/components/*`: busca (combobox) e relatório.

## Estado atual

- 2026-11-20: primeira versão completa. Ainda sem chaves; não publicada na Vercel.
