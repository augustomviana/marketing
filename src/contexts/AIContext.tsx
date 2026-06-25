/**
 * =============================================================================
 * frontend/src/context/AIContext.tsx
 * -----------------------------------------------------------------------------
 * Contexto global para gestão de estados de Inteligência Artificial (IA)
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Centralizar e compartilhar dados globais de IA (intent, sentiment, tópicos etc.)
 *   entre múltiplos componentes React, evitando o "prop drilling" de props.
 * - Facilitar o acesso, atualização e limpeza desses estados em qualquer parte
 *   da aplicação, de forma segura e padronizada.
 * - Permitir futura expansão para outros estados de IA de forma consistente.
 *
 * VANTAGENS:
 * - Mantém a arquitetura consistente com o restante do sistema (React Context).
 * - Simples de integrar, fácil de debugar e de escalar para mais propriedades.
 * - Sem dependências externas além do React.
 *
 * USO:
 * - Envolva sua aplicação com o <AIProvider> no topo da árvore (ex: em App.tsx).
 * - Use o hook useAIContext() em qualquer componente que precise ler ou alterar
 *   os dados globais da IA.
 * =============================================================================
 */

import React, { createContext, useContext, useState, ReactNode } from "react";

/**
 * Estrutura dos insights de IA a serem compartilhados globalmente.
 * - intent: intenção detectada pelo modelo (ex: "suporte", "cancelamento").
 * - sentiment: sentimento identificado (ex: "positivo", "negativo").
 * - topics: tópicos emergentes relevantes (ex: ["atraso", "pagamento"]).
 */
export interface AIInsights {
  intent?: string;
  sentiment?: string;
  topics?: string[];
}

/**
 * Interface do contexto para tipagem e segurança em TypeScript.
 */
interface AIContextProps {
  insight: AIInsights | null;
  setInsight: (insight: AIInsights) => void;
  clearInsight: () => void;
}

/**
 * Criação do contexto global de IA.
 */
const AIContext = createContext<AIContextProps | undefined>(undefined);

/**
 * Provedor do contexto global.
 * Deve envolver a aplicação para tornar os dados acessíveis globalmente.
 */
export const AIProvider = ({ children }: { children: ReactNode }) => {
  const [insight, setInsightState] = useState<AIInsights | null>(null);

  // Atualiza o insight global
  const setInsight = (newInsight: AIInsights) => setInsightState(newInsight);

  // Limpa o insight global
  const clearInsight = () => setInsightState(null);

  return (
    <AIContext.Provider value={{ insight, setInsight, clearInsight }}>
      {children}
    </AIContext.Provider>
  );
};

/**
 * Hook customizado para consumir o contexto global de IA.
 * Garante uso seguro e padronizado do contexto em qualquer componente.
 */
export function useAIContext() {
  const context = useContext(AIContext);
  if (!context) {
    throw new Error("useAIContext must be used within an AIProvider");
  }
  return context;
}
