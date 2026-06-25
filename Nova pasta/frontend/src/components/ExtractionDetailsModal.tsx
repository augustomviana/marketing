/**
 * =============================================================================
 * frontend/src/components/ExtractionDetailsModal.tsx
 * -----------------------------------------------------------------------------
 * Modal para exibir detalhes completos de uma extração do Google Maps:
 * - Status atual da extração.
 * - Status detalhado (descrição step-by-step).
 * - Mensagens de erro, se houver.
 * - Progresso percentual com barra animada.
 * - Logs da extração exibidos em lista com destaque para erros.
 * - Atualização em tempo real via WebSocket.
 * - Polling REST inicial para carregar dados.
 * 
 * Este componente é aberto por controle externo e recebe extractionId para 
 * buscar dados específicos.
 * 
 * Uso de hooks React para estado, efeitos e referências DOM para scroll automático.
 * Autenticação via JWT enviada nos headers HTTP e conexão socket.
 * 
 * Atenção:
 * - Desconectar socket ao fechar modal para evitar vazamentos de memória.
 * - Scroll automático para exibir sempre os últimos logs.
 * =============================================================================
 */

import React, { useEffect, useState, useRef } from "react";
import { io, Socket } from "socket.io-client";

interface ExtractionLogEntry {
  timestamp: string;   // Data/hora da mensagem de log
  step: string;        // Passo da extração (ex: "Busca de leads", "Processamento")
  message: string;     // Mensagem detalhada do log
  error?: string;      // Mensagem de erro opcional, para destaque
}

interface ExtractionDetails {
  id: string;                  // ID da extração
  status: string;              // Status atual (PENDING, RUNNING, etc)
  statusDetail: string | null; // Descrição detalhada do status atual
  erroMsg: string | null;      // Mensagem de erro geral (se houver)
  progress: number | null;     // Progresso percentual (0-100)
  log: ExtractionLogEntry[];   // Lista de mensagens de log
}

interface ExtractionDetailsModalProps {
  extractionId: string;    // ID da extração para buscar dados
  open: boolean;           // Controla visibilidade do modal
  onClose: () => void;     // Função para fechar o modal
}

/**
 * Componente Modal para exibir detalhes e progresso da extração.
 * Realiza fetch inicial via REST e escuta eventos WebSocket para atualizações em tempo real.
 */
