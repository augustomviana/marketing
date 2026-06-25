/**
 * =============================================================================
 * frontend/src/components/Dashboard/KanbanSummary.tsx
 * -----------------------------------------------------------------------------
 * Componente de exibição do resumo do funil de vendas no Dashboard.
 *
 * Objetivo:
 * - Mostrar a contagem de leads por etapa do funil (Kanban de Vendas)
 * - Sempre exibir 5 colunas, distribuídas horizontalmente (nada empilhado)
 * - Ocupa 100% da largura do container pai, igualmente espaçado
 *
 * Dados esperados (via props):
 * {
 *   entrada: number;
 *   reconhecimento: number;
 *   negociacao: number;
 *   decisao: number;
 *   fechamento: number;
 * }
 *
 * Design:
 * - Sem dados mockados
 * - Totalmente controlado por props (Enterprise Ready)
 * - Visual limpo, cada coluna com valor e label centralizados
 * - NÃO empilha nunca (nem em mobile)
 * =============================================================================
 */

import React from "react";

interface KanbanSummaryProps {
  entrada: number;
  reconhecimento: number;
  negociacao: number;
  decisao: number;
  fechamento: number;
}

const KanbanSummary: React.FC<KanbanSummaryProps> = ({
  entrada,
  reconhecimento,
  negociacao,
  decisao,
  fechamento,
}) => {
  const columns = [
    { title: "Entrada", count: entrada },
    { title: "Reconhecimento", count: reconhecimento },
    { title: "Negociação", count: negociacao },
    { title: "Decisão", count: decisao },
    { title: "Fechamento", count: fechamento },
  ];

  return (
    <div className="w-full">
      {/* Título do bloco */}
      <div className="font-bold text-lg mb-2">Visão Geral de Vendas</div>
      {/* Grid com 5 colunas, nunca empilha (even in mobile) */}
      <div className="grid grid-cols-5 gap-4 w-full">
        {columns.map((col) => (
          <div
            key={col.title}
            className="w-full flex flex-col items-center justify-center bg-white rounded-xl shadow p-4"
          >
            <span className="text-blue-700 font-semibold text-lg">{col.count}</span>
            <span className="text-xs text-gray-500">{col.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default KanbanSummary;
