//backend/src/controllers/leadController.js

// ============================================================================
// ✅ Importação de Leads via CSV (CSV -> Banco de Dados)
// ----------------------------------------------------------------------------
// Objetivo:
// - Receber um arquivo CSV com leads.
// - Validar campos obrigatórios (nome, telefone).
// - Inserir os dados no banco com fallback para erros.
// - Retornar resumo com totais e falhas.
// ============================================================================

import fs from 'fs';
import csvParser from 'csv-parser';
import { prisma } from '../prisma.js';

export async function importLeadsCsv(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Arquivo CSV não enviado.' });
    }

    const campaignId = req.body.campaignId || req.body.campaign_id;
    console.log("📦 campaignId recebido:", req.body);

    if (!campaignId) {
      return res.status(400).json({ error: 'ID da campanha não fornecido.' });
    }

    const results = [];
    const errors = [];
    let lineNumber = 1;

    fs.createReadStream(req.file.path)
      .pipe(csvParser({
        mapHeaders: ({ header }) => header.trim().replace(/^﻿/, '') // ✅ Remove espaços e BOM dos headers
      }))
      .on('data', (row) => {
        results.push({ ...row, _line: lineNumber++, _raw: JSON.stringify(row) });
      })
      .on('end', async () => {

        console.log("🛑 Erros detalhados na importação CSV:", errors);
        try {
          for (const row of results) {
            console.log(`Linha ${row._line} recebida do CSV:`, row);
            const nome = row.nome?.toString().trim();
            const telefone = row.telefone?.toString().replace(/\s+/g, '').trim();
          
            if (!nome || !telefone) {
              errors.push({
                line: row._line,
                reason: 'Campos obrigatórios ausentes: nome ou telefone',
                raw: row._raw
              });
              continue;
            }
          
            try {
              const cleanPhone = telefone.replace(/\D/g, '');
          
              // ✅ Captura campos personalizados automaticamente
              const camposPersonalizados = { ...row };
              delete camposPersonalizados.nome;
              delete camposPersonalizados.telefone;
              delete camposPersonalizados._line;
              delete camposPersonalizados._raw;
          
              const novoLead = await prisma.lead.create({
                data: {
                  nome,
                  whatsapp: cleanPhone,
                  campanha_id: parseInt(campaignId, 10),
                  status: 'Entrada',
                  campos_personalizados: camposPersonalizados,
                },
              });
          
              console.log(`✅ Lead inserido com sucesso (linha ${row._line}):`, novoLead.id);
            } catch (e) {
              console.error(`❌ Erro ao inserir lead (linha ${row._line}):`, e.message);
              errors.push({
                line: row._line,
                reason: e?.message || 'Erro ao inserir no banco',
                raw: row._raw
              });
            }
          }
          

          try {
            await fs.promises.unlink(req.file.path);
          } catch (e) {
            console.warn('⚠️ Erro ao remover arquivo temporário:', e.message);
          }

          console.log(`🟢 Importação finalizada. Total: ${results.length}, Com erro: ${errors.length}`);
          return res.status(200).json({
            total: results.length,
            imported: results.length - errors.length,
            errors,
          });
        } catch (err) {
          console.error('❌ Erro no bloco .on("end"):', err);
          return res.status(500).json({ error: 'Erro interno ao processar o CSV.' });
        }
      });
  } catch (err) {
    console.error('❌ Erro ao importar leads CSV (fatal):', err);
    return res.status(500).json({ error: 'Erro interno no servidor.' });
  }
}
