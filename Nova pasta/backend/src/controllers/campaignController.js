//backend/src/controllers/campaignController.js

/**
 * Controller do módulo Campanhas.
 * Responsável por:
 * - Receber e validar leads via webhook/API,
 * - Gerenciar leads/campanhas (Kanban, filtros, busca rápida e paginação),
 * - Disparar mensagem automática de boas-vindas,
 * - Emitir eventos Socket.IO de atualização em tempo real para o frontend,
 * - Disparar envios em massa para fila BullMQ (escala, resiliência),
 * - Permitir reenvio manual de falhas, opt-out, integração em tempo real (Socket.IO),
 * - Gerenciar opt-out, 
 * - Garantir rastreabilidade via logs.
 * - CRUD de leads/campanhas, Kanban, filtro, paginação,
 * Reenvio manual, opt-out, integração em tempo real (Socket.IO),
 *
 * Observação: NÃO impacta módulos legados de contatos, grupos, conversas ou sessões.
 */


import { prisma } from '../prisma.js';
import { validateCampaignLeadPayload } from '../utils/campaignValidation.js';
import { logAudit } from '../services/auditService.js';
import { enviarMensagemBoasVindas } from '../services/welcomeMessageService.js';
import { emitLeadUpdate } from '../services/broadcastService.js';
import { enqueueMassSend } from '../services/broadcastQueue.js';
import { interpolateMessage } from '../utils/messageTemplate.js';
import { getIO } from '../socket.js';
import { mapStatusToKanban } from '../utils/statusMapper.js';
import { enrichCampaignFields } from '../services/campaignEnrichmentService.js';

/**
 * ================================================================
 * ✅ Lista todas as campanhas cadastradas no sistema
 * ---------------------------------------------------------------
 * GET /api/campaigns
 *
 * Retorna:
 * [
 *   { id, name },
 *   ...
 * ]
 *
 * Uso:
 * - Popular dropdowns ou tabelas gerais
 * - Listagem inicial no frontend
 *
 * Segurança:
 * - Protegido por middleware de autenticação (JWT)
 * ================================================================
 */
export async function listarCampanhas(req, res) {
  try {
    const userId = req.user?.id;
    const userWorkspaceId = req.user?.workspaceId;

    if (!userId || !userWorkspaceId) {
      return res.status(401).json({ error: 'Usuário não autenticado ou sem workspace' });
    }

    const { nome, query } = req.query;

    const where = {
  workspaceId: userWorkspaceId,
  deletedAt: null,
};


    if ((nome && nome.trim()) || (query && query.trim())) {
      where.nome = { contains: (nome ? nome.trim() : query.trim()), mode: 'insensitive' };
    }

    const campaigns = await prisma.campaign.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true, email: true, workspaceId: true } },
        _count: { select: { leads: true } },
      },
      orderBy: { created_at: 'desc' }, // ✅ schema
    });

    const campaignsWithSessionInfo = await Promise.all(
      campaigns.map(async (campaign) => {
        let hasActiveSession = false;
        let sessionInfo = null;

        try {
          const ownerSessions = await prisma.whatsappSession.findMany({
            where: { userId: campaign.ownerId, valid: true, status: { in: ['CONNECTED', 'AUTHENTICATED'] } },
            take: 1,
          });
          if (ownerSessions.length > 0) {
            hasActiveSession = true;
            sessionInfo = {
              type: 'owner',
              sessionId: ownerSessions[0].id,
              phoneNumber: ownerSessions[0].phoneNumber,
              status: ownerSessions[0].status,
            };
          }
        } catch (e) {
          console.warn('[listarCampanhas] falha ao consultar sessão WA:', e?.message);
        }

        // 🔎 "Criada por" resolvido só via log de criação (imutável)
        let creatorName = '—'; // ← [NOVO] evita confundir com “delegado para”
        try {
          const firstCreationLog = await prisma.campaignLog.findFirst({
            where: { campaign_id: campaign.id, action: 'campaign_created' },
            orderBy: { timestamp: 'asc' },
          });
          if (firstCreationLog?.payload?.creatorUserId) {
            const creator = await prisma.user.findUnique({
              where: { id: String(firstCreationLog.payload.creatorUserId) },
              select: { name: true, email: true },
            });
            creatorName = creator?.name || creator?.email || creatorName;
          }
        } catch (e) {
          console.warn('[listarCampanhas] falha ao resolver criador original:', e?.message);
        }

        return {
          id: campaign.id,
          name: campaign.nome,
          createdBy: creatorName,
          delegatedTo: campaign.owner?.name || campaign.owner?.email || '—',
          delegatedAt: campaign?.delegatedAt ?? null,      // ← [NOVO] expõe data de delegação
          createdAt: campaign?.created_at?.toISOString?.() ?? null,
          leadCount: campaign._count?.leads ?? 0,
          leadsCount: campaign._count?.leads ?? 0,
          initialMessage: campaign.initialMessage,
          ownerId: campaign.ownerId,
          owner: campaign.owner,
          hasActiveSession,
          sessionInfo,
        };
      })
    );

    return res.json({ success: true, campaigns: campaignsWithSessionInfo });
  } catch (error) {
    console.error('[CampaignController] Erro ao listar campanhas:', error);
    return res.status(500).json({ error: 'Erro interno do servidor', detail: error.message });
  }
}


/**
 * ================================================================
 * ✅ Cria um novo lead via Webhook/API
 * ---------------------------------------------------------------
 * POST /api/campaigns/novo-lead
 * 
 * Valida payload recebido e:
 * - Cria campanha se não existir
 * - Cria lead vinculado
 * - Loga ação para auditoria
 * - Emite evento realtime (Socket.IO)
 * - Dispara mensagem de boas-vindas de forma assíncrona
 * ================================================================
 */
