//frontend/src/components/Contacts/ContactItem.tsx

/**
 * =============================================================================
 * ContactItem.tsx
 * -----------------------------------------------------------------------------
 * Componente visual que representa um único contato na lista de contatos.
 *
 * OBJETIVO:
 * - Exibir avatar (foto ou iniciais), nome, telefone, data de adição e tags.
 * - Integrar botão de ações para edição, exclusão ou visualização detalhada.
 * - Reagir visualmente ao hover e manter layout compacto.
 * =============================================================================
 */

import React from "react";
import ContactActions from "./ContactActions";
import type { Contact } from "@/types/Contact";

// Tipagem das props recebidas pelo componente
interface Props {
  contact: Contact & {
    tags?: string[];           // Pode incluir tags opcionais
    addedAt?: string;          // Data de adição opcional (campo derivado)
    status?: string;           // Status opcional para visualizações
  };
}

// Componente funcional React
const ContactItem: React.FC<Props> = ({ contact }) => {
  // Se não houver imagem, gera iniciais a partir do nome
  const initials = contact.name
    ? contact.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "C"; // Fallback para "C"

  return (
    <div className="flex items-center border-b last:border-none px-6 py-2 hover:bg-neutral-50">
      {/* Avatar - mostra imagem se existir, senão mostra iniciais */}
      <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center mr-4 overflow-hidden">
        {contact.photoUrl ? (
          <img
            src={contact.photoUrl}
            alt={contact.name || contact.phone}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-bold text-neutral-500">{initials}</span>
        )}
      </div>

      {/* Nome, telefone e data */}
      <div className="flex-1">
        <div className="font-semibold">{contact.name}</div>
        <div className="text-xs text-neutral-400">{contact.phone}</div>

        {/* Data de adição, se disponível */}
        {contact.addedAt && (
          <div className="text-[10px] text-neutral-300">
            Adicionado: {contact.addedAt}
          </div>
        )}

        {/* Tags do contato */}
        <div className="flex gap-1 mt-1">
          {contact.tags?.map((t) => (
            <span
              key={t}
              className={
                "px-2 py-0.5 text-[10px] rounded bg-blue-50 text-blue-600 font-bold" +
                (t === "Bloqueado"
                  ? " bg-red-100 text-red-500"
                  : t === "Grupo"
                  ? " bg-blue-100 text-blue-800"
                  : "")
              }
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Ações (ícone de três pontos com menu contextual) */}
      <ContactActions contact={contact} />
    </div>
  );
};

export default ContactItem;
