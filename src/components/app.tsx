"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { HistoryEntry, ProgressEvent, Report, StepId } from "@/lib/types";
import { Presentation } from "./presentation";
import { Progress, type StepState } from "./progress";
import { Search, type Suggestion } from "./search";

type State =
  | { kind: "idle" }
  | { kind: "loading"; name: string; steps: Partial<Record<StepId, StepState>> }
  | { kind: "error"; message: string }
  | { kind: "done"; report: Report; history: HistoryEntry[]; historyEnabled: boolean; cached: boolean };

type Done = Extract<State, { kind: "done" }>;

// Recarregar a página não perde o raio-x: o endereço guarda o lugar (?lugar=) e a aba guarda o resultado
// de hoje (sessionStorage). Sem o resultado na aba, o servidor devolve o do cache do dia, sem gastar API.
const SAVED = "raiox:ultimo";
const today = () => new Date().toLocaleDateString("pt-BR");
type Saved = { day: string; place: Suggestion; done: Omit<Done, "kind"> };

function save(place: Suggestion, done: Done) {
  try {
    const { report, history, historyEnabled, cached } = done;
    sessionStorage.setItem(SAVED, JSON.stringify({ day: today(), place, done: { report, history, historyEnabled, cached } } satisfies Saved));
  } catch {
    // aba sem armazenamento (modo privado etc.): recarregar pede de novo ao servidor
  }
  const url = new URL(window.location.href);
  url.searchParams.set("lugar", place.placeId);
  url.searchParams.set("nome", place.main);
  window.history.replaceState(null, "", url);
}

function forget() {
  try {
    sessionStorage.removeItem(SAVED);
  } catch {}
  window.history.replaceState(null, "", window.location.pathname);
}

function restore(placeId: string): Saved | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SAVED) ?? "null") as Saved | null;
    return s && s.place.placeId === placeId && s.day === today() ? s : null;
  } catch {
    return null;
  }
}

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
  const [current, setCurrent] = useState<Suggestion | null>(null);
  const [searchKey, setSearchKey] = useState(0); // trocar a chave limpa o campo de busca
  const request = useRef<AbortController | null>(null);

  // Clicar no logo volta para a tela inicial. Se um raio-x estiver carregando, para de ler o resultado:
  // o servidor termina e guarda no cache do dia, então reabrir o mesmo restaurante sai de graça.
  function goHome() {
    request.current?.abort();
    forget();
    setState({ kind: "idle" });
    setCurrent(null);
    setSearchKey((k) => k + 1);
    window.scrollTo({ top: 0 });
  }

  // O Instagram é procurado sozinho; o dono só informa o @ quando o raio-x não acha.
  async function pick(s: Suggestion, instagram?: string) {
    setCurrent(s);
    setState({ kind: "loading", name: s.main, steps: {} });
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    try {
      const res = await fetch("/api/report", {
        signal: ctrl.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: s.placeId, instagram }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Não foi possível montar o relatório.");
      }
      // Lê os eventos do agente, um por linha, conforme chegam.
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as ProgressEvent;
          if (e.type === "step") {
            setState((st) => (st.kind === "loading" ? { ...st, steps: { ...st.steps, [e.step]: { status: e.status, detail: e.detail } } } : st));
          } else if (e.type === "done") {
            const done: Done = { kind: "done", report: e.report, history: e.history, historyEnabled: e.historyEnabled, cached: e.cached };
            setState(done);
            save(s, done);
            return;
          } else {
            throw new Error(e.message);
          }
        }
      }
      throw new Error("A conexão caiu antes do fim. Tente de novo.");
    } catch (e) {
      if (ctrl.signal.aborted) return; // a pessoa saiu (voltou para a tela inicial ou escolheu outro)
      setState({ kind: "error", message: e instanceof Error ? e.message : "Não foi possível montar o relatório." });
    }
  }

  // Ao abrir com ?lugar= no endereço (recarregou ou abriu um link): volta o raio-x da aba ou pede ao servidor.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const placeId = params.get("lugar");
    if (!placeId || !/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) return;
    const saved = restore(placeId);
    const place = saved?.place ?? { placeId, main: params.get("nome") ?? "", secondary: "" };
    setCurrent(place); // eslint-disable-line react-hooks/set-state-in-effect -- restaura o que o navegador guardou, só existe depois de montar
    setSearchKey((k) => k + 1);
    if (saved) setState({ kind: "done", ...saved.done });
    else void pick(place);
  }, []); // só ao abrir a página

  const idle = state.kind === "idle";

  return (
    <>
      <section className={idle ? "hero" : "hero hero-compact"}>
        <header className="nav">
          <button type="button" className="nav-brand" onClick={goHome} aria-label="Voltar para o início do raio-x de presença digital do Remy">
            <Image src="/brand/logo-wordmark-blue.png" alt="" width={79} height={26} priority />
            <span className="nav-label">Raio-x de presença digital</span>
          </button>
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
          <Search key={searchKey} initial={current?.main} onPick={(s) => pick(s)} disabled={state.kind === "loading"} compact={!idle} />
        </div>
      </section>

      {/* main na largura toda: recorta o card que sai pelo lado na animação sem cortá-lo na borda da coluna */}
      <main>
        <div className="wrap">
        {state.kind === "loading" && <Progress name={state.name} steps={state.steps} />}

        {state.kind === "error" && (
          <div className="card status status-error" role="alert">
            <div>
              <p className="status-title">{state.message}</p>
              <p className="muted">Nenhum dado foi inventado para preencher o espaço. Escolha o lugar na lista de novo para tentar outra vez.</p>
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
              <p className="muted">Reputação, volume de avaliações, perfil completo e atividade, cada parte com a sua fonte.</p>
            </li>
            <li className="card">
              <span className="num step-n">3</span>
              <h2>Comece pelas 3 ações</h2>
              <p className="muted">O que fazer primeiro, com impacto e esforço, a partir do que os clientes falam.</p>
            </li>
          </ol>
        )}

        {state.kind === "done" && (
          <Presentation
            report={state.report}
            history={state.history}
            historyEnabled={state.historyEnabled}
            onInstagram={(h) => current && pick(current, h)}
          />
        )}
        </div>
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
