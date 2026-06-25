/**
 * =============================================================================
 * ✅ ContactsPage.tsx – Página de Gestão de Contatos do WhatsApp
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Exibir, buscar, filtrar e gerenciar todos os contatos do usuário.
 * - Permitir importação em massa (CSV), adição manual e sincronização via WhatsApp.
 * - Disponibilizar KPIs dinâmicos (total, bloqueados, novos, grupos).
 * - Integrar de modo prático com o contexto global de contatos e WhatsApp.
 * - Garantir UX consistente e integração transparente com módulos legados.
 * =============================================================================
 */

import React, { useState, useMemo } from "react";
import KpiCards from "@/components/Contacts/KpiCards";
import ContactSearch from "@/components/Contacts/ContactSearch";
import ContactList from "@/components/Contacts/ContactList";
import Pagination from "@/components/Contacts/Pagination";
import ImportContactsModal from "@/components/Contacts/ImportContactsModal";
import AddContactModal from "@/components/Contacts/AddContactModal";
import { useContacts } from "@/contexts/ContactsProvider";
import { useGroups } from "@/contexts/GroupsProvider";
import { useWhatsapp } from "@/hooks/useWhatsapp"; // Consumo padrão, sem risco de quebra

export default function ContactsPage() {
  // Contextos globais (contatos, grupos, whatsapp)
  const { contacts, loading, error, fetchContacts, syncContactsFromWhatsapp } = useContacts();
  const { groups } = useGroups();
  const { connection } = useWhatsapp();

  // Busca/paginação
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 30;

  // Modais
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Filtros e paginação (memoizados)
  const filtered = useMemo(() => {
    if (!contacts) return [];
    if (!search) return contacts;
    return contacts.filter(
      (c) =>
        (c.name?.toLowerCase().includes(search.toLowerCase()) ?? false) ||
        c.phoneNumber.includes(search)
    );
  }, [contacts, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * perPage;
    return filtered.slice(start, start + perPage);
  }, [filtered, page, perPage]);

  // KPIs dinâmicos
  const grupos = groups?.length || 0;
  const bloqueados = contacts.filter(c => c.blocked).length;
  const novos7d = contacts.filter(c => {
    if (!c.createdAt) return false;
    const d = new Date(c.createdAt);
    return (Date.now() - d.getTime()) < 7 * 24 * 60 * 60 * 1000;
  }).length;

  // Handler para sincronizar contatos WhatsApp
  const handleSyncWhatsapp = async () => {
    if (!connection?.sessionId) {
      alert("Nenhuma sessão WhatsApp ativa encontrada. Conecte seu WhatsApp antes de sincronizar.");
      return;
    }
    await syncContactsFromWhatsapp(connection.sessionId);
    await fetchContacts();
  };

  return (
    <div className="w-full min-h-screen bg-neutral-50 p-6">
      {/* Cabeçalho */}
      <div className="mb-4">
        <div className="text-xs text-neutral-400 mb-1">
          Dashboard &gt; Contatos
        </div>
        <h1 className="text-2xl font-bold mb-1">Contatos</h1>
        <p className="text-sm text-neutral-400">
          Gerencie seus contatos do WhatsApp
        </p>
      </div>

      {/* Ações */}
      <div className="flex gap-2 mb-4 items-center">
        <button
          className="border px-4 py-2 rounded text-sm hover:bg-neutral-100"
          onClick={fetchContacts}
        >
          Atualizar
        </button>
        <button
          className="border px-4 py-2 rounded text-sm hover:bg-neutral-100"
          onClick={handleSyncWhatsapp}
          disabled={connection.status !== "CONNECTED"}
        >
          Sincronizar WhatsApp
        </button>
        <button
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 font-bold"
          onClick={() => setImportModalOpen(true)}
        >
          + Importar CSV
        </button>
        <button
          className="bg-blue-500 text-white px-4 py-2 rounded text-sm hover:bg-blue-600 font-bold ml-auto"
          onClick={() => setAddModalOpen(true)}
        >
          + Adicionar Contato
        </button>
      </div>

      {/* Modais */}
      <ImportContactsModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSuccess={() => fetchContacts()}
      />
      <AddContactModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSuccess={() => fetchContacts()}
      />

      {/* Loading/Error */}
      {loading && (
        <div className="text-center text-blue-500 my-4">Carregando contatos...</div>
      )}
      {error && (
        <div className="text-center text-red-500 my-4">
          Erro ao carregar contatos: {error}
        </div>
      )}

      {/* Lista de contatos, KPIs e paginação */}
      {!loading && !error && (
        <>
          <KpiCards
            total={contacts.length}
            grupos={grupos}
            bloqueados={bloqueados}
            novos7d={novos7d}
          />

          <ContactSearch value={search} onChange={setSearch} />

          <ContactList contacts={paginated} />

          <Pagination
            page={page}
            perPage={perPage}
            total={filtered.length}
            onPageChange={setPage}
          />

          <div className="text-xs text-neutral-400 mt-4">
            Mostrando {Math.min((page - 1) * perPage + 1, filtered.length)} até{" "}
            {Math.min(page * perPage, filtered.length)} de {filtered.length} resultados
          </div>
        </>
      )}
    </div>
  );
}
