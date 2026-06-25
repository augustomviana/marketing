// test-list-models.mjs
// --------------------------------------------------------------------
// Script para listar modelos disponíveis na API Generative Language (Vertex AI)
// - Usa GoogleAuth para obter token OAuth
// - Lista modelos via endpoint REST
// - Requer variável GOOGLE_APPLICATION_CREDENTIALS apontando para JSON da service account
// --------------------------------------------------------------------

import { GoogleAuth } from 'google-auth-library';
import axios from 'axios';

async function listModels() {
  const auth = new GoogleAuth({
    keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
    scopes: [
      'https://www.googleapis.com/auth/cloud-platform',
      'https://www.googleapis.com/auth/generative-language',
    ],
  });
  const client = await auth.getClient();
  const { token } = await client.getAccessToken();

  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  const location = process.env.VERTEX_AI_LOCATION || 'us-central1';
  const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models`;


  const res = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  console.log('Modelos disponíveis:', res.data.models.map(m => m.name));
}

listModels().catch(err => {
  console.error('Erro list models:', err.response?.data || err.message);
  process.exit(1);
});