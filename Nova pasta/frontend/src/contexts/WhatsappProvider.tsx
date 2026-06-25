// frontend/src/contexts/WhatsappProvider.tsx

/**
 * Contexto Global do WhatsApp
 * -------------------------------------------------------------
 * Mantém status/QR/sessionId e agora expõe histórico de conexões.
 * - Retrocompatível com módulos legados.
 * - Polling REST tolerante + listeners de log no Socket.IO.
 */

import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useContext,
} from "react";
import { WhatsappContext } from "./WhatsappContext";
import { io, Socket } from "socket.io-client";
import type {
  ServerToClientEvents,
  ClientToServerEvents,
} from "@/types/socketEvents";
import { getToken } from "@/services/authFrontendService";
import { useAuth } from "./AuthContext";
import toast from "react-hot-toast";

const SOCKET_SERVER_URL =
  import.meta.env.VITE_SOCKET_SERVER_URL ?? "http://localhost:3333";

/* =============================== Helpers ================================== */

function mapHistoryArray(arr: any[]): any[] {
  return (arr || []).map((x: any) => ({
    at: x?.at ?? x?.createdAt ?? x?.time ?? x?.timestamp ?? null,
    event: x?.event ?? x?.type ?? x?.message ?? null,
    device: x?.device ?? x?.client ?? x?.browser ?? null,
    ip: x?.ip ?? x?.ipAddress ?? null,
  }));
}

async function fetchHistoryREST(jwt: string, sessionId?: string | null) {
  const headers = { Authorization: `Bearer ${jwt}` };
  const sid = sessionId ? encodeURIComponent(sessionId) : "";

  // Tentativas com e sem sessionId (várias convenções comuns)
  const candidates = [
    `/api/whatsapp-sessions/logs`,
    `/api/whatsapp-sessions/history`,
    `/api/whatsapp/logs`,
    sid ? `/api/whatsapp-sessions/${sid}/logs` : "",
    sid ? `/api/whatsapp-sessions/${sid}/history` : "",
    sid ? `/api/whatsapp/logs?sessionId=${sid}` : "",
    sid ? `/api/whatsapp/history?sessionId=${sid}` : "",
  ].filter(Boolean);

  for (const path of candidates) {
    try {
      const r = await fetch(path, { headers });
      if (!r.ok) continue;
      const j = await r.json();
      const arr = Array.isArray(j)
        ? j
        : Array.isArray(j?.data)
        ? j.data
        : Array.isArray(j?.logs)
        ? j.logs
        : [];
      if (arr.length) return mapHistoryArray(arr);
    } catch {
      /* próxima rota */
    }
  }
  return [];
}

/* ============================== Provider ================================== */

