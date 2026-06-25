//frontend/src/components/Contacts/ContactActions.tsx

/**
 * =============================================================================
 * ContactActions.tsx
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Renderizar ações rápidas disponíveis para cada contato individual.
 * - Ações atuais: Ligar, Enviar Mensagem, Ações Adicionais (futuro).
 * =============================================================================
 */

import React from "react";
import { Phone, MessageSquare, MoreVertical } from "lucide-react";

interface Props {
  contact: {
    id: string;
    name: string;
    phone: string;
    tags?: string[];
    status?: string;
    addedAt?: string;
  };
}

const ContactActions: React.FC<Props> = ({ contact }) => {
  return (
    <div className="flex items-center gap-2">
      {/* Botão de ligar */}
      <button
        className="p-1 hover:bg-blue-50 rounded"
        title="Ligar"
        onClick={() => window.open(`tel:${contact.phone}`, "_blank")}
      >
        <Phone size={16} className="text-neutral-400" />
      </button>

      {/* Botão de mensagem */}
      <button
        className="p-1 hover:bg-blue-50 rounded"
        title="Mensagem"
        onClick={() =>
          window.open(`https://wa.me/${contact.phone}`, "_blank")
        }
      >
        <MessageSquare size={16} className="text-neutral-400" />
      </button>

      {/* Futuro: menu contextual mais avançado */}
      <button
        className="p-1 hover:bg-blue-50 rounded"
        title="Mais ações"
        onClick={() => console.log("Ações futuras")}
      >
        <MoreVertical size={16} className="text-neutral-400" />
      </button>
    </div>
  );
};

export default ContactActions;
