---
name: raio-x-workflow
description: Use em todo pedido de mudança no Raio-x de presença digital (Remy). Define quais skills do repositório abrir, só as que a mudança pede, e como testar, revisar e publicar gastando pouco. Adaptado do fluxo da Sky Fox, sem cofre do Obsidian nem Graphify.
---

# Fluxo de trabalho do Raio-x

Objetivo: qualidade com o menor gasto de tokens. **Abra só as skills que a mudança pede**, uma vez por assunto. Siga o `CLAUDE.md` da raiz e o `AGENTS.md` (Next.js 16: leia `node_modules/next/dist/docs/` antes de usar API de Next que não conhece). Para achar código, use Grep/Glob; o projeto é pequeno.

## 1. Que skill abrir

| A mudança é... | Abra |
| --- | --- |
| Texto, conteúdo, configuração, documentação | nenhuma (só o `ponytail-review` antes do PR) |
| Visual, layout, cor, tipografia | `impeccable`. A marca é fixa (`PRODUCT.md`): ajustar, não refazer |
| Celular | `mobile-native` |
| Lógica React não trivial (estado, efeitos, desempenho) | `vercel-react-best-practices` |
| Chave, rota de API, limite de uso, dados de terceiros | `security-audit` (modo guia, não auditoria completa) |
| Prompt, modelo ou chamada da Claude | `claude-api` |

Não abra skills "por garantia". `ponytail` (mudança mínima) é o padrão de trabalho e não precisa ser aberta.

## 2. Testar na medida

- Sempre: `pnpm typecheck`, `pnpm lint`, `pnpm test` (nota e checagem de fontes).
- Mudança sem efeito visual: isso basta; não abra navegador.
- Mudança visual: `webapp-testing` com `pnpm build && pnpm start --port 8443` (o servidor de dev trava às vezes no Windows). Intercepte `/api/autocomplete` e `/api/report` com dados de exemplo no próprio script de teste; nunca coloque dados de exemplo no app. Uma captura na largura mais afetada; 390 e 1440 px quando mexer no layout geral. Prefira checar por script (rolagem lateral, lista aberta, erros no console).
- `break-ui` só quando a mudança mexer em listas, nomes ou dados variáveis.
- Mudança na nota ou na checagem de fontes: teste novo em `src/lib/core.test.ts`.
- Se pedirem "sem testar no navegador", obedeça.

## 3. Regras do produto que não se quebram

- Chaves só em variável de ambiente no servidor (`GOOGLE_PLACES_API_KEY`, `ANTHROPIC_API_KEY`). Nunca em `NEXT_PUBLIC_*`, código ou repositório.
- Toda afirmação do relatório cita um id de evidência (E, R, S). Número da IA sem fonte é descartado por `validateAnalysis`.
- A nota é calculada em código (`src/lib/score.ts`), não pela IA.
- Texto em português, sentence case, IA em 3ª pessoa ("Sugestão do Remy"), sem emoji.

## 4. Antes do PR

1. `ponytail-review` no diff (sempre).
2. `web-design-guidelines` só em interface nova ou formulário.
3. Corrija o que for "Must fix" antes de publicar.
4. `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.

## 5. Publicar

- Junte pedidos relacionados do mesmo assunto num PR só.
- Branch nova, PR, merge squash, conferir o deploy da Vercel.
- Commits terminam com as linhas de coautoria pedidas no sistema.
- Depois do merge, atualize a seção "Estado atual" do `CLAUDE.md` se algo mudou de verdade.

## 6. Resposta

- Em português e curta: o que mudou, skills usadas só quando apontaram algo, e uma linha de autoavaliação (o que não foi testado ou ficou fraco).
