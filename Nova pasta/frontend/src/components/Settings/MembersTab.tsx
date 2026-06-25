/**
 * ============================================================================
 * ✅ frontend/src/components/Settings/MembersTab.tsx
 * ----------------------------------------------------------------------------
 * Aba de Configurações Gerais para Membros
 *
 * Objetivo:
 * - Consumir SettingsContext.
 * - Controlar configurações de política de membros.
 * - Salvar alterações no backend.
 * - Exibir loading/erro.
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { useSettings } from "@/contexts/SettingsProvider";

const MembersTab: React.FC = () => {
  const { configs, saveConfig, loading, error } = useSettings();

  const [localValues, setLocalValues] = useState({
    maxTeamMembers: configs.maxTeamMembers || "10",
    allowSelfInvite: configs.allowSelfInvite === "true",
    defaultRole: configs.defaultRole || "Atendente",
  });

  useEffect(() => {
    setLocalValues({
      maxTeamMembers: configs.maxTeamMembers || "10",
      allowSelfInvite: configs.allowSelfInvite === "true",
      defaultRole: configs.defaultRole || "Atendente",
    });
  }, [configs]);

  const handleChange = (key: string, value: string | boolean) => {
    setLocalValues(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    try {
      await saveConfig("maxTeamMembers", localValues.maxTeamMembers);
      await saveConfig("allowSelfInvite", String(localValues.allowSelfInvite));
      await saveConfig("defaultRole", localValues.defaultRole);
      alert("✅ Configurações de membros salvas!");
    } catch (err) {
      console.error("❌ Erro ao salvar membros:", err);
      alert("Erro ao salvar configurações.");
    }
  };

  return (
    <section className="bg-white rounded-xl shadow p-8 mt-6">
      <h2 className="text-xl font-semibold mb-4">Configurações de Membros</h2>

      {loading && <p className="text-blue-500 mb-4">Carregando configurações...</p>}
      {error && <p className="text-red-500 mb-4">Erro: {error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <label className="block text-sm mb-2 font-semibold">
            Limite Máximo de Membros da Equipe
          </label>
          <input
            className="w-full border rounded px-3 py-2"
            type="number"
            value={localValues.maxTeamMembers}
            onChange={e => handleChange("maxTeamMembers", e.target.value)}
            placeholder="10"
          />
        </div>

        <div>
          <label className="block text-sm mb-2 font-semibold">
            Função Padrão para Novos Membros
          </label>
          <select
            className="w-full border rounded px-3 py-2"
            value={localValues.defaultRole}
            onChange={e => handleChange("defaultRole", e.target.value)}
          >
            <option value="Atendente">Atendente</option>
            <option value="Administrador">Administrador</option>
            <option value="Visualizador">Visualizador</option>
          </select>
        </div>

        <div className="flex items-center gap-3 mt-4">
          <input
            type="checkbox"
            className="accent-blue-600"
            checked={localValues.allowSelfInvite}
            onChange={e => handleChange("allowSelfInvite", e.target.checked)}
          />
          <span className="text-sm font-medium">Permitir auto-convite de membros</span>
        </div>
      </div>

      <div className="mt-8 text-right">
        <button
          onClick={handleSave}
          className="bg-blue-600 text-white px-5 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          disabled={loading}
        >
          Salvar Configurações
        </button>
      </div>
    </section>
  );
};

export default MembersTab;
