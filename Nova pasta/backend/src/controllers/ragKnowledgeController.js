//backend/src/controllers/ragKnowledgeController.js

/**
 * =============================================================================
 * Controlador de Conhecimento RAG (por Campanha)
 * -----------------------------------------------------------------------------
 * - Converte IDs de forma coerente com o schema Prisma:
 * workspaceId => STRING
 * campaignId  => INT (opcional)
 * - Unifica limite de arquivo em 25 MB (alinhado ao Multer do alias).
 * - Política: uploads SEM campaignId não são aceitos (padrão seguro).
 * =============================================================================
 */

/**
 * =============================================================================
 * Controlador de Conhecimento RAG (por Campanha)
 * -----------------------------------------------------------------------------
 * - Converte IDs de forma coerente com o schema Prisma:
 *   workspaceId => STRING
 *   campaignId  => INT (opcional)
 * - Unifica limite de arquivo em 25 MB (alinhado ao Multer do alias).
 * - Política: uploads SEM campaignId não são aceitos (padrão seguro).
 * - Adiciona cabeçalhos "no-cache" nas respostas consumidas pelo frontend para
 *   evitar que o navegador/proxy sirva conteúdo stale após reindex/novo upload.
 * =============================================================================
 */

import {
  uploadFilesKnowledge,
  fetchAllKnowledge,
  removeKnowledge,
} from '../services/rag/knowledgeUploaderService.js';
import { prisma } from '../prisma.js';
import { logAudit } from '../services/auditService.js';
import { ragVectorQueue } from '../services/queues/ragVectorQueue.js';

/**
 * Helper: força respostas sem cache.
 * - Utilizado nas rotas que alimentam a UI (listagem e status) e nas que
 *   disparam efeitos (upload/reindex), para garantir atualização imediata.
 */
function setNoCache(res) {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  // Opcional: alguns CDNs/resolvers respeitam este cabeçalho adicional
  res.set('Surrogate-Control', 'no-store');
}

/**
 * ============================================================================
 * POST /api/rag/knowledge/upload
 * ============================================================================
 */
export async function uploadKnowledge(req, res, next) {
  console.log('--- [RAG] Controller: uploadKnowledge ---');
  try {
    // workspaceId como STRING (Prisma espera string)
    const workspaceIdRaw = req.user?.workspaceId ?? req.workspaceId;
    const workspaceId = String(workspaceIdRaw || '');
    if (!workspaceId) {
      return res.status(400).json({ error: 'workspaceId inválido.' });
    }

    const files = req.files;

    // campaignId pode vir do body/query/fields; manter como number (quando presente)
    let campaignId =
      req.body?.campaignId ||
      req.query?.campaignId ||
      (req.body?.fields && req.body.fields.campaignId);
    campaignId =
      campaignId !== undefined && campaignId !== null && campaignId !== ''
        ? Number(campaignId)
        : null;

    // ===================== Validação Básica =======================
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'Nenhum arquivo foi enviado.' });
    }

    // ----------- Política (sem legado) ----------------------------
    const aceitaLegado = false;
    if (!campaignId && !aceitaLegado) {
      return res.status(400).json({ error: 'É obrigatório informar o campaignId.' });
    }

    // ===================== RBAC da Campanha ========================
    if (campaignId) {
      if (!Number.isFinite(campaignId)) {
        return res.status(400).json({ error: 'campaignId inválido.' });
      }

      const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
      });
      if (!campaign) {
        return res.status(404).json({ error: 'Campanha não encontrada.' });
      }

      // Comparação coerente: workspaceId como string
      if (String(campaign.workspaceId) !== workspaceId) {
        return res.status(403).json({ error: 'Sem permissão para anexar arquivos a esta campanha.' });
      }
    }

    // =================== Validação dos Arquivos ===================
    const validationErrors = [];
    for (const file of files) {
      const { originalname, mimetype, buffer, size } = file || {};

      if (!buffer || buffer.length === 0) {
        validationErrors.push(`O arquivo "${originalname || '(sem nome)'}" está vazio ou corrompido.`);
      }
      if (!mimetype || typeof mimetype !== 'string') {
        validationErrors.push(`O arquivo "${originalname || '(sem nome)'}" não possui um tipo MIME válido.`);
      }
      // Limite unificado: 25 MB
      if (Number(size) > 25 * 1024 * 1024) {
        validationErrors.push(`O arquivo "${originalname || '(sem nome)'}" excede o limite de 25MB.`);
      }
    }
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Um ou mais arquivos são inválidos.',
        details: validationErrors,
      });
    }

    // ======================== Upload / Service =====================
    const createdRecords = await uploadFilesKnowledge(files, workspaceId, campaignId);

    // ✅ O Controller agora enfileira os jobs após a criação no banco
    for (const record of createdRecords) {
      await ragVectorQueue.add('vectorize', {
        knowledgeId: record.id,
        workspaceId: record.workspaceId,
        campaignId: record.campaignId,
      });
      console.info(`[RAG] Controller enfileirou p/ vetorização: knowledgeId=${record.id}`);
    }

    // ======================== Auditoria Persistente =================
    try {
      await logAudit({
        userId: req.user?.id || 'system',
        action: 'upload_rag_knowledge',
        entity: 'campaign',
        entityId: String(campaignId ?? ''),
        payload: {
          campaignId,
          workspaceId,
          legacy: !campaignId,
          files: files.map((f) => ({
            name: f?.originalname,
            size: f?.size,
            mimetype: f?.mimetype,
          })),
        },
      });
    } catch (auditErr) {
      console.warn('[audit] Falha ao registrar auditoria de upload RAG:', auditErr?.message || auditErr);
    }

    // ======================== Resposta Final =======================
    setNoCache(res);
    return res.status(201).json({
      success: true,
      campaignId,
      data: createdRecords,
      message: 'Documentos anexados e enviados para vetorização/contextualização RAG.',
    });
  } catch (err) {
    console.error('[uploadKnowledge] Erro inesperado ao processar upload:', err);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        error: 'Ocorreu uma falha interna no servidor ao processar sua requisição.',
        details: err?.message || String(err),
      });
    }
  }
}

