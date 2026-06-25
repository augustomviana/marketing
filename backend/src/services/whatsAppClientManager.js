// backend/src/services/whatsAppClientManager.js

// ✅ SOLUÇÃO DEFINITIVA: Certifique-se de ter o pacote 'puppeteer' completo instalado (`npm install puppeteer`).
// A lógica abaixo agora confia no 'puppeteer' para encontrar o navegador automaticamente,
// o que resolveu os erros de `spawn ENOENT` e `SingletonLock`.
import whatsapp from 'whatsapp-web.js';
import qrcode from 'qrcode';
import fs from 'fs';
import { processIncomingWhatsappMessage } from '../services/conversationService.js';
import { sanitizeSessionProfile } from '../utils/sanitizeSessionProfile.js';

const isProd = process.env.NODE_ENV === 'production';

function logError(...args) { console.error(`[WhatsAppClientManager]`, ...(isProd ? [args[0]] : args)); }
function logWarn(...args) { console.warn(`[WhatsAppClientManager]`, ...(isProd ? [args[0]] : args)); }
function logInfo(...args) { if (!isProd) console.log(`[WhatsAppClientManager]`, ...args); }

function normalizeWppMessage(msg, sessionId) {
  return {
    wppMessageId: msg.id?.id || msg.id,
    whatsappSessionId: sessionId,
    from: msg.from,
    to: msg.to,
    body: msg.body,
    type: msg.type,
    isFromMe: msg.fromMe,
    timestamp: new Date(msg.timestamp * 1000),
    ack: msg.ack ?? 0,
    read: msg.ack > 0,
  };
}

export default class WhatsAppClientManager {
  /**
   * @param {string} sessionId
   * @param {object} eventHandlers
   * @param {string} userId
   * @param {object} io
   */
  constructor(sessionId, eventHandlers = {}, userId = null, io = null) {
    this.sessionId = sessionId;
    this.userId = userId;
    this.io = io;
    this.maxRetries = parseInt(process.env.MAX_RETRIES ?? '5', 10);
    this.retryDelayMs = parseInt(process.env.RETRY_DELAY_MS ?? '5000', 10);
    this.client = null;
    this.retryCount = 0;
    this.isInitializing = false;
    this.lastQrCode = null;
    this.currentStatus = 'INITIALIZING';
    
    this.qrHandler = eventHandlers.qrHandler;
    this.statusHandler = eventHandlers.statusHandler;
    this.errorHandler = eventHandlers.errorHandler;
    this.dataHandler = eventHandlers.dataHandler;
  }

  _updateStatus(status) {
    logInfo(`🔄 Status interno atualizado para sessão ${this.sessionId}: ${status}`);
    this.currentStatus = status;
    this._safeCall(this.statusHandler, status);
  }

  getStatus() { return this.currentStatus; }

  _safeCall(handler, payload) {
    if (typeof handler === 'function') {
      try { handler(payload); }
      catch (err) {
        const handlerName = handler.name || 'anonymous';
        logError(`❌ _safeCall: Erro executando handler '${handlerName}':`, err);
      }
    }
  }

  _safeDataHandler(eventType, data) {
    if (typeof this.dataHandler === 'function') {
      try { this.dataHandler(eventType, data); }
      catch (err) {
        logError(`❌ _safeDataHandler: Erro no handler para ${eventType}:`, err);
      }
    }
  }

  _formatChat(chat) {
    return {
      sessionId: this.sessionId,
      chatId: chat.id._serialized,
      name: chat.name,
      contactName: chat.contact?.pushname || chat.contact?.name || null,
      type: chat.isGroup ? 'group' : 'private',
      lastMessage: chat.lastMessage?.body || null,
      lastTimestamp: chat.lastMessage?.timestamp
        ? new Date(chat.lastMessage.timestamp * 1000)
        : null,
      unreadCount: chat.unreadCount || 0,
    };
  }

  _formatMessage(msg) {
    return normalizeWppMessage(msg, this.sessionId);
  }

