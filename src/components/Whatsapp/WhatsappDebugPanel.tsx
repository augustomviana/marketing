// frontend/src/components/Whatsapp/WhatsappDebugPanel.tsx
import { useWhatsapp } from "@/hooks/useWhatsapp";
export default function WhatsappDebugPanel() {
  const w: any = (typeof useWhatsapp === "function" ? useWhatsapp() : {}) || {};
  return (
    <pre className="text-xs bg-gray-50 p-3 rounded border overflow-auto max-h-64">
      {JSON.stringify({
        keys: Object.keys(w || {}),
        status: w?.status ?? w?.state,
        sessionId: w?.sessionId ?? w?.currentSessionId ?? w?.session?.sessionId,
        hasQR: !!(w?.qr || w?.qrCode || w?.qrData || w?.session?.qr),
        historyLen: (Array.isArray(w?.history) ? w.history : w?.logs)?.length || 0,
        socketId: w?.socket?.id,
      }, null, 2)}
    </pre>
  );
}
