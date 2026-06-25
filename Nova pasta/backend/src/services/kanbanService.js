//backend/src/services/kanbanService.js

import { prisma } from '../prisma.js';


export async function getAllCards() {
  return prisma.kanbanCard.findMany();
}

export async function createCard(data) {
  return prisma.kanbanCard.create({ data });
}

export async function updateCard(id, data) {
  return prisma.kanbanCard.update({ where: { id }, data });
}

export async function deleteCard(id) {
  return prisma.kanbanCard.delete({ where: { id } });
}

