// backend/src/controllers/memberController.js

/**
 * backend/src/controllers/memberController.js – Controlador do módulo de Membros
 * -------------------------------------------------------------------
 * Funções:
 *   - Listar membros da organização atual (SEGURANÇA: só ADMIN)
 *   - Convidar novo membro (legado, opcional)
 *   - Atualizar papel ou status de membro
 *   - Aceitar convite (usuário convidado)
 *   - Criar membro direto (nova função com senha)
 *   - Remover membro (ADMIN)
 *
 * Todas as rotas protegidas por middleware de autenticação JWT.
 * Todos os retornos são sanitizados para não vazar dados sensíveis.
 * -------------------------------------------------------------------
 */

import { prisma } from "../prisma.js";
import bcrypt from "bcryptjs";

/**
 * Lista todos os membros ativos do sistema (visível apenas ao ADMIN).
 * GET /api/members
 */
export async function listarMembros(req, res) {
  try {
    console.log("[DEBUG] userId do JWT:", req.user?.id);
    const userId = req.user?.id;

    // Valida permissão de ADMIN do usuário requisitante
    const membroAtual = await prisma.member.findUnique({
      where: { userId },
    });

    if (!membroAtual || membroAtual.role !== "ADMIN") {
      return res
        .status(403)
        .json({ error: "Acesso negado. Permissão insuficiente." });
    }

    // Busca todos os membros do mesmo workspace do admin
    const membros = await prisma.member.findMany({
      where: { workspaceId: membroAtual.workspaceId }, // 🔑 Multi-tenant!
      include: {
        user: { select: { id: true, name: true, email: true } },
        invitedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Protege o retorno: ignora membros sem user e formata resposta
    const membrosFormatados = membros
      .filter((m) => !!m.user)
      .map((m) => ({
        id: m.user.id,
        name: m.user.name || "",
        email: m.user.email || "",
        role: m.role,
        status: m.status,
        invitedBy: m.invitedBy
          ? {
              id: m.invitedBy.id,
              name: m.invitedBy.name,
              email: m.invitedBy.email,
            }
          : null,
        createdAt: m.createdAt,
      }));

    return res.status(200).json(membrosFormatados);
  } catch (error) {
    console.error("❌ Erro ao listar membros:", error);
    return res
      .status(500)
      .json({ error: "Erro ao listar membros", details: error.message });
  }
}

/**
 * Convida um novo membro (legado, pode remover se não usar mais).
 * POST /api/members/invite
 */
export async function convidarMembro(req, res) {
  try {
    const { email, role } = req.body;
    const userId = req.user?.id;

    if (!email || !role) {
      return res
        .status(400)
        .json({ error: "Email e papel (role) são obrigatórios." });
    }

    // Recupera o admin autenticado para obter workspaceId
    const adminMember = await prisma.member.findUnique({ where: { userId } });
    if (!adminMember || adminMember.role !== "ADMIN") {
      return res.status(403).json({ error: "Permissão insuficiente." });
    }
    const workspaceId = adminMember.workspaceId;

    const convidado = await prisma.user.findUnique({ where: { email } });
    if (!convidado) {
      return res.status(404).json({ error: "Usuário não encontrado." });
    }

    const membroExistente = await prisma.member.findUnique({
      where: { userId: convidado.id },
    });
    if (membroExistente) {
      return res.status(400).json({ error: "Usuário já é membro." });
    }

    const novoMembro = await prisma.member.create({
      data: {
        userId: convidado.id,
        workspaceId, // 🔑 Adicionado
        role,
        status: "PENDING",
        invitedById: userId,
        invitedAt: new Date(),
      },
    });

    return res.status(201).json(novoMembro);
  } catch (error) {
    console.error("❌ Erro ao convidar membro:", error);
    return res
      .status(500)
      .json({ error: "Erro ao convidar membro", details: error.message });
  }
}

/**
 * Aceita convite de membro (feito pelo próprio usuário convidado).
 * POST /api/members/accept
 */
export async function aceitarConvite(req, res) {
  try {
    const userId = req.user?.id;

    const membro = await prisma.member.findUnique({ where: { userId } });
    if (!membro || membro.status !== "PENDING") {
      return res
        .status(400)
        .json({ error: "Nenhum convite pendente encontrado." });
    }

    const atualizado = await prisma.member.update({
      where: { userId },
      data: { status: "ACTIVE", acceptedAt: new Date() },
    });

    return res.status(200).json(atualizado);
  } catch (error) {
    console.error("❌ Erro ao aceitar convite:", error);
    return res
      .status(500)
      .json({ error: "Erro ao aceitar convite", details: error.message });
  }
}

/**
 * Atualiza o papel ou status de um membro (requer ADMIN).
 * PATCH /api/members/:userId
 */
export async function atualizarMembro(req, res) {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { role, status } = req.body;

    // Validação de permissão ADMIN
    const admin = await prisma.member.findUnique({
      where: { userId: adminId },
    });
    if (!admin || admin.role !== "ADMIN") {
      return res.status(403).json({ error: "Permissão insuficiente." });
    }

    // Aceita tanto enum Prisma (ADMIN/EDITOR/VIEWER) quanto pt-br legado (admin/atendente/viewer)
    const VALID_ROLES = ["ADMIN", "EDITOR", "VIEWER"];
    let mappedRole;
    if (role !== undefined) {
      const upperRole = String(role).toUpperCase();
      if (VALID_ROLES.includes(upperRole)) {
        mappedRole = upperRole;
      } else {
        switch (role.toLowerCase()) {
          case "admin":
            mappedRole = "ADMIN";
            break;
          case "atendente":
            mappedRole = "EDITOR";
            break;
          case "viewer":
            mappedRole = "VIEWER";
            break;
          default:
            throw new Error(`Role inválido: ${role}`);
        }
      }
    }

    const VALID_STATUS = ["ACTIVE", "DISABLED", "PENDING"];
    let mappedStatus;
    if (status !== undefined) {
      const upperStatus = String(status).toUpperCase();
      if (VALID_STATUS.includes(upperStatus)) {
        mappedStatus = upperStatus;
      } else {
        switch (status.toLowerCase()) {
          case "ativo":
            mappedStatus = "ACTIVE";
            break;
          case "inativo":
            mappedStatus = "DISABLED";
            break;
          case "pending":
            mappedStatus = "PENDING";
            break;
          default:
            throw new Error(`Status inválido: ${status}`);
        }
      }
    }

    const dataToUpdate = {};
    if (mappedRole) dataToUpdate.role = mappedRole;
    if (mappedStatus) dataToUpdate.status = mappedStatus;

    const atualizado = await prisma.member.update({
      where: { userId },
      data: dataToUpdate,
    });

    return res.status(200).json(atualizado);
  } catch (error) {
    console.error("❌ Erro ao atualizar membro:", error);
    if (
      error.message.startsWith("Role inválido") ||
      error.message.startsWith("Status inválido")
    ) {
      return res.status(400).json({ error: error.message });
    }
    return res
      .status(500)
      .json({ error: "Erro ao atualizar membro", details: error.message });
  }
}

/**
 * Cria um novo membro diretamente (NOVA FUNÇÃO — COM SENHA!).
 * POST /api/members
 * Body: { name, email, password, role, status }
 */
export async function criarMembroDireto(req, res) {
  try {
    const adminId = req.user?.id;
    const { name, email, password, role, status } = req.body;

    // Campos obrigatórios
    if (!name || !email || !password || !role || !status) {
      return res
        .status(400)
        .json({ error: "Todos os campos são obrigatórios." });
    }

    // Busca o membro ADMIN autenticado (para pegar o workspaceId)
    const admin = await prisma.member.findUnique({
      where: { userId: adminId },
    });
    if (!admin || admin.role !== "ADMIN") {
      return res.status(403).json({ error: "Permissão insuficiente." });
    }
    const workspaceId = admin.workspaceId;

    // Hash da senha (bcryptjs)
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "Senha deve ter ao menos 6 caracteres." });
    }
    const passwordHash = await bcrypt.hash(password, 10);

    // Mapeamento robusto (aceita enums e pt-br)
    const VALID_ROLES = ["ADMIN", "EDITOR", "VIEWER"];
    let mappedRole;
    const upperRole = String(role).toUpperCase();
    if (VALID_ROLES.includes(upperRole)) {
      mappedRole = upperRole;
    } else {
      switch (role.toLowerCase()) {
        case "admin":
          mappedRole = "ADMIN"; break;
        case "atendente":
          mappedRole = "EDITOR"; break;
        case "viewer":
          mappedRole = "VIEWER"; break;
        default:
          throw new Error(`Role inválido: ${role}`);
      }
    }

    const VALID_STATUS = ["ACTIVE", "DISABLED", "PENDING"];
    let mappedStatus;
    const upperStatus = String(status).toUpperCase();
    if (VALID_STATUS.includes(upperStatus)) {
      mappedStatus = upperStatus;
    } else {
      switch (status.toLowerCase()) {
        case "ativo":
          mappedStatus = "ACTIVE"; break;
        case "inativo":
          mappedStatus = "DISABLED"; break;
        case "pending":
          mappedStatus = "PENDING"; break;
        default:
          throw new Error(`Status inválido: ${status}`);
      }
    }

    // Cria ou encontra usuário
    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "user", // default do sistema
          mustChangePassword: true, // força troca de senha no primeiro acesso
          workspace: {
            connect: { id: workspaceId } // << workspaceId do admin autenticado!
          }
        },
      });
    }

    // Evita duplicidade de membro
    const membroExistente = await prisma.member.findUnique({
      where: { userId: user.id },
    });
    if (membroExistente) {
      return res.status(400).json({ error: "Usuário já é membro." });
    }

    // Cria o registro de membro com workspaceId correto
    const novoMembro = await prisma.member.create({
      data: {
        userId: user.id,
        workspaceId, // 🔑 ESSENCIAL!
        role: mappedRole,
        status: mappedStatus,
        invitedById: adminId,
        invitedAt: new Date(),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        invitedBy: { select: { id: true, name: true, email: true } },
      },
    });

    // Formata retorno para o frontend
    return res.status(201).json({
      id: novoMembro.user.id,
      name: novoMembro.user.name,
      email: novoMembro.user.email,
      role: novoMembro.role,
      status: novoMembro.status,
      invitedBy: novoMembro.invitedBy
        ? {
            id: novoMembro.invitedBy.id,
            name: novoMembro.invitedBy.name,
            email: novoMembro.invitedBy.email,
          }
        : null,
      createdAt: novoMembro.createdAt,
    });
  } catch (error) {
    console.error("❌ Erro ao criar membro direto:", error);
    if (
      error.message &&
      (error.message.startsWith("Role inválido") ||
        error.message.startsWith("Status inválido"))
    ) {
      return res.status(400).json({ error: error.message });
    }
    return res
      .status(500)
      .json({ error: "Erro ao criar membro", details: error.message });
  }
}

