// backend/src/services/web/webSearchService.js
// Fallback simples via Wikipedia REST API (pt → en). Tolerante a ambiente sem fetch.

let _fetch = globalThis.fetch;
async function getFetch() {
  if (!_fetch) {
    const mod = await import('node-fetch'); // só carrega se necessário
    _fetch = mod.default;
  }
  return _fetch;
}

/**
 * Busca um resumo na Wikipedia para servir de fallback web.
 * @param {string} query
 * @param {string} lang - 'pt' por padrão; cai para 'en' se não encontrar.
 * @returns {Promise<{success:boolean, text:string, reason?:string}>}
 */
export async function fetchFromWikipedia(query, lang = 'pt') {
  if (!query || typeof query !== 'string') {
    return { success: false, text: '', reason: 'INVALID_QUERY' };
  }

  const f = await getFetch();
  const title = encodeURIComponent(query.trim());

  async function tryLang(l) {
    const url = `https://${l}.wikipedia.org/api/rest_v1/page/summary/${title}`;
    const res = await f(url, { headers: { 'User-Agent': 'wpp-auto/1.0 (RAG fallback)' } });
    if (!res.ok) return null;
    const data = await res.json();
    const text = [data.title, data.description, data.extract].filter(Boolean).join('\n\n');
    return text || null;
  }

  try {
    const pt = await tryLang(lang);
    if (pt) return { success: true, text: pt };
    const en = await tryLang('en');
    if (en) return { success: true, text: en };
    return { success: false, text: '', reason: 'NOT_FOUND' };
  } catch (e) {
    return { success: false, text: '', reason: e?.message || 'FETCH_ERROR' };
  }
}