export async function novoLeadWebhook(req, res) {
  try {
    const validation = validateCampaignLeadPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const { nome, whatsapp, campanha, campos_personalizados } = req.body;

    let campanhaObj = await prisma.campaign.findUnique({ where: { nome: campanha } });
if (!campanhaObj) {
  campanhaObj = await prisma.campaign.create({
  data: {
    nome: campanha,
    ownerId: req.user?.id || null,
    workspaceId: req.user.workspaceId, // <- obrigatório no schema
  }
});

  await prisma.campaignLog.create({
    data: {
      campaign_id: campanhaObj.id,
      action: 'campaign_created',
      payload: { creatorUserId: req.user?.id || 'system', source: 'webhook' }
    }
  });
}


    const lead = await prisma.lead.create({
      data: {
        nome,
        whatsapp,
        campanha_id: campanhaObj.id,
        status: 'Entrada',
        campos_personalizados: campos_personalizados || {},
        opt_out: false
      }
    });

    await prisma.campaignLog.create({
      data: {
        campaign_id: campanhaObj.id,
        lead_id: lead.id,
        action: 'lead_criado',
        payload: req.body
      }
    });

    emitLeadUpdate({
      type: "created",
      campaignId: campanhaObj.id,
      lead,
      status: lead.status,
      userId: req.user?.id || 'system'
    });

    enviarMensagemBoasVindas(lead, campanhaObj.nome);

    res.status(201).json({ success: true, lead });

  } catch (error) {
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'erro_webhook_lead',
      entity: 'campaign',
      entityId: null,
      payload: { error: error.message, input: req.body }
    });
    res.status(500).json({ error: 'Erro ao processar lead', details: error.message });
  }
}

/**
 * ================================================================
 * ✅ Lista leads de uma campanha específica em formato Kanban
 * ---------------------------------------------------------------
 * GET /api/campaigns/:id/kanban
 * 
 * Retorna:
 * - Leads agrupados por status
 * - Informações da campanha
 * - Nome e e-mail do responsável (owner da campanha)
 * ================================================================
 */

export async function listarLeadsPorCampanha(req, res) {
  try {
    const campaignId = Number(req.params.id);
    const { nome, status, dataInicial, dataFinal, ...rest } = req.query;

    // Campanha + responsável (owner)
    const campanha = await prisma.campaign.findFirst({
      where: { id: campaignId, workspaceId: req.user.workspaceId },
      select: {
        id: true,
        nome: true,
        owner: { select: { id: true, name: true, email: true } },
      },
    });
    if (!campanha) return res.status(404).json({ error: "Campanha não encontrada" });

    // Filtros de leads (atenção: Lead NÃO tem workspaceId; filtramos via relação campaign)
    const where = {
  campanha_id: campaignId,
  campaign: { is: { workspaceId: req.user.workspaceId } }, // ✅
};

    if (nome) where.nome = { contains: String(nome), mode: "insensitive" };
    if (status && status.trim() !== "" && status.toUpperCase() !== "TODOS") where.status = status;

    if (dataInicial || dataFinal) {
      where.created_at = {};
      if (dataInicial) where.created_at.gte = new Date(String(dataInicial));
      if (dataFinal) where.created_at.lte = new Date(String(dataFinal));
    }

    // Filtros em campos_personalizados[...]
    Object.keys(rest).forEach((key) => {
      if (key.startsWith("campos_personalizados[") && key.endsWith("]")) {
        const field = key.slice(22, -1);
        if (!where.campos_personalizados) where.campos_personalizados = {};
        // depende do suporte do seu Prisma a JSON; mantenho igual ao que você já usava
        where.campos_personalizados[field] = rest[key];
      }
    });

       const leads = await prisma.lead.findMany({
  where,
  orderBy: [{ status: "asc" }, { created_at: "desc" }],
  include: {
  campaign: {
    select: {
      id: true,
      nome: true,
      owner: { select: { id: true, name: true, email: true } },
    },
  },
  responsible: { select: { id: true, user: { select: { id: true, name: true, email: true } } } },
  leadTags: { include: { tag: true } }, // <- nome correto da relação
},

});



       // Modela `responsavel` (compat com front) e faz o agrupamento Kanban
   const leadsShaped = leads.map((l) => ({
  ...l,
  tags: (l.leadTags || []).map(lt => lt.tag), // expõe como `tags` para o front
  responsavel: l.responsible
    ? { id: l.responsible.id, name: l.responsible.user?.name || l.responsible.user?.email || "" }
    : null,
}));


    const kanban = {};
    for (const lead of leadsShaped) {
      const statusKey = mapStatusToKanban(lead.status);
      if (!kanban[statusKey]) kanban[statusKey] = [];
      kanban[statusKey].push(lead);
    }


    return res.json({ campaign: campanha, kanban });
  } catch (error) {
    console.error("[listarLeadsPorCampanha] erro:", error);
    return res.status(500).json({ error: "Erro ao listar leads da campanha", details: error.message });
  }
}



/**
 * ================================================================
 * ✅ Atualiza o status de um lead (drag-and-drop Kanban)
 * ---------------------------------------------------------------
 * PATCH /api/campaigns/leads/:id/status
 * ================================================================
 */
export async function atualizarStatusLead(req, res) {
  try {
    const leadId = Number(req.params.id);
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status é obrigatório' });
    }

    const lead = await prisma.lead.update({
      where: { id: leadId },
      data: { status }
    });

    await prisma.campaignLog.create({
      data: {
        campaign_id: lead.campanha_id,
        lead_id: lead.id,
        action: 'status_update',
        payload: { novo_status: status, by: req.user?.id || 'system' }
      }
    });

    emitLeadUpdate({
      type: "status_update",
      campaignId: lead.campanha_id,
      lead,
      status: lead.status,
      userId: req.user?.id || 'system'
    });

    res.json({ success: true, lead });

  } catch (error) {
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'erro_status_lead',
      entity: 'lead',
      entityId: req.params.id,
      payload: { error: error.message }
    });
    res.status(500).json({ error: 'Erro ao atualizar status do lead', details: error.message });
  }
}
/**
 * ================================================================
 * ✅ Lista todos os leads de todas campanhas em formato Kanban Geral
 * ---------------------------------------------------------------
 * GET /api/campaigns/kanban-geral?page=1&pageSize=500
 * 
 * Retorna:
 * - Leads agrupados por campanha e status
 * - Com paginação
 * ================================================================
 */
