/**
 * ========================================================================
 * ✅ frontend/src/pages/GroupsPage.tsx – Página de Gestão de Grupos do WhatsApp
 * ------------------------------------------------------------------------
 * O que mudou (defesas):
 * - ErrorBoundary local mantém a página viva e exibe o erro real (sem white screen).
 * - Modais passam a ser MONTADOS somente quando abertos (evita .map em filho fechado).
 * - Filtros e maps só rodam sobre arrays (blindagem).
 * ========================================================================
 */

import React, { useState, useMemo, useEffect } from "react";
import ListGroup from "@/components/Groups/ListGroup";
import Pagination from "@/components/Contacts/Pagination";
import ImportGroupsModal from "@/components/Groups/ImportGroupsModal";
import AddGroupModal from "@/components/Groups/AddGroupModal";
import { useGroups } from "@/contexts/GroupsProvider";
import { syncGroupsFromWhatsapp } from "@/services/groupService";
import api from "@/services/api";

// -----------------------------------------------------------------------------
// ErrorBoundary local – impede a página de sumir se algum filho lançar erro.
// -----------------------------------------------------------------------------
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message?: string; stack?: string }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(err: any) {
    return { hasError: true, message: String(err?.message || err), stack: String(err?.stack || "") };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6">
          <h2 className="text-red-600 font-bold mb-2">Falha ao renderizar esta seção.</h2>
          <p className="text-sm text-neutral-600 mb-2">
            Um componente filho lançou exceção. A página foi mantida ativa para diagnóstico.
          </p>
          {this.state.message && (
            <pre className="text-xs bg-red-50 border border-red-200 rounded p-3 overflow-auto mb-2">
              {this.state.message}
            </pre>
          )}
          {this.state.stack && (
            <details className="text-xs">
              <summary className="cursor-pointer">Stack trace</summary>
              <pre className="mt-2 whitespace-pre-wrap">{this.state.stack}</pre>
            </details>
          )}
        </div>
      );
    }
    return this.props.children as any;
  }
}

// -----------------------------------------------------------------------------
// 1) Utilitário: buscar sessões do WhatsApp **sempre retornando array**
// -----------------------------------------------------------------------------
async function getWhatsappSessions(): Promise<any[]> {
  const res = await api.get("/whatsapp-sessions");
  const d = res?.data;
  if (Array.isArray(d?.sessions)) return d.sessions;
  if (Array.isArray(d)) return d;
  return []; // ✅ Blindagem
}

