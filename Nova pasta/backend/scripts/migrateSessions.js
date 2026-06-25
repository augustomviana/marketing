const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function migrate() {
  const userId = 'SYSTEM_USER_ID'; // ajuste para seu sistema real
  const sessionsDir = path.resolve(__dirname, '../.wwebjs_auth/sessions');

  if (!fs.existsSync(sessionsDir)) {
    console.error('❌ Diretório de sessões não encontrado:', sessionsDir);
    process.exit(1);
  }

  const files = fs.readdirSync(sessionsDir);
  if (!files.length) {
    console.log('⚠️ Nenhuma sessão encontrada para migrar.');
    process.exit(0);
  }

  for (const file of files) {
    if (!file.endsWith('.json')) continue;

    const filePath = path.join(sessionsDir, file);
    const sessionData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

    // Cria ou atualiza no banco
    const record = await prisma.whatsappSession.create({
      data: {
        userId,
        sessionData,
        status: 'CONNECTED',
        valid: true
      }
    });

    console.log(`✅ Migrada sessão: ${record.id} (${file})`);
  }

  console.log('✅ Migração concluída com sucesso.');
}

migrate().catch((err) => {
  console.error('❌ Erro ao migrar sessões:', err);
});

