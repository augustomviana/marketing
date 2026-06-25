// frontend/src/layouts/WithCampaignCalendar.tsx
/**
 * =============================================================================
 * Layout: WithCampaignCalendar
 * -----------------------------------------------------------------------------
 * Versão “clean”: remove o cabeçalho de conexão e a sidebar fixa.
 * Mantém apenas o conteúdo (children). A agenda será aberta apenas
 * pelo botão “Agenda do dia” (modo overlay na página).
 * =============================================================================
 */

import { PropsWithChildren } from "react";

export default function WithCampaignCalendar({ children }: PropsWithChildren) {
  return <div className="w-full">{children}</div>;
}
