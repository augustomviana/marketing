/**
 * ========================================================================
 * authFrontendService.ts
 * ------------------------------------------------------------------------
 * Serviço de autenticação frontend
 * - Login, logout, signup, validação de token
 * - Gerencia token JWT e dados do usuário no localStorage
 * - Compatível com chave 'jwtToken' e também 'token' legado
 * - Suporta campo mustChangePassword (primeiro acesso)
 * - ✅ Usa sempre /api nos endpoints REST, alinhado com VITE_API_BASE_URL
 * - ✅ Utiliza a instância global do Axios (api) com interceptor.
 * ========================================================================
 */

import api from './api'; // ✅ Instância global de Axios já configurada com baseURL e interceptors

const TOKEN_STORAGE_KEY = 'jwtToken';
const LEGACY_TOKEN_KEY = 'token';
const USER_STORAGE_KEY = 'userData';

// Interface ampliada e compatível
interface UserData {
  id: string;
  memberId?: string; // Garante memberId se for salvo a partir do AuthContext
  name: string;
  email: string;
  role: string;
  mustChangePassword?: boolean;
}

interface LoginSuccessResponse {
  token: string;
  user: UserData;
}

/**
 * ===========================================================================
 * 🔐 Login no backend
 * - Alinha ao endpoint /api/auth/login
 * - Usa Axios global, token e user persistidos em localStorage
 * ===========================================================================
 */
export const login = async (email: string, password: string): Promise<LoginSuccessResponse> => {
  try {
    const response = await api.post<LoginSuccessResponse>('/api/auth/login', { email, password });
    console.log("🔎 Login API response:", response.data);

    setToken(response.data.token);
    setUser(response.data.user);

    return response.data;
  } catch (error: any) {
    console.error('[authFrontendService] Login error:', error);
    throw new Error(error.response?.data?.message || 'Erro ao fazer login');
  }
};

/**
 * ===========================================================================
 * 🚪 Logout
 * - Alinha ao endpoint /api/auth/logout
 * ===========================================================================
 */
export const logout = async (): Promise<void> => {
  try {
    await api.post('/api/auth/logout');
  } catch (err) {
    console.warn('[authFrontendService] Logout request failed (invalid/expired token).', err);
  } finally {
    removeToken();
    removeUser();
  }
};

/**
 * ===========================================================================
 * 🛡️ Valida o token no backend
 * - Alinha ao endpoint /api/auth/validate
 * ===========================================================================
 */
export const validateToken = async (): Promise<UserData | null> => {
  try {
    const response = await api.get<UserData>('/api/auth/validate');
    const user = response.data;

    if (!user || !user.id || !user.role) {
      console.error("[authFrontendService] validateToken: Dados de usuário inválidos recebidos");
      return null;
    }

    console.debug('[authFrontendService] validateToken success', user);
    return user;
  } catch (error) {
    console.error('[authFrontendService] validateToken error:', error);
    return null;
  }
};

/**
 * ===========================================================================
 * ✅ fetchCurrentMember – Busca dados do membro autenticado via /api/members/me
 * ===========================================================================
 */
export const fetchCurrentMember = async (): Promise<any> => {
  try {
    const response = await api.get("/api/members/me");

    if (!response.data?.id || !response.data?.role || !response.data?.email) {
      throw new Error("Dados inválidos retornados de /api/members/me");
    }

    console.log("🔄 fetchCurrentMember:", response.data);
    return response.data;
  } catch (error: any) {
    console.error("[authFrontendService] fetchCurrentMember error:", error);
    throw new Error(error.response?.data?.error || `Erro ao buscar dados do membro: HTTP ${error.response?.status}`);
  }
};

/**
 * ===========================================================================
 * Utilidades de localStorage
 * ===========================================================================
 */

/**
 * ✅ getToken – compatível com jwtToken ou token legado
 */
export const getToken = (): string | null => {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY) || null;
};

export const setToken = (token: string): void => {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
};

export const removeToken = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
};

/**
 * ✅ setUser agora salva memberId se presente
 */
export const setUser = (user: UserData): void => {
  // Alinha para sempre salvar memberId se estiver presente (caso AuthContext já traga)
  if (!user.memberId && user.id) user.memberId = user.id;
  console.log("⏺️ Salvando userData no localStorage:", user);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
};

/**
 * ✅ getUser lê mustChangePassword e memberId, compatível com objetos legados
 */
export const getUser = (): UserData | null => {
  const userJson = localStorage.getItem(USER_STORAGE_KEY);
  if (!userJson) return null;

  try {
    const parsed = JSON.parse(userJson) as UserData;
    // Fallback defensivo: sempre retorna memberId igual ao id caso ausente
    if (!parsed.memberId && parsed.id) parsed.memberId = parsed.id;
    if (!parsed.id || !parsed.role) throw new Error('Invalid user data in storage');
    return parsed;
  } catch (err) {
    console.warn('[authFrontendService] Error parsing user data:', err);
    removeUser();
    return null;
  }
};

export const removeUser = (): void => {
  localStorage.removeItem(USER_STORAGE_KEY);
};

/**
 * ===========================================================================
 * Cadastro
 * ===========================================================================
 */
export const signup = async (name: string, email: string, password: string) => {
  try {
    const response = await api.post('/api/auth/signup', { name, email, password });
    return response.data;
  } catch (error: any) {
    console.error('[authFrontendService] Signup error:', error);
    throw new Error(error.response?.data?.message || 'Erro ao realizar cadastro');
  }
};
