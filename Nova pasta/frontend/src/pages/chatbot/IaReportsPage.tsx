/**
 * frontend/src/pages/chatbot/IaReportsPage.tsx
 * --------------------------------------------------------------
 * Relatórios e Insights (Chatbot IA v2)
 * - Gráficos: classificação de intenções, sentimentos, score de priorização
 * - Logs de auditoria (mini-lista)
 * - Insights preditivos (churn, tópicos emergentes, alertas)
 * - Pronto para integração REST/fonte real
 */

import React from "react";
import {
  Card, CardContent, CardHeader, CardTitle
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
// ✅ CORRIGIDO: adicionado o componente `Bar` no import do recharts
import {
  BarChart,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Bar // <-- adicionado aqui
} from "recharts";
import { AlertCircle, TrendingUp, Flame } from "lucide-react";

/**
 * Mock de dados para gráficos
 */
const INTENT_DATA = [
  { intent: "suporte", total: 18 },
  { intent: "cancelamento", total: 7 },
  { intent: "vendas", total: 14 },
  { intent: "outros", total: 4 },
];

const SENTIMENT_DATA = [
  { sentiment: "positivo", value: 21 },
  { sentiment: "neutro", value: 9 },
  { sentiment: "negativo", value: 13 },
  { sentiment: "alerta", value: 2 },
];

const SCORE_DATA = [
  { name: "0.9–1.0", value: 12 },
  { name: "0.7–0.89", value: 16 },
  { name: "0.5–0.69", value: 8 },
  { name: "<0.5", value: 4 },
];

const MINI_AUDIT_LOG = [
  {
    id: "1",
    time: "2025-07-19T10:22:00Z",
    user: "operador@dominio.com",
    action: "Classificação Intenção",
    intent: "suporte",
    sentiment: "negativo",
    score: 0.94,
  },
  {
    id: "2",
    time: "2025-07-19T10:35:00Z",
    user: "bot",
    action: "Geração Resposta IA",
    intent: "cancelamento",
    sentiment: "neutro",
    score: 0.88,
  },
];

const INSIGHTS = [
  {
    type: "churn",
    icon: TrendingUp,
    text: "Alerta: Risco de churn aumentou 30% nos últimos 7 dias.",
    level: "warning",
  },
  {
    type: "topic",
    icon: Flame,
    text: "Tópico emergente: 'Problemas de entrega' (+42% esta semana)",
    level: "info",
  },
  {
    type: "anomalia",
    icon: AlertCircle,
    text: "Anomalia detectada: Picos de mensagens negativas às 17h.",
    level: "danger",
  },
];

/**
 * Paleta de cores para gráficos
 */
const CHART_COLORS = ["#4f46e5", "#16a34a", "#fbbf24", "#dc2626", "#7c3aed", "#fde047", "#0ea5e9"];

const IaReportsPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto py-8">
      <h1 className="text-2xl font-bold mb-4">Relatórios & Insights – Chatbot IA</h1>
      <div className="grid md:grid-cols-3 gap-6 mb-8">
        {/* Gráfico de intenções */}
        <Card>
          <CardHeader>
            <CardTitle>Distribuição de Intenções</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={INTENT_DATA}>
                <XAxis dataKey="intent" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="total" fill="#4f46e5">
                  {INTENT_DATA.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Gráfico de sentimentos */}
        <Card>
          <CardHeader>
            <CardTitle>Sentimentos</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={SENTIMENT_DATA}
                  dataKey="value"
                  nameKey="sentiment"
                  outerRadius={75}
                  innerRadius={40}
                  label
                >
                  {SENTIMENT_DATA.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Gráfico de score de priorização */}
        <Card>
          <CardHeader>
            <CardTitle>Score de Priorização</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={SCORE_DATA}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#fbbf24">
                  {SCORE_DATA.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Insights preditivos / alertas */}
      <div className="grid md:grid-cols-3 gap-6 mb-8">
        {INSIGHTS.map((ins, idx) => (
          <Card key={idx} className="border-l-4"
            style={{
              borderColor:
                ins.level === "danger"
                  ? "#dc2626"
                  : ins.level === "warning"
                  ? "#fbbf24"
                  : "#4f46e5"
            }}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ins.icon className="w-5 h-5" />
                Insight {ins.type.charAt(0).toUpperCase() + ins.type.slice(1)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-medium">{ins.text}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Mini-log de auditoria */}
      <Card>
        <CardHeader>
          <CardTitle>Últimos Logs de Auditoria</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-muted-foreground">
            {MINI_AUDIT_LOG.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center justify-between py-2">
                <div>
                  <span className="font-semibold">{log.user}</span>
                  <Badge className="mx-2">{log.action}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {new Date(log.time).toLocaleString()}
                  </span>
                </div>
                <div className="flex gap-2 items-center">
                  <Badge variant="secondary">Intent: {log.intent}</Badge>
                  <Badge variant="outline">Sentimento: {log.sentiment}</Badge>
                  <Badge variant="default">Score: {log.score}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

export default IaReportsPage;
