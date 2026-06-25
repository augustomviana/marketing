// frontend/src/components/calendar/CampaignCalendarSidebar.tsx
/**
 * =============================================================================
 * Componente: CampaignCalendarSidebar
 * -----------------------------------------------------------------------------
 * OBJETIVO
 * - Exibir, na página "Visão da Campanha", um painel de agenda no estilo
 *   Google Calendar com mini-mês + lista de compromissos do dia.
 *
 * NOVIDADE (sem alterar a lógica/funções legadas):
 * - O componente funciona em DOIS MODOS:
 *   1) INLINE (fixo na direita em telas >= lg) — comportamento original.
 *   2) OVERLAY (abre/fecha por cima da página) — quando receber `open`/`onClose`.
 *
 * - Feedback profissional / sincronização:
 *   • Ouve o evento global `calendar:refresh` para recarregar os dados
 *     (disparado quando um follow-up é salvo no modal do lead).
 *   • Mostra também um bloco “Próximos 7 agendamentos” abaixo do mini-mês.
 *   • Botão "Desconectar" estilizado, chamando o endpoint
 *     DELETE /api/google/oauth/disconnect (via serviço googleCalendarApi.ts).
 *     Em caso de sucesso, faz fallback visual imediato e dispara refresh global.
 *
 * CONTROLE DE DATA (controlado vs. descontrolado)
 * - Se `selectedDate` (YYYY-MM-DD) for fornecida, usamos o valor como fonte
 *   de verdade (controlado). Ao trocar o dia, chamamos `onChangeDate`.
 * - Se NÃO for fornecida, o componente mantém um estado interno de data.
 *
 * DEPENDÊNCIAS
 * - date-fns (+ locale ptBR)
 * - fetchDayAgenda(dateISO: string) e listNext() do serviço googleCalendarApi.ts
 * - useGoogleCalendarConnection (status/loading/connect)
 *
 * NOTA
 * - Não altera o Sidebar institucional de navegação. Este é um "sidebar de conteúdo".
 * =============================================================================
 */

