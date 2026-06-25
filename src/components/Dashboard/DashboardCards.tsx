/**
 * =============================================================================
 * frontend/src/components/Dashboard/DashboardCards.tsx
 * -----------------------------------------------------------------------------
 * Componente de apresentação para os cards principais do dashboard.
 *
 * Objetivo:
 * - Exibir métricas principais do sistema em cards lado a lado
 * - Totalmente controlado por props (sem mocks internos)
 * - Cada card ocupa 1/4 do grid pai, nunca empilha
 * - Pronto para layout Enterprise (profissional e limpo)
 *
 * Observação:
 * - O pai (DashboardPage) deve sempre renderizar este componente
 *   dentro de <div className="grid grid-cols-4 gap-4 w-full">
 * =============================================================================
 */

import React from "react";

interface DashboardCardsProps {
  contacts: number;
  messagesSent: number;
  sessions: number;
  responseRate: number;
}

const DashboardCards: React.FC<DashboardCardsProps> = ({
  contacts,
  messagesSent,
  sessions,
  responseRate
}) => {
  // Lista de cards a serem exibidos
  const cards = [
    { label: "Total de Contatos", value: contacts },
    { label: "Mensagens Enviadas", value: messagesSent },
    { label: "Sessões WhatsApp", value: sessions },
    { label: "Taxa de Resposta", value: `${responseRate}%` },
  ];

  return (
    // Não use flex nem flex-wrap! Cada filho já ocupa 1/4 do grid pai.
    // Não defina min-width/min-w nos filhos, para não forçar quebra.
    <>
      {cards.map((card) => (
        <div
          key={card.label}
          // w-full/h-full → ocupa toda a célula do grid
          // flex-col items-center justify-center → centraliza conteúdo vertical e horizontal
          // rounded-xl shadow p-6 → visual Enterprise
          className="w-full h-full flex flex-col items-center justify-center bg-white rounded-xl shadow p-6"
        >
          <div className="text-2xl font-bold">{card.value}</div>
          <div className="text-sm text-gray-500">{card.label}</div>
        </div>
      ))}
    </>
  );
};

export default DashboardCards;
