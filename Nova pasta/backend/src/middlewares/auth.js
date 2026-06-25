// backend/src/middlewares/auth.js
/**
 * =============================================================================
 * Middleware: authMiddleware (ESM)
 * -----------------------------------------------------------------------------
 * Objetivo
 * - Autenticar **todas** as requisições protegidas.
 * - Popular `req.user` com { id, email, workspaceId, role } para o restante da
 *   pipeline (controllers, serviços e outros middlewares).
 *
 * Como funciona
 * 1) Lê o header `Authorization: Bearer <token>`.
 * 2) Tenta validar como **JWT** usando `JWT_SECRET` (ou `AUTH_JWT_SECRET`).
 *    - Se válido, carrega o usuário no banco e define `req.user`.
 * 3) Se não houver JWT válido, tenta **token de sessão** (tabela `Session`):
 *    - Confere validade/expiração e traz o usuário relacionado.
 * 4) Se nada funcionar, retorna **401 Unauthorized**.
 *
 * Garantias
 * - `req.user` **sempre** existe após passar pelo middleware (ou a requisição já
 *   foi encerrada com 401).
 * - Não cria novas instâncias do Prisma; reutiliza `prisma` único do projeto.
 * - Compatível com o fluxo **user-scoped** do Google Calendar (p.ex.
 *   `requireUserGoogleToken` depende de `req.user.id`).
 *
 * Requisitos de ambiente
 * - `JWT_SECRET` **ou** `AUTH_JWT_SECRET` (para validação de JWT).
 *
 * Boas práticas
 * - Evite usar wildcard em CORS; combine com `FRONTEND_ORIGIN`.
 * - Não logar tokens; logar apenas mensagens de erro genéricas.
 * - Mantenha o schema de `Session` com índices e expirando tokens antigos.
 * =============================================================================
 */

import jwt from "jsonwebtoken";
import { prisma } from "../prisma.js";

/**
 * Middleware de autenticação.
 * Retorna 401 se:
 * - Não houver header Authorization
 * - O header não for "Bearer <token>"
 * - Nenhum dos métodos (JWT ou sessão) identificar o usuário
 */
export const authMiddleware = async function (req, res, next) {
  try {
    // 1) Extrai o header Authorization (case-insensitive)
    const authHeader = req.headers["authorization"] || req.headers["Authorization"];
    if (!authHeader) {
      return res.status(401).json({ error: "Missing Authorization header" });
    }

    // 2) Exige formato "Bearer <token>"
    const [scheme, tokenRaw] = authHeader.split(" ");
    const token = (tokenRaw || "").trim();
    if (!scheme || scheme.toLowerCase() !== "bearer" || !token) {
      return res.status(401).json({ error: "Invalid Authorization header" });
    }

    let userRecord = null;

    // 3) Preferência: JWT
    //    - Assinatura com JWT_SECRET (ou AUTH_JWT_SECRET, para compatibilidade legada).
    //    - `payload.userId` ou `payload.sub` é aceito como identificador.
    const JWT_SECRET = process.env.JWT_SECRET || process.env.AUTH_JWT_SECRET;
    if (JWT_SECRET) {
      try {
        const payload = jwt.verify(token, JWT_SECRET);
        const userId = String(payload.userId || payload.sub || "");
        if (userId) {
          userRecord = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true, workspaceId: true, role: true },
          });
        }
      } catch {
        // JWT inválido/expirado → segue para o fallback de sessão
      }
    }

    // 4) Fallback: token de sessão (útil para clientes legados, integrações específicas, etc.)
    if (!userRecord) {
      const session = await prisma.session.findUnique({
        where: { token }, // aqui o "token" é usado como chave direta da sessão
        include: { user: true },
      });

      const isValidSession =
        !!session &&
        !!session.user &&
        session.valid === true &&
        session.expiresAt instanceof Date &&
        session.expiresAt > new Date();

      if (isValidSession) {
        userRecord = {
          id: session.user.id,
          email: session.user.email,
          workspaceId: session.user.workspaceId,
          role: session.user.role,
        };
      }
    }

    // 5) Sem identificação → 401
    if (!userRecord) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // 6) Sucesso: define o contexto do usuário para o restante da request
    req.user = userRecord;
    return next();
  } catch (err) {
    // Falhas inesperadas (ex.: conexão DB)
    console.error("[auth] error:", err);
    return res.status(500).json({ error: "Auth error" });
  }
};

/**
 * Exemplo de uso nas rotas:
 *
 * import { Router } from 'express';
 * import { authMiddleware } from '../middlewares/auth.js';
 * import { requireUserGoogleToken } from '../middlewares/requireUserGoogleToken.js';
 * 
 * const router = Router();
 *
 * // Rota protegida por login
 * router.get('/me', authMiddleware, controller.me);
 *
 * // Rota que, além do login, exige Google Calendar conectado do próprio usuário
 * router.get('/google/calendar/next', authMiddleware, requireUserGoogleToken, controller.next);
 *
 * export default router;
 */
