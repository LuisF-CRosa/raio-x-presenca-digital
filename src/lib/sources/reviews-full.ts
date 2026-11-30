import "server-only";
import { plural, reviewStats } from "../metrics";
import type { FullReviews, Review } from "../types";

// Amostra das avaliações mais recentes pela SerpApi (Google Maps Reviews), com a resposta do dono.
// Lê as mais recentes primeiro, até SERPAPI_PAGES páginas (padrão 3, cerca de 50 avaliações).

type SerpReview = {
  rating?: number;
  date?: string;
  iso_date?: string;
  snippet?: string;
  extracted_snippet?: { original?: string; translated?: string };
  link?: string;
  user?: { name?: string };
  response?: { snippet?: string; extracted_snippet?: { original?: string }; iso_date?: string };
};

type SerpPage = {
  error?: string;
  place_info?: { reviews?: number; rating?: number };
  reviews?: SerpReview[];
  serpapi_pagination?: { next_page_token?: string };
};

export async function fetchFullReviews(placeId: string): Promise<FullReviews> {
  const key = process.env.SERPAPI_API_KEY;
  const empty = { read: 0, answered: 0, negative: 0, negativeUnanswered: 0, items: [] };
  if (!key) return { status: "off", message: "Leitura das avaliações recentes não configurada (SERPAPI_API_KEY).", ...empty };

  const pages = Math.max(1, Math.min(5, Number(process.env.SERPAPI_PAGES ?? 3)));
  const raw: SerpReview[] = [];
  let total: number | undefined;
  let token: string | undefined;

  for (let i = 0; i < pages; i++) {
    const qs = new URLSearchParams({ engine: "google_maps_reviews", place_id: placeId, hl: "pt-br", sort_by: "newestFirst", api_key: key });
    if (token) {
      qs.set("next_page_token", token);
      qs.set("num", "20"); // a primeira página não aceita num
    }
    const res = await fetch(`https://serpapi.com/search.json?${qs}`, { cache: "no-store" });
    const data = (await res.json()) as SerpPage;
    if (!res.ok || data.error) {
      if (i === 0) throw new Error(`SerpApi: ${data.error ?? res.status}`);
      break; // já temos páginas suficientes para mostrar
    }
    total ??= data.place_info?.reviews;
    raw.push(...(data.reviews ?? []));
    token = data.serpapi_pagination?.next_page_token;
    if (!token) break;
  }

  const items: Review[] = raw.map((r, i) => {
    const text = r.extracted_snippet?.original ?? r.snippet ?? "";
    const reply = r.response?.extracted_snippet?.original ?? r.response?.snippet;
    const rating = r.rating ?? 0;
    const author = r.user?.name ?? "Anônimo";
    return {
      id: `T${i + 1}`,
      label: `Avaliação de ${author}`,
      value: `${plural(rating, "estrela", "estrelas")}${reply ? ", com resposta do dono" : ", sem resposta do dono"}: ${text}`,
      source: "SerpApi (avaliações públicas do Google Maps)",
      url: r.link,
      author,
      rating,
      publishTime: r.iso_date,
      relativeTime: r.date,
      text,
      ownerReply: reply,
      answered: Boolean(reply),
    };
  });

  if (items.length === 0) return { status: "empty", message: "Nenhuma avaliação encontrada.", total, ...empty };
  return { status: "ok", total, ...reviewStats(items), items };
}
