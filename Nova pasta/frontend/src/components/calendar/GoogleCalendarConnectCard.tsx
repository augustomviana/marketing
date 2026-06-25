// frontend/src/components/calendar/GoogleCalendarConnectCard.tsx
/**
 * =============================================================================
 * GoogleCalendarConnectCard
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Exibir um card de "Conectar Google Calendar" dentro da Agenda do Dia
 *   caso o usuário ainda não tenha autorizado a integração.
 *
 * COMO FUNCIONA:
 * - Mostra status de conexão (conectado ou não).
 * - Botão "Conectar Google Calendar" dispara fluxo OAuth via backend.
 * - Backend exige JWT -> fetch com headers Authorization.
 *
 * USO:
 * - Importar em AgendaDoDia.tsx:
 *   { !isConnected && <GoogleCalendarConnectCard /> }
 * =============================================================================
 */

import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function GoogleCalendarConnectCard() {
  const [loading, setLoading] = useState(false);

  const handleConnect = async () => {
    try {
      setLoading(true);
      // Chama backend que retorna URL do Google OAuth já com redirect correto
      const res = await fetch("/api/google/oauth/connect", {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`, // JWT
        },
      });

      if (!res.ok) throw new Error("Falha ao iniciar conexão");

      const { url } = await res.json();
      // Redireciona para o Google OAuth
      window.location.href = url;
    } catch (err) {
      console.error("[GoogleCalendarConnectCard] Erro:", err);
      alert("Não foi possível iniciar a conexão com o Google Calendar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full p-6 text-center bg-white shadow-md rounded-2xl border">
      <CardContent className="flex flex-col items-center gap-4">
        <h2 className="text-lg font-semibold text-gray-800">
          Nenhuma conta Google conectada
        </h2>
        <p className="text-sm text-gray-500">
          Conecte sua conta para agendar e visualizar follow-ups na Agenda do Dia.
        </p>
        <Button onClick={handleConnect} disabled={loading}>
          {loading ? "Conectando..." : "Conectar Google Calendar"}
        </Button>
      </CardContent>
    </Card>
  );
}
