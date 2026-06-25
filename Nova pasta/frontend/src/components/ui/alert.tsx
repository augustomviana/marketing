//frontend/src/components/ui/alert.tsx

/**
 * Alert – Caixa de alerta com variantes
 * -----------------------------------------
 * Mostra mensagens de erro ou informação.
 * Props:
 * - variant: 'destructive' | padrão (define cor)
 * - children: conteúdo interno
 * 
 * Subcomponentes:
 * - AlertTitle: título em negrito
 * - AlertDescription: texto de suporte
 * 
 * Uso típico:
 * <Alert variant="destructive">
 *   <AlertTitle>Erro!</AlertTitle>
 *   <AlertDescription>Detalhes do erro...</AlertDescription>
 * </Alert>
 */

export function Alert({ children, variant }: any) {
    const base =
      variant === "destructive"
        ? "bg-red-100 border-red-400 text-red-800"
        : "bg-blue-100 border-blue-400 text-blue-800";
    return (
      <div className={`border-l-4 p-4 rounded ${base}`}>
        {children}
      </div>
    );
  }
  
  export function AlertTitle({ children }: any) {
    return <h4 className="font-bold mb-1">{children}</h4>;
  }
  
  export function AlertDescription({ children }: any) {
    return <p className="text-sm">{children}</p>;
  }
  