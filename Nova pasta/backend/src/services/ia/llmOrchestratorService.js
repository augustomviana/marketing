/**
 * =============================================================================
 * backend/src/services/ia/llmOrchestratorService.js
 * -----------------------------------------------------------------------------
 * Orquestrador de decisão IA (RAG por campanha > Web > Filtro)
 *
 * OBJETIVO ATUALIZADO:
 * - Busca contexto vetorial no tenant E dados completos da campanha.
 * - Monta prompt humanizado, sempre restrito à campanha (sem concorrentes).
 * - Responde só se houver contexto real; caso contrário, faz fallback polido para web.
 * - Nunca devolve resposta genérica. Sempre orienta a buscar humano se não souber.
 * - Logging detalhado de todos os passos.
 * =============================================================================
 *
 * [ATUALIZAÇÃO 2025-08-16]
 * - ✅ Escopo por campanha: resolve `campaignId` (por leadId, whatsapp ou parâmetro direto)
 *   e **passa para o RAG** (impede vazamento cross-campaign).
 * - ✅ Gate de contexto: **não** chama LLM com RAG se não houver snippet ≥ threshold.
 * - ✅ System Prompt: instrui a responder **apenas** com base nos snippets; recusar sem evidência.
 * - ✅ (Opcional) Citações `[[n]]`: se habilitado via ENV, força inclusão de referências aos snippets.
 * - ✅ Import do `prisma` adicionado para fallback e resolução de campanha quando necessário.
 * - ⚠️ Compatibilidade preservada: assinatura/retorno e fluxos legados mantidos.
 * =============================================================================
 */

import { searchKnowledgeByVector } from '../rag/vectorRagService.js';
import { generateAIResponse } from '../config/iaProviderService.js';
import { fetchFromWikipedia } from '../web/webSearchService.js';
import { logAuditEvent } from './AuditLoggerService.js';
import { getCampaignByLeadId, getCampaignByLeadPhone } from '../campaignService.js';
import { prisma } from '../../prisma.js';

// Threshold configurável (mantém default legado se ENV ausente)
const DEFAULT_THRESHOLD = 0.75;
const SIMILARITY_THRESHOLD = Number(process.env.RAG_SIMILARITY_THRESHOLD || DEFAULT_THRESHOLD);

// Máximo de trechos no contexto enviado para a LLM (mantém legado)
const MAX_CONTEXT_SNIPPETS = 3;

// TOPK da busca vetorial (ENV ou 5) — agora logado e propagado ao serviço RAG
const TOPK = Number(process.env.RAG_TOPK || 5);

// Requerer citações [[n]] (opcional; default false)
const REQUIRE_CITATIONS =
  String(process.env.RAG_REQUIRE_CITATIONS || 'false').toLowerCase() === 'true';

const CITE_RE = new RegExp('\\[\\[\\d+\\]\\]');

const GENERIC_ANSWERS = [
  'Desculpe, não sei responder.',
  'Não tenho informações suficientes.',
  'Não consegui encontrar uma resposta.',
  'Desculpe, não encontrei o que você pediu.',
  'Não sei.',
  'Não tenho essa informação.',
];

/**
 * Orquestra o fluxo de decisão IA (RAG por campanha > Web > Filtro)
 * @param {Object} params
 * @param {string} params.workspaceId    - ID do workspace/tenant
 * @param {string} params.prompt         - Pergunta do usuário
 * @param {string} [params.userId]       - Opcional: ID do usuário (para auditoria)
 * @param {number|string} [params.leadId]- Opcional: Lead vinculado (preferencial)
 * @param {string} [params.whatsapp]     - Opcional: Telefone do lead (alternativo)
 * @param {number|string} [params.campaignId] - Opcional: ID direto da campanha
 * @returns {Promise<{ success: boolean, answer: string|null, source: 'rag'|'web'|null, context?: string[], usedModel?: string|null, reason?: string }>}
 */
