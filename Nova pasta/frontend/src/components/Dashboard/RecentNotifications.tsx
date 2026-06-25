/**
 * =============================================================================
 * frontend/src/pages/Dashboard/RecentNotifications.tsx
 * -----------------------------------------------------------------------------
 * Componente de apresentação puro para a lista de notificações recentes.
 *
 * Props:
 * - notifications: array de objetos { message, timestamp }
 *
 * Sem dados hard-coded. Totalmente dinâmico.
 * =============================================================================
 */

import React from "react";

interface Notification {
  message: string;
  timestamp: string;
}

interface RecentNotificationsProps {
  notifications: Notification[];
}

const RecentNotifications: React.FC<RecentNotificationsProps> = ({ notifications }) => {
  return (
    <div className="bg-white rounded-xl shadow p-6 min-w-[240px]">
      <div className="font-bold text-lg mb-2">Notificações Recentes</div>
      {notifications.length === 0 ? (
        <div className="text-gray-400 text-sm">Nenhuma notificação recente.</div>
      ) : (
        <ul className="divide-y">
          {notifications.map((n, idx) => (
            <li key={idx} className="py-1 text-sm">
              <span className="block">{n.message}</span>
              <span className="text-xs text-gray-400">{n.timestamp}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default RecentNotifications;
