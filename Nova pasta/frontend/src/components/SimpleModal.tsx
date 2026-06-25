// frontend/src/components/SimpleModal.tsx

import React from "react";

interface SimpleModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * SimpleModal – Modal básico para teste de abrir/fechar
 * -----------------------------------------------------
 * - Renderiza o conteúdo passado em `children`
 * - Exibe fundo semi-transparente ao abrir
 * - Fecha ao clicar no botão "Fechar" ou no fundo escuro
 * - Apenas para teste de usabilidade do modal
 */
export const SimpleModal: React.FC<SimpleModalProps> = ({ open, onClose, children }) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: "rgba(0,0,0,0.5)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 1000,
      }}
    >
      {/* Conteúdo do modal */}
      <div
        onClick={e => e.stopPropagation()} // Evita fechar ao clicar dentro do modal
        style={{
          backgroundColor: "white",
          padding: "20px",
          borderRadius: "8px",
          maxWidth: "400px",
          width: "90%",
          boxShadow: "0 2px 10px rgba(0,0,0,0.3)"
        }}
      >
        {children}
        <button
          onClick={onClose}
          style={{
            marginTop: "15px",
            padding: "8px 16px",
            backgroundColor: "#007bff",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer"
          }}
        >
          Fechar
        </button>
      </div>
    </div>
  );
};
