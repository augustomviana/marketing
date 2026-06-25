#!/usr/bin/env bash
# deploy_frontend.sh
# -----------------------------------------------------------------------------
# Build + deploy do frontend (Vite/React) para /var/www/repconecta
# - faz backup da versão anterior e mantém os 3 últimos
# - usa npm ci (ou npm install, se não houver lock) e vite build
# - publica com rsync --delete (limpa artefatos antigos)
# - ajusta permissões e recarrega o Nginx
# - checa saúde do site e da API

# como usar (rapidinho)
# salve no servidor:
# sudo nano /usr/local/bin/deploy_frontend.sh
# cole o conteúdo acima, salve
# sudo chmod +x /usr/local/bin/deploy_frontend.sh
# rode o deploy a partir da pasta do frontend:
# cd ~/wpp-auto/frontend
# sudo /usr/local/bin/deploy_frontend.sh
# -----------------------------------------------------------------------------

set -euo pipefail

# === CONFIG PADRÃO (ajuste se precisar) ======================================
WEB_ROOT="/var/www/repconecta"
BACKUP_DIR="/var/backups/repconecta_frontend"
NGINX_SERVICE="nginx"
BUILD_DIR="dist"

# Detecta gerenciador (npm ou pnpm/yarn)
PKG_MANAGER="npm"
if command -v pnpm >/dev/null 2>&1; then PKG_MANAGER="pnpm"; fi
if command -v yarn >/dev/null 2>&1; then PKG_MANAGER="yarn"; fi

API_HEALTH_URL="${API_HEALTH_URL:-https://repconecta.repagil.com.br/api/health}"
SITE_URL="${SITE_URL:-https://repconecta.repagil.com.br}"

# === FUNÇÕES ==================================================================
abort() { echo "❌ $*" >&2; exit 1; }

log() { echo -e "👉 $*"; }

ensure_root() {
  if [[ $EUID -ne 0 ]]; then
    abort "rode como root: sudo $0"
  fi
}

ensure_paths() {
  [[ -d "$WEB_ROOT" ]]   || mkdir -p "$WEB_ROOT"
  [[ -d "$BACKUP_DIR" ]] || mkdir -p "$BACKUP_DIR"
}

backup_current() {
  if [[ -n "$(ls -A "$WEB_ROOT" 2>/dev/null || true)" ]]; then
    TS="$(date +%Y%m%d-%H%M%S)"
    local tarball="$BACKUP_DIR/repconecta_frontend_$TS.tar.gz"
    log "Criando backup da versão atual → $tarball"
    tar -C "$WEB_ROOT" -czf "$tarball" .
  else
    log "Sem conteúdo atual em $WEB_ROOT — pulando backup."
  fi

  # Mantém só os 3 últimos backups
  ls -1t "$BACKUP_DIR"/repconecta_frontend_*.tar.gz 2>/dev/null | tail -n +4 | xargs -r rm -f
}

restore_last_backup() {
  local last
  last="$(ls -1t "$BACKUP_DIR"/repconecta_frontend_*.tar.gz 2>/dev/null | head -n1 || true)"
  [[ -n "$last" ]] || abort "nenhum backup encontrado para restaurar"
  log "Restaurando backup: $last"
  rm -rf "${WEB_ROOT:?}/"*
  tar -C "$WEB_ROOT" -xzf "$last"
  systemctl reload "$NGINX_SERVICE" || true
  abort "rollback aplicado."
}

build_frontend() {
  # estamos na raiz do frontend (onde fica package.json)
  [[ -f package.json ]] || abort "package.json não encontrado: rode o script dentro de wpp-auto/frontend"

  if [[ "$PKG_MANAGER" == "npm" ]]; then
    if [[ -f package-lock.json ]]; then
      log "Instalando dependências (npm ci)…"
      npm ci
    else
      log "Instalando dependências (npm install)…"
      npm install
    fi
    log "Rodando build (vite)…"
    npm run build
  elif [[ "$PKG_MANAGER" == "yarn" ]]; then
    log "Instalando dependências (yarn)…"
    yarn install --frozen-lockfile || yarn install
    log "Rodando build (vite)…"
    yarn build
  else
    log "Instalando dependências (pnpm)…"
    pnpm install --frozen-lockfile || pnpm install
    log "Rodando build (vite)…"
    pnpm build
  fi

  [[ -d "$BUILD_DIR" ]] || abort "build não gerou a pasta '$BUILD_DIR'"
}

publish_build() {
  log "Publicando build para $WEB_ROOT (rsync --delete)…"
  rsync -a --delete "${BUILD_DIR}/" "$WEB_ROOT/"

  log "Ajustando permissões (www-data)…"
  chown -R www-data:www-data "$WEB_ROOT"
}

reload_nginx() {
  log "Testando configuração do Nginx…"
  nginx -t
  log "Recarregando Nginx…"
  systemctl reload "$NGINX_SERVICE"
}

health_checks() {
  log "Checando site estático…"
  curl -fsSIL "$SITE_URL" >/dev/null || abort "falha ao abrir $SITE_URL"

  log "Checando API de saúde…"
  curl -fsS "$API_HEALTH_URL" | grep -q '"status":"ok"' || abort "API health não respondeu OK em $API_HEALTH_URL"
}

# === MAIN =====================================================================
ensure_root
ensure_paths

log "Iniciando deploy do frontend…"
backup_current

trap 'echo "❌ erro durante o deploy — tentando rollback"; restore_last_backup' ERR

build_frontend
publish_build
reload_nginx
health_checks

trap - ERR
echo "✅ deploy finalizado com sucesso!"
