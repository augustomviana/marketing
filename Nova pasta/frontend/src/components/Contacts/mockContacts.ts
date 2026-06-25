//mockContacts.ts

const mockContacts = Array.from({ length: 60 }).map((_, i) => ({
  id: (i + 1).toString(),
  name: `Contato ${i + 1}`,
  phone: `+5511000000${(i + 1).toString().padStart(3, "0")}`,
  tags:
    i % 8 === 2
      ? ["Bloqueado"]
      : i % 6 === 0
      ? ["Grupo"]
      : [],
  status: i % 8 === 2 ? "Bloqueado" : "Ativo",
  addedAt: "2025-06-25",
}));
export default mockContacts;
