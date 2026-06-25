# Análise da Estrutura do Projeto `wpp-auto`

## 1. Visão Geral
O projeto `wpp-auto` é uma aplicação full-stack robusta projetada para automação, gerenciamento e integração de contas do WhatsApp. A arquitetura está dividida em um backend em **Node.js** e um frontend em **React**, estabelecendo uma comunicação tanto via REST API quanto em tempo real via WebSockets.

## 2. Backend (Node.js)
Localizado em `c:\wpp-auto\backend`, o servidor foi construído para lidar com alta concorrência e processos assíncronos intensivos.

### Tecnologias Principais:
- **Core e Roteamento:** Node.js com Express (`express`).
- **Banco de Dados:** Prisma ORM (`@prisma/client`) para gerenciar as entidades e modelagem relacional.
- **Integração WhatsApp:** Utiliza a biblioteca `whatsapp-web.js` para controlar sessões do WhatsApp via código (em conjunto com o Puppeteer).
- **Filas e Processos Assíncronos:** O uso de `bullmq` e `redis` indica uma arquitetura forte de processamento em segundo plano (background jobs), essencial para não bloquear o servidor ao enviar campanhas de mensagens ou processar grandes volumes de dados.
- **WebSockets:** `socket.io` é empregado para comunicação bidirecional com o frontend, fundamental para enviar atualizações de status de conexão do WhatsApp (ex: enviar o QR Code em tempo real) e novas mensagens.
- **Integrações de Terceiros:** Possui integração com a OpenAI (`openai`) para possíveis respostas automatizadas/IA, além do ecossistema Google (`googleapis`, `google-auth-library`), possivelmente para integração de agendamentos no Google Calendar.

### Estrutura de Diretórios (`src/`):
A arquitetura do código segue uma separação limpa de responsabilidades (Clean Architecture / Service Repository Pattern):
- **`controllers/` & `routes/`:** Pontos de entrada da API que lidam com a requisição/resposta HTTP.
- **`services/`:** Contém a regra de negócio principal da aplicação.
- **`repositories/`:** Abstração da camada de acesso aos dados (Prisma).
- **`queues/`, `jobs/`, `workers/`:** Configuração e manipulação da fila de tarefas do Redis/BullMQ.
- **`socketHandlers/`:** Lógica de negócios voltada aos eventos do WebSockets.
- **`middlewares/` & `utils/`:** Validações, autenticação (como o `requireRole.js`), e funções utilitárias.

## 3. Frontend (React)
Localizado em `c:\wpp-auto\frontend`, é uma Single Page Application (SPA) reativa e moderna.

### Tecnologias Principais:
- **Core:** React 18 com TypeScript, utilizando o *bundler* Vite para alta performance no desenvolvimento.
- **Estilização e UI:** Baseado no **TailwindCSS** para estilização utilitária, integrado com componentes Headless via **Radix UI** e ícones do **Lucide React**.
- **Comunicação:** `axios` para requisições HTTP e `socket.io-client` para espelhar a comunicação em tempo real iniciada pelo backend.
- **Funcionalidades de Destaque:** 
  - Geração de QR Code (`react-qr-code`) para leitura da sessão do WhatsApp.
  - Calendários complexos (`@fullcalendar/react`) para gerenciamento de agendas ou disparos programados.
  - Leitura e processamento de arquivos CSV (`papaparse`), possivelmente para importação de contatos.

### Estrutura de Diretórios (`src/`):
O frontend é muito bem segmentado para escalabilidade:
- **`components/`:** Componentes de UI reutilizáveis (botões, modais).
- **`pages/`:** Componentes de nível de rota (telas da aplicação).
- **`layouts/`:** Estruturas base de páginas (ex: sidebar, navbar).
- **`contexts/` & `hooks/`:** Gerenciamento de estado global e lógicas reutilizáveis do React.
- **`services/`:** Funções para se comunicar com a API do backend.
- **`socketHandlers/`:** Listeners para atualizar o estado do frontend com base em eventos do backend.

## 4. Conclusão
A estrutura atual demonstra que o sistema já está preparado para escala, com processos em background (Redis/BullMQ) protegendo a API principal contra gargalos, uma modelagem de dados clara pelo Prisma, e uma interface moderna e componentizada com React e Tailwind. As bases para automação de WhatsApp e inteligência (OpenAI) já se encontram bem solidificadas na arquitetura.
