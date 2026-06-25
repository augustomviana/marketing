// frontend/src/services/contactService.ts

import axios from "axios";
import type { Contact } from "@/types/Contact";
import api from "@/services/api";

/**
 * =============================================================================
 * Serviços de Contatos (REST)
 * -----------------------------------------------------------------------------
 * - Mantém endpoints legados de listagem/CRUD/import/export/bulk.
 * - createContactREST agora é tolerante a { data } ou payload direto.
 * - assignResponsibleToContact implementa FALLBACKS de rota e ignora 404:
 *   1) POST /api/contacts/:id/assign-responsible   { memberId | responsibleId }
 *   2) POST /api/leads/spontaneous                 { contactId, memberId | responsibleId }
 *   3) POST /api/contacts/:id/responsible          { memberId | responsibleId }
 *   - Se todas falharem com 404, tratamos como "não suportado", sem travar a criação.
 * =============================================================================
 */

// Pegue a BASE URL do backend (ajuste seu .env!)
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3333";

// Utilitário para token JWT do localStorage
const TOKEN_STORAGE_KEY = "jwtToken";
function getAuthHeaders() {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// -----------------------------------------------------------------------------
// LISTAR
// -----------------------------------------------------------------------------
export async function getContactsREST(params: any = {}): Promise<Contact[]> {
  const res = await axios.get(`${API_BASE_URL}/api/contacts`, {
    params,
    headers: getAuthHeaders(),
  });
  if (Array.isArray(res.data?.data)) return res.data.data;
  if (Array.isArray(res.data)) return res.data;
  return [];
}

// -----------------------------------------------------------------------------
// CRIAR (tolerante a formatos {data} ou direto no body)
// -----------------------------------------------------------------------------
export async function createContactREST(
  data: Partial<Contact>
): Promise<Contact> {
  const res = await axios.post(`${API_BASE_URL}/api/contacts`, data, {
    headers: getAuthHeaders(),
  });
  return (res.data && res.data.data) ? res.data.data : res.data;
}

// -----------------------------------------------------------------------------
// EDITAR
// -----------------------------------------------------------------------------
export async function updateContactREST(
  id: string,
  data: Partial<Contact>
): Promise<Contact> {
  const res = await axios.put(`${API_BASE_URL}/api/contacts/${id}`, data, {
    headers: getAuthHeaders(),
  });
  return res.data.data;
}

// -----------------------------------------------------------------------------
// DELETAR
// -----------------------------------------------------------------------------
export async function deleteContactREST(id: string): Promise<void> {
  await axios.delete(`${API_BASE_URL}/api/contacts/${id}`, {
    headers: getAuthHeaders(),
  });
}

// -----------------------------------------------------------------------------
// IMPORTAR (em massa)
// -----------------------------------------------------------------------------
export async function importContactsREST(
  contacts: Partial<Contact>[]
): Promise<any> {
  const res = await axios.post(
    `${API_BASE_URL}/api/contacts/import`,
    { contacts },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

// -----------------------------------------------------------------------------
// EXPORTAR (CSV ou JSON)
// -----------------------------------------------------------------------------
export async function exportContactsREST(params: any = {}): Promise<Blob> {
  const res = await axios.get(`${API_BASE_URL}/api/contacts/export`, {
    params,
    responseType: "blob",
    headers: getAuthHeaders(),
  });
  return res.data;
}

// -----------------------------------------------------------------------------
// BLOQUEAR/Desbloquear
// -----------------------------------------------------------------------------
export async function blockContactREST(
  id: string,
  blocked: boolean
): Promise<Contact> {
  const res = await axios.patch(
    `${API_BASE_URL}/api/contacts/${id}/block`,
    { blocked },
    { headers: getAuthHeaders() }
  );
  return res.data.data;
}

// -----------------------------------------------------------------------------
// EDIÇÃO EM MASSA
// -----------------------------------------------------------------------------
export async function bulkUpdateContactsREST(
  contactIds: string[],
  updates: any
): Promise<any> {
  const res = await axios.put(
    `${API_BASE_URL}/api/contacts/bulk-update`,
    { contactIds, updates },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

/**
 * Sincroniza contatos do WhatsApp para a base local (REST API).
 * Requer sessionId válido.
 *
 * @param params { sessionId: string }
 * @returns Resultado bruto do backend (pode ser ajustado conforme seu controller)
 */
export async function syncContactsFromWhatsappREST(params: {
  sessionId: string;
}): Promise<any> {
  const res = await axios.post(
    `${API_BASE_URL}/api/contacts/sync-whatsapp`,
    params,
    { headers: getAuthHeaders() }
  );
  // Aqui pode retornar res.data diretamente, ajuste se backend retornar estrutura diferente
  return res.data;
}

// -----------------------------------------------------------------------------
// Assign responsável a um contato (cria/usa lead espontâneo no backend)
// - Implementa fallbacks de rota e ignora 404 para não quebrar o fluxo
// -----------------------------------------------------------------------------
export async function assignResponsibleToContact(
  contactId: string | number,
  responsibleId: string
) {
  if (!contactId || !responsibleId) {
    throw new Error("contactId e responsibleId são obrigatórios");
  }

  // Payload compatível com backends diferentes
  const payload = { memberId: responsibleId, responsibleId };

  // 1) Rota principal do backend mais novo
  try {
    await api.post(`/api/contacts/${contactId}/assign-responsible`, payload);
    return;
  } catch (e: any) {
    if (e?.response?.status !== 404) throw e;
  }

  // 2) Fallback (alguns backends materializam via endpoint de "espontâneo")
  try {
    await api.post(`/api/leads/spontaneous`, {
      contactId,
      ...payload,
    });
    return;
  } catch (e: any) {
    if (e?.response?.status !== 404) throw e;
  }

  // 3) Fallback antigo (responsible)
  try {
    await api.post(`/api/contacts/${contactId}/responsible`, payload);
    return;
  } catch (e: any) {
    // Se for 404 novamente, consideramos "feature não suportada" e não quebramos o fluxo
    if (e?.response?.status === 404) return;
    throw e;
  }
}
