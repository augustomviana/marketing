/**
 * ============================================================================
 * ✅ CampaignFieldsModal.tsx
 * ----------------------------------------------------------------------------
 * Modal para gerenciar CAMPOS PERSONALIZADOS de uma campanha
 * ----------------------------------------------------------------------------
 * ⚙️ Funcionalidades:
 * - Lista os campos já cadastrados (para o campaignId)
 * - Permite criar novos campos personalizados
 * - Permite editar campos existentes
 * - Permite excluir campos
 * - Integra-se com o hook useCampaignFields (API CRUD)
 * - campaignId (número da campanha)
 * - onClose (callback)
 * - Integra-se com o hook useCampaignFields (API CRUD)
 * ----------------------------------------------------------------------------
 * ✔️ Totalmente comentado para facilitar manutenção e evolução
 * ✔️ Pensado para uso em produção
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { X, Trash2, Pencil } from "lucide-react";
import { useCampaignFields } from "@/hooks/useCampaignFields";
import toast from "react-hot-toast";

interface Props {
  campaignId: number;
  onClose: () => void;
}

/**
 * ✅ Tipo para estado local do formulário
 */
interface FieldFormState {
  id?: number;
  label: string;
  type: string;
  options?: string[];
  required: boolean;
  order: number;
}

/**
 * =============================================================================
 * ✅ Componente Principal
 * =============================================================================
 */
