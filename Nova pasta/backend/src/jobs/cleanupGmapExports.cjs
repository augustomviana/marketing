/**
 * backend/src/jobs/cleanupGmapExports.js
 * ---------------------------------------
 * Worker/crontask simples para remover arquivos antigos (TTL > 24h)
 * do diretório temporário de exportações Excel do GMap Extractor.
 * Agende via cron diário (ex: 4h da manhã).
 */

const path = require('path');
const fs = require('fs-extra');

async function cleanupOldExports() {
  const exportDir = path.join(__dirname, '../../tmp/gmap-exports');
  const maxAgeMs = 24 * 60 * 60 * 1000; // 24 horas
  const now = Date.now();

  try {
    await fs.ensureDir(exportDir);
    const files = await fs.readdir(exportDir);
    let removed = 0;

    for (const file of files) {
      const filePath = path.join(exportDir, file);
      const stat = await fs.stat(filePath);
      if (now - stat.mtimeMs > maxAgeMs) {
        await fs.remove(filePath);
        removed++;
      }
    }
    console.log(`✅ cleanupGmapExports: Removidos ${removed} arquivos antigos.`);
  } catch (err) {
    console.error('❌ cleanupGmapExports: erro ao limpar arquivos:', err);
  }
}

// Execução direta (node backend/src/jobs/cleanupGmapExports.js)
if (require.main === module) {
  cleanupOldExports();
}

module.exports = { cleanupOldExports };
