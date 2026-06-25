// frontend/src/contexts/RoleModulePermissionProvider.tsx

/**
 * =============================================================================
 * ✅ RoleModulePermissionProvider — Contexto de Permissões de Módulo por Papel
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Fornecer contexto global para editar e consultar quais módulos cada role (ADMIN, EDITOR, VIEWER)
 *   pode acessar neste workspace.
 * - Permite configurar via tela de Settings → Módulos → Por Papel/Função.
 * - Interface pronta para editar dinamicamente (toggles, batch update, etc).
 * =============================================================================
 */

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { getPermissionsByRole, setPermission } from "@/services/roleModulePermissionApiService";

// Tipos
export type MemberRole = "ADMIN" | "EDITOR" | "VIEWER";

// Estrutura das permissões carregadas do backend, ex: { EDITOR: { kanban: true, campaigns: false }, ... }
type RoleModulesMap = Record<MemberRole, Record<string, boolean>>;

// Interface exposta pelo contexto
interface RoleModulePermissionContextValue {
  permissions: RoleModulesMap; // Todas permissões carregadas
  loading: boolean;
  refresh: () => Promise<void>;
  setRoleModuleEnabled: (role: MemberRole, moduleName: string, enabled: boolean) => Promise<void>;
}

// Cria o contexto
const RoleModulePermissionContext = createContext<RoleModulePermissionContextValue | undefined>(undefined);

// Provider global
export function RoleModulePermissionProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<RoleModulesMap>({
    ADMIN: {},
    EDITOR: {},
    VIEWER: {},
  });
  const [loading, setLoading] = useState(true);

  // Carrega permissões de todos os papéis no mount
  const refresh = async () => {
    setLoading(true);
    try {
      const roles: MemberRole[] = ["ADMIN", "EDITOR", "VIEWER"];
      const allPerms: RoleModulesMap = { ADMIN: {}, EDITOR: {}, VIEWER: {} };
      // Busca todos os módulos permitidos por papel
      await Promise.all(
        roles.map(async (role) => {
          const perms = await getPermissionsByRole(role);
          perms.forEach((perm) => {
            allPerms[role][perm.moduleName] = perm.enabled;
          });
        })
      );
      setPermissions(allPerms);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  // Altera permissão de módulo para um papel específico
  async function setRoleModuleEnabled(role: MemberRole, moduleName: string, enabled: boolean) {
    setLoading(true);
    await setPermission(role, moduleName, enabled);
    await refresh();
  }

  // Valor exposto no contexto
  const value: RoleModulePermissionContextValue = {
    permissions,
    loading,
    refresh,
    setRoleModuleEnabled,
  };

  // Loading global (opcional)
  if (loading) return <div className="text-center py-10">Carregando permissões...</div>;

  return (
    <RoleModulePermissionContext.Provider value={value}>
      {children}
    </RoleModulePermissionContext.Provider>
  );
}

// Hook para consumir facilmente o contexto nas telas
export function useRoleModulePermissions() {
  const ctx = useContext(RoleModulePermissionContext);
  if (!ctx) throw new Error("useRoleModulePermissions deve ser usado dentro de <RoleModulePermissionProvider>");
  return ctx;
}