export async function listarLeadsKanbanGeral(req, res) {
  try {
    const { campanha, status, nome, dataInicial, dataFinal, page = 1, pageSize = 500, ...rest } = req.query;

    const _page = Math.max(1, Number(page));
    const _pageSize = Math.max(1, Math.min(2000, Number(pageSize)));

    const where = { campaign: { is: { workspaceId: req.user.workspaceId } } };
    if (campanha) {
      const campanhaIdNum = Number(campanha);
      if (!isNaN(campanhaIdNum) && campanhaIdNum > 0) {
        where.campanha_id = campanhaIdNum;
      } else {
        const campanhasMatch = await prisma.campaign.findMany({
  where: {
    workspaceId: req.user.workspaceId,
    nome: { contains: campanha, mode: 'insensitive' }
  },
  select: { id: true }
});

        const ids = campanhasMatch.map((c) => c.id);
        if (ids.length === 0) return res.json({ kanbanGeral: {}, totalLeads: 0, page: _page, pageSize: _pageSize });
        where.campanha_id = { in: ids };
      }
    }

    const VALID_STATUS = ['Entrada', 'Reconhecimento', 'Negociacao', 'Decisao', 'Fechamento']; // ✅ sem acento
    if (status && typeof status === 'string' && status.trim() !== '' && status.toUpperCase() !== 'TODOS') {
      if (VALID_STATUS.includes(status)) where.status = status;
    }

    if (nome) where.nome = { contains: nome, mode: 'insensitive' };
    if (dataInicial || dataFinal) {
      where.created_at = {}; // ✅ Lead.created_at
      if (dataInicial) where.created_at.gte = new Date(dataInicial);
      if (dataFinal) where.created_at.lte = new Date(dataFinal);
    }

    Object.keys(rest).forEach((key) => {
      if (key.startsWith('campos_personalizados[') && key.endsWith(']')) {
        const field = key.slice(22, -1);
        if (!where.campos_personalizados) where.campos_personalizados = {};
        where.campos_personalizados[field] = rest[key];
      }
    });

    const leads = await prisma.lead.findMany({
  where,
  include: {
  campaign: true,
  leadTags: { include: { tag: true } },
},

  orderBy: [{ campaign: { nome: 'asc' } }, { status: 'asc' }, { created_at: 'desc' }],
  skip: (_page - 1) * _pageSize,
  take: _pageSize,
});


    const totalLeads = await prisma.lead.count({ where });

    const leadsNorm = leads.map(l => ({ ...l, tags: (l.leadTags || []).map(lt => lt.tag) }));

const kanbanGeral = {};
leadsNorm.forEach((lead) => {
  const campanhaNome = lead.campaign?.nome || 'Sem campanha';
  if (!kanbanGeral[campanhaNome]) kanbanGeral[campanhaNome] = {};
  const statusKey = mapStatusToKanban(lead.status);
  if (!kanbanGeral[campanhaNome][statusKey]) kanbanGeral[campanhaNome][statusKey] = [];
  kanbanGeral[campanhaNome][statusKey].push(lead);
});


    res.json({ kanbanGeral, totalLeads, page: _page, pageSize: _pageSize });
  } catch (error) {
    await logAudit({ userId: req.user?.id || 'system', action: 'erro_kanban_geral', entity: 'campaign', entityId: null, payload: { error: error.message } });
    res.status(500).json({ error: 'Erro ao listar Kanban geral', details: error.message });
  }
}

/**
 * ================================================================
 * ✅ Lista mensagens com erro para reenvio manual
 * ---------------------------------------------------------------
 * GET /api/campaigns/:id/failed-messages
 * ================================================================
 */
export async function listFailedMessages(req, res) {
  try {
    const campaignId = Number(req.params.id);
    const { leadId, dataInicial, dataFinal, ...rest } = req.query;

    const where = {
  status: 'erro',
  lead: {
    campanha_id: campaignId,
    opt_out: false,
    campaign: { workspaceId: req.user.workspaceId },
  },
};


    if (leadId) {
      if (Array.isArray(leadId)) where.lead.id = { in: leadId.map(Number) };
      else where.lead.id = Number(leadId);
    }

    if (dataInicial || dataFinal) {
      where.enviado_em = {}; // ✅ Message.enviado_em
      if (dataInicial) where.enviado_em.gte = new Date(dataInicial);
      if (dataFinal) where.enviado_em.lte = new Date(dataFinal);
    }

    Object.keys(rest).forEach((key) => {
      if (key.startsWith('campos_personalizados[') && key.endsWith(']')) {
        const field = key.slice(22, -1);
        if (!where.lead.campos_personalizados) where.lead.campos_personalizados = {};
        where.lead.campos_personalizados[field] = rest[key];
      }
    });

    const messages = await prisma.message.findMany({
      where,
      include: { lead: { include: { campaign: true } } },
      orderBy: [{ enviado_em: 'desc' }, { id: 'desc' }], // ✅ Message.enviado_em
      take: 1000,
    });

    const formatted = messages.map((msg) => ({
      id: msg.id,
      mensagem: msg.mensagem,
      erro: msg.erro,
      status: msg.status,
      enviado_em: msg.enviado_em, // ✅ retorna enviado_em (não createdAt)
      lead: {
        id: msg.lead.id,
        nome: msg.lead.nome,
        whatsapp: msg.lead.whatsapp,
        opt_out: msg.lead.opt_out,
        status: msg.lead.status,
        campanha: msg.lead.campaign?.nome || 'N/A',
      },
    }));

    return res.json({ failedMessages: formatted, total: formatted.length });
  } catch (error) {
    await logAudit({ userId: req.user?.id || 'system', action: 'erro_listar_failed_messages', entity: 'campaign', entityId: req.params.id, payload: { error: error.message, query: req.query } });
    res.status(500).json({ error: 'Erro ao buscar mensagens com erro', details: error.message });
  }
}

/**
 * ================================================================
 * ✅ Endpoint para envio em massa de mensagens (BullMQ)
 * ---------------------------------------------------------------
 * POST /api/campaigns/:id/send-mass
 * 
 * Protegido por rate limit
 * ================================================================
 */
