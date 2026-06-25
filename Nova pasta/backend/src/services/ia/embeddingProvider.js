// backend/src/services/ia/embeddingProvider.js

/**
 * =============================================================================
 * Serviço de geração de embeddings baseado no provedor ativo (OpenAI, Gemini)
 * - Gemini atualizado para v1beta + model text-embedding-004 (:embedContent)
 * - Retries exponenciais, logs defensivos e validação estrita do vetor
 * - Mantém helpers existentes: splitTextIntoChunks / averageVectors
 * =============================================================================
 */

import { getActiveProviderForWorkspace } from '../config/iaProviderService.js';
import { splitTextIntoChunks, averageVectors } from '../../utils/textSplitter.js';

// ----------------------------- util de retry --------------------------------
async function withRetry(fn, { attempts = 3, baseDelayMs = 500 } = {}) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const delay = baseDelayMs * Math.pow(2, i);
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

// ---------------------------- API principal ---------------------------------
/**
 * @param {{ text: string, workspaceId: string }} params
 * @returns {Promise<number[]>}
 */
export async function getEmbeddingsFromProvider({ text, workspaceId }) {
  if (!text || !text.trim()) {
    throw new Error('❌ Texto vazio para embedding.');
  }

  const provider = await getActiveProviderForWorkspace(workspaceId);
  if (!provider || !provider.apiKey || !provider.name) {
    throw new Error(`❌ Provedor de IA não configurado para workspace ${workspaceId}`);
  }

  const name = provider.name.toLowerCase();

  if (name === 'gemini') {
    // Modelo e endpoint estáveis (2025): text-embedding-004 via v1beta
    return await getGeminiEmbeddingV1Beta({
      text,
      apiKey: provider.apiKey,
      model: provider.model || 'text-embedding-004',
    });
  }

  if (name === 'openai') {
    // Atualize o modelo conforme sua conta/limites (ex.: text-embedding-3-large)
    return await getOpenAIEmbedding({
      text,
      apiKey: provider.apiKey,
      model: provider.model || 'text-embedding-3-large',
    });
  }

  throw new Error(`❌ Provedor '${provider.name}' não suportado.`);
}

// ----------------------- Implementação: OpenAI -------------------------------
/**
 * @param {{ text: string, apiKey: string, model: string }} p
 * @returns {Promise<number[]>}
 */
async function getOpenAIEmbedding({ text, apiKey, model }) {
  const url = 'https://api.openai.com/v1/embeddings';

  const exec = async () => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ input: text, model }),
    });

    const rawBody = await res.text(); // sempre leia como texto primeiro
    let json;
    try {
      json = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      console.error('[OPENAI][RAW BODY]', rawBody?.slice(0, 400));
      throw new Error('Body não é JSON válido (OpenAI).');
    }

    if (!res.ok) {
      console.error('❌ OpenAI Embedding API Error:', {
        status: res.status,
        body: json || rawBody,
      });
      throw new Error(
        `Erro ao gerar embedding com OpenAI (status ${res.status}): ${
          json?.error?.message || rawBody || 'Erro desconhecido'
        }`
      );
    }

    const vector = json?.data?.[0]?.embedding;
    if (!Array.isArray(vector) || !vector.every(n => typeof n === 'number')) {
      throw new Error('OpenAI retornou vetor inválido.');
    }
    return vector;
  };

  return withRetry(exec, { attempts: 3, baseDelayMs: 600 });
}

// ----------------------- Implementação: Gemini v1beta ------------------------
/**
 * Google Generative Language API (v1beta)
 * Modelo: text-embedding-004
 * Endpoint: POST https://generativelanguage.googleapis.com/v1beta/models/{model}:embedContent?key=...
 *
 * Request:
 * {
 *   "content": { "parts": [ { "text": "..." } ] }
 * }
 *
 * Response:
 * {
 *   "embedding": { "values": [ ... ] }
 * }
 *
 * @param {{ text: string, apiKey: string, model: string }} p
 * @returns {Promise<number[]>}
 */
async function getGeminiEmbeddingV1Beta({ text, apiKey, model }) {
  const base = 'https://generativelanguage.googleapis.com/v1beta';
  const url = `${base}/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(apiKey)}`;

  // chunking defendendo limites (Gemini aceita textos grandes, mas é bom limitar)
  const chunks = splitTextIntoChunks(text, 3500); // ~3.5k chars por segurança
  if (!chunks.length) {
    throw new Error('Nenhum chunk válido para o Gemini.');
  }

  const vectors = [];

  for (const chunk of chunks) {
    const exec = async () => {
      const payload = {
        content: { parts: [{ text: chunk }] },
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const rawBody = await res.text();
      let json;
      try {
        json = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        console.error('[GEMINI][RAW BODY]', rawBody?.slice(0, 400));
        throw new Error('Body não é JSON válido (Gemini).');
      }

      if (!res.ok) {
        // Log detalhado para diagnóstico (status + corpo)
        console.error('❌ Gemini API Error:', {
          status: res.status,
          body: json || rawBody,
          model,
        });
        throw new Error(
          `Erro ao gerar embedding com Gemini (status ${res.status}): ${
            json?.error?.message || rawBody || 'Erro desconhecido'
          }`
        );
      }

      const vector = json?.embedding?.values;
      if (!Array.isArray(vector) || !vector.every(n => typeof n === 'number')) {
        console.error('[GEMINI][RESP]', JSON.stringify(json)?.slice(0, 400));
        throw new Error('Gemini retornou vetor inválido.');
      }

      return vector;
    };

    const vec = await withRetry(exec, { attempts: 3, baseDelayMs: 700 });
    vectors.push(vec);
  }

  // média simples dos vetores por chunk (mantém compatibilidade com seu pipeline)
  const finalVector = averageVectors(vectors);

  // validação final
  if (!Array.isArray(finalVector) || !finalVector.length || !finalVector.every(n => typeof n === 'number')) {
    throw new Error('Embedding final inválido (Gemini).');
  }

  return finalVector;
}
