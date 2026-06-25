import type { WhatsappMessage } from "./messages/WhatsappMessage";
import type { Contact } from "./Contact";
import type { Tag } from "./Tag";
import type { KanbanBoard } from "./KanbanBoard";
import type { Campaign } from "./Campaign";

/** Payload padrão de erro para todos os eventos. */
export interface ErrorPayload {
  code?: string;
  message: string;
  details?: string;
}

/** Modelo para sucesso ao enviar mensagem */
export interface MessageSentPayload {
  sessionId: string;
  message: WhatsappMessage;
  userId?: string;
}

/** Modelo para erro ao enviar mensagem */
export interface MessageSentFailurePayload {
  sessionId: string;
  recipientPhoneNumber: string;
  messageBody: string;
  error: string;
  userId?: string;
  code?: string;
}

/** Dados para envio em massa */
export interface BulkCampaignData {
  sessionId: string;
  campaignId: string;
  contacts: string[];
  messageBody: string;
}

export interface ServerToClientEvents {
  "whatsapp-qr": (data: { qr: string; sessionId: string }) => void;
  "whatsapp-status": (data: { sessionId: string; status: string; error?: string }) => void;
  "new-message": (data: { sessionId: string; message: WhatsappMessage }) => void;
  "message-ack": (data: { sessionId: string; messageId: string; ack: number }) => void;

  "conversation-history": (data: { contactId: string; messages: WhatsappMessage[]; error?: string }) => void;

  "contacts-data": (data: Contact[]) => void;
  "contacts-error": (error: ErrorPayload) => void;

  "tags-data": (data: Tag[]) => void;
  "tags-error": (error: ErrorPayload) => void;

  "kanban-data": (data: KanbanBoard) => void;
  "kanban-error": (error: ErrorPayload) => void;

  "message-sent": (data: MessageSentPayload) => void;
  "message-sent-failure": (data: MessageSentFailurePayload) => void;

  /** @todo Eventos futuros para bulk-messaging */
  "bulk-progress"?: (data: { campaignId: string; progress: number }) => void;
}

export interface ClientToServerEvents {
  "start-session": (data: { sessionId: string }) => void;
  "end-session": (data: { sessionId: string }) => void;

  "send-message": (payload: {
    sessionId: string;
    recipientPhoneNumber: string;
    messageBody: string;
  }) => void;

  "request-conversation-history": (payload: {
    sessionId: string;
    contactId: string;
  }) => void;

  "get-contacts": (data: { sessionId: string }) => void;
  "assign-tag": (data: { sessionId: string; contactId: string; tagId: string }) => void;
  "get-tags": (data: { sessionId: string }) => void;

  "get-kanban": (data: { sessionId: string }) => void;
  "kanban-move-card": (data: { sessionId: string; cardId: string; from: string; to: string }) => void;

  /** @todo Evento futuro para start-bulk-campaign */
  "start-bulk-campaign"?: (data: BulkCampaignData) => void;
}
