// backend/src/utils/validationUtils.js

// Para contatos
export function validateContactData(data) {
  // Retorne {valid: true} se OK, ou {valid: false, error: 'msg'}
  if (!data || !data.name || !data.phoneNumber) {
    return { valid: false, error: "Nome e telefone são obrigatórios" };
  }
  return { valid: true };
}

export function validateImportData(dataArray) {
  if (!Array.isArray(dataArray) || dataArray.length === 0) {
    return { valid: false, error: "Array de contatos vazio ou inválido" };
  }
  return { valid: true };
}

// Para grupos (stub)
export function validateGroupData(data) {
  if (!data || !data.name) {
    return { valid: false, error: "Nome do grupo é obrigatório" };
  }
  return { valid: true };
}

// Utilitário para filtros (pode ser expandido depois)
export function buildContactFilters(filters) {
  return filters; // stub
}

export function buildGroupFilters(filters) {
  return filters; // stub
}
