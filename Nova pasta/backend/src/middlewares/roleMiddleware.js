// src/middlewares/roleMiddleware.js

import { prisma } from "../prisma.js";

/**
 * roleMiddleware – Middleware de controle de acesso por papel de Member.
 * ----------------------------------------------------------------------------
 * Recebe uma lista de papéis permitidos (MemberRole) e retorna uma função
 * Express que verifica, no banco, se o usuário autenticado possui um registro
 * em Member com um papel autorizado.
 *
 * Uso:
 *   import roleMiddleware from "@/middlewares/roleMiddleware";
 *   router.get("/secure-route",
 *     authenticate,                          // seu authMiddleware legado
 *     roleMiddleware(['ADMIN', 'EDITOR']),   // apenas ADMIN ou EDITOR
 *     handler
 *   );
 *
 * @param {string[]} allowedRoles - Lista de papéis permitidos: 'ADMIN', 'EDITOR', 'VIEWER'
 * @returns {import('express').RequestHandler}
 */
export default function roleMiddleware(allowedRoles = []) {
  return async (req, res, next) => {
    try {
      console.log("→ [roleMiddleware] req.user:", req.user);

      const userId = req.user?.id ?? req.user?.userId;
      if (!userId) {
        console.warn("⚠️ [roleMiddleware] Usuário não autenticado ou userId ausente");
        return res.status(401).json({ message: "Access denied: user not authenticated" });
      }

      const member = await prisma.member.findUnique({
        where: { userId },
      });

      if (!member) {
        console.warn(`⚠️ [roleMiddleware] Nenhum registro de Member para userId=${userId}`);
        return res.status(403).json({ message: "Access denied: not a member" });
      }

      // ✅ Verifica se status está ativo
      if (member.status !== 'ACTIVE') {
        console.warn(`⚠️ [roleMiddleware] Membro com status inválido: ${member.status}`);
        return res.status(403).json({ message: "Access denied: member not active" });
      }

      // Comparação case-insensitive do papel
      const memberRoleNormalized = member.role?.toLowerCase();
      const allowedRolesNormalized = allowedRoles.map(r => r.toLowerCase());

      if (!allowedRolesNormalized.includes(memberRoleNormalized)) {
        console.warn(
          `⚠️ [roleMiddleware] Papel "${member.role}" não está em [${allowedRoles.join(", ")}]`
        );
        return res.status(403).json({ message: "Access denied: insufficient permissions" });
      }

      // Tudo certo, permite acesso
      return next();

    } catch (error) {
      console.error("❌ [roleMiddleware] Erro interno:", error);
      return res.status(500).json({ message: "Internal server error", details: error.message });
    }
  };
}

