/**
 * =============================================================================
 * frontend/src/pages/conversations/ConversationsPage.tsx
 * -----------------------------------------------------------------------------
 * Página principal do módulo de conversas, agora usando exclusivamente o
 * componente modularizado ConversationPanel para exibir as mensagens.
 * 
 * OBJETIVO:
 * - Renderizar sidebar de conversas com número limpo e avatar/fallback.
 * - Exibir o painel de conversa ativa usando ConversationPanel.
 * - Simplificar e modularizar o código, eliminando código legado.
 * - Mostrar badge discreto com quantidade de mensagens não lidas (fundo verde).
 * 
 * [NOVO]
 * - Suporte a deep link: /conversas/:numero
 * - Se houver :numero na URL (ou em location.state), a conversa correspondente
 *   é automaticamente selecionada ao carregar a lista.
 * - Matching robusto por dígitos (tolerante a +55, @c.us, DDI/DDD).
 * =============================================================================
 */

import React, { useState, useEffect, useMemo } from "react";
import { useConversations } from "@/contexts/ConversationsProvider";
import ConversationPanel from "@/components/conversations/ConversationPanel";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

// [NOVO] hooks para ler parâmetros/estado da rota
import { useParams, useLocation } from "react-router-dom";

/**
 * Função utilitária para limpar o número do contato, removendo o sufixo '@c.us'
 * para exibição mais amigável e limpa na interface.
 * 
 * @param num Número original com possível sufixo '@c.us'
 * @returns Número limpo, ex: '5511999999999'
 */
function displayContactNumber(num: string = ""): string {
  return num.replace(/@c\.us$/, "");
}

/** [NOVO] Normaliza uma string para conter apenas dígitos. */
function onlyDigits(v: any): string {
  return v ? String(v).replace(/\D/g, "") : "";
}

const ConversationsPage: React.FC = () => {
  // Hook que fornece estado e funções relacionados às conversas
  const {
    conversations,
    activeConversationId,
    setActiveConversationId,
    loadingConversations,
  } = useConversations();

  // Estado para controlar abertura da sidebar no mobile
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // [NOVO] Lê o parâmetro de número da URL (deep link /conversas/:numero)
  const { numero } = useParams<{ numero?: string }>();
  // [NOVO] Lê também possíveis dados vindos via navigate(..., { state })
  const location = useLocation();

  // [NOVO] Deriva o "targetNumber" a partir da URL ou do state (lead.whatsapp)
  const targetNumber = useMemo(() => {
    const fromUrl = onlyDigits(numero);
    const fromState =
      onlyDigits((location.state as any)?.lead?.whatsapp) ||
      onlyDigits((location.state as any)?.number);
    // preferimos URL; se não houver, caímos para state
    return (fromUrl || fromState || "").slice(-15); // segurança: evita números absurdamente longos
  }, [numero, location.state]);

  // [NOVO] Seleciona automaticamente a conversa ao acessar via deep link
  useEffect(() => {
    // Só tentamos quando há alvo e a lista já carregou
    if (!targetNumber) return;
    if (loadingConversations) return;
    if (!Array.isArray(conversations) || conversations.length === 0) return;

    // Matching robusto: tenta várias chaves e casa por sufixo (tolerante a DDI/DDD/+55/@c.us)
    const match = conversations.find((c: any) => {
      const candidates = [
        c.contactNumber,
        c.remoteJid,
        c.jid,
        c.id,
        c.number,
      ];
      return candidates.some((cand) => {
        const digits = onlyDigits(displayContactNumber(cand));
        if (!digits) return false;
        return digits.endsWith(targetNumber) || targetNumber.endsWith(digits);
      });
    });

    if (match && activeConversationId !== match.id) {
      setActiveConversationId(match.id);
    }
  }, [targetNumber, conversations, loadingConversations, activeConversationId, setActiveConversationId]);

  return (
    <div className="flex h-full min-h-screen bg-white relative">
      {/* Sidebar lateral com lista de conversas */}
      <aside
        className={`
          z-20
          fixed top-0 left-0 h-full w-4/5 max-w-xs bg-white border-r shadow-lg transition-transform
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          md:static md:translate-x-0 md:w-1/4 md:max-w-none
        `}
        style={{ minWidth: 250 }}
      >
        {/* Cabeçalho da sidebar com título e botão fechar no mobile */}
        <div className="flex items-center justify-between border-b px-4 py-3 bg-gray-100">
          <h2 className="text-lg font-semibold">Conversas</h2>
          <button
            className="md:hidden text-gray-500 p-1"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar sidebar"
          >
            ✕
          </button>
        </div>

        {/* Indicador de carregamento ou mensagem caso não haja conversas */}
        {loadingConversations ? (
          <div className="p-4 text-center text-gray-500">Carregando conversas...</div>
        ) : conversations.length === 0 ? (
          <div className="p-4 text-center text-gray-400">Nenhuma conversa encontrada.</div>
        ) : (
          /* Lista de conversas renderizada */
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`p-3 cursor-pointer hover:bg-gray-100 border-b flex items-center gap-3 ${
                activeConversationId === conv.id ? "bg-blue-50" : ""
              }`}
              onClick={() => {
                if (activeConversationId !== conv.id) {
                  setActiveConversationId(conv.id);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyPress={(e) => {
                if (e.key === "Enter") setActiveConversationId(conv.id);
              }}
              aria-current={activeConversationId === conv.id ? "true" : "false"}
            >
              {/* Avatar do contato:
                  - Usa a URL da foto se disponível
                  - Senão, mostra as iniciais do nome ou número limpo */}
              <Avatar className="w-8 h-8 flex-shrink-0">
                {conv.photoUrl ? (
                  <AvatarImage
                    src={conv.photoUrl}
                    alt={conv.contactName || displayContactNumber(conv.contactNumber)}
                  />
                ) : (
                  <AvatarFallback>
                    {(conv.contactName || displayContactNumber(conv.contactNumber)).slice(0, 2)}
                  </AvatarFallback>
                )}
              </Avatar>

              {/* Nome do contato ou número limpo */}
              <div className="flex flex-col">
                <span className="font-medium">
                  {conv.contactName || displayContactNumber(conv.contactNumber)}
                </span>
                {/* Exibe timestamp da última mensagem formatado */}
                <span className="text-[10px] text-gray-400">
                  {conv.lastTimestamp && new Date(conv.lastTimestamp).toLocaleString()}
                </span>
              </div>

              {/* 
                NOVO: Badge discreto de mensagens não lidas, fundo verde com texto branco
                ---------------------------------------------------------------------------
                Posicionado à direita, com espaçamento automático (ml-auto).
                Mantém a interface limpa e funcional.
              */}
              {conv.unreadCount > 0 && (
                <div className="ml-auto flex items-center justify-center min-w-[20px] px-2 py-0.5 bg-green-500 text-white text-xs rounded-full font-semibold select-none">
                  {conv.unreadCount}
                </div>
              )}
            </div>
          ))
        )}
      </aside>

      {/* Painel modularizado que exibe a conversa ativa */}
      <main className="flex-1 flex flex-col relative">
        <ConversationPanel />
      </main>
    </div>
  );
};

export default ConversationsPage;
