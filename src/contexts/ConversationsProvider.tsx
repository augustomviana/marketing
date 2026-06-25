// frontend/src/contexts/ConversationsProvider.tsx

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo
} from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";
import type { Conversation } from "@/types/Conversation";

interface ConversationsContextType {
  conversations: Conversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string) => void;
  loadingConversations: boolean;
  fetchConversations: () => void;
}

const ConversationsContext = createContext<ConversationsContextType | null>(null);

function ConversationsProvider({ children }: { children: React.ReactNode }) {
  const { socket, user, connection } = useWhatsapp();
  const { sessionId, status: connectionStatus } = connection;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(false);

  // Buscar todas as conversas do usuário
  const fetchConversations = useCallback(() => {
    if (!socket || !user || !sessionId || connectionStatus !== "CONNECTED") return;
    setLoadingConversations(true);
    socket.emit("conversation:list", { userId: user.id });
  }, [socket, user, sessionId, connectionStatus]);

  // Socket listener: apenas atualiza lista de conversas
  useEffect(() => {
    if (!socket) return;
    const onConversationsList = (data: { conversations: Conversation[], error?: string }) => {
      setLoadingConversations(false);
      if (data.error) return;
      // >>>>>>>>>> AJUSTE CRÍTICO <<<<<<<<<<
      if (!data.conversations || data.conversations.length === 0) setActiveConversationId(null);
      setConversations(data.conversations || []);
    };
    socket.on("conversation:list-result", onConversationsList);
    return () => {
      socket.off("conversation:list-result", onConversationsList);
    };
  }, [socket]);

  // Buscar conversas quando conexão estiver pronta
  useEffect(() => {
    if (socket && user && sessionId && connectionStatus === "CONNECTED") {
      fetchConversations();
    }
  }, [socket, user, sessionId, connectionStatus, fetchConversations]);

  // Atualiza conversa ativa se ela não existir mais
  useEffect(() => {
    if (activeConversationId && !conversations.find(c => c.id === activeConversationId)) {
      setActiveConversationId(null);
    }
  }, [activeConversationId, conversations]);

  const value = useMemo(() => ({
    conversations,
    activeConversationId,
    setActiveConversationId,
    loadingConversations,
    fetchConversations
  }), [
    conversations,
    activeConversationId,
    loadingConversations,
    fetchConversations
  ]);

  return (
    <ConversationsContext.Provider value={value}>
      {children}
    </ConversationsContext.Provider>
  );
}

function useConversations() {
  const context = useContext(ConversationsContext);
  if (!context) throw new Error("useConversations must be used within a ConversationsProvider");
  return context;
}

export { ConversationsProvider, useConversations };
