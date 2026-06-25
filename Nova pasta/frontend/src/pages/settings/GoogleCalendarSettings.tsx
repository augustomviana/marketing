// ============================================================================
// frontend/src/pages/settings/GoogleCalendarSettings.tsx
// ----------------------------------------------------------------------------
// OBJETIVO
// - Página de configurações específicas do Google Calendar no frontend.
// - Permite visualizar status de conexão, conectar e desconectar a conta Google.
//
// FUNCIONAMENTO
// - Ao carregar, chama GET /api/google/oauth/status para checar se o usuário
//   já tem uma conta conectada.
// - Se NÃO estiver conectado → exibe botão "Conectar Google Calendar"
//   que inicia fluxo OAuth via getGoogleAuthUrl().
// - Se SIM estiver conectado → exibe email da conta e botão "Desconectar".
// - O botão de desconexão chama DELETE /api/google/oauth/disconnect.
// ============================================================================

import React, { useEffect, useState } from "react";
import {
  fetchGoogleStatus,
  getGoogleAuthUrl,
  disconnectGoogle,
} from "@/services/googleCalendarApi";

// Tipagem simples do status vindo do backend
interface GoogleStatus {
  connected: boolean;
  email?: string;
}

const GoogleCalendarSettings: React.FC = () => {
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // --------------------------------------------------
  // Carrega status de conexão ao montar a página
  // --------------------------------------------------
  useEffect(() => {
    fetchGoogleStatus()
      .then((data) => setStatus(data))
      .catch((err) => {
        console.error("[GoogleCalendarSettings] Falha:", err);
        setStatus({ connected: false });
      })
      .finally(() => setLoading(false));
  }, []);

  // --------------------------------------------------
  // Inicia fluxo de conexão OAuth
  // --------------------------------------------------
  const handleConnect = async () => {
    try {
      const { url } = await getGoogleAuthUrl();
      window.location.href = url; // redireciona para o consent screen
    } catch (err) {
      console.error("[GoogleCalendarSettings] Erro ao conectar:", err);
      alert("Não foi possível iniciar a conexão com o Google.");
    }
  };

  // --------------------------------------------------
  // Faz desconexão via backend
  // --------------------------------------------------
  const handleDisconnect = async () => {
    try {
      await disconnectGoogle();
      setStatus({ connected: false });
    } catch (err) {
      console.error("[GoogleCalendarSettings] Erro no disconnect:", err);
      alert("Não foi possível desconectar. Veja o console.");
    }
  };

  // --------------------------------------------------
  // Renderização
  // --------------------------------------------------
  if (loading) {
    return <p className="p-4">Carregando status do Google Calendar...</p>;
  }

  return (
    <div className="p-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Google Calendar</h1>
      <p className="mb-6 text-gray-600">
        Configure a integração com sua conta Google para agendar follow-ups
        diretamente na agenda.
      </p>

      {!status?.connected ? (
        <div className="bg-gray-100 p-4 rounded-lg">
          <p className="mb-4">Nenhuma conta Google conectada.</p>
          <button
            onClick={handleConnect}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Conectar Google Calendar
          </button>
        </div>
      ) : (
        <div className="bg-green-100 p-4 rounded-lg">
          <p className="mb-2">
            ✅ Conta conectada:{" "}
            <span className="font-semibold">{status.email}</span>
          </p>
          <button
            onClick={handleDisconnect}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Desconectar
          </button>
        </div>
      )}
    </div>
  );
};

export default GoogleCalendarSettings;
