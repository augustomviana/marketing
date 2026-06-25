/**
 * kanbanController.js – Controller Kanban (Cards genéricos, NÃO relacionado ao módulo Campanhas)
 * ---------------------------------------------------------------------------------------------
 * Função:
 *   - Gerencia cards de um Kanban genérico (exemplo: quadros de tarefas, cards livres).
 *   - NÃO manipula dados de leads/campanhas (essa lógica está em campaignController).
 *   - Usado para boards livres, gestão de tarefas, etc.
 * Observação: Módulo isolado, não impacta Campanhas.
 */

import * as kanbanService from '../services/kanbanService.js';

/**
 * Lista todos os cards do Kanban (exemplo: para quadros de tarefas).
 * GET /api/kanban/cards
 */
export async function listCards(req, res) {
  try {
    const cards = await kanbanService.getAllCards();
    res.json(cards);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar cards do Kanban', details: error.message });
  }
}

/**
 * Cria um novo card no Kanban.
 * POST /api/kanban/cards
 * Body: { ...campos do card... }
 */
export async function createCard(req, res) {
  try {
    const card = await kanbanService.createCard(req.body);
    res.status(201).json(card);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar card', details: error.message });
  }
}

/**
 * Atualiza um card do Kanban.
 * PATCH /api/kanban/cards/:id
 * Body: { ...campos a atualizar... }
 */
export async function updateCard(req, res) {
  try {
    const { id } = req.params;
    const card = await kanbanService.updateCard(id, req.body);
    res.json(card);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar card', details: error.message });
  }
}

/**
 * Deleta um card do Kanban.
 * DELETE /api/kanban/cards/:id
 */
export async function deleteCard(req, res) {
  try {
    const { id } = req.params;
    await kanbanService.deleteCard(id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao deletar card', details: error.message });
  }
}
