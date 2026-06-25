// frontend/src/components/campaigns/SessionExpiredModal.tsx

/**
 * SessionExpiredModal – Modal de Sessão Expirada/Inválida (Isolado p/ Campanhas)
 * -------------------------------------------------------------------------------
 * Função:
 *   - Exibe aviso claro e bloqueante quando a sessão do usuário expira ou o token se torna inválido,
 *     sem afetar o fluxo global do app ou módulos legados.
 *   - Usuário deve relogar. Ao fechar o modal, redireciona para login (/login).
 * Uso:
 *   - Plugar no layout/página de campanhas, exibindo quando detectar erro 401/403 nas chamadas Campaigns.
 * Observação:
 *   - Não altera nem interfere em AuthContext.tsx global.
 *   - Pronto para internacionalização e expansão.
 */

import React from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface SessionExpiredModalProps {
  open: boolean;
  onClose?: () => void;
}

const SessionExpiredModal: React.FC<SessionExpiredModalProps> = ({ open, onClose }) => {
  const navigate = useNavigate();

  function handleRelogin() {
    if (onClose) onClose();
    // Limpa localStorage/sessionStorage se desejar reforçar logout
    localStorage.removeItem("jwtToken");
    localStorage.removeItem("userData");
    // Redireciona para login
    navigate("/login");
  }

  return (
    <Dialog open={open}>
      <DialogContent className="max-w-md w-full">
        <DialogTitle>Sessão Expirada</DialogTitle>
        <div className="text-gray-700 my-3">
          Sua sessão expirou ou está inválida. Por segurança, faça login novamente para continuar.
        </div>
        <div className="flex justify-end">
          <Button variant="destructive" onClick={handleRelogin}>
            Ir para Login
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SessionExpiredModal;
