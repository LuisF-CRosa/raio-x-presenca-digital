import { autocomplete } from "@/lib/places";
import { allow, clientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { input?: unknown; sessionToken?: unknown } | null;
  const input = typeof body?.input === "string" ? body.input.trim().slice(0, 100) : "";
  const sessionToken = typeof body?.sessionToken === "string" ? body.sessionToken.slice(0, 64) : "";
  if (input.length < 3) return Response.json({ suggestions: [] });
  if (!allow(`ac:${clientIp(req)}`, 60, 600_000)) {
    return Response.json({ error: "Muitas buscas seguidas. Espere um minuto." }, { status: 429 });
  }
  try {
    return Response.json({ suggestions: await autocomplete(input, sessionToken) });
  } catch (e) {
    console.error("autocomplete", e);
    return Response.json({ error: "A busca no Google não respondeu. Tente de novo." }, { status: 502 });
  }
}
