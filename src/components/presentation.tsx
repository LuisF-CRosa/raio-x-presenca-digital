"use client";

import { useEffect, useRef, useState } from "react";
import { compareSummaries, timeline } from "@/lib/metrics";
import type { Evidence, HistoryEntry, Level, Report, Review } from "@/lib/types";
import { BarChart } from "./bar-chart";

// Apresentação do relatório: um assunto por tela, letra grande, botões grandes e linguagem simples.
// Pensada para quem não quer ler um painel cheio de números de uma vez.

const IMPACT: Record<Level, string> = { alto: "Faz muita diferença", medio: "Faz diferença", baixo: "Ajuda um pouco" };
const EFFORT: Record<Level, string> = { alto: "Dá mais trabalho", medio: "Leva algumas horas", baixo: "Rápido de fazer" };
const date = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });

function verdict(n: number) {
  if (n >= 80) return "Presença forte. O trabalho agora é manter.";
  if (n >= 60) return "Boa base, mas alguns pontos estão custando clientes novos.";
  if (n >= 40) return "Quem procura encontra poucos motivos para escolher o seu negócio.";
  return "A presença na internet está trabalhando contra o seu negócio.";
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

function Replies({ items, reviews, mapsUrl }: { items: Report["kit"]["respostas"]; reviews: Map<string, Review>; mapsUrl?: string }) {
  // dir: para que lado a pessoa foi, para a sugestão entrar deslizando do lado certo
  const [nav, setNav] = useState<{ i: number; dir: "next" | "prev" | null }>({ i: 0, dir: null });
  const top = useRef<HTMLDivElement>(null);
  const n = items.length;
  const r = items[nav.i];
  const rev = reviews.get(r.avaliacao);

  const go = (dir: "next" | "prev") => {
    setNav({ i: (nav.i + (dir === "next" ? 1 : -1) + n) % n, dir });
    // os botões ficam embaixo: ao trocar, a tela sobe até o começo da nova mensagem
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="reply" ref={top}>
      {n > 1 && (
        <p className="deck-kicker num" aria-live="polite">
          Resposta {nav.i + 1} de {n}
        </p>
      )}
      {/* a chave troca a cada sugestão: o bloco entra deslizando e o botão "Copiado" volta ao normal */}
      <div key={nav.i} className={nav.dir ? `reply-body reply-from-${nav.dir}` : "reply-body"}>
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
          <CopyButton text={r.texto} label="1. Copiar resposta" />
          {(rev?.url ?? mapsUrl) && (
            <a className="btn-big btn-solid" href={rev?.url ?? mapsUrl} target="_blank" rel="noopener noreferrer">
              2. Abrir a avaliação no Google
            </a>
          )}
        </div>
      </div>
      {n > 1 && (
        <div className="reply-nav">
          <button type="button" className="btn-big btn-outline reply-step" onClick={() => go("prev")} aria-label="Resposta anterior">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <span className="long">Resposta anterior</span>
            <span className="short">Anterior</span>
          </button>
          <button type="button" className="btn-big btn-outline reply-step" onClick={() => go("next")} aria-label="Próxima resposta">
            <span className="long">Próxima resposta</span>
            <span className="short">Próxima</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <p className="reply-count num">
            {nav.i + 1} de {n}
          </p>
        </div>
      )}
      <p className="muted">Copie a resposta, abra a avaliação e cole no campo “Responder”. Para responder, entre com a conta Google do restaurante.</p>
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
        {note ?? `O raio-x não achou o Instagram de ${name} no Google nem no site.`} Informe o @ para ver uma análise mais completa: frequência de posts e link na bio.
      </p>
      <label htmlFor="ig-ask" className="deck-label">
        Instagram do lugar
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
};

export function Presentation({ report, history, historyEnabled, onInstagram }: Props) {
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

  if (analysis.acoes.length) {
    slides.push({
      id: "acoes",
      nav: "Plano de ação",
      body: (
        <>
          <p className="deck-kicker">Sugestão do Remy</p>
          <h2 className="deck-title">{analysis.acoes.length === 1 ? "O que fazer primeiro" : `${analysis.acoes.length} ações, na ordem para fazer`}</h2>
          <ol className="actions">
            {analysis.acoes.map((a, i) => (
              <li key={a.titulo} className="action">
                <span className="action-n num" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="action-body">
                  <h3 className="action-title">{a.titulo}</h3>
                  <p>{a.oQueFazer}</p>
                  <p className="action-tags">
                    <span className="tag-soft">
                      <span className="tag-k">Resultado:</span> {IMPACT[a.impacto]}
                    </span>
                    <span className="tag-soft">
                      <span className="tag-k">Trabalho:</span> {EFFORT[a.esforco]}
                    </span>
                  </p>
                  <p className="action-why">
                    <strong>Por que está aqui: </strong>
                    {a.porQueTop3}
                  </p>
                  <Origin ids={a.evidencias} byId={byId} />
                </div>
              </li>
            ))}
          </ol>
          {analysis.avisos.map((t) => (
            <p key={t} className="muted">
              {t}
            </p>
          ))}
        </>
      ),
    });
  }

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

  if (fullReviews.status === "ok" || kit.respostas.length) {
    const ok = fullReviews.status === "ok";
    const pct = ok ? Math.round((fullReviews.answered / fullReviews.read) * 100) : 0;
    const truncated = fullReviews.total == null || fullReviews.read < fullReviews.total;
    const perPeriod = ok ? timeline(fullReviews.items.map((r) => ({ date: r.publishTime, part: r.answered })), truncated) : null;
    slides.push({
      id: "avaliacoes",
      nav: "Avaliações",
      body: (
        <>
          <h2 className="deck-title">Avaliações no Google e as suas respostas</h2>
          {ok && (
            <>
              <div className="deck-trio">
                <div className="deck-box">
                  <p className="deck-label">Com resposta sua</p>
                  <p className="deck-big num">{pct}%</p>
                  <p className="muted">das {fullReviews.read} mais recentes</p>
                </div>
                <div className={fullReviews.negativeUnanswered ? "deck-box deck-box-warn" : "deck-box"}>
                  <p className="deck-label">Ruins sem resposta</p>
                  <p className="deck-big num">{fullReviews.negativeUnanswered}</p>
                  <p className="muted">com 3 estrelas ou menos</p>
                </div>
                <div className="deck-box">
                  <p className="deck-label">Total no Google</p>
                  <p className="deck-big num">{fullReviews.total ?? fullReviews.read}</p>
                  <p className="muted">avaliações</p>
                </div>
              </div>
              {perPeriod && (
                <section className="deck-section">
                  <h3 className="deck-subtitle">Avaliações recebidas por {perPeriod.unit}</h3>
                  <p className="muted">Mostra o ritmo do passado: em que meses chegaram mais avaliações e quantas você respondeu.</p>
                  <BarChart
                    data={perPeriod}
                    noun="avaliações"
                    split={{ part: "Respondidas", rest: "Sem resposta" }}
                    caption={`Fonte: as ${fullReviews.read} avaliações mais recentes do Google Maps, lidas pela SerpApi.${truncated ? ` O ${perPeriod.unit === "mês" ? "mês" : "período"} mais antigo, lido só em parte, ficou de fora.` : ""}`}
                  />
                </section>
              )}
              <Origin ids={["T0"]} byId={byId} />
            </>
          )}
          {kit.respostas.length > 0 && (
            <section className="deck-section">
              <h3 className="deck-subtitle">Respostas prontas para as piores avaliações</h3>
              <Replies items={kit.respostas} reviews={reviewById} mapsUrl={place.mapsUrl} />
            </section>
          )}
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
          <h2 className="deck-title">Quando perguntam a uma IA, {place.name} aparece?</h2>
          <p className={hits ? "deck-answer deck-answer-ok" : "deck-answer deck-answer-bad"}>
            {hits === aiSearch.questions.length ? "Sim, em todas as perguntas." : hits ? `Em ${hits} de ${aiSearch.questions.length} perguntas.` : "Não apareceu."}
          </p>
          <p className="deck-lead">
            O raio-x perguntou a uma IA, como faria um cliente: “{q.question}”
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
          <p className="muted">Nota de 0 a 100 calculada com a nota no Google, o número de avaliações e o perfil completo, medidos do mesmo jeito para todos.</p>
          <Origin ids={["V0", ...neighbors.items.map((v) => v.id)]} byId={byId} />
        </>
      ),
    });
  }

  const igOk = instagram.status === "ok";
  const posts = igOk ? timeline((instagram.postDates ?? []).map((d) => ({ date: d })), (instagram.sampled ?? 0) >= 12) : null;
  slides.push({
    id: "instagram",
    nav: "Instagram",
    body: (
      <>
        <h2 className="deck-title">Instagram</h2>
        {igOk ? (
          <>
            <p className="deck-lead">
              <a href={instagram.url} target="_blank" rel="noopener noreferrer" className="link">
                @{instagram.handle}
              </a>
              {instagram.foundIn === "site" && " (encontrado no site do lugar)"}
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
            {posts && (
              <section className="deck-section">
                <h3 className="deck-subtitle">Posts por {posts.unit}</h3>
                <p className="muted">Mostra a frequência de postagens no passado, para ver quando o perfil ficou parado.</p>
                <BarChart
                  data={posts}
                  noun="posts"
                  caption={`Fonte: os ${instagram.sampled} posts mais recentes do perfil, lidos pela Apify.${(instagram.sampled ?? 0) >= 12 ? ` O ${posts.unit === "mês" ? "mês" : "período"} mais antigo, lido só em parte, ficou de fora.` : ""}`}
                />
              </section>
            )}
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
        {(kit.bio || kit.post) && (
          <section className="deck-section">
            <h3 className="deck-subtitle">Textos prontos para copiar</h3>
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
          </section>
        )}
      </>
    ),
  });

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
          <p className="deck-lead">Este é o primeiro raio-x deste lugar. Volte no mês que vem e rode de novo para ver o que melhorou.</p>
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

  // from = card que estava na frente; dir = para que lado a pessoa foi (define a animação)
  const cardKey = `raiox:card:${place.id}`;
  const [nav, setNav] = useState<{ index: number; from: number | null; dir: "next" | "prev" }>(() => {
    let index = 0;
    try {
      index = Number(sessionStorage.getItem(cardKey)) || 0; // volta ao card em que a pessoa estava ao recarregar
    } catch {}
    return { index, from: null, dir: "next" };
  });
  const N = slides.length;
  const i = Math.min(nav.index, N - 1);
  const deckRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Do último card, avançar volta ao primeiro (e do primeiro, voltar vai ao último).
  const go = (n: number, dir: "next" | "prev" = n > i ? "next" : "prev") => {
    const target = ((n % N) + N) % N;
    if (target !== i) setNav({ index: target, from: i, dir });
  };

  // Ao trocar de card: se a pessoa tinha rolado para baixo num card comprido, volta ao topo do carrossel.
  useEffect(() => {
    try {
      sessionStorage.setItem(cardKey, String(i));
    } catch {}
    if (first.current) {
      first.current = false;
      return;
    }
    const el = deckRef.current;
    if (!el) return;
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.querySelector<HTMLElement>(".deck-card.is-current")?.focus({ preventScroll: true });
  }, [i, cardKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "ArrowRight") go(i + 1, "next");
      if (e.key === "ArrowLeft") go(i - 1, "prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const next = slides[(i + 1) % N];
  const prevSlide = slides[(i - 1 + N) % N];

  /** Classe de cada card: posição no monte (0 = na frente, 1 e 2 = atrás) e a animação da troca. */
  const cardClass = (n: number) => {
    const pos = (n - i + N) % N;
    let c = `card deck-card pos-${pos > 2 ? "far" : pos}`;
    if (pos === 0) c += " is-current";
    if (nav.from === n) c += nav.dir === "next" ? " to-back" : " to-under"; // a da frente vai para o fundo do monte, ou fica logo atrás
    if (pos === 0 && nav.from !== null && nav.dir === "prev") c += " from-back"; // a do fundo volta para a frente
    return c;
  };

  const arrow = (side: "prev" | "next") => {
    const target = side === "next" ? next : prevSlide;
    return (
      <div className={`deck-arrow-wrap deck-arrow-${side}`}>
        <div className="deck-arrow-sticky">
        <button
          type="button"
          className="deck-arrow"
          onClick={() => go(side === "next" ? i + 1 : i - 1, side)}
          aria-label={`${side === "next" ? "Próximo" : "Anterior"}: ${target.nav}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={side === "next" ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
          </svg>
        </button>
        <span className="deck-arrow-label" aria-hidden="true">
          {side === "next" && i === N - 1 ? "Voltar ao início" : target.nav}
        </span>
        </div>
      </div>
    );
  };

  return (
    <section className="deck" ref={deckRef} aria-roledescription="carrossel" aria-label={`Raio-x de ${place.name}`}>
      <nav className="deck-nav" aria-label="Assuntos do raio-x">
        <ol>
          {slides.map((s, n) => (
            <li key={s.id}>
              <button type="button" className={n === i ? "deck-chip current" : n < i ? "deck-chip seen" : "deck-chip"} aria-current={n === i ? "step" : undefined} onClick={() => go(n)}>
                <span className="num">{n + 1}</span> {s.nav}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="deck-stage">
        <div
          className="deck-pile"
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            const t = touch.current;
            touch.current = null;
            if (!t) return;
            const dx = e.changedTouches[0].clientX - t.x;
            const dy = e.changedTouches[0].clientY - t.y;
            // só conta como deslizar se o gesto for claramente para o lado
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
              if (dx < 0) go(i + 1, "next");
              else go(i - 1, "prev");
            }
          }}
        >
          {slides.map((s, n) => {
            const current = n === i;
            return (
              <div
                key={s.id}
                className={cardClass(n)}
                tabIndex={current ? -1 : undefined}
                inert={!current}
                aria-hidden={!current}
                aria-roledescription="card"
                aria-label={`${n + 1} de ${N}: ${s.nav}`}
              >
                <div className="deck-card-inner">
                  <p className="deck-step num">
                    {n + 1} de {N}
                  </p>
                  <div className="deck-body">{s.body}</div>
                </div>
              </div>
            );
          })}
        </div>
        {/* no computador as setas ficam dos lados (display: contents); no celular, numa faixa presa embaixo */}
        <div className="deck-bar">
          {arrow("prev")}
          <p className="deck-counter" aria-hidden="true">
            <span className="num">
              {i + 1} de {N}
            </span>
            <strong>{slides[i].nav}</strong>
          </p>
          {arrow("next")}
        </div>
      </div>

      <div className="deck-dots" role="group" aria-label="Cards">
        {slides.map((s, n) => (
          <button key={s.id} type="button" className={n === i ? "deck-dot current" : "deck-dot"} aria-label={`Card ${n + 1}: ${s.nav}`} aria-current={n === i ? "true" : undefined} onClick={() => go(n)} />
        ))}
      </div>
    </section>
  );
}
