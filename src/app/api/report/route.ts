import { allow, clientIp } from "@/lib/rate-limit";
import { runReport } from "@/lib/report";
import type { ProgressEvent } from "@/lib/types";

export const maxDuration = 120;

const DAILY = Number(process.env.REPORT_DAILY_LIMIT ?? 20);

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { placeId?: unknown; instagram?: unknown } | null;
  const placeId = typeof body?.placeId === "string" ? body.placeId : "";
  const instagram = typeof body?.instagram === "string" ? body.instagram.slice(0, 100) : undefined;
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) {
    return Response.json({ error: "Escolha um restaurante da lista." }, { status: 400 });
  }
  const ip = clientIp(req);
  // Limite por IP e teto diário: só contam quando o relatório precisa ser gerado (não vale para o cache de hoje).
  const allowed = () => allow(`report:${ip}`, 5, 3_600_000) && allow("report:all", DAILY, 86_400_000);

  // Uma linha JSON por evento: a tela de espera mostra o agente trabalhando em tempo real.
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // Se a pessoa sair da tela no meio, o relatório termina mesmo assim e fica no cache do dia.
      const emit = (e: ProgressEvent) => {
        try {
          controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
        } catch {
          // conexão fechada pelo navegador
        }
      };
      try {
        await runReport(placeId, instagram, emit, allowed);
      } catch (e) {
        console.error("report", e);
        emit({ type: "error", message: "Não foi possível montar o relatório agora. Tente de novo em alguns minutos." });
      }
      try {
        controller.close();
      } catch {
        // já fechada
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
