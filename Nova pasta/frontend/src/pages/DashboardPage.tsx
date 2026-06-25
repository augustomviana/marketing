/**
 * =============================================================================
 * frontend/src/pages/DashboardPage.tsx
 * -----------------------------------------------------------------------------
 * DashboardPage responsivo e distribuído HORIZONTALMENTE.
 * - Cards e métricas lado a lado.
 * - Bloco WhatsApp espelhando a tela oficial via Provider + Hook + View compartilhada.
 * - Sem duplicação de sockets/fetch: bootstrap força inicialização do hook.
 * =============================================================================
 */

import React, { useEffect, useState } from "react";
import DashboardCards from "@/components/Dashboard/DashboardCards";
import QuickActions from "@/components/Dashboard/QuickActions";
import KanbanSummary from "@/components/Dashboard/KanbanSummary";
import WhatsappBootstrapper from "@/components/Whatsapp/WhatsappBootstrapper";
import WhatsappStatusContainer from "@/pages/Dashboard/WhatsappStatusContainer";
//import WhatsappDebugPanel from "@/components/Whatsapp/WhatsappDebugPanel";

// Interfaces originais mantidas
interface Notification {
  message: string;
  timestamp: string;
}

interface SalesFunnelStats {
  entrada: number;
  reconhecimento: number;
  negociacao: number;
  decisao: number;
  fechamento: number;
}

interface DashboardData {
  contactsCount: number;
  messagesSentCount: number;
  whatsappSessionsCount: number;
  responseRate: number;
  whatsappStatus: string;
  recentNotifications: Notification[];
  salesFunnelStats: SalesFunnelStats;
}

const DashboardPage: React.FC = () => {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const token = localStorage.getItem("jwtToken");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await fetch("/api/dashboard", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error(`Erro HTTP: ${response.status}`);
        const data = await response.json();
        setDashboardData(data);
      } catch (err: any) {
        setError(err.message || "Erro inesperado.");
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [token]);

  // Loader e erros
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="text-gray-400 text-lg">Carregando dashboard...</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="text-red-500 text-lg">Erro ao carregar dashboard: {error}</span>
      </div>
    );
  }
  if (!dashboardData) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="text-gray-400 text-lg">Sem dados disponíveis no momento.</span>
      </div>
    );
  }

  // =================== LAYOUT HORIZONTAL E BEM DISTRIBUÍDO ===================
  return (
    <div className="w-full min-h-screen bg-gray-50 py-8">
      {/* 🔌 Garante que o hook/Provider do WhatsApp inicie também no Dashboard */}
      <WhatsappBootstrapper />
      {/*<WhatsappDebugPanel />*/}

      <div className="px-6 flex flex-col gap-6 w-full">
        {/* Título e subtítulo */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-400 mt-1">
            Bem-vindo(a)! Gerencie suas mensagens e contatos.
          </p>
        </div>

        {/* Ações rápidas */}
        <section className="bg-white border rounded-2xl shadow-sm p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
            <QuickActions />
          </div>
        </section>

        {/* Cards principais */}
        <section className="bg-white border rounded-2xl shadow-sm p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full">
            <DashboardCards
              contacts={dashboardData.contactsCount}
              messagesSent={dashboardData.messagesSentCount}
              sessions={dashboardData.whatsappSessionsCount}
              responseRate={dashboardData.responseRate}
            />
          </div>
        </section>

        {/* Kanban resumo */}
        <section className="bg-white border rounded-2xl shadow-sm p-4">
          <KanbanSummary
            entrada={dashboardData.salesFunnelStats.entrada}
            reconhecimento={dashboardData.salesFunnelStats.reconhecimento}
            negociacao={dashboardData.salesFunnelStats.negociacao}
            decisao={dashboardData.salesFunnelStats.decisao}
            fechamento={dashboardData.salesFunnelStats.fechamento}
          />
        </section>

        {/* WhatsApp (espelha a tela oficial usando a mesma View) */}
        <section className="bg-white border rounded-2xl shadow-sm p-4">
          <h2 className="text-lg font-semibold mb-3">WhatsApp</h2>
          {/* Container mínimo que só renderiza a View compartilhada */}
          <WhatsappStatusContainer />
        </section>
      </div>
    </div>
  );
};

export default DashboardPage;
