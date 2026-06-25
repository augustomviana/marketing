/**
 * =============================================================================
 * frontend/src/pages/campaigns/KanbanBoard.tsx
 * -----------------------------------------------------------------------------
 * KanbanBoard – Board Drag-and-drop (Visão por Campanha)
 *
 * - Exibe as colunas do funil de campanhas
 * - Drag-and-drop entre status (PATCH)
 * - Modal de detalhes do lead
 * - Ícone de telefone abre Conversas com deep link
 *
 * [ATUALIZAÇÕES] (2025-08)
 * - Calendário ÍCONE-ONLY (LeadCalendarChip) — nenhum texto "Agendar".
 * - Badges (Campanha / Responsável / Tags) com **mesma altura**:
 *     base: `inline-flex h-6 leading-6 px-2 rounded-full text-[10px] truncate`
 * - Inclusão de **tags** do lead no card (robusto a múltiplos formatos do backend).
 * - Grid responsivo: colunas sempre na mesma linha ≥1000px.
 * - 🔧 Correção: header da coluna agora tem padding interno + `overflow-hidden`
 *   no `<section>` para nada “sair” da área da etapa.
 *
 * [NOVO – FEEDBACK & HIGHLIGHT] (2025-08)
 * - ✅ Toast imediato ao criar/remover evento (evento global: lead-followup:created/deleted)
 * - ✅ Destaque verde no card quando o lead tem agendamento:
 *      • otimista (estado local scheduledLeadIds) OU
 *      • flags do backend (has_calendar_event/hasFollowupEvent) OU
 *      • tag "agendado"
 * - ✅ Revalidação do Kanban após criação/remoção do evento (refetchKanban)
 * =============================================================================
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { PhoneCall, UserX, Loader2 } from "lucide-react";

import LeadDetailsModal from "@/pages/campaigns/LeadDetailsModal";
import { updateLeadStatus, updateLeadOptOut } from "@/services/campaignApiService";
import { STATUS_COLUMNS } from "@/constants/kanbanStatus";
import LeadCalendarChip from "@/components/leads/LeadCalendarChip";
import { TagChip } from "@/components/tags/TagChip";
import { TagInput } from "@/components/tags/TagInput";
import leadTagApi from "@/services/leadTagApiService";
import { toast } from "react-hot-toast";

// ------------------ Config de paginação por coluna ------------------
const DEFAULT_VISIBLE = 5;
const INCREMENT = 5;

// Classe base para **todos** os chips/badges ficarem com a MESMA ALTURA
const CHIP_BASE =
  "inline-flex items-center justify-center h-6 leading-6 px-2 rounded-full text-[10px] font-medium min-w-0 whitespace-nowrap truncate";

// [NOVO] Classe de tag com o MESMO visual dos badges (borda + fundo claro)
const TAG_BADGE_CLASS = `${CHIP_BASE} border bg-slate-50 text-slate-700`;

// ------------------ Utilidades de normalização ---------------------
function normalize(s?: string | null) {
  if (!s) return "";
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

/** Formata datas diversas em dd/mm/aaaa (tenta ISO, timestamp, etc.). */
function formatDateBR(input: any): string | null {
  if (!input) return null;
  let d: Date | null = null;

  if (input instanceof Date) d = input;
  else if (typeof input === "number") d = new Date(input);
  else if (typeof input === "string") {
    // tenta ISO/UTC
    const iso = Date.parse(input);
    if (!Number.isNaN(iso)) d = new Date(iso);
    else {
      // tenta dd/mm/aaaa
      const m = input.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{2,4})$/);
      if (m) {
        const [, dd, mm, yyyy] = m;
        d = new Date(Number(yyyy.length === 2 ? "20" + yyyy : yyyy), Number(mm) - 1, Number(dd));
      }
    }
  }
  if (!d || Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Converte "yyyy-mm-dd" (input[type=date]) ou "dd/mm/aaaa" em Date. */
function parseDateAny(s?: string | null): Date | null {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) {
    const [, dd, mm, yyyy] = m.map(Number);
    return new Date(yyyy, mm - 1, dd);
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t);
}

