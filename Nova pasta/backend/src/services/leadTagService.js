/**
 * =============================================================================
 * backend/src/services/leadTagService.js
 * -----------------------------------------------------------------------------
 * Serviço para gerenciar TAGs de LEAD (pivot N:N via LeadTag).
 *
 * OBJETIVOS (sem quebrar legado):
 * - Criar/associar/remover tags de leads usando o modelo Tag (já existente) e o
 *   pivot LeadTag (adicionado no schema).
 * - Evitar duplicações: upsert na (leadId, tagId).
 * - Busca case-insensitive para autocomplete e para reuso de tags.
 * - Sem acoplamento com Socket.IO; controlador pode opcionalmente emitir eventos.
 *
 * CONTRATOS EXPOSTOS:
 * - listLeadTags(leadId)
 * - addTagToLead(leadId, name)
 * - removeTagFromLead(leadId, tagId)
 * - searchTags(query, limit = 15)
 * - bulkAddTags(leadIds = [], names = [])
 *
 * NOTAS:
 * - O modelo Tag possui `name @unique` global (sem workspaceId). Para evitar
 *   colisão por case, usamos queries com `mode: 'insensitive'`.
 * - Normalização leve: trim e colapso de múltiplos espaços. Não forçamos lower
 *   na persistência para não reformatar nomes existentes (compatibilidade).
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/** Normaliza entrada do usuário sem alterar o "case" final. */
function normalizeInputName(input) {
  const s = String(input ?? '').trim().replace(/\s+/g, ' ');
  if (!s) throw new Error('Tag name vazio após normalização.');
  return s;
}

/** Localiza Tag por nome (case-insensitive). Retorna null se não existir. */
async function findTagByNameInsensitive(name) {
  return prisma.tag.findFirst({
    where: { name: { equals: name, mode: 'insensitive' } },
  });
}

/** Cria Tag respeitando unicidade por nome (case-insensitive). */
async function findOrCreateTag(name) {
  const normalized = normalizeInputName(name);

  // 1) tenta achar (case-insensitive)
  const existing = await findTagByNameInsensitive(normalized);
  if (existing) return existing;

  // 2) cria (pode falhar por corrida; se falhar por unique, relê)
  try {
    return await prisma.tag.create({
      data: { name: normalized },
    });
  } catch (err) {
    // Concorrência: alguém criou entre o findFirst e o create
    if (String(err.message || '').includes('Unique constraint')) {
      const again = await findTagByNameInsensitive(normalized);
      if (again) return again;
    }
    throw err;
  }
}

/** Lista tags de um lead (ordenadas alfabeticamente). */
export async function listLeadTags(leadId) {
  if (!leadId && leadId !== 0) throw new Error('leadId inválido.');
  const pivot = await prisma.leadTag.findMany({
    where: { leadId: Number(leadId) },
    include: { tag: true },
    orderBy: [{ createdAt: 'asc' }],
  });
  // Shape enxuto para o frontend
  return pivot
    .filter(p => !!p.tag)
    .sort((a, b) => a.tag.name.localeCompare(b.tag.name))
    .map(p => ({ id: p.tag.id, name: p.tag.name, color: p.tag.color }));
}

/** Adiciona uma tag (criando-a se necessário) e vincula ao lead de forma idempotente. */
export async function addTagToLead(leadId, name) {
  if (!leadId && leadId !== 0) throw new Error('leadId inválido.');
  const tag = await findOrCreateTag(name);

  // Vincula via upsert no índice único (leadId, tagId)
  await prisma.leadTag.upsert({
    where: {
      leadId_tagId: { leadId: Number(leadId), tagId: tag.id },
    },
    update: {},
    create: { leadId: Number(leadId), tagId: tag.id },
  });

  return { id: tag.id, name: tag.name, color: tag.color ?? null };
}

/** Remove o vínculo da tag com o lead (não apaga a Tag global). */
export async function removeTagFromLead(leadId, tagId) {
  if (!leadId && leadId !== 0) throw new Error('leadId inválido.');
  if (!tagId) throw new Error('tagId é obrigatório.');
  await prisma.leadTag.deleteMany({
    where: { leadId: Number(leadId), tagId: String(tagId) },
  });
  return { removed: true };
}

/** Autocomplete/busca de tags por substring (case-insensitive). */
export async function searchTags(query, limit = 15) {
  const q = String(query ?? '').trim();
  if (!q) return [];
  const take = Math.max(1, Math.min(Number(limit) || 15, 50));
  const rows = await prisma.tag.findMany({
    where: { name: { contains: q, mode: 'insensitive' } },
    orderBy: [{ name: 'asc' }],
    take,
  });
  return rows.map(t => ({ id: t.id, name: t.name, color: t.color ?? null }));
}

/**
 * Atribui várias tags para vários leads em transação única.
 * - names: array de strings (cria as que não existirem).
 * - leadIds: array de números.
 */
export async function bulkAddTags(leadIds = [], names = []) {
  if (!Array.isArray(leadIds) || leadIds.length === 0) {
    throw new Error('leadIds deve ser um array não vazio.');
  }
  if (!Array.isArray(names) || names.length === 0) {
    throw new Error('names deve ser um array não vazio.');
  }

  // Normaliza nomes e remove duplicatas (preserva case do primeiro)
  const normalizedMap = new Map();
  for (const n of names) {
    const norm = normalizeInputName(n);
    const key = norm.toLocaleLowerCase();
    if (!normalizedMap.has(key)) normalizedMap.set(key, norm);
  }
  const uniqueNames = Array.from(normalizedMap.values());

  return prisma.$transaction(async (tx) => {
    // 1) resolve/garante tags
    const tagByName = new Map();
    for (const nm of uniqueNames) {
      // tenta achar com tx
      let t = await tx.tag.findFirst({
        where: { name: { equals: nm, mode: 'insensitive' } },
      });
      if (!t) {
        try {
          t = await tx.tag.create({ data: { name: nm } });
        } catch (err) {
          if (String(err.message || '').includes('Unique constraint')) {
            t = await tx.tag.findFirst({
              where: { name: { equals: nm, mode: 'insensitive' } },
            });
          } else {
            throw err;
          }
        }
      }
      if (t) tagByName.set(nm, t);
    }

    // 2) upserts pivot
    for (const id of leadIds) {
      const leadId = Number(id);
      for (const nm of uniqueNames) {
        const tag = tagByName.get(nm);
        if (!tag) continue;
        await tx.leadTag.upsert({
          where: { leadId_tagId: { leadId, tagId: tag.id } },
          update: {},
          create: { leadId, tagId: tag.id },
        });
      }
    }
    return { ok: true };
  });
}
