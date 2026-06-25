import React, { useContext, useState } from "react";
import { WhatsappContext } from "../../contexts/WhatsappContext";

const MessageInput = () => {
  const { socket, sessionId } = useContext(WhatsappContext);
  const [message, setMessage] = useState("");

  const contactPhone = "5511999999999"; // fixo para MVP

  const handleSend = () => {
    if (!message.trim() || !socket || !sessionId) return;

    socket.emit("send-message", {
      sessionId,
      recipientPhoneNumber: contactPhone,
      messageBody: message.trim()
    });

    setMessage("");
  };

  return (
    <div className="message-input">
      <input
        type="text"
        placeholder="Digite sua mensagem..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <button onClick={handleSend}>Enviar</button>
    </div>
  );
};

export default MessageInput;