"use client";

import { useEffect, useRef, useState } from "react";
import { compareSummaries } from "@/lib/metrics";
import type { Evidence, HistoryEntry, Level, Report, Review } from "@/lib/types";

// Apresentação do relatório: um assunto por tela, letra grande, botões grandes e linguagem simples.
// Pensada para quem não quer ler um painel cheio de números de uma vez.

const IMPACT: Record<Level, string> = { alto: "Faz muita diferença", medio: "Faz diferença", baixo: "Ajuda um pouco" };
const EFFORT: Record<Level, string> = { alto: "Dá mais trabalho", medio: "Leva algumas horas", baixo: "Rápido de fazer" };
const date = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });

function verdict(n: number) {
  if (n >= 80) return "Presença forte. O trabalho agora é manter.";
  if (n >= 60) return "Boa base, mas alguns pontos estão custando clientes novos.";
  if (n >= 40) return "Quem procura encontra pouco motivo para escolher o seu restaurante.";
  return "A presença na internet está trabalhando contra o restaurante.";
}

/** "De onde vem isso?": a fonte de cada afirmação da tela, em palavras. */
function Origin({ ids, byId }: { ids: string[]; byId: Map<string, Evidence> }) {
  const items = ids.map((id) => byId.get(id)).filter((e): e is Evidence => Boolean(e));
  if (items.length === 0) return null;
  return (
    <details className="origin">
      <summary>De onde vem isso?</summary>
      <ul>
        {items.map((e) => (
          <li key={e.id}>
            <strong>{e.label}:</strong> {e.value.length > 220 ? `${e.value.slice(0, 220)}…` : e.value}
            <span className="origin-src">
              {e.source}
              {e.url && (
                <>
                  {" · "}
                  <a href={e.url} target="_blank" rel="noopener noreferrer" className="link">
                    abrir
                  </a>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function CopyButton({ text, label = "Copiar texto" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-big btn-outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2500);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? "Copiado" : label}
    </button>
  );
}

function Replies({ items, reviews }: { items: Report["kit"]["respostas"]; reviews: Map<string, Review> }) {
  const [i, setI] = useState(0);
  const r = items[i];
  const rev = reviews.get(r.avaliacao);
  return (
    <div className="reply">
      {items.length > 1 && (
        <p className="deck-kicker">
          Resposta {i + 1} de {items.length}
        </p>
      )}
      {rev && (
        <blockquote className="reply-quote">
          <p>“{rev.text}”</p>
          <footer>
            {rev.author} · {rev.rating} de 5 estrelas
          </footer>
        </blockquote>
      )}
      <p className="reply-label">Sugestão de resposta</p>
      <p className="ready-text">{r.texto}</p>
      <div className="deck-row">
        <CopyButton text={r.texto} label="Copiar resposta" />
        {items.length > 1 && (
          <button type="button" className="btn-big btn-outline" onClick={() => setI((i + 1) % items.length)}>
            Ver a próxima resposta
          </button>
        )}
      </div>
    </div>
  );
}

export function InstagramAsk({ name, onSubmit, note }: { name: string; onSubmit: (h: string) => void; note?: string }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="ig-ask"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSubmit(value.trim());
      }}
    >
      <p className="deck-lead">
        {note ?? `Não encontramos o Instagram de ${name} no Google nem no site.`} Informe o @ para ver uma análise mais completa: frequência de posts e link na bio.
      </p>
      <label htmlFor="ig-ask" className="deck-label">
        Instagram do restaurante
      </label>
      <div className="deck-row">
        <input id="ig-ask" className="deck-input" placeholder="@seurestaurante" autoComplete="off" spellCheck={false} value={value} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" className="btn-big btn-solid" disabled={!value.trim()}>
          Completar com o Instagram
        </button>
      </div>
      <p className="muted">Só a parte do Instagram é lida de novo. O resto do raio-x de hoje é reaproveitado.</p>
    </form>
  );
}

type Slide = { id: string; nav: string; body: React.ReactNode };

type Props = {
  report: Report;
  history: HistoryEntry[];
  historyEnabled: boolean;
  onInstagram: (handle: string) => void;
  onFull: () => void;
};

export function Presentation({ report, history, historyEnabled, onInstagram, onFull }: Props) {
  const { place, score, evidence, reviews, analysis, fullReviews, instagram, aiSearch, neighbors, kit } = report;
  const allReviews = [...reviews, ...fullReviews.items];
  const byId = new Map<string, Evidence>([...evidence, ...allReviews].map((e) => [e.id, e]));
  const reviewById = new Map(allReviews.map((r) => [r.id, r]));
  const measured = score.dimensions.filter((d) => d.score != null);
  const best = [...measured].sort((a, b) => b.score! - a.score!)[0];
  const worst = [...measured].sort((a, b) => a.score! - b.score!)[0];

  const slides: Slide[] = [];

  slides.push({
    id: "nota",
    nav: "Sua nota",
    body: (
      <>
        <h2 className="deck-title">A nota de {place.name}</h2>
        <p className="deck-score">
          <span className="num">{score.overall}</span>
          <span className="deck-of">de 100</span>
        </p>
        <p className="deck-lead">{verdict(score.overall)}</p>
        <div className="deck-pair">
          <div className="deck-box">
            <p className="deck-label">Ponto mais forte</p>
            <p className="deck-big">{best.label}</p>
            <p className="muted">Nota {best.score} de 100</p>
          </div>
          <div className="deck-box deck-box-warn">
            <p className="deck-label">O que mais puxa a nota para baixo</p>
            <p className="deck-big">{worst.label}</p>
            <p className="muted">Nota {worst.score} de 100</p>
          </div>
        </div>
        <details className="origin">
          <summary>Como a nota é calculada</summary>
          <ul>
            {score.dimensions.map((d) => (
              <li key={d.id}>
                <strong>
                  {d.label}: {d.score == null ? "não medido" : `${d.score} de 100`}.
                </strong>{" "}
                {d.explanation}
              </li>
            ))}
            <li>A nota geral é a média dessas partes, cada uma com um peso. Partes não medidas ficam de fora. A conta é feita pelo raio-x, não pela IA.</li>
          </ul>
        </details>
      </>
    ),
  });

  analysis.acoes.forEach((a, i) => {
    slides.push({
      id: `acao-${i + 1}`,
      nav: `Ação ${i + 1}`,
      body: (
        <>
          <p className="deck-kicker">{i === 0 ? "Sugestão do Remy · comece por aqui" : `Sugestão do Remy · ação ${i + 1} de ${analysis.acoes.length}`}</p>
          <h2 className="deck-title">{a.titulo}</h2>
          <p className="deck-lead">{a.oQueFazer}</p>
          <div className="deck-pair">
            <div className="deck-box">
              <p className="deck-label">Resultado</p>
              <p className="deck-big">{IMPACT[a.impacto]}</p>
            </div>
            <div className="deck-box">
              <p className="deck-label">Trabalho</p>
              <p className="deck-big">{EFFORT[a.esforco]}</p>
            </div>
          </div>
          <p className="deck-why">
            <strong>Por que agora: </strong>
            {a.porQueTop3}
          </p>
          <Origin ids={a.evidencias} byId={byId} />
        </>
      ),
    });
  });

  if (analysis.elogios.length || analysis.reclamacoes.length) {
    slides.push({
      id: "clientes",
      nav: "O que dizem",
      body: (
        <>
          <h2 className="deck-title">O que os clientes falam</h2>
          <div className="deck-pair">
            <div className="deck-box">
              <p className="deck-label">Elogiam</p>
              <ul className="deck-list">
                {analysis.elogios.slice(0, 3).map((t) => (
                  <li key={t.tema}>
                    <strong>{t.tema}.</strong> {t.resumo}
                  </li>
                ))}
                {analysis.elogios.length === 0 && <li className="muted">Nenhum elogio que se repete.</li>}
              </ul>
            </div>
            <div className="deck-box deck-box-warn">
              <p className="deck-label">Reclamam</p>
              <ul className="deck-list">
                {analysis.reclamacoes.slice(0, 3).map((t) => (
                  <li key={t.tema}>
                    <strong>{t.tema}.</strong> {t.resumo}
                  </li>
                ))}
                {analysis.reclamacoes.length === 0 && <li className="muted">Nenhuma reclamação nas avaliações lidas.</li>}
              </ul>
            </div>
          </div>
          <Origin ids={[...new Set([...analysis.elogios, ...analysis.reclamacoes].flatMap((t) => t.avaliacoes))].slice(0, 8)} byId={byId} />
        </>
      ),
    });
  }

  if (fullReviews.status === "ok") {
    const pct = Math.round((fullReviews.answered / fullReviews.read) * 100);
    slides.push({
      id: "respostas",
      nav: "Respostas",
      body: (
        <>
          <h2 className="deck-title">Você responde às avaliações?</h2>
          <p className="deck-score">
            <span className="num">{pct}%</span>
          </p>
          <p className="deck-lead">
            das {fullReviews.read} avaliações mais recentes têm resposta do dono.
            {fullReviews.negativeUnanswered > 0
              ? ` ${fullReviews.negativeUnanswered} avaliação(ões) com 3 estrelas ou menos estão sem resposta. Quem chega lê essas primeiro.`
              : " Nenhuma avaliação ruim está sem resposta."}
          </p>
          <Origin ids={["T0"]} byId={byId} />
        </>
      ),
    });
  }

  if (kit.respostas.length) {
    slides.push({
      id: "prontas",
      nav: "Respostas prontas",
      body: (
        <>
          <h2 className="deck-title">Respostas prontas para as piores avaliações</h2>
          <Replies items={kit.respostas} reviews={reviewById} />
        </>
      ),
    });
  }

  if (aiSearch.status === "ok" && aiSearch.questions.length) {
    const hits = aiSearch.questions.filter((q) => q.appeared).length;
    const q = aiSearch.questions[0];
    slides.push({
      id: "ia",
      nav: "Busca por IA",
      body: (
        <>
          <h2 className="deck-title">Quando perguntam a uma IA, o seu restaurante aparece?</h2>
          <p className={hits ? "deck-answer deck-answer-ok" : "deck-answer deck-answer-bad"}>
            {hits === aiSearch.questions.length ? "Sim, em todas as perguntas." : hits ? `Em ${hits} de ${aiSearch.questions.length} perguntas.` : "Não apareceu."}
          </p>
          <p className="deck-lead">
            O raio-x perguntou a uma IA, como faria um cliente: <em>“{q.question}”</em>
          </p>
          {q.places.length > 0 && (
            <div className="deck-box">
              <p className="deck-label">A IA indicou</p>
              <ul className="deck-list deck-list-plain">
                {q.places.slice(0, 5).map((pl) => (
                  <li key={pl}>{pl}</li>
                ))}
              </ul>
            </div>
          )}
          <Origin ids={aiSearch.questions.map((x) => x.id)} byId={byId} />
        </>
      ),
    });
  }

  if (neighbors.status === "ok" && neighbors.items.length) {
    const rows = [{ name: place.name, value: neighbors.self ?? 0, self: true }, ...neighbors.items.map((v) => ({ name: v.name, value: v.comparable, self: false }))].sort((a, b) => b.value - a.value);
    const ahead = neighbors.items.filter((v) => (neighbors.self ?? 0) > v.comparable).length;
    slides.push({
      id: "vizinhos",
      nav: "Vizinhos",
      body: (
        <>
          <h2 className="deck-title">Como você se compara aos vizinhos</h2>
          <p className="deck-lead">
            {ahead === neighbors.items.length
              ? "Você está à frente dos lugares parecidos mais populares por perto."
              : ahead === 0
                ? "Os lugares parecidos mais populares por perto estão à sua frente."
                : `Você está à frente de ${ahead} dos ${neighbors.items.length} lugares parecidos mais populares por perto.`}
          </p>
          <ol className="bars">
            {rows.map((r) => (
              <li key={r.name} className={r.self ? "bar-self" : undefined}>
                <span className="bar-name">
                  {r.name}
                  {r.self && " (você)"}
                </span>
                <span className="bar-track">
                  <span style={{ width: `${r.value}%` }} />
                </span>
                <span className="num bar-value">{r.value}</span>
              </li>
            ))}
          </ol>
          <p className="muted">Nota de 0 a 100 com nota no Google, número de avaliações e perfil completo, medidos igual para todos.</p>
          <Origin ids={["V0", ...neighbors.items.map((v) => v.id)]} byId={byId} />
        </>
      ),
    });
  }

  slides.push({
    id: "instagram",
    nav: "Instagram",
    body: (
      <>
        <h2 className="deck-title">Instagram</h2>
        {instagram.status === "ok" ? (
          <>
            <p className="deck-lead">
              <a href={instagram.url} target="_blank" rel="noopener noreferrer" className="link">
                @{instagram.handle}
              </a>
              {instagram.foundIn === "site" && " (encontrado no site do restaurante)"}
            </p>
            <div className="deck-trio">
              <div className="deck-box">
                <p className="deck-label">Posts nos últimos 30 dias</p>
                <p className="deck-big num">{instagram.posts30d}</p>
              </div>
              <div className="deck-box">
                <p className="deck-label">Último post</p>
                <p className="deck-big">{instagram.lastPostDays == null ? "Nenhum" : instagram.lastPostDays === 0 ? "Hoje" : `Há ${instagram.lastPostDays} dias`}</p>
              </div>
              <div className={instagram.externalUrl ? "deck-box" : "deck-box deck-box-warn"}>
                <p className="deck-label">Link na bio</p>
                <p className="deck-big">{instagram.externalUrl ? "Tem" : "Não tem"}</p>
              </div>
            </div>
            <Origin ids={["I2", "I3", "I4", "I5"]} byId={byId} />
          </>
        ) : instagram.status === "off" && instagram.handle ? (
          <p className="deck-lead">
            Encontramos o perfil{" "}
            <a href={instagram.url} target="_blank" rel="noopener noreferrer" className="link">
              @{instagram.handle}
            </a>
            , mas a leitura do Instagram ainda não está ligada neste site.
          </p>
        ) : (
          <InstagramAsk name={place.name} onSubmit={onInstagram} note={instagram.handle ? instagram.message : undefined} />
        )}
      </>
    ),
  });

  if (kit.bio || kit.post) {
    slides.push({
      id: "textos",
      nav: "Bio e post",
      body: (
        <>
          <h2 className="deck-title">Textos prontos para o Instagram</h2>
          {kit.bio && (
            <div className="deck-box">
              <p className="deck-label">Sugestão de bio</p>
              <p className="ready-text">{kit.bio.texto}</p>
              <CopyButton text={kit.bio.texto} label="Copiar bio" />
            </div>
          )}
          {kit.post && (
            <div className="deck-box">
              <p className="deck-label">Um post para esta semana</p>
              <p className="ready-text">{kit.post.legenda}</p>
              <p className="muted">
                <strong>O que fotografar:</strong> {kit.post.foto}
              </p>
              <CopyButton text={kit.post.legenda} label="Copiar legenda" />
            </div>
          )}
          <Origin ids={[...(kit.bio?.evidencias ?? []), ...(kit.post?.evidencias ?? [])].filter((v, i, a) => a.indexOf(v) === i)} byId={byId} />
        </>
      ),
    });
  }

  const [cur, prev] = history;
  const changes = cur && prev ? compareSummaries(prev.summary, cur.summary) : [];
  slides.push({
    id: "evolucao",
    nav: "Evolução",
    body: (
      <>
        <h2 className="deck-title">O que mudou desde a última vez</h2>
        {!historyEnabled ? (
          <p className="deck-lead">O histórico ainda não está ligado neste site. Quando estiver, dá para rodar de novo no mês que vem e ver o que melhorou.</p>
        ) : !prev ? (
          <p className="deck-lead">Este é o primeiro raio-x do restaurante. Volte no mês que vem e rode de novo para ver o que melhorou.</p>
        ) : changes.length === 0 ? (
          <p className="deck-lead">Nada mudou desde {date(prev.createdAt)}.</p>
        ) : (
          <>
            <p className="deck-lead">Comparando com o raio-x de {date(prev.createdAt)}:</p>
            <ul className="deck-changes">
              {changes.map((c) => (
                <li key={c.label} className={c.better ? "up" : "down"}>
                  <span className="deck-change-label">{c.label}</span>
                  <span className="num">
                    {c.before} → {c.after}
                  </span>
                  <span className="deck-change-tag">{c.better ? "Melhorou" : "Piorou"}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    ),
  });

  const [index, setIndex] = useState(0);
  const i = Math.min(index, slides.length - 1);
  const titleRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // Ao trocar de tela: volta ao topo e leva o foco para o conteúdo novo (leitor de tela anuncia).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    titleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    titleRef.current?.focus({ preventScroll: true });
  }, [i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "ArrowRight") setIndex((n) => Math.min(n + 1, slides.length - 1));
      if (e.key === "ArrowLeft") setIndex((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);

  const slide = slides[i];
  const next = slides[i + 1];
  const prevSlide = slides[i - 1];

  return (
    <section className="deck" aria-label={`Raio-x de ${place.name}`}>
      <nav className="deck-nav" aria-label="Assuntos do raio-x">
        <ol>
          {slides.map((s, n) => (
            <li key={s.id}>
              <button type="button" className={n === i ? "deck-chip current" : n < i ? "deck-chip seen" : "deck-chip"} aria-current={n === i ? "step" : undefined} onClick={() => setIndex(n)}>
                <span className="num">{n + 1}</span> {s.nav}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="card deck-card" ref={titleRef} tabIndex={-1} aria-live="polite">
        <p className="deck-step num">
          {i + 1} de {slides.length}
        </p>
        <div key={slide.id} className="deck-body">
          {slide.body}
        </div>
      </div>

      <div className="deck-controls">
        <button type="button" className="btn-big btn-outline" onClick={() => setIndex(i - 1)} disabled={!prevSlide}>
          Voltar
        </button>
        {next ? (
          <button type="button" className="btn-big btn-solid" onClick={() => setIndex(i + 1)}>
            Próximo: {next.nav}
          </button>
        ) : (
          <button type="button" className="btn-big btn-solid" onClick={onFull}>
            Ver relatório completo
          </button>
        )}
      </div>
      <p className="deck-full">
        <button type="button" className="linklike" onClick={onFull}>
          Prefere ver tudo de uma vez? Abrir o relatório completo
        </button>
      </p>
    </section>
  );
}
