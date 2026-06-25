// frontend/src/components/campaigns/NewLeadModal.tsx

/**
 * ============================================================================
 * ✅ NewLeadModal.tsx
 * ----------------------------------------------------------------------------
 * Modal de Criação Manual de Lead para Campanhas.
 *
 * Objetivo:
 * - Permitir ao usuário criar leads manualmente para uma campanha.
 * - Usuário digita WhatsApp como brasileiro digita (41991418675).
 * - Backend recebe no padrão internacional (+5541991418675).
 *
 * Correções implementadas:
 * - O <select> agora trabalha com **ID da campanha** (value = campaignId).
 * - Hidratação automática dos **Campos Personalizados** definidos na campanha.
 * - Validação de `required` e renderização por `type` (texto, número, select,
 *   data e boolean).
 * - Envio mantendo **compatibilidade legada**: `campanha` (nome) + `campos_personalizados`.
 *
 * Dependências externas:
 * - fetchAllCampaigns(), fetchCampaignFields(), createLead() ➜ campaignApiService.ts
 * - toast ➜ react-hot-toast
 * ============================================================================
 */

import { useEffect, useMemo, useState } from "react";
import {
  fetchAllCampaigns,
  fetchCampaignFields,
  createLead,
} from "@/services/campaignApiService";
import toast from "react-hot-toast";

/** Tipos utilitários */
type CampaignItem = { id: number; name: string } & Record<string, any>;

type FieldDef = {
  id: number;
  key: string; // chave técnica que deve ser usada no payload
  label: string; // rótulo visível
  type: string; // "text" | "number" | "select" | "date" | "boolean" | ...
  required?: boolean;
  order?: number;
  options?: unknown; // array/obj/string (normalizamos no cliente)
};

interface Props {
  onClose: () => void;
  onLeadCreated?: () => void;
}

