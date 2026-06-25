// frontend/src/components/google/ConnectGoogleBar.tsx
/**
 * =============================================================================
 * Componente: ConnectGoogleBar
 * -----------------------------------------------------------------------------
 * OBJETIVO
 * - Mostrar o estado da conexão do usuário com o Google Calendar
 *   e oferecer um botão "Conectar Google" (fluxo OAuth em popup).
 *
 * COMO FUNCIONA
 * - Usa o hook `useGoogleCalendarConnection()` (legado do projeto) para:
 *   • status.connected / status.email
 *   • loading (evita flicker)
 *   • refresh() (recarrega status após conectar)
 * - Usa o componente `GoogleConnectButton` para disparar o OAuth:
 *   • Faz GET /api/google/oauth/url (com JWT)
 *   • Abre popup com a URL de consentimento do Google
 *   • Recebe `postMessage` do callback do backend
 *   • Em caso de sucesso, chama `onConnected` → aqui disparamos `refresh()`
 *
 * DECISÕES DE SEGURANÇA (alinhadas ao backend)
 * - O `GoogleConnectButton` valida o `postMessage` pela ORIGEM da API
 *   (derivada de `VITE_API_BASE_URL`), nunca usa wildcard "*".
 * - O backend também valida a origem no callback e assina/verifica o `state`.
 *
 * USO
 * - Coloque no topo de telas que dependem do Calendar (ex.: Kanban de Leads).
 * - Caso queira outro estilo, passe `className` (Tailwind) de fora.
 *
 * COMPATIBILIDADE
 * - Mantemos toda a lógica legada do hook (status, loading, refresh).
 * - Apenas delegamos o botão para o componente especializado do OAuth.
 * =============================================================================
 */

import React from "react";
import { useGoogleCalendarConnection } from "@/hooks/useGoogleCalendarConnection";
import GoogleConnectButton from "@/pages/integrations/GoogleConnectButton";

type Props = {
  className?: string;
};

export default function ConnectGoogleBar({ className = "" }: Props) {
  const { status, loading, refresh } = useGoogleCalendarConnection();

  // Esqueleto enquanto verifica status
  if (loading) {
    return (
      <div className={`w-full rounded border p-3 bg-gray-50 ${className}`}>
        <div className="h-4 w-48 bg-gray-200 rounded animate-pulse" />
      </div>
    );
  }

  // Conectado → mensagem de sucesso
  if (status?.connected) {
    return (
      <div className={`w-full rounded border p-3 bg-emerald-50 ${className}`}>
        <div className="text-sm text-emerald-800">
          ✅ Google conectado{status.email ? `: ${status.email}` : ""}.
        </div>
      </div>
    );
  }

  // Não conectado → CTA usando o botão especializado (popup OAuth + postMessage)
  return (
    <div className={`w-full rounded border p-3 bg-yellow-50 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm text-yellow-800">
          Para ver e agendar follow-ups no Google Calendar, conecte sua conta.
        </div>

        {/* 
          GoogleConnectButton:
            - lê VITE_API_BASE_URL para derivar a ORIGEM da API (validação do postMessage)
            - chama /api/google/oauth/url com JWT (requer login)
            - abre popup de consentimento do Google
            - ao receber sucesso do callback, executa onConnected → aqui fazemos refresh()
        */}
        <GoogleConnectButton
          label="Conectar Google"
          onConnected={refresh}
          onError={(m) => alert(m)}
          className="px-3 py-1.5 text-sm rounded border bg-white hover:bg-gray-50"
        />
      </div>
    </div>
  );
}
