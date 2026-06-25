//src/hooks/useBulkMessaging

import { useState, useCallback } from "react";
import { Socket } from "socket.io-client";
import type { ClientToServerEvents } from "../types/socketEvents";

interface BulkParams {
  contacts: string[];
  message: string;
}

export const useBulkMessaging = (
  socket: Socket<ClientToServerEvents> | null,
  sessionId: string | null
) => {
  const [progress, setProgress] = useState<number>(0);
  const [status, setStatus] = useState<"idle" | "sending" | "completed" | "failed">("idle");

  const startCampaign = useCallback((params: BulkParams) => {
    if (!socket || !sessionId) return;

    setStatus("sending");
    setProgress(0);

    socket.emit("start-bulk-campaign", {
      sessionId,
      contacts: params.contacts,
      message: params.message,
    });
  }, [socket, sessionId]);

  return {
    progress,
    status,
    startCampaign,
    setProgress,
    setStatus,
  };
};
