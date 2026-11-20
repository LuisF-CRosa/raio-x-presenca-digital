import assert from "node:assert/strict";
import { test } from "node:test";
import { computeScore } from "./score.ts";
import type { Analysis, Evidence } from "./types.ts";
import { validateAnalysis } from "./validate.ts";

const now = Date.parse("2026-11-20T12:00:00Z");

test("nota: perfil cheio e bem avaliado chega perto de 100", () => {
  const s = computeScore({
    rating: 5,
    userRatingCount: 500,
    photos: 10,
    hasHours: true,
    hasPhone: true,
    hasWebsite: true,
    reviews: [{ publishTime: "2026-11-10T00:00:00Z" }],
    now,
  });
  assert.equal(s.overall, 100);
  assert.equal(s.dimensions.reduce((a, d) => a + d.weight, 0).toFixed(2), "1.00");
});

test("nota: sem dados fica em 0 e explica o que falta", () => {
  const s = computeScore({ photos: 0, hasHours: false, hasPhone: false, hasWebsite: false, reviews: [], now });
  assert.equal(s.overall, 0);
  assert.match(s.dimensions[2].explanation, /horário, telefone, site/);
});

test("nota: avaliação antiga reduz atividade", () => {
  const s = computeScore({ rating: 4, userRatingCount: 50, photos: 5, hasHours: true, hasPhone: false, hasWebsite: false, reviews: [{ publishTime: "2025-01-01T00:00:00Z" }], now });
  assert.equal(s.dimensions[0].score, 50);
  assert.equal(s.dimensions[2].score, 45);
  assert.equal(s.dimensions[3].score, 10);
});

const ev: Evidence[] = [
  { id: "E1", label: "Nota média no Google", value: "4,3", source: "x" },
  { id: "E2", label: "Total de avaliações", value: "87", source: "x" },
  { id: "R1", label: "Avaliação de Ana", value: "2 estrelas: demorou 40 minutos", source: "x" },
];

const action = (over: Partial<Analysis["acoes"][number]>) => ({
  titulo: "Pedir avaliações",
  oQueFazer: "Peça avaliação no caixa.",
  impacto: "alto" as const,
  esforco: "baixo" as const,
  porQueTop3: "Volume baixo.",
  evidencias: ["E2"],
  ...over,
});

test("validação: aceita número que está na fonte citada (4,3 = 4.3)", () => {
  const { analysis, problems } = validateAnalysis(
    { elogios: [], reclamacoes: [{ tema: "Espera", resumo: "Cliente esperou 40 minutos.", avaliacoes: ["R1"] }], acoes: [action({ porQueTop3: "Nota 4.3 com 87 avaliações.", evidencias: ["E1", "E2"] })], avisos: [] },
    ev,
  );
  assert.deepEqual(problems, []);
  assert.equal(analysis.acoes.length, 1);
  assert.equal(analysis.reclamacoes.length, 1);
});

test("validação: descarta número inventado e citação inexistente", () => {
  const { analysis, problems } = validateAnalysis(
    {
      elogios: [{ tema: "Comida", resumo: "Boa.", avaliacoes: ["R9"] }],
      reclamacoes: [],
      acoes: [action({ porQueTop3: "Concorrentes têm 200 avaliações." }), action({ evidencias: ["E1", "X1"] })],
      avisos: [],
    },
    ev,
  );
  assert.equal(problems.length, 2);
  assert.equal(analysis.elogios.length, 0);
  assert.equal(analysis.acoes.length, 1);
  assert.deepEqual(analysis.acoes[0].evidencias, ["E1"]);
});
