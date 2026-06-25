// src/hooks/useContacts.ts

import { useCallback, useState } from "react";
import type { Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@/types/socketEvents";
import type { Contact } from "@/types/Contact";

export const useContacts = (
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null,
  sessionId: string | null
) => {
  const [contactsList, setContactsList] = useState<Contact[]>([]);
  const [contactsLoading, setContactsLoading] = useState<boolean>(false);
  const [contactsError, setContactsError] = useState<string | null>(null);

  const fetchContacts = useCallback(() => {
    if (!socket || !sessionId) {
      console.warn("fetchContacts: socket or sessionId missing");
      return;
    }

    setContactsLoading(true);
    setContactsError(null);

    // Remove listeners antigos para evitar múltiplas execuções
    socket.off("contacts-data");
    socket.off("contacts-error");

    socket.emit("get-contacts", { sessionId });

    socket.once("contacts-data", (data: Contact[]) => {
      setContactsList(data);
      setContactsLoading(false);
    });

    socket.once("contacts-error", (error: string) => {
      setContactsError(error);
      setContactsLoading(false);
    });
  }, [socket, sessionId]);

  return {
    contactsList,
    contactsLoading,
    contactsError,
    fetchContacts,
    setContactsList,
    setContactsLoading,
    setContactsError,
  };
};
