//frontend/src/components/campaigns/MassSendProgressModal.tsx


/**
 * MassSendProgressModal.tsx
 * -------------------------------------------------------
 * Modal bloqueante exibindo o progresso do envio em massa em tempo real.
 * - Recebe atualizações pelo contexto CampaignsProvider (via evento Socket.IO).
 * - Exibe progresso percentual, contadores, status e finalização.
 * - Não pode ser fechado manualmente até finalizar o envio.
 * - UX: Loader animado, feedback de sucesso/falha, resumo ao final.
 * Uso:
 * - Renderize no topo das páginas de campanha (ou global no CampaignsProvider).
 * - Reage a mudanças em state.progress do contexto.
 */

import React, { useMemo } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCampaigns } from "@/contexts/CampaignsProvider";

interface Props {
  campaignId: number;
}

const MassSendProgressModal: React.FC<Props> = ({ campaignId }) => {
  // Estado global do contexto de campanhas (progress por campanha)
  const { state } = useCampaigns();
  const progress = state.progress[campaignId];

  // Determina se o modal deve estar aberto: só abre durante envio em massa
  const open = !!progress && !progress.finished;

  // Cálculo de percentual (protege contra divisão por zero)
  const percent = useMemo(() => {
    if (!progress || !progress.total) return 0;
    return Math.round((progress.current / progress.total) * 100);
  }, [progress]);

  // Título e feedback visual
  function renderTitle() {
    if (!progress) return null;
    if (progress.finished && progress.current === progress.total) {
      return (
        <span className="flex items-center gap-2 text-green-600 font-bold">
          <CheckCircle2 className="w-5 h-5" /> Envio em Massa Finalizado!
        </span>
      );
    }
    if (progress.finished) {
      return (
        <span className="flex items-center gap-2 text-yellow-600 font-bold">
          <XCircle className="w-5 h-5" /> Envio Interrompido
        </span>
      );
    }
    return (
      <span className="flex items-center gap-2 text-blue-600 font-bold">
        <Loader2 className="w-5 h-5 animate-spin" /> Enviando Mensagens...
      </span>
    );
  }

  // Resumo final (pode ser expandido para mostrar erros/sucesso por tipo)
  function renderSummary() {
    if (!progress?.finished) return null;
    return (
      <div className="text-gray-700 mt-2 text-base">
        Total enviado: <b>{progress.current}</b> de <b>{progress.total}</b>
        <br />
        {/* Aqui pode exibir quantidade de erros/sucessos se o backend detalhar */}
      </div>
    );
  }

  return (
    <Dialog open={open}>
      <DialogContent className="max-w-md w-full text-center">
        <DialogTitle>{renderTitle()}</DialogTitle>
        <div className="my-4">
          <div className="w-full bg-gray-200 rounded-full h-4">
            <div
              className={`h-4 rounded-full transition-all duration-500 ${
                percent === 100 ? "bg-green-600" : "bg-blue-500"
              }`}
              style={{ width: `${percent}%` }}
            ></div>
          </div>
          <div className="mt-2 text-sm text-gray-600">
            {progress?.current || 0} de {progress?.total || 0} mensagens enviadas ({percent}%)
          </div>
        </div>
        {renderSummary()}
        {progress?.finished && (
          <Button
            className="mt-4 w-full bg-blue-600 text-white"
            onClick={() => window.location.reload()} // Pode refinar para apenas fechar modal e atualizar estado, se preferir
          >
            OK, fechar
          </Button>
        )}
        {!progress?.finished && (
          <div className="mt-4 text-xs text-gray-500 italic">
            Não feche esta janela até o envio terminar.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default MassSendProgressModal;
