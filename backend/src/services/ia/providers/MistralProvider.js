/**
 * =============================================================================
 * backend/src/services/is/providers/MistralProvider.js
 * -----------------------------------------------------------------------------
 * Implementação do provedor Mistral AI (Open-Weight LLMs)
 * Compatível com a interface IAProvider.js
 * =============================================================================
 */

import { IAProvider } from '../IAProvider.js';

export class MistralProvider extends IAProvider {
  constructor(apiKey, options = {}) {
    super(apiKey, options);
    this.model = options.model || 'mistral-small-latest';
    this.temperature = options.temperature || 0.7;
    this.maxTokens = options.maxTokens || 1000;
  }

  /**
   * PADRÃO: provider.generate({ prompt, model, temperature })
   */
  async generate({ prompt, model, temperature }) {
    this.model = model || this.model;
    this.temperature = temperature ?? this.temperature;
    const result = await this.generateResponse(prompt);
    if (!result.success) throw new Error(result.error || "Erro desconhecido no MistralProvider");
    return {
      response: result.response,
      model: this.model,
    };
  }

  /**
   * Gera resposta textual via Mistral API
   * @param {string} prompt
   * @returns {Promise<{ success: boolean, response?: string, error?: string, model?: string }>}
   */
  async generateResponse(prompt) {
    try {
      const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: this.temperature,
          max_tokens: this.maxTokens
        })
      });

      if (!response.ok) {
        throw new Error(`Erro Mistral: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      if (data.choices?.[0]?.message?.content) {
        return {
          success: true,
          response: data.choices[0].message.content,
          model: this.model,
          provider: 'mistral'
        };
      }

      throw new Error('Resposta malformada da API Mistral');

    } catch (error) {
      console.error('❌ [MistralProvider] Erro:', error);
      return {
        success: false,
        error: error.message,
        provider: 'mistral'
      };
    }
  }

  /**
   * Embeddings ainda não implementado neste provider
   */
  async getEmbeddings(input) {
    throw new Error("MistralProvider não implementa getEmbeddings.");
  }
}
