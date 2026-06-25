/**
 * =============================================================================
 * backend/src/utils/webhookSecurity.js
 * -----------------------------------------------------------------------------
 * Utilitário para verificação de assinatura HMAC em webhooks.
 * Garante que apenas integrações legítimas possam acionar o dispatcher.
 * =============================================================================
 */

import crypto from "crypto";

/**
 * Verifica assinatura HMAC SHA256.
 * @param {Request} req - Objeto de requisição Express.
 * @param {string} secret - Segredo HMAC registrado na integração.
 * @returns {boolean} - true se assinatura for válida, false se inválida.
 */
export function verifyWebhookSignature(req, secret) {
  // A maioria das plataformas envia a assinatura em um header customizado.
  // Ajuste conforme padrão da integração (ex: X-Hub-Signature, X-Signature, etc).
  const receivedSignature = req.headers["x-webhook-signature"] || req.headers["x-hub-signature"];
  if (!receivedSignature) return false;

  // Buffer para garantir exatidão (rawBody é ideal, veja observação abaixo)
  const payload = JSON.stringify(req.body);

  // Calcula HMAC SHA256 usando o segredo compartilhado
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(payload, "utf8");
  const expectedSignature = `sha256=${hmac.digest("hex")}`;

  // Compare as assinaturas usando comparação segura
  return crypto.timingSafeEqual(
    Buffer.from(receivedSignature),
    Buffer.from(expectedSignature)
  );
}
