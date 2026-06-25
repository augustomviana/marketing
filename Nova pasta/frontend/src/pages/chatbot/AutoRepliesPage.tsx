// frontend/src/pages/chatbot/AutoRepliesPage.tsx

/**
 * AutoRepliesPage.tsx
 * ----------------------------------------------------------------
 * Página de Respostas Automáticas (Chatbot v2) — Produção Refinada
 * - Lógica REST: listagem, busca, filtro, cadastro (POST), edição (PATCH), exclusão (DELETE)
 * - Autenticação: envia JWT no header Authorization
 * - Integração plug & play do AutoReplyModal (abrir/fechar, refetch, pre-fill para edição)
 * - Layout idêntico ao print do usuário: cards horizontais, info separada
 * - Formato de data em pt-BR
 * - Feedback visual: carregando, erro, vazio, ações em tempo real
 * - Comentários detalhados, responsividade, código limpo
 * ----------------------------------------------------------------
 */

import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, Plus } from "lucide-react";
import axios from "axios";
import { AutoReplyModal } from "./AutoReplyModal";

interface AutoReply {
  id: string;
  trigger: string;
  response: string;
  status: "ativa" | "inativa";
  createdAt: string;
  type: "fixa" | "ia";
  usedCount: number;
}

const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3333";

const AutoRepliesPage: React.FC = () => {
  // Lista de respostas
  const [replies, setReplies] = useState<AutoReply[]>([]);
  // Busca e filtro
  const [search, setSearch] = useState("");
  const [onlyActive, setOnlyActive] = useState(true);
  // Estados de UI
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Modal e edição
  const [showModal, setShowModal] = useState(false);
  const [editingReply, setEditingReply] = useState<AutoReply | null>(null);

  /**
   * Retorna header Authorization com JWT
   */
  const getAuthHeader = () => {
    const token = localStorage.getItem("jwtToken");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  /**
   * Faz fetch das respostas automáticas
   */
  const fetchReplies = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API_URL}/api/auto-replies`, {
        headers: { ...getAuthHeader() },
      });
      setReplies(res.data.data || []);
    } catch {
      setError("Erro ao buscar respostas automáticas.");
      setReplies([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReplies();
  }, []);

  /**
   * Exclui uma resposta
   */
  const handleDelete = async (id: string) => {
    if (!window.confirm("Deseja realmente excluir esta resposta?")) return;
    try {
      await axios.delete(`${API_URL}/api/auto-replies/${id}`, {
        headers: { ...getAuthHeader() },
      });
      setReplies((prev) => prev.filter((r) => r.id !== id));
    } catch {
      alert("Erro ao excluir resposta.");
    }
  };

  /** Abre modal de criação */
  const handleOpenCreate = () => {
    setEditingReply(null);
    setShowModal(true);
  };

  /** Abre modal de edição */
  const handleOpenEdit = (reply: AutoReply) => {
    setEditingReply(reply);
    setShowModal(true);
  };

  /** Lista filtrada por busca/status */
  const filtered = replies.filter((r) => {
    if (onlyActive && r.status !== "ativa") return false;
    if (
      search.trim() &&
      !(
        r.trigger.toLowerCase().includes(search.toLowerCase()) ||
        r.response.toLowerCase().includes(search.toLowerCase())
      )
    )
      return false;
    return true;
  });

  return (
    <div className="bg-[#fafbfc] min-h-screen py-4 px-2">
      <div className="max-w-6xl mx-auto w-full">
        {/* Breadcrumb */}
        <div className="flex items-center text-xs text-[#9ba0a6] mb-1 mt-3">
          <span>Dashboard</span>
          <span className="mx-1">&gt;</span>
          <span>Chatbot</span>
          <span className="mx-1">&gt;</span>
          <span className="font-semibold text-black">
            Respostas Automáticas
          </span>
        </div>

        {/* Cabeçalho */}
        <div className="flex items-end justify-between gap-2 mt-2 mb-2">
          <div>
            <h1 className="text-2xl font-bold text-[#212529] mb-1 leading-tight">
              Respostas Automáticas
            </h1>
            <p className="text-sm text-[#8e9298] mb-0 leading-none">
              Configure respostas automáticas para palavras‑chave
            </p>
          </div>
          <Button
            size="sm"
            className="bg-[#2552e0] hover:bg-[#1843b0] text-white font-semibold flex items-center gap-1 px-3 py-2 rounded"
            onClick={handleOpenCreate}
          >
            <Plus className="w-4 h-4" /> Nova Resposta
          </Button>
        </div>

        {/* Modal de criação/edição */}
        <AutoReplyModal
          open={showModal}
          onClose={() => {
            setShowModal(false);
            setEditingReply(null);
          }}
          onCreated={() => {
            fetchReplies();
            setEditingReply(null);
          }}
          initialData={editingReply || undefined}
        />

        {/* Busca & Filtro */}
        <div className="flex gap-2 items-center mb-4">
          <Input
            className="border rounded bg-white shadow-none text-base w-full max-w-3xl"
            placeholder="Buscar por gatilho ou resposta..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button
            variant={onlyActive ? "default" : "outline"}
            size="sm"
            className={`ml-1 border ${
              onlyActive ? "bg-[#f3f8fe] text-[#2552e0]" : ""
            }`}
            onClick={() => setOnlyActive((v) => !v)}
          >
            Apenas Ativas
          </Button>
        </div>

        {/* Erro geral */}
        {error && (
          <div className="text-red-600 bg-white border border-red-100 rounded px-4 py-2 mb-4">
            {error}
          </div>
        )}

        {/* Lista */}
        <div className="flex flex-col gap-2">
          {loading ? (
            <div className="text-[#8e9298] px-2 py-10">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="text-[#8e9298] px-2 py-10">
              Nenhuma resposta automática encontrada.
            </div>
          ) : (
            filtered.map((r) => (
              <div
                key={r.id}
                className="w-full flex items-center gap-4 bg-white border border-[#e5e8ec] rounded-lg px-5 py-3"
                style={{ minHeight: 68 }}
              >
                {/* Palavra‑chave + status */}
                <div className="flex flex-col min-w-[180px]">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-[#212529] text-base leading-none">
                      “{r.trigger}”
                    </span>
                    <span
                      className={`ml-2 text-[10px] px-2 py-[1px] rounded-[4px] font-semibold border ${
                        r.status === "ativa"
                          ? "bg-[#eaf9ef] text-[#23925e] border-[#b8eed2]"
                          : "bg-[#f6f7f8] text-[#8e9298] border-[#e7e7e7]"
                      }`}
                    >
                      {r.status === "ativa" ? "Ativa" : "Inativa"}
                    </span>
                  </div>
                </div>
                {/* Resposta + data */}
                <div className="flex-1 ml-6 text-sm text-[#212529] leading-normal">
                  {r.response}
                  <div className="mt-1 text-xs text-[#9ba0a6]">
                    Criada em{" "}
                    {new Date(r.createdAt).toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}
                  </div>
                </div>
                {/* Ações */}
                <div className="flex flex-col items-end gap-2 ml-2">
                  <div className="flex gap-1">
                    <button
                      className="hover:bg-[#f4f6f8] rounded p-1"
                      title="Editar"
                      onClick={() => handleOpenEdit(r)}
                    >
                      <Pencil className="w-4 h-4 text-[#959ba4]" />
                    </button>
                    <button
                      className="hover:bg-[#fbe7e9] rounded p-1"
                      title="Excluir"
                      onClick={() => handleDelete(r.id)}
                    >
                      <Trash2 className="w-4 h-4 text-[#df4443]" />
                    </button>
                  </div>
                  <span className="text-xs text-[#9ba0a6] mt-1">
                    Usada {r.usedCount} vez{r.usedCount !== 1 ? "es" : ""}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default AutoRepliesPage;
