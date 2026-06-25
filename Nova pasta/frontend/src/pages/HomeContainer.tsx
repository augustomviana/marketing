//frontend/src/pages/HomeContainer.tsx


import React, { useContext, useCallback } from 'react';
import HomePage from './HomePage';
import Header from '../components/Header';
import { WhatsappContext } from '../contexts/WhatsappContext';

// Tipos
import type { WhatsappMessage } from '../types/messages/WhatsappMessage';
import type { Conversations } from '../types/Conversation';

/**
 * HomeContainer: 100% dependente do Contexto WhatsappProvider
 * Não instancia socket por conta própria!
 * Consome todos os dados e métodos via Context.
 */
const HomeContainer: React.FC = () => {
  // Consome contexto WhatsappProvider
  const whatsapp = useContext(WhatsappContext);

  // Simples proteção: contexto não carregado
  if (!whatsapp) {
    return <div>Carregando contexto WhatsApp...</div>;
  }

  const {
    connection: {
      qrCode,
      status: wppStatus,
      sessionId,
      loading,
      error,
      connect: startWhatsappSession,
    },
    socket,
    setActiveSessionId,
  } = whatsapp;

  // Estado de conversas e seleção pode ficar aqui ou em um contexto de conversas
  // (para exemplo, mantido localmente)
  const [conversations, setConversations] = React.useState<Conversations>({});
  const [activeContactId, setActiveContactId] = React.useState<string | null>(null);

  // Se precisar ouvir mensagens em tempo real:
  React.useEffect(() => {
    if (!socket) return;

    const onNewMessage = (data: any) => {
      const newMessage = data.message as WhatsappMessage;
      const contactId = newMessage.isFromMe ? newMessage.to : newMessage.from;

      setConversations(prev => {
        const updated = { ...prev };
        if (!updated[contactId]) updated[contactId] = [];
        updated[contactId].push(newMessage);
        return updated;
      });
    };

    const onMessageAck = (data: any) => {
      setConversations(prev => {
        const updated = { ...prev };
        for (const contactId in updated) {
          const msgIndex = updated[contactId].findIndex(msg => msg.id === data.messageId);
          if (msgIndex !== -1) {
            updated[contactId][msgIndex].ack = data.ack;
            break;
          }
        }
        return updated;
      });
    };

    const onMessageSent = (data: any) => {
      const sentMessage = data.message as WhatsappMessage;
      const contactId = sentMessage.to;

      setConversations(prev => {
        const updated = { ...prev };
        if (!updated[contactId]) updated[contactId] = [];

        const index = updated[contactId].findIndex(
          msg => msg.id.startsWith('temp-') && msg.body === sentMessage.body
        );

        if (index !== -1) {
          updated[contactId][index] = sentMessage;
        } else {
          updated[contactId].push(sentMessage);
        }

        return updated;
      });
    };

    // Adicione listeners
    socket.on('new-message', onNewMessage);
    socket.on('message-ack', onMessageAck);
    socket.on('message-sent', onMessageSent);

    // Limpa listeners no unmount
    return () => {
      socket.off('new-message', onNewMessage);
      socket.off('message-ack', onMessageAck);
      socket.off('message-sent', onMessageSent);
    };
  }, [socket]);

  // Funções de UI
  const handleSelectConversation = useCallback((contactId: string) => {
    setActiveContactId(contactId);
  }, []);

  const handleSendMessage = useCallback(
    (contactId: string, messageBody: string) => {
      if (!socket || !sessionId) {
        alert('WhatsApp não conectado ou sessão inválida.');
        return;
      }

      // Emite para backend
      socket.emit('send-message', {
        sessionId,
        recipientPhoneNumber: contactId,
        messageBody,
      });

      // Adiciona mensagem temporária
      const tempMessage: WhatsappMessage = {
        id: `temp-${Date.now()}`,
        wppMessageId: '',
        whatsappSessionId: sessionId,
        from: 'You',
        to: contactId,
        body: messageBody,
        type: 'chat',
        timestamp: new Date().toISOString(),
        isFromMe: true,
        read: true,
        ack: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setConversations(prev => {
        const updated = { ...prev };
        if (!updated[contactId]) updated[contactId] = [];
        updated[contactId].push(tempMessage);
        return updated;
      });
    },
    [socket, sessionId]
  );

  return (
    <>
      <Header />
      <HomePage
        qrCode={qrCode}
        wppStatus={wppStatus}
        sessionId={sessionId}
        conversations={conversations}
        activeContactId={activeContactId}
        startWhatsappSession={startWhatsappSession}
        handleSendMessage={handleSendMessage}
        handleSelectConversation={handleSelectConversation}
        loading={loading}
        error={error}
      />
    </>
  );
};

export default HomeContainer;
