import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function fixPermissions() {
  try {
    const user = await prisma.user.findUnique({ where: { email: 'adm@adm.com' } });
    if (!user) {
      console.log('User adm@adm.com not found');
      return;
    }

    const workspaceId = user.workspaceId;

    // 1. Garantir que tem um Member
    const member = await prisma.member.upsert({
      where: { userId: user.id },
      update: { role: 'ADMIN', status: 'ACTIVE' },
      create: {
        userId: user.id,
        workspaceId,
        role: 'ADMIN',
        status: 'ACTIVE'
      }
    });
    console.log('Member OK:', member.id);

    // 2. Módulos do Workspace
    const modules = ['conversations', 'contacts', 'groups', 'members', 'extractor', 'whatsapp', 'campaigns', 'chatbot'];
    for (const mod of modules) {
      await prisma.clientModuleConfig.upsert({
        where: { workspaceId_moduleName: { workspaceId, moduleName: mod } },
        update: { enabled: true },
        create: { workspaceId, moduleName: mod, enabled: true }
      });
      
      // 3. Permissões do Role ADMIN
      await prisma.roleModulePermission.upsert({
        where: { workspaceId_role_moduleName: { workspaceId, role: 'ADMIN', moduleName: mod } },
        update: { enabled: true },
        create: { workspaceId, role: 'ADMIN', moduleName: mod, enabled: true }
      });
    }

    console.log('Permissões e módulos do admin corrigidos!');

  } catch (error) {
    console.error('Erro:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixPermissions();
