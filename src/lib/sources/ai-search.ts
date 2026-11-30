import "server-only";
import { ondeFica } from "../metrics";
import Anthropic from "@anthropic-ai/sdk";
import { mentioned } from "../metrics";
import type { AiQuestion, AiSearch, Usage } from "../types";
import { addUsage } from "../usage";

// Simula o que um cliente novo ouve ao perguntar a uma IA: Claude com pesquisa na web
// responde a perguntas sobre o bairro e o tipo de comida, e o código confere se o restaurante aparece.

const SYSTEM = `Você é um assistente que ajuda pessoas a escolher onde comer.
Pesquise na web e responda à pergunta como responderia a um cliente, recomendando lugares pelo nome.
Termine a resposta com uma última linha exatamente neste formato:
LUGARES: nome 1; nome 2; nome 3
com até 8 lugares que você recomendou, na ordem da resposta.`;

async function ask(client: Anthropic, question: string, usage: Usage): Promise<{ text: string; sources: string[] }> {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: question }];
  for (let i = 0; i < 3; i++) {
    const res = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
      max_tokens: 4000,
      system: SYSTEM,
      messages,
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 3, user_location: { type: "approximate", country: "BR" } }],
      output_config: { effort: "low" },
    });
    addUsage(usage, res.model, res.usage);
    if (res.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: res.content }); // o servidor continua de onde parou
      continue;
    }
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const sources = res.content.flatMap((b) =>
      b.type === "web_search_tool_result" && Array.isArray(b.content) ? b.content.map((r) => r.url) : [],
    );
    return { text, sources: [...new Set(sources)].slice(0, 5) };
  }
  throw new Error("A busca por IA não terminou");
}

export async function aiSearch(name: string, type: string | undefined, bairro: string | undefined, cidade: string | undefined, usage: Usage): Promise<AiSearch> {
  if (!type || !(bairro || cidade)) return { status: "empty", message: "O Google não informa o tipo do lugar ou o bairro, então não deu para montar as perguntas.", questions: [] };
  const onde = ondeFica(bairro, cidade);
  const kind = type.toLowerCase();
  // Perguntas como um cliente faria, em português correto ("no bairro Consolação", não "em Consolação").
  const questions = [`Pode me indicar uma boa opção de ${kind} ${onde}?`, `Quais são as melhores opções de ${kind} ${onde}? Quero conhecer um lugar novo.`];

  const client = new Anthropic();
  const results = await Promise.all(questions.map((q) => ask(client, q, usage)));

  const out: AiQuestion[] = results.map((r, i) => {
    const line = r.text.match(/LUGARES:\s*(.+)\s*$/im)?.[1] ?? "";
    const places = line.split(";").map((s) => s.trim()).filter(Boolean).slice(0, 8);
    return { id: `B${i + 1}`, question: questions[i], appeared: mentioned(name, r.text), places, sources: r.sources };
  });
  return { status: "ok", questions: out };
}
