/**
 * -------------------------------------------------------------------
 * frontend/src/components/sessions/SessionItem.tsx
 * -------------------------------------------------------------------
 * Card de sessão ativa – visual profissional (Tailwind, sem CSS custom)
 * - Nome/Telefone
 * - Badge IA/Humano
 * - Badge Intenção (cor)
 * - Emoji Sentimento
 * - Score/Prioridade
 * - Status
 * -------------------------------------------------------------------
 */

import React from "react";
import { User, Bot, BadgeCheck } from "lucide-react"; // Ícones opcionais

type Session = {
  id: string;
  contactName: string;
  phoneNumber: string;
  isIA: boolean;
  intent?: string;
  sentiment?: string;
  score?: number;
  status: string;
};

const intentColor = (intent?: string) => {
  if (!intent) return "bg-gray-200 text-gray-700";
  switch (intent.toLowerCase()) {
    case "suporte": return "bg-blue-100 text-blue-800";
    case "vendas": return "bg-green-100 text-green-800";
    case "cancelamento": return "bg-red-100 text-red-800";
    default: return "bg-gray-100 text-gray-700";
  }
};

const sentimentEmoji = (sentiment?: string) => {
  switch (sentiment) {
    case "positivo": return "😊";
    case "negativo": return "😠";
    case "neutro": return "😐";
    default: return "❓";
  }
};

export const SessionItem: React.FC<{ session: Session }> = ({ session }) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 px-4 py-3 bg-white rounded-2xl shadow mb-3 border border-gray-100 hover:shadow-lg transition">
      {/* Esquerda: Nome/Telefone e tipo */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="rounded-full bg-gray-100 p-2">
          {session.isIA ? <Bot className="w-5 h-5 text-violet-600" /> : <User className="w-5 h-5 text-slate-600" />}
        </div>
        <div className="truncate">
          <div className="font-semibold truncate">
            {session.contactName || session.phoneNumber}
          </div>
          <div className="text-xs text-gray-400 truncate">{session.phoneNumber}</div>
        </div>
        <span
          className={`ml-3 inline-flex items-center px-2 py-0.5 rounded-xl text-xs font-bold uppercase ${session.isIA ? "bg-violet-100 text-violet-800" : "bg-slate-200 text-slate-800"}`}
        >
          {session.isIA ? <Bot className="w-3 h-3 mr-1" /> : <User className="w-3 h-3 mr-1" />}
          {session.isIA ? "IA" : "Humano"}
        </span>
      </div>

      {/* Centro: intenção, sentimento, score */}
      <div className="flex items-center gap-2 flex-1 md:justify-center">
        <span
          className={`px-2 py-0.5 rounded-lg text-xs font-medium ${intentColor(session.intent)}`}
        >
          {session.intent || "Sem intenção"}
        </span>
        <span className="ml-2 text-xl" title={session.sentiment || "Sentimento"}>
          {sentimentEmoji(session.sentiment)}
        </span>
        {session.score !== undefined && (
          <span className="ml-2 px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded-lg text-xs font-semibold">
            Prioridade: {session.score}
          </span>
        )}
      </div>

      {/* Direita: status */}
      <div className="flex items-center gap-1 md:justify-end">
        <span className="px-2 py-0.5 rounded-lg bg-gray-100 text-xs text-gray-700 font-medium border border-gray-200">
          Status: {session.status}
        </span>
        {session.status === "finalizado" && (
          <BadgeCheck className="w-4 h-4 text-green-500 ml-1" />
        )}
      </div>
    </div>
  );
};
