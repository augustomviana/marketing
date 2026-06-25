/**
 * =============================================================================
 * ✅ frontend/src/services/api.ts – Cliente HTTP Global via Axios
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Centralizar toda comunicação HTTP do frontend com a API backend.
 * - Permitir configuração unificada de baseURL, headers, interceptors e autenticação.
 * - Facilitar manutenção, debugging e escalabilidade do sistema.
 * - Evitar repetição de código e divergências de chamadas HTTP.
 * 
 * Garantias:
 * - Toda request REST do frontend deve importar este client, e **NUNCA** usar fetch/axios direto fora deste padrão.
 * - BaseURL dinâmica por env: VITE_API_BASE_URL ou padrão http://localhost:3333/api
 * - Pronto para configuração futura (auth token, refresh, logging, etc)
 * =============================================================================
 */

import axios from "axios";
import { getToken } from "./authFrontendService";

const api = axios.create({
  // ATENÇÃO: baseURL SEM "/api" porque seus paths já começam com "/api"
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:3333",
  withCredentials: false, // usamos JWT por header, não cookies
});

api.interceptors.request.use((config) => {
  const t = getToken();
  if (t) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${t}`;
  }
  return config;
});

// Exporte o client pronto para ser importado em todo o frontend
export default api;
