// frontend/src/services/campaignApiService.ts

/**
 * =====================================================================
 * ✅ campaignApiService.ts
 * ---------------------------------------------------------------------
 * Serviço de integração frontend para o módulo Campanhas (WhatsApp/Kanban).
 * ---------------------------------------------------------------------
 * - Envolve TODAS as chamadas REST para os endpoints do backend do módulo campanhas.
 * - TODO acesso autenticado: token JWT obtido do helper getToken() (não via parâmetro).
 * - Todos os métodos seguem rigorosamente as rotas, validações e lógicas aprovadas no backend.
 * - Não interfere em módulos legados (contatos, grupos, conversas, sessões).
 * 
 * ⚠️ Observação:
 * - Se o .env contiver só o host/base (sem /api/campaigns), este arquivo compõe o path corretamente.
 * =====================================================================
 */

import axios from "axios";
import { getToken } from "./authFrontendService";

/**
 * ================================================================
 * ✅ Tipagem da Campanha (inclui delegação)
 * ---------------------------------------------------------------
 * - Mantém compatibilidade com listagens existentes (name/createdBy).
 * - Acrescenta campos de delegação que o backend passa em /api/campaigns.
 * ================================================================
 */
export type Campaign = {
  id: number;
  name: string;              // ou nome, conforme seu front usa
  createdBy: string;
  createdAt?: string | null;
  leads?: number;
  // 👇 novos
  delegatedTo?: string | null;
  delegatedAt?: string | null; // ISO string vinda do backend
};

/**
 * ================================================================
 * ✅ Helper para cabeçalhos de autenticação
 * ---------------------------------------------------------------
 * - Lê o token JWT do localStorage via helper padrão.
 * - Lança erro se usuário não estiver autenticado.
 * ================================================================
 */
function buildAuthHeaders() {
  const token = getToken();
  if (!token) throw new Error("Usuário não autenticado. Faça login para acessar este recurso.");
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  };
}

/**
 * Pequeno helper para forçar "cache-busting" em GETs sensíveis
 * (evita que o navegador/proxy sirva resposta antiga após upload/reindex).
 */
function withNoCacheParams(extra?: Record<string, any>) {
  return { ...(extra || {}), _ts: Date.now() }; // timestamp único por chamada
}

/**
 * ================================================================
 * ✅ BASE_URL dinâmico
 * ---------------------------------------------------------------
 * ⚠️ IMPORTANTE:
 * - .env deve conter apenas o BASE da API (ex.: http://localhost:3333)
 * - Este serviço adiciona automaticamente /api/campaigns.
 * ================================================================
 */
const BASE_API = import.meta.env.VITE_API_BASE_URL || "http://localhost:3333";
const CAMPAIGNS_API = `${BASE_API}/api/campaigns`;

/**
 * ================================================================
 * ✅ Lista campanhas (apenas array tipado)
 * ---------------------------------------------------------------
 * GET /api/campaigns
 * Retorna apenas o array com as campanhas tipadas.
 * Use quando você só precisa da lista em si.
 * ================================================================
 */
export async function fetchCampaigns(): Promise<Campaign[]> {
  const res = await axios.get(`${CAMPAIGNS_API}`, buildAuthHeaders());
  return (res.data?.campaigns ?? []) as Campaign[];
}

/**
 * ================================================================
 * ✅ Lista todas as campanhas (envelope original)
 * ---------------------------------------------------------------
 * GET /api/campaigns
 * Mantém o contrato legado que devolvia `res.data` (envelope).
 * Agora reaproveita `fetchCampaigns()` para evitar duplicação de lógica.
 * ================================================================
 */
export async function fetchAllCampaigns() {
  const campaigns = await fetchCampaigns();
  return { success: true, campaigns };
}

/**
 * ================================================================
 * ✅ Cria uma nova campanha
 * ---------------------------------------------------------------
 * POST /api/campaigns
 * [Compat] aceita payload com { name } OU { nome, initialMessage, ... }.
 * - Se receber apenas { name }, envia { nome: name }.
 * - Caso chegue um payload completo do modal, repassa como está.
 * ================================================================
 */
export async function createCampaign(
  payload:
    | { name: string }
    | {
        nome: string;
        initialMessage?: string;
        description?: string;
        benefits?: string;
        faq?: string;
        ownerId?: string;
      }
) {
  const url = `${CAMPAIGNS_API}`;

  // [NOVO] Compatibilidade: converter { name } -> { nome }
  const body =
    "name" in payload
      ? { nome: payload.name }
      : payload;

  const res = await axios.post(url, body, buildAuthHeaders());
  return res.data;
}

