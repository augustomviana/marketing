// src/types/Campaign.ts

import type { Contact } from "./Contact";

export interface Campaign {
  /** UUID interno */
  id: string;

  /** Nome legível da campanha */
  name: string;

  /** Status de execução */
  status: "draft" | "scheduled" | "active" | "paused" | "completed" | "cancelled";

  /** Texto ou template da mensagem */
  messageBody: string;

  /** Lista de contatos-alvo (opcional para drafts) */
  targets?: Contact[];

  /** Data/hora de criação (ISO) */
  createdAt: string;

  /** Data/hora de última atualização (ISO) */
  updatedAt: string;

  /** Data/hora de agendamento (opcional) */
  scheduledAt?: string;

  /** Data/hora de início real (opcional) */
  startedAt?: string;

  /** Data/hora de término real (opcional) */
  completedAt?: string;

  /** Total de mensagens enviadas (analytics básico) */
  sentCount?: number;

  /** Erros ou falhas de envio */
  errorCount?: number;

  /** Notas administrativas ou operacionais */
  notes?: string;
}
