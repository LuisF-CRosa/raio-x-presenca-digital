import "server-only";
import { getCache } from "@vercel/functions";
import { analyze } from "./analyze";
import { history, historyEnabled, latestReport, saveReport, updateReport } from "./db";
import { aiEvidence, fullReviewsEvidence, instagramEvidence, neighborsEvidence } from "./extra-evidence";
import { buildKit } from "./kit";
import { cleanHandle, ondeFica, pickWorst, plural, summarize } from "./metrics";
import { nearby, neighborhood, placeDetails, toEvidence } from "./places";
import { comparableScore, computeScore, scoreEvidence, type ScoreInput } from "./score";
import { fetchFullReviews } from "./sources/reviews-full";
import { fetchInstagram, findInstagram } from "./sources/instagram";
import { aiSearch } from "./sources/ai-search";
import { newUsage } from "./usage";
import type { AiSearch, FullReviews, Instagram, Neighbors, ProgressEvent, Report, StepId, Summary } from "./types";

type Emit = (e: ProgressEvent) => void;
const BRT = 3 * 3_600_000; // horário de Brasília (UTC-3, sem horário de verão)
const dec = (n?: number) => (n == null ? "sem nota" : n.toFixed(1).replace(".", ","));

// Mesmo restaurante no mesmo dia (horário de Brasília) reaproveita o raio-x, sem gastar API.
// O cache de execução da Vercel é compartilhado entre as instâncias; rodando local, fica na memória.
type Cached = { id?: string; report: Report; summary: Summary };
const dayCache = (() => {
  try {
    return getCache({ namespace: "raiox" });
  } catch (e) {
    console.error("cache", e); // sem cache: o relatório ainda funciona, só gasta de novo
    return null;
  }
})();
const today = () => new Date(Date.now() - BRT).toISOString().slice(0, 10);
const msSinceMidnight = () => (Date.now() - BRT) % 86_400_000;
const dayKey = (placeId: string) => `${placeId}:${today()}`;
const ok = (s: { status: string }) => s.status === "ok";
const igDone = (r: Instagram) => `@${r.handle}: ${r.posts30d} posts nos últimos 30 dias, ${r.externalUrl ? "com" : "sem"} link na bio.`;
// avaliações vão em reviews/fullReviews; só o resumo T0 fica nas evidências
const keepEvidence = (e: { id: string }) => (!e.id.startsWith("R") && !e.id.startsWith("T")) || e.id === "T0";

async function remember(placeId: string, report: Report, summary: Summary, emit: Emit, updateId?: string) {
  const ttl = Math.max(60, Math.ceil((86_400_000 - msSinceMidnight()) / 1000)); // até a meia-noite
  await dayCache?.set(dayKey(placeId), { report, summary } satisfies Cached, { ttl }).catch((e) => console.error("cache", e));
  emit({ type: "step", step: "historico", status: "running", detail: historyEnabled ? "Guardando no histórico." : "Histórico não configurado." });
  await (updateId ? updateReport(updateId, report, summary) : saveReport(placeId, report, summary)).catch((e) => console.error("save", e));
  const past = await history(placeId).catch(() => []);
  emit({
    type: "step",
    step: "historico",
    status: historyEnabled ? "done" : "skipped",
    detail: historyEnabled ? `${plural(past.length, "rodada", "rodadas")} no histórico.` : "Histórico não configurado (Supabase).",
  });
  emit({ type: "done", report, history: past, historyEnabled, cached: false });
}

/** Roda uma etapa, avisa o início e o fim e transforma erro em "não medido" em vez de derrubar o relatório. */
async function step<T extends { status: string; message?: string }>(
  emit: Emit,
  id: StepId,
  running: string,
  run: () => Promise<T>,
  done: (r: T) => string,
  onError: (message: string) => T,
): Promise<T> {
  emit({ type: "step", step: id, status: "running", detail: running });
  try {
    const r = await run();
    emit({ type: "step", step: id, status: r.status === "ok" ? "done" : "skipped", detail: r.status === "ok" ? done(r) : r.message });
    return r;
  } catch (e) {
    console.error(id, e);
    const message = "Não foi possível ler esta fonte agora.";
    emit({ type: "step", step: id, status: "error", detail: message });
    return onError(message);
  }
}

