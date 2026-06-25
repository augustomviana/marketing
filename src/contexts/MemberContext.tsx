/**
 * =============================================================================
 * ✅ frontend/src/contexts/MemberContext.tsx
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Fornecer o contexto global com os dados do membro autenticado (Member).
 * - Permitir acesso à role, status, ID e outros dados úteis do membro atual.
 * - Carrega automaticamente via API ao inicializar a aplicação.
 *
 * Integra-se com:
 * - AuthContext → para garantir que há usuário autenticado.
 * - memberService.getCurrentMember() → chamada REST protegida.
 *
 * Uso típico:
 * - Verificação de permissões por role.
 * - Identificação do membro logado em múltiplos módulos.
 * - Condicionais de exibição baseadas em perfil.
 * =============================================================================
 */

import React, {
    createContext,
    useContext,
    useState,
    useEffect,
    ReactNode,
  } from 'react';
  import { getCurrentMember } from '@/services/memberService';
  import { useAuth } from '@/contexts/AuthContext';
  
  /**
   * ============================================================================
   * ✅ Tipo Member
   * ----------------------------------------------------------------------------
   * - Estrutura esperada para o membro retornado da API.
   * - Alinhado ao modelo "Member" no backend.
   * ============================================================================
   */
  interface Member {
    id: string;
    userId: string;
    role: 'ADMIN' | 'EDITOR' | 'VIEWER'; // Adicione mais se necessário
    status: 'ACTIVE' | 'INVITED' | 'BLOCKED'; // Alinhe com seu enum
    workspaceId: string;
    createdAt: string;
    updatedAt: string;
    [key: string]: any; // Permite extensões futuras sem quebrar
  }
  
  /**
   * ============================================================================
   * ✅ Tipo do contexto
   * ============================================================================
   */
  interface MemberContextType {
    member: Member | null;
    loading: boolean;
    error: string | null;
    refreshMember: () => Promise<void>;
  }
  
  /**
   * ============================================================================
   * ✅ Criação do Contexto React
   * ============================================================================
   */
  const MemberContext = createContext<MemberContextType | undefined>(undefined);
  
  /**
   * ============================================================================
   * ✅ Provider do Contexto
   * - Responsável por buscar e armazenar o membro atual autenticado.
   * ============================================================================
   */
  export const MemberProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { isAuthenticated, logout } = useAuth();
    const [member, setMember] = useState<Member | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
  
    /**
     * 🔄 Requisição para obter dados do membro logado
     */
    const fetchMember = async () => {
      setLoading(true);
      setError(null);
  
      try {
        const response = await getCurrentMember();
        console.log("[MemberContext] Membro carregado:", response);
        setMember(response);
      } catch (err) {
        console.error('❌ Erro ao buscar membro atual:', err);
        setError((err as any).message || 'Erro ao carregar membro');
        // ⚠️ Se houver erro 401, desconecta o usuário
        if ((err as any)?.response?.status === 401) {
          logout();
        }
      } finally {
        setLoading(false);
      }
    };
  
    /**
     * 🚀 Busca automática ao inicializar o contexto
     */
    useEffect(() => {
      if (isAuthenticated) {
        fetchMember();
      }
    }, [isAuthenticated]);
  
    return (
      <MemberContext.Provider
        value={{
          member,
          loading,
          error,
          refreshMember: fetchMember,
        }}
      >
        {children}
      </MemberContext.Provider>
    );
  };
  
  /**
   * ============================================================================
   * ✅ Hook personalizado para consumir o contexto
   * ============================================================================
   */
  export function useMember(): MemberContextType {
    const context = useContext(MemberContext);
    if (!context) {
      throw new Error('useMember deve ser usado dentro de um <MemberProvider>');
    }
    return context;
  }
  