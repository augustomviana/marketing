/**
 * =============================================================================
 * backend/src/controllers/aiConfigController.js
 * -----------------------------------------------------------------------------
 * Controlador para as rotas de configuração de IA (multi-tenant)
 *
 * GET   /api/ai-config      -> getAiConfig(req, res)
 * PATCH /api/ai-config      -> patchAiConfig(req, res)
 *
 * OBJETIVO:
 * - getAiConfig: buscar a configuração ativa de IA para o workspace identificado.
 * - patchAiConfig: criar ou atualizar a configuração de IA (provider, apiKey, enabled, options).
 * - Garantir resposta uniforme { success, data } ou { success: false, error }.
 * - Tratar erros de forma clara e registrar logs para depuração.
 * - Forçar defaults em options (model, temperature, maxTokens) para evitar undefined.
 * =============================================================================
 */

import { prisma } from "../prisma.js";

/** Defaults robustos para IA */
const DEFAULT_OPTIONS = Object.freeze({
  model: "gemini-1.5-flash",
  maxTokens: 2048,
  temperature: 0.7,
});

/**
 * Normaliza e valida o objeto options antes de expor ou persistir:
 * - Injeta defaults quando ausentes.
 * - Mantém outras chaves que possam existir por compatibilidade futura.
 */
function sanitizeOptions(input = {}) {
  const o = typeof input === "object" && input !== null ? input : {};
  return {
    ...o,
    model: o.model || DEFAULT_OPTIONS.model,
    maxTokens: Number.isFinite(o.maxTokens) ? o.maxTokens : DEFAULT_OPTIONS.maxTokens,
    temperature:
      typeof o.temperature === "number" && o.temperature >= 0 && o.temperature <= 1
        ? o.temperature
        : DEFAULT_OPTIONS.temperature,
  };
}

/**
 * GET /api/ai-config
 * -----------------------------------------------------------------------------
 * Recupera a configuração de IA do workspace atual.
 * Estratégia:
 * 1) Tenta pegar a config habilitada mais recente.
 * 2) Fallback: pega a mais recente (mesmo desabilitada).
 * 3) Se não houver nenhuma, retorna placeholder com defaults.
 */
export async function getAiConfig(req, res) {
  try {
    const workspaceId = req.workspaceId ?? req.user?.workspaceId;
    if (!workspaceId) {
      return res
        .status(400)
        .json({ success: false, error: "workspaceId ausente no contexto da requisição." });
    }

    // 1) Preferir habilitada mais recente
    let config =
      (await prisma.aiConfig.findFirst({
        where: { workspaceId: String(workspaceId), enabled: true },
        orderBy: { updatedAt: "desc" },
      })) ||
      // 2) Senão, qualquer uma mais recente
      (await prisma.aiConfig.findFirst({
        where: { workspaceId: String(workspaceId) },
        orderBy: { updatedAt: "desc" },
      }));

    if (!config) {
      // 3) Placeholder com defaults (não quebra o frontend)
      return res.json({
        success: true,
        data: {
          id: null,
          workspaceId: String(workspaceId),
          provider: "gemini",
          apiKey: "",
          enabled: false,
          options: { ...DEFAULT_OPTIONS },
        },
      });
    }

    // Normaliza options SEMPRE
    const normalized = {
      ...config,
      options: sanitizeOptions(config.options),
    };

    return res.json({ success: true, data: normalized });
  } catch (err) {
    console.error("[aiConfigController] getAiConfig error:", err);
    return res
      .status(500)
      .json({ success: false, error: "Erro interno ao buscar configuração de IA." });
  }
}

/**
 * PATCH /api/ai-config
 * -----------------------------------------------------------------------------
 * Cria ou atualiza a configuração de IA do workspace.
 * Body esperado: { provider, apiKey?, enabled?, options? }
 *
 * Observações de design:
 * - Não obriga apiKey (pode ser vazia em dev ou providers locais).
 * - `enabled` só é alterado se vier no corpo (PATCH sem efeito colateral).
 * - `options` sempre normalizado (injeta defaults, incluindo model).
 * - Usa chave composta (workspaceId, provider) para upsert.
 */
export async function patchAiConfig(req, res) {
  try {
    const workspaceId = req.workspaceId ?? req.user?.workspaceId;
    if (!workspaceId) {
      return res
        .status(400)
        .json({ success: false, error: "workspaceId ausente no contexto da requisição." });
    }

    const { provider, apiKey, enabled, options } = req.body ?? {};

    if (!provider || typeof provider !== "string") {
      return res
        .status(400)
        .json({ success: false, error: 'O campo "provider" é obrigatório e deve ser string.' });
    }

    // Normaliza options SEMPRE (se vier undefined, vira defaults)
    const safeOptions = sanitizeOptions(options);

    // Construção segura do UPDATE (PATCH real: só altera o que veio)
    const updateData = {
      options: safeOptions,
    };
    if (apiKey !== undefined) updateData.apiKey = apiKey;
    if (enabled !== undefined) updateData.enabled = Boolean(enabled);

    const updated = await prisma.aiConfig.upsert({
      where: {
        workspaceId_provider: { workspaceId: String(workspaceId), provider },
      },
      create: {
        workspaceId: String(workspaceId),
        provider,
        apiKey: apiKey ?? "",
        enabled: enabled === undefined ? false : Boolean(enabled),
        options: safeOptions,
      },
      update: updateData,
    });

    // Retorna normalizado (garantia extra para o consumidor)
    return res.json({
      success: true,
      data: {
        ...updated,
        options: sanitizeOptions(updated.options),
      },
    });
  } catch (err) {
    console.error("[aiConfigController] patchAiConfig error:", err);
    return res
      .status(500)
      .json({ success: false, error: "Erro interno ao atualizar configuração de IA." });
  }
}
