// frontend/src/pages/campaigns/CampaignKnowledgePage.tsx

/**
 * =============================================================================
 * CampaignKnowledgePage.tsx
 * -----------------------------------------------------------------------------
 * Página "Base de Conhecimento" por Campanha
 *
 * OBJETIVO:
 * - Exibir e gerenciar todos os documentos RAG anexados à campanha.
 * - Permitir upload de novos arquivos (PDF, DOCX, XLSX, TXT, MD).
 * - Mostrar status da indexação/vetorização RAG.
 * - Permitir download, exclusão e reindexação.
 * - Atualizar status automaticamente enquanto houver docs pendentes.
 *
 * ESTRUTURA:
 * - Tabela: Nome do Documento | Tipo | Status | Ações
 * - Botão de upload (abre modal/input)
 * - Barra de status geral + botão Reindexar
 * - Retorna à página de campanhas
 *
 * NOTAS:
 * - Serviços consumidos: listCampaignFiles, deleteCampaignFile, uploadCampaignFiles, getCampaignRagStatus, reindexCampaignRag
 * - Interface robusta, pronta para produção, altamente comentada.
 * - Ajustes deste commit:
 *   • setStatus agora usa o objeto retornado direto do service (sem .status).
 *   • Pequeno delay após upload/reindex para evitar cache/replicação atrasada antes do reload.
 *   • Polling simplificado com cleanup correto e refresh ao focar a aba/janela.
 * =============================================================================
 */

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  listCampaignFiles,
  deleteCampaignFile,
  uploadCampaignFiles,
  getCampaignRagStatus,
  reindexCampaignRag,
} from "@/services/campaignApiService";
import { Download, Trash, Loader2, Upload, RefreshCcw, ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";

interface FileDoc {
  id: string;
  sourceName: string;
  sourceType: string;
  status: "PENDING" | "VECTORIZED" | "ERROR";
  createdAt?: string;
}

interface RagStatus {
  totalDocs: number;
  indexedDocs: number;
  pendingDocs: number;
  lastError: string | null;
}

export default function CampaignKnowledgePage() {
  // ===================== Configuração Inicial ===========================
  const { id: campaignId } = useParams<{ id: string }>();
  const [files, setFiles] = useState<FileDoc[]>([]);
  const [status, setStatus] = useState<RagStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const navigate = useNavigate();

  // Helper: pequeno sleep para dar tempo a cache/CDN/replicação antes de recarregar
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  // ====================== Busca arquivos e status ========================
  const loadAll = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    try {
      // Os services já fazem "cache bust" com _ts (ver campaignApiService.ts)
      const filesRes = await listCampaignFiles(Number(campaignId));
      setFiles(filesRes ?? []);

      // FIX: o service agora retorna o objeto status diretamente
      const statusRes = await getCampaignRagStatus(Number(campaignId));
      setStatus(statusRes ?? null);
    } catch (err: any) {
      toast.error("Erro ao carregar documentos ou status.");
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  // Primeira carga + refresh ao focar a aba (evita precisar de F5 manual)
  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const onFocus = () => {
      // ao voltar o foco para a aba, atualiza estado (útil após vetorização no background)
      loadAll();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadAll]);

  // ====================== Atualização automática (polling) ===============
  useEffect(() => {
    if (status?.pendingDocs && status.pendingDocs > 0) {
      const id = setInterval(() => {
        loadAll();
      }, 15000); // 15s enquanto houver pendentes
      return () => clearInterval(id);
    }
    // sem pendentes: não cria/ mantém polling
    return;
  }, [status?.pendingDocs, loadAll]);

  // ======================= Upload de Documentos ==========================
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected || !selected.length) return;
    setUploading(true);
    try {
      await uploadCampaignFiles(Number(campaignId), selected);
      toast.success("Arquivo(s) enviado(s) com sucesso.");
      // Pequeno delay para evitar retorno de cache antes de recarregar
      await sleep(400);
      await loadAll();
    } catch (err: any) {
      toast.error("Falha ao enviar arquivo.");
    } finally {
      setUploading(false);
      // zera o input para permitir reupload do mesmo arquivo se necessário
      e.target.value = "";
    }
  };

  // ======================= Exclusão de Arquivo ===========================
  const handleDelete = async (fileId: string) => {
    if (!window.confirm("Deseja realmente excluir este documento?")) return;
    try {
      await deleteCampaignFile(Number(campaignId), fileId);
      toast.success("Documento removido.");
      await loadAll();
    } catch (err: any) {
      toast.error("Erro ao excluir.");
    }
  };

  // ======================= Download de Arquivo ===========================
  const handleDownload = async (file: FileDoc) => {
    try {
      // Supondo que haja uma rota de download padrão:
      const url = `/api/campaigns/${campaignId}/files/${file.id}/download`;
      window.open(url, "_blank");
    } catch {
      toast.error("Download indisponível.");
    }
  };

  // ======================== Reindexação Manual ===========================
  const handleReindex = async () => {
    setReindexing(true);
    try {
      await reindexCampaignRag(Number(campaignId));
      toast.success("Reindexação iniciada.");
      // Pequeno delay antes de recarregar para refletir o novo estado
      await sleep(400);
      await loadAll();
    } catch {
      toast.error("Falha ao reindexar.");
    } finally {
      setReindexing(false);
    }
  };

  // =========================== Renderização ==============================
  return (
    <div className="p-8 bg-[#f6f9fc] min-h-screen">
      {/* Cabeçalho e navegação */}
      <div className="mb-4 flex items-center gap-3">
        <button
          onClick={() => navigate("/campaigns")}
          className="flex items-center text-blue-600 hover:underline text-sm"
        >
          <ArrowLeft size={16} className="mr-1" />
          Voltar para campanhas
        </button>
      </div>

      <h1 className="text-2xl font-bold mb-3">Base de Conhecimento da Campanha</h1>
      <div className="mb-4 text-gray-600">
        <b>ID da Campanha:</b> {campaignId}
      </div>

      {/* Barra de status */}
      <div className="flex items-center gap-6 mb-6">
        <div className="flex items-center gap-2 text-sm">
          <b>Status:</b>
          {loading ? (
            <Loader2 className="animate-spin w-4 h-4" />
          ) : status ? (
            <>
              <span>
                {status.indexedDocs}/{status.totalDocs} indexados
                {status.pendingDocs > 0 && (
                  <span className="ml-2 text-yellow-700 font-semibold">
                    | pendentes: {status.pendingDocs}
                  </span>
                )}
              </span>
              {status.lastError && (
                <span className="ml-4 text-red-600" title={status.lastError}>
                  Último erro: {status.lastError.slice(0, 48)}...
                </span>
              )}
            </>
          ) : (
            "Sem dados"
          )}
        </div>
        {/* Botão de reindexação */}
        <button
          onClick={handleReindex}
          disabled={reindexing || loading}
          className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded text-gray-800 text-xs"
        >
          <RefreshCcw size={14} className={reindexing ? "animate-spin" : ""} />
          {reindexing ? "Reindexando..." : "Reindexar"}
        </button>
      </div>

      {/* Upload de arquivos */}
      <div className="mb-4">
        <label
          htmlFor="knowledge-upload"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded cursor-pointer hover:bg-blue-700 text-sm"
        >
          <Upload size={18} />
          {uploading ? "Enviando..." : "Upload Documentos"}
        </label>
        <input
          id="knowledge-upload"
          type="file"
          multiple
          accept=".pdf,.docx,.xlsx,.txt,.md"
          onChange={handleUpload}
          className="hidden"
          disabled={uploading}
        />
      </div>

      {/* Tabela de arquivos */}
      <div className="bg-white rounded-xl shadow p-5">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-gray-600">
              <th className="py-2 text-left">Nome do Documento</th>
              <th className="py-2 text-left">Tipo</th>
              <th className="py-2 text-left">Status</th>
              <th className="py-2 text-left">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="text-center py-8 text-gray-400">
                  <Loader2 className="animate-spin inline w-5 h-5" /> Carregando...
                </td>
              </tr>
            ) : files.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center py-8 text-gray-400">
                  Nenhum documento anexado à campanha.
                </td>
              </tr>
            ) : (
              files.map((file) => (
                <tr key={file.id} className="border-b hover:bg-gray-50">
                  <td className="py-2">{file.sourceName}</td>
                  <td className="py-2">{file.sourceType}</td>
                  <td className="py-2">
                    {file.status === "VECTORIZED" ? (
                      <span className="text-green-600 font-semibold">Indexado</span>
                    ) : file.status === "PENDING" ? (
                      <span className="text-yellow-600 font-semibold">Pendente</span>
                    ) : (
                      <span className="text-red-600 font-semibold">Erro</span>
                    )}
                  </td>
                  <td className="flex gap-2 py-2">
                    <button
                      onClick={() => handleDownload(file)}
                      className="text-blue-600 hover:underline flex items-center gap-1"
                      title="Baixar"
                    >
                      <Download size={16} />
                    </button>
                    <button
                      onClick={() => handleDelete(file.id)}
                      className="text-red-600 hover:underline flex items-center gap-1"
                      title="Excluir"
                    >
                      <Trash size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
