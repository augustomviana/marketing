//frontend/src/socketHandlers/statusHandlers.ts

export const handleWhatsappStatus = (
  data: { sessionId: string; status: string },
  setConnectionStatus: (status: string) => void,
  setSessionId: (id: string | null) => void,
  setQrCode: (qr: string | null) => void
) => {
  const { status, sessionId } = data;

  setConnectionStatus(status);
  setSessionId(sessionId);

  if (status === "CONNECTED") {
    setQrCode(null);
  }

  if (["DISCONNECTED", "AUTH_FAILURE", "ERROR"].includes(status)) {
    setSessionId(null);
    setQrCode(null);
  }
};
