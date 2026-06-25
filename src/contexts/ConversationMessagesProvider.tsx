
/**
 * =============================================================================
 * frontend/src/contextsConversationMessagesProvider.tsx
 * -----------------------------------------------------------------------------
 * Contexto React para gerenciar mensagens das conversas no frontend.
 * 
 * OBJETIVO:
 * - Armazenar mensagens agrupadas por conversa.
 * - Controlar flags de carregamento para cada conversa.
 * - Oferecer funções para solicitar histórico paginado.
 * - Enviar mensagens com envio otimista.
 * - Escutar eventos do socket para atualização em tempo real.
 * - Garantir re-sincronização automática do histórico ao conectar/reconectar o socket
 *   e/ou mudar a conversa ativa, **sem sobrescrever mensagens otimizadas ou novas já recebidas.**
 * 
 * USO:
 * - Envolver a árvore de componentes que consomem mensagens.
 * - Fornecer dados e funções via hook `useConversationMessages`.
 * =============================================================================
 */

/**
 * =============================================================================
 * ConversationMessagesProvider.tsx
 * -----------------------------------------------------------------------------
 * Contexto React para gerenciar mensagens das conversas no frontend.
 * =============================================================================
 */
/**
 * =============================================================================
 * ConversationMessagesProvider.tsx
 * -----------------------------------------------------------------------------
 * Contexto React para gerenciar mensagens das conversas no frontend.
 * =============================================================================
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";
import { useConversations } from "@/contexts/ConversationsProvider";
import type { ConversationMessage } from "@/types/ConversationMessage";

interface ConversationMessagesContextType {
  conversationMessages: Record<string, ConversationMessage[]>;
  loadingMessagesByConversationId: Record<string, boolean>;
  requestHistory: (
    conversationId: string,
    opts?: { cursor?: string; take?: number }
  ) => void;
  sendMessage: (conversationId: string, body: string) => void;
  appendSystemMessage: (
    conversationId: string,
    message: string,
    meta?: string
  ) => void; // ✅ EXPÕE AQUI
}

const ConversationMessagesContext =
  createContext<ConversationMessagesContextType | null>(null);

function ConversationMessagesProvider({ children }: { children: React.ReactNode }) {
  const { socket, user, connection } = useWhatsapp();
  const { sessionId } = connection;
  const { activeConversationId } = useConversations();

  const [conversationMessages, setConversationMessages] = useState<
    Record<string, ConversationMessage[]>
  >({});
  const [loadingMessagesByConversationId, setLoadingMessagesByConversationId] =
    useState<Record<string, boolean>>({});

  useEffect(() => {
    setConversationMessages({});
    setLoadingMessagesByConversationId({});
  }, [user, sessionId]);

  function mergeMessages(
    existing: ConversationMessage[] = [],
    incoming: ConversationMessage[] = []
  ) {
    const thresholdMs = 10 * 1000;
    const all = [...existing, ...incoming];
    const realMsgs = all.filter((msg) => !!msg.wppMessageId);
    const optimisticMsgs = all.filter((msg) => msg.id?.startsWith("optimistic-"));

    const deduped: ConversationMessage[] = [];
    const realByWppId = new Map<string, ConversationMessage>();
    for (const msg of realMsgs) {
      if (msg.wppMessageId) realByWppId.set(msg.wppMessageId, msg);
    }
    deduped.push(...realByWppId.values());

    for (const opt of optimisticMsgs) {
      const hasReal = realMsgs.some(
        (real) =>
          real.body === opt.body &&
          Math.abs(new Date(real.timestamp).getTime() - new Date(opt.timestamp).getTime()) <
            thresholdMs
      );
      if (!hasReal) {
        deduped.push(opt);
      }
    }

    for (const msg of all) {
      if (!msg.wppMessageId && !msg.id?.startsWith("optimistic-")) {
        if (!deduped.some((m2) => m2.id === msg.id)) deduped.push(msg);
      }
    }

    const seen = new Set<string>();
    const result: ConversationMessage[] = [];
    for (const msg of deduped) {
      const key =
        msg.wppMessageId ||
        msg.id ||
        msg.from + "_" + msg.body + "_" + new Date(msg.timestamp).toISOString().slice(0, 19);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(msg);
      }
    }
    return result.sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }

  const requestHistory = useCallback(
    (conversationId: string, opts?: { cursor?: string; take?: number }) => {
      if (!socket || !user || !sessionId) return;
      const payload: any = { conversationId };
      if (opts?.cursor) payload.cursor = opts.cursor;
      if (opts?.take) payload.take = opts.take;
      setLoadingMessagesByConversationId((prev) => ({ ...prev, [conversationId]: true }));
      socket.emit("conversation:history", payload);
    },
    [socket, user, sessionId]
  );

  const sendMessage = useCallback(
    (conversationId: string, body: string) => {
      if (!socket || !user || !sessionId) return;

      const optimisticMsg: ConversationMessage = {
        id: "optimistic-" + Math.random().toString(36).slice(2),
        conversationId,
        from: user.id,
        to: "",
        body,
        isFromMe: true,
        timestamp: new Date().toISOString(),
        read: true,
        delivered: false,
        wppMessageId: undefined,
      };

      setConversationMessages((prev) => ({
        ...prev,
        [conversationId]: mergeMessages(prev[conversationId], [optimisticMsg]),
      }));

      socket.emit("conversation:send-message", {
        conversationId,
        from: user.id,
        body,
        isFromMe: true,
      });
    },
    [socket, user, sessionId]
  );

  // ✅ IMPLEMENTAÇÃO DA FUNÇÃO appendSystemMessage
  const appendSystemMessage = useCallback(
    (conversationId: string, message: string, meta?: string) => {
      const sysMsg: ConversationMessage = {
        id: "system-" + Date.now() + Math.random().toString(36).slice(2),
        conversationId,
        from: "system",
        to: "",
        body: message,
        isFromMe: false,
        timestamp: new Date().toISOString(),
        read: true,
        delivered: true,
        wppMessageId: undefined,
        meta,
      };
      setConversationMessages((prev) => ({
        ...prev,
        [conversationId]: mergeMessages(prev[conversationId], [sysMsg]),
      }));
    },
    []
  );

  useEffect(() => {
    if (!socket || !activeConversationId) return;
    if (!socket.connected) return;
    requestHistory(activeConversationId, { take: 20 });
  }, [socket, activeConversationId, requestHistory]);

  useEffect(() => {
    if (!socket) return;

    const onConversationHistory = (data: {
      conversationId: string;
      messages: ConversationMessage[];
      error?: string;
    }) => {
      setLoadingMessagesByConversationId((prev) => ({
        ...prev,
        [data.conversationId]: false,
      }));

      if (data.error || !data.messages) {
        setConversationMessages((prev) => ({ ...prev, [data.conversationId]: [] }));
        return;
      }
      setConversationMessages((prev) => ({
        ...prev,
        [data.conversationId]: mergeMessages(prev[data.conversationId] || [], data.messages || []),
      }));
    };

    const onNewMessage = (payload: any) => {
      const message: ConversationMessage | undefined =
        payload?.message?.conversationId
          ? payload.message
          : payload?.conversationId
          ? payload
          : undefined;
      if (!message) return;
      setConversationMessages((prev) => {
        const updatedMessages = mergeMessages(prev[message.conversationId] || [], [message]);
        return {
          ...prev,
          [message.conversationId]: updatedMessages,
        };
      });
    };

    socket.on("conversation:history-result", onConversationHistory);
    socket.on("new-message", onNewMessage);

    return () => {
      socket.off("conversation:history-result", onConversationHistory);
      socket.off("new-message", onNewMessage);
    };
  }, [socket]);

  const value = useMemo(
    () => ({
      conversationMessages,
      loadingMessagesByConversationId,
      requestHistory,
      sendMessage,
      appendSystemMessage, // ✅ EXPOSTO PARA O CONTEXTO
    }),
    [
      conversationMessages,
      loadingMessagesByConversationId,
      requestHistory,
      sendMessage,
      appendSystemMessage,
    ]
  );

  return (
    <ConversationMessagesContext.Provider value={value}>
      {children}
    </ConversationMessagesContext.Provider>
  );
}

function useConversationMessages() {
  const context = useContext(ConversationMessagesContext);
  if (!context)
    throw new Error(
      "useConversationMessages must be used within a ConversationMessagesProvider"
    );
  return context;
}

export { ConversationMessagesProvider, useConversationMessages };
