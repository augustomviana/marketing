// frontend/src/types/Group.ts

export type Group = {
  id: string;
  name: string;
  sessionId: string;
  origin?: string | null;
  lastSyncedAt?: string | null; // ISO date string
  status?: string | null;
  createdAt: string;
  updatedAt: string;
  tags?: { tag: string }[]; // ajuste conforme sua implementação de tags
  contacts?: any[];         // para associação N:N (opcional, pode detalhar depois)
};
