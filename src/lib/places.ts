import "server-only";
import type { Evidence, Review } from "./types";

// Google Places API (New). A chave só existe no servidor (variável de ambiente da Vercel).
const BASE = "https://places.googleapis.com/v1";

function key() {
  const k = process.env.GOOGLE_PLACES_API_KEY;
  if (!k) throw new Error("GOOGLE_PLACES_API_KEY não configurada");
  return k;
}

export type Suggestion = { placeId: string; main: string; secondary: string };

// Qualquer comércio de comida e bebida. O filtro da API aceita só 5 tipos (e deixava de fora
// sorveteria, doceria, açaíteria...), então a busca vem sem filtro e o código filtra pelos tipos de cada sugestão.
const FOOD_TYPES = new Set([
  "food", "restaurant", "cafe", "coffee_shop", "cafeteria", "bakery", "bar", "pub", "wine_bar", "bar_and_grill",
  "ice_cream_shop", "dessert_shop", "dessert_restaurant", "confectionery", "candy_store", "chocolate_shop",
  "donut_shop", "bagel_shop", "acai_shop", "juice_shop", "tea_house", "sandwich_shop", "deli", "diner",
  "food_court", "meal_takeaway", "meal_delivery", "butcher_shop", "brewery", "brewpub", "winery",
]);
export const isFood = (types: string[] = []) => types.some((t) => FOOD_TYPES.has(t) || t.endsWith("_restaurant"));

export async function autocomplete(input: string, sessionToken: string): Promise<Suggestion[]> {
  const res = await fetch(`${BASE}/places:autocomplete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key() },
    body: JSON.stringify({
      input,
      sessionToken,
      languageCode: "pt-BR",
      regionCode: "br",
      includedRegionCodes: ["br"],
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Autocomplete falhou: ${res.status}`);
  const data = (await res.json()) as {
    suggestions?: {
      placePrediction?: {
        placeId: string;
        types?: string[];
        structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
        text?: { text: string };
      };
    }[];
  };
  return (data.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p) => p !== undefined)
    .filter((p) => isFood(p.types))
    .map((p) => ({
      placeId: p.placeId,
      main: p.structuredFormat?.mainText?.text ?? p.text?.text ?? "",
      secondary: p.structuredFormat?.secondaryText?.text ?? "",
    }));
}

// Só os campos usados. Cada campo pedido custa; a lista é o contrato com o relatório.
const FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "googleMapsUri",
  "websiteUri",
  "nationalPhoneNumber",
  "rating",
  "userRatingCount",
  "regularOpeningHours",
  "businessStatus",
  "primaryTypeDisplayName",
  "primaryType",
  "location",
  "addressComponents",
  "photos",
  "reviews",
].join(",");

export type PlaceDetails = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  googleMapsUri?: string;
  websiteUri?: string;
  nationalPhoneNumber?: string;
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  businessStatus?: string;
  primaryTypeDisplayName?: { text: string };
  primaryType?: string;
  location?: { latitude: number; longitude: number };
  addressComponents?: { longText: string; types: string[] }[];
  photos?: unknown[];
  reviews?: {
    rating?: number;
    text?: { text: string };
    originalText?: { text: string };
    publishTime?: string;
    relativePublishTimeDescription?: string;
    authorAttribution?: { displayName?: string };
    googleMapsUri?: string;
  }[];
};

export async function placeDetails(placeId: string, sessionToken?: string): Promise<PlaceDetails> {
  const qs = new URLSearchParams({ languageCode: "pt-BR", regionCode: "br" });
  if (sessionToken) qs.set("sessionToken", sessionToken);
  const res = await fetch(`${BASE}/places/${encodeURIComponent(placeId)}?${qs}`, {
    headers: { "X-Goog-Api-Key": key(), "X-Goog-FieldMask": FIELDS },
    cache: "no-store",
  });
  if (res.status === 404) throw new Error("Lugar não encontrado no Google");
  if (!res.ok) throw new Error(`Place Details falhou: ${res.status}`);
  return (await res.json()) as PlaceDetails;
}

const STATUS: Record<string, string> = {
  OPERATIONAL: "Em funcionamento",
  CLOSED_TEMPORARILY: "Fechado temporariamente",
  CLOSED_PERMANENTLY: "Fechado permanentemente",
};

