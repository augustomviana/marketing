// frontend/src/pages/SignupPage.tsx
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { signup } from "@/services/authFrontendService";
import logoHorizontal from "@/assets/logo_repagil_horizontal.png";

/**
 * =============================================================================
 * Página de Cadastro (Signup)
 * -----------------------------------------------------------------------------
 * - Exibe o logo horizontal institucional na coluna esquerda (consistência visual).
 * - Layout responsivo, UX moderno.
 * - Feedbacks claros para erros e sucesso.
 * =============================================================================
 */

const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [success, setSuccess] = useState<boolean>(false);

  // Redireciona usuário já autenticado para a home
  if (isAuthenticated) {
    navigate("/");
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name || !email || !password) {
      setError("Preencha todos os campos.");
      return;
    }
    if (password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    setLoading(true);
    try {
      await signup(name, email, password);
      setSuccess(true);
      setTimeout(() => navigate("/login"), 1800);
    } catch (err: any) {
      setError(err.message || "Erro ao cadastrar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 grid grid-cols-1 lg:grid-cols-2">
      {/* Branding institucional à esquerda */}
      <div className="hidden lg:flex flex-col items-center justify-center bg-gray-900 text-white p-12 text-center">
        <div className="max-w-md">
          {/* LOGO HORIZONTAL INSTITUCIONAL */}
          <img
            src={logoHorizontal}
            alt="Logo Repágil"
            className="mx-auto mb-8 h-16 w-auto select-none pointer-events-none"
            draggable={false}
            style={{ maxHeight: 80, objectFit: "contain" }}
          />
          <h1 className="mt-8 text-4xl font-bold tracking-tight">
            Cadastre-se para acessar
          </h1>
          <p className="mt-4 text-gray-400">
            Solicite seu acesso e aguarde aprovação do administrador.
          </p>
        </div>
      </div>

      {/* Formulário de cadastro à direita */}
      <div className="flex items-center justify-center p-8 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            {/* Logo horizontal também no mobile */}
            <div className="block lg:hidden mb-4">
              <img
                src={logoHorizontal}
                alt="Logo Repágil"
                className="mx-auto mb-8 h-16 w-auto select-none pointer-events-none"
                draggable={false}
                style={{ maxHeight: 80, objectFit: "contain" }}
              />
            </div>
            <h2 className="text-3xl font-bold text-center text-gray-900">Cadastro</h2>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                Nome
              </label>
              <div className="mt-1">
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                E-mail
              </label>
              <div className="mt-1">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Senha
              </label>
              <div className="mt-1">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Feedback de erro/sucesso */}
            {error && <p className="text-sm text-red-600 text-center">{error}</p>}
            {success && <p className="text-sm text-green-600 text-center">Cadastro realizado! Redirecionando...</p>}

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Cadastrando..." : "Cadastrar"}
              </button>
            </div>
          </form>

          {/* Link para login */}
          <p className="text-center text-sm text-gray-600">
            Já tem conta?{" "}
            <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignupPage;
