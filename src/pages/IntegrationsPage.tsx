//frontend/src/pages/IntegrationsPage.tsx

import React from "react";
import { Plug } from "lucide-react";

const IntegrationsPage: React.FC = () => {
  // Mock de integrações
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
        <Plug className="inline-block" /> Integrações
      </h1>
      <div className="bg-white rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Integrações Configuradas</h2>
        <p>Nenhuma integração configurada (mock).</p>
        <button className="mt-4 bg-blue-600 text-white px-4 py-2 rounded">+ Nova Integração</button>
      </div>
    </div>
  );
};

export default IntegrationsPage;
