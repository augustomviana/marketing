/**
 * =======================================================================
 * ✅ frontend/src/components/ImportLeadsModal.tsx — Modal para importação de leads por CSV
 * -----------------------------------------------------------------------
 * Objetivo:
 * - Permitir upload em lote de leads via arquivo CSV (UTF-8, delimitado por vírgula)
 * - Selecionar a campanha de destino para os leads importados
 * - Baixar modelo válido de CSV
 * - Input customizado ("Selecionar arquivo") 100% em português
 * =======================================================================
 */

import React, { useState } from "react";
import { Dialog } from "@headlessui/react";
import { importLeadsCsv } from "@/services/leadService";
import { toast } from "react-hot-toast";
import { useCampaigns } from "@/contexts/CampaignsProvider";

interface ImportLeadsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ImportLeadsModal({ isOpen, onClose }: ImportLeadsModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");

  // ✅ Usa contexto global de campanhas, garantindo consistência e cache
  const { state } = useCampaigns();
  const campaigns = state.campaigns;

  console.log("Campanhas carregadas:", campaigns);

  /**
   * ✅ Submete o arquivo CSV + campanha selecionada
   * Envia para o backend via leadService
   */
  const handleSubmit = async () => {
    if (!file || !selectedCampaignId) {
      toast.error("Selecione um arquivo CSV e uma campanha de destino.");
      return;
    }

    try {
      setIsLoading(true);
      await importLeadsCsv(file, selectedCampaignId);
      toast.success("Leads importados com sucesso!");
      onClose();
    } catch (error) {
      console.error(error);
      toast.error("Erro ao importar leads.");
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * ✅ Permite download do modelo CSV
   * Inclui BOM UTF-8 para compatibilidade com Excel
   */
  const handleDownloadTemplate = () => {
    const BOM = "\uFEFF";
    const csvContent =
      `nome,telefone,observações\n` +
      `João Silva,5511999999999,Interessado\n` +
      `Maria Lima,5511988888888,Agendar ligação`;

    const blob = new Blob([BOM + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "modelo-leads.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="fixed z-50 inset-0 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4">
        <Dialog.Panel className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-xl w-full max-w-lg">
          <Dialog.Title className="text-lg font-semibold mb-4">
            Importar Leads por CSV
          </Dialog.Title>

          {/* ✅ Instruções para o usuário */}
          <div className="mb-4 text-sm text-zinc-700 dark:text-zinc-300">
            O arquivo deve conter as colunas:{" "}
            <strong>nome, telefone, observações</strong><br />
            Formato recomendado: <strong>CSV UTF-8 delimitado por vírgula</strong>.
          </div>

          <div className="mb-4">
            <button
              onClick={handleDownloadTemplate}
              className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 text-sm"
            >
              Baixar modelo CSV
            </button>
          </div>

          {/* ✅ Seleção da campanha de destino */}
          <div className="mb-4">
            <label className="block mb-1 font-medium">Selecionar campanha de destino:</label>
            <select
              className="w-full border rounded px-3 py-2 bg-white dark:bg-zinc-800"
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
            >
              <option value="">Selecione...</option>
              {Array.isArray(campaigns) &&
                campaigns.map((campaign) => (
                  <option key={campaign.id} value={campaign.id.toString()}>
                    {campaign.nome || campaign.name}
                  </option>
                ))}
            </select>
          </div>

          {/* ✅ Upload do CSV customizado (sem "Choose File" em inglês) */}
          <div className="mb-4">
            <label className="block mb-1 font-medium">Selecionar arquivo CSV:</label>
            
            {/* Botão customizado */}
            <label
              htmlFor="csv-upload"
              className="bg-blue-600 text-white px-3 py-2 rounded cursor-pointer hover:bg-blue-700 text-sm inline-block"
              style={{ marginRight: '1rem' }}
            >
              Selecionar arquivo
            </label>
            {/* Input invisível, funcional */}
            <input
              id="csv-upload"
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              style={{ display: "none" }}
            />
            {file && (
              <span className="text-xs mt-1 text-zinc-500 dark:text-zinc-400">
                Arquivo selecionado: <strong>{file.name}</strong>
              </span>
            )}
          </div>

          <div className="flex justify-end space-x-2 mt-6">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded bg-zinc-200 hover:bg-zinc-300 text-sm"
            >
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={isLoading}
              className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 text-sm"
            >
              {isLoading ? "Importando..." : "Importar Leads"}
            </button>
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
