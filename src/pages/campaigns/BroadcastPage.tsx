// frontend/src/pages/campaigns/BroadcastPage.tsx

/**
 * BroadcastPage – Tela de Envio em Massa (Broadcast) para Campanhas
 * -----------------------------------------------------------------
 * Função:
 *   - Permite selecionar uma campanha, aplicar filtros, compor e enviar mensagem para todos os leads opt-in.
 *   - Mostra progresso em tempo real via evento 'send-mass-progress' (Socket.IO).
 *   - Exibe resumo de resultados, incluindo total enviados, falhas, opt-outs.
 *   - Permite reenvio de falhas com controle e feedback.
 *   - Nunca permite múltiplos envios simultâneos para a mesma campanha.
 *   - Confirmação visual e bloqueio de ações críticas (não dispara por acidente).
 *   - Totalmente isolada dos módulos legados (contatos, grupos, conversas).
 *
 * Notas:
 *   - Só usuários autenticados podem acessar.
 *   - Todo fetch via CampaignsProvider/campaignApiService.
 *   - Visual limpo, feedbacks claros (sucesso, erro, loading, limites).
 */

import React, { useEffect, useState, useRef } from "react";
import { useCampaigns } from "@/contexts/CampaignsProvider";
import {
  sendMassMessage,
  resendFailedMessages,
} from "@/services/campaignApiService";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle } from "lucide-react";

/**
 * Variáveis permitidas na mensagem de envio em massa.
 * Expanda conforme o backend evoluir.
 */
const VARIAVEIS = [
  { key: "[nome]", desc: "Nome do lead" },
  { key: "[campanha]", desc: "Nome da campanha" },
];

