// ecosystem.config.cjs
/**
 * =============================================================================
 * PM2 Ecosystem – Orquestração de processos
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Subir o backend principal (API/Socket.IO) na porta 3333.
 * - Subir o backend interno WPP em porta separada (4000).
 * - Manter workers legados (gmapExtractWorker, initialWorker, processMessageWorker, ragVectorWorker).
 *
 * Notas importantes:
 * - O "name" do PM2 é apenas um rótulo. O que importa é cwd/script/env.
 * - DOTENV_CONFIG_PATH garante que o dotenv carregue o .env correto.
 * - Para aplicar mudanças de env, prefira start/reload via ecosystem.
 *
 * Comandos úteis:
 *   pm2 start ecosystem.config.cjs --only backend --env production
 *   pm2 start ecosystem.config.cjs --only wpp-backend --env production
 *   pm2 reload ecosystem.config.cjs --only backend --env production
 *   pm2 logs backend --lines 100
 *   pm2 env backend | grep -E '^PORT=|NODE_ENV|DOTENV'
 * =============================================================================
 */

module.exports = {
  apps: [
    /**
     * Backend principal da API (Express + Socket.IO)
     * - Porta canônica: 3333
     * - Serve /api, /health, Socket.IO, etc.
     */
    {
      name: 'backend', // mantenho seu rótulo original para não confundir operação
      script: 'src/server.js',
      cwd: '/home/wpt_user/wpp-auto/backend',
      node_args: '-r dotenv/config',
      // Ambiente padrão (pm2 start ... sem --env)
      env: {
        NODE_ENV: 'production',
        PORT: 3333, // <-- GARANTIDO: API principal escuta 3333
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      },
      // Ambiente quando usar --env production (equivalente acima, por clareza)
      env_production: {
        NODE_ENV: 'production',
        PORT: 3333, // <-- idem
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      }
    },

    /**
     * Backend interno WPP (instância separada intencionalmente)
     * - Porta: 4000
     * - Útil quando deseja manter sessão/fluxos WhatsApp isolados da API canônica.
     */
    {
      name: 'wpp-backend',
      script: 'src/server.js',
      cwd: '/home/wpt_user/wpp-auto/backend',
      node_args: '-r dotenv/config',
      env: {
        NODE_ENV: 'production',
        PORT: 4000, // sobrepõe PORT do .env para ESTE app
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000,
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      }
    },

    /**
     * Workers legados — mantidos como estavam
     * Observação: não precisam expor HTTP, apenas carregar .env corretamente.
     */

    {
      name: 'gmapExtractWorker',
      script: 'src/jobs/gmapExtractWorker.js',
      cwd: '/home/wpt_user/wpp-auto/backend',
      node_args: '-r dotenv/config',
      env: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      },
      env_production: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      }
    },

    {
      name: 'initialWorker',
      script: 'src/workers/initialWorker.js',
      cwd: '/home/wpt_user/wpp-auto/backend',
      node_args: '-r dotenv/config',
      env: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      },
      env_production: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      }
    },

    {
      name: 'processMessageWorker',
      script: 'src/jobs/workers/processMessageWorker.js', // ✅ caminho corrigido
      cwd: '/home/wpt_user/wpp-auto/backend',
      node_args: '-r dotenv/config',
      env: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      },
      env_production: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      }
    },

    {
      name: 'ragVectorWorker',
      script: 'src/workers/ragVectorWorker.js',
      cwd: '/home/wpt_user/wpp-auto/backend',
      node_args: '-r dotenv/config',
      env: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      },
      env_production: {
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: '/home/wpt_user/wpp-auto/backend/.env'
      }
    }
  ]
};
