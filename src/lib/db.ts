import "server-only";
import type { HistoryEntry, Report, Summary } from "./types";

// Histórico no Supabase pela API REST (PostgREST), com a chave de serviço só no servidor.
// Sem SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY o app funciona igual, só sem histórico.

// Aceita a URL do projeto com ou sem "/rest/v1" no fim (o painel do Supabase mostra as duas formas).
const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const historyEnabled = Boolean(url && key);

async function rest(path: string, init?: RequestInit) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key!,
      // A chave antiga (service_role) é um JWT e vai também no Authorization; a nova (sb_secret_...) só no apikey.
      ...(key!.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Supabase: ${res.status} ${await res.text()}`);
  return res;
}

export async function history(placeId: string): Promise<HistoryEntry[]> {
  if (!historyEnabled) return [];
  const res = await rest(`raiox_reports?place_id=eq.${encodeURIComponent(placeId)}&select=id,created_at,summary&order=created_at.desc&limit=12`);
  const rows = (await res.json()) as { id: string; created_at: string; summary: Summary }[];
  return rows.map((r) => ({ id: r.id, createdAt: r.created_at, summary: r.summary }));
}

/** Relatório completo mais recente, se for mais novo que maxAgeMs. */
export async function latestReport(placeId: string, maxAgeMs: number): Promise<{ id?: string; report: Report; summary: Summary } | null> {
  if (!historyEnabled) return null;
  const since = new Date(Date.now() - maxAgeMs).toISOString();
  const res = await rest(
    `raiox_reports?place_id=eq.${encodeURIComponent(placeId)}&created_at=gte.${encodeURIComponent(since)}&select=id,report,summary&order=created_at.desc&limit=1`,
  );
  const [row] = (await res.json()) as { id: string; report: Report; summary: Summary }[];
  return row ?? null;
}

export async function saveReport(placeId: string, report: Report, summary: Summary) {
  if (!historyEnabled) return;
  await rest("raiox_reports", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ place_id: placeId, overall: report.score.overall, summary, report }),
  });
}

/** Atualiza a rodada de hoje (quando o dono completa o Instagram), sem criar outra linha no histórico. */
export async function updateReport(id: string, report: Report, summary: Summary) {
  if (!historyEnabled) return;
  await rest(`raiox_reports?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ overall: report.score.overall, summary, report }),
  });
}
