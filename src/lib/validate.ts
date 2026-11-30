import type { Analysis, Evidence } from "./types";

// Barreira contra número inventado: todo número que a IA escrever precisa aparecer
// nas evidências que ela mesma citou naquele item. Item sem fonte válida é descartado.

const numbers = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));

export function checkItem(texts: string[], cited: string[], byId: Map<string, Evidence>): string | null {
  const valid = cited.filter((id) => byId.has(id));
  if (valid.length === 0) return "sem fonte válida";
  const allowed = new Set(valid.flatMap((id) => numbers(`${byId.get(id)!.value} ${byId.get(id)!.label}`)));
  const bad = texts.flatMap(numbers).filter((n) => !allowed.has(n));
  return bad.length ? `número sem fonte: ${[...new Set(bad)].join(", ")}` : null;
}

export const MAX_ATTEMPTS = 3;

/**
 * Decide se a análise pede mais uma tentativa. Devolve o pedido de correção para a IA, ou null para aceitar.
 * Item reprovado pede uma nova tentativa; faltar ação (menos de 3 depois da validação) pede outra,
 * até `MAX_ATTEMPTS` no total.
 */
export function retryFeedback(attempt: number, problems: string[], actionsLeft: number): string | null {
  if (attempt + 1 >= MAX_ATTEMPTS) return null;
  const short = actionsLeft < 3;
  if (!short && (problems.length === 0 || attempt > 0)) return null;
  const parts: string[] = [];
  if (problems.length) parts.push(`Estes itens não passaram na checagem de fontes:\n- ${problems.join("\n- ")}`);
  if (short) parts.push(`Sobraram ${actionsLeft} de 3 ações com fonte válida. Devolva exatamente 3 ações, cada uma citando os ids que comprovam o que ela diz.`);
  return `${parts.join("\n\n")}\nRefaça a resposta completa corrigindo esses itens.`;
}

/** Devolve a análise só com itens comprovados e a lista do que foi descartado. */
export function validateAnalysis(a: Analysis, evidence: Evidence[]): { analysis: Analysis; problems: string[] } {
  const byId = new Map(evidence.map((e) => [e.id, e]));
  const problems: string[] = [];
  const keepIds = (ids: string[]) => ids.filter((id) => byId.has(id));

  const themes = (list: Analysis["elogios"], kind: string) =>
    list.flatMap((t) => {
      const err = checkItem([t.tema, t.resumo], t.avaliacoes, byId);
      if (err) {
        problems.push(`${kind} "${t.tema}": ${err}`);
        return [];
      }
      return [{ ...t, avaliacoes: keepIds(t.avaliacoes) }];
    });

  const acoes = a.acoes.flatMap((x) => {
    const err = checkItem([x.titulo, x.oQueFazer, x.porQueTop3], x.evidencias, byId);
    if (err) {
      problems.push(`ação "${x.titulo}": ${err}`);
      return [];
    }
    return [{ ...x, evidencias: keepIds(x.evidencias) }];
  });

  return {
    analysis: { ...a, elogios: themes(a.elogios, "elogio"), reclamacoes: themes(a.reclamacoes, "reclamação"), acoes },
    problems,
  };
}
