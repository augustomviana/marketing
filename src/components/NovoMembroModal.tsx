/**
 * src/components/NovoMembroModal.tsx
 * =============================================================================
 * Modal para cadastro direto de membro (Admin) — fluxo prático com senha inicial.
 * O admin cadastra nome, e-mail, senha inicial, função e status. Membro é criado
 * imediatamente e recebe credenciais válidas para login.
 *
 * Campos agora:
 * - Nome completo
 * - E-mail
 * - Senha inicial
 * - Função (ADMIN | EDITOR)
 * - Status (ACTIVE | DISABLED)
 *
 * Salve este arquivo em: src/components/NovoMembroModal.tsx
 * Importe em MembersPage.tsx e acione ao clicar em "Novo Membro".
 * =============================================================================
 */
import React, { useState } from "react";
import { createMember } from "@/services/memberService"; // POST /api/members

interface NovoMembroModalProps {
  open: boolean;                 // controla visibilidade
  onClose: () => void;           // callback para fechar
  onCreated: () => void;         // callback após criação para recarregar lista
}

export default function NovoMembroModal({
  open,
  onClose,
  onCreated,
}: NovoMembroModalProps) {
  // estado do formulário
  const [form, setForm] = useState({
    name:   "",
    email:  "",
    password: "",
    role:   "EDITOR",   // default = Atendente → EDITOR
    status: "ACTIVE",   // default = Ativo → ACTIVE
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Atualiza form state ao digitar/select
   */
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
    setError(null);
  };

  /**
   * Submete criação de membro
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // espera que createMember aceite { name, email, password, role, status }
      await createMember(form);
      onCreated();
      onClose();
      // reset
      setForm({
        name:     "",
        email:    "",
        password: "",
        role:     "EDITOR",
        status:   "ACTIVE",
      });
    } catch (err: any) {
      setError(err?.response?.data?.error || err.message || "Erro ao criar membro.");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-30 flex items-center justify-center">
      <div className="bg-white rounded-xl shadow-xl p-8 w-full max-w-md relative">
        <h2 className="text-xl font-bold mb-4">Novo Membro</h2>

        {/* erro de criação */}
        {error && <div className="text-red-500 mb-2">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Nome completo */}
          <div>
            <label className="block mb-1 font-medium">Nome completo</label>
            <input
              type="text"
              name="name"
              required
              value={form.name}
              onChange={handleChange}
              className="border rounded px-3 py-2 w-full"
              autoFocus
            />
          </div>

          {/* E‑mail */}
          <div>
            <label className="block mb-1 font-medium">E‑mail</label>
            <input
              type="email"
              name="email"
              required
              value={form.email}
              onChange={handleChange}
              className="border rounded px-3 py-2 w-full"
            />
          </div>

          {/* Senha inicial */}
          <div>
            <label className="block mb-1 font-medium">Senha inicial</label>
            <input
              type="password"
              name="password"
              required
              minLength={6}
              value={form.password}
              onChange={handleChange}
              className="border rounded px-3 py-2 w-full"
            />
            <p className="text-xs text-gray-500 mt-1">
              Mínimo 6 caracteres.
            </p>
          </div>

          {/* Função */}
          <div>
            <label className="block mb-1 font-medium">Função</label>
            <select
              name="role"
              value={form.role}
              onChange={handleChange}
              className="border rounded px-3 py-2 w-full"
            >
              <option value="ADMIN">Admin</option>
              <option value="EDITOR">Atendente</option>
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="block mb-1 font-medium">Status</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="border rounded px-3 py-2 w-full"
            >
              <option value="ACTIVE">Ativo</option>
              <option value="DISABLED">Inativo</option>
            </select>
          </div>

          {/* botões */}
          <div className="flex gap-3 mt-6 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-gray-200 text-gray-800 hover:bg-gray-300"
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 font-semibold"
              disabled={loading}
            >
              {loading ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