/** `allowed` só é consultado quando vai gastar API: abrir de novo um raio-x de hoje não conta no limite. */
export async function runReport(placeId: string, igInput: string | undefined, emit: Emit, allowed: () => boolean) {
  const igAsked = cleanHandle(igInput) ?? undefined;

  // Mesmo restaurante hoje: devolve o guardado, sem gastar nada.
  // Se o dono informou um Instagram que a rodada de hoje não tinha, completa só essa parte.
  // O banco vem primeiro porque guarda o id da linha (a rodada completada atualiza a mesma linha).
  const cached: Cached | null =
    (await latestReport(placeId, msSinceMidnight()).catch(() => null)) ??
    (((await dayCache?.get(dayKey(placeId)).catch(() => null)) ?? null) as Cached | null);
  if (cached && (!igAsked || cached.summary.instagramHandle === igAsked)) {
    emit({ type: "step", step: "historico", status: "done", detail: "Este lugar já tinha um raio-x de hoje. Mostrando o mesmo." });
    emit({ type: "done", report: cached.report, history: await history(placeId).catch(() => []), historyEnabled, cached: true });
    return;
  }
  if (!allowed()) {
    emit({ type: "error", message: "Limite de relatórios atingido. Tente de novo mais tarde." });
    return;
  }
  if (cached && igAsked && cached.report.scoreInput) return enrich(placeId, cached, igAsked, emit);

  emit({ type: "step", step: "perfil", status: "running", detail: "Buscando o perfil na API oficial do Google." });
  const p = await placeDetails(placeId);
  const { evidence, reviews } = toEvidence(p);
  const name = p.displayName?.text ?? "Restaurante";
  emit({
    type: "step",
    step: "perfil",
    status: "done",
    detail: `${name}: nota ${dec(p.rating)}, ${plural(p.userRatingCount ?? 0, "avaliação", "avaliações")}, ${(p.photos?.length ?? 0) >= 10 ? "10 ou mais" : (p.photos?.length ?? 0)} fotos.`,
  });

  const { bairro, cidade } = neighborhood(p);
  const type = p.primaryTypeDisplayName?.text;
  const emptyReviews = { read: 0, answered: 0, negative: 0, negativeUnanswered: 0, items: [] };
  const usage = newUsage(); // consumo da Claude nesta rodada, guardado no relatório

  const [fullReviews, instagram, neighbors, ai] = await Promise.all([
    step<FullReviews>(
      emit,
      "avaliacoes",
      "Lendo as avaliações mais recentes no Google Maps e conferindo quais têm resposta do dono.",
      () => fetchFullReviews(placeId),
      (r) => `${plural(r.read, "avaliação lida", "avaliações lidas")}, ${r.answered} com resposta do dono, ${r.negativeUnanswered} ${r.negativeUnanswered === 1 ? "ruim" : "ruins"} sem resposta.`,
      (message) => ({ status: "error", message, ...emptyReviews }),
    ),
    step<Instagram>(
      emit,
      "instagram",
      igAsked ? `Abrindo o Instagram @${igAsked}.` : "Procurando o Instagram no cadastro do Google e no site do lugar.",
      async () => {
        const found = igAsked ? { handle: igAsked, foundIn: "informado" as const } : await findInstagram(p.websiteUri);
        return fetchInstagram(found?.handle ?? null, found?.foundIn);
      },
      igDone,
      (message) => ({ status: "error", message, handle: igAsked }),
    ),
    step<Neighbors>(
      emit,
      "vizinhos",
      `Procurando lugares parecidos num raio de 1,5 km.`,
      async () => {
        const list = (await nearby(p)).slice(0, 3);
        if (list.length === 0) return { status: "empty", message: "Nenhum lugar parecido encontrado por perto.", items: [] };
        const items = list.map((v, i) => {
          const facts = {
            rating: v.rating,
            userRatingCount: v.userRatingCount,
            photos: v.photos?.length ?? 0,
            hasHours: Boolean(v.regularOpeningHours?.weekdayDescriptions?.length),
            hasPhone: Boolean(v.nationalPhoneNumber),
            hasWebsite: Boolean(v.websiteUri),
          };
          return { id: `V${i + 1}`, name: v.displayName?.text ?? "Sem nome", mapsUrl: v.googleMapsUri, ...facts, comparable: comparableScore(facts) };
        });
        const self = comparableScore({
          rating: p.rating,
          userRatingCount: p.userRatingCount,
          photos: p.photos?.length ?? 0,
          hasHours: Boolean(p.regularOpeningHours?.weekdayDescriptions?.length),
          hasPhone: Boolean(p.nationalPhoneNumber),
          hasWebsite: Boolean(p.websiteUri),
        });
        return { status: "ok", self, items };
      },
      (r) => `Comparando com ${r.items.map((v) => v.name).join(", ")}.`,
      (message) => ({ status: "error", message, items: [] }),
    ),
    step<AiSearch>(
      emit,
      "busca",
      type && (bairro || cidade) ? `Perguntando a uma IA por ${type.toLowerCase()} ${ondeFica(bairro, cidade)}.` : "Montando as perguntas para a IA.",
      () => aiSearch(name, type, bairro, cidade, usage),
      (r) => `Apareceu em ${r.questions.filter((q) => q.appeared).length} de ${plural(r.questions.length, "pergunta", "perguntas")}.`,
      (message) => ({ status: "error", message, questions: [] }),
    ),
  ]);

  emit({ type: "step", step: "nota", status: "running", detail: "Calculando a nota." });
  const scoreInput: Omit<ScoreInput, "now"> = {
    rating: p.rating,
    userRatingCount: p.userRatingCount,
    photos: p.photos?.length ?? 0,
    hasHours: Boolean(p.regularOpeningHours?.weekdayDescriptions?.length),
    hasPhone: Boolean(p.nationalPhoneNumber),
    hasWebsite: Boolean(p.websiteUri),
    reviews,
    answeredPct: ok(fullReviews) && fullReviews.read ? (fullReviews.answered / fullReviews.read) * 100 : null,
    instagram: ok(instagram) ? { posts30d: instagram.posts30d ?? 0, hasBioLink: Boolean(instagram.externalUrl) } : null,
    ai: ok(ai) ? { hits: ai.questions.filter((q) => q.appeared).length, total: ai.questions.length } : null,
  };
  const score = computeScore(scoreInput);
  emit({ type: "step", step: "nota", status: "done", detail: `Nota geral ${score.overall} de 100.` });

  const all = [
    ...evidence,
    ...scoreEvidence(score),
    ...reviews,
    ...fullReviewsEvidence(fullReviews),
    ...instagramEvidence(instagram),
    ...aiEvidence(ai),
    ...neighborsEvidence(neighbors),
  ];
  const worst = pickWorst(ok(fullReviews) ? fullReviews.items : reviews);

  emit({ type: "step", step: "analise", status: "running", detail: "Lendo o que os clientes falam e escolhendo as 3 ações." });
  const analysis = await analyze(name, all, usage);
  emit({ type: "step", step: "analise", status: "done", detail: `${plural(analysis.elogios.length, "tema de elogio", "temas de elogio")}, ${plural(analysis.reclamacoes.length, "de reclamação", "de reclamação")}, ${plural(analysis.acoes.length, "ação", "ações")}.` });

  // Os textos prontos esperam a análise: recebem os temas de reclamação para a bio e o post não destacarem o que os clientes reclamam.
  emit({ type: "step", step: "kit", status: "running", detail: worst.length ? `Escrevendo ${worst.length === 1 ? "a resposta para 1 avaliação ruim" : `respostas para ${worst.length} avaliações ruins`}, uma bio e um post.` : "Escrevendo uma bio e um post." });
  const kit = await buildKit(name, all, worst, analysis.reclamacoes, usage)
    .then((k) => {
      emit({ type: "step", step: "kit", status: "done", detail: "Textos prontos para copiar." });
      return k;
    })
    .catch((e) => {
      console.error("kit", e);
      emit({ type: "step", step: "kit", status: "error", detail: "Os textos prontos não foram gerados." });
      return { respostas: [], avisos: ["Os textos prontos não foram gerados nesta rodada."] };
    });

  const report: Report = {
    place: { id: p.id, name, address: p.formattedAddress, type, mapsUrl: p.googleMapsUri },
    fetchedAt: new Date().toISOString(),
    score,
    evidence: all.filter(keepEvidence),
    reviews,
    analysis,
    fullReviews,
    instagram,
    aiSearch: ai,
    neighbors,
    kit,
    scoreInput,
    usage,
  };
  console.log("usage", placeId, JSON.stringify(usage));
  await remember(placeId, report, summarize(report, instagram.handle), emit);
}

