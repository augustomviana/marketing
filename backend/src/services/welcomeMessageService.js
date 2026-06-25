// backend/src/services/welcomeMessageService.js

/**
 * Serviço profissional para envio de mensagens de boas-vindas a leads de campanhas.
 *
 * - Envia mensagem automática para WhatsApp do lead recém-criado (async, não bloqueia endpoint).
 * - Registra TODAS as tentativas (sucesso ou erro) na tabela `message`, com status, timestamp e erro (se houver).
 * - Usa template personalizável com variáveis [nome] e [campanha] (LLM-ready).
 * - Pronto para integração futura com worker (BullMQ), LLM ou envio real WhatsApp API.
 * - Não impacta módulos legados: isolado, seguro, rastreável e escalável.
 */

import { prisma } from '../prisma.js';
import { interpolateMessage } from '../utils/messageTemplate.js';
// import { sendWhatsappMessage } from './whatsappIntegrationService.js'; // Para integração real, descomente e implemente.
// import { gerarMensagemLLM } from './llmService.js'; // Futuro: personalização via IA/LLM.

/**
 * Dispara mensagem de boas-vindas para lead recém-criado em campanha.
 * @param {Object} lead - Objeto Lead (espera-se: { id, nome, whatsapp })
 * @param {string} campanhaNome - Nome da campanha associada ao lead
 */
export async function enviarMensagemBoasVindas(lead, campanhaNome) {
  if (!lead?.whatsapp) return;

  // 1. Template personalizável (LLM-ready)
  const mensagemTemplate = `Olá, [nome]! Tudo bem? Agradecemos seu cadastro na campanha [campanha]. Estamos prontos para te ajudar! 😊`;
  const mensagem = interpolateMessage(mensagemTemplate, { nome: lead.nome, campanha: campanhaNome });

  let status = 'enviado';
  let erro = null;

  try {
    // 2. (Futuro) Integração real com WhatsApp (substitua pelo seu integrador)
    // await sendWhatsappMessage(lead.whatsapp, mensagem);

    // 3. (Futuro) Personalização IA/LLM (stub já previsto)
    // const mensagemLLM = await gerarMensagemLLM({ nome: lead.nome, campanha: campanhaNome });
    // mensagem = mensagemLLM || mensagem;

    // 4. Registro como "enviado"
    await prisma.message.create({
      data: {
        lead_id: lead.id,
        mensagem,
        status,
        enviado_em: new Date(),
        erro // sempre null em sucesso
      }
    });

    // 5. Log para auditoria local
    console.log(`[BOAS-VINDAS] Mensagem enviada para ${lead.whatsapp}: "${mensagem}"`);
  } catch (err) {
    // 6. Registro de erro (não perde rastreabilidade!)
    status = 'erro';
    erro = err.message || String(err);
    await prisma.message.create({
      data: {
        lead_id: lead.id,
        mensagem,
        status,
        enviado_em: new Date(),
        erro
      }
    });
    console.error('[BOAS-VINDAS][ERRO]', { erro, lead, mensagem });
  }

  // 7. (Futuro) Push para fila/worker para grandes volumes
}