/**
 * ================================================================
 * ✅ Cria um novo lead via Webhook/API
 * ---------------------------------------------------------------
 * POST /api/campaigns/novo-lead
 * Payload: { nome, whatsapp, campanha, campos_personalizados }
 * ================================================================
 */
export async function createLead(payload: {
  nome: string;
  whatsapp: string;
  campanha: string;
  campos_personalizados?: Record<string, any>;
}) {
  const url = `${CAMPAIGNS_API}/novo-lead`;
  const res = await axios.post(url, payload, buildAuthHeaders());
  return res.data;
}

/**
 * ================================================================
 * ✅ Obtém o Kanban de uma campanha específica
 * ---------------------------------------------------------------
 * GET /api/campaigns/:id/kanban
 * Query params: nome, status, dataInicial, dataFinal, campos_personalizados[chave]=valor
 * ================================================================
 */
export async function fetchKanbanByCampaign(campaignId: number, filters: Record<string, any> = {}) {
  const url = `${CAMPAIGNS_API}/${campaignId}/kanban`;

  // Usa params do Axios para serialização correta
  const res = await axios.get(url, {
    ...buildAuthHeaders(),
    params: filters,
  });

  return res.data; // Pode ser {kanban:{...}} ou { ...map... } ou Lead[] conforme controller
}

/**
 * ================================================================
 * ✅ Atualiza o status de um lead (drag-and-drop Kanban)
 * ---------------------------------------------------------------
 * PATCH /api/campaigns/leads/:id/status
 * Payload: { status }
 * ================================================================
 */
export async function updateLeadStatus(leadId: number | string, status: string) {
  const url = `${CAMPAIGNS_API}/leads/${leadId}/status`;
  const res = await axios.patch(url, { status }, buildAuthHeaders());
  return res.data;
}

/**
 * ================================================================
 * ✅ Obtém o Kanban geral de todas campanhas
 * ---------------------------------------------------------------
 * GET /api/campaigns/kanban-geral
 * Query params: campanha, nome, status, dataInicial, dataFinal, campos_personalizados[chave]=valor, page, pageSize
 * ================================================================
 */
export async function fetchKanbanGeral(params?: Record<string, any>) {
  const url = `${CAMPAIGNS_API}/kanban-geral`;
  const res = await axios.get(url, { ...buildAuthHeaders(), params });
  return res.data;
}

/**
 * ================================================================
 * ✅ Dispara envio em massa para leads de uma campanha
 * ---------------------------------------------------------------
 * POST /api/campaigns/:id/send-mass
 * Payload: { mensagem, status?, campos_personalizados?... }
 * ================================================================
 */
export async function sendMassMessage(
  campaignId: number | string,
  payload: { mensagem: string; status?: string; [key: string]: any }
) {
  const url = `${CAMPAIGNS_API}/${campaignId}/send-mass`;
  const res = await axios.post(url, payload, buildAuthHeaders());
  return res.data;
}

/**
 * ================================================================
 * ✅ Busca mensagens com erro ('status=erro') de uma campanha
 * ---------------------------------------------------------------
 * GET /api/campaigns/:id/failed-messages
 * ================================================================
 */
export async function fetchFailedMessages(campaignId: number | string) {
  const url = `${CAMPAIGNS_API}/${campaignId}/failed-messages`;
  const res = await axios.get(url, buildAuthHeaders());
  return res.data?.failedMessages || [];
}

/**
 * ================================================================
 * ✅ Reenvia manualmente mensagens com erro (status 'erro')
 * ---------------------------------------------------------------
 * POST /api/campaigns/:id/resend-failed
 * Payload: { messageIds?: [1,2,3], ...filtros }
 * ================================================================
 */
export async function resendFailedMessages(
  campaignId: number | string,
  messageIds: number[]
) {
  const url = `${CAMPAIGNS_API}/${campaignId}/resend-failed`;
  const res = await axios.post(url, { messageIds }, buildAuthHeaders());
  return res.data;
}

/**
 * ================================================================
 * ✅ Marca um lead como opt-out (descadastro)
 * ---------------------------------------------------------------
 * PATCH /api/campaigns/leads/:leadId/opt-out
 * Payload: { opt_out: true/false }
 * ================================================================
 */
