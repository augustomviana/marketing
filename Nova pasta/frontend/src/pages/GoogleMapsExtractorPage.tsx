//frontend/src/pages/GoogleMapsExtractorPage.tsx

/**
 * =============================================================================
 * ✅ GoogleMapsExtractorPage.tsx (com botão de exclusão lógica e layout ajustado)
 * -------------------------------------------------------------------------------
 * Refatorado:
 * - Botão de exclusão lógica ("Excluir") ao lado de cada extração.
 * - Consome endpoint DELETE /api/gmap-extractions/:id.
 * - Extrações excluídas somem da listagem após exclusão.
 * - Mensagens de erro e sucesso mantidas.
 * - Não permite exclusão de extração já CANCELADA/FINALIZADA.
 * - Layout do container e formulário ajustado para ocupar toda largura e distribuir horizontalmente os elementos.
 * - Mantido todo o restante da lógica e estrutura legada.
 * =============================================================================
 */

import React, { useEffect, useState } from "react";
import { MapPin, Loader2, Trash2 } from "lucide-react";
import ExtractionLeadsModal from "@/components/ExtractionLeadsModal";
import ExtractionDetailsModal from "@/components/ExtractionDetailsModal";
import ImportToCampaignModal from "@/components/GMap/ImportToCampaignModal";
import { io, Socket } from "socket.io-client";

interface Extraction {
  id: string;
  searchTerm: string;
  status: "PENDING" | "RUNNING" | "FINISHED" | "FAILED" | "CANCELLED";
  startedAt: string | null;
  finishedAt: string | null;
  erroMsg: string | null;
  totalLeads: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null; // <- importante para não listar excluídas
}

interface QuotaInfo {
  activeExtractions: number;
  maxExtractions: number;
  leadsToday: number;
  maxLeadsPerDay: number;
  isBlocked: boolean;
  blockReason?: string | null;
}

