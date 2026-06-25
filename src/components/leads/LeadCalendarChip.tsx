// frontend/src/components/leads/LeadCalendarChip.tsx
/**
 * =============================================================================
 * LeadCalendarChip
 * -----------------------------------------------------------------------------
 * OBJETIVO
 * - Renderizar um chip/ícone 📆 dentro do card do Lead.
 * - Cinza quando sem evento; colorido quando já agendado.
 * - (legado) Ao clicar, abre o modal de agendar/editar (LeadFollowupModal).
 *
 * [ATUALIZAÇÕES]
 * - ÍCONE-ONLY: remove qualquer texto visível ("Agendar"), mantendo acessibilidade
 *   via `title` e `aria-label`.
 * - Prop `disablePopup` (default: **true**):
 *   • Quando `true`, o chip NÃO abre modal próprio (útil quando o formulário
 *     já está embutido no LeadDetailsModal para evitar "segundo modal").
 *   • Quando `false`, o clique abre o modal legado LeadFollowupModal.
 * - Tolerância ao retorno de `fetchLeadEvent`:
 *   • Aceita tanto `{ event: {...} }` quanto o próprio objeto do evento.
 * - Manutenção da lógica e módulos legados.
 *
 * [NOVO – 2025-08]
 * - Prop `highlight?: boolean` para permitir que o *caller* (ex.: KanbanBoard)
 *   force a coloração verde do ícone quando detectar agendamento por outras
 *   fontes (flags, tags, etc.). O `highlight` prevalece sobre o estado interno.
 * - Prop `className?: string` para permitir estilização externa adicional.
 *
 * DEPENDÊNCIAS
 * - services/googleCalendarApi:
 *   - fetchLeadEvent(leadId)
 * - LeadFollowupModal (criar/editar) — somente quando disablePopup = false
 * =============================================================================
 */
import { useEffect, useMemo, useState } from "react";
import { Calendar } from "lucide-react";
import { fetchLeadEvent } from "@/services/googleCalendarApi";
import { LeadFollowupModal } from "./LeadFollowupModal";

type LeadLite = {
  id: number | string;
  nome?: string;
  name?: string;
  email?: string;
};

type CalendarEvent = {
  googleEventId?: string;
  startUtc?: string;
  endUtc?: string;
  title?: string;
  notes?: string;
  meetLink?: string;
  [k: string]: any;
};

export default function LeadCalendarChip({
  lead,
  disablePopup = true,
  onEventChange,
  /** Quando true, força o ícone verde (útil no Kanban). */
  highlight,
  /** Classes externas opcionais para o botão/ícone. */
  className,
}: {
  /** Lead mínimo para identificação e rótulos */
  lead: LeadLite;
  /** Quando true, NÃO renderiza/abre o modal interno. */
  disablePopup?: boolean;
  /** Callback opcional para informar alterações no evento (ex.: sincronizar inline). */
  onEventChange?: (ev: CalendarEvent | null) => void;
  /** Força a coloração verde do ícone (pré-determinado externamente). */
  highlight?: boolean;
  /** Classes utilitárias externas. */
  className?: string;
}) {
  const [loading, setLoading] = useState<boolean>(false);
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [open, setOpen] = useState<boolean>(false);

  const leadName = lead.name || lead.nome || "Lead";

  // -----------------------------------------------------------------------------
  // Carga inicial silenciosa do evento (idempotente e tolerante a tipos)
  // -----------------------------------------------------------------------------
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const leadIdNum = Number(lead.id);
        const fetched = await fetchLeadEvent(
          Number.isFinite(leadIdNum) ? leadIdNum : (lead.id as any)
        );
        // Tolerante a { event: {...} } OU {...}
        const ev: CalendarEvent | null = (fetched?.event ?? fetched) || null;
        if (mounted) setEvent(ev);
      } catch {
        if (mounted) setEvent(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [lead.id]);

  // Verdadeiro se houver evento salvo no Calendar
  const isActiveInternal = Boolean(event?.googleEventId || event?.startUtc);
  // `highlight` prevalece sobre o estado interno
  const isActive = Boolean(highlight || isActiveInternal);

  const startLabel = useMemo(() => {
    if (!event?.startUtc) return "";
    try {
      const d = new Date(event.startUtc);
      // exemplo: "seg • 14:30"
      return d.toLocaleString("pt-BR", {
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  }, [event?.startUtc]);

  const colorClasses = isActive
    ? "text-emerald-600 hover:text-emerald-700"
    : "text-gray-500 hover:text-gray-600";

  const handleClick = () => {
    if (disablePopup) {
      // Modo "silencioso": não abre modal próprio.
      return;
    }
    setOpen(true);
  };

  const handleSaved = (ev: CalendarEvent) => {
    setEvent(ev);
    onEventChange?.(ev);
    // Fecha o modal somente quando ele existe (disablePopup = false)
    if (!disablePopup) setOpen(false);

    // Opcional: dispara evento global para telas que escutam (Kanban já trata).
    try {
      window.dispatchEvent(
        new CustomEvent("lead-followup:created", { detail: { leadId: lead.id, event: ev } })
      );
    } catch {}
  };

  return (
    <>
      {/* Ícone-only, acessível por title/aria-label. Sem rótulo "Agendar". */}
      <button
        type="button"
        title={isActive ? `Agendado ${startLabel}` : "Agendar follow-up"}
        aria-label={isActive ? `Agendado ${startLabel}` : "Agendar follow-up"}
        onClick={handleClick}
        className={[
          "inline-flex items-center justify-center p-1.5",
          colorClasses,
          className || "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-busy={loading || undefined}
        data-active={isActive ? "1" : "0"}
      >
        {/* O ícone herda a cor via currentColor */}
        <Calendar className="h-4 w-4" />
      </button>

      {/* Modal legado só quando disablePopup = false */}
      {!disablePopup && (
        <LeadFollowupModal
          open={open}
          onClose={() => setOpen(false)}
          lead={{ id: lead.id, name: leadName, email: lead.email }}
          existing={
            isActiveInternal
              ? {
                  googleEventId: event?.googleEventId,
                  startUtc: event?.startUtc,
                  endUtc: event?.endUtc,
                  title: event?.title,
                  notes: event?.notes,
                }
              : null
          }
          onSaved={handleSaved}
        />
      )}
    </>
  );
}
