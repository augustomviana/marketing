/**
 * frontend/src/services/insightsService.ts
 * ----------------------------------------------------
 * Serviço para consumir endpoint REST de insights analíticos
 */

export const getInsightsData = async () => {
  const res = await fetch('/api/insights/dashboard');
  
  if (!res.ok) throw new Error('Erro ao obter dados de insights');

  return await res.json();
};
