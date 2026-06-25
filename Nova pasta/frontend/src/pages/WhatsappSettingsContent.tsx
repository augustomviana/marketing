//frontend/src/pages/WhatsappSettingsContent.tsx
import React from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";
import QRCode from "react-qr-code";
import { Phone, Loader2, RotateCcw } from "lucide-react";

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

const WhatsappSettingsContent: React.FC = () => {
  const { connection } = useWhatsapp();

  const {
    status,
    qrCode,
    sessionId,
    loading,
    error,
    connect,
    disconnect,
    reset
  } = connection;

  const normalizedStatus = status?.toUpperCase();
  const isConnected = normalizedStatus === "CONNECTED";

  return (
    <div className="flex flex-col flex-1 px-4 sm:px-10 py-8 w-full h-full">
      <h1 className="text-3xl font-bold mb-1 flex items-center gap-2">
        WhatsApp
        {loading && <Loader2 className="animate-spin text-blue-500" size={24} />}
      </h1>
      <p className="text-gray-500 mb-8">Configure e monitore sua conexão WhatsApp</p>

      <div className="flex flex-col xl:flex-row gap-8 mb-8 w-full">
        <section className="bg-white rounded-xl shadow p-8 flex-1 flex flex-col justify-between min-h-[310px]">
          <div>
            <h2 className="text-xl font-semibold mb-2">Status da Conexão</h2>
            <div className="mb-2 flex items-center gap-2 flex-wrap">
              <StatusLabel status={status} />
              {sessionId && (
                <span className="text-xs text-gray-400">Sessão: {sessionId}</span>
              )}
            </div>
            <p className="text-gray-400 text-sm mb-4">
              {loading && "Estabelecendo conexão com o servidor..."}
              {!loading && normalizedStatus === "DISCONNECTED" && "Nenhuma sessão ativa."}
              {!loading && normalizedStatus === "CONNECTED" && "Seu WhatsApp está pronto para uso."}
              {!loading && normalizedStatus === "QR" && "Aguardando escaneamento do QR Code..."}
              {!loading && normalizedStatus === "INVALID" && "A sessão ficou inválida. É necessário resetar para tentar novamente."}
            </p>

            {normalizedStatus === "INVALID" && (
              <button
                onClick={reset}
                disabled={loading}
                className="bg-yellow-400 hover:bg-yellow-500 text-white font-semibold py-2 px-4 rounded-md mt-2 flex items-center gap-2 transition"
              >
                <RotateCcw size={18} /> ⚠️ Resetar Sessão
              </button>
            )}

            {error && <div className="text-red-500 font-semibold mb-2">{error}</div>}
          </div>

          <button
            onClick={isConnected ? disconnect : connect}
            disabled={loading}
            className={classNames(
              "w-full py-3 rounded-md mt-3 flex items-center justify-center gap-2 font-semibold transition",
              isConnected
                ? "bg-red-500 hover:bg-red-600 text-white"
                : "bg-blue-600 hover:bg-blue-700 text-white",
              loading && "opacity-70 cursor-not-allowed"
            )}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={18} /> {isConnected ? "Desconectando..." : "Conectando..."}
              </>
            ) : (
              isConnected ? (
                <> <Phone size={18} /> Desconectar WhatsApp </>
              ) : (
                <> <Phone size={18} /> Conectar WhatsApp </>
              )
            )}
          </button>
        </section>

        <section className="bg-white rounded-xl shadow p-8 flex-1 flex flex-col items-center justify-center min-h-[310px]">
          <h2 className="text-xl font-semibold mb-2">QR Code</h2>
          {normalizedStatus === "QR" && qrCode ? (
            <>
             <img src={qrCode} alt="Escaneie para conectar o WhatsApp" className="mx-auto my-2 w-[190px] h-[190px]" />
              <p className="text-gray-400 text-xs text-center mt-4">
                Escaneie com o WhatsApp Web <br />
                <span className="text-[10px]">
                  Abra o WhatsApp {'>'} Menu {'>'} WhatsApp Web {'>'} Escanear QR Code
                </span>
              </p>
            </>
          ) : loading ? (
            <Loader2 className="animate-spin text-blue-500" size={48} />
          ) : (
            <div className="text-gray-400 text-center mt-10">
              Nenhum QR code disponível no momento.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default WhatsappSettingsContent;
