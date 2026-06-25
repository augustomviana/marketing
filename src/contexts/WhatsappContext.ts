// frontend/src/contexts/WhatsappContext.ts

import React from "react";
import type { Conversation } from "@/types/Conversation";
import type { Contact } from "@/types/Contact";
import type { Tag } from "@/types/Tag";
import type { KanbanBoard } from "@/types/KanbanBoard";

interface BulkParams {
  contacts: string[];
  message: string;
}

export interface WhatsappContextType {
  connection: {
    status: string;
    qrCode: string | null;
    sessionId: string | null;
    loading: boolean;
    error: string | null;
    connect: () => void;
    disconnect: () => void;
    reset: () => void;
  };
  conversations: {
    list: Conversation[];
    activeContactId: string | null;
    fetchHistory: (contactId: string) => void;
    sendMessage: (contactId: string, messageBody: string) => void;
    setActiveContactId: (contactId: string | null) => void;
  };
  bulkMessaging: {
    progress: number;
    status: "idle" | "sending" | "completed" | "failed";
    startCampaign: (params: BulkParams) => void;
  };
  groups: {
    list: Contact[];
    fetchGroups: () => void;
    loading: boolean;
    error: string | null;
  };
  contacts: {
    list: Contact[];
    fetchContacts: () => void;
    loading: boolean;
    error: string | null;
  };
  googleExtractor: {
    result: any[] | null;
    startExtraction: (query: string) => void;
    loading: boolean;
    error: string | null;
  };
  tags: {
    list: Tag[];
    fetchTags: () => void;
    assignTag: (contactId: string, tagId: string) => void;
  };
  kanban: {
    board: KanbanBoard | null;
    fetchBoard: () => void;
    moveCard: (
      cardId: string,
      sourceColumnId: string,
      destinationColumnId: string,
      position: number
    ) => void;
  };
}

export const WhatsappContext = React.createContext<WhatsappContextType | undefined>(undefined);

{/* export const useWhatsapp = () => {
  const context = React.useContext(WhatsappContext);
  if (!context) {
    throw new Error("useWhatsapp must be used within a WhatsappProvider");
  }
  return context;
};*/}
