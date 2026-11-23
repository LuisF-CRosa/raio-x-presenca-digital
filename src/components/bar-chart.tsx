import type { Timeline } from "@/lib/metrics";

// Gráfico de barras simples (HTML, sem biblioteca): uma barra por semana ou mês, com o número em cima
// para ler sem precisar passar o mouse. Com `part`, a barra se divide em duas partes (ex.: respondidas e sem resposta).
// Sem `part`, só o período atual leva a cor de destaque; os anteriores ficam neutros.

type Props = {
  data: Timeline;
  /** nome do que é contado, no plural (ex.: "avaliações") */
  noun: string;
  /** quando a barra se divide: nome da parte de baixo e da de cima */
  split?: { part: string; rest: string };
  caption: string;
};

export function BarChart({ data, noun, split, caption }: Props) {
  const max = Math.max(1, ...data.buckets.map((b) => b.total));
  const tip = (b: Timeline["buckets"][number]) =>
    `${b.title}: ${b.total} ${noun}${split ? ` (${b.part} ${split.part}, ${b.total - b.part} ${split.rest})` : ""}`;
  return (
    <figure className={split ? "chart" : "chart chart-plain"}>
      {split && (
        <ul className="chart-legend">
          <li>
            <span className="chart-key chart-key-part" aria-hidden="true" />
            {split.part}
          </li>
          <li>
            <span className="chart-key chart-key-rest" aria-hidden="true" />
            {split.rest}
          </li>
        </ul>
      )}
      <div className="chart-plot" aria-hidden="true">
        {data.buckets.map((b) => (
          <div key={b.title} className="chart-col" title={tip(b)}>
            <span className="chart-track">
              <span className="chart-bar" style={{ height: `${(b.total / max) * 100}%` }}>
                {split ? (
                  <>
                    {b.total - b.part > 0 && <span className="chart-seg chart-seg-rest" style={{ flexGrow: b.total - b.part }} />}
                    {b.part > 0 && <span className="chart-seg chart-seg-part" style={{ flexGrow: b.part }} />}
                  </>
                ) : (
                  b.total > 0 && <span className="chart-seg chart-seg-part" style={{ flexGrow: 1 }} />
                )}
                <span className="chart-value num">{b.total}</span>
              </span>
            </span>
            <span className="chart-x">{b.label}</span>
          </div>
        ))}
      </div>
      <figcaption className="chart-caption">{caption}</figcaption>
      {/* a mesma informação em tabela, para leitor de tela */}
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{data.unit === "mês" ? "Mês" : "Semana"}</th>
            <th scope="col">Total de {noun}</th>
            {split && <th scope="col">{split.part}</th>}
          </tr>
        </thead>
        <tbody>
          {data.buckets.map((b) => (
            <tr key={b.title}>
              <th scope="row">{b.title}</th>
              <td>{b.total}</td>
              {split && <td>{b.part}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