export default function BroadcastPage() {
  const { state, refetchKanban, refetchKanbanGeral } = useCampaigns();
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const [status, setStatus] = useState(""); // Status filtro (Novo, Em Contato, ...)
  const [mensagem, setMensagem] = useState("");
  const [preview, setPreview] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [failedCount, setFailedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Estado específico para bloqueio de rate limit
  const [rateLimitError, setRateLimitError] = useState<string | null>(null);
  const [rateLimitDetail, setRateLimitDetail] = useState<string | null>(null);

  const progressRef = useRef<any>(null);

  // Atualiza preview com as variáveis substituídas
  useEffect(() => {
    setPreview(
      mensagem
        .replace("[nome]", "João")
        .replace("[campanha]", "Campanha Exemplo")
    );
  }, [mensagem]);

  // Ouve progresso via CampaignsProvider.state.progress
  useEffect(() => {
    if (campaignId && state.progress[campaignId]) {
      setProgress(state.progress[campaignId]);
    }
  }, [campaignId, state.progress]);

  /**
   * Handler para iniciar o envio em massa.
   * - Requer confirmação do usuário.
   * - Bloqueia UI durante o envio.
   * - Atualiza Kanban após envio.
   * - Trata Rate Limit (HTTP 429) com modal bloqueante.
   */
  async function handleSendMass() {
    setError(null);
    setResult(null);
    setRateLimitError(null);
    setRateLimitDetail(null);

    if (!campaignId || !mensagem) {
      setError("Selecione uma campanha e escreva a mensagem.");
      return;
    }
    if (!window.confirm("Confirma o envio em massa para esta campanha?")) return;
    setSending(true);

    try {
      const payload: any = { mensagem };
      if (status) payload.status = status;
      const res = await sendMassMessage(campaignId, payload);
      setResult(res);
      setFailedCount(0);
      refetchKanban(campaignId);
      refetchKanbanGeral();
    } catch (err: any) {
      // Trata Rate Limit (HTTP 429) – exibido via modal bloqueante
      if (err?.response?.status === 429) {
        setRateLimitError(
          err.response.data?.error ||
            "Limite de envio atingido. Aguarde antes de tentar novamente."
        );
        setRateLimitDetail(err.response.data?.detail || "");
      } else {
        setError(err.message || "Erro ao enviar mensagem.");
      }
    } finally {
      setSending(false);
    }
  }

  /**
   * Handler para reenvio manual de falhas.
   * - Sempre limita lote a 500 no backend.
   * - Atualiza kanban e resultado.
   * - Também trata Rate Limit (HTTP 429).
   */
  async function handleResendFailed() {
    if (!campaignId) return;
    if (!window.confirm("Confirma o reenvio das mensagens com erro? (Limite: 500)")) return;
    setSending(true);
    setError(null);
    setRateLimitError(null);
    setRateLimitDetail(null);

    try {
      const res = await resendFailedMessages(campaignId, {});
      setResult(res);
      setFailedCount(res.total || 0);
      refetchKanban(campaignId);
      refetchKanbanGeral();
    } catch (err: any) {
      if (err?.response?.status === 429) {
        setRateLimitError(
          err.response.data?.error ||
            "Limite de envio atingido. Aguarde antes de tentar novamente."
        );
        setRateLimitDetail(err.response.data?.detail || "");
      } else {
        setError(err.message || "Erro ao reenviar falhas.");
      }
    } finally {
      setSending(false);
    }
  }

  /**
   * Atualiza barra de progresso manualmente (em tempo real via Socket.IO).
   */
  useEffect(() => {
    if (!progress) return;
    progressRef.current = progress;
  }, [progress]);

  /**
   * Renderização da UI da tela.
   */
  return (
    <div className="p-4 max-w-2xl mx-auto">
      <h2 className="text-xl font-bold mb-4">Envio em Massa – Campanhas WhatsApp</h2>

      {/* Seletor de campanha */}
      <div className="mb-4">
        <label className="font-semibold">Campanha:</label>
        <select
          className="border p-2 rounded ml-2"
          value={campaignId ?? ""}
          onChange={(e) => setCampaignId(Number(e.target.value) || null)}
        >
          <option value="">Selecione...</option>
          {state.campaigns.map((camp) => (
            <option key={camp.id} value={camp.id}>
              {camp.nome}
            </option>
          ))}
        </select>
      </div>

      {/* Filtro de status */}
      <div className="mb-4">
        <label className="font-semibold">Status do Lead:</label>
        <select
          className="border p-2 rounded ml-2"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Todos</option>
          <option value="Novo">Novo</option>
          <option value="Em Contato">Em Contato</option>
          <option value="Proposta">Proposta</option>
          <option value="Fechado">Fechado</option>
        </select>
      </div>

      {/* Template de mensagem */}
      <div className="mb-4">
        <label className="font-semibold">Mensagem:</label>
        <textarea
          className="border rounded p-2 w-full min-h-[80px]"
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
          placeholder="Digite a mensagem. Use [nome], [campanha] para variáveis."
        />
        <div className="text-xs text-gray-500 mt-1">
          Variáveis permitidas:&nbsp;
          {VARIAVEIS.map((v) => (
            <span key={v.key} className="font-mono bg-gray-200 px-1 mx-1 rounded">{v.key}</span>
          ))}
        </div>
      </div>

      {/* Preview da mensagem */}
      <div className="mb-2">
        <label className="font-semibold">Preview:</label>
        <div className="border bg-gray-50 rounded p-2 min-h-[40px]">{preview}</div>
      </div>

      {/* Botão de envio */}
      <div className="flex items-center gap-4 mt-4">
        <button
          className="bg-blue-600 text-white rounded px-4 py-2 font-semibold disabled:opacity-60"
          disabled={sending || !campaignId || !mensagem}
          onClick={handleSendMass}
        >
          {sending ? "Enviando..." : "Enviar em Massa"}
        </button>

        {/* Botão para reenvio manual de falhas */}
        <button
          className="bg-yellow-600 text-white rounded px-4 py-2 font-semibold disabled:opacity-60"
          disabled={sending || !campaignId}
          onClick={handleResendFailed}
        >
          {sending ? "Processando..." : "Reenviar Falhas"}
        </button>
      </div>

      {/* Barra de progresso */}
      {progress && (
        <div className="my-4">
          <div className="mb-1 text-sm">
            Progresso: {progress.current} de {progress.total} ({progress.type})
            {progress.finished && <span className="ml-2 text-green-600">Finalizado</span>}
          </div>
          <div className="w-full bg-gray-200 rounded h-4 overflow-hidden">
            <div
              className="bg-blue-500 h-4"
              style={{
                width:
                  progress.total > 0
                    ? `${Math.round((progress.current / progress.total) * 100)}%`
                    : "0%",
                transition: "width 0.3s",
              }}
            />
          </div>
        </div>
      )}

      {/* Resumo dos resultados */}
      {result && (
        <div className="mt-4 bg-gray-50 border rounded p-2">
          <div><strong>Total enviados:</strong> {result.total || 0}</div>
          {failedCount > 0 && (
            <div className="text-red-600"><strong>Falhas:</strong> {failedCount}</div>
          )}
          {result.message && <div className="text-gray-600">{result.message}</div>}
        </div>
      )}

      {/* Feedback visual de erro genérico */}
      {error && <div className="text-red-600 mt-2">{error}</div>}

      {/* Modal bloqueante para RATE LIMIT */}
      <Dialog open={!!rateLimitError}>
        <DialogContent className="max-w-sm w-full text-center">
          <DialogTitle>
            <span className="flex items-center gap-2 text-yellow-600 font-bold justify-center">
              <AlertTriangle className="w-5 h-5" />
              Limite de Envio em Massa Atingido
            </span>
          </DialogTitle>
          <div className="my-4 text-base">
            {rateLimitError}
            {rateLimitDetail && (
              <div className="text-sm text-gray-600 mt-2">{rateLimitDetail}</div>
            )}
          </div>
          <button
            className="mt-4 w-full bg-blue-600 text-white rounded px-4 py-2 font-semibold"
            onClick={() => setRateLimitError(null)}
          >
            OK, fechar
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
