// frontend/src/pages/chatbot/ChatbotConfigPage.tsx

/**
 * ChatbotConfigPage.tsx
 * --------------------------------------------------------------------
 * Página de Configuração do Chatbot IA
 * - Lista as configurações existentes (GET /api/ai-config)
 * - Cria nova configuração (POST /api/ai-config)
 * - Atualiza configuração existente (PATCH /api/ai-config/:id)
 * - Envia JWT no header Authorization
 * - Comentários detalhados, UI alinhada ao padrão SaaS corporate
 * --------------------------------------------------------------------
 */

import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select"; // supondo que exista
import axios from "axios";
import { Eye, EyeOff } from "lucide-react";

interface AiConfig {
  id: string;
  workspaceId: string;
  provider: string;
  apiKey: string;
  enabled: boolean;
  options: Record<string, any>;
}

const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3333";

export const ChatbotConfigPage: React.FC = () => {
  // Estado da configuração
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [provider, setProvider] = useState("openai");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [options, setOptions] = useState("{}");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  /** Retorna header Authorization com JWT */
  const getAuthHeader = () => {
    const token = localStorage.getItem("jwtToken");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  /** Carrega a configuração atual (se existir) */
  const fetchConfig = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/api/ai-config`, {
        headers: { ...getAuthHeader() },
      });
      if (res.data.data?.length) {
        const cfg: AiConfig = res.data.data[0];
        setConfig(cfg);
        setProvider(cfg.provider);
        setApiKey(cfg.apiKey);
        setEnabled(cfg.enabled);
        setOptions(JSON.stringify(cfg.options || {}, null, 2));
      }
    } catch (err) {
      console.error("❌ [fetchConfig]", err);
      setError("Erro ao carregar configuração de IA.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  /**
   * Envia criação ou atualização
   */
  const handleSave = async () => {
    setError(null);
    setSuccess(null);
    // validação simples
    if (!provider || !apiKey.trim()) {
      setError("Provider e API Key são obrigatórios.");
      return;
    }
    let parsedOptions = {};
    try {
      parsedOptions = JSON.parse(options);
    } catch {
      setError("Options JSON inválido.");
      return;
    }

    setLoading(true);
    try {
      if (config) {
        // atualizar
        await axios.patch(
          `${API_URL}/api/ai-config/${config.id}`,
          { provider, apiKey: apiKey.trim(), enabled, options: parsedOptions },
          { headers: { "Content-Type": "application/json", ...getAuthHeader() } }
        );
      } else {
        // criar
        await axios.post(
          `${API_URL}/api/ai-config`,
          { provider, apiKey: apiKey.trim(), enabled, options: parsedOptions },
          { headers: { "Content-Type": "application/json", ...getAuthHeader() } }
        );
      }
      setSuccess("Configuração salva com sucesso.");
      fetchConfig();
    } catch (err: any) {
      console.error("❌ [handleSave]", err);
      setError(err.response?.data?.error || "Erro ao salvar configuração.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md max-w-md mx-auto animate-fade-in">
      <h2 className="text-xl font-bold mb-4">⚙️ Configuração do Chatbot IA</h2>

      {/* Provider */}
      <label className="block text-sm font-semibold mb-1">Provider</label>
      <Select
        value={provider}
        onChange={(e) => setProvider(e.target.value)}
        className="w-full mb-4"
      >
        <option value="openai">OpenAI</option>
        <option value="gemini">Gemini</option>
        {/* outros providers */}
      </Select>

      {/* API Key com toggle de visibilidade */}
      <label className="block text-sm font-semibold mb-1">API Key</label>
      <div className="relative mb-4">
        <input
          type={showKey ? "text" : "password"}
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 pr-10 outline-none focus:border-primary"
          placeholder="Chave secreta do provedor"
        />
        <button
          type="button"
          onClick={() => setShowKey((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
        >
          {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      {/* Ativar integração */}
      <div className="flex items-center mb-4">
        <input
          id="enable-ia"
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="mr-2"
        />
        <label htmlFor="enable-ia" className="text-sm">
          Ativar Integração
        </label>
      </div>

      {/* Options JSON */}
      <label className="block text-sm font-semibold mb-1">Options (JSON)</label>
      <textarea
        value={options}
        onChange={(e) => setOptions(e.target.value)}
        className="w-full border border-gray-300 rounded px-3 py-2 h-32 resize-none mb-4 outline-none focus:border-primary"
      />

      {/* Feedback */}
      {error && <div className="text-red-600 mb-2">{error}</div>}
      {success && <div className="text-green-600 mb-2">{success}</div>}

      {/* Botão Salvar */}
      <Button
        className="w-full bg-[#2552e0] hover:bg-[#1843b0] text-white font-semibold py-2"
        onClick={handleSave}
        disabled={loading}
      >
        {loading ? "Salvando…" : "Salvar Configuração"}
      </Button>
    </div>
  );
};

export default ChatbotConfigPage;
