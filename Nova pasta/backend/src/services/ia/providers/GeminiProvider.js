/**
 * =============================================================================
 * backend/src/services/ia/providers/GeminiProvider.js
 * -----------------------------------------------------------------------------
 * Provider Gemini robusto:
 * - Defaults à prova de falha (model/temperature/maxTokens/timeout)
 * - Validação de prompt e apiKey
 * - generate() e generateResponse() com timeout e parsing resiliente
 * - Tratamento explícito de erros (401/403/429/safety blocks)
 * - getEmbeddings() implementado (texto único e batch)
 * =============================================================================
 */

import { IAProvider } from '../IAProvider.js';

const DEFAULTS = Object.freeze({
  model: 'gemini-1.5-flash',
  temperature: 0.7,
  maxTokens: 2048,
  timeoutMs: 30_000,
});

function clampTemperature(t) {
  if (typeof t !== 'number') return DEFAULTS.temperature;
  if (t < 0) return 0;
  if (t > 1) return 1;
  return t;
}

function joinPartsText(parts) {
  if (!Array.isArray(parts)) return '';
  return parts
    .map(p => (typeof p?.text === 'string' ? p.text : ''))
    .filter(Boolean)
    .join('\n');
}

export class GeminiProvider extends IAProvider {
  constructor(apiKey, options = {}) {
    super(apiKey, options);
    this.model = options?.model || DEFAULTS.model;
    this.temperature = clampTemperature(options?.temperature);
    this.maxTokens = Number.isFinite(options?.maxTokens) ? options.maxTokens : DEFAULTS.maxTokens;
    this.timeoutMs = Number.isFinite(options?.timeoutMs) ? options.timeoutMs : DEFAULTS.timeoutMs;

    if (!this.apiKey || typeof this.apiKey !== 'string') {
      console.warn('[GeminiProvider] apiKey ausente ou inválida.');
    }
  }

  /**
   * Método principal compatível com IAProvider
   * @param {{ prompt: string, model?: string, temperature?: number, maxTokens?: number }} params
   * @returns {Promise<{ response: string, model: string }>}
   */
  async generate({ prompt, model, temperature, maxTokens } = {}) {
    if (typeof prompt !== 'string' || !prompt.trim()) {
      throw new Error('Prompt inválido para GeminiProvider.generate().');
    }

    // Reflição de defaults em tempo de chamada
    const usedModel = model || this.model || DEFAULTS.model;
    const usedTemperature = clampTemperature(
      temperature ?? this.temperature ?? DEFAULTS.temperature
    );
    const usedMaxTokens = Number.isFinite(maxTokens) ? maxTokens : (this.maxTokens ?? DEFAULTS.maxTokens);

    const result = await this.generateResponse({
      prompt,
      model: usedModel,
      temperature: usedTemperature,
      maxTokens: usedMaxTokens,
    });

    if (!result?.success) {
      // Propaga erro com mensagem útil
      throw new Error(result?.error || 'Falha na geração Gemini.');
    }

    return {
      response: result.response,
      model: usedModel,
    };
  }

  /**
   * Chamada direta à API do Gemini (Generate Content)
   * @param {{ prompt: string, model: string, temperature: number, maxTokens: number }} p
   * @returns {Promise<{ success: boolean, response?: string, error?: string, provider: 'gemini' }>}
   */
  async generateResponse(p) {
    const { prompt, model, temperature, maxTokens } = p;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`;

    // Timeout via AbortController
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      if (!this.apiKey) {
        return { success: false, error: 'API key não configurada para Gemini.', provider: 'gemini' };
      }

      const body = {
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
        // Opcional: regras de segurança se desejar controlar bloqueios
        // safetySettings: [{ category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' }],
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timer);

      const data = await response.json().catch(() => ({}));

      // HTTP errors explícitos
      if (!response.ok) {
        const code = response.status;
        if (code === 401 || code === 403) {
          return { success: false, error: `Credenciais inválidas/ausentes (HTTP ${code}).`, provider: 'gemini' };
        }
        if (code === 429) {
          return { success: false, error: 'Rate limit/Quota excedida (HTTP 429).', provider: 'gemini' };
        }
        const details = typeof data === 'object' ? JSON.stringify(data) : String(data);
        return { success: false, error: `Erro HTTP ${code}: ${details}`, provider: 'gemini' };
      }

      // Bloqueios de segurança / respostas malformadas
      if (data?.promptFeedback?.blockReason) {
        return {
          success: false,
          error: `Conteúdo bloqueado por safety (${data.promptFeedback.blockReason}).`,
          provider: 'gemini',
        };
      }

      const candidate = data?.candidates?.[0];
      const parts = candidate?.content?.parts;
      const text = joinPartsText(parts);

      if (!text) {
        return { success: false, error: 'Resposta vazia ou malformada da API Gemini.', provider: 'gemini' };
      }

      return {
        success: true,
        response: text,
        provider: 'gemini',
        model,
      };
    } catch (err) {
      clearTimeout(timer);
      if (err?.name === 'AbortError') {
        return { success: false, error: `Timeout após ${this.timeoutMs}ms.`, provider: 'gemini' };
      }
      return { success: false, error: err?.message || 'Erro desconhecido na chamada Gemini.', provider: 'gemini' };
    }
  }

  /**
   * Embeddings via Gemini
   * - Suporta string única (embedContent) e array de strings (batchEmbedContents)
   * @param {string|string[]} input
   * @returns {Promise<{ embeddings: number[][] }>}
   */
  async getEmbeddings(input) {
    if (!this.apiKey) {
      throw new Error('API key não configurada para embeddings Gemini.');
    }

    const isBatch = Array.isArray(input);
    const model = 'text-embedding-004';

    if (!isBatch && (typeof input !== 'string' || !input.trim())) {
      throw new Error('Texto inválido para embeddings.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      if (!isBatch) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${this.apiKey}`;
        const body = {
          content: { parts: [{ text: input }] },
        };

        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        clearTimeout(timer);
        const data = await resp.json().catch(() => ({}));

        if (!resp.ok) {
          throw new Error(`Embeddings HTTP ${resp.status}: ${JSON.stringify(data)}`);
        }

        const vector = data?.embedding?.value;
        if (!Array.isArray(vector)) {
          throw new Error('Resposta de embeddings malformada.');
        }

        return { embeddings: [vector] };
      } else {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents?key=${this.apiKey}`;
        const requests = input.map((text) => ({
          model,
          content: { parts: [{ text }] },
        }));

        const body = { requests };

        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        clearTimeout(timer);
        const data = await resp.json().catch(() => ({}));

        if (!resp.ok) {
          throw new Error(`Batch embeddings HTTP ${resp.status}: ${JSON.stringify(data)}`);
        }

        const vectors = data?.embeddings?.map((e) => e?.value).filter(Array.isArray);
        if (!vectors || vectors.length !== input.length) {
          throw new Error('Resposta de batch embeddings malformada.');
        }

        return { embeddings: vectors };
      }
    } catch (err) {
      clearTimeout(timer);
      throw new Error(`[GeminiProvider][Embeddings] ${err?.message || 'Erro desconhecido.'}`);
    }
  }
}
