//frontend/src/components/Settings/ModulesTab.tsx

/**
 * =============================================================================
 * ✅ Aba "Módulos Ativos" — Gestão de Feature Flags por Cliente/Admin
 * -----------------------------------------------------------------------------
 * Permite que o admin do cliente ative/desative módulos do sistema via UI,
 * usando a API de feature flags (client-modules) já criada.
 * - Lista todos os módulos disponíveis.
 * - Permite toggle on/off por módulo.
 * - Salva individualmente com feedback visual.
 * =============================================================================
 */

import React, { useState } from "react";
import { useClientModules } from "@/contexts/ClientModuleProvider";
import { setModuleEnabled as apiSetModuleEnabled } from "@/services/clientModuleApiService";

const ALL_MODULES = [
  { key: "kanban", label: "Visão Geral" },
  { key: "campaigns", label: "Campanhas" },
  { key: "members", label: "Membros" },
  { key: "integrations", label: "Integrações" },
  { key: "chatbot", label: "Chatbot/IA" },
  // Adicione outros módulos conforme necessidade
];

export default function ModulesTab() {
  // Hook global dos módulos ativos
  const { modules, isModuleEnabled, refreshModules } = useClientModules();

  // Estado para mostrar carregamento individual por toggle
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  // Handler para toggle de módulo
  const handleToggle = async (moduleKey: string, checked: boolean) => {
    setPendingKey(moduleKey);
    try {
      await apiSetModuleEnabled(moduleKey, checked); // Chama API
      await refreshModules(); // Atualiza lista após salvar
    } catch (err) {
      alert("Erro ao atualizar módulo: " + (err as any)?.message || "");
    }
    setPendingKey(null);
  };

  return (
    <section className="p-6 bg-white rounded-xl shadow mt-6">
      <header className="mb-6">
        <h2 className="text-xl font-semibold">Módulos Ativos</h2>
        <p className="text-gray-600">Ative ou desative funcionalidades disponíveis para este workspace.</p>
      </header>
      <div className="space-y-4">
        {ALL_MODULES.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between border-b pb-3">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={!!isModuleEnabled(key)}
              disabled={pendingKey === key}
              onChange={e => handleToggle(key, e.target.checked)}
              className="accent-blue-600 w-6 h-6"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
