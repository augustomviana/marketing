// frontend/src/components/Groups/AddGroupModal.tsx

import React, { useState } from "react";
import { createGroupREST } from "@/services/groupService";

interface AddGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AddGroupModal({ isOpen, onClose, onSuccess }: AddGroupModalProps) {
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function validate() {
    if (!name.trim()) return "Nome do grupo é obrigatório.";
    return null;
  }

  async function handleSave() {
    setError(null);
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setLoading(true);
    try {
      await createGroupREST({
        name: name.trim(),
        origin: origin.trim() || undefined,
        status: status.trim() || undefined,
      });
      setName(""); setOrigin(""); setStatus("");
      if (onSuccess) onSuccess();
      onClose();
    } catch (e: any) {
      setError(e?.message || "Erro ao adicionar grupo");
    }
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-30 flex items-center justify-center">
      <div className="bg-white rounded-lg p-8 w-full max-w-md shadow-lg">
        <h2 className="text-xl font-bold mb-4">Adicionar Grupo</h2>
        {error && <div className="text-red-600 mb-2">{error}</div>}
        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">Nome do Grupo *</label>
          <input
            className="border px-2 py-1 rounded w-full"
            value={name}
            onChange={e => setName(e.target.value)}
            disabled={loading}
            autoFocus
          />
        </div>
        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">Origem</label>
          <input
            className="border px-2 py-1 rounded w-full"
            value={origin}
            onChange={e => setOrigin(e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1">Status</label>
          <input
            className="border px-2 py-1 rounded w-full"
            value={status}
            onChange={e => setStatus(e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 font-bold"
            onClick={handleSave}
            disabled={loading}
          >
            {loading ? "Salvando..." : "Adicionar"}
          </button>
        </div>
      </div>
    </div>
  );
}
