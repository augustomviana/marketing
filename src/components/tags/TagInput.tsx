// frontend/src/components/tags/TagInput.tsx

/**
 * =============================================================================
 * TagInput.tsx — Input com autocomplete + criação on-the-fly
 * -----------------------------------------------------------------------------
 * - Debounce de busca (250ms) usando setTimeout.
 * - Enter cria/associa; clique em sugestão também.
 * - Sem dependência de context; usa leadTagApi.search().
 * - Acessível (aria-*), responsivo e isolado.
 *
 * [ATUALIZAÇÕES]
 * - `showHint?: boolean` → controla a dica “Pressione Enter...” (default: true).
 * - `inputClassName?: string` → permite padronizar a altura (ex.: h-[38px]).
 * =============================================================================
 */

import React, { useEffect, useRef, useState } from "react";
import leadTagApi from "@/services/leadTagApiService";
import type { TagSearchItem } from "@/services/leadTagApiService";

export type TagInputProps = {
  onAdd: (name: string) => Promise<void> | void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;       // wrapper
  inputClassName?: string;  // NOVO: classe aplicada no <input>
  maxSuggestions?: number;
  showHint?: boolean;       // NOVO
};

export function TagInput({
  onAdd,
  placeholder = "Adicionar tag…",
  disabled = false,
  className = "",
  inputClassName = "",       // NOVO
  maxSuggestions = 15,
  showHint = true,           // NOVO
}: TagInputProps) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<TagSearchItem[]>([]);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | null>(null);

  // Busca com debounce
  useEffect(() => {
    if (!q.trim()) {
      setItems([]);
      setOpen(false);
      return;
    }
    setLoading(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try {
        const res = await leadTagApi.search(q.trim(), maxSuggestions);
        setItems(res);
        setOpen(res.length > 0);
      } catch {
        setItems([]);
        setOpen(false);
      } finally {
        setLoading(false);
      }
    }, 250) as unknown as number;

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [q, maxSuggestions]);

  // Fechar ao clicar fora
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!boxRef.current) return;
      if (!boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  async function submit(nameRaw: string) {
    const name = nameRaw.trim().replace(/\s+/g, " ");
    if (!name) return;
    await onAdd(name);
    setQ("");
    setItems([]);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      submit(q);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className={["relative", className].join(" ")} ref={boxRef}>
      <input
        type="text"
        className={[
          // base
          "w-full rounded-md border border-gray-200 bg-white px-3 text-sm outline-none",
          "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 placeholder:text-gray-400",
          // padding padrão para quem não passar altura fixa
          "py-2",
          // permite padronizar a altura (ex.: h-[38px])
          inputClassName,
        ].join(" ")}
        placeholder={placeholder}
        aria-label="Adicionar tag"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        onKeyDown={onKeyDown}
        disabled={disabled}
      />

      {/* Dropdown */}
      {open && (
        <div
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-gray-200 bg-white shadow-lg"
        >
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              role="option"
              onClick={() => submit(it.name)}
              className="w-full cursor-pointer px-2 py-1 text-left text-sm hover:bg-gray-50"
              aria-label={`Usar tag ${it.name}`}
            >
              {it.name}
            </button>
          ))}
          {loading && (
            <div className="px-2 py-1 text-xs text-gray-500">Carregando…</div>
          )}
        </div>
      )}

      {/* Dica de atalho (opcional) */}
      {showHint && (
        <div className="mt-1 text-[11px] text-gray-400">
          Pressione <kbd className="rounded border px-1">Enter</kbd> para criar/associar.
        </div>
      )}
    </div>
  );
}

export default TagInput;