/**
 * Remove um membro do sistema (ADMIN apenas).
 * DELETE /api/members/:userId
 */
export async function removerMembro(req, res) {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;

    // Verifica permissão ADMIN
    const admin = await prisma.member.findUnique({
      where: { userId: adminId },
    });
    if (!admin || admin.role !== "ADMIN") {
      return res.status(403).json({ error: "Permissão insuficiente." });
    }

    // Protege contra auto-remoção do próprio admin
    if (userId === adminId) {
      return res.status(400).json({ error: "Não é permitido remover a si mesmo." });
    }

    // Soft delete: marca deletedAt em User
    await prisma.user.update({
      where: { id: userId },
      data: { deletedAt: new Date() },
    });

    // Remove o vínculo de membro (opcional, dependendo do modelo de negócios)
    await prisma.member.delete({ where: { userId } });

    // (Opcional: audite ação em AuditLog)

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("❌ Erro ao remover membro:", error);
    return res.status(500).json({ error: "Erro ao remover membro", details: error.message });
  }
}

/**
 * Altera a senha do usuário logado (primeiro acesso ou troca voluntária).
 * PATCH /api/members/:userId/password
 */
export async function alterarSenhaMembro(req, res) {
  try {
    const userId = req.user?.id;  // Do JWT
    const { userId: paramId } = req.params;
    const { newPassword, oldPassword } = req.body;

    if (userId !== paramId) {
      return res.status(403).json({ error: "Acesso negado." });
    }
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: "Senha muito curta (mín. 6)." });
    }

    // Busca usuário
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "Usuário não encontrado." });

    // Se não é o primeiro acesso, exige oldPassword
    if (!user.mustChangePassword) {
      if (!oldPassword) {
        return res.status(400).json({ error: "Senha atual obrigatória para trocar." });
      }
      const senhaOk = await bcrypt.compare(oldPassword, user.passwordHash);
      if (!senhaOk) return res.status(400).json({ error: "Senha atual incorreta." });
    }

    const novoHash = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: novoHash,
        mustChangePassword: false,
      },
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("❌ Erro ao alterar senha:", error);
    res.status(500).json({ error: "Erro ao alterar senha.", details: error.message });
  }
}

