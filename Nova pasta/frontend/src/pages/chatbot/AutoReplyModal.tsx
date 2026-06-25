// frontend/src/pages/chatbot/AutoReplyModal.tsx

/**
 * AutoReplyModal.tsx
 * --------------------------------------------------------------------
 * Modal para cadastro e edição de Resposta Automática (Chatbot v2)
 * - Layout idêntico ao padrão SaaS corporate (conforme print)
 * - Suporte a criação (POST) e edição (PATCH) via mesma interface
 * - Validação mínima de campos
 * - Envia JWT no header Authorization
 * - Reset e limpeza de estado ao abrir/fechar
 * - Suporte a feedback de erro/sucesso
 * - Preenchimento de campos para edição via prop `initialData`
 * --------------------------------------------------------------------
 */

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

interface AutoReplyData {
  id: string;
  trigger: string;
  response: string;
  status: "ativa" | "inativa";
}

/**
 * Props do modal:
 * - open: controla visibilidade
 * - onClose: callback ao fechar/modal
 * - onCreated: callback após sucesso de criar ou editar (para refetch)
 * - initialData?: dados para edição (se presente, modo edição)
 */
interface Props {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
  initialData?: AutoReplyData;
}

const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3333";

/**
 * AutoReplyModal – Componente de modal para criar/editar resposta automática
 */
export const AutoReplyModal: React.FC<Props> = ({
  open,
  onClose,
  onCreated,
  initialData,
}) => {
  // Campos do formulário
  const [trigger, setTrigger] = useState("");
  const [response, setResponse] = useState("");
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Preenche ou limpa campos ao abrir o modal:
   * - Se initialData existe, preenche para edição
   * - Se não, limpa para criar novo
   */
  useEffect(() => {
    if (open) {
      if (initialData) {
        setTrigger(initialData.trigger);
        setResponse(initialData.response);
        setActive(initialData.status === "ativa");
      } else {
        setTrigger("");
        setResponse("");
        setActive(true);
      }
      setError(null);
    }
  }, [open, initialData]);

  // Não renderiza se modal fechado
  if (!open) return null;

  /**
   * Recupera header Authorization com JWT
   */
  const getAuthHeader = () => {
    const token = localStorage.getItem("jwtToken");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  /**
   * Submit do formulário:
   * - Se editing, faz PATCH em /api/auto-replies/:id
   * - Se criando, faz POST em /api/auto-replies
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validação simples
    if (!trigger.trim() || !response.trim()) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }

    setLoading(true);
    try {
      const url = initialData
        ? `${API_URL}/api/auto-replies/${initialData.id}`
        : `${API_URL}/api/auto-replies`;
      const method = initialData ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeader(),
        },
        body: JSON.stringify({
          trigger: trigger.trim(),
          response: response.trim(),
          status: active ? "ativa" : "inativa",
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json?.error || "Erro ao salvar resposta. Tente novamente.");
        return;
      }

      // Se sucesso, refetch e fecha modal
      if (onCreated) onCreated();
      onClose();
    } catch {
      setError("Erro ao salvar resposta. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/10"
      aria-modal="true"
      role="dialog"
    >
      <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-6 relative animate-fade-in">
        {/* Botão fechar */}
        <button
          className="absolute right-4 top-4 text-zinc-500 hover:text-zinc-900"
          onClick={onClose}
          aria-label="Fechar"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Título dinâmico */}
        <h2 className="font-bold text-lg mb-1">
          {initialData ? "Editar Resposta Automática" : "Nova Resposta Automática"}
        </h2>
        <div className="text-sm text-muted-foreground mb-4">
          {initialData
            ? "Ajuste os campos e salve para atualizar."
            : "Configure uma resposta automática para uma palavra‑chave específica."}
        </div>

        <form onSubmit={handleSubmit}>
          {/* Trigger */}
          <div className="mb-3">
            <label
              htmlFor="trigger-input"
              className="block text-sm font-semibold mb-1"
            >
              Palavra‑chave (Gatilho)
            </label>
            <input
              id="trigger-input"
              type="text"
              className="w-full border border-gray-300 rounded px-3 py-2 outline-none focus:border-primary"
              placeholder="Ex: olá, horário, preço…"
              value={trigger}
              maxLength={60}
              onChange={(e) => setTrigger(e.target.value)}
              required
            />
          </div>

          {/* Response */}
          <div className="mb-3">
            <label
              htmlFor="response-input"
              className="block text-sm font-semibold mb-1"
            >
              Resposta
            </label>
            <textarea
              id="response-input"
              className="w-full border border-gray-300 rounded px-3 py-2 h-24 resize-none outline-none focus:border-primary"
              placeholder="Digite a resposta automática…"
              value={response}
              maxLength={200}
              onChange={(e) => setResponse(e.target.value)}
              required
            />
          </div>

          {/* Checkbox Ativar */}
          <div className="flex items-center mb-4">
            <input
              id="active"
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="mr-2"
            />
            <label htmlFor="active" className="text-sm">
              Ativar resposta automática
            </label>
          </div>

          {/* Erro */}
          {error && <div className="text-red-600 text-sm mb-2">{error}</div>}

          {/* Ações */}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border text-black hover:bg-gray-50"
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-[#2552e0] text-white font-semibold hover:bg-[#1843b0]"
              disabled={loading}
            >
              {loading
                ? initialData
                  ? "Salvando…"
                  : "Criando…"
                : initialData
                ? "Salvar"
                : "Criar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
