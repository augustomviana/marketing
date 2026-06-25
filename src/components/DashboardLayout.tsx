/**
 * ============================================================================
 * ✅ frontend/src/components/DashboardLayout.tsx
 * ----------------------------------------------------------------------------
 * Layout principal pós-login.
 *
 * Objetivo desta revisão:
 * - Remover QUALQUER limitação de largura (nada de max-w/container).
 * - Evitar wrappers com overflow/width que “apertem” o conteúdo.
 * - Garantir que a área de conteúdo tenha w-full, min-w-0 e overflow visível.
 *
 * Efeito prático:
 * - Páginas (como o Kanban) passam a ocupar 100% da faixa útil,
 *   permitindo grid em largura total e sem barras horizontais indesejadas.
 * ============================================================================
 */

import React from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/contexts/AuthContext";

export default function DashboardLayout() {
  const { loading } = useAuth();

  // Evita piscar layout enquanto restaura sessão
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-zinc-500">
        Carregando sessão...
      </div>
    );
  }

  return (
    <div
      className="
        flex min-h-screen w-full
        bg-neutral-100
        overflow-x-visible overflow-y-auto
      "
    >
      {/* Sidebar fixa (desktop) / drawer (mobile) */}
      <Sidebar />

      {/*
        🔧 ÁREA DE CONTEÚDO
        - md:pl-72 reserva o espaço da sidebar fixa no desktop.
        - flex-1 + w-full + min-w-0 garantem que o conteúdo possa se expandir
          sem criar trilhos ou quebras forçadas.
        - overflow-visible evita clipping de componentes que usam popover/portal.
      */}
      <main
        className="
          flex-1 w-full min-w-0
          md:pl-72
          bg-neutral-100
          overflow-y-auto
          overflow-x-hidden          
          flex flex-col
        "
      >
        {/*
          🔧 Wrapper simples, sem max-w/container.
          - Apenas padding horizontal/vertical para respirabilidade.
          - Nada de 'container'/'max-w-*' aqui para não limitar largura das páginas.
        */}
        <div className="w-full min-w-0 px-4 md:px-10 py-6 md:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
