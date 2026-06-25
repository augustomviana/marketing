/**
 * ============================================================================
 * ✅ frontend/src/components/Settings/SystemTab.tsx
 * ----------------------------------------------------------------------------
 * Aba “Sistema” da página de Configurações do Sistema.
 * ----------------------------------------------------------------------------
 * Versão simplificada com select nativo para evitar problemas no campo Nível de Log.
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { useSettings } from "@/contexts/SettingsProvider";
import { toast } from "react-hot-toast";

const LOG_LEVELS = ["Info", "Warn", "Error"];

export default function SystemTab() {
  const { configs, saveConfig, loading, error } = useSettings();

  const [localValues, setLocalValues] = useState({
    timeout: configs.timeout || "300",
    maxMessageLength: configs.maxMessageLength || "4096",
    apiRateLimit: configs.apiRateLimit || "100",
    logLevel: configs.logLevel || "Info",
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLocalValues({
      timeout: configs.timeout || "300",
      maxMessageLength: configs.maxMessageLength || "4096",
      apiRateLimit: configs.apiRateLimit || "100",
      logLevel: configs.logLevel || "Info",
    });
  }, [configs]);

  const validate = () => {
    const errors: Record<string, string> = {};

    if (!localValues.timeout || Number(localValues.timeout) <= 0) {
      errors.timeout = "Timeout deve ser maior que zero";
    }
    if (!localValues.maxMessageLength || Number(localValues.maxMessageLength) <= 0) {
      errors.maxMessageLength = "Tamanho máximo deve ser maior que zero";
    }
    if (!localValues.apiRateLimit || Number(localValues.apiRateLimit) <= 0) {
      errors.apiRateLimit = "Limite de API deve ser maior que zero";
    }
    if (!LOG_LEVELS.includes(localValues.logLevel)) {
      errors.logLevel = "Selecione um nível de log válido";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (key: string, value: string) => {
    setLocalValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const handleSave = async () => {
    if (!validate()) {
      toast.error("Corrija os erros antes de salvar");
      return;
    }

    setSaving(true);
    try {
      for (const [key, value] of Object.entries(localValues)) {
        await saveConfig(key, value);
      }
      toast.success("✅ Configurações salvas com sucesso!");
    } catch (err) {
      console.error("❌ Erro ao salvar configs:", err);
      toast.error("Erro ao salvar configurações");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-xl shadow p-8 mt-6">
      <h2 className="text-xl font-semibold mb-4">Configurações do Sistema</h2>

      {loading && <p className="text-blue-500 mb-4">Carregando configurações...</p>}
      {error && <p className="text-red-500 mb-4">Erro: {error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Timeout */}
        <div>
          <label className="block text-sm mb-2 font-semibold" htmlFor="timeout">
            Timeout de Sessão (segundos)
          </label>
          <input
            id="timeout"
            className={`w-full border rounded px-3 py-2 ${
              fieldErrors.timeout ? "border-red-500" : ""
            }`}
            type="number"
            value={localValues.timeout}
            onChange={(e) => handleChange("timeout", e.target.value)}
            min={1}
          />
          {fieldErrors.timeout && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.timeout}</p>
          )}
        </div>

        {/* Tamanho Máx. Mensagem */}
        <div>
          <label className="block text-sm mb-2 font-semibold" htmlFor="maxMessageLength">
            Tamanho Máx. Mensagem
          </label>
          <input
            id="maxMessageLength"
            className={`w-full border rounded px-3 py-2 ${
              fieldErrors.maxMessageLength ? "border-red-500" : ""
            }`}
            type="number"
            value={localValues.maxMessageLength}
            onChange={(e) => handleChange("maxMessageLength", e.target.value)}
            min={1}
          />
          {fieldErrors.maxMessageLength && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.maxMessageLength}</p>
          )}
        </div>

        {/* Limite de API */}
        <div>
          <label className="block text-sm mb-2 font-semibold" htmlFor="apiRateLimit">
            Limite de API (req/min)
          </label>
          <input
            id="apiRateLimit"
            className={`w-full border rounded px-3 py-2 ${
              fieldErrors.apiRateLimit ? "border-red-500" : ""
            }`}
            type="number"
            value={localValues.apiRateLimit}
            onChange={(e) => handleChange("apiRateLimit", e.target.value)}
            min={1}
          />
          {fieldErrors.apiRateLimit && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.apiRateLimit}</p>
          )}
        </div>

        {/* Nível de Log */}
        <div>
          <label className="block text-sm mb-2 font-semibold" htmlFor="logLevel">
            Nível de Log
          </label>
          <select
            id="logLevel"
            className={`w-full border rounded px-3 py-2 ${
              fieldErrors.logLevel ? "border-red-500" : ""
            }`}
            value={localValues.logLevel}
            onChange={(e) => handleChange("logLevel", e.target.value)}
          >
            {LOG_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
          {fieldErrors.logLevel && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.logLevel}</p>
          )}
        </div>
      </div>

      <div className="mt-8 text-right">
        <button
          onClick={handleSave}
          disabled={loading || saving}
          className={`bg-blue-600 text-white px-5 py-2 rounded hover:bg-blue-700 disabled:opacity-50`}
        >
          {(loading || saving) ? "Salvando..." : "Salvar Configurações"}
        </button>
      </div>
    </section>
  );
}
