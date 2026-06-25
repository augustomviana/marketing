/**
 * ============================================================================
 * ✅ frontend/src/components/Settings/SecurityTab.tsx
 * ----------------------------------------------------------------------------
 * Aba de Configurações de Segurança
 *
 * Objetivo:
 * - Consumir SettingsContext.
 * - Renderizar inputs controlados para segurança.
 * - Salvar alterações no backend.
 * - Exibir loading/erro.
 * - Removida a opção de autenticação de dois fatores (2FA).
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { useSettings } from "@/contexts/SettingsProvider";

const SecurityTab: React.FC = () => {
  const { configs, saveConfig, loading, error } = useSettings();

  // Estado local inicial com fallback seguro (sem 2FA)
  const [localValues, setLocalValues] = useState({
    sessionTimeout: configs.sessionTimeout || "3600",
    loginAttemptsLimit: configs.loginAttemptsLimit || "5",
    passwordExpirationDays: configs.passwordExpirationDays || "90",
  });

  // Sincronizar quando mudar no Context
  useEffect(() => {
    setLocalValues({
      sessionTimeout: configs.sessionTimeout || "3600",
      loginAttemptsLimit: configs.loginAttemptsLimit || "5",
      passwordExpirationDays: configs.passwordExpirationDays || "90",
    });
  }, [configs]);

  const handleChange = (key: string, value: string) => {
    setLocalValues(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    try {
      await saveConfig("sessionTimeout", localValues.sessionTimeout);
      await saveConfig("loginAttemptsLimit", localValues.loginAttemptsLimit);
      await saveConfig("passwordExpirationDays", localValues.passwordExpirationDays);
      alert("✅ Configurações de segurança salvas!");
    } catch (err) {
      console.error("❌ Erro ao salvar segurança:", err);
      alert("Erro ao salvar configurações.");
    }
  };

  return (
    <section className="bg-white rounded-xl shadow p-8 mt-6">
      <h2 className="text-xl font-semibold mb-4">Configurações de Segurança</h2>

      {loading && <p className="text-blue-500 mb-4">Carregando configurações...</p>}
      {error && <p className="text-red-500 mb-4">Erro: {error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <label className="block text-sm mb-2 font-semibold">Timeout de Sessão (segundos)</label>
          <input
            className="w-full border rounded px-3 py-2"
            type="number"
            value={localValues.sessionTimeout}
            onChange={e => handleChange("sessionTimeout", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm mb-2 font-semibold">Limite de Tentativas de Login</label>
          <input
            className="w-full border rounded px-3 py-2"
            type="number"
            value={localValues.loginAttemptsLimit}
            onChange={e => handleChange("loginAttemptsLimit", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm mb-2 font-semibold">Expiração de Senha (dias)</label>
          <input
            className="w-full border rounded px-3 py-2"
            type="number"
            value={localValues.passwordExpirationDays}
            onChange={e => handleChange("passwordExpirationDays", e.target.value)}
          />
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

export default SecurityTab;
