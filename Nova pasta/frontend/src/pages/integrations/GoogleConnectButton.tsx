// frontend/src/pages/integrations/GoogleConnectButton.tsx
/**
 * =============================================================================
 * Componente: GoogleConnectButton
 * -----------------------------------------------------------------------------
 * OBJETIVO DO ARQUIVO
 * - Disparar o fluxo OAuth do Google Calendar em **popup** (janela nova).
 * - Obter do backend a URL de consentimento do Google (com `state` assinado).
 * - Ouvir o `postMessage` enviado pelo **callback** do backend:
 *     - `google_oauth_success` → fechar popup e disparar `onConnected`.
 *     - `google_oauth_error`   → fechar popup e disparar `onError`.
 *
 * SEGURANÇA
 * - O backend expõe:
 *     GET /api/google/oauth/url      (JWT requerido) → devolve URL Google
 *     GET /api/google/oauth/callback (sem JWT)      → faz exchange, envia postMessage
 * - O `postMessage` sempre vem da ORIGEM da API (não do frontend).
 *   Por isso, validamos `event.origin === API_ORIGIN`.
 * - Nunca usar `*` como origem. Isso abre vulnerabilidade de XSS.
 *
 * COMO USAR
 * <GoogleConnectButton
 *   onConnected={() => refetchUserIntegrations()}
 *   onError={(err) => toast.error(err)}
 *   className="btn btn-primary"
 * />
 *
 * VARIÁVEIS NECESSÁRIAS (.env frontend)
 * - VITE_API_BASE_URL=https://repconecta.repagil.com.br/api
 *   (sem barra final, sempre apontando para a API real).
 *
 * OBSERVAÇÕES
 * - Popup precisa abrir dentro do clique, senão pode ser bloqueado.
 * - Se popup for bloqueado, fallback redireciona a aba principal.
 * - `className` externo tem prioridade sobre o estilo default.
 * =============================================================================
 */

import React, { useEffect, useRef, useState } from "react";

type Props = {
  className?: string;
  /** Chamado após sucesso do OAuth (tokens já salvos no backend) */
  onConnected?: () => void;
  /** Chamado em caso de falha visível para o usuário */
  onError?: (message: string) => void;
  /** Texto exibido no botão (default: "Conectar Google") */
  label?: string;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;

// Extrai a ORIGEM da API (ex.: "https://repconecta.repagil.com.br")
const API_ORIGIN = (() => {
  try {
    return API_BASE_URL ? new URL(API_BASE_URL).origin : "";
  } catch {
    return "";
  }
})();

const BTN_DEFAULT_LABEL = "Conectar Google";

export default function GoogleConnectButton({
  className,
  onConnected,
  onError,
  label = BTN_DEFAULT_LABEL,
}: Props) {
  const popupRef = useRef<Window | null>(null);
  const [loading, setLoading] = useState(false);

  // 🔔 Escuta mensagens do backend (postMessage)
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      // 1) Garante que a mensagem vem da origem correta (backend)
      if (!API_ORIGIN || e.origin !== API_ORIGIN) return;

      // 2) Trata o payload
      if (e.data?.type === "google_oauth_success") {
        try {
          popupRef.current?.close();
        } catch {}
        setLoading(false);
        onConnected?.();
      }
      if (e.data?.type === "google_oauth_error") {
        try {
          popupRef.current?.close();
        } catch {}
        setLoading(false);
        const msg = typeof e.data?.error === "string" ? e.data.error : "Falha no OAuth";
        onError ? onError(msg) : alert(msg);
      }
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onConnected, onError]);

  // 🚀 Handler do clique
  async function handleClick() {
    if (!API_BASE_URL) {
      const msg = "VITE_API_BASE_URL não configurada no frontend.";
      onError ? onError(msg) : alert(msg);
      return;
    }
    const token = localStorage.getItem("jwtToken");
    if (!token) {
      const msg = "Faça login antes de conectar o Google.";
      onError ? onError(msg) : alert(msg);
      return;
    }

    setLoading(true);
    try {
      // 1) Pede URL OAuth ao backend
      const r = await fetch(`${API_BASE_URL}/api/google/oauth/url`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) {
        const errJson = await r.json().catch(() => ({}));
        const reason = errJson?.details || `HTTP ${r.status}`;
        throw new Error(`Falha ao obter URL OAuth (${reason})`);
      }
      const data = (await r.json()) as { url?: string };
      if (!data?.url) throw new Error("URL de OAuth ausente na resposta do backend.");

      // 2) Abre popup para o consentimento
      const w = window.open(
        data.url,
        "google-oauth",
        "width=520,height=720,menubar=no,toolbar=no,location=yes,status=no"
      );
      popupRef.current = w;

      // 3) Fallback se popup for bloqueado
      if (!w || w.closed || typeof w.closed === "undefined") {
        window.location.href = data.url;
      }
    } catch (e: any) {
      setLoading(false);
      const msg = e?.message || "Erro inesperado ao iniciar OAuth.";
      onError ? onError(msg) : alert(msg);
    }
  }

  // 🎨 Botão com design base, mas respeitando `className` externa
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={
        className ??
        "px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
      }
      aria-busy={loading ? "true" : "false"}
      aria-disabled={loading ? "true" : "false"}
      title="Conectar sua conta do Google Calendar"
    >
      {loading ? "Conectando..." : label}
    </button>
  );
}