export async function sendMassMessage(req, res) {
  try {
    const campaignId = Number(req.params.id);
    const { mensagem: mensagemTemplate, status, ...rest } = req.body;

     const campanhaObj = await prisma.campaign.findFirst({
   where: { id: campaignId, workspaceId: req.user.workspaceId, deletedAt: null },
 });
    if (!campanhaObj) {
      return res.status(404).json({ error: 'Campanha não encontrada no seu workspace' });
    }

    const where = { campanha_id: campaignId, opt_out: false };
    if (status && status.trim() !== "" && status.toUpperCase() !== "TODOS") {
    where.status = status;
    }
    Object.keys(rest).forEach(key => {
      if (key.startsWith('campos_personalizados[') && key.endsWith(']')) {
        const field = key.slice(22, -1);
        if (!where.campos_personalizados) where.campos_personalizados = {};
        where.campos_personalizados[field] = rest[key];
      }
    });

    const leads = await prisma.lead.findMany({ where });

    for (const lead of leads) {
      const mensagemPersonalizada = interpolateMessage(mensagemTemplate, {
        nome: lead.nome,
        campanha: campanhaObj.nome
      });

      await enqueueMassSend(
        {
          campaignId,
          lead,
          mensagem: mensagemPersonalizada,
          userId: req.user?.id || 'system'
        },
        `sendmass:${campaignId}:${lead.id}:${Date.now()}`
      );
    }

    await logAudit({
      userId: req.user?.id || 'system',
      action: 'envio_massa_iniciado',
      entity: 'campaign',
      entityId: campaignId,
      payload: { quantidade: leads.length, filtros: req.body }
    });

    res.json({
      success: true,
      total: leads.length,
      message: 'Envio em massa iniciado. Processamento assíncrono.'
    });

  } catch (error) {
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'erro_envio_massa',
      entity: 'campaign',
      entityId: req.params.id,
      payload: { error: error.message, input: req.body }
    });
    if (error.status === 429) {
      return res.status(429).json({ error: error.message });
    }
    res.status(500).json({ error: 'Erro ao iniciar envio em massa', details: error.message });
  }
}

/**
 * ================================================================
 * ✅ Reenvio manual de mensagens com erro
 * ---------------------------------------------------------------
 * POST /api/campaigns/:id/resend-failed
 * ================================================================
 */
export async function resendFailedMessages(req, res) {
  try {
    const MAX_RESEND = 500;
    const campaignId = Number(req.params.id);
    const { messageIds, ...rest } = req.body;
    const io = getIO();

     const campaign = await prisma.campaign.findFirst({
   where: { id: campaignId, workspaceId: req.user.workspaceId, deletedAt: null },
 });
 if (!campaign) return res.status(404).json({ error: 'Campanha não encontrada no seu workspace.' });


 const where = {
   status: 'erro',
   lead: {
     campanha_id: campaignId,
     opt_out: false,
     campaign: { workspaceId: req.user.workspaceId }
   }
 };
    if (Array.isArray(messageIds) && messageIds.length > 0) {
      where.id = { in: messageIds };
    }
    Object.assign(where, rest);

    let messages = await prisma.message.findMany({
      where,
      include: { lead: { include: { campaign: true } } }
    });

    if (messages.length > MAX_RESEND) {
      messages = messages.slice(0, MAX_RESEND);
    }

    if (!messages.length) {
      return res.json({ success: true, total: 0, message: 'Nenhuma mensagem com erro para reprocessar.' });
    }

    let count = 0;
    const progressStep = 10;

    for (const message of messages) {
      const mensagemPersonalizada = interpolateMessage(message.mensagem, {
        nome: message.lead.nome,
        campanha: message.lead.campaign?.nome || 'Campanha'
      });

      await enqueueMassSend(
        {
          campaignId,
          lead: message.lead,
          mensagem: mensagemPersonalizada,
          originalMessageId: message.id,
          userId: req.user?.id || 'system',
          isRetry: true
        },
        `msgretry:${message.id}`
      );
      count++;

      if (io && count % progressStep === 0) {
        io.emit('send-mass-progress', {
          campaignId,
          current: count,
          total: messages.length,
          type: 'resend-failed'
        });
      }
    }

    if (io) {
      io.emit('send-mass-progress', {
        campaignId,
        current: count,
        total: messages.length,
        type: 'resend-failed',
        finished: true
      });
    }

    await logAudit({
      userId: req.user?.id || 'system',
      action: 'reenvio_falhas_iniciado',
      entity: 'campaign',
      entityId: campaignId,
      payload: { quantidade: count, filtro: req.body }
    });

    return res.json({
      success: true,
      total: count,
      message: `Reenvio de ${count} mensagens com erro iniciado via fila.`
    });

  } catch (error) {
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'erro_reenvio_falhas',
      entity: 'campaign',
      entityId: req.params.id,
      payload: { error: error.message, input: req.body }
    });
    if (error.status === 429) {
      return res.status(429).json({ error: error.message });
    }
    return res.status(500).json({ error: 'Erro ao reprocessar mensagens falhas', details: error.message });
  }
}

/**
 * ================================================================
 * ✅ Marca manualmente um lead como opt-out (descadastro)
 * ---------------------------------------------------------------
 * PATCH /api/campaigns/leads/:leadId/opt-out
 * ================================================================
 */
export async function updateLeadOptOut(req, res) {
  try {
    const leadId = Number(req.params.leadId);
    const { opt_out } = req.body;

    if (typeof opt_out !== "boolean") {
      return res.status(400).json({ error: "Campo opt_out booleano obrigatório." });
    }

    const lead = await prisma.lead.update({
      where: { id: leadId },
      data: { opt_out }
    });

    await logAudit({
      userId: req.user?.id || 'system',
      action: opt_out ? 'opt_out_ativado' : 'opt_out_desativado',
      entity: 'lead',
      entityId: String(leadId),
      payload: { opt_out }
    });

    res.json({ success: true, lead });

  } catch (error) {
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'erro_opt_out',
      entity: 'lead',
      entityId: req.params.leadId,
      payload: { error: error.message, input: req.body }
    });
    res.status(500).json({ error: 'Erro ao atualizar opt-out', details: error.message });
  }
}


/**
 * ================================================================
 * ✅ Exclui DEFINITIVAMENTE um lead da campanha
 * ---------------------------------------------------------------
 * DELETE /api/campaigns/leads/:leadId
 * - Também remove mensagens associadas a esse lead (se existirem)
 * ================================================================
 */
