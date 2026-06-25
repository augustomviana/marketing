// frontend/src/pages/calendar/CalendarPage.tsx
/**
 * Página de Calendário (visão mês) — integra com Google Calendar.
 * - Usa FullCalendar (dayGrid) + locale pt-BR.
 * - Mantém lógica legada: somente leitura e mapping de eventos.
 * - Estratégia robusta:
 *   1) Tenta listar por janela (googleCalendarApi.listEvents: timeMin/timeMax).
 *   2) Se vier vazio/erro, fallback consultando **dia a dia** via
 *      googleCalendarApi.fetchDayAgenda(date) — agora enviando **DATA LOCAL**
 *      (YYYY-MM-DD calculado com getFullYear/getMonth/getDate), que é o que
 *      a “Visão da Campanha” normalmente usa.
 * - Anti-flicker:
 *   • Cache por janela visível (startStr|endStr) evita múltiplos fetches.
 * - ⚠️ CSS: usamos estilos locais do FullCalendar (baixados do CDN).
 */

import React, { useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import ptLocale from "@fullcalendar/core/locales/pt-br";
import * as googleCalendarApi from "@/services/googleCalendarApi";

import "@/styles/fullcalendar-core.css";
import "@/styles/fullcalendar-daygrid.css";
import "@/styles/fullcalendar-fixes.css";

type FCEvent = {
  id: string;
  title: string;
  start: string;
  end?: string;
  url?: string;
  allDay?: boolean;
};

/** YYYY-MM-DD em **HORÁRIO LOCAL** (não UTC) */
function toLocalYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Itera dias [start, end) em **LOCAL** (mantendo o comportamento do browser) */
function* eachDayLocal(start: Date, end: Date) {
  const d = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const stop = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (d < stop) {
    yield new Date(d);
    d.setDate(d.getDate() + 1);
  }
}

export default function CalendarPage() {
  // cache por janela para evitar re-fetch e flicker
  const cacheRef = useRef<Map<string, FCEvent[]>>(new Map());
  const [lastInfo, setLastInfo] = useState<{ start?: string; end?: string; mode?: "window" | "daily-fallback"; count?: number }>({});

  const header = useMemo(
    () => ({ left: "prev,next today", center: "title", right: "" as const }),
    []
  );

  return (
    <section className="w-full px-4 md:px-6 lg:px-8 py-4">
      <h1 className="text-2xl font-bold mb-3">Calendário</h1>

      {lastInfo && lastInfo.count === 0 && (
        <div className="mb-3 text-sm bg-yellow-50 border border-yellow-200 text-yellow-800 rounded px-3 py-2">
          Nenhum evento retornado para a janela {lastInfo.start} → {lastInfo.end}.
          Se seus eventos aparecem na “Visão da Campanha”, o backend pode não suportar listagem por janela.
          Esta tela já consulta por dia como contingência (data local).
        </div>
      )}

      <div className="rounded-xl bg-white p-2 shadow border">
        <FullCalendar
          plugins={[dayGridPlugin]}
          initialView="dayGridMonth"
          locales={[ptLocale]}
          locale="pt-br"
          height="auto"
          headerToolbar={header}
          firstDay={1}
           navLinks={true}           // ✅ habilita navegação clicável
          showNonCurrentDates={true} // ✅ mostra dias de outros meses
          fixedWeekCount={false}     // ✅ número real de semanas no mês
          events={async (info, success, failure) => {
            const startStr = info.startStr; // inclui offset ex.: 2025-08-01T00:00:00-03:00
            const endStr = info.endStr;

            const cacheKey = `win:${startStr}|${endStr}`;
            const cached = cacheRef.current.get(cacheKey);
            if (cached) {
              success(cached);
              return;
            }

            try {
              // 1) Tentativa por janela (rápida)
              const windowData = await googleCalendarApi.listEvents({
                timeMin: startStr,
                timeMax: endStr,
              });
              const items1 = Array.isArray(windowData) ? windowData : windowData?.items || [];
              let mapped: FCEvent[] = items1.map((e: any) => ({
                id: e.id || crypto.randomUUID(),
                title: e.summary || "Sem título",
                start: e.start?.dateTime || e.start?.date,
                end: e.end?.dateTime || e.end?.date,
                url: e.htmlLink || undefined,
                allDay: !!e.start?.date && !e.start?.dateTime,
              }));

              if (mapped.length > 0) {
                cacheRef.current.set(cacheKey, mapped);
                setLastInfo({ start: startStr, end: endStr, mode: "window", count: mapped.length });
                console.log("[Calendar] janela", startStr, "→", endStr, "| modo=window | eventos:", mapped.length);
                success(mapped);
                return;
              }

              // 2) Fallback: por dia — **data local** (YYYY-MM-DD)
              const startLocal = new Date(startStr);
              const endLocal = new Date(endStr);

              const perDayResults: any[] = [];
              for (const day of eachDayLocal(startLocal, endLocal)) {
                const dateISO = toLocalYMD(day); // <- chave: usar data local
                // cada chamada tenta /api/google/calendar/day e /api/calendar/day (service legado)
                // se alguma falhar, retorna []
                /* eslint-disable no-await-in-loop */
                const arr = await googleCalendarApi.fetchDayAgenda(dateISO);
                if (Array.isArray(arr) && arr.length) {
                  perDayResults.push(...arr);
                }
                /* eslint-enable no-await-in-loop */
              }

              // de-dup por id+start
              const seen = new Set<string>();
              mapped = perDayResults
                .map((e: any) => ({
                  id: e.id || crypto.randomUUID(),
                  title: e.summary || "Sem título",
                  start: e.start,
                  end: e.end,
                  url: e.htmlLink || e.hangoutLink || undefined,
                  allDay: !!e.start && e.start.length === 10, // heurística: YYYY-MM-DD
                }))
                .filter((ev) => {
                  const k = `${ev.id}::${ev.start}`;
                  if (seen.has(k)) return false;
                  seen.add(k);
                  return true;
                });

              cacheRef.current.set(cacheKey, mapped);
              setLastInfo({ start: startStr, end: endStr, mode: "daily-fallback", count: mapped.length });
              console.log("[Calendar] janela", startStr, "→", endStr, "| modo=daily-fallback | eventos:", mapped.length);
              success(mapped);
            } catch (err) {
              console.error("[Calendar] Falha ao carregar eventos:", err);
              setLastInfo({ start: startStr, end: endStr, mode: undefined, count: 0 });
              failure(err as any);
            }
          }}
          eventClick={(info) => {
            if (info.event.url) {
              info.jsEvent.preventDefault();
              window.open(info.event.url, "_blank", "noopener,noreferrer");
            }
          }}
        />
      </div>
    </section>
  );
}
