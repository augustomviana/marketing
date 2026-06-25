// frontend/src/components/Groups/ImportGroupsModal.tsx

import React, { useRef, useState } from "react";
import Papa from "papaparse";
import { importGroupsREST } from "@/services/groupService";

// Mapeamento de campos aceitos no CSV para grupo
const FIELD_MAP: Record<string, string> = {
  "nome": "name",
  "name": "name",
  "origem": "origin",
  "origin": "origin",
  "status": "status",
  "lastsyncedat": "lastSyncedAt",
  "last_synced_at": "lastSyncedAt",
  // Adicione outros campos do model Group se necessário
};

function generateExampleCsv() {
  const example = [
    { nome: "Grupo Vendas", origem: "WhatsApp", status: "ativo" },
    { nome: "Grupo Suporte", origem: "WhatsApp", status: "inativo" },
  ];
  return Papa.unparse(example, { delimiter: "," });
}

interface ImportGroupsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function ImportGroupsModal({ isOpen, onClose, onSuccess }: ImportGroupsModalProps) {
  const [csvContent, setCsvContent] = useState<string>("");
  const [parsedGroups, setParsedGroups] = useState<any[]>([]);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  function handleDownloadExample() {
    const csv = generateExampleCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "modelo_grupos.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function mapRow(row: Record<string, any>) {
    const mapped: any = {};
    for (const k in row) {
      const normKey = k.trim().toLowerCase();
      const finalKey = FIELD_MAP[normKey] || normKey;
      mapped[finalKey] = row[k];
    }
    return mapped;
  }

  function parseCsvSmart(text: string, onComplete: (rows: any[], errors: string[]) => void) {
    // Tenta vírgula, depois ponto e vírgula
    const tryParse = (delimiter: string): { rows: any[], errors: string[] } => {
      let parsed: any[] = [], errors: string[] = [];
      Papa.parse(text, {
        delimiter,
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.errors.length) {
            errors = results.errors.map(e => e.message);
          }
          parsed = results.data as any[];
        }
      });
      return { rows: parsed, errors };
    };

    let result = tryParse(",");
    if (result.errors.some(e => e.toLowerCase().includes("too few fields"))) {
      result = tryParse(";");
    }
    onComplete(result.rows, result.errors);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      let text = event.target?.result as string;
      setCsvContent(text);

      parseCsvSmart(text, (rawRows, errors) => {
        if (errors.length) {
          setError(
            "Erro ao processar CSV: " +
            errors[0] +
            "\nVerifique se o arquivo está salvo em UTF-8 e se utiliza vírgula ou ponto e vírgula como separador. (No Excel PT-BR, escolha 'CSV UTF-8 (delimitado por vírgulas)' ao exportar)."
          );
          setParsedGroups([]);
        } else {
          // Faz mapping dos campos e valida
          const mapped = rawRows.map(mapRow);
          const valErrors: string[] = [];
          mapped.forEach((row, i) => {
            if (!row.name) {
              valErrors.push(`Linha ${i + 2}: Nome do grupo é obrigatório.`);
            }
          });
          if (valErrors.length) {
            setError("Problemas no arquivo:\n" + valErrors.join("\n"));
            setParsedGroups([]);
            return;
          }
          setParsedGroups(mapped);
          setError(null);
        }
      });
    };
    reader.onerror = () => setError("Falha ao ler o arquivo. Verifique o encoding (UTF-8 recomendado).");
    reader.readAsText(file, "utf-8");
  }

  async function handleImport() {
    setImporting(true);
    setError(null);
    try {
      await importGroupsREST(parsedGroups);
      setCsvContent("");
      setParsedGroups([]);
      setSelectedFileName("");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Erro ao importar grupos");
    }
    setImporting(false);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-30 flex items-center justify-center">
      <div className="bg-white rounded-lg p-8 w-full max-w-lg shadow-lg">
        <h2 className="text-xl font-bold mb-4">Importar Grupos por CSV</h2>
        <div className="mb-3">
          <button
            onClick={handleDownloadExample}
            className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 text-xs"
          >
            Baixar modelo CSV
          </button>
        </div>
        <div className="text-xs text-neutral-600 mb-2">
          Aceita colunas: <b>nome</b>, <b>origem</b>, <b>status</b>
          <br />
          (ou <b>name</b>, <b>origin</b>, <b>status</b>).<br />
          Salve como <b>CSV UTF-8 delimitado por vírgulas</b> (Excel: “Salvar como... CSV UTF-8”).
        </div>
        {/* Input customizado */}
        <label className="block mb-4">
          <span className="text-sm font-medium">Arquivo CSV</span>
          <div className="flex gap-2 items-center mt-1">
            <button
              type="button"
              className="border px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              Selecionar arquivo
            </button>
            <span className="text-sm text-neutral-700">
              {selectedFileName || "Nenhum arquivo selecionado"}
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFileChange}
            disabled={importing}
          />
        </label>
        {error && <div className="text-red-600 mb-2 whitespace-pre-line">{error}</div>}
        {parsedGroups.length > 0 && (
          <div className="mb-4 max-h-40 overflow-y-auto border p-2 rounded">
            <div className="font-semibold mb-1">Pré-visualização:</div>
            <table className="w-full text-xs">
              <thead>
                <tr>
                  {Object.keys(parsedGroups[0]).map((k) => (
                    <th key={k} className="border-b px-1">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsedGroups.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    {Object.keys(parsedGroups[0]).map((k) => (
                      <td key={k} className="border-b px-1">{row[k]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-gray-500 mt-1">{parsedGroups.length} grupos detectados (apenas os 5 primeiros exibidos)</div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button
            className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
            onClick={onClose}
            disabled={importing}
          >Cancelar</button>
          <button
            className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
            disabled={!parsedGroups.length || importing}
            onClick={handleImport}
          >Importar</button>
        </div>
      </div>
    </div>
  );
}