export async function deleteCampaignLead(req, res) {
  try {
    const leadId = Number(req.params.leadId);
    if (!Number.isFinite(leadId)) {
      return res.status(400).json({ error: 'ID de lead inválido.' });
    }

    // Verifica existência
     const existing = await prisma.lead.findFirst({
  where: { id: leadId, campaign: { workspaceId: req.user.workspaceId } }
});
    if (!existing) {
      return res.status(404).json({ error: 'Lead não encontrado.' });
    }

    // Remove mensagens do lead (se seu schema tiver essa relação)
    await prisma.message.deleteMany({
  where: { lead: { id: leadId } }
});

    // Remove o lead
    await prisma.lead.delete({ where: { id: leadId } });

    // Auditoria
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'lead_excluido',
      entity: 'lead',
      entityId: String(leadId),
      payload: { campaignId: existing.campanha_id }
    });

    // Notifica front (opcional)
    try {
      emitLeadUpdate({
        type: 'deleted',
        campaignId: existing.campanha_id,
        lead: { id: leadId }
      });
    } catch {}

    return res.json({ success: true, message: 'Lead excluído com sucesso.' });
  } catch (err) {
    console.error('[deleteCampaignLead] erro:', err);
    return res.status(500).json({ error: 'Erro ao excluir lead.' });
  }
}


/**
 * ================================================================
 * ✅ Lista logs de auditoria das campanhas
 * ---------------------------------------------------------------
 * GET /api/campaigns/logs?page=1&pageSize=100&campaignId=1
 * ================================================================
 */
export async function listCampaignLogs(req, res) {
  try {
    const { page = 1, pageSize = 100, campaignId } = req.query;
    const where = {
  campaign: { workspaceId: req.user.workspaceId },          // filtra pelo workspace do usuário
  ...(campaignId ? { campaign_id: Number(campaignId) } : {}) // (opcional) filtra por campanha específica
};

    const logs = await prisma.campaignLog.findMany({
      where,
      orderBy: { timestamp: "desc" },
      skip: (Number(page) - 1) * Number(pageSize),
      take: Number(pageSize)
    });
    const total = await prisma.campaignLog.count({ where });

    res.json({ logs, total, page: Number(page), pageSize: Number(pageSize) });

  } catch (err) {
    res.status(500).json({ error: "Erro ao buscar logs", detail: err.message });
  }
}


/**
 * ================================================================
 * ✅ Exclui uma campanha específica (tratando dependências)
 * ---------------------------------------------------------------
 * DELETE /api/campaigns/:id
 *
 * Responde:
 * { success: true }
 * ================================================================
 
export async function excluirCampanha(req, res) {
  try {
    const campaignId = Number(req.params.id);
    if (!campaignId) {
      return res.status(400).json({ error: "ID inválido." });
    }

    // Verifica se existe
    const existing = await prisma.campaign.findUnique({
      where: { id: campaignId }
    });

    if (!existing) {
      return res.status(404).json({ error: "Campanha não encontrada." });
    }

    // Remove mensagens relacionadas aos leads dessa campanha
    await prisma.message.deleteMany({
      where: { lead: { campanha_id: campaignId } }
    });

    // Remove leads relacionados
    await prisma.lead.deleteMany({
      where: { campanha_id: campaignId }
    });

    // Remove a campanha
    await prisma.campaign.delete({
      where: { id: campaignId }
    });

    // Log de auditoria
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'campanha_excluida',
      entity: 'campaign',
      entityId: String(campaignId), // ✅ Conversão para string
      payload: { nome: existing.nome }
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('❌ Erro ao excluir campanha:', error);
    await logAudit({
      userId: req.user?.id || 'system',
      action: 'erro_excluir_campanha',
      entity: 'campaign',
      entityId: String(req.params.id), // ✅ Conversão para string
      payload: { error: error.message }
    });
    return res.status(500).json({ error: "Erro ao excluir campanha", details: error.message });
  }
}*/

/**
 * DELETE /api/campaigns/:id
 * Exclusão lógica (soft delete) da campanha
 */
