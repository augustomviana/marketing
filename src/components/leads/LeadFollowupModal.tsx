// frontend/src/components/leads/LeadFollowupModal.tsx
/**
 * =============================================================================
 * LeadFollowupModal
 * -----------------------------------------------------------------------------
 * OBJETIVO
 * - Modal OU BLOCO INLINE para criar/editar follow-up no Google Calendar.
 *
 * COMO FUNCIONA
 * - Se receber `existing` (googleEventId, start/end, etc.), entra em modo EDIÇÃO.
 * - Caso contrário, cria um novo evento.
 *
* DEPENDÊNCIAS
 * - services/googleCalendarApi:
 *   - createFollowupEvent({ leadId, startLocal, endLocal, summary, description })
 *   - updateFollowupEvent(eventId, { startLocal, endLocal, summary, description })
 *
 * NOTA
 * - Converte UTC -> inputs locais ao editar.
 * - Backend usa timezone "America/Sao_Paulo" por padrão.
 *
 * [ATUALIZAÇÕES]
 * - Exibição/entrada de DATA em pt-BR (dd/mm/aaaa) com máscara.
 * - Conversões BR ⇄ ISO antes de falar com o backend/Google.
 * - Prop `inline` para renderizar o formulário embutido (sem Dialog).
 *   • Quando `inline === true`, este componente NÃO renderiza nenhum Dialog,
 *     ignorando totalmente o prop `open` (evita sobreposição com outro modal).
 * - **Hora em 24h (BR)**: troca do `<input type="time">` por campo textual com
 *   máscara e validação `HH:mm`, garantindo 24h em qualquer SO/locale.
 * =============================================================================
 */
import { useEffect, useMemo, useState, useRef } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createFollowupEvent, updateFollowupEvent } from "@/services/googleCalendarApi";

type LeadBasic = { id: number | string; name?: string; email?: string };
type ExistingEvent = {
  googleEventId: string;
  startUtc: string; // ISO
  endUtc: string;   // ISO
  title?: string;
  notes?: string;
};

/* Helpers pt-BR (data) */
const isoToBrDate = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};
const isoToTime = (iso?: string) => (iso ? new Date(iso).toTimeString().slice(0, 5) : "");
const maskDateBR = (v: string) =>
  v.replace(/\D/g, "").slice(0, 8).replace(/(\d{2})(\d)/, "$1/$2").replace(/(\d{2})(\d)/, "$1/$2");

/* Helpers pt-BR (hora 24h) */
const maskTimeBR = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 4)
    .replace(/(\d{2})(\d)/, "$1:$2");

const isValidTimeBR = (v: string) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(v || "");

/* Conversão BR -> ISO (usa HH:mm) */
 
const brToIso = (dateBr: string, time: string) => {
  const pad = (n: number | string) => String(n).padStart(2, "0");
  const [dd, mm, yyyy] = dateBr.split("/");
  const [HH = "09", MM = "00"] = (time || "").split(":");
  const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(HH), Number(MM), 0, 0);
  // monta ISO com offset local (ex.: -03:00)
  const tzMin = -d.getTimezoneOffset();
  const sign = tzMin >= 0 ? "+" : "-";
  const abs = Math.abs(tzMin);
  const offH = pad(Math.floor(abs / 60));
  const offM = pad(abs % 60);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sign}${offH}:${offM}`;
};

/* NOVO: soma minutos preservando o mesmo offset local */
const addMinutesSameTZ = (iso: string, minutes: number) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() + minutes);
  const pad = (n: number) => String(n).padStart(2, "0");
  const tzMin = -d.getTimezoneOffset();
  const sign = tzMin >= 0 ? "+" : "-";
  const abs = Math.abs(tzMin);
  const offH = pad(Math.floor(abs / 60));
  const offM = pad(abs % 60);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sign}${offH}:${offM}`;
};

function toLocalDateTimeInputs(startUtc?: string, endUtc?: string) {
  if (!startUtc || !endUtc) return { dateBR: "", time: "", duration: 30 };
  const start = new Date(startUtc);
  const end = new Date(endUtc);
  const dateBR = isoToBrDate(startUtc);
  const time = isoToTime(startUtc); // já vem como "HH:mm"
  const duration = Math.max(5, Math.round((end.getTime() - start.getTime()) / 60000));
  return { dateBR, time, duration };
}

