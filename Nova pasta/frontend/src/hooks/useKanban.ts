//src/hooks/useKanban.ts 
import { useCallback, useState } from "react";
import { Socket } from "socket.io-client";
import { ClientToServerEvents } from "@/types/socketEvents";
import type { KanbanBoard } from "@/types/KanbanBoard";

export const useKanban = (
  socket: Socket<ClientToServerEvents> | null,
  sessionId: string | null
) => {
  const [board, setBoard] = useState<KanbanBoard | null>(null);
  const [kanbanLoading, setKanbanLoading] = useState(false);
  const [kanbanError, setKanbanError] = useState<string | null>(null);

  const fetchBoard = useCallback(() => {
    if (!socket || !sessionId) {
      console.warn("fetchBoard: socket or sessionId missing");
      return;
    }

    setKanbanLoading(true);
    setKanbanError(null);

    socket.emit("get-kanban", { sessionId });

    socket.once("kanban-data", (data: KanbanBoard) => {
      setBoard(data);
      setKanbanLoading(false);
    });

    socket.once("kanban-error", (error: string) => {
      setKanbanError(error);
      setKanbanLoading(false);
    });
  }, [socket, sessionId]);

  const moveCard = useCallback((
    cardId: string,
    sourceColumnId: string,
    destinationColumnId: string,
    position: number
  ) => {
    if (!socket || !sessionId) {
      console.warn("moveCard: socket or sessionId missing");
      return;
    }

    socket.emit("kanban-move-card", {
      sessionId,
      cardId,
      sourceColumnId,
      destinationColumnId,
      position,
    });
  }, [socket, sessionId]);

  return {
    board,
    kanbanLoading,
    kanbanError,
    fetchBoard,
    moveCard,
    setBoard,
    setKanbanLoading,
    setKanbanError,
  };
};
