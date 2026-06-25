/**
 * ============================================================================ 
 * ✅ frontend/src/contexts/SettingsProvider.tsx 
 * ---------------------------------------------------------------------------- 
 * Contexto global para Configurações do Sistema.
 * 
 * Objetivo:
 * - Carregar configurações na inicialização.
 * - Expor configs e métodos para salvar/atualizar.
 * - Armazenar estado de loading e erros.
 * 
 * Integra-se com:
 * - systemConfigService.ts (API REST)
 * - Auth (token JWT)
 * - Protegido por role ADMIN.
 * ============================================================================ 
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback
} from 'react';
import axios from 'axios';
import { getSystemConfig, updateSystemConfig } from '../services/systemConfigService';
import { useAuth } from '@/contexts/AuthContext';
import { getToken as getAuthToken } from '@/services/authFrontendService';
import { useMember } from '@/contexts/MemberContext'; // ✅ Adicionado para obter a role do usuário

/**
 * ============================================================================ 
 * ✅ Tipo local SystemConfigMap
 * ---------------------------------------------------------------------------- 
 * - Representa todas as configs como um map key-value (string -> string).
 * - Exemplo: { timeout: "300", logLevel: "Info" } 
 * ============================================================================ 
 */
type SystemConfigMap = Record<string, string>;

/**
 * ============================================================================ 
 * ✅ Tipo do contexto SettingsContext 
 * ============================================================================ 
 */
interface SettingsContextType {
  configs: SystemConfigMap;
  loading: boolean;
  error: string | null;
  refreshConfigs: () => Promise<void>;
  saveConfig: (key: string, value: string) => Promise<void>;
}

/**
 * ============================================================================ 
 * ✅ Contexto React 
 * ============================================================================ 
 */
const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

/**
 * ============================================================================ 
 * ✅ Provider 
 * ============================================================================ 
 */
export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, token: authToken, logout } = useAuth();
  const { member } = useMember(); // ✅ Role do membro autenticado
  const [configs, setConfigs] = useState<SystemConfigMap>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * ---------------------------------------------------------------------------- 
   * 🔹 Token JWT
   * - Primeiro do AuthContext, depois do service/localStorage
   * ---------------------------------------------------------------------------- 
   */
  const getTokenLocal = () => authToken ?? getAuthToken() ?? localStorage.getItem('jwtToken') ?? '';

  /**
   * ---------------------------------------------------------------------------- 
   * ✅ Carregar configs na inicialização
   * - Apenas para usuários ADMIN (evita erro 403 no backend)
   * ---------------------------------------------------------------------------- 
   */
  const loadConfigs = useCallback(async () => {
    if (!isAuthenticated) return;
    if (member?.role !== 'ADMIN') {
      console.info('🔒 [SettingsProvider] Ignorando carregamento: usuário não é ADMIN.');
      return;
    }

    setLoading(true);
    setError(null);

    const token = getTokenLocal();
    console.debug('SettingsProvider.loadConfigs token:', token);
    if (!token) {
      console.warn('⚠️ JWT ausente — realizando logout');
      logout();
      return;
    }

    try {
      const data = await getSystemConfig(token);
      setConfigs(data);
    } catch (err: unknown) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      console.debug('SettingsProvider.loadConfigs error status:', status);
      if (status === 401) {
        console.error('❌ Unauthorized — realizando logout');
        logout();
      } else {
        console.error('❌ [SettingsProvider] Erro ao carregar configs:', err);
        setError((err as any).message || 'Erro desconhecido');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, authToken, logout, member?.role]);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  /**
   * ---------------------------------------------------------------------------- 
   * ✅ Atualizar uma configuração específica
   * - Apenas ADMIN pode executar (validação do backend garante)
   * ---------------------------------------------------------------------------- 
   */
  const saveConfig = useCallback(async (key: string, value: string) => {
    if (!isAuthenticated) return;
    setError(null);
    setLoading(true);

    const token = getTokenLocal();
    console.debug('SettingsProvider.saveConfig token:', token);
    if (!token) {
      console.warn('⚠️ JWT ausente — realizando logout');
      logout();
      return;
    }

    try {
      const updated = await updateSystemConfig(key, value, token);
      setConfigs(prev => ({ ...prev, [updated.key]: updated.value }));
    } catch (err: unknown) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      console.debug('SettingsProvider.saveConfig error status:', status);
      if (status === 401) {
        console.error('❌ Unauthorized on save — realizando logout');
        logout();
      } else {
        console.error('❌ [SettingsProvider] Erro ao salvar config:', err);
        setError((err as any).message || 'Erro desconhecido');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, authToken, logout]);

  return (
    <SettingsContext.Provider
      value={{ configs, loading, error, refreshConfigs: loadConfigs, saveConfig }}>
      {children}
    </SettingsContext.Provider>
  );
};

/**
 * ============================================================================ 
 * ✅ Hook personalizado 
 * ============================================================================ 
 */
export function useSettings(): SettingsContextType {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings deve ser usado dentro de um SettingsProvider');
  }
  return context;
}
