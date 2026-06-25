/**
 * Skeleton – Placeholder de carregamento
 * -----------------------------------------
 * Exibe um bloco cinza com animação pulse.
 * Usado para indicar carregamento em listas, cards, etc.
 * Props:
 * - className: permite passar estilos extras ou tamanhos
 * 
 * Uso típico:
 * <Skeleton className="h-8 w-full" />
 */
export function Skeleton({ className }: { className?: string }) {
    return (
      <div className={`bg-gray-200 animate-pulse rounded ${className}`} />
    );
  }
  