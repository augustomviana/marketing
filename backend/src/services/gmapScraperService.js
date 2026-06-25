/**
 * backend/src/services/gmapScraperService.js
 * ----------------------------------------------------------------
 * Serviço de extração de dados do Google Maps.
 *
 * - NOVO: Agora suporta extração via API oficial do Google Places.
 * - Modo scraping com Puppeteer ainda disponível, mas não utilizado aqui (modo híbrido desativado).
 * - Evita bloqueios e CAPTCHAs usando chamada REST autenticada.
 * - Dados extraídos são salvos no banco normalmente como antes.
 * - NÃO altera módulos legados.
 */
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
import axios from 'axios';
import { prisma } from '../prisma.js';

const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;
const GEOCODING_API_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const PLACES_API_URL = 'https://maps.googleapis.com/maps/api/place/textsearch/json';

/**
 * Helper: Converte uma cidade/bairro em coordenadas lat,lng via Geocoding API
 */
async function geocodeAddress(address) {
  const response = await axios.get(GEOCODING_API_URL, {
    params: {
      address,
      key: GOOGLE_MAPS_API_KEY
    }
  });
  const location = response.data.results[0]?.geometry?.location;
  if (!location) throw new Error(`Não foi possível geocodificar o endereço: ${address}`);
  return location; // { lat, lng }
}

/**
 * Extração via Google Places API (substitui scraping via Puppeteer)
 * ----------------------------------------------------------------
 * @param {Object} params
 * @param {Function} onProgress - callback para progresso
 */
export async function extractFromGMap({ extractionId, searchTerm, userId }, onProgress = () => {}) {
  try {
    if (!GOOGLE_MAPS_API_KEY) throw new Error('GOOGLE_MAPS_API_KEY ausente.');

    // Geocodifica se possível (se falhar, segue só com a query)
    let location = null;
    try {
      location = await geocodeAddress(searchTerm);
    } catch {}

    let extractedCount = 0;
    let index = 0;

    // -------- 1ª página (query “normal”) --------
    const firstParams = {
      query: searchTerm,
      key: GOOGLE_MAPS_API_KEY,
      language: 'pt-BR',
      region: 'br',
      ...(location ? { location: `${location.lat},${location.lng}`, radius: 5000 } : {})
    };
    const firstResp = await axios.get(PLACES_API_URL, { params: firstParams });
    await persistPlaces(firstResp.data.results || []);
    notifyProgress(firstResp.data.results || []);
    let nextToken = firstResp.data.next_page_token || firstResp.data.nextPageToken || null;

    // -------- Próximas páginas (APENAS key + pagetoken) --------
    // Regra da API: o token só "ativa" após alguns segundos e pode retornar INVALID_REQUEST
    let pageCount = 1;
    while (nextToken && pageCount < 3) { // normalmente são no máx. 3 páginas
      let pageData = null;

      for (let attempt = 0; attempt < 6; attempt++) { // tenta ~12s no total
        await sleep(2000);
        const { data } = await axios.get(PLACES_API_URL, {
          params: { key: GOOGLE_MAPS_API_KEY, pagetoken: nextToken }
        });

        if (data.status === 'INVALID_REQUEST') {
          // token ainda não ativou; tenta de novo
          continue;
        }

        pageData = data;
        break;
      }

      if (!pageData) break;

      await persistPlaces(pageData.results || []);
      notifyProgress(pageData.results || []);
      nextToken = pageData.next_page_token || pageData.nextPageToken || null;
      pageCount++;
    }

    return extractedCount;

    // ------------ helpers internos da função ------------
    async function persistPlaces(places) {
      for (const place of places) {
        const name = place?.name || null;
        if (!name) { index++; continue; }

        const address   = place.formatted_address || null;
        const latitude  = place.geometry?.location?.lat ?? null;
        const longitude = place.geometry?.location?.lng ?? null;
        const ratings   = place.rating ?? null;
        const reviews   = place.user_ratings_total ?? null;

        // Text Search não traz phone/website
        const website = null;
        const phone   = null;

        // Dedup no seu índice composto (mesma regra que você já tinha)
        const exists = await prisma.gMapLead.findUnique({
          where: {
            name_phone_website: {
              name,
              phone: phone || '',
              website: website || ''
            }
          }
        });

        if (!exists) {
          await prisma.gMapLead.create({
            data: {
              extractionId,
              name,
              phone: phone || '',
              email: null,
              address: address || null,
              website: website || null,
              category: null,
              ratings,
              reviews,
              plusCode: null,
              closingHour: null,
              latitude,
              longitude,
              instagram: null,
              facebook: null,
              linkedin: null,
              twitter: null,
              imagesFolder: null,
              status: 'NEW'
            }
          });
          extractedCount++;
        }

        index++;
      }
    }

    function notifyProgress(places) {
      for (const p of places) {
        onProgress({ name: p?.name || null, phone: null, website: null, extractedCount }, index);
      }
    }
  } catch (error) {
    await prisma.auditLog.create({
      data: {
        userId,
        action: 'GMAP_EXTRACTION_API_ERROR',
        entity: 'GMapExtraction',
        entityId: extractionId,
        payload: { message: error.message, stack: error.stack }
      }
    });
    throw error;
  }
}