export async function excluirCampanha(req, res) {
  try {
    const { id } = req.params;
    const campaignId = Number(id);
    if (!Number.isFinite(campaignId)) {
      return res.status(400).json({ success: false, error: 'ID de campanha inválido.' });
    }

    const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, workspaceId: req.user.workspaceId, deletedAt: null } });
    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campanha não encontrada.' });
    }

    // Soft delete via updated field
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { deletedAt: new Date() },
    });

    await logAudit({
      userId: req.user?.id || 'system',
      action: 'delete_campaign',
      entity: 'campaign',
      entityId: String(campaignId),
      payload: { softDelete: true },
    });

    return res.json({ success: true, message: 'Campanha excluída logicamente com sucesso.' });
  } catch (err) {
    console.error('[excluirCampanha] Erro:', err);
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

/**
 * ================================================================
 * ✅ Atualiza o nome e/ou initialMessage de uma campanha existente
 * PATCH /api/campaigns/:id
 * Agora aceita update de initialMessage (além do name)
 * ================================================================
 */
export async function atualizarCampanha(req, res) {
  const { id } = req.params;
  const { name, nome, initialMessage } = req.body;

  // aceita name OU nome
  const finalName = (name ?? nome ?? "").toString().trim();
  if (!finalName) {
    return res.status(400).json({ error: "Nome é obrigatório" });
  }

  try {
    // ✅ garanta que a campanha pertence ao workspace e não está deletada
    const exists = await prisma.campaign.findFirst({
      where: { id: Number(id), workspaceId: req.user.workspaceId, deletedAt: null }
    });
    if (!exists) return res.status(404).json({ error: 'Campanha não encontrada.' });

    const data = { nome: finalName };
    if (initialMessage !== undefined) data.initialMessage = initialMessage;

    const updated = await prisma.campaign.update({
      where: { id: parseInt(id, 10) },
      data,
    });

    return res.json({
      success: true,
      campaign: {
        id: updated.id,
        name: updated.nome,
        initialMessage: updated.initialMessage,
      },
    });
  } catch (err) {
    console.error("Erro ao atualizar campanha:", err);
    return res.status(500).json({ error: "Erro ao atualizar campanha" });
  }
}


/**
 * ================================================================
 * ✅ Cria novo campo personalizado para uma campanha
 * POST /api/campaigns/:campaignId/fields
 * ================================================================
 */
export async function criarCampoPersonalizado(req, res) {
  const campaignId = Number(req.params.campaignId);
  const { label, type, options, required, order } = req.body;

    // ✅ Validação específica para tipos que precisam de opções
  if ((type.toUpperCase() === "SELECT" || type.toUpperCase() === "RADIO") && (!options || !Array.isArray(options) || options.length === 0)) {
    return res.status(400).json({ error: "Opções são obrigatórias para campos do tipo SELECT ou RADIO." });
  }

  try {
    const field = await prisma.campaignFieldDefinition.create({
      data: {
        campaignId,
        label: label.trim(),
        type: type.toUpperCase(),
        options: (type.toUpperCase() === "SELECT" || type.toUpperCase() === "RADIO") ? options : undefined,
        required: !!required,
        order
      }
    });


    await logAudit({
      userId: req.user?.id || 'system',
      action: 'criar_campo_personalizado',
      entity: 'campaign',
      entityId: campaignId,
      payload: { field }
    });

    res.status(201).json({ success: true, field });
  } catch (err) {
    console.error("❌ Erro ao criar campo personalizado:", err);
    res.status(500).json({ error: "Erro ao criar campo personalizado" });
  }
}

/**
 * ================================================================
 * ✅ Lista campos personalizados de uma campanha
 * GET /api/campaigns/:campaignId/fields
 * ================================================================
 */
export async function listarCamposPersonalizados(req, res) {
  const campaignId = Number(req.params.campaignId);

  try {
    const fields = await prisma.campaignFieldDefinition.findMany({
      where: { campaignId },
      orderBy: { order: 'asc' }
    });

    res.json({ fields });
  } catch (err) {
    console.error("❌ Erro ao listar campos personalizados:", err);
    res.status(500).json({ error: "Erro ao listar campos personalizados" });
  }
}

/**
 * ================================================================
 * ✅ Atualiza campo personalizado
 * PATCH /api/campaigns/fields/:fieldId
 * ================================================================
 */
export async function atualizarCampoPersonalizado(req, res) {
  const fieldId = Number(req.params.fieldId);
  const { label, type, options, required, order } = req.body;

  // Validação robusta
  if (type && !["TEXT", "NUMBER", "SELECT", "RADIO"].includes(type)) {
    return res.status(400).json({ error: "Tipo inválido. Use: TEXT, NUMBER, SELECT ou RADIO." });
  }

  if ((type === "SELECT" || type === "RADIO") && (!options || !Array.isArray(options) || options.length === 0)) {
    return res.status(400).json({ error: "Opções são obrigatórias para campos do tipo SELECT ou RADIO." });
  }

  try {
    const updated = await prisma.campaignFieldDefinition.update({
      where: { id: fieldId },
      data: {
        ...(label && { label: label.trim() }),
        ...(type && { type }),
        ...(options && { options }),
        ...(required !== undefined && { required }),
        ...(order !== undefined && { order }),
      }
    });

    await logAudit({
      userId: req.user?.id || 'system',
      action: 'atualizar_campo_personalizado',
      entity: 'campaign',
      entityId: updated.campaignId,
      payload: { updated }
    });

    res.json({ success: true, field: updated });
  } catch (err) {
    console.error("❌ Erro ao atualizar campo personalizado:", err);
    res.status(500).json({ error: "Erro ao atualizar campo personalizado" });
  }
}


/**
 * ================================================================
 * ✅ Exclui campo personalizado
 * DELETE /api/campaigns/fields/:fieldId
 * ================================================================
 */
export async function excluirCampoPersonalizado(req, res) {
  const fieldId = Number(req.params.fieldId);

  try {
    const deleted = await prisma.campaignFieldDefinition.delete({
      where: { id: fieldId }
    });

    await logAudit({
      userId: req.user?.id || 'system',
      action: 'excluir_campo_personalizado',
      entity: 'campaign',
      entityId: deleted.campaignId,
      payload: { deleted }
    });

    res.json({ success: true });
  } catch (err) {
    console.error("❌ Erro ao excluir campo personalizado:", err);
    res.status(500).json({ error: "Erro ao excluir campo personalizado" });
  }
}


/**
 *  * ================================================================
 * ✅ Importa leads vindos de uma extração GMap para uma campanha.
 * Requer: campaignId + lista de leads (nome, telefone, etc)
 *  * ================================================================
 */
export async function importGmapLeadsToCampaign(req, res) {
  const campaignId = req.params.id;
  const { leads } = req.body;

  if (!campaignId || !Array.isArray(leads)) {
    return res.status(400).json({ error: "Parâmetros inválidos" });
  }

  try {
    const createdLeads = await prisma.lead.createMany({
      data: leads.map((lead) => ({
        ...lead,
        campanha_id: Number(campaignId), 
        status: "Entrada",
      })),
    });

    res.json({ success: true, total: createdLeads.count });
  } catch (err) {
    console.error("[ERRO][importGmapLeadsToCampaign]", err);
    res.status(500).json({ error: "Erro ao importar leads" });
  }
}


/**
 * ✅ NOVO: Verificar se campanha pode enviar mensagens
 * GET /api/campaigns/:id/whatsapp-status
 */
export async function checkCampaignWhatsAppStatus(req, res) {
  try {
    const { id: campaignId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: "Usuário não autenticado" });
    }

    const campaign = await prisma.campaign.findUnique({
      where: { id: Number.parseInt(campaignId) },
      include: { owner: true },
    });

    if (!campaign) {
      return res.status(404).json({ error: "Campanha não encontrada" });
    }

    // Verificar permissão (mesmo workspace)
    if (campaign.workspaceId !== req.user.workspaceId) {
  return res.status(403).json({ error: "Sem permissão..." });
}


    let canSendMessages = false;
    let sessionInfo = null;
    let reason = null;

    // Verificar sessão do owner
    if (campaign.ownerId) {
      const ownerSessions = await prisma.whatsappSession.findMany({
        where: {
          userId: campaign.ownerId,
          valid: true,
          status: { in: ["CONNECTED", "AUTHENTICATED"] },
        },
      });

      if (ownerSessions.length > 0) {
        canSendMessages = true;
        sessionInfo = {
          type: "owner",
          sessionId: ownerSessions[0].id,
          phoneNumber: ownerSessions[0].phoneNumber,
          status: ownerSessions[0].status,
        };
      } else {
        reason = "Owner da campanha não possui sessão WhatsApp ativa";
      }
    }

    if (!canSendMessages && !reason) {
      reason = "Nenhuma sessão WhatsApp disponível para esta campanha";
    }

    res.json({
      success: true,
      canSendMessages,
      sessionInfo,
      reason,
      campaign: {
        id: campaign.id,
        nome: campaign.nome,
        ownerId: campaign.ownerId,
      },
    });
  } catch (error) {
    console.error("[CampaignController] Erro ao verificar status WhatsApp:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      detail: error.message,
    });
  }
}

/**
 * POST /api/campaign/enrich
 * Recebe { nome, description, benefits }
 * Retorna { description, benefits } enriquecidos via IA real
 */
