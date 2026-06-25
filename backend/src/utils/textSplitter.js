/**
 * =============================================================================
 * backend/src/services/utils/textSplitter.js
 * -----------------------------------------------------------------------------
 * Utilitários para divisão de texto em chunks e cálculo de média de vetores.
 * =============================================================================
 */

/**
 * Divide o texto em chunks de no máximo `maxBytes` (usado no Gemini)
 *
 * @param {string} text - Texto de entrada
 * @param {number} maxBytes - Tamanho máximo por chunk (default: 3000)
 * @returns {string[]} Lista de chunks
 */
export function splitTextIntoChunks(text, maxBytes = 3000) {
  const chunks = [];
  let current = '';
  for (const char of text) {
    const charBytes = Buffer.byteLength(char, 'utf8');
    const currentBytes = Buffer.byteLength(current, 'utf8');
    if (currentBytes + charBytes > maxBytes) {
      chunks.push(current);
      current = '';
    }
    current += char;
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Faz a média dos vetores recebidos (para representar o embedding final)
 *
 * @param {number[][]} vectors - Vetores de embedding
 * @returns {number[]} Vetor médio
 */
export function averageVectors(vectors) {
  if (!vectors.length) return [];

  const dimension = vectors[0].length;
  const sum = new Array(dimension).fill(0);

  for (const vec of vectors) {
    for (let i = 0; i < dimension; i++) {
      sum[i] += vec[i];
    }
  }

  return sum.map(val => val / vectors.length);
}
