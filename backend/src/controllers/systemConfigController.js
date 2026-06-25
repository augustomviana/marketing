/**
 * systemConfigController.js
 * ----------------------------------------------------------------
 * Controlador REST para Configurações do Sistema (SystemConfig).
 * 
 * Funções:
 * - Listar todas as configurações (GET /api/system-config)
 * - Atualizar valor de uma configuração (PUT /api/system-config/:key)
 * 
 * Observação:
 * - Protegido por autenticação e role de admin no middleware.
 * - Não impacta módulos legados.
 */

import { getAllConfigs, updateConfig } from '../services/systemConfigService.js';

/**
 * GET /api/system-config
 * Lista todas as configurações salvas no banco
 */
export async function listSystemConfigs(req, res) {
  try {
    const configs = await getAllConfigs();
    return res.status(200).json({ success: true, data: configs });
  } catch (error) {
    console.error('❌ Erro ao listar SystemConfig:', error);
    return res.status(500).json({ success: false, error: 'Erro ao carregar configurações' });
  }
}

/**
 * PUT /api/system-config/:key
 * Atualiza (ou cria) uma configuração específica
 */
export async function setSystemConfig(req, res) {
  try {
    const { key } = req.params;
    const { value } = req.body;

    if (!key || value === undefined) {
      return res.status(400).json({ success: false, error: 'Chave e valor são obrigatórios.' });
    }

    const updated = await updateConfig(key, value);
    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error('❌ Erro ao atualizar SystemConfig:', error);
    return res.status(500).json({ success: false, error: 'Erro ao salvar configuração' });
  }
}
