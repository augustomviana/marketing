/**
 * =============================================================================
 * backend/src/services/ia/providers/LocalProvider.js
 * -----------------------------------------------------------------------------
 * Implementação do provedor local de IA (ex: Ollama, LM Studio etc.)
 * seguindo o contrato da interface IAProvider.
 *
 * Objetivo:
 * - Permitir uso de modelos LLM hospedados localmente (sem cloud externa).
 * - Reduzir custos, latência e dependências externas.
 * - Manter compatibilidade com o padrão da arquitetura IAProvider (pluggable).
 *
 * Compatibilidade inicial: Ollama (http://localhost:11434/api/generate)
 * =============================================================================
 */

import { IAProvider } from '../../IAProvider.js';
import fetch from 'node-fetch';

export class LocalProvider extends IAProvider {
  constructor(apiKey = null, options = {}) {
    super(apiKey, options);
    this.model = options.model || 'llama3'; // Nome do modelo local
    this.baseUrl = options.baseUrl || 'http://localhost:11434'; // Endpoint do Ollama
    this.temperature = options.temperature || 0.7;
  }

  /**
   * Gera resposta textual via modelo local (Ollama ou similar)
   * @param {string} prompt
   * @returns {Promise<{ success: boolean, response?: string, error?: string, model?: string }>}
   */
  async generateResponse(prompt) {
    try {
      const url = `${this.baseUrl}/api/generate`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          prompt,
          temperature: this.temperature,
          stream: false // para evitar stream contínuo
        })
      });

      if (!response.ok) {
        throw new Error(`Erro do modelo local: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      if (data.response) {
        return {
          success: true,
          response: data.response.trim(),
          model: this.model,
          provider: 'local'
        };
      }

      throw new Error('Resposta malformada da IA local.');
    } catch (error) {
      console.error('❌ [LocalProvider] Erro:', error);
      return {
        success: false,
        error: error.message,
        provider: 'local'
      };
    }
  }

  /**
   * (Opcional) Gera embeddings se for suportado pela engine local.
   * @param {string|string[]} input
   * @returns {Promise<number[]>}
   */
  async getEmbeddings(input) {
    throw new Error("LocalProvider não implementa getEmbeddings ainda.");
  }
}
