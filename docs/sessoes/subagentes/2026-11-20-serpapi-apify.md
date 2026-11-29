# Subagente: Parâmetros da SerpApi e do Apify

[← Voltar à sessão de 20/11/2026](../2026-11-20.md) · [Índice](../README.md)

Subagente de pesquisa chamado pelo Claude durante a sessão principal; o pedido abaixo foi escrito pelo agente principal, não pelo usuário. Sessão do Claude Code (modelo claude-haiku-5-5). Horários de Brasília. O raciocínio interno do modelo foi omitido, cada chamada de ferramenta aparece em uma linha, sem o conteúdo dos arquivos, e segredos foram trocados por REMOVIDO.

---

## 20:02 · Pedido do agente principal

Read these pages and answer precisely with exact parameter and JSON field names:
1. https://serpapi.com/google-maps-reviews-api — For engine=google_maps_reviews: which params identify the place (data_id vs place_id — can Google `place_id` like ChIJ... be used directly?), pagination (next_page_token, num, first page size limits), sort_by values, hl. Response JSON: field names for each review (rating, date, iso_date, snippet/extracted_snippet, user name, link) and for the OWNER RESPONSE (e.g. `response` object with `date`, `iso_date`, `snippet`?). Also `place_info` fields (reviews count, rating). Endpoint URL and how api_key is passed. Free plan monthly searches if stated on https://serpapi.com/pricing.
2. https://apify.com/apify/instagram-profile-scraper (and its input/output schema pages, e.g. https://apify.com/apify/instagram-profile-scraper/input-schema) and https://docs.apify.com/api/v2/act-run-sync-get-dataset-items-post — The synchronous run endpoint URL format (run-sync-get-dataset-items), how to pass the token, actor id format in URL (apify~instagram-profile-scraper), input field name for usernames, and output fields: username, biography, externalUrl(s), followersCount, postsCount, latestPosts[] with timestamp field name. Pricing per profile if stated.
Quote exact names.

**Claude:**

- Abriu https://serpapi.com/google-maps-reviews-api
- Abriu https://serpapi.com/pricing
- Abriu https://apify.com/apify/instagram-profile-scraper
- Abriu https://apify.com/apify/instagram-profile-scraper/input-schema
- Abriu https://docs.apify.com/api/v2/act-run-sync-get-dataset-items-post

**Relatório entregue ao agente principal:**

Pages read (all HTTP 200): https://serpapi.com/google-maps-reviews-api, https://serpapi.com/pricing, https://apify.com/apify/instagram-profile-scraper, https://apify.com/apify/instagram-profile-scraper/input-schema (returned the same content as the main actor page, not a separate schema page), https://docs.apify.com/api/v2/act-run-sync-get-dataset-items-post (only the first ~40k characters were read verbatim; the rest was a summary that lacked the auth details).

#### 1. SerpApi, engine=google_maps_reviews

**Endpoint and auth:** `GET https://serpapi.com/search?api_key=YOUR_API_KEY&data_id=QUERY&engine=google_maps_reviews`. The key goes in the `api_key` query parameter (required). `engine` is required and must be `google_maps_reviews`.

**Identifying the place:**
- `data_id` (optional). The page says: "Either `data_id` or `place_id` should be set." `data_id` comes from SerpApi's Google Maps API.
- `place_id` (optional). The page describes it as "the unique reference to a place on a Google Map", found via SerpApi's Google Maps local results, and links to Google's Place ID docs. The page does not explicitly say a raw ChIJ... Places API ID works. It is documented as an accepted alternative to `data_id`, so test it with one of your own ChIJ IDs before relying on it.

**Pagination:**
- `num`: "ranges from `1` to `60`", default `10`.
- `next_page_token`: taken from the response at `serpapi_pagination` -> `next_page_token`. The response also includes `serpapi_pagination.next` (a full URL). The page says the old `start` offset was discontinued by Google.
- `topic_id` and `query` return at most 5 reviews, with no pagination. They cannot be used together.

