/**
 * fronted/src/pages/SemanticSearchPage.tsx
 * ----------------------------------------------------------------
 * Tela de Busca Semântica (Chatbot v2)
 * - Campo de busca avançada (query semântica)
 * - Lista de resultados com destaque (highlight) do trecho relevante
 * - Filtros: intenção, sentimento, score mínimo
 * - Origem: mensagem, documento, FAQ (RAG real via backend)
 * - Integrado com REST/RAG backend (não usa mais mock)
 */

import React, { useState } from "react";
import {
  Card, CardContent, CardHeader, CardTitle
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { semanticSearchInConversations } from "@/services/conversationService";


interface SearchResult {
  id: string;
  origem: string;
  trecho: string;
  highlight: string;
  intent: string;
  sentiment: string;
  score: number;
  data: string;
}

const INTENT_OPTS = ["", "suporte", "cancelamento", "relatório"];
const SENTIMENT_OPTS = ["", "positivo", "neutro", "negativo", "alerta"];

const SemanticSearchPage: React.FC = () => {
  const [query, setQuery] = useState<string>("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [filterIntent, setFilterIntent] = useState<string>("");
  const [filterSentiment, setFilterSentiment] = useState<string>("");
  const [filterScore, setFilterScore] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  /**
   * Handler que chama a busca semântica real via REST/RAG backend
   */
  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    setLoading(true);
    try {
      const data = await semanticSearchInConversations({
        query,
        intent: filterIntent,
        sentiment: filterSentiment,
        minScore: filterScore ? Number(filterScore) : undefined,
      });

      setResults(data.results);
    } catch (error) {
      console.error('Erro na busca semântica:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle>Busca Semântica em Conversas/Documentos</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Formulário de busca avançada */}
          <form className="flex flex-wrap gap-4 mb-6 items-end" onSubmit={handleSearch}>
            <div className="flex-1">
              <span className="block text-xs mb-1">Buscar</span>
              <Input
                type="text"
                placeholder="Ex: clientes que reclamaram de atraso mês passado"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <span className="block text-xs mb-1">Intenção</span>
              <Select value={filterIntent} onValueChange={setFilterIntent}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Intenção" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todas</SelectItem>
                  {INTENT_OPTS.filter(Boolean).map((opt) => (
                    <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="block text-xs mb-1">Sentimento</span>
              <Select value={filterSentiment} onValueChange={setFilterSentiment}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Sentimento" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todos</SelectItem>
                  {SENTIMENT_OPTS.filter(Boolean).map((opt) => (
                    <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="block text-xs mb-1">Score mínimo</span>
              <Input
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={filterScore}
                onChange={(e) => setFilterScore(e.target.value)}
                className="w-24"
                placeholder="0.8"
              />
            </div>
            <Button type="submit" className="ml-2" disabled={loading}>{loading ? "Buscando..." : "Buscar"}</Button>
          </form>

          {/* Resultados */}
          <ul className="space-y-4">
            {results.length === 0 && !loading && (
              <li className="text-muted-foreground">Nenhum resultado encontrado.</li>
            )}
            {results.map((r) => (
              <li key={r.id} className="bg-muted rounded-xl p-4 shadow-sm">
                <div>
                  <span className="text-base" dangerouslySetInnerHTML={{ __html: r.trecho.replace(r.highlight, `<span class='bg-yellow-200 px-1 rounded'>${r.highlight}</span>`) }} />
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Badge variant="secondary">{r.origem.toUpperCase()}</Badge>
                    <Badge>Intenção: {r.intent}</Badge>
                    <Badge variant="outline">Sentimento: {r.sentiment}</Badge>
                    <Badge variant="default">Score: {r.score.toFixed(2)}</Badge>
                    <span className="text-xs text-muted-foreground ml-2">{new Date(r.data).toLocaleString()}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

export default SemanticSearchPage;
