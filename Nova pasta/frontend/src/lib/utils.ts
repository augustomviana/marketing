// frontend/src/lib/utils.ts

/**
 * cn - Função utilitária para combinar classes condicionalmente.
 * Equivalente ao clsx, usada por padrão em projetos com Tailwind.
 */
export function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
