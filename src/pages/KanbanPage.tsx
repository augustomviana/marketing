// frontend/src/pages/KanbanPage.tsx

/**
 * =============================================================================
 * Visão Geral Kanban (Todas as Campanhas)
 * -----------------------------------------------------------------------------
 * [ATUALIZAÇÕES]
 * - Calendário ÍCONE-ONLY nos cards (sem texto "Agendar").
 * - Filtro de TAGS inline ao lado do campo "Nome do lead" (modo AND/OR + limpar).
 * - Painel "Top 30 tags" com as etiquetas mais usadas (clicável para filtrar).
 * - Filtragem local por tags aplicada aos cards (responsivo, sem quebrar layout).
 * - Mantém lógica legada de filtros, paginação por coluna e LeadDetailsModal.
 * =============================================================================
 */

import React, { useEffect, useMemo, useState } from "react";
import { useCampaigns } from "@/contexts/CampaignsProvider";
import AutocompleteCampaign from "@/components/AutocompleteCampaign";
import DatePickerBR from "@/components/DatePickerBR";
import { Calendar } from "lucide-react";
import LeadDetailsModal from "@/pages/campaigns/LeadDetailsModal";
import { TagChip } from "@/components/tags/TagChip";
import { TagInput } from "@/components/tags/TagInput";

const STATUS_COLUMNS = ["Entrada", "Reconhecimento", "Negociação", "Decisão", "Fechamento"];
const DEFAULT_VISIBLE = 5;

// ------------------ Utilidades ------------------
function normalize(s?: string | null) {
  if (!s) return "";
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

/** Extrai tags de um lead, tolerante a múltiplos formatos do backend */
function extractLeadTags(lead: any): string[] {
  const acc: any[] = [];
  const pushIfArray = (v: any) => Array.isArray(v) && acc.push(...v);

  pushIfArray(lead?.tags);
  pushIfArray(lead?.etiquetas);
  pushIfArray(lead?.labels);
  pushIfArray(lead?.categorias);
  pushIfArray(Array.isArray(lead?.tag_list) ? lead?.tag_list : undefined);

  // CSVs comuns
  const csv =
    (lead?.campos_personalizados && lead?.campos_personalizados?.tags) ||
    (typeof lead?.tags === "string" ? lead?.tags : undefined) ||
    (typeof lead?.tag_list === "string" ? lead?.tag_list : undefined);

  if (typeof csv === "string") {
    acc.push(
      ...csv
        .split(/[;,|]/)
        .map((s) => s.trim())
        .filter(Boolean)
    );
  }

  const flat = acc
    .map((t) => (typeof t === "string" ? t : t?.nome || t?.name || t?.label || ""))
    .map((t) => t.trim())
    .filter(Boolean);

  // único (case-insensitive)
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of flat) {
    const k = normalize(t);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  }
  return out;
}

