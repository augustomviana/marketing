/** Tipos possíveis de mensagem no WhatsApp */
export type WhatsappMessageType =
  | "chat"
  | "image"
  | "video"
  | "audio"
  | "document"
  | "location"
  | "contact"
  | "sticker"
  | "unknown";

/** Status de entrega/leitura (ACK) */
export enum AckStatus {
  Error = 0,
  Pending = 1,
  Sent = 2,
  Delivered = 3,
  Read = 4
}

/** Representa uma mensagem do WhatsApp armazenada no sistema. */
export interface WhatsappMessage {
  /** UUID gerado pelo banco */
  id: string;
  /** ID serializado retornado pelo WhatsApp (garante unicidade global) */
  wppMessageId: string;
  /** Sessão à qual pertence */
  whatsappSessionId: string;
  /** Remetente (número ou ID do contato) */
  from: string;
  /** Destinatário (número ou ID do contato) */
  to: string;
  /** Conteúdo da mensagem de texto */
  body: string;
  /** Tipo de mensagem (ex: 'chat', 'image', 'video', 'document') */
  type?: WhatsappMessageType;
  /** Timestamp ISO da mensagem */
  timestamp: string;
  /** True se foi enviada por esta sessão, false se recebida */
  isFromMe: boolean;
  /** True se foi lida no chat desk */
  read: boolean;
  /** Status de entrega/leitura */
  ack: AckStatus;
  /** Data de criação no sistema (ISO) */
  createdAt: string;
  /** Data de atualização no sistema (ISO) */
  updatedAt: string;
  /** (Opcional) URL para mídia se for imagem/video/documento */
  mediaUrl?: string;
  /** (Opcional) MIME type da mídia */
  mediaMimeType?: string;
}
