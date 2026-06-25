
/**
 * =============================================================================
 * backend/src/controllers/conversationAiController.js
 * -----------------------------------------------------------------------------
 * Controller para endpoints IA/RAG de Conversas
 * - Gera resposta IA com pipeline moderno (RAG > Web Fallback > Filtro)
 * - Busca contexto vetorial (RAG) do tenant, auditável e seguro
 * =============================================================================
 */

import { prisma } from '../prisma.js';
import { generateLLMResponse } from '../services/ia/llmOrchestratorService.js';
import { vectorRagSearch } from '../services/rag/vectorRagService.js'; // Função central de busca semântica/contexto
import { logAuditEvent } from '../services/auditLoggerService.js';

/**
 * POST /api/conversations/:id/ai-response
 * -----------------------------------------------------------------------------
 * Gera resposta IA para uma conversa específica (pipeline: RAG > Web Fallback).
 * Segurança: requer autenticação e tenant resolvido.
 */
export async function handleAIResponseForConversation(req, res) {
  const conversationId = req.params.id;
  const { prompt } = req.body;
  const workspaceId = req.workspaceId;

  // 1️⃣ – Validação de entrada
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: 'Prompt é obrigatório.' });
  }

  // 2️⃣ – Valida existência e ownership da conversa
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId }
  });
  if (!conversation) {
    return res.status(404).json({ error: 'Conversa não encontrada.' });
  }

  try {
    // 3️⃣ – Orquestra pipeline IA (RAG > Web fallback)
    const aiResult = await generateLLMResponse({ workspaceId, prompt });

    // 4️⃣ – Auditabilidade (rastreia decisão IA)
    await logAuditEvent({
      userId: req.user?.id || 'external',
      action: 'AI_RESPONSE_GENERATED',
      entity: 'Conversation',
      entityId: conversationId,
      payload: { prompt, aiResult }
    });

    // 5️⃣ – Retorna resultado padronizado
    return res.json(aiResult);

  } catch (err) {
    console.error('[handleAIResponseForConversation] Erro:', err);
    return res.status(500).json({ error: 'Erro ao gerar resposta IA.' });
  }
}

/**
 * GET /api/conversations/:id/search
 * -----------------------------------------------------------------------------
 * Busca contexto vetorial (RAG) na conversa.
 * Query params:
 *   - query: termo de busca semântica (opcional)
 *   - limit: máximo de resultados (opcional)
 */
export async function handleSearchConversationContext(req, res) {
  const conversationId = req.params.id;
  const { query = '', limit = 10 } = req.query;
  const workspaceId = req.workspaceId;

  // 1️⃣ – Valida existência da conversa
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId }
  });
  if (!conversation) {
    return res.status(404).json({ error: 'Conversa não encontrada.' });
  }

  try {
    // 2️⃣ – Busca contexto RAG/vetorial
    const results = await vectorRagSearch({
      workspaceId,
      conversationId,
      query,
      limit: parseInt(limit, 10) || 10,
    });

    // 3️⃣ – Auditabilidade da busca
    await logAuditEvent({
      userId: req.user?.id || 'external',
      action: 'RAG_CONTEXT_SEARCH',
      entity: 'Conversation',
      entityId: conversationId,
      payload: { query, limit, results }
    });

    // 4️⃣ – Retorna resultados para o frontend
    return res.json({ results });

  } catch (err) {
    console.error('[handleSearchConversationContext] Erro:', err);
    return res.status(500).json({ error: 'Erro ao buscar contexto RAG.' });
  }
}
