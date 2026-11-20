"use client";

import { useState } from "react";
import type { Report } from "@/lib/types";
import { ReportView } from "./report-view";
import { Search, type Suggestion } from "./search";

type State =
  | { kind: "idle" }
  | { kind: "loading"; name: string }
  | { kind: "error"; message: string }
  | { kind: "done"; report: Report };

export function App() {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick(s: Suggestion) {
    setState({ kind: "loading", name: s.main });
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: s.placeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Não foi possível montar o relatório.");
      setState({ kind: "done", report: data as Report });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : "Não foi possível montar o relatório." });
    }
  }

  const busy = state.kind === "loading";

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <span className="brand">Remy</span>
          <span className="topbar-label">Raio-x de presença digital</span>
        </div>
      </header>

      <main className="wrap">
        <section className={state.kind === "idle" ? "intro intro-full" : "intro"}>
          {state.kind === "idle" && (
            <>
              <h1>Como seu restaurante aparece para quem ainda não o conhece</h1>
              <p className="lead">
                Digite o nome e escolha na lista do Google. O raio-x lê o perfil e as avaliações, dá uma nota explicada e
                mostra as 3 ações que mais trazem cliente novo.
              </p>
            </>
          )}
          <Search onPick={pick} disabled={busy} compact={state.kind !== "idle"} />
        </section>

        {state.kind === "loading" && (
          <div className="card status" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <div>
              <p className="status-title">Montando o raio-x de {state.name}</p>
              <p className="muted">Buscando o perfil no Google e lendo as avaliações. Costuma levar menos de um minuto.</p>
            </div>
          </div>
        )}

        {state.kind === "error" && (
          <div className="card status status-error" role="alert">
            <div>
              <p className="status-title">{state.message}</p>
              <p className="muted">Nenhum dado foi inventado para preencher o espaço. Escolha o restaurante de novo para tentar.</p>
            </div>
          </div>
        )}

        {state.kind === "done" && <ReportView report={state.report} />}
      </main>

      <footer className="wrap footer">
        <p className="muted">Dados do Google Places API. Análise das avaliações feita por IA, com fonte em cada item.</p>
      </footer>
    </>
  );
}
