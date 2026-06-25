// frontend/src/pages/CampaignKanbanWithCalendar.tsx
// =============================================================================
// Página-Wrapper: CampaignKanbanWithCalendar
// - Envolve o Kanban da Campanha com o layout que injeta a sidebar de agenda.
// - Não altera a lógica do seu board; apenas adiciona cabeçalho de conexão
//   e a coluna lateral de calendário.
// - A rota /campaigns/kanban (e /campaigns/:id/kanban) deve renderizar ESTE wrapper.
// =============================================================================

import WithCampaignCalendar from "@/layouts/WithCampaignCalendar";

// Use o seu componente atual da visão por campanha.
// No seu App.tsx ele está importado como "@/pages/campaigns/CampaignKanbanPage".
import CampaignKanbanPage from "@/pages/campaigns/CampaignKanbanPage";

export default function CampaignKanbanWithCalendar() {
  return (
    <WithCampaignCalendar>
      <CampaignKanbanPage />
    </WithCampaignCalendar>
  );
}
