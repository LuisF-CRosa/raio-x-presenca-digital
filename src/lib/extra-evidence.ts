import type { AiSearch, Evidence, FullReviews, Instagram, Neighbors } from "./types";

// Transforma as fontes extras em evidências numeradas, cada uma com a origem.

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const dec = (n?: number) => (n == null ? "sem nota" : n.toFixed(1).replace(".", ","));

export function fullReviewsEvidence(f: FullReviews): Evidence[] {
  if (f.status !== "ok") return [];
  const src = "SerpApi (avaliações públicas do Google Maps), as mais recentes primeiro";
  return [
    {
      id: "T0",
      label: "Avaliações completas lidas",
      value: `${f.read} lidas${f.total ? ` de ${f.total}` : ""}; ${f.answered} com resposta do dono (${pct(f.answered, f.read)}%); ${f.negative} com 3 estrelas ou menos, ${f.negativeUnanswered} delas sem resposta`,
      source: src,
    },
    ...f.items,
  ];
}

export function instagramEvidence(ig: Instagram): Evidence[] {
  if (!ig.handle) return [];
  const src = "Perfil público do Instagram, lido pelo Apify";
  const base: Evidence[] = [{ id: "I1", label: "Perfil do Instagram", value: `@${ig.handle}`, source: ig.status === "ok" ? src : "Site cadastrado no Google ou informado na busca", url: ig.url }];
  if (ig.status !== "ok") return base;
  return [
    ...base,
    { id: "I2", label: "Posts no Instagram nos últimos 30 dias", value: `${ig.posts30d ?? 0} (entre os ${ig.sampled ?? 0} posts mais recentes)`, source: src, url: ig.url },
    { id: "I3", label: "Dias desde o último post", value: ig.lastPostDays == null ? "sem posts" : String(ig.lastPostDays), source: src, url: ig.url },
    { id: "I4", label: "Link na bio do Instagram", value: ig.externalUrl ?? "nenhum", source: src, url: ig.url },
    { id: "I5", label: "Texto da bio do Instagram", value: ig.biography || "vazio", source: src, url: ig.url },
  ];
}

export function aiEvidence(a: AiSearch): Evidence[] {
  if (a.status !== "ok") return [];
  return a.questions.map((q) => ({
    id: q.id,
    label: `Pergunta a uma IA: "${q.question}"`,
    value: `${q.appeared ? "O restaurante apareceu na resposta" : "O restaurante não apareceu na resposta"}. Lugares citados: ${q.places.join("; ") || "nenhum listado"}`,
    source: "Claude com pesquisa na web, perguntado pelo raio-x",
    url: q.sources[0],
  }));
}

export function neighborsEvidence(n: Neighbors): Evidence[] {
  if (n.status !== "ok") return [];
  return [
    { id: "V0", label: "Nota comparável deste restaurante", value: `${n.self} de 100`, source: "Cálculo do raio-x só com reputação, volume e perfil completo" },
    ...n.items.map((v) => ({
      id: v.id,
      label: `Vizinho parecido: ${v.name}`,
      value: `nota no Google ${dec(v.rating)}, ${v.userRatingCount ?? 0} avaliações, ${v.photos >= 10 ? "10 ou mais" : v.photos} fotos, site ${v.hasWebsite ? "sim" : "não"}, horário ${v.hasHours ? "sim" : "não"}; nota comparável ${v.comparable} de 100`,
      source: "Google Places API, busca por lugares do mesmo tipo num raio de 1,5 km",
      url: v.mapsUrl,
    })),
  ];
}