  _formatMessageAck(wppMessageId, ack) {
    return { wppMessageId, ack };
  }

  async initializeClient() {
    if (this.isInitializing) {
      logInfo(`🟡 InitializeClient: já em inicialização para sessão ${this.sessionId}.`);
      return;
    }
    this.isInitializing = true;
    this._updateStatus('INITIALIZING');
    this.lastQrCode = null;

    while (this.retryCount < this.maxRetries) {
      try {
        logInfo(`🟡 InitializeClient: Tentativa ${this.retryCount + 1}/${this.maxRetries}`);
        
        // Etapa de sanitização proativa
        sanitizeSessionProfile(this.sessionId);
        
        const puppeteerArgs = process.env.PUPPETEER_ARGS
          ? process.env.PUPPETEER_ARGS.split(',')
          : [
              '--no-sandbox',
              '--disable-setuid-sandbox',
              '--disable-dev-shm-usage',
              '--disable-accelerated-2d-canvas',
              '--no-first-run',
              '--no-zygote',
              '--disable-gpu'
            ];

        this.client = new whatsapp.Client({
          authStrategy: new whatsapp.LocalAuth({
            clientId: this.sessionId,
          }),
          puppeteer: { 
            // ✅ SOLUÇÃO DEFINITIVA: A linha 'executablePath' foi removida.
            // O pacote 'puppeteer' completo agora localiza o navegador automaticamente,
            // resolvendo os erros de `spawn` no ambiente Node.js.
            headless: true, 
            args: puppeteerArgs,
            timeout: 60000
          },
        });

        this.client.on('change_state', (state) => logInfo(`🔄 change_state: ${state}`));
        this.client.on('loading_screen', (percent, message) => {
          logInfo(`🔄 loading_screen: ${percent}% - ${message}`);
          this._updateStatus('LOADING_SCREEN');
        });
        this.client.on('auth_failure', (message) => {
          logError(`❌ auth_failure: ${message}`);
          this._updateStatus('AUTH_FAILURE');
          this.lastQrCode = null;
          this._safeCall(this.errorHandler, new Error(`Falha na autenticação: ${message}`));
        });
        this.client.on('disconnected', (reason) => {
          logWarn(`⚠️ disconnected: ${reason}`);
          this._updateStatus('DISCONNECTED');
          this.lastQrCode = null;
          this.retryCount = 0; 
        });

        this.client.on('qr', async (qr) => {
          try {
            const qrImageDataUrl = await qrcode.toDataURL(qr);
            this.lastQrCode = qrImageDataUrl;
            this._updateStatus('QR');
            this._safeCall(this.qrHandler, qrImageDataUrl);
          } catch (err) {
            logError(`❌ erro ao converter QR:`, err);
            this._safeCall(this.errorHandler, err);
          }
        });

        this.client.on('ready', async () => {
          logInfo(`✅ ready: Cliente pronto`);
          this.retryCount = 0;
          this.lastQrCode = null;
          this._updateStatus('CONNECTED');
          try {
            const chats = await this.client.getChats();
            for (const chat of chats) {
              this._safeDataHandler('chat', this._formatChat(chat));
              if (chat.unreadCount > 0) {
                try {
                  const chatObj = await this.client.getChatById(chat.id._serialized || chat.id || chat.chatId);
                  const msgs = await chatObj.fetchMessages({ limit: chat.unreadCount });
                  for (const msg of msgs) {
                    await processIncomingWhatsappMessage(
                      this.userId,
                      normalizeWppMessage(msg, this.sessionId),
                      this.io,
                      this.sessionId
                    );
                  }
                } catch (err) {
                  logError('Erro ao buscar mensagens não lidas:', err);
                }
              }
            }
          } catch (err) {
            logError(`❌ erro ao carregar chats no ready:`, err);
          }
        });

        this.client.on('authenticated', () => logInfo(`✅ authenticated: Credenciais restauradas.`));
        this.client.on('message', (msg) => { this._safeDataHandler('message', this._formatMessage(msg)); });
        this.client.on('message_ack', (msg, ack) => { this._safeDataHandler('message_ack', this._formatMessageAck(msg.id.id, ack)); });
        this.client.on('chat_update', (chat) => { this._safeDataHandler('chat_update', this._formatChat(chat)); });

        await this.client.initialize();
        logInfo(`✅ client.initialize concluído`);
        this.isInitializing = false;
        return this.client;
      } catch (error) {
        logError(`🔥 Erro na inicialização:`, error);
        this._safeCall(this.errorHandler, error);

        // ✅ MELHORIA: Garante a limpeza profunda de processos zumbis após falha.
        if (this.client) {
          try {
            await this.client.destroy();
            logWarn(`⚠️ Cliente destruído após falha na inicialização para limpeza.`);
            this.client = null;
          } catch (destroyErr) {
            logError('🔥 Erro ao tentar destruir o cliente após falha:', destroyErr);
          }
        }

        this.retryCount++;
        this.isInitializing = false;
        this._updateStatus('INITIALIZATION_FAILED');

        if (this.retryCount < this.maxRetries) {
          logWarn(`⚠️ Retry após falha. Aguardando ${this.retryDelayMs}ms`);
          await this.delay(this.retryDelayMs);
        } else {
          logError(`❌ Falha após ${this.maxRetries} tentativas`);
          this._updateStatus('FAILED_MAX_RETRIES');
          throw new Error(`Falha ao inicializar após ${this.maxRetries} tentativas`);
        }
      }
    }

    this.isInitializing = false;
    this._updateStatus('FINAL_FATAL_FAILURE');
    throw new Error(`Falha fatal após retries`);
  }

