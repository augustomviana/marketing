// frontend/src/pages/campaigns/CampaignsPage.tsx

/**
 * =============================================================================
 * ✅ CampaignsPage.tsx
 * -----------------------------------------------------------------------------
 * Página principal de gerenciamento de campanhas
 * - Exibe contagem de leads por campanha
 * - Exibe quem criou (`createdBy`) e a data de criação (`createdAt`)
 * - **NOVO:** Exibe para quem foi delegada e a data da delegação
 * - Campos normalizados para evitar erros quando backend não envia padronizado
 * =============================================================================
 */

import React, { useEffect, useState } from "react";
import {
  PlusCircle,
  RefreshCcw,
  SlidersHorizontal,
  Trash,
  Pencil,
  Upload,
  Users, 
  BookOpen, 
} from "lucide-react";
import CampaignModal from "./CampaignModal";
import CampaignFieldsModal from "./CampaignFieldsModal";
import NewLeadModal from "./NewLeadModal";
import ImportLeadsModal from "@/components/ImportLeadsModal";
import { fetchAllCampaigns, deleteCampaign } from "@/services/campaignApiService";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

// Interface tipada da campanha
interface Campaign {
  id: number;
  name: string;
  leads?: number;
  createdBy?: string;
  createdAt?: string;          // já formatada para exibição
  // 👉 novos campos exibidos na tabela
  delegatedTo?: string | null; // nome/email do responsável atual
  delegatedAt?: string | null; // já formatada para exibição
}

