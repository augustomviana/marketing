/**
 * backend/src/server.js
 * =============================================================================
 * Arquivo principal de bootstrap da API Node.js + Socket.IO.
 * -----------------------------------------------------------------------------
 * Responsável por:
 * - Instanciar servidor HTTP/Express e Socket.IO.
 * - Configurar middlewares globais de segurança, CORS, rate limit e parsing.
 * - Registrar rotas REST protegidas por autenticação JWT.
 * - Integrar Socket.IO (WebSocket) para recursos realtime.
 * - Registrar handlers para features (conversas, campanhas, etc) via socketHandlers.
 * - Expor instância global do Socket.IO para uso em serviços/controllers (emit realtime).
 * - Garantir que NENHUM módulo legado seja afetado ou quebre.
 * - Aplicar padrão limpo, seguro e escalável.
 *
 * Atenção:
 * - NÃO altere a ordem dos middlewares de segurança/autenticação.
 * - Todas as rotas de API REST devem passar por autenticação.
 * - O utilitário setIO(io) permite emitir eventos realtime fora deste arquivo.
 * =============================================================================
 */

// Adicione este bloco no TOPO do seu arquivo src/server.js
import dotenv from 'dotenv';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { prisma } from './prisma.js';
import fs from 'fs-extra';

// 🔗 Socket.IO setup
import { setIO } from './socket.js';

// Middlewares globais
import { authenticate } from './middlewares/authMiddleware.js';
import { tenantResolver } from './middlewares/tenantResolver.js';

// ======================
// Rotas REST principais
// ======================
import authRoutes from './routes/authRoutes.js';
import whatsappSessionRoutes from './routes/whatsappSessionRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import campaignRoutes from './routes/campaignRoutes.js';
import systemConfigRoutes from './routes/systemConfigRoutes.js';
import tagRoutes from './routes/tagRoutes.js';
import kanbanRoutes from './routes/kanbanRoutes.js';
import conversationMessageRoutes from './routes/conversationMessageRoutes.js';
import groupRoutes from './routes/groupRoutes.js';
import gmapExtractorRoutes from './routes/gmapExtractorRoutes.js';
import aiConfigRoutes from './routes/aiConfigRoutes.js';
import whatsappSessionsListRoutes from './routes/whatsappSessionsListRoutes.js';
import memberRoutes from './routes/memberRoutes.js';
import autoRepliesRoutes from './routes/autoRepliesRoutes.js';
import integrationRoutes from './routes/integrationRoutes.js';
import whatsappWebhookRoutes from './routes/whatsappWebhookRoutes.js';
import auditLogRoutes from './routes/auditLogRoutes.js';
import ragKnowledgeRoutes from './routes/ragKnowledgeRoutes.js';
import insightsRoutes from './routes/insightsRoutes.js';
import llmRoutes from "./routes/llmRoutes.js";
import clientModuleRoutes from './routes/clientModuleRoutes.js';
import roleModulePermissionRoutes from './routes/roleModulePermissionRoutes.js';
import leadRoutes from './routes/leadRoutes.js';
import publicAuthRoutes from "./routes/publicAuthRoutes.js";
import campaignFilesRoutes from './routes/campaignFilesRoutes.js';
import campaignRagRoutes from './routes/campaignRagRoutes.js';
import googleRoutes from './routes/googleRoutes.js';
import leadTagRoutes from './routes/leadTagRoutes.js';

// ✅ NOVO: Rota para dados agregados do Dashboard
import dashboardRoutes from './routes/dashboardRoutes.js';

// ======================
// Services para injeção nos handlers Socket.IO
// ======================
import * as authService from './services/authService.js';
import * as sessionStoreService from './services/sessionStoreService.js';
import * as whatsappSessionService from './services/whatsappSessionService.js';
import * as conversationService from './services/conversationService.js';
import * as conversationMessageService from './services/conversationMessageService.js';
import * as contactService from './services/contactService.js';
import * as campaignService from './services/campaignService.js';
import * as tagService from './services/tagService.js';
import * as kanbanService from './services/kanbanService.js';

// ======================
// Handlers de eventos Socket.IO
// ======================
import { registerWhatsappHandlers } from './socketHandlers/whatsappHandlers.js';
import { registerConversationHandlers } from './socketHandlers/conversationHandlers.js';
import { registerContactHandlers } from './socketHandlers/contactHandlers.js';
import { registerCampaignHandlers } from './socketHandlers/campaignHandlers.js';
import { registerTagHandlers } from './socketHandlers/tagHandlers.js';
import { registerKanbanHandlers } from './socketHandlers/kanbanHandlers.js';

dotenv.config();

const app = express();