/**
 * ============================================================================
 * GET /api/rag/knowledge?campaignId=...
 * - Lista documentos associados ao workspace/campanha.
 * - **Sem cache** para refletir mudanças logo após upload/delete/reindex.
 * ============================================================================
 */
export async function listKnowledge(req, res) {
  try {
    const workspaceIdRaw = req.user?.workspaceId ?? req.workspaceId;
    const workspaceId = String(workspaceIdRaw || '');
    if (!workspaceId) {
      return res.status(400).json({ success: false, error: 'workspaceId inválido.' });
    }

    const campaignIdRaw = req.query?.campaignId;
    const campaignId =
      campaignIdRaw !== undefined && campaignIdRaw !== null && campaignIdRaw !== ''
        ? Number(campaignIdRaw)
        : undefined;

    if (campaignId !== undefined && !Number.isFinite(campaignId)) {
      return res.status(400).json({ success: false, error: 'campaignId inválido.' });
    }

    const items = await fetchAllKnowledge(workspaceId, campaignId);

    setNoCache(res);
    return res.json({ success: true, data: items });
  } catch (err) {
    console.error('[listKnowledge] Erro:', err);
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

/**
 * ============================================================================
 * DELETE /api/rag/knowledge/:id
 * - Remove um documento de conhecimento pelo ID (UUID).
 * - Resposta não é cacheável por natureza, mas mantemos coerência.
 * ============================================================================
 */
export async function deleteKnowledge(req, res) {
  try {
    const workspaceIdRaw = req.user?.workspaceId ?? req.workspaceId;
    const workspaceId = String(workspaceIdRaw || '');
    if (!workspaceId) {
      return res.status(400).json({ success: false, error: 'workspaceId inválido.' });
    }

    const { id } = req.params;
    const knowledgeId = String(id);

    if (!knowledgeId || knowledgeId.length < 16) { // Simples sanidade, UUID tem 36 chars
      return res.status(400).json({ success: false, error: 'id inválido.' });
    }

    await removeKnowledge(knowledgeId, workspaceId);

    setNoCache(res);
    return res.json({ success: true });
  } catch (err) {
    console.error('[deleteKnowledge] Erro:', err);
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

/**
 * Retorna status da indexação RAG de uma campanha específica
 * - totalDocs: total de arquivos da campanha
 * - indexedDocs: já vetorizados com sucesso
 * - pendingDocs: ainda pendentes ou com erro
 * - lastError: última falha registrada (se houver)
 * - **Sem cache** para que a barra de status reflita o estado atual.
 */
export async function getCampaignRagStatus(req, res) {
  try {
    const campaignId = Number(req.params.id);
    const workspaceId = req.user?.workspaceId ?? req.workspaceId;

    if (!Number.isFinite(campaignId) || !workspaceId) {
      return res.status(400).json({ error: 'Parâmetros ausentes ou inválidos' });
    }

    const docs = await prisma.ragKnowledge.findMany({
      where: { campaignId: Number(campaignId), workspaceId: String(workspaceId) },
      orderBy: { updatedAt: 'desc' }
    });

    const totalDocs = docs.length;
    const indexedDocs = docs.filter(d => d.status === 'VECTORIZED').length;
    const pendingDocs = docs.filter(d => d.status === 'PENDING').length;
    const lastError = docs.find(d => d.status === 'ERROR')?.lastError || null;

    setNoCache(res);
    return res.json({
      success: true,
      status: { totalDocs, indexedDocs, pendingDocs, lastError }
    });
  } catch (err) {
    console.error('[RAG] Erro ao obter status:', err);
    return res.status(500).json({ error: 'Erro interno ao consultar status' });
  }
}

/**
 * Reprocessa (reindexa) os documentos de uma campanha
 * - Envia todos os arquivos da campanha novamente para vetorização
 * - **Sem cache** para que o frontend perceba a mudança imediatamente.
 */
export async function reindexCampaignKnowledge(req, res) {
  try {
    const campaignId = Number(req.params.id);
    const workspaceId = req.user?.workspaceId ?? req.workspaceId;

    if (!Number.isFinite(campaignId) || !workspaceId) {
      return res.status(400).json({ error: 'Parâmetros ausentes ou inválidos' });
    }

    const docs = await prisma.ragKnowledge.findMany({
      where: { campaignId: Number(campaignId), workspaceId: String(workspaceId) },
    });

    const reprocessed = [];

    for (const doc of docs) {
      // 1. Reseta o status no banco de dados
      await prisma.ragKnowledge.update({
        where: { id: doc.id },
        data: {
          status: 'PENDING',
          lastError: null,
          updatedAt: new Date(),
        }
      });

      // 2. Re-enfileira o job para ser vetorizado novamente
      await ragVectorQueue.add('vectorize', {
        knowledgeId: doc.id,
        workspaceId: doc.workspaceId,
        campaignId: doc.campaignId,
      });

      reprocessed.push(doc.id);
    }

    setNoCache(res);
    return res.json({
      success: true,
      message: `Reindexação iniciada para ${reprocessed.length} documentos.`,
      reprocessedCount: reprocessed.length,
    });
  } catch (err) {
    console.error('[RAG] Erro ao reindexar campanha:', err);
    return res.status(500).json({ error: 'Erro interno ao reindexar documentos' });
  }
}
