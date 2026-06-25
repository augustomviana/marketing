/**
 * backend/src/controllers/gmapExtractorController.js
 * ----------------------------------------------------------------
 * Controller responsável pelo módulo GMap Extractor:
 * [ ... comentários preservados ... ]
 */

import { gmapExtractQueue } from '../jobs/gmapExtractQueue.js';
import { prisma } from '../prisma.js'; // Ajuste para seu caminho real
import XLSX from 'xlsx';
import path from 'path';
import fs from 'fs-extra';
import { fileURLToPath } from 'url';
import axios from 'axios';

// Em ES Modules, __dirname não existe, usa assim:
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Submete uma nova extração do Google Maps
 * POST /api/gmap-extractions
 */
export async function createGMapExtraction(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });

    // Limites de segurança para extrações simultâneas e leads diários
    const MAX_EXTRACTIONS_ATIVAS = 3;
    const activeExtractions = await prisma.gMapExtraction.count({
      where: {
        userId,
        status: { in: ['PENDING', 'RUNNING'] },
        deletedAt: null // Só conta as não excluídas
      }
    });
    if (activeExtractions >= MAX_EXTRACTIONS_ATIVAS) {
      return res.status(429).json({ error: `Limite de ${MAX_EXTRACTIONS_ATIVAS} extrações simultâneas atingido.` });
    }

    const MAX_LEADS_DIA = 2000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const leadsToday = await prisma.gMapLead.count({
      where: {
        extraction: { userId }, // join para filtrar leads do usuário
        createdAt: { gte: today }
      }
    });
    if (leadsToday >= MAX_LEADS_DIA) {
      return res.status(429).json({ error: `Limite de ${MAX_LEADS_DIA} leads por dia atingido.` });
    }

    const { searchTerm } = req.body;
    if (!searchTerm || typeof searchTerm !== 'string' || searchTerm.length < 3) {
      return res.status(400).json({ error: 'Termo de busca inválido.' });
    }

    // Cria registro da extração com campos extras para progresso e logs
    const extraction = await prisma.gMapExtraction.create({
      data: {
        userId,
        searchTerm,
        status: 'PENDING',
        statusDetail: 'Aguardando início',
        progress: 0,
        log: '',
        cancelled: false,
        deletedAt: null // sempre não-excluído ao criar
      }
    });

    // Dispara job na fila BullMQ
    await gmapExtractQueue.add('extract', {
      extractionId: extraction.id,
      searchTerm,
      userId
    });

    return res.status(201).json({
      extractionId: extraction.id,
      status: extraction.status
    });
  } catch (error) {
    console.error('Erro ao criar extração GMap:', error);
    return res.status(500).json({ error: 'Erro interno ao criar extração.' });
  }
}

/**
 * Lista todas as extrações GMap do usuário autenticado
 * GET /api/gmap-extractions
 */
export async function listGMapExtractions(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });

    const extractions = await prisma.gMapExtraction.findMany({
      where: {
        userId,
        deletedAt: null // Só lista as NÃO excluídas
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        searchTerm: true,
        status: true,
        startedAt: true,
        finishedAt: true,
        erroMsg: true,
        totalLeads: true,
        createdAt: true,
        updatedAt: true,
        statusDetail: true,
        progress: true,
        log: true,
        cancelled: true,
        deletedAt: true
      }
    });

    return res.status(200).json({ extractions });
  } catch (error) {
    console.error('Erro ao listar extrações GMap:', error);
    return res.status(500).json({ error: 'Erro interno ao listar extrações.' });
  }
}

/**
 * Lista os leads extraídos de uma determinada extração do usuário autenticado.
 * GET /api/gmap-extractions/:id/leads
 *
 * Enriquecimento on-the-fly de telefone:
 * - Se o lead tiver phone vazio (""), busca o número no Google Places
 *   (FindPlaceFromText -> Details) usando name + address.
 * - O telefone é preenchido apenas no payload retornado (NÃO altera o DB).
 */
