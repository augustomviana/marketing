// frontend/src/components/PrivateRoute.tsx

import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface PrivateRouteProps {
  children: React.ReactNode;
  // allowedRoles?: string[];  // <-- Remover este prop, não é mais necessário por enquanto!
}

export default function PrivateRoute({ children }: PrivateRouteProps) {
  const { isAuthenticated, user, loading, mustChangePassword } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="text-center p-4">Carregando sessão...</div>;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (mustChangePassword && location.pathname !== "/alterar-senha") {
    return <Navigate to="/alterar-senha" replace />;
  }

  // ⛔️ REMOVIDA: checagem de role/função.
  // Agora qualquer usuário autenticado acessa a rota privada.

  return <>{children}</>;
}
