/**
 * =============================================================================
 * frontend/src/services/leadTagApiService.ts
 * -----------------------------------------------------------------------------
 * Serviço REST para TAGs de Lead (pivot N:N via LeadTag).
 *
 * ENDPOINTS (backend):
 * - GET    /api/leads/:id/tags
 * - POST   /api/leads/:id/tags        { name }
 * - DELETE /api/leads/:id/tags/:tagId
 * - GET    /api/tags?search=foo&limit=15     (autocomplete global)
 *
 * CARACTERÍSTICAS:
 * - Usa JWT do authFrontendService (padrão do projeto).
 * - Respostas enxutas para consumo direto na UI (chips/autocomplete).
 * - Tratamento básico de erro com mensagens claras.
 * - Sem acoplamento a contexts legados (plug-and-play).
 * =============================================================================
 */

import axios, { AxiosError } from "axios";
import { getToken } from "./authFrontendService";

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  "http://localhost:4000";
const API = `${API_BASE}/api`;

function authHeaders() {
  const t = getToken?.();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function handleError(e: unknown): never {
  const err = e as AxiosError<any>;
  const status = err.response?.status;
  const msg =
    err.response?.data?.message ||
    err.message ||
    "Erro inesperado ao comunicar com o servidor.";
  // Opcional: log centralizado
  // console.error("[leadTagApi] HTTP error:", status, msg, err.response?.data);
  throw new Error(
    status ? `[${status}] ${msg}` : msg
  );
}

/** Tipos enxutos para UI */
export type LeadTagItem = { id: string; name: string; color?: string | null };
export type TagSearchItem = { id: string; name: string; color?: string | null };

export const leadTagApi = {
  /** Lista tags associadas ao lead */
  async list(leadId: number): Promise<LeadTagItem[]> {
    try {
      const { data } = await axios.get(
        `${API}/leads/${leadId}/tags`,
        { headers: authHeaders() }
      );
      return data;
    } catch (e) {
      handleError(e);
    }
  },

  /** Associa (ou cria e associa) uma tag ao lead */
  async add(leadId: number, name: string): Promise<LeadTagItem> {
    try {
      const { data } = await axios.post(
        `${API}/leads/${leadId}/tags`,
        { name },
        { headers: authHeaders() }
      );
      return data;
    } catch (e) {
      handleError(e);
    }
  },

  /** Remove a associação da tag ao lead (não deleta a Tag global) */
  async remove(leadId: number, tagId: string): Promise<{ removed: true }> {
    try {
      const { data } = await axios.delete(
        `${API}/leads/${leadId}/tags/${tagId}`,
        { headers: authHeaders() }
      );
      return data;
    } catch (e) {
      handleError(e);
    }
  },

  /** Autocomplete global de tags por substring (case-insensitive) */
  async search(q: string, limit = 15): Promise<TagSearchItem[]> {
    try {
      if (!q?.trim()) return [];
      const { data } = await axios.get(`${API}/tags`, {
        headers: authHeaders(),
        params: { search: q.trim(), limit },
      });
      return data;
    } catch (e) {
      handleError(e);
    }
  },
};

export default leadTagApi;
