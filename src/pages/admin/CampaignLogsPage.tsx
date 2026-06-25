// src/pages/admin/CampaignLogsPage.tsx

/**
 * CampaignLogsPage – Painel de Logs/Auditoria de Campanhas
 * ----------------------------------------------------------------------------
 * Função:
 * - Exibe todas as ações críticas do backend registradas via campaignLog.
 * - Acesso restrito: normalmente apenas admin/monitor.
 * - Consome contexto CampaignsProvider para estado e ações.
 *
 * Características:
 * - Carrega logs na montagem do componente.
 * - Mostra loading, estado vazio e tabela de logs.
 * - Inclui scroll vertical (overflow-auto) para tabelas longas.
 * - Inclui colunas: Campanha, Lead, Ação, Usuário, Data/Hora, Payload.
 *
 * Observação:
 * - Requer que o usuário esteja autenticado (token JWT válido).
 * - O contexto CampaignsProvider deve garantir inclusão do header Authorization.
 */

import React, { useEffect } from "react";
import { useCampaigns } from "@/contexts/CampaignsProvider";
import { getToken } from "@/services/authFrontendService";

/**
 * CampaignLogsPage – Página principal do painel de auditoria de campanhas.
 */
export default function CampaignLogsPage() {
  const { state, fetchLogs } = useCampaigns();

  // Carrega logs ao abrir a página
  useEffect(() => {
    const token = getToken();
    if (!token) {
      console.warn("⚠️ Sem token JWT – não é possível buscar logs protegidos.");
      return;
    }

    // Chama fetchLogs passando token
    fetchLogs(token);
  }, [fetchLogs]);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Logs de Auditoria das Campanhas</h1>

      {state.logsLoading ? (
        <div className="text-gray-500 italic">Carregando logs...</div>
      ) : state.logs.length === 0 ? (
        <div className="text-gray-500">Nenhum log encontrado.</div>
      ) : (
        <div className="overflow-auto max-h-[80vh] border rounded shadow">
          <table className="min-w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-200">
                <th className="p-2 border">#</th>
                <th className="p-2 border">Campanha</th>
                <th className="p-2 border">Lead</th>
                <th className="p-2 border">Ação</th>
                <th className="p-2 border">Usuário</th>
                <th className="p-2 border">Data/Hora</th>
                <th className="p-2 border">Payload</th>
              </tr>
            </thead>
            <tbody>
              {state.logs.map((log) => (
                <tr key={log.id} className="border-b hover:bg-gray-50">
                  <td className="p-2 border">{log.id}</td>
                  <td className="p-2 border">{log.campaign_id}</td>
                  <td className="p-2 border">{log.lead_id || "-"}</td>
                  <td className="p-2 border font-mono">{log.action}</td>
                  <td className="p-2 border">{log.user_id || "N/A"}</td>
                  <td className="p-2 border">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td
                    className="p-2 border font-mono max-w-xs truncate"
                    title={JSON.stringify(log.payload)}
                  >
                    {typeof log.payload === "object"
                      ? JSON.stringify(log.payload)
                      : log.payload}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
