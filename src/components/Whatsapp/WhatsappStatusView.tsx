// frontend/src/components/Whatsapp/WhatsappStatusView.tsx

/**
 * =============================================================================
 * WhatsappStatusView (compartilhado)
 * -----------------------------------------------------------------------------
 * Objetivo: renderizar o mesmo painel do WhatsApp no módulo e no Dashboard,
 * sem duplicar sockets/fetch. Consome o contexto global via `useWhatsapp()`.
 *
 * Compatibilidade (LEGADO):
 * - Lê estado tanto de `w.connection` (novo) como de `w` (antigo).
 * - Aceita aliases para status (status/state/connectionStatus), QR (qr/qrCode/
 *   qrData/… inclusive dentro de `session`) e sessão (sessionId/id/name…).
 * - Ações resolvidas por múltiplos nomes: connect/disconnect/reset/start/stop.
 *
 * Correções importantes:
 * - `isConnected` NÃO confunde "DISCONNECTED" com "CONNECTED".
 * - Botões passam **sempre** o `sessionId` para os handlers.
 * - Histórico limitado aos 10 mais recentes (sem mutar array original).
 * =============================================================================
 */

import React, { useMemo } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { useWhatsapp } from "@/hooks/useWhatsapp";

/** Utilitário: data/hora pt-BR, tolerante a valores inválidos */
function formatDateTimeBR(input: string | number | Date | undefined | null) {
  if (!input) return "-";
  try {
    const d = new Date(input);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "-";
  }
}

