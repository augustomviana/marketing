// backend/src/services/campaignService.js

/**
 * =============================================================================
 * Service de Campanhas.
 * -----------------------------------------------------------------------------
 * - Camada de acesso a dados (ORM/Prisma) do domínio Campanhas.
 * - NÃO valida payload (papel do controller).
 * - Funções puras e idempotentes quando possível.
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/**
 * Busca campanha por nome OU cria nova caso não exista.
 * OBS: não altera criador/responsável aqui — isso é feito no controller
 * de criação (que deve preencher createdBy/responsibleId no insert).
 * @param {string} nome - Nome da campanha (único)
 * @returns {Promise<object>} Campanha encontrada ou criada
 */
export async function getOrCreateCampaign(nome) {
  let campanha = await prisma.campaign.findUnique({ where: { nome } });
  if (!campanha) {
    campanha = await prisma.campaign.create({ data: { nome } });
  }
  return campanha;
}

/**
 * Cria novo lead para uma campanha
 * @param {object} param0
 * @param {string} param0.nome
 * @param {string} param0.whatsapp
 * @param {number} param0.campanha_id
 * @param {string} [param0.status='Novo']
 * @param {object} [param0.campos_personalizados={}]
 * @returns {Promise<object>} Lead criado
 */
export async function createLead({ nome, whatsapp, campanha_id, status = 'Novo', campos_personalizados = {} }) {
  return await prisma.lead.create({
    data: {
      nome,
      whatsapp,
      campanha_id, // se seu schema usa campaignId, ajuste aqui
      status,
      campos_personalizados,
    }
  });
}

/**
 * Registra ação de auditoria/campanha.
 * @param {object} param0
 * @param {number} param0.campaign_id
 * @param {number|null} [param0.lead_id=null]
 * @param {string} param0.action
 * @param {object} param0.payload
 * @returns {Promise<object>}
 */
export async function logCampaignAction({ campaign_id, lead_id = null, action, payload }) {
  return await prisma.campaignLog.create({
    data: {
      campaign_id,
      lead_id,
      action,
      payload,
      // se seu model tiver 'timestamp' com default NOW, pode omitir
      timestamp: new Date(),
    }
  });
}

/**
 * =============================================================================
 * DELEGAÇÃO DE CAMPANHA (corrige o bug reportado)
 * -----------------------------------------------------------------------------
 * - NÃO altera o criador (createdBy) — criador é IMUTÁVEL.
 * - Atualiza SOMENTE o responsável atual (responsibleId).
 * - Registra log 'campaign_delegated' com timestamp.
 * =============================================================================
 * @param {object} p
 * @param {number} p.campaignId
 * @param {string|number} p.newResponsibleUserId
 * @param {string|number} p.actorUserId - quem efetuou a delegação
 * @returns {Promise<object>} Campanha atualizada
 */
export async function delegateCampaign({ campaignId, newResponsibleUserId, actorUserId }) {
  const updated = await prisma.campaign.update({
    where: { id: Number(campaignId) },
    data: { responsibleId: newResponsibleUserId }, // <<< único campo alterado
  });

  await prisma.campaignLog.create({
    data: {
      campaign_id: Number(campaignId),
      action: 'campaign_delegated',
      payload: { from: actorUserId, to: newResponsibleUserId },
      timestamp: new Date(),
    }
  });

  return updated;
}

/**
 * Busca campanhas disponíveis para seleção rápida (sidebar/filtros)
 * @returns {Promise<object[]>}
 */
export async function listarCampanhasDisponiveis() {
  return await prisma.campaign.findMany({
    orderBy: { nome: 'asc' }
  });
}

/**
 * Conta total de leads (paginação)
 * @param {object} where
 * @returns {Promise<number>}
 */
export async function contarLeads(where = {}) {
  return await prisma.lead.count({ where });
}

/**
 * Busca leads de campanhas (Kanban Geral)
 * CORREÇÃO: 'created_at' -> 'createdAt' (Prisma)
 * @param {object} where
 * @param {number} skip
 * @param {number} take
 * @returns {Promise<object[]>}
 */
export async function buscarLeadsKanbanGeral(where = {}, skip = 0, take = 500) {
  return await prisma.lead.findMany({
    where,
    include: { campaign: true },
    orderBy: [
      { campaign: { nome: 'asc' } },
      { status: 'asc' },
      { createdAt: 'desc' }, // <<< correção aqui
    ],
    skip,
    take
  });
}

/**
 * =============================================================================
 * Campanha por LeadId
 * =============================================================================
 * @param {number|string} leadId
 * @returns {Promise<object|null>}
 */
export async function getCampaignByLeadId(leadId) {
  const lead = await prisma.lead.findUnique({
    where: { id: Number(leadId) },
    include: { campaign: true }
  });
  if (!lead || !lead.campaign) return null;
  return lead.campaign;
}

/**
 * =============================================================================
 * Campanha por telefone (whatsapp)
 * =============================================================================
 * @param {string} whatsapp
 * @returns {Promise<object|null>}
 */
export async function getCampaignByLeadPhone(whatsapp) {
  const lead = await prisma.lead.findFirst({
    where: { whatsapp },
    include: { campaign: true }
  });
  if (!lead || !lead.campaign) return null;
  return lead.campaign;
}

/**
 * =============================================================================
 * Listagem para Tabela (Criada por / Delegado para / Data da Delegação)
 * -----------------------------------------------------------------------------
 * - Traz explicitamente as relações 'creator' (criador) e 'responsible' (responsável atual).
 * - NÃO infere criador a partir de logs (criado por é imutável).
 * - Enriquecimento: último 'campaign_delegated' por campanha para exibir data.
 * =============================================================================
 * @param {object} where
 * @returns {Promise<Array<{..., creator, responsible, lastDelegationAt?}>>}
 */
export async function listarCampanhasParaTabela(where = {}) {
  const campaigns = await prisma.campaign.findMany({
    where,
    include: {
      creator: { select: { id: true, name: true, email: true } },     // Criada por
      responsible: { select: { id: true, name: true, email: true } },  // Delegado para (responsável atual)
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!campaigns.length) return [];

  const ids = campaigns.map(c => c.id);

  // Busca último log de delegação por campanha, com 1 query
  const lastDelegations = await prisma.campaignLog.findMany({
    where: { campaign_id: { in: ids }, action: 'campaign_delegated' },
    select: { campaign_id: true, timestamp: true },
    orderBy: { timestamp: 'desc' },
  });

  const mapLast = new Map();
  for (const ld of lastDelegations) {
    if (!mapLast.has(ld.campaign_id)) {
      mapLast.set(ld.campaign_id, ld.timestamp);
    }
  }

  return campaigns.map(c => ({
    ...c,
    lastDelegationAt: mapLast.get(c.id) || null,
  }));
}
