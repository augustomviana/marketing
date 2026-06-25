// frontend/src/components/Contacts/Pagination.tsx
/**
 * =============================================================================
 * ✅ Pagination.tsx — Paginação resiliente e compatível com o legado
 * -----------------------------------------------------------------------------
 * OBJETIVO
 * - Exibir controles de paginação sem NUNCA quebrar a renderização, mesmo que
 *   as props venham com valores inesperados.
 *
 * MUDANÇAS (defensivas)
 * - Normalização de `perPage`, `total` e `page` (números inteiros e dentro do range).
 * - `totalPages` sempre ≥ 1 (evita divisões e arrays inválidos).
 * - Geração segura do array de páginas com `Array.from(...)`.
 * - Botões prev/next desabilitados fora dos limites.
 *
 * COMPATIBILIDADE
 * - Mantém a assinatura de props (page, perPage, total, onPageChange).
 * - Mantém o estilo base (Tailwind) e o comportamento visual.
 * =============================================================================
 */

import React, { useMemo } from "react";

interface Props {
  page: number;
  perPage: number;
  total: number;
  onPageChange: (p: number) => void;
}

const Pagination: React.FC<Props> = ({ page, perPage, total, onPageChange }) => {
  // ---------- Normalizações seguras ----------
  const _perPage = Number.isFinite(perPage) && perPage > 0 ? Math.floor(perPage) : 10;
  const _total = Number.isFinite(total) && total >= 0 ? Math.floor(total) : 0;

  // Garante ao menos 1 página (evita length 0 em Array.from e divisões por zero)
  const totalPages = Math.max(1, Math.ceil(_total / _perPage));

  // Página atual clamped (1..totalPages)
  const current = Math.min(
    Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1),
    totalPages
  );

  // Geração de páginas de forma segura (1..totalPages)
  const pages = useMemo(
    () => Array.from({ length: totalPages }, (_, i) => i + 1),
    [totalPages]
  );

  // Se há só uma página visível no total, oculta o controle (comportamento legado)
  if (totalPages <= 1) return null;

  const canPrev = current > 1;
  const canNext = current < totalPages;

  return (
    <nav className="flex items-center gap-1 justify-end mt-4 select-none" aria-label="Paginação">
      {/* Prev */}
      <button
        type="button"
        className="px-2 py-1 rounded text-xs border disabled:opacity-50"
        onClick={() => canPrev && onPageChange(current - 1)}
        disabled={!canPrev}
        aria-label="Página anterior"
      >
        {"<"}
      </button>

      {/* Números de páginas */}
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          className={`px-2 py-1 rounded text-xs border ${
            p === current ? "bg-blue-600 text-white border-blue-600" : "bg-white hover:bg-neutral-100"
          }`}
          onClick={() => onPageChange(p)}
          aria-current={p === current ? "page" : undefined}
        >
          {p}
        </button>
      ))}

      {/* Next */}
      <button
        type="button"
        className="px-2 py-1 rounded text-xs border disabled:opacity-50"
        onClick={() => canNext && onPageChange(current + 1)}
        disabled={!canNext}
        aria-label="Próxima página"
      >
        {">"}
      </button>
    </nav>
  );
};

export default Pagination;