export function LeadFollowupModal({
  open,
  onClose,
  lead,
  defaultDuration = 30,
  existing,
  onSaved,
  /** Quando true, renderiza embutido (sem Dialog). */
  inline = false,
  /** Classe extra para o container quando inline. */
  containerClassName = "",
}: {
  open: boolean;
  onClose: () => void;
  lead: LeadBasic;
  defaultDuration?: number;
  existing?: ExistingEvent | null;
  onSaved?: (evt: { googleEventId: string; startUtc: string; endUtc: string; meetLink?: string; title?: string }) => void;
  inline?: boolean;
  containerClassName?: string;
}) {
  const isEdit = !!existing?.googleEventId;

  const initial = useMemo(
    () => (isEdit ? toLocalDateTimeInputs(existing?.startUtc, existing?.endUtc) : { dateBR: "", time: "", duration: defaultDuration }),
    [isEdit, existing, defaultDuration]
  );

  const [title, setTitle] = useState<string>(`Follow-up com ${lead.name ?? "Lead"}`);
  const [dateBR, setDateBR] = useState<string>(initial.dateBR);
  const [time, setTime] = useState<string>(initial.time);
  const [duration, setDuration] = useState<number>(initial.duration);
  const [notes, setNotes] = useState<string>(existing?.notes || "");
  const [loading, setLoading] = useState<boolean>(false);

  const didInitRef = useRef(false);

  useEffect(() => {
    // Fecha → libera nova init na próxima abertura
    if (!open && !inline) { didInitRef.current = false; return; }
    // Já inicializado nesta abertura? Não reseta mais.
    if (didInitRef.current) return;
  
    if (isEdit) {
      setTitle(existing?.title || `Follow-up com ${lead.name ?? "Lead"}`);
      const init = toLocalDateTimeInputs(existing?.startUtc, existing?.endUtc);
      setDateBR(init.dateBR);
      setTime(init.time);
      setDuration(init.duration);
      setNotes(existing?.notes || "");
    } else {
      setTitle(`Follow-up com ${lead.name ?? "Lead"}`);
      setDateBR("");
      setTime("");
      setDuration(defaultDuration);
      setNotes("");
    }
  
    didInitRef.current = true;
    // ⚠️ dependências reduzidas: só re-inicializa ao abrir/fechar ou trocar de evento
  }, [open, inline, isEdit, existing?.googleEventId, defaultDuration]);
  

  const isDateComplete = dateBR.length === 10 && /^\d{2}\/\d{2}\/\d{4}$/.test(dateBR);
  const disabled = loading || !isDateComplete || !isValidTimeBR(time) || !duration;

  async function onSubmit() {
    try {
      setLoading(true);
  
      // o service espera startLocal + endLocal
      const startLocal = brToIso(dateBR, time);
      const endLocal = addMinutesSameTZ(startLocal, duration);

      console.debug('[Followup]', { startLocal, endLocal, duration, title, leadId: lead.id });

  
      let res;
      if (isEdit && existing?.googleEventId) {
        // assinatura correta: (eventId, patch)
        res = await updateFollowupEvent(
          existing.googleEventId,
          { startLocal, endLocal, summary: title, description: notes }
        );
      } else {
        res = await createFollowupEvent({
          leadId: lead.id,
          startLocal,
          endLocal,
          summary: title,
          description: notes,
        });
      }
  
      onSaved?.(res);
      if (!inline) onClose();
    } catch (e: any) {
      console.error(e);
      const msg =
        e?.response?.data?.error ||
        e?.response?.data?.message ||
        "Falha ao agendar/editar. Conecte o Google ou tente novamente.";
      alert(msg);
    } finally {
      setLoading(false);
    }
  }
  

  /* ================= RENDER INLINE ================= */
  if (inline) {
    return (
      <div
        className={`rounded-xl border p-3 bg-white ${containerClassName}`}
        // Bloqueia qualquer clique de "vazar" para o modal pai
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-semibold mb-2">
          {isEdit ? "Editar follow-up" : "Agendar follow-up"} (Google Calendar)
        </h3>

        <div className="grid gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-sm text-muted-foreground">Data</label>
              <Input
                placeholder="dd/mm/aaaa"
                inputMode="numeric"
                value={dateBR}
                onChange={(e) => setDateBR(maskDateBR(e.target.value))}
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Hora</label>
              {/* Campo textual com máscara HH:mm para garantir 24h */}
              <Input
                type="text"
                inputMode="numeric"
                placeholder="hh:mm"
                value={time}
                onChange={(e) => setTime(maskTimeBR(e.target.value))}
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-muted-foreground">Duração (min)</label>
            <Input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(+e.target.value)} />
          </div>

          <div>
            <label className="text-sm text-muted-foreground">Título</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div>
            <label className="text-sm text-muted-foreground">Notas</label>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contexto, objetivo da call, etc." />
          </div>

          {lead.email && (
            <p className="text-xs text-muted-foreground">
              Convidado: <span className="font-mono">{lead.email}</span> (receberá convite)
            </p>
          )}
          <p className="text-xs text-muted-foreground">Será criado link <b>Google Meet</b> automaticamente.</p>
        </div>

        {/* INLINE: sem botão "Cancelar" para não confundir com o modal pai */}
        <div className="mt-3 flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            className="px-3 py-2 rounded border border-gray-300 text-gray-700 hover:bg-gray-100"
            onClick={() => {
              // reset dos campos no modo inline
              if (isEdit && existing?.startUtc && existing?.endUtc) {
                const init = toLocalDateTimeInputs(existing.startUtc, existing.endUtc);
                setDateBR(init.dateBR);
                setTime(init.time);
                setDuration(init.duration);
                setTitle(existing?.title || `Follow-up com ${lead.name ?? "Lead"}`);
                setNotes(existing?.notes || "");
              } else {
                setDateBR("");
                setTime("");
                setDuration(defaultDuration);
                setTitle(`Follow-up com ${lead.name ?? "Lead"}`);
                setNotes("");
              }
            }}
            disabled={loading}
          >
            Limpar
          </Button>
          <Button
            type="button"
            className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            onClick={onSubmit}
            disabled={disabled}
          >
            {loading ? (isEdit ? "Salvando…" : "Agendando…") : (isEdit ? "Salvar" : "Agendar")}
          </Button>
        </div>
      </div>
    );
  }

  /* ================= RENDER MODAL (PADRÃO) ================= */
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[min(100vw-2rem,40rem)] max-w-none">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar follow-up" : "Agendar follow-up"} (Google Calendar)</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-sm text-muted-foreground">Data</label>
              <Input
                placeholder="dd/mm/aaaa"
                inputMode="numeric"
                value={dateBR}
                onChange={(e) => setDateBR(maskDateBR(e.target.value))}
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Hora</label>
              {/* Campo textual com máscara HH:mm para garantir 24h */}
              <Input
                type="text"
                inputMode="numeric"
                placeholder="hh:mm"
                value={time}
                onChange={(e) => setTime(maskTimeBR(e.target.value))}
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-muted-foreground">Duração (min)</label>
            <Input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(+e.target.value)} />
          </div>

          <div>
            <label className="text-sm text-muted-foreground">Título</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div>
            <label className="text-sm text-muted-foreground">Notas</label>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contexto, objetivo da call, etc." />
          </div>

          {lead.email && (
            <p className="text-xs text-muted-foreground">
              Convidado: <span className="font-mono">{lead.email}</span> (receberá convite)
            </p>
          )}
          <p className="text-xs text-muted-foreground">Será criado link <b>Google Meet</b> automaticamente.</p>
        </div>

        <DialogFooter>
        <Button
            type="button"
            variant="outline"
            className="px-3 py-2 rounded border border-gray-300 text-gray-700 hover:bg-gray-100"
            onClick={() => {
              if (isEdit && existing?.startUtc && existing?.endUtc) {
                const init = toLocalDateTimeInputs(existing.startUtc, existing.endUtc);
                setDateBR(init.dateBR);
                setTime(init.time);
                setDuration(init.duration);
                setTitle(existing?.title || `Follow-up com ${lead.name ?? "Lead"}`);
                setNotes(existing?.notes || "");
              } else {
                setDateBR("");
                setTime("");
                setDuration(defaultDuration);
                setTitle(`Follow-up com ${lead.name ?? "Lead"}`);
                setNotes("");
              }
            }}
            disabled={loading}
          >
            Limpar
          </Button>
          <Button
            type="button"
            className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            onClick={onSubmit}
            disabled={disabled}
          >
            {loading ? (isEdit ? "Salvando…" : "Agendando…") : (isEdit ? "Salvar" : "Agendar")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
