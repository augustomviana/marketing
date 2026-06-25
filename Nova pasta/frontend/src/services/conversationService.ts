/**
 * frontend/src/services/conversationService.ts
 * ----------------------------------------------------------------
 * Serviços REST relacionados às conversas (busca semântica/RAG backend)
 *
 * Este serviço realiza uma chamada à API para executar buscas semânticas no backend.
 * Utiliza técnicas de recuperação aumentada por geração (RAG) e busca vetorial no PostgreSQL.
 *
 * @param params - Objeto contendo os parâmetros de busca:
 *   - query: String contendo a consulta do usuário para busca semântica.
 *   - intent: (Opcional) Filtro pela intenção identificada (ex: suporte, cancelamento).
 *   - sentiment: (Opcional) Filtro pelo sentimento identificado (positivo, negativo, neutro).
 *   - minScore: (Opcional) Score mínimo para considerar um resultado relevante (0 a 1).
 *
 * @throws Error - Caso a resposta do backend não seja bem-sucedida (status HTTP diferente de 2xx).
 *
 * @returns Promise - Retorna um JSON contendo a lista de resultados da busca semântica.
 */
export const semanticSearchInConversations = async (params: {
  query: string;
  intent?: string;
  sentiment?: string;
  minScore?: number;
}) => {
  // Realiza a chamada POST ao endpoint de busca semântica
  const res = await fetch('/api/conversations/semantic-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params), // Envia parâmetros em formato JSON
  });

  // Verifica se a resposta do servidor indica erro
  if (!res.ok) throw new Error('Erro na busca semântica');

  // Retorna o JSON com os resultados obtidos
  return await res.json();
};
