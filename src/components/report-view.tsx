import type { Evidence, Level, Report, Theme } from "@/lib/types";

const LEVEL: Record<Level, string> = { alto: "Alto", medio: "Médio", baixo: "Baixo" };

function verdict(n: number) {
  if (n >= 80) return "Presença forte. O trabalho agora é manter.";
  if (n >= 60) return "Boa base, com pontos que estão custando clientes novos.";
  if (n >= 40) return "Quem procura no Google encontra pouco motivo para escolher este lugar.";
  return "O perfil no Google está trabalhando contra o restaurante.";
}

function Sources({ ids, byId }: { ids: string[]; byId: Map<string, Evidence> }) {
  if (ids.length === 0) return null;
  return (
    <span className="sources">
      <span className="sources-label">Fonte</span>
      {ids.map((id) => (
        <a key={id} href={`#fonte-${id}`} className="chip" title={byId.get(id)?.label}>
          {id}
        </a>
      ))}
    </span>
  );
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

export function ReportView({ report }: { report: Report }) {
  const { place, score, evidence, reviews, analysis } = report;
  const byId = new Map<string, Evidence>([...evidence, ...reviews].map((e) => [e.id, e]));
  const profile = evidence.filter((e) => e.id.startsWith("E"));
  const date = new Date(report.fetchedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

  return (
    <article className="report" aria-label={`Raio-x de ${place.name}`}>
      <header className="report-head">
        <div>
          <h2 className="place-name">{place.name}</h2>
          <p className="muted">
            {[place.type, place.address].filter(Boolean).join(" · ")}
          </p>
        </div>
        <p className="report-meta">
          {place.mapsUrl && (
            <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer" className="link">
              Abrir no Google Maps
            </a>
          )}
          <span className="muted">Dados coletados em {date}</span>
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
              <li key={d.id} id={`fonte-${d.id}`}>
                <div className="dim-head">
                  <span className="dim-label">{d.label}</span>
                  <span className="num dim-score">
                    {d.score}
                    <span className="dim-weight"> · peso {Math.round(d.weight * 100)}%</span>
                  </span>
                </div>
                <div className="bar" role="img" aria-label={`${d.label}: ${d.score} de 100`}>
                  <span style={{ width: `${d.score}%` }} />
                </div>
                <p className="dim-why">{d.explanation}</p>
                <Sources ids={d.evidenceIds} byId={byId} />
              </li>
            ))}
          </ol>
          <p className="fine">
            Nota geral = média das dimensões ponderada pelos pesos. Calculada pelo raio-x a partir dos dados do Google, não
            pela IA.
          </p>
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

      <section aria-labelledby="clientes" className="block">
        <div className="section-head">
          <h3 id="clientes">O que os clientes falam</h3>
          <p className="muted">
            Temas tirados das {reviews.length} avaliações que a API do Google devolve. Não é o total de avaliações do
            restaurante.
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
          <h3 id="avaliacoes">Avaliações analisadas</h3>
          {reviews.length === 0 ? (
            <p className="muted">A API do Google não devolveu nenhuma avaliação com texto para este restaurante.</p>
          ) : (
            <ul className="reviews">
              {reviews.map((r) => (
                <li key={r.id} id={`fonte-${r.id}`}>
                  <p className="review-head">
                    <span className="chip chip-static">{r.id}</span>
                    <span className="review-author">{r.author}</span>
                    <span className="num">{r.rating} de 5</span>
                    {r.relativeTime && <span className="muted">{r.relativeTime}</span>}
                  </p>
                  <p className="review-text">{r.text || "Avaliação sem texto."}</p>
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="link small">
                      Ver no Google
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card block limits" aria-labelledby="limites">
        <h3 id="limites">Limites deste raio-x</h3>
        <ul>
          <li>A API oficial do Google devolve no máximo 5 avaliações por restaurante, escolhidas pelo próprio Google. Os temas valem para essas avaliações.</li>
          <li>A API não informa se o dono respondeu às avaliações, então o raio-x não afirma nada sobre respostas.</li>
          <li>A API devolve no máximo 10 fotos; o raio-x conta “10 ou mais” quando chega nesse teto.</li>
          <li>O raio-x não sabe se o horário cadastrado está certo. Confira o horário mostrado acima com o horário real.</li>
          <li>Itens da IA cujo número não aparece nas fontes citadas são descartados antes de chegar aqui.</li>
        </ul>
      </section>
    </article>
  );
}
