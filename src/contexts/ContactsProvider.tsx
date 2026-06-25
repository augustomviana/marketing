/**
 * =============================================================================
 * ✅ ContactsProvider.tsx – Provider Global de Contatos do WhatsApp
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Gerenciar o estado global de contatos.
 * - Fornecer funções para CRUD, importação, atualização em tempo real e sincronização com WhatsApp.
 * - Expor todas as operações críticas via Context API de forma resiliente.
 * - Integração transparente com sessão WhatsApp e socket.
 * =============================================================================
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { useWhatsapp } from "@/hooks/useWhatsapp";
import type { Contact } from "@/types/Contact";
import {
  getContactsREST,
  createContactREST,
  updateContactREST,
  deleteContactREST,
  syncContactsFromWhatsappREST, // NOVO!
} from "@/services/contactService";

interface ContactsContextType {
  contacts: Contact[];
  loading: boolean;
  error: string | null;
  fetchContacts: (filters?: any) => void;
  addContact: (data: Partial<Contact>) => Promise<void>;
  editContact: (id: string, data: Partial<Contact>) => Promise<void>;
  removeContact: (id: string) => Promise<void>;
  syncContactsFromWhatsapp: (sessionId: string) => Promise<void>; // NOVO!
}

const ContactsContext = createContext<ContactsContextType | undefined>(undefined);

export const ContactsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { socket, user, connection } = useWhatsapp();
  const sessionId = connection?.sessionId;
  const connectionStatus = connection?.status || "DISCONNECTED";

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const filtersRef = useRef<any>({});

  const fetchContacts = useCallback(
    async (filters = {}) => {
      if (
        filters &&
        typeof filters === "object" &&
        (
          "nativeEvent" in filters ||
          "bubbles" in filters ||
          ("type" in filters && typeof filters.type === "string")
        )
      ) {
        filters = {};
      }
      if (!sessionId || !user || connectionStatus !== "CONNECTED") {
        return;
      }
      setLoading(true);
      setError(null);
      filtersRef.current = filters;
      try {
        const data = await getContactsREST({ ...filters, sessionId });
        setContacts(data);
      } catch (e: any) {
        setError(e.message || "Erro ao buscar contatos");
      }
      setLoading(false);
    },
    [sessionId, user, connectionStatus]
  );

  const addContact = useCallback(
    async (contactData: Partial<Contact>) => {
      if (!sessionId || !user || connectionStatus !== "CONNECTED")
        throw new Error("Sessão WhatsApp não disponível");
      setLoading(true);
      setError(null);
      try {
        await createContactREST({ ...contactData, sessionId });
        await fetchContacts(filtersRef.current);
      } catch (e: any) {
        setError(e.message || "Erro ao adicionar contato");
        throw e;
      }
      setLoading(false);
    },
    [sessionId, user, connectionStatus, fetchContacts]
  );

  const editContact = useCallback(
    async (id: string, contactData: Partial<Contact>) => {
      setLoading(true);
      setError(null);
      try {
        await updateContactREST(id, { ...contactData, id });
        await fetchContacts(filtersRef.current);
      } catch (e: any) {
        setError(e.message || "Erro ao editar contato");
        throw e;
      }
      setLoading(false);
    },
    [fetchContacts]
  );

  const removeContact = useCallback(
    async (id: string) => {
      setLoading(true);
      setError(null);
      try {
        await deleteContactREST(id);
        await fetchContacts(filtersRef.current);
      } catch (e: any) {
        setError(e.message || "Erro ao remover contato");
        throw e;
      }
      setLoading(false);
    },
    [fetchContacts]
  );

  // NOVO: Sincroniza contatos WhatsApp (via REST) e faz refresh
  const syncContactsFromWhatsapp = useCallback(
    async (syncSessionId: string) => {
      setLoading(true);
      setError(null);
      try {
        await syncContactsFromWhatsappREST({ sessionId: syncSessionId });
        await fetchContacts(filtersRef.current); // Atualiza lista local
      } catch (e: any) {
        setError(e.message || "Erro ao sincronizar contatos do WhatsApp");
        throw e;
      }
      setLoading(false);
    },
    [fetchContacts]
  );

  useEffect(() => {
    if (!socket) return;
    const onContactChange = () => fetchContacts(filtersRef.current);
    socket.on("contact:created", onContactChange);
    socket.on("contact:updated", onContactChange);
    socket.on("contact:deleted", onContactChange);

    return () => {
      socket.off("contact:created", onContactChange);
      socket.off("contact:updated", onContactChange);
      socket.off("contact:deleted", onContactChange);
    };
  }, [socket, fetchContacts]);

  useEffect(() => {
    if (socket && sessionId && user && connectionStatus === "CONNECTED") {
      fetchContacts();
    }
  }, [socket, sessionId, user, connectionStatus, fetchContacts]);

  return (
    <ContactsContext.Provider
      value={{
        contacts,
        loading,
        error,
        fetchContacts,
        addContact,
        editContact,
        removeContact,
        syncContactsFromWhatsapp, // NOVO!
      }}
    >
      {children}
    </ContactsContext.Provider>
  );
};

export function useContacts() {
  const context = useContext(ContactsContext);
  if (!context) {
    throw new Error("useContacts must be used within a ContactsProvider");
  }
  return context;
}
