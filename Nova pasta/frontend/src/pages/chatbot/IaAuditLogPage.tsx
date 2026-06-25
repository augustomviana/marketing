/**
 * IaAuditLogPage.tsx
 * ---------------------------------------------------
 * Painel de Auditoria de Decisões IA
 * - Lista logs da IA com filtro, paginação e feedback.
 * - Apenas para administradores.
 * ---------------------------------------------------
 */

import React, { useEffect, useState } from "react";
import axios from "axios";
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function IaAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ userId: "", entity: "", action: "" });
  const [pagination, setPagination] = useState({ limit: 20, offset: 0, total: 0 });

  useEffect(() => {
    fetchLogs();
    // eslint-disable-next-line
  }, [filters, pagination.offset]);

  async function fetchLogs() {
    setLoading(true);
    try {
      const params = {
        ...filters,
        limit: pagination.limit,
        offset: pagination.offset,
      };
      const res = await axios.get("/api/audit-logs", { params });
      setLogs(res.data.data || []);
      setPagination((prev) => ({
        ...prev,
        total: res.data.pagination?.total ?? 0,
      }));
    } catch (err) {
      console.error("Erro ao buscar audit logs:", err);
    }
    setLoading(false);
  }

  function handleFilterChange(e) {
    setFilters((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    setPagination((prev) => ({ ...prev, offset: 0 }));
  }

  function handlePageChange(delta) {
    setPagination((prev) => ({
      ...prev,
      offset: Math.max(0, prev.offset + delta * prev.limit),
    }));
  }

  return (
    <div className="p-6">
      <Card>
        <CardHeader>
          <CardTitle>Painel de Auditoria de IA</CardTitle>
          <CardDescription>
            Visualize e filtre decisões automatizadas da IA no sistema.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Input
              placeholder="Filtrar por usuário (userId)"
              name="userId"
              value={filters.userId}
              onChange={handleFilterChange}
            />
            <Input
              placeholder="Entidade (WhatsappMessage, Conversation, etc)"
              name="entity"
              value={filters.entity}
              onChange={handleFilterChange}
            />
            <Input
              placeholder="Ação (IA_INTENT_CLASSIFIED, IA_SENTIMENT_ANALYZED, etc)"
              name="action"
              value={filters.action}
              onChange={handleFilterChange}
            />
            <Button onClick={fetchLogs} disabled={loading}>Filtrar</Button>
          </div>

          {loading ? (
            <div>Carregando...</div>
          ) : (
            <table className="w-full text-xs border">
              <thead>
                <tr className="bg-gray-100">
                  <th className="p-2">Data</th>
                  <th className="p-2">Ação</th>
                  <th className="p-2">Entidade</th>
                  <th className="p-2">Decisão IA</th>
                  <th className="p-2">Score</th>
                  <th className="p-2">Usuário</th>
                  <th className="p-2">Payload</th>
                  <th className="p-2">Feedback</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center p-3">Nenhum registro encontrado.</td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id}>
                      <td className="p-2">{new Date(log.createdAt).toLocaleString()}</td>
                      <td className="p-2"><Badge>{log.action}</Badge></td>
                      <td className="p-2">{log.entity}</td>
                      <td className="p-2">{log.aiDecision}</td>
                      <td className="p-2">{log.aiScore !== null ? log.aiScore : "-"}</td>
                      <td className="p-2">{log.userId}</td>
                      <td className="p-2">
                        <pre className="overflow-x-auto bg-gray-50 rounded p-1 max-w-xs">
                          {JSON.stringify(log.payload, null, 2)}
                        </pre>
                      </td>
                      <td className="p-2">
                        {log.payload?.feedback === "useful" && <Badge variant="success">Útil</Badge>}
                        {log.payload?.feedback === "not_useful" && <Badge variant="destructive">Inútil</Badge>}
                        {!log.payload?.feedback && "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          <div className="flex justify-between items-center mt-4">
            <Button disabled={pagination.offset === 0} onClick={() => handlePageChange(-1)}>
              Página anterior
            </Button>
            <span>
              {pagination.offset / pagination.limit + 1} / {Math.ceil((pagination.total || 1) / pagination.limit)}
            </span>
            <Button
              disabled={pagination.offset + pagination.limit >= pagination.total}
              onClick={() => handlePageChange(1)}
            >
              Próxima página
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
