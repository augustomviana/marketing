/**
 * =============================================================================
 * frontend/src/components/Sidebar.tsx
 * -----------------------------------------------------------------------------
 * Sidebar institucional Repágil (paleta #2E6BE4).
 * - Logo institucional no topo.
 * - Menus e submenus: cor de fundo e texto para item ativo.
 * - Rodapé sempre visível, sem scroll local forçado.
 * - Permissões dinâmicas (feature flags).
 * - 100% responsivo (mobile/desktop).
 * =============================================================================
 */

import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  MessageCircle,
  Send,
  Settings,
  ChevronDown,
  Kanban,
  MapPin,
  Activity,
  LogOut,
  Bot,
  ShieldCheck,
  Calendar as CalendarIcon, // ✅ NOVO: ícone do Calendário
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getEffectivePermissionsForMember } from "@/services/roleModulePermissionApiService";
import logoVertical from "@/assets/logo_repagil_vertical.png";

// Menu principal
const MAIN_MENU_ITEMS = [
  { key: "dashboard", path: "/", label: "Dashboard", icon: <LayoutDashboard size={20} /> },
  { key: "conversations", path: "/conversations", label: "Conversas", icon: <MessageCircle size={20} /> },
  { key: "contacts", path: "/contacts", label: "Contatos", icon: <Send size={20} /> },
  { key: "groups", path: "/groups", label: "Extrator de grupos", icon: <Kanban size={20} /> },
  { key: "members", path: "/members", label: "Membros", icon: <ShieldCheck size={20} /> },
  /*{ key: "kanban", path: "/kanban", label: "Visão Geral", icon: <Kanban size={20} /> },*/
  { key: "extractor", path: "/extractor", label: "Extrator Maps", icon: <MapPin size={20} /> },
  /*{ key: "whatsapp", path: "/whatsapp", label: "WhatsApp", icon: <Activity size={20} /> },*/
  // ✅ NOVO: Calendário (sempre visível para usuários autenticados)
  { key: "calendar", path: "/calendar", label: "Calendário", icon: <CalendarIcon size={20} /> },
  { key: "settings", path: "/settings", label: "Configurações", icon: <Settings size={20} /> },
];

// Helper para saber se path está ativo (permite ativar menu pai em subrotas)
function isActivePath(current: string, target: string) {
  return current === target || (target !== "/" && current.startsWith(target));
}

// Helper para submenus (só ativar se for exatamente a rota)
function isActiveSubmenu(current: string, target: string) {
  return current === target;
}

// Helper: verifica se algum dos paths está ativo para abrir submenu
function isSubmenuActive(current: string, paths: string[]) {
  return paths.some(path => isActivePath(current, path));
}

