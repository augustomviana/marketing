/**
 * ============================================================================
 * ✅ frontend/src/components/Settings/NotificationsTab.tsx
 * ----------------------------------------------------------------------------
 * Aba de Configurações de Notificações
 *
 * Objetivo:
 * - Expor apenas as configurações que o sistema suporta e usa de fato.
 * - Permitir ativar/desativar notificações e alertas sonoros/desktop.
 * - Garantir UX consistente e responsiva.
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { useSettings } from "@/contexts/SettingsProvider";

const NotificationsTab: React.FC = () => {
  const { configs, saveConfig, loading, error } = useSettings();

  const [localValues, setLocalValues] = useState({
    notificationsEnabled: configs.notificationsEnabled === "true",
    soundEnabled: configs.soundEnabled === "true",
    desktopEnabled: configs.desktopEnabled === "true",
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLocalValues({
      notificationsEnabled: configs.notificationsEnabled === "true",
      soundEnabled: configs.soundEnabled === "true",
      desktopEnabled: configs.desktopEnabled === "true",
    });
  }, [configs]);

  const handleChange = (key: string, value: boolean) => {
    setLocalValues(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveConfig("notificationsEnabled", String(localValues.notificationsEnabled));
      await saveConfig("soundEnabled", String(localValues.soundEnabled));
      await saveConfig("desktopEnabled", String(localValues.desktopEnabled));
      alert("✅ Configurações de notificações salvas!");
    } catch (err) {
      console.error("❌ Erro ao salvar notificações:", err);
      alert("Erro ao salvar configurações.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-xl shadow p-8 mt-6">
      <h2 className="text-xl font-semibold mb-4">Configurações de Notificações</h2>

      {loading && <p className="text-blue-500 mb-4">Carregando configurações...</p>}
      {error && <p className="text-red-500 mb-4">Erro: {error}</p>}

      <div className="space-y-4">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            className="accent-blue-600"
            checked={localValues.notificationsEnabled}
            onChange={e => handleChange("notificationsEnabled", e.target.checked)}
            disabled={loading || saving}
          />
          Notificações Ativadas
        </label>

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            className="accent-blue-600"
            checked={localValues.soundEnabled}
            onChange={e => handleChange("soundEnabled", e.target.checked)}
            disabled={loading || saving}
          />
          Som das Notificações
        </label>

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            className="accent-blue-600"
            checked={localValues.desktopEnabled}
            onChange={e => handleChange("desktopEnabled", e.target.checked)}
            disabled={loading || saving}
          />
          Notificações Desktop
        </label>
      </div>

      <div className="mt-8 text-right">
        <button
          onClick={handleSave}
          disabled={loading || saving}
          className="bg-blue-600 text-white px-5 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {(loading || saving) ? "Salvando..." : "Salvar Configurações"}
        </button>
      </div>
    </section>
  );
};

export default NotificationsTab;
