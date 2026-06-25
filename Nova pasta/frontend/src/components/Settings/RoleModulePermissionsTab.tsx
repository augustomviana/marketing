// frontend/src/components/Settings/RoleModulePermissionsTab.tsx

/**
 * =============================================================================
 * ✅ Aba “Permissões de Módulo por Papel” — Settings
 * -----------------------------------------------------------------------------
 * Permite que o admin do workspace configure, de forma visual,
 * quais papéis (roles) têm acesso a quais módulos do sistema.
 * - Cada célula é um toggle (checkbox) apenas para edição local.
 * - Alterações são salvas em batch somente ao clicar no botão "Salvar".
 * - Estado local evita conflitos e múltiplas chamadas ao backend.
 * - Feedback visual de carregamento e erro.
 * =============================================================================
 */

import React, { useEffect, useState } from "react";
import { useRoleModulePermissions } from "@/contexts/RoleModulePermissionProvider";
import toast from "react-hot-toast";

// Defina todos os módulos que podem ser controlados (atenção: deve estar alinhado ao backend)
const ALL_MODULES = [
  { key: "kanban", label: "Visão Geral" },
  { key: "campaigns", label: "Campanhas" },
  { key: "members", label: "Membros" },
  { key: "integrations", label: "Integrações" },
  { key: "chatbot", label: "Chatbot/IA" },
  // Adicione outros módulos se necessário
];

// Os papéis (roles) disponíveis
const ALL_ROLES = [
  { key: "ADMIN", label: "Administrador" },
  { key: "EDITOR", label: "Editor" },
  { key: "VIEWER", label: "Atendente/Leitura" },
];

// ========================================================================
// Função utilitária para clonar o mapa de permissões e evitar mutações
function clonePerms(perms: any) {
  return JSON.parse(JSON.stringify(perms));
}
// ========================================================================

export default function RoleModulePermissionsTab() {
  const { permissions, setRoleModuleEnabled, loading, refresh } = useRoleModulePermissions();

  // Estado local para edição antes de salvar
  const [pendingPerms, setPendingPerms] = useState<any>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Inicializa estado local sempre que houver mudança real nas permissões globais
  useEffect(() => {
    setPendingPerms(clonePerms(permissions));
    setDirty(false);
  }, [permissions]);

  // Atualiza permissão localmente ao alternar checkbox
  const handleToggle = (role: string, moduleKey: string, checked: boolean) => {
    setPendingPerms((prev: any) => {
      const next = clonePerms(prev);
      if (!next[role]) next[role] = {};
      next[role][moduleKey] = checked;
      return next;
    });
    setDirty(true);
  };

  // Salva TODAS as permissões modificadas no backend
  const handleSave = async () => {
    setSaving(true);
    try {
      // Para cada permissão alterada, dispara o update individualmente
      // Para maior performance, poderíamos implementar um endpoint batch, mas mantemos compatibilidade.
      const promises: Promise<any>[] = [];
      for (const role of ALL_ROLES) {
        for (const mod of ALL_MODULES) {
          const current = !!permissions[role.key]?.[mod.key];
          const next = !!pendingPerms[role.key]?.[mod.key];
          if (current !== next) {
            promises.push(setRoleModuleEnabled(role.key as any, mod.key, next));
          }
        }
      }
      await Promise.all(promises);
      toast.success("Permissões salvas com sucesso!");
      setDirty(false);
      await refresh();
    } catch (err) {
      toast.error("Erro ao salvar permissões.");
    } finally {
      setSaving(false);
    }
  };

  // Cancela alterações locais (volta ao último estado salvo)
  const handleCancel = () => {
    setPendingPerms(clonePerms(permissions));
    setDirty(false);
  };

  return (
    <section className="p-6 bg-white rounded-xl shadow mt-6">
      <header className="mb-6">
        <h2 className="text-xl font-semibold">Permissões de Módulo por Papel</h2>
        <p className="text-gray-600">
          Configure quais funções (roles) podem acessar cada módulo do sistema neste workspace.<br />
          <span className="text-xs text-blue-700">
            Alterações só serão aplicadas ao clicar em <b>Salvar</b>.
          </span>
        </p>
      </header>

      <div className="overflow-auto">
        <table className="min-w-max w-full border border-gray-200 rounded">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 border-r border-gray-200 text-left">Módulo</th>
              {ALL_ROLES.map((role) => (
                <th key={role.key} className="px-4 py-2 border-r border-gray-200 text-center">
                  {role.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ALL_MODULES.map((mod) => (
              <tr key={mod.key} className="hover:bg-gray-50">
                <td className="px-4 py-2 border-r border-gray-200">{mod.label}</td>
                {ALL_ROLES.map((role) => (
                  <td key={role.key} className="px-4 py-2 border-r border-gray-200 text-center">
                    <input
                      type="checkbox"
                      className="accent-blue-600 w-6 h-6"
                      checked={!!pendingPerms[role.key]?.[mod.key]}
                      disabled={loading || saving}
                      onChange={(e) => handleToggle(role.key, mod.key, e.target.checked)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Botões de ação */}
      <div className="flex gap-3 mt-6 justify-end">
        <button
          className="bg-gray-100 hover:bg-gray-200 px-5 py-2 rounded text-sm"
          disabled={!dirty || saving}
          onClick={handleCancel}
        >
          Cancelar
        </button>
        <button
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded text-sm font-bold disabled:opacity-60"
          disabled={!dirty || saving}
          onClick={handleSave}
        >
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </section>
  );
}
