import "server-only";
import { instagramStats } from "../metrics";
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

export async function fetchInstagram(handle: string | null): Promise<Instagram> {
  const token = process.env.APIFY_TOKEN;
  if (!handle) return { status: "empty", message: "Nenhum Instagram encontrado no Google nem informado na busca." };
  if (!token) return { status: "off", handle, url: `https://www.instagram.com/${handle}/`, message: "Leitura do Instagram não configurada (APIFY_TOKEN)." };

  const res = await fetch("https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?timeout=60&maxItems=1", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ usernames: [handle] }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Apify: ${res.status}`);
  const [p] = (await res.json()) as ApifyProfile[];
  if (!p?.username) return { status: "empty", handle, message: `O perfil @${handle} não foi encontrado no Instagram.` };
  if (p.private) return { status: "empty", handle, message: `O perfil @${handle} é privado.` };

  const timestamps = (p.latestPosts ?? []).flatMap((x) => (x.timestamp ? [x.timestamp] : []));
  return {
    status: "ok",
    handle: p.username,
    url: p.url ?? `https://www.instagram.com/${p.username}/`,
    biography: p.biography ?? "",
    externalUrl: p.externalUrl ?? p.externalUrls?.[0]?.url,
    followers: p.followersCount,
    sampled: timestamps.length,
    ...instagramStats(timestamps),
  };
}
