// test-bison.mjs
// --------------------------------------------------------------------
// Script para testar geração de texto com o modelo text-bison-001
// - Usa GoogleAuth para obter token OAuth
// - Chama endpoint generateText
// - Requer GOOGLE_APPLICATION_CREDENTIALS e GOOGLE_CLOUD_PROJECT
// --------------------------------------------------------------------

import { GoogleAuth } from 'google-auth-library';
import axios from 'axios';

async function testBison() {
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
  const modelId = 'text-bison-001';
  const url = `https://generativelanguage.googleapis.com/v1/projects/${projectId}/locations/${location}/models/${modelId}:generateText`;

  const payload = {
    prompt: { text: 'Olá, tudo bem?' },
    temperature: 0.2,
    maxOutputTokens: 32,
  };

  const res = await axios.post(url, payload, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  const output = res.data.candidates?.[0]?.output;
  console.log('Resposta da LLM:', output);
}

testBison().catch(err => {
  console.error('Erro ao chamar Bison:', err.response?.data || err.message);
  process.exit(1);
});