/** Extrai a data de criação do lead como Date (ou null) a partir de várias chaves comuns. */
function getLeadCreatedDate(lead: any): Date | null {
  const src =
    lead?.created_at ??
    lead?.createdAt ??
    lead?.inserted_at ??
    lead?.dataCriacao ??
    lead?.created ??
    null;

  if (!src) return null;
  if (src instanceof Date) return src;
  if (typeof src === "number") return new Date(src);
  if (typeof src === "string") return parseDateAny(src);
  return null;
}



/** Testa se a campanha é de “espontâneos”. */
function isSpontaneousCampaign(name?: string, key?: string) {
  const n = (name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const k = (key || "").toUpperCase();
  return k === "SPONTANEOUS" || /espontane/.test(n);
}

// STATUS_MAP baseado em STATUS_COLUMNS (key normalizada → key)
const STATUS_MAP: Record<string, string> = (STATUS_COLUMNS as any[]).reduce((acc: any, cur: any) => {
  const k = typeof cur === "string" ? cur : cur.key ?? cur.label ?? cur;
  acc[normalize(k)] = typeof cur === "string" ? cur : cur.key ?? cur.label ?? cur;
  return acc;
}, {});

// ------------------ Tipagens alinhadas ao backend -------------------
interface Lead {
  id: number;
  nome: string;
  whatsapp?: string | null;
  status: string;
  opt_out: boolean;
  campos_personalizados?: {
    phone_raw?: string;
    telefone?: string;
    phone?: string;
    tags?: string;
    [k: string]: any;
  };
  phone?: string;

  responsavel?: {
    id?: string | number;
    name?: string;
    nome?: string;
    email?: string;
    [k: string]: any;
  };

  tags?: Array<string | { nome?: string; name?: string; label?: string }>;
  etiquetas?: Array<string | { nome?: string; name?: string; label?: string }>;
  labels?: Array<string | { nome?: string; name?: string; label?: string }>;
  categorias?: Array<string | { nome?: string; name?: string; label?: string }>;
  tag_list?: string[] | string;

  [key: string]: any;
}

interface KanbanBoardProps {
  kanban: Record<string, Lead[]> | Lead[];
  campaignId: number;
  campaign?: {
    id: number;
    nome: string;
    systemKey?: string;
    initialMessage?: string;
    owner?: { id?: string | number; name?: string; email?: string; [k: string]: any };
    [k: string]: any;
  };
  refetchKanban: () => void;

  // [Opcional] Controle externo de filtro por tags
  tagFilter?: string[];
  tagMatchMode?: "all" | "any";
  onTagFilterChange?: (tags: string[]) => void;
  onTagMatchModeChange?: (m: "all" | "any") => void;
  hideTagFilterUI?: boolean;
}

// ------------------ Helpers de exibição -----------------------------
function getDisplayPhone(lead: Lead): string {
  const w = (lead.whatsapp ?? "").toString().trim();
  if (w && w !== "-") return w;
  const c = lead?.campos_personalizados || {};
  const cand = [c.phone_raw, c.telefone, c.phone, lead.phone]
    .map((v) => (v ?? "").toString().trim())
    .filter(Boolean);
  return cand[0] || "";
}

function getOwnerName(lead: Lead, campaign?: KanbanBoardProps["campaign"]): string {
  const fromLead =
    lead?.responsavel?.name ||
    (lead as any)?.responsavel?.nome ||
    lead?.responsavel?.email ||
    "";
  if (fromLead) return fromLead;
  const fromCamp = campaign?.owner?.name || campaign?.owner?.email || "";
  return fromCamp || "";
}

/** Extrai tags do lead (array ou CSV). */
function extractLeadTags(lead: Lead): string[] {
  const arrs: any[] = [];
  const pushIfArray = (v: any) => Array.isArray(v) && arrs.push(...v);

  pushIfArray(lead.tags);
  pushIfArray(lead.etiquetas);
  pushIfArray(lead.labels);
  pushIfArray(lead.categorias);
  pushIfArray(Array.isArray(lead.tag_list) ? lead.tag_list : undefined);

  const csvFromCustom =
    (lead.campos_personalizados && lead.campos_personalizados.tags) ||
    (typeof (lead as any).tags === "string" ? (lead as any).tags : undefined) ||
    (typeof lead.tag_list === "string" ? lead.tag_list : undefined);

  if (typeof csvFromCustom === "string") {
    const parsed = csvFromCustom
      .split(/[;,|]/)
      .map((s) => s.trim())
      .filter(Boolean);
    arrs.push(...parsed);
  }

  const flat: string[] = arrs
    .map((t) => (typeof t === "string" ? t : t?.nome || t?.name || t?.label || ""))
    .map((t) => t.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const uniq: string[] = [];
  for (const t of flat) {
    const key = normalize(t);
    if (!seen.has(key)) {
      seen.add(key);
      uniq.push(t);
    }
  }
  return uniq;
}

/**
 * KanbanBoard Component
 */
export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  kanban,
  campaignId,
  campaign,
  refetchKanban,
  tagFilter,
  tagMatchMode,
  onTagFilterChange,
  onTagMatchModeChange,
  hideTagFilterUI,
}) => {
  const navigate = useNavigate();

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loadingLeadId, setLoadingLeadId] = useState<number | null>(null);

  // ✅ NOVO: controla visualmente quais leads têm agendamento ativo (optimistic/local)
  const [scheduledLeadIds, setScheduledLeadIds] = useState<Set<number>>(new Set());

  // ✅ NOVO: ouvintes globais para criação/remoção de eventos no Calendar
  // Dispare isso em quem cria/exclui o evento (ex.: LeadFollowupModal):
  //   window.dispatchEvent(new CustomEvent("lead-followup:created", { detail: { leadId, event } }));
  //   window.dispatchEvent(new CustomEvent("lead-followup:deleted", { detail: { leadId } }));
  useEffect(() => {
    function onCreated(ev: Event) {
      const detail = (ev as CustomEvent)?.detail || {};
      const id = Number(detail?.leadId);
      if (!id) return;

      // feedback imediato
      toast.success("✅ Agendamento criado no Google Calendar");

      // destaca o card agora (optimistic)
      setScheduledLeadIds(prev => new Set(prev).add(id));

      // revalida o board (mantém legado)
      try { refetchKanban(); } catch {}
    }

    function onDeleted(ev: Event) {
      const detail = (ev as CustomEvent)?.detail || {};
      const id = Number(detail?.leadId);
      if (!id) return;

      toast("Evento removido do Calendar");
      setScheduledLeadIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      try { refetchKanban(); } catch {}
    }

    window.addEventListener("lead-followup:created" as any, onCreated);
    window.addEventListener("lead-followup:deleted" as any, onDeleted);
    return () => {
      window.removeEventListener("lead-followup:created" as any, onCreated);
      window.removeEventListener("lead-followup:deleted" as any, onDeleted);
    };
  }, [refetchKanban]);

  // Filtro de tags (controlado externamente ou internamente)
  const [internalTagFilter, setInternalTagFilter] = useState<string[]>([]);
  const [internalTagMatchMode, setInternalTagMatchMode] = useState<"all" | "any">("all");

  // Filtro por data (intervalo opcional) no formato "yyyy-mm-dd"
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  const effTagFilter = tagFilter ?? internalTagFilter;
  const setEffTagFilter = onTagFilterChange ?? setInternalTagFilter;

  const effTagMatchMode = tagMatchMode ?? internalTagMatchMode;
  const setEffTagMatchMode = onTagMatchModeChange ?? setInternalTagMatchMode;

  const addTagToFilter = (name: string) =>
    setEffTagFilter((prev) => (prev.includes(name) ? prev : [...prev, name]));
  const removeTagFromFilter = (name: string) =>
    setEffTagFilter((prev) => prev.filter((t) => normalize(t) !== normalize(name)));

  // Cache de tags por lead (API secundária)
  const [tagsByLeadId, setTagsByLeadId] = useState<Record<number, string[]>>({});

  async function fetchTagsForLead(leadId: number) {
    try {
      const res = await leadTagApi.list(leadId);
      const names = (Array.isArray(res) ? res : [])
        .map((t: any) => t?.name ?? t?.label ?? t?.nome ?? "")
        .filter(Boolean);
      setTagsByLeadId((prev) => ({ ...prev, [leadId]: names }));
    } catch {
      // noop
    }
  }

  const getLeadTags = (lead: Lead) => {
    const raw = extractLeadTags(lead);
    const api = tagsByLeadId[lead.id];
    return (api?.length ? api : raw).map((t) => t.trim()).filter(Boolean);
  };

  const leadMatchesTagFilter = (lead: Lead) => {
    if (!effTagFilter.length) return true;
    const tagsNorm = getLeadTags(lead).map((t) => normalize(t));
    const wanted = effTagFilter.map((t) => normalize(t));
    return effTagMatchMode === "all"
      ? wanted.every((t) => tagsNorm.includes(t))
      : wanted.some((t) => tagsNorm.includes(t));
  };

  const leadMatchesDateFilter = (lead: Lead) => {
    if (!dateFrom && !dateTo) return true;
  
    const created = getLeadCreatedDate(lead);
    if (!created) return false; // se há filtro de data e o lead não tem data, esconde
  
    const atStart = (d: Date) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const atEnd   = (d: Date) => { const x = new Date(d); x.setHours(23,59,59,999); return x; };

const createdNorm = atStart(created);

const from = dateFrom ? atStart(parseDateAny(dateFrom)!) : null;
const to   = dateTo   ? atEnd(parseDateAny(dateTo)!)     : null;

if (from && createdNorm < from) return false;
if (to   && createdNorm > to)   return false;

    return true;
  };

  // Paginação por coluna (legado)
  const [visibleByColumn, setVisibleByColumn] = useState<Record<string, number>>({});
  const makeColKey = (statusKey: string) => `${campaign?.id || campaignId}::${statusKey}`;
  const getVisible = (statusKey: string) => visibleByColumn[makeColKey(statusKey)] ?? DEFAULT_VISIBLE;
  const incVisible = (statusKey: string, inc = INCREMENT) =>
    setVisibleByColumn((prev) => ({
      ...prev,
      [makeColKey(statusKey)]: (prev[makeColKey(statusKey)] ?? DEFAULT_VISIBLE) + inc,
    }));
  const resetVisible = (statusKey: string) =>
    setVisibleByColumn((prev) => ({ ...prev, [makeColKey(statusKey)]: DEFAULT_VISIBLE }));

  // Prefetch de tags (reduz salto visual)
  React.useEffect(() => {
    const leadsArr = Array.isArray(kanban) ? (kanban as Lead[]) : Object.values(kanban || {}).flat();
    leadsArr.slice(0, 40).forEach((l) => {
      if (!extractLeadTags(l).length && !tagsByLeadId[l.id]) {
        fetchTagsForLead(l.id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanban]);

  // ------------------ Ações ------------------
  const handleDrop = async (lead: Lead, newStatus: string) => {
    setLoadingLeadId(lead.id);
    try {
      await updateLeadStatus(lead.id, newStatus);
      refetchKanban();
    } finally {
      setLoadingLeadId(null);
    }
  };

  const handleOptOutToggle = async (leadId: number, current: boolean) => {
    setLoadingLeadId(leadId);
    try {
      await updateLeadOptOut(leadId, !current);
      refetchKanban();
      if (selectedLead && selectedLead.id === leadId) {
        setSelectedLead({ ...selectedLead, opt_out: !current });
      }
    } finally {
      setLoadingLeadId(null);
    }
  };

  const openLeadModal = (lead: Lead) => {
    setSelectedLead(lead);
    setModalOpen(true);
    if (!tagsByLeadId[lead.id]) {
      fetchTagsForLead(lead.id);
    }
  };

  const handlePhoneClick = (lead: Lead) => {
    const displayPhone = getDisplayPhone(lead);
    if (!displayPhone) return;
    const numero = displayPhone.replace(/\D/g, "");
    if (!numero) return;

    navigate(`/conversas/${numero}`, {
      state: {
        lead: { ...lead, whatsapp: displayPhone },
        campaign: campaign
          ? { id: campaign.id, nome: campaign.nome, initialMessage: campaign.initialMessage }
          : { id: campaignId, nome: "", initialMessage: "" },
        campaignId: campaign?.id || campaignId,
        fromKanban: true,
      },
    });
  };

  // ------------------ Responsividade por coluna ------------------
  const gridRef = useRef<HTMLDivElement>(null);
  const [colWidth, setColWidth] = useState(320);

  const columnCount = Object.keys(
    Array.isArray(kanban)
      ? (kanban as Lead[]).reduce((acc, l) => {
          const colKey = STATUS_MAP[normalize(l?.status)] ?? "Entrada";
          (acc[colKey] ||= []).push(l);
          return acc;
        }, {} as Record<string, Lead[]>)
      : (kanban as Record<string, Lead[]>) || {}
  ).length || (STATUS_COLUMNS as any[]).length;

  useLayoutEffect(() => {
    if (!gridRef.current) return;
    const el = gridRef.current;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const gap = 16; // gap-4
      const cols = Math.max(1, columnCount);
      setColWidth(Math.floor((w - gap * (cols - 1)) / cols));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [columnCount]);

  // Regras de responsividade para conteúdo dos cards
  const showCampaignBadge = colWidth >= 280;
  const showOwnerBadge   = colWidth >= 240;
  const showPhoneText    = colWidth >= 260;
  const tagsLimit = colWidth >= 360 ? 4
                  : colWidth >= 320 ? 3
                  : colWidth >= 280 ? 2
                  : colWidth >= 240 ? 1
                  : 0;

  // ------------------ Render do Card ------------------
  const renderLeadCard = (lead: Lead) => {
    const displayPhone = getDisplayPhone(lead);
    const digits = displayPhone.replace(/\D/g, "");
    const ownerName = getOwnerName(lead, campaign);
    const rawTags = extractLeadTags(lead);
    const apiTags = tagsByLeadId[lead.id];
    let tags = (apiTags?.length ? apiTags : rawTags).map(t => t.trim()).filter(Boolean);

    // Remove “espontâneo” dos tags quando já sinalizamos por campanha/sistema
    const isSpontaneous = (lead as any)?.isSpontaneous || isSpontaneousCampaign(campaign?.nome, campaign?.systemKey);
    tags = tags.filter(t => normalize(t) !== "espontaneo");

    // Data de inscrição sempre dd/mm/aaaa (mais robusta)
    const createdAt =
      (lead as any).created_at ||
      (lead as any).createdAt ||
      (lead as any).inserted_at ||
      (lead as any).dataCriacao ||
      (lead as any).created; // tenta chaves comuns
    const createdBR = formatDateBR(createdAt);

    // Verde no calendário se houver qualquer indicativo de follow-up
    const hasCalendarFlag =
      scheduledLeadIds.has(lead.id) ||
      Boolean((lead as any)?.has_calendar_event) ||
      Boolean((lead as any)?.hasFollowupEvent) ||
      Boolean((lead as any)?.next_followup) ||
      Boolean((lead as any)?.followupAt) ||
      Boolean((lead as any)?.follow_up_at) ||
      Boolean((lead as any)?.agendamento) ||
      rawTags.some(t => normalize(String(t)) === "agendado");

    const showCampBadge = showCampaignBadge && !isSpontaneousCampaign(campaign?.nome, campaign?.systemKey);

    return (
      <div
        key={lead.id}
        className={[
          "rounded-2xl shadow p-3 mb-3 cursor-pointer border transition relative bg-white",
          "hover:ring-2 hover:ring-blue-400",
          hasCalendarFlag
            ? "border-emerald-400 ring-1 ring-emerald-300 bg-emerald-50/40" // ✅ destaque verde
            : "border-slate-200"
        ].join(" ")}
        draggable={!lead.opt_out}
        onClick={() => openLeadModal(lead)}
        onDragStart={(e) => {
          if (!lead.opt_out) e.dataTransfer.setData("leadId", String(lead.id));
          else e.preventDefault();
        }}
        style={{ opacity: loadingLeadId === lead.id ? 0.4 : 1 }}
      >
        {/* Data de inscrição no topo direito (sempre visível) */}
        {createdBR && (
          <div
            className="absolute top-2 right-2 text-[10px] text-gray-500"
            title="Data de inscrição"
          >
            {createdBR}
          </div>
        )}

        {/* Título + Opt-out */}
        <div className="flex items-center gap-2">
          <span className="font-bold text-xs">{lead.nome || "Sem Nome"}</span>
          {lead.opt_out && (
            <Badge className={`${CHIP_BASE} !bg-rose-100 !text-rose-700 !border !border-rose-200 ml-1`}>
              <UserX size={12} className="mr-1" />
              Opt-out
            </Badge>
          )}
        </div>

        {/* Telefone + Calendário (ícone-only) */}
        <div className="flex items-center gap-2 mt-1">
          {displayPhone ? (
            lead.whatsapp && digits ? (
              <button
                type="button"
                className="text-green-700 hover:underline flex items-center bg-transparent border-0 p-0 m-0"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePhoneClick(lead);
                }}
                title="Abrir conversa interna"
              >
                <PhoneCall size={15} />
                {showPhoneText && <span className="ml-1">{displayPhone}</span>}
              </button>
            ) : (
              <a
                href={`tel:${digits}`}
                onClick={(e) => e.stopPropagation()}
                className="text-blue-700 hover:underline flex items-center"
                title="Ligar"
              >
                <PhoneCall size={15} />
                {showPhoneText && <span className="ml-1">{displayPhone}</span>}
              </a>
            )
          ) : (
            <span className="text-gray-400 text-xs italic">Telefone não informado</span>
          )}

          {/* Ícone do calendário (herda cor via currentColor). Fica verde se houver follow-up. */}
          <LeadCalendarChip
            lead={{ id: lead.id, nome: lead.nome, email: (lead as any)?.email }}
            disablePopup={true}
            highlight={hasCalendarFlag}
            className={hasCalendarFlag ? "text-emerald-600" : "text-gray-500"}
          />
        </div>

        {/* Badges unificados: Campanha, Responsável e TAGS */}
        <div className="mt-1 flex flex-wrap gap-1.5">
          {/* Mostra badge de campanha exceto em “Espontâneos” (sobra apenas 1 indicador “espontâneo”). */}
          {showCampBadge && (
            <Badge className={`${CHIP_BASE} border bg-slate-50 text-slate-700`} title={campaign?.nome ?? ""}>
              {campaign?.nome ?? ""}
            </Badge>
          )}

          {/* Se for espontâneo (por flag ou por campanha), mostra UM badge “espontâneo” */}
          {isSpontaneous && (
            <Badge className={`${CHIP_BASE} !bg-amber-100 !text-amber-800 !border !border-amber-300`} title="Lead espontâneo">
              espontâneo
            </Badge>
          )}

          {showOwnerBadge && ownerName && (
            <Badge className={`${CHIP_BASE} !bg-blue-100 !text-blue-800 !border !border-blue-300`} title="Responsável">
              {ownerName}
            </Badge>
          )}

          {tags.slice(0, tagsLimit).map((t, i) => (
            <Badge key={i} className={TAG_BADGE_CLASS} title={t}>
              {t}
            </Badge>
          ))}

          {tags.length > tagsLimit && tagsLimit > 0 && (
            <Badge className={TAG_BADGE_CLASS} title={`${tags.length - tagsLimit} tag(s) a mais`}>
              +{tags.length - tagsLimit}
            </Badge>
          )}
        </div>

        {/* Loader posicionado no topo direito (pode sobrepor a data durante carregamento) */}
        {loadingLeadId === lead.id && (
          <Loader2 className="animate-spin absolute top-2 right-2 text-blue-500" size={20} />
        )}
      </div>
    );
  };

  // ------------------ Normalização das colunas ----------------------
  const _raw = kanban && typeof kanban === "object" ? kanban : {};
  const map: Record<string, Lead[]> = Array.isArray(kanban)
    ? (kanban as Lead[]).reduce((acc, l) => {
        const colKey = STATUS_MAP[normalize(l?.status)] ?? "Entrada";
        (acc[colKey] ||= []).push(l);
        return acc;
      }, {} as Record<string, Lead[]>)
    : (_raw as Record<string, Lead[]>);

  const cols: Record<string, Lead[]> = {};
  (STATUS_COLUMNS as any[]).forEach((c) => {
    const key = typeof c === "string" ? c : c.key ?? c.label ?? c;
    cols[key] = [];
  });
  Object.entries(map).forEach(([k, arr]) => {
    const key = STATUS_MAP[normalize(k)] ?? "Entrada";
    cols[key] = (cols[key] || []).concat(arr || []);
  });

  Object.keys(cols).forEach((k) => {
    cols[k] = (cols[k] || []).filter(
      (lead) => leadMatchesTagFilter(lead) && leadMatchesDateFilter(lead)
    );
  });
  

  // ------------------ Render layout ------------------
  return (
    <div className="w-full overflow-x-auto">
      {!hideTagFilterUI && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="w-[150px] md:w-[220px]">
            <TagInput placeholder="Filtrar por tag…" onAdd={(name) => addTagToFilter(name)} />
          </div>

          <div className="flex flex-wrap gap-1">
            {effTagFilter.map((t) => (
              <TagChip key={t} label={t} onRemove={() => removeTagFromFilter(t)} />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setEffTagMatchMode((m) => (m === "all" ? "any" : "all"))}
            className="h-8 px-2 rounded border text-xs bg-white hover:bg-slate-50"
            title="Alternar modo de combinação das tags"
          >
            Modo: {effTagMatchMode === "all" ? "Todas (AND)" : "Qualquer (OR)"}
          </button>

          {effTagFilter.length > 0 && (
  <button
    type="button"
    onClick={() => setEffTagFilter([])}
    className="h-8 px-2 rounded border text-xs bg-white hover:bg-slate-50"
  >
    Limpar
  </button>
)}

{/* Filtro por data (intervalo) */}
<div className="flex items-center gap-2">
  <label className="text-xs text-slate-600">De</label>
  <input
    type="date"
    value={dateFrom}
    onChange={(e) => setDateFrom(e.target.value)}
    className="h-8 px-2 rounded border text-xs bg-white"
  />
  <label className="text-xs text-slate-600">até</label>
  <input
    type="date"
    value={dateTo}
    onChange={(e) => setDateTo(e.target.value)}
    className="h-8 px-2 rounded border text-xs bg-white"
  />
  {(dateFrom || dateTo) && (
    <button
      type="button"
      onClick={() => { setDateFrom(""); setDateTo(""); }}
      className="h-8 px-2 rounded border text-xs bg-white hover:bg-slate-50"
      title="Limpar filtro de datas"
    >
      Limpar datas
    </button>
  )}
</div>
</div>

      )}

      {/* Grid: colunas sempre na mesma linha ≥1000px */}
      <div
        ref={gridRef}
        className="grid gap-4 pb-4 grid-cols-1 min-[1000px]:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
        style={{ ["--cols" as any]: String((STATUS_COLUMNS as any[]).length) }}
      >
        {(STATUS_COLUMNS as any[]).map((col) => {
          const key = typeof col === "string" ? col : col.key ?? col.label ?? col;
          const label = typeof col === "string" ? col : col.label ?? col.key ?? col;
          const color = typeof col === "string" ? "" : col.color ?? "";
          const leads = cols[key] || [];
          const visible = getVisible(key);

          return (
            <section
              key={key}
              className={`min-w-0 rounded-2xl shadow-md flex flex-col overflow-visible ${color}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const leadId = Number(e.dataTransfer.getData("leadId"));
                const draggedLead = Object.values(cols).flat().find((l) => l.id === leadId);
                if (draggedLead && normalize(draggedLead.status) !== normalize(key) && !draggedLead.opt_out) {
                  handleDrop(draggedLead, key);
                }
              }}
            >
              {/* Wrapper com padding interno para o conteúdo da coluna */}
              <div className="px-3 pt-3 pb-1">
                {/* Header da coluna: título e contador alinhados e dentro da área */}
                <div className="relative z-10 flex items-center justify-between gap-2 py-2 mb-2">
                  <span className="font-bold text-sm h-6 leading-6 truncate">{label}</span>
                  <Badge className={`${CHIP_BASE} bg-slate-100 text-slate-700 tabular-nums shrink-0`}>
                    {leads.length || 0}
                  </Badge>
                </div>

                <div>
                  {leads.length === 0 ? (
                    <div className="text-xs text-muted-foreground opacity-80 mb-3">Nenhum lead aqui</div>
                  ) : (
                    <>
                      {leads.slice(0, visible).map((lead) => renderLeadCard(lead))}

                      <div className="flex items-center gap-3 mt-1">
                        {leads.length > visible && (
                          <button
                            type="button"
                            className="text-xs text-blue-700 hover:underline self-start"
                            onClick={() => incVisible(key, INCREMENT)}
                          >
                            Ver mais ({leads.length - visible})
                          </button>
                        )}
                        {visible > DEFAULT_VISIBLE && (
                          <button
                            type="button"
                            className="text-xs text-blue-700 hover:underline self-start"
                            onClick={() => resetVisible(key)}
                          >
                            Ver menos
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Modal de detalhes do lead (legado mantido) */}
      <LeadDetailsModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        lead={selectedLead}
        onOptOutToggle={handleOptOutToggle}
        onConfirm={refetchKanban}
        onAfterTagChange={() => {
          if (selectedLead?.id) fetchTagsForLead(selectedLead.id);
          refetchKanban();
        }}
      />
    </div>
  );
};
