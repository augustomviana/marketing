// backend/src/services/externalInfoService.js

import { fetchFromWikipedia } from '../web/webSearchService.js';
import { askGeminiWeb } from './llmProviderService.js'; // Supondo que já tenha isso implementado

export async function getExternalContext({ query, type = 'generic' }) {
  let webResults = [];

  // 1. Gemini API com browsing (API paga, já configurada)
  const geminiResult = await askGeminiWeb(query);
  if (geminiResult?.success && geminiResult?.text) {
    webResults.push({ source: 'Gemini-Web', text: geminiResult.text });
  }

  // 2. Wikipedia (apenas para enriquecer ou auditar)
  const wiki = await fetchFromWikipedia(query);
  if (wiki?.success && wiki?.text) {
    webResults.push({ source: 'Wikipedia', text: wiki.text });
  }

  // 3. Outros providers: adicione à medida que precisar
  // ...

  return webResults;
}
