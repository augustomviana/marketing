/**
 * =============================================================================
 * ConversationMessagesList.tsx
 * -----------------------------------------------------------------------------
 * Renderiza a lista de mensagens da conversa com:
 *  - Scroll automático até o fim
 *  - Espaçamento agradável
 *  - Alinhamento diferenciado (enviado vs recebido)
 *  - Estilo bolha (mensagem tipo WhatsApp)
 * =============================================================================
 */

import { useConversationMessages } from "@/contexts/ConversationMessagesProvider";
import type { ConversationMessage } from "@/types/ConversationMessage";
import { useEffect, useRef } from "react";

interface Props {
  conversationId: string;
}

export default function ConversationMessagesList({ conversationId }: Props) {
    console.log("🧩 ConversationMessagesList em uso - versão atualizada");
  const { conversationMessages } = useConversationMessages();
  const messages: ConversationMessage[] = conversationMessages[conversationId] || [];

  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Scroll automático para o final da lista
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col gap-2 flex-1 overflow-y-auto px-4 py-2 bg-muted/40">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`max-w-[75%] px-4 py-2 rounded-2xl shadow text-sm whitespace-pre-line ${
            msg.isFromMe
              ? "self-end bg-primary text-primary-foreground"
              : "self-start bg-white text-black border"
          }`}
        >
          {msg.body}
          <div className="text-[10px] text-muted-foreground text-right mt-1">
            {new Date(msg.timestamp).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
