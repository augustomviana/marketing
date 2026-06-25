/**
 * =============================================================================
 * backend/src/routes/authNewRoutes.js
 * -----------------------------------------------------------------------------
 * ROTA DE AUTENTICAÇÃO ALTERNATIVA (NÃO LEGADA)
 * - Fornece login para novos módulos que exigem JWT com campo `workspaceId`.
 * - NÃO interfere no fluxo antigo de autenticação.
 * - Uso recomendado apenas para a stack IA/multi-tenant até migração total.
 * =============================================================================
 */

import express from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma.js";
import bcrypt from "bcrypt"; // Se suas senhas estiverem hasheadas

const router = express.Router();

/**
 * POST /api/auth-new/login-ia
 * -----------------------------------------------------------------------------
 * Login com retorno de JWT contendo { id, email, role, workspaceId }
 * Exemplo de payload esperado: { email, password }
 */
router.post("/login-ia", async (req, res) => {
  const { email, password } = req.body;

  // Validação básica
  if (!email || !password) {
    return res.status(400).json({ error: "Email e senha obrigatórios." });
  }

  try {
    // 1️⃣ Busca usuário pelo e-mail (ajuste para o seu modelo real)
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res.status(401).json({ error: "Usuário não encontrado." });
    }

    // 2️⃣ Verifica a senha (ajuste se não usar bcrypt)
    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      return res.status(401).json({ error: "Senha inválida." });
    }

    // 3️⃣ Busca o workspaceId do usuário (ajuste conforme seu schema)
    // Aqui assumimos que user.workspaceId já existe. Se não, ajuste.
    const workspaceId = user.workspaceId || "default";

    // 4️⃣ Gera JWT com todos os campos necessários para o middleware novo
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        workspaceId, // CAMPO FUNDAMENTAL PARA MULTI-TENANT
      },
      process.env.JWT_SECRET || "SEU_JWT_SECRET", // Ajuste para sua chave real
      { expiresIn: "7d" }
    );

    // 5️⃣ Retorna sucesso e o token pronto para o frontend
    return res.json({ success: true, token });
  } catch (err) {
    console.error("[authNewRoutes] Erro no login-ia:", err);
    res.status(500).json({ error: "Erro interno no login IA." });
  }
});

export default router;