export const WhatsappProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();

  // Estado principal
  const [connectionStatus, setConnectionStatus] = useState("DISCONNECTED");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Histórico
  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const socketRef =
    useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);

  // sessionId <- localStorage
  useEffect(() => {
    const saved = localStorage.getItem("sessionId");
    if (saved) setSessionId(saved);
  }, []);

  useEffect(() => {
    if (sessionId) localStorage.setItem("sessionId", sessionId);
    else localStorage.removeItem("sessionId");
  }, [sessionId]);

  // Socket init
  useEffect(() => {
    if (!user) return;
    const token = getToken();
    if (!token) {
      setConnectionError("Usuário não autenticado. Faça login novamente.");
      toast.error("Usuário não autenticado. Faça login novamente.");
      return;
    }

    const socket = io(SOCKET_SERVER_URL, {
  path: "/socket.io/",      // 👈 precisa bater com backend/nginx
  transports: ["websocket"],// 👈 força WS puro, evita fallback longo
  auth: { token },
});

    socketRef.current = socket;
    if (typeof window !== "undefined") (window as any).socket = socket as any;

    // ====== listeners de status/qr/erro (originais) ======
    socket.on("connect", () => {
      setConnectionError(null);
      setConnectionStatus("CONNECTED");
      toast.success("Conectado ao servidor WhatsApp!");
    });

    socket.on("disconnect", (reason) => {
      setConnectionStatus("DISCONNECTED");
      setQrCode(null);
      setConnectionLoading(false);
      setSessionId(null);
      if (reason === "io server disconnect" || reason === "transport close") {
        setConnectionError(
          "Conexão com o servidor foi fechada. Recarregue a página ou faça login novamente."
        );
        toast.error(
          "Conexão perdida com o servidor. Recarregue ou faça login novamente."
        );
      }
      // log local
      pushLog({
        event: "disconnected",
        at: Date.now(),
      });
    });

    socket.on("session-created", ({ sessionId, status }) => {
      setSessionId(sessionId);
      setConnectionStatus(status ?? "INITIALIZING");
      setConnectionLoading(false);
      setQrCode(null);
      toast.success("Sessão WhatsApp criada com sucesso!");
      pushLog({ event: "session-created", at: Date.now() });
    });

    socket.on("session-stopped", () => {
      setConnectionStatus("DISCONNECTED");
      setQrCode(null);
      setSessionId(null);
      setConnectionLoading(false);
      toast("Sessão desconectada.", { icon: "🔌" });
      pushLog({ event: "session-stopped", at: Date.now() });
    });

    socket.on("whatsapp-status", (payload) => {
      const { status, sessionId: newSessionId } = payload || {};
      setConnectionStatus(status);
      if (newSessionId) setSessionId(newSessionId);
      setConnectionLoading(false);
      if (status === "CONNECTED") {
        setQrCode(null);
        toast.success("WhatsApp conectado!");
        pushLog({ event: "connected", at: Date.now() });
      } else if (status === "INVALID") {
        setQrCode(null);
        toast.error("A sessão do WhatsApp ficou inválida. É necessário resetar.");
        pushLog({ event: "invalid", at: Date.now() });
      } else {
        pushLog({ event: `status:${String(status)}`, at: Date.now() });
      }
    });

    socket.on("whatsapp-qr", (payload) => {
      const { sessionId: newSessionId, qr, status } = payload || {};
      if (newSessionId) setSessionId(newSessionId);
      setConnectionLoading(false);

      if (status === "CONNECTED") {
        setConnectionStatus("CONNECTED");
        setQrCode(null);
        toast.success("WhatsApp conectado!");
        pushLog({ event: "connected", at: Date.now() });
      } else if (status === "INVALID" || !qr) {
        setConnectionStatus("INVALID");
        setQrCode(null);
        toast.error("QR Code inválido ou expirado. Tente novamente.");
        pushLog({ event: "qr-invalid", at: Date.now() });
      } else if (status === "QR" && qr) {
        setConnectionStatus("QR");
        setQrCode(qr);
        toast("Aguardando leitura do QR Code...", { icon: "📱" });
        pushLog({ event: "qr", at: Date.now() });
      }
    });

    socket.on("session-error", ({ error }) => {
      setConnectionError(error || "Erro de sessão.");
      setConnectionStatus("DISCONNECTED");
      setQrCode(null);
      setConnectionLoading(false);
      toast.error(error || "Erro de sessão.");
      pushLog({ event: "session-error", at: Date.now(), message: error });
    });

    socket.on("error", (error) => {
      setConnectionError("Erro de conexão com servidor.");
      toast.error("Erro de conexão: " + (error?.message || "Erro desconhecido."));
      pushLog({ event: "socket-error", at: Date.now(), message: error?.message });
    });

    // ====== listeners de LOG (se o backend emitir, já grava) ======
    const logListeners = [
      "whatsapp:log",
      "whatsapp:logs",
      "wa:log",
      "wa:logs",
      "whatsapp:history",
      "wa:history",
    ];
    logListeners.forEach((ev) =>
      socket.on(ev as any, (payload: any) => {
        const arr = Array.isArray(payload) ? payload : [payload];
        setHistory((prev) => [...mapHistoryArray(arr), ...prev].slice(0, 200));
      })
    );

    return () => {
      socket.off();
      if (socketRef.current) socketRef.current.disconnect();
      socketRef.current = null;
      if (typeof window !== "undefined" && (window as any).socket) {
        delete (window as any).socket;
      }
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Iniciar/reativar sessão quando conectado
  useEffect(() => {
    const socket = socketRef.current;
    if (socket && socket.connected && user) {
      setConnectionLoading(true);
      if (sessionId) socket.emit("start-session", { sessionId });
      else socket.emit("create-session");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, !!user, socketRef.current?.connected]);

  // Solicitar QR quando aplicável
  useEffect(() => {
    const socket = socketRef.current;
    if (
      socket &&
      socket.connected &&
      sessionId &&
      user &&
      (connectionStatus === "QR" || connectionStatus === "INITIALIZING")
    ) {
      socket.emit("request-qr", { sessionId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, connectionStatus, !!user, socketRef.current?.connected]);

  // Polling REST do histórico (a cada 10s) — usando sessionId quando existir
  useEffect(() => {
    let stop = false;
    const jwt = getToken();
    if (!jwt) return;

    const tick = async () => {
      setHistoryLoading(true);
      try {
        const arr = await fetchHistoryREST(jwt, sessionId);
        if (!stop && arr.length) setHistory(arr);
      } finally {
        if (!stop) setHistoryLoading(false);
      }
    };

    tick();
    const id = setInterval(tick, 10000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [user?.id, sessionId]);

  // Helper: empilha um log local simples (fallback)
  const pushLog = (item: any) =>
    setHistory((prev) => [mapHistoryArray([item])[0], ...prev].slice(0, 200));

  /* ========================== Ações de sessão ========================== */

  const startSession = useCallback(() => {
    localStorage.removeItem("sessionId");
    setSessionId(null);
    setQrCode(null);
    setConnectionError(null);
    setConnectionStatus("DISCONNECTED");
    if (!socketRef.current || !user) {
      setConnectionError(
        "Não foi possível conectar ao servidor ou usuário não autenticado."
      );
      toast.error("Não foi possível conectar. Faça login novamente.");
      return;
    }
    setConnectionLoading(true);
    socketRef.current.emit("start-session");
    toast("Iniciando nova sessão...", { icon: "⚡" });
  }, [user]);

  const disconnectSession = useCallback(() => {
    if (!socketRef.current || !sessionId) {
      setConnectionError(
        "Não há sessão ativa ou usuário não autenticado para encerrar."
      );
      toast.error("Não há sessão ativa para encerrar.");
      return;
    }
    socketRef.current.emit("stop-session", { sessionId });
    toast("Desconectando WhatsApp...", { icon: "🔌" });
  }, [sessionId]);

  const resetSession = useCallback(() => {
    if (!socketRef.current || !sessionId) {
      setConnectionError(
        "Não há sessão ativa ou usuário não autenticado para resetar."
      );
      toast.error("Não há sessão ativa para resetar.");
      return;
    }
    setConnectionLoading(true);
    socketRef.current.emit("reset-session", { sessionId });
    setSessionId(null);
    setQrCode(null);
    setConnectionStatus("DISCONNECTED");
    setConnectionLoading(false);
    localStorage.removeItem("sessionId");
    toast("Resetando sessão...", { icon: "♻️" });
  }, [sessionId]);

  /* =========================== Context Value =========================== */

  const contextValue = useMemo(
    () => ({
      connection: {
        status: connectionStatus,
        qrCode,
        sessionId,
        loading: connectionLoading,
        error: connectionError,
        connect: startSession,
        disconnect: disconnectSession,
        reset: resetSession,
      },
      socket: socketRef.current,
      setActiveSessionId: setSessionId,
      user: user,

      // Histórico exposto
      history,
      historyLoading,
    }),
    [
      connectionStatus,
      qrCode,
      sessionId,
      connectionLoading,
      connectionError,
      socketRef.current,
      user,
      history,
      historyLoading,
    ]
  );

  return (
    <WhatsappContext.Provider value={contextValue}>
      {children}
    </WhatsappContext.Provider>
  );
};

/* ============================ Hook useSocket ============================ */

export function useSocket() {
  const context = useContext(WhatsappContext);
  if (!context) {
    throw new Error("useSocket must be used within a WhatsappProvider");
  }
  return context.socket;
}
