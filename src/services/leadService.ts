//frontend/src/services/leadService.ts

// ============================================================================
// ✅ Serviço: importLeadsCsv
// ----------------------------------------------------------------------------
// Objetivo:
// - Enviar arquivo CSV via FormData para o backend.
// - Incluir o campaignId no corpo.
// - Adicionar cabeçalho de autenticação JWT.
// - Retornar o resumo da importação (total, erros, sucesso).
// ============================================================================

export async function importLeadsCsv(file: File, campaignId: string) {
  const formData = new FormData();
  formData.append("file", file);               // Campo esperado pelo multer
  formData.append("campaignId", campaignId);   // Passado ao controller

  // ✅ Recupera o token JWT do localStorage (compatível com chave 'jwtToken' usada no sistema)
  const token = localStorage.getItem("jwtToken");

  const response = await fetch("/api/leads/import-csv", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`, // ✅ Envia o token no cabeçalho Authorization
    },
    body: formData,
  });

  if (!response.ok) {
    // ❌ Retorna o erro detalhado para o toast ou log
    const error = await response.json();
    throw new Error(JSON.stringify(error));
  }

  // ✅ Retorna o resumo da importação (total, imported, errors[])
  return await response.json();
}