/** O dono informou o Instagram depois: lê só o Instagram, recalcula a nota e refaz o plano. O resto vem da rodada de hoje. */
async function enrich(placeId: string, cached: { id?: string; report: Report }, handle: string, emit: Emit) {
  const r = cached.report;
  for (const id of ["perfil", "avaliacoes", "vizinhos", "busca"] as StepId[]) {
    emit({ type: "step", step: id, status: "done", detail: "Reaproveitado da rodada de hoje." });
  }
  const instagram = await step<Instagram>(
    emit,
    "instagram",
    `Abrindo o Instagram @${handle}.`,
    () => fetchInstagram(handle, "informado"),
    igDone,
    (message) => ({ status: "error", message, handle, foundIn: "informado" }),
  );
  const scoreInput = {
    ...r.scoreInput!,
    instagram: ok(instagram) ? { posts30d: instagram.posts30d ?? 0, hasBioLink: Boolean(instagram.externalUrl) } : null,
  };
  const score = computeScore(scoreInput);
  emit({ type: "step", step: "nota", status: "done", detail: `Nota geral ${score.overall} de 100.` });
  const all = [
    ...r.evidence.filter((e) => !e.id.startsWith("S") && !e.id.startsWith("I")),
    ...scoreEvidence(score),
    ...instagramEvidence(instagram),
    ...r.reviews,
    ...r.fullReviews.items,
  ];
  emit({ type: "step", step: "analise", status: "running", detail: "Refazendo o plano de ação com o Instagram." });
  const usage = r.usage ? structuredClone(r.usage) : newUsage(); // soma ao consumo da rodada de hoje
  const analysis = await analyze(r.place.name, all, usage);
  emit({ type: "step", step: "analise", status: "done", detail: `${analysis.acoes.length} ações.` });
  emit({ type: "step", step: "kit", status: "done", detail: "Reaproveitado da rodada de hoje." });
  const report: Report = { ...r, fetchedAt: new Date().toISOString(), score, scoreInput, instagram, analysis, evidence: all.filter(keepEvidence), usage };
  await remember(placeId, report, summarize(report, instagram.handle), emit, cached.id);
}
