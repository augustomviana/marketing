//frontend/src/socketHandlers/conversationHandlers.ts

import type { WhatsappMessage } from "../types/messages/WhatsappMessage";
import type { Conversations } from "../types/Conversation";

export const handleNewMessage = (
  data: { sessionId: string; message: WhatsappMessage },
  setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>
) => {
  const { message } = data;
  const contactId = message.isFromMe ? message.to : message.from;

  setConversations(prev => {
    const existingConversation = prev.find(conv => conv.contactId === contactId);

    if (existingConversation) {
      return prev.map(conv =>
        conv.contactId === contactId
          ? { ...conv, messages: [...conv.messages, message] }
          : conv
      );
    } else {
      return [
        ...prev,
        {
          id: `conv-${contactId}`,
          contactId,
          messages: [message],
        },
      ];
    }
  });
};
