// -------------------------
// Conversation //frontend/src/types/Conversation.ts
// -------------------------

export interface Conversation {
  id: string;
  userId: string;
  contactNumber: string;
  contactName?: string;
  lastMessage?: string;
  lastTimestamp?: string;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}
