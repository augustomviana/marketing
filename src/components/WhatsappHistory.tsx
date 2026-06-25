//frontend/src/components/WhatsappHistory.tsx
import React, { useEffect } from 'react';
import ConversationsList from './ConversationsList';
import ChatWindow from './ChatWindow';
import { useWhatsapp } from '@/hooks/useWhatsapp';


const WhatsappHistory: React.FC = () => {
  const {
    conversations: {
      list: messages,
      activeContactId,
      fetchHistory,
      setActiveContactId,
      sendMessage
    }
  } = useWhatsapp();

  useEffect(() => {
    if (!activeContactId && messages.length > 0) {
      const firstContactId =
        messages[0].from === 'me' ? messages[0].to : messages[0].from;
      setActiveContactId(firstContactId);
    }
  }, [messages, activeContactId, setActiveContactId]);

  const conversations = messages.reduce((acc, msg) => {
    const contactId = msg.from === 'me' ? msg.to : msg.from;
    if (!acc[contactId]) acc[contactId] = [];
    acc[contactId].push(msg);
    return acc;
  }, {} as { [contactId: string]: typeof messages });

  const handleSendMessage = (text: string) => {
    if (activeContactId) {
      sendMessage(activeContactId, text);
    }
  };

  return (
    <div style={{ display: 'flex', height: '80vh', border: '1px solid #eee' }}>
      <ConversationsList
        conversations={conversations}
        activeContactId={activeContactId}
        onSelectConversation={(id) => {
          setActiveContactId(id);
          fetchHistory(id);
        }}
      />
      <div style={{ flex: 1 }}>
        {activeContactId && conversations[activeContactId] ? (
          <ChatWindow
            messages={conversations[activeContactId]}
            contactId={activeContactId}
            onSendMessage={handleSendMessage}
          />
        ) : (
          <div style={{ padding: 20 }}>Selecione um contato para ver o histórico.</div>
        )}
      </div>
    </div>
  );
};

export default WhatsappHistory;
