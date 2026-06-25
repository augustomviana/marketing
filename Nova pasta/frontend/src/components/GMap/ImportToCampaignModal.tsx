//frontend/src/components/GMap/ImportToCampaignModal.tsx
/**
 * ========================================================================
 * ✅ ImportToCampaignModal.tsx (corrigido)
 * ------------------------------------------------------------------------
 * Modal de Importação de Leads do GMap para uma campanha existente.
 * 🔧 Correção aplicada:
 * - Corrigida a rota POST para /api/gmap-extractions/:extractionId/import-to-campaign
 * - Envio correto do campaignId no corpo da requisição.
 * - Corrigido setCampaigns para extrair array de campanhas da resposta da API.
 * ========================================================================
 */

import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { toast } from "react-toastify";
import axios from "axios";

interface Campaign {
  id: string;
  name: string;
}

interface ImportToCampaignModalProps {
  open: boolean;
  onClose: () => void;
  leads: any[];
  extractionId: string; // ✅ NOVO: ID da extração para montar a rota correta
}

export const ImportToCampaignModal: React.FC<ImportToCampaignModalProps> = ({
  open,
  onClose,
  leads,
  extractionId, // ✅ NOVO
}) => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [loading, setLoading] = useState(false);

  // 🔄 Carrega as campanhas ao abrir o modal
  useEffect(() => {
    if (!open) return;

    const fetchCampaigns = async () => {
      try {
        console.log("📡 Buscando campanhas...");
        const response = await axios.get("/api/campaigns", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("jwtToken")}`,
          },
        });
        console.log("📥 Campanhas carregadas:", response.data);
        // Corrigido: extrair o array correto da resposta da API
        setCampaigns(response.data.campaigns || []);
      } catch (error) {
        console.error("❌ Erro ao carregar campanhas", error);
        toast.error("Erro ao carregar campanhas");
      }
    };

    fetchCampaigns();
  }, [open]);

  // 🚀 Envia os leads para a campanha selecionada
  const handleImport = async () => {
    console.log("📥 handleImport chamado");
    console.log("📌 selectedCampaignId:", selectedCampaignId);
    console.log("📦 leads.length:", leads?.length);

    if (!selectedCampaignId) {
      toast.warning("Selecione uma campanha");
      return;
    }

    if (!leads || leads.length === 0) {
      toast.warning("Não há leads para importar");
      return;
    }

    setLoading(true);
    try {
      // ✅ CORREÇÃO DE ROTA E PAYLOAD
      const response = await axios.post(
        `/api/gmap-extractions/${extractionId}/import-to-campaign`,
        { campaignId: selectedCampaignId },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("jwtToken")}`,
          },
        }
      );

      console.log("✅ Resposta da API:", response.data);
      toast.success(`Importação concluída: ${response.data.total} leads`);
      onClose();
    } catch (error: any) {
      console.error("❌ Erro ao importar leads:", error);

      if (error.response) {
        console.error("🧐 Detalhes do erro:", error.response.data);
      }

      toast.error("Erro ao importar leads");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Importar para Campanha</DialogTitle>
          <DialogDescription>
            Escolha uma campanha ativa para importar os leads extraídos.
          </DialogDescription>
        </DialogHeader>

        {/* 🔽 Select de campanha com label visível após seleção */}
        <div className="space-y-4">
          <Select
            value={selectedCampaignId}
            onValueChange={(value) => {
              console.log("🎯 Campanha selecionada:", value);
              setSelectedCampaignId(value);
            }}
          >
            <SelectTrigger className="w-full">
              {selectedCampaignId ? (
                <span>
                  {
                    campaigns.find(
                      (c) => String(c.id) === selectedCampaignId
                    )?.name ?? "Selecionado"
                  }
                </span>
              ) : (
                <span className="text-muted-foreground">
                  Selecione uma campanha
                </span>
              )}
            </SelectTrigger>
            <SelectContent>
              {campaigns.map((campaign) => (
                <SelectItem key={campaign.id} value={String(campaign.id)}>
                  {campaign.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* ✅ Botões de ação */}
        <DialogFooter className="mt-6">
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              console.log("🟢 Botão Importar clicado");
              handleImport();
            }}
            disabled={loading || !selectedCampaignId}
          >
            {loading ? "Importando..." : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportToCampaignModal;
