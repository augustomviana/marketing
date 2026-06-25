/**
 * =============================================================================
 * kanbanStatus.ts – Constantes de UI para Status do Kanban
 * =============================================================================
 * 
 * Define o padrão visual (cor, ícone) para cada status do pipeline Kanban.
 * - Usado para exibir cards, colunas e indicadores visuais em toda a aplicação.
 * - Mantém consistência entre os módulos "Kanban Geral" e "Kanban por Campanha".
 * - Permite rápida alteração de cores/ícones para todos os lugares ao mesmo tempo.
 * 
 * Siga este padrão para adicionar ou alterar status no futuro:
 * - Sempre use nomes de status exatamente como definidos no backend (e.g., "Entrada").
 * - Escolha cores que facilitem a leitura e compreensão rápida do pipeline.
 * - Utilize apenas ícones existentes na biblioteca padrão (ex: lucide-react, material-icons).
 * 
 * Atenção:
 * - Não altere nomes de status sem atualizar o backend/enum correspondente.
 * - Este arquivo deve ser importado sempre que houver renderização de status no frontend.
 * =============================================================================
 */

export const STATUS_UI = {
    /** 
     * Status inicial do lead no pipeline.
     * Cor azul vibrante para indicar início de processo.
     * Ícone: Inbox (caixa de entrada).
     */
    Entrada:        { color: "#1976D2", icon: "Inbox" },
  
    /**
     * Lead reconhecido, contato estabelecido.
     * Cor cinza escuro para indicar identificação em progresso.
     * Ícone: Eye (olho, visualização/checagem).
     */
    Reconhecimento: { color: "#455A64", icon: "Eye" },
  
    /**
     * Fase de negociação ativa com o lead.
     * Cor laranja para alertar sobre atividade/operação aberta.
     * Ícone: Handshake (acordo).
     */
    Negociacao:     { color: "#FFA726", icon: "Handshake" },
  
    /**
     * Momento de decisão do lead (ganho/perdido).
     * Cor roxa para marcar importância/cruzamento de decisão.
     * Ícone: Gavel (martelo, decisão).
     */
    Decisao:        { color: "#8E24AA", icon: "Gavel" },
  
    /**
     * Fechamento bem-sucedido do lead.
     * Cor verde de sucesso/fechamento.
     * Ícone: CheckCircle (check marcado, concluído).
     */
    Fechamento:     { color: "#43A047", icon: "CheckCircle" },
  
    /**
     * Categoria para status não previstos (fallback).
     * Cor vermelha, sinal de atenção.
     * Ícone: AlertCircle (alerta).
     */
    Outros:         { color: "#E53935", icon: "AlertCircle" }
  };

  /**
 * STATUS_COLUMNS – Colunas/status fixos do Kanban de campanhas.
 * ----------------------------------------------------------------------
 * Definição centralizada para garantir consistência entre todos os módulos.
 * Alterar aqui reflete em todos os locais do frontend que usam o board Kanban.
 */
export const STATUS_COLUMNS = [
  { key: "Entrada",        label: "Entrada",        color: "bg-blue-100" },
  { key: "Reconhecimento", label: "Reconhecimento", color: "bg-cyan-100" },
  { key: "Negociacao",     label: "Negociação",     color: "bg-amber-100" },
  { key: "Decisao",        label: "Decisão",        color: "bg-indigo-100" },
  { key: "Fechamento",     label: "Fechamento",     color: "bg-green-100" }
];
  
  /**
   * =============================================================================
   * Instruções de uso:
   * -----------------------------------------------------------------------------
   * Importe STATUS_UI em qualquer componente que renderize status do Kanban.
   * Exemplo:
   *   import { STATUS_UI } from "@/constants/kanbanStatus";
   *   ...
   *   <span style={{ color: STATUS_UI[status].color }}>{status}</span>
   * =============================================================================
   */

  
// Mapeia o label exibido para o valor backend
export const STATUS_TO_BACKEND = {
  "Entrada": "Entrada",
  "Reconhecimento": "Reconhecimento",
  "Negociação": "Negociacao",   // <- ATENÇÃO
  "Decisão": "Decisao",         // <- ATENÇÃO
  "Fechamento": "Fechamento"
};
  