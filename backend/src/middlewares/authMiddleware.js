/**
 * =============================================================================
 * ✅ backend/src/middlewares/authMiddleware.js
 * -----------------------------------------------------------------------------
 * JWT Authentication Middleware
 *
 * Objetivo:
 * - Extrair e validar JWT de requests HTTP.
 * - Anexar informações do usuário (incluindo workspaceId) ao objeto `req`.
 * - Interromper a execução e retornar 401 em caso de token ausente, inválido ou expirado.
 *
 * Uso:
 * - Adicione `authenticate` como middleware em rotas que exigem usuário autenticado.
 *
 * Dependências:
 * - services/authService.js → `verifyToken()`
 * =============================================================================
 */

import { verifyToken } from '../services/authService.js';
// ✅ NOVO: Importa Prisma para buscar o papel real do Member no banco
import { prisma } from '../prisma.js';

export const authenticate = async (req, res, next) => {
  // ──────────────────────────────────────────────────────────────────────────────
  // 1️⃣  Extrair token JWT do cabeçalho Authorization
  //    Formato esperado: "Authorization: Bearer <TOKEN>"
  // ──────────────────────────────────────────────────────────────────────────────
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];  // Se houver "Bearer <token>", pega a segunda parte

  if (!token) {
    // ❌ Sem token → usuário não autenticado
    return res.status(401).json({ message: 'Authentication token required' });
  }

  try {
    // ──────────────────────────────────────────────────────────────────────────
    // 2️⃣  Verificar assinatura e validade do JWT
    //    - `verifyToken` retorna `null` se inválido/expirado ou dados do usuário se OK
    // ──────────────────────────────────────────────────────────────────────────
    const user = await verifyToken(token);

    if (!user) {
      // ❌ Token inválido ou expirado
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    // ✅ NOVO: Sincroniza o papel real do Member com o `user.role`, se existir
    const member = await prisma.member.findUnique({
      where: { userId: user.id },
      select: { role: true }
    });

    if (member?.role) {
      user.role = member.role;
    }

    // ✔️ Token válido: exibimos log de debug opcional para diagnóstico
    console.log('✅ [AUTH] Authenticated user:', {
      id: user.id,
      email: user.email,
      role: user.role,
      workspaceId: user.workspaceId
    });

    // ──────────────────────────────────────────────────────────────────────────
    // 3️⃣  Anexar dados do usuário autenticado ao objeto `req`
    //    - `req.user` será usado em controllers e outros middlewares
    //    - Inclui `workspaceId` para resolver multi-tenant downstream
    // ──────────────────────────────────────────────────────────────────────────
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      workspaceId: user.workspaceId || 'default'
    };
    // Também guardamos o token para possíveis usos futuros (ex: logout)
    req.token = token;

    // ──────────────────────────────────────────────────────────────────────────
    // 4️⃣  Continuar pipeline Express
    // ──────────────────────────────────────────────────────────────────────────
    next();

  } catch (error) {
    // 🔥 Erro inesperado durante verificação
    console.error('❌ [authenticate] Error verifying token:', error);
    return res.status(401).json({ message: 'Authentication failed' });
  }
};
