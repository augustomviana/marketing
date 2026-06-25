/**
 * =============================================================================
 * MessageThread.tsx
 * -----------------------------------------------------------------------------
 * Página de exibição do histórico de mensagens de uma conversa (thread).
 *
 * OBJETIVO:
 * - Gerenciar o estado das mensagens de uma conversa específica (fetch/socket).
 * - NÃO cuida da apresentação (badges, layout, marcações IA/Humano) — isso é
 *   responsabilidade do componente de apresentação ConversationThread.
 * - Facilita manutenção, testes e evolução do frontend.
 * - Segue o padrão container/presenter (lógica e UI separadas).
 * - Protege contra dados legados: sempre injeta os campos intent, sentiment,
 *   processedBy, mesmo que venham ausentes do backend.
 * =============================================================================
 */

import React, { useEffect, useState, useContext } from "react";
import { WhatsappContext } from "../../contexts/WhatsappContext";
import type { WhatsappMessage } from "../../types/messages/WhatsappMessage";

// Importa o componente de apresentação da thread (mostra badges e UI rica)
import { ConversationThread } from "@/components/conversations/ConversationThread";

/**
 * MessageThread – Componente container
 * - Gerencia o estado de mensagens para um contato ativo.
 * - Busca histórico via socket.
 * - Renderiza o componente de apresentação ConversationThread.
 */
const MessageThread = () => {
  // Consome contexto global do WhatsApp para obter socket e sessão
  const { socket, sessionId } = useContext(WhatsappContext);

  // Estado local para armazenar mensagens da conversa atual
  const [messages, setMessages] = useState<WhatsappMessage[]>([]);

  // Contato ativo (mockado para demonstração, deve vir da navegação real)
  const activeContact = {
    contactId: "5511999999999", // TODO: Substituir por seleção dinâmica
    name: "João"
  };

  // Efeito para buscar histórico e ouvir novas mensagens em tempo real
  useEffect(() => {
    if (!socket || !sessionId) return;

    // Solicita o histórico de mensagens ao backend via socket
    socket.emit("requestConversationHistory", {
      sessionId,
      contactId: activeContact.contactId
    });

    // Ouve evento de nova mensagem recebida pelo socket
    socket.on("new-message", (data) => {
      if (data.sessionId === sessionId && data.message.from === activeContact.contactId) {
        setMessages((prev) => [...prev, data.message]);
      }
    });

    // Limpa listener ao desmontar/comutar sessão
    return () => {
      socket.off("new-message");
    };
  }, [socket, sessionId]);

  // Sempre injeta intent/sentiment/processedBy para não quebrar UI (mesmo com legado)
  const safeMessages = messages.map(m => ({
    ...m,
    intent: m.intent ?? null,
    sentiment: m.sentiment ?? null,
    processedBy: m.processedBy ?? (m.isFromMe ? "human" : "ia"),
  }));

  // Renderiza o componente de apresentação passando as mensagens carregadas
  return (
    <div className="message-thread">
      <ConversationThread messages={safeMessages} />
    </div>
  );
};

export default MessageThread;
