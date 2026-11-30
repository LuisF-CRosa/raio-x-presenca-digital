import type { Usage } from "./types";

// Consumo da Claude em cada relatório, somado a partir do `usage` que a própria API devolve.
// Preços em US$ por milhão de tokens (entrada, saída, escrita de cache de 5 min, leitura de cache),
// da página oficial de preços em 29/11/2026. Pesquisa na web: US$ 10 por mil pesquisas.
const PRICES: Record<string, [number, number, number, number]> = {
  "claude-opus-5-5": [4, 20, 5, 0.2],
  "claude-sonnet-5-5": [2, 10, 2.5, 0.1],
  "claude-haiku-5-5": [0.1, 0.5, 0.125, 0.01], // faixa de até 100 mil tokens de prompt, a deste app
};
const WEB_SEARCH = 10 / 1000;

type ApiUsage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  server_tool_use?: { web_search_requests?: number | null } | null;
} | null;

export const newUsage = (): Usage => ({
  calls: 0,
  inputTokens: 0,
  outputTokens: 0,
  cacheWriteTokens: 0,
  cacheReadTokens: 0,
  webSearches: 0,
  models: [],
  costUsd: 0,
  unpriced: [],
});

/** Soma o consumo de uma chamada. Modelo sem preço na tabela entra em `unpriced` e fica fora do custo. */
export function addUsage(u: Usage, model: string, a: ApiUsage | undefined) {
  const n = (v?: number | null) => v ?? 0;
  const input = n(a?.input_tokens);
  const output = n(a?.output_tokens);
  const write = n(a?.cache_creation_input_tokens);
  const read = n(a?.cache_read_input_tokens);
  const searches = n(a?.server_tool_use?.web_search_requests);
  u.calls += 1;
  u.inputTokens += input;
  u.outputTokens += output;
  u.cacheWriteTokens += write;
  u.cacheReadTokens += read;
  u.webSearches += searches;
  if (!u.models.includes(model)) u.models.push(model);
  const price = Object.entries(PRICES).find(([id]) => model.startsWith(id))?.[1];
  if (!price) {
    if (!u.unpriced.includes(model)) u.unpriced.push(model);
    return;
  }
  const [pin, pout, pwrite, pread] = price;
  u.costUsd += (input * pin + output * pout + write * pwrite + read * pread) / 1_000_000 + searches * WEB_SEARCH;
}
