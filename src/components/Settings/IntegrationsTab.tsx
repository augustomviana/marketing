// frontend/src/components/Settings/IntegrationsTab.tsx

/**
 * ====================================================================
 * ✅ Aba de Configurações de Integrações (IntegrationsTab)
 * --------------------------------------------------------------------
 * Responsável por:
 * - Listar integrações cadastradas via backend.
 * - Criar nova integração ou editar existente via modal.
 * - Excluir integrações com confirmação.
 * - Selecionar parserType (tipo de parser do webhook).
 * - Selecionar campanha vinculada (linkedCampaignId) de lista real vinda do backend.
 * - Validar campos críticos no formulário.
 * - Conectar com backend para CRUD real, usando token JWT.
 * - UX robusta para loading/erro.
 *
 * 🔧 ATUALIZAÇÕES DE LAYOUT (não-invasivas; lógica intacta):
 * - Modal 100% responsivo: largura adaptativa por breakpoint, altura limitada e
 *   scroll interno do conteúdo para evitar “estouro” da viewport.
 * - Form em grid responsivo (1 coluna no mobile / 2 no desktop) e inputs com `w-full`.
 * - Footer do modal “sticky” para manter botões sempre visíveis.
 * ====================================================================
 */

import React, { useState, useEffect } from "react";

interface Integration {
  id: string;
  name: string;
  description?: string;
  type: string;
  url: string;
  apiKey?: string;
  httpMethod: string;
  enabled: boolean;
  parserType: string;
  linkedCampaignId: string;
  createdAt: string;
  updatedAt: string;
}

interface Campaign {
  id: string;
  name: string;
}

const defaultIntegrationForm = {
  id: "",
  name: "",
  description: "",
  type: "Webhook - Receber notificações em tempo real",
  url: "",
  apiKey: "",
  httpMethod: "POST",
  enabled: true,
  parserType: "", // obrigatório
  linkedCampaignId: "", // obrigatório
};

const httpMethods = ["POST", "GET", "PUT", "PATCH"];
const integrationTypes = [
  "Webhook - Receber notificações em tempo real",
  "API Externa - Conectar com APIs de terceiros",
  "Banco de Dados - Sincronizar com outros bancos",
  "Email - Enviar notificações por email",
  "Chatbot IA - Integrar com IA externa",
  "Sistema Externo - Conectar com outros sistemas",
];

const parserTypes = [
  { value: "leadster", label: "Leadster" },
  { value: "facebook", label: "Facebook" },
  { value: "zapier", label: "Zapier" },
  { value: "custom", label: "Personalizado/Outro" },
];

