// backend/src/utils/groupDeduplicationUtils.js

// Deduplica grupos pelo par (sessionId, name) OU só name se preferir
export function deduplicateGroups(groups) {
  const seen = new Set();
  const deduped = [];
  for (const g of groups) {
    const key = (g.sessionId ? g.sessionId : "") + "|" + g.name.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(g);
    }
  }
  return deduped;
}

// Exporta array de grupos para CSV
export function parseCsvGroups(groups) {
  if (!groups || groups.length === 0) return "";
  const headers = Object.keys(groups[0]);
  const rows = [headers.join(",")];
  for (const g of groups) {
    rows.push(headers.map(h => `"${(g[h] ?? "").toString().replace(/"/g, '""')}"`).join(","));
  }
  return rows.join("\n");
}
