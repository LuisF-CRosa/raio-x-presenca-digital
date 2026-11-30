import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Analysis, Evidence, Usage } from "./types";
import { addUsage } from "./usage";
import { plural } from "./metrics";
import { retryFeedback, validateAnalysis } from "./validate";

const level = z.enum(["alto", "medio", "baixo"]);
const theme = z.object({
  tema: z.string(),
  resumo: z.string(),
  avaliacoes: z.array(z.string()).describe("ids das avaliações (R1, R2...) que sustentam o tema"),
});
const Schema = z.object({
  elogios: z.array(theme),
  reclamacoes: z.array(theme),
  acoes: z.array(
    z.object({
      titulo: z.string(),
      oQueFazer: z.string(),
      impacto: level,
      esforco: level,
      porQueTop3: z.string(),
      evidencias: z.array(z.string()).describe("ids das evidências (E, R ou S) que justificam a ação"),
    }),
  ),
});

const SYSTEM = `Você analisa a presença digital de um restaurante para o dono, que faz tudo sozinho e tem pouco tempo.
Recebe uma lista de evidências numeradas:
E = dados do perfil no Google; R = as 5 avaliações da API oficial; T = amostra das avaliações mais recentes, com a informação de resposta do dono (T0 é o resumo; conclusões sobre T valem para essa amostra);
I = Instagram; B = perguntas feitas a uma IA sobre o bairro e o tipo de comida; V = vizinhos parecidos (V0 é a nota comparável deste restaurante); S = notas calculadas pelo raio-x.
Algumas letras podem faltar quando a fonte não foi lida.

Regras:
- Use só as evidências. Não suponha nada que não esteja nelas.
- Todo item cita os ids das evidências que o sustentam.
- Não escreva nenhum número que não apareça, igual, nas evidências citadas naquele item. Na dúvida, escreva sem número.
- Temas de elogio e de reclamação vêm só das avaliações (R e T). Se não houver reclamação nas avaliações, devolva a lista vazia. Um tema por assunto (atendimento, comida, preço, ambiente, espera...).
- Coerência: nenhuma ação pode recomendar divulgar, destacar ou promover um item (prato, bebida, serviço) que aparece nos temas de reclamação. Se um item é elogiado por uns e reclamado por outros, a ação trata da reclamação, não da divulgação.
- Devolva exatamente 3 ações, da mais importante para a menos importante. Priorize o que traz cliente novo: perfil incompleto, nota, volume de avaliações, avaliações ruins sem resposta, reclamações que se repetem, não aparecer quando perguntam a uma IA, Instagram parado ou sem link, desvantagem frente aos vizinhos.
- Impacto e esforço: "alto", "medio" ou "baixo". Esforço baixo = o dono resolve sozinho em menos de uma hora.
- "porQueTop3" diz por que esta ação vem antes das outras possíveis.
- Português do Brasil, frases curtas, tom objetivo: o que aconteceu, por quê, o que fazer. Sem emoji, sem exagero, sem se apresentar.
- Só afirme algo sobre respostas do dono com base nas evidências T. Sem evidências T, não afirme nada sobre respostas.`;

function render(evidence: Evidence[]) {
  return evidence.map((e) => `[${e.id}] ${e.label}: ${e.value}`).join("\n");
}

export async function analyze(name: string, evidence: Evidence[], usage: Usage): Promise<Analysis> {
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: `Restaurante: ${name}\n\nEvidências:\n${render(evidence)}` },
  ];

  // Nova tentativa se a validação reprovar algo ou se sobrarem menos de 3 ações (no máximo 3 tentativas).
  // Fica a tentativa com mais ações válidas; item reprovado é descartado e o relatório avisa.
  let best: ReturnType<typeof validateAnalysis> | null = null;
  for (let attempt = 0; ; attempt++) {
    const res = await client.beta.messages.parse({
      model: process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
      max_tokens: 16000,
      system: SYSTEM,
      messages,
      output_config: { effort: "medium", format: betaZodOutputFormat(Schema) },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    addUsage(usage, res.model, res.usage);
    if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("A análise das avaliações não foi concluída");

    const result = validateAnalysis({ ...res.parsed_output, avisos: [] }, evidence);
    if (!best || result.analysis.acoes.length >= best.analysis.acoes.length) best = result;
    const feedback = retryFeedback(attempt, result.problems, result.analysis.acoes.length);
    if (!feedback) break;
    messages.push(
      { role: "assistant", content: res.content }, // devolve os blocos como vieram (inclui os de raciocínio)
      { role: "user", content: feedback },
    );
  }

  const { analysis, problems } = best;
  if (problems.length) analysis.avisos.push(`${problems.length === 1 ? "1 item foi removido por não ter" : `${problems.length} itens foram removidos por não terem`} fonte que comprove.`);
  if (analysis.acoes.length < 3) analysis.avisos.push(`Só ${plural(analysis.acoes.length, "ação tinha", "ações tinham")} fonte que comprove, então o plano mostra menos de 3.`);
  return { ...analysis, acoes: analysis.acoes.slice(0, 3) }; // o esquema não fixa o tamanho da lista
}
