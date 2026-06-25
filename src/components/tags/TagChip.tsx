//frontend/src/components/tags/TagChip.tsx

/**
 * =============================================================================
 * TagChip.tsx — Chip (pílula) de tag com remoção opcional
 * -----------------------------------------------------------------------------
 * - Componente stateless e reutilizável.
 * - Não impõe cor; usa `color` se vier (ex.: do backend), senão fallback neutro.
 * - Sem dependências externas. Acessível (aria-label).
 * =============================================================================
 */

import React from "react";

export type TagChipProps = {
  label: string;
  color?: string | null;          // ex.: "#10B981" | "rgb(...)" | "var(--...)" | "bg-green-100" (tailwind class)
  onRemove?: () => void;
  disabled?: boolean;
  className?: string;
};

export function TagChip({
  label,
  color,
  onRemove,
  disabled,
  className = "",
}: TagChipProps) {
  const isTailwindClass = typeof color === "string" && color.includes("-");
  const style =
    color && !isTailwindClass
      ? { backgroundColor: color as string, borderColor: "rgba(0,0,0,0.08)" }
      : undefined;

  return (
    <span
  className={[
    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-4",
    "max-w-full select-none",
    isTailwindClass ? (color as string) : "bg-gray-50 border-gray-200 text-gray-700",
    "shadow-sm hover:bg-gray-100/70",
    className,
  ].join(" ")}
  style={style}
  title={label}
>

      <span className="truncate max-w-[180px]">{label}</span>
      {onRemove && (
        <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Remover tag ${label}`}
        className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-black/10 disabled:opacity-50"
      >
        <span className="text-[12px] leading-none">×</span>
      </button>
      
      )}
    </span>
  );
}

export default TagChip;
