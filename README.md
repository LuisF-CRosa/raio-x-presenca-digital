# Raio-x de presença digital de restaurante

O dono digita o nome do restaurante e escolhe na lista do Google. O raio-x lê o perfil pela Google Places API, calcula uma nota explicada em até 7 dimensões, mostra o que os clientes elogiam e reclamam e monta um plano com as 3 ações mais importantes. Toda afirmação cita a fonte, e número que não está nas fontes é descartado.

Site: https://raio-x-de-presenca-digital-de-resta.vercel.app · Vídeo de demonstração: https://youtu.be/EvHEdkNp2OM

Decisões técnicas e limites: [DECISOES.md](DECISOES.md) (versão curta) e [docs/decisoes-detalhe.md](docs/decisoes-detalhe.md). Produto e marca: [PRODUCT.md](PRODUCT.md).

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

1. **Google Cloud**: crie um projeto, ative o faturamento e a **Places API (New)**. Crie uma chave e restrinja-a a essa API. Em *Cotas*, limite Place Details a 30 por dia e Autocomplete a 300 por dia (veja docs/decisoes-detalhe.md).
2. **Anthropic**: crie uma chave em console.anthropic.com e defina um limite de gasto mensal.
3. **Opcionais** (sem elas, a seção aparece como "não configurado"):
   - **SerpApi** (avaliações completas): crie a conta grátis em serpapi.com e copie a *Private API Key*.
   - **Apify** (Instagram): crie a conta grátis em apify.com e copie o *Personal API token* em Settings > API & Integrations.
   - **Supabase** (histórico): crie um projeto em supabase.com, abra o *SQL Editor* e rode `supabase/migrations/20261120000000_raiox_reports.sql`. Copie a *Project URL* e a chave *service_role* em Project Settings > API.
4. **Vercel**: em *Settings > Environment Variables*, cadastre as variáveis do `.env.example` que você tiver e faça um *Redeploy*.
