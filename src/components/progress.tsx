"use client";

import { useEffect, useState } from "react";
import type { StepId } from "@/lib/types";

export type StepState = { status: "waiting" | "running" | "done" | "skipped" | "error"; detail?: string };

const STEPS: { id: StepId; label: string }[] = [
  { id: "perfil", label: "Perfil no Google" },
  { id: "avaliacoes", label: "Avaliações recentes e respostas do dono" },
  { id: "instagram", label: "Instagram" },
  { id: "vizinhos", label: "Vizinhos parecidos" },
  { id: "busca", label: "Busca por IA" },
  { id: "nota", label: "Nota geral" },
  { id: "analise", label: "O que os clientes falam e plano de ação" },
  { id: "kit", label: "Textos prontos" },
  { id: "historico", label: "Histórico" },
];

const MARK: Record<StepState["status"], string> = { waiting: "Na fila", running: "Trabalhando", done: "Pronto", skipped: "Não medido", error: "Falhou" };

function Icon({ status }: { status: StepState["status"] }) {
  if (status === "running") return <span className="spinner spinner-sm" aria-hidden="true" />;
  if (status === "done")
    return (
      <svg viewBox="0 0 20 20" className="step-icon step-icon-done" aria-hidden="true">
        <circle cx="10" cy="10" r="9" />
        <path d="M6 10.5l2.6 2.6L14 7.6" />
      </svg>
    );
  if (status === "waiting") return <span className="step-dot" aria-hidden="true" />;
  return (
    <svg viewBox="0 0 20 20" className={`step-icon step-icon-${status}`} aria-hidden="true">
      <circle cx="10" cy="10" r="9" />
      <path d="M6.5 10h7" />
    </svg>
  );
}

export function Progress({ name, steps }: { name: string; steps: Partial<Record<StepId, StepState>> }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const doneCount = STEPS.filter((s) => ["done", "skipped", "error"].includes(steps[s.id]?.status ?? "")).length;

  return (
    <section className="card agent" aria-live="polite" aria-labelledby="agente">
      <div className="agent-head">
        <div>
          <h2 id="agente">Montando o raio-x de {name}</h2>
          <p className="muted">O agente consulta cada fonte e anota o que encontrou. Costuma levar até um minuto e meio.</p>
        </div>
        <p className="agent-count">
          <span className="num">
            {doneCount}/{STEPS.length}
          </span>
          <span className="num muted">{seconds}s</span>
        </p>
      </div>
      <div className="agent-bar" role="progressbar" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={doneCount} aria-label="Etapas concluídas">
        <span style={{ width: `${(doneCount / STEPS.length) * 100}%` }} />
      </div>
      <ol className="agent-steps">
        {STEPS.map((s) => {
          const st = steps[s.id] ?? { status: "waiting" as const };
          return (
            <li key={s.id} className={`agent-step agent-${st.status}`}>
              <Icon status={st.status} />
              <div>
                <p className="agent-label">
                  {s.label} <span className="agent-mark">{MARK[st.status]}</span>
                </p>
                {st.detail && <p className="agent-detail">{st.detail}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
