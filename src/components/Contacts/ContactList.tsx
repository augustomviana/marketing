// frontend/src/components/Contacts/ContactList.tsx
/**
 * =============================================================================
 * ContactList.tsx
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Renderizar uma lista de contatos recuperados via contexto global.
 * - Exibir informações principais (nome, telefone, status, observações).
 * - Permitir ações contextuais (editar e deletar) com menus modais por item.
 * =============================================================================
 */

import React, { useState } from "react";
import { useContacts } from "@/contexts/ContactsProvider";
import { Pencil, Trash2, MoreVertical } from "lucide-react";
import EditContactModal from "./EditContactModal";
import DeleteContactModal from "./DeleteContactModal";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

// Tipagem local do contato (usada para modais)
type Contact = {
  id: string;
  name: string;
  phoneNumber: string;
  blocked?: boolean;
  notes?: string;
  avatarUrl?: string;
  photoUrl?: string;
};

export default function ContactList() {
  const { contacts } = useContacts();

  const [editContact, setEditContact] = useState<Contact | null>(null);
  const [deleteContact, setDeleteContact] = useState<Contact | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  return (
    <div className="bg-white rounded-xl shadow mb-4">
      <div className="text-sm text-neutral-600 font-bold px-6 pt-4 pb-1">
        Lista de Contatos
      </div>

      <div>
        {contacts.length === 0 ? (
          <div className="text-center py-8 text-neutral-400">
            Nenhum contato encontrado.
          </div>
        ) : (
          contacts.map((contact) => (
            <div
              key={contact.id}
              className="flex items-center border-b last:border-none px-6 py-2 hover:bg-neutral-50 relative group"
            >
              {/* Avatar reutilizável com fallback */}
              <Avatar className="w-8 h-8 mr-4">
                {contact.avatarUrl || contact.photoUrl ? (
                  <AvatarImage
                    src={contact.avatarUrl || contact.photoUrl}
                    alt={contact.name || contact.phoneNumber}
                  />
                ) : (
                  <AvatarFallback>
                    {contact.name?.charAt(0).toUpperCase() || "C"}
                  </AvatarFallback>
                )}
              </Avatar>

              {/* Nome, telefone, status e observações */}
              <div className="flex-1">
                <div className="font-semibold">{contact.name}</div>
                <div className="text-xs text-neutral-400">{contact.phoneNumber}</div>

                {contact.blocked && (
                  <span className="inline-block px-2 py-0.5 ml-2 text-[10px] rounded bg-red-100 text-red-500 font-bold">
                    Bloqueado
                  </span>
                )}

                {contact.notes && (
                  <div className="text-[10px] text-neutral-300">Obs: {contact.notes}</div>
                )}
              </div>

              {/* Botão com menu de ações */}
              <div className="relative ml-2">
                <button
                  className="p-2 rounded-full hover:bg-neutral-100"
                  onClick={() =>
                    setMenuOpenId((prev) => (prev === contact.id ? null : contact.id))
                  }
                  aria-label="Abrir menu de ações"
                >
                  <MoreVertical size={18} />
                </button>

                {menuOpenId === contact.id && (
                  <div className="absolute right-0 mt-1 z-20 w-36 bg-white shadow rounded border py-1">
                    <button
                      className="flex items-center px-3 py-2 w-full text-sm hover:bg-neutral-100"
                      onClick={() => {
                        setEditContact(contact);
                        setMenuOpenId(null);
                      }}
                    >
                      <Pencil size={14} className="mr-2" />
                      Editar
                    </button>
                    <button
                      className="flex items-center px-3 py-2 w-full text-sm text-red-600 hover:bg-red-50"
                      onClick={() => {
                        setDeleteContact(contact);
                        setMenuOpenId(null);
                      }}
                    >
                      <Trash2 size={14} className="mr-2" />
                      Deletar
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modais de edição e exclusão */}
      {editContact && (
        <EditContactModal contact={editContact} onClose={() => setEditContact(null)} />
      )}
      {deleteContact && (
        <DeleteContactModal contact={deleteContact} onClose={() => setDeleteContact(null)} />
      )}
    </div>
  );
}
