// frontend/src/components/Groups/EditGroupModal.tsx

import React, { useState, useRef, useEffect } from "react";
import { useGroups } from "@/contexts/GroupsProvider";

type Group = {
  id: string;
  name: string;
  origin?: string;
  status?: string;
};

export default function EditGroupModal({
  group,
  onClose,
}: {
  group: Group;
  onClose: () => void;
}) {
  const { editGroup } = useGroups();
  const [name, setName] = useState(group.name);
  const [origin, setOrigin] = useState(group.origin || "");
  const [status, setStatus] = useState(group.status || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => nameInput.current?.focus(), 100);
  }, []);

  async function handleSave() {
    setLoading(true);
    setError(null);

    // Validação simples
    if (!name.trim()) {
      setError("Nome do grupo é obrigatório.");
      setLoading(false);
      return;
    }

    try {
      // Sempre envie o id!
      await editGroup(group.id, {
        id: group.id,
        name: name.trim(),
        origin: origin.trim() || undefined,
        status: status.trim() || undefined,
      });
      onClose();
    } catch (e: any) {
      setError(e.message || "Erro ao editar grupo");
    }
    setLoading(false);
  }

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
        <h2 className="text-xl font-bold mb-4">Editar Grupo</h2>
        <div className="mb-2">
          <label className="block text-sm">Nome</label>
          <input
            ref={nameInput}
            className="border w-full p-2 rounded"
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={80}
            disabled={loading}
          />
        </div>
        <div className="mb-2">
          <label className="block text-sm">Origem</label>
          <input
            className="border w-full p-2 rounded"
            value={origin}
            onChange={e => setOrigin(e.target.value)}
            maxLength={80}
            disabled={loading}
          />
        </div>
        <div className="mb-2">
          <label className="block text-sm">Status</label>
          <input
            className="border w-full p-2 rounded"
            value={status}
            onChange={e => setStatus(e.target.value)}
            maxLength={30}
            disabled={loading}
          />
        </div>
        {error && <div className="text-red-600 mb-2">{error}</div>}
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
