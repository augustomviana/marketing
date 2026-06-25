//backend/src/services/llmService.js

// ============================================================================
// PATCH HÍBRIDO para llmService.js - SUBSTITUI APENAS BLOCO DE RESOLUÇÃO
// ============================================================================
// ✅ Mantém toda lógica existente
// ✅ Substitui apenas o bloco de "Resolução de Sessão WhatsApp" (linhas ~70-110)
// ✅ Adiciona logs para monitoramento

import { prisma } from "../prisma.js"
import { generateAIResponse } from "./config/iaProviderService.js"
import { sendMessage, getActiveSessionForUser } from "./whatsappSessionService.js"

// ✅ NOVO: Import das funções híbridas do mesmo arquivo
import { resolveWhatsappSessionForCampaign, logSessionResolution } from "./whatsappSessionService.js"

/**
 * Normaliza um número de telefone para o formato de ID do WhatsApp (@c.us).
 */
function normalizePhoneNumber(number) {
  if (!number || typeof number !== "string") {
    return ""
  }
  const cleanNumber = number.replace(/\D/g, "")
  if (cleanNumber.endsWith("@c.us")) {
    return cleanNumber
  }
  return `${cleanNumber}@c.us`
}

/**
 * ✅ FUNÇÃO PRINCIPAL COM PATCH HÍBRIDO
 * Gera mensagem inicial para um lead de campanha.
 */
export async function sendInitialLLMMessage({ leadId, campaignId, context = {} }) {
  console.log(
    `[LLMService] Disparando mensagem inicial para LeadID=${leadId} | CampaignID=${campaignId} | Context=`,
    context,
  )

  // 1. Validação de entrada (INALTERADA)
  if (!leadId || !campaignId) {
    console.error("[LLMService] leadId ou campaignId ausente!", { leadId, campaignId })
    throw new Error("Parâmetros leadId e campaignId obrigatórios")
  }

  // 2. Busca lead (INALTERADA)
  const lead = await prisma.lead.findUnique({ where: { id: leadId } })
  if (!lead) {
    console.error(`[LLMService] Lead não encontrado (id=${leadId})`)
    throw new Error(`Lead não encontrado (id=${leadId})`)
  }

  // 3. Busca campanha (INALTERADA)
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } })
  if (!campaign) {
    console.error(`[LLMService] Campanha não encontrada (id=${campaignId})`)
    throw new Error(`Campanha não encontrada (id=${campaignId})`)
  }

  /**
   * ================================
   * 4. ✅ RESOLUÇÃO HÍBRIDA DE SESSÃO
   * ================================
   * SUBSTITUI COMPLETAMENTE o bloco original (linhas ~70-110)
   */
  let resolvedSessionId = null
  let sessionResolutionResult = null

  try {
    console.log(`[LLMService] 🔍 Iniciando resolução híbrida de sessão para Campaign ${campaignId}`)

    // ✅ NOVO: Usar resolver híbrido
    sessionResolutionResult = await resolveWhatsappSessionForCampaign(campaignId)

    if (sessionResolutionResult && sessionResolutionResult.sessionId) {
      resolvedSessionId = sessionResolutionResult.sessionId

      console.log(`[LLMService] ✅ Sessão resolvida: ${resolvedSessionId} (método: ${sessionResolutionResult.method})`)

      // Log de auditoria
      await logSessionResolution(campaignId, leadId, sessionResolutionResult, true)
    } else {
      // ✅ FALLBACK FINAL: Tentar lógica original como último recurso
      console.warn(`[LLMService] ⚠️ Resolver híbrido falhou, tentando fallback original...`)

      const fallbackUserId = campaign.ownerId || lead.user_id
      if (fallbackUserId) {
        const fallbackSession = await getActiveSessionForUser(fallbackUserId)
        if (fallbackSession && fallbackSession.id) {
          resolvedSessionId = fallbackSession.id
          sessionResolutionResult = {
            sessionId: resolvedSessionId,
            userId: fallbackUserId,
            method: "LEGACY_FALLBACK",
            fallbackUsed: true,
          }

          console.log(`[LLMService] ✅ Fallback original funcionou: ${resolvedSessionId}`)
          await logSessionResolution(campaignId, leadId, sessionResolutionResult, true)
        }
      }
    }

    // Se ainda não resolveu, erro
    if (!resolvedSessionId) {
      const errorMsg =
        "Nenhuma sessão WhatsApp ativa encontrada para esta campanha. Verifique se há uma sessão conectada."
      console.error(`[LLMService] ❌ ${errorMsg}`)

      await logSessionResolution(campaignId, leadId, null, false)
      throw new Error(errorMsg)
    }
  } catch (sessionError) {
    console.error(`[LLMService] 🔥 Erro na resolução de sessão:`, sessionError)
    await logSessionResolution(campaignId, leadId, null, false)
    throw new Error(`Falha ao determinar sessão WhatsApp ativa: ${sessionError.message}`)
  }

  // ✅ RESTO DO CÓDIGO PERMANECE EXATAMENTE IGUAL AO ORIGINAL
  // 5. Template padrão/fallback
  const template = campaign.initialMessage?.trim() || "Olá {{nome}}, obrigado pelo seu interesse! Como posso ajudar?"
  console.log(`[LLMService] Template base usado: "${template}"`)

  // 6. Prepara variáveis para interpolação
  const vars = {
    nome: lead.nome,
    whatsapp: lead.whatsapp,
    campanha: campaign.nome,
    ...lead.campos_personalizados,
    ...context,
  }

  // 7. Interpola o template
  const prompt = template.replace(/{{\s*([^}]+)\s*}}/g, (_, k) => vars[k] ?? "")
  console.log(`[LLMService] Prompt interpolado: "${prompt}"`)

  // 8. Opcional: enriquecimento com LLM
  let mensagemFinal = prompt
  let usedModel = null
  const USE_LLM = true

  if (USE_LLM) {
    const llmPrompt =
      `Você é um assistente educado. Gere uma mensagem de boas-vindas para o lead de uma campanha de vendas.
Personalize usando os dados:
- Nome: ${lead.nome}
- Campanha: ${campaign.nome}
Mensagem base: "${prompt}"
Seja gentil, direto e profissional.`.trim()

    console.log(
      `[LLMService] Enviando prompt para LLM (workspaceId=${campaign.workspaceId || campaign.id?.toString() || "default"})`,
    )

    const aiResult = await generateAIResponse({
      workspaceId: campaign.workspaceId || campaign.id?.toString() || "default",
      prompt: llmPrompt,
    })

    if (aiResult?.response) {
      mensagemFinal = aiResult.response.trim()
      usedModel = aiResult.model || null
      console.log(`[LLMService] Mensagem LLM recebida: "${mensagemFinal}" | Model: ${usedModel}`)
    } else {
      console.warn("[LLMService] LLM não retornou resposta. Usando template puro.")
    }
  } else {
    console.log("[LLMService] LLM desativada. Usando mensagem do template.")
  }

  // 9. Envia mensagem via WhatsApp
  try {
    const normalizedWhatsappNumber = normalizePhoneNumber(lead.whatsapp)

    if (!normalizedWhatsappNumber) {
      throw new Error(`Número de WhatsApp inválido para o LeadID=${leadId}: "${lead.whatsapp}"`)
    }

    const result = await sendMessage(resolvedSessionId, normalizedWhatsappNumber, mensagemFinal)

    if (!result.success) {
      console.error(`[LLMService] Erro ao enviar mensagem via WhatsApp: ${result.error}`)
    } else {
      console.log(`[LLMService] Mensagem enviada com sucesso para ${normalizedWhatsappNumber}`)
    }
  } catch (sendErr) {
    console.error(`[LLMService] Falha crítica ao enviar via WhatsApp:`, sendErr)
  }
  // 9.1. Persiste mensagem inicial na tabela de mensagens do lead/conversa (para aparecer no histórico)
