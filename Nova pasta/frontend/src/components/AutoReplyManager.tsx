//frontend/src/components/AutoReplyManager.tsx

/**
 * =============================================================================
 * AutoReplyManager.tsx
 * -----------------------------------------------------------------------------
 * Componente para gerenciamento de feedback explícito sobre respostas automáticas da IA.
 * Objetivo:
 *   - Permitir ao operador marcar respostas da IA como "Útil" ou "Inútil" (feedback supervisionado).
 *   - Enviar PATCH para /api/audit-log/:id/feedback.
 *   - Atualizar UI imediatamente com confirmação visual.
 *   - Suporta múltiplas integrações: lista de conversas, modal de detalhe, etc.
 * =============================================================================
 */

import React, { useState } from "react";

// Props esperadas
interface AutoReplyManagerProps {
  auditLogId: string;         // ID do registro de auditoria da mensagem IA (vem do backend)
  currentUserId: string;      // ID do usuário logado (usado em feedbackBy)
  initialFeedback?: string;   // Caso já exista feedback salvo (opcional)
  onFeedbackChange?: (fb: string) => void; // Callback para integrar com estado global, se desejar
}

/**
 * Função utilitária para enviar feedback ao backend.
 */
async function sendFeedback(auditLogId: string, feedback: string, feedbackBy: string) {
  const res = await fetch(`/api/audit-log/${auditLogId}/feedback`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ feedback, feedbackBy }),
  });

  if (!res.ok) {
    // Se necessário, extraia erro detalhado do backend
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Falha ao enviar feedback');
  }

  return res.json();
}

/**
 * Componente principal
 */
const AutoReplyManager: React.FC<AutoReplyManagerProps> = ({
  auditLogId,
  currentUserId,
  initialFeedback,
  onFeedbackChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(initialFeedback ?? null);
  const [error, setError] = useState<string | null>(null);

  // Handler para envio de feedback
  const handleFeedback = async (fbValue: string) => {
    setLoading(true);
    setError(null);
    try {
      await sendFeedback(auditLogId, fbValue, currentUserId);
      setFeedback(fbValue);
      if (onFeedbackChange) onFeedbackChange(fbValue);
    } catch (err: any) {
      setError(err.message || "Erro ao enviar feedback.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-row items-center gap-2 mt-2">
      {/* Botão "Útil" */}
      <button
        className={`px-3 py-1 rounded-lg text-sm font-medium border shadow ${
          feedback === "useful"
            ? "bg-green-600 text-white border-green-700"
            : "bg-white text-green-700 border-green-500 hover:bg-green-50"
        }`}
        disabled={loading || feedback === "useful"}
        onClick={() => handleFeedback("useful")}
        title="Marcar resposta como Útil"
      >
        👍 Útil
      </button>

      {/* Botão "Inútil" */}
      <button
        className={`px-3 py-1 rounded-lg text-sm font-medium border shadow ${
          feedback === "useless"
            ? "bg-red-600 text-white border-red-700"
            : "bg-white text-red-700 border-red-500 hover:bg-red-50"
        }`}
        disabled={loading || feedback === "useless"}
        onClick={() => handleFeedback("useless")}
        title="Marcar resposta como Inútil"
      >
        👎 Inútil
      </button>

      {/* Loader visual */}
      {loading && (
        <span className="ml-2 text-gray-500 animate-pulse">Enviando feedback...</span>
      )}

      {/* Mensagem de confirmação */}
      {!loading && feedback && (
        <span
          className={`ml-2 font-semibold ${
            feedback === "useful" ? "te
