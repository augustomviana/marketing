/**
 * =============================================================================
 * backend/src/services/ia/providerService.js
 * -----------------------------------------------------------------------------
 * Fábrica de provedores de IA (robusta)
 * - Case-insensitive + aliases (ex.: 'google', 'gpt' → mapeia certo)
 * - Saneamento de options (model/temperature/maxTokens/timeoutMs)
 * - Mensagens de erro acionáveis e contexto de instância
 * =============================================================================
 */

import { GeminiProvider } from './providers/GeminiProvider.js';
import { OpenAIProvider } from './providers/OpenAIProvider.js';
import { MistralProvider } from './providers/MistralProvider.js';

// Defaults globais coerentes com os providers
const DEFAULT_OPTIONS = Object.freeze({
  model: 'gemini-1.5-flash',
  temperature: 0.7,
  maxTokens: 2048,
  timeoutMs: 30_000,
});

// Aliases comuns para resiliente mapeamento de provider
const ALIASES = Object.freeze({
  gemini: 'gemini',
  google: 'gemini',
  'google-gemini': 'gemini',

  openai: 'openai',
  gpt: 'openai',
  'gpt-3.5-turbo': 'openai',
  'gpt-4': 'openai',
  'gpt-4o': 'openai',

  mistral: 'mistral',
});

const PROVIDERS = Object.freeze({
  gemini: GeminiProvider,
  openai: OpenAIProvider,
  mistral: MistralProvider,
});

/**
 * Normaliza provider (case-insensitive + aliases).
 */
function normalizeProviderName(name) {
  const key = String(name || '').trim().toLowerCase();
  return ALIASES[key] || key; // se não tiver alias, tenta a chave original normalizada
}

/**
 * Saneia options para nunca propagar undefined aos providers.
 */
function sanitizeOptions(input = {}) {
  const o = (input && typeof input === 'object') ? input : {};
  return {
    ...o,
    model: o.model || DEFAULT_OPTIONS.model,
    temperature:
      typeof o.temperature === 'number' && o.temperature >= 0 && o.temperature <= 1
        ? o.temperature
        : DEFAULT_OPTIONS.temperature,
    maxTokens: Number.isFinite(o.maxTokens) ? o.maxTokens : DEFAULT_OPTIONS.maxTokens,
    timeoutMs: Number.isFinite(o.timeoutMs) ? o.timeoutMs : DEFAULT_OPTIONS.timeoutMs,
  };
}

/**
 * Instancia o provedor correto com base na config do banco.
 * @param {Object} config
 * @param {string} config.provider
 * @param {string} [config.apiKey]
 * @param {Object} [config.options]
 * @returns {IAProvider}
 */
export function getIAProvider(config = {}) {
  const rawProvider = config.provider;
  const provider = normalizeProviderName(rawProvider);
  const ProviderClass = PROVIDERS[provider];

  if (!provider || !ProviderClass) {
    throw new Error(
      `Provedor IA não suportado: "${rawProvider}". ` +
      `Suportados: ${Object.keys(PROVIDERS).join(', ')}.`
    );
  }

  // Saneia options de forma consistente entre todos os providers
  const options = sanitizeOptions(config.options);

  // apiKey pode ser opcional (ex.: provedor local). Validação leve:
  const apiKey = config.apiKey ?? '';
  if (!apiKey) {
    // Não bloqueia por padrão, mas dá pista forte no log do caller.
    // Se quiser bloquear, troque por:
    // throw new Error(`API key ausente para provider "${provider}".`);
  }

  try {
    const instance = new ProviderClass(apiKey, options);

    // Checagem de contrato mínima
    if (typeof instance.generate !== 'function') {
      throw new Error(`Provider "${provider}" não implementa método generate().`);
    }
    return instance;
  } catch (e) {
    // Erro com contexto para depuração mais rápida
    const ctx = {
      provider,
      hasApiKey: Boolean(apiKey),
      options,
    };
    throw new Error(`[getIAProvider] Falha ao instanciar "${provider}": ${e.message} | ctx=${JSON.stringify(ctx)}`);
  }
}
