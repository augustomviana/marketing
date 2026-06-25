// backend/src/services/authService.js

/**
 * =============================================================================
 * Cria um novo usuário
 * ----------------------------------------------------------------------------- 
 * - Verifica duplicidade de email.
 * - Hash da senha com bcrypt.
 * - Persiste no banco e retorna apenas campos não sensíveis.
 * - Inclui workspaceId obrigatório para suporte multi-tenant.
 * =============================================================================
 */

import { prisma } from '../prisma.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';

const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_EXPIRATION_TIME = '7d';

// Defina o workspaceId padrão (ajuste conforme o seu ambiente)
const DEFAULT_WORKSPACE_ID = '1'; // Id do workspace padrão para novos usuários

export async function createUser(name, email, password, role = 'user', workspaceId = DEFAULT_WORKSPACE_ID) {
  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const error = new Error('User with this email already exists');
      error.statusCode = 409;
      throw error;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        id: uuidv4(),
        name,
        email,
        passwordHash,
        role,
        workspaceId, // workspaceId obrigatório agora
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        workspaceId: true,
      },
    });

    return newUser;
  } catch (error) {
    console.error('[createUser] Error creating user:', error);
    if (!error.statusCode) {
      throw new Error('Failed to create user due to a server error');
    }
    throw error;
  }
}

/**
 * =============================================================================
 * Valida credenciais e gera JWT
 * ----------------------------------------------------------------------------- 
 * - Busca o usuário no DB (incluindo o hash da senha).
 * - Verifica existência, não deletado e compara a senha.
 * - Busca o papel do usuário na tabela Member.
 * - Sincroniza o campo `user.role` com `member.role` no retorno do JWT.
 * - Persiste sessão no banco.
 * - Retorna token e dados do usuário.
 * =============================================================================
 */
export async function loginUser(email, password) {
  console.log(`[loginUser] called with email="${email}", password length=${password?.length}`);

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        passwordHash: true,
        deletedAt: true,
        mustChangePassword: true,
        workspaceId: true,
      },
    });
    console.log('[loginUser] user fetched from DB:', user);

    if (!user || user.deletedAt !== null) {
      console.warn(`[loginUser] ❌ Invalid credentials for email="${email}"`);
      const error = new Error('Invalid credentials');
      error.statusCode = 401;
      throw error;
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    console.log(`[loginUser] bcrypt.compare result for "${email}":`, match);
    if (!match) {
      console.warn(`[loginUser] ❌ Password mismatch for email="${email}"`);
      const error = new Error('Invalid credentials');
      error.statusCode = 401;
      throw error;
    }

    let effectiveRole = user.role; // fallback

    const member = await prisma.member.findUnique({
      where: { userId: user.id },
      select: { role: true },
    });

    if (member?.role) {
      effectiveRole = member.role;
    }

    console.log(`[loginUser] ✅ Authentication successful for "${email}"`);
    const payload = {
      id: user.id,
      email: user.email,
      role: effectiveRole,
      workspaceId: user.workspaceId,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRATION_TIME });

    const decoded = jwt.decode(token);
    await prisma.session.create({
      data: {
        id: uuidv4(),
        userId: user.id,
        token,
        expiresAt: new Date(decoded.exp * 1000),
        valid: true,
      },
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: effectiveRole,
        mustChangePassword: user.mustChangePassword,
        workspaceId: user.workspaceId,
      },
    };
  } catch (error) {
    console.error('[loginUser] Error logging in user:', error);
    throw error;
  }
}

/**
 * =============================================================================
 * Invalida uma sessão (logout)
 * ----------------------------------------------------------------------------- 
 * - Marca todas as sessões com aquele token como inválidas.
 * =============================================================================
 */
export async function invalidateSession(token) {
  try {
    await prisma.session.updateMany({
      where: { token },
      data: { valid: false },
    });
  } catch (error) {
    console.error('[invalidateSession] Error invalidating session:', error);
    throw new Error('Failed to invalidate session');
  }
}

/**
 * =============================================================================
 * Verifica validade do token e da sessão
 * ----------------------------------------------------------------------------- 
 * - Verifica assinatura e expiração do JWT.
 * - Confirma no DB se a sessão ainda está marcada como válida.
 * - Retorna dados do usuário (com workspaceId) ou null se inválido.
 * =============================================================================
 */
export async function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id;

    const session = await prisma.session.findFirst({
      where: {
        token,
        userId,
        valid: true,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            workspaceId: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!session || session.user.deletedAt !== null) {
      return null;
    }

    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
      workspaceId: session.user.workspaceId,
    };
  } catch (error) {
    console.error('[verifyToken] Error verifying token:', error.message);
    return null;
  }
}
