/**
 * ==============================================================================
 * ✅ DatePickerBR.tsx
 * ------------------------------------------------------------------------------
 * Componente de Date Picker com suporte ao formato brasileiro (DD/MM/AAAA).
 * ------------------------------------------------------------------------------
 * - Usado para inputs de data no padrão brasileiro.
 * - Converte e retorna valor sempre no formato ISO (YYYY-MM-DD) para integração backend.
 * - Mostra a data no padrão brasileiro ao usuário.
 * - Pronto para produção, aceita datas nulas, value inicial, e é 100% controlado.
 * - Baseado em react-datepicker e date-fns (locale pt-BR).
 * - Pronto para ser utilizado em qualquer form/filter do frontend.
 * ------------------------------------------------------------------------------
 * Caminho de criação: frontend/src/components/DatePickerBR.tsx
 * ==============================================================================
 */

import React from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { format, parseISO, isValid } from "date-fns";

/**
 * Props para o componente DatePickerBR:
 * @property {string} value       - Valor da data em formato ISO (YYYY-MM-DD) ou "".
 * @property {function} onChange  - Callback para mudança da data (retorna string ISO).
 * @property {string} [label]     - Label opcional a ser exibido acima do campo.
 * @property {string} [name]      - Nome do campo (para integração em formulários).
 */
type Props = {
  value: string;
  onChange: (date: string) => void;
  label?: string;
  name?: string;
};

export default function DatePickerBR({ value, onChange, label, name }: Props) {
  // Converte a string ISO recebida em Date, se houver valor válido
  let date: Date | null = null;
  if (value) {
    try {
      const parsed = parseISO(value);
      date = isValid(parsed) ? parsed : null;
    } catch {
      date = null;
    }
  }

  return (
    <div>
      {/* Label opcional acima do campo */}
      {label && <label className="block mb-1">{label}</label>}
      <DatePicker
        selected={date}
        // Ao selecionar ou limpar, converte para string ISO (YYYY-MM-DD) ou ""
        onChange={date =>
          onChange(date ? format(date as Date, "yyyy-MM-dd") : "")
        }
        dateFormat="dd/MM/yyyy" // Formato brasileiro na UI
        placeholderText="dd/mm/aaaa"
        className="border p-2 rounded w-full"
        locale="pt-BR" // Para exibir meses e dias em português
        name={name}
        isClearable // Permite limpar o campo
        autoComplete="off"
      />
    </div>
  );
}
