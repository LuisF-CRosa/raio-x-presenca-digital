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
