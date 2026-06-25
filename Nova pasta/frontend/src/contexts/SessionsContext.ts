/**
 * -------------------------------------------------------------
 * SessionsContext.ts
 * -------------------------------------------------------------
 * Definição do Context React para Gerenciar Sessões Ativas
 * 
 * Objetivo:
 * - Permitir acesso global a dados de sessões ativas do WhatsApp
 * - Compartilhar funções de atualização (intent, sentimento) via IA
 * - Isolar o estado de Sessões para não misturar com WhatsappProvider
 * 
 * Características:
 * - Define o tipo SessionsContextType para segurança com TypeScript
 * - Define os métodos disponíveis no Provider
 * - Evita acoplamento com módulos legados
 * -------------------------------------------------------------
 */

import { createContext } from 'react';
import type { Session } from '@/types/sessionTypes';

/**
 * Tipo de valor do contexto Sessions
 * ---------------------------------------------
 * sessions            - Lista de sessões ativas (carregadas do backend)
 * fetchSessions       - Método para buscar/atualizar a lista via REST
 * updateSessionIntent - Atualiza a intenção de uma sessão específica
 * updateSessionSentiment - Atualiza o sentimento de uma sessão específica
 */
export type SessionsContextType = {
  sessions: Session[];
  fetchSessions: () => Promise<void>;
  updateSessionIntent: (id: string, intent: string) => void;
  updateSessionSentiment: (id: string, sentiment: string) => void;
};

/**
 * Contexto SessionsContext
 * ---------------------------------------------
 * Exporta o objeto Context vazio inicialmente (null)
 * Deve ser preenchido pelo SessionsProvider
 * Permite consumo via useContext em qualquer componente
 */
export const SessionsContext = createContext<SessionsContextType | null>(null);
