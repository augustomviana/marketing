// backend/src/scripts/limpezaForcada.js
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function limpezaForcada() {
  try {
    console.log('Deletando ConversationMessage...');
    await prisma.conversationMessage.deleteMany({});
    console.log('Deletando Conversation...');
    await prisma.conversation.deleteMany({});
    console.log('Deletando WhatsappMessage...');
    await prisma.whatsappMessage.deleteMany({});
    console.log('Deletando WhatsappChat...');
    await prisma.whatsappChat.deleteMany({}); // ESSENCIAL!
    console.log('Deletando WhatsappSession...');
    await prisma.whatsappSession.deleteMany({});
    console.log('LIMPEZA TOTAL OK');
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
limpezaForcada();
