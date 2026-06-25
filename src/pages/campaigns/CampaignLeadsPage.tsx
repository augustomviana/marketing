// frontend/src/pages/campaigns/CampaignLeadsPage.tsx

/**
 * =============================================================================
 * ✅ CampaignLeadsPage — Lista e Ações sobre Leads de uma Campanha
 * -----------------------------------------------------------------------------
 * OBJETIVO DO ARQUIVO
 * - Exibir uma lista paginada de leads de uma campanha específica.
 * - Permitir BUSCA (nome/whatsapp), filtro por STATUS e paginação.
 * - Permitir INATIVAR/REATIVAR (toggle opt_out) e EXCLUIR (hard delete) cada lead.
 * - Integrar com os serviços REST já previstos:
 *     - GET    /api/campaigns/:id/leads
 *     - PATCH  /api/campaigns/leads/:leadId/opt-out  (body: { opt_out: boolean })
 *     - DELETE /api/campaigns/leads/:leadId
 *
 * PONTOS-CHAVE DE UX
 * - Botões claros "Inativar/Reativar" e "Excluir" por linha, com confirmação.
 * - Feedback visual (loading, vazio, erro) e toasts de sucesso/erro.
 * - Controles de busca e filtro responsivos, com debounce para performance.
 *
 * DEPENDÊNCIAS DO PROJETO
 * - react-router-dom (useParams, useNavigate)
 * - react-hot-toast
 * - Tailwind CSS para estilos utilitários
 * - campaignApiService.ts com:
 *     fetchCampaignLeads, setLeadOptOut, deleteCampaignLead
 * =============================================================================
 */

import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  fetchCampaignLeads,
  setLeadOptOut,
  deleteCampaignLead,
} from "@/services/campaignApiService";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  RefreshCcw,
  Search,
  X,
  Trash2,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";

// -------------------- Tipagens locais --------------------
type Lead = {
  id: number;
  nome: string;
  whatsapp?: string | null;
  status: string;
  opt_out: boolean;
  created_at?: string;
  // quaisquer outros campos retornados pelo backend…
};

type LeadsResponse = {
  success: boolean;
  items: Lead[];
  total: number;
  page: number;
  pageSize: number;
  // ✅ backend pode retornar dados da campanha para exibir no header
  campaign?: {
    id: number;
    nome?: string;
    name?: string;
  };
};

