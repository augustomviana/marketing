// backend/src/utils/deduplicationUtils.js

// Função dummy que só retorna o array sem alteração
export function deduplicateContacts(contactsArray) {
  // Implemente sua lógica real depois
  return contactsArray;
}

// Para grupos, se referenciar deduplicateGroups:
export function deduplicateGroups(groupsArray) {
  return groupsArray;
}
// Stub para parseCsvContacts (export obrigatório para não quebrar)
export function parseCsvContacts(contactsArray) {
  // Retorne string CSV simples só para evitar crash (real pode ser feito depois)
  if (!Array.isArray(contactsArray) || contactsArray.length === 0) return "";
  const header = Object.keys(contactsArray[0]).join(",");
  const rows = contactsArray.map(c => Object.values(c).join(","));
  return [header, ...rows].join("\n");
}