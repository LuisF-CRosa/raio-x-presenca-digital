"use client";

import { useEffect, useId, useRef, useState } from "react";

export type Suggestion = { placeId: string; main: string; secondary: string };

type Props = { onPick: (s: Suggestion) => void; disabled?: boolean; compact?: boolean; initial?: string };

export function Search({ onPick, disabled, compact, initial }: Props) {
  const [query, setQuery] = useState(initial ?? "");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Um token por sessão de busca: o Google cobra autocomplete + detalhes como uma sessão só.
  const session = useRef("");
  const listId = useId();

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      session.current ||= crypto.randomUUID();
      setLoading(true);
      try {
        const res = await fetch("/api/autocomplete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: q, sessionToken: session.current }),
          signal: ctrl.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setItems(data.suggestions);
        setError("");
        setActive(-1);
      } catch (e) {
        if (!ctrl.signal.aborted) {
          setItems([]);
          setError(e instanceof Error && e.message ? e.message : "A busca no Google não respondeu. Tente de novo.");
        }
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  function choose(s: Suggestion) {
    setQuery(s.main);
    setOpen(false);
    setItems([]);
    session.current = "";
    onPick(s);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || items.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      choose(items[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const long = query.trim().length >= 3;
  const showList = open && long && items.length > 0;
  const noResults = open && long && !loading && !error && items.length === 0;

  return (
    <div className={compact ? "search search-compact" : "search"}>
      <label htmlFor="busca" className="search-label">
        {compact ? "Ver outro lugar" : "Nome do restaurante, café, padaria ou sorveteria"}
      </label>
      <div className="search-box">
        <input
          id="busca"
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Ex.: Padaria do Bairro, Pinheiros"
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {loading && <span className="spinner spinner-input" aria-hidden="true" />}
        {showList && (
          <ul id={listId} role="listbox" className="suggestions" aria-label="Restaurantes encontrados no Google">
            {items.map((s, i) => (
              <li
                key={s.placeId}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? "active" : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(s)}
                onMouseEnter={() => setActive(i)}
              >
                <span className="s-main">{s.main}</span>
                <span className="s-secondary">{s.secondary}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="search-hint" aria-live="polite">
        {(long && error) ||
          (noResults
            ? "Nenhum lugar de comida com esse nome no Google. Tente incluir o bairro."
            : compact
              ? ""
              : "Digite pelo menos 3 letras. A lista vem do Google Maps.")}
      </p>
    </div>
  );
}
