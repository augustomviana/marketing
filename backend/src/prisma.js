// backend/src/prisma.js
console.log('[PRISMA] prisma.js carregado!');

import { PrismaClient } from '@prisma/client';

// Use sempre globalThis (compatível tanto em CommonJS quanto em ESM)
let prisma;

if (process.env.NODE_ENV === 'production') {
  prisma = new PrismaClient();
} else {
  // Em desenvolvimento, reutilize a instância se já existir
  if (!globalThis.prisma) {
    globalThis.prisma = new PrismaClient();
  }
  prisma = globalThis.prisma;
}

export { prisma };
