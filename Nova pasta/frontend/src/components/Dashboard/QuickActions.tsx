/**
 * =============================================================================
 * frontend/src/components/Dashboard/QuickActions.tsx
 * -----------------------------------------------------------------------------
 * Componente de atalhos rápidos no Dashboard (RESPONSIVO E EXPANSIVO).
 *
 * Objetivo:
 * - Exibir ações rápidas acessíveis ao usuário logo na página inicial
 * - Cada ação ocupa 1/3 da largura do container pai (em grid)
 * - Cards ocupam 100% da célula (w-full, h-full), sem largura fixa ou encolhimento
 * - Redirecionar para os módulos mais utilizados:
 *    - Enviar Mensagem (→ Conversas)
 *    - Gerenciar Contatos
 *    - Nova Campanha
 *
 * Observação:
 * - Usa `useNavigate` do react-router-dom para redirecionamento dinâmico
 * - Ícones via lucide-react
 * - Deve ser renderizado dentro de um grid grid-cols-3 w-full no pai
 * =============================================================================
 */

import React from "react";
import { Send, Users, Layers } from "lucide-react";
import { useNavigate } from "react-router-dom";

// Lista de ações com seus ícones e caminhos reais
const actions = [
  { label: "Enviar Mensagem", icon: Send, to: "/conversations" },
  { label: "Gerenciar Contatos", icon: Users, to: "/contacts" },
  { label: "Nova Campanha", icon: Layers, to: "/campaigns" },
];

const QuickActions: React.FC = () => {
  const navigate = useNavigate();

  return (
    <>
      {actions.map((action) => (
        <button
          key={action.label}
          onClick={() => navigate(action.to)}
          // ==============================================================
          // 🔥 Classes que garantem o preenchimento total do grid:
          // - w-full h-full → ocupa toda a célula do grid
          // - flex-1 → permite que o card cresça conforme o grid pai
          // - flex-col items-center justify-center → centraliza o conteúdo
          // - min-h-[110px] → altura mínima visual
          // - min-w-0 → previne overflow em grid/flex (essencial!)
          // ==============================================================
          className="w-full h-full flex-1 min-w-0 min-h-[110px] flex flex-col items-center justify-center bg-white rounded-xl shadow p-4 hover:bg-blue-50 transition"
          type="button"
        >
          <action.icon className="w-7 h-7 text-blue-500 mb-2" />
          <span className="font-semibold">{action.label}</span>
        </button>
      ))}
    </>
  );
};

export default QuickActions;