// -------------------- Util: debounce simples --------------------
function useDebouncedValue<T>(value: T, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// -------------------- Constantes de filtro --------------------
const STATUS_OPTIONS = [
  "Todos",
  "Entrada",
  "Reconhecimento",
  "Negociação",
  "Decisão",
  "Fechamento",
];

// ======================================================================
// Componente principal
// ======================================================================
const CampaignLeadsPage: React.FC = () => {
  const navigate = useNavigate();
  const { id: campaignIdParam } = useParams(); // vem da rota /campaigns/:id/leads
  const campaignId = Number(campaignIdParam);

  // Estado da tabela/listagem
  const [items, setItems] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1); // página atual (1-based)
  const [pageSize, setPageSize] = useState(25); // itens por página

  // Filtros
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("Todos");

  // Controle de UI
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Nome da campanha (para o header)
  const [campaignName, setCampaignName] = useState<string>("");

  // Debounce pra busca (evitar requisição a cada keypress)
  const debouncedSearch = useDebouncedValue(search, 450);

  // Texto de paginação resumido
  const pageInfo = useMemo(() => {
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, total);
    return `${from}-${to} de ${total}`;
  }, [page, pageSize, total]);

  // -------------------- Carregar leads --------------------
  const load = async () => {
    if (!Number.isFinite(campaignId)) {
      setError("ID de campanha inválido");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res: LeadsResponse = await fetchCampaignLeads(campaignId, {
        page,
        pageSize,
        search: debouncedSearch || undefined,
        status: status && status !== "Todos" ? status : undefined,
      });

      setItems(res.items || []);
      setTotal(res.total || 0);

      // ✅ Atualiza nome da campanha (se backend enviar)
      setCampaignName(res.campaign?.nome || res.campaign?.name || "");
    } catch (err: any) {
      console.error("[CampaignLeadsPage] Erro ao carregar leads:", err);
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Falha ao carregar os leads.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // dispara ao entrar na página e sempre que page/pageSize/filters mudarem
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, debouncedSearch, status, campaignId]);

  // -------------------- Ações por linha --------------------
  const confirmAndToggleOptOut = async (lead: Lead) => {
    const next = !lead.opt_out;
    const label = next ? "inativar este lead?" : "reativar este lead?";
    if (
      !confirm(
        `Tem certeza que deseja ${label}\n• ${lead.nome} (${lead.whatsapp || "sem whatsapp"})`
      )
    ) {
      return;
    }
    try {
      await setLeadOptOut(lead.id, next);
      toast.success(next ? "Lead inativado." : "Lead reativado.");
      await load();
    } catch (err: any) {
      console.error("[CampaignLeadsPage] Erro ao atualizar opt-out:", err);
      const msg = err?.response?.data?.error || "Erro ao atualizar lead.";
      toast.error(msg);
    }
  };

  const confirmAndDelete = async (lead: Lead) => {
    if (
      !confirm(
        `Excluir definitivamente este lead? Essa ação não pode ser desfeita.\n• ${lead.nome} (${lead.whatsapp || "sem whatsapp"})`
      )
    ) {
      return;
    }
    try {
      await deleteCampaignLead(lead.id);
      toast.success("Lead excluído com sucesso.");
      // Se a página ficou sem itens, volta uma página (quando possível)
      if (items.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await load();
      }
    } catch (err: any) {
      console.error("[CampaignLeadsPage] Erro ao excluir lead:", err);
      const msg = err?.response?.data?.error || "Erro ao excluir lead.";
      toast.error(msg);
    }
  };

  // -------------------- Render helpers --------------------
  const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
    const map: Record<string, string> = {
      Entrada: "bg-gray-100 text-gray-700",
      Reconhecimento: "bg-yellow-100 text-yellow-800",
      Negociação: "bg-blue-100 text-blue-800",
      Decisão: "bg-purple-100 text-purple-800",
      Fechamento: "bg-green-100 text-green-800",
    };
    const klass = map[value] || "bg-gray-100 text-gray-700";
    return (
      <span className={`px-2 py-1 text-xs font-semibold rounded ${klass}`}>
        {value}
      </span>
    );
  };

  // -------------------- UI --------------------
  return (
    <div className="p-6 md:p-8 bg-[#EFF3F7] min-h-screen">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
          Voltar
        </button>
        <h1 className="text-2xl md:text-3xl font-bold">
          Leads da Campanha{campaignName ? ` — ${campaignName}` : ""}
        </h1>
      </div>

      {/* Card de filtros/ações */}
      <div className="bg-white rounded-xl shadow px-4 md:px-6 py-4 mb-6">
        <div className="flex flex-col md:flex-row md:items-end gap-3">
          {/* Busca */}
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Buscar</label>
            <div className="relative">
              <input
                value={search}
                onChange={(e) => {
                  setPage(1); // reset página quando filtro muda
                  setSearch(e.target.value);
                }}
                placeholder="Nome ou WhatsApp…"
                className="w-full border rounded-lg pl-9 pr-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Search
                size={16}
                className="absolute left-3 top-2.5 text-gray-400 pointer-events-none"
              />
              {search && (
                <button
                  className="absolute right-2 top-2 text-gray-400 hover:text-gray-600"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Dica: digite parte do nome ou do número.
            </p>
          </div>

          {/* Status */}
          <div className="w-full md:w-64">
            <label className="block text-sm font-medium mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Atualizar */}
          <div className="md:ml-auto">
            <button
              onClick={load}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm hover:bg-gray-50"
              title="Recarregar lista"
            >
              <RefreshCcw size={16} />
              Atualizar
            </button>
          </div>
        </div>
      </div>

      {/* Tabela/Lista */}
      <div className="bg-white rounded-xl shadow overflow-hidden">
        {/* Header da tabela */}
        <div className="grid grid-cols-12 gap-3 px-4 md:px-6 py-3 text-xs font-semibold text-gray-500 border-b">
          <div className="col-span-4 md:col-span-4">Lead</div>
          <div className="col-span-3 md:col-span-3">WhatsApp</div>
          <div className="col-span-2 md:col-span-2">Status</div>
          <div className="col-span-1 md:col-span-1 text-center">Ativo</div>
          <div className="col-span-2 md:col-span-2 text-right">Ações</div>
        </div>

        {/* Estados de carregamento/erro/vazio */}
        {loading ? (
          <div className="py-12 text-center text-gray-500">
            Carregando leads…
          </div>
        ) : error ? (
          <div className="py-12 text-center text-red-500">{error}</div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-gray-400">
            Nenhum lead encontrado para os filtros atuais.
          </div>
        ) : (
          <>
            {/* Linhas */}
            <ul className="divide-y">
              {items.map((lead) => (
                <li
                  key={lead.id}
                  className="grid grid-cols-12 gap-3 px-4 md:px-6 py-3 items-center hover:bg-gray-50"
                >
                  <div className="col-span-4 md:col-span-4">
                    <div className="font-medium text-sm">{lead.nome}</div>
                    {lead.created_at && (
                      <div className="text-xs text-gray-400">
                        Criado em{" "}
                        {new Date(lead.created_at).toLocaleString("pt-BR")}
                      </div>
                    )}
                  </div>

                  <div className="col-span-3 md:col-span-3 text-sm">
                    {lead.whatsapp || (
                      <span className="text-gray-400">—</span>
                    )}
                  </div>

                  <div className="col-span-2 md:col-span-2">
                    <StatusBadge value={lead.status} />
                  </div>

                  <div className="col-span-1 md:col-span-1 text-center">
                    {/* Indicador simples de ativo/inativo (opt_out invertido) */}
                    {lead.opt_out ? (
                      <span className="text-xs inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-red-700">
                        Inativo
                      </span>
                    ) : (
                      <span className="text-xs inline-flex items-center gap-1 px-2 py-1 rounded bg-green-50 text-green-700">
                        Ativo
                      </span>
                    )}
                  </div>

                  <div className="col-span-2 md:col-span-2">
                    <div className="flex justify-end gap-2">
                      {/* Toggle opt_out */}
                      <button
                        onClick={() => confirmAndToggleOptOut(lead)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border text-xs hover:bg-gray-50"
                        title={lead.opt_out ? "Reativar lead" : "Inativar lead"}
                      >
                        {lead.opt_out ? (
                          <ToggleRight size={16} />
                        ) : (
                          <ToggleLeft size={16} />
                        )}
                        {lead.opt_out ? "Reativar" : "Inativar"}
                      </button>

                      {/* Excluir */}
                      <button
                        onClick={() => confirmAndDelete(lead)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 text-red-600 text-xs hover:bg-red-50"
                        title="Excluir lead"
                      >
                        <Trash2 size={16} />
                        Excluir
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Rodapé de paginação */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-4 md:px-6 py-3 border-t">
              <div className="text-sm text-gray-600">{pageInfo}</div>
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">
                  Itens por página:
                </label>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPage(1);
                    setPageSize(Number(e.target.value));
                  }}
                  className="border rounded px-2 py-1 text-sm"
                >
                  {[10, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2 ml-4">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 border rounded text-sm disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <span className="text-sm">
                    Página {page} de {Math.max(1, Math.ceil(total / pageSize))}
                  </span>
                  <button
                    disabled={page >= Math.ceil(total / pageSize)}
                    onClick={() =>
                      setPage((p) =>
                        Math.min(Math.ceil(total / pageSize), p + 1)
                      )
                    }
                    className="px-3 py-1 border rounded text-sm disabled:opacity-50"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CampaignLeadsPage;
