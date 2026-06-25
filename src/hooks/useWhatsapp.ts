// src/hooks/useWhatsapp.ts
import { useContext } from "react";
import { WhatsappContext } from "@/contexts/WhatsappContext";

export function useWhatsapp() {
  const context = useContext(WhatsappContext);
  if (!context) {
    throw new Error("useWhatsapp deve ser usado dentro de WhatsappProvider");
  }
  return context;
}
