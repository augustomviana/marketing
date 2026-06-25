/**
 * =============================================================================
 * backend/src/workers/initialWorker.js
 * -----------------------------------------------------------------------------
 * Worker BullMQ dedicado à fila 'send-initial-message'.
 *
 * OBJETIVO:
 * - Processar o envio da **mensagem inicial automática** para leads de campanhas.
 * - Garante idempotência (via jobId), isolamento de carga e observabilidade.
 * - Integra com o provedor WhatsApp e persiste resultado no banco.
 *
 * DIFERENCIAL:
 * - Escalável de forma independente (concurrency ajustável).
 * - Política de retry e DLQ definida no job (configurada na initialQueue).
 * - NÃO processa leads externos (isso é responsabilidade de leadProcessorWorker.js).
 *
 * COMO FUNCIONA:
 * - Recebe jobs com { campaignId, leadId }
 * - Valida se o lead já recebeu a mensagem (idempotência por design).
 * - Monta o texto (template da campanha + refino via LLM, se configurado).
 * - Dispara via provider WhatsApp.
 * - Salva registro da mensagem enviada (marcando como 'automática').
 * - Marca o lead como "mensagem inicial enviada" (data/hora e message_id).
 *
 * LOGS/AUDITORIA:
 * - Registra sucesso/falha detalhada.
 * =============================================================================
 */

import { Worker } from 'bullmq';
import { prisma } from '../prisma.js';
import { sendMessage } from '../services/whatsappSessionService.js'; // ✅ Corrigido: use sendMessage
import { buildInitialMessage } from '../services/llmTemplateService.js'; // Implemente lógica de LLM/template

// Ajuste a conexão Redis conforme seu padrão
const connection = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
};

// ============================================================================
// Instancia o worker que processa jobs de "send-initial-message"
// ============================================================================
const worker = new Worker(
  'send-initial-message',
  async (job) => {
    const { campaignId, leadId } = job.data;

    if (!campaignId || !leadId) throw new Error('Dados do job inválidos');

    // Busca o lead e campanha no banco
    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) throw new Error(`Lead não encontrado: ${leadId}`);

    // Idempotência: não envia se já houver initial_message_sent_at
    if (lead.initial_message_sent_at) {
      return { skipped: true, reason: 'Mensagem já enviada', leadId };
    }

    // Busca template/configuração da campanha
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new Error(`Campanha não encontrada: ${campaignId}`);

    // 1. Gera mensagem a partir do template e LLM, se aplicável
    // (buildInitialMessage pode usar LLM ou apenas substituir placeholders)
    const messageBody = await buildInitialMessage({
      template: campaign.initialMessage || "Olá, {{nome}}!",
      lead,
      campaign,
    });

    // 2. Dispara mensagem via WhatsApp provider (ajuste para seu sistema)
    // ATENÇÃO: ajuste o número se necessário (se já estiver normalizado, não mexa)
    // Suporta números em qualquer formato (com ou sem +, com ou sem 9)
    // O sendMessage já cuida da normalização final (@c.us) internamente
    const number = lead.whatsapp;
    let sendResult = {};
    try {
      sendResult = await sendMessage(campaign.whatsappSessionId || campaign.sessionId || campaign.session_id, number, messageBody);
      // Se você usar lógica de seleção de sessão dinâmica, adapte aqui.
    } catch (err) {
      // Logue e registre erro detalhado
      sendResult = { success: false, error: err.message };
      console.error(`[initialWorker] Erro ao enviar mensagem para leadId=${leadId} campaignId=${campaignId}:`, err);
    }

    // 3. Registra no banco (mensagem e atualização do lead)
    // O provider deve retornar algum id/msgId que possa ser logado
    await prisma.message.create({
      data: {
        lead_id: lead.id,
        mensagem: messageBody,
        status: sendResult.success ? "ENVIADO" : "ERRO",
        enviado_em: new Date(),
        erro: sendResult.error || null,
        provider_message_id: sendResult.messageId || null,
        is_automatic: true,
      },
    });

    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        initial_message_sent_at: sendResult.success ? new Date() : null,
        initial_message_id: sendResult.messageId || null,
      },
    });

    // Retorno para o BullMQ
    if (sendResult.success) {
      return { success: true, leadId, messageId: sendResult.messageId };
    } else {
      throw new Error(sendResult.error || "Falha ao enviar mensagem inicial via WhatsApp");
    }
  },
  {
    connection,
    concurrency: 5, // Ajuste conforme capacidade/limite do seu provider
  }
);

// ============================================================================
// Eventos de logging para auditoria, alerta de erro, DLQ etc.
// ============================================================================
worker.on('completed', (job, result) => {
  if (result?.skipped) {
    console.info(`[initialWorker] Lead já atendido: leadId=${job.data.leadId} (SKIP)`);
  } else {
    console.info(`[initialWorker] Mensagem inicial enviada com sucesso: leadId=${job.data.leadId}, messageId=${result?.messageId}`);
  }
});

worker.on('failed', (job, err) => {
  console.error(`[initialWorker] Falha ao enviar mensagem inicial: leadId=${job.data.leadId}`, err);
});
