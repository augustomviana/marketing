// frontend/src/components/ExtractionLeadsModal.tsx

/**
 * =============================================================================
 * frontend/src/components/ExtractionLeadsModal.tsx
 * -----------------------------------------------------------------------------
 * Modal de visualização dos leads extraídos de uma extração GMap.
 * Agora desacoplado do modal de importação (ImportToCampaignModal), que deve
 * ser renderizado externamente no componente pai.
 * - Disparador do modal de importação via função `onOpenImport(leads)`
 * - A lógica de importação continua intacta e comentada
 *
 * [AJUSTE - TELEFONE]
 * - Fallback robusto para campos: phone || phoneNumber || whatsapp || formattedPhone.
 * - Exibição como link tel: quando houver número.
 * - Sem alterar serviços/rotas; apenas tolerância a diferentes aliases vindos da API.
 *
 * [AJUSTE - EXPORTAÇÃO CSV]
 * - Exportação em CSV (PapaParse) com BOM e `;` compatível com Excel pt-BR.
 * - Células sanitizadas contra CSV Injection (=, +, -, @) e quebras de linha.
 * - Cabeçalho fixo mesmo com lista vazia.
 *
 * [AJUSTE - UI / SCROLL]
 * - Removido o “scroll interno” da tabela para evitar duplo scroll.
 * - Apenas o CONTEÚDO DO MODAL rola (max-h 80vh + overflow-y-auto).
 * - Bloqueia o scroll do BODY enquanto o modal estiver aberto.
 * =============================================================================
 */

import React, { useEffect, useState } from "react";
import { Instagram, Facebook, Linkedin, Twitter } from "lucide-react";
import Papa from "papaparse";

interface Lead {
  id: string;
  name: string;
  phone?: string | null;
  phoneNumber?: string | null;
  whatsapp?: string | null;
  formattedPhone?: string | null;
  email: string;
  address: string;
  website: string;
  status: string;
  category?: string;
  createdAt: string;
  imagesFolder?: string | null; // compatibilidade
  instagram?: string | null;
  facebook?: string | null;
  linkedin?: string | null;
  twitter?: string | null;
}

interface Props {
  extractionId: string;
  open: boolean;
  onClose: () => void;
  onOpenImport?: (leads: Lead[]) => void;
}

const STATUS_OPTIONS = [
  { value: "", label: "Todos os Status" },
  { value: "PENDING", label: "Pendente" },
  { value: "RUNNING", label: "Em Execução" },
  { value: "FINISHED", label: "Concluído" },
  { value: "FAILED", label: "Falhou" },
  { value: "CANCELLED", label: "Cancelado" },
];

