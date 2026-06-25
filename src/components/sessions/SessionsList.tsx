/**
 * -------------------------------------------------------------------
 * frontend/src/components/sessions/SessionsList.tsx
 * -------------------------------------------------------------------
 * Componente raiz para listar sessões ativas de WhatsApp
 * - Consome SessionsContext
 * - Suporte a filtros por status
 * - Atualização em tempo real via Socket.IO (já integrada no Provider)
 * -------------------------------------------------------------------
 */

import React, { useContext, useState } from 'react';
import { SessionsContext } from '@/contexts/SessionsContext';
import { SessionItem } from './SessionItem';

type FilterStatus = 'all' | 'ia' | 'human' | 'queue' | 'finished';

export const SessionsList: React.FC = () => {
  // ⚠️ Consome SESSIONS CONTEXT dedicado, não o WhatsappProvider
  const sessionsContext = useContext(SessionsContext);

  if (!sessionsContext) {
    return <p>⚠️ SessionsContext não está disponível. Verifique o Provider no App.</p>;
  }

  const { sessions } = sessionsContext;
  const [filter, setFilter] = useState<FilterStatus>('all');

  // Filtrar sessões por status escolhido
  const filteredSessions = sessions.filter((s) => {
    if (filter === 'all') return true;
    return s.status === filter;
  });

  return (
    <div className="sessions-list-container">
      <div className="sessions-list-header">
        <h2>Sessões Ativas</h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value as FilterStatus)}>
          <option value="all">Todas</option>
          <option value="ia">Atendimento IA</option>
          <option value="human">Atendimento Humano</option>
          <option value="queue">Em Fila</option>
          <option value="finished">Finalizado</option>
        </select>
      </div>

      <div className="sessions-list">
        {filteredSessions.length === 0 && (
          <p>Nenhuma sessão encontrada para este filtro.</p>
        )}

        {filteredSessions.map((session) => (
          <SessionItem key={session.id} session={session} />
        ))}
      </div>
    </div>
  );
};
