# Sessões de IA da construção do Raio-x

Esta pasta traz a sessão completa do Claude Code em que o Raio-x de presença digital foi construído, de 20 a 22 de novembro de 2026, junto com os dois subagentes de pesquisa que ela chamou.

## Como ler

- Cada arquivo traz as mensagens do autor como ele as escreveu, inclusive o enunciado do case colado no começo, e as respostas do Claude na íntegra.
- Cada chamada de ferramenta (ler, escrever ou editar um arquivo, rodar um comando) aparece em uma linha, sem o conteúdo dos arquivos nem a saída dos comandos. O código resultante está no próprio repositório.
- O raciocínio interno do modelo não aparece. As imagens anexadas aparecem como _[imagem anexada]_.
- Os horários são de Brasília.
- Às 21:43 do dia 20, o comando `/compact` resumiu o contexto da conversa. Uma nota marca esse ponto, e o resumo gerado pela ferramenta não foi incluído.

## O que foi removido

- Chaves de API e outros segredos, trocados por `REMOVIDO`.
- Caminhos locais do computador do autor, encurtados (por exemplo, `(rascunho)/` e `(memória do Claude Code)/`).
- Links para pull requests viraram texto simples ("PR #4"), sem endereço.

Não houve outros cortes.

## Sessões

| Dia | Assuntos |
|---|---|
| [20/11/2026](2026-11-20.md) | Primeira versão (busca no Google Places, nota por dimensões, temas das avaliações e plano de 3 ações com fonte em cada afirmação), skills do projeto e a `impeccable`, passo a passo do Google Cloud, identidade visual do Remy, fontes extras (avaliações completas pela SerpApi, Instagram pelo Apify, busca por IA, comparação com vizinhos, respostas prontas, tela de espera, histórico no Supabase), apresentação um assunto por tela, carrossel em baralho, cache do mesmo dia, logo que volta ao início, qualquer comércio de comida, cards agrupados com gráficos, link direto para cada avaliação, rodapé |
| [21/11/2026](2026-11-21.md) | Ajustes para celular a partir do iPhone SE, parte de cima sem rolagem interna, recarregar a página sem perder o relatório, revisão gramatical dos textos |
| [22/11/2026](2026-11-22.md) | Polimento visual com o plugin `unslop`, botões de anterior e próxima nas respostas prontas (fluidez, posição, contador e tamanho) |
| [Subagentes](subagentes/) | 2 subagentes de pesquisa de documentação, chamados em 20/11: [cotas e preços da Places API](subagentes/2026-11-20-cotas-places-api.md) e [parâmetros da SerpApi e do Apify](subagentes/2026-11-20-serpapi-apify.md) |

## Depois de 22/11

Em 29/11, a entrega foi revisada com o Claude, no app e no Claude Code. Essas conversas não estão nesta pasta. O que saiu delas está nos commits de 29/11 e no [documento de decisões](../../DECISOES.md): testes nos 5 restaurantes, correção do histórico, 3 ações garantidas, coerência entre o plano e os textos prontos, medição de custo e tempo, limite de tempo para o Instagram e revisão dos documentos.
