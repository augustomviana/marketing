/**
 * ============================================================================ 
 * ✅ backend/src/controllers/authController.js  
 * ---------------------------------------------------------------------------- 
 * Agora retorna o memberId real em login/register, alinhando com o frontend.
 * Adiciona passagem de workspaceId no registro do usuário para multitenancy.
 * ============================================================================
 */

import { createUser, loginUser, invalidateSession } from '../services/authService.js';
import { prisma } from '../prisma.js'; // ✅ Importa o client Prisma para criar o Member
import bcrypt from "bcrypt";


// ===============================
// Controller: register
// ===============================
const register = async (req, res) => {
  const { name, email, password, workspaceId } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

  // workspaceId é obrigatório para multitenancy. Use valor padrão se não enviado.
  const effectiveWorkspaceId = workspaceId || '1';

  try {
    // Passa workspaceId para createUser
    const newUser = await createUser(name, email, password, 'user', effectiveWorkspaceId);

    if (!newUser) {
      return res.status(409).json({ message: 'User with this email already exists' });
    }

    // Criação automática do registro na tabela Member vinculando workspaceId
    const member = await prisma.member.create({
      data: {
        userId: newUser.id,
        workspaceId: effectiveWorkspaceId,
        role: 'EDITOR',      // ou 'ADMIN' para acesso administrativo
        status: 'PENDING',   // ou 'ACTIVE' para liberar acesso imediatamente
      },
    });

    // Retorna os dados do novo usuário criado (sem dados sensíveis como senha), incluindo memberId e workspaceId
    res.status(201).json({
      ...newUser,
      memberId: member.id, // Alinha frontend com o backend
      role: member.role,
      status: member.status,
      workspaceId: effectiveWorkspaceId,
    });

  } catch (error) {
    console.error('❌ Error in register controller:', error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    res.status(500).json({ message: 'Failed to register user' });
  }
};

// ===============================
// Controller: login
// ===============================
const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const result = await loginUser(email, password);

    if (!result || !result.user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Garante que sempre exista um registro Member para o usuário autenticado
    const userId = result.user.id;
    let member = await prisma.member.findUnique({ where: { userId } });
    if (!member) {
      member = await prisma.member.create({
        data: { userId, workspaceId: result.user.workspaceId, role: 'VIEWER', status: 'ACTIVE' }
      });
      console.log(`[authController] Member criado automaticamente para userId ${userId}`);
    }

    // Monta o payload correto incluindo memberId, role e workspaceId
    const payload = {
      ...result,
      user: {
        ...result.user,
        memberId: member.id,
        role: member.role,
        status: member.status,
        workspaceId: result.user.workspaceId,
      },
    };

    res.status(200).json(payload);

  } catch (error) {
    console.error('❌ Error in login controller:', error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    res.status(500).json({ message: 'Failed to login' });
  }
};

// ===============================
// Controller: logout
// ===============================
const logout = async (req, res) => {
  const token = req.token; // Middleware adiciona token ao req

  if (!token) {
    return res.status(400).json({ message: 'Token not provided' });
  }

  try {
    await invalidateSession(token);
    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('❌ Error in logout controller:', error);
    res.status(500).json({ message: 'Failed to logout' });
  }
};

// ===============================
// Controller: Reset Password Público
// ===============================
export async function resetPasswordPublic(req, res) {
  const { email, newPassword } = req.body;
  if (!email || !newPassword) {
    return res.status(400).json({ error: "Email e nova senha são obrigatórios." });
  }

  // Busca usuário por email
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return res.status(404).json({ error: "Usuário não encontrado." });
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { email },
    data: { passwordHash: hash, mustChangePassword: false }, // <- Corrigido aqui!
  });

  return res.json({ success: true });
}

export { register, login, logout };
