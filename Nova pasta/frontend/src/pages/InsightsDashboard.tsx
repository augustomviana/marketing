

/**
 * frontend/src/pages/InsightsDashboard.tsx
 * --------------------------------------
 * Dashboard de insights analíticos sobre interações IA
 * 
 * Gráficos exibidos:
 * - Distribuição das intenções das mensagens (Intenções)
 * - Distribuição de sentimentos detectados (Sentimentos)
 * - Principais tópicos emergentes identificados (Tópicos emergentes)
 */

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, BarChart3 } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { getInsightsData } from '@/services/insightsService';

// Paleta de cores consistente
const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#387908'];

const InsightsDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [intents, setIntents] = useState([]);
  const [sentiments, setSentiments] = useState([]);
  const [topics, setTopics] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const data = await getInsightsData();
        setIntents(data.intents);
        setSentiments(data.sentiments);
        setTopics(data.topics);
      } catch (error) {
        console.error('Erro ao buscar insights:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center p-8"><Loader2 className="animate-spin" /></div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4">
      
      {/* Gráfico de Intenções */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PieChart width={20} height={20} /> Distribuição de Intenções
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={intents} dataKey="count" nameKey="intent" outerRadius={100} label>
                {intents.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Gráfico de Sentimentos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PieChart width={20} height={20} /> Distribuição de Sentimentos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={sentiments} dataKey="count" nameKey="sentiment" outerRadius={100} label>
                {sentiments.map((_, index) => (
                  <Cell key={`cell-sentiment-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Gráfico de Tópicos Emergentes */}
      <Card className="col-span-1 lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 width={20} height={20} /> Tópicos Emergentes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="topic" angle={-45} textAnchor="end" height={60}/>
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      
    </div>
  );
};

export default InsightsDashboard;
