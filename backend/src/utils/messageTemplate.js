
//backend/src/utils/messageTemplate.js

/**
 * Substitui variáveis [nome] e [campanha] no template.
 * Exemplo: "Olá [nome], parabéns pela [campanha]!"
 */
export function interpolateMessage(template, vars = {}) {
  return template
    .replace(/\[nome\]/gi, vars.nome || '')
    .replace(/\[campanha\]/gi, vars.campanha || '');
}
