/**
 * =============================================================================
 * frontend/src/contexts/CampaignsProvider – Contexto Global do Módulo Campanhas (Enterprise Ready)
 * -----------------------------------------------------------------------------
 * Inclui DEBUG detalhado para rastrear problemas de renderização/dados.
 * (Remova os consoles após depuração)
 * =============================================================================
 */

import React, { createContext, useContext, useReducer, useEffect, useCallback } from "react";
import { useSocket } from "@/contexts/WhatsappProvider";
import { getToken, removeToken, removeUser } from "@/services/authFrontendService";
import {
  fetchKanbanByCampaign,
  fetchKanbanGeral,
} from "@/services/campaignApiService";
import axios from "axios";
import { useAuth } from "@/contexts/AuthContext"; // Importa o contexto de autenticação

/** Base de URL para todas as chamadas REST do módulo campanhas */
const BASE_API = import.meta.env.VITE_API_BASE_URL || "http://localhost:3333";
const CAMPAIGNS_API = `${BASE_API}/api/campaigns`;

/** Tipos de dados principais */
export interface Campaign {
  id: number;
  nome: string;
}

export interface Lead {
  id: number;
  nome: string;
  whatsapp: string;
  status: string;
  opt_out: boolean;
  [k: string]: any;
}

export interface Progress {
  campaignId: number;
  current: number;
  total: number;
  type: string;
  finished?: boolean;
}

export interface KanbanGeralFilters {
  campanha?: string | number;
  nome?: string;
  status?: string;
  dataInicial?: string;
  dataFinal?: string;
  page?: number;
  pageSize?: number;
  [k: string]: any;
}

/** Tipos para logs de auditoria */
export interface CampaignLog {
  id: number;
  campaign_id: number;
  lead_id?: number;
  action: string;
  payload: any;
  user_id?: string;
  created_at: string;
}

/** Estado inicial, incluindo metadados do Kanban e da campanha selecionada */
const initialState = {
  campaigns: [] as Campaign[],
  kanban: {} as Record<string, Lead[]> | Lead[],

  // ✅ [NOVO] Metadados da campanha atual (preenchidos a partir do retorno { campaign, kanban })
  campaign: null as any,
  kanbanMeta: { campaign: null } as any,

  kanbanGeral: {} as Record<string, any>,
  kanbanGeralFilters: {} as KanbanGeralFilters,
  kanbanGeralTotal: 0,
  kanbanGeralPage: 1,
  kanbanGeralPageSize: 40,
  progress: {} as Record<number, Progress>,
  loading: false,
  error: null as string | null,
  sessionExpired: false,
  logs: [] as CampaignLog[],
  logsLoading: false,
};

type State = typeof initialState;

/** Actions do reducer */
type Action =
  | { type: "SET_CAMPAIGNS"; campaigns: Campaign[] }
  | { type: "SET_KANBAN"; kanban: Record<string, Lead[]> | Lead[] | any } // aceita payload completo { campaign, kanban }
  | {
      type: "SET_KANBAN_GERAL";
      kanbanGeral: Record<string, any>;
      filters: KanbanGeralFilters;
      total: number;
      page: number;
      pageSize: number;
    }
  | { type: "UPDATE_PROGRESS"; progress: Progress }
  | { type: "SET_LOADING"; loading: boolean }
  | { type: "SET_ERROR"; error: string | null }
  | { type: "SET_KANBAN_GERAL_FILTERS"; filters: KanbanGeralFilters }
  | { type: "SESSION_EXPIRED" }
  | { type: "RESET_SESSION_EXPIRED" }
  | { type: "SET_LOGS"; logs: CampaignLog[] }
  | { type: "SET_LOGS_LOADING"; loading: boolean };

/**
 * Reducer com DEBUG e blindagem: campaigns SEMPRE será array!
 */
