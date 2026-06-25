/**
 * =============================================================================
 * backend/src/parsers/index.js
 * -----------------------------------------------------------------------------
 * Exporta todos os parsers disponíveis para o dispatcher de webhooks.
 * - Cada parser implementa a interface padrão: parse(payload, integrationConfig): LeadDTO
 * =============================================================================
 */

import leadsterParser from './leadsterParser.js';
import facebookLeadsParser from './facebookLeadsParser.js';
// Adicione aqui outros parsers customizados

export const parsers = {
  leadster: leadsterParser,
  facebook: facebookLeadsParser,
  // ...
};
