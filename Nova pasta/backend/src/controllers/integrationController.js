/**
 * ====================================================================
 * ✅ backend/src/controllers/integrationController.js
 * --------------------------------------------------------------------
 * Controller REST para o modelo Integration.
 *
 * Endpoints:
 * - GET /api/integrations         - Lista todas as integrações.
 * - GET /api/integrations/:id     - Detalha integração por ID.
 * - POST /api/integrations        - Cria nova integração.
 * - PUT /api/integrations/:id     - Atualiza integração existente.
 * - DELETE /api/integrations/:id  - Remove integração.
 *
 * Valida dados básicos e responde com JSON padrão.
 * ====================================================================
 */

import * as integrationService from '../services/integrationService.js';

/**
 * GET /api/integrations
 * Lista todas as integrações.
 */
export async function listIntegrations(req, res) {
  try {
    const integrations = await integrationService.listAll();
    return res.status(200).json({ success: true, data: integrations });
  } catch (error) {
    console.error('❌ Erro ao listar integrações:', error);
    return res.status(500).json({ success: false, error: 'Erro ao listar integrações' });
  }
}

/**
 * GET /api/integrations/:id
 * Busca integração pelo ID.
 */
export async function getIntegration(req, res) {
  try {
    const { id } = req.params;
    const integration = await integrationService.getById(id);
    if (!integration) {
      return res.status(404).json({ success: false, error: 'Integração não encontrada' });
    }
    return res.status(200).json({ success: true, data: integration });
  } catch (error) {
    console.error('❌ Erro ao buscar integração:', error);
    return res.status(500).json({ success: false, error: 'Erro ao buscar integração' });
  }
}

/**
 * POST /api/integrations
 * Cria uma nova integração.
 */
export async function createIntegration(req, res) {
  try {
    const { name, description, type, url, apiKey, httpMethod, enabled } = req.body;

    if (!name || !type || !url || !httpMethod) {
      return res.status(400).json({ success: false, error: 'Campos obrigatórios faltando' });
    }

    const newIntegration = await integrationService.create({
      name,
      description,
      type,
      url,
      apiKey,
      httpMethod,
      enabled: enabled !== undefined ? enabled : true
    });

    return res.status(201).json({ success: true, data: newIntegration });
  } catch (error) {
    console.error('❌ Erro ao criar integração:', error);
    return res.status(500).json({ success: false, error: 'Erro ao criar integração' });
  }
}

/**
 * PUT /api/integrations/:id
 * Atualiza integração existente.
 */
export async function updateIntegration(req, res) {
  try {
    const { id } = req.params;
    const data = req.body;

    const updatedIntegration = await integrationService.update(id, data);

    return res.status(200).json({ success: true, data: updatedIntegration });
  } catch (error) {
    console.error('❌ Erro ao atualizar integração:', error);
    return res.status(500).json({ success: false, error: 'Erro ao atualizar integração' });
  }
}

/**
 * DELETE /api/integrations/:id
 * Remove integração pelo ID.
 */
export async function deleteIntegration(req, res) {
  try {
    const { id } = req.params;

    await integrationService.remove(id);

    return res.status(200).json({ success: true, message: 'Integração removida com sucesso' });
  } catch (error) {
    console.error('❌ Erro ao remover integração:', error);
    return res.status(500).json({ success: false, error: 'Erro ao remover integração' });
  }
}