export default function ExtractionDetailsModal({
  extractionId,
  open,
  onClose,
}: ExtractionDetailsModalProps) {
  // Estado local para detalhes da extração
  const [details, setDetails] = useState<ExtractionDetails | null>(null);

  // Indicador de carregamento (fetch REST)
  const [loading, setLoading] = useState(false);

  // Mensagem de erro para feedback ao usuário
  const [error, setError] = useState<string | null>(null);

  // Referência ao socket para desconectar apropriadamente
  const socketRef = useRef<Socket | null>(null);

  // Referência ao container dos logs para scroll automático
  const logsEndRef = useRef<HTMLUListElement>(null);

  /**
   * Busca inicial dos detalhes da extração via endpoint REST protegido.
   * Envia JWT no header Authorization para autenticação.
   * Atualiza estados loading, error e details conforme resultado.
   */
  const fetchDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/gmap-extractions/${extractionId}/status`, {
        headers: {
          Authorization: "Bearer " + localStorage.getItem("jwtToken"),
        },
      });
      if (!resp.ok) throw new Error(await resp.text());
      const data = await resp.json();
      setDetails(data.extraction);
    } catch (err: any) {
      setError("Erro ao buscar detalhes da extração: " + (err?.message ?? err));
    } finally {
      setLoading(false);
    }
  };

  /**
   * Scroll automático para o fim da lista de logs.
   * Garante que os últimos passos estejam sempre visíveis.
   */
  const scrollToBottom = () => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollTop = logsEndRef.current.scrollHeight;
    }
  };

  /**
   * Efeito React para:
   * - Disparar fetch inicial ao abrir o modal.
   * - Abrir conexão WebSocket autenticada para receber updates em tempo real.
   * - Escutar eventos "gmap-extraction-status" com dados de progresso, logs, status.
   * - Atualizar estado local conforme dados recebidos do socket.
   * - Limpar conexões e estado ao fechar modal.
   */
  useEffect(() => {
    if (!open) return;

    // Busca inicial dos dados
    fetchDetails();

    // Inicializa conexão socket.io com autenticação via token JWT
    const token = localStorage.getItem("jwtToken") || "";
    const socket = io("/", { auth: { token } });
    socketRef.current = socket;

    // Listener para eventos em tempo real específicos da extração
    socket.on("gmap-extraction-status", (data: any) => {
      if (!data || data.extractionId !== extractionId) return;

      // Atualiza estado 'details' com os novos dados recebidos
      setDetails((prev) => {
        if (!prev) return prev;

        // Acumula logs recebidos em um array novo para evitar sobrescrever logs anteriores
        const newLog = data.log ? [...prev.log, ...data.log] : prev.log;

        return {
          ...prev,
          status: data.status ?? prev.status,
          statusDetail: data.statusDetail ?? prev.statusDetail,
          erroMsg: data.erroMsg ?? prev.erroMsg,
          progress: data.progress ?? prev.progress,
          log: newLog,
        };
      });
    });

    // Cleanup: desconecta socket ao desmontar/fechar modal para liberar recursos
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [open, extractionId]);

  /**
   * Efeito React para scrollar automaticamente para o fim da lista de logs
   * sempre que a lista 'details.log' é atualizada.
   */
  useEffect(() => {
    scrollToBottom();
  }, [details?.log]);

  // Se modal não estiver aberto, não renderiza nada
  if (!open) return null;

  // Renderização principal do modal
  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-start p-4 overflow-auto z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 relative">
        {/* Botão para fechar modal */}
        <button
          className="absolute top-4 right-4 text-gray-600 hover:text-gray-900"
          onClick={onClose}
          aria-label="Fechar"
        >
          ✕
        </button>

        {/* Título */}
        <h2 id="modal-title" className="text-xl font-bold mb-4">
          Detalhes da Extração
        </h2>

        {/* Feedback de carregamento */}
        {loading && <p>Carregando detalhes...</p>}

        {/* Mensagem de erro */}
        {error && <p className="text-red-600">{error}</p>}

        {/* Conteúdo dos detalhes da extração */}
        {details && (
          <>
            {/* Status resumido com cor conforme estado */}
            <p>
              <strong>Status:</strong>{" "}
              <span
                className={`font-semibold ${
                  details.status === "FAILED"
                    ? "text-red-600"
                    : details.status === "FINISHED"
                    ? "text-green-600"
                    : details.status === "RUNNING"
                    ? "text-blue-600"
                    : details.status === "CANCELLED"
                    ? "text-yellow-600"
                    : "text-gray-600"
                }`}
              >
                {details.status}
              </span>
            </p>

            {/* Status detalhado (step-by-step) */}
            <p>
              <strong>Status Detalhado:</strong>{" "}
              {details.statusDetail || "-"}
            </p>

            {/* Erro geral, se existir */}
            <p>
              <strong>Erro:</strong>{" "}
              <span className="text-red-600">{details.erroMsg || "-"}</span>
            </p>

            {/* Barra e texto do progresso percentual */}
            <div className="my-4">
              <label className="block mb-1 font-semibold">Progresso:</label>
              <div className="w-full bg-gray-300 rounded-full h-6">
                <div
                  className="bg-blue-600 h-6 rounded-full transition-all duration-500 ease-in-out"
                  style={{ width: `${details.progress ?? 0}%` }}
                />
              </div>
              <p className="text-sm mt-1">{details.progress ?? 0}%</p>
            </div>

            {/* Lista de logs, com scroll e destaque para erros */}
            <div>
              <h3 className="font-semibold mb-2">Logs da Extração (Últimos passos)</h3>
              <ul
                ref={logsEndRef}
                className="max-h-64 overflow-y-auto border border-gray-200 rounded p-2 bg-gray-50 text-sm font-mono"
              >
                {details.log && details.log.length > 0 ? (
                  details.log.map((entry, idx) => (
                    <li
                      key={idx}
                      className={`mb-1 ${
                        entry.error ? "bg-red-100 text-red-700 rounded px-1" : ""
                      }`}
                    >
                      <span className="text-gray-500">
                        {new Date(entry.timestamp).toLocaleString("pt-BR")}
                      </span>{" "}
                      <strong>{entry.step}</strong>: {entry.message}{" "}
                      {entry.error && (
                        <span className="text-red-600">[Erro: {entry.error}]</span>
                      )}
                    </li>
                  ))
                ) : (
                  <li>Nenhum log disponível.</li>
                )}
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
