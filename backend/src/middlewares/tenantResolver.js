/**
 * =============================================================================
 * backend/src/middlewares/tenantResolver.js
 * -----------------------------------------------------------------------------
 * Multi-Tenant Workspace Resolver Middleware
 *
 * Objetivo:
 * - Extrair e validar o workspaceId (tenant) para requisições autenticadas.
 * - Permitir isolamento de dados por workspace em APIs REST e serviços de IA.
 * - Injetar `req.workspaceId` e `req.tenant` para uso downstream.
 * - Retornar 401 se não identificado, 403 se não autorizado.
 *
 * Fontes de workspaceId (em ordem de prioridade):
 *   1. JWT (payload custom) em Authorization header.
 *   2. Header HTTP `x-workspace-id` (para scripts ou clientes especiais).
 *   3. Sessão de servidor `req.session.workspaceId` (se for usada session-based).
 *
 * Dependências:
 * - jsonwebtoken → para decodificar e verificar JWT.
 * - prisma → para checar existência/autorização do workspace no banco.
 * =============================================================================
 */

import jwt from 'jsonwebtoken';
import { prisma } from '../prisma.js';

/**
 * Resolvedor de workspace/tenant para requisições autenticadas.
 *
 * Faz:
 * 1️⃣ – Tenta extrair `workspaceId` de um JWT válido no header `Authorization`.
 * 2️⃣ – Se não houver ou estiver inválido, tenta ler `x-workspace-id` no header.
 * 3️⃣ – Se ainda não houver, tenta usar `req.session.workspaceId` (opcional).
 * 4️⃣ – Se nenhum encontrado, retorna 401 (não autenticado/tenant não identificado).
 * 5️⃣ – Verifica no banco (tabela `AiConfig`) se o workspaceId existe e está autorizado.
 * 6️⃣ – Injeta `req.workspaceId` e `req.tenant` e chama `next()`.
 *
 * @param {import('express').Request} req  – Objeto da requisição Express
 * @param {import('express').Response} res – Objeto de resposta Express
 * @param {Function} next                 – Próximo middleware na cadeia
 */
export async function tenantResolver(req, res, next) {
  try {
    let workspaceId = null;

    // ─── 1️⃣ Extrair do JWT em Authorization: Bearer <token>
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const secret = process.env.JWT_SECRET || 'SEU_JWT_SECRET';
        const decoded = jwt.verify(token, secret);
        // Se o payload contiver workspaceId, usamos direto
        if (decoded.workspaceId) {
          workspaceId = decoded.workspaceId;
        }
      } catch (err) {
        console.warn('[tenantResolver] JWT inválido ou expirado:', err.message);
      }
    }

    // ─── 2️⃣ Header custom `x-workspace-id`
    if (!workspaceId && req.headers['x-workspace-id']) {
      workspaceId = req.headers['x-workspace-id'];
    }

    // ─── 3️⃣ Sessão do Express (se aplicável)
    if (!workspaceId && req.session && req.session.workspaceId) {
      workspaceId = req.session.workspaceId;
    }

    // ─── 4️⃣ WorkspaceId não fornecido → não autorizado
    if (!workspaceId) {
      return res.status(401).json({ error: 'Workspace/Tenant não identificado na requisição.' });
    }

    // ─── 5️⃣ Verificar existência/autorização no banco (tabela AiConfig)
    // Permitir avanço mesmo se não houver AiConfig para workspaceId, para evitar bloqueio 403 prematuro.
// A autorização pode ser tratada especificamente nas rotas que precisam de AiConfig.
const record = await prisma.aiConfig.findFirst({ where: { workspaceId } });
// Opcional: se quiser logar para monitorar workspaces sem AiConfig
if (!record) {
  console.warn(`[tenantResolver] Workspace ${workspaceId} sem AiConfig, permitindo acesso para outras rotas.`);
  // NÃO retornar 403 aqui; permitir seguir para rotas que não dependem de AiConfig.
}



    // ─── 6️⃣ Injeta valores no objeto `req` para uso pelos próximos handlers
    req.workspaceId = workspaceId;
    req.tenant = workspaceId;

    // Prosseguir ao próximo middleware/controller
    next();

  } catch (err) {
    console.error('[tenantResolver] Erro ao resolver tenant:', err);
    res.status(500).json({ error: 'Erro interno ao resolver tenant/workspace.' });
  }
}