// Função utilitária para adicionar token JWT às requisições
const getAuthHeaders = () => {
  const token = localStorage.getItem("jwtToken");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export default function IntegrationsTab() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estado para modal aberto/fechado
  const [isModalOpen, setIsModalOpen] = useState(false);
  // Estado do formulário para criação/edição
  const [form, setForm] = useState(defaultIntegrationForm);
  const isEditing = !!form.id;

  // Estado para campanhas reais do backend
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);

  // ========== CARREGAR INTEGRAÇÕES ==========
  const fetchIntegrations = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/integrations", {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Erro ao carregar integrações");
      const json = await res.json();
      if (json.success) {
        setIntegrations(json.data);
      } else {
        throw new Error("Falha na resposta do servidor");
      }
    } catch (err: any) {
      setError(err.message || "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIntegrations();
  }, []);

  // ========== CARREGAR CAMPANHAS REAIS DO BACKEND ==========
  const fetchCampaigns = async () => {
    setCampaignsLoading(true);
    setCampaignsError(null);
    try {
      const res = await fetch("/api/campaigns", {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Erro ao carregar campanhas");
      const json = await res.json();
      if (!json.success || !Array.isArray(json.campaigns)) {
        throw new Error("Formato inesperado ao buscar campanhas");
      }
      // Normaliza id e name (mantém outros campos caso existam)
      setCampaigns(
        json.campaigns.map((c: any) => ({ id: String(c.id), name: String(c.name), ...c }))
      );
    } catch (err: any) {
      setCampaignsError(err.message || "Erro desconhecido");
    } finally {
      setCampaignsLoading(false);
    }
  };

  // ========== HANDLERS DE FORMULÁRIO ==========
  const handleChange = (key: keyof typeof form, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // Validação dos campos obrigatórios, incluindo parserType e linkedCampaignId
  const validateForm = () => {
    if (!form.name.trim()) {
      alert("Informe o nome da integração");
      return false;
    }
    if (!form.type.trim()) {
      alert("Informe o tipo da integração");
      return false;
    }
    if (!form.url.trim()) {
      alert("Informe a URL/Endpoint");
      return false;
    }
    if (!httpMethods.includes(form.httpMethod)) {
      alert("Método HTTP inválido");
      return false;
    }
    if (!form.parserType.trim()) {
      alert("Selecione o tipo de parser para processar webhooks");
      return false;
    }
    if (!form.linkedCampaignId.trim()) {
      alert("Selecione a campanha vinculada a essa integração");
      return false;
    }
    return true;
  };

  // ========== SALVAR NOVA INTEGRAÇÃO OU ATUALIZAÇÃO ==========
  const handleSave = async () => {
    if (!validateForm()) return;

    setLoading(true);
    setError(null);
    try {
      const method = isEditing ? "PUT" : "POST";
      const url = isEditing ? `/api/integrations/${form.id}` : "/api/integrations";
      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Erro ao salvar integração");
      const json = await res.json();
      if (!json.success) throw new Error("Falha na resposta do servidor");

      alert(`Integração ${isEditing ? "atualizada" : "criada"} com sucesso!`);

      await fetchIntegrations();
      setIsModalOpen(false);
      setForm(defaultIntegrationForm);
    } catch (err: any) {
      alert(err.message || "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  };

  // ========== EXCLUIR INTEGRAÇÃO ==========
  const handleDelete = async (id: string) => {
    if (!window.confirm("Confirma exclusão desta integração?")) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/integrations/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Erro ao excluir integração");
      const json = await res.json();
      if (!json.success) throw new Error("Falha na resposta do servidor");

      alert("Integração excluída com sucesso!");
      await fetchIntegrations();
    } catch (err: any) {
      alert(err.message || "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  };

  // ========== ABRIR MODAL PARA CRIAÇÃO ==========
  const openCreateModal = async () => {
    setForm(defaultIntegrationForm);
    setIsModalOpen(true);
    await fetchCampaigns();
  };

  // ========== ABRIR MODAL PARA EDIÇÃO ==========
  const openEditModal = async (integration: Integration) => {
    setForm({
      id: integration.id,
      name: integration.name,
      description: integration.description || "",
      type: integration.type,
      url: integration.url,
      apiKey: integration.apiKey || "",
      httpMethod: integration.httpMethod,
      enabled: integration.enabled,
      parserType: integration.parserType || "",
      linkedCampaignId: integration.linkedCampaignId || "",
    });
    setIsModalOpen(true);
    await fetchCampaigns();
  };

  // ========== MODAL RESPONSIVO (apenas layout ajustado) ==========
  const Modal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      {/* 🔹 Container do modal: largura adaptativa e altura limitada */}
      <div
        className="
          bg-white rounded-lg shadow-lg
          w-[calc(100vw-2rem)] sm:max-w-lg md:max-w-2xl lg:max-w-3xl
          p-0 overflow-hidden max-h-[85vh]
        "
      >
        {/* Cabeçalho */}
        <div className="p-4 md:p-6 border-b">
          <h3 className="text-lg font-semibold">
            {isEditing ? "Editar Integração" : "Nova Integração"}
          </h3>
        </div>

        {/* 🔹 Conteúdo com scroll interno (responsivo) */}
        <div className="p-4 md:p-6 overflow-y-auto max-h-[65vh]">
          {/* Form em GRID responsivo: 1 col (mobile) / 2 cols (>= md) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Nome (full) */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Nome da Integração *</label>
              <input
                type="text"
                className="w-full border rounded px-3 py-2"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder="Ex: Webhook de Vendas"
              />
            </div>

            {/* Descrição (full) */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Descrição</label>
              <textarea
                className="w-full border rounded px-3 py-2"
                value={form.description}
                onChange={(e) => handleChange("description", e.target.value)}
                placeholder="Descreva o propósito desta integração"
                rows={3}
              />
            </div>

            {/* Tipo de Integração */}
            <div>
              <label className="block text-sm font-medium mb-1">Tipo de Integração *</label>
              <select
                className="w-full border rounded px-3 py-2"
                value={form.type}
                onChange={(e) => handleChange("type", e.target.value)}
              >
                {integrationTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Método HTTP */}
            <div>
              <label className="block text-sm font-medium mb-1">Método HTTP *</label>
              <select
                className="w-full border rounded px-3 py-2"
                value={form.httpMethod}
                onChange={(e) => handleChange("httpMethod", e.target.value)}
              >
                {httpMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            {/* URL/Endpoint (full) */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">URL/Endpoint *</label>
              <input
                type="url"
                className="w-full border rounded px-3 py-2"
                value={form.url}
                onChange={(e) => handleChange("url", e.target.value)}
                placeholder="https://exemplo.com/webhook"
              />
            </div>

            {/* API Key */}
            <div>
              <label className="block text-sm font-medium mb-1">API Key (opcional)</label>
              <input
                type="text"
                className="w-full border rounded px-3 py-2"
                value={form.apiKey}
                onChange={(e) => handleChange("apiKey", e.target.value)}
                placeholder="Sua chave de API"
              />
            </div>

            {/* Tipo de Parser */}
            <div>
              <label className="block text-sm font-medium mb-1">Tipo de Parser *</label>
              <select
                className="w-full border rounded px-3 py-2"
                value={form.parserType}
                onChange={(e) => handleChange("parserType", e.target.value)}
              >
                <option value="">Selecione...</option>
                {parserTypes.map((parser) => (
                  <option key={parser.value} value={parser.value}>
                    {parser.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Campanha Vinculada (full) */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Campanha Vinculada *</label>
              {campaignsLoading ? (
                <div className="text-blue-500">Carregando campanhas...</div>
              ) : campaignsError ? (
                <div className="text-red-500">Erro ao carregar campanhas</div>
              ) : (
                <select
                  className="w-full border rounded px-3 py-2"
                  value={form.linkedCampaignId}
                  onChange={(e) => handleChange("linkedCampaignId", e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {campaigns.map((camp) => (
                    <option key={camp.id} value={camp.id}>
                      {camp.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Ativar integração (full) */}
            <div className="md:col-span-2 flex items-center gap-2">
              <input
                id="enabled"
                type="checkbox"
                className="accent-blue-600"
                checked={form.enabled}
                onChange={(e) => handleChange("enabled", e.target.checked)}
              />
              <label htmlFor="enabled" className="text-sm">
                Ativar integração
              </label>
            </div>
          </div>
        </div>

        {/* 🔹 Footer fixo e responsivo (botões sempre visíveis) */}
        <div className="sticky bottom-0 bg-white/80 backdrop-blur border-t p-3 flex justify-end gap-3">
          <button
            onClick={() => setIsModalOpen(false)}
            className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-100"
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            disabled={loading}
          >
            {isEditing ? "Atualizar Integração" : "Criar Integração"}
          </button>
        </div>
      </div>
    </div>
  );

  // ========== RENDERIZAÇÃO PRINCIPAL ==========
  return (
    <section className="p-6 bg-white rounded-xl shadow mt-6">
      <header className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Integrações</h2>
        <button
          onClick={openCreateModal}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
          disabled={loading}
        >
          + Nova Integração
        </button>
      </header>

      {/* Resumo rápido */}
      <div className="flex flex-wrap gap-6 mb-6">
        <div>
          <strong>Total:</strong> {integrations.length}
        </div>
        <div>
          <strong>Ativas:</strong> {integrations.filter((i) => i.enabled).length}
        </div>
        <div>
          <strong>Inativas:</strong> {integrations.filter((i) => !i.enabled).length}
        </div>
      </div>

      {/* Feedback de loading e erro */}
      {loading && <p className="text-blue-500">Carregando integrações...</p>}
      {error && <p className="text-red-500">Erro: {error}</p>}

      {/* Lista de integrações */}
      {integrations.length === 0 ? (
        <p className="text-center py-8 text-gray-500">Nenhuma integração configurada</p>
      ) : (
        <div className="overflow-x-auto rounded border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-100 text-left">
              <tr>
                <th className="px-4 py-2 border-r border-gray-200">Nome</th>
                <th className="px-4 py-2 border-r border-gray-200">Tipo</th>
                <th className="px-4 py-2 border-r border-gray-200">URL/Endpoint</th>
                <th className="px-4 py-2 border-r border-gray-200">Parser</th>
                <th className="px-4 py-2 border-r border-gray-200">Campanha</th>
                <th className="px-4 py-2 border-r border-gray-200">Método HTTP</th>
                <th className="px-4 py-2 border-r border-gray-200">Status</th>
                <th className="px-4 py-2">Ações</th>
              </tr>
            </thead>
            <tbody>
              {integrations.map((integration) => (
                <tr key={integration.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 border-r border-gray-200">{integration.name}</td>
                  <td className="px-4 py-2 border-r border-gray-200">{integration.type}</td>
                  <td className="px-4 py-2 border-r border-gray-200 break-words max-w-xs">
                    {integration.url}
                  </td>
                  <td className="px-4 py-2 border-r border-gray-200">{integration.parserType}</td>
                  <td className="px-4 py-2 border-r border-gray-200">
                    {/* Mostra nome da campanha quando já carregada; fallback para ID */}
                    {campaigns.find((c) => String(c.id) === String(integration.linkedCampaignId))?.name ||
                      integration.linkedCampaignId}
                  </td>
                  <td className="px-4 py-2 border-r border-gray-200">{integration.httpMethod}</td>
                  <td className="px-4 py-2 border-r border-gray-200">
                    {integration.enabled ? (
                      <span className="text-green-600 font-semibold">Ativa</span>
                    ) : (
                      <span className="text-red-600 font-semibold">Inativa</span>
                    )}
                  </td>
                  <td className="px-4 py-2 flex gap-2">
                    <button
                      onClick={() => openEditModal(integration)}
                      className="text-blue-600 hover:underline"
                      disabled={loading}
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => handleDelete(integration.id)}
                      className="text-red-600 hover:underline"
                      disabled={loading}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal criação/edição */}
      {isModalOpen && <Modal />}
    </section>
  );
}
