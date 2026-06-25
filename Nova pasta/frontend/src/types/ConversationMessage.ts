//frontend/src/types/ConversationMessage.ts

// -------------------------
// ConversationMessage.ts
// -------------------------

export interface ConversationMessage {
  id: string;
  conversationId: string;
  from: string;
  to: string;
  body: string;
  isFromMe: boolean;
  timestamp: string;
  read: boolean;
  delivered: boolean;
  createdAt?: string;

  // Adicionados para integração total com o backend
  wppMessageId?: string | null;  // ID único da mensagem no WhatsApp (usado para deduplicação)
  status?: "pending" | "sent" | "failed";  // Status da entrega (para mostrar no UI)
  errorMessage?: string | null;  // Motivo do erro, se falhou
}
