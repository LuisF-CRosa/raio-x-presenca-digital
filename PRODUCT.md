# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Dono de restaurante, café ou bar de bairro que faz tudo sozinho. Tem pouco tempo e nenhuma paciência para jargão. Não sabe que tem avaliações sem resposta, que o horário no Maps pode estar errado ou que o concorrente aparece quando alguém pede indicação a uma IA. Lê o relatório principalmente no computador, com calma (decisão de 2026-11-20); o celular precisa funcionar bem (revisado a partir do iPhone SE em 2026-11-21), mas não é o desenho principal. Parte do público é mais velha, por isso o relatório é uma apresentação com um assunto por card.

## Product Purpose

O dono digita o nome do restaurante, escolhe na lista do Google e recebe um relatório: como o restaurante aparece para quem ainda não o conhece e as 3 ações que mais trazem cliente novo. Sucesso é o dono saber, em poucos minutos, o que fazer primeiro e por quê.

## Positioning

- **Prova em toda afirmação.** Cada frase cita a fonte (campo da API do Google, avaliação ou cálculo do raio-x); número da IA sem fonte é descartado antes de chegar ao dono.
- **Ligado ao que o Remy já faz.** O Remy é o sócio de crescimento do dono: hoje faz o cliente voltar (cartão fidelidade na carteira do celular, mensagens no WhatsApp). O raio-x é o primeiro passo para trazer o cliente novo, com agentes de IA.
- **Feito para quem faz tudo sozinho.** Só 3 ações, com impacto e esforço declarados, e textos prontos para copiar (respostas às piores avaliações, bio e post), em vez de um painel cheio de métricas.

## Operating Context

Case de estágio para o Remy: protótipo com URL pública, avaliado pelo time do Remy. Donos reais podem testar, mas ainda não é produto vendido. A URL pública exige limite de uso para proteger os créditos (teto de US$ 10).

## Capabilities and Constraints

- Entrada pelo nome com escolha na lista do Google (Places API (New), oficial), para qualquer comércio de comida.
- Dados do perfil: nota, volume de avaliações, fotos, horário e as avaliações que a API devolve.
- Fontes extras (ver `DECISOES.md`): avaliações completas e respostas do dono pela SerpApi, Instagram pelo Apify, busca por IA (Claude com pesquisa na web), 3 vizinhos parecidos e histórico no Supabase.
- Limites que o produto declara e não esconde: a API oficial traz no máximo 5 avaliações, escolhidas pelo Google, e no máximo 10 fotos; a SerpApi lê as cerca de 50 mais recentes; a Apify devolve no máximo 12 posts; a busca por IA é uma amostra de 2 perguntas a uma IA; nada confere se o horário está certo.
- Nota geral explicável em 7 dimensões, calculada em código; dimensão sem dado sai da média. A IA agrupa temas, prioriza as 3 ações, escreve os textos prontos e responde às perguntas da busca por IA, sempre citando a fonte.
- Chaves só em variáveis de ambiente do servidor; nunca no código, no repositório ou no navegador.

## Brand Commitments

- Português, sempre em sentence case ("Ver plano de ação", não "Ver Plano de Ação").
- A IA fala em 3ª pessoa e nunca vira personagem: "Sugestão do Remy", nunca "Oi, eu sou o Remy".
- Tom objetivo com o dono: o que aconteceu, por quê, o que fazer.
- Sem emoji, sem gradiente roxo, sem mascote.
- Paleta e tipografia dadas pelo Remy, fixas: azul royal #1B3EA4 (principal, botões, destaques), tinta #12224F (texto, nunca preto puro), branco papel #FAF9F7 (fundo, com cartões brancos por cima), amarelo fosco #E1C463 (celebração e um destaque por tela, com moderação); Manrope em títulos e texto, IBM Plex Mono em dados e números alinhados; cantos de 12 a 16 px nos cartões.

- Identidade visual igual à do site https://www.remy.app.br (decisão de 2026-11-20): tokens de cor, cantos, sombras e espaçamentos copiados do `:root` do site para `src/app/globals.css`; faixa azul com degradê e granulado (cantos de 24 px), menu branco flutuante, frase em Caveat acima do título e sublinhado amarelo desenhado à mão.

## Evidence on Hand

- **Logo oficial do Remy:** `public/brand/logo-wordmark-blue.png` e `logo-wordmark-white.png`, baixados do site do Remy. Não redesenhar o logo.
- **Restaurantes reais para teste:** os 5 restaurantes do case, com os resultados de 29/11/2026, estão em `DECISOES.md` ("Testes nos 5 restaurantes do case").
- **Não existem:** depoimentos, números de resultado ou casos de clientes. Não inventar nenhum.

## Product Principles

1. Sem fonte, não entra: preferir não afirmar a afirmar sem prova.
2. Dizer o que fazer, não só o que está errado: toda constatação leva a uma ação com esforço declarado.
3. Respeitar o tempo do dono: menos itens, em ordem de importância.
4. Declarar os limites dos dados em vez de escondê-los.
5. Ser o primeiro passo do sócio de crescimento: trazer o cliente novo que o Remy depois faz voltar.
