// frontend/src/pages/campaigns/LeadDetailsModal.tsx
/**
 * =============================================================================
 * LeadDetailsModal – Modal Detalhado do Lead e Histórico de Mensagens
 * -----------------------------------------------------------------------------
 * [Fluxo PRO]
 * - Ao salvar/agendar follow-up:
 *   1) Mostra toast de sucesso ✅ (feedback imediato)
 *   2) Atualiza o estado local do modal (existing) de forma otimista
 *   3) Emite um evento global `calendar:refresh` p/ a Agenda reagir (próximos/diário)
 *   4) Dispara `onConfirm?.()` p/ o chamador (Kanban) refazer o fetch e pintar o card
 *
 * Mantém toda a lógica legada. Apenas adiciona UX e sincronização da UI.
 * =============================================================================
 */

import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PhoneCall, UserX, MessageCircle, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { TagChip } from "@/components/tags/TagChip";
import { TagInput } from "@/components/tags/TagInput";
import leadTagApi, { type LeadTagItem } from "@/services/leadTagApiService";
import { LeadFollowupModal } from "@/components/leads/LeadFollowupModal";
import { fetchLeadEvent } from "@/services/googleCalendarApi";

/** ============================================================================
 * Flags de exibição
 * ========================================================================== */
const SHOW_LEAD_ID = false;
const SHOW_MESSAGE_HISTORY = false;

interface Message {
  id: number;
  mensagem: string;
  status: string;
  enviado_em: string;
  erro?: string;
}

interface LeadDetailsModalProps {
  open: boolean;
  onClose: () => void;
  lead: any;
  onOptOutToggle: (leadId: number, current: boolean) => void;
  onConfirm?: () => void;          // usado para pedir um refetch no pai
  onAfterTagChange?: () => void;
}

/* ============================================================================ */
/* Helpers de apresentação                                                      */
/* ============================================================================ */
const prettyLabel = (s: string) =>
  String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const normalizeKey = (k: string) => String(k || "");
const stripCampoPrefix = (k: string) => String(k || "").replace(/^campo[_-]?/i, "");

function getDisplayPhone(lead: any): string {
  const w = (lead?.whatsapp ?? "").toString().trim();
  const isValidWpp = w !== "" && w !== "-";
  if (isValidWpp) return w;

  const cp = lead?.campos_personalizados || {};
  const candidates = [cp?.phone_raw, cp?.telefone, cp?.phone, lead?.phone]
    .map((v: any) => (v ?? "").toString().trim())
    .filter(Boolean);

  return candidates[0] || "";
}

function getOwnerName(lead: any): string {
  const fromLead =
    lead?.responsavel?.name ||
    lead?.responsavel?.nome ||
    lead?.responsavel?.email ||
    "";
  if (fromLead) return String(fromLead);

  const fromCampaign =
    lead?.campaign?.owner?.name ||
    lead?.campaign?.owner?.email ||
    "";
  return fromCampaign ? String(fromCampaign) : "";
}

function buildCustomFieldsDict(lead: any): Record<string, string> {
  const dict: Record<string, string> = {};
  const fromRecord = (rec: any) => {
    if (rec && typeof rec === "object" && !Array.isArray(rec)) {
      Object.entries(rec).forEach(([k, v]) => {
        const key = normalizeKey(k);
        const label = String(v ?? "");
        if (label) {
          dict[key] = label;
          dict[stripCampoPrefix(key)] = label;
        }
      });
    }
  };
  const fromArray = (arr: any[]) => {
    if (Array.isArray(arr)) {
      arr.forEach((it: any) => {
        if (!it || typeof it !== "object") return;
        const key =
          it.id ?? it.key ?? it.chave ?? it.identificador ?? it.identificador_campo ?? it.campo ?? null;
        const label = it.label ?? it.nome ?? it.name ?? it.titulo ?? it.title ?? null;
        if (key && label) {
          const k = normalizeKey(key);
          const l = String(label);
          dict[k] = l;
          dict[stripCampoPrefix(k)] = l;
        }
      });
    }
  };

  fromRecord(lead?.metadata_campos_personalizados);
  fromRecord(lead?.custom_fields_meta);
  fromArray(lead?.custom_fields_meta);
  fromArray(lead?.campos_personalizados_meta);
  fromArray(lead?.campanha?.campos);
  fromArray(lead?.campanha?.campos_personalizados);
  fromArray(lead?.campanha?.custom_fields);
  return dict;
}