export async function listGMapExtractionLeads(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });

    const extractionId = req.params.id;
    if (!extractionId) return res.status(400).json({ error: 'ID da extração obrigatório.' });

    // Paginação
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 30;
    const skip = (page - 1) * pageSize;

    // Filtro por nome opcional
    const nameFilter = req.query.name;

    // Valida se extração pertence ao usuário e não está excluída
    const extraction = await prisma.gMapExtraction.findUnique({
      where: { id: extractionId },
      select: { userId: true, deletedAt: true }
    });
    if (!extraction || extraction.userId !== userId || extraction.deletedAt) {
      return res.status(404).json({ error: 'Extração não encontrada.' });
    }

    // Filtros
    const where = {
      extractionId,
      ...(nameFilter && {
        name: {
          contains: nameFilter,
          mode: 'insensitive'
        }
      })
    };

    const totalLeads = await prisma.gMapLead.count({ where });

    const leads = await prisma.gMapLead.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        address: true,
        website: true,
        category: true,
        ratings: true,
        reviews: true,
        plusCode: true,
        closingHour: true,
        latitude: true,
        longitude: true,
        instagram: true,
        facebook: true,
        linkedin: true,
        twitter: true,
        imagesFolder: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    // ================= ENRIQUECIMENTO ON-THE-FLY DO TELEFONE ==================
    const API_KEY = process.env.GOOGLE_MAPS_API_KEY;
    const FIND_URL = 'https://maps.googleapis.com/maps/api/place/findplacefromtext/json';
    const DETAILS_URL = 'https://maps.googleapis.com/maps/api/place/details/json';

    async function fetchPhoneByNameAddress(name, address) {
      if (!API_KEY) return null;
      const input = [name || '', address || ''].join(' ').trim();
      if (!input) return null;

      try {
        // 1) Obter place_id a partir de texto (nome + endereço)
        const find = await axios.get(FIND_URL, {
          params: {
            input,
            inputtype: 'textquery',
            fields: 'place_id',
            region: 'br',
            language: 'pt-BR',
            key: API_KEY
          }
        });
        const placeId = find?.data?.candidates?.[0]?.place_id;
        if (!placeId) return null;

        // 2) Obter telefone a partir do place_id
        const det = await axios.get(DETAILS_URL, {
          params: {
            place_id: placeId,
            fields: 'international_phone_number,formatted_phone_number',
            key: API_KEY
          }
        });
        const r = det?.data?.result || {};
        return r.international_phone_number || r.formatted_phone_number || null;
      } catch {
        return null; // silencioso: não quebra a listagem
      }
    }

    // Enriquecer sequencialmente (seguro para cota). Só quando phone === "".
    const enriched = [];
    for (const l of leads) {
      if (l.phone && l.phone.trim() !== '') {
        enriched.push(l);
        continue;
      }
      const phone = await fetchPhoneByNameAddress(l.name, l.address);
      enriched.push({ ...l, phone: phone || '' }); // preenche apenas na resposta
    }
    // ================= FIM ENRIQUECIMENTO =====================================

    return res.status(200).json({
      total: totalLeads,
      page,
      pageSize,
      leads: enriched
    });
  } catch (error) {
    console.error('Erro ao listar leads da extração:', error);
    return res.status(500).json({ error: 'Erro interno ao listar leads.' });
  }
}

/**
 * Exporta os leads de uma extração específica para Excel (.xlsx)
 * POST /api/gmap-extractions/:id/export
 */
export async function exportGMapExtractionLeads(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });

    const extractionId = req.params.id;
    if (!extractionId) return res.status(400).json({ error: 'ID da extração obrigatório.' });

    // Valida se extração pertence ao usuário autenticado e não está excluída
    const extraction = await prisma.gMapExtraction.findUnique({
      where: { id: extractionId },
      select: { userId: true, searchTerm: true, deletedAt: true }
    });
    if (!extraction || extraction.userId !== userId || extraction.deletedAt) {
      return res.status(404).json({ error: 'Extração não encontrada.' });
    }

    // Busca todos os leads vinculados à extração
    const leads = await prisma.gMapLead.findMany({
      where: { extractionId },
      orderBy: { createdAt: 'desc' },
    });

    if (!leads.length) {
      return res.status(400).json({ error: 'Nenhum lead encontrado para exportar.' });
    }

    // Monta dados para planilha Excel
    const data = leads.map(lead => ({
      Nome: lead.name,
      Telefone: lead.phone,
      Email: lead.email,
      Endereço: lead.address,
      Website: lead.website,
      Categoria: lead.category,
      Avaliações: lead.ratings,
      Reviews: lead.reviews,
      PlusCode: lead.plusCode,
      HorárioFechamento: lead.closingHour,
      Latitude: lead.latitude,
      Longitude: lead.longitude,
      Instagram: lead.instagram,
      Facebook: lead.facebook,
      LinkedIn: lead.linkedin,
      Twitter: lead.twitter,
      PastaImagens: lead.imagesFolder,
      Status: lead.status,
      CriadoEm: lead.createdAt,
      AtualizadoEm: lead.updatedAt
    }));

    // Gera arquivo Excel temporário
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    const exportDir = path.join(__dirname, '../../tmp/gmap-exports');
    await fs.ensureDir(exportDir);

    const fileName = `leads_extraction_${extractionId}_${Date.now()}.xlsx`;
    const filePath = path.join(exportDir, fileName);
    XLSX.writeFile(wb, filePath);

    // Retorna caminho e link autenticado para download
    return res.status(200).json({
      fileName,
      downloadUrl: `/api/gmap-extractions/${extractionId}/export/download?file=${encodeURIComponent(fileName)}`,
      total: leads.length
    });

  } catch (error) {
    console.error('Erro ao exportar leads da extração:', error);
    return res.status(500).json({ error: 'Erro interno ao exportar leads.' });
  }
}

