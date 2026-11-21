"use client";

import { useState } from "react";
import { compareSummaries } from "@/lib/metrics";
import { effectiveWeight } from "@/lib/score";
import type { Evidence, HistoryEntry, Level, ModuleStatus, Report, Review, Theme } from "@/lib/types";
import { InstagramAsk } from "./presentation";

const LEVEL: Record<Level, string> = { alto: "Alto", medio: "Médio", baixo: "Baixo" };
const dec = (n?: number) => (n == null ? "sem nota" : n.toFixed(1).replace(".", ","));
const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};
const date = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

function verdict(n: number) {
  if (n >= 80) return "Presença forte. O trabalho agora é manter.";
  if (n >= 60) return "Boa base, com pontos que estão custando clientes novos.";
  if (n >= 40) return "Quem procura encontra pouco motivo para escolher este lugar.";
  return "A presença digital está trabalhando contra o restaurante.";
}

/** Abre o "ver todas" que esconde a fonte antes de rolar até ela. */
function reveal(id: string) {
  document.getElementById(`fonte-${id}`)?.closest("details")?.setAttribute("open", "");
}

function Sources({ ids, byId }: { ids: string[]; byId: Map<string, Evidence> }) {
  if (ids.length === 0) return null;
  return (
    <span className="sources">
      <span className="sources-label">Fonte</span>
      {ids.map((id) => (
        <a key={id} href={`#fonte-${id}`} className="chip" title={byId.get(id)?.label} onClick={() => reveal(id)}>
          {id}
        </a>
      ))}
    </span>
  );
}

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? "Copiado" : "Copiar texto"}
    </button>
  );
}

/** Mostra por que uma fonte não foi medida, em vez de esconder a seção. */
function Off({ m }: { m: ModuleStatus }) {
  return <p className="muted off">{m.message ?? "Não medido nesta rodada."}</p>;
}

