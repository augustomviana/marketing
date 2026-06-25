/**
 * =============================================================================
 * frontend/src/App.tsx
 * -----------------------------------------------------------------------------
 * Arquivo principal de rotas da aplicação.
 * - [ALINHADO] Todas as rotas privadas estão liberadas para qualquer usuário autenticado.
 * - O controle granular de permissões será feito dentro dos módulos/features.
 * - [NOVO] Inclusão do ClientModuleProvider para controle global de módulos ativos.
 * - [ATUALIZADO] Rota /alterar-senha agora é pública para reset de senha.
 * =============================================================================
 */

import { Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "@/contexts/AuthContext";
import CampaignKanbanWithCalendar from "@/pages/CampaignKanbanWithCalendar";
import GoogleCalendarSettings from "@/pages/settings/GoogleCalendarSettings";
import CalendarPage from "@/pages/calendar/CalendarPage";

// Layout principal do dashboard (sidebar e header fixos)
import DashboardLayout from "@/components/DashboardLayout";

// Contexto para configurações globais
import { SettingsProvider } from "@/contexts/SettingsProvider";

// ✅ NOVO: Contexto global para IA
import { AIProvider } from "@/contexts/AIContext";

// ✅ NOVO: Contexto global de módulos por cliente (feature flags)
import { ClientModuleProvider } from "@/contexts/ClientModuleProvider";

// Import dos providers de conversa (hierarquia ajustada)
import { ConversationsProvider } from "@/contexts/ConversationsProvider";
import { ConversationMessagesProvider } from "@/contexts/ConversationMessagesProvider";

// ✅ Import do SessionsProvider para rotas de sessões
import { SessionsProvider } from "@/contexts/SessionsProvider";

// Páginas gerais (autenticação, dashboard, 404)
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import NotFoundPage from "@/pages/NotFoundPage";
import SignupPage from "@/pages/SignupPage";
import AlterarSenhaPage from "@/pages/AlterarSenha";

// Módulos principais
import ConversationsPage from "@/pages/conversations/ConversationsPage";
import ContactsPage from "@/pages/ContactsPage";
import GroupsPage from "@/pages/GroupsPage";
import KanbanPage from "@/pages/KanbanPage";
import IntegrationsPage from "@/pages/IntegrationsPage";
import WhatsappSettingsPage from "@/pages/WhatsappSettingsPage";
import GoogleMapsExtractorPage from "@/pages/GoogleMapsExtractorPage";
import AiConfigPage from "@/pages/AiConfigPage";
import MembersPage from "@/pages/MembersPage";
import { MemberProvider } from "@/contexts/MemberContext";

// ✅ Nova página de Configurações do Sistema
import SettingsPage from "@/pages/SettingsPage";

// Submódulos de Chatbot
import AutoRepliesPage from "@/pages/chatbot/AutoRepliesPage";
import ConversationFlowsPage from "@/pages/chatbot/ConversationFlowsPage";
import ChatbotSettingsPage from "@/pages/chatbot/ChatbotSettingsPage";
import ChatbotSessionsPage from "@/pages/chatbot/ChatbotSessionsPage";
import IaReportsPage from "@/pages/chatbot/IaReportsPage";

// Página de teste para Sidebar responsivo
import TestSidebar from "@/pages/TestSidebar";

// Painel de Logs/Auditoria de Campanhas
import CampaignLogsPage from "@/pages/admin/CampaignLogsPage";

// ✅ Páginas do Módulo Campanhas
import CampaignsPage from "@/pages/campaigns/CampaignsPage";
import CampaignKanbanPage from "@/pages/campaigns/CampaignKanbanPage";

// ✅ Kanban Geral Global (NOVA ROTA!)
import GlobalKanbanPage from "@/pages/campaigns/GlobalKanbanPage";

// Componente de proteção de rota
import PrivateRoute from "@/components/PrivateRoute";
import KnowledgeBase from "@/pages/KnowledgeBase";
import InsightsDashboard from "@/pages/InsightsDashboard";
import IaAuditLogPage from "@/pages/chatbot/IaAuditLogPage";

// ✅✅ NOVO: Página de Busca Semântica (RAG) -------------------------------
import SemanticSearchPage from "@/pages/chatbot/SemanticSearchPage"; // ✅ NOVO (inclusão)

import CampaignKnowledgePage from "@/pages/campaigns/CampaignKnowledgePage";
import CampaignLeadsPage from "@/pages/campaigns/CampaignLeadsPage";

export default function App() {
  return (
    <>
      <Toaster position="top-right" />

      {/* =========================================================================
        O provider de IA e o provider de módulos devem envolver TODO o roteamento.
        Isso garante estado global, leitura dos módulos ativos e integridade de autenticação.
        ========================================================================= */}
      <AuthProvider>
        <MemberProvider>
          <AIProvider>
            {/* 🔥 [NOVO] Provider global de feature flags por cliente */}
            <ClientModuleProvider>
              <Routes>
                {/* ============================ ROTAS PÚBLICAS ============================ */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/alterar-senha" element={<AlterarSenhaPage />} />
                <Route path="/test-sidebar" element={<TestSidebar />} />

                {/* ========================= ROTAS PROTEGIDAS (PRIVATE) =================== */}
                <Route
                  path="/"
                  element={
                    // 🔔 allowedRoles REMOVIDO: qualquer usuário autenticado acessa
                    <PrivateRoute>
                      <SettingsProvider>
                        <DashboardLayout />
                      </SettingsProvider>
                    </PrivateRoute>
                  }
                >
                  {/* Dashboard inicial */}
                  <Route
                    index
                    element={
                      <PrivateRoute>
                        <DashboardPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Admin Logs */}
                  <Route
                    path="admin/logs"
                    element={
                      <PrivateRoute>
                        <CampaignLogsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Nova rota /settings para Configurações do Sistema */}
                  <Route
                    path="settings"
                    element={
                      <PrivateRoute>
                        <SettingsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* Conversas WhatsApp com providers corretamente aninhados */}
                  <Route
                    path="conversations"
                    element={
                      <PrivateRoute>
                        <ConversationsProvider>
                          <ConversationMessagesProvider>
                            <ConversationsPage />
                          </ConversationMessagesProvider>
                        </ConversationsProvider>
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ NOVA ROTA dinâmica para abrir conversa específica por leadId */}
                  <Route
                    path="conversas/:leadId"
                    element={
                      <PrivateRoute>
                        <ConversationsProvider>
                          <ConversationMessagesProvider>
                            <ConversationsPage />
                          </ConversationMessagesProvider>
                        </ConversationsProvider>
                      </PrivateRoute>
                    }
                  />

                  {/* Contatos */}
                  <Route
                    path="contacts"
                    element={
                      <PrivateRoute>
                        <ContactsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* Grupos */}
                  <Route
                    path="groups"
                    element={
                      <PrivateRoute>
                        <GroupsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Kanban Geral */}
                  <Route
                    path="kanban"
                    element={
                      <PrivateRoute>
                        <KanbanPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Gestão de Campanhas */}
                  <Route
                    path="campaigns"
                    element={
                      <PrivateRoute>
                        <CampaignsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Knowledge de Campanha */}
                  <Route
                    path="campaigns/:id/knowledge"
                    element={
                      <PrivateRoute>
                        <CampaignKnowledgePage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Leads da Campanha (dentro do bloco protegido e com layout) */}
                  <Route
                    path="campaigns/:id/leads"
                    element={
                      <PrivateRoute>
                        <CampaignLeadsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Rotas de Kanban de Campanha (planas, sem aninhamento incorreto) */}
                  <Route
                    path="campaigns/kanban"
                    element={
                      <PrivateRoute>
                        <CampaignKanbanWithCalendar />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="campaigns/:id/kanban"
                    element={
                      <PrivateRoute>
                        <CampaignKanbanWithCalendar />
                      </PrivateRoute>
                    }
                  />

                  <Route
                    path="campaigns/global-kanban"
                    element={
                      <PrivateRoute>
                        <GlobalKanbanPage />
                      </PrivateRoute>
                    }
                  />

                  {/* Extração Google Maps */}
                  <Route
                    path="extractor"
                    element={
                      <PrivateRoute>
                        <GoogleMapsExtractorPage />
                      </PrivateRoute>
                    }
                  />

                  {/* Configurações WhatsApp */}
                  <Route
                    path="whatsapp"
                    element={
                      <PrivateRoute>
                        <WhatsappSettingsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* Integrações */}
                  <Route
                    path="integrations"
                    element={
                      <PrivateRoute>
                        <IntegrationsPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Calendário (visão mês) — fica DENTRO do layout protegido */}
                  <Route
                    path="calendar"
                    element={
                      <PrivateRoute>
                        <CalendarPage />
                      </PrivateRoute>
                    }
                  />

                  {/* Submódulos do Chatbot */}
                  <Route
                    path="chatbot/auto-replies"
                    element={
                      <PrivateRoute>
                        <AutoRepliesPage />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="chatbot/flows"
                    element={
                      <PrivateRoute>
                        <ConversationFlowsPage />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="chatbot/settings"
                    element={
                      <PrivateRoute>
                        <AiConfigPage />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="chatbot/reports"
                    element={
                      <PrivateRoute>
                        <IaReportsPage />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="chatbot/sessions"
                    element={
                      <PrivateRoute>
                        <SessionsProvider>
                          <ChatbotSessionsPage />
                        </SessionsProvider>
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ Módulo de Membros via Sidebar externo (autônomo) */}
                  <Route
                    path="members"
                    element={
                      <PrivateRoute>
                        <MembersPage />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅ NOVAS ROTAS - FASE 4 (IA) */}
                  <Route
                    path="chatbot/knowledge"
                    element={
                      <PrivateRoute>
                        <KnowledgeBase />
                      </PrivateRoute>
                    }
                  />

                  {/* Alias para mesma página de upload da base RAG */}
                  <Route
                    path="chatbot/knowledge-base"
                    element={
                      <PrivateRoute>
                        <KnowledgeBase />
                      </PrivateRoute>
                    }
                  />

                  <Route
                    path="chatbot/audit-log"
                    element={
                      <PrivateRoute>
                        <IaAuditLogPage />
                      </PrivateRoute>
                    }
                  />

                  <Route
                    path="chatbot/insights"
                    element={
                      <PrivateRoute>
                        <InsightsDashboard />
                      </PrivateRoute>
                    }
                  />

                  {/* ✅✅ NOVO: Rota para Busca Semântica (RAG v2) */}
                  <Route
                    path="chatbot/semantic-search"
                    element={
                      <PrivateRoute>
                        <SemanticSearchPage />
                      </PrivateRoute>
                    }
                  />

                  {/* Mantida como absoluta; pode ser alterada para relativa se preferir */}
                  <Route
                    path="/settings/google-calendar"
                    element={<GoogleCalendarSettings />}
                  />
                </Route>

                {/* Rota coringa para 404 */}
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </ClientModuleProvider>
          </AIProvider>
        </MemberProvider>
      </AuthProvider>
    </>
  );
}
