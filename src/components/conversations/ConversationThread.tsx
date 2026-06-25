/**
 * -------------------------------------------------------------------
 * frontend/src/components/conversations/ConversationThread.tsx
 * -------------------------------------------------------------------
 * Componente para exibir histórico de mensagens de uma conversa.
 * - Carrega histórico via REST (com Auth JWT)
 * - Exibe status do workflow (ex: "Escalado para humano")
 * - Escuta novas mensagens via Socket.IO
 * - Renderiza lista de ConversationMessage.tsx
 * - Totalmente integrado com IA (intenção, sentimento, score)
 * -------------------------------------------------------------------
 */

import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { getToken } from '@/services/authFrontendService';
import { useSocket } from '@/contexts/WhatsappProvider';
import { ConversationMessage } from './ConversationMessage';

type Message = {
  id: string;
  from: string;
  to: string;
  body: string;
  isFromMe: boolean;
  timestamp: string;
  intent?: string;
  sentiment?: string;
  score?: number;
  status?: string;
};

type Props = {
  chatId: string;
};

const BASE_API = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3333';

export const ConversationThread: React.FC<Props> = ({ chatId }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationStatus, setConversationStatus] = useState<string>('Carregando...');
  const [loading, setLoading] = useState(false);
  const socket = useSocket();

  /**
   * Função para carregar histórico via REST
   * -------------------------------------------------------------------
   * GET /api/conversations/:chatId/messages
   * Esperado retorno do backend:
   * {
   *   status: "Escalado para humano",
   *   messages: [ ... ]
   * }
   */
  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const token = getToken();

      const res = await axios.get(`${BASE_API}/conversations/${chatId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data) {
        setConversationStatus(res.data.status ?? 'Desconhecido');
        setMessages(res.data.messages ?? []);
      } else {
        setConversationStatus('Desconhecido');
        setMessages([]);
      }
    } catch (err) {
      console.error('❌ Erro ao carregar histórico:', err);
      setConversationStatus('Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }, [chatId]);

  /**
   * useEffect - Carregar histórico no mount ou quando chatId muda
   */
  useEffect(() => {
    if (chatId) fetchHistory();
  }, [chatId, fetchHistory]);

  /**
   * useEffect - Escutar novas mensagens via Socket.IO
   * -------------------------------------------------------------------
   * Evento esperado: conversation:message
   * Atualiza estado em tempo real.
   */
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (data: Message) => {
      if (data && data.to === chatId) {
        setMessages((prev) => [...prev, data]);
      }
    };

    socket.on('conversation:message', handleNewMessage);

    return () => {
      socket.off('conversation:message', handleNewMessage);
    };
  }, [socket, chatId]);

  return (
    <div className="conversation-thread-container">
      <div className="conversation-header">
        <h3>Status do Workflow: {conversationStatus}</h3>
      </div>

      {loading && <p>Carregando mensagens...</p>}

      <div className="messages-list">
        {messages.length === 0 && !loading && (
          <p>Nenhuma mensagem nesta conversa.</p>
        )}

        {messages.map((msg) => (
          <ConversationMessage
            key={msg.id}
            message={msg}
          />
        ))}
      </div>
    </div>
  );
};
