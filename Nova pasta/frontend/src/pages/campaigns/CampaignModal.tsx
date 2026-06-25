// frontend/src/pages/campaigns/CampaignModal.tsx

/**
 * =============================================================================
 * ✅ CampaignModal — Modal de Criação/Edição de Campanha (com delegação de responsável)
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Criar ou editar campanhas validando campos obrigatórios.
 * - Permitir delegar a campanha para outro usuário do workspace no ato da criação ou edição.
 * - Lista de usuários obtida do serviço centralizado `memberService.getMembers()`.
 * - UX: dropdown ordenado (nome + e-mail), envio de ownerId somente quando necessário.
 *
 * COMPATIBILIDADE:
 * - Mantém integração com services legados: createCampaign / updateCampaign (campaignApiService).
 * - NÃO altera módulos/códigos legados; apenas acrescenta a conveniência de delegar.
 *
 * [NOVO] Ao EDITAR, a delegação é feita pelo endpoint dedicado PATCH /api/campaigns/:id/delegate
 * para garantir `delegatedAt` e log 'campaign_delegated' no backend.
 * =============================================================================
 */

import React, { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import {
  createCampaign,
  updateCampaign,
  fetchWorkspaceMembers,
  delegateCampaign, // [NOVO] endpoint dedicado de delegação
} from "@/services/campaignApiService";
import { getMembers } from "@/services/memberService";
import toast from "react-hot-toast";

// Tipagens locais usadas pelo modal (mantém compatibilidade com o restante do front)
interface Campaign {
  id: number;
  name: string;
  initialMessage?: string | null;
  description?: string | null;
  benefits?: string | null;
  ownerId?: string | null; // usuário atual responsável
}

interface Member {
  id: string;
  name?: string;
  email?: string;
}

interface CampaignModalProps {
  onClose: () => void;
  onSaved?: () => void;
  initialData?: Campaign | null; // se vier, estamos editando
}

const CampaignModal: React.FC<CampaignModalProps> = ({
  onClose,
  onSaved,
  initialData,
}) => {
  // ================== Estados do formulário ==================
  const [name, setName] = useState("");
  const [initialMessage, setInitialMessage] = useState("");
  const [description, setDescription] = useState("");
  const [benefits, setBenefits] = useState("");

  // responsável selecionado no select (string pois IDs de user no backend estão como string)
  const [ownerId, setOwnerId] = useState<string>("");

  // lista de membros para popular o select
  const [members, setMembers] = useState<Member[]>([]);

  // controle de UI
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ================== Carregar dados para edição ==================
  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setInitialMessage(initialData.initialMessage || "");
      setDescription(initialData.description || "");
      setBenefits(initialData.benefits || "");
      setOwnerId(initialData.ownerId || "");
    } else {
      setName("");
      setInitialMessage("");
      setDescription("");
      setBenefits("");
      setOwnerId("");
    }
    setError(null);
  }, [initialData]);

  // ================== Carregar lista de usuários ==================
  useEffect(() => {
    (async () => {
      try {
        // 1ª tentativa: serviço de membros (pode exigir ADMIN)
        let list = await getMembers(); // já vem normalizado como array
        if (!Array.isArray(list) || list.length === 0) {
          // 2ª tentativa: endpoint alternativo do workspace
          const fallback = await fetchWorkspaceMembers?.();
          if (Array.isArray(fallback)) list = fallback;
        }

        // Normaliza itens e ordena
        const normalized = (list || []).map((m: any) => ({
          id: String(m.id),
          name: m.name ?? "",
          email: m.email ?? "",
        }));
        const sorted = normalized.sort((a, b) =>
          (a.name || "").localeCompare(b.name || "", "pt-BR", { sensitivity: "base" })
        );

        setMembers(sorted);
      } catch (err: any) {
        console.error("❌ Erro ao carregar membros:", err);
        // Se 403/401, informa claramente que precisa de permissão
        const msg =
          err?.response?.status === 403
            ? "Sem permissão para listar membros."
            : "Falha ao carregar lista de usuários.";
        toast.error(msg);
        setMembers([]); // evita select quebrado
      }
    })();
  }, []);

  // ================== Salvar campanha (criar/editar) ==================
  const handleSave = async () => {
    if (!name.trim()) {
      setError("O nome da campanha é obrigatório.");
      return;
    }
    if (!initialMessage.trim()) {
      setError("A mensagem inicial é obrigatória.");
      return;
    }
    if (!description.trim()) {
      setError("A descrição é obrigatória.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (initialData && initialData.id) {
        // ==========================
        // EDIÇÃO
        // ==========================
        // [NOVO] Detectar se houve alteração de conteúdo (nome/msg/descr/benefícios)
        const contentChanged =
          name !== (initialData.name || "") ||
          initialMessage !== (initialData.initialMessage || "") ||
          description !== (initialData.description || "") ||
          benefits !== (initialData.benefits || "");

        // [NOVO] Detectar se houve mudança de responsável
        const ownerChanged = ownerId && ownerId !== (initialData.ownerId || "");

        // 1) Atualiza conteúdo (sem tocar em ownerId aqui)
        if (contentChanged) {
          const payload: Record<string, any> = {
            // backend aceita 'name' ou 'nome'; o service converte se necessário
            name,
            initialMessage,
            description,
            benefits,
          };
          await updateCampaign(initialData.id, payload);
        }

        // 2) Delegação de responsável pelo endpoint dedicado (garante delegatedAt + log)
        if (ownerChanged) {
          await delegateCampaign(initialData.id, ownerId); // PATCH /:id/delegate
        }

        if (!contentChanged && !ownerChanged) {
          toast("Nenhuma alteração para salvar.", { icon: "ℹ️" });
        } else {
          toast.success(
            `Campanha ${contentChanged ? "atualizada" : ""}${
              contentChanged && ownerChanged ? " e " : ""
            }${ownerChanged ? "delegada" : ""} com sucesso!`
          );
        }
      } else {
        // ==========================
        // CRIAÇÃO
        // ==========================
        // [Compat] createCampaign aceita { name } ou { nome,... }; enviamos payload completo
        await createCampaign({
          nome: name,
          initialMessage,
          description,
          benefits,
          ...(ownerId ? { ownerId } : {}), // se o usuário escolher outro responsável na criação
        });
        toast.success("Campanha criada com sucesso!");
      }

      onClose();
      onSaved?.();
    } catch (err: any) {
      console.error("❌ Erro ao salvar campanha:", err);
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Erro desconhecido ao salvar campanha.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const isSaveDisabled =
    loading || !name.trim() || !initialMessage.trim() || !description.trim();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      aria-modal="true"
      role="dialog"
    >
      <div className="relative bg-white rounded-2xl shadow-lg w-full max-w-md p-6">
        {/* Botão de Fechar */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 transition"
          aria-label="Fechar Modal"
        >
          <X size={20} />
        </button>

        {/* Título */}
        <h2 className="text-2xl font-bold mb-4">
          {initialData ? "Editar Campanha" : "Criar Nova Campanha"}
        </h2>

        {/* Nome da Campanha */}
        <div className="mb-4">
          <label htmlFor="campaignName" className="block text-sm font-medium mb-1">
            Nome da Campanha <span className="text-red-500">*</span>
          </label>
          <input
            id="campaignName"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            disabled={loading}
            placeholder="Ex.: Black Friday 2025"
          />
        </div>

        {/* Mensagem Inicial */}
        <div className="mb-4">
          <label htmlFor="initialMessage" className="block text-sm font-medium mb-1">
            Mensagem inicial do bot <span className="text-red-500">*</span>
          </label>
          <textarea
            id="initialMessage"
            value={initialMessage}
            onChange={(e) => setInitialMessage(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            disabled={loading}
            rows={3}
            placeholder="Ex.: Olá {nome}, obrigado pelo interesse!"
          />
          <p className="text-gray-400 text-xs mt-1">
            Variáveis: <b>{'{nome}'}</b>, <b>{'{telefone}'}</b>
          </p>
        </div>

        {/* Descrição */}
        <div className="mb-4">
          <label htmlFor="description" className="block text-sm font-medium mb-1">
            Descrição <span className="text-red-500">*</span>
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            disabled={loading}
            rows={3}
            placeholder="Descreva brevemente o objetivo da campanha."
          />
        </div>

        {/* Benefícios (opcional) */}
        <div className="mb-4">
          <label htmlFor="benefits" className="block text-sm font-medium mb-1">
            Benefícios <span className="text-gray-400">(opcional)</span>
          </label>
          <textarea
            id="benefits"
            value={benefits}
            onChange={(e) => setBenefits(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            disabled={loading}
            rows={2}
            placeholder="Liste os principais benefícios para o lead."
          />
        </div>

        {/* Delegar para outro usuário */}
        <div className="mb-4">
          <label htmlFor="ownerId" className="block text-sm font-medium mb-1">
            Delegar para
          </label>
          <select
            id="ownerId"
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            disabled={loading}
          >
            <option value="">Mantenho como criador</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name || m.email || "Usuário sem nome"}
                {m.email && m.name ? ` (${m.email})` : ""}
              </option>
            ))}
          </select>
          {/* [NOVO] Dica UX: informar que ao salvar será registrada a data da delegação */}
          <p className="text-gray-400 text-xs mt-1">
            Ao salvar, registramos a data/hora da delegação no histórico da campanha.
          </p>
        </div>

        {/* Erro */}
        {error && <p className="text-red-500 text-xs mt-1">{error}</p>}

        {/* Botões */}
        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-100 transition disabled:opacity-50"
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition flex items-center gap-2 disabled:opacity-50"
            disabled={isSaveDisabled}
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Salvando...
              </>
            ) : initialData ? "Atualizar" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CampaignModal;
