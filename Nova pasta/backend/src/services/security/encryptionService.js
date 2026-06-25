/**
 * =============================================================================
 * backend/src/services/security/encryptionService.js
 * -----------------------------------------------------------------------------
 * Serviço utilitário para encriptar e decriptar dados sensíveis (ex: apiKey).
 * - Usando AES-256-GCM (moderno, seguro, suporta autenticação)
 * - Cada valor é encriptado com IV aleatório (mais seguro)
 * - Chave secreta lida do process.env (NUNCA hard-code!)
 * - Plugável em qualquer service/model
 * =============================================================================
 */

import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // AES-GCM recomenda 12 bytes de IV
const AUTH_TAG_LENGTH = 16; // Tag de autenticação

// Sempre defina a chave de encriptação via variável de ambiente!
const SECRET_KEY = process.env.ENCRYPTION_SECRET_KEY;

if (!SECRET_KEY || SECRET_KEY.length !== 32) {
  throw new Error('Chave ENCRYPTION_SECRET_KEY inválida! Precisa ter 32 caracteres (256 bits).');
}

/**
 * Encripta uma string sensível.
 * @param {string} plaintext
 * @returns {string} Base64 (IV + ciphertext + authTag)
 */
export function encrypt(plaintext) {
  if (!plaintext) return '';

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(SECRET_KEY), iv);

  let encrypted = cipher.update(plaintext, 'utf8');
  encrypted = Buffer.concat([encrypted, cipher.final()]);

  const authTag = cipher.getAuthTag();

  // IV + ciphertext + authTag, tudo em Base64 para armazenamento
  return Buffer.concat([iv, encrypted, authTag]).toString('base64');
}

/**
 * Decripta um valor encriptado pelo método acima.
 * @param {string} ciphertextBase64
 * @returns {string}
 */
export function decrypt(ciphertextBase64) {
  if (!ciphertextBase64) return '';

  const data = Buffer.from(ciphertextBase64, 'base64');
  const iv = data.slice(0, IV_LENGTH);
  const authTag = data.slice(-AUTH_TAG_LENGTH);
  const ciphertext = data.slice(IV_LENGTH, -AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(SECRET_KEY), iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(ciphertext);
  decrypted = Buffer.concat([decrypted, decipher.final()]);

  return decrypted.toString('utf8');
}
