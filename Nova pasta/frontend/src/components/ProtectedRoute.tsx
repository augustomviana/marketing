// frontend/src/components/ProtectedRoute.tsx

import React from 'react';
import { Navigate } from 'react-router-dom';
import { getToken, getUser } from '../services/authFrontendService';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * Rota protegida: bloqueia acesso se não autenticado
 * e (se aplicável) obriga troca de senha em primeiro acesso.
 * Compatível com módulos legados.
 */
const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const isAuthenticated = getToken();
  const user = getUser();

  // ✅ Mantém compatibilidade com módulos legados: só bloqueia se campo existir
  const mustChangePassword = !!user?.mustChangePassword;

  if (!isAuthenticated) {
    console.warn('Acesso bloqueado: usuário não autenticado.');
    return <Navigate to="/login" replace />;
  }

  // ✅ BLOQUEIO SE O USUÁRIO PRECISA TROCAR A SENHA (fluxo novo)
  if (mustChangePassword) {
    return <Navigate to="/alterar-senha" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
