// frontend/src/components/AutocompleteCampaign.tsx

/**
 * =============================================================================
 * AutocompleteCampaign – Dropdown/Autocomplete tolerante a esquema (v3 - portal)
 * -----------------------------------------------------------------------------
 * Mudanças desta versão (v3):
 * - Mantém toda a lógica da v2 (busca opcional, compat c/ name/nome, normalização).
 * - **Dropdown renderizado via portal no `<body>`** com `position: fixed`,
 *   evitando ser "cortado" por containers com overflow (ex.: área do Kanban).
 * - Reposiciona o menu em `focus`, `input`, `scroll` e `resize`.
 *
 * Nota:
 * - O componente **não** consulta o backend se `options` for fornecido.
 * - Só consulta o backend se `fetchIfEmpty=true` **e** houver token válido.
 * - Silencia 401/403 (sessão expirada) para não poluir os logs.
 * =============================================================================
 */

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import { getToken } from "@/services/authFrontendService";

export type CampaignOption = {
  id: string | number;
  name?: string;
  nome?: string;
  label?: string;
  value?: string | number;
  [k: string]: any;
};

type CampaignLike = {
  id: string | number;
  name?: string;
  nome?: string;
  label?: string;
  value?: string | number;
  [k: string]: any;
};

type Props = {
  /** Valor selecionado (objeto). Aceita {id, value, name|nome}. */
  value?: CampaignLike | null;
  /** Lista de opções. Se fornecida, o componente NÃO buscará no backend. */
  options?: CampaignLike[];
  /** Se true, busca do backend quando `options` estiver vazio/indefinido. Default: false. */
  fetchIfEmpty?: boolean;
  /** Callback ao selecionar/limpar. Recebe objeto normalizado. */
  onChange?: (selected: CampaignLike | null) => void;
  /** Placeholder do input. */
  placeholder?: string;
  /** Função para exibir o rótulo. */
  getOptionLabel?: (opt: CampaignLike) => string;
};

const BASE_API =
  (import.meta as any).env?.VITE_API_BASE_URL || "http://localhost:3333";
const CAMPAIGNS_API = `${BASE_API}/api/campaigns`;

/** Normaliza estrutura exibível do item */
function labelOf(
  opt: CampaignLike,
  getOptionLabel?: (o: CampaignLike) => string
) {
  return (
    (getOptionLabel && getOptionLabel(opt)) ||
    opt.name ||
    opt.nome ||
    opt.label ||
    ""
  );
}

/** Normaliza estrutura a ser devolvida ao selecionar */
function normalizeSelected(opt: CampaignLike): CampaignLike {
  return {
    id: opt.id,
    value: opt.value ?? opt.id,
    name: opt.name ?? opt.nome ?? opt.label ?? "",
    ...opt,
  };
}

