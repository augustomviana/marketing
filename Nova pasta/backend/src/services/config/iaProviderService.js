/**
 * =============================================================================
 * backend/src/services/config/iaProviderService.js
 * -----------------------------------------------------------------------------
 * Serviço de resolução dinâmica de provedor de IA (LLM) - SÓLIDO e defensivo
 * - Prioriza AiConfig (novo), faz fallback para IaProvider (legado).
 * - NUNCA retorna options sem `model`, `temperature`, `maxTokens`.
 * - NÃO usa apiKey "fake". Se não houver, sinaliza no retorno/health.
 * - Evita parseInt em workspaceId (respeita tipo do schema Prisma).
 * - Usa nullish coalescing (??) para não engolir valores válidos como 0.
 *
 * [ATUALIZAÇÃO 2025-08-16]
 * - ✅ `generateAIResponse` agora aceita `systemPrompt` (guardrails) e suporta
 *   tanto providers baseados em mensagens (`chat`) quanto em prompt único (`generate`).
 * - ✅ Compatibilidade preservada: chamadas antigas sem `systemPrompt` continuam válidas.
 * - ✅ `tryGenerateAIResponse` propaga `systemPrompt` sem quebrar legados.
 * =============================================================================
 */

import { prisma } from '../../prisma.js';
import { getIAProvider } from '../ia/providerService.js';

const DEFAULT_OPTIONS = Object.freeze({
  model: 'gemini-1.5-flash',
  temperature: 0.7,
  maxTokens: 2048,
});

function normalizeOptions(input = {}) {
  const o = (input && typeof input === 'object') ? input : {};
  return {
    ...o,
    model: o.model || DEFAULT_OPTIONS.model,
    temperature:
      typeof o.temperature === 'number' && o.temperature >= 0 && o.temperature <= 1
        ? o.temperature
        : DEFAULT_OPTIONS.temperature,
    maxTokens: Number.isFinite(o.maxTokens) ? o.maxTokens : DEFAULT_OPTIONS.maxTokens,
  };
}

/**
 * Retorna a config ativa do workspace.
 * Estratégia:
 * 1) AiConfig habilitada (mais recente) — SE o model existir no Prisma.
 * 2) Fallback: IaProvider (legado) ativo — SE o model existir no Prisma.
 * 3) Se nada encontrado: retorna objeto desabilitado com defaults (sem apiKey fake).
 *
 * ⚠️ Tolerante a esquemas Prisma diferentes: usa optional chaining e warnings
 *    quando os models não existem (evita TypeError: ... of undefined).
 */
export async function getActiveProviderForWorkspace(workspaceId) {
  if (!workspaceId) {
    throw new Error('workspaceId é obrigatório em getActiveProviderForWorkspace().');
  }

  const wsId = String(workspaceId); // evita parseInt: respeita schema que pode ser string

  try {
    let config = null;

    // 1) AiConfig habilitada mais recente (se existir no schema)
    if (prisma.aiConfig?.findFirst) {
      config = await prisma.aiConfig.findFirst({
        where: { workspaceId: wsId, enabled: true },
        orderBy: { updatedAt: 'desc' },
      });
    } else {
      console.warn('[iaProviderService] Modelo prisma.aiConfig não existe — ignorando lookup AiConfig.');
    }

    // 2) Fallback legado: IaProvider (se existir no schema)
    if (!config) {
      if (prisma.iaProvider?.findFirst) {
        const legacy = await prisma.iaProvider.findFirst({
          where: { workspaceId: wsId, isActive: true },
          orderBy: { updatedAt: 'desc' },
        });

        if (legacy) {
          config = {
            provider: legacy.type, // ex: 'openai', 'gemini'
            apiKey: legacy.apiKey || '',
            enabled: true,
            options: normalizeOptions({
              model: legacy.model,
              temperature: legacy.temperature,
              maxTokens: legacy.maxTokens,
            }),
          };
        }
      } else {
        console.warn('[iaProviderService] Modelo prisma.iaProvider não existe — ignorando fallback legado.');
      }
    }

    // 3) Nada encontrado: retorna desabilitado com defaults (sem apiKey fake)
    if (!config) {
      return {
        name: 'gemini',
        apiKey: '', // vazio, para o caller decidir o que fazer
        enabled: false,
        options: { ...DEFAULT_OPTIONS },
      };
    }

    // Normaliza options SEMPRE
    return {
      name: config.provider,
      apiKey: config.apiKey || '',
      enabled: config.enabled ?? true, // AiConfig pode não ter vindo com enabled no legado
      options: normalizeOptions(config.options),
    };
  } catch (error) {
    console.error('[iaProviderService] Erro ao buscar provider:', error);
    // Retorno seguro porém desabilitado — sem mascarar com chaves "fake"
    return {
      name: 'gemini',
      apiKey: '',
      enabled: false,
      options: { ...DEFAULT_OPTIONS },
      error: 'lookup-failed',
    };
  }
}

/**
 * Gera resposta via provider ativo.
 * Aceita override por chamada (model/temperature/maxTokens), com fallback seguro.
 *
 * [ATUALIZAÇÃO]: suporta `systemPrompt` e providers com `chat(messages)` ou `generate(prompt)`.
 */
