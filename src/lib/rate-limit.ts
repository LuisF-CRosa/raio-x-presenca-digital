import "server-only";

// shortcut: contador em memória, vale por instância da função na Vercel (não é global).
// O teto real de gasto fica nas cotas diárias do Google Cloud e no limite de gasto da Anthropic
// (ver DECISOES.md). Trocar por Upstash/Vercel KV se o uso crescer.
const hits = new Map<string, number[]>();

export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) hits.clear(); // não deixa a memória crescer sem fim
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
