import { allow, clientIp } from "@/lib/rate-limit";
import { getReport } from "@/lib/report";

export const maxDuration = 60;

const DAILY = Number(process.env.REPORT_DAILY_LIMIT ?? 50);

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { placeId?: unknown } | null;
  const placeId = typeof body?.placeId === "string" ? body.placeId : "";
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) {
    return Response.json({ error: "Escolha um restaurante da lista." }, { status: 400 });
  }
  if (!allow(`report:${clientIp(req)}`, 5, 3_600_000) || !allow("report:all", DAILY, 86_400_000)) {
    return Response.json({ error: "Limite de relatórios atingido. Tente de novo mais tarde." }, { status: 429 });
  }
  try {
    return Response.json(await getReport(placeId));
  } catch (e) {
    console.error("report", e);
    return Response.json({ error: "Não foi possível montar o relatório agora. Tente de novo em alguns minutos." }, { status: 502 });
  }
}
