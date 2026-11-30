// Tipos compartilhados entre servidor e navegador. Sem dependências, para rodar no teste com node --test.

/** Um fato com fonte. Toda afirmação do relatório aponta para um ou mais destes ids. */
export type Evidence = {
  id: string; // E = perfil no Google, R = avaliações da API oficial, T = amostra das avaliações mais recentes,
  // I = Instagram, B = busca por IA, V = vizinhos, S = notas calculadas
  label: string;
  value: string;
  source: string;
  url?: string;
};

export type Review = Evidence & {
  author: string;
  rating: number;
  publishTime?: string;
  relativeTime?: string;
  text: string;
  /** Resposta do dono, quando a fonte informa (só na amostra lida pela SerpApi). */
  ownerReply?: string;
  answered?: boolean;
};

export type Dimension = {
  id: string; // "S1"... (também é uma evidência)
  label: string;
  score: number | null; // null = não medido
  weight: number; // peso nominal; o peso efetivo é normalizado entre as medidas
  explanation: string;
  evidenceIds: string[];
};

export type ScoreResult = {
  overall: number;
  dimensions: Dimension[];
};

export type Theme = { tema: string; resumo: string; avaliacoes: string[] };

export type Level = "alto" | "medio" | "baixo";

export type Action = {
  titulo: string;
  oQueFazer: string;
  impacto: Level;
  esforco: Level;
  porQueTop3: string;
  evidencias: string[];
};

export type Analysis = {
  elogios: Theme[];
  reclamacoes: Theme[];
  acoes: Action[];
  avisos: string[];
};

/** Estado de cada fonte extra: o relatório diz quando algo não foi medido e por quê. */
export type ModuleStatus = { status: "ok" | "off" | "error" | "empty"; message?: string };

export type FullReviews = ModuleStatus & {
  total?: number; // total de avaliações no Google segundo a fonte
  read: number;
  answered: number;
  negative: number; // nota 3 ou menos
  negativeUnanswered: number;
  items: Review[];
};

export type Instagram = ModuleStatus & {
  handle?: string;
  url?: string;
  biography?: string;
  externalUrl?: string;
  followers?: number;
  posts30d?: number;
  lastPostDays?: number | null;
  sampled?: number; // quantos posts recentes a fonte devolveu
  postDates?: string[]; // data de cada post lido, para o gráfico de frequência
  /** De onde veio o @: cadastro no Google, site do restaurante ou digitado pelo dono. */
  foundIn?: "google" | "site" | "informado";
};

export type AiQuestion = { id: string; question: string; appeared: boolean; places: string[]; sources: string[] };
export type AiSearch = ModuleStatus & { questions: AiQuestion[] };

export type Neighbor = {
  id: string; // V1...
  name: string;
  rating?: number;
  userRatingCount?: number;
  photos: number;
  hasHours: boolean;
  hasPhone: boolean;
  hasWebsite: boolean;
  comparable: number;
  mapsUrl?: string;
};
export type Neighbors = ModuleStatus & { self?: number; items: Neighbor[] };

export type Kit = {
  respostas: { avaliacao: string; texto: string }[];
  bio?: { texto: string; evidencias: string[] };
  post?: { legenda: string; foto: string; evidencias: string[] };
  avisos: string[];
};

/** Consumo da Claude num relatório, somado do `usage` que a API devolve em cada chamada. */
export type Usage = {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  webSearches: number;
  models: string[];
  /** Custo em US$ pelos preços da tabela em `usage.ts`; modelos fora da tabela ficam em `unpriced`. */
  costUsd: number;
  unpriced: string[];
};

export type Report = {
  place: { id: string; name: string; address?: string; type?: string; mapsUrl?: string };
  fetchedAt: string;
  score: ScoreResult;
  evidence: Evidence[];
  reviews: Review[];
  analysis: Analysis;
  fullReviews: FullReviews;
  instagram: Instagram;
  aiSearch: AiSearch;
  neighbors: Neighbors;
  kit: Kit;
  /** Entradas da nota, para recalcular quando o dono completa o Instagram. */
  scoreInput?: Omit<import("./score").ScoreInput, "now">;
  /** Consumo da Claude na rodada que gerou o relatório. */
  usage?: Usage;
};

/** Resumo guardado a cada rodada, para comparar um mês com o outro. */
export type Summary = {
  overall: number;
  dims: Record<string, number | null>;
  rating?: number;
  userRatingCount?: number;
  photos: number;
  answeredPct?: number | null;
  posts30d?: number | null;
  aiHits?: number | null;
  aiTotal?: number | null;
  instagramHandle?: string;
};

export type HistoryEntry = { id: string; createdAt: string; summary: Summary };

export type StepId = "perfil" | "avaliacoes" | "instagram" | "vizinhos" | "busca" | "nota" | "analise" | "kit" | "historico";

/** Eventos que a rota manda, um por linha (NDJSON), enquanto o agente trabalha. */
export type ProgressEvent =
  | { type: "step"; step: StepId; status: "running" | "done" | "skipped" | "error"; detail?: string }
  | { type: "done"; report: Report; history: HistoryEntry[]; historyEnabled: boolean; cached: boolean }
  | { type: "error"; message: string };
