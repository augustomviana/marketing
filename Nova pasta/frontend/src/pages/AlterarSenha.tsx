/**
 * =============================================================================
 * frontend/src/pages/AlterarSenha.tsx
 * -----------------------------------------------------------------------------
 * Página pública para redefinição de senha, sem necessidade de login prévio.
 * - Permite ao usuário redefinir a senha apenas informando e-mail e nova senha.
 * - Usada também como fluxo do link "Esqueceu a senha?".
 * - Mantém feedback visual, UX robusta e lógica resiliente.
 * - Após sucesso, força logout e redireciona para tela de login em estado limpo.
 * =============================================================================
 */

import React, { useState } from "react";
// Removido: import { useNavigate } from "react-router-dom"; (não usaremos navigate)

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://185.217.126.180";

export default function AlterarSenhaPage() {
  // Hooks de estado
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  /**
   * =============================================================================
   * Handler para redefinir senha SEM necessidade de autenticação prévia.
   * - Envia { email, newPassword } para endpoint público backend.
   * - Backend valida email, redefine senha e retorna status.
   * - Após sucesso, limpa qualquer autenticação e força redirect ao login.
   * =============================================================================
   */
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccess(false);
    setSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/public/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, newPassword }),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || data?.message || "Erro ao alterar senha");
      }

      setSuccess(true);

      // 🔒 Limpa qualquer token/session para garantir logout (importante no fluxo obrigatório)
      localStorage.removeItem("token");
      sessionStorage.removeItem("token");

      // Feedback por 1.2s, depois redireciona ao login forçando reload
      setTimeout(() => {
        localStorage.clear();
        sessionStorage.clear();
        window.location.href = "/login";
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro desconhecido");
    } finally {
      setSubmitting(false);
    }
  };

  /**
   * =============================================================================
   * Handler seguro para botão "Voltar para o login".
   * - Força reload real e limpa qualquer contexto residual de autenticação.
   * - Resolve problemas de SPA quebrada após reset/alteração de senha.
   * =============================================================================
   */
  const handleGoToLogin = () => {
    // Garantia extra: zera tudo antes de redirecionar
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = "/login";
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-100 dark:bg-zinc-900">
      <form
        className="w-full max-w-sm p-8 bg-white rounded-2xl shadow-lg flex flex-col gap-4 border dark:bg-zinc-800"
        onSubmit={handleChangePassword}
      >
        <h1 className="text-xl font-bold text-center text-zinc-900 dark:text-zinc-100">
          Redefinir senha
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400 text-center mb-2">
          Informe seu e-mail cadastrado e escolha uma nova senha.
        </p>
        <div>
          <label className="block mb-1 text-sm text-zinc-700 dark:text-zinc-300">
            E-mail cadastrado
          </label>
          <input
            type="email"
            className="w-full border rounded-lg px-3 py-2 bg-zinc-50 dark:bg-zinc-700"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            required
            autoFocus
            autoComplete="email"
          />
        </div>
        <div>
          <label className="block mb-1 text-sm text-zinc-700 dark:text-zinc-300">
            Nova senha
          </label>
          <input
            type="password"
            className="w-full border rounded-lg px-3 py-2 bg-zinc-50 dark:bg-zinc-700"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={6}
            disabled={submitting}
            required
            autoComplete="new-password"
          />
        </div>
        {errorMsg && (
          <div className="bg-red-100 text-red-700 rounded-lg px-3 py-2 text-sm">
            {errorMsg}
          </div>
        )}
        {success && (
          <div className="bg-green-100 text-green-700 rounded-lg px-3 py-2 text-sm">
            Senha alterada com sucesso! Redirecionando...
          </div>
        )}
        <button
          type="submit"
          disabled={submitting || newPassword.length < 6 || email.length < 6}
          className="bg-zinc-900 dark:bg-zinc-700 text-white font-bold py-2 px-4 rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-600 transition disabled:opacity-60 mt-2"
        >
          {submitting ? "Alterando..." : "Alterar senha"}
        </button>
        <button
          type="button"
          onClick={handleGoToLogin}
          className="text-indigo-600 hover:underline text-center mt-2"
        >
          Voltar para o login
        </button>
      </form>
    </div>
  );
}