export async function updateLeadOptOut(leadId: number | string, opt_out: boolean) {
  const url = `${CAMPAIGNS_API}/leads/${leadId}/opt-out`;
  const res = await axios.patch(url, { opt_out }, buildAuthHeaders());
  return res.data;
}

/**
 * Exclui uma campanha específica
 * - DELETE /api/campaigns/:id
 */
export async function deleteCampaign(campaignId: number) {
  const url = `${CAMPAIGNS_API}/${campaignId}`;
  const res = await axios.delete(url, buildAuthHeaders());
  return res.data;
}

/**
 * ================================================================
 * ✅ Campos Personalizados da Campanha
 * ---------------------------------------------------------------
 * Permite CRUD completo sobre os campos definidos por campanha.
 * ---------------------------------------------------------------
 */

/**
 * ✅ Cria novo campo personalizado
 * POST /api/campaigns/:campaignId/fields
 */
export async function createCampaignField(
  campaignId: number,
  payload: {
    label: string;
    type: string;
    options?: any;
    required?: boolean;
    order?: number;
  }
) {
  const url = `${CAMPAIGNS_API}/${campaignId}/fields`;
  const res = await axios.post(url, payload, buildAuthHeaders());
  return res.data?.field;
}

/**
 * ✅ Lista campos personalizados de uma campanha
 * GET /api/campaigns/:campaignId/fields
 */
export async function fetchCampaignFields(campaignId: number) {
  const url = `${CAMPAIGNS_API}/${campaignId}/fields`;
  const res = await axios.get(url, buildAuthHeaders());
  return res.data?.fields || [];
}

/**
 * ✅ Atualiza campo personalizado
 * PATCH /api/campaigns/fields/:fieldId
 */
export async function updateCampaignField(
  fieldId: number,
  payload: {
    label?: string;
    type?: string;
    options?: any;
    required?: boolean;
    order?: number;
  }
) {
  const url = `${CAMPAIGNS_API}/fields/${fieldId}`;
  const res = await axios.patch(url, payload, buildAuthHeaders());
  return res.data?.field;
}

/**
 * ✅ Exclui campo personalizado
 * DELETE /api/campaigns/fields/:fieldId
 */
export async function deleteCampaignField(fieldId: number) {
  const url = `${CAMPAIGNS_API}/fields/${fieldId}`;
  const res = await axios.delete(url, buildAuthHeaders());
  return res.data;
}

/**
 * ✅ Atualiza uma campanha existente
 * PATCH /api/campaigns/:id
 * Payload: { name }
 * (O backend aceita `name` ou `nome` e persiste em `nome`)
 */
export async function updateCampaign(id: number, payload: { name: string }) {
  const url = `${CAMPAIGNS_API}/${id}`;
  const res = await axios.patch(url, payload, buildAuthHeaders());
  return res.data;
}

/**
 * ================================================================
 * ✅ Enriquecimento IA dos campos de campanha
 * ---------------------------------------------------------------
 * POST /api/campaigns/enrich
 * Envia JWT no header Authorization para endpoint autenticado.
 * ================================================================
 */
export async function enrichCampaignFields({ nome, description, benefits }) {
  const token = getToken();
  if (!token) throw new Error("Usuário não autenticado. Faça login para acessar este recurso.");

  const res = await fetch(`${CAMPAIGNS_API}/enrich`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ nome, description, benefits }),
  });
  if (!res.ok) throw new Error('Erro ao enriquecer campos');
  return res.json();
}

// === PATCH: Funções para gestão de arquivos/documentos da campanha (RAG) ===

/**
 * Envia arquivos (documentos RAG) para uma campanha.
 * POST /api/campaigns/:id/files
 */
export async function uploadCampaignFiles(campaignId: number, files: FileList | File[]) {
  const url = `${CAMPAIGNS_API}/${campaignId}/files`;
  const formData = new FormData();
  Array.from(files).forEach((file) => formData.append("files", file));
  // Não precisa enviar campaignId no body, pois já está na URL
  // Header 'Content-Type' deve ser controlado pelo browser/FormData

  const token = getToken();
  if (!token) throw new Error("Usuário não autenticado. Faça login para acessar este recurso.");

  const res = await axios.post(url, formData, {
    headers: {
      Authorization: `Bearer ${token}`,
      // NÃO defina 'Content-Type', o browser faz isso com boundary correto
    }
  });
  return res.data;
}

