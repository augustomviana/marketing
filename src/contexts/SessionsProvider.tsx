/**
 * =============================================================================
 * SessionsProvider.tsx
 * -----------------------------------------------------------------------------
 * Contexto React responsável por Gerenciar Sessões Ativas (WhatsApp)
 * com integração de eventos em tempo real (Socket.IO) e estado global.
 *
 * OBJETIVO:
 * - Carregar a lista de sessões ativas do backend (REST)
 * - Atualizar automaticamente intenção e sentimento via Socket.IO
 * - Compartilhar estado e funções em toda a aplicação
 * - NÃO interfere no AuthContext nem faz logout automático
 *
 * BOAS PRÁTICAS:
 * - Isolado do WhatsappProvider
 * - Não dispara logout global nunca; apenas exibe erro/local (fail safe)
 * - Só faz chamadas autenticadas quando token está disponível
 * - Usa Context API para compartilhar estado e funções
 * - Retrocompatível com arquitetura legada
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { SessionsContext } from "./SessionsContext";
import { useSocket } from "./WhatsappProvider";
import { useAuth } from "@/contexts/AuthContext";
import type { Session } from "@/types/sessionTypes";

const BASE_API = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3333";

/**
 * SessionsProvider
 * -----------------------------------------------------------------------------
 * - Encapsula o estado global das sessões ativas (WhatsApp)
 * - Não faz logout em caso de erro de autenticação, apenas exibe erro local
 * - Expõe métodos para busca e atualização reativa das sessões
 */
export const SessionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, token: authToken } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Hook de acesso ao socket global (autenticado)
  const socket = useSocket();

  /**
   * fetchSessions
   * -----------------------------------------------------------------------------
   * - Busca a lista de sessões ativas via REST API
   * - Usa apenas o token do AuthContext
   * - NÃO dispara logout em caso de erro; apenas exibe erro local
   */
  const fetchSessions = useCallback(async () => {
    if (!isAuthenticated || !authToken) {
      setSessions([]);
      setError("Usuário não autenticado.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await axios.get(`${BASE_API}/api/whatsapp-sessions`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (res.data?.sessions) {
        setSessions(res.data.sessions);
      } else {
        setSessions([]);
        setError("Nenhuma sessão encontrada.");
      }
    } catch (err: any) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status === 401) {
        // NÃO deslogue o usuário; apenas exiba erro local
        setError("Token expirado ou inválido. Por favor, faça login novamente.");
        setSessions([]);
      } else {
        setError("Erro ao buscar sessões.");
      }
      console.error("❌ Erro ao buscar sessões:", err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, authToken]);

  /**
   * updateSessionIntent
   * -----------------------------------------------------------------------------
   * Atualiza apenas o campo 'intent' de uma sessão específica (imutável)
   */
  const updateSessionIntent = useCallback((id: string, intent: string) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, intent } : s)));
  }, []);

  /**
   * updateSessionSentiment
   * -----------------------------------------------------------------------------
   * Atualiza apenas o campo 'sentiment' de uma sessão específica (imutável)
   */
  const updateSessionSentiment = useCallback((id: string, sentiment: string) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, sentiment } : s)));
  }, []);

  /**
   * Efeito: Carrega sessões ao montar ou quando token muda
   */
  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  /**
   * Efeito: Socket.IO listeners para atualizações em tempo real
   * - Atualiza intenção e sentimento em sessões específicas
   */
  useEffect(() => {
    if (!socket || !isAuthenticated) return;
    socket.on("receive-intent", ({ sessionId, intent }) =>
      updateSessionIntent(sessionId, intent)
    );
    socket.on("receive-sentiment", ({ sessionId, sentiment }) =>
      updateSessionSentiment(sessionId, sentiment)
    );
    return () => {
      socket.off("receive-intent");
      socket.off("receive-sentiment");
    };
  }, [socket, isAuthenticated, updateSessionIntent, updateSessionSentiment]);

  /**
   * Exposição do contexto: inclui estado, funções e erros
   */
  return (
    <SessionsContext.Provider
      value={{
        sessions,
        fetchSessions,
        updateSessionIntent,
        updateSessionSentiment,
        error,
        loading,
      }}
    >
      {children}
    </SessionsContext.Provider>
  );
};
