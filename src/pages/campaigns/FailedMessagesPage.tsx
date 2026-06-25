/**
 * FailedMessagesPage.tsx
 * -----------------------------------------------
 * Tela de listagem e reenvio manual de mensagens de campanha com status 'erro'.
 * - Busca mensagens com erro via backend, mostrando detalhes do lead, erro, etc.
 * - Permite seleção individual ou em lote para reenvio.
 * - Limita seleção em 500 para evitar flood.
 * - Feedback visual (modal bloqueante) para progresso de reenvio.
 * - Altamente escalável, UX profissional.
 */

import React, { useEffect, useState } from "react";
import { resendFailedMessages, fetchFailedMessages } from "@/services/campaignApiService";
import { useCampaigns } from "@/contexts/CampaignsProvider";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface FailedMessage {
  id: number;
  status: string;
  erro: string;
  lead: {
    nome: string;
    whatsapp: string;
    status: string;
  };
}

interface Props {
  campaignId: number;
}

const MAX_RESEND = 500;

const FailedMessagesPage: React.FC<Props> = ({ campaignId }) => {
  const [messages, setMessages] = useState<FailedMessage[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const [showProgress, setShowProgress] = useState(false);
  const { refetchKanban } = useCampaigns();

  // Busca mensagens com erro ao abrir página/modal
  useEffect(() => {
    setLoading(true);
    fetchFailedMessages(campaignId)
      .then(setMessages)
      .finally(() => setLoading(false));
  }, [campaignId]);

  // Seleciona/desseleciona mensagem
  function handleSelect(id: number) {
    setSelected((prev) =>
      prev.includes(id)
        ? prev.filter((sid) => sid !== id)
        : prev.length < MAX_RESEND
        ? [...prev, id]
        : prev
    );
  }

  // Reenvio manual
  async function handleResend() {
    setResending(true);
    setShowProgress(true);
    setProgress({ current: 0, total: selected.length });

    // Chamada ao backend para reenvio de mensagens selecionadas
    await resendFailedMessages(campaignId, selected, setProgress);
    setResending(false);
    // Após o envio, refetch dos dados e fecha modal de progresso
    await refetchKanban(campaignId);
    setShowProgress(false);
    setSelected([]);
    // Recarrega a lista de falhas
    fetchFailedMessages(campaignId).then(setMessages);
  }

  return (
    <div className="p-4 bg-white rounded-xl shadow">
      <h2 className="text-xl font-bold mb-4">Mensagens com Erro – Campanha #{campaignId}</h2>
      <div className="mb-2 text-gray-600 text-sm">
        Selecione até {MAX_RESEND} mensagens para reenvio. Detalhes do erro são exibidos ao lado do lead.
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-blue-600"><Loader2 className="animate-spin" /> Carregando...</div>
      ) : messages.length === 0 ? (
        <div className="text-gray-500">Nenhuma mensagem com erro encontrada.</div>
      ) : (
        <table className="w-full text-sm mb-4">
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              <th className="py-2"></th>
              <th className="py-2 text-left">Lead</th>
              <th className="py-2 text-left">WhatsApp</th>
              <th className="py-2 text-left">Status</th>
              <th className="py-2 text-left">Erro</th>
            </tr>
          </thead>
          <tbody>
            {messages.map((msg) => (
              <tr key={msg.id} className={selected.includes(msg.id) ? "bg-blue-50" : ""}>
                <td className="py-1">
                  <input
                    type="checkbox"
                    checked={selected.includes(msg.id)}
                    onChange={() => handleSelect(msg.id)}
                    disabled={selected.length >= MAX_RESEND && !selected.includes(msg.id)}
                  />
                </td>
                <td>{msg.lead.nome}</td>
                <td>
                  <a
                    href={`https://wa.me/${msg.lead.whatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-green-600 hover:underline"
                  >
                    {msg.lead.whatsapp}
                  </a>
                </td>
                <td>{msg.lead.status}</td>
                <td className="text-red-500">{msg.erro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Button
        onClick={handleResend}
        disabled={selected.length === 0 || resending}
        className="bg-blue-600 text-white"
      >
        <RefreshCw className="w-4 h-4 mr-2" /> Reenviar Selecionadas ({selected.length})
      </Button>

      {/* Modal de progresso durante o reenvio */}
      <Dialog open={showProgress}>
        <DialogContent className="max-w-sm w-full text-center">
          <DialogTitle>Reenviando Mensagens</DialogTitle>
          <div className="my-4">
            <Loader2 className="animate-spin mx-auto mb-2 text-blue-500" />
            <div>
              {progress.current} de {progress.total} mensagens reenviadas
            </div>
            <div className="mt-2">
              {progress.current === progress.total
                ? "Reenvio concluído!"
                : "Aguarde até finalizar o processo."}
            </div>
          </div>
          {progress.current === progress.total && (
            <Button className="w-full bg-blue-600 text-white" onClick={() => setShowProgress(false)}>
              OK, fechar
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FailedMessagesPage;