/**
 * =======================================================================
 * ✅ GET /api/members/me – Retorna os dados do membro autenticado
 * -----------------------------------------------------------------------
 * Agora retorna todos os campos necessários para o frontend multi-tenant.
 * =======================================================================
 */
export async function obterMembroAtual(req, res) {
  try {
    const userId = req.user?.id;

    let membro = await prisma.member.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        invitedBy: { select: { id: true, name: true, email: true } },
      },
    });

    // ✅ Se não existir, cria automaticamente um Member padrão (VIEWER/ACTIVE)
    if (!membro) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, workspaceId: true },
      });

      if (!user) {
        return res.status(404).json({ error: "Usuário não encontrado." });
      }

      membro = await prisma.member.create({
        data: {
          userId,
          workspaceId: user.workspaceId,  // 🔥 garante consistência multi-tenant!
          role: "VIEWER",
          status: "ACTIVE",
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });
    }

    return res.status(200).json({
      id: membro.id,                       // id do Member (PK)
      userId: membro.userId,               // id do User
      workspaceId: membro.workspaceId,     // id do Workspace
      name: membro.user?.name || null,
      email: membro.user?.email || null,
      role: membro.role,
      status: membro.status,
      invitedBy: membro.invitedBy
        ? {
            id: membro.invitedBy.id,
            name: membro.invitedBy.name,
            email: membro.invitedBy.email,
          }
        : null,
      createdAt: membro.createdAt,
    });
  } catch (error) {
    console.error("❌ Erro em obterMembroAtual:", error);
    return res
      .status(500)
      .json({ error: "Erro ao obter membro", details: error.message });
  }
}