function parseDateSafe(v: any): Date | null {
  if (!v) return null;
  try {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function formatPtBRDateTime(d: Date) {
  const date = d.toLocaleDateString("pt-BR");
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return { date, time };
}

export default function LeadDetailsModal({
  open,
  onClose,
  lead,
  onOptOutToggle,
  onConfirm,
  onAfterTagChange,
}: LeadDetailsModalProps) {
  if (!open || !lead) return null;

  const isOptOut = !!lead.opt_out;
  const msgHist: Message[] = Array.isArray(lead.mensagens) ? lead.mensagens : [];

  const displayPhone = getDisplayPhone(lead);

  const createdAt =
    parseDateSafe(lead?.created_at ?? lead?.createdAt ?? lead?.inscricao_em ?? lead?.inscrito_em);
  const inscricao = createdAt ? formatPtBRDateTime(createdAt) : null;

  const customDict = buildCustomFieldsDict(lead);

  const camposOcultos = [
    "twitter","category","latitude","longitude","facebook",
    "linkedin","instagram","closinghour","pluscode","imagesfolder",
  ];

  const customValues: Record<string, any> = lead?.campos_personalizados || {};
  const customEntries = Object.entries(customValues)
    .filter(([k]) => !camposOcultos.includes(normalizeKey(k).toLowerCase()))
    .map(([k, v]) => {
      const key = normalizeKey(k);
      const name = customDict[key] || customDict[stripCampoPrefix(key)] || prettyLabel(key);
      return { key, name, value: v };
    });

  const ownerName = getOwnerName(lead);
  const navigate = useNavigate();

  // ================== FOLLOW-UP (evento do lead) ==================
  const [existing, setExisting] = useState<any | null>(null);

  useEffect(() => {
    if (!open || !lead?.id) return;
    fetchLeadEvent(Number(lead.id))
      .then((raw) =>
        setExisting(
          raw
            ? {
                googleEventId: raw.id,
                startUtc: raw.start,
                endUtc: raw.end,
                title: raw.summary,
                notes: raw.description,
              }
            : null
        )
      )
      .catch(() => setExisting(null));
  }, [open, lead?.id]);

  // ✅ NOVO: handler chamado pelo LeadFollowupModal ao criar/editar
  function handleFollowupSaved(evt: {
    googleEventId: string;
    startUtc: string;
    endUtc: string;
    meetLink?: string;
    title?: string;
  }) {
    // 1) Feedback imediato
    toast.success("Agendamento salvo no Google Calendar");

    // 2) Atualização otimista do estado local do modal
    setExisting({
      googleEventId: evt.googleEventId,
      startUtc: evt.startUtc,
      endUtc: evt.endUtc,
      title: evt.title,
      notes: existing?.notes ?? "",
    });

    // 3) Notificar a Agenda (ex.: CampaignCalendarSidebar) para recarregar
    window.dispatchEvent(
      new CustomEvent("calendar:refresh", {
        detail: { type: "saved", event: evt, leadId: lead.id },
      })
    );

    // 4) Pedir ao chamador para fazer refetch do Kanban (pintar card em verde)
    onConfirm?.();
  }

  const openInConversations = () => {
    const raw = String(displayPhone || "");
    const numero = raw.replace(/\D/g, "");
    if (!numero) return;

    const campaignId = lead?.campaign_id ?? lead?.campos_personalizados?.campaign_id ?? null;
    navigate(`/conversas/${numero}`, {
      state: {
        fromKanban: true,
        lead: { id: lead.id, name: lead?.nome ?? lead?.name ?? "", whatsapp: displayPhone },
        campaignId,
      },
    });
  };

  function handleConfirm() {
    try {
      onConfirm?.();
    } finally {
      onClose();
    }
  }

  // TAGS
  const [tags, setTags] = useState<LeadTagItem[]>([]);
  const [loadingTags, setLoadingTags] = useState(false);

  useEffect(() => {
    if (lead?.id) {
      (async () => {
        setLoadingTags(true);
        try {
          const res = await leadTagApi.list(lead.id);
          setTags(res);
        } catch {
          setTags([]);
        } finally {
          setLoadingTags(false);
        }
      })();
    }
  }, [lead?.id]);

  async function handleAddTag(name: string) {
    if (!lead?.id) return;
    const created = await leadTagApi.add(lead.id, name);
    setTags((prev) => (prev.some((t) => t.id === created.id) ? prev : [...prev, created]));
    onAfterTagChange?.();
  }

  async function handleRemoveTag(tagId: string) {
    if (!lead?.id) return;
    await leadTagApi.remove(lead.id, tagId);
    setTags((prev) => prev.filter((t) => t.id !== tagId));
    onAfterTagChange?.();
  }

  // lead mínimo e estável para o Follow-up
  const followupLead = useMemo(
    () => ({ id: lead.id, name: lead.nome, email: (lead as any)?.email }),
    [lead.id, lead.nome, (lead as any)?.email]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="w-[min(960px,95vw)] rounded-2xl bg-white shadow-xl border p-5 md:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg md:text-xl font-semibold leading-tight truncate">
              {lead.nome ?? "Sem nome"}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full border text-gray-600 hover:bg-gray-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 border-t" />

        {/* Grid 2 colunas */}
        <div className="grid gap-6 md:grid-cols-[260px,1fr]">
          {/* Sidebar esquerda */}
          <aside className="space-y-4">
            {/* Etiquetas */}
            <section className="rounded-md border border-gray-200 bg-white/60 shadow-sm">
              <header className="flex items-center justify-between px-3 py-2">
                <h3 className="text-sm font-semibold text-gray-800">Etiquetas</h3>
              </header>
              <div className="px-3 pb-3">
                {loadingTags ? (
                  <div className="text-xs text-gray-500">Carregando tags…</div>
                ) : (
                  <div className="mb-2 min-h-[36px] flex flex-wrap gap-2 rounded-md border border-gray-200 bg-white p-2">
                    {tags.length ? (
                      tags.map((t) => (
                        <TagChip
                          key={t.id}
                          label={t.name}
                          color={t.color}
                          onRemove={() => handleRemoveTag(t.id)}
                        />
                      ))
                    ) : (
                      <span className="text-xs text-gray-400">Nenhuma tag associada</span>
                    )}
                  </div>
                )}
                <TagInput onAdd={handleAddTag} disabled={loadingTags} />
              </div>
            </section>

            {/* Campos personalizados */}
            <section className="rounded-md border border-gray-200 bg-white/60 shadow-sm">
              <header className="flex items-center justify-between px-3 py-2">
                <h3 className="text-sm font-semibold text-gray-800">Campos Personalizados</h3>
                <button className="h-6 w-6 rounded-md border text-gray-500 hover:bg-gray-50">+</button>
              </header>
              <div className="px-3 pb-3">
                {customEntries.length === 0 ? (
                  <div className="text-xs text-gray-500">Nenhum dado disponível.</div>
                ) : (
                  <div className="space-y-2">
                    {customEntries.map((e) => {
                      const valueStr = Array.isArray(e.value)
                        ? e.value.join(", ")
                        : String(e.value ?? "—");
                      return (
                        <div
                          key={e.key}
                          className="grid grid-cols-[1fr,2fr] gap-2 items-start rounded border border-gray-200 bg-white px-2 py-2"
                          title={`${e.name}: ${valueStr}`}
                        >
                          <span className="text-[11px] uppercase tracking-wide text-gray-500">
                            {e.name}
                          </span>
                          <span className="text-sm text-gray-800 whitespace-pre-wrap break-words">
                            {valueStr}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </aside>

          {/* Coluna direita */}
          <section>
            {/* Perfil + status */}
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gray-100" />
              <div className="min-w-0">
                <div className="text-base font-semibold leading-tight">
                  {lead.nome ?? "Sem nome"}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <span>Status:</span>
                  <Badge className="!text-[10px] !px-1.5 !py-0.5">{lead.status ?? "-"}</Badge>
                  {ownerName && (
                    <>
                      <span className="text-gray-300">•</span>
                      <span>Responsável:</span>
                      <Badge variant="secondary" className="!text-[10px] !px-1.5 !py-0.5">
                        {ownerName}
                      </Badge>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Info básicas */}
            <div className="mt-5 space-y-3">
              <div className="flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-gray-500" />
                {displayPhone ? (
                  <button
                    onClick={openInConversations}
                    className="text-sm text-emerald-700 hover:underline"
                    title="Abrir conversa"
                  >
                    {displayPhone}
                  </button>
                ) : (
                  <span className="text-sm text-gray-500">Telefone não informado</span>
                )}
              </div>

              {lead?.campos_personalizados?.email && (
                <div className="flex items-center gap-2">
                  <svg className="h-4 w-4 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                  <span className="text-sm text-gray-800">
                    {String(lead.campos_personalizados.email)}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <svg className="h-4 w-4 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path d="M8 2v4M16 2v4M3 10h18" />
                  <rect x="3" y="6" width="18" height="15" rx="2" />
                </svg>
                <span className="text-sm text-gray-800">
                  {inscricao ? `${inscricao.date} • ${inscricao.time}` : "Data de inscrição —"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <UserX className="h-4 w-4 text-gray-500" />
                {isOptOut ? (
                  <Badge className="!bg-red-50 !text-red-700 !border !border-red-200 !text-[10px] !px-1.5 !py-0.5">
                    Opt-out
                  </Badge>
                ) : (
                  <Badge className="!bg-emerald-50 !text-emerald-700 !border !border-emerald-200 !text-[10px] !px-1.5 !py-0.5">
                    Ativo
                  </Badge>
                )}
              </div>
            </div>

            {/* Ações */}
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Button
                variant={isOptOut ? "default" : "destructive"}
                onClick={() => onOptOutToggle(lead.id, isOptOut)}
                className="text-sm"
              >
                {isOptOut ? "Reativar Opt-in" : "Marcar Opt-out"}
              </Button>
              <Button variant="outline" onClick={openInConversations} className="text-sm">
                Ir para o chat
              </Button>
            </div>

            {/* Agendamento inline (Google Calendar) */}
            <div className="mt-6">
              <LeadFollowupModal
                inline
                open
                onClose={() => {}}
                lead={followupLead}
                existing={existing}
                onSaved={handleFollowupSaved}   // ✅ NOVO: conecta UX + sincronização
              />
            </div>

            {/* Histórico (opcional) */}
            {SHOW_MESSAGE_HISTORY && (
              <div className="mt-6">
                <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                  <MessageCircle className="h-4 w-4" /> Histórico de Mensagens
                </div>

                {msgHist.length === 0 ? (
                  <div className="text-xs text-gray-500">Nenhuma mensagem enviada ainda.</div>
                ) : (
                  <div className="max-h-60 overflow-y-auto pr-1 space-y-2">
                    {msgHist
                      .slice()
                      .sort((a, b) => (a.enviado_em < b.enviado_em ? 1 : -1))
                      .map((msg) => {
                        const ok = msg.status === "enviado";
                        return (
                          <div
                            key={msg.id}
                            className={`rounded border p-2 text-sm ${
                              ok ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs text-gray-600">
                                {msg.enviado_em?.slice(0, 19).replace("T", " ")}
                              </span>
                              <Badge className={`!text-[10px] !px-1.5 !py-0.5 ${ok ? "!bg-emerald-100" : "!bg-red-100"}`}>
                                {ok ? "Enviado" : "Erro"}
                              </Badge>
                            </div>
                            <div className="mt-1 text-gray-800">{msg.mensagem}</div>
                            {msg.erro && <div className="mt-1 text-xs text-red-700">Falha: {msg.erro}</div>}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 min-w-[112px] items-center justify-center rounded-md border border-input bg-transparent px-4 text-sm font-medium text-foreground shadow-sm hover:bg-accent focus:outline-none focus:ring-2 focus:ring-ring"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex h-9 min-w-[112px] items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring"
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}
