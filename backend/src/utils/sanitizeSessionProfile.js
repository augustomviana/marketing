// backend/src/utils/sanitizeSessionProfile.js
import fs from 'fs-extra';
import path from 'path';

export function sanitizeSessionProfile(sessionId) {
  const basePath = path.resolve(process.cwd(), '.wwebjs_auth', `session-${sessionId}`);

  try {
    const lockFile = path.join(basePath, 'SingletonLock');
    if (fs.existsSync(lockFile)) {
      fs.removeSync(lockFile);
      console.log(`[sanitizeSessionProfile] 🔥 SingletonLock removido para sessão ${sessionId}`);
    }

    const devtoolsFile = path.join(basePath, 'DevToolsActivePort');
    if (fs.existsSync(devtoolsFile)) {
      fs.removeSync(devtoolsFile);
      console.log(`[sanitizeSessionProfile] 🔥 DevToolsActivePort removido para sessão ${sessionId}`);
    }
  } catch (err) {
    console.error(`[sanitizeSessionProfile] ❌ Erro ao limpar perfil da sessão ${sessionId}:`, err.message);
  }
}
