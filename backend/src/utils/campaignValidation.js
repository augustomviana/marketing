// backend/src/utils/campaignValidation.js

/**
 * ✅ Valida número WhatsApp internacional (Ex: +5511999999999)
 * - Exige "+" no começo
 * - Apenas dígitos depois
 * - Entre 10 e 15 dígitos
 */
export function validateWhatsapp(number) {
  if (typeof number !== 'string') return false;
  return /^\+\d{10,15}$/.test(number.trim());
}

/**
 * ✅ Valida payload de criação de lead de campanha.
 * - Todos os campos são obrigatórios e não podem ser vazios.
 * - WhatsApp precisa estar no formato internacional válido.
 * - Retorna { valid: true } ou { valid: false, error: "msg" }
 */
export function validateCampaignLeadPayload({ nome, whatsapp, campanha }) {
  // ✅ Nome obrigatório
  if (!nome || typeof nome !== 'string' || !nome.trim()) {
    return { valid: false, error: "Nome é obrigatório." };
  }

  // ✅ Campanha obrigatória
  if (!campanha || typeof campanha !== 'string' || !campanha.trim()) {
    return { valid: false, error: "Campanha é obrigatória." };
  }

  // ✅ WhatsApp obrigatório e formato
  if (!whatsapp || typeof whatsapp !== 'string' || !whatsapp.trim()) {
    return { valid: false, error: "WhatsApp é obrigatório." };
  }
  if (!validateWhatsapp(whatsapp)) {
    return { valid: false, error: "WhatsApp inválido (ex: +5511999999999)." };
  }

  return { valid: true };
}
