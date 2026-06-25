// frontend/src/components/leads/LeadAgendaDrawer.tsx
// ============================================================================
// ✅ LeadAgendaDrawer — Drawer de Agenda Integrada ao Google
// ----------------------------------------------------------------------------
// OBJETIVO
// - Exibir a agenda do dia (Google Calendar) e, quando houver, eventos
//   vinculados a um lead específico.
// - Mantém o comportamento legado, mas AGORA aceita `lead` opcional.
//   → Se `lead` for omitido, o drawer funciona como “Agenda do dia” genérica,
//     sem a seção de eventos do lead.
// ----------------------------------------------------------------------------
// 🔒 COMPATIBILIDADE
// - Export default e nome do arquivo mantidos (não quebra imports antigos).
// - Apenas tornamos `lead` opcional e guardamos as chamadas relacionadas.
// ----------------------------------------------------------------------------
// 🔹 NOVO (principais pontos):
//   1) `lead` agora é opcional no tipo de props.
//   2) Condicionais para não chamar `fetchLeadEvents()` quando `lead` não existir.
//   3) Título mostra “Agenda do dia — <data>” e, se tiver `lead`, exibe a linha “Lead: <nome>`.
//   4) Se `lead` não existir, a seção “Eventos ligados ao lead” é suprimida.
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { fetchDayAgenda, fetchLeadEvents, rescheduleEvent, deleteEvent } from "@/services/googleCalendarApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Loader2, ExternalLink, CalendarClock, Trash2, Pencil } from "lucide-react";

// 🔹 NOVO: `lead` virou opcional
type Props = {
  open: boolean;
  onClose: () => void;
  lead?: { id: number; name: string; email?: string | null }; // ← opcional
};

export default function LeadAgendaDrawer({ open, onClose, lead }: Props) {
  const [dateISO, setDateISO] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [loading, setLoading] = useState(false);
  const [agenda, setAgenda] = useState<any[]>([]);
  const [leadEvents, setLeadEvents] = useState<any[]>([]);

  const titleDay = useMemo(() => {
    const [y, m, d] = dateISO.split("-").map(Number);
    return format(new Date(y, (m ?? 1) - 1, d), "EEEE, d 'de' MMMM", { locale: ptBR });
  }, [dateISO]);

  async function load() {
    setLoading(true);
    try {
      // 🔹 NOVO: em paralelo, mas só busca eventos do lead se lead existir
      const promises: Promise<any>[] = [fetchDayAgenda(dateISO)];
      if (lead?.id) promises.push(fetchLeadEvents(lead.id));

      const results = await Promise.all(promises);
      const events = results[0] || [];
      const linked = results[1] || []; // se não houver lead, results[1] será undefined

      setAgenda(events);
      setLeadEvents(Array.isArray(linked) ? linked : []);
    } finally {
      setLoading(false);
    }
  }

  // 🔹 NOVO: dependência em `lead?.id` continua, mas drawer funciona sem lead
  useEffect(() => { if (open) load(); /* eslint-disable-next-line */ }, [open, dateISO, lead?.id]);

  // Helper: link “Abrir no Google” (view de DIA)
  const gcalDayUrl = useMemo(() => {
    const t = new Date(dateISO + "T00:00:00");
    const y = t.getFullYear(), m = String(t.getMonth() + 1).padStart(2, "0"), d = String(t.getDate()).padStart(2, "0");
    return `https://calendar.google.com/calendar/u/0/r/day/${y}/${m}/${d}`;
  }, [dateISO]);

  return (
    <Sheet open={open} onOpenChange={(v)=>!v && onClose()}>
      <SheetContent side="right" className="w-[480px] sm:w-[560px]">
        <SheetHeader>
          <SheetTitle>Agenda do dia — {titleDay}</SheetTitle>
          {/* 🔹 NOVO: só exibe identificação do lead quando houver */}
          {lead?.name && (
            <SheetDescription>
              Lead: <strong>{lead.name}</strong>
            </SheetDescription>
          )}
        </SheetHeader>

        <div className="mt-3 space-y-3">
          {/* Filtro de data */}
          <div className="flex items-center gap-2">
            <label className="text-sm w-28">Data:</label>
            <Input type="date" value={dateISO} onChange={(e)=>setDateISO(e.target.value)} />
            <Button size="sm" variant="secondary" onClick={load}>Atualizar</Button>
            {/* 🔹 NOVO: atalho para abrir o Google Calendar do próprio dia */}
            <Button size="sm" variant="outline" onClick={()=>window.open(gcalDayUrl, "_blank", "noopener,noreferrer")}>
              Abrir no Google
            </Button>
          </div>

          <Separator />

          {/* 🔹 NOVO: seção de eventos “do lead” só aparece se lead existir */}
          {lead?.id && (
            <div>
              <div className="text-sm font-semibold mb-1">Eventos ligados ao lead</div>
              {leadEvents.length === 0 && <div className="text-xs text-muted-foreground">Nenhum evento ligado ao lead.</div>}
              <div className="space-y-2">
                {leadEvents.map((ev) => (
                  <div key={ev.googleEventId} className="border rounded p-2">
                    <div className="text-sm font-medium">{ev.title || "Follow-up"}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(ev.startUtc).toLocaleString("pt-BR")} — {new Date(ev.endUtc).toLocaleTimeString("pt-BR")}
                    </div>
                    <div className="flex gap-2 mt-2">
                      {ev.htmlLink && (
                        <a href={ev.htmlLink} target="_blank" rel="noreferrer">
                          <Button size="sm" variant="outline"><ExternalLink className="h-4 w-4 mr-1" />Abrir no Google</Button>
                        </a>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          // exemplo simples: reagendar para hoje +1h mantendo duração
                          const start = new Date(); start.setHours(start.getHours() + 1, 0, 0, 0);
                          await rescheduleEvent(ev.googleEventId, start.toISOString(), 30);
                          await load();
                        }}
                      >
                        <Pencil className="h-4 w-4 mr-1" /> Reagendar p/ +1h
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => { await deleteEvent(ev.googleEventId); await load(); }}
                      >
                        <Trash2 className="h-4 w-4 mr-1" /> Cancelar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <Separator className="mt-3" />
            </div>
          )}

          {/* Agenda completa do dia (primary do usuário) */}
          <div>
            <div className="text-sm font-semibold mb-1">Sua agenda de hoje</div>
            {loading && <div className="text-xs flex items-center gap-1"><Loader2 className="h-4 w-4 animate-spin" />Carregando…</div>}
            {!loading && agenda.length === 0 && <div className="text-xs text-muted-foreground">Nenhum compromisso.</div>}
            <div className="space-y-2">
              {agenda.map((ev:any) => (
                <div key={ev.id} className="border rounded p-2">
                  <div className="text-sm font-medium">{ev.summary || "Sem título"}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(ev.start).toLocaleTimeString("pt-BR")} — {new Date(ev.end).toLocaleTimeString("pt-BR")}
                  </div>
                  {ev.htmlLink && (
                    <a href={ev.htmlLink} target="_blank" rel="noreferrer" className="inline-flex">
                      <Button size="sm" variant="ghost"><ExternalLink className="h-4 w-4 mr-1" />Abrir no Google</Button>
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <SheetFooter className="mt-4">
          <Button onClick={onClose}>Fechar</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
