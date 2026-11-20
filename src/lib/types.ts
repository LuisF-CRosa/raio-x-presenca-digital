// Tipos compartilhados entre servidor e navegador. Sem dependências, para rodar no teste com node --test.

/** Um fato com fonte. Toda afirmação do relatório aponta para um ou mais destes ids. */
export type Evidence = {
  id: string; // "E1", "E2"... para dados do perfil; "R1"... para avaliações; "S1"... para notas calculadas
  label: string;
  value: string;
  source: string; // de onde veio, em texto curto: "Google Places API, campo rating"
  url?: string;
};

export type Review = Evidence & {
  author: string;
  rating: number;
  publishTime?: string;
  relativeTime?: string;
  text: string;
};

export type Dimension = {
  id: string; // "S1"... (também é uma evidência)
  label: string;
  score: number; // 0 a 100
  weight: number; // 0 a 1
  explanation: string;
  evidenceIds: string[];
};

export type ScoreResult = {
  overall: number;
  dimensions: Dimension[];
};

export type Theme = {
  tema: string;
  resumo: string;
  avaliacoes: string[];
};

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

export type Report = {
  place: {
    id: string;
    name: string;
    address?: string;
    type?: string;
    mapsUrl?: string;
  };
  fetchedAt: string;
  score: ScoreResult;
  evidence: Evidence[];
  reviews: Review[];
  analysis: Analysis;
};
