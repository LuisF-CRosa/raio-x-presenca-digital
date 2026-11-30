# Documento de decisões

Site: https://raio-x-de-presenca-digital-de-resta.vercel.app · Vídeo de demonstração: https://youtu.be/EvHEdkNp2OM

Versão curta. O detalhe de cada ponto (fórmula da nota, fontes, interface, histórico) está em [docs/decisoes-detalhe.md](docs/decisoes-detalhe.md).

## O que fiz

- **O mínimo do case e os 7 bônus**, em Next.js 16 com TypeScript, publicado na Vercel.
- **IA:** Claude pelo SDK oficial da Anthropic, e não pelo Mastra ou pelo Vercel AI SDK. O fluxo tem etapas fixas: o código decide a ordem e calcula a nota, e a IA cuida da linguagem e da pesquisa na web. O SDK dá saída estruturada, pesquisa na web do próprio servidor e troca de modelo em caso de recusa, com menos dependências ([detalhe](docs/decisoes-detalhe.md#por-que-o-sdk-da-anthropic-e-não-mastra-ou-vercel-ai-sdk)).
- **Dados:** Places API oficial (perfil, 5 avaliações e vizinhos), SerpApi (amostra das avaliações mais recentes, com a resposta do dono), Apify (Instagram público), Claude com pesquisa na web (busca por IA) e Supabase (histórico).

## Como garanto "nada de número inventado"

- Tudo vira evidência numerada antes de chegar à IA (`E` perfil, `R` e `T` avaliações, `I` Instagram, `B` busca por IA, `V` vizinhos, `S` notas). A IA precisa citar os ids em cada item.
- O validador (`src/lib/validate.ts`, testado) descarta item que cita id inexistente ou escreve número que não está nas fontes citadas. Ele não confere o sentido da frase (ver limitações).
- A nota é calculada em código (`src/lib/score.ts`), em 7 dimensões com fórmula à vista. Dimensão sem dado sai da média.

## Testes

Os 5 restaurantes do case, rodados no site publicado em 29/11/2026 (as 50 avaliações são a amostra mais recente da SerpApi):

| Restaurante | Nota | Google | Respondidas | Instagram (posts em 30 dias) | Busca por IA | Tempo |
| --- | --- | --- | --- | --- | --- | --- |
| Fabrique Pão e Café | 71 | 4,5 · 4.822 avaliações | 2 de 50 | @fabriquepaes · 4 | 0 de 2 | cache do dia |
| Tantin Bar | 76 | 4,8 · 4.847 avaliações | 1 de 50 | @tantinbar · 12 | 0 de 2 | cache do dia |
| Pinguina Sorveteria | 80 | 4,7 · 454 avaliações | 1 de 50 | não achado | 2 de 2 | 36,8 s |
| Flakes | 74 | 4,6 · 3.969 avaliações | 0 de 50 | @flakesbrazil · 12 | 0 de 2 | 43,8 s |
| Padaria União | 86 | 4,7 · 1.336 avaliações | 16 de 50 | @padariauniaoaju · 12 | 2 de 2 | 29,9 s |

Todos saíram com nota, temas de elogio e de reclamação, 3 ações e 3 vizinhos. Os testes, e outros 4 restaurantes rodados para conferir as correções, acharam 4 problemas, todos corrigidos: o histórico não salvava (projeto do Supabase pausado), respostas prontas eram cortadas por número sem fonte, o plano e o post se contradiziam e um Instagram lento quase derrubou o relatório ([detalhe](docs/decisoes-detalhe.md#testes-nos-5-restaurantes-do-case)).

## Tempo e custo

- **Relatório novo:** 57 s medido depois das correções (Padaria Santa Tereza); de 45 a 75 s esperados, e uns 20 s a mais quando a análise precisa de nova tentativa. O Instagram agora espera no máximo 40 s, para não estourar o limite de 120 s.
- **Mesmo restaurante no mesmo dia:** menos de 1 s, sem gastar nada.
- **Custo:** US$ 0,35 e US$ 0,36 nos 2 relatórios medidos, pelo consumo que a própria API devolve em cada chamada (`src/lib/usage.ts`). É quase todo da Claude; Google, SerpApi e Apify ficam nos planos gratuitos. Com US$ 10, dá uns 28 relatórios novos.

## O que cortei e por quê

- **API do Google Business Profile:** traz todas as avaliações e as respostas, mas exige login do dono e aprovação do Google. No lugar, a SerpApi.
- **API oficial do Instagram:** exige que o dono conecte a conta. No lugar, o Apify.
- **Conferir se o horário está certo:** a API só diz se o horário existe. O relatório declara isso.
- **Várias IAs na busca por IA:** são 2 perguntas a uma IA, para caber no orçamento. A tela diz que é uma amostra.
- **Limite de uso global:** o limite por IP fica em cada instância da Vercel. O teto de gasto vem do crédito limitado da chave e das cotas do Google.
- **Login do dono e relatório numa página só:** não eram necessários para o case.

## Limitações que assumo

- O validador confere números e fontes, não o sentido. A regra contra divulgar item reclamado está no prompt, não no código.
- A busca por IA faz a nota variar uns 10 pontos entre rodadas: são só 2 perguntas, e a IA responde diferente a cada vez.
- "Avaliações" é uma amostra de cerca de 50 das mais recentes, não todas.
- Se a análise da Claude falhar, o relatório não sai, mesmo com os dados do Google prontos.
- O limite de uso não é global: alguém insistente pode esgotar o crédito.
- Para restaurantes conhecidos, volume, perfil completo e atividade ficam perto de 100; quem diferencia são as respostas, a busca por IA e o Instagram.

## Próximas duas semanas

**Semana 1: deixar confiável**
- Entregar os dados e a nota quando a análise falhar, com o plano marcado como indisponível.
- Contador de uso compartilhado (Upstash ou Vercel KV) e repassar o token de sessão do Google até a consulta de detalhes.
- Medir custo e tempo em mais restaurantes e testar o Sonnet 5.5 nos textos prontos e na busca por IA, pela metade do preço.
- Rodar com 20 a 30 restaurantes de clientes do Remy e conferir com os donos se as 3 ações fazem sentido.

**Semana 2: ligar ao que o Remy já faz**
- Login do dono pelo Google Business Profile, para responder às avaliações e corrigir o horário de dentro do relatório.
- Rodada automática todo mês, com aviso no WhatsApp do que melhorou ou piorou.
- Busca por IA com mais perguntas e mais de uma IA.
