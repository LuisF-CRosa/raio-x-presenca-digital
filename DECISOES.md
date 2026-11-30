# Documento de decisões

## Resumo

- **O que fiz:** o mínimo do case e os 7 bônus, em Next.js 16 com TypeScript na Vercel. A IA é a Claude pelo SDK oficial da Anthropic, e não pelo Mastra ou pelo Vercel AI SDK, porque o fluxo tem etapas fixas e o código decide a ordem ([por quê](#por-que-o-sdk-da-anthropic-e-não-mastra-ou-vercel-ai-sdk)). Os dados vêm da Places API oficial, mais SerpApi (avaliações e respostas do dono), Apify (Instagram) e Supabase (histórico).
- **Nada inventado:** tudo vira evidência numerada, a IA cita os ids em cada item, e um validador descarta o que cita fonte inexistente ou escreve número que não está nela. A nota é calculada em código, não pela IA ([como](#nada-de-número-inventado-como-é-garantido)).
- **Testes:** os 5 restaurantes do case e outros 4 para conferir as correções. Os testes acharam 4 problemas, todos corrigidos: histórico que não salvava (Supabase pausado), respostas prontas cortadas por número sem fonte, plano e post que se contradiziam e um Instagram lento que quase derrubou o relatório ([resultados](#testes-nos-5-restaurantes-do-case)).
- **Custo:** cerca de US$ 0,35 por relatório novo, medido pelo consumo que a própria API devolve. É quase todo da Claude; Google, SerpApi e Apify ficam nos planos gratuitos. Abrir de novo no mesmo dia não gasta nada.
- **Tempo:** 57 s no relatório novo medido sem atraso do Instagram; de 45 a 75 s esperados, e uns 20 s a mais quando a análise precisa de nova tentativa. No mesmo dia, menos de 1 s ([detalhe](#tempo-e-custo-de-um-relatório)).
- **O que cortei:** a API do Business Profile e a do Instagram oficial (exigem login do dono), a checagem de horário certo, várias IAs na busca por IA, o limite de uso global e o relatório numa página só ([por quê](#o-que-ficou-de-fora-e-por-quê)).
- **Limites que assumo:** o validador confere números e fontes, não o sentido; a busca por IA faz a nota variar uns 10 pontos entre rodadas; a atividade recente usa as 5 avaliações que o Google escolhe ([detalhe](#limitações-conhecidas)).
- **Próximas duas semanas:** primeiro deixar confiável (mais medições, limite global, teste com clientes do Remy); depois ligar ao que o Remy faz (login do dono para responder avaliações e corrigir o horário de dentro do relatório, e uma rodada mensal com aviso no WhatsApp) ([plano](#próximas-duas-semanas)).

O resto do documento detalha cada ponto.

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

- **O código controla o fluxo e a nota.** A fórmula da nota é fixa e fica à vista; a IA não dá nota. A IA agrupa temas, prioriza ações, escreve textos e responde às perguntas da busca por IA. A nota ainda pode mudar entre duas rodadas do mesmo restaurante, porque duas entradas da fórmula mudam (ver "Por que a nota muda entre rodadas").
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
3. **A IA precisa citar ids em todo item.** `src/lib/validate.ts` recusa item que cita id inexistente ou escreve número ausente das evidências citadas. Se a checagem reprovar algum item, a análise ganha uma nova tentativa; se sobrarem menos de 3 ações, ganha mais uma, até 3 tentativas no total (`retryFeedback`, testada). Fica a tentativa com mais ações válidas, o item reprovado é descartado e o card do plano avisa quantos itens saíram e quando há menos de 3 ações. Os textos prontos passam pela mesma checagem (respostas só para as avaliações escolhidas pelo código).

### Por que a nota muda entre rodadas

A fórmula é a mesma em toda rodada, mas duas entradas mudam:

- **Busca por IA.** São 2 perguntas, então a dimensão só vale 0, 50 ou 100, e a resposta da IA varia de uma rodada para outra. Com as 7 dimensões medidas, o peso efetivo dela é 15 / 140, cerca de 11%. Uma pergunta que muda de resultado move a nota geral em cerca de 5 pontos; ir de 0 para 2 move cerca de 11 (12 quando o Instagram não foi medido). É a maior fonte de variação.
- **Avaliações lidas.** A resposta às avaliações conta as mais recentes lidas pela SerpApi, e a atividade recente usa as 5 que a API oficial devolve. As duas listas mudam conforme chegam avaliações novas, e a das 5 também muda quando o Google troca a escolha.

O cache do dia mostra a mesma rodada para o mesmo restaurante no mesmo dia, então a variação aparece de um dia para o outro.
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
- **Custo por relatório novo**: quase todo da Claude (análise, textos prontos e 2 perguntas com até 3 pesquisas cada, US$ 10 por mil pesquisas). A média medida em 29/11 está em "Tempo e custo de um relatório". Google, SerpApi e Apify ficam nos planos gratuitos.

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

## Testes nos 5 restaurantes do case

Rodados no site publicado em 29/11/2026, com todas as fontes ligadas. "Respondidas" conta as 50 avaliações mais recentes lidas pela SerpApi. Instagram com 12 posts quer dizer "12 ou mais": a Apify devolve no máximo 12.

| Restaurante | Nota | Google | Respondidas | Instagram (posts em 30 dias) | Busca por IA | Tempo |
| --- | --- | --- | --- | --- | --- | --- |
| Fabrique Pão e Café | 71 | 4,5 · 4.822 avaliações | 2 de 50 | @fabriquepaes · 4 | 0 de 2 | cache do dia (1) |
| Tantin Bar | 76 | 4,8 · 4.847 avaliações | 1 de 50 | @tantinbar · 12 | 0 de 2 | cache do dia (1) |
| Pinguina Sorveteria | 80 | 4,7 · 454 avaliações | 1 de 50 | não achado (2) | 2 de 2 | 36,8 s |
| Flakes | 74 | 4,6 · 3.969 avaliações | 0 de 50 | @flakesbrazil · 12 | 0 de 2 | 43,8 s |
| Padaria União | 86 | 4,7 · 1.336 avaliações | 16 de 50 | @padariauniaoaju · 12 | 2 de 2 | 29,9 s |

(1) Já tinham sido rodados no mesmo dia, então voltaram do cache em menos de 1 s.
(2) Não há Instagram no perfil do Google nem no site. A dimensão sai da média e a apresentação pede o @.

Os 5 saíram com as 7 dimensões (6 na Pinguina), temas de elogio e de reclamação, 3 ações e 3 vizinhos. Os 5 têm a mesma primeira ação: responder às avaliações, começando pelas negativas. Faz sentido, porque o melhor deles responde 16 de 50.

O que os testes mostraram:

- **Histórico não salvava.** Todas as rodadas terminavam com "0 rodadas no histórico". O log da Vercel mostrou `ENOTFOUND` no endereço do Supabase: o projeto gratuito tinha sido pausado por falta de uso. Depois de reativado, uma rodada nova salvou ("1 rodada no histórico"). Ficou também mais tolerante o `db.ts`, que aceita o `SUPABASE_URL` com ou sem `/rest/v1` no fim. Para um produto de verdade, o plano pago do Supabase evita a pausa.
- **A barreira contra número inventado cortou respostas prontas.** Em 3 dos 5, uma resposta foi descartada por "número sem fonte". Os números parecem um telefone, que a IA escreveu na resposta sem que ele estivesse entre as fontes daquela avaliação. A barreira funcionou como deveria, mas a avaliação ficou sem resposta pronta. Correção feita depois dos testes: o prompt dos textos prontos proíbe telefone, endereço, preço e qualquer número nas respostas, e elas convidam a falar com a casa sem dar contato. A checagem continua: se a IA escrever um número mesmo assim, a resposta ainda é descartada. Falta uma rodada nova para confirmar que os cortes pararam.

## Tempo e custo de um relatório

- **Antes da revisão final: 30 a 44 s** nos 3 relatórios novos da tabela acima. Perfil e vizinhos levam menos de 1 s e as avaliações completas cerca de 3 s. Instagram (Apify) e busca por IA correm em paralelo e terminam entre 13 e 25 s; o Instagram é o que mais varia (7 s na Padaria União, 24 s no Flakes). Depois, a análise e os textos prontos (Claude) rodavam em paralelo e levavam de 17 a 19 s.
- **Depois da revisão final** (medido em 2 restaurantes novos, 29/11), os textos prontos esperam a análise, para receber os temas de reclamação. Padaria Santa Tereza: **57 s** (Instagram em 30 s, análise em 20 s, textos prontos em 7 s). Bar da Dona Onça: **92 s**, porque o Apify ficou 63 s sem responder e falhou. Para um Instagram lento não derrubar o relatório (limite de 120 s), a leitura agora espera no máximo 35 s no Apify e 40 s do nosso lado; passou disso, a seção sai como "não medido". Com isso, o relatório novo deve ficar entre 45 e 75 s, e mais uns 20 s quando a análise precisa de nova tentativa.
- **Mesmo restaurante no mesmo dia: menos de 1 s**, sem gastar API.
- **Custo medido**: desde a revisão final, cada relatório guarda o consumo de cada chamada à Claude (`usage`, em `src/lib/usage.ts`) e calcula o custo pela tabela oficial de preços (Opus 5.5: US$ 4 por milhão de tokens de entrada e US$ 20 por milhão de saída; pesquisa na web: US$ 10 por mil). Nos 2 relatórios medidos: **US$ 0,36** (Bar da Dona Onça: 59 mil tokens de entrada, 4,8 mil de saída, 3 pesquisas) e **US$ 0,35** (Padaria Santa Tereza: 60 mil de entrada, 4,3 mil de saída, 2 pesquisas). Cerca de dois terços é a entrada (as evidências vão para a análise e para os textos prontos). Com os US$ 10 de crédito, dá uns 28 relatórios novos; abrir de novo no mesmo dia não gasta nada. Google, SerpApi e Apify ficam nos planos gratuitos. Para baixar o custo, os textos prontos e a busca por IA poderiam rodar no Sonnet 5.5, pela metade do preço. A sessão de 20/11 ([docs/sessoes](docs/sessoes/2026-11-20.md)) falava em US$ 0,10 porque foi antes dos bônus: a primeira versão fazia só a análise, sem a busca por IA (2 perguntas com pesquisa na web, cobrada por pesquisa), sem os textos prontos e com menos evidências na entrada.

## Limitações conhecidas

- **O validador confere números e ids de fonte, não o sentido.** No Tantin Bar, a ação 2 e o post sugeriam divulgar o pastel de carne seca, enquanto a ação 3 dizia que os pastéis eram a reclamação que mais se repete. Cada item tinha fonte e números certos, e por isso passou. Para reduzir isso, o prompt da análise proíbe ação que divulgue um item presente nas reclamações, e os textos prontos agora esperam a análise e recebem os temas de reclamação, com a regra de que a bio e o post não destacam item reclamado. É uma regra no prompt, não uma checagem no código: a IA pode errar de novo, e conferir o sentido continua fora do validador.
- **"Atividade recente" usa as 5 avaliações mais relevantes da API oficial, não as mais novas.** O Google escolhe essas 5, então a avaliação mais recente do lugar pode ficar de fora e a atividade parecer mais baixa do que é. Próximo passo: usar a data das avaliações da SerpApi, que vêm das mais recentes. Não foi feito agora para não mudar as notas da tabela de testes.
- **Para restaurantes conhecidos, três dimensões ficam no teto.** Volume, perfil completo e atividade chegam a 100 em quase todos os 5 testados (todos têm mais de 450 avaliações e perfil cheio). Quem diferencia são as respostas, a busca por IA e o Instagram. Para o dono de bairro, com menos avaliações, volume e perfil ainda separam um lugar do outro, e essas três dimensões pesam mais na conversa com ele.

## O que ficou de fora e por quê

- **API do Google Business Profile.** É oficial e traz todas as avaliações e as respostas, mas exige login do dono e aprovação do Google. No lugar, a SerpApi.
- **API oficial do Instagram.** Exige que o dono conecte a conta. No lugar, o Apify lendo o perfil público.
- **Conferir se o horário está certo.** A API só diz se o horário existe, não se está correto. O relatório declara esse limite.
- **Várias IAs na busca por IA.** São 2 perguntas a uma IA (Claude com pesquisa na web), para caber no orçamento. A tela diz que é uma amostra.
- **Limite de uso global.** O limite por IP fica na memória de cada instância. O teto de gasto é garantido pelas cotas do Google, pelo limite da Anthropic e pelos planos gratuitos.
- **Login de dono e conta.** Não era preciso para o case.
- **Relatório completo numa página só.** Ficou só a apresentação em cards, para não manter duas vistas.

## Próximas duas semanas

**Semana 1: deixar o que existe confiável**
- Confirmar em mais restaurantes que as respostas prontas não são mais cortadas e que o plano e o post não destacam item reclamado (nos 2 medidos depois da revisão, não houve corte nem contradição). Confirmar o histórico com uma rodada mensal de verdade.
- Medir custo e tempo em mais restaurantes, agora que cada relatório guarda o próprio consumo, e testar o Sonnet 5.5 nos textos prontos e na busca por IA.
- Trocar o limite por IP em memória por um contador compartilhado (Upstash ou Vercel KV).
- Rodar com 20 a 30 restaurantes de clientes do Remy e conferir com os donos se as 3 ações fazem sentido.

**Semana 2: ligar ao que o Remy já faz**
- Login do dono pelo Google Business Profile: responder às avaliações e corrigir o horário de dentro do relatório, sem copiar e colar.
- Rodada automática todo mês, com aviso no WhatsApp do que melhorou ou piorou.
- Busca por IA com mais perguntas e mais de uma IA.
