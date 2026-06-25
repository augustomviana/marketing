/**
 * =============================================================================
 * ✅ Select Component (customizado com Radix e Tailwind)
 * -----------------------------------------------------------------------------
 * Este componente encapsula o comportamento de um <select> acessível e estilizado,
 * baseado em @radix-ui/react-select, com suporte a temas e interações modernas.
 * -----------------------------------------------------------------------------
 * Inclui:
 * - Select
 * - SelectTrigger
 * - SelectValue
 * - SelectContent
 * - SelectItem
 * - SelectGroup, SelectLabel, SelectSeparator
 * 
 * Alterações visuais aplicadas:
 * - Correção do fundo transparente do dropdown (bg-white, border-gray)
 * - Correção do texto invisível no valor selecionado (text-black)
 * 
 * 100% compatível com módulos legados.
 * =============================================================================
 */

import * as React from "react";
import {
  Select as RadixSelect,
  SelectContent as RadixSelectContent,
  SelectGroup,
  SelectItem as RadixSelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger as RadixSelectTrigger,
  SelectValue as RadixSelectValue,
  SelectViewport,
} from "@radix-ui/react-select";

import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// 🔽 Componente Select principal
const Select = RadixSelect;

// ⏬ Botão que abre o select
const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof RadixSelectTrigger>,
  React.ComponentPropsWithoutRef<typeof RadixSelectTrigger>
>(({ className, children, ...props }, ref) => (
  <RadixSelectTrigger
    ref={ref}
    className={cn(
      "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  >
    {children}
    <ChevronDown className="h-4 w-4 opacity-50" />
  </RadixSelectTrigger>
));
SelectTrigger.displayName = RadixSelectTrigger.displayName;

// ⏳ Valor selecionado (com visibilidade garantida)
const SelectValue = React.forwardRef<
  React.ElementRef<typeof RadixSelectValue>,
  React.ComponentPropsWithoutRef<typeof RadixSelectValue>
>(({ className, ...props }, ref) => (
  <RadixSelectValue
    ref={ref}
    className={cn("text-black", className)} // ✅ força cor do texto visível
    {...props}
  />
));
SelectValue.displayName = RadixSelectValue.displayName;

// 📋 Itens da lista
const SelectItem = React.forwardRef<
  React.ElementRef<typeof RadixSelectItem>,
  React.ComponentPropsWithoutRef<typeof RadixSelectItem>
>(({ className, children, ...props }, ref) => (
  <RadixSelectItem
    ref={ref}
    className={cn(
      "relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-gray-100 focus:bg-accent focus:text-accent-foreground",
      className
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <Check className="h-4 w-4" />
    </span>
    <span className="pl-6">{children}</span>
  </RadixSelectItem>
));
SelectItem.displayName = RadixSelectItem.displayName;

// ⬇️ Lista completa com viewport (com fundo branco e borda visível)
const SelectContent = React.forwardRef<
  React.ElementRef<typeof RadixSelectContent>,
  React.ComponentPropsWithoutRef<typeof RadixSelectContent>
>(({ className, children, ...props }, ref) => (
  <RadixSelectContent
    ref={ref}
    className={cn(
      "z-50 min-w-[8rem] overflow-hidden rounded-md border border-gray-200 bg-white text-popover-foreground shadow-md",
      className
    )}
    {...props}
  >
    <SelectViewport className="p-1">{children}</SelectViewport>
  </RadixSelectContent>
));
SelectContent.displayName = RadixSelectContent.displayName;

// 🧠 Exports para uso modular
export {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  SelectSeparator,
};