/** Transforma a resposta da API em fatos numerados, cada um com o campo de origem. */
export function toEvidence(p: PlaceDetails): { evidence: Evidence[]; reviews: Review[] } {
  const src = (field: string) => `Google Places API, campo ${field}`;
  const url = p.googleMapsUri;
  const photos = p.photos?.length ?? 0;
  const hours = p.regularOpeningHours?.weekdayDescriptions;
  // Data da avaliação mais recente entre as devolvidas: é o dado que a nota de atividade usa (S4 cita E8).
  const latest = (p.reviews ?? []).map((r) => (r.publishTime ? Date.parse(r.publishTime) : NaN)).filter((t) => !Number.isNaN(t));
  const latestDate = latest.length ? new Date(Math.max(...latest)).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null;

  const evidence: Evidence[] = [
    { id: "E1", label: "Nota média no Google", value: p.rating != null ? p.rating.toFixed(1).replace(".", ",") : "sem nota", source: src("rating"), url },
    { id: "E2", label: "Total de avaliações no Google", value: p.userRatingCount != null ? String(p.userRatingCount) : "0", source: src("userRatingCount"), url },
    {
      id: "E3",
      label: "Fotos no perfil",
      // A API devolve no máximo 10 fotos; 10 quer dizer "10 ou mais".
      value: photos >= 10 ? "10 ou mais" : String(photos),
      source: `${src("photos")} (a API devolve no máximo 10)`,
      url,
    },
    { id: "E4", label: "Horário de funcionamento", value: hours?.length ? hours.join("; ") : "não informado", source: src("regularOpeningHours"), url },
    { id: "E5", label: "Telefone", value: p.nationalPhoneNumber ?? "não informado", source: src("nationalPhoneNumber"), url },
    { id: "E6", label: "Site", value: p.websiteUri ?? "não informado", source: src("websiteUri"), url: p.websiteUri ?? url },
    { id: "E7", label: "Situação do negócio", value: STATUS[p.businessStatus ?? ""] ?? "não informada", source: src("businessStatus"), url },
    {
      id: "E8",
      label: "Avaliações devolvidas pela API",
      value: `${p.reviews?.length ?? 0}${latestDate ? `; a mais recente é de ${latestDate}` : ""}`,
      source: `${src("reviews")} (a API devolve no máximo 5, escolhidas pelo Google)`,
      url,
    },
  ];

  const reviews: Review[] = (p.reviews ?? []).map((r, i) => {
    const text = r.text?.text ?? r.originalText?.text ?? "";
    const author = r.authorAttribution?.displayName ?? "Anônimo";
    const rating = r.rating ?? 0;
    return {
      id: `R${i + 1}`,
      label: `Avaliação de ${author}`,
      value: `${rating} estrelas: ${text}`,
      source: src("reviews"),
      url: r.googleMapsUri ?? url,
      author,
      rating,
      publishTime: r.publishTime,
      relativeTime: r.relativePublishTimeDescription,
      text,
    };
  });

  return { evidence, reviews };
}

/** Bairro e cidade a partir dos componentes do endereço. */
export function neighborhood(p: PlaceDetails): { bairro?: string; cidade?: string } {
  const find = (...types: string[]) => p.addressComponents?.find((c) => types.some((t) => c.types.includes(t)))?.longText;
  return {
    bairro: find("sublocality_level_1", "sublocality", "neighborhood"),
    cidade: find("locality", "administrative_area_level_2"),
  };
}

export type NearbyPlace = {
  id: string;
  displayName?: { text: string };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  photos?: unknown[];
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  nationalPhoneNumber?: string;
  websiteUri?: string;
};

/** Lugares do mesmo tipo num raio de 1,5 km, os mais populares primeiro. */
export async function nearby(p: PlaceDetails): Promise<NearbyPlace[]> {
  if (!p.location || !p.primaryType) return [];
  const res = await fetch(`${BASE}/places:searchNearby`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key(),
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.rating,places.userRatingCount,places.googleMapsUri,places.photos,places.regularOpeningHours,places.nationalPhoneNumber,places.websiteUri",
    },
    body: JSON.stringify({
      includedPrimaryTypes: [p.primaryType],
      maxResultCount: 6,
      rankPreference: "POPULARITY",
      languageCode: "pt-BR",
      regionCode: "br",
      locationRestriction: { circle: { center: p.location, radius: 1500 } },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Nearby Search falhou: ${res.status}`);
  const data = (await res.json()) as { places?: NearbyPlace[] };
  return (data.places ?? []).filter((x) => x.id !== p.id);
}
