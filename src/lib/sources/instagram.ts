import "server-only";
import { handleFromHtml, handleFromUrl, instagramStats } from "../metrics";
import type { Instagram } from "../types";

// Perfil público do Instagram pelo ator apify/instagram-profile-scraper (execução síncrona).

type ApifyProfile = {
  username?: string;
  url?: string;
  biography?: string;
  externalUrl?: string;
  externalUrls?: { url?: string }[];
  followersCount?: number;
  private?: boolean;
  latestPosts?: { timestamp?: string }[];
};

/** Procura o @ no site cadastrado no Google (inclui páginas de links como Linktree). */
export async function findInstagram(website?: string): Promise<{ handle: string; foundIn: "google" | "site" } | null> {
  const direct = handleFromUrl(website);
  if (direct) return { handle: direct, foundIn: "google" };
  if (!website) return null;
  let url: URL;
  try {
    url = new URL(website);
  } catch {
    return null;
  }
  // Só sites públicos: nada de IP, localhost ou porta estranha.
  if (!/^https?:$/.test(url.protocol) || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(url.hostname) || url.port) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (raio-x de presença digital)" }, cache: "no-store" });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return null;
    const html = (await res.text()).slice(0, 500_000);
    const handle = handleFromHtml(html);
    return handle ? { handle, foundIn: "site" } : null;
  } catch {
    return null;
  }
}

export async function fetchInstagram(handle: string | null, foundIn?: Instagram["foundIn"]): Promise<Instagram> {
  const token = process.env.APIFY_TOKEN;
  if (!handle) return { status: "empty", message: "O raio-x não achou o Instagram no Google nem no site do lugar." };
  if (!token) return { status: "off", handle, foundIn, url: `https://www.instagram.com/${handle}/`, message: "Leitura do Instagram não configurada (APIFY_TOKEN)." };

  // 35 s no Apify e 40 s do nosso lado: o relatório inteiro tem 120 s, e um Instagram lento não pode derrubá-lo.
  // Nos testes de 29/11, a leitura levou de 7 a 28 s; quando passa disso, a seção sai como "não medido".
  const res = await fetch("https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?timeout=35&maxItems=1", {
    method: "POST",
    signal: AbortSignal.timeout(40_000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ usernames: [handle] }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Apify: ${res.status}`);
  const [p] = (await res.json()) as ApifyProfile[];
  if (!p?.username) return { status: "empty", handle, foundIn, message: `O perfil @${handle} não foi encontrado no Instagram.` };
  if (p.private) return { status: "empty", handle, foundIn, message: `O perfil @${handle} é privado.` };

  const timestamps = (p.latestPosts ?? []).flatMap((x) => (x.timestamp ? [x.timestamp] : []));
  return {
    status: "ok",
    foundIn,
    handle: p.username,
    url: p.url ?? `https://www.instagram.com/${p.username}/`,
    biography: p.biography ?? "",
    externalUrl: p.externalUrl ?? p.externalUrls?.[0]?.url,
    followers: p.followersCount,
    sampled: timestamps.length,
    postDates: timestamps,
    ...instagramStats(timestamps),
  };
}
