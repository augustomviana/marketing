// frontend/src/hooks/useGoogleCalendarConnection.ts
/**
 * =============================================================================
 * Hook: useGoogleCalendarConnection
 * -----------------------------------------------------------------------------
 * OBJETIVO
 * - Centralizar a integração de autenticação per-user com o Google Calendar
 *   no frontend (via popup, estilo Google Calendar).
 *
 * O QUE ELE ENTREGA À UI
 * - status: { connected: boolean; email?: string } | null
 *   -> Estado de conexão do usuário com o Google (se tokens existem e são válidos).
 * - loading: boolean
 *   -> Carregamento do status (evita flicker ao montar a tela).
 * - connect(): Promise<void>
 *   -> Abre um popup de consentimento Google OAuth2. Ao concluir com sucesso,
 *      fecha o popup, atualiza o status e resolve a Promise.
 * - refresh(): Promise<void>
 *   -> Reconsulta o status no backend (útil após desconectar, etc.).
 *
 * DEPENDÊNCIAS
 * - backend expõe:
 *   GET  /api/google/oauth/status -> retorna { connected, email? }
 *   GET  /api/google/oauth/url    -> retorna { url } (URL do consent screen)
 *   GET  /api/google/oauth/callback (no backend) -> envia postMessage ao front
 *        com { type: "google_oauth_success" } ou "google_oauth_error"
 *        e depois window.close() no popup.
 *
 * COMO FUNCIONA O POPUP
 * 1) connect() chama getGoogleAuthUrl() e abre window.open(url, ...).
 * 2) O callback no backend renderiza uma página mínima que executa:
 *    window.opener.postMessage({ type: "google_oauth_success" }, FRONTEND_ORIGIN)
 *    window.close()
 * 3) Este hook escuta postMessage; ao receber "success" -> fecha popup, atualiza status.
 * 4) Se o popup for fechado sem sucesso -> rejeita a Promise com "Popup fechado".
 *
 * NOTAS DE SEGURANÇA
 * - O backend deve enviar postMessage para o FRONTEND_ORIGIN correto (definido em .env).
 * - Aqui não restringimos o origin do MessageEvent; se desejar, valide "ev.origin".
 *
 * BOAS PRÁTICAS
 * - Tratar popup bloqueado (window.open retorna null) -> erro "Popup bloqueado".
 * - Limpar listeners/intervalos sempre (evitar leaks).
 * - Evitar duplo clique em "Conectar" usando estado da UI (fora deste hook).
 * =============================================================================
 */

import { useCallback, useEffect, useState } from "react";
import { fetchGoogleStatus, getGoogleAuthUrl } from "@/services/googleCalendarApi";

/** Forma mínima do status retornado pelo backend */
type GoogleStatus = { connected: boolean; email?: string };

export function useGoogleCalendarConnection() {
  /** Status atual da conexão com o Google (ou null até a primeira consulta) */
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  /** Flag de carregamento do status (evita flicker no primeiro paint) */
  const [loading, setLoading] = useState(true);

  /**
   * Reconsulta o backend para obter o status atualizado.
   * Use após conectar/desconectar para refletir o estado na UI.
   */
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const s = await fetchGoogleStatus();
      setStatus({ connected: !!s?.connected, email: s?.email });
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Carrega status imediatamente ao montar o componente/página que usa o hook.
   */
  useEffect(() => {
    void refresh();
  }, [refresh]);

  /**
   * Dispara o fluxo de autenticação Google:
   * - Abre popup apontando para a URL de consentimento.
   * - Espera postMessage do callback no backend.
   * - Atualiza o status local ao concluir.
   */
  const connect = useCallback(async () => {
    // 1) Pega a URL do consent no backend
    const { url } = await getGoogleAuthUrl();

    // 2) Abre o popup (navegadores podem bloquear se não for ação de clique)
    const popup = window.open(
      url,
      "google_oauth",
      "width=520,height=650,menubar=no,toolbar=no,location=no,status=no"
    );

    // Popup bloqueado pelo navegador
    if (!popup) {
      throw new Error("Popup bloqueado pelo navegador. Habilite pop-ups e tente novamente.");
    }

    // 3) Retorna uma Promise que resolve/rejeita conforme o fluxo do popup
    return new Promise<void>((resolve, reject) => {
      // Intervalo que checa se o usuário fechou o popup sem concluir o OAuth
      const checkClosed = setInterval(() => {
        if (popup?.closed) {
          clearInterval(checkClosed);
          window.removeEventListener("message", onMessage);
          reject(new Error("Popup fechado"));
        }
      }, 500);

      /**
       * Handler para postMessage vindo do callback (backend):
       * - Espera pelos tipos "google_oauth_success" ou "google_oauth_error".
       * - Em caso de sucesso: fecha popup, atualiza status e resolve.
       * - Em caso de erro: fecha popup e rejeita com a mensagem.
       *
       * IMPORTANTE: Se quiser validar origem:
       * if (ev.origin !== process.env.FRONTEND_ORIGIN) return;
       */
      function onMessage(ev: MessageEvent) {
        if (!ev?.data) return;

        if (ev.data.type === "google_oauth_success") {
          window.removeEventListener("message", onMessage);
          clearInterval(checkClosed);
          try {
            popup?.close();
          } catch {}
          // Atualiza status a partir do backend e resolve
          refresh().then(resolve);
        }

        if (ev.data.type === "google_oauth_error") {
          window.removeEventListener("message", onMessage);
          clearInterval(checkClosed);
          try {
            popup?.close();
          } catch {}
          const errMsg = ev.data.error || "Erro OAuth";
          reject(new Error(errMsg));
        }
      }

      // Ouve as mensagens do popup (callback do backend)
      window.addEventListener("message", onMessage);
    });
  }, [refresh]);

  // API pública do hook para a UI
  return { status, loading, connect, refresh };
}
