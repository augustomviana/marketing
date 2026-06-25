/**
 * =============================================================================
 * ✅ useCampaignFields.ts (Custom Hook)
 * -----------------------------------------------------------------------------
 * Este hook abstrai a lógica de CRUD para Campos Personalizados de Campanha.
 * Ele encapsula chamadas REST do service + estado local React.
 *
 * Usos:
 * - Listar campos personalizados de uma campanha
 * - Criar novo campo
 * - Atualizar campo existente
 * - Excluir campo
 *
 * Exemplo de uso em um componente:
 * 
 * const {
 *   fields,
 *   loading,
 *   error,
 *   loadFields,
 *   createField,
 *   updateField,
 *   deleteField
 * } = useCampaignFields(campaignId);
 * 
 * loadFields(); // para buscar ao abrir modal
 * 
 * -----------------------------------------------------------------------------
 * Lógica:
 * - Usa useState para armazenar lista de campos
 * - Usa useCallback para memoizar carregamento
 * - Mantém estado de loading e error
 * - CRUD sincroniza com servidor + estado local
 * 
 * =============================================================================
 */

import { useState, useCallback } from "react";
import {
  fetchCampaignFields,
  createCampaignField,
  updateCampaignField,
  deleteCampaignField
} from "@/services/campaignApiService";

/**
 * ================================================================
 * ✅ Hook principal
 * ---------------------------------------------------------------
 * Recebe o ID da campanha como parâmetro.
 * ---------------------------------------------------------------
 * Exemplo:
 * const { fields, loadFields } = useCampaignFields(123);
 * ================================================================
 */
export function useCampaignFields(campaignId: number) {
  /**
   * --------------------------------------------------------------
   * ✅ Estado local
   * --------------------------------------------------------------
   * fields    -> array com todos os campos da campanha
   * loading   -> indica carregamento em andamento
   * error     -> armazena mensagem de erro (string)
   * --------------------------------------------------------------
   */
  const [fields, setFields] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * --------------------------------------------------------------
   * ✅ Carregar campos do backend
   * --------------------------------------------------------------
   * - GET /api/campaigns/:campaignId/fields
   * - Atualiza estado local
   * --------------------------------------------------------------
   */
  const loadFields = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCampaignFields(campaignId);
      setFields(data);
    } catch (err: any) {
      setError(err?.message || "Erro ao carregar campos personalizados.");
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  /**
   * --------------------------------------------------------------
   * ✅ Criar um novo campo personalizado
   * --------------------------------------------------------------
   * - POST /api/campaigns/:campaignId/fields
   * - Adiciona ao estado local se sucesso
   * --------------------------------------------------------------
   */
  const createField = async (payload: any) => {
    const newField = await createCampaignField(campaignId, payload);
    setFields((prev) => [...prev, newField]);
    return newField;
  };

  /**
   * --------------------------------------------------------------
   * ✅ Atualizar um campo personalizado existente
   * --------------------------------------------------------------
   * - PATCH /api/campaigns/fields/:fieldId
   * - Atualiza o estado local com o campo editado
   * --------------------------------------------------------------
   */
  const updateField = async (fieldId: number, payload: any) => {
    const updated = await updateCampaignField(fieldId, payload);
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? updated : f))
    );
    return updated;
  };

  /**
   * --------------------------------------------------------------
   * ✅ Excluir um campo personalizado
   * --------------------------------------------------------------
   * - DELETE /api/campaigns/fields/:fieldId
   * - Remove do estado local se sucesso
   * --------------------------------------------------------------
   */
  const deleteField = async (fieldId: number) => {
    await deleteCampaignField(fieldId);
    setFields((prev) => prev.filter((f) => f.id !== fieldId));
  };

  /**
   * --------------------------------------------------------------
   * ✅ Retorno do hook
   * --------------------------------------------------------------
   * Expondo:
   * - fields: lista atual
   * - loading: status de carregamento
   * - error: eventual mensagem de erro
   * - loadFields: para buscar do backend
   * - createField: para adicionar novo
   * - updateField: para editar
   * - deleteField: para remover
   * --------------------------------------------------------------
   */
  return {
    fields,
    loading,
    error,
    loadFields,
    createField,
    updateField,
    deleteField,
  };
}
