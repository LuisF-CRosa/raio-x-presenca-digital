# Documento de decisões

## Stack

| Peça | Escolha | Por quê |
| --- | --- | --- |
| App | Next.js 16 (App Router) + TypeScript | Pedido do case. Rotas de API no mesmo projeto guardam as chaves no servidor. |
| Hospedagem | Vercel | Recomendação do case. Variáveis de ambiente por ambiente e deploy a cada push. |
| IA | Claude (Opus 5.5) pelo **SDK oficial da Anthropic**, fora da recomendação do case (Mastra ou Vercel AI SDK) | Ver abaixo. |
| Dados | Google Places API (New), oficial | Pedido do case. |
| Banco | Nenhum | Não há usuário nem histórico para guardar. O cache de 24 h do Next resolve a repetição. |

### Por que o SDK da Anthropic e não Mastra ou Vercel AI SDK

O "agente" aqui é um fluxo com passos fixos: buscar o perfil, calcular a nota, ler as avaliações e montar o plano. Não existe decisão aberta que justifique um loop de ferramentas. Por isso:

- **O código controla o fluxo, e a IA cuida só da parte de linguagem.** Busca e nota são determinísticas: o mesmo restaurante dá sempre a mesma nota, e a fórmula está à vista. A IA só agrupa temas e prioriza ações.
- **Saída estruturada nativa** (`messages.parse` + Zod): a resposta já chega no formato do relatório, validada.
- **Recursos que as camadas de abstração demoram a expor**: esforço do raciocínio, troca automática de modelo em caso de recusa (`fallbacks`) e devolução dos blocos de raciocínio na nova tentativa.
- **Menos dependências.** Trocar de provedor depois afeta um arquivo só (`src/lib/analyze.ts`).

Se o fluxo virar um agente de verdade (por exemplo, pesquisar concorrentes ou perguntar a outras IAs "onde tomar café em Pinheiros"), a troca vale a pena. O Tool Runner do próprio SDK ou o Vercel AI SDK resolvem isso sem mudar o resto.

## "Nada de número inventado": como é garantido

1. **Tudo vira evidência numerada** antes de chegar na IA: `E1`–`E8` (campos do Google), `R1`–`R5` (avaliações) e `S0`–`S4` (notas calculadas). Cada uma diz o campo de origem.
2. **A nota é calculada em código** (`src/lib/score.ts`), com 4 dimensões, pesos e fórmula escritos no relatório:
   - Reputação (35%): nota média, de 3,0 (0 pontos) a 5,0 (100 pontos).
   - Volume de avaliações (25%): escala logarítmica; 500 avaliações ou mais valem 100.
   - Perfil completo (25%): horário 30, telefone 20, site 20, fotos 30 (proporcional até 10).
   - Atividade recente (15%): idade da avaliação mais recente devolvida pela API.
3. **A IA precisa citar ids em todo item.** `src/lib/validate.ts` confere cada item: se ele cita um id que não existe, ou escreve um número que não aparece nas evidências citadas, o item é recusado. A IA recebe a lista de erros e tem uma chance de refazer. Na segunda falha, o item é descartado e o relatório avisa.
4. **Limites declarados na tela**: no máximo 5 avaliações e 10 fotos pela API, nenhuma informação sobre respostas do dono e nenhuma checagem de que o horário está certo.

## Chaves e limite de gasto (teto de US$ 10)

- As chaves ficam só nas variáveis de ambiente da Vercel, sem prefixo `NEXT_PUBLIC_`, e são lidas apenas em `src/lib/*.ts` marcados com `server-only`. O navegador conversa só com `/api/*`.
- **Proteção em camadas**, da mais forte para a mais fraca:
  1. **Cotas diárias no Google Cloud** (Google Maps Platform > Cotas): *Place Details* em 30 por dia e *Autocomplete* em 300 por dia. É a faixa gratuita mensal dividida por 31: 1.000 detalhes no SKU Enterprise + Atmosphere e 10.000 autocompletes. Com isso, o gasto no Google fica em zero, mesmo se o app for atacado.
  2. **Chave do Google restrita** à Places API (New). Uma chave de servidor não aceita restrição por site, e a Vercel não tem IP fixo; por isso a restrição é por API, o que impede o uso da chave em outros serviços.
  3. **Limite de gasto mensal na Anthropic** (Console > Limits).
  4. **No app**: 5 relatórios por IP por hora, 60 buscas por IP a cada 10 minutos e um teto diário de relatórios (`REPORT_DAILY_LIMIT`, padrão 50). O mesmo restaurante, consultado de novo em 24 h, sai do cache sem gastar nada.
  5. **Autocomplete com `sessionToken`**: as buscas de uma mesma digitação são agrupadas. O relatório guardado em cache chama os detalhes sem o token, então cada autocomplete conta na cota de 10.000 gratuitos por mês. Esse é o motivo da cota diária de 300.
- *Atalho conhecido*: o limite do app fica na memória de cada instância da função na Vercel, então não é global. Com tráfego real, trocar por Upstash Redis (integração da Vercel). As camadas 1 e 3 são as que garantem o teto.
- Custo estimado por relatório novo: 1 chamada de Place Details com avaliações (SKU Place Details Enterprise + Atmosphere: 1.000 gratuitos por mês, depois US$ 25 por mil) e 1 a 2 chamadas da Claude Opus 5.5 (US$ 4 por milhão de tokens de entrada e US$ 20 por milhão de saída), algo na casa de US$ 0,10.

## Bônus de avaliações completas: não feito

A API oficial devolve só 5 avaliações. Para ler todas seria preciso outra fonte (SerpApi, Outscraper ou a API do Perfil da Empresa do Google, que exige o dono logado). Ficou fora desta versão para priorizar a garantia de fonte no mínimo pedido. O melhor próximo passo é a **API do Google Business Profile com login do dono**: é oficial, traz todas as avaliações e, principalmente, **mostra quais estão sem resposta**, que é o problema real do dono ("40 avaliações sem resposta"). Fontes de raspagem são mais rápidas de integrar, mas violam os termos do Google e quebram sem aviso.

## Interface

- Desenhada primeiro para computador (o dono lê o relatório com calma) e revisada em 390 px.
- A ordem segue a pergunta do dono: nota (como estou), plano de ação (o que fazer), depois o que os clientes falam, dados e fontes.
- Cada afirmação mostra chips de fonte (`E2`, `R1`) que levam à evidência na própria página.
- Amarelo só no destaque da ação 1 ("Comece por aqui"), um por tela, como pede a marca.