/**
 * Importa leads extraídos de uma extração para campanha WhatsApp
 * POST /api/gmap-extractions/:id/import-to-campaign
 */
export async function importGMapLeadsToCampaign(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });

    const extractionId = req.params.id;
    const { campaignId } = req.body;

    if (!extractionId) return res.status(400).json({ error: 'ID da extração obrigatório.' });
    if (!campaignId) return res.status(400).json({ error: 'ID da campanha obrigatório.' });

    // ✅ Conversão robusta para inteiro
    const campaignIdInt = Number(campaignId);
    if (isNaN(campaignIdInt)) {
      return res.status(400).json({ error: 'ID da campanha inválido.' });
    }

    // Valida extração do usuário e não excluída
    const extraction = await prisma.gMapExtraction.findUnique({
      where: { id: extractionId },
      select: { userId: true, deletedAt: true }
    });
    if (!extraction || extraction.userId !== userId || extraction.deletedAt) {
      return res.status(404).json({ error: 'Extração não encontrada.' });
    }

    // Valida campanha
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignIdInt }
    });
    if (!campaign) {
      return res.status(404).json({ error: 'Campanha não encontrada.' });
    }

    // Busca leads da extração
    const gmapLeads = await prisma.gMapLead.findMany({
      where: { extractionId }
    });

    if (!gmapLeads.length) {
      return res.status(400).json({ error: 'Nenhum lead encontrado para importar.' });
    }

    let importedCount = 0;
    let duplicatedCount = 0;

    for (const gmapLead of gmapLeads) {
      // Verifica duplicidade por telefone ou website na campanha
      const alreadyExists = await prisma.lead.findFirst({
        where: {
          campanha_id: campaignIdInt,
          OR: [
            { whatsapp: gmapLead.phone },
            { whatsapp: gmapLead.phone.replace(/\D/g, '') },
            gmapLead.website
              ? { campos_personalizados: { path: ['website'], equals: gmapLead.website } }
              : undefined
          ].filter(Boolean)
        }
      });

      if (alreadyExists) {
        duplicatedCount++;
        continue;
      }

      // Cria novo lead vinculado à campanha
      await prisma.lead.create({
        data: {
          nome: gmapLead.name || '-',
          whatsapp: gmapLead.phone || '-',
          campanha_id: campaignIdInt,
          campos_personalizados: {
            website: gmapLead.website,
            email: gmapLead.email,
            address: gmapLead.address,
            category: gmapLead.category,
            ratings: gmapLead.ratings,
            reviews: gmapLead.reviews,
            plusCode: gmapLead.plusCode,
            closingHour: gmapLead.closingHour,
            latitude: gmapLead.latitude,
            longitude: gmapLead.longitude,
            instagram: gmapLead.instagram,
            facebook: gmapLead.facebook,
            linkedin: gmapLead.linkedin,
            twitter: gmapLead.twitter,
            imagesFolder: gmapLead.imagesFolder
          },
          status: 'Entrada'
        }
      });

      // Atualiza status do lead GMap para IMPORTED
      await prisma.gMapLead.update({
        where: { id: gmapLead.id },
        data: { status: 'IMPORTED' }
      });

      importedCount++;
    }

    return res.status(200).json({
      imported: importedCount,
      duplicated: duplicatedCount,
      total: gmapLeads.length
    });

  } catch (error) {
    console.error('Erro ao importar leads para campanha:', error);
    return res.status(500).json({ error: 'Erro interno ao importar leads.' });
  }
}

/**
 * Retorna status detalhado, progresso e logs de uma extração
 * GET /api/gmap-extractions/:id/status
 */
