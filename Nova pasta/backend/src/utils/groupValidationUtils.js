// backend/src/utils/groupValidationUtils.js

export function validateGroupData(data) {
  if (!data || !data.name) {
    return { valid: false, error: "Nome do grupo é obrigatório" };
  }
  // Adicione outras validações de campos se necessário
  return { valid: true };
}

// Para validação de importação em massa de grupos
export function validateImportGroupData(groups) {
  if (!Array.isArray(groups) || groups.length === 0) {
    return { valid: false, error: "Array de grupos vazio ou inválido" };
  }
  for (const group of groups) {
    if (!group.name) {
      return { valid: false, error: "Todos os grupos devem ter nome." };
    }
  }
  return { valid: true };
}
