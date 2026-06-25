/**
 * ConversationFlowsPage.tsx
 * --------------------------------------------------------------
 * Página principal do módulo Fluxos de Conversa (Chatbot v2)
 * - Lista todos os fluxos cadastrados (mock/local, REST-ready)
 * - Permite cadastrar novo fluxo: humano ou IA, com condições
 * - Campos: tipo (humano/IA), intenção, sentimento, fallback
 * - Pronto para expansão: REST, componentes externos, validação extra
 * --------------------------------------------------------------
 * Autor: Augusto (adapte para seu padrão de autoria/equipe)
 */

import React, { useState } from "react";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Trash, Pencil } from "lucide-react";

/**
 * Enum de tipos de fluxo: humano ou IA
 */
type FlowType = "humano" | "ia";

/**
 * Interface do fluxo de conversa
 * id: UUID
 * name: nome do fluxo
 * type: "humano" ou "ia"
 * intent: intenção a ser atendida pelo fluxo (opcional)
 * sentiment: sentimento a ser atendido pelo fluxo (opcional)
 * fallback: texto/lógica de fallback (opcional)
 */
interface ConversationFlow {
  id: string;
  name: string;
  type: FlowType;
  intent?: string;
  sentiment?: string;
  fallback?: string;
}

/**
 * Intenções e sentimentos suportados (mock; expanda conforme domínio real)
 */
const INTENT_OPTS = ["saudação", "dúvida", "suporte", "cancelamento"];
const SENTIMENT_OPTS = ["positivo", "neutro", "negativo", "alerta"];

/**
 * Componente principal da página de fluxos de conversa
 */
const ConversationFlowsPage: React.FC = () => {
  // Lista de fluxos no estado local (mock, pronto para REST)
  const [flows, setFlows] = useState<ConversationFlow[]>([]);

  // Estado do formulário de cadastro/edição
  const [form, setForm] = useState<Omit<ConversationFlow, "id">>({
    name: "",
    type: "ia",
    intent: "",
    sentiment: "",
    fallback: "",
  });

  // ID do fluxo em edição (null = novo)
  const [editId, setEditId] = useState<string | null>(null);

  /**
   * Resetar formulário e modo edição
   */
  const resetForm = () => {
    setForm({ name: "", type: "ia", intent: "", sentiment: "", fallback: "" });
    setEditId(null);
  };

  /**
   * Submit do formulário (novo fluxo ou edição)
   */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return; // Validação simples
    if (editId) {
      // Editar fluxo existente
      setFlows((prev) =>
        prev.map((f) => (f.id === editId ? { ...f, ...form } : f))
      );
    } else {
      // Adicionar novo fluxo
      setFlows((prev) => [
        ...prev,
        { ...form, id: crypto.randomUUID() },
      ]);
    }
    resetForm();
  };

  /**
   * Preenche form para edição de fluxo existente
   */
  const handleEdit = (id: string) => {
    const f = flows.find((f) => f.id === id);
    if (f)
      setForm({ name: f.name, type: f.type, intent: f.intent || "", sentiment: f.sentiment || "", fallback: f.fallback || "" });
    setEditId(id);
  };

  /**
   * Remove fluxo da lista (por id)
   */
  const handleDelete = (id: string) => {
    setFlows((prev) => prev.filter((f) => f.id !== id));
    if (editId === id) resetForm();
  };

  return (
    <div className="max-w-5xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle>Fluxos de Conversa</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-8">
            {/* Listagem dos fluxos já cadastrados */}
            <section>
              <h3 className="font-semibold mb-2">Fluxos cadastrados</h3>
              {flows.length === 0 && (
                <div className="text-muted-foreground mb-3">
                  Nenhum fluxo cadastrado ainda.
                </div>
              )}
              <ul className="space-y-3">
                {flows.map((flow) => (
                  <li
                    key={flow.id}
                    className="flex items-center justify-between bg-muted rounded-xl p-3 shadow-sm"
                  >
                    <div>
                      <span className="font-bold">{flow.name}</span>
                      <Badge className="ml-2" variant={flow.type === "ia" ? "default" : "outline"}>
                        {flow.type.toUpperCase()}
                      </Badge>
                      {flow.intent && (
                        <Badge className="ml-2" variant="secondary">
                          Intenção: {flow.intent}
                        </Badge>
                      )}
                      {flow.sentiment && (
                        <Badge className="ml-2" variant="secondary">
                          Sentimento: {flow.sentiment}
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button size="icon" variant="ghost" onClick={() => handleEdit(flow.id)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="destructive" onClick={() => handleDelete(flow.id)}>
                        <Trash className="w-4 h-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Formulário para cadastrar/editar fluxo */}
            <section>
              <h3 className="font-semibold mb-2">
                {editId ? "Editar fluxo" : "Novo fluxo"}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Nome do fluxo */}
                <Input
                  required
                  placeholder="Nome do fluxo"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />

                {/* Tipo de fluxo: Humano ou IA */}
                <div className="flex gap-4 items-center">
                  <span className="mr-2">Tipo:</span>
                  <Select
                    value={form.type}
                    onValueChange={(v) => setForm((f) => ({ ...f, type: v as FlowType }))}
                  >
                    <SelectTrigger className="w-28">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="humano">Humano</SelectItem>
                      <SelectItem value="ia">IA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Condições por intenção e sentimento */}
                <div className="flex gap-4">
                  <div className="flex-1">
                    <span className="block text-sm mb-1">Condição por intenção</span>
                    <Select
                      value={form.intent}
                      onValueChange={(v) => setForm((f) => ({ ...f, intent: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">--</SelectItem>
                        {INTENT_OPTS.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1">
                    <span className="block text-sm mb-1">Condição por sentimento</span>
                    <Select
                      value={form.sentiment}
                      onValueChange={(v) => setForm((f) => ({ ...f, sentiment: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">--</SelectItem>
                        {SENTIMENT_OPTS.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Editor de fallback */}
                <div>
                  <span className="block text-sm mb-1">Editor de fallback</span>
                  <Textarea
                    placeholder="Mensagem de fallback ou lógica adicional"
                    value={form.fallback}
                    onChange={(e) => setForm((f) => ({ ...f, fallback: e.target.value }))}
                  />
                </div>

                {/* Botões de ação */}
                <div className="flex gap-4">
                  <Button type="submit">
                    {editId ? "Salvar alterações" : "Cadastrar fluxo"}
                  </Button>
                  {editId && (
                    <Button type="button" variant="secondary" onClick={resetForm}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </section>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ConversationFlowsPage;
