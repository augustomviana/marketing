/**
 * Card – Contêiner visual para conteúdo
 * -----------------------------------------
 * Adiciona borda arredondada, sombra e padding.
 * Props:
 * - children: conteúdo interno
 * - className: estilos extras para customização
 * 
 * Uso típico:
 * <Card className="w-full">...</Card>
 */

export function Card({ children, className = "" }: any) {
  return (
    <div className={`bg-white rounded-lg shadow ${className}`}>
      {children}
    </div>
  );
}

/**
 * CardContent – Wrapper para conteúdo principal do Card
 */
export function CardContent({ children, className = "", ...props }: any) {
  return (
    <div className={`p-4 ${className}`} {...props}>
      {children}
    </div>
  );
}

/**
 * CardHeader – Wrapper para cabeçalho do Card
 */
export function CardHeader({ children, className = "", ...props }: any) {
  return (
    <div className={`p-4 border-b ${className}`} {...props}>
      {children}
    </div>
  );
}
export function CardTitle({ children, className = "", ...props }: any) {
  return (
    <h3 className={`text-lg font-semibold ${className}`} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ children, className = "", ...props }: any) {
  return (
    <p className={`text-sm text-gray-500 ${className}`} {...props}>
      {children}
    </p>
  );
}

export function CardFooter({ children, className = "", ...props }: any) {
  return (
    <div className={`p-4 border-t ${className}`} {...props}>
      {children}
    </div>
  );
}


