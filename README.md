# Raio-x de presença digital de restaurante

O dono digita o nome do restaurante e escolhe na lista do Google. O raio-x lê o perfil pela Google Places API, calcula uma nota explicada em 4 dimensões, mostra o que os clientes elogiam e reclamam e monta um plano com as 3 ações mais importantes. Toda afirmação tem fonte.

Decisões técnicas e limites: [DECISOES.md](DECISOES.md). Produto e marca: [PRODUCT.md](PRODUCT.md).

## Rodar localmente

```bash
pnpm install
cp .env.example .env.local   # preencha as chaves
pnpm dev
```

## Verificações

```bash
pnpm typecheck
pnpm lint
pnpm test    # nota e checagem de fontes
pnpm build
```

## Publicar na Vercel

1. **Google Cloud**: crie um projeto, ative o faturamento e a **Places API (New)**. Crie uma chave e restrinja-a a essa API. Em *Cotas*, limite Place Details a 30 por dia e Autocomplete a 300 por dia (veja DECISOES.md).
2. **Anthropic**: crie uma chave em console.anthropic.com e defina um limite de gasto mensal.
3. **Vercel**: importe o repositório e cadastre `GOOGLE_PLACES_API_KEY` e `ANTHROPIC_API_KEY` em *Settings > Environment Variables*. Faça o deploy.