function campaignsReducer(state: State, action: Action): State {
  if (action.type === "SET_KANBAN_GERAL" || action.type === "SET_KANBAN") {
    console.log(`[CampaignsProvider][Reducer][${action.type}]`, action);
  }

  switch (action.type) {
    case "SET_CAMPAIGNS":
      return {
        ...state,
        campaigns: Array.isArray(action.campaigns) ? action.campaigns : [],
      };

    case "SET_KANBAN": {
      /**
       * Payload esperado de fetchKanbanByCampaign:
       *   { campaign: { id, nome, owner? ... }, kanban: { ...colunas } }
       * Mantemos compat com formatos antigos que retornavam só o objeto de colunas.
       */
      const payload = (action as any)?.kanban ?? {};
      const raw = payload?.kanban ?? payload ?? {};
      const safe =
        Array.isArray(raw) || (raw && typeof raw === "object")
          ? (raw as Record<string, Lead[]> | Lead[])
          : ({} as Record<string, Lead[]>);

      // ✅ [NOVO] extrai a campanha (se enviada pelo backend)
      const campaignObj = payload?.campaign ?? (action as any)?.campaign ?? null;

      return {
        ...state,
        kanban: safe,
        // ✅ [NOVO] persiste a campanha em duas chaves para manter fallbacks já usados no front
        campaign: campaignObj ?? state.campaign,
        kanbanMeta: {
          ...(state as any).kanbanMeta,
          campaign: campaignObj ?? (state as any).kanbanMeta?.campaign ?? state.campaign ?? null,
        },
      };
    }

    case "SET_KANBAN_GERAL":
      console.log("[CampaignsProvider][Reducer][SET_KANBAN_GERAL][SalvoNoState]", {
        kanbanGeral: action.kanbanGeral,
        total: action.total,
        page: action.page,
        pageSize: action.pageSize,
      });
      return {
        ...state,
        kanbanGeral: action.kanbanGeral,
        kanbanGeralFilters: action.filters,
        kanbanGeralTotal: action.total,
        kanbanGeralPage: action.page,
        kanbanGeralPageSize: action.pageSize,
      };

    case "UPDATE_PROGRESS":
      return {
        ...state,
        progress: {
          ...state.progress,
          [action.progress.campaignId]: action.progress,
        },
      };

    case "SET_LOADING":
      return { ...state, loading: action.loading };

    case "SET_ERROR":
      return { ...state, error: action.error };

    case "SET_KANBAN_GERAL_FILTERS":
      return { ...state, kanbanGeralFilters: action.filters };

    case "SESSION_EXPIRED":
      return { ...state, sessionExpired: true };

    case "RESET_SESSION_EXPIRED":
      return { ...state, sessionExpired: false };

    case "SET_LOGS":
      return { ...state, logs: action.logs };

    case "SET_LOGS_LOADING":
      return { ...state, logsLoading: action.loading };

    default:
      return state;
  }
}

/** Contexto */
const CampaignsContext = createContext<{
  state: State;
  dispatch: React.Dispatch<Action>;
  refetchKanban: (campaignId: number, filters?: any) => Promise<void>;
  refetchKanbanGeral: (filters?: KanbanGeralFilters) => Promise<void>;
  setKanbanGeralFilters: (filters: KanbanGeralFilters) => void;
  setSessionExpired: () => void;
  resetSessionExpired: () => void;
  fetchLogs: (params?: any) => Promise<void>;
}>({
  state: initialState,
  dispatch: () => {},
  refetchKanban: async () => {},
  refetchKanbanGeral: async () => {},
  setKanbanGeralFilters: () => {},
  setSessionExpired: () => {},
  resetSessionExpired: () => {},
  fetchLogs: async () => {},
});

/**
 * Provider – orquestra estado global, integra backend, socket e logs.
 * Inclui tratamento para sessão expirada/erro 401 e painel de auditoria.
 * Inclui DEBUG nos pontos críticos para rastrear problemas de dados/renderização.
 */
