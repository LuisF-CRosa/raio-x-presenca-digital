import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Analysis, Evidence, Kit, Review, Usage } from "./types";
import { addUsage } from "./usage";
import { checkItem } from "./validate";

// Coisas prontas para o dono copiar: respostas às piores avaliações, uma bio e um post.

const Schema = z.object({
  respostas: z.array(z.object({ avaliacao: z.string().describe("id da avaliação respondida"), texto: z.string() })),
  bio: z.object({ texto: z.string(), evidencias: z.array(z.string()) }),
  post: z.object({ legenda: z.string(), foto: z.string().describe("o que fotografar"), evidencias: z.array(z.string()) }),
});

const SYSTEM = `Você escreve textos prontos para o dono de um restaurante de bairro copiar e usar.
Recebe evidências numeradas, os temas de reclamação dos clientes e uma lista de avaliações ruins para responder.

Regras:
- Use só o que está nas evidências. Não invente pratos, preços, promoções, horários ou fatos.
- Não escreva nenhum número que não apareça, igual, nas evidências citadas naquele item.
- Respostas às avaliações: uma para cada avaliação da lista, com o id dela. Escritas pelo restaurante ("nós"), educadas e curtas (até 4 frases): agradeça, reconheça o problema que o cliente contou sem discutir, diga que vão olhar isso e convide a voltar ou a falar com a casa. Não prometa reembolso nem brinde.
- Nas respostas, não escreva telefone, endereço, preço nem qualquer número (nem nota, horário, data ou tempo de espera). Para convidar a falar com a casa, diga só "fale com a gente" ou "chame a gente por mensagem", sem contato.
- Bio do Instagram: até 150 caracteres, diz o que é o lugar e onde fica, com o tom dos elogios. Cite as evidências usadas.
- Post: uma legenda curta para o Instagram sobre algo que os clientes elogiam, e o que fotografar. Cite as evidências usadas.
- A bio e o post não podem destacar nenhum item (prato, bebida, serviço) que aparece nos temas de reclamação, mesmo que outros clientes o elogiem.
- Português do Brasil, sem emoji, sem hashtags em excesso (no máximo 3).`;

/** `complaints` são os temas de reclamação da análise: a bio e o post não podem destacar o que os clientes reclamam. */
export async function buildKit(name: string, evidence: Evidence[], worst: Review[], complaints: Analysis["reclamacoes"], usage: Usage): Promise<Kit> {
  const client = new Anthropic();
  const byId = new Map(evidence.map((e) => [e.id, e]));
  const list = worst.length ? worst.map((r) => `[${r.id}] ${r.rating} estrelas: ${r.text}`).join("\n") : "(nenhuma avaliação ruim para responder)";
  const themes = complaints.length ? complaints.map((t) => `- ${t.tema}: ${t.resumo}`).join("\n") : "(nenhuma reclamação nas avaliações lidas)";

  const res = await client.beta.messages.parse({
    model: process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
    max_tokens: 16000,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Restaurante: ${name}\n\nEvidências:\n${evidence.map((e) => `[${e.id}] ${e.label}: ${e.value}`).join("\n")}\n\nTemas de reclamação (não destacar na bio nem no post):\n${themes}\n\nAvaliações para responder:\n${list}`,
      },
    ],
    output_config: { effort: "low", format: betaZodOutputFormat(Schema) },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  addUsage(usage, res.model, res.usage);
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("Os textos prontos não foram gerados");
  const out = res.parsed_output;
  const avisos: string[] = [];
  const allowed = new Set(worst.map((r) => r.id));

  const respostas = out.respostas.filter((r) => {
    const err = allowed.has(r.avaliacao) ? checkItem([r.texto], [r.avaliacao], byId) : "avaliação fora da lista";
    if (err) avisos.push(`Resposta a ${r.avaliacao} removida: ${err}.`);
    return !err;
  });
  const bioErr = checkItem([out.bio.texto], out.bio.evidencias, byId);
  if (bioErr) avisos.push(`Bio removida: ${bioErr}.`);
  const postErr = checkItem([out.post.legenda, out.post.foto], out.post.evidencias, byId);
  if (postErr) avisos.push(`Post removido: ${postErr}.`);

  return {
    respostas,
    bio: bioErr ? undefined : { texto: out.bio.texto.slice(0, 150), evidencias: out.bio.evidencias.filter((id) => byId.has(id)) },
    post: postErr ? undefined : { ...out.post, evidencias: out.post.evidencias.filter((id) => byId.has(id)) },
    avisos,
  };
}
