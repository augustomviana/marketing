// frontend/src/pages/campaigns/GlobalKanbanPage.tsx

/**
 * DEBUG ABSOLUTO – Kanban Geral RAW do Backend
 * --------------------------------------------
 * Use esta página só para diagnóstico.
 * Renderiza tudo o que vier do backend cru na tela.
 * Não faz UX, nem tratamento. Só escancara o JSON e percorre as estruturas.
 */

import React, { useEffect } from "react";
import { useCampaigns } from "@/contexts/CampaignsProvider";

export default function GlobalKanbanPage() {
  const { state, refetchKanbanGeral, kanbanGeralFilters } = useCampaigns();

  // Sempre refaz fetch dos dados quando filtros mudam
  useEffect(() => {
    refetchKanbanGeral(kanbanGeralFilters);
    // eslint-disable-next-line
  }, [kanbanGeralFilters]);

  const kanbanGeral = state.kanbanGeral || {};

  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ fontWeight: "bold", fontSize: 20, marginBottom: 8 }}>
        Kanban Geral – DEBUG RAW
      </h2>

      {/* Mostra o JSON bruto */}
      <div style={{ background: "#fee2e2", padding: 12, borderRadius: 8, marginBottom: 24, fontSize: 12 }}>
        <b>kanbanGeral do backend:</b>
        <pre style={{ maxHeight: 400, overflow: "auto" }}>{JSON.stringify(kanbanGeral, null, 2)}</pre>
      </div>

      {/* Diagnóstico por campanha */}
      {Object.entries(kanbanGeral).length === 0 && (
        <div style={{ color: "red" }}>
          Nenhuma campanha retornada do backend. Verifique se há dados no banco, se a consulta está correta ou se há erro de autenticação!
        </div>
      )}

      {Object.entries(kanbanGeral).map(([campanhaNome, statusObj]) => (
        <div key={campanhaNome} style={{ marginBottom: 16 }}>
          <h3 style={{ color: "#1e293b", fontWeight: "bold" }}>{campanhaNome}</h3>
          <pre style={{ fontSize: 11, background: "#f8fafc", padding: 8 }}>
            {JSON.stringify(statusObj, null, 2)}
          </pre>
          {Object.entries(statusObj || {}).map(([status, leads]) => (
            <div key={status} style={{ marginLeft: 24, marginBottom: 6 }}>
              <strong>{status}:</strong>
              <ul style={{ fontSize: 13, marginLeft: 18 }}>
                {Array.isArray(leads) && leads.length > 0
                  ? leads.map((lead: any) =>
                      <li key={lead.id || Math.random()}>
                        {lead.nome || "Sem nome"} &nbsp;
                        <span style={{ color: "#64748b" }}>
                          [{lead.whatsapp || "Sem WhatsApp"}]
                        </span>
                      </li>
                    )
                  : <li><i>Sem leads</i></li>
                }
              </ul>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Atenção: Esta página NÃO deve ser usada em produção.
 * Ela serve apenas para mostrar tudo do backend cru, sem tratamento.
 * 
 * Remova após debugar.
 */