/** Util: slug seguro para fallback de chave */
function toSafeKey(label: string) {
  return (label || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

/** Util: normaliza lista de opções vinda do backend */
function normalizeOptions(options: unknown): string[] {
  if (!options) return [];
  if (Array.isArray(options)) return options.map((o) => String(o));
  if (typeof options === "string")
    return options
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  if (typeof options === "object")
    return Object.values(options as Record<string, unknown>).map((v) =>
      String(v)
    );
  return [];
}

/** Util: converte BR para E.164 (+55XXXXXXXXXXX) com validação simples */
function brToE164(input: string): string | null {
  const digits = (input || "").replace(/\D/g, "");
  // BR válido: 10 ou 11 dígitos (com/sem nono dígito)
  if (digits.length < 10 || digits.length > 11) return null;
  return `+55${digits}`;
}

export default function NewLeadModal({ onClose, onLeadCreated }: Props) {
  // Campos básicos
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  // Campanhas
  const [campanhas, setCampanhas] = useState<CampaignItem[]>([]);
  const [campaignId, setCampaignId] = useState<number | "">("");

  // Definições e valores de Campos Personalizados da campanha selecionada
  const [fieldDefs, setFieldDefs] = useState<FieldDef[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, string | boolean>>({});

  const [loading, setLoading] = useState(false);

  // Carrega campanhas no mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetchAllCampaigns();
        const arr: any[] = Array.isArray(res)
          ? res
          : Array.isArray(res?.campaigns)
          ? res.campaigns
          : [];
        const normalized: CampaignItem[] = arr.map((c: any) => ({
          id: c.id,
          name: c.name ?? c.nome ?? String(c.id),
          ...c,
        }));
        setCampanhas(normalized);
      } catch (err) {
        console.error(err);
        toast.error("Erro ao carregar campanhas");
        setCampanhas([]);
      }
    })();
  }, []);

  // Hidrata campos personalizados ao trocar de campanha
  useEffect(() => {
    setFieldDefs([]);
    setFieldValues({});
    if (!campaignId) return;

    (async () => {
      try {
        const defsRaw = await fetchCampaignFields(Number(campaignId));
        // Normalização defensiva
        const defs: FieldDef[] = (Array.isArray(defsRaw) ? defsRaw : []).map(
          (d: any, idx: number) => ({
            id: Number(d.id ?? idx + 1),
            key: String(d.key ?? toSafeKey(d.label ?? `campo_${idx + 1}`)),
            label: String(d.label ?? d.key ?? `Campo ${idx + 1}`),
            type: String(d.type ?? "text").toLowerCase(),
            required: Boolean(d.required ?? false),
            order: Number.isFinite(d.order) ? Number(d.order) : idx + 1,
            options: d.options,
          })
        );
        defs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setFieldDefs(defs);

        // Inicializa valores (string vazia/false)
        const initVals: Record<string, string | boolean> = {};
        defs.forEach((f) => {
          initVals[f.key] = f.type === "boolean" ? false : "";
        });
        setFieldValues(initVals);
      } catch (err) {
        console.error(err);
        toast.error("Erro ao carregar campos da campanha");
      }
    })();
  }, [campaignId]);

  // Nome da campanha selecionada (para compatibilidade do payload legado)
  const campaignName = useMemo(() => {
    if (!campaignId) return "";
    return campanhas.find((c) => c.id === Number(campaignId))?.name ?? "";
  }, [campaignId, campanhas]);

  // Atualiza valor individual de um campo personalizado
  function setFieldValue(key: string, value: string | boolean) {
    setFieldValues((prev) => ({ ...prev, [key]: value }));
  }

  // Valida campos required
  function validateRequired(): string | null {
    for (const f of fieldDefs) {
      if (!f.required) continue;
      const v = fieldValues[f.key];
      if (f.type === "boolean") {
        // boolean sempre presente; não valida vazio
        continue;
      }
      if (v === undefined || v === null || String(v).trim() === "") {
        return `Preencha o campo obrigatório: ${f.label}`;
      }
    }
    return null;
  }

  // Envia o formulário
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nome.trim() || !whatsapp.trim() || !campaignId) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }

    const e164 = brToE164(whatsapp);
    if (!e164) {
      toast.error("Número de WhatsApp inválido. Digite como 41991418675");
      return;
    }

    const reqErr = validateRequired();
    if (reqErr) {
      toast.error(reqErr);
      return;
    }

    try {
      setLoading(true);

      // Monta objeto { key: value } apenas com chaves definidas
      const custom: Record<string, any> = {};
      fieldDefs.forEach((f) => {
        const v = fieldValues[f.key];
        if (f.type === "boolean") {
          custom[f.key] = Boolean(v);
        } else if (v !== undefined && v !== null && String(v).length > 0) {
          custom[f.key] = String(v);
        } else if (f.required) {
          // required já foi validado; aqui só garante presença
          custom[f.key] = "";
        }
      });

      await createLead({
        nome: nome.trim(),
        whatsapp: e164,
        // ✅ Compat legado: backend espera *nome* da campanha no campo `campanha`
        campanha: campaignName,
        campos_personalizados:
          Object.keys(custom).length > 0 ? custom : undefined,
      });

      toast.success("Lead criado com sucesso!");
      onLeadCreated?.();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.error || "Erro ao criar lead");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-xl p-6 relative">
        <h2 className="text-xl font-bold mb-4">Criar Novo Lead</h2>

        <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Nome */}
          <div>
            <label className="block text-sm font-medium">Nome *</label>
            <input
              type="text"
              className="w-full border p-2 rounded"
              placeholder="Ex: João da Silva"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />
          </div>

          {/* WhatsApp */}
          <div>
            <label className="block text-sm font-medium">WhatsApp *</label>
            <input
              type="tel"
              className="w-full border p-2 rounded"
              placeholder="Ex: 41999999999"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              Digite apenas números (com DDD). Converteremos para +55 automaticamente.
            </p>
          </div>

          {/* Campanha (ID) */}
          <div>
            <label className="block text-sm font-medium">Campanha *</label>
            <select
              className="w-full border p-2 rounded"
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value ? Number(e.target.value) : "")}
              required
            >
              <option value="">Selecione uma campanha</option>
              {(Array.isArray(campanhas) ? campanhas : []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Campos Personalizados da Campanha */}
          <div>
            <label className="block text-sm font-medium">Campos Personalizados</label>

            {!campaignId ? (
              <p className="text-sm text-gray-500">
                Selecione uma campanha para carregar os campos personalizados.
              </p>
            ) : fieldDefs.length === 0 ? (
              <p className="text-sm text-gray-500">Esta campanha não possui campos personalizados.</p>
            ) : (
              <div className="space-y-3">
                {fieldDefs.map((f) => {
                  const value = fieldValues[f.key];
                  const opts = normalizeOptions(f.options);
                  const commonProps = {
                    id: f.key,
                    required: Boolean(f.required),
                  };

                  return (
                    <div key={f.key}>
                      <label htmlFor={f.key} className="block text-sm font-medium">
                        {f.label} {f.required ? "*" : ""}
                      </label>

                      {/* Renderização por tipo */}
                      {f.type === "number" ? (
                        <input
                          {...commonProps}
                          type="number"
                          className="w-full border p-2 rounded"
                          value={String(value ?? "")}
                          onChange={(e) => setFieldValue(f.key, e.target.value)}
                        />
                      ) : f.type === "select" && opts.length > 0 ? (
                        <select
                          {...commonProps}
                          className="w-full border p-2 rounded"
                          value={String(value ?? "")}
                          onChange={(e) => setFieldValue(f.key, e.target.value)}
                        >
                          <option value="">Selecione...</option>
                          {opts.map((o, i) => (
                            <option key={`${f.key}_${i}`} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      ) : f.type === "date" ? (
                        <input
                          {...commonProps}
                          type="date"
                          className="w-full border p-2 rounded"
                          value={String(value ?? "")}
                          onChange={(e) => setFieldValue(f.key, e.target.value)}
                        />
                      ) : f.type === "boolean" ? (
                        <div className="flex items-center gap-2">
                          <input
                            {...commonProps}
                            type="checkbox"
                            className="h-4 w-4"
                            checked={Boolean(value)}
                            onChange={(e) => setFieldValue(f.key, e.target.checked)}
                          />
                          <span className="text-sm text-gray-700">Marcar</span>
                        </div>
                      ) : (
                        // default: text
                        <input
                          {...commonProps}
                          type="text"
                          className="w-full border p-2 rounded"
                          value={String(value ?? "")}
                          onChange={(e) => setFieldValue(f.key, e.target.value)}
                          placeholder={`Digite ${f.label.toLowerCase()}`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ações */}
          <div className="flex justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-50 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50 text-sm"
            >
              {loading ? "Salvando..." : "Criar Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
