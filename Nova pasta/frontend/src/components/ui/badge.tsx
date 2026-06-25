// frontend/src/components/ui/badge.tsx
import React from "react";

type Tone = "gray" | "blue" | "green" | "purple" | "orange";
type Size = "xs" | "sm";

type Props = {
  children: React.ReactNode;
  className?: string;
  /** cor do chip */
  tone?: Tone;
  /** largura mínima para padronizar o tamanho visual */
  minW?: number;
  /** tamanho do chip */
  size?: Size;
  title?: string;
};

export function Badge({
  children,
  className = "",
  tone = "gray",
  minW = 88,          // => todos os badges com a MESMA largura mínima
  size = "sm",
  title,
}: Props) {
  const tones: Record<Tone, string> = {
    gray:   "bg-gray-100 text-gray-700 border-gray-200",
    blue:   "bg-blue-100 text-blue-700 border-blue-200",
    green:  "bg-emerald-100 text-emerald-700 border-emerald-200",
    purple: "bg-violet-100 text-violet-700 border-violet-200",
    orange: "bg-orange-100 text-orange-700 border-orange-200",
  };
  const sizes: Record<Size, string> = {
    xs: "h-5 text-[10px] px-2",
    sm: "h-6 text-xs px-2",
  };

  return (
    <span
      title={title}
      style={{ minWidth: minW }}
      className={`inline-flex items-center justify-center rounded-full border whitespace-nowrap ${sizes[size]} ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