/**
 * Lista todos os arquivos/documentos da campanha.
 * GET /api/campaigns/:id/files
 * 
 * ⚠️ Inclui `_ts` para bust de cache: garante lista atualizada após upload/reindex/delete.
 */
export async function listCampaignFiles(campaignId: number) {
  const url = `${CAMPAIGNS_API}/${campaignId}/files`;
  const res = await axios.get(url, {
    ...buildAuthHeaders(),
    params: withNoCacheParams(),
  });
  return res.data?.data || [];
}

/**
 * Remove um arquivo/documento específico da campanha.
 * DELETE /api/campaigns/:id/files/:fileId
 */
export async function deleteCampaignFile(campaignId: number, fileId: string) {
  const url = `${CAMPAIGNS_API}/${campaignId}/files/${fileId}`;
  const res = await axios.delete(url, buildAuthHeaders());
  return res.data;
}

/**
 * Consulta o status geral da indexação RAG dos documentos.
 * GET /api/campaigns/:id/rag-status
 *
 * 🔎 Retorna o envelope completo do backend: `{ success: boolean, status: RagStatus }`
 * (O componente pode acessar `resp.status` ou, se preferir, ajustar para usar o objeto inteiro.)
 * ⚠️ Inclui `_ts` para bust de cache.
 */
export async function getCampaignRagStatus(campaignId: number) {
  const url = `${CAMPAIGNS_API}/${campaignId}/rag-status`;
  const res = await axios.get(url, {
    ...buildAuthHeaders(),
    params: withNoCacheParams(),
  });
  return res.data; // retorna { success, status }
}

/**
 * Solicita reindexação (reprocessamento) dos documentos da campanha.
 * POST /api/campaigns/:id/rag-reindex
 */
export async function reindexCampaignRag(campaignId: number) {
  const url = `${CAMPAIGNS_API}/${campaignId}/rag-reindex`;
  const res = await axios.post(url, {}, buildAuthHeaders());
  return res.data;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";
const api = axios.create({
  baseURL: API_BASE || undefined, // se vazio, usa mesmo host do front via proxy
});

// Helper para header com JWT
function authHeaders() {
  const token = getToken();
  return token
    ? {
        Authorization: `Bearer ${token}`,
      }
    : {};
}

/**
 * Lista paginada de leads de uma campanha.
 * GET /api/campaigns/:id/leads?page=&pageSize=&search=&status=
 */
export async function fetchCampaignLeads(
  campaignId: number,
  params: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
  } = {}
) {
  const { data } = await api.get(`/api/campaigns/${campaignId}/leads`, {
    params,
    headers: {
      ...authHeaders(),
    },
  });
  // Esperado { success, items, total, page, pageSize }
  return data;
}

/**
 * Atualiza opt_out (inativar/reativar) de um lead.
 * PATCH /api/campaigns/leads/:leadId/opt-out  body: { opt_out: boolean }
 */
export async function setLeadOptOut(leadId: number, opt_out: boolean) {
  const { data } = await api.patch(
    `/api/campaigns/leads/${leadId}/opt-out`,
    { opt_out },
    {
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
    }
  );
  return data;
}

// Lista membros do workspace atual (usado para delegar campanha)
export async function fetchWorkspaceMembers() {
  const { data } = await api.get("/api/members", {
    headers: { ...authHeaders() },
  });
  // espere que o backend retorne algo como [{id, name, email}]
  return Array.isArray(data?.members) ? data.members : data;
}

/**
 * Exclui DEFINITIVAMENTE um lead.
 * DELETE /api/campaigns/leads/:leadId
 */
export async function deleteCampaignLead(leadId: number) {
  const { data } = await api.delete(`/api/campaigns/leads/${leadId}`, {
    headers: {
      ...authHeaders(),
    },
  });
  return data;
}

/* ============================================================================
 * 🔁 Delegação de campanha
 * ----------------------------------------------------------------------------
 * Rota: PATCH /api/campaigns/:id/delegate
 * Body: { newOwnerId: string }
 * - Grava `ownerId` e `delegatedAt` no backend.
 * - Responde com { success, campaign: { id, name, ownerId, createdBy, delegatedTo, delegatedAt } }
 * ========================================================================== */
// [NOVO] Função de delegação de campanha
export async function delegateCampaign(campaignId: number, newOwnerId: string) {
  const url = `${CAMPAIGNS_API}/${campaignId}/delegate`;
  const res = await axios.patch(url, { newOwnerId }, buildAuthHeaders());
  return res.data; // envelope do controller
}
