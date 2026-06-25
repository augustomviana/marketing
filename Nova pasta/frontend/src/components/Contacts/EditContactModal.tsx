/**
 * =============================================================================
 * ✅ frontend/src/components/Contacts/EditContactModal.tsx
 * -----------------------------------------------------------------------------
 * Modal “Editar Contato”.
 *
 * - Mantém toda a lógica legada de edição via `useContacts()`.
 * - Validações mínimas (nome/telefone), atalhos de teclado (Enter/Esc),
 *   foco inicial no campo “Nome” e mensagens de erro amigáveis.
 *
 * - ✅ NOVO: Campo “Responsável”
 *   - Carrega membros ATIVOS do workspace (GET /api/members) para delegar.
 *   - Ao salvar:
 *       1) atualiza o contato (legado);
 *       2) se houver responsável, chama `assignResponsibleToContact` para
 *          materializar/atualizar o Lead “Espontâneo” (SPONTANEOUS).
 *   - Tenta pré-preencher responsável atual via
 *     `/api/leads/spontaneous-by-contact/:id` (se existir).
 *
 * - ⚠️ Pedido: Ocultar campo “Bloqueado”.
 *   → A flag é preservada e enviada como veio do contato (sem UI para editar),
 *     assim não quebramos fluxos legados.
 * =============================================================================
 */

import React, { useState, useRef, useEffect } from "react";
import api from "@/services/api";
import { assignResponsibleToContact } from "@/services/contactService";
import { useContacts } from "@/contexts/ContactsProvider";

type Contact = {
  id: string;
  name: string;
  phoneNumber: string;
  blocked?: boolean;
  notes?: string;
};

type Member = {
  id: string;
  status: "ACTIVE" | "DISABLED" | "PENDING";
  name?: string;
  email?: string;
  user?: { name?: string; email?: string };
};

export default function EditContactModal({
  contact,
  onClose,
}: {
  contact: Contact;
  onClose: () => void;
}) {
  const { editContact } = useContacts();

  // === Campos legados ===
  const [name, setName] = useState(contact.name);
  const [phoneNumber, setPhoneNumber] = useState(contact.phoneNumber);
  const [notes, setNotes] = useState(contact.notes || "");

  // ⚠️ “Bloqueado” oculto: apenas preservamos o valor original
  const blocked = !!contact.blocked;

  // === NOVO: Delegação de responsável ===
  const [members, setMembers] = useState<Member[]>([]);
  const [responsibleId, setResponsibleId] = useState<string>("");

  // Estado e refs auxiliares
  const [loading, setLoading] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  // Foco inicial
  useEffect(() => {
    const t = setTimeout(() => nameInput.current?.focus(), 100);
    return () => clearTimeout(t);
  }, []);

  // Carrega membros (ativos) e, se existir, responsável atual do lead “espontâneo”
  useEffect(() => {
    let mounted = true;

    async function fetchMembersAndResponsible() {
      try {
        setLoadingMembers(true);

        // 1) Carrega membros
        const { data } = await api.get("/api/members");
        const list: Member[] = Array.isArray(data) ? data : [];

        // Normaliza para sempre termos `user.name/email` (retrocompat UI)
        const normalized: Member[] = list.map((m: any) => ({
          ...m,
          user: m.user ?? { name: m.name, email: m.email },
        }));

        if (!mounted) return;
        setMembers(normalized.filter((m) => m.status === "ACTIVE"));

        // 2) Pré-carrega responsável atual (se endpoint existir)
        try {
          const resp = await api.get(`/api/leads/spontaneous-by-contact/${contact.id}`);
          const currentRespId = resp?.data?.responsibleId as string | undefined;
          if (mounted && currentRespId) setResponsibleId(currentRespId);
        } catch {
          /* pode não existir; ignorar */
        }
      } catch {
        if (mounted) setMembers([]);
      } finally {
        if (mounted) setLoadingMembers(false);
      }
    }

    fetchMembersAndResponsible();
    return () => {
      mounted = false;
    };
  }, [contact.id]);

  // Validação mínima
  function validate() {
    if (!name.trim() || !phoneNumber.trim()) return "Nome e telefone são obrigatórios.";
    if (!/^\d{10,15}$/.test(phoneNumber)) return "Telefone deve conter apenas números (10-15 dígitos).";
    return null;
  }

  /**
   * Fluxo de salvamento:
   * 1) Atualiza o contato (legado);
   * 2) Se houver responsável, delega no backend e materializa/atualiza lead “Espontâneo”.
   */
  async function handleSave() {
    setLoading(true);
    setError(null);

    const err = validate();
    if (err) {
      setError(err);
      setLoading(false);
      return;
    }

    try {
      // (legado) edita contato — id sempre presente para evitar duplicação
      await editContact(contact.id, {
        id: contact.id,
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
        notes: notes.trim(),
        blocked, // preservado; sem UI de edição
      });

      // (novo) delega responsável e materializa/atualiza lead “espontâneo”
      if (responsibleId) {
        await assignResponsibleToContact(contact.id, responsibleId);
      }

      onClose();
    } catch (e: any) {
      const apiMsg = e?.response?.data?.details || e?.response?.data?.error;
      setError(apiMsg || e?.message || "Erro ao editar contato");
    } finally {
      setLoading(false);
    }
  }

  // Atalhos de teclado
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") handleSave();
    if (e.key === "Escape") onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black bg-opacity-40 flex items-center justify-center"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white rounded-lg p-8 w-full max-w-md shadow-lg">
        <h2 className="text-xl font-bold mb-4">Editar Contato</h2>

        {/* Nome (legado) */}
        <div className="mb-2">
          <label className="block text-sm">Nome</label>
          <input
            ref={nameInput}
            className="border w-full p-2 rounded"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            disabled={loading}
          />
        </div>

        {/* Telefone (legado) */}
        <div className="mb-2">
          <label className="block text-sm">Telefone</label>
          <input
            className="border w-full p-2 rounded"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ""))}
            maxLength={15}
            disabled={loading}
          />
        </div>

        {/* Observações (legado) */}
        <div className="mb-2">
          <label className="block text-sm">Observações</label>
          <input
            className="border w-full p-2 rounded"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={120}
            disabled={loading}
          />
        </div>

        {/* 🔕 “Bloqueado” oculto — UI removida intencionalmente */}
        {/* (Se precisar voltar no futuro, reintroduza o checkbox aqui) */}

        {/* ✅ Responsável */}
        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">Responsável</label>
          <select
            className="border w-full p-2 rounded disabled:bg-gray-100"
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
          {loadingMembers && (
            <p className="text-xs text-gray-500 mt-1">Carregando membros…</p>
          )}
          <p className="text-xs text-gray-500 mt-1">
            Definindo um responsável, o contato aparecerá em{" "}
            <strong>Campanhas &gt; Visão da Campanha</strong> como lead{" "}
            <strong>“espontâneo”</strong>.
          </p>
        </div>

        {error && <div className="text-red-600 mb-2">{error}</div>}

        {/* Ações */}
        <div className="flex justify-end gap-2">
          <button
            className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
            onClick={onClose}
            disabled={loading}
            type="button"
          >
            Cancelar
          </button>
          <button
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
            onClick={handleSave}
            disabled={loading}
            type="button"
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
