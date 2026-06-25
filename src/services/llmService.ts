/**
 * =============================================================================
 * frontend/src/services/llmService.ts
 * -----------------------------------------------------------------------------
 * Serviço responsável por acionar o endpoint backend que dispara a mensagem
 * inicial gerada por IA (LLM) para um lead em uma campanha específica.
 *
 * - Requisição POST com dados do lead e campanha
 * - Aguarda resposta contendo a mensagem enviada e modelo usado
 * - Propaga erro detalhado em caso de falha (incluindo código HTTP)
 * =============================================================================
 */

export async function sendInitialMessageLLM(params: {
  leadId: number;
  campaignId: number;
  context?: object;
}): Promise<{ mensagem: string; usedModel?: string }> {
  const res = await fetch('/api/llm/send-initial-message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  // Trata erro de forma explícita com status e corpo da resposta
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`[${res.status}] Erro no envio da mensagem inicial: ${text}`);
  }

  // Retorna mensagem enviada e metadados (modelo usado, etc)
  return res.json();
}