// Função para formatar data de forma segura
const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const CampaignsPage: React.FC = () => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);
  const [fieldsModalCampaignId, setFieldsModalCampaignId] = useState<number | null>(null);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const navigate = useNavigate();

  const loadCampaigns = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAllCampaigns();
      const raw = Array.isArray(result?.campaigns) ? result.campaigns : [];

      // Normalização para o frontend (mantém compatibilidade com back antigo)
      const normalized: Campaign[] = raw.map((c: any) => ({
        id: Number(c.id),
        name: (c.name ?? c.nome ?? "").toString(),
        createdBy: c.createdBy ?? c.owner?.name ?? c.owner?.email ?? "—",
        createdAt: formatDate(c.createdAt ?? c.created_at),
        leads: c.leads ?? c.leadsCount ?? c.leadCount ?? c._count?.leads ?? 0,

        // 👇 novos campos (o backend deve enviar `delegatedTo` e `delegatedAt`)
        delegatedTo:
          c.delegatedTo ??
          c.owner?.name ??
          c.owner?.email ??
          null,
        delegatedAt: formatDate(c.delegatedAt ?? null),
      }));

      setCampaigns(normalized);
    } catch (err: any) {
      console.error("Erro ao carregar campanhas:", err);
      setError(err?.message || "Erro desconhecido ao buscar campanhas.");
      toast.error("Erro ao carregar campanhas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  const handleDelete = async (campaignId: number) => {
    if (!confirm("Tem certeza que deseja excluir esta campanha?")) return;
    try {
      await deleteCampaign(campaignId);
      toast.success("Campanha excluída com sucesso.");
      await loadCampaigns();
    } catch (err: any) {
      console.error("Erro ao excluir campanha:", err);
      toast.error(err?.response?.data?.error || "Erro ao excluir campanha.");
    }
  };

  const openFieldsModalForCampaign = (campaignId: number) => {
    setFieldsModalCampaignId(campaignId);
  };

  const openEditModal = (campaign: Campaign) => {
    setEditingCampaign(campaign);
    setShowCampaignModal(true);
  };

  const handleCampaignSaved = async () => {
    await loadCampaigns();
    setShowCampaignModal(false);
    setEditingCampaign(null);
  };

  return (
    <div className="p-8 bg-[#EFF3F7] min-h-screen">
      <h1 className="text-3xl font-bold mb-8">Gestão de Campanhas</h1>

      <div className="bg-white rounded-xl shadow px-6 py-5 mb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Suas Campanhas</h2>

          <div className="flex gap-2">
            <button
              onClick={() => {
                setEditingCampaign(null);
                setShowCampaignModal(true);
              }}
              className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
            >
              <PlusCircle size={18} />
              Nova Campanha
            </button>

            <button
              onClick={() => setShowNewLeadModal(true)}
              className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
            >
              <PlusCircle size={18} />
              Novo Lead
            </button>

            <button
              onClick={() => {
                if (campaigns.length === 0) {
                  toast.error("Crie uma campanha antes de importar leads.");
                  return;
                }
                setShowImportModal(true);
              }}
              className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 text-sm"
            >
              <Upload size={16} />
              Importar CSV
            </button>

            <button
              onClick={loadCampaigns}
              className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-800 rounded hover:bg-gray-200 text-sm"
              title="Atualizar lista"
            >
              <RefreshCcw size={16} />
              Atualizar
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center text-gray-500 py-8">Carregando campanhas...</div>
        ) : error ? (
          <div className="text-center text-red-500 py-8">{error}</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-500 border-b">
                <th className="py-2 text-left">Nome da Campanha</th>
                <th className="py-2 text-left">Criada por</th>
                <th className="py-2 text-left">Data de Criação</th>
                {/* 👇 Novas colunas */}
                <th className="py-2 text-left">Delegado para</th>
                <th className="py-2 text-left">Data da Delegação</th>
                <th className="py-2 text-left">Leads</th>
                <th className="py-2 text-left">Ações</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-gray-400 py-8 text-center">
                    Nenhuma campanha cadastrada.
                  </td>
                </tr>
              ) : (
                campaigns.map((camp) => (
                  <tr key={camp.id} className="border-b hover:bg-gray-50">
                    <td className="py-2">{camp.name}</td>
                    <td className="py-2">{camp.createdBy}</td>
                    <td className="py-2">{camp.createdAt}</td>
                    {/* Valores exibidos com fallback seguro */}
                    <td className="py-2">{camp.delegatedTo ?? "—"}</td>
                    <td className="py-2">{camp.delegatedAt ?? "—"}</td>
                    <td className="py-2">{camp.leads ?? "-"}</td>
                    <td className="flex gap-2 py-2">
                      <button
                        onClick={() => openFieldsModalForCampaign(camp.id)}
                        className="text-gray-700 hover:underline text-xs flex items-center gap-1"
                      >
                        <SlidersHorizontal size={14} /> Campos
                      </button>
                      <button
                        onClick={() => openEditModal(camp)}
                        className="text-blue-600 hover:underline text-xs flex items-center gap-1"
                      >
                        <Pencil size={14} /> Editar
                      </button>
                      <button
                        onClick={() => handleDelete(camp.id)}
                        className="text-red-500 hover:underline text-xs flex items-center gap-1"
                      >
                        <Trash size={14} /> Excluir
                      </button>
                      {/* ✅ Navegação para “Leads da campanha” */}
                      <button
  onClick={() => navigate(`/campaigns/${camp.id}/leads`)}
  className="flex items-center gap-1 px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold"
  title="Leads da campanha"
>
  <Users size={14} className="shrink-0" aria-hidden="true" />
  Leads
</button>
                      {/* Acesso à Base de Conhecimento (RAG) */}
                      <button
  onClick={() => navigate(`/campaigns/${camp.id}/knowledge`)}
  className="flex items-center gap-1 px-2 py-1 rounded bg-blue-100 hover:bg-blue-200 text-blue-700 text-xs font-semibold"
  title="Base de Conhecimento RAG"
>
  <BookOpen size={14} className="shrink-0" aria-hidden="true" />
  Base de Conhecimento
</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {showCampaignModal && (
        <CampaignModal
          onClose={() => {
            setShowCampaignModal(false);
            setEditingCampaign(null);
          }}
          onSaved={handleCampaignSaved}
          initialData={editingCampaign}
        />
      )}

      {showNewLeadModal && (
        <NewLeadModal onClose={() => setShowNewLeadModal(false)} />
      )}

      {showImportModal && (
        <ImportLeadsModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          campaigns={campaigns}
          onSelectCampaign={(id) => setSelectedCampaignId(id)}
        />
      )}

      {fieldsModalCampaignId !== null && (
        <CampaignFieldsModal
          campaignId={fieldsModalCampaignId}
          onClose={() => setFieldsModalCampaignId(null)}
        />
      )}
    </div>
  );
};

export default CampaignsPage;
