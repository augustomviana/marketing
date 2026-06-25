//frontend/src/types/WhatsappContextType.ts

import { Socket } from "socket.io-client";
import type { ServerToClientEvents, ClientToServerEvents } from "./socketEvents";

export interface WhatsappContextType {
  sessionId: string | null;
  status: string | null;
  qrCode: string | null;
  loading: boolean;
  error: string | null;

  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;

  connect: () => void;
  disconnect: () => void;
}
