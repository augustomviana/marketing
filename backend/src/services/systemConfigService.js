/**
 * systemConfigService.js
 * ----------------------------------------------------------------
 * Serviço para Configurações do Sistema (SystemConfig).
 * 
 * Funções:
 * - getAllConfigs: retorna todas as configurações salvas.
 * - updateConfig: atualiza ou cria uma configuração.
 * 
 * Observação:
 * - Isolado. Não interfere em serviços legados.
 */

import { prisma } from '../prisma.js';

/**
 * Busca todas as configurações salvas.
 * Retorna um objeto { key: value } para facilitar consumo.
 */
export async function getAllConfigs() {
  const configs = await prisma.systemConfig.findMany();
  
  // Monta objeto key-value
  const result = {};
  configs.forEach((item) => {
    result[item.key] = item.value;
  });

  return result;
}

/**
 * Atualiza (ou cria) uma configuração específica.
 * Retorna o registro atualizado.
 */
export async function updateConfig(key, value) {
  return await prisma.systemConfig.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}
