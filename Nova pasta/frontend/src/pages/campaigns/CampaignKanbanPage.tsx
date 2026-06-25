// frontend/src/pages/campaigns/CampaignKanbanPage.tsx
/**
 * =============================================================================
 * ✅ CampaignKanbanPage – Versão Unificada
 * -----------------------------------------------------------------------------
 * - Mantida a lógica de filtros e estado do `useCampaigns`.
 * - Usa <KanbanBoard /> com drag-and-drop.
 * - Layout full-bleed e filtros em linha.
 * - Sidebar de Agenda do Dia.
 *
 * [NOVO] 2025-08 — Responsável e “espontâneo”:
 * - Passa `owner` e `systemKey` para o Kanban (badge “espontâneo”).
 * - Filtro por tags com Top 30 (sem botão AND/OR).
 *
 * [NOVO] Integração Google Calendar:
 * - Importado `googleCalendarApi`.
 * - `events` carregados no `useEffect`.
 * - Eventos ficam disponíveis no estado local para exibição na Agenda.
 * =============================================================================
 */

import React, { useEffect, useMemo, useState } from "react";

// Componentes da UI
import AutocompleteCampaign from "@/components/AutocompleteCampaign";
import DatePickerBR from "@/components/DatePickerBR";
import { TagChip } from "@/components/tags/TagChip";
import { TagInput } from "@/components/tags/TagInput";
import leadTagApi from "@/services/leadTagApiService";

// Lógica e Estado
import { useCampaigns } from "@/contexts/CampaignsProvider";
import { STATUS_COLUMNS as DEFAULT_STATUS_COLUMNS } from "@/constants/kanbanStatus";

// Kanban
import { KanbanBoard } from "@/pages/campaigns/KanbanBoard";

// 📆 Agenda
import CampaignCalendarSidebar from "@/components/calendar/CampaignCalendarSidebar";
import { Calendar } from "lucide-react";
import * as googleCalendarApi from "@/services/googleCalendarApi";


type Filters = {
  nome: string;
  status: string;
  dataInicial: string;
  dataFinal: string;
};

type CampaignOption = {
  id: string | number;
  name?: string;
  nome?: string;
  label?: string;
  value?: string | number;
  [k: string]: any;
};

