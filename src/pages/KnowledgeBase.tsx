/**
 * =============================================================================
 * frontend/src/pages/KnowledgeBase.tsx
 * -----------------------------------------------------------------------------
 * Tela de Gestão de Conhecimento (RAG)
 *
 * OBJETIVO:
 * - Fazer upload de documentos (PDF, DOCX, etc.) para a base RAG
 * - Exibir lista de documentos com status de indexação: PENDING, VECTORIZED, ERROR
 * - Permitir remover documentos
 * - Tudo conectado a endpoints reais: sem mocks
 * =============================================================================
 */

import React, { useEffect, useState, ChangeEvent } from "react";
import { Badge } from "@/components/ui/badge";

// ✅ Interface para tipar os documentos recebidos da API
interface KnowledgeItem {
  id: string;
  sourceName: string;
  sourceType: string;
  status: "PENDING" | "VECTORIZED" | "ERROR";
  createdAt: string;
  updatedAt: string;
}

export default function KnowledgeBase() {
  const [files, setFiles] = useState<FileList | null>(null);
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [uploading, setUploading] = useState(false);

  // ✅ Pega o token JWT armazenado localmente
  const token = localStorage.getItem("jwtToken");

  // ✅ Busca lista de documentos no backend com token
  async function fetchItems() {
    try {
      const res = await fetch("/api/rag/knowledge", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error("Erro ao buscar dados.");
      const json = await res.json();
      setItems(json.data || []);
    } catch (err) {
      console.error("Erro ao buscar KnowledgeBase:", err);
    }
  }

  useEffect(() => {
    fetchItems();
    // ✅ Polling a cada 5s para atualizar status automaticamente
    const interval = setInterval(fetchItems, 5000);
    return () => clearInterval(interval);
  }, []);

  // ✅ Handler de seleção de arquivos
  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFiles(e.target.files);
  };

  // ✅ Envia arquivos selecionados ao backend
  const handleUpload = async () => {
    if (!files || files.length === 0) return;
    setUploading(true);

    const form = new FormData();
    // NOVO: Garante que o nome do campo seja "files" para cada arquivo (exigência do Multer/backend)
    Array.from(files).forEach((file) => {
      form.append("files", file, file.name);
    });

    try {
      const res = await fetch("/api/rag/knowledge/upload", {
        method: "POST",
        body: form,
        headers: {
          Authorization: `Bearer ${token}`,
          // NOVO: NÃO adicionar manualmente Content-Type! O browser cuida disso.
        },
      });
      if (!res.ok) throw new Error(`Upload falhou (${res.status})`);
      await fetchItems();
      setFiles(null);
    } catch (err) {
      console.error("Erro no upload:", err);
      alert("Falha ao enviar arquivos.");
    } finally {
      setUploading(false);
    }
  };

  // ✅ Remove um documento da base com header auth
  const handleDelete = async (id: string) => {
    if (!confirm("Deseja realmente remover este documento?")) return;
    try {
      await fetch(`/api/rag/knowledge/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      fetchItems();
    } catch (err) {
      console.error("Erro ao remover:", err);
    }
  };

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-bold">Gestão de Conhecimento (RAG)</h1>

      {/* Seletor de arquivos */}
      <div className="flex items-center gap-2">
        <input
          type="file"
          multiple
          onChange={onFileChange}
          className="block"
        />
        <button
          onClick={handleUpload}
          disabled={uploading || !files || files.length === 0}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {uploading ? "Enviando..." : "Enviar para Indexação"}
        </button>
      </div>

      {/* Tabela de status */}
      <table className="min-w-full bg-white rounded shadow">
        <thead>
          <tr className="bg-gray-100">
            {["Nome", "Tipo", "Status", "Criado Em", "Atualizado Em", "Ações"].map((h) => (
              <th key={h} className="px-4 py-2 text-left">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-t">
              <td className="px-4 py-2">{item.sourceName}</td>
              <td className="px-4 py-2">{item.sourceType}</td>
              <td className="px-4 py-2">
                <Badge
                  variant={
                    item.status === "PENDING"
                      ? "outline"
                      : item.status === "VECTORIZED"
                      ? "default"
                      : "destructive"
                  }
                >
                  {item.status}
                </Badge>
              </td>
              <td className="px-4 py-2">
                {new Date(item.createdAt).toLocaleString()}
              </td>
              <td className="px-4 py-2">
                {new Date(item.updatedAt).toLocaleString()}
              </td>
              <td className="px-4 py-2">
                <button
                  className="text-red-500 hover:underline"
                  onClick={() => handleDelete(item.id)}
                >
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