export default function GroupsPage() {
  const { groups, loading, error, fetchGroups } = useGroups();

  // ---------------------------------------------------------------------------
  // Filtros globais
  // ---------------------------------------------------------------------------
  const [sessions, setSessions] = useState<any[]>([]);
  const [sessionIdFilter, setSessionIdFilter] = useState<string>(""); // "" = todas
  const [originFilter, setOriginFilter] = useState<string>(""); // "" = todas

  // Carrega sessões (com blindagem) ao montar
  useEffect(() => {
    (async () => {
      try {
        const data = await getWhatsappSessions();
        setSessions(Array.isArray(data) ? data : []); // ✅ Blindagem extra
      } catch {
        setSessions([]);
      }
    })();
  }, []);

  // Atualiza grupos ao trocar de sessão/origem
  useEffect(() => {
    fetchGroups({
      sessionId: sessionIdFilter || undefined,
      origin: originFilter || undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionIdFilter, originFilter]);

  // Busca/paginação
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 30;

  // Modais
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Estado da sincronização (feedback)
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // Limpeza de mensagens de sync
  // ---------------------------------------------------------------------------
  function handleResetSyncMessages() {
    setSyncError(null);
    setSyncSuccess(null);
  }

  // Timeout automático para ocultar feedback de sincronização
  useEffect(() => {
    if (syncSuccess || syncError) {
      const timeout = setTimeout(() => {
        setSyncSuccess(null);
        setSyncError(null);
      }, 5000);
      return () => clearTimeout(timeout);
    }
  }, [syncSuccess, syncError]);

  // Recarrega grupos com limpeza de mensagens
  function handleFetchGroupsWithReset() {
    handleResetSyncMessages();
    fetchGroups({
      sessionId: sessionIdFilter || undefined,
      origin: originFilter || undefined,
    });
  }

  // ---------------------------------------------------------------------------
  // Filtro local (nome) com blindagem
  // ---------------------------------------------------------------------------
  const filtered = useMemo(() => {
    const base: any[] = Array.isArray(groups) ? groups : [];
    let temp = base;

    if (originFilter) temp = temp.filter((g) => g?.origin === originFilter);

    if (search) {
      const s = search.toLowerCase();
      temp = temp.filter((g) => String(g?.name || "").toLowerCase().includes(s));
    }

    return temp;
  }, [groups, search, originFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * perPage;
    return filtered.slice(start, start + perPage);
  }, [filtered, page, perPage]);

  // ---------------------------------------------------------------------------
  // Sincronização via WhatsApp (aciona feedback)
  // ---------------------------------------------------------------------------
  async function handleSyncWhatsapp() {
    setSyncing(true);
    setSyncError(null);
    setSyncSuccess(null);
    try {
      await syncGroupsFromWhatsapp(sessionIdFilter || undefined);
      await fetchGroups({
        sessionId: sessionIdFilter || undefined,
        origin: originFilter || undefined,
      });
      setSyncSuccess("Sincronização iniciada com sucesso.");
    } catch (err: any) {
      setSyncError(
        err?.response?.data?.error ||
          err?.message ||
          "Erro desconhecido ao sincronizar grupos do WhatsApp."
      );
    }
    setSyncing(false);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="w-full min-h-screen bg-neutral-50 p-6">
      <div className="mb-4">
        <div className="text-xs text-neutral-400 mb-1">Dashboard &gt; Grupos</div>
        <h1 className="text-2xl font-bold mb-1">Grupos</h1>
        <p className="text-sm text-neutral-400">
          Gerencie seus grupos do WhatsApp (multi-sessão)
        </p>
      </div>

      <ErrorBoundary>
        {/* Filtros globais */}
        <div className="mb-4 flex gap-3 items-center">
          <label className="text-sm text-neutral-600">Sessão:</label>
          <select
            className="border rounded px-2 py-1"
            value={sessionIdFilter}
            onChange={(e) => {
              setSessionIdFilter(e.target.value);
              setPage(1); // reset de página ao trocar filtro
              handleResetSyncMessages();
            }}
          >
            <option value="">Todas as sessões</option>
            {(Array.isArray(sessions) ? sessions : []).map((s: any, idx: number) => {
              const idStr = s?.id != null ? String(s.id) : "";
              const labelNumber = s?.phoneNumber ? `(${s.phoneNumber})` : "Sessão";
              return (
                <option value={idStr} key={idStr || `sess-${idx}`}>
                  {labelNumber} {idStr.slice(0, 6)}
                </option>
              );
            })}
          </select>

          <label className="text-sm text-neutral-600 ml-4">Origem:</label>
          <select
            className="border rounded px-2 py-1"
            value={originFilter}
            onChange={(e) => {
              setOriginFilter(e.target.value);
              setPage(1);
              handleResetSyncMessages();
            }}
          >
            <option value="">Todas</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Manual">Manual</option>
            <option value="CSV">CSV</option>
          </select>
        </div>

        {/* Actions */}
        <div className="flex gap-2 mb-4 items-center">
          <button
            className="border px-4 py-2 rounded text-sm hover:bg-neutral-100"
            onClick={handleFetchGroupsWithReset}
          >
            Atualizar
          </button>

        <button
            className="border px-4 py-2 rounded text-sm hover:bg-neutral-100"
            onClick={handleSyncWhatsapp}
            disabled={syncing}
          >
            {syncing ? "Sincronizando..." : "Sincronizar WhatsApp"}
          </button>

          <button
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 font-bold"
            onClick={() => {
              handleResetSyncMessages();
              setImportModalOpen(true);
            }}
          >
            + Importar CSV
          </button>

          <button
            className="bg-blue-500 text-white px-4 py-2 rounded text-sm hover:bg-blue-600 font-bold ml-auto"
            onClick={() => {
              handleResetSyncMessages();
              setAddModalOpen(true);
            }}
          >
            + Adicionar Grupo
          </button>
        </div>

        {/* Feedback de sincronização */}
        {syncError && <div className="text-center text-red-500 my-2">{syncError}</div>}
        {syncSuccess && (
          <div className="text-center text-green-600 my-2">{syncSuccess}</div>
        )}

        {/* ⚠️ Modais agora SÓ MONTAM quando abertos */}
        {importModalOpen && (
          <ImportGroupsModal
            isOpen={importModalOpen}
            onClose={() => setImportModalOpen(false)}
            onSuccess={() => {
              handleFetchGroupsWithReset();
            }}
          />
        )}
        {addModalOpen && (
          <AddGroupModal
            isOpen={addModalOpen}
            onClose={() => setAddModalOpen(false)}
            onSuccess={() => {
              handleFetchGroupsWithReset();
            }}
          />
        )}

        {/* Loading/Error */}
        {loading && (
          <div className="text-center text-blue-500 my-4">Carregando grupos...</div>
        )}
        {error && (
          <div className="text-center text-red-500 my-4">
            Erro ao carregar grupos: {error}
          </div>
        )}

        {/* Lista + Paginação */}
        {!loading && !error && (
          <>
            <div className="mb-3">
              <input
                className="border rounded px-3 py-2 w-full"
                placeholder="Buscar grupo..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  handleResetSyncMessages(); // limpa mensagens ao buscar
                }}
              />
            </div>

            {/* Listagem blindada */}
            <ListGroup groups={paginated} />

            <Pagination
              page={page}
              perPage={perPage}
              total={filtered.length}
              onPageChange={setPage}
            />

            <div className="text-xs text-neutral-400 mt-4">
              Mostrando {Math.min((page - 1) * perPage + 1, filtered.length)} até{" "}
              {Math.min(page * perPage, filtered.length)} de {filtered.length} resultados
            </div>
          </>
        )}
      </ErrorBoundary>
    </div>
  );
}