export const CampaignsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, loading: authLoading } = useAuth(); // Usa estado de autenticação
  const [state, dispatch] = useReducer(campaignsReducer, initialState);
  const socket = useSocket();

  const setSessionExpired = useCallback(() => {
    removeToken();
    removeUser();
    dispatch({ type: "SESSION_EXPIRED" });
  }, []);

  const resetSessionExpired = useCallback(() => {
    dispatch({ type: "RESET_SESSION_EXPIRED" });
  }, []);

  const refetchKanban = useCallback(
    async (campaignId: number, filters: any = {}) => {
      dispatch({ type: "SET_LOADING", loading: true });
      try {
        const kanban = await fetchKanbanByCampaign(campaignId, filters);
        // kanban pode ser { campaign, kanban } ou só o objeto de colunas (retrocompat)
        dispatch({ type: "SET_KANBAN", kanban });
      } catch (e: any) {
        if (e?.response?.status === 401 || e?.response?.status === 403) {
          setSessionExpired();
        } else {
          dispatch({ type: "SET_ERROR", error: e.message || "Erro ao carregar Kanban" });
        }
      } finally {
        dispatch({ type: "SET_LOADING", loading: false });
      }
    },
    [setSessionExpired]
  );

  const refetchKanbanGeral = useCallback(
    async (filters: KanbanGeralFilters = {}) => {
      dispatch({ type: "SET_LOADING", loading: true });
      try {
        const response = await fetchKanbanGeral(filters);
        console.log('[CampaignsProvider][refetchKanbanGeral][ResponseBackend]', response);

        dispatch({
          type: "SET_KANBAN_GERAL",
          kanbanGeral: response.kanbanGeral,
          filters,
          total: response.totalLeads || 0,
          page: response.page || 1,
          pageSize: response.pageSize || 40,
        });
      } catch (e: any) {
        if (e?.response?.status === 401 || e?.response?.status === 403) {
          setSessionExpired();
        } else {
          dispatch({ type: "SET_ERROR", error: e.message || "Erro ao carregar Kanban Geral" });
        }
      } finally {
        dispatch({ type: "SET_LOADING", loading: false });
      }
    },
    [setSessionExpired]
  );

  const setKanbanGeralFilters = (filters: KanbanGeralFilters) => {
    dispatch({ type: "SET_KANBAN_GERAL_FILTERS", filters });
  };

  const fetchLogs = useCallback(async (params = {}) => {
    dispatch({ type: "SET_LOGS_LOADING", loading: true });
    try {
      const res = await axios.get(`${CAMPAIGNS_API}/logs`, {
        headers: { Authorization: `Bearer ${token}` },
        params,
      });
      dispatch({ type: "SET_LOGS", logs: res.data.logs || [] });
    } catch (e: any) {
      dispatch({ type: "SET_ERROR", error: e.message || "Erro ao buscar logs de auditoria" });
    } finally {
      dispatch({ type: "SET_LOGS_LOADING", loading: false });
    }
  }, [token]);

  useEffect(() => {
    if (!socket) return;
    socket.on("send-mass-progress", (progress: Progress) => {
      dispatch({ type: "UPDATE_PROGRESS", progress });
    });
    socket.on("leads-update", (payload) => {
      if (payload.campaignId) {
        refetchKanban(payload.campaignId);
      }
      refetchKanbanGeral(state.kanbanGeralFilters);
    });
    return () => {
      socket.off("send-mass-progress");
      socket.off("leads-update");
    };
  }, [socket, refetchKanban, refetchKanbanGeral, state.kanbanGeralFilters]);

  useEffect(() => {
    console.log('[CampaignsProvider][STATE]', state);
  }, [state]);

  useEffect(() => {
    if (authLoading) return; // Espera o auth carregar
    if (!token) {
      console.warn("[CampaignsProvider] Token ausente, abortando fetchCampaigns");
      dispatch({ type: "SET_CAMPAIGNS", campaigns: [] });
      return;
    }

    async function fetchCampaigns() {
      try {
        const res = await axios.get(`${CAMPAIGNS_API}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        let result: any = res.data;
        let payload: Campaign[] = [];
        if (Array.isArray(result)) {
          payload = result;
        } else if (Array.isArray(result?.campaigns)) {
          payload = result.campaigns;
        }
        dispatch({ type: "SET_CAMPAIGNS", campaigns: payload });
      } catch (e) {
        console.error("[CampaignsProvider] Erro ao buscar campanhas:", e);
        dispatch({ type: "SET_CAMPAIGNS", campaigns: [] });
      }
    }

    fetchCampaigns();
  }, [token, authLoading]);

  return (
    <CampaignsContext.Provider
      value={{
        state,
        dispatch,
        refetchKanban,
        refetchKanbanGeral,
        setKanbanGeralFilters,
        setSessionExpired,
        resetSessionExpired,
        fetchLogs,
      }}
    >
      {children}
    </CampaignsContext.Provider>
  );
};

/**
 * Hook padrão para consumir o contexto de campanhas.
 * Use SEMPRE useCampaigns(), nunca acesse o contexto direto!
 */
export function useCampaigns() {
  return useContext(CampaignsContext);
}