  async sendMessage(to, body) {
    if (!this.client) {
        throw new Error('WhatsApp client não inicializado.');
    }
    
    if (this.currentStatus !== "CONNECTED" && this.currentStatus !== "AUTHENTICATED") {
        throw new Error(`Cliente não está conectado para enviar mensagem. Status atual: ${this.currentStatus}`);
    }

    console.log('[AUDIT] sendMessage chamado para:', to, body, Date.now());
    try {
        const sendPromise = this.client.sendMessage(to, body);
        const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout de 30 segundos ao enviar mensagem")), 30000)
        );

        const msg = await Promise.race([sendPromise, timeoutPromise]);
        console.log('[AUDIT] sendMessage RESOLVIDO:', to, body, msg.id ? msg.id.id : msg.id, Date.now());
        return msg;
    } catch (err) {
        logError(`❌ Erro ao enviar mensagem para ${to}:`, err);
        
        if (err.message && err.message.includes("Evaluation failed")) {
            this._updateStatus("EVALUATION_FAILED");
        }
        
        throw err;
    }
  }

  async rebootClient() {
    logInfo(`🔄 RebootClient`);
    this._updateStatus('REBOOTING');
    try {
      if (this.client) {
        await this.client.destroy();
        logInfo(`✅ Cliente destruído`);
        this.client = null;
      }
    } catch (err) {
      logError(`❌ Erro ao destruir cliente:`, err);
      this._safeCall(this.errorHandler, err);
    }
    this.retryCount = 0;
    this.isInitializing = false;
    await this.delay(this.retryDelayMs);
    return this.initializeClient();
  }

  async destroyClient() {
    logInfo(`🛑 DestroyClient`);
    this._updateStatus('STOPPING');
    try {
      if (this.client) {
        await this.client.destroy();
        this.client = null;
        this.lastQrCode = null;
      } else {
        logWarn(`⚠️ Nenhum cliente para destruir`);
      }
    } catch (err) {
      logError(`❌ Erro ao destruir cliente:`, err);
      this._safeCall(this.errorHandler, err);
    } finally {
      this.isInitializing = false;
      this.retryCount = 0;
    }
  }

  getLastQrCode() { return this.lastQrCode; }

  delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
}