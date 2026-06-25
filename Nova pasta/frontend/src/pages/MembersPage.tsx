/**
 * frontend/src/pages/MembersPage.tsx
 * =============================================================================
 * Módulo de Gerenciamento de Membros (Enterprise Ready)
 * -----------------------------------------------------------------------------
 * Permite:
 * - Listar membros da equipe (nome, email, função, status)
 * - Filtrar por status (ativo/inativo/pendente) e função (admin/editor/atendente)
 * - Cadastrar novo membro direto pelo admin (NÃO existe convite)
 * - Alterar status ou função dos membros (edição inline)
 * - Remover membro da equipe
 * - Totalmente integrado ao backend com autenticação e feedback visual
 * -----------------------------------------------------------------------------
 */

import React, { useEffect, useState } from "react";
import {
  getMembers,
  updateMember,
  deleteMember,
} from "@/services/memberService";
import NovoMembroModal from "@/components/NovoMembroModal";

/** 
 * Mapas para exibir label legível na tabela 
 * (evita mostrar valores crus do ENUM)
 */
const roleLabel: Record<string, string> = {
  ADMIN: "Admin",
  EDITOR: "Editor",
  VIEWER: "Atendente"
};

const statusLabel: Record<string, string> = {
  ACTIVE: "Ativo",
  DISABLED: "Inativo",
  PENDING: "Pendente"
};

/**
 * Página de gerenciamento de membros.
 */
export default function MembersPage() {
  // Estado da lista de membros
  const [members, setMembers] = useState<any[]>([]);
  // Estado de carregamento
  const [loading, setLoading] = useState(true);
  // Estado de erro para feedback visual
  const [error, setError] = useState("");

  // Filtros por função e status
  const [filterRole, setFilterRole] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Controle do modal de novo membro
  const [novoModalOpen, setNovoModalOpen] = useState(false);

  /**
   * Carrega membros da API.
   */
  async function loadMembers() {
    setLoading(true);
    setError("");
    try {
      const data = await getMembers();
      setMembers(data);
    } catch (err) {
      console.error("Erro ao carregar membros:", err);
      setError("Erro ao carregar membros");
    } finally {
      setLoading(false);
    }
  }

  // Carrega membros ao montar o componente
  useEffect(() => {
    loadMembers();
  }, []);

  /**
   * Atualiza função ou status de membro.
   */
  const handleUpdate = async (id: string, updates: any) => {
    try {
      await updateMember(id, updates);
      loadMembers();
    } catch (err) {
      alert("Erro ao atualizar membro");
    }
  };

  /**
   * Remove membro (com confirmação).
   */
  const handleDelete = async (id: string) => {
    if (!window.confirm("Deseja realmente remover este membro?")) return;
    try {
      await deleteMember(id);
      loadMembers();
    } catch (err) {
      alert("Erro ao remover membro");
    }
  };

  /**
   * Filtra membros conforme função/status selecionados.
   * Os valores dos filtros devem ser os ENUM do backend:
   * Role: ADMIN | EDITOR | VIEWER
   * Status: ACTIVE | DISABLED | PENDING
   */
  const filtered = members.filter((m: any) => {
    return (
      (!filterRole || m.role === filterRole) &&
      (!filterStatus || m.status === filterStatus)
    );
  });

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Gerenciamento de Membros</h1>

      {/* 🔎 Filtros de função e status */}
      <div className="flex gap-4 mb-6">
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="border px-3 py-2 rounded"
        >
          <option value="">Todas as Funções</option>
          <option value="ADMIN">Admin</option>
          <option value="EDITOR">Editor</option>
          <option value="VIEWER">Atendente</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="border px-3 py-2 rounded"
        >
          <option value="">Todos os Status</option>
          <option value="ACTIVE">Ativo</option>
          <option value="DISABLED">Inativo</option>
          <option value="PENDING">Pendente</option>
        </select>
      </div>

      {/* 🧑‍🤝‍🧑 Lista de Membros */}
      {loading ? (
        <p>Carregando...</p>
      ) : error ? (
        <p className="text-red-500">{error}</p>
      ) : (
        <table className="w-full border text-sm">
          <thead>
            <tr className="bg-gray-100">
              <th className="p-2">Nome</th>
              <th className="p-2">Email</th>
              <th className="p-2">Função</th>
              <th className="p-2">Status</th>
              <th className="p-2 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m: any) => (
              <tr key={m.id} className="border-t">
                <td className="p-2">{m.name}</td>
                <td className="p-2">{m.email}</td>
                <td className="p-2">
                  <select
                    value={m.role}
                    onChange={(e) =>
                      handleUpdate(m.id, { role: e.target.value })
                    }
                    className="border px-2 py-1 text-sm"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="EDITOR">Editor</option>
                    <option value="VIEWER">Atendente</option>
                  </select>
                </td>
                <td className="p-2">
                  <select
                    value={m.status}
                    onChange={(e) =>
                      handleUpdate(m.id, { status: e.target.value })
                    }
                    className="border px-2 py-1 text-sm"
                  >
                    <option value="ACTIVE">Ativo</option>
                    <option value="DISABLED">Inativo</option>
                    <option value="PENDING">Pendente</option>
                  </select>
                </td>
                <td className="p-2 text-right">
                  <button
                    onClick={() => handleDelete(m.id)}
                    className="text-red-500 hover:underline text-sm"
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* ➕ Cadastro direto de novo membro */}
      <div className="mt-10">
        <button
          onClick={() => setNovoModalOpen(true)}
          className="bg-blue-600 text-white px-5 py-2 rounded hover:bg-blue-700 font-semibold"
        >
          Novo Membro
        </button>
      </div>

      {/* Modal para cadastro de membro (sem convite por e-mail) */}
      <NovoMembroModal
        open={novoModalOpen}
        onClose={() => setNovoModalOpen(false)}
        onCreated={loadMembers}
      />
    </div>
  );
}
