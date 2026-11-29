# Subagente: Cotas e preços da Places API

[← Voltar à sessão de 20/11/2026](../2026-11-20.md) · [Índice](../README.md)

Subagente de pesquisa chamado pelo Claude durante a sessão principal; o pedido abaixo foi escrito pelo agente principal, não pelo usuário. Sessão do Claude Code (modelo claude-haiku-5-5). Horários de Brasília. O raciocínio interno do modelo foi omitido, cada chamada de ferramenta aparece em uma linha, sem o conteúdo dos arquivos, e segredos foram trocados por REMOVIDO.

---

## 18:42 · Pedido do agente principal

Read https://developers.google.com/maps/documentation/places/web-service/usage-and-billing and, if needed, https://developers.google.com/maps/billing-and-pricing/manage-costs and https://developers.google.com/maps/documentation/places/web-service/get-api-key . Answer concisely:
1. For Places API (New), which quotas can be capped in the Google Cloud console (exact quota names, e.g. per-day vs per-minute for Place Details / GetPlace and Autocomplete)? Can a daily request limit be set? Exact console path.
2. Which SKU does a Place Details (New) request with the `reviews` field fall into, and the monthly free usage cap for that SKU and for Autocomplete Requests / Autocomplete Session Usage.
3. Recommended API key restrictions for server-side use, and the console steps to create/restrict a key.
Quote exact names as they appear on the pages.

**Claude:**

- Abriu https://developers.google.com/maps/documentation/places/web-service/usage-and-billing
- Abriu https://developers.google.com/maps/billing-and-pricing/manage-costs
- Abriu https://developers.google.com/maps/documentation/places/web-service/get-api-key
- Abriu https://developers.google.com/maps/billing-and-pricing/sku-details/places.md.txt
- Abriu https://developers.google.com/maps/billing-and-pricing/pricing.md.txt

**Sources read:** usage-and-billing, manage-costs, get-api-key, and two pages they link to: sku-details/places.md.txt and pricing.md.txt. The sku-details page was truncated, and the `reviews` mapping comes from a model-extracted summary of the unread part, so treat it as less certain than the verbatim items.

**1. Quotas and daily caps**

- The pages do not list exact quota names (for example, a "Place Details" or "Autocomplete" quota name). Usage-and-billing says only that for Places API (New), "The rate limit per minute is per API method per project... each API method has a separate quota." Check the Quotas page for the exact names.
- Daily caps are possible. manage-costs says: "To put a hard cap on usage of an API, lower its per-day quota." Daily quotas reset at midnight Pacific time.
- Console path: **Google Maps Platform > Quotas** (URL: console.cloud.google.com/project/_/google/maps-apis/quotas). Select the API, tick the quota's checkbox, click **Edit**, enter the value, and click **Submit request**.
- Sizing guidance from the same page: divide the SKU's monthly free cap by 31 and round down. Autocomplete Session Usage has no matching quota, so a request quota is the only cap on it.
- A quota is not a spending cap, and a budget alert does not cap usage either.

**2. SKU and free caps**

- Field mask billing: the request is billed at the highest SKU among the requested fields.
- Place Details (New) with `reviews` (summary, unverified verbatim): **"SKU: Places API Place Details Enterprise + Atmosphere"**, SKU ID EB23-5ECC-F753. The reviews field also appears in the "Atmosphere" trigger fields.
- Free usage cap for that SKU: **1,000** per month. First tier: **$25.00** per 1,000 events.
- **Autocomplete Requests** (SKU ID 4EF4-B17C-B31A): free usage cap **10,000** per month.
- **Autocomplete Session Usage** (SKU ID EEA3-417B-DBA1): free usage cap **"Unlimited"**.
- Session caveat: if a session ends with a Place Details call that requests any Pro, Enterprise, or Enterprise + Atmosphere field, that call is billed at the Enterprise + Atmosphere SKU.

**3. API key restrictions and setup**

- Create: go to **Google Maps Platform > Keys & Credentials** (console.cloud.google.com/projectselector/google/maps-apis/credentials). Click **Create credentials > API key**. In the **Create API key** panel, open **Select API restrictions**, clear APIs the key doesn't need, keep **Places API (New)** selected, and click **Create**. Use **Show key** later to see the string.
- Existing key: click the key's name, select **Places API (New)** in **Select API restrictions**, and click **Save**.
- Make sure Places API (New) is enabled in the API Library, using the **Enable** button if it is not.
- Recommendation from the pages: restrict the key to only the APIs and apps that need it. The API restriction should be **Places API (New)** only. The get-api-key page does not specify a server-side application restriction type. The application restriction options are websites, IP addresses, or apps. For a server-side key, an IP address restriction is the usual choice, but that is not stated on these pages.
- Send the key in the `X-Goog-Api-Key` header over HTTPS, with an `X-Goog-FieldMask` header to limit returned fields.
- Keep the key server-side only. An unrestricted key can be used against any Maps service, and the pages say you are financially responsible for abuse of unrestricted keys.

**Relatório entregue ao agente principal:**

Sources read: usage-and-billing, manage-costs, get-api-key, sku-details/places.md.txt (truncated; reviews mapping from a model-extracted summary of the unread part), and pricing.md.txt.

1. Quotas and daily caps
- Exact quota names for Place Details and Autocomplete are not listed on the pages. Usage-and-billing says: "The rate limit per minute is per API method per project... each API method has a separate quota." Check the Quotas page for exact names.
- Daily caps are supported. manage-costs: "To put a hard cap on usage of an API, lower its per-day quota." Daily quotas reset at midnight Pacific time.
- Console path: Google Maps Platform > Quotas (console.cloud.google.com/project/_/google/maps-apis/quotas). Select the API, tick the quota, click Edit, enter the value, click Submit request.
- Sizing: divide the SKU's monthly free cap by 31 and round down. Autocomplete Session Usage has no matching quota, so a request quota is the only cap on it.
- A quota is not a spending cap. Budget alerts do not cap usage either.

2. SKU and free caps
- Field mask billing: the request is billed at the highest SKU among the requested fields.
- Place Details (New) with reviews (summary, unverified verbatim): "SKU: Places API Place Details Enterprise + Atmosphere", SKU ID EB23-5ECC-F753. Free usage cap 1,000 per month; first tier $25.00 per 1,000 events.
- Autocomplete Requests (SKU ID 4EF4-B17C-B31A): free usage cap 10,000 per month.
- Autocomplete Session Usage (SKU ID EEA3-417B-DBA1): free usage cap "Unlimited".
- Session caveat: if a session ends with a Place Details call requesting any Pro, Enterprise, or Enterprise + Atmosphere field, that call bills at the Enterprise + Atmosphere SKU.

3. API key restrictions and setup
- Create: Google Maps Platform > Keys & Credentials (console.cloud.google.com/projectselector/google/maps-apis/credentials). Click Create credentials > API key. In the Create API key panel, open Select API restrictions, keep only Places API (New), click Create. Use Show key to view the string.
- Existing key: click the key name, select Places API (New) under Select API restrictions, click Save.
- Confirm Places API (New) is enabled in the API Library (Enable button).
- Recommendation: API restriction limited to Places API (New). The get-api-key page does not specify a server-side application restriction. Its options are websites, IP addresses, or apps. An IP address restriction is the usual server-side choice, but these pages do not say so.
- Send the key in the X-Goog-Api-Key header over HTTPS, with X-Goog-FieldMask to limit returned fields.
- Keep the key server-side only. The pages say you are financially responsible for abuse of unrestricted keys.
