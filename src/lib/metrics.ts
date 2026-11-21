import type { Report, Review, Summary } from "./types";

// Funções puras usadas pelas fontes extras e pelo histórico. Sem dependências, testadas em core.test.ts.

const DAY = 86_400_000;

export function reviewStats(items: Pick<Review, "rating" | "answered">[]) {
  const negative = items.filter((r) => r.rating <= 3);
  return {
    read: items.length,
    answered: items.filter((r) => r.answered).length,
    negative: negative.length,
    negativeUnanswered: negative.filter((r) => !r.answered).length,
  };
}

export function instagramStats(timestamps: string[], now = Date.now()) {
  const times = timestamps.map((t) => Date.parse(t)).filter((t) => !Number.isNaN(t));
  return {
    posts30d: times.filter((t) => now - t <= 30 * DAY).length,
    lastPostDays: times.length ? Math.floor((now - Math.max(...times)) / DAY) : null,
  };
}

/** Minúsculas, sem acento e sem pontuação, para comparar nomes. */
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Palavras genéricas que não identificam um restaurante.
const GENERIC = new Set(["restaurante", "padaria", "cafe", "cafeteria", "bar", "pizzaria", "lanchonete", "confeitaria", "doceria", "hamburgueria", "sorveteria", "emporio", "bistro", "casa", "the", "and", "unidade", "loja"]);

/** O nome do restaurante aparece no texto? Exige as palavras que de fato identificam o lugar. */
export function mentioned(name: string, text: string): boolean {
  const t = ` ${normalize(text)} `;
  const full = normalize(name.split(/\s[-|–]\s/)[0]); // "Nema Padaria - Pinheiros" -> "Nema Padaria"
  if (full && t.includes(` ${full} `)) return true;
  const words = full.split(" ").filter((w) => w.length >= 3 && !GENERIC.has(w));
  return words.length > 0 && words.every((w) => t.includes(` ${w} `));
}

const NOT_HANDLES = new Set(["p", "reel", "reels", "explore", "stories", "accounts", "tv"]);

/** "https://instagram.com/nemapadaria/?hl=pt" -> "nemapadaria". */
export function handleFromUrl(url?: string): string | null {
  const m = url?.match(/instagram\.com\/([A-Za-z0-9._]{1,30})/i);
  return m && !NOT_HANDLES.has(m[1].toLowerCase()) ? m[1].toLowerCase() : null;
}

/** Primeiro perfil do Instagram citado num HTML (site do restaurante, Linktree etc.). */
export function handleFromHtml(html: string): string | null {
  for (const m of html.matchAll(/instagram\.com\/([A-Za-z0-9._]{1,30})/gi)) {
    const h = m[1].toLowerCase();
    if (!NOT_HANDLES.has(h) && !h.startsWith("_") && h !== "instagram") return h;
  }
  return null;
}

/** Aceita "@nome", "nome" ou a URL do perfil. */
export function cleanHandle(input?: string): string | null {
  if (!input) return null;
  const s = input.trim();
  const fromUrl = handleFromUrl(s);
  if (fromUrl) return fromUrl;
  const h = s.replace(/^@/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(h) ? h : null;
}

/** As piores avaliações com texto, primeiro as sem resposta. */
export function pickWorst<T extends Pick<Review, "rating" | "answered" | "text" | "publishTime">>(items: T[], n = 3): T[] {
  return items
    .filter((r) => r.rating <= 3 && r.text.trim().length > 0)
    .sort(
      (a, b) =>
        Number(Boolean(a.answered)) - Number(Boolean(b.answered)) ||
        a.rating - b.rating ||
        (Date.parse(b.publishTime ?? "") || 0) - (Date.parse(a.publishTime ?? "") || 0),
    )
    .slice(0, n);
}

export function summarize(r: Report, instagramHandle?: string): Summary {
  const e = (id: string) => r.evidence.find((x) => x.id === id)?.value;
  const ai = r.aiSearch.status === "ok" ? r.aiSearch.questions : null;
  return {
    overall: r.score.overall,
    dims: Object.fromEntries(r.score.dimensions.map((d) => [d.id, d.score])),
    rating: e("E1") && e("E1") !== "sem nota" ? Number(e("E1")!.replace(",", ".")) : undefined,
    userRatingCount: Number(e("E2") ?? 0),
    photos: e("E3") === "10 ou mais" ? 10 : Number(e("E3") ?? 0),
    answeredPct: r.fullReviews.read ? Math.round((r.fullReviews.answered / r.fullReviews.read) * 100) : null,
    posts30d: r.instagram.status === "ok" ? (r.instagram.posts30d ?? null) : null,
    aiHits: ai ? ai.filter((q) => q.appeared).length : null,
    aiTotal: ai ? ai.length : null,
    instagramHandle,
  };
}

export type Change = { label: string; before: string; after: string; better: boolean | null };

/** O que mudou entre duas rodadas. Só lista o que foi medido nas duas. */
export function compareSummaries(prev: Summary, cur: Summary): Change[] {
  const out: Change[] = [];
  const add = (label: string, a: number | null | undefined, b: number | null | undefined, fmt = (n: number) => String(n)) => {
    if (a == null || b == null || a === b) return;
    out.push({ label, before: fmt(a), after: fmt(b), better: b > a });
  };
  const dec = (n: number) => n.toFixed(1).replace(".", ",");
  add("Nota geral do raio-x", prev.overall, cur.overall);
  add("Nota no Google", prev.rating, cur.rating, dec);
  add("Total de avaliações", prev.userRatingCount, cur.userRatingCount);
  add("Fotos no perfil", prev.photos, cur.photos);
  add("Avaliações respondidas (%)", prev.answeredPct, cur.answeredPct);
  add("Posts no Instagram em 30 dias", prev.posts30d, cur.posts30d);
  add("Perguntas à IA em que apareceu", prev.aiHits, cur.aiHits);
  return out;
}