import { useEffect, useMemo, useState } from "react";
import {
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  isSameMonth,
  format,
  parseISO,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { fetchDayAgenda, listNext, disconnectGoogle } from "@/services/googleCalendarApi";
import { useGoogleCalendarConnection } from "@/hooks/useGoogleCalendarConnection";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { toast } from "react-hot-toast";

/** Largura fixa para combinar com o grid da página (modo inline) */
const SIDEBAR_WIDTH = 260;

/** Props opcionais para habilitar o modo overlay (caso desejado) */
type Props = {
  /** Quando definido, ativa o modo OVERLAY. `true` exibe; `false` oculta. */
  open?: boolean;
  /** Fecha o overlay (clicar no backdrop/fechar). Ignorado no modo inline. */
  onClose?: () => void;
  /** Data selecionada "YYYY-MM-DD" (controlado). Se não passar, operamos interno. */
  selectedDate?: string;
  /** Callback quando o usuário troca a data (somente para avisar o pai). */
  onChangeDate?: (dateYYYYMMDD: string) => void;
};

export default function CampaignCalendarSidebar({
  open,
  onClose,
  selectedDate,
  onChangeDate,
}: Props) {
  // Status de conexão com Google (per-user OAuth)
  const { status, loading: authLoading, connect } = useGoogleCalendarConnection();

  // Fallback de desconexão local (para refletir imediatamente sem depender do hook)
  const [forcedDisconnected, setForcedDisconnected] = useState(false);
  const isConnected = !!status?.connected && !forcedDisconnected;

  // =========================
  // Estado de navegação do calendário
  // =========================
  const [month, setMonth] = useState(new Date()); // mês em foco

  // Suporte a "controlado vs. descontrolado" para a data selecionada.
  const [selectedInternal, setSelectedInternal] = useState<Date>(new Date());

  // Data "efetiva" (Date) usada pelo calendário/lista
  const selectedDateObj = useMemo<Date>(() => {
    if (selectedDate) {
      try {
        return parseISO(`${selectedDate}T00:00:00`);
      } catch {
        return new Date();
      }
    }
    return selectedInternal;
  }, [selectedDate, selectedInternal]);

  // Eventos do dia e próximos 7
  const [events, setEvents] = useState<any[]>([]);
  const [nextItems, setNextItems] = useState<any[]>([]);

  // =========================
  // Grade de dias do mini-mês (semana iniciando na segunda-feira)
  // =========================
  const days = useMemo(() => {
    const start = startOfMonth(month);
    const end = endOfMonth(month);
    const leading = Array((getDay(start) + 6) % 7).fill(null); // espaços em branco antes do dia 1
    const range = eachDayOfInterval({ start, end });
    return [...leading, ...range];
  }, [month]);

  // =========================
  // Loaders
  // =========================
  async function loadDay(d: Date) {
    const dateISO = format(d, "yyyy-MM-dd");
    const rows = await fetchDayAgenda(dateISO);
    setEvents(rows || []);
  }

  async function loadNext() {
    const resp = await listNext().catch(() => null);
    const items = resp?.items ?? [];
    // Ordena por início (asc) e limita a 7
    items.sort((a: any, b: any) => new Date(a.start).getTime() - new Date(b.start).getTime());
    setNextItems(items.slice(0, 7));
  }

  // Carrega dia + próximos quando conectado / troca de dia
  useEffect(() => {
    if (isConnected) {
      void loadDay(selectedDateObj);
      void loadNext();
    } else {
      setEvents([]);
      setNextItems([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDateObj, isConnected]);

  // ✅ Ouve evento global disparado pelo modal do Lead para recarregar dados
  useEffect(() => {
    function onCalendarRefresh() {
      if (!isConnected) return;
      void loadDay(selectedDateObj);
      void loadNext();
    }
    window.addEventListener("calendar:refresh", onCalendarRefresh as EventListener);
    return () => window.removeEventListener("calendar:refresh", onCalendarRefresh as EventListener);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, selectedDateObj]);

  // =========================
  // Handlers
  // =========================
  function handleSelectDay(d: Date) {
    if (onChangeDate) onChangeDate(format(d, "yyyy-MM-dd")); // controlado
    if (selectedDate === undefined) setSelectedInternal(d);   // descontrolado
  }

  async function handleDisconnect() {
    try {
      await disconnectGoogle(); // DELETE /api/google/oauth/disconnect
      setForcedDisconnected(true); // feedback visual imediato
      toast.success("Conta Google desconectada.");
      // avisa outras áreas a revalidarem
      window.dispatchEvent(new Event("calendar:refresh"));
    } catch (err: any) {
      toast.error(`Falha ao desconectar: ${err?.message || "erro inesperado"}`);
    }
  }

  // =========================
  // Estados de carregamento/CTA de conexão
  // =========================
  if (authLoading) {
    if (typeof open !== "undefined") return null; // overlay: não renderiza durante loading
    return <aside className="hidden lg:block" style={{ width: SIDEBAR_WIDTH }} />; // inline: reserva espaço
  }

  // =========================
  // Conteúdo central (reaproveitado nos dois modos)
  // =========================
  function renderContent() {
    if (!isConnected) {
      // Estado desconectado: CTA para conectar Google
      return (
        <div className="rounded-xl border p-4 bg-white">
          <div className="text-sm mb-2">
            Conecte seu Google Calendar para ver sua agenda.
          </div>
          <Button size="sm" onClick={connect}>
            Conectar Google
          </Button>
        </div>
      );
    }

    // Estado conectado: mini-mês + compromissos do dia + próximos 7
    return (
      <div className="rounded-xl border p-3 bg-white">
        {/* Cabeçalho: navegação de mês (sem botão desconectar aqui) */}
        <div className="flex items-center justify-between">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setMonth(subMonths(month, 1))}
            title="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="text-sm font-semibold">
            {format(month, "MMMM yyyy", { locale: ptBR })}
          </div>

          <Button
            size="icon"
            variant="ghost"
            onClick={() => setMonth(addMonths(month, 1))}
            title="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Cabeçalhos dos dias (S T Q Q S S D) → (Seg..Dom) compactado */}
        <div className="mt-2 grid grid-cols-7 gap-1 text-[11px] text-muted-foreground">
          {["S", "T", "Q", "Q", "S", "S", "D"].map((w) => (
            <div key={w} className="text-center">
              {w}
            </div>
          ))}
        </div>

        {/* Grade do mês */}
        <div className="mt-1 grid grid-cols-7 gap-1">
          {days.map((d, idx) => {
            if (!d) return <div key={`empty-${idx}`} />;

            const isSel =
              format(d, "yyyy-MM-dd") === format(selectedDateObj, "yyyy-MM-dd");
            const inMonth = isSameMonth(d, month);

            return (
              <button
                key={d.toISOString()}
                onClick={() => handleSelectDay(d)}
                className={[
                  "h-8 rounded text-xs w-full",
                  isSel
                    ? "bg-blue-600 text-white"
                    : inMonth
                    ? "hover:bg-gray-100"
                    : "text-gray-300 hover:bg-gray-50",
                ].join(" ")}
                title={format(d, "dd 'de' MMMM, yyyy", { locale: ptBR })}
              >
                {format(d, "d")}
              </button>
            );
          })}
        </div>

        {/* Lista de compromissos do dia selecionado */}
        <div className="mt-3 text-xs font-semibold">Compromissos do dia</div>
        <div className="mt-1 space-y-2">
          {events.length === 0 && (
            <div className="text-xs text-muted-foreground">
              Nenhum compromisso.
            </div>
          )}

          {events.map((ev: any) => (
            <div key={ev.id} className="rounded border p-2">
              <div className="text-xs font-medium">
                {ev.summary || "Sem título"}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {new Date(ev.start).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {" — "}
                {new Date(ev.end).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>

              {/* Deep-link para editar/ver no Google Calendar (se backend mandar htmlLink) */}
              {ev.htmlLink && (
                <a
                  href={ev.htmlLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] mt-1"
                >
                  <ExternalLink className="h-3 w-3" /> Abrir no Google
                </a>
              )}
            </div>
          ))}
        </div>

        {/* =================== NOVO: Próximos 7 agendamentos =================== */}
        <div className="mt-4 pt-3 border-t">
          <div className="text-xs font-semibold mb-2">Próximos 7 agendamentos</div>
          {nextItems.length === 0 ? (
            <div className="text-xs text-muted-foreground">Nenhum agendamento futuro.</div>
          ) : (
            <div className="space-y-2">
              {nextItems.map((ev: any) => (
                <div key={ev.id} className="rounded border p-2">
                  <div className="text-xs font-medium truncate">
                    {ev.summary || "Sem título"}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {new Date(ev.start).toLocaleDateString("pt-BR", {
                      weekday: "short",
                      day: "2-digit",
                      month: "2-digit",
                    })}{" "}
                    •{" "}
                    {new Date(ev.start).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {" — "}
                    {new Date(ev.end).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                  {ev.htmlLink && (
                    <a
                      href={ev.htmlLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] mt-1"
                    >
                      <ExternalLink className="h-3 w-3" /> Abrir no Google
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================
  // RENDERIZAÇÃO POR MODO
  // =========================
  if (typeof open !== "undefined") {
    if (!open) return null; // overlay fechado → não renderiza

    return (
      <>
        {/* Backdrop (click fecha) */}
        <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />

        {/* Painel lateral à direita */}
        <div className="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white shadow-xl z-50 flex flex-col">
          {/* Cabeçalho do painel com Desconectar + Fechar */}
          <div className="p-3 border-b flex items-center justify-between">
  <div className="text-sm font-semibold">Agenda do dia</div>
  <div className="flex items-center gap-2">
    {isConnected && (
      <Button
        size="sm"
        className="bg-red-500 hover:bg-red-600 text-white"
        onClick={handleDisconnect}
      >
        Desconectar
      </Button>
    )}
    <Button
      size="sm"
      variant="secondary"
      onClick={onClose}
      aria-label="Fechar"
    >
      Fechar
    </Button>
  </div>
</div>


          {/* Corpo com o mesmo conteúdo do modo inline */}
          <div className="p-3 overflow-y-auto flex-1">{renderContent()}</div>
        </div>
      </>
    );
  }

  // MODO INLINE (comportamento original) — fica fixo na grade da página em >= lg
  return (
    <aside className="hidden lg:block" style={{ width: SIDEBAR_WIDTH }}>
      {renderContent()}
    </aside>
  );
}