const CampaignFieldsModal: React.FC<Props> = ({ campaignId, onClose }) => {
  /**
   * ---------------------------------------------------------------
   * ✅ Estado local: campo em edição ou criação
   * ---------------------------------------------------------------
   */
  const [editingField, setEditingField] = useState<FieldFormState | null>(null);

  /**
   * ---------------------------------------------------------------
   * ✅ Hook customizado para CRUD
   * ---------------------------------------------------------------
   * ⚠️ Corrigido: usa loadFields (que é o nome real do hook)
   * ---------------------------------------------------------------
   */
  const {
    fields,
    loading,
    createField,
    updateField,
    deleteField,
    loadFields,
  } = useCampaignFields(campaignId);

  /**
   * ---------------------------------------------------------------
   * ✅ Load inicial ao abrir modal
   * ---------------------------------------------------------------
   */
  useEffect(() => {
    loadFields();
  }, [campaignId, loadFields]);

  /**
   * ---------------------------------------------------------------
   * ✅ Salva campo (create ou update)
   * ---------------------------------------------------------------
   */
  const handleSave = async () => {
    if (!editingField) return;
    if (!editingField.label.trim() || !editingField.type) {
      toast.error("Preencha todos os campos obrigatórios.");
      return;
    }

    try {
      if (editingField.id) {
        await updateField(editingField.id, editingField);
        toast.success("Campo atualizado com sucesso!");
      } else {
        await createField(editingField);
        toast.success("Campo criado com sucesso!");
      }
      setEditingField(null);
      loadFields();
    } catch (err: any) {
      toast.error(err?.message || "Erro ao salvar campo.");
    }
  };

  /**
   * ---------------------------------------------------------------
   * ✅ Exclui um campo existente
   * ---------------------------------------------------------------
   */
  const handleDelete = async (fieldId: number) => {
    if (!confirm("Tem certeza que deseja excluir este campo?")) return;
    try {
      await deleteField(fieldId);
      toast.success("Campo excluído com sucesso!");
      loadFields();
    } catch (err: any) {
      toast.error(err?.message || "Erro ao excluir campo.");
    }
  };

  /**
   * ---------------------------------------------------------------
   * ✅ Formulário para criar/editar campo
   * ---------------------------------------------------------------
   */
  const renderEditor = () => {
    if (!editingField) return null;

    return (
      <div className="border p-4 rounded-lg bg-gray-50 mt-4">
        <h3 className="text-lg font-semibold mb-3">
          {editingField.id ? "Editar Campo" : "Novo Campo"}
        </h3>

        {/* Label */}
        <div className="mb-3">
          <label className="block text-sm font-medium mb-1">Rótulo *</label>
          <input
            type="text"
            className="border rounded w-full p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={editingField.label}
            onChange={(e) =>
              setEditingField({ ...editingField, label: e.target.value })
            }
            placeholder="Ex.: Idade, Nome do Curso..."
          />
        </div>

        {/* Tipo */}
        <div className="mb-3">
          <label className="block text-sm font-medium mb-1">Tipo *</label>
          <select
            className="border rounded w-full p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={editingField.type}
            onChange={(e) =>
              setEditingField({ ...editingField, type: e.target.value })
            }
          >
            <option value="">Selecione o tipo...</option>
            <option value="text">Texto</option>
            <option value="number">Número</option>
            <option value="select">Seleção</option>
            <option value="radio">Botões de Opção (única escolha)</option>
          </select>
        </div>

        {/* Opções (para select/radio) */}
        {(editingField.type === "select" || editingField.type === "radio") && (
          <div className="mb-3">
            <label className="block text-sm font-medium mb-1">
              Opções (uma por linha)
            </label>
            <textarea
              className="border rounded w-full p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              value={editingField.options?.join("\n") || ""}
              onChange={(e) =>
                setEditingField({
                  ...editingField,
                  options: e.target.value
                    .split("\n")
                    .map((opt) => opt.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Ex.: Opção 1\nOpção 2"
            />
          </div>
        )}

        {/* Requisitos e ordem */}
        <div className="flex items-center gap-4 mb-3">
          <label className="flex items-center text-sm">
            <input
              type="checkbox"
              className="mr-2"
              checked={editingField.required}
              onChange={(e) =>
                setEditingField({
                  ...editingField,
                  required: e.target.checked,
                })
              }
            />
            Obrigatório
          </label>

          <div>
            <label className="block text-sm font-medium mb-1">Ordem</label>
            <input
              type="number"
              className="border rounded w-20 p-1 text-sm"
              value={editingField.order}
              onChange={(e) =>
                setEditingField({
                  ...editingField,
                  order: parseInt(e.target.value) || 0,
                })
              }
            />
          </div>
        </div>

        {/* Ações */}
        <div className="flex gap-2 mt-4">
          <button
            onClick={handleSave}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm"
          >
            Salvar
          </button>
          <button
            onClick={() => setEditingField(null)}
            className="bg-gray-200 text-gray-800 px-4 py-2 rounded hover:bg-gray-300 text-sm"
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  };

  /**
   * ---------------------------------------------------------------
   * ✅ Renderização Principal do Modal
   * ---------------------------------------------------------------
   */
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative bg-white rounded-2xl shadow-lg w-full max-w-2xl p-6 overflow-y-auto max-h-[90vh]">
        {/* Botão Fechar */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition"
          aria-label="Fechar Modal"
        >
          <X size={20} />
        </button>

        <h2 className="text-2xl font-bold mb-4">Campos Personalizados</h2>

        {loading ? (
          <div className="text-center text-gray-500 py-4">Carregando campos...</div>
        ) : (
          <>
            {fields.length === 0 && (
              <div className="text-gray-400 text-sm mb-4">
                Nenhum campo personalizado cadastrado ainda.
              </div>
            )}

            <ul className="space-y-2">
              {fields.map((field) => (
                <li
                  key={field.id}
                  className="flex items-center justify-between border rounded p-3 hover:bg-gray-50"
                >
                  <div>
                    <div className="font-medium">{field.label}</div>
                    <div className="text-xs text-gray-500">
                      Tipo: {field.type}{" "}
                      {field.required && (
                        <span className="ml-2 text-red-500">*obrigatório*</span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditingField(field)}
                      className="text-blue-600 hover:underline text-xs flex items-center gap-1"
                    >
                      <Pencil size={14} /> Editar
                    </button>
                    <button
                      onClick={() => handleDelete(field.id)}
                      className="text-red-500 hover:underline text-xs flex items-center gap-1"
                    >
                      <Trash2 size={14} /> Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <button
              onClick={() =>
                setEditingField({
                  label: "",
                  type: "",
                  required: false,
                  order: fields.length + 1,
                })
              }
              className="mt-5 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm"
            >
              + Adicionar Novo Campo
            </button>
          </>
        )}

        {renderEditor()}
      </div>
    </div>
  );
};

export default CampaignFieldsModal;
