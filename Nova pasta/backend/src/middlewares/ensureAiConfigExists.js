// backend/src/middlewares/ensureAiConfigExists.js

/**
 * =============================================================================
 * Middleware: Garantir existência de AiConfig
 * -----------------------------------------------------------------------------
 * - Para cada request autenticada, verifica se já existe configuração de IA
 *   (AiConfig) para o workspace atual.
 * - Se não existir, cria um registro padrão com provider, opções e apiKey.
 * - Anexa o objeto `aiConfig` em `req.aiConfig` para uso downstream.
 * - Em caso de erro interno, retorna 500 e interrompe fluxo.
 * =============================================================================
 */
import { prisma } from '../prisma.js';

export async function ensureAiConfigExists(req, res, next) {
  const workspaceId = String(req.workspaceId);
  try {
    // usar findFirst em vez de findUnique
    let aiConfig = await prisma.aiConfig.findFirst({
      where: { workspaceId }
    });

    if (!aiConfig) {
      const apiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY || '';
      aiConfig = await prisma.aiConfig.create({
        data: {
          workspaceId,
          provider: 'gemini',
          enabled: false,
          apiKey,
          options: { temperature: 0.7, model: 'gemini-1.5-flash', maxTokens: 2048 }
        }
      });
      console.info(`[ensureAiConfigExists] Criado AiConfig para workspace ${workspaceId}`);
    }

    req.aiConfig = aiConfig;
    return next();
  } catch (err) {
    console.error(`[ensureAiConfigExists] Erro interno:`, err);
    return res.status(500).json({
      error: 'Erro interno ao garantir configuração de IA',
      detail: err.message
    });
  }
}
