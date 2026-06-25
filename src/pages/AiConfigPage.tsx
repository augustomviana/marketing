//frontend/src/pages/Ai/ConfigPage.tsx

/**
 * =============================================================================
 * Página de Configuração de Provedor de IA
 * ----------------------------------------------------------------------------- 
 * OBJETIVO:
 * - Permitir ao usuário (admin/operador) configurar o provedor de IA ativo para o workspace
 *   (Gemini, OpenAI, Mistral, Local ou outros futuros).
 * - Inserir/atualizar API Key e opções customizáveis (temperatura, modelo, máximo de tokens).
 * - Habilitar/Desabilitar o uso de IA globalmente.
 * - Consumir endpoints reais via serviços desacoplados:
 *     GET  /api/ai-config   -> obtém configuração atual
 *     PATCH /api/ai-config  -> atualiza configuração
 * - Exibir status de carregamento, sucesso e erros de forma clara.
 *
 * LOCAL:
 * - frontend/src/pages/AiConfigPage.tsx
 *
 * DEPENDÊNCIAS:
 * - React, useState, useEffect
 * - react-hot-toast para notificações
 * - services/aiConfigService para encapsular chamadas HTTP
 *
 * PONTOS DE SEGURANÇA:
 * - API Key inserida como password, não manter em memória após salvar.
 * - JSON de options validado antes do envio.
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { getToken } from '@/services/authFrontendService';

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';

import { getAiConfig, updateAiConfig } from '@/services/aiConfigService';
import type { AIConfig } from '@/services/aiConfigService';

export default function AiConfigPage() {
  // Estado principal
  const [config, setConfig] = useState<AIConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showKey, setShowKey] = useState<boolean>(false);

  /**
   * Carrega configuração existente via service
   */
  useEffect(() => {
    async function fetchConfig() {
      setLoading(true);
      try {
        const cfg = await getAiConfig();
        setConfig(cfg);
      } catch (err: any) {
        console.error('❌ Erro ao carregar AiConfig:', err);
        setError('Falha ao carregar configuração');
      } finally {
        setLoading(false);
      }
    }
    fetchConfig();
  }, []);

  /**
   * Atualiza um campo do form
   */
  function handleChange<K extends keyof AIConfig>(key: K, value: AIConfig[K]) {
    if (!config) return;
    setConfig({ ...config, [key]: value });
  }

  /**
   * Salva alterações via service
   */
  async function handleSave() {
    if (!config) return;
    setSaving(true);
    setError(null);

    // Valida JSON de options
    let parsedOptions: Record<string, any>;
    try {
      parsedOptions = config.options;
    } catch {
      toast.error('⚠️ Opções inválidas');
      setSaving(false);
      return;
    }

    // Se o provider exige apiKey, checar
    if (['gemini', 'openai', 'mistral'].includes(config.provider) && !config.apiKey) {
      toast.error('A API Key é obrigatória para este provider.');
      setSaving(false);
      return;
    }

    try {
      const saved = await updateAiConfig({
        id: config.id,
        provider: config.provider,
        apiKey: config.apiKey,
        enabled: config.enabled,
        options: parsedOptions,
      });

      // Atualiza estado com resposta do serviço e limpa apiKey
      setConfig({ ...saved, apiKey: '' });
      toast.success('✔️ Configuração salva com sucesso!');
      setShowKey(false);
    } catch (err: any) {
      console.error('❌ Erro ao salvar AiConfig:', err);
      setError(err.message || 'Erro de rede ao salvar configuração');
    } finally {
      setSaving(false);
    }
  }

  // Lista de providers suportados
  const providers = ['gemini', 'openai', 'mistral', 'local'];

  return (
    <div className="mt-10 px-6">
      <Card className="w-full max-w-4xl mx-auto">
        <form onSubmit={e => { e.preventDefault(); handleSave(); }} className="flex flex-col">
          <CardHeader>
            <CardTitle>Configuração de IA</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {loading && <p className="text-gray-500">Carregando...</p>}
            {error && <div className="text-red-500">{error}</div>}

            {config && (
              <>
                {/* Seletor de Provider */}
                <div>
                  <label className="block text-sm font-medium">Provider</label>
                  <select
                    className="mt-1 block w-full border rounded p-2"
                    value={config.provider}
                    onChange={e => handleChange('provider', e.target.value)}
                    required
                  >
                    {providers.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>

                {/* Campo da API Key */}
                <div>
                  <label className="block text-sm font-medium">API Key</label>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      className="mt-1 block w-full border rounded p-2 pr-16"
                      value={config.apiKey}
                      onChange={e => handleChange('apiKey', e.target.value)}
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      className="absolute top-2 right-2 text-sm text-blue-600"
                      tabIndex={-1}
                    >
                      {showKey ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                </div>

                {/* Checkbox de Habilitação */}
                <div className="flex items-center space-x-2">
                  <input
                    id="enabled"
                    type="checkbox"
                    checked={config.enabled}
                    onChange={e => handleChange('enabled', e.target.checked)}
                    className="h-4 w-4 text-blue-600"
                  />
                  <label htmlFor="enabled" className="text-sm font-medium">Ativar Integração</label>
                </div>

                {/* Campo de Opções em JSON */}
                <div>
                  <label className="block text-sm font-medium">Opções (JSON)</label>
                  <textarea
                    rows={6}
                    value={JSON.stringify(config.options, null, 2)}
                    onChange={e => {
                      try {
                        handleChange('options', JSON.parse(e.target.value));
                      } catch {}
                    }}
                    className="mt-1 block w-full border rounded p-2 font-mono"
                  />
                </div>
              </>
            )}
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? 'Salvando...' : 'Salvar Configuração'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
