/**
 * =============================================================================
 * backend/src/services/ia/providers/GeminiIntentClassifier.js
 * -----------------------------------------------------------------------------
 * Classificador de intenção via provider de IA (padrão: Gemini 1.5 Flash)
 *
 * - Usa sua fábrica getIAProvider + iaProviderService (consistência de stack)
 * - Impõe saída JSON estrita e faz normalização canônica
 * - Tolerante a variações (acentos, caixa, sinônimos)
 * - Timeouts e mensagens de erro previsíveis via providers
 * =============================================================================
 */

import { getActiveProviderForWorkspace } from "../../config/iaProviderService.js";
import { getIAProvider } from "../providerService.js";

/** Conjunto canônico de intenções suportadas */
const INTENTS = Object.freeze([
  "Saudação",
  "Dúvida",
  "Suporte",
  "Reclamação",
  "Venda",
  "Cancelamento",
  "Outro",
]);

/** Mapa de sinônimos e variações para normalização */
const INTENT_ALIASES = Object.freeze({
  saudacao: "Saudação",
  "saudação": "Saudação",
  greeting: "Saudação",
  hello: "Saudação",
  oi: "Saudação",
  olá: "Saudação",
  ola: "Saudação",

  duvida: "Dúvida",
  dúvida: "Dúvida",
  question: "Dúvida",
  pergunta: "Dúvida",

  suporte: "Suporte",
  help: "Suporte",
  suporte_tecnico: "Suporte",
  "suporte técnico": "Suporte",

  reclamacao: "Reclamação",
  reclamação: "Reclamação",
  complaint: "Reclamação",
  critica: "Reclamação",
  crítica: "Reclamação",

  venda: "Venda",
  comercial: "Venda",
  orçamento: "Venda",
  orcamento: "Venda",
  compra: "Venda",
  pricing: "Venda",

  cancelamento: "Cancelamento",
  cancelar: "Cancelamento",
  unsubscribe: "Cancelamento",

  outro: "Outro",
  outros: "Outro",
  other: "Outro",
});

/** Normaliza string: sem acentos, minúscula, sem pontuação supérflua */
function normalizeKey(str = "") {
  return str
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove diacríticos
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}_\s-]/gu, "") // remove emojis/pontuação estranha
    .replace(/\s+/g, " ");
}

/** Mapeia saída crua do modelo para uma intenção canônica */
function canonicalizeIntent(raw = "") {
  const clean = normalizeKey(raw);
  if (!clean) return "Outro";

  // 1) match direto
  for (const label of INTENTS) {
    if (normalizeKey(label) === clean) return label;
  }
  // 2) aliases/sinônimos
  if (INTENT_ALIASES.hasOwnProperty(clean)) {
    return INTENT_ALIASES[clean];
  }
  // 3) heurísticas simples
  if (clean.includes("saud")) return "Saudação";
  if (clean.includes("duv") || clean.includes("question") || clean.includes("perg")) return "Dúvida";
  if (clean.includes("suporte") || clean.includes("help") || clean.includes("tecnic")) return "Suporte";
  if (clean.includes("reclam") || clean.includes("complain") || clean.includes("crit")) return "Reclamação";
  if (clean.includes("venda") || clean.includes("orcament") || clean.includes("compra") || clean.includes("price")) return "Venda";
  if (clean.includes("cancel")) return "Cancelamento";

  return "Outro";
}

/**
 * Classifica intenção com JSON estrito.
 * Retorno: { success, intent?, reason? }
 */
export async function classifyIntentWithGemini({ workspaceId, message }) {
  if (!message || typeof message !== "string" || !message.trim()) {
    return { success: false, reason: "EMPTY_MESSAGE" };
  }
  if (!workspaceId) {
    return { success: false, reason: "MISSING_WORKSPACE" };
  }

  try {
    // 1) Carrega provider ativo e instancia via fábrica (respeita defaults e timeouts)
    const cfg = await getActiveProviderForWorkspace(workspaceId);
    const provider = getIAProvider({
      provider: cfg.name || "gemini",
      apiKey: cfg.apiKey || "",
      options: {
        ...cfg.options,
        // Override leve: classificador deve ser barato/rápido
        model: cfg.options?.model || "gemini-1.5-flash",
        temperature: 0,          // classificação determinística
        maxTokens: 128,          // baixo custo
        timeoutMs: 12_000,       // mais agressivo que o default
      },
    });

    if (!cfg.enabled || !cfg.apiKey) {
      return { success: false, reason: !cfg.enabled ? "PROVIDER_DISABLED" : "MISSING_API_KEY" };
    }

    // 2) Prompt com saída JSON estrita (minimiza parsing frágil)
    const allowed = INTENTS.join(", ");
    const prompt = `
Você é um classificador de intenção para mensagens de WhatsApp. 
Responda **exclusivamente** em JSON válido, **sem texto adicional**.

Regras:
- Idioma da mensagem pode variar (PT/EN/ES). Classifique o sentido, não a língua.
- Escolha **apenas um** rótulo dentre: [${allowed}].
- Não explique. Não adicione campos além de "intent".
- Se não houver correspondência clara, use "Outro".

Formato de resposta:
{"intent":"<rótulo>"}

Mensagem:
"""${message.trim()}"""
`.trim();

    // 3) Geração — providers já têm tratamento de erro/timeout
    const { response: raw } = await provider.generate({ prompt });

    // 4) Parsing defensivo do JSON
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Tenta recuperar a primeira estrutura JSON que aparecer
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        try { parsed = JSON.parse(match[0]); } catch { /* ignore */ }
      }
    }

    const rawIntent = parsed?.intent ?? raw; // fallback: usa texto bruto se não veio JSON
    const intent = canonicalizeIntent(rawIntent);

    return { success: true, intent };
  } catch (err) {
    // Providers já trazem mensagens úteis (401/429/timeout/safety), mas padronizamos reason
    const msg = err?.message || "UNEXPECTED_ERROR";
    if (msg.includes("Timeout")) return { success: false, reason: "TIMEOUT" };
    if (msg.includes("Credenciais") || msg.includes("API key")) return { success: false, reason: "AUTH_ERROR" };
    if (msg.includes("Rate limit") || msg.includes("429")) return { success: false, reason: "RATE_LIMIT" };
    if (msg.includes("safety")) return { success: false, reason: "SAFETY_BLOCK" };
    return { success: false, reason: "EXCEPTION" };
  }
}
