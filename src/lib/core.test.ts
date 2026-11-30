import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanHandle, compareSummaries, handleFromHtml, handleFromUrl, instagramStats, mentioned, ondeFica, pickWorst, plural, reviewStats, timeline } from "./metrics.ts";
import { comparableScore, computeScore, effectiveWeight } from "./score.ts";
import type { Analysis, Evidence } from "./types.ts";
import { MAX_ATTEMPTS, retryFeedback, validateAnalysis } from "./validate.ts";
import { addUsage, newUsage } from "./usage.ts";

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
  // sem fontes extras, só as 4 dimensões básicas contam e os pesos somam 100%
  assert.equal(s.dimensions.filter((d) => d.score != null).length, 4);
  assert.equal(s.dimensions.reduce((a, d) => a + effectiveWeight(s, d), 0), 100);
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

test("nova tentativa: item reprovado pede uma; faltar ação pede até 3 no total", () => {
  // tudo certo: aceita de primeira
  assert.equal(retryFeedback(0, [], 3), null);
  // item reprovado mas 3 ações: só uma nova tentativa
  assert.match(retryFeedback(0, ['ação "X": número sem fonte: 200'], 3)!, /número sem fonte: 200/);
  assert.equal(retryFeedback(1, ['ação "X": número sem fonte: 200'], 3), null);
  // menos de 3 ações: tenta de novo na 2ª e para na 3ª
  assert.match(retryFeedback(0, [], 2)!, /Sobraram 2 de 3 ações/);
  assert.match(retryFeedback(1, ['ação "X": sem fonte válida'], 2)!, /sem fonte válida[\s\S]*Sobraram 2 de 3/);
  assert.equal(retryFeedback(MAX_ATTEMPTS - 1, [], 1), null);
  assert.equal(MAX_ATTEMPTS, 3);
});

test("nota: fontes extras entram na média e o que não foi medido sai", () => {
  const base = { rating: 5, userRatingCount: 500, photos: 10, hasHours: true, hasPhone: true, hasWebsite: true, reviews: [{ publishTime: "2026-11-10T00:00:00Z" }], now };
  const s = computeScore({ ...base, answeredPct: 0, ai: { hits: 0, total: 2 } });
  // 100*1.0 + 0*0.15 + 0*0.15, dividido por 1.3
  assert.equal(s.overall, 77);
  assert.equal(s.dimensions.find((d) => d.id === "S6")!.score, null);
  assert.equal(comparableScore(base), 100);
});

test("métricas: respostas, Instagram e piores avaliações", () => {
  const items = [
    { rating: 1, answered: false, text: "Péssimo", publishTime: "2026-11-01T00:00:00Z" },
    { rating: 2, answered: true, text: "Ruim", publishTime: "2026-11-02T00:00:00Z" },
    { rating: 3, answered: false, text: "", publishTime: "2026-11-03T00:00:00Z" },
    { rating: 5, answered: true, text: "Ótimo", publishTime: "2026-11-04T00:00:00Z" },
  ];
  assert.deepEqual(reviewStats(items), { read: 4, answered: 2, negative: 3, negativeUnanswered: 2 });
  assert.deepEqual(pickWorst(items).map((r) => r.text), ["Péssimo", "Ruim"]); // sem texto fica de fora; sem resposta vem antes
  assert.deepEqual(instagramStats(["2026-11-15T00:00:00Z", "2026-10-01T00:00:00Z"], now), { posts30d: 1, lastPostDays: 5 });
  assert.deepEqual(instagramStats([], now), { posts30d: 0, lastPostDays: null });
});

test("métricas: nome citado pela IA e @ do Instagram", () => {
  assert.equal(mentioned("Nema Padaria - Pinheiros", "Recomendo a **Nema** e a Padoca do Maní."), true);
  assert.equal(mentioned("Padaria Real", "Vá na Padaria Bella Paulista."), false);
  assert.equal(mentioned("Café Girondino", "o cafe girondino é ótimo"), true);
  assert.equal(handleFromUrl("https://www.instagram.com/nemapadaria/?hl=pt"), "nemapadaria");
  assert.equal(handleFromUrl("https://instagram.com/p/abc123"), null);
  assert.equal(cleanHandle("@Nema.Padaria"), "nema.padaria");
  assert.equal(cleanHandle("nome com espaço"), null);
});

