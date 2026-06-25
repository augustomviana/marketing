//frontend/src/components/ChatWindow.tsx

import React, { useState, useRef, useEffect } from "react";

interface Message {
  body: string;
  isFromMe?: boolean;
  timestamp?: number;
}

interface Props {
  messages: Message[];
  contactId: string | null;
  onSendMessage: (message: string) => void;
  loading: boolean;
}

const ChatWindow: React.FC<Props> = ({
  messages,
  contactId,
  onSendMessage,
  loading,
}) => {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  if (!contactId)
    return <div className="flex-1 p-8 text-gray-400">Selecione uma conversa.</div>;

  return (
    <div className="flex-1 flex flex-col bg-white">
      <div className="flex-1 overflow-y-auto p-6 bg-white">
        {messages.length === 0 && (
          <div className="text-gray-400">Nenhuma mensagem ainda.</div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`mb-2 flex ${
              msg.isFromMe ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`inline-block rounded px-3 py-2 ${
                msg.isFromMe ? "bg-blue-100 text-blue-900" : "bg-gray-100"
              }`}
            >
              {msg.body}
              <div className="text-[10px] text-gray-400">
                {msg.timestamp && new Date(msg.timestamp).toLocaleTimeString()}
              </div>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="p-4 bg-gray-50 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          onKeyDown={(e) =>
            e.key === "Enter" && input && onSendMessage(contactId, input) && setInput("")
          }
          className="flex-1 border p-2 rounded"
          placeholder="Digite uma mensagem..."
        />
        <button
          disabled={!input}
          onClick={() => {
            onSendMessage(contactId, input);
            setInput("");
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          Enviar
        </button>
      </div>
    </div>
  );
};

export default ChatWindow;
