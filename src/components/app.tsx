"use client";

import Image from "next/image";
import { useState } from "react";
import type { Report } from "@/lib/types";
import { ReportView } from "./report-view";
import { Search, type Suggestion } from "./search";

type State =
  | { kind: "idle" }
  | { kind: "loading"; name: string }
  | { kind: "error"; message: string }
  | { kind: "done"; report: Report };

// Sublinhado à mão, o mesmo traço do site do Remy.
function Underline() {
  return (
    <svg className="underline" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      <path d="M1.2 6.6C14 4.4 38 3 68 3.5C84 3.8 94 4.2 98.9 3.6C99.8 4.8 99.3 6.7 97.4 7.2C87 6.5 70 6.9 50 7.4C30 7.9 14 8.6 2.6 9C0.9 8.7 0.6 7.4 1.2 6.6Z" />
    </svg>
  );
}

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

  const idle = state.kind === "idle";

  return (
    <>
      <section className={idle ? "hero" : "hero hero-compact"}>
        <header className="nav">
          <div className="nav-brand">
            <Image src="/brand/logo-wordmark-blue.png" alt="Remy" width={79} height={26} priority />
            <span className="nav-label">Raio-x de presença digital</span>
          </div>
          <a className="btn btn-primary" href="https://www.remy.app.br" target="_blank" rel="noopener noreferrer">
            Conhecer o Remy
          </a>
        </header>

        <div className="hero-body">
          {idle && (
            <>
              <p className="script">Presença digital para restaurantes</p>
              <h1>
                Como seu restaurante{" "}
                <span className="marked">
                  aparece
                  <Underline />
                </span>{" "}
                para quem ainda não o conhece
              </h1>
              <p className="lead">
                Digite o nome e escolha na lista do Google. O raio-x lê o perfil e as avaliações, dá uma nota explicada e
                mostra as 3 ações que mais trazem cliente novo.
              </p>
            </>
          )}
          <Search onPick={pick} disabled={state.kind === "loading"} compact={!idle} />
        </div>
      </section>

      <main className="wrap">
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

        {idle && (
          <ol className="steps" aria-label="Como funciona">
            <li className="card">
              <span className="num step-n">1</span>
              <h2>Escolha na lista do Google</h2>
              <p className="muted">O mesmo cadastro que aparece no Maps para quem procura um lugar para comer.</p>
            </li>
            <li className="card">
              <span className="num step-n">2</span>
              <h2>Veja a nota explicada</h2>
              <p className="muted">Reputação, volume de avaliações, perfil completo e atividade, cada um com a fonte.</p>
            </li>
            <li className="card">
              <span className="num step-n">3</span>
              <h2>Comece pelas 3 ações</h2>
              <p className="muted">O que fazer primeiro, com impacto e esforço, a partir do que os clientes falam.</p>
            </li>
          </ol>
        )}

        {state.kind === "done" && <ReportView report={state.report} />}
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <Image src="/brand/logo-wordmark-blue.png" alt="Remy" width={61} height={20} />
          <p>Dados do Google Places API. Análise das avaliações feita por IA, com fonte em cada item.</p>
        </div>
      </footer>
    </>
  );
}
