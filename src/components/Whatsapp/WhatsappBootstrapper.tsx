import { useEffect } from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";

export default function WhatsappBootstrapper() {
  const w: any = (typeof useWhatsapp === "function" ? useWhatsapp() : {}) || {};
  const token = typeof window !== "undefined" ? localStorage.getItem("jwtToken") : null;

  useEffect(() => {
    if (!token) return;

    (async () => {
      // 1) buscar sessões
      const res = await fetch("/api/whatsapp-sessions", {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      const j = await res?.json().catch(() => null);

      const list: any[] =
        Array.isArray(j) ? j :
        Array.isArray(j?.data) ? j.data :
        Array.isArray(j?.sessions) ? j.sessions : [];

      const sid: string =
        list?.[0]?.sessionId || list?.[0]?.id || j?.activeSessionId || "";

      if (!sid) return;

      // 2) fixa sessão ativa no provider
      if (typeof w.setActiveSessionId === "function") {
        try { w.setActiveSessionId(sid); } catch {}
      }

      // 3) pede status atual direto ao socket
      if (w?.socket?.emit) {
        try { w.socket.emit("whatsapp:get-status", { sessionId: sid }); } catch {}
      }

      // 4) fallback: se o provider tiver métodos de start/refresh, chama
      const starters = [w.ensureStarted, w.start, w.connect, w.init, w.ensureStart];
      for (const fn of starters) {
        if (typeof fn === "function") { try { fn.call(w, { sessionId: sid }); break; } catch {} }
      }
      if (typeof w.refreshStatus === "function") try { w.refreshStatus(sid); } catch {}
      if (typeof w.getStatus === "function")     try { w.getStatus(sid); } catch {}
    })();
  }, [token, w]);

  return null;
}
