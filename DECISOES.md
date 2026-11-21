# Documento de decisões

## Stack

| Peça | Escolha | Por quê |
| --- | --- | --- |
| App | Next.js 16 (App Router) + TypeScript | Pedido do case. Rotas de API no mesmo projeto guardam as chaves no servidor. |
| Hospedagem | Vercel | Recomendação do case. Variáveis de ambiente por ambiente e deploy a cada push. |
| IA | Claude (Opus 5.5) pelo **SDK oficial da Anthropic**, fora da recomendação do case (Mastra ou Vercel AI SDK) | Ver abaixo. |
| Perfil no Google | Google Places API (New), oficial | Pedido do case. Também busca os vizinhos parecidos (Nearby Search). |
| Avaliações completas | SerpApi (Google Maps Reviews) | Ver "Fontes extras". |
| Instagram | Apify (`apify/instagram-profile-scraper`) | Ver "Fontes extras". |
| Busca por IA | Claude com a ferramenta de pesquisa na web | Ver "Fontes extras". |
| Banco | Supabase (Postgres), pela API REST | Recomendação do case. Guarda cada rodada para o histórico e serve de cache do dia. |

### Por que o SDK da Anthropic e não Mastra ou Vercel AI SDK

O agente é um fluxo com etapas conhecidas: buscar o perfil, ler as fontes extras em paralelo, calcular a nota, analisar e escrever os textos prontos. O código decide a ordem; a IA cuida da linguagem e da busca na web. Por isso:

- **O código controla o fluxo e a nota.** O mesmo restaurante dá sempre a mesma nota, com a fórmula à vista. A IA agrupa temas, prioriza ações, escreve textos e responde às perguntas da busca por IA.
- **Saída estruturada nativa** (`messages.parse` + Zod) e **ferramenta de pesquisa na web do próprio servidor** (sem loop de ferramentas no nosso código).
- **Recursos que as camadas de abstração demoram a expor**: esforço do raciocínio, troca automática de modelo em caso de recusa (`fallbacks`), retomada de `pause_turn` na pesquisa.
- **Menos dependências.** Cada chamada à IA fica num arquivo (`analyze.ts`, `kit.ts`, `sources/ai-search.ts`).

## Tela de espera com o agente trabalhando

A rota `/api/report` responde em NDJSON: uma linha por evento, enquanto as etapas rodam. A tela mostra cada etapa (na fila, trabalhando, pronto, não medido, falhou) com o que o agente encontrou ("290 avaliações", "Apareceu em 0 de 2 perguntas"). Os textos vêm dos dados reais, não de animação de enfeite. Fontes extras rodam em paralelo; se uma falha, o relatório sai sem ela e diz por quê.

## "Nada de número inventado": como é garantido

1. **Tudo vira evidência numerada** antes de chegar na IA, com a origem:
   `E` perfil no Google · `R` as 5 avaliações da API oficial · `T` avaliações completas (`T0` é o resumo) · `I` Instagram · `B` perguntas à IA · `V` vizinhos (`V0` é a nota comparável do próprio restaurante) · `S` notas calculadas.
2. **A nota é calculada em código** (`src/lib/score.ts`). Dimensões e pesos nominais:
   - Reputação (35): nota média, de 3,0 (0 pontos) a 5,0 (100 pontos).
   - Volume de avaliações (25): escala logarítmica; 500 ou mais valem 100.
   - Perfil completo (25): horário 30, telefone 20, site 20, fotos 30 (proporcional até 10).
   - Atividade recente (15): idade da avaliação mais recente devolvida pela API.
   - Resposta às avaliações (15): % das avaliações lidas com resposta do dono.
   - Instagram (10): posts em 30 dias (8+ = 70, 4–7 = 50, 1–3 = 25) + link na bio (30).
   - Busca por IA (15): em quantas perguntas o restaurante apareceu.

   **Dimensão sem dado fica "não medida" e sai da média**; os pesos das medidas são normalizados e a tela mostra o peso efetivo. Assim, a falta de uma chave não derruba a nota de ninguém.
3. **A IA precisa citar ids em todo item.** `src/lib/validate.ts` recusa item que cita id inexistente ou escreve número ausente das evidências citadas. A análise tem uma nova tentativa; depois, o item é descartado e o relatório avisa. Os textos prontos passam pela mesma checagem (respostas só para as avaliações escolhidas pelo código).
4. **Limites declarados na tela.**