**Other params:**
- `sort_by`: `qualityScore` (default), `newestFirst`, `ratingHigh`, `ratingLow`.
- `hl`: a language code, e.g. `en`, `es`, `fr`, optionally with a region such as `en-gb` or `es-419`.
- Also available: `no_cache`, `async`, `output` (`json` default, `html`, `md`), `json_restrictor`.

**Response JSON (from the sample):**
- `place_info`: `title`, `address`, `rating` (e.g. 3.7), `reviews` (total review count, e.g. 1591), `type`.
- `reviews[]`: `position`, `link`, `rating`, `date` (relative text, e.g. "2 months ago"), `iso_date`, `iso_date_of_last_edit`, `images`, `source`, `review_id`, `snippet`, `extracted_snippet` (object with `original`), `details`, `likes`.
- `reviews[].user`: `name`, `link`, `contributor_id`, `thumbnail`, `local_guide`, `reviews`, `photos`.
- `topics[]`: `keyword`, `mentions`, `id`.
- `serpapi_pagination`: `next`, `next_page_token`.
- **Owner response:** the page does not document it. No `response` object, and no owner-reply field, appears in the sample. The field name cannot be confirmed from this page. Check the SerpApi docs or a live response.

**Pricing (https://serpapi.com/pricing):** The Free plan is $0, with 250 searches/mo and a throughput of 50/hr. The page says "Only successful searches are counted toward your monthly searches." Cached results are not counted (the reviews page says cached searches are free and cache for 1h).

#### 2. Apify, apify/instagram-profile-scraper

**Actor ID:** `apify/instagram-profile-scraper`. In URLs, use the tilde form `apify~instagram-profile-scraper`. The actor's internal ID is `dSCLg0C3YEZ83HzYX`, which also appears in the OpenAPI link.

**Input:**
- `usernames` (type `array`): "Provide one or several Instagram user names". The README also accepts profile URLs or profile IDs in the same field.
- `includeAboutSection` (type `boolean`): paid users only. Adds the "about" data, such as `date_joined`.
- Example input: `{"usernames": ["humansofny"], "includeAboutSection": false}`.

**Output fields (dataset items, from the sample):**
- `username`, `id`, `fullName`, `url`, `inputUrl`
- `biography`
- `externalUrl` (single string). `externalUrls` (array of objects with `title`, `lynx_url`, `url`, `link_type`).
- `followersCount`, `followsCount`, `postsCount`, `highlightReelCount`, `igtvVideoCount`
- `isBusinessAccount`, `businessCategoryName`, `private`, `verified`, `joinedRecently`
- `latestPosts[]`: each post has `timestamp` (ISO 8601 string, e.g. "2025-08-12T16:19:28.000Z"), plus `id`, `type`, `shortCode`, `caption`, `url`, `likesCount`, `commentsCount`, `displayUrl`, `hashtags`, `mentions`, `ownerUsername`.
- The README says the latest 12 posts are included.

**Pricing:** The store listing says "from $1.60 / 1,000 profiles" and is pay-per-event. The README says the Free plan is "$2.60 per 1,000 results ($0.0026 per result)", with a $5 credit covering "nearly 2,000 results". On the Starter plan it is "$2.30 per 1,000 results". These figures conflict, so verify on the pricing tab.

**Sync run endpoint:**
- `POST https://api.apify.com/v2/actors/:actorId/run-sync-get-dataset-items`, with `actorId` = `apify~instagram-profile-scraper`.
- The POST body is the actor input (JSON). The response is the dataset items, JSON by default. `format` can be `json`, `jsonl`, `csv`, `html`, `xlsx`, `xml` or `rss`.
- Query params include `timeout` (seconds), `memory` (MB, minimum 128), `maxItems`, `maxTotalChargeUsd`, `clean`, `limit`, `fields`, `omit`.
- The run times out after 300 seconds, returning HTTP 408. Errors use the form `{"error": {"type", "message"}}`.
- **Token:** the read part of the page does not say how the token is passed. The JS and Python examples use the token only in the client constructor. Confirm the header or query-parameter form on https://docs.apify.com/api/v2 before coding it.

Caveat: the source pages are not on the preapproved list, so quotes above are kept short. Field names are as shown in the sample JSON, not from a formal schema.