function SocialLink({ platform, url }: { platform: string; url?: string | null }) {
  if (!url) return null;
  const iconsMap: Record<string, JSX.Element> = {
    instagram: <Instagram className="w-5 h-5" />,
    facebook: <Facebook className="w-5 h-5" />,
    linkedin: <Linkedin className="w-5 h-5" />,
    twitter: <Twitter className="w-5 h-5" />,
  };
  const icon = iconsMap[platform.toLowerCase()];
  if (!icon) return null;
  return (
    <a
      href={url.startsWith("http") ? url : `https://${url}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-gray-600 hover:text-blue-600 ml-2"
      title={platform}
    >
      {icon}
    </a>
  );
}

/** Normaliza para link tel (mantém dígitos; 10/11 => +55) */
function normalizeForTelLink(input: string) {
  const digits = (input || "").replace(/\D+/g, "");
  if (!digits) return "";
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  return digits.startsWith("55") ? `+${digits}` : `+${digits}`;
}

/** Sanitiza célula para CSV e mitiga CSV Injection */
function sanitizeCsvCell(v: unknown) {
  const s = (v ?? "").toString().replace(/\r?\n|\r/g, " ").trim();
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

/** Normaliza número para CSV (mantém + e dígitos) */
function normalizePhoneForCsv(raw?: string | null) {
  if (!raw) return "";
  return raw.replace(/[^\d+]/g, "");
}

/** Fields fixos do CSV (sem coluna Foto) */
const CSV_FIELDS = [
  "Nome",
  "Telefone",
  "Endereco",
  "Website",
  "Status",
  "Categoria",
  "Instagram",
  "Facebook",
  "Linkedin",
  "Twitter",
  "Email",
  "CriadoEm",
];

export default function ExtractionLeadsModal({ extractionId, open, onClose, onOpenImport }: Props) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(30);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categories, setCategories] = useState<string[]>([]);

  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  // 🔒 Bloqueia scroll do BODY enquanto o modal estiver aberto (evita 2º scroll da página)
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setCategories(["", "Restaurante", "Pizzaria", "Bar", "Loja", "Serviço"]);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const fetchLeads = async () => {
      setLoading(true);
      setError(null);
      try {
        const qs = [
          `page=${page}`,
          `pageSize=${pageSize}`,
          search ? `name=${encodeURIComponent(search)}` : null,
          statusFilter ? `status=${encodeURIComponent(statusFilter)}` : null,
          categoryFilter ? `category=${encodeURIComponent(categoryFilter)}` : null,
        ].filter(Boolean).join("&");

        const resp = await fetch(
          `/api/gmap-extractions/${extractionId}/leads?${qs}`,
          { headers: { Authorization: "Bearer " + localStorage.getItem("jwtToken") } }
        );
        if (!resp.ok) throw new Error(await resp.text());
        const data = await resp.json();
        setLeads(data.leads || []);
        setTotal(data.total || 0);
      } catch (err: any) {
        setError("Erro ao buscar leads: " + (err?.message ?? err));
      } finally {
        setLoading(false);
      }
    };
    fetchLeads();
  }, [extractionId, open, page, pageSize, search, statusFilter, categoryFilter]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /** Exporta CSV (linhas carregadas). Mantém cabeçalho mesmo vazio. */
  async function handleExport() {
    if (exportLoading) return;
    setExportLoading(true);
    setExportError(null);
    setExportSuccess(null);

    try {
      const safeLeads: Lead[] = Array.isArray(leads) ? leads : [];

      const rows = safeLeads.map((l) => {
        const rawPhone =
          l.phone ||
          l.phoneNumber ||
          l.whatsapp ||
          l.formattedPhone ||
          "";

        return {
          Nome: sanitizeCsvCell(l.name),
          Telefone: sanitizeCsvCell(normalizePhoneForCsv(rawPhone)),
          Endereco: sanitizeCsvCell(l.address),
          Website: sanitizeCsvCell(l.website || "-"),
          Status: sanitizeCsvCell(l.status || ""),
          Categoria: sanitizeCsvCell(l.category || ""),
          Instagram: sanitizeCsvCell(l.instagram || ""),
          Facebook: sanitizeCsvCell(l.facebook || ""),
          Linkedin: sanitizeCsvCell(l.linkedin || ""),
          Twitter: sanitizeCsvCell(l.twitter || ""),
          Email: sanitizeCsvCell(l.email || ""),
          CriadoEm: sanitizeCsvCell(l.createdAt || ""),
        };
      });

      const csv = Papa.unparse(
        { fields: CSV_FIELDS, data: rows },
        { delimiter: ";", quotes: true, newline: "\r\n", header: true }
      );

      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      a.href = url;
      a.download = `leads-extraidos-${extractionId}-${ts}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportSuccess("Arquivo CSV gerado com sucesso.");
    } catch (error: any) {
      setExportError("Erro ao exportar leads: " + (error?.message || String(error)));
    } finally {
      setExportLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black bg-opacity-40 flex justify-center items-start pt-16"
      style={{ animation: "fadein 0.2s" }}
    >
      {/* ⬇️ Este é o ÚNICO contêiner com scroll vertical */}
      <div className="bg-white rounded-xl shadow-xl w-full max-w-6xl p-6 relative max-h-[80vh] overflow-y-auto">
        <button className="absolute top-4 right-4 text-gray-500 text-2xl hover:text-gray-700" onClick={onClose}>×</button>
        <h2 className="text-xl font-bold mb-4">Leads Extraídos</h2>

        <div className="flex flex-wrap gap-4 mb-4">
          <input
            type="text"
            className="flex-1 min-w-[200px] border border-gray-300 rounded px-2 py-1"
            placeholder="Buscar por nome"
            value={search}
            onChange={e => { setPage(1); setSearch(e.target.value); }}
            autoFocus
          />
          <select className="border border-gray-300 rounded px-2 py-1 min-w-[150px]" value={statusFilter} onChange={e => { setPage(1); setStatusFilter(e.target.value); }}>
            {STATUS_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select className="border border-gray-300 rounded px-2 py-1 min-w-[150px]" value={categoryFilter} onChange={e => { setPage(1); setCategoryFilter(e.target.value); }}>
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat === "" ? "Todas Categorias" : cat}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-4 mb-4">
          <button
            className="bg-blue-600 text-white rounded px-4 py-2 hover:bg-blue-700 disabled:opacity-50"
            onClick={handleExport}
            disabled={exportLoading}
          >
            {exportLoading ? "Exportando..." : "Exportar CSV"}
          </button>

          {/* 🚀 Botão Importar para Campanha (compatível) */}
          {onOpenImport && leads.length > 0 && (
            <button
              className="bg-green-600 text-white rounded px-4 py-2 hover:bg-green-700 disabled:opacity-50"
              onClick={() => {
                console.log("🟢 Botão 'Importar para Campanha' clicado");
                console.log("📦 Leads enviados para o modal de importação:", leads);
                onOpenImport(leads);
              }}
            >
              Importar para Campanha
            </button>
          )}
        </div>

        {/* ⬇️ Somente overflow-x para tabelas largas. Sem max-h, sem overflow-y aqui. */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-separate border-spacing-y-2 min-w-[1000px]">
            <thead>
              <tr className="text-left text-gray-700 align-middle">
                <th className="min-w-[220px] px-4">Nome</th>
                <th className="min-w-[140px] px-4">Telefone</th>
                <th className="min-w-[350px] px-4">Endereço</th>
                <th className="min-w-[130px] px-4">Website</th>
                <th className="min-w-[100px] px-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-10">Carregando...</td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-gray-500 py-8">Nenhum lead encontrado.</td>
                </tr>
              ) : (
                leads.map(lead => {
                  const rawPhone =
                    lead.phone ||
                    lead.phoneNumber ||
                    lead.whatsapp ||
                    lead.formattedPhone ||
                    "";

                  const telHref = rawPhone ? `tel:${normalizeForTelLink(rawPhone)}` : "";

                  return (
                    <tr key={lead.id} className="bg-gray-50 hover:bg-blue-50 align-middle">
                      <td className="px-4">{lead.name}</td>
                      <td className="px-4">
                        {rawPhone ? (
                          <a href={telHref} className="text-blue-700 underline">{rawPhone}</a>
                        ) : (
                          "-"
                        )}
                        <span className="inline-flex ml-2 align-middle">
                          <SocialLink platform="instagram" url={lead.instagram} />
                          <SocialLink platform="facebook" url={lead.facebook} />
                          <SocialLink platform="linkedin" url={lead.linkedin} />
                          <SocialLink platform="twitter" url={lead.twitter} />
                        </span>
                      </td>
                      <td className="px-4">{lead.address}</td>
                      <td className="px-4">
                        {lead.website ? (
                          <a
                            href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-700 underline"
                          >
                            Site
                          </a>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-4">{lead.status}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center mt-4">
          <span> Página {page} de {Math.max(1, Math.ceil(total / pageSize))} </span>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 rounded bg-gray-200 hover:bg-gray-300 disabled:opacity-50">Anterior</button>
            <button onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil(total / pageSize)} className="px-3 py-1 rounded bg-gray-200 hover:bg-gray-300 disabled:opacity-50">Próxima</button>
          </div>
        </div>
      </div>
    </div>
  );
}
