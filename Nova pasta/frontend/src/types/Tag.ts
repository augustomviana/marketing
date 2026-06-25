// src/types/Tag.ts

export interface Tag {
  /** ID único UUID */
  id: string;

  /** Nome curto e legível */
  name: string;

  /** Descrição opcional para admins */
  description?: string;

  /** Cor para exibir no frontend (hex ou nome) */
  color?: string;

  /** Escopo ou tipo de tag (para filtros e regras) */
  type?: "manual" | "auto" | "system";

  /** Quantos contatos têm essa tag (opcional para UI) */
  contactsCount?: number;

  /** Datas para rastreio/auditoria */
  createdAt?: string;
  updatedAt?: string;
}