export async function generateAIResponse({ workspaceId, prompt, systemPrompt = null, ...opts }) {
  if (!workspaceId) throw new Error('workspaceId é obrigatório em generateAIResponse().');
  if (!prompt || typeof prompt !== 'string') throw new Error('prompt inválido.');

  const providerConfig = await getActiveProviderForWorkspace(workspaceId);
  const { name, apiKey, enabled, options } = providerConfig;

  // Bloqueia geração se não estiver habilitado ou sem apiKey
  if (!enabled || !apiKey) {
    return {
      response: '',
      model: 'provider-disabled-or-missing-key',
      warning: !enabled ? 'Provider desabilitado' : 'API key ausente',
    };
  }

  // Instancia provider
  let providerInstance;
  try {
    providerInstance = getIAProvider({
      provider: name,
      apiKey,
      options: options || DEFAULT_OPTIONS,
    });
    // Aceitamos provider com `chat` (mensagens) ou `generate` (prompt único).
    if (
      !providerInstance ||
      (typeof providerInstance.generate !== 'function' && typeof providerInstance.chat !== 'function')
    ) {
      throw new Error(`Provider ${name} inválido: faltando método generate() ou chat().`);
    }
  } catch (e) {
    return {
      response: '',
      model: 'provider-init-error',
      error: e.message,
    };
  }

  // Parâmetros com nullish coalescing (permite temperature=0, etc.)  
const params = {
  prompt,
  // Prefira o systemPrompt recebido por argumento; depois tente em opts; por fim o default das options
  systemPrompt: systemPrompt ?? opts.systemPrompt ?? options.systemPrompt,
  model: opts.model ?? options.model ?? DEFAULT_OPTIONS.model,
  temperature: opts.temperature ?? options.temperature ?? DEFAULT_OPTIONS.temperature,
  maxTokens: opts.maxTokens ?? options.maxTokens ?? DEFAULT_OPTIONS.maxTokens,
};



  try {
    // Se o provider suportar mensagens, use system + user; senão, concatene system+prompt
    if (typeof providerInstance.chat === 'function') {
      const result = await providerInstance.chat({
        ...params,
        messages: [
          ...(params.systemPrompt ? [{ role: 'system', content: params.systemPrompt }] : []),
          { role: 'user', content: prompt },
        ],
      });
      const responseText =
        result?.response ??
        result?.text ??
        result?.choices?.[0]?.message?.content ??
        '';
      const usedModel = result?.model ?? params.model;

      if (!responseText) {
        return {
          response: '',
          model: 'empty-response',
          warning: 'Provider retornou resposta vazia',
        };
      }
      return { response: responseText, model: usedModel };
    } else {
      // Fallback legado: um único prompt concatenando system + user
      const mergedPrompt = params.systemPrompt ? `${params.systemPrompt}\n\n${prompt}` : prompt;

      const result = await providerInstance.generate({ ...params, prompt: mergedPrompt });
      const responseText = result?.response ?? result?.text ?? '';
      const usedModel = result?.model ?? params.model;

      if (!responseText) {
        return {
          response: '',
          model: 'empty-response',
          warning: 'Provider retornou resposta vazia',
        };
      }
      return { response: responseText, model: usedModel };
    }
  } catch (error) {
    console.error('[iaProviderService] Erro na geração de resposta:', error);
    return {
      response: '',
      model: 'generation-error',
      error: error.message,
    };
  }
}

/**
 * novo: retorna null quando provider está desabilitado/sem chave.
 * Útil para fluxos tolerantes (ex.: enriquecimento opcional).
 * [ATUALIZAÇÃO]: propaga `systemPrompt` para manter guardrails quando usado.
 */
export async function tryGenerateAIResponse({ workspaceId, prompt, systemPrompt = null, ...opts }) {
  const cfg = await getActiveProviderForWorkspace(workspaceId);
  if (!cfg?.enabled || !cfg?.apiKey) return null; // <- tolerante

  const base = await generateAIResponse({ workspaceId, prompt, systemPrompt, ...opts });
  // se houver erro duro, trate como null para quem optar por tolerância
  if (
    !base ||
    base.model === 'generation-error' ||
    base.model === 'provider-init-error'
  ) {
    return null;
  }
  // normaliza para string (ou null)
  return (base.response ?? '').trim() || null;
}

/**
 * opcional: helper rápido de health sem exceção
 */
export async function getProviderHealthLite(workspaceId) {
  try {
    return await checkProviderHealth(workspaceId);
  } catch {
    return { configured: false, status: 'error' };
  }
}

/**
 * Health-check do provider configurado para o workspace.
 */
export async function checkProviderHealth(workspaceId) {
  try {
    const cfg = await getActiveProviderForWorkspace(workspaceId);
    const health = {
      configured: Boolean(cfg?.name),
      provider: cfg?.name || null,
      enabled: Boolean(cfg?.enabled),
      hasApiKey: Boolean(cfg?.apiKey),
      model: cfg?.options?.model || DEFAULT_OPTIONS.model,
      status: 'unknown',
    };

    if (!health.enabled) {
      health.status = 'disabled';
      health.message = 'Provider desabilitado';
      return health;
    }
    if (!health.hasApiKey) {
      health.status = 'no-api-key';
      health.message = 'API Key não configurada';
      return health;
    }

    try {
      const instance = getIAProvider({
        provider: cfg.name,
        apiKey: cfg.apiKey,
        options: cfg.options,
      });
      if (
        !instance ||
        (typeof instance.generate !== 'function' && typeof instance.chat !== 'function')
      ) {
        health.status = 'invalid-provider';
        health.message = 'Instância inválida (sem generate() ou chat())';
        return health;
      }
      // Chamada leve opcional (ping) poderia ser adicionada aqui.
      health.status = 'healthy';
      health.message = 'Provider configurado e funcional';
      return health;
    } catch (e) {
      health.status = 'instance-error';
      health.message = e.message;
      return health;
    }
  } catch (error) {
    return {
      configured: false,
      status: 'error',
      message: error.message,
    };
  }
}