export async function orchestrateLLMResponse(params) {
  const {
    workspaceId,
    prompt,
    userId = null,
    leadId = null,
    whatsapp = null,
    campaignId = null,
  } = params;

  if (!prompt || !workspaceId) {
    return { success: false, answer: null, source: null, reason: 'MISSING_FIELDS' };
  }

  let contextSnippets = [];
  let answer = null;
  let source = null;
  let usedModel = null;

  // ---------------------------------------------------------------------------
  // [ATUALIZAÇÃO 2025-08-16] ❶ Resolver campaignId ANTES do RAG (impede vazamento)
  // ---------------------------------------------------------------------------
  let resolvedCampaignId = null;
  try {
    if (campaignId != null) {
      const idNum = typeof campaignId === 'number' ? campaignId : Number(campaignId);
      const tryByNumber = !Number.isNaN(idNum)
        ? await prisma.campaign.findUnique({ where: { id: idNum } })
        : null;
      const tryByString =
        !tryByNumber && typeof campaignId === 'string'
          ? await prisma.campaign.findFirst({ where: { id: campaignId } })
          : null;
      resolvedCampaignId = tryByNumber?.id ?? tryByString?.id ?? null;
    }
    if (!resolvedCampaignId && leadId) {
      const c = await getCampaignByLeadId(leadId);
      resolvedCampaignId = c?.id ?? null;
    }
    if (!resolvedCampaignId && whatsapp) {
      const c = await getCampaignByLeadPhone(whatsapp);
      resolvedCampaignId = c?.id ?? null;
    }
  } catch (err) {
    console.warn('⚠️ [llmOrchestrator] Falha ao resolver campaignId:', err?.message || err);
  }

  // ---------------------------------------------------------------------------
  // ❷ RAG por campanha (somente se resolvedCampaignId existir)
  // ---------------------------------------------------------------------------
  if (resolvedCampaignId) {
    const ragResult = await searchKnowledgeByVector({
      workspaceId,
      campaignId: resolvedCampaignId, // 🔒 escopo por campanha
      queryText: prompt,
      topK: TOPK,                      // ← usa TOPK do ENV
    });

    // 🔎 LOG DE DIAGNÓSTICO — confirme aqui o topK e o threshold
    console.log('[RAG DEBUG]', {
      resolvedCampaignId,
      topK: TOPK,
      threshold: SIMILARITY_THRESHOLD,
      count: ragResult?.results?.length || 0,
      sims: (ragResult?.results || []).map(r => Number(r.similarity)).slice(0, 10),
      knowledgeIds: (ragResult?.results || []).map(r => r.knowledgeId).slice(0, 10),
    });

    if (ragResult.success && Array.isArray(ragResult.results) && ragResult.results.length > 0) {
      const filtered = ragResult.results.filter(
        (r) => Number(r.similarity) >= SIMILARITY_THRESHOLD
      );
      contextSnippets = filtered.map((r) => r.text);

      // [ATUALIZAÇÃO] Gate de contexto: sem snippet ≥ threshold → NÃO chama LLM com RAG
      if (contextSnippets.length > 0) {
        // ❷.a Dados da campanha (mantém lógica legada)
        let campaignData = null;
        try {
          if (leadId) {
            campaignData = await getCampaignByLeadId(leadId);
          } else if (whatsapp) {
            campaignData = await getCampaignByLeadPhone(whatsapp);
          } else if (resolvedCampaignId) {
            const idNum =
              typeof resolvedCampaignId === 'number' ? resolvedCampaignId : Number(resolvedCampaignId);
            campaignData = !Number.isNaN(idNum)
              ? await prisma.campaign.findUnique({ where: { id: idNum } })
              : await prisma.campaign.findFirst({ where: { id: String(resolvedCampaignId) } });
          }
        } catch (err) {
          console.warn('⚠️ [llmOrchestrator] Falha ao obter dados da campanha:', err?.message || err);
        }

        const contextFields = [
          campaignData?.nome && `Nome: ${campaignData.nome}`,
          campaignData?.initialMessage && `Mensagem inicial: ${campaignData.initialMessage}`,
          campaignData?.description && `Descrição: ${campaignData.description}`,
          campaignData?.benefits && `Benefícios: ${campaignData.benefits}`,
          campaignData?.faq && `FAQ: ${campaignData.faq}`,
        ]
          .filter(Boolean)
          .join('\n');

        // ❷.b SYSTEM PROMPT (guardrails fortes)
        const citationLine = REQUIRE_CITATIONS
          ? 'Quando usar trechos, inclua citações no formato [[n]] referindo-se aos snippets.'
          : ''; // ← com RAG_REQUIRE_CITATIONS=false, não instruímos citação.
        const systemPrompt = `
Você é um assistente RAG restrito à campanha informada.
Responda **apenas** com base nos trechos fornecidos (snippets).
Se não houver evidência suficiente nos snippets, diga explicitamente que **não sabe** com base nos documentos desta campanha.
${citationLine}
É proibido inventar ou usar conhecimento externo sem marcação explícita.
`.trim();

        // ❷.c USER PROMPT (mantém estilo legado, com snippets enumerados)
        const userPrompt = `
Você é um especialista na campanha "${campaignData?.nome || 'N/A'}".
Utilize as informações abaixo e os arquivos anexados como contexto.
Nunca invente dados. Se não souber, oriente o usuário a buscar um humano do time.

--- CONTEXTO DA CAMPANHA ---
${contextFields}

--- TRECHOS DE ARQUIVOS ANEXADOS ---
${contextSnippets.map((c, i) => `[${i + 1}] ${c}`).join('\n')}

--- PERGUNTA DO USUÁRIO ---
${prompt}

Regras:
- NUNCA responda por outra campanha, empresa ou concorrente.
- Responda de modo natural, humano e prático, sem placeholders ou respostas genéricas.
- Se não encontrar a resposta no contexto acima, diga que não sabe com base nos documentos desta campanha.
`.trim();

        // ❷.d Chamada à LLM com systemPrompt (compatível com provider legado)
        const aiResult = await generateAIResponse({
          workspaceId,
          systemPrompt, // 🛡️ novo/condicional
          prompt: userPrompt,
        });

        answer = aiResult?.response?.trim() || null;
        usedModel = aiResult?.model || null;
        source = 'rag';

        // (Opcional) Exigir citações quando há snippets
        if (REQUIRE_CITATIONS && contextSnippets.length > 0 && answer && !CITE_RE.test(answer)) {
          const reprompt = await generateAIResponse({
            workspaceId,
            systemPrompt,
            prompt: `${userPrompt}\n\nIMPORTANTE: inclua citações [[n]] referentes aos snippets usados.`,
          });
          const forced = reprompt?.response?.trim();
          if (forced && CITE_RE.test(forced)) {
            answer = forced;
          } else {
            // Sem citação apesar dos snippets → considera inválida p/ RAG (segue para fallback web)
            answer = null;
          }
        }

        if (answer && !isGenericAnswer(answer)) {
          await logAuditEvent({
            userId,
            action: 'LLM_RAG_ANSWER',
            entity: 'LLM',
            entityId: null,
            payload: {
              prompt,
              contextSnippets,
              campaignFields: contextFields,
              answer,
              source: 'rag',
              aiResult,
              resolvedCampaignId, // rastreabilidade do escopo
            },
            aiDecision: answer,
            aiVersion: usedModel,
          });

          return {
            success: true,
            answer,
            source,
            context: contextSnippets,
            usedModel,
          };
        }
      }
      // Se não houver snippets ≥ threshold, cai no fallback web mais abaixo
    }
  }

  // ---------------------------------------------------------------------------
  // ❸ Fallback real: busca web (exemplo Wikipedia) — lógica legada mantida
  // ---------------------------------------------------------------------------
  const webResult = await fetchFromWikipedia(prompt);

  if (webResult?.success && webResult?.text) {
    const webPrompt = `
Responda a pergunta abaixo com base nas informações encontradas na internet.

Fonte externa:
${webResult.text}

Pergunta:
${prompt}
`.trim();

    const aiResult = await generateAIResponse({
      workspaceId,
      prompt: webPrompt,
    });

    answer = aiResult?.response?.trim() || null;
    usedModel = aiResult?.model || null;
    source = 'web';

    if (answer && !isGenericAnswer(answer)) {
      await logAuditEvent({
        userId,
        action: 'LLM_WEB_FALLBACK_ANSWER',
        entity: 'LLM',
        entityId: null,
        payload: {
          prompt,
          webResult,
          answer,
          source: 'web',
          aiResult,
        },
        aiDecision: answer,
        aiVersion: usedModel,
      });

      return {
        success: true,
        answer,
        source,
        context: [webResult.text],
        usedModel,
      };
    }
  }

  // ---------------------------------------------------------------------------
  // ❹ Filtro final (nada satisfatório encontrado)
  // ---------------------------------------------------------------------------
  return {
    success: false,
    answer: null,
    source: null,
    reason: 'NO_RELEVANT_ANSWER',
  };
}

/**
 * Verifica se uma resposta da LLM é considerada genérica/irrelevante
 * @param {string} answer
 * @returns {boolean}
 */
function isGenericAnswer(answer) {
  if (!answer) return true;
  return GENERIC_ANSWERS.some((gen) => answer.toLowerCase().includes(gen.toLowerCase()));
}
