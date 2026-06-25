import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function createAdmin() {
  try {
    // 1. Pegar ou criar um Workspace
    let workspace = await prisma.workspace.findFirst();
    if (!workspace) {
      workspace = await prisma.workspace.create({
        data: { name: 'Workspace Admin' }
      });
    }

    // 2. Criar o hash da senha "1234" (já que o seu tinha 4 caracteres)
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash('1234', saltRounds);

    // 3. Inserir ou atualizar o usuário adm@adm.com
    const user = await prisma.user.upsert({
      where: { email: 'adm@adm.com' },
      update: {
        passwordHash: passwordHash
      },
      create: {
        name: 'Administrador',
        email: 'adm@adm.com',
        passwordHash: passwordHash,
        role: 'admin',
        workspaceId: workspace.id
      }
    });

    console.log('✅ Usuário adm@adm.com criado/atualizado com sucesso!');
    console.log('Senha: 1234');
    
  } catch (error) {
    console.error('Erro ao criar usuário:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