try {
  await prisma.message.create({
    data: {
      lead_id: lead.id,
      mensagem: mensagemFinal,
      status: "sent",
      enviado_em: new Date(),
      is_automatic: true,
      // Se tiver IDs de conversa, inclua-os aqui (ajuste conforme seu schema)
      // conversation_id: ..., // opcional
      // direction: "outbound", // se existir
    },
  });
} catch (msgErr) {
  console.error(`[LLMService] Falha ao salvar mensagem inicial na tabela de mensagens:`, msgErr);
}


  // 10. Log/auditoria no banco
  await prisma.campaignLog.create({
    data: {
      campaign_id: campaignId,
      lead_id: leadId,
      action: "mensagem_inicial_enviada",
      payload: {
        mensagem: mensagemFinal,
        via: usedModel ? `llm:${usedModel}` : "template",
        sessionMethod: sessionResolutionResult?.method || "unknown",
        sessionId: resolvedSessionId,
      },
    },
  })

  console.log(`[LLMService] Log de auditoria registrado para LeadID=${leadId} | CampaignID=${campaignId}`)

  // 11. Retorno final
  return {
    mensagem: mensagemFinal,
    usedModel,
    sessionMethod: sessionResolutionResult?.method,
  }
}

/**
 * ================================================================
 * ✅12.  getLLMCompletion - Gera resposta textual via LLM (OpenAI, Gemini, etc)
 * ---------------------------------------------------------------
 * Exemplo mínimo usado por campaignEnrichmentService.js
 * ================================================================
 */
export async function getLLMCompletion(prompt) {
  // Usa provider real já existente (ex: OpenAI, Gemini, etc)
  const aiResult = await generateAIResponse({
    prompt,
    workspaceId: "default", // ou outro se quiser
  });
  return aiResult?.response?.trim() || "";
}