const AutocompleteCampaign: React.FC<Props> = ({
  value,
  options,
  fetchIfEmpty = false,
  onChange,
  placeholder,
  getOptionLabel,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [show, setShow] = useState(false);
  const [inputValue, setInputValue] = useState<string>("");
  const [internalOptions, setInternalOptions] = useState<CampaignLike[]>([]);
  const [loading, setLoading] = useState(false);

  // Posição/largura do dropdown (em viewport coords) p/ render via portal
  const [menuPos, setMenuPos] = useState<{
    left: number;
    top: number;
    width: number;
  }>({ left: 0, top: 0, width: 0 });

  /** Se options vier por props, prioriza; do contrário, busca *somente* se autorizado e permitido */
  useEffect(() => {
    let alive = true;

    async function fetchCampaigns() {
      setLoading(true);
      try {
        const token = getToken();
        if (!token) {
          // Sem token, não tenta buscar; evita 401 ruidoso.
          if (alive) setInternalOptions([]);
          return;
        }
        const res = await axios.get(CAMPAIGNS_API, {
          headers: { Authorization: `Bearer ${token}` },
        });
        let list: CampaignLike[] = [];

        // Suporta array direto ou objeto { campaigns: [...] }
        const data = res.data;
        if (Array.isArray(data)) list = data;
        else if (Array.isArray(data?.campaigns)) list = data.campaigns;
        else list = [];

        if (alive) setInternalOptions(list);
      } catch (e: any) {
        // Silencia 401/403 (sessão expirada); mantém UX estável sem console poluído.
        if (e?.response?.status !== 401 && e?.response?.status !== 403) {
          console.warn("[AutocompleteCampaign] Falha ao buscar campanhas:", e);
        }
        if (alive) setInternalOptions([]);
      } finally {
        if (alive) setLoading(false);
      }
    }

    if (options && options.length > 0) {
      setInternalOptions(options);
    } else if (fetchIfEmpty) {
      fetchCampaigns();
    } else {
      setInternalOptions([]);
    }

    return () => {
      alive = false;
    };
  }, [options, fetchIfEmpty]);

  /** Reflete valor externo no input */
  useEffect(() => {
    if (!value) {
      setInputValue("");
      return;
    }
    setInputValue(labelOf(value, getOptionLabel));
  }, [value, getOptionLabel]);

  /** Atualiza posição do menu (portal) baseada no input */
  function updateMenuPos() {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setMenuPos({ left: r.left, top: r.bottom, width: r.width });
  }

  /** Exibe todas as opções ao focar (UX estilo combobox) */
  function handleFocus() {
    updateMenuPos();
    setShow(true);
  }

  /** Fecha dropdown com pequeno delay para permitir clique no item */
  function handleBlur() {
    setTimeout(() => setShow(false), 200);
  }

  /** Filtra pelo que é exibido no rótulo */
  const filtered = (internalOptions || []).filter((opt) => {
    const lbl = labelOf(opt, getOptionLabel).toLowerCase();
    return !inputValue || lbl.includes(inputValue.toLowerCase());
  });

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setInputValue(e.target.value);
    updateMenuPos();
    setShow(true);
  }

  function handleSelect(opt: CampaignLike) {
    const normalized = normalizeSelected(opt);
    onChange?.(normalized);
    setInputValue(labelOf(normalized, getOptionLabel));
    setShow(false);
  }

  /** Reposiciona enquanto o menu está visível (scroll/resize/zoom etc.) */
  useEffect(() => {
    if (!show) return;
    const fn = () => updateMenuPos();
    window.addEventListener("scroll", fn, true); // true: captura scroll em containers
    window.addEventListener("resize", fn);
    // também reposiciona logo ao abrir (protege contra layout shift)
    updateMenuPos();
    return () => {
      window.removeEventListener("scroll", fn, true);
      window.removeEventListener("resize", fn);
    };
  }, [show]);

  return (
    <div className="relative inline-block">
      <input
        ref={inputRef}
        value={inputValue}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder || "Selecione a campanha"}
        className="border p-2 rounded w-56"
      />

      {/* Dropdown via portal no <body> para não ser recortado por overflow dos pais */}
      {show &&
        createPortal(
          <ul
            className="bg-white border rounded shadow max-h-80 overflow-auto"
            style={{
              position: "fixed",
              left: menuPos.left,
              top: menuPos.top,
              width: menuPos.width || 224, // fallback ~ w-56
              zIndex: 9999,
            }}
          >
            {loading && (
              <li className="px-3 py-2 text-gray-500 text-sm">Carregando...</li>
            )}
            {!loading && filtered.length === 0 && (
              <li className="px-3 py-2 text-gray-500 text-sm">
                Nenhuma campanha
              </li>
            )}
            {!loading &&
              filtered.map((option) => (
                <li
                  key={String(option.id)}
                  onMouseDown={() => handleSelect(option)} // mousedown evita perder o blur antes de selecionar
                  className="px-3 py-2 hover:bg-gray-200 cursor-pointer"
                >
                  {labelOf(option, getOptionLabel)}
                </li>
              ))}
          </ul>,
          document.body
        )}
    </div>
  );
};

export default AutocompleteCampaign;
