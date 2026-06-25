/**
 * =============================================================================
 * ✅ frontend/src/components/Groups/ListGroup.tsx
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Renderizar a lista de grupos do WhatsApp (ou outros canais) do usuário.
 * - Exibir avatar do grupo (foto real, se disponível, ou fallback com inicial).
 * - Mostrar nome, status e menu de ações para editar/deletar cada grupo.
 * - Integrar com modais de edição e remoção, com visual padronizado.
 * - ✅ Exportar contatos do grupo para CSV (rota backend já implementada).
 *
 * BLINDAGENS:
 * - `toArray(...)` converte objeto/undefined em array seguro (acaba com `.map` em não-array).
 * - `safeText(...)` evita acessos perigosos a campos opcionais.
 * - `AvatarImage` com `onError` → fallback visual (evita re-render loop por erro de imagem).
 * =============================================================================
 */

import React, { useMemo, useState } from "react";
import { useGroups } from "@/contexts/GroupsProvider";
import { Pencil, Trash2, MoreVertical } from "lucide-react";
import EditGroupModal from "./EditGroupModal";
import DeleteGroupModal from "./DeleteGroupModal";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

type AnyObj = Record<string, any> | null | undefined;

interface ListGroupProps {
  groups?: any; // pode ser array, objeto, null (mantém compat com legado)
}

function toArray(input: any): any[] {
  if (Array.isArray(input)) return input;
  if (input && typeof input === "object") return Object.values(input);
  return [];
}

function safeText(x: any, fallback = ""): string {
  const s = x == null ? "" : String(x);
  return s.trim() || fallback;
}

export default function ListGroup({ groups: groupsProp }: ListGroupProps) {
  const { groups: groupsCtx } = useGroups();
  const source = groupsProp !== undefined ? groupsProp : groupsCtx;
  const items = useMemo(() => toArray(source), [source]);

  // Debug seguro
  console.log(
    "DEBUG GRUPOS",
    { length: items.length },
    items.slice(0, 5).map((g) => ({
      id: g?.id,
      name: g?.name,
      photoUrl: g?.photoUrl,
      avatarUrl: g?.avatarUrl,
    }))
  );

  const [editGroup, setEditGroup] = useState<any | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<any | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const handleExportContacts = async (groupId: string) => {
    try {
      const res = await fetch(`/api/groups/${groupId}/contacts/export`, {
        method: "GET",
        headers: { Authorization: `Bearer ${localStorage.getItem("jwtToken")}` },
      });
      if (!res.ok) throw new Error("Falha ao gerar CSV");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `contatos-grupo-${groupId}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Erro ao exportar contatos:", err);
      alert("Erro ao exportar contatos do grupo.");
    }
  };

  if (!items.length) {
    return (
      <div className="w-full border border-dashed rounded-lg p-6 text-center text-neutral-500">
        Nenhum grupo encontrado.
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
      {items.map((group: AnyObj, idx: number) => {
        const idStr = safeText(group?.id);
        const name = safeText(group?.name, "Grupo sem nome");
        const status = safeText(group?.status, "-");
        const img = group?.avatarUrl || group?.photoUrl || "";

        return (
          <article
            key={idStr || `grp-${idx}`}
            className="rounded-xl border bg-white p-4 shadow-sm hover:shadow transition"
          >
            {/* Cabeçalho */}
            <div className="flex items-start gap-3">
              <Avatar className="w-10 h-10">
                {img ? (
                  <AvatarImage
                    src={img}
                    alt={name}
                    onError={(e) => {
                      // substitui por fallback visual sem disparar erro
                      const el = e.currentTarget as HTMLImageElement;
                      el.src = "";
                    }}
                  />
                ) : (
                  <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
                )}
              </Avatar>

              <div className="flex-1">
                <h3 className="font-semibold text-neutral-800 leading-tight">
                  {name}
                </h3>
                <p className="text-xs text-neutral-500 mt-1">{status}</p>
              </div>

              {/* Menu de ações */}
              <div className="relative ml-2">
                <button
                  className="p-2 rounded-full hover:bg-neutral-100"
                  onClick={() =>
                    setMenuOpenId((prev) => (prev === idStr ? null : idStr))
                  }
                  aria-label="Abrir menu de ações"
                >
                  <MoreVertical size={18} />
                </button>

                {menuOpenId === idStr && (
                  <div className="absolute right-0 mt-1 z-20 w-40 bg-white shadow rounded border py-1">
                    <button
                      className="flex items-center px-3 py-2 w-full text-sm hover:bg-neutral-100"
                      onClick={() => {
                        setEditGroup(group);
                        setMenuOpenId(null);
                      }}
                    >
                      <Pencil size={14} className="mr-2" />
                      Editar
                    </button>
                    <button
                      className="flex items-center px-3 py-2 w-full text-sm text-red-600 hover:bg-red-50"
                      onClick={() => {
                        setDeleteGroup(group);
                        setMenuOpenId(null);
                      }}
                    >
                      <Trash2 size={14} className="mr-2" />
                      Deletar
                    </button>
                    {idStr && (
                      <button
                        className="flex items-center px-3 py-2 w-full text-sm text-blue-600 hover:bg-blue-50"
                        onClick={() => {
                          handleExportContacts(idStr);
                          setMenuOpenId(null);
                        }}
                      >
                        {/* ícone de download */}
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="mr-2"
                          width="14"
                          height="14"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1M12 12v6m0 0l3-3m-3 3l-3-3m0-9v4m0 0H9m3 0h3"
                          />
                        </svg>
                        Exportar
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
