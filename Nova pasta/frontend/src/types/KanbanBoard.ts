/** Modelo de card em um board Kanban */
export interface KanbanCard {
  id: string;
  title: string;
  description: string;
  contactId?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Modelo de coluna no board Kanban */
export interface KanbanColumn {
  id: string;
  title: string;
  cardIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

/** Representa o estado completo do board Kanban */
export interface KanbanBoard {
  columns: KanbanColumn[];
  cards: Record<string, KanbanCard>;
}
