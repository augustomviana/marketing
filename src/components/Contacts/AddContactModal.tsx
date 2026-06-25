/**
 * =============================================================================
 * ✅ frontend/src/components/Contacts/AddContactModal.tsx
 * -----------------------------------------------------------------------------
 * Mantém fluxo legado de criação + opção de delegar responsável.
 * Removido o campo "Bloqueado" (sem referências a `blocked`).
 * =============================================================================
 */
import React, { useEffect, useState } from "react";
import api from "@/services/api";
import { createContactREST, assignResponsibleToContact } from "@/services/contactService";

interface AddContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface Member {
  id: string;
  status: "ACTIVE" | "DISABLED" | "PENDING";
  name?: string;
  email?: string;
  user?: { name?: string; email?: string };
}

export default function AddContactModal({ isOpen, onClose, onSuccess }: AddContactModalProps) {
  // Campos do formulário
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [notes, setNotes] = useState("");

  // Responsável
  const [members, setMembers] = useState<Member[]>([]);
  const [responsibleId, setResponsibleId] = useState<string>("");

  // Auxiliares
  const [loading, setLoading] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);

    setLoadingMembers(true);
    api.get("/api/members")
      .then(({ data }) => {
        const list: Member[] = Array.isArray(data) ? data : [];
        const normalized = list.map((m: any) => ({ ...m, user: m.user ?? { name: m.name, email: m.email } }));
        setMembers(normalized.filter((m) => m.status === "ACTIVE"));
      })
      .catch(() => setMembers([]))
      .finally(() => setLoadingMembers(false));
  }, [isOpen]);

  function validate() {
    if (!name.trim()) return "Nome obrigatório.";
    if (!/^\d{10,15}$/.test(phoneNumber.trim())) return "Telefone deve conter apenas números (10 a 15 dígitos).";
    return null;
  }

  async function handleSave() {
    setError(null);
    const err = validate();
    if (err) { setError(err); return; }

    setLoading(true);
    try {
      // 1) Cria contato (sem `blocked`)
      const created = await createContactREST({
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
        notes: notes.trim() || undefined,
      });

      // 2) Se houver responsável, delega e materializa/atualiza lead espontâneo
      if (created?.id && responsibleId) {
        await assignResponsibleToContact(created.id, responsibleId);
      }

      // Reset
      setName("");
      setPhoneNumber("");
      setNotes("");
      setResponsibleId("");

      onSuccess?.();
      onClose();
    } catch (e: any) {
      const apiMsg = e?.response?.data?.details || e?.response?.data?.error;
      setError(apiMsg || e?.message || "Erro ao adicionar contato");
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center">
      <div className="bg-white rounded-lg p-8 w-full max-w-md shadow-lg">
        <h2 className="text-xl font-bold mb-4">Adicionar Contato</h2>

        {error && <div className="text-red-600 mb-3">{error}</div>}

        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">Nome *</label>
          <input
            className="border px-2 py-1 rounded w-full"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={loading}
            autoFocus
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">Telefone *</label>
          <input
            className="border px-2 py-1 rounded w-full"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ""))}
            disabled={loading}
            placeholder="Ex: 11999999999"
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">Responsável</label>
          <select
            className="border px-2 py-1 rounded w-full disabled:bg-gray-100"
            value={responsibleId}
            onChange={(e) => setResponsibleId(e.target.value)}
            disabled={loading || loadingMembers}
          >
            <option value="">— Sem responsável —</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name || m.user?.name || m.email || m.user?.email || m.id}
              </option>
            ))}
          </select>
          {loadingMembers && <p className="text-xs text-gray-500 mt-1">Carregando membros…</p>}
          <p className="text-xs text-gray-500 mt-1">
            Se informado, o contato será vinculado a um Lead “Espontâneo” e ficará visível em
            <strong> Campanhas &gt; Visão da Campanha</strong> com o badge <strong>espontâneo</strong>.
          </p>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-semibold mb-1">Observações</label>
          <textarea
            className="border px-2 py-1 rounded w-full"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={loading}
            rows={2}
          />
        </div>

        <div className="flex justify-end gap-2">
          <button className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400" onClick={onClose} disabled={loading}>
            Cancelar
          </button>
          <button className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 font-bold" onClick={handleSave} disabled={loading}>
            {loading ? "Salvando..." : "Adicionar"}
          </button>
        </div>
      </div>
    </div>
  );
}
