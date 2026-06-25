/**
 * =============================================================================
 * frontend/src/components/conversations/CopilotSuggestions.tsx
 * -----------------------------------------------------------------------------
 * Componente de Sugestões de Resposta IA ("Copilot")
 *
 * OBJETIVO:
 * - Exibir ao operador sugestões de resposta geradas por IA para cada conversa.
 * - Permitir aceitar/recusar sugestões e dar feedback (útil/inútil).
 * - Pronto para multi-tenant, customização por cliente e feedback auditável.
 * - Integração direta com backend/socket para envio de feedback ou uso da sugestão.
 * - Flexível para expansão (loading, edição, white-label, etc).
 * =============================================================================
 *
 * Local: frontend/src/components/conversations/CopilotSuggestions.tsx
 */

import React from "react";

// Tipagem dos props do componente
type Props = {
  suggestions: string[]; // Lista de sugestões IA (texto)
  loading?: boolean;     // Indica se está carregando sugestões
  onAccept: (text: string) => void; // Handler para usar a sugestão como resposta
  onFeedback: (text: string, isUseful: boolean) => void; // Handler para feedback útil/inútil
  editable?: boolean;    // Permite edição da sugestão antes de enviar (opcional, não implementado por padrão)
};

export const CopilotSuggestions: React.FC<Props> = ({
  suggestions,
  loading = false,
  onAccept,
  onFeedback,
  editable = false,
}) => {
  // Renderiza indicador de carregamento, se necessário
  if (loading) {
    return <div className="p-4 text-center">Carregando sugestões da IA...</div>;
  }

  // Fallback se não houver sugestões
  if (!suggestions || suggestions.length === 0) {
    return <div className="p-2 text-gray-400">Nenhuma sugestão da IA disponível.</div>;
  }

  return (
    <div className="copilot-suggestions p-4 bg-white rounded-2xl shadow-xl mb-4">
      <h4 className="text-lg font-bold mb-2">💡 Sugestões da IA</h4>
      <div className="flex flex-col gap-3">
        {suggestions.map((suggestion, idx) => (
          <div
            key={idx}
            className="suggestion-card border p-3 rounded-xl flex flex-col gap-2 bg-gray-50"
          >
            <span className="suggestion-text text-base">{suggestion}</span>
            <div className="flex gap-2 items-center">
              {/* Botão para aceitar/enviar sugestão */}
              <button
                className="px-3 py-1 rounded-lg bg-green-500 text-white font-semibold hover:bg-green-700 transition"
                onClick={() => onAccept(suggestion)}
              >
                Usar esta resposta
              </button>
              {/* Botão de feedback útil */}
              <button
                className="px-2 py-1 rounded-lg bg-blue-100 hover:bg-blue-200"
                title="Marcar como útil"
                onClick={() => onFeedback(suggestion, true)}
              >
                👍
              </button>
              {/* Botão de feedback inútil */}
              <button
                className="px-2 py-1 rounded-lg bg-red-100 hover:bg-red-200"
                title="Marcar como inútil"
                onClick={() => onFeedback(suggestion, false)}
              >
                👎
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