app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));

// ⚠️ desliga o ETag pra toda a API
app.disable('etag');
app.use(helmet());

const server = createServer(app);
const PORT = process.env.PORT || 3333;
const NODE_ENV = process.env.NODE_ENV || 'development';

// ======================
// CORS Configurado via .env
// ======================
const rawOrigins = process.env.FRONTEND_ORIGINS || 'http://localhost:5173';
const allowedOrigins = rawOrigins.split(',').map(o => o.trim());

console.log(`✅ FRONTEND_ORIGINS permitidas: ${allowedOrigins.join(', ')}`);

const corsOptions = {
  origin: (origin, callback) => {
    // ✅ NÃO quebre quando não houver Origin (Nginx/same-origin/curl/healthcheck)
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    console.warn(`❌ Origem não permitida: ${origin}`);
    return callback(new Error(`Origem não permitida: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
};


app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ======================
// Rate Limiting
// ======================
 const globalLimiter = rateLimit({
   windowMs: 15 * 60 * 1000, // 15 min
   max: 300,
   standardHeaders: true,
   legacyHeaders: false,
   keyGenerator: (req) => req.ip,
   skip: (req) => req.path === '/health' || req.path === '/api/health'
 });
 app.use(globalLimiter);

 // (opcional) limiter específico para auth
 const authLimiter = rateLimit({
   windowMs: 60 * 1000, // 1 min
   max: 20,
   standardHeaders: true,
   legacyHeaders: false,
   keyGenerator: (req) => req.ip,
 });
 app.use('/api/auth', authLimiter);

// ======================
// Socket.IO com CORS alinhado ao REST
// ======================
const io = new Server(server, {
  path: "/socket.io/",   // ✅ importante: path fixo
  cors: corsOptions,
});
setIO(io);

// ------------------------------------------------------
// ✅ CORREÇÃO PERMANENTE: Limpeza com ordem correta para foreign keys
// Limpeza de banco/diretórios em ambiente dev/test
// ------------------------------------------------------
async function limpezaCompleta() {
  try {
    console.log("🧹 Iniciando limpeza completa...");

    // ✅ NOVO: Primeiro remover referências de Campaign (foreign keys)
    // Isso evita erro de constraint violation ao deletar WhatsappSession
    console.log("🔗 Removendo referências de Campaign...");
    const campaignUpdates = await prisma.campaign.updateMany({
      where: { whatsappSessionId: { not: null } },
      data: { whatsappSessionId: null }
    });
    console.log(`✅ Referências de Campaign removidas: ${campaignUpdates.count}`);

    // Agora pode fazer a limpeza normal sem erro de foreign key
    let result = await prisma.conversationMessage.deleteMany({});
    console.log(`✅ ConversationMessages removidas: ${result.count}`);
    
    result = await prisma.conversation.deleteMany({});
    console.log(`✅ Conversations removidas: ${result.count}`);
    
    result = await prisma.whatsappMessage.deleteMany({});
    console.log(`✅ WhatsappMessages removidas: ${result.count}`);
    
    await prisma.whatsappSessionLog.deleteMany({});

    // ✅ AGORA pode deletar sessões WhatsApp sem foreign key conflict
    result = await prisma.whatsappSession.deleteMany({});
    console.log(`✅ WhatsappSessions removidas: ${result.count}`);
    
    await fs.remove('./.wwebjs_auth');
    console.log('✅ Diretório .wwebjs_auth removido com sucesso.');

    console.log("🎉 Limpeza completa finalizada com sucesso!");
  } catch (err) {
    console.error('❌ Erro durante limpeza:', err);
    // ✅ NOVO: Fallback para não travar o servidor se houver erro na limpeza
    console.log("⚠️ Continuando inicialização do servidor mesmo com erro na limpeza...");
  }
}

// Executa limpeza apenas em ambiente de desenvolvimento/teste
if (NODE_ENV !== 'production') {
  limpezaCompleta().catch(console.error);
}

// ======================
// Registro de rotas REST
// Protegidas por JWT
// ======================
app.use('/api/auth', authRoutes);
app.use('/api/sessions', authenticate, whatsappSessionRoutes);
app.use('/api/conversations', authenticate, conversationRoutes);
app.use('/api/contacts', authenticate, contactRoutes);
app.use("/api/members", memberRoutes);
app.use('/api/system-config', systemConfigRoutes);
app.use('/api/campaigns', authenticate, campaignRoutes);
app.use('/api/tags', authenticate, tagRoutes);
app.use('/api/kanban', authenticate, kanbanRoutes);
app.use('/api/conversation-messages', authenticate, conversationMessageRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/ai-config', aiConfigRoutes);
app.use('/api/whatsapp-sessions', whatsappSessionsListRoutes);
app.use('/api/integrations', integrationRoutes);
app.use('/api/whatsapp', whatsappWebhookRoutes);
app.use('/api', auditLogRoutes);
app.use('/api/rag/knowledge', authenticate, tenantResolver, ragKnowledgeRoutes);
app.use("/api/public", publicAuthRoutes); // antes dos middlewares de autenticação
app.use('/api/campaigns/:id/files', authenticate, tenantResolver, campaignFilesRoutes);
app.use('/api/campaigns', authenticate, tenantResolver, campaignRagRoutes);
app.use('/api/google', googleRoutes);
app.use('/auth', authRoutes);




app.use('/api/insights', authenticate, tenantResolver, insightsRoutes);
app.use("/api/llm", llmRoutes);
app.use('/api/client-modules', clientModuleRoutes);
app.use('/api/role-module-permissions', roleModulePermissionRoutes);
app.use('/api/leads', authenticate, leadRoutes);
app.use('/api/leads', authenticate, leadTagRoutes);

// Rotas de Auto‑Replies (Chatbot)
app.use(
  '/api/auto-replies',
  authenticate,
  autoRepliesRoutes
);

// === NOVO: Rotas GMap Extractor ===
app.use('/api', authenticate, gmapExtractorRoutes);

// === NOVO: Rota agregada do Dashboard ===
app.use('/api/dashboard', authenticate, dashboardRoutes);

// ------------------------------------------------------
// Healthcheck básico
// ------------------------------------------------------
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));
app.get('/api/health', (req, res) => res.status(200).json({ status: 'ok' }));

// Endpoint para reset de dados do WhatsApp
app.post('/api/whatsapp/reset', authenticate, async (req, res) => {
  try {
    await limpezaCompleta();
    res.send({ message: '✅ Mensagens e sessões do WhatsApp totalmente resetadas.' });
  } catch (err) {
    res.status(500).send({ error: 'Erro ao resetar sessões.' });
  }
});

// 404 e erro global
app.use((err, req, res, next) => {
  console.error('🔥 Erro global:', err);
  if (res.headersSent) {
    return next(err); // ← delega ao handler padrão do Express
  }
  res.status(500).json({ message: 'Erro interno do servidor' });
});

// ------------------------------------------------------
// Autenticação de WebSocket (Socket.IO)
// ------------------------------------------------------
io.use(async (socket, next) => {
  try {
    console.log("✅ Handshake recebido:", socket.handshake.auth);
    const token = socket.handshake.auth?.token;
    
    if (!token) {
      console.warn("❌ Token ausente no handshake");
      return next(new Error("Token de autenticação ausente"));
    }
    
    const user = await authService.verifyToken(token);
    if (!user) {
      console.warn("❌ Token inválido ou expirado");
      return next(new Error("Token inválido ou expirado"));
    }
    
    socket.user = user;
    console.log(`✅ Autenticado para userId=${user.id}`);
    next();
  } catch (err) {
    console.error("❌ Erro no middleware de autenticação:", err);
    next(new Error("Falha na autenticação"));
  }
});

// ------------------------------------------------------
// Registro dos HANDLERS dos eventos Socket.IO
// ------------------------------------------------------
io.on('connection', (socket) => {
  if (socket.user?.id) {
    socket.join(`user:${socket.user.id}`);
    console.log(`🟢 Socket ${socket.id} entrou na room user:${socket.user.id}`);
  }
  
  console.log(`🟢 Conexão Socket.IO: ${socket.id} (userId=${socket.user?.id})`);
  
  // Injeção de dependências: todos os services disponíveis para os handlers
  const services = {
    sessionStoreService,
    whatsappSessionService,
    conversationService,
    conversationMessageService,
    contactService,
    campaignService,
    tagService,
    kanbanService
  };
  
  // Registro de todos os handlers de eventos Socket.IO
  registerWhatsappHandlers(io, socket, services);
  registerConversationHandlers(io, socket, services);
  registerContactHandlers(io, socket, services);
  registerCampaignHandlers(io, socket, services);
  registerTagHandlers(io, socket, services);
  registerKanbanHandlers(io, socket, services);
  
  socket.on('disconnect', (reason) => {
    console.log(`🔴 Socket.IO desconectado: ${socket.id} (motivo: ${reason})`);
  });
});

// ------------------------------------------------------
// Inicializa servidor HTTP e Socket.IO
// ------------------------------------------------------
server.listen(PORT, () => console.log(`🚀 Servidor ouvindo em http://0.0.0.0:${PORT}`));

// Graceful shutdown: desconecta do banco de dados
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});