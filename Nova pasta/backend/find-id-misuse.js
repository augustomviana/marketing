// find-id-misuse.js (ESM)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, 'src');
const ID_PATTERNS = [
  /prisma\.conversation\.(create|upsert|update|findUnique|findFirst|delete)\s*\(([\s\S]*?)\)/gm,
  /userId\s*:\s*[a-zA-Z0-9_]+/g,
  /sessionId\s*:\s*[a-zA-Z0-9_]+/g,
  /whatsappSessionId\s*:\s*[a-zA-Z0-9_]+/g
];

function searchFile(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  let flagged = false;
  ID_PATTERNS.forEach(pattern => {
    if (pattern.test(code)) {
      if (!flagged) {
        console.log(`\n>> ${filePath}`);
        flagged = true;
      }
      code.match(pattern).forEach(match => console.log(`  ${match.trim()}`));
    }
  });
}

function walk(dir) {
  fs.readdirSync(dir).forEach(f => {
    const file = path.join(dir, f);
    if (fs.statSync(file).isDirectory()) walk(file);
    else if (file.endsWith('.js')) searchFile(file);
  });
}

walk(PROJECT_ROOT);
console.log('\n>>> Verifique todos os usos listados acima: garanta que userId é sempre ID de User (não sessionId!) <<<\n');