function Themes({ title, items, empty, byId, tone }: { title: string; items: Theme[]; empty: string; byId: Map<string, Evidence>; tone: "good" | "bad" }) {
  return (
    <div className={`card themes themes-${tone}`}>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="theme-list">
          {items.map((t, i) => (
            <li key={i}>
              <p className="theme-name">{t.tema}</p>
              <p>{t.resumo}</p>
              <Sources ids={t.avaliacoes} byId={byId} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewItem({ r }: { r: Review }) {
  return (
    <li id={`fonte-${r.id}`}>
      <p className="review-head">
        <span className="chip chip-static">{r.id}</span>
        <span className="review-author">{r.author}</span>
        <span className="num">{r.rating} de 5</span>
        {r.relativeTime && <span className="muted">{r.relativeTime}</span>}
        {r.answered === false && <span className="tag tag-warn">Sem resposta</span>}
        {r.answered && <span className="tag tag-ok">Respondida</span>}
      </p>
      <p className="review-text">{r.text || "Avaliação sem texto."}</p>
      {r.ownerReply && <p className="owner-reply">Resposta do dono: {r.ownerReply}</p>}
      {r.url && (
        <a href={r.url} target="_blank" rel="noopener noreferrer" className="link small">
          Ver no Google
        </a>
      )}
    </li>
  );
}

function History({ history, enabled, cached }: { history: HistoryEntry[]; enabled: boolean; cached: boolean }) {
  if (!enabled) {
    return (
      <section className="card block" aria-labelledby="historico">
        <h3 id="historico">Histórico</h3>
        <p className="muted">O histórico ainda não está ligado neste site. Quando estiver, cada rodada fica guardada para comparar com o mês seguinte.</p>
      </section>
    );
  }
  const [cur, prev] = history;
  const changes = cur && prev ? compareSummaries(prev.summary, cur.summary) : [];
  return (
    <section className="card block" aria-labelledby="historico">
      <h3 id="historico">Histórico</h3>
      {cached && <p className="muted">Este raio-x foi feito hoje e está guardado. Um novo só sai a partir de amanhã.</p>}
      {!prev ? (
        <p className="muted">Primeira rodada deste restaurante. Rode de novo no mês que vem para ver o que melhorou.</p>
      ) : (
        <>
          <p className="history-sub">
            O que mudou desde <span className="num">{date(prev.createdAt)}</span>
          </p>
          {changes.length === 0 ? (
            <p className="muted">Nenhuma medida mudou desde a rodada anterior.</p>
          ) : (
            <ul className="changes">
              {changes.map((c) => (
                <li key={c.label}>
                  <span>{c.label}</span>
                  <span className="num">
                    {c.before} → {c.after}
                  </span>
                  <span className={c.better ? "tag tag-ok" : "tag tag-warn"}>{c.better ? "Melhorou" : "Piorou"}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {history.length > 1 && (
        <ol className="runs">
          {history.map((h) => (
            <li key={h.id}>
              <span className="num">{date(h.createdAt)}</span>
              <span className="num">nota {h.summary.overall}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

type Props = { report: Report; history: HistoryEntry[]; historyEnabled: boolean; cached: boolean; onInstagram: (handle: string) => void };

export function ReportView({ report, history, historyEnabled, cached, onInstagram }: Props) {
  const { place, score, evidence, reviews, analysis, fullReviews, instagram, aiSearch, neighbors, kit } = report;
  const allReviews = [...reviews, ...fullReviews.items];
  const byId = new Map<string, Evidence>([...evidence, ...allReviews].map((e) => [e.id, e]));
  const profile = evidence.filter((e) => e.id.startsWith("E"));
  const reviewById = new Map(allReviews.map((r) => [r.id, r]));
  const fetched = new Date(report.fetchedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const negativesOpen = fullReviews.items.filter((r) => r.rating <= 3 && !r.answered);

  return (
    <article className="report" aria-label={`Raio-x de ${place.name}`}>
      <header className="report-head">
        <div>
          <h2 className="place-name">{place.name}</h2>
          <p className="muted">{[place.type, place.address].filter(Boolean).join(" · ")}</p>
        </div>
        <p className="report-meta">
          {place.mapsUrl && (
            <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer" className="link">
              Abrir no Google Maps
            </a>
          )}
          <span className="muted">Dados coletados em {fetched}</span>
        </p>
      </header>

      <div className="report-grid">
        <section className="card score" aria-labelledby="nota" id="fonte-S0">
          <h3 id="nota">Nota geral</h3>
          <p className="score-number">
            <span className="num">{score.overall}</span>
            <span className="score-of">de 100</span>
          </p>
          <p className="score-verdict">{verdict(score.overall)}</p>
          <ol className="dims">
            {score.dimensions.map((d) => (
              <li key={d.id} id={`fonte-${d.id}`} className={d.score == null ? "dim-off" : undefined}>
                <div className="dim-head">
                  <span className="dim-label">{d.label}</span>
                  <span className="num dim-score">
                    {d.score ?? "—"}
                    <span className="dim-weight">{d.score == null ? " · não medido" : ` · peso ${effectiveWeight(score, d)}%`}</span>
                  </span>
                </div>
                <div className="bar" role="img" aria-label={d.score == null ? `${d.label}: não medido` : `${d.label}: ${d.score} de 100`}>
                  <span style={{ width: `${d.score ?? 0}%` }} />
                </div>
                <p className="dim-why">{d.explanation}</p>
                {d.score != null && <Sources ids={d.evidenceIds.filter((id) => byId.has(id))} byId={byId} />}
              </li>
            ))}
          </ol>
          <p className="fine">Nota geral = média das dimensões medidas, ponderada pelos pesos. Calculada pelo raio-x a partir dos dados, não pela IA.</p>
        </section>

        <section className="plan" aria-labelledby="plano">
          <div className="section-head">
            <h3 id="plano">Plano de ação</h3>
            <p className="muted">Sugestão do Remy: as 3 ações que mais trazem cliente novo agora, em ordem.</p>
          </div>
          {analysis.acoes.length === 0 && (
            <div className="card">
              <p className="muted">Nenhuma ação passou na checagem de fontes. O raio-x prefere não sugerir a sugerir sem base.</p>
            </div>
          )}
          <ol className="actions">
            {analysis.acoes.map((a, i) => (
              <li key={i} className={i === 0 ? "card action action-first" : "card action"}>
                <div className="action-top">
                  <span className="num action-n">{i + 1}</span>
                  {i === 0 && <span className="badge">Comece por aqui</span>}
                </div>
                <h4>{a.titulo}</h4>
                <p>{a.oQueFazer}</p>
                <dl className="levels">
                  <div>
                    <dt>Impacto</dt>
                    <dd className={`lvl lvl-${a.impacto}`}>{LEVEL[a.impacto]}</dd>
                  </div>
                  <div>
                    <dt>Esforço</dt>
                    <dd className={`lvl lvl-effort-${a.esforco}`}>{LEVEL[a.esforco]}</dd>
                  </div>
                </dl>
                <p className="why">
                  <strong>Por que está entre as 3: </strong>
                  {a.porQueTop3}
                </p>
                <Sources ids={a.evidencias} byId={byId} />
              </li>
            ))}
          </ol>
        </section>
      </div>

      <History history={history} enabled={historyEnabled} cached={cached} />

      <section aria-labelledby="prontas" className="block">
        <div className="section-head">
          <h3 id="prontas">Coisas prontas</h3>
          <p className="muted">Textos para copiar e usar hoje. Revise antes de publicar.</p>
        </div>
        <div className="two">
          <div className="card">
            <h3>Respostas para as piores avaliações</h3>
            {kit.respostas.length === 0 ? (
              <p className="muted">Nenhuma avaliação com 3 estrelas ou menos para responder entre as lidas.</p>
            ) : (
              <ul className="kit-list">
                {kit.respostas.map((r) => {
                  const rev = reviewById.get(r.avaliacao);
                  return (
                    <li key={r.avaliacao}>
                      {rev && (
                        <p className="quote">
                          <span className="num">{rev.rating} de 5</span> · {rev.author}: “{rev.text}”
                        </p>
                      )}
                      <p className="kit-text">{r.texto}</p>
                      <div className="kit-actions">
                        <Copy text={r.texto} />
                        {(rev?.url ?? place.mapsUrl) && (
                          <a className="link" href={rev?.url ?? place.mapsUrl} target="_blank" rel="noopener noreferrer">
                            Abrir a avaliação no Google para responder
                          </a>
                        )}
                        <Sources ids={[r.avaliacao]} byId={byId} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="kit-side">
            <div className="card">
              <h3>Sugestão de bio para o Instagram</h3>
              {kit.bio ? (
                <>
                  <p className="kit-text">{kit.bio.texto}</p>
                  <div className="kit-actions">
                    <Copy text={kit.bio.texto} />
                    <Sources ids={kit.bio.evidencias} byId={byId} />
                  </div>
                </>
              ) : (
                <p className="muted">Sem sugestão de bio nesta rodada.</p>
              )}
            </div>
            <div className="card">
              <h3>Um post para esta semana</h3>
              {kit.post ? (
                <>
                  <p className="kit-text">{kit.post.legenda}</p>
                  <p className="muted small">
                    <strong>O que fotografar:</strong> {kit.post.foto}
                  </p>
                  <div className="kit-actions">
                    <Copy text={kit.post.legenda} />
                    <Sources ids={kit.post.evidencias} byId={byId} />
                  </div>
                </>
              ) : (
                <p className="muted">Sem sugestão de post nesta rodada.</p>
              )}
            </div>
          </div>
        </div>
        {kit.avisos.length > 0 && (
          <p className="fine" role="note">
            {kit.avisos.join(" ")}
          </p>
        )}
      </section>

      <section aria-labelledby="clientes" className="block">
        <div className="section-head">
          <h3 id="clientes">O que os clientes falam</h3>
          <p className="muted">
            Temas tirados de {fullReviews.status === "ok" ? `${fullReviews.read} avaliações recentes e das ${reviews.length} da API oficial` : `${reviews.length} avaliações da API oficial do Google`}.
          </p>
        </div>
        <div className="two">
          <Themes title="Elogios" tone="good" items={analysis.elogios} byId={byId} empty="Nenhum elogio recorrente nas avaliações analisadas." />
          <Themes title="Reclamações" tone="bad" items={analysis.reclamacoes} byId={byId} empty="Nenhuma reclamação nas avaliações analisadas." />
        </div>
      </section>

      {analysis.avisos.length > 0 && (
        <div className="card notice" role="note">
          {analysis.avisos.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      )}

      <div className="two block">
        <section className="card" aria-labelledby="respostas" id="fonte-T0">
          <h3 id="respostas">Avaliações e respostas do dono</h3>
          {fullReviews.status !== "ok" ? (
            <Off m={fullReviews} />
          ) : (
            <>
              <dl className="stats">
                <div>
                  <dt>Lidas</dt>
                  <dd className="num">
                    {fullReviews.read}
                    {fullReviews.total ? <span className="muted"> de {fullReviews.total}</span> : null}
                  </dd>
                </div>
                <div>
                  <dt>Com resposta</dt>
                  <dd className="num">{Math.round((fullReviews.answered / fullReviews.read) * 100)}%</dd>
                </div>
                <div>
                  <dt>Ruins sem resposta</dt>
                  <dd className={fullReviews.negativeUnanswered ? "num warn" : "num"}>{fullReviews.negativeUnanswered}</dd>
                </div>
              </dl>
              {negativesOpen.length > 0 && (
                <>
                  <p className="history-sub">Avaliações ruins esperando resposta</p>
                  <ul className="reviews">
                    {negativesOpen.slice(0, 3).map((r) => (
                      <ReviewItem key={r.id} r={r} />
                    ))}
                  </ul>
                </>
              )}
              <details className="more">
                <summary>Ver as {fullReviews.read} avaliações lidas</summary>
                <ul className="reviews">
                  {fullReviews.items
                    .filter((r) => !negativesOpen.slice(0, 3).includes(r))
                    .map((r) => (
                      <ReviewItem key={r.id} r={r} />
                    ))}
                </ul>
              </details>
            </>
          )}
        </section>

        <section className="card" aria-labelledby="ig">
          <h3 id="ig">Instagram</h3>
          {instagram.status === "empty" || instagram.status === "error" ? (
            <InstagramAsk name={place.name} onSubmit={onInstagram} note={instagram.handle ? instagram.message : undefined} />
          ) : instagram.status !== "ok" ? (
            <>
              <Off m={instagram} />
              {instagram.url && (
                <a href={instagram.url} target="_blank" rel="noopener noreferrer" className="link small">
                  Abrir @{instagram.handle}
                </a>
              )}
            </>
          ) : (
            <>
              <p className="ig-handle">
                <a href={instagram.url} target="_blank" rel="noopener noreferrer" className="link" id="fonte-I1">
                  @{instagram.handle}
                </a>
                {instagram.followers != null && <span className="muted num"> · {instagram.followers} seguidores</span>}
              </p>
              <dl className="stats">
                <div id="fonte-I2">
                  <dt>Posts em 30 dias</dt>
                  <dd className={instagram.posts30d ? "num" : "num warn"}>{instagram.posts30d}</dd>
                </div>
                <div id="fonte-I3">
                  <dt>Último post</dt>
                  <dd className="num">{instagram.lastPostDays == null ? "—" : `há ${instagram.lastPostDays} dias`}</dd>
                </div>
                <div id="fonte-I4">
                  <dt>Link na bio</dt>
                  <dd className={instagram.externalUrl ? "num" : "num warn"}>{instagram.externalUrl ? "Sim" : "Não"}</dd>
                </div>
              </dl>
              {instagram.externalUrl && <p className="small muted link-bio">{instagram.externalUrl}</p>}
              <p className="bio" id="fonte-I5">
                {instagram.biography || "Bio vazia."}
              </p>
              <p className="fine">Contado entre os {instagram.sampled} posts mais recentes que a fonte devolve.</p>
            </>
          )}
        </section>
      </div>

      <div className="two block">
        <section className="card" aria-labelledby="busca-ia">
          <h3 id="busca-ia">Busca por IA</h3>
          {aiSearch.status !== "ok" ? (
            <Off m={aiSearch} />
          ) : (
            <>
              <p className="muted small">O raio-x fez estas perguntas a uma IA com pesquisa na web, como faria um cliente novo.</p>
              <ul className="ai-list">
                {aiSearch.questions.map((q) => (
                  <li key={q.id} id={`fonte-${q.id}`}>
                    <p className="ai-q">
                      <span className="chip chip-static">{q.id}</span> “{q.question}”
                    </p>
                    <p>
                      <span className={q.appeared ? "tag tag-ok" : "tag tag-warn"}>{q.appeared ? "Apareceu" : "Não apareceu"}</span>
                    </p>
                    {q.places.length > 0 && (
                      <p className="small">
                        <span className="muted">A IA indicou: </span>
                        {q.places.join(" · ")}
                      </p>
                    )}
                    {q.sources.length > 0 && (
                      <p className="small muted">
                        Fontes que a IA consultou:{" "}
                        {q.sources.slice(0, 3).map((u, i) => (
                          <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="link">
                            {host(u)}
                            {i < Math.min(q.sources.length, 3) - 1 ? ", " : ""}
                          </a>
                        ))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <p className="fine">Outras IAs podem responder diferente. Isto é uma amostra do que um cliente novo ouve hoje.</p>
            </>
          )}
        </section>

        <section className="card" aria-labelledby="vizinhos" id="fonte-V0">
          <h3 id="vizinhos">Comparação com vizinhos parecidos</h3>
          {neighbors.status !== "ok" ? (
            <Off m={neighbors} />
          ) : (
            <>
              <p className="muted small">Lugares do mesmo tipo num raio de 1,5 km, os mais populares no Google.</p>
              <div className="table-wrap">
                <table className="compare">
                  <thead>
                    <tr>
                      <th scope="col">Lugar</th>
                      <th scope="col">Nota</th>
                      <th scope="col">Avaliações</th>
                      <th scope="col">Fotos</th>
                      <th scope="col">Site</th>
                      <th scope="col">Comparável</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="self">
                      <th scope="row">{place.name}</th>
                      <td className="num">{evidence.find((e) => e.id === "E1")?.value}</td>
                      <td className="num">{evidence.find((e) => e.id === "E2")?.value}</td>
                      <td className="num">{evidence.find((e) => e.id === "E3")?.value === "10 ou mais" ? "10+" : evidence.find((e) => e.id === "E3")?.value}</td>
                      <td>{evidence.find((e) => e.id === "E6")?.value === "não informado" ? "Não" : "Sim"}</td>
                      <td className="num strong">{neighbors.self}</td>
                    </tr>
                    {neighbors.items.map((v) => (
                      <tr key={v.id} id={`fonte-${v.id}`}>
                        <th scope="row">
                          {v.mapsUrl ? (
                            <a href={v.mapsUrl} target="_blank" rel="noopener noreferrer" className="link">
                              {v.name}
                            </a>
                          ) : (
                            v.name
                          )}
                        </th>
                        <td className="num">{dec(v.rating)}</td>
                        <td className="num">{v.userRatingCount ?? 0}</td>
                        <td className="num">{v.photos >= 10 ? "10+" : v.photos}</td>
                        <td>{v.hasWebsite ? "Sim" : "Não"}</td>
                        <td className="num strong">{v.comparable}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="fine">Nota comparável: reputação, volume de avaliações e perfil completo, com os mesmos pesos da nota geral. É o que dá para medir igual em todos.</p>
            </>
          )}
        </section>
      </div>

      <div className="two block">
        <section className="card" aria-labelledby="perfil">
          <h3 id="perfil">Dados do perfil no Google</h3>
          <dl className="facts">
            {profile.map((e) => (
              <div key={e.id} id={`fonte-${e.id}`}>
                <dt>
                  <span className="chip chip-static">{e.id}</span> {e.label}
                </dt>
                <dd className={e.id === "E4" ? "hours" : "num"}>
                  {e.id === "E4" && e.value.includes(";") ? (
                    <ul>
                      {e.value.split("; ").map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  ) : (
                    e.value
                  )}
                </dd>
                <dd className="fact-src">{e.source}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card" aria-labelledby="avaliacoes">
          <h3 id="avaliacoes">Avaliações da API oficial</h3>
          {reviews.length === 0 ? (
            <p className="muted">A API do Google não devolveu nenhuma avaliação com texto para este restaurante.</p>
          ) : (
            <ul className="reviews">
              {reviews.map((r) => (
                <ReviewItem key={r.id} r={r} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card block limits" aria-labelledby="limites">
        <h3 id="limites">Limites deste raio-x</h3>
        <ul>
          <li>A API oficial do Google devolve no máximo 5 avaliações e 10 fotos. As avaliações completas vêm da SerpApi, que lê as mais recentes do Google Maps.</li>
          <li>O Instagram é lido no perfil público, entre os posts mais recentes; perfil privado não é lido.</li>
          <li>A busca por IA usa uma IA com pesquisa na web. Outras IAs podem responder diferente.</li>
          <li>O raio-x não sabe se o horário cadastrado está certo. Confira o horário mostrado acima com o horário real.</li>
          <li>Itens da IA cujo número não aparece nas fontes citadas são descartados antes de chegar aqui.</li>
        </ul>
      </section>
    </article>
  );
}
