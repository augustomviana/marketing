//backend/src/utils/statusMapper.js

/**
 * =====================================================================
 * ✅ statusMapper.js
 * ---------------------------------------------------------------------
 * OBJETIVO:
 * - Centralizar a lógica de mapeamento dos status brutos dos leads
 *   para colunas amigáveis no Kanban.
 *
 * CARACTERÍSTICAS:
 * - Tradução de valores salvos no banco para nomes de colunas.
 * - Fallback seguro para evitar "status fantasmas" quebrando o frontend.
 * - Facilidade de manutenção e expansão futura.
 *
 * USO:
 * - Controllers (listagem por campanha, Kanban geral, etc.).
 * - Garantia de consistência entre backend e frontend.
 * =====================================================================
 */

export function mapStatusToKanban(status) {
  if (!status || typeof status !== 'string') {
    return 'Outros'; // Fallback para valores nulos ou inválidos
  }

  // Mapeamento explícito dos status salvos no banco para colunas do Kanban
const mapping = {
  Entrada: 'Entrada',
  Reconhecimento: 'Reconhecimento',
  Negociacao: 'Negociação', // label com acento para exibição
  Decisao: 'Decisão',        // label com acento para exibição
  Fechamento: 'Fechamento',
};

  // Se estiver mapeado, devolve o mapeado
  if (mapping[status]) return mapping[status];

  // Lista oficial dos status válidos para Kanban
  const VALID_STATUSES = ['Entrada', 'Reconhecimento', 'Negociação', 'Decisão', 'Fechamento'];

  // Se já for um status válido, mantém
  if (VALID_STATUSES.includes(status)) return status;

  // Qualquer outro valor → fallback seguro
  return 'Outros';
}
