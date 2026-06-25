//frontend/src/components/Whatsapp/WhatsappConnectionCard.tsx

import React from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";

export default function WhatsappConnectionCard() {
  const {
    connection: {
      status,
      qrCode,
      loading,
      error,
      connect,
      disconnect,
      sessionId,
    }
  } = useWhatsapp();

  const renderStatusColor = () => {
    switch (status) {
      case "CONNECTED":
        return "text-green-600";
      case "QR":
      case "INITIALIZING":
        return "text-yellow-600";
      case "INVALID":
        return "text-yellow-500";
      case "DISCONNECTED":
      default:
        return "text-red-600";
    }
  };

  const renderStatusLabel = () => {
    switch (status) {
      case "CONNECTED":
        return "Conectado";
      case "QR":
        return "Aguardando QR Code";
      case "INITIALIZING":
        return "Inicializando";
      case "INVALID":
        return "Sessão Inválida";
      case "DISCONNECTED":
      default:
        return "Desconectado";
    }
  };

  return (
    <div className="rounded-2xl border p-4 shadow bg-white space-y-4 w-full max-w-lg mx-auto">
      <h2 className="text-xl font-semibold">Status da Sessão WhatsApp</h2>

      <div className={`font-bold ${renderStatusColor()}`}>
        {renderStatusLabel()}
      </div>

      {qrCode && (
        <div className="border rounded p-2">
          <img src={qrCode} alt="QR Code para conectar WhatsApp" className="mx-auto max-w-[200px]" />
        </div>
      )}

      {error && <div className="text-red-500">{error}</div>}

      {sessionId && (
        <div className="text-sm text-gray-500">
          Sessão ativa: <strong>{sessionId}</strong>
        </div>
      )}

      <div className="flex gap-2">
        {status === "DISCONNECTED" ? (
          <button
            onClick={connect}
            className="bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded"
            disabled={loading}
          >
            Conectar
          </button>
        ) : (
          <button
            onClick={disconnect}
            className="bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded"
            disabled={loading}
          >
            Desconectar
          </button>
        )}
      </div>
    </div>
  );
}