export default function KanbanPage() {
  const { state, setKanbanGeralFilters, refetchKanbanGeral } = useCampaigns();

  const [filters, setFilters] = useState({
    nome: "",
    telefone: "",
    status: "",
    campanha: "",
    dataInicial: "",
    dataFinal: "",
  });

  const [visibleByColumn, setVisibleByColumn] = useState<Record<string, number>>({});
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [detailsOpts, setDetailsOpts] = useState<{ focusFollowup?: boolean }>({});

  // -------- Filtro por TAGS (UI + lógica) --------
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<"all" | "any">("all"); // AND/OR

  // campanhas para o autocomplete (legado)
  const allCampaigns = useMemo(() => {
    if (Array.isArray(state.campaigns)) return state.campaigns;
    if (Array.isArray((state as any).campaigns?.campaigns)) return (state as any).campaigns.campaigns;
    return [];
  }, [state.campaigns]);

  const autocompleteOptions = useMemo(
    () =>
      allCampaigns.map((c: any) => ({
        id: c.id,
        name: c.nome,
        nome: c.nome,
        label: c.nome,
        value: c.id,
        ...c,
      })),
    [allCampaigns]
  );

  const selectedCampaignObj = useMemo(() => {
    if (!filters.campanha) return null;
    return (
      autocompleteOptions.find(
        (opt) =>
          String(opt.value) === String(filters.campanha) ||
          String(opt.id) === String(filters.campanha) ||
          opt.nome === filters.campanha ||
          opt.name === filters.campanha ||
          opt.label === filters.campanha
      ) || null
    );
  }, [filters.campanha, autocompleteOptions]);

  useEffect(() => {
    setKanbanGeralFilters(filters);
    refetchKanbanGeral(filters);
    // eslint-disable-next-line
  }, [filters]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }
  function handleClear() {
    setFilters({ nome: "", telefone: "", status: "", campanha: "", dataInicial: "", dataFinal: "" });
    setVisibleByColumn({});
    setTagFilter([]);
    setTagMatchMode("all");
  }
  function handleCampaignChange(selected: any) {
    setFilters((f) => ({ ...f, campanha: selected ? selected.value || selected.id || selected.nome || "" : "" }));
    setVisibleByColumn({});
  }

  // paginação por coluna (legado)
  function makeColKey(campaignName: string, status: string) {
    return `${campaignName}::${status}`;
  }
  function getVisible(campaignName: string, status: string) {
    const k = makeColKey(campaignName, status);
    return visibleByColumn[k] || DEFAULT_VISIBLE;
  }
  function incVisible(campaignName: string, status: string, inc = 5) {
    const k = makeColKey(campaignName, status);
    setVisibleByColumn((prev) => ({ ...prev, [k]: (prev[k] || DEFAULT_VISIBLE) + inc }));
  }
  function resetVisible(campaignName: string, status: string) {
    const k = makeColKey(campaignName, status);
    setVisibleByColumn((prev) => ({ ...prev, [k]: DEFAULT_VISIBLE }));
  }

  const kanbanData = state.kanbanGeral ? { ...state.kanbanGeral } : {};

  // -------- Top 30 tags (a partir dos dados atuais) --------
  const topTags = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    const campaigns = Object.values(kanbanData || {}) as any[];

    for (const statusObj of campaigns) {
      if (!statusObj || typeof statusObj !== "object") continue;
      for (const leads of Object.values(statusObj as any)) {
        if (!Array.isArray(leads)) continue;
        for (const lead of leads) {
          const tags = extractLeadTags(lead);
          for (const tag of tags) {
            const key = normalize(tag);
            const prev = counts.get(key);
            if (prev) prev.count += 1;
            else counts.set(key, { label: tag, count: 1 });
          }
        }
      }
    }

    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 30);
  }, [kanbanData]);

  // -------- Lógica de verificação do filtro por tags --------
  const leadMatchesTagFilter = (lead: any) => {
    if (!tagFilter.length) return true;
    const leadTagsNorm = extractLeadTags(lead).map((t) => normalize(t));
    const wanted = tagFilter.map((t) => normalize(t));
    return tagMatchMode === "all" ? wanted.every((t) => leadTagsNorm.includes(t)) : wanted.some((t) => leadTagsNorm.includes(t));
  };

  // helper para adicionar/remover tag preservando unicidade (case-insensitive)
  const addTagToFilter = (name: string) => {
    const norm = normalize(name);
    setTagFilter((prev) => {
      const has = prev.some((t) => normalize(t) === norm);
      return has ? prev : [...prev, name.trim()];
    });
  };
  const toggleTagFromTop = (name: string) => {
    const norm = normalize(name);
    setTagFilter((prev) => {
      const has = prev.some((t) => normalize(t) === norm);
      return has ? prev.filter((t) => normalize(t) !== norm) : [...prev, name];
    });
  };

  return (
    <div className="p-8 w-full">
      <h1 className="text-2xl font-bold mb-2">Visão Geral</h1>

      {/* --------------------------------------------------------------------
           Barra de filtros + Painel "Top 30 tags"
           - Em telas md+, vira um layout side-by-side (filters à esquerda, top tags à direita)
           - Em telas menores, o painel de top tags desce abaixo automaticamente
         -------------------------------------------------------------------- */}
      <div className="flex flex-col md:flex-row gap-3 items-start mb-4">
        {/* Filtros (grid compacto, 12 colunas) */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-2">
            <AutocompleteCampaign
              value={selectedCampaignObj}
              options={autocompleteOptions}
              onChange={handleCampaignChange}
              placeholder="Selecione a campanha"
              getOptionLabel={(o) => o.label || o.nome || o.name || ""}
              className="w-full"
            />
          </div>

          {/* Campo de nome reduzido para dar espaço ao filtro de tags (inline) */}
          <div className="md:col-span-2">
            <input
              type="text"
              name="nome"
              value={filters.nome}
              onChange={handleChange}
              placeholder="Nome do lead"
              className="w-full border p-2 rounded"
            />
          </div>

          {/* TAGS – inline ao lado do “Nome do lead” */}
          <div className="md:col-span-3">
            <div className="flex items-center gap-2">
              {/* Input compacto */}
              <div className="w-[150px] md:w-[200px]">
                <TagInput
                  placeholder="Tags…"
                  onAdd={(name) => addTagToFilter(name)}
                />
              </div>

              {/* Chips selecionados (quebram linha quando faltar espaço) */}
              <div className="hidden md:flex flex-wrap gap-1 max-w-[28vw]">
                {tagFilter.map((t) => (
                  <TagChip key={t} label={t} onRemove={() => setTagFilter((prev) => prev.filter((x) => x !== t))} />
                ))}
              </div>

              {/* AND / OR */}
              <button
                type="button"
                onClick={() => setTagMatchMode((m) => (m === "all" ? "any" : "all"))}
                className="h-8 px-2 rounded border text-xs bg-white hover:bg-gray-50 shrink-0"
                title="Alternar modo de combinação das tags"
              >
                {tagMatchMode === "all" ? "Todas (AND)" : "Qualquer (OR)"}
              </button>

              {/* Limpar tags */}
              {tagFilter.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTagFilter([])}
                  className="h-8 px-2 rounded border text-xs bg-white hover:bg-gray-50 shrink-0"
                >
                  Limpar
                </button>
              )}
            </div>

            {/* Chips no mobile (quebram abaixo) */}
            <div className="md:hidden mt-1 flex flex-wrap gap-1">
              {tagFilter.map((t) => (
                <TagChip key={t} label={t} onRemove={() => setTagFilter((prev) => prev.filter((x) => x !== t))} />
              ))}
            </div>
          </div>

          {/* Telefone reduzido para caber tudo na mesma linha */}
          <div className="md:col-span-1">
            <input
              type="text"
              name="telefone"
              value={filters.telefone}
              onChange={(e) => setFilters((prev) => ({ ...prev, telefone: e.target.value.replace(/\D/g, "") }))}
              placeholder="Telefone"
              className="w-full border p-2 rounded"
            />
          </div>

          <div className="md:col-span-1">
            <select name="status" value={filters.status} onChange={handleChange} className="w-full border p-2 rounded">
              <option value="">Etapas</option>
              {STATUS_COLUMNS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <DatePickerBR value={filters.dataInicial} onChange={(v) => setFilters((f) => ({ ...f, dataInicial: v }))} label="" name="dataInicial" />
          </div>
          <div className="md:col-span-1">
            <DatePickerBR value={filters.dataFinal} onChange={(v) => setFilters((f) => ({ ...f, dataFinal: v }))} label="" name="dataFinal" />
          </div>

          <div className="md:col-span-1">
            <button
              className="w-full md:w-auto px-3 py-2 bg-gray-200 rounded hover:bg-gray-300 text-gray-700 text-sm"
              onClick={handleClear}
              type="button"
            >
              Limpar filtros
            </button>
          </div>
        </div>

        {/* Painel "Top 30 tags" (fica à direita em desktop; abaixo em mobile) */}
        <aside className="w-full md:w-[280px] lg:w-[320px] shrink-0 bg-white border rounded-lg p-2 shadow-sm max-h-[180px] overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-slate-700">Top 30 tags</span>
            <span className="text-[11px] text-slate-500">{topTags.length}</span>
          </div>

          {topTags.length === 0 ? (
            <div className="text-xs text-slate-400">Sem dados de tags.</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {topTags.map((t) => {
                const selected = tagFilter.some((x) => normalize(x) === normalize(t.label));
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => toggleTagFromTop(t.label)}
                    className={[
                      "inline-flex items-center h-7 leading-7 px-2 rounded-full border text-[11px]",
                      selected
                        ? "bg-blue-100 text-blue-700 border-blue-200"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100",
                    ].join(" ")}
                    title={`${t.label} (${t.count})`}
                  >
                    <span className="truncate max-w-[150px]">{t.label}</span>
                    <span className="ml-1 text-xs opacity-70">{t.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* Resultado */}
      {!state.loading &&
        !state.error &&
        Object.entries(kanbanData).map(([campanhaNome, statusObj]: [string, any]) => {
          const allStatuses = Array.from(new Set([...STATUS_COLUMNS, ...Object.keys(statusObj || {})]));
          const totalLeadsCampanha = allStatuses.reduce(
            (sum, status) => sum + (Array.isArray((statusObj as any)?.[status]) ? (statusObj as any)[status].length : 0),
            0
          );
          return (
            <div key={campanhaNome} className="bg-white rounded-xl shadow p-4 mb-8" style={{ minWidth: 350 }}>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {campanhaNome} <span className="text-sm text-gray-500">({totalLeadsCampanha} lead{totalLeadsCampanha !== 1 ? "s" : ""})</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {allStatuses.map((status) => {
                  const leadsRaw = Array.isArray((statusObj as any)?.[status]) ? (statusObj as any)[status] : [];

                  // 🔎 aplica filtro por TAGS aqui
                  const leads = tagFilter.length ? (leadsRaw as any[]).filter(leadMatchesTagFilter) : leadsRaw;

                  const visible = getVisible(campanhaNome, status);

                  return (
                    <div key={status} className="bg-gray-50 rounded-lg p-3 flex flex-col">
                      <div className="font-semibold text-blue-900 mb-1">{status}</div>

                      <div className="flex flex-col gap-2">
                        {leads.length > 0 ? (
                          <>
                            {leads.slice(0, visible).map((lead: any, i: number) =>
                              lead ? (
                                <div key={lead.id || i} className="border border-blue-100 bg-white rounded p-2 shadow-sm">
                                  <div className="font-semibold">{lead.nome || "Sem nome"}</div>
                                  <div className="text-xs text-gray-500">{lead.whatsapp}</div>

                                  {/* Ações: Calendário ÍCONE-ONLY (sem texto) */}
                                  <div className="flex items-center gap-2 mt-2">
                                    <button
                                      type="button"
                                      className={[
                                        "inline-flex items-center justify-center p-1.5 rounded border",
                                        lead.googleEvent
                                          ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                          : "bg-gray-100 text-gray-600 border-gray-200",
                                      ].join(" ")}
                                      onClick={() => {
                                        setSelectedLead(lead);
                                        setDetailsOpts({ focusFollowup: true });
                                        setDetailsOpen(true);
                                      }}
                                      aria-label={lead.googleEvent ? "Evento agendado" : "Abrir calendário"}
                                    >
                                      <Calendar className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              ) : null
                            )}

                            <div className="flex items-center gap-3 mt-1">
                              {leads.length > visible && (
                                <button
                                  type="button"
                                  className="text-xs text-blue-700 hover:underline self-start"
                                  onClick={() => incVisible(campanhaNome, status, 5)}
                                >
                                  Ver mais ({leads.length - visible})
                                </button>
                              )}
                              {visible > DEFAULT_VISIBLE && (
                                <button
                                  type="button"
                                  className="text-xs text-blue-700 hover:underline self-start"
                                  onClick={() => resetVisible(campanhaNome, status)}
                                >
                                  Ver menos
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-gray-400">Sem leads</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

      {/* Modal global de detalhes (legado mantido) */}
      {detailsOpen && selectedLead && (
        <LeadDetailsModal
          open={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          lead={selectedLead}
          onOptOutToggle={() => {}}
          {...detailsOpts}
        />
      )}
    </div>
  );
}
