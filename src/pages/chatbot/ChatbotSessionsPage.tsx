/**
 * =============================================================================
 * Página de Sessões Ativas - Chatbot
 * -----------------------------------------------------------------------------
 * ITEM 4.1 UI – Lista de Sessões Ativas
 * Exibe sessões em tempo real com:
 *  - Badge de tipo (IA / Humano)
 *  - Badge de intenção
 *  - Emoji de sentimento
 *
 * LOCAL:
 * - frontend/src/pages/chatbot/ChatbotSessionsPage.tsx
 *
 * COMPONENTE PRINCIPAL:
 * - SessionsList (src/components/sessions/SessionsList.tsx)
 * =============================================================================
 */

import React from "react";
// Ajuste: import nomeado, pois SessionsList não é exportação default
import { SessionsList } from "@/components/sessions/SessionsList";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent
} from "@/components/ui/card";

const ChatbotSessionsPage: React.FC = () => {
  return (
    <div className="px-6 py-8">
      <Card className="max-w-5xl mx-auto">
        <CardHeader>
          <CardTitle>Sessões Ativas</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Renderiza a lista de sessões, consumindo o SessionsContext */}
          <SessionsList />
        </CardContent>
      </Card>
    </div>
  );
};

export default ChatbotSessionsPage;
