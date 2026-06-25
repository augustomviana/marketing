/**
 * =============================================================================
 * frontend/src/components/Dashboard/WhatsappStatusCard.tsx
 * -----------------------------------------------------------------------------
 * Componente de apresentação PURO que exibe o status do WhatsApp.
 *
 * - Não busca dados nem dispara efeitos colaterais.
 * - Recebe o status via props e renderiza ícone/cores/texto.
 * - Mantém compatibilidade com códigos/módulos legados.
 *
 * Props:
 * - status: string ('CONECTADO', 'QR CODE', 'QR', 'CONEXÃO PERDIDA', etc.)
 * =============================================================================
 */

import React from "react";
import { Phone, Loader, XCircle, CheckCircle } from "lucide-react";

interface WhatsappStatusCardProps {
  status: string;
}

const WhatsappStatusCard: React.FC<WhatsappStatusCardProps> = ({ status }) => {
  // Normalização defensiva (mantém compatibilidade com valores legados)
  const normalizedStatus = (status || "").toUpperCase();

  // Mapa de apresentação por status (sem alterar lógica de negócio)
  const statusInfo =
    {
      CONECTADO: {
        icon: <CheckCircle className="text-green-500" />,
        text: "WhatsApp conectado",
        color: "text-green-700",
      },
      "QR CODE": {
        icon: <Loader className="animate-spin text-yellow-500" />,
        text: "Aguardando QR Code",
        color: "text-yellow-600",
      },
      QR: {
        icon: <Loader className="animate-spin text-yellow-500" />,
        text: "Aguardando QR Code",
        color: "text-yellow-600",
      },
      "CONEXÃO PERDIDA": {
        icon: <XCircle className="text-red-500" />,
        text: "Desconectado",
        color: "text-red-600",
      },
    }[normalizedStatus] || {
      icon: <XCircle className="text-gray-400" />,
      text: "Status desconhecido",
      color: "text-gray-500",
    };

  return (
    <div className="bg-white rounded-xl shadow p-6 flex items-center gap-4 min-w-[250px]">
      {/* Ícone fixo do “telefone” para contexto visual */}
      <Phone className="text-blue-500 w-7 h-7" />

      {/* Texto do status */}
      <div className="flex-1">
        <div className={`font-semibold ${statusInfo.color}`}>{statusInfo.text}</div>
        <div className="text-xs text-gray-400">Status do WhatsApp</div>
      </div>

      {/* Ícone dinâmico do estado (verde, amarelo, vermelho, etc.) */}
      <div>{statusInfo.icon}</div>
    </div>
  );
};

export default WhatsappStatusCard;
