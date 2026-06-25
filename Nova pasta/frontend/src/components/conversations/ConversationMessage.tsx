/**
 * -------------------------------------------------------------------
 * ConversationMessage.tsx
 * -------------------------------------------------------------------
 * Componente para renderizar uma mensagem individual de conversa.
 * - Exibe autor (IA ou humano)
 * - Intenção (badge com cor)
 * - Sentimento (emoji/cor)
 * - Score/Prioridade
 * - Status (entregue, lido, etc.)
 * - Compatível com dados de IA do backend
 * -------------------------------------------------------------------
 */

import React from 'react';

type Props = {
  message: {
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
};

export const ConversationMessage: React.FC<Props> = ({ message }) => {
  /**
   * Obter Emoji do Sentimento
   * -------------------------------------------------------------
   * Define emoji visual com base no valor IA retornado.
   */
  const sentimentEmoji = (sentiment?: string) => {
    switch (sentiment?.toLowerCase()) {
      case 'positivo':
        return '😊';
      case 'negativo':
        return '😠';
      case 'neutro':
        return '😐';
      default:
        return '❓';
    }
  };

  /**
   * Obter cor para badge de intenção
   * -------------------------------------------------------------
   * Cor contextual para facilitar visualização rápida.
   */
  const intentColor = (intent?: string) => {
    if (!intent) return '#ccc';
    switch (intent.toLowerCase()) {
      case 'suporte':
        return 'blue';
      case 'vendas':
        return 'green';
      case 'cancelamento':
        return 'red';
      default:
        return 'gray';
    }
  };

  return (
    <div
      className={`conversation-message ${
        message.isFromMe ? 'message-outgoing' : 'message-incoming'
      }`}
    >
      <div className="message-header">
        <strong>
          {message.isFromMe ? 'Você' : 'Cliente'}
        </strong>
        <span className={`badge ${message.isFromMe ? 'badge-human' : 'badge-ia'}`}>
          {message.isFromMe ? 'Humano' : 'IA'}
        </span>
      </div>

      <div className="message-body">
        <p>{message.body}</p>
      </div>

      <div className="message-metadata">
        <span
          className="intent-badge"
          style={{ backgroundColor: intentColor(message.intent) }}
        >
          {message.intent || 'Sem intenção'}
        </span>

        <span className="sentiment">
          {sentimentEmoji(message.sentiment)}
        </span>

        {message.score !== undefined && (
          <span className="score">
            Prioridade: {message.score}
          </span>
        )}

        {message.status && (
          <span className="status">
            Status: {message.status}
          </span>
        )}
      </div>

      <div className="message-timestamp">
        {new Date(message.timestamp).toLocaleString()}
      </div>
    </div>
  );
};
