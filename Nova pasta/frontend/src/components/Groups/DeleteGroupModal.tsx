// frontend/src/components/Groups/DeleteGroupModal.tsx

import React, { useState } from "react";
import { useGroups } from "@/contexts/GroupsProvider";

type Group = {
  id: string;
  name: string;
};

export default function DeleteGroupModal({
  group,
  onClose,
}: {
  group: Group;
  onClose: () => void;
}) {
  const { removeGroup } = useGroups();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setLoading(true);
    setError(null);
    try {
      await removeGroup(group.id);
      onClose();
    } catch (e: any) {
      setError(e.message || "Erro ao deletar grupo");
    }
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-40 flex items-center justify-center">
      <div className="bg-white rounded-lg p-8 w-full max-w-sm shadow-lg">
        <h2 className="text-xl font-bold mb-4">Excluir Grupo</h2>
        <p className="mb-4">
          Tem certeza que deseja excluir <b>{group.name}</b>? Esta ação não pode ser desfeita.
        </p>
        {error && <div className="text-red-600 mb-2">{error}</div>}
        <div className="flex justify-end gap-2">
          <button
            className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700"
            onClick={handleDelete}
            disabled={loading}
          >
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
}
