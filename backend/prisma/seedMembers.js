// prisma/seedMembers.js
// ============================================================================
// Script de Seed para o Módulo de Membros
// ----------------------------------------------------------------------------
// Propósito:
//   - Garantir que um usuário específico exista na tabela Member
//   - Atualizar ou criar o registro com papel ADMIN e status ACTIVE
//   - Facilitar setups locais, testes e pipelines de CI/CD
// ----------------------------------------------------------------------------
// Uso:
//   node prisma/seedMembers.js
// ----------------------------------------------------------------------------

import { PrismaClient } from "@prisma/client";

// Instância global do Prisma Client.
// Reutiliza conexão em desenvolvimento para evitar warnings de múltiplas instâncias.
const prisma = new PrismaClient();

async function main() {
  // Defina aqui o e-mail do usuário que deseja tornar ADMIN
  const email = "monteiro@viana.com";

  // 1) Busca o usuário pelo e-mail
  //    Se não existir, interrompe o script com erro.
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error(`Usuário não encontrado no banco de dados: ${email}`);
  }

  // 2) Upsert na tabela Member
  //    - Se já existir um registro para esse userId, faz UPDATE de role/status
  //    - Se não existir, cria novo registro com papel ADMIN e status ACTIVE
  //    - InvitedById e invitedAt definidos como o próprio usuário em seed
  const member = await prisma.member.upsert({
    where: { userId: user.id },  // chave única userId → evita duplicações
    create: {
      userId:      user.id,       // vincula ao usuário encontrado
      role:        "ADMIN",       // papel administrativo
      status:      "ACTIVE",      // status ativo
      invitedById: user.id,       // quem convidou (seed auto-invita a si mesmo)
      invitedAt:   new Date(),    // timestamp de convite
    },
    update: {
      role:   "ADMIN",            // reforça papel ADMIN
      status: "ACTIVE",           // garante status ACTIVE
    },
  });

  // 3) Log de confirmação
  console.log("✅ Member criado/atualizado com sucesso:", {
    userId: member.userId,
    role:   member.role,
    status: member.status,
  });
}

// Executa o main e limpa recursos ao final
main()
  .catch((e) => {
    console.error("❌ Erro no seedMembers.js:", e);
    process.exit(1);
  })
  .finally(async () => {
    // Fecha a conexão com o banco para terminar o processo
    await prisma.$disconnect();
  });
