import type { Dimension, Evidence, Review, ScoreResult } from "./types";

// Nota calculada em código, não pela IA: a mesma entrada sempre dá a mesma nota,
// e cada dimensão diz a fórmula e os dados que usou. Dimensão sem dado fica "não medida"
// e sai da média (os pesos das medidas são normalizados).

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const DAY = 86_400_000;

export type ScoreInput = {
  rating?: number;
  userRatingCount?: number;
  photos: number; // já limitado a 10 pela API
  hasHours: boolean;
  hasPhone: boolean;
  hasWebsite: boolean;
  reviews: Pick<Review, "publishTime">[];
  /** % de avaliações lidas com resposta do dono; null/undefined = não medido. */
  answeredPct?: number | null;
  instagram?: { posts30d: number; hasBioLink: boolean } | null;
  ai?: { hits: number; total: number } | null;
  now?: number;
};

const reputation = (rating?: number) => (rating == null ? 0 : clamp(((rating - 3) / 2) * 100));
const volume = (count = 0) => clamp((Math.log10(count + 1) / Math.log10(501)) * 100);
const completeness = (i: Pick<ScoreInput, "hasHours" | "hasPhone" | "hasWebsite" | "photos">) =>
  clamp((i.hasHours ? 30 : 0) + (i.hasPhone ? 20 : 0) + (i.hasWebsite ? 20 : 0) + (Math.min(i.photos, 10) / 10) * 30);

/** Nota só com o que dá para medir igual em qualquer restaurante (usada na comparação com vizinhos). */
export function comparableScore(i: Pick<ScoreInput, "rating" | "userRatingCount" | "photos" | "hasHours" | "hasPhone" | "hasWebsite">) {
  return clamp((reputation(i.rating) * 0.35 + volume(i.userRatingCount) * 0.25 + completeness(i) * 0.25) / 0.85);
}

export function computeScore(input: ScoreInput): ScoreResult {
  const now = input.now ?? Date.now();

  const missing = [
    !input.hasHours && "horário",
    !input.hasPhone && "telefone",
    !input.hasWebsite && "site",
    input.photos < 10 && "fotos (menos de 10)",
  ].filter(Boolean);

  const times = input.reviews.map((r) => (r.publishTime ? Date.parse(r.publishTime) : NaN)).filter((t) => !Number.isNaN(t));
  const days = times.length ? Math.floor((now - Math.max(...times)) / DAY) : null;
  const activity = days == null ? 0 : days <= 30 ? 100 : days <= 90 ? 70 : days <= 180 ? 40 : 10;

  const ig = input.instagram;
  const igScore = ig ? clamp((ig.posts30d >= 8 ? 70 : ig.posts30d >= 4 ? 50 : ig.posts30d >= 1 ? 25 : 0) + (ig.hasBioLink ? 30 : 0)) : null;

  const dimensions: Dimension[] = [
    {
      id: "S1",
      label: "Reputação",
      score: reputation(input.rating),
      weight: 0.35,
      explanation:
        input.rating == null
          ? "Sem nota no Google, então a reputação fica em 0."
          : "Nota média no Google convertida para 0 a 100: nota 3,0 ou menor dá 0, e nota 5,0 dá 100.",
      evidenceIds: ["E1"],
    },
    {
      id: "S2",
      label: "Volume de avaliações",
      score: volume(input.userRatingCount),
      weight: 0.25,
      explanation: "Quantas pessoas já avaliaram, em escala logarítmica: com 500 avaliações ou mais, a nota é 100. Mais avaliações dão mais confiança a quem ainda não conhece o lugar.",
      evidenceIds: ["E2"],
    },
    {
      id: "S3",
      label: "Perfil completo",
      score: completeness(input),
      weight: 0.25,
      explanation:
        "Horário vale 30, telefone 20, site 20 e fotos 30 (proporcional, até 10 fotos)." +
        (missing.length ? ` Falta: ${missing.join(", ")}.` : " Nada faltando."),
      evidenceIds: ["E3", "E4", "E5", "E6"],
    },
    {
      id: "S4",
      label: "Atividade recente",
      score: activity,
      weight: 0.15,
      explanation:
        days == null
          ? "A API não devolveu avaliações com data, então a atividade fica em 0."
          : "Idade da avaliação mais recente entre as que a API devolve: até 30 dias dá 100, até 90 dias dá 70, até 180 dias dá 40 e mais do que isso dá 10.",
      evidenceIds: ["E8"],
    },
    {
      id: "S5",
      label: "Resposta às avaliações",
      score: input.answeredPct == null ? null : clamp(input.answeredPct),
      weight: 0.15,
      explanation:
        input.answeredPct == null
          ? "Não medido: a amostra das avaliações mais recentes não foi lida."
          : "Porcentagem das avaliações lidas que têm resposta do dono. Responder mostra a quem chega que há alguém cuidando do lugar.",
      evidenceIds: ["T0"],
    },
    {
      id: "S6",
      label: "Instagram",
      score: igScore,
      weight: 0.1,
      explanation: ig
        ? "Posts nos últimos 30 dias: 8 ou mais dão 70, de 4 a 7 dão 50, de 1 a 3 dão 25 e nenhum dá 0. Ter link na bio soma 30."
        : "Não medido: perfil do Instagram não encontrado ou não lido.",
      evidenceIds: ["I2", "I4"],
    },
    {
      id: "S7",
      label: "Busca por IA",
      score: input.ai && input.ai.total > 0 ? clamp((input.ai.hits / input.ai.total) * 100) : null,
      weight: 0.15,
      explanation:
        input.ai && input.ai.total > 0
          ? "Em quantas das perguntas feitas a uma IA sobre o bairro e o tipo de comida o lugar apareceu."
          : "Não medido: a busca por IA não rodou.",
      evidenceIds: ["B1", "B2"],
    },
  ];

  const measured = dimensions.filter((d) => d.score != null);
  const total = measured.reduce((s, d) => s + d.weight, 0);
  const overall = clamp(measured.reduce((s, d) => s + d.score! * d.weight, 0) / total);
  return { overall, dimensions };
}

/** Peso efetivo de uma dimensão, em %, depois de tirar as não medidas. */
export function effectiveWeight(score: ScoreResult, d: Dimension) {
  if (d.score == null) return 0;
  const total = score.dimensions.filter((x) => x.score != null).reduce((s, x) => s + x.weight, 0);
  return Math.round((d.weight / total) * 100);
}

/** As notas calculadas também viram evidências, para a IA poder citá-las. */
export function scoreEvidence(score: ScoreResult): Evidence[] {
  return [
    { id: "S0", label: "Nota geral do raio-x", value: `${score.overall} de 100`, source: "Cálculo do raio-x (média ponderada das dimensões medidas)" },
    ...score.dimensions
      .filter((d) => d.score != null)
      .map((d) => ({
        id: d.id,
        label: `Nota de ${d.label.toLowerCase()}`,
        value: `${d.score} de 100`,
        source: `Cálculo do raio-x: ${d.explanation}`,
      })),
  ];
}
