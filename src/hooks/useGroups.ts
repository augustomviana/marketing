// frontend/src/hooks/useGroups.ts

import { useCallback, useState } from "react";
import type { Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@/types/socketEvents";
import type { Group } from "@/types/Group"; // Ajuste o caminho se necessário

export const useGroups = (
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null,
  sessionId: string | null
) => {
  const [groupsList, setGroupsList] = useState<Group[]>([]);
  const [groupsLoading, setGroupsLoading] = useState<boolean>(false);
  const [groupsError, setGroupsError] = useState<string | null>(null);

  const fetchGroups = useCallback(() => {
    if (!socket || !sessionId) {
      console.warn("fetchGroups: socket or sessionId missing");
      return;
    }

    setGroupsLoading(true);
    setGroupsError(null);

    // Remove listeners antigos para evitar múltiplas execuções
    socket.off("groups-data");
    socket.off("groups-error");

    socket.emit("get-groups", { sessionId });

    socket.once("groups-data", (data: Group[]) => {
      setGroupsList(data);
      setGroupsLoading(false);
    });

    socket.once("groups-error", (error: string) => {
      setGroupsError(error);
      setGroupsLoading(false);
    });
  }, [socket, sessionId]);

  return {
    groupsList,
    groupsLoading,
    groupsError,
    fetchGroups,
    setGroupsList,
    setGroupsLoading,
    setGroupsError,
  };
};
