/**
 * frontend/src/services/memberService.ts – Serviço de Integração REST para Módulo Membros
 * ------------------------------------------------------------------------
 * Este módulo encapsula todas as chamadas HTTP para interagir com o backend
 * relacionado ao gerenciamento de membros.
 * 
 * Endpoints:
 * - GET    /api/members                 → listar membros
 * - PATCH  /api/members/:userId         → atualizar role ou status
 * - DELETE /api/members/:userId         → remover membro (ADMIN)
 * - POST   /api/members                 → criar novo membro direto (ADMIN)
 * - POST   /api/members/invite          → convidar novo membro (opcional futuro)
 * - POST   /api/members/accept          → aceitar convite (usuário convidado)
 */

import api from "@/services/api";

const MEMBERS_ENDPOINT = `/api/members`;

export async function getMembers() {
  const { data } = await api.get(MEMBERS_ENDPOINT);
  return Array.isArray(data?.members)
    ? data.members
    : Array.isArray(data?.data)
    ? data.data
    : Array.isArray(data)
    ? data
    : [];
}

export async function updateMember(
  userId: string,
  payload: { role?: string; status?: string }
) {
  const { data } = await api.patch(`${MEMBERS_ENDPOINT}/${userId}`, payload);
  return data;
}

export async function inviteMember(email: string, role: string) {
  const { data } = await api.post(`${MEMBERS_ENDPOINT}/invite`, { email, role });
  return data;
}

export async function acceptInvitation() {
  const { data } = await api.post(`${MEMBERS_ENDPOINT}/accept`);
  return data;
}

export async function deleteMember(userId: string) {
  const { data } = await api.delete(`${MEMBERS_ENDPOINT}/${userId}`);
  return data;
}

export async function createMember(payload: {
  name: string;
  email: string;
  password: string;
  role: string;
  status: string;
}) {
  const { data } = await api.post(MEMBERS_ENDPOINT, payload);
  return data;
}

export async function getCurrentMember() {
  const { data } = await api.get(`${MEMBERS_ENDPOINT}/me`);
  return data;
}