export function WhatsappStatusView({
  disableActions = false,
}: {
  disableActions?: boolean;
}) {
  // Contexto global (mantém compat com módulos legados)
  const w: any = useWhatsapp();

  // Preferir `w.connection`, cair para `w` (LEGADO)
  const c = w?.connection ?? w;

  // ----------------------------- ESTADO BÁSICO -------------------------------
  // Status bruto com vários aliases (novo + legado)
  const rawStatus: string =
    c?.status ??
    c?.state ??
    c?.connectionStatus ??
    c?.session?.status ??
    w?.status ??
    w?.state ??
    w?.connectionStatus ??
    w?.session?.status ??
    "";

  // Sessão (vários aliases)
  const sessionLabel: string =
    c?.sessionId ??
    c?.currentSessionId ??
    c?.session?.sessionId ??
    c?.session?.id ??
    c?.session?.name ??
    w?.sessionId ??
    w?.currentSessionId ??
    w?.session?.sessionId ??
    w?.session?.id ??
    w?.session?.name ??
    "";

  // QR (string de conteúdo ou dataURL)
  const qr: string | null =
    c?.qr ??
    c?.qrCode ??
    c?.qrData ??
    c?.session?.qr ??
    c?.session?.qrCode ??
    w?.qr ??
    w?.qrCode ??
    w?.qrData ??
    w?.session?.qr ??
    w?.session?.qrCode ??
    null;

  // Histórico (vários nomes) → últimos 10, mais recente primeiro
  const historyRaw: any[] =
    (Array.isArray(c?.history) && c.history) ||
    (Array.isArray(c?.logs) && c.logs) ||
    (Array.isArray(w?.history) && w.history) ||
    (Array.isArray(w?.logs) && w.logs) ||
    [];
  const history = historyRaw.slice(-10).reverse();

  // Erro, quando propagado
  const errorMsg: string | null =
    c?.error ?? w?.error ?? c?.lastError ?? w?.lastError ?? null;

  // ----------------------------- AÇÕES (HANDLERS) ----------------------------
  // Normaliza handlers (novo + legado)
  const doConnect = w?.connect ?? c?.connect ?? w?.start ?? c?.start ?? null;
  const doDisconnect =
    w?.disconnect ?? c?.disconnect ?? w?.stop ?? c?.stop ?? null;
  const doReset = w?.reset ?? c?.reset ?? null;

  // ----------------------------- DERIVAÇÕES ----------------------------------
  // Conectado? (não confundir "DISCONNECTED")
  const isConnected = useMemo(() => {
    const up = String(rawStatus || "")
      .toUpperCase()
      .replace(/^STATUS:/, "")
      .trim();
    return ["CONNECTED", "OPEN", "READY", "AUTHENTICATED"].includes(up);
  }, [rawStatus]);

  // Em modo QR?
  const isQr = useMemo(() => {
    const up = String(rawStatus || "").toUpperCase();
    return up.includes("QR");
  }, [rawStatus]);

  // Texto auxiliar
  const helperText = isConnected
    ? "Seu WhatsApp está pronto para uso."
    : isQr
    ? "Escaneie o QR para autenticar."
    : "Não há conexão ativa no momento.";

  // Classe do botão principal
  const btnClass = disableActions
    ? "bg-gray-300 cursor-not-allowed"
    : isConnected
    ? "bg-red-600 hover:bg-red-700"
    : "bg-blue-600 hover:bg-blue-700";

  // Sempre que chamar handlers, envie o sessionId
  const sid = sessionLabel || c?.sessionId || w?.sessionId || undefined;

  // ---------------------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6">
      {/* Linha superior: Status + QR */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* STATUS */}
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-3">Status da Conexão</h3>

          {isConnected ? (
            <p className="text-green-600 font-semibold">Conectado</p>
          ) : isQr ? (
            <p className="text-yellow-600 font-semibold">Aguardando QR Code</p>
          ) : (
            <p className="text-red-600 font-semibold">Desconectado</p>
          )}

          {!!sessionLabel && (
            <p className="text-sm text-gray-500 mt-1">
              Sessão: <span className="select-all">{sessionLabel}</span>
            </p>
          )}

          <p className="text-sm text-gray-500 mt-2">{helperText}</p>

          {/* Botões (toggle Conectar/Desconectar + Reset) */}
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              disabled={disableActions}
              className={`inline-flex items-center justify-center rounded-lg ${btnClass} text-white px-4 py-2`}
              title={
                disableActions
                  ? "Ações desativadas nesta tela."
                  : isConnected
                  ? "Desconectar sessão do WhatsApp"
                  : "Iniciar/Conectar sessão do WhatsApp"
              }
              onClick={() => {
                if (disableActions) return;
                if (isConnected) {
                  doDisconnect?.(sid);
                } else {
                  doConnect?.(sid);
                }
              }}
            >
              {isConnected ? "Desconectar" : "Conectar"}
            </button>

            {!!doReset && (
              <button
                type="button"
                disabled={disableActions}
                className="inline-flex items-center justify-center rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2"
                title="Resetar sessão (apaga o pareamento atual)"
                onClick={() => doReset?.(sid)}
              >
                Resetar
              </button>
            )}
          </div>

          {!!errorMsg && (
            <p className="text-red-600 text-sm mt-2">{String(errorMsg)}</p>
          )}
        </div>

        {/* QR CODE */}
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-3">QR Code</h3>

          {qr ? (
            typeof qr === "string" && qr.startsWith("data:image") ? (
              <div className="flex items-center justify-center">
                <img
                  src={qr}
                  alt="QR Code do WhatsApp"
                  className="h-[220px] w-[220px] object-contain border rounded-lg p-3 bg-white"
                />
              </div>
            ) : (
              <div className="flex items-center justify-center">
                <QRCodeCanvas value={String(qr)} size={220} includeMargin />
              </div>
            )
          ) : (
            <p className="text-sm text-gray-500">
              Nenhum QR code disponível no momento.
            </p>
          )}
        </div>
      </div>

      {/* HISTÓRICO */}
      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <h3 className="text-lg font-semibold mb-4">Histórico de Conexões</h3>

        {!history.length ? (
          <div className="text-sm text-gray-500">
            Nenhum histórico de conexão encontrado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="py-2 pr-4">Data</th>
                  <th className="py-2 pr-4">Evento</th>
                  <th className="py-2 pr-4">Dispositivo</th>
                  <th className="py-2 pr-0">IP</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h: any, i: number) => {
                  const when =
                    h?.at ?? h?.createdAt ?? h?.time ?? h?.timestamp ?? null;
                  const event = h?.event ?? h?.type ?? h?.message ?? "-";
                  const device = h?.device ?? h?.client ?? h?.browser ?? "-";
                  const ip = h?.ip ?? h?.ipAddress ?? "-";
                  return (
                    <tr key={i} className="border-b last:border-none">
                      <td className="py-2 pr-4">{formatDateTimeBR(when)}</td>
                      <td className="py-2 pr-4">{event}</td>
                      <td className="py-2 pr-4">{device}</td>
                      <td className="py-2 pr-0">{ip}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