export default function CampaignKanbanPage() {
  const { state, refetchKanban } = useCampaigns();

  const [campanhaSelecionada, setCampanhaSelecionada] =
    useState<CampaignOption | null>(null);

  const [filters, setFilters] = useState<Filters>({
    nome: "",
    status: "",
    dataInicial: "",
    dataFinal: "",
  });

  // Filtro por tags (UI do header)
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<"all" | "any">("all"); // default AND

  // Cache local das tags vindas do endpoint secundário (leadTagApi)
  const [tagsByLeadId, setTagsByLeadId] = useState<Record<number, string[]>>({});

  // Sidebar agenda
  const [openAgenda, setOpenAgenda] = useState(false);
  const [agendaDate, setAgendaDate] = useState(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  });

  // Compromissos carregados do Google Calendar
  const [events, setEvents] = useState<any[]>([]);

  // Carrega eventos do Google Calendar ao montar
  useEffect(() => {
    async function loadEvents() {
      try {
        const data = await googleCalendarApi.listEvents();
        setEvents(data || []);
      } catch (err) {
        console.error("Erro ao carregar eventos do Google Calendar:", err);
      }
    }
    loadEvents();
  }, []);

  // Opções do autocomplete
  const campaignOptions = useMemo<CampaignOption[]>(() => {
    const list = Array.isArray(state.campaigns)
      ? state.campaigns
      : Array.isArray((state as any).campaigns?.campaigns)
      ? (state as any).campaigns.campaigns
      : [];
    return list.map((c: any) => ({
      id: c.id,
      name: c.nome,
      nome: c.nome,
      label: c.nome,
      value: c.id,
      ...c,
    }));
  }, [state.campaigns]);

  const campaignId = campanhaSelecionada?.id
    ? String(campanhaSelecionada.id)
    : "";
  const currentCampaignName =
    campanhaSelecionada?.nome || campanhaSelecionada?.name || "";

  useEffect(() => {
    if (campanhaSelecionada?.id) {
      refetchKanban(Number(campanhaSelecionada.id), filters);
    }
  }, [campanhaSelecionada, filters, refetchKanban]);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function handleClear() {
    setFilters({ nome: "", status: "", dataInicial: "", dataFinal: "" });
    setTagFilter([]);
    setTagMatchMode("all"); // mantém AND
  }

  const kanban = state.kanban || {};

  // Busca tags via API para os leads que não têm tags embutidas (limita ~400 para evitar sobrecarga)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const allLeads: any[] = Object.values(state.kanban || {}).flat() as any[];
    const missing = allLeads.filter(
      (l) => l && !extractLeadTags(l).length && !tagsByLeadId[l.id]
    );

    const toFetch = missing.slice(0, 400);
    if (!toFetch.length) return;

    let cancelled = false;
    (async () => {
      const results = await Promise.allSettled(
        toFetch.map((lead) => leadTagApi.list(lead.id))
      );

      if (cancelled) return;

      const next: Record<number, string[]> = {};
      results.forEach((r, idx) => {
        if (r.status === "fulfilled" && Array.isArray(r.value)) {
          next[toFetch[idx].id] = r.value
            .map((t: any) => t?.name ?? t?.label ?? t?.nome ?? "")
            .filter(Boolean);
        }
      });

      if (Object.keys(next).length) {
        setTagsByLeadId((prev) => ({ ...prev, ...next }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [state.kanban]);

  // Extrai tags embutidas no objeto lead (vários formatos suportados)
  function extractLeadTags(lead: any): string[] {
    const acc: any[] = [];
    const pushIfArray = (v: any) => Array.isArray(v) && acc.push(...v);

    pushIfArray(lead?.tags);
    pushIfArray(lead?.etiquetas);
    pushIfArray(lead?.labels);
    pushIfArray(lead?.categorias);
    if (Array.isArray(lead?.tag_list)) pushIfArray(lead.tag_list);

    const csv =
      lead?.campos_personalizados?.tags ??
      (typeof lead?.tag_list === "string" ? lead.tag_list : undefined) ??
      (typeof lead?.tags === "string" ? lead.tags : undefined);

    if (typeof csv === "string") {
      acc.push(
        ...csv
          .split(/[;,|]/)
          .map((s) => s.trim())
          .filter(Boolean)
      );
    }

    const flat = acc
      .map((t) =>
        typeof t === "string" ? t : t?.nome || t?.name || t?.label || ""
      )
      .map((t) => t.trim())
      .filter(Boolean);

    // dedup por lead (case-insensitive)
    const seen = new Set<string>();
    const out: string[] = [];
    for (const t of flat) {
      const k = t
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(t);
      }
    }
    return out;
  }

  // Top 30 tags derivadas do kanban
  const topTags = useMemo(() => {
    const counts: Record<string, number> = {};
    const allLeads: any[] = Object.values(state.kanban || {}).flat();

    for (const lead of allLeads) {
      if (!lead) continue;

      // Se houver tags vindas da API, prioriza; senão usa as embutidas
      const base =
        (tagsByLeadId[lead.id]?.length
          ? tagsByLeadId[lead.id]
          : extractLeadTags(lead)) || [];

      // dedup por lead
      const seen = new Set<string>();
      for (const raw of base) {
        const name = String(raw).trim();
        if (!name) continue;
        const k = name
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        counts[name] = (counts[name] ?? 0) + 1;
      }
    }

    // Ordena por frequência desc, nome asc — e **limita a 30**
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 30);
  }, [state.kanban, tagsByLeadId]);

  const allStatuses = useMemo(() => {
    const incoming = Object.keys(kanban || {});
    const base =
      Array.isArray(DEFAULT_STATUS_COLUMNS) && DEFAULT_STATUS_COLUMNS.length
        ? DEFAULT_STATUS_COLUMNS.map((s: any) =>
            typeof s === "string" ? s : s.label ?? s.key
          )
        : ["Entrada", "Reconhecimento", "Negociação", "Decisão", "Fechamento"];
    const baseFlat = base.map((s: any) =>
      typeof s === "string" ? s : String(s)
    );
    const extras = incoming.filter((s) => !baseFlat.includes(s));
    return [...baseFlat, ...extras];
  }, [kanban]);

  const totalLeadsCampanha = useMemo(
    () =>
      allStatuses.reduce((sum, s) => {
        const arr = Array.isArray((kanban as any)[s]) ? (kanban as any)[s] : [];
        return sum + arr.length;
      }, 0),
    [kanban, allStatuses]
  );

  // Metadados da campanha (owner/systemKey)
  const campaignFromState: any =
    (state as any)?.campaign ||
    (state as any)?.kanbanMeta?.campaign ||
    null;

  const campaignProp = campanhaSelecionada
    ? {
        id: Number(campanhaSelecionada.id),
        nome: currentCampaignName,
        owner: campaignFromState?.owner || null,
        initialMessage: campaignFromState?.initialMessage,
        systemKey: campaignFromState?.systemKey, // ✅ necessário p/ badge “espontâneo”
      }
    : undefined;

  return (
    <section className="w-full px-6 md:px-8 lg:px-10 py-6">
      {/* Cabeçalho com botão Agenda do dia */}
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          {`Visão da Campanha${
            currentCampaignName ? ` - ${currentCampaignName}` : ""
          }`}
        </h1>

        <button
          type="button"
          className="inline-flex items-center gap-2 px-3 py-2 border rounded text-sm hover:bg-gray-50"
          onClick={() => setOpenAgenda(true)}
        >
          <Calendar className="h-4 w-4" />
          Agenda do dia
        </button>
      </div>

      <div className="w-full text-xs">
        {/* Filtros em linha */}
        <div className="px-6 md:px-8 lg:px-10 mb-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[130px]">
              <AutocompleteCampaign
                value={campanhaSelecionada}
                options={campaignOptions}
                onChange={setCampanhaSelecionada}
                placeholder="Selecione a campanha"
                getOptionLabel={(o) => o.label || o.nome || o.name || ""}
              />
            </div>

            <input
              type="text"
              name="nome"
              value={filters.nome}
              onChange={handleChange}
              placeholder="Nome do lead"
              className="h-[38px] border px-3 rounded min-w-[130px] flex-1 text-sm"
              disabled={!campaignId}
            />

            {/* TAGS – ao lado do “Nome do lead” */}
            <div className="flex items-center gap-2">
              {/* input compacto de tags (mantém dica do componente) */}
              <div className="w-[150px] md:w-[220px]">
                <TagInput
                  showHint={false} // 🔴 oculta a linha “Pressione Enter…”
                  inputClassName="h-[38px]" // 🔒 altura idêntica aos demais
                  placeholder="Tags…"
                  onAdd={(name) =>
                    setTagFilter((prev) =>
                      prev.includes(name) ? prev : [...prev, name]
                    )
                  }
                />
              </div>

              {/* chips (responsivos) */}
              <div className="hidden md:flex flex-wrap gap-1 max-w-[28vw]">
                {tagFilter.map((t) => (
                  <TagChip
                    key={t}
                    label={t}
                    onRemove={() =>
                      setTagFilter((prev) => prev.filter((x) => x !== t))
                    }
                  />
                ))}
              </div>
            </div>

            <select
              name="status"
              value={filters.status}
              onChange={handleChange}
              className="h-[38px] rounded border px-3 text-sm bg-white min-w-[160px]"
              disabled={!campaignId}
            >
              <option value="">Etapas</option>
              {allStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <div className="w-[100px]">
                <DatePickerBR
                  value={filters.dataInicial}
                  onChange={(val) =>
                    setFilters((f) => ({ ...f, dataInicial: val }))
                  }
                  label="Data inicial"
                  name="dataInicial"
                  disabled={!campaignId}
                />
              </div>
              <div className="w-[100px]">
                <DatePickerBR
                  value={filters.dataFinal}
                  onChange={(val) =>
                    setFilters((f) => ({ ...f, dataFinal: val }))
                  }
                  label="Data final"
                  name="dataFinal"
                  disabled={!campaignId}
                />
              </div>
            </div>

            <button
              className="h-[38px] px-3 rounded border bg-slate-50 hover:bg-slate-100 text-gray-700 text-sm"
              onClick={handleClear}
              type="button"
              disabled={!campaignId}
              title="Limpar filtros"
            >
              Limpar filtros
            </button>

            {/* Top 30 tags (clicável) */}
            <div className="ml-auto hidden xl:block w-[260px]">
              <div className="border rounded p-2">
                <div className="font-semibold text-xs mb-1">Top 30 tags</div>
                <div className="flex flex-wrap gap-1 max-h-[110px] overflow-auto pr-1">
                  {topTags.length ? (
                    topTags.map((t) => (
                      <button
                        key={t.name}
                        type="button"
                        className="inline-flex items-center h-6 leading-6 px-2 rounded-full text-[10px] border bg-slate-50 text-slate-700 hover:bg-slate-100"
                        onClick={() =>
                          setTagFilter((prev) =>
                            prev.includes(t.name) ? prev : [...prev, t.name]
                          )
                        }
                        title={`Usada em ${t.count} lead(s)`}
                      >
                        {t.name}
                        <span className="opacity-60 ml-1">{t.count}</span>
                      </button>
                    ))
                  ) : (
                    <span className="text-gray-400 text-xs">
                      Sem dados de tags.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Resumo e mensagens */}
        <div className="mb-3 text-sm text-gray-600 px-6 md:px-8 lg:px-10">
          <strong>Filtros:</strong>{" "}
          {Object.entries(filters)
            .filter(([_, v]) => v)
            .map(([k, v]) => `${k}: ${v}`)
            .join(" | ") || "Nenhum"}
          {currentCampaignName && (
            <>
              {" "}
              | <strong>Campanha:</strong> {currentCampaignName}
            </>
          )}
          {" | "}
          <strong>Total:</strong>{" "}
          {allStatuses.reduce((sum, s) => {
            const arr = Array.isArray((kanban as any)[s])
              ? (kanban as any)[s]
              : [];
            return sum + arr.length;
          }, 0)}
        </div>

        {state.loading && (
          <div className="text-gray-500 text-sm mb-4 px-6 md:px-8 lg:px-10">
            Carregando leads…
          </div>
        )}
        {state.error && (
          <div className="text-red-500 text-sm mb-4 px-6 md:px-8 lg:px-10">
            {state.error}
          </div>
        )}

        {/* Quadro Kanban */}
        <div className="px-6 md:px-8 lg:px-10">
          <div className="w-full min-w-0 overflow-x-auto xl:overflow-x-visible">
            <KanbanBoard
              kanban={kanban}
              campaignId={Number(campanhaSelecionada?.id || 0)}
              campaign={campaignProp}
              refetchKanban={() => {
                if (campanhaSelecionada?.id) {
                  refetchKanban(Number(campanhaSelecionada.id), filters);
                }
              }}
              // Controle externo do filtro de tags
              tagFilter={tagFilter}
              tagMatchMode={tagMatchMode} // permanece "all" (AND)
              onTagFilterChange={setTagFilter}
              onTagMatchModeChange={setTagMatchMode}
              hideTagFilterUI={true}
            />
          </div>
        </div>
      </div>

      {/* Sidebar de agenda */}
      <CampaignCalendarSidebar
        open={openAgenda}
        onClose={() => setOpenAgenda(false)}
        selectedDate={agendaDate}
        onChangeDate={setAgendaDate}
      />
    </section>
  );
}
