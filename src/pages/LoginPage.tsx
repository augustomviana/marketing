/**
 * =============================================================================
 * frontend/src/pages/LoginPage.tsx
 * -----------------------------------------------------------------------------
 * Página de Login Repágil - Branding institucional real (logo horizontal).
 * - Exclusivo: Exibe o logo horizontal (logo_repagil_horizontal.png) só nesta tela.
 * - Sidebar e demais módulos continuam com o logo vertical.
 * - 100% responsivo e seguro, com redirecionamento robusto.
 * =============================================================================
 */

import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import logoHorizontal from "@/assets/logo_repagil_horizontal.png"; // ✅ Branding institucional.
import { Link } from "react-router-dom";

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, loading: authLoading, user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // ✅ Impede múltiplos redirecionamentos pós-login (robusto, previne loops)
  const redirectRef = useRef(false);

  /**
   * =======================================================================
   * ✅ Correção Crítica: Controle profissional de redirecionamento pós-login
   * -----------------------------------------------------------------------
   * - Só executa navegação se:
   *   - Não está autenticando (authLoading === false)
   *   - Usuário já está logado (isAuthenticated === true)
   *   - Usuário já foi carregado (user !== null)
   *   - O usuário está de fato na página de login (ou raiz), para evitar loop.
   *   - Ainda não redirecionou nesta renderização (redirectRef)
   * - Essa abordagem elimina qualquer update depth exceeded (loop).
   * =======================================================================
   */
  useEffect(() => {
    if (
      !authLoading &&
      isAuthenticated &&
      user &&
      (location.pathname === "/login" || location.pathname === "/") &&
      !redirectRef.current
    ) {
      console.log("✅ Usuário autenticado, redirecionando para home.");
      redirectRef.current = true;
      navigate("/", { replace: true });
    }
  }, [authLoading, isAuthenticated, user, location.pathname, navigate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    if (!email || !password) {
      setError("Por favor, insira email e senha.");
      setLoading(false);
      return;
    }

    try {
      const response = await login(email, password);
      // ✅ Redirecionamento seguro após login, com UX para troca de senha
      if (response?.user?.mustChangePassword) {
        navigate("/alterar-senha", { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    } catch (error: any) {
      setError(error.message || "Erro ao fazer login");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p>Verificando autenticação...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 grid grid-cols-1 lg:grid-cols-2">
      {/* Branding institucional real à esquerda */}
      <div className="hidden lg:flex flex-col items-center justify-center bg-gray-900 text-white p-12 text-center">
        <div className="max-w-md">
          <img
            src={logoHorizontal}
            alt="Logo Repágil"
            className="mx-auto mb-8 h-16 w-auto select-none pointer-events-none"
            draggable={false}
            style={{ maxHeight: 80, objectFit: "contain" }}
          />
          <h1 className="mt-8 text-4xl font-bold tracking-tight">Faça login em sua conta</h1>
          <p className="mt-4 text-gray-400">Bem-vindo de volta! Por favor, insira seus dados.</p>
        </div>
      </div>

      {/* Formulário de Login à direita */}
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
            <h2 className="text-3xl font-bold text-center text-gray-900">Login</h2>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Campo Email */}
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
                  placeholder="nome@exemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Campo Senha */}
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                  Senha
                </label>
                <div className="text-sm">
                  <Link to="/alterar-senha" className="font-medium text-indigo-600 hover:text-indigo-500">
                    Esqueceu a senha?
                  </Link>
                </div>
              </div>
              <div className="mt-1">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Checkbox "Lembrar-me" */}
            <div className="flex items-center">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
                Lembrar-me
              </label>
            </div>

            {/* Feedback de erro */}
            {error && <p className="text-sm text-red-600 text-center">{error}</p>}

            {/* Botão de login */}
            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Entrando..." : "Entrar"}
              </button>
            </div>
          </form>

          {/* Separador visual */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">Ou</span>
            </div>
          </div>

          {/* Link de cadastro opcional */}
          <p className="text-center text-sm text-gray-600">
            Não tem uma conta?{" "}
            <a href="/signup" className="font-medium text-indigo-600 hover:text-indigo-500">
              Cadastre-se
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