export async function enrichCampaignFieldsController(req, res) {
  console.log("== [ENRICH] Payload recebido:", req.body);
  try {
    const { nome, description, benefits } = req.body;
    const workspaceId = req.user?.workspaceId; // <<< PEGUE do usuário autenticado!
    if (!nome) {
      return res.status(400).json({ error: "Nome obrigatório para enriquecer." });
    }
    if (!workspaceId) {
      return res.status(401).json({ error: "Usuário não autenticado ou sem workspaceId." });
    }
    const enriched = await enrichCampaignFields({ nome, description, benefits, workspaceId });
    return res.json(enriched);
  } catch (err) {
    console.error("Erro ao enriquecer campos:", err);
    return res.status(500).json({ error: "Falha ao enriquecer campos da campanha." });
  }
}

/* ============================================================================
 * DELEGAR CAMPANHA (PATCH /api/campaigns/:id/delegate)
 * - Aceita tanto `newOwnerId` quanto `ownerId` (retrocompat).  ← [NOVO]
 * - Grava `delegatedAt` no momento da troca.                    ← [NOVO]
 * - Mantém logs e Socket.IO.
 * ========================================================================== */
export async function delegateCampaign(req, res) {
  try {
    const campaignId = Number(req.params.id);

    // ← [NOVO] aceitar ambos os nomes de campo
    const { newOwnerId, ownerId: ownerIdBody } = req.body;
    const targetOwnerId = newOwnerId || ownerIdBody; // retrocompat

    const requester = req.user; // { id, role, workspaceId }

    if (!Number.isFinite(campaignId) || !targetOwnerId) {
      return res.status(400).json({ error: 'Parâmetros inválidos.' });
    }

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { owner: { select: { id: true, workspaceId: true } } },
    });
    if (!campaign || campaign.deletedAt) {
      return res.status(404).json({ error: 'Campanha não encontrada.' });
    }
    if (String(campaign.owner?.workspaceId) !== String(requester.workspaceId)) {
      return res.status(403).json({ error: 'Campanha de outro workspace.' });
    }

    const isOwner = String(campaign.ownerId) === String(requester.id);
    const isAdmin = requester.role === 'ADMIN';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Sem permissão para delegar esta campanha.' });
    }

    const newOwner = await prisma.user.findUnique({
      where: { id: String(targetOwnerId) },
      select: { id: true, workspaceId: true, name: true, email: true },
    });
    if (!newOwner || String(newOwner.workspaceId) !== String(requester.workspaceId)) {
      return res.status(400).json({ error: 'Novo responsável inválido para este workspace.' });
    }

    const updated = await prisma.campaign.update({
      where: { id: campaignId },
      data: { ownerId: newOwner.id, delegatedAt: new Date() }, // ← [NOVO]
      include: { owner: true },
    });

    await logAudit({
      userId: requester.id,
      action: 'campaign_delegated',
      entity: 'campaign',
      entityId: String(campaignId),
      payload: { from: campaign.ownerId, to: newOwner.id },
    });

    try { getIO()?.emit('campaign:delegated', { campaignId, from: campaign.ownerId, to: newOwner.id }); } catch {}

    // Criador original (imutável) via log
    let creatorName = '—';
    try {
      const firstCreationLog = await prisma.campaignLog.findFirst({
        where: { campaign_id: campaignId, action: 'campaign_created' },
        orderBy: { timestamp: 'asc' },
      });
      if (firstCreationLog?.payload?.creatorUserId) {
        const creator = await prisma.user.findUnique({
          where: { id: String(firstCreationLog.payload.creatorUserId) },
          select: { name: true, email: true },
        });
        creatorName = creator?.name || creator?.email || '—';
      }
    } catch (e) {
      console.warn('[delegateCampaign] falha ao resolver criador original:', e?.message);
    }

    return res.json({
      success: true,
      campaign: {
        id: updated.id,
        name: updated.nome,
        ownerId: updated.ownerId,
        createdBy: creatorName,
        delegatedTo: updated.owner?.name || updated.owner?.email || '—',
        delegatedAt: updated.delegatedAt ?? null, // ← [NOVO]
      },
    });
  } catch (err) {
    console.error('[delegateCampaign] erro:', err);
    return res.status(500).json({ error: 'Erro ao delegar campanha' });
  }
}

/**
 * PATCH /api/campaigns/:id
 * Atualiza campanha existente, permitindo troca de ownerId
 */
export async function updateCampaign(req, res) {
  try {
    const { id } = req.params;
    const workspaceId = req.user.workspaceId;
    let { name, initialMessage, description, benefits, ownerId } = req.body;

    const existing = await prisma.campaign.findFirst({ where: { id: Number(id), workspaceId } });
    if (!existing) return res.status(404).json({ error: 'Campanha não encontrada.' });

    if (ownerId) {
      const ownerExists = await prisma.user.findFirst({ where: { id: ownerId, workspaceId }, select: { id: true } });
      if (!ownerExists) return res.status(400).json({ error: 'Responsável inválido para esta campanha.' });
    }

    const updated = await prisma.campaign.update({
      where: { id: Number(id) },
      data: {
        nome: name,                // ✅ gravar em `nome`
        initialMessage,
        description,
        benefits,
        ownerId: ownerId || existing.ownerId,
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { leads: true } },
      },
    });

    return res.json({
      id: updated.id,
      name: updated.nome, // ✅ responder como `name` (derivado de `nome`)
      initialMessage: updated.initialMessage,
      description: updated.description,
      benefits: updated.benefits,
      owner: updated.owner,
      createdBy: updated.owner?.name || updated.owner?.email || '—',
      leads: updated._count.leads,
    });
  } catch (err) {
    console.error('Erro ao atualizar campanha:', err);
    return res.status(500).json({ error: 'Erro ao atualizar campanha' });
  }
}


// controllers/campaignController.js

/* ============================================================================
 * LISTAR CAMPANHAS (resumo compat) GET /api/campaigns  (usada em algumas telas)
 * - Agora também retorna delegatedAt.
 * ========================================================================== */
