// HomePage.tsx
import React from 'react';
// import { v4 as uuidv4 } from 'uuid'; // uuid não é usado neste ficheiro

// ✅ Importa o componente QRCode da biblioteca react-qr-code
import QRCodeLib from 'react-qr-code'; // Importa com um alias para evitar conflito de nomes

// --- Início dos Componentes de Substituição ---
// Estes componentes são versões simplificadas para que o código seja autónomo e executável.

// Tipo para uma única mensagem (simplificado, já que o original está noutro ficheiro)
type WhatsappMessage = {
  id: string;
  body: string;
  isFromMe: boolean;
};

// Tipo para as conversas (simplificado)
type Conversations = {
  [contactId: string]: WhatsappMessage[];
};

// Componente de substituição para a lista de conversas
const ConversationsList: React.FC<{
  conversations: Conversations;
  activeContactId: string | null;
  onSelectConversation: (contactId: string) => void;
}> = ({ conversations, activeContactId, onSelectConversation }) => {
  return (
    <div style={{ width: '250px', borderRight: '1px solid #ccc', padding: '10px' }}>
      <h2>Conversas</h2>
      {Object.keys(conversations).length === 0 ? (
        <p>Nenhuma conversa ativa.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {Object.keys(conversations).map(contactId => (
            <li key={contactId}>
              <button
                key={contactId} // ✅ Adicione key ao elemento raiz do map
                onClick={() => onSelectConversation(contactId)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px',
                  background: activeContactId === contactId ? '#e0e0e0' : 'transparent',
                  border: 'none',
                  borderBottom: '1px solid #eee',
                  cursor: 'pointer'
                }}
              >
                {contactId}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// Componente de substituição para a janela de chat
const ChatWindow: React.FC<{
  messages: WhatsappMessage[];
  contactId: string;
  onSendMessage: (contactId: string, messageBody: string) => void;
}> = ({ messages, contactId, onSendMessage }) => {
  const [text, setText] = React.useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) {
      onSendMessage(contactId, text.trim());
      setText('');
    }
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ borderBottom: '1px solid #ccc', padding: '10px' }}>
        <h3>Chat com: {contactId}</h3>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
        {messages.map(msg => (
          <div key={msg.id} style={{ textAlign: msg.isFromMe ? 'right' : 'left', margin: '5px 0' }}>
            <span style={{ background: msg.isFromMe ? '#dcf8c6' : '#fff', padding: '8px 12px', borderRadius: '8px', boxShadow: '0 1px 1px #ccc' }}>
              {msg.body}
            </span>
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} style={{ display: 'flex', padding: '10px', borderTop: '1px solid #ccc' }}>
        <input
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          style={{ flex: 1, padding: '10px', borderRadius: '20px', border: '1px solid #ccc' }}
          placeholder="Escreva uma mensagem..."
        />
        <button type="submit" style={{ marginLeft: '10px', padding: '10px 20px', border: 'none', background: '#007bff', color: 'white', borderRadius: '20px', cursor: 'pointer' }}>
          Enviar
        </button>
      </form>
    </div>
  );
};

// ✅ REMOVIDO: Componente de substituição para o QR Code
// Não precisamos mais deste, usaremos o da biblioteca

// --- Fim dos Componentes de Substituição ---


// Interface de props corrigida para HomePage
interface HomePageProps {
  qrCode: string;
  wppStatus: string;
  sessionId: string | null;
  conversations: Conversations;
  activeContactId: string | null;
  startWhatsappSession: () => Promise<void>;
  handleSendMessage: (contactId: string, messageBody: string) => void;
  handleSelectConversation: (contactId: string) => void;
}

const HomePage: React.FC<HomePageProps> = ({
  qrCode,
  wppStatus,
  sessionId,
  conversations,
  activeContactId,
  startWhatsappSession,
  handleSendMessage,
  handleSelectConversation,
}) => {

  const activeConversationMessages = activeContactId ? conversations[activeContactId] || [] : [];

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif' }}>
      {wppStatus === 'CONNECTED' && (
        <ConversationsList
          conversations={conversations}
          activeContactId={activeContactId}
          onSelectConversation={handleSelectConversation}
        />
      )}

      <div style={{ flex: 1, padding: '10px', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <h1>Vite + React + Socket.IO</h1>
        <p>Status do WhatsApp: <strong>{wppStatus}</strong></p>

        {wppStatus !== 'CONNECTED' && wppStatus !== 'INITIALIZING' && (
          <button
            onClick={startWhatsappSession}
            style={{ marginBottom: '10px', padding: '10px', fontSize: '16px', cursor: 'pointer' }}
          >
            Iniciar Nova Sessão WhatsApp
          </button>
        )}

        {qrCode && (
          <div style={{ textAlign: 'center' }}>
            <p>Escaneie este QR Code:</p>
            {/* ✅ Usa o componente QRCode importado da biblioteca (com o alias QRCodeLib) */}
            <div style={{ height: "auto", margin: "0 auto", maxWidth: 256, width: "100%" }}>
                <QRCodeLib // Usa o alias do componente importado
                    size={256} // Tamanho do QR code em pixels
                    style={{ height: "auto", maxWidth: "100%", width: "100%" }} // Estilos para o SVG
                    value={qrCode} // Passa a string do QR code para a prop value
                    viewBox={`0 0 256 256`} // Mantém a proporção
                />
            </div>
            {sessionId && <p style={{ marginTop: '10px' }}>Session ID: {sessionId}</p>}
          </div>
        )}

        {wppStatus === 'CONNECTED' && activeContactId && (
          <ChatWindow
            messages={activeConversationMessages}
            contactId={activeContactId}
            onSendMessage={handleSendMessage}
          />
        )}

        {wppStatus === 'CONNECTED' && !activeContactId && Object.keys(conversations).length > 0 && (
          <p>Selecione uma conversa na lista ao lado.</p>
        )}

        {wppStatus === 'CONNECTED' && Object.keys(conversations).length === 0 && (
          <p>Aguardando novas mensagens para iniciar conversas...</p>
        )}
      </div>
    </div>
  );
};

export default HomePage;
