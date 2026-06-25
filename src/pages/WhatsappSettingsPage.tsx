// frontend/src/pages/WhatsappSettingsPage.tsx

import React from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";

import QRCode from "react-qr-code";
import { Phone } from "lucide-react";

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(" ");
}

const StatusLabel = ({ status }: { status: string }) => {
  const normalized = status?.toUpperCase();
  switch (normalized) {
    case "CONNECTED":
      return <span className="text-green-600 font-semibold">Conectado</span>;
    case "DISCONNECTED":
      return <span className="text-red-500 font-semibold">Desconectado</span>;
    case "AUTHENTICATED":
      return <span className="text-yellow-600 font-semibold">Autenticado</span>;
    case "QR":
      return <span className="text-blue-600 font-semibold">Aguardando QR Code</span>;
    case "INVALID":
      return <span className="text-yellow-500 font-semibold">Sessão Inválida</span>;
    default:
      return <span className="text-gray-500 capitalize">{status}</span>;
  }
};

const WhatsappSettingsPage: React.FC = () => {
  const {
    connection: {
      status,
      qrCode,
      sessionId,
      connect,
      disconnect,
      loading,
      error,
      reset
    },
    connectionHistory = []
  } = useWhatsapp();

  const normalizedStatus = status?.toUpperCase();
  const isConnected = normalizedStatus === "CONNECTED";
  const isInvalid = normalizedStatus === "INVALID";
  const canConnect = !isConnected && !isInvalid;

  const handleConnectClick = () => {
    if (isInvalid) {
      reset();
    } else {
      connect();
    }
  };

  return (
    <div className="flex flex-col flex-1 px-4 sm:px-10 py-8 w-full h-full">
      <h1 className="text-3xl font-bold mb-1">WhatsApp</h1>
      <p className="text-gray-500 mb-8">
        Configure e gerencie sua conexão com o WhatsApp
      </p>

      <div className="flex flex-col xl:flex-row gap-8 mb-8 w-full">
        {/* STATUS */}
        <section className="bg-white rounded-xl shadow p-8 flex-1 flex flex-col justify-between min-h-[310px]">
          <div>
            <h2 className="text-xl font-semibold mb-2">Status da Conexão</h2>
            <div className="mb-2 flex items-center flex-wrap gap-2">
              <StatusLabel status={status} />
              {sessionId && (
                <span className="text-xs text-gray-400">Sessão: {sessionId}</span>
              )}
            </div>

            <p className="text-gray-400 text-sm mb-4">
              {normalizedStatus === "DISCONNECTED" && "Nenhuma sessão ativa. Clique em Conectar para iniciar."}
              {normalizedStatus === "CONNECTED" && "Seu WhatsApp está pronto para uso."}
              {normalizedStatus === "QR" && "Escaneie o QR Code com seu aplicativo WhatsApp para autenticar."}
              {normalizedStatus === "INVALID" && "A sessão expirou ou está inválida. Clique em Resetar para tentar novamente."}
            </p>

            {error && (
              <div className="text-red-500 font-semibold mt-2">{error}</div>
            )}
          </div>

          <button
            onClick={handleConnectClick}
            disabled={loading || isConnected && !disconnect}
            className={classNames(
              "w-full py-3 rounded-md mt-3 flex items-center justify-center gap-2 font-semibold transition",
              isConnected
                ? "bg-red-500 hover:bg-red-600 text-white"
                : isInvalid
                  ? "bg-yellow-500 hover:bg-yellow-600 text-white"
                  : "bg-blue-600 hover:bg-blue-700 text-white",
              loading && "opacity-70 cursor-not-allowed"
            )}
          >
            {loading
              ? (isConnected
                  ? "Desconectando..."
                  : isInvalid
                    ? "Resetando..."
                    : "Conectando...")
              : (isConnected
                  ? <><Phone size={18}/> Desconectar</>
                  : isInvalid
                    ? "⚠️ Resetar Sessão"
                    : <><Phone size={18}/> Conectar</>
                )
            }
          </button>
        </section>

        {/* QR CODE */}
        <section className="bg-white rounded-xl shadow p-8 flex-1 flex flex-col items-center min-h-[310px]">
          <h2 className="text-xl font-semibold mb-2">QR Code</h2>
          {qrCode && normalizedStatus === "QR" ? (
            <>
             <img src={qrCode} alt="Escaneie para conectar o WhatsApp" className="mx-auto my-2 w-[190px] h-[190px]" />
              <p className="text-gray-400 text-xs text-center mt-4">
                Escaneie com o WhatsApp Web <br />
                <span className="text-[10px]">
                  Abra o WhatsApp {'>'} Menu {'>'} Dispositivos Conectados {'>'} Conectar Dispositivo
                </span>
              </p>
            </>
          ) : (
            <div className="text-gray-400 text-center mt-10">
              Nenhum QR code disponível no momento.
            </div>
          )}
        </section>
      </div>

      {/* HISTÓRICO DE CONEXÕES */}
      <section className="bg-white rounded-xl shadow p-6 mb-10 w-full">
        <h2 className="text-lg font-semibold mb-3">Histórico de Conexões</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-gray-400 border-b">
              <th className="py-2">Data</th>
              <th>Evento</th>
              <th>Dispositivo</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {connectionHistory.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-gray-400 py-4 text-center">
                  Nenhum histórico de conexão encontrado.
                </td>
              </tr>
            ) : (
              connectionHistory.map((item: any) => (
                <tr key={item.id}>
                  <td className="py-2">{new Date(item.timestamp).toLocaleString()}</td>
                  <td>
                    <span className={classNames(
                      "px-3 py-1 rounded-full font-semibold",
                      item.event === "CONNECTED" ? "bg-green-50 text-green-600" : "bg-red-50 text-red-500"
                    )}>
                      {item.event === "CONNECTED" ? "Conectado" : "Desconectado"}
                    </span>
                  </td>
                  <td>{item.deviceName || "WhatsApp Business"}</td>
                  <td>{item.ip || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export default WhatsappSettingsPage;
