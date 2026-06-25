//frontend/src/pages/conversations/ConversationThread.tsx

/**
 * =============================================================================
 * ConversationThread.tsx
 * -----------------------------------------------------------------------------
 * Exibe o histórico da conversa (thread) com marcações de IA/Humano,
 * badges de intenção e sentimento, ordenado do mais antigo para o mais recente.
 * 
 * Espera receber um array de mensagens, cada uma contendo:
 * - body (texto)
 * - isFromMe (boolean: true = humano/usuário, false = IA/operador)
 * - intent (string, opcional)
 * - sentiment (string, opcional)
 * - processedBy (string: 'ia' | 'human' | null)
 * - timestamp (Date)
 * 
 * NÃO muda o shape dos objetos legados!
 * =============================================================================
 */

import React from "react";
import { Badge } from "@/components/ui/badge";

interface ConversationMessage {
  id: string;
  body: string;
  isFromMe: boolean;
  intent?: string | null;
  sentiment?: string | null;
  processedBy?: "ia" | "human" | null;
  timestamp: string;
}

interface Props {
  messages: ConversationMessage[];
}

export const ConversationThread: React.FC<Props> = ({ messages }) => {
  if (!messages || messages.length === 0)
    return <div className="p-6 text-center text-muted-foreground">Nenhuma mensagem nesta conversa.</div>;

  return (
    <div className="flex flex-col gap-2 p-4">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex flex-col items-${msg.isFromMe ? "end" : "start"} w-full`}
        >
          <div
            className={`max-w-xl rounded-2xl shadow p-3 mb-1 ${
              msg.isFromMe
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-foreground"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <Badge
                variant={msg.processedBy === "ia" ? "default" : "secondary"}
                className="uppercase"
                title={msg.processedBy === "ia" ? "Processado por IA" : "Enviado por Humano"}
              >
                {msg.processedBy === "ia" ? "IA" : "Humano"}
              </Badge>
              {msg.intent && (
                <Badge variant="outline" title="Intenção">{msg.intent}</Badge>
              )}
              {msg.sentiment && (
                <Badge
                  variant={
                    msg.sentiment === "Positivo"
                      ? "default"
                      : msg.sentiment === "Negativo"
                      ? "destructive"
                      : msg.sentiment === "Alerta"
                      ? "secondary"
                      : "outline"
                  }
                  title="Sentimento"
                >
                  {msg.sentiment}
                </Badge>
              )}
            </div>
            <div className="whitespace-pre-line">{msg.body}</div>
            <div className="text-xs text-right text-muted-foreground mt-1">
              {msg.timestamp ? new Date(msg.timestamp).toLocaleString() : ""}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
