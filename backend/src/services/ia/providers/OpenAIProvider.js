/**
 * =============================================================================
 * backend/src/services/ia/providers/OpenAIProvider.js
 * -----------------------------------------------------------------------------
 * Provider OpenAI (Chat Completions + Embeddings) — robusto e defensivo
 * - Defaults à prova de falhas (model/temperature/maxTokens/timeout)
 * - Nullish coalescing (aceita temperature=0)
 * - Timeout via AbortController (evita jobs/requests pendurados)
 * - Tratamento explícito de erros (401/403/429) e respostas malformadas
 * - Embeddings implementado (input string ou array)
 * =============================================================================
 */

import { IAProvider } from '../IAProvider.js';

const DEFAULTS = Object.freeze({
  model: 'gpt-3.5-turbo',
  temperature: 0.7,
  maxTokens: 2048,
  timeoutMs: 30_000,
  embeddingsModel: 'text-embedding-3-small',
});

function clampTemperature(t) {
  if (typeof t !== 'number') return DEFAULTS.temperature;
  if (t < 0) return 0;
  if (t > 2) return 2; // OpenAI permite até 2
  return t;
}

export class OpenAIProvider extends IAProvider {
  constructor(apiKey, options = {}) {
    super(apiKey, options);
    this.model = options?.model || DEFAULTS.model;
    this.temperature = clampTemperature(options?.temperature);
    this.maxTokens = Number.isFinite(options?.maxTokens) ? options.maxTokens : DEFAULTS.maxTokens;
    this.timeoutMs = Number.isFinite(options?.timeoutMs) ? options.timeoutMs : DEFAULTS.timeoutMs;

    if (!this.apiKey || typeof this.apiKey !== 'string') {
      console.warn('[OpenAIProvider] apiKey ausente ou inválida.');
    }
  }

  /**
   * Assinatura padrão: provider.generate({ prompt, model?, temperature?, maxTokens? })
   * Retorna { response, model }
   */
  async generate({ prompt, model, temperature, maxTokens } = {}) {
    if (typeof prompt !== 'string' || !prompt.trim()) {
      throw new Error('Prompt inválido para OpenAIProvider.generate().');
    }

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
      throw new Error(result?.error || 'Falha na geração OpenAI.');
    }

    return {
      response: result.response,
      model: usedModel,
    };
  }

  /**
   * Chamada direta à OpenAI Chat Completions
   * @param {{ prompt: string, model: string, temperature: number, maxTokens: number }} p
   * @returns {Promise<{ success: boolean, response?: string, error?: string, provider: 'openai', model?: string }>}
   */
  async generateResponse(p) {
    const { prompt, model, temperature, maxTokens } = p;

    // Timeout via AbortController
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      if (!this.apiKey) {
        return { success: false, error: 'API key não configurada para OpenAI.', provider: 'openai' };
      }

      const body = {
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature,
        max_tokens: maxTokens,
      };

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timer);

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const code = response.status;
        if (code === 401 || code === 403) {
          return { success: false, error: `Credenciais inválidas/ausentes (HTTP ${code}).`, provider: 'openai' };
        }
        if (code === 429) {
          return { success: false, error: 'Rate limit/Quota excedida (HTTP 429).', provider: 'openai' };
        }
        const details = typeof data === 'object' ? JSON.stringify(data) : String(data);
        return { success: false, error: `Erro HTTP ${code}: ${details}`, provider: 'openai' };
      }

      const text = data?.choices?.[0]?.message?.content;
      if (!text || typeof text !== 'string') {
        return { success: false, error: 'Resposta vazia ou malformada da API OpenAI.', provider: 'openai' };
      }

      return {
        success: true,
        response: text,
        provider: 'openai',
        model,
      };
    } catch (err) {
      clearTimeout(timer);
      if (err?.name === 'AbortError') {
        return { success: false, error: `Timeout após ${this.timeoutMs}ms.`, provider: 'openai' };
      }
      return { success: false, error: err?.message || 'Erro desconhecido na chamada OpenAI.', provider: 'openai' };
    }
  }

  /**
   * Embeddings (texto único ou array) usando /v1/embeddings
   * @param {string|string[]} input
   * @returns {Promise<{ embeddings: number[][], model: string }>}
   */
  async getEmbeddings(input) {
    if (!this.apiKey) {
      throw new Error('API key não configurada para embeddings OpenAI.');
    }

    const isArray = Array.isArray(input);
    if (!isArray && (typeof input !== 'string' || !input.trim())) {
      throw new Error('Texto inválido para embeddings.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const payload = {
        model: DEFAULTS.embeddingsModel,
        input: isArray ? input : [input],
      };

      const resp = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timer);

      const data = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        throw new Error(`Embeddings HTTP ${resp.status}: ${JSON.stringify(data)}`);
      }

      const vectors = data?.data?.map((d) => d?.embedding).filter(Array.isArray);
      if (!vectors || vectors.length !== (isArray ? input.length : 1)) {
        throw new Error('Resposta de embeddings malformada.');
      }

      return {
        embeddings: vectors,
        model: payload.model,
      };
    } catch (err) {
      clearTimeout(timer);
      throw new Error(`[OpenAIProvider][Embeddings] ${err?.message || 'Erro desconhecido.'}`);
    }
  }
}