export async function getGMapExtractionStatus(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });

    const extractionId = req.params.id;
    if (!extractionId) return res.status(400).json({ error: 'ID da extração obrigatório.' });

    // Busca extração com campos para progresso e logs
    const extraction = await prisma.gMapExtraction.findUnique({
      where: { id: extractionId },
      select: {
        id: true,
        status: true,
        startedAt: true,
        finishedAt: true,
        erroMsg: true,
        totalLeads: true,
        statusDetail: true,
        progress: true,
        log: true,
        cancelled: true,
        userId: true,
        deletedAt: true
      }
    });

    if (!extraction || extraction.userId !== userId || extraction.deletedAt) {
      return res.status(404).json({ error: 'Extração não encontrada.' });
    }

    return res.status(200).json({ extraction });
  } catch (error) {
    console.error('Erro ao buscar status da extração:', error);
    return res.status(500).json({ error: 'Erro interno ao buscar status.' });
  }
}

/**
 * Cancela uma extração em andamento (flag cancelled = true)
 * POST /api/gmap-extractions/:id/cancel
 */
export async function cancelGMapExtraction(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });

    const extractionId = req.params.id;
    if (!extractionId) return res.status(400).json({ error: 'ID da extração obrigatório.' });

    // Valida se extração pertence ao usuário autenticado e não está excluída
    const extraction = await prisma.gMapExtraction.findUnique({
      where: { id: extractionId },
      select: { userId: true, status: true, cancelled: true, deletedAt: true }
    });
    if (!extraction || extraction.userId !== userId || extraction.deletedAt) {
      return res.status(404).json({ error: 'Extração não encontrada.' });
    }

    // Só permite cancelar se não estiver finalizada
    if (['FINISHED', 'FAILED'].includes(extraction.status)) {
      return res.status(400).json({ error: 'Extração já finalizada, não pode ser cancelada.' });
    }

    // Atualiza campo cancelled para true
    await prisma.gMapExtraction.update({
      where: { id: extractionId },
      data: { cancelled: true }
    });

    return res.status(200).json({ message: 'Extração cancelada com sucesso.' });
  } catch (error) {
    console.error('Erro ao cancelar extração:', error);
    return res.status(500).json({ error: 'Erro interno ao cancelar extração.' });
  }
}

/**
 * Exclusão lógica (soft delete) de uma extração GMap (marca deletedAt)
 * DELETE /api/gmap-extractions/:id
 */
export async function deleteGMapExtraction(req, res) {
  try {
    const userId = req.user?.id;
    const extractionId = req.params.id;
    if (!userId) return res.status(401).json({ error: 'Não autenticado.' });
    if (!extractionId) return res.status(400).json({ error: 'ID da extração obrigatório.' });

    // Garante que a extração pertence ao usuário e não está já excluída
    const extraction = await prisma.gMapExtraction.findUnique({
      where: { id: extractionId },
      select: { userId: true, deletedAt: true }
    });
    if (!extraction || extraction.userId !== userId || extraction.deletedAt) {
      return res.status(404).json({ error: 'Extração não encontrada.' });
    }

    await prisma.gMapExtraction.update({
      where: { id: extractionId },
      data: { deletedAt: new Date() }
    });

    return res.status(200).json({ message: 'Extração excluída com sucesso.' });
  } catch (error) {
    console.error('Erro ao excluir extração:', error);
    return res.status(500).json({ error: 'Erro interno ao excluir extração.' });
  }
}

/**
 * Download do arquivo .xlsx gerado pela exportação.
 * GET /api/gmap-extractions/:id/export/download?file=<nome>.xlsx
 *
 * Segurança:
 * - Confere prefixo do arquivo com o extractionId.
 * - Bloqueia path traversal (resolve + startsWith).
 * - Exige extensão .xlsx.
 * - Retorna 404 se não existir.
 * Obs.: não usa Authorization header porque <a href> não envia Bearer token.
 
export async function downloadGMapExtractionExport(req, res) {
  try {
    const extractionId = req.params.id;
    const file = (req.query.file || '').toString();
    if (!extractionId || !file) return res.status(400).json({ error: 'Parâmetros inválidos.' });

    const validName = new RegExp(`^leads_extraction_${extractionId.replace(/[-]/g, '[-]')}_\\d+\\.xlsx$`).test(file);
    if (!validName) return res.status(400).json({ error: 'Nome de arquivo inválido.' });

    const exportDir = path.join(__dirname, '../../tmp/gmap-exports');
    const filePath = path.join(exportDir, file);

    const resolvedDir = path.resolve(exportDir);
    const resolvedFile = path.resolve(filePath);
    if (!resolvedFile.startsWith(resolvedDir + path.sep)) return res.status(400).json({ error: 'Caminho inválido.' });

    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Arquivo não encontrado.' });

    return res.download(resolvedFile, file); // 👈 aqui
  } catch (error) {
    console.error('Erro no download da exportação GMap:', error);
    return res.status(500).json({ error: 'Erro interno ao baixar arquivo.' });
  }
}*/

