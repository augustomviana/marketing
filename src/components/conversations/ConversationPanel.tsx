/**
 * =============================================================================
 * frontend/src/components/conversations/ConversationPanel.tsx
 * -----------------------------------------------------------------------------
 * Renderiza o painel de conversa ativa, incluindo:
 * - Header da conversa com avatar e nome
 * - Histórico de mensagens
 * - Campo de envio manual
 * - Lógica de mensagem inicial automática via LLM quando vindo do Kanban
 * - NOVO: Destaque visual para mensagens automáticas (is_automatic)
 * =============================================================================
 */
import ConversationHeader from "@/components/ConversationHeader";
import { useConversationMessages } from "@/contexts/ConversationMessagesProvider";
import { useConversations } from "@/contexts/ConversationsProvider";
import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { sendInitialMessageLLM } from "@/services/llmService"; // ✅ nome correto do service usado

export default function ConversationPanel() {
  const { conversations, activeConversationId } = useConversations();
  const { conversationMessages, sendMessage, appendSystemMessage } = useConversationMessages();
  const [input, setInput] = useState("");
  const [sendingInitial, setSendingInitial] = useState(false);
  const [initialSent, setInitialSent] = useState(false);
  const [initialError, setInitialError] = useState<string | null>(null);

  // Memoriza os últimos leadId/campaignId processados para evitar retriggers
  const lastTriggerRef = useRef<{ leadId?: number; campaignId?: number } | null>(null);

  // Flag de debounce temporário para travar múltiplos envios rápidos
  const debounceRef = useRef<boolean>(false);

  const location = useLocation();
  const state = location.state as any || {};
  const fromKanban = !!state.fromKanban;
  const lead = state.lead;
  const campaignId = state.campaignId;

  const conversation = conversations.find((c) => c.id === activeConversationId);
  const messages = conversationMessages[activeConversationId] || [];

  /**
   * ------------------------------------------------------------------------
   * Dispara mensagem inicial automatizada (via LLM)
   * Somente se:
   * - Veio do Kanban
   * - Há lead/campanha válidos
   * - Não está enviando ou já enviou
   * - Ainda não foi disparado para este lead/campanha
   * - Não está em debounce (para prevenir flooding)
   * ------------------------------------------------------------------------
   */
  useEffect(() => {
    console.log("[LLM Trigger] Params:", {
      conversation,
      fromKanban,
      lead,
      campaignId,
      sendingInitial,
      initialSent,
    });

    if (
      conversation &&
      fromKanban &&
      lead?.id &&
      campaignId &&
      !sendingInitial &&
      !initialSent &&
      !debounceRef.current &&
      (lastTriggerRef.current?.leadId !== lead.id || lastTriggerRef.current?.campaignId !== campaignId)
    ) {
      setSendingInitial(true);
      setInitialError(null);
      debounceRef.current = true; // ativa debounce

      // Timeout para liberar novo trigger depois de X segundos
      setTimeout(() => {
        debounceRef.current = false;
      }, 5000); // 5 segundos de trava contra flood

      sendInitialMessageLLM({
        leadId: lead.id,
        campaignId,
        context: { lead, campaignId },
      })
        .then((resp) => {
          appendSystemMessage(
            activeConversationId,
            resp?.mensagem || resp?.message || "Mensagem inicial enviada.",
            "Mensagem inicial automática"
          );
          setInitialSent(true);
          lastTriggerRef.current = { leadId: lead.id, campaignId };
        })
        .catch((err) => {
          setInitialError(err?.message || "Erro ao enviar mensagem inicial");
        })
        .finally(() => {
          setSendingInitial(false);
        });
    }
    // eslint-disable-next-line
  }, [conversation, fromKanban, lead?.id, campaignId, sendingInitial, initialSent]);

  if (!conversation) {
    return <div className="p-4 text-muted-foreground">Nenhuma conversa selecionada.</div>;
  }

  return (
    <div className="flex flex-col h-full border-l">
      {/* Header com avatar e nome */}
      <ConversationHeader
        contactName={conversation.contactName}
        contactNumber={conversation.contactNumber}
        photoUrl={conversation.photoUrl}
      />

      {/* Mensagem de status (envio inicial ou erro) */}
      {sendingInitial && (
        <div className="bg-blue-50 text-blue-900 px-3 py-2 text-xs font-semibold rounded mb-2 mx-4 flex items-center gap-2">
          <span className="animate-spin">⏳</span>
          Enviando mensagem inicial automática via IA...
        </div>
      )}
      {initialError && (
        <div className="bg-red-50 text-red-600 px-3 py-2 text-xs font-semibold rounded mb-2 mx-4">
          Erro ao enviar mensagem inicial: {initialError}
        </div>
      )}

      {/* Histórico de mensagens */}
      <div className="flex-1 overflow-y-auto p-4 bg-gray-50 flex flex-col space-y-2">
        {messages.length === 0 ? (
          <p className="text-center text-gray-400 mt-8">Nenhuma mensagem ainda.</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-[60%] px-4 py-2 rounded-2xl shadow text-sm whitespace-pre-line break-words ${
                msg.isFromMe
                  ? "self-end bg-blue-600 text-white rounded-br-none"
                  : "self-start bg-white text-gray-900 rounded-bl-none"
              }`}
            >
              <div className="flex items-center">
                {msg.body}
                {/* =================================================================== */}
                {/* NOVO: Badge para mensagens automáticas (is_automatic do backend)   */}
                {/* =================================================================== */}
                {msg.is_automatic && (
                  <span className="ml-2 px-2 py-0.5 bg-green-500 text-white text-[10px] font-bold rounded-full">
                    Automática
                  </span>
                )}
                {/* OU (compatível com mensagens de sistema inseridas localmente) */}
                {msg.meta === "Mensagem inicial automática" && !msg.is_automatic && (
                  <span className="ml-2 text-blue-400 font-semibold text-[10px]">[Mensagem inicial]</span>
                )}
                {/* =================================================================== */}
              </div>
              <div className="text-[10px] text-gray-300 text-right mt-1 select-none">
                {new Date(msg.timestamp).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Campo de envio manual */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) {
            sendMessage(activeConversationId, input.trim());
            setInput("");
          }
        }}
        className="flex border-t p-3 bg-white sticky bottom-0 left-0 right-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Digite sua mensagem..."
          className="flex-1 border rounded-full px-4 py-2 text-sm focus:outline-none focus:ring focus:ring-blue-300"
          autoComplete="off"
          disabled={sendingInitial}
        />
        <button
          type="submit"
          disabled={!input.trim() || sendingInitial}
          className={`ml-2 px-4 py-2 rounded-full text-white font-semibold ${
            input.trim() && !sendingInitial
              ? "bg-blue-600 hover:bg-blue-700"
              : "bg-gray-300 cursor-not-allowed"
          }`}
        >
          Enviar
        </button>
      </form>
    </div>
  );
}

/**
 * ✅ Previne flooding (usando debounce + lastTrigger)
 * ✅ Preserva lógica e estado global
 * ✅ Pronto para produção e compatível com módulos legados
 * ✅ Exibe feedback ao usuário
 * ✅ NOVO: Destaque visual para mensagens automáticas do backend (is_automatic)
 */
