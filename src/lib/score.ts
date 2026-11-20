import type { Dimension, Evidence, Review, ScoreResult } from "./types";

// Nota calculada em código, não pela IA: a mesma entrada sempre dá a mesma nota,
// e cada dimensão diz a fórmula e os dados que usou.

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
  now?: number;
};

export function computeScore(input: ScoreInput): ScoreResult {
  const now = input.now ?? Date.now();

  // 1. Reputação: 3,0 estrelas ou menos = 0; 5,0 = 100.
  const reputation = input.rating == null ? 0 : clamp(((input.rating - 3) / 2) * 100);

  // 2. Volume: escala logarítmica, 500 avaliações ou mais = 100.
  const count = input.userRatingCount ?? 0;
  const volume = clamp((Math.log10(count + 1) / Math.log10(501)) * 100);

  // 3. Perfil completo: horário 30, telefone 20, site 20, fotos 30 (proporcional até 10).
  const completeness = clamp(
    (input.hasHours ? 30 : 0) + (input.hasPhone ? 20 : 0) + (input.hasWebsite ? 20 : 0) + (Math.min(input.photos, 10) / 10) * 30,
  );
  const missing = [
    !input.hasHours && "horário",
    !input.hasPhone && "telefone",
    !input.hasWebsite && "site",
    input.photos < 10 && "fotos (menos de 10)",
  ].filter(Boolean);

  // 4. Atividade: idade da avaliação mais recente entre as que a API devolve.
  const times = input.reviews.map((r) => (r.publishTime ? Date.parse(r.publishTime) : NaN)).filter((t) => !Number.isNaN(t));
  const days = times.length ? Math.floor((now - Math.max(...times)) / DAY) : null;
  const activity = days == null ? 0 : days <= 30 ? 100 : days <= 90 ? 70 : days <= 180 ? 40 : 10;

  const dimensions: Dimension[] = [
    {
      id: "S1",
      label: "Reputação",
      score: reputation,
      weight: 0.35,
      explanation:
        input.rating == null
          ? "Sem nota no Google, então a reputação fica em 0."
          : "Nota média no Google convertida para 0 a 100: 3,0 estrelas ou menos vale 0, 5,0 vale 100.",
      evidenceIds: ["E1"],
    },
    {
      id: "S2",
      label: "Volume de avaliações",
      score: volume,
      weight: 0.25,
      explanation: "Quantas pessoas já avaliaram, em escala logarítmica: 500 avaliações ou mais vale 100. Mais avaliações dão mais confiança a quem ainda não conhece o lugar.",
      evidenceIds: ["E2"],
    },
    {
      id: "S3",
      label: "Perfil completo",
      score: completeness,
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
          : "Idade da avaliação mais recente entre as que a API devolve: até 30 dias vale 100, até 90 vale 70, até 180 vale 40, mais que isso vale 10.",
      evidenceIds: ["E8"],
    },
  ];

  const overall = clamp(dimensions.reduce((s, d) => s + d.score * d.weight, 0));
  return { overall, dimensions };
}

/** As notas calculadas também viram evidências, para a IA poder citá-las. */
export function scoreEvidence(score: ScoreResult): Evidence[] {
  return [
    { id: "S0", label: "Nota geral do raio-x", value: `${score.overall} de 100`, source: "Cálculo do raio-x (média ponderada das dimensões)" },
    ...score.dimensions.map((d) => ({
      id: d.id,
      label: `Nota de ${d.label.toLowerCase()}`,
      value: `${d.score} de 100`,
      source: `Cálculo do raio-x: ${d.explanation}`,
    })),
  ];
}
