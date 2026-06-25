/**
 * backend/src/routes/memberRoutes.js – Rotas REST do Módulo Membros
 * ----------------------------------------------------------------------------
 * Prefixo recomendado: /api/members
 * 
 * Funções disponíveis:
 * - GET    /           → Listar todos os membros (ADMIN)
 * - GET    /me         → Obter dados do membro autenticado (NOVA)
 * - POST   /           → Criar novo membro direto (ADMIN, NOVO FLUXO)
 * - POST   /invite     → Convidar novo membro (ADMIN, legado)
 * - POST   /accept     → Aceitar convite (pelo próprio usuário)
 * - PATCH  /:userId    → Atualizar role/status de um membro (ADMIN)
 * - DELETE /:userId    → Remover membro (ADMIN, NOVO FLUXO)
 * ----------------------------------------------------------------------------
 */

import express from "express";
import {
  listarMembros,
  convidarMembro,
  aceitarConvite,
  atualizarMembro,
  criarMembroDireto,
  removerMembro,
  // =========================================================
  // ✅ INCLUÍDO: Importação explícita da função do controller
  obterMembroAtual,
  // =========================================================
} from "../controllers/memberController.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { alterarSenhaMembro } from '../controllers/memberController.js';

const router = express.Router();

/**
 * Middleware: Garante que apenas membros com papel ADMIN podem continuar.
 * Deve ser usado em rotas sensíveis como: listar, convidar, editar, remover membros.
 */
async function requireAdmin(req, res, next) {
  try {
    // Importa corretamente o named export 'prisma' do prisma.js
    const { prisma } = await import("../prisma.js");
    const userId = req.user?.id;

    const member = await prisma.member.findUnique({
      where: { userId },
    });

    if (!member || member.role !== "ADMIN") {
      return res.status(403).json({ error: "Permissão de ADMIN exigida." });
    }

    next();
  } catch (error) {
    console.error("❌ Erro no middleware requireAdmin:", error);
    return res.status(500).json({ error: "Erro interno", details: error.message });
  }
}

// Aplica autenticação global para todas as rotas abaixo
router.use(authenticate);

// ============================================================================
// ✅ NOVA ROTA: GET /api/members/me
// ----------------------------------------------------------------------------
// - Permite ao frontend obter o membro autenticado, seguro para uso pós-login.
// - Sem restrição de ADMIN. Sempre retorna o member vinculado ao JWT.
// ============================================================================
router.get("/me", obterMembroAtual);

// 🟢 GET /api/members → Listar membros (somente ADMIN)
router.get("/", requireAdmin, listarMembros);

// 🟢 POST /api/members → Criar membro direto (ADMIN, NOVO FLUXO)
router.post("/", requireAdmin, criarMembroDireto);

// 🟡 POST /api/members/invite → Convidar novo membro (ADMIN, legado)
router.post("/invite", requireAdmin, convidarMembro);

// 🟢 POST /api/members/accept → Aceitar convite (pelo próprio usuário)
router.post("/accept", aceitarConvite);

// PATCH /api/members/:userId/password → Alterar senha do próprio membro (primeiro acesso)
router.patch("/:userId/password", alterarSenhaMembro);

// 🟠 PATCH /api/members/:userId → Atualizar role/status (somente ADMIN)
router.patch("/:userId", requireAdmin, atualizarMembro);

// 🔴 DELETE /api/members/:userId → Remover membro (ADMIN, NOVO FLUXO)
router.delete("/:userId", requireAdmin, removerMembro);

export default router;
