import "server-only";
import { unstable_cache } from "next/cache";
import { analyze } from "./analyze";
import { placeDetails, toEvidence } from "./places";
import { computeScore, scoreEvidence } from "./score";
import type { Report } from "./types";

async function build(placeId: string): Promise<Report> {
  const p = await placeDetails(placeId);
  const { evidence, reviews } = toEvidence(p);
  const score = computeScore({
    rating: p.rating,
    userRatingCount: p.userRatingCount,
    photos: p.photos?.length ?? 0,
    hasHours: Boolean(p.regularOpeningHours?.weekdayDescriptions?.length),
    hasPhone: Boolean(p.nationalPhoneNumber),
    hasWebsite: Boolean(p.websiteUri),
    reviews,
  });
  const all = [...evidence, ...scoreEvidence(score), ...reviews];
  const name = p.displayName?.text ?? "Restaurante";
  const analysis = await analyze(name, all);

  return {
    place: { id: p.id, name, address: p.formattedAddress, type: p.primaryTypeDisplayName?.text, mapsUrl: p.googleMapsUri },
    fetchedAt: new Date().toISOString(),
    score,
    evidence: [...evidence, ...scoreEvidence(score)],
    reviews,
    analysis,
  };
}

// Mesmo restaurante em 24 h devolve o relatório guardado: não gasta Google nem IA de novo.
export const getReport = unstable_cache(build, ["report-v1"], { revalidate: 86_400 });
