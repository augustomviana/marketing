// backend/src/controllers/tagController.js
// Compatível com legado + suporte a autocomplete (?search=&limit=)

import { prisma } from '../prisma.js';
import { listUserTags, createUserTag, deleteUserTag } from '../services/tagService.js';

/**
 * GET /api/tags
 * - Sem query ?search= → mantém LEGADO: { success: true, data: [...] }
 * - Com ?search=foo&limit=15 → NOVO formato para autocomplete: [{ id, name, color }]
 */
export async function getTags(req, res) {
  try {
    const qRaw = req.query.search;
    const q = typeof qRaw === 'string' ? qRaw.trim() : '';
    const take = Math.max(1, Math.min(Number(req.query.limit) || 15, 50));

    // NOVO: caminho de autocomplete (array plano, sem wrapper)
    if (q) {
      const rows = await prisma.tag.findMany({
        where: { name: { contains: q, mode: 'insensitive' } },
        orderBy: { name: 'asc' },
        take,
      });
      return res.json(rows.map(t => ({ id: t.id, name: t.name, color: t.color ?? null })));
    }

    // LEGADO: sem search → mantém o contrato antigo
    const tags = await listUserTags(req.user.id);
    return res.json({ success: true, data: tags });
  } catch (err) {
    console.error('❌ Erro getTags:', err);
    return res
      .status(500)
      .json({ success: false, message: 'Erro ao buscar tags', details: err.message });
  }
}

/**
 * POST /api/tags
 * - Aceita tanto { name } (novo) quanto { label } (legado).
 * - Responde no formato LEGADO: { success: true, data: tag }
 */
export async function addTag(req, res) {
  try {
    const name = String(req.body?.name ?? req.body?.label ?? '').trim().replace(/\s+/g, ' ');
    if (!name) {
      return res
        .status(400)
        .json({ success: false, message: 'Campo "name" (ou "label") é obrigatório' });
    }

    // Mantém criação via service legado (escopo por usuário, se aplicável)
    const tag = await createUserTag(req.user.id, name);
    return res.json({ success: true, data: tag });
  } catch (err) {
    console.error('❌ Erro addTag:', err);
    return res
      .status(500)
      .json({ success: false, message: 'Erro ao criar tag', details: err.message });
  }
}

/**
 * DELETE /api/tags/:tagId
 * - Mantém formato LEGADO.
 */
export async function removeTag(req, res) {
  try {
    const { tagId } = req.params;
    if (!tagId) {
      return res.status(400).json({ success: false, message: 'tagId é obrigatório' });
    }
    await deleteUserTag(req.user.id, tagId);
    return res.json({ success: true, message: 'Tag removida com sucesso' });
  } catch (err) {
    console.error('❌ Erro removeTag:', err);
    return res
      .status(500)
      .json({ success: false, message: 'Erro ao excluir tag', details: err.message });
  }
}
