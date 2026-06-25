/**
 * =============================================================================
 * IAProvider.js
 * -----------------------------------------------------------------------------
 * Interface base para provedores de IA (LLMs)
 *
 * Objetivo:
 * - Padronizar os métodos obrigatórios para todos os provedores (Gemini, OpenAI, etc.)
 * - Permitir troca de provider via abstração, sem alterar o código de orquestração
 * - Suporte à injeção de opções como modelo, temperatura, tokens, etc.
 * 
 * =============================================================================
 */

export class IAProvider {
  constructor(apiKey, options = {}) {
    if (!apiKey) throw new Error("API Key é obrigatória para instanciar IAProvider.");
    this.apiKey = apiKey;
    this.options = options;
  }

  /**
   * Método abstrato de geração de resposta (deve ser implementado pelos providers concretos)
   * @param {string} prompt
   * @returns {Promise<{ success: boolean, response?: string, error?: string, model?: string }>}
   */
  async generateResponse(prompt) {
    throw new Error("Método generateResponse() não implementado.");
  }

  /**
   * (Opcional) Geração de embeddings vetoriais - implementado apenas se o provider suportar
   * @param {string|string[]} input
   * @returns {Promise<number[]>}
   */
  async getEmbeddings(input) {
    throw new Error("Método getEmbeddings() não implementado.");
  }
}
