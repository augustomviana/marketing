// frontend/src/components/Contacts/KpiCards.tsx

import React from "react";

interface Props {
  total: number;
  grupos: number;
  bloqueados: number;
  novos7d: number;
}

const cardConfig = [
  { label: "Total de Contatos", key: "total" },
  { label: "Grupos", key: "grupos" },
  { label: "Bloqueados", key: "bloqueados" },
  { label: "Novos (7 dias)", key: "novos7d" },
] as const;

const KpiCards: React.FC<Props> = (props) => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
    {cardConfig.map(({ label, key }) => (
      <div
        key={key}
        className="bg-white p-4 rounded-xl shadow flex flex-col items-center border border-neutral-100"
      >
        <div className="text-xs text-neutral-400 mb-1">{label}</div>
        <div className="font-extrabold text-2xl tabular-nums text-blue-700">
          {Number(props[key]).toLocaleString()}
        </div>
      </div>
    ))}
  </div>
);

export default KpiCards;