test("histórico: lista só o que mudou e diz se melhorou", () => {
  const prev = { overall: 60, dims: {}, rating: 4.2, userRatingCount: 80, photos: 4, answeredPct: 10, posts30d: null };
  const cur = { overall: 68, dims: {}, rating: 4.2, userRatingCount: 95, photos: 10, answeredPct: 40, posts30d: 6 };
  const c = compareSummaries(prev, cur);
  assert.deepEqual(c.map((x) => x.label), ["Nota geral do raio-x", "Total de avaliações", "Fotos no perfil", "Avaliações respondidas (%)"]);
  assert.ok(c.every((x) => x.better));
});

test("métricas: acha o @ do Instagram no HTML do site ou do Linktree", () => {
  assert.equal(handleFromHtml('<a href="https://www.instagram.com/p/xyz">post</a><a href="https://instagram.com/nemapadaria">IG</a>'), "nemapadaria");
  assert.equal(handleFromHtml('<a href="https://www.instagram.com/explore/">x</a>'), null);
  assert.equal(handleFromHtml("<p>sem redes</p>"), null);
});

test("linha do tempo: conta por mês, separa respondidas e tira o mês mais antigo se a amostra foi cortada", () => {
  const now = Date.parse("2026-11-20T12:00:00Z");
  const items = [
    { date: "2026-11-10T00:00:00Z", part: true },
    { date: "2026-10-05T00:00:00Z", part: false },
    { date: "2026-10-20T00:00:00Z", part: true },
    { date: "2026-07-01T00:00:00Z", part: false },
  ];
  const full = timeline(items, false, now)!;
  assert.equal(full.unit, "mês");
  assert.deepEqual(full.buckets.map((b) => [b.label, b.total, b.part]), [["jul", 1, 0], ["ago", 0, 0], ["set", 0, 0], ["out", 2, 1], ["nov", 1, 1]]);
  const cut = timeline(items, true, now)!;
  assert.equal(cut.buckets[0].label, "ago"); // julho estava incompleto
  // amostra curta vira semanas
  const weeks = timeline([{ date: "2026-11-19T00:00:00Z" }, { date: "2026-11-01T00:00:00Z" }], false, now)!;
  assert.equal(weeks.unit, "semana");
  assert.equal(weeks.buckets.reduce((s, b) => s + b.total, 0), 2);
  assert.equal(timeline([{ date: "2026-11-19T00:00:00Z" }], false, now), null);
});

test("texto: onde fica serve para qualquer bairro e concorda com o número", () => {
  assert.equal(ondeFica("Consolação", "São Paulo"), "no bairro Consolação, em São Paulo");
  assert.equal(ondeFica("Copacabana", "Rio de Janeiro"), "no bairro Copacabana, no Rio de Janeiro");
  assert.equal(ondeFica(undefined, "Campinas"), "em Campinas");
  assert.equal(ondeFica("Centro", undefined), "no bairro Centro");
  assert.equal(plural(1, "estrela", "estrelas"), "1 estrela");
  assert.equal(plural(4, "estrela", "estrelas"), "4 estrelas");
});

test("consumo: soma tokens e pesquisas e calcula o custo pela tabela", () => {
  const u = newUsage();
  // 10 mil de entrada e 2 mil de saída no Opus: 0,04 + 0,04 = US$ 0,08
  addUsage(u, "claude-opus-5-5", { input_tokens: 10_000, output_tokens: 2_000 });
  // pesquisa na web: 3 pesquisas = US$ 0,03, mais 1 mil de cache lido (0,0002)
  addUsage(u, "claude-opus-5-5-20261101", { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 1_000, server_tool_use: { web_search_requests: 3 } });
  // modelo fora da tabela: conta tokens, mas não entra no custo
  addUsage(u, "outro-modelo", { input_tokens: 500, output_tokens: 100 });
  assert.equal(u.calls, 3);
  assert.equal(u.inputTokens, 10_500);
  assert.equal(u.webSearches, 3);
  assert.equal(Math.round(u.costUsd * 10_000) / 10_000, 0.1102);
  assert.deepEqual(u.unpriced, ["outro-modelo"]);
  addUsage(u, "claude-opus-5-5", null);
  assert.equal(u.calls, 4);
});
