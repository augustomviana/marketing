/**
 * =============================================================================
 * src/utils/normalizeNumber.js  (ESM)
 * -----------------------------------------------------------------------------
 * OBJETIVO
 * - Padronizar telefones para formato internacional E.164 e
 *   gerar CANDIDATOS válidos para o Brasil (+55), cobrindo:
 *     • Celular atual: DDD + 9 + 8 dígitos (9 dígitos no local number)
 *     • Fixo:         DDD + 8 dígitos (início 2–5)
 *     • Legado/ambíguo: números 8 dígitos iniciando por 9
 *
 * POR QUÊ ASSIM?
 * - No Brasil, celulares têm “9” obrigatório pós-DDD, mas muitos cadastros legados
 *   (agenda, planilhas, importações) chegam sem o 9 ou com formatação mista.
 * - Confiar no input humano é falho; o correto é gerar candidatos e validar
 *   presença no WhatsApp via client.getNumberId().
 *
 * USO RECOMENDADO (no backend de envio/validação de número)
 *   import { normalizeCandidates } from "../utils/normalizeNumber.js";
 *   const candidates = normalizeCandidates(raw, "BR");
 *   for (const e164 of candidates) {
 *     const wid = await client.getNumberId(e164.replace("+", ""));
 *     if (wid?._serialized) {
 *       await client.sendMessage(wid._serialized, msg);
 *       // -> Persistir 'e164' como canônico (phoneE164) se desejar.
 *       break;
 *     }
 *   }
 *
 * RETROCOMPATIBILIDADE
 * - export function normalizeNumber(raw): mantém o nome antigo e retorna
 *   APENAS o primeiro candidato (sem validação). Útil para não quebrar chamadas
 *   existentes, mas PREFIRA normalizeCandidates() no fluxo novo.
 *
 * EXEMPLOS RÁPIDOS
 * - "41 991418675"     -> ["+5541991418675"]
 * - "41 91418675"      -> ["+554191418675", "+5541991418675"]  // ambíguo
 * - "41 31418675"      -> ["+554131418675"]                    // fixo (2–5)
 * - "+55 41 991418675" -> ["+5541991418675"]                   // já E.164
 * =============================================================================
 */

const ONLY_DIGITS = /[^0-9]/g;

/** Converte para apenas dígitos (remove espaços, +, parênteses etc.). */
function toDigits(s) {
  return (s || "").replace(ONLY_DIGITS, "");
}

/**
 * Gera candidatos E.164 para números brasileiros a partir de um input cru.
 * Estratégia:
 *   1) Remove prefixos internacionais frequentes (00, 55, 0).
 *   2) Separa DDD (2) + local (8 ou 9).
 *   3) Regras:
 *      - local de 9 dígitos iniciando em 9 => celular atual (mantém)
 *      - local de 8 dígitos:
 *          * início 2–5 => fixo (mantém)
 *          * início 9   => ambíguo: gerar SEM 9 (legado) e COM 9 (atual)
 *   4) Se nada encaixar, fallback único “como está” (E.164).
 */
function normalizeBRCandidates(raw) {
  const digitsOriginal = toDigits(raw);
  let d = digitsOriginal;

  // Remove prefixos internacionais/comuns
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("55")) d = d.slice(2);
  if (d.startsWith("0"))  d = d.slice(1);

  // Estrutura esperada agora: DDD (2) + local (8 ou 9)
  if (d.length < 10 || d.length > 11) return [];

  const ddd = d.slice(0, 2);
  const local = d.slice(2);
  const candidates = new Set();

  // Caso 1: 9 dígitos e começa com 9 => celular atual
  if (local.length === 9 && local.startsWith("9")) {
    candidates.add(`+55${ddd}${local}`);
  }

  // Caso 2: 8 dígitos
  if (local.length === 8) {
    const first = local[0];

    // Fixo (2–5)
    if ("2345".includes(first)) {
      candidates.add(`+55${ddd}${local}`);
    }

    // Ambíguo começando com 9 -> legado vs. atual
    if (first === "9") {
      candidates.add(`+55${ddd}${local}`);   // legado (sem 9 extra)
      candidates.add(`+55${ddd}9${local}`);  // atual (com 9)
    }
  }

  // Fallback: se nenhuma regra formal pegou, tente “como está”
  if (candidates.size === 0) {
    candidates.add(`+55${ddd}${local}`);
  }

  return Array.from(candidates);
}

/**
 * API PÚBLICA PRINCIPAL
 * Retorna uma lista de candidatos E.164 (strings com + prefixo).
 * - Para BR, aplica a heurística acima.
 * - Para outros países (ou se você não souber), devolve um único candidato
 *   “E.164 best-effort” tirando zeros à esquerda.
 */
export function normalizeCandidates(raw, defaultCountry = "BR") {
  const digits = toDigits(raw || "");
  if (!digits) return [];

  // Já está em E.164 brasileiro
  if (typeof raw === "string" && raw.trim().startsWith("+55")) {
    return [raw.trim()];
  }

  // Brasil (ou números que chegam com 55 em qualquer forma)
  if (defaultCountry === "BR" || digits.startsWith("55")) {
    return normalizeBRCandidates(raw);
  }

  // Outros países: tentativa simples de E.164
  return [`+${digits.replace(/^0+/, "")}`];
}

/**
 * RETROCOMPATIBILIDADE
 * Mantém a assinatura antiga (retorna string única).
 * ATENÇÃO: não valida no WhatsApp; apenas pega o primeiro candidato.
 * Prefira normalizeCandidates + client.getNumberId() no fluxo de envio.
 */
export function normalizeNumber(raw) {
  // Mantém suporte a entradas com sufixo @c.us conforme legado original:
  if (typeof raw === "string" && /@c\.us$/.test(raw)) {
    return raw.replace(/@c\.us$/, "");
  }
  const list = normalizeCandidates(raw, "BR");
  return list[0] || "";
}
