/**
 * =============================================================================
 * ✅ GroupsProvider – Contexto Global do Módulo Grupos (Enterprise Ready)
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Gerenciar estado global de grupos de WhatsApp para toda a aplicação.
 * - Centralizar operações de CRUD, importação, exportação e atualização em massa.
 * - Controlar fetch e atualização em tempo real de grupos (via REST e WebSocket).
 * - Isolar lógica de integração com backend (REST) e eventos de sincronização.
 * - Manter filtros, loading e erros sincronizados entre todos os componentes.
 *
 * Uso:
 * - Deve envolver o app/área autenticada para disponibilizar grupos via contexto.
 * - Utilizar o hook `useGroups()` para acesso a grupos, loading, erro e métodos.
 * - Permite uso em múltiplos componentes (listagem, importação, edição, etc).
 *
 * Garantias:
 * - Atualiza grupos automaticamente após qualquer operação (adicionar, editar, remover, importar).
 * - Reflete alterações feitas em tempo real (WebSocket) sem recarregar a página.
 * - Permite manipular grupos mesmo sem conexão ativa do WhatsApp (desde que sessão válida).
 * - Isola e centraliza todos os acessos à API de grupos, garantindo rastreabilidade.
 * - Fornece tratamento de erros e loading global, pronto para UX avançado.
 *
 * Dependências:
 * - useWhatsapp (para obter sessionId, usuário, socket)
 * - Serviços REST do grupo (groupService.ts)
 * - Tipagens de grupo (types/Group.ts)
 *
 * Observações:
 * - O Provider é resiliente a falhas de conexão e a mudanças de sessão.
 * - Pode ser facilmente estendido para multi-tenant, quotas e permissões avançadas.
 * - Segue padrão de comentários do CampaignsProvider, pronto para auditorias técnicas.
 * =============================================================================
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";
import type { Group } from "@/types/Group";
import {
  getGroupsREST,
  createGroupREST,
  updateGroupREST,
  deleteGroupREST,
  importGroupsREST,
  exportGroupsREST,
  bulkUpdateGroupsREST,
} from "@/services/groupService";

// Tipagem para o contexto global de grupos
interface GroupsContextType {
  groups: Group[];                        // Lista de grupos carregados
  loading: boolean;                       // Status de loading global para operações do módulo
  error: string | null;                   // Último erro ocorrido em operações de grupos
  fetchGroups: (filters?: any) => void;   // Busca grupos no backend (filtro opcional)
  addGroup: (data: Partial<Group>) => Promise<void>;
  editGroup: (id: string, data: Partial<Group>) => Promise<void>;
  removeGroup: (id: string) => Promise<void>;
  importGroups: (groups: Partial<Group>[]) => Promise<any>;
  exportGroups: (params?: any) => Promise<Blob>;
  bulkUpdateGroups: (groupIds: string[], updates: any) => Promise<any>;
}

// Criação do contexto
const GroupsContext = createContext<GroupsContextType | undefined>(undefined);

// Provider principal do módulo de grupos
export const GroupsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Hooks para contexto WhatsApp (sessionId = escopo multi-tenant)
  const { socket, user, connection } = useWhatsapp();
  const sessionId = connection?.sessionId;

  // Estado global do módulo
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filtros ativos salvos entre fetchs (busca, paginação, etc)
  const filtersRef = useRef<any>({});

  /**
   * Busca todos os grupos do backend.
   * Não exige conexão WhatsApp ativa – permite uso mesmo offline.
   * 
   * @param filters Filtros opcionais para busca avançada.
   */
  const fetchGroups = useCallback(
    async (filters = {}) => {
      if (!sessionId || !user) return; // Permite fetch mesmo sem WhatsApp "CONNECTED"
      setLoading(true);
      setError(null);
      filtersRef.current = filters;
      try {
        const data = await getGroupsREST({ ...filters, sessionId });
        setGroups(data);
      } catch (e: any) {
        setError(e.message || "Erro ao buscar grupos");
      }
      setLoading(false);
    },
    [sessionId, user]
  );

  /**
   * Adiciona um novo grupo via API REST.
   * Não exige WhatsApp conectado – permite criar grupos offline.
   */
  const addGroup = useCallback(
    async (groupData: Partial<Group>) => {
      if (!sessionId || !user)
        throw new Error("Sessão ou usuário não disponível");
      setLoading(true);
      setError(null);
      try {
        await createGroupREST({ ...groupData, sessionId });
        await fetchGroups(filtersRef.current); // Atualiza lista após criar
      } catch (e: any) {
        setError(e.message || "Erro ao adicionar grupo");
        throw e;
      }
      setLoading(false);
    },
    [sessionId, user, fetchGroups]
  );

  /**
   * Edita dados de um grupo existente.
   */
  const editGroup = useCallback(
    async (id: string, groupData: Partial<Group>) => {
      if (!sessionId || !user)
        throw new Error("Sessão ou usuário não disponível");
      setLoading(true);
      setError(null);
      try {
        await updateGroupREST(id, { ...groupData, id, sessionId });
        await fetchGroups(filtersRef.current); // Atualiza lista após editar
      } catch (e: any) {
        setError(e.message || "Erro ao editar grupo");
        throw e;
      }
      setLoading(false);
    },
    [sessionId, user, fetchGroups]
  );

  /**
   * Remove um grupo.
   */
  const removeGroup = useCallback(
    async (id: string) => {
      if (!sessionId || !user)
        throw new Error("Sessão ou usuário não disponível");
      setLoading(true);
      setError(null);
      try {
        await deleteGroupREST(id, sessionId);
        await fetchGroups(filtersRef.current); // Atualiza lista após remover
      } catch (e: any) {
        setError(e.message || "Erro ao remover grupo");
        throw e;
      }
      setLoading(false);
    },
    [sessionId, user, fetchGroups]
  );

  /**
   * Importa grupos em lote (CSV ou similar).
   * Permite uso mesmo sem WhatsApp conectado.
   */
  const importGroups = useCallback(
    async (groups: Partial<Group>[]) => {
      if (!sessionId || !user)
        throw new Error("Sessão ou usuário não disponível");
      setLoading(true);
      setError(null);
      try {
        await importGroupsREST(groups, sessionId);
        await fetchGroups(filtersRef.current); // Atualiza lista após importar
      } catch (e: any) {
        setError(e.message || "Erro ao importar grupos");
        throw e;
      }
      setLoading(false);
    },
    [sessionId, user, fetchGroups]
  );

  /**
   * Exporta grupos como arquivo (CSV, Excel, etc)
   */
  const exportGroups = useCallback(
    async (params: any = {}) => {
      if (!sessionId || !user)
        throw new Error("Sessão ou usuário não disponível");
      try {
        return await exportGroupsREST({ ...params, sessionId });
      } catch (e: any) {
        setError(e.message || "Erro ao exportar grupos");
        throw e;
      }
    },
    [sessionId, user]
  );

  /**
   * Atualiza em massa diversos grupos.
   */
  const bulkUpdateGroups = useCallback(
    async (groupIds: string[], updates: any) => {
      if (!sessionId || !user)
        throw new Error("Sessão ou usuário não disponível");
      setLoading(true);
      setError(null);
      try {
        await bulkUpdateGroupsREST(groupIds, updates, sessionId);
        await fetchGroups(filtersRef.current); // Atualiza lista após editar em massa
      } catch (e: any) {
        setError(e.message || "Erro na edição em massa");
        throw e;
      }
      setLoading(false);
    },
    [sessionId, user, fetchGroups]
  );

  /**
   * Atualização automática via eventos WebSocket (criação, edição, remoção de grupo em tempo real)
   */
  useEffect(() => {
    if (!socket) return;
    const onGroupChange = () => fetchGroups(filtersRef.current);
    socket.on("group:created", onGroupChange);
    socket.on("group:updated", onGroupChange);
    socket.on("group:deleted", onGroupChange);

    return () => {
      socket.off("group:created", onGroupChange);
      socket.off("group:updated", onGroupChange);
      socket.off("group:deleted", onGroupChange);
    };
  }, [socket, fetchGroups]);

  /**
   * Fetch inicial de grupos ao montar Provider (apenas se sessão ativa e usuário presentes)
   */
  useEffect(() => {
    if (sessionId && user) {
      fetchGroups();
    }
  }, [sessionId, user, fetchGroups]);

  // Exposição pública do contexto
  return (
    <GroupsContext.Provider
      value={{
        groups,
        loading,
        error,
        fetchGroups,
        addGroup,
        editGroup,
        removeGroup,
        importGroups,
        exportGroups,
        bulkUpdateGroups,
      }}
    >
      {children}
    </GroupsContext.Provider>
  );
};

/**
 * Hook customizado para consumir o contexto de grupos em qualquer componente.
 * Lança erro se usado fora do Provider.
 */
export function useGroups() {
  const context = useContext(GroupsContext);
  if (!context) {
    throw new Error("useGroups must be used within a GroupsProvider");
  }
  return context;
}