export default function Sidebar() {
  const { pathname } = useLocation();
  const [openCampaigns, setOpenCampaigns] = useState(false);
  const [openChatbot, setOpenChatbot] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [open, setOpen] = useState(!isMobile);

  const { user, logout } = useAuth();
  const memberId = user?.memberId;
  const role = user?.role?.toLowerCase() ?? "guest";
  const [permissions, setPermissions] = useState<{ [moduleName: string]: boolean }>({});

  const isAdmin = role === "admin";
  const canAccess = (moduleName: string) => isAdmin || permissions[moduleName];

  // Permissões dinâmicas
  useEffect(() => {
    async function fetchPerms() {
      if (memberId) {
        try {
          const raw = await getEffectivePermissionsForMember(memberId);
          const perms = (raw || []).reduce((acc, curr) => {
            if (curr.enabled) acc[curr.moduleName] = true;
            return acc;
          }, {} as Record<string, boolean>);
          setPermissions(perms);
        } catch (err) {
          setPermissions({});
        }
      } else {
        setPermissions({});
      }
    }
    fetchPerms();
  }, [memberId]);

  // Responsividade
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  useEffect(() => {
    if (!isMobile) setOpen(true);
    else setOpen(false);
  }, [isMobile]);

  // Menus permitidos
  // ✅ Mantemos "dashboard" e "calendar" SEMPRE visíveis para autenticados.
  const filteredMenu = MAIN_MENU_ITEMS.filter(
    (item) =>
      item.key === "dashboard" ||
      item.key === "calendar" || // 👈 garante exibição do Calendário
      canAccess(item.key)
  );

  // Classes de item ativo/inativo (menu principal)
  const getItemClasses = (active: boolean) =>
    `flex items-center gap-3 p-2 rounded transition select-none ${
      active
        ? "bg-[#D0E1D4] text-[#2E6BE4] font-bold"
        : "text-white hover:bg-[#D0E1D4] hover:text-[#2E6BE4]"
    }`;

  // Classes de item ativo/inativo (submenu)
  const getSubmenuItemClasses = (active: boolean) =>
    `block rounded px-2 py-1 transition select-none ${
      active
        ? "bg-[#D0E1D4] text-[#2E6BE4] font-bold"
        : "text-white hover:text-[#2E6BE4] hover:bg-[#D0E1D4]"
    }`;

  // Submenus para controlar o “ativo” com precisão
  const CAMPAIGN_PATHS = ["/campaigns", "/campaigns/kanban"];
  const CHATBOT_PATHS = [
    "/chatbot/auto-replies",
    "/chatbot/flows",
    "/chatbot/settings",
    "/chatbot/sessions",
    "/chatbot/knowledge-base",
  ];

  return (
    <>
      {/* Botão menu mobile */}
      {isMobile && (
        <button
          className="fixed top-3 left-3 z-50 bg-gray-100 rounded-full p-2 shadow md:hidden"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
        >
          <span className="material-icons">menu</span>
        </button>
      )}

      {/* Overlay mobile */}
      {isMobile && open && (
        <div
          className="fixed inset-0 bg-black bg-opacity-40 z-40"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full z-50 text-white
          transition-transform duration-300 flex flex-col
          ${
            isMobile
              ? open
                ? "translate-x-0 w-4/5 max-w-xs"
                : "-translate-x-full w-4/5 max-w-xs"
              : "static w-64 min-w-[220px] max-w-xs translate-x-0"
          }
        `}
        style={{
          background: "#2E6BE4", // Azul institucional
          boxShadow: isMobile && open ? "2px 0 12px #0003" : undefined,
          overflowY: "auto",
        }}
      >
        {/* TOPO: Logo */}
        <div className="flex flex-col items-center pt-6 px-4 mb-4">
          <img
            src={logoVertical}
            alt="Logo Repágil"
            className="w-32 h-auto mb-2 select-none pointer-events-none"
            draggable={false}
            style={{ maxHeight: 96, objectFit: "contain" }}
          />
        </div>

        {/* MENUS PRINCIPAIS */}
        <nav className="space-y-2 px-4 flex flex-col">
          {filteredMenu.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => isMobile && setOpen(false)}
              className={getItemClasses(isActivePath(pathname, item.path))}
            >
              {item.icon} {item.label}
            </Link>
          ))}

          {/* Campanhas */}
          {canAccess("campaigns") && (
            <div>
              <button
                onClick={() => setOpenCampaigns(!openCampaigns)}
                className={getItemClasses(isSubmenuActive(pathname, CAMPAIGN_PATHS))}
              >
                <Send size={20} /> Campanhas
                <ChevronDown
                  size={16}
                  className={`ml-auto transition-transform ${
                    openCampaigns ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openCampaigns && (
                <ul className="pl-8 text-sm space-y-1 mt-1">
                  <li>
                    <Link
                      to="/campaigns"
                      onClick={() => isMobile && setOpen(false)}
                      className={getSubmenuItemClasses(isActiveSubmenu(pathname, "/campaigns"))}
                    >
                      Gestão de Campanhas
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/campaigns/kanban"
                      onClick={() => isMobile && setOpen(false)}
                      className={getSubmenuItemClasses(isActiveSubmenu(pathname, "/campaigns/kanban"))}
                    >
                      Visão da Campanha
                    </Link>
                  </li>
                </ul>
              )}
            </div>
          )}

          {/* Chatbot */}
          {canAccess("chatbot") && (
            <div>
              <button
                onClick={() => setOpenChatbot(!openChatbot)}
                className={getItemClasses(isSubmenuActive(pathname, CHATBOT_PATHS))}
              >
                <Bot size={20} /> IAchat
                <ChevronDown
                  size={16}
                  className={`ml-auto transition-transform ${
                    openChatbot ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openChatbot && (
                <ul className="pl-8 text-sm space-y-1 mt-1">
                  {[
                    { to: "/chatbot/auto-replies", label: "Respostas Automáticas" },
                    //{ to: "/chatbot/flows", label: "Fluxos de Conversa" },
                    { to: "/chatbot/settings", label: "Configurações" },
                    //{ to: "/chatbot/sessions", label: "Sessões Ativas" },
                    //{ to: "/chatbot/knowledge-base", label: "Base de Conhecimento (RAG)" },
                  ].map(({ to, label }) => (
                    <li key={to}>
                      <Link
                        to={to}
                        onClick={() => isMobile && setOpen(false)}
                        className={getSubmenuItemClasses(isActiveSubmenu(pathname, to))}
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </nav>

        {/* RODAPÉ: Usuário + Sair, sempre visível */}
        <div className="mt-8 text-sm text-blue-white px-4 pb-4">
          <div className="mb-2">
            Usuário
            <br />
            <span className="text-white">{user?.email ?? "Desconhecido"}</span>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-2 px-4 py-2 mt-4 rounded shadow font-semibold transition w-full"
            style={{
              background: "#3c887e",
              color: "#fff",
              border: "none",
            }}
            onMouseOver={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = "#D0E1D4";
              (e.currentTarget as HTMLButtonElement).style.color = "#2E6BE4";
            }}
            onMouseOut={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = "#3c887e";
              (e.currentTarget as HTMLButtonElement).style.color = "#fff";
            }}
          >
            <LogOut size={16} /> Sair
          </button>
        </div>
      </aside>
    </>
  );
}