export async function listCampaigns(req, res) {
  try {
    const workspaceId = req.user.workspaceId;

    const campaigns = await prisma.campaign.findMany({
      where: { workspaceId, deletedAt: null },
      select: {
        id: true,
        nome: true,
        created_at: true,
        delegatedAt: true, // ← [NOVO]
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { leads: true } }
      },
      orderBy: { created_at: 'desc' },
    });

    const result = [];
    for (const c of campaigns) {
      // 🔎 criador real via log (imutável)
      let creatorName = '—'; // ← [NOVO]
      try {
        const firstCreationLog = await prisma.campaignLog.findFirst({
          where: { campaign_id: c.id, action: 'campaign_created' },
          orderBy: { timestamp: 'asc' },
        });
        if (firstCreationLog?.payload?.creatorUserId) {
          const creator = await prisma.user.findUnique({
            where: { id: String(firstCreationLog.payload.creatorUserId) },
            select: { name: true, email: true },
          });
          creatorName = creator?.name || creator?.email || creatorName;
        }
      } catch (e) {
        console.warn('[listCampaigns] falha ao resolver criador original:', e?.message);
      }

      result.push({
        id: c.id,
        name: c.nome,
        createdAt: c.created_at,
        createdBy: creatorName,
        delegatedTo: c.owner?.name || c.owner?.email || '—',
        delegatedAt: c.delegatedAt ?? null, // ← [NOVO]
        leads: c._count.leads,
      });
    }

    return res.json({ campaigns: result });
  } catch (err) {
    console.error('Erro ao listar campanhas:', err);
    return res.status(500).json({ error: 'Erro ao listar campanhas' });
  }
}

/* =============================
 * CRIAR CAMPANHA (garante log campaign_created)
 * ============================= */
export async function createCampaign(req, res) {
  try {
    const { nome, initialMessage, ownerId, description } = req.body;
    let { benefits, faq } = req.body;

    const userId = req.user?.id;
    const workspaceId = req.user?.workspaceId;
    if (!userId || !workspaceId) {
      return res.status(401).json({ error: 'Usuário não autenticado ou sem workspace' });
    }
    if (!nome?.trim()) return res.status(400).json({ error: 'Nome da campanha é obrigatório' });
    if (!initialMessage?.trim()) return res.status(400).json({ error: 'Mensagem inicial é obrigatória' });
    if (!description?.trim()) return res.status(400).json({ error: 'Descrição da campanha é obrigatória' });

    const requestedOwnerId = ownerId || userId;
    const newOwner = await prisma.user.findUnique({
      where: { id: String(requestedOwnerId) },
      select: { id: true, workspaceId: true },
    });
    if (!newOwner || String(newOwner.workspaceId) !== String(workspaceId)) {
      return res.status(400).json({ error: 'ownerId inválido para este workspace' });
    }

    const campaign = await prisma.campaign.create({
      data: {
        nome: nome.trim(),
        initialMessage: initialMessage.trim(),
        description: description.trim(),
        benefits: benefits?.trim() || null,
        faq: faq?.trim() || null,
        ownerId: newOwner.id,
        workspaceId,
      },
      include: { owner: true },
    });

    // [NOVO] Gera log imutável do criador para "Criada por" ficar correto
    try {
      await prisma.campaignLog.create({
        data: {
          campaign_id: campaign.id,
          action: 'campaign_created',
          payload: { creatorUserId: userId, source: 'manual' },
        },
      });
    } catch (e) {
      console.warn('[createCampaign] falha ao registrar campaign_created:', e?.message);
    }

    return res.status(201).json({
      success: true,
      campaign: {
        id: campaign.id,
        nome: campaign.nome,
        initialMessage: campaign.initialMessage,
        description: campaign.description,
        ownerId: campaign.ownerId,
        workspaceId: campaign.workspaceId,
      },
      message: 'Campanha criada com sucesso',
    });
  } catch (error) {
    console.error('[CampaignController] Erro ao criar campanha:', error);
    return res.status(500).json({ error: 'Erro interno do servidor', detail: error.message });
  }
}

/* =============================
 * LISTAR LEADS DA CAMPANHA (tabela/paginação)
 * ============================= */
export async function listCampaignLeads(req, res) {
  try {
    const campaignId = Number(req.params.id);
    if (!Number.isFinite(campaignId)) return res.status(400).json({ success: false, error: 'ID de campanha inválido.' });

    const { page = 1, pageSize = 50, search = '', status = '', ...rest } = req.query;
    const _page = Math.max(1, Number(page));
    const _pageSize = Math.max(1, Math.min(500, Number(pageSize)));

    const where = {
  campanha_id: campaignId,
  campaign: { is: { workspaceId: req.user.workspaceId } }
 };
    if (search && String(search).trim()) {
      where.OR = [
        { nome: { contains: String(search).trim(), mode: 'insensitive' } },
        { whatsapp: { contains: String(search).trim(), mode: 'insensitive' } },
      ];
    }
    if (status && status.toUpperCase() !== 'TODOS') where.status = status;

    Object.keys(rest).forEach((key) => {
      if (key.startsWith('campos_personalizados[') && key.endsWith(']')) {
        const field = key.slice(22, -1);
        if (!where.campos_personalizados) where.campos_personalizados = {};
        where.campos_personalizados[field] = rest[key];
      }
    });

    const [items, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (_page - 1) * _pageSize,
        take: _pageSize,
        include: {
          campaign: { select: { id: true, nome: true } },
          leadTags: { include: { tag: true } },
        },
      }),
      prisma.lead.count({ where }),
    ]);

    const itemsNorm = items.map(i => ({ ...i, tags: (i.leadTags || []).map(lt => lt.tag) }));
    return res.json({ success: true, items: itemsNorm, total, page: _page, pageSize: _pageSize });
  } catch (err) {
    console.error('[listCampaignLeads] erro:', err);
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}




// Aliases para compatibilidade com as rotas
export { deleteCampaignLead as deleteLead };

/* No final do arquivo, exporte apenas as funções únicas (sem duplicidade!)
export {
  listarCampanhas,
  novoLeadWebhook,
  listarLeadsPorCampanha,
  atualizarStatusLead,
  listarLeadsKanbanGeral,
  listFailedMessages,
  sendMassMessage,
  resendFailedMessages,
  updateLeadOptOut,
  listCampaignLogs,
  excluirCampanha,
  atualizarCampanha,
  criarCampoPersonalizado,
  listarCamposPersonalizados,
  atualizarCampoPersonalizado,
  excluirCampoPersonalizado,
  importGmapLeadsToCampaign,
  createCampaign, // <- só um create  
};*/


