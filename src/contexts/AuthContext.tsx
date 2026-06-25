/**
 * =======================================================================
 * frontend/src/contexts/AuthContext.tsx – Contexto Global de Autenticação
 * -----------------------------------------------------------------------
 * - Gerencia usuário autenticado, token JWT, estado de loading e login/logout.
 * - Garante que userId e memberId estejam sempre corretos e disponíveis.
 * - Lógica de restauração de sessão resiliente para evitar logout em F5.
 * - Compatível com módulos legados.
 * =======================================================================
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import * as authFrontendService from "@/services/authFrontendService";
import api from "@/services/api"; // Instância global Axios

/**
 * Interface do usuário, agora com id (userId) e memberId (id do Member)
 */
interface User {
  id: string;          // userId (da tabela User)
  memberId: string;    // id do Member (tabela Member)
  name: string;
  email: string;
  role: string;
  mustChangePassword?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ user: User; token: string }>;
  logout: () => Promise<void>;
  mustChangePassword: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    /**
     * =========================
     * 🔄 Restaura sessão do localStorage e sincroniza dados do Member.
     * =========================
     */
    async function loadSession() {
      const storedToken = authFrontendService.getToken();

      if (storedToken) {
        // Configura o token no Axios para as próximas requisições
        api.defaults.headers.common["Authorization"] = `Bearer ${storedToken}`;
        try {
          console.log("🔄 Sincronizando sessão com o backend...");
          const member = await authFrontendService.fetchCurrentMember();
          // LOG DETALHADO PARA DEBUG
          console.log("[DEBUG][AuthContext] Member retornado:", member);

          // ✅ Checagem robusta: member.id é o id do Member (primary key), member.userId é o id do User (referência)
          if (member && member.id && member.userId && member.role && member.email) {
            const freshUser: User = {
              id: member.userId,        // userId da tabela User
              memberId: member.id,      // id da tabela Member
              name: member.name ?? member.email,
              email: member.email,
              role: member.role,
              mustChangePassword: authFrontendService.getUser()?.mustChangePassword ?? false,
            };
            setUser(freshUser);
            setToken(storedToken);
            authFrontendService.setUser(freshUser);
            console.log("✅ Sessão sincronizada com sucesso:", freshUser);
          } else {
            throw new Error("Dados do membro retornados pelo backend são inválidos.");
          }
        } catch (error: any) {
          console.warn("⚠️ Falha ao sincronizar sessão, resetando...", error);
          authFrontendService.removeToken();
          authFrontendService.removeUser();
          setToken(null);
          setUser(null);
          delete api.defaults.headers.common["Authorization"];
        }
      }
      setLoading(false);
    }

    loadSession();
  }, []);

  /**
   * =========================
   * 🔐 Login
   * =========================
   */
  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const response = await authFrontendService.login(email, password);
      if (!response.token) throw new Error("Token não retornado pelo backend.");

      authFrontendService.setToken(response.token);
      setToken(response.token);
      api.defaults.headers.common["Authorization"] = `Bearer ${response.token}`;

      const member = await authFrontendService.fetchCurrentMember();

      // LOG DETALHADO PARA DEBUG
      console.log("[DEBUG][AuthContext] Member após login:", member);

      // ✅ Checagem robusta: member.id é o id do Member, member.userId é o id do User
      if (!member || !member.id || !member.userId || !member.role || !member.email) {
        throw new Error("Usuário autenticado, mas não possui registro de membro (Member) válido.");
      }

      const loggedUser: User = {
        id: member.userId,
        memberId: member.id,
        name: member.name ?? member.email,
        email: member.email,
        role: member.role,
        mustChangePassword: response.user?.mustChangePassword ?? false,
      };

      authFrontendService.setUser(loggedUser);
      setUser(loggedUser);

      console.log("✅ Login completo com dados de membro:", loggedUser);
      return { user: loggedUser, token: response.token };
    } catch (error) {
      console.error("❌ Erro no login:", error);
      authFrontendService.removeToken();
      delete api.defaults.headers.common["Authorization"];
      throw error;
    } finally {
      setLoading(false);
    }
  };

  /**
   * =========================
   * 🚪 Logout
   * =========================
   */
  const logout = async () => {
    setLoading(true);
    try {
      await authFrontendService.logout();
    } catch (error) {
      console.warn("⚠️ Erro no logout:", error);
    } finally {
      authFrontendService.removeToken();
      authFrontendService.removeUser();
      setToken(null);
      setUser(null);
      delete api.defaults.headers.common["Authorization"];
      setLoading(false);
    }
  };

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!token && !!user,
    loading,
    login,
    logout,
    mustChangePassword: !!user?.mustChangePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * =========================
 * useAuth – Hook customizado para consumir o contexto
 * =========================
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
