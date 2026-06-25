/**
 * =====================================================================
 * ConversationHeader.tsx
 * ---------------------------------------------------------------------
 * ✅ Cabeçalho da conversa (estilo WhatsApp)
 * 
 * FUNÇÃO:
 * - Exibe avatar do contato com fallback automático
 * - Mostra nome (se disponível) e número de telefone limpo (sem sufixo @c.us)
 * - Visual limpo e pronto para expansão futura (status, online, etc.)
 * 
 * USO:
 * - Parte superior do painel da conversa
 * - Recebe props do contexto global de conversas (ConversationsProvider)
 * =====================================================================
 */

import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useConversations } from "@/contexts/ConversationsProvider";

// Props esperadas pelo componente
interface Props {
  contactName?: string;       // Nome do contato (opcional)
  contactNumber: string;      // Número de WhatsApp do contato
  photoUrl?: string;          // URL da foto de perfil (opcional)
}

/**
 * Remove o sufixo '@c.us' do número de telefone para exibição limpa.
 * @param num Número original com possível sufixo
 * @returns Número limpo, ex: '5511999999999'
 */
function displayContactNumber(num: string = ""): string {
  return num.replace(/@c\.us$/, "");
}

export default function ConversationHeader({ contactName, contactNumber, photoUrl }: Props) {
  return (
    <div className="flex items-center gap-4 p-4 border-b bg-white">
      {/** 
       * Avatar do contato:
       * - Se houver `photoUrl`, renderiza imagem real
       * - Caso contrário, mostra as primeiras letras do nome/número limpo
       */}
      <Avatar className="w-12 h-12">
        {photoUrl ? (
          <AvatarImage src={photoUrl} alt={contactName || displayContactNumber(contactNumber)} />
        ) : (
          <AvatarFallback>
            {(contactName || displayContactNumber(contactNumber)).slice(0, 2)}
          </AvatarFallback>
        )}
      </Avatar>

      {/**
       * Informações do contato:
       * - Nome destacado (se disponível)
       * - Número de telefone sempre visível abaixo (limpo)
       */}
      <div className="flex flex-col">
        <span className="text-lg font-semibold">
          {contactName || displayContactNumber(contactNumber)}
        </span>
        <span className="text-sm text-muted-foreground">
          {displayContactNumber(contactNumber)}
        </span>
      </div>
    </div>
  );
}
