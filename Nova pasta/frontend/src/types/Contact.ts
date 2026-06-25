//frontend/src/types/Contact.ts

import type { Tag } from "./Tag";

/** Representa um contato associado à sessão WhatsApp. */
export interface Contact {
  id: string;
  name?: string;
  phoneNumber: string;
  tags?: Tag[];
  photoUrl??: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}