export default function GoogleMapsExtractorPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [extractions, setExtractions] = useState<Extraction[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);

  const [selectedExtractionId, setSelectedExtractionId] = useState<string | null>(null);
  const [detailsExtractionId, setDetailsExtractionId] = useState<string | null>(null);
  const [importExtractionId, setImportExtractionId] = useState<string | null>(null);

  const [importLeads, setImportLeads] = useState<any[]>([]); // ✅ Leads carregados dinamicamente para importação

  const [socket, setSocket] = useState<Socket | null>(null);

  // ✅ NOVO: id da extração sendo excluída (exibe loading individual)
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchQuota = async () => {
    try {
      const resp = await fetch("/api/gmap-extractions/quota", {
        headers: { Authorization: "Bearer " + localStorage.getItem("jwtToken") }
      });
      if (!resp.ok) throw new Error("Falha ao buscar quotas");
      const data = await resp.json();
      setQuota(data);
    } catch {
      setQuota(null);
    }
  };

  // ✅ Filtra extrações removendo as logicamente deletadas (deletedAt)
  const filterExtractions = (list: Extraction[]) =>
    list.filter(ex => !ex.deletedAt);

  const fetchExtractions = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/gmap-extractions", {
        headers: { Authorization: "Bearer " + localStorage.getItem("jwtToken") }
      });
      if (!resp.ok) throw new Error(await resp.text());
      const data = await resp.json();
      setExtractions(filterExtractions(data.extractions || []));
      await fetchQuota();
    } catch (err: any) {
      setError("Erro ao buscar extrações: " + (err?.message ?? err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExtractions();
    const intervalId = setInterval(fetchExtractions, 8000);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("jwtToken") || "";
    const socketInstance = io("/", { auth: { token } });
    setSocket(socketInstance);

    socketInstance.on("gmap-extraction-status", (data: any) => {
      if (!data || !data.extractionId) return;
      setExtractions((prev) =>
        filterExtractions(
          prev.map((ex) =>
            ex.id === data.extractionId
              ? {
                  ...ex,
                  status: data.status || ex.status,
                  totalLeads: data.totalLeads !== undefined ? data.totalLeads : ex.totalLeads,
                }
              : ex
          )
        )
      );
      if (data.status === "CANCELLED") {
        setSuccess(`Extração ${data.extractionId} foi cancelada.`);
        fetchQuota();
      }
    });

    return () => socketInstance.disconnect();
  }, []);

  // 🔄 Carrega os leads da extração quando modal é aberto
  useEffect(() => {
    const fetchLeadsForImport = async () => {
      if (!importExtractionId) return;
      try {
        const resp = await fetch(`/api/gmap-extractions/${importExtractionId}/leads`, {
          headers: {
            Authorization: "Bearer " + localStorage.getItem("jwtToken"),
          },
        });
        if (!resp.ok) throw new Error("Erro ao buscar leads");
        const data = await resp.json();
        setImportLeads(data.leads || []);
      } catch (err) {
        console.error("Erro ao buscar leads para importação:", err);
        setImportLeads([]);
      }
    };

    fetchLeadsForImport();
  }, [importExtractionId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const resp = await fetch("/api/gmap-extractions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + localStorage.getItem("jwtToken"),
        },
        body: JSON.stringify({ searchTerm }),
      });
      const data = await resp.json();

      if (!resp.ok) {
        if (resp.status === 429) {
          setError(data.error || "Limite de uso excedido.");
          if (data.blockReason) setError((prev) => prev + ` Motivo: ${data.blockReason}`);
          return;
        }
        setError(data?.error || "Erro ao criar extração.");
        return;
      }
      setSuccess("Extração criada! Aguarde o processamento.");
      setSearchTerm("");
      fetchExtractions();
      fetchQuota();
    } catch (err: any) {
      setError("Erro ao submeter extração: " + (err?.message ?? err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelExtraction = async (extractionId: string) => {
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const resp = await fetch(`/api/gmap-extractions/${extractionId}/cancel`, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + localStorage.getItem("jwtToken"),
          "Content-Type": "application/json",
        },
      });
      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || "Erro ao cancelar extração");
      }
      setSuccess("Extração cancelada com sucesso.");
      fetchExtractions();
      fetchQuota();
    } catch (err: any) {
      setError("Erro ao cancelar extração: " + (err.message || err));
    } finally {
      setSubmitting(false);
    }
  };

  /**
   * =============================================================================
   * ✅ NOVO: Exclusão lógica (soft delete) de uma extração de GMap
   * -----------------------------------------------------------------------------
   * - Usa DELETE /api/gmap-extractions/:id
   * - Remove extração da lista ao excluir (não altera código legado)
   * =============================================================================
   */
  const handleDeleteExtraction = async (extractionId: string) => {
    if (!window.confirm("Tem certeza que deseja excluir esta extração? Esta ação não pode ser desfeita.")) return;
    setDeletingId(extractionId);
    setError(null);
    setSuccess(null);

    try {
      const resp = await fetch(`/api/gmap-extractions/${extractionId}`, {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + localStorage.getItem("jwtToken"),
        },
      });
      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || "Erro ao excluir extração");
      }
      setSuccess("Extração excluída com sucesso.");
      fetchExtractions();
      fetchQuota();
    } catch (err: any) {
      setError("Erro ao excluir extração: " + (err.message || err));
    } finally {
      setDeletingId(null);
    }
  };

  function getStatusText(status: Extraction["status"]) {
    switch (status) {
      case "PENDING": return "Aguardando";
      case "RUNNING": return "Rodando";
      case "FINISHED": return "Concluído";
      case "FAILED": return "Erro";
      case "CANCELLED": return "Cancelado";
      default: return status;
    }
  }

  return (
    <div className="p-6 md:p-10 w-full min-h-screen flex flex-col bg-gray-50">

      {/* Quota */}
      {quota && (
        <div className={`mb-4 p-3 rounded shadow-sm ${quota.isBlocked ? "bg-red-100 text-red-900" : "bg-yellow-100 text-yellow-900"}`}>
          <p><strong>Quota atual:</strong> {quota.activeExtractions} / {quota.maxExtractions}</p>
          <p><strong>Leads hoje:</strong> {quota.leadsToday} / {quota.maxLeadsPerDay}</p>
          {quota.isBlocked && quota.blockReason && <p className="font-bold mt-2">Bloqueado: {quota.blockReason}</p>}
        </div>
      )}

      <h1 className="text-2xl font-bold mb-6 flex items-center gap-2 w-full max-w-5xl">
        <MapPin className="inline-block" /> Extrator Maps
      </h1>

      {/* Busca */}
      <form onSubmit={handleSubmit} className="flex flex-row items-center gap-4 mb-8 w-full" style={{ maxWidth: '100%' }}>
        <input
          type="text"
          className="flex-grow border border-gray-300 rounded-xl px-4 py-2"
          placeholder="Digite o termo de busca (ex: pizzaria curitiba)"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          required
          minLength={3}
          disabled={submitting || (quota?.isBlocked ?? false)}
        />
        <button
          type="submit"
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-6 py-2 font-semibold disabled:opacity-50"
          disabled={submitting || searchTerm.length < 3 || (quota?.isBlocked ?? false)}
        >
          {submitting ? <Loader2 className="animate-spin w-5 h-5" /> : "Iniciar Extração"}
        </button>
      </form>

      {error && <div className="bg-red-100 text-red-800 rounded px-4 py-2 mb-4 max-w-5xl">{error}</div>}
      {success && <div className="bg-green-100 text-green-800 rounded px-4 py-2 mb-4 max-w-5xl">{success}</div>}

      <div className="bg-white rounded-xl shadow p-4 w-full overflow-auto" style={{ maxWidth: '100%' }}>

        <h2 className="text-lg font-semibold mb-3">Extrações anteriores</h2>
        {loading ? <div className="flex items-center gap-2"><Loader2 className="animate-spin" /> Carregando...</div> : (
          <table className="w-full text-sm border-separate border-spacing-y-2 min-w-[600px]">
            <thead>
              <tr className="text-left text-gray-600">
                <th>Termo</th>
                <th>Status</th>
                <th>Leads</th>
                <th>Data</th>
                <th colSpan={4}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {extractions.map((ex) => (
                <tr key={ex.id} className="bg-gray-50 hover:bg-blue-50 transition">
                  <td>{ex.searchTerm}</td>
                  <td className="font-semibold text-sm">
                    <span className={
                      ex.status === "FAILED" ? "text-red-600" :
                      ex.status === "FINISHED" ? "text-green-600" :
                      ex.status === "RUNNING" ? "text-blue-600" :
                      ex.status === "CANCELLED" ? "text-yellow-600" :
                      "text-gray-600"
                    }>
                      {getStatusText(ex.status)}
                    </span>
                  </td>
                  <td>{ex.totalLeads ?? "-"}</td>
                  <td>{new Date(ex.createdAt).toLocaleString("pt-BR")}</td>
                  <td>
                    <button className="text-blue-700 underline ml-1" onClick={() => setSelectedExtractionId(ex.id)}>
                      Ver Leads
                    </button>
                  </td>
                  <td>
                    {ex.status === "FINISHED" && (
                      <button className="text-green-700 underline ml-2" onClick={() => setImportExtractionId(ex.id)}>
                        Importar para Campanha
                      </button>
                    )}
                  </td>
                  <td>
                    <button className="text-indigo-600 underline ml-2" onClick={() => setDetailsExtractionId(ex.id)}>
                      Ver Detalhes
                    </button>
                  </td>
                  {/* =========================================================== */}
                  {/* ✅ Botão de Exclusão lógica */}
                  {/* Só mostra se a extração não está CANCELADA ou já FINALIZADA */}
                  <td>
                    {(ex.status !== "RUNNING") && !deletingId && (
                      <button
                        className="text-red-700 flex items-center gap-1 ml-2 hover:text-red-900"
                        title="Excluir extração"
                        onClick={() => handleDeleteExtraction(ex.id)}
                        disabled={deletingId !== null}
                      >
                        <Trash2 className="w-4 h-4" /> Excluir
                      </button>
                    )}
                    {/* Loader de exclusão */}
                    {deletingId === ex.id && (
                      <span className="text-red-700 ml-2 flex items-center gap-1">
                        <Loader2 className="animate-spin w-4 h-4" /> Excluindo...
                      </span>
                    )}
                  </td>
                  {/* =========================================================== */}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedExtractionId && (
        <ExtractionLeadsModal
          extractionId={selectedExtractionId}
          open={!!selectedExtractionId}
          onClose={() => setSelectedExtractionId(null)}
        />
      )}

      {detailsExtractionId && (
        <ExtractionDetailsModal
          extractionId={detailsExtractionId}
          open={!!detailsExtractionId}
          onClose={() => setDetailsExtractionId(null)}
        />
      )}

      {importExtractionId && (
        <ImportToCampaignModal
          extractionId={importExtractionId}
          open={!!importExtractionId}
          onClose={() => setImportExtractionId(null)}
          leads={importLeads}
        />
      )}
    </div>
  );
}