## Fontes extras

### Avaliações completas e respostas do dono: SerpApi

- **Por quê**: é a única opção que devolve, numa chamada simples, as avaliações públicas do Google Maps **com a resposta do dono**, que é o problema real do dono ("40 avaliações sem resposta"). Tem plano gratuito (250 buscas por mês) e aceita o mesmo `place_id` da API oficial.
- **Alternativas**: a API do Google Business Profile é oficial e completa, mas exige que o dono faça login e que o Google aprove o acesso à API (semanas); fica como próximo passo quando houver login de dono. Outscraper é parecido e cobra por avaliação.
- **Custo e limite**: lê as mais recentes primeiro, `SERPAPI_PAGES` páginas por relatório (padrão 3, cerca de 50 avaliações = 3 buscas). Com o cache do dia e o teto diário, cabe no plano gratuito para o uso do case.
- **Risco**: SerpApi lê páginas públicas do Google, o que fica fora dos termos de uso do Google Maps. Para um produto vendido, migrar para o Business Profile.

### Instagram: Apify

- **Por quê**: a API oficial do Instagram só funciona com o dono conectado. O Apify lê o perfil público (bio, link na bio, 12 posts mais recentes com data) por chamada síncrona, com crédito gratuito mensal; custa frações de centavo por perfil.
- **Qual perfil, sem perguntar ao dono**: primeiro o Instagram cadastrado como site no Google; depois o primeiro link de Instagram no HTML do site cadastrado (inclui páginas de links como Linktree, quando elas trazem o link no HTML). Só sites públicos são abertos (nada de IP, localhost ou porta), com 5 s de limite.
- **Quando não acha**: a apresentação pede o `@`. O raio-x lê só o Instagram, recalcula a nota e refaz o plano; perfil, avaliações, vizinhos, busca por IA e textos prontos vêm da rodada de hoje (sem gastar de novo). Com Supabase, a rodada do dia é atualizada, sem criar outra linha no histórico.
- Perfil privado não é lido.

### Busca por IA: Claude com pesquisa na web

- O raio-x faz 2 perguntas de cliente ("Pode me indicar uma boa opção de padaria no bairro Consolação, em São Paulo?") a uma IA com pesquisa na web e o **código** confere se o nome aparece na resposta (`mentioned` em `src/lib/metrics.ts`, testado). A tela mostra quem a IA indicou e as fontes que ela consultou. O lugar entra como "no bairro X, em Cidade" (`ondeFica`), porque bairro às vezes pede artigo ("na Consolação") e às vezes não ("em Pinheiros"), e "no bairro X" fica certo para todos.
- É uma amostra, não "o ChatGPT": outras IAs podem responder diferente, e a tela diz isso.

### Vizinhos parecidos: Google Places Nearby Search

- Mesmo tipo principal num raio de 1,5 km, ordenados por popularidade; os 3 primeiros. A comparação usa uma **nota comparável** (reputação, volume e perfil completo, com os mesmos pesos), porque é o que dá para medir igual em todos.

## Histórico

- Tabela `raiox_reports` no Supabase (`supabase/migrations/`): uma linha por rodada, com o relatório completo e um resumo (`Summary`) com as medidas que se comparam de um mês para o outro.
- RLS ligado e **sem políticas**: só a chave `service_role`, usada no servidor, lê e escreve. A chave pública não acessa a tabela.
- O mesmo restaurante no mesmo dia (horário de Brasília) devolve a rodada guardada, sem gastar nenhuma API e sem contar no limite de relatórios. O raio-x fica no cache de execução da Vercel (`@vercel/functions`, compartilhado entre as instâncias, expira à meia-noite) e, com Supabase, também no banco. Antes ficava só na memória de cada instância, que quase nunca era a mesma entre duas visitas. No dia seguinte, uma nova rodada entra no histórico e a tela mostra "O que mudou desde DD/MM" (melhorou ou piorou).
- Sem Supabase configurado, o app funciona igual, com cache em memória e sem histórico.

## Chaves e limite de gasto (teto de US$ 10)

