// frontend/src/pages/Dashboard/WhatsappStatusContainer.tsx
import React from "react";
//import WhatsappConnectionCard from "@/components/Whatsapp/WhatsappConnectionCard";
import { WhatsappStatusView } from "@/components/Whatsapp/WhatsappStatusView";

/**
 * Usa os MESMOS componentes da página /whatsapp,
 * assim o QR, status e ações ficam idênticos.
 * O <WhatsappBootstrapper /> já está no DashboardPage,
 * então não precisa envolver aqui de novo.
 */
export default function WhatsappStatusContainer() {
  return (
    <div className="flex flex-col gap-6">
      {/* Botão Conectar/Desconectar e seleção de sessão */}
      {/*<WhatsappConnectionCard />*/}

      {/* Status + QR + Histórico (com ações habilitadas) */}
      <WhatsappStatusView disableActions={false} />
    </div>
  );
}
