/**
 * ============================================================================
 * ✅ frontend/src/pages/SettingsPage.tsx
 * ----------------------------------------------------------------------------
 * Página de Configurações do Sistema.
 *
 * Objetivo:
 * - Consumir SettingsContext na aba Sistema para exibir/editar configs reais.
 * - Importar componentes reais das outras abas.
 * - Layout com Tabs responsivas.
 * - [REMOVIDO] Aba "Módulos Ativos" (Feature Flags) — ocultada por solicitação.
 * - [MANTIDO] Aba "Permissões de Módulo por Papel" para papéis customizáveis.
 * ============================================================================
 */

import React, { useState } from "react";
import { useSettings } from "@/contexts/SettingsProvider";

// ✅ Importa as abas reais
import SystemTab from "@/components/Settings/SystemTab";
import NotificationsTab from "@/components/Settings/NotificationsTab";
import SecurityTab from "@/components/Settings/SecurityTab";
import IntegrationsTab from "@/components/Settings/IntegrationsTab";
import MembersTab from "@/components/Settings/MembersTab";

// ❌ REMOVIDO: Aba de Módulos Ativos
// import ModulesTab from "@/components/Settings/ModulesTab";

// ✅ Aba de Permissões de Módulo por Papel
import RoleModulePermissionsTab from "@/components/Settings/RoleModulePermissionsTab";

// ✅ Provider global de permissões por papel
import { RoleModulePermissionProvider } from "@/contexts/RoleModulePermissionProvider";

/**
 * ============================================================================
 * ✅ Configuração das Abas
 * ----------------------------------------------------------------------------
 * - Lista das seções disponíveis na interface.
 * - [REMOVIDO] Aba "Módulos Ativos" (ocultada por decisão de UX).
 * ============================================================================
 */
const TABS = [
  { key: "system", label: "Sistema" },
  // { key: "notifications", label: "Notificações" },
  { key: "security", label: "Segurança" },
  { key: "integrations", label: "Integrações" },
  { key: "roleModules", label: "Permissões por Papel" },
  { key: "members", label: "Membros" }
];

/**
 * ============================================================================
 * ✅ Mapeamento das Abas para Componentes
 * ----------------------------------------------------------------------------
 * - Vincula cada chave à aba correspondente.
 * - [REMOVIDO] Mapeamento da aba "modules".
 * ============================================================================
 */
const TAB_CONTENT: Record<string, React.ReactNode> = {
  system: <SystemTab />,
  notifications: <NotificationsTab />,
  security: <SecurityTab />,
  integrations: <IntegrationsTab />,
  roleModules: <RoleModulePermissionsTab />,
  members: <MembersTab />
};

/**
 * ============================================================================
 * ✅ Página principal de Configurações
 * ----------------------------------------------------------------------------
 * - Layout com tabs navegáveis e conteúdo condicional.
 * - RoleModulePermissionProvider garante contexto necessário.
 * ============================================================================
 */
const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>("system");

  return (
    <div className="w-full h-full px-8 py-8">
      <h1 className="text-2xl font-bold mb-1">Configurações</h1>
      <p className="text-gray-500 mb-4">Configure as preferências do sistema</p>

      {/* Abas */}
      <div className="flex gap-8 border-b mb-2">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`py-2 px-6 -mb-px border-b-2 font-semibold text-sm transition
              ${activeTab === tab.key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-400 hover:text-blue-700"}`}
            style={{ outline: "none" }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Conteúdo */}
      <RoleModulePermissionProvider>
        <div>{TAB_CONTENT[activeTab]}</div>
      </RoleModulePermissionProvider>
    </div>
  );
};

export default SettingsPage;
