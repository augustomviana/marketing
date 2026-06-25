/**
 * =============================================================================
 * ✅ frontend/src/contexts/ClientModuleProvider.tsx
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Fornecer contexto global para os "feature flags" (módulos ativos/desativados)
 *   do cliente (workspace) autenticado.
 * - Permitir que qualquer componente do app consulte se determinado módulo está
 *   habilitado para o cliente atual.
 * - Carregar as permissões de módulos automaticamente ao login e expor métodos
 *   de atualização dinâmica.
 * -----------------------------------------------------------------------------
 * COMO USAR:
 * 1. Envolva toda a App (ou DashboardLayout) com <ClientModuleProvider>.
 * 2. Use o hook useClientModules() para consultar: isModuleEnabled("kanban"), etc.
 * 3. A interface da aplicação pode condicionar menus, rotas e telas com base nisso.
 * =============================================================================
 */

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { getEnabledModules } from "@/services/clientModuleApiService";

// Interface dos módulos permitidos, ex: { kanban: true, campaigns: false }
export interface ClientModules {
  [moduleName: string]: boolean;
}

// Interface do contexto global
interface ClientModuleContextValue {
  modules: ClientModules;
  isModuleEnabled: (moduleName: string) => boolean;
  refreshModules: () => Promise<void>;
}

// Cria contexto vazio para tipagem
const ClientModuleContext = createContext<ClientModuleContextValue | undefined>(undefined);

// Provider global
export function ClientModuleProvider({ children }: { children: ReactNode }) {
  const [modules, setModules] = useState<ClientModules>({}); // {kanban: true, ...}
  const [loading, setLoading] = useState(true);

  // Carrega as permissões ao montar ou após login
  const loadModules = async () => {
    setLoading(true);
    try {
      const data = await getEnabledModules(); // Chama a API GET /client-modules
      setModules(data || {});
    } catch (err) {
      setModules({});
      // Em produção, envie erro para log/monitoramento
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadModules();
  }, []);

  // Função para checar se um módulo está habilitado
  function isModuleEnabled(moduleName: string): boolean {
    // Retorna TRUE apenas se estiver explicitamente true no objeto
    return !!modules[moduleName];
  }

  // Exponha refresh para forçar reload (ex: ao salvar configurações)
  const value: ClientModuleContextValue = {
    modules,
    isModuleEnabled,
    refreshModules: loadModules
  };

  // Pode exibir loading global, spinner, etc, se desejar
  if (loading) {
    return <div className="text-center py-10">Carregando permissões de módulos...</div>;
  }

  return (
    <ClientModuleContext.Provider value={value}>
      {children}
    </ClientModuleContext.Provider>
  );
}

// Hook para consumir o contexto de módulos em qualquer componente
export function useClientModules() {
  const context = useContext(ClientModuleContext);
  if (!context) {
    throw new Error("useClientModules deve ser usado dentro de <ClientModuleProvider>");
  }
  return context;
}