- Chaves só nas variáveis de ambiente da Vercel, sem `NEXT_PUBLIC_`, lidas em arquivos `server-only`. O navegador conversa só com `/api/*`.
- **Proteção em camadas**:
  1. **Cotas diárias no Google Cloud**: *Place Details* em 30/dia e *Autocomplete* em 300/dia (faixa gratuita mensal dividida por 31). Nearby Search também tem 1.000 gratuitos por mês; com o teto de relatórios, fica dentro.
  2. **Chave do Google restrita** à Places API (New).
  3. **Limite de gasto mensal na Anthropic** (Console > Limits).
  4. **Planos gratuitos da SerpApi e do Apify**: ao esgotar, a fonte para e o relatório mostra "não medido"; não há cobrança sem cartão.
  5. **No app**: 5 relatórios por IP por hora, teto diário (`REPORT_DAILY_LIMIT`, padrão 20) e cache do dia por restaurante (abrir de novo não conta no limite).
- *Atalho conhecido*: o limite por IP fica na memória de cada instância. As camadas 1, 3 e 4 garantem o teto.
- **Custo estimado por relatório novo**: Claude (análise, textos prontos e 2 perguntas com até 3 pesquisas cada, US$ 10 por mil pesquisas) fica na casa de US$ 0,30 a 0,50. Google, SerpApi e Apify ficam nos planos gratuitos.

## Interface

### Apresentação, um assunto por tela

Parte do público é mais velha e não quer um painel cheio de números. Por isso o relatório abre como uma apresentação:

- **Uma tela por assunto**: nota, cada uma das 3 ações, o que os clientes falam, respostas às avaliações, respostas prontas, busca por IA, vizinhos, Instagram, bio e post, evolução. Telas sem dado não aparecem.
- **Cards por assunto**: 8 cards em vez de 12. As 3 ações ficam num card só (numeradas, na ordem para fazer); avaliações, taxa de resposta e respostas prontas num card; Instagram, gráfico de posts, bio e post noutro. Cada card com mais de uma parte separa as partes com título e linha.
- **Gráficos do passado**: avaliações recebidas por mês (respondidas e sem resposta) e posts do Instagram por mês, ou por semana quando a amostra cobre menos de 90 dias. Servem para o dono ver as decisões que já tomou, não só as próximas. A contagem é feita em código (`timeline` em `metrics.ts`). O período mais antigo sai do gráfico quando a amostra foi cortada (há mais avaliações no Google do que as lidas, ou a Apify devolveu o máximo de 12 posts), porque nele só uma parte foi lida e a barra mentiria para baixo. Cada gráfico diz a fonte e quantos itens leu. Cores conferidas com o validador da skill `dataviz` (azul `#3359CC` e amarelo `#C9A63A`, separáveis por daltônicos); número visível em cada barra e tabela para leitor de tela.
- **Carrossel em baralho**: os próximos 2 cards aparecem empilhados atrás. Ao avançar, o card da frente desliza para o lado e entra por baixo do monte (vai para o fundo); ao voltar, o do fundo sai de baixo e vem para a frente. Do último card, avançar volta ao primeiro. Cada card mostra todo o conteúdo, sem rolagem interna: a altura acompanha o card da frente. Setas grandes (64 px) ficam presas no meio da tela (sticky) enquanto se lê um card comprido, com o nome do card vizinho embaixo. No celular, as setas ficam presas na base da tela e dá para deslizar com o dedo. Setas do teclado e a lista de assuntos também navegam.
- **Letra maior** (19 a 21 px no texto, números de até 120 px) e botões de 56 px.
- **Linguagem simples**: "Faz muita diferença" e "Rápido de fazer" no lugar de impacto e esforço; "Ponto mais forte" e "O que mais puxa a nota para baixo".
- **Fonte em toda tela**: "De onde vem isso?" abre as evidências em palavras (dado, valor e origem), sem códigos.
- O relatório completo (tudo numa página) foi retirado: a apresentação em cards já reúne tudo, agrupado por assunto, e manter duas vistas dobrava o trabalho a cada mudança.

### Visual

- Identidade visual do site do Remy (tokens de cor, cantos, sombras, faixa azul com granulado, Caveat, sublinhado amarelo à mão por trás da palavra).
- Desenhada primeiro para computador e revisada em 390 px.
- A ordem segue a pergunta do dono: nota e plano (como estou e o que fazer), histórico (melhorei?), coisas prontas (já faço agora), depois o detalhe de cada fonte.
- Cada afirmação mostra chips de fonte que levam à evidência na própria página (abrindo a lista recolhida quando preciso).
