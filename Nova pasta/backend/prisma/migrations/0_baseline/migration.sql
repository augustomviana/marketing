-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."ExtractionStatus" AS ENUM ('PENDING', 'RUNNING', 'FINISHED', 'FAILED');

-- CreateEnum
CREATE TYPE "public"."FieldType" AS ENUM ('TEXT', 'NUMBER', 'SELECT', 'RADIO');

-- CreateEnum
CREATE TYPE "public"."GMapLeadStatus" AS ENUM ('NEW', 'IMPORTED', 'IGNORED', 'ERROR');

-- CreateEnum
CREATE TYPE "public"."LeadStatus" AS ENUM ('Entrada', 'Reconhecimento', 'Negociacao', 'Decisao', 'Fechamento');

-- CreateEnum
CREATE TYPE "public"."MemberRole" AS ENUM ('ADMIN', 'EDITOR', 'VIEWER');

-- CreateEnum
CREATE TYPE "public"."MemberStatus" AS ENUM ('ACTIVE', 'DISABLED', 'PENDING');

-- CreateTable
CREATE TABLE "public"."AiAuditLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" TEXT,
    "prompt" TEXT,
    "response" TEXT,
    "aiVersion" VARCHAR(64),
    "aiScore" DOUBLE PRECISION,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AiConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "options" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AuditLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contactId" TEXT,
    "groupId" TEXT,
    "aiDecision" TEXT,
    "aiScore" DOUBLE PRECISION,
    "aiVersion" VARCHAR(64),
    "feedback" VARCHAR(16),
    "feedbackAt" TIMESTAMP(3),
    "feedbackBy" TEXT,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AutoReply" (
    "id" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "workspaceId" TEXT NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutoReply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Campaign" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "initialMessage" TEXT,
    "session_id" UUID,
    "ownerId" TEXT,
    "whatsappSessionId" TEXT,
    "llm_system_prompt" TEXT,
    "workspaceId" TEXT NOT NULL,
    "benefits" TEXT,
    "description" TEXT,
    "faq" TEXT,
    "deletedAt" TIMESTAMP(3),
    "delegatedAt" TIMESTAMP(6),

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CampaignFieldDefinition" (
    "id" SERIAL NOT NULL,
    "campaignId" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "type" "public"."FieldType" NOT NULL,
    "options" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignFieldDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CampaignLog" (
    "id" SERIAL NOT NULL,
    "campaign_id" INTEGER NOT NULL,
    "lead_id" INTEGER,
    "action" TEXT NOT NULL,
    "payload" JSONB,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ClientModuleConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "moduleName" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientModuleConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Contact" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "blocked" BOOLEAN NOT NULL DEFAULT false,
    "customFields" JSONB,
    "importedFrom" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "name" TEXT NOT NULL,
    "origin" TEXT,
    "sessionId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "waId" TEXT,
    "photoUrl" TEXT,
    "workspaceId" TEXT NOT NULL,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ContactBlacklist" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT,
    "phoneNumber" TEXT NOT NULL,
    "waId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "reason" TEXT,

    CONSTRAINT "ContactBlacklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ContactGroup" (
    "id" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,

    CONSTRAINT "ContactGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ContactTag" (
    "contactId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id" TEXT NOT NULL,

    CONSTRAINT "ContactTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Conversation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contactNumber" TEXT NOT NULL,
    "contactName" TEXT,
    "lastMessage" TEXT,
    "lastTimestamp" TIMESTAMP(3),
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ConversationMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "isFromMe" BOOLEAN NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "delivered" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "wppMessageId" TEXT,
    "errorMessage" TEXT,
    "status" TEXT,

    CONSTRAINT "ConversationMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."GMapExtraction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "searchTerm" TEXT NOT NULL,
    "status" "public"."ExtractionStatus" NOT NULL DEFAULT 'PENDING',
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "erroMsg" TEXT,
    "totalLeads" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "progress" INTEGER,
    "statusDetail" TEXT,
    "log" JSONB,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "GMapExtraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."GMapLead" (
    "id" TEXT NOT NULL,
    "extractionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "website" TEXT,
    "category" TEXT,
    "plusCode" TEXT,
    "closingHour" TEXT,
    "instagram" TEXT,
    "facebook" TEXT,
    "linkedin" TEXT,
    "twitter" TEXT,
    "imagesFolder" TEXT,
    "status" "public"."GMapLeadStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ratings" DOUBLE PRECISION,
    "reviews" INTEGER,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "photoReference" TEXT,

    CONSTRAINT "GMapLead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Group" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "origin" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "status" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "photoUrl" TEXT,
    "avatarUrl" TEXT,
    "chatId" TEXT,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."GroupTag" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "tag" TEXT NOT NULL,

    CONSTRAINT "GroupTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Integration" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "apiKey" TEXT,
    "httpMethod" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Integration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Lead" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "campanha_id" INTEGER NOT NULL,
    "status" "public"."LeadStatus" NOT NULL DEFAULT 'Entrada',
    "campos_personalizados" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "opt_out" BOOLEAN NOT NULL DEFAULT false,
    "initial_message_id" TEXT,
    "initial_message_sent_at" TIMESTAMP(3),
    "llm_thread_id" TEXT,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Member" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "public"."MemberRole" NOT NULL DEFAULT 'VIEWER',
    "status" "public"."MemberStatus" NOT NULL DEFAULT 'PENDING',
    "invitedById" TEXT,
    "invitedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "workspaceId" TEXT NOT NULL,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Message" (
    "id" SERIAL NOT NULL,
    "lead_id" INTEGER NOT NULL,
    "mensagem" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "enviado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "erro" TEXT,
    "is_automatic" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Notification" (
    "id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."RagKnowledge" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "campaignId" INTEGER,
    "lastError" TEXT,

    CONSTRAINT "RagKnowledge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."RagVector" (
    "id" TEXT NOT NULL,
    "knowledgeId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "embedding" DOUBLE PRECISION[],
    "embedding_vector" vector,
    "status" TEXT NOT NULL DEFAULT 'READY',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "RagVector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."RoleModulePermission" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "role" "public"."MemberRole" NOT NULL,
    "moduleName" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoleModulePermission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "valid" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."SystemConfig" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Tag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "role" TEXT NOT NULL DEFAULT 'user',
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "workspaceId" TEXT NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."WhatsappMessage" (
    "id" TEXT NOT NULL,
    "wppMessageId" TEXT NOT NULL,
    "whatsappSessionId" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "type" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "isFromMe" BOOLEAN NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "ack" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "aiResponse" TEXT,
    "aiScore" DOUBLE PRECISION,
    "intent" TEXT,
    "processedBy" TEXT,
    "sentiment" TEXT,

    CONSTRAINT "WhatsappMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."WhatsappSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "phoneNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INITIALIZING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "valid" BOOLEAN NOT NULL DEFAULT true,
    "sessionData" JSONB,
    "qrCode" TEXT,

    CONSTRAINT "WhatsappSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."WhatsappSessionLog" (
    "id" TEXT NOT NULL,
    "whatsappSessionId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventTimestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "deviceInfo" TEXT,
    "additionalData" JSONB,

    CONSTRAINT "WhatsappSessionLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Workspace" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiAuditLog_createdAt_idx" ON "public"."AiAuditLog"("createdAt" ASC);

-- CreateIndex
CREATE INDEX "AiAuditLog_entity_idx" ON "public"."AiAuditLog"("entity" ASC);

-- CreateIndex
CREATE INDEX "AiAuditLog_userId_idx" ON "public"."AiAuditLog"("userId" ASC);

-- CreateIndex
CREATE INDEX "AiAuditLog_workspaceId_idx" ON "public"."AiAuditLog"("workspaceId" ASC);

-- CreateIndex
CREATE INDEX "AiConfig_workspaceId_idx" ON "public"."AiConfig"("workspaceId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "AiConfig_workspaceId_provider_key" ON "public"."AiConfig"("workspaceId" ASC, "provider" ASC);

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "public"."AuditLog"("createdAt" ASC);

-- CreateIndex
CREATE INDEX "AuditLog_entityId_idx" ON "public"."AuditLog"("entityId" ASC);

-- CreateIndex
CREATE INDEX "AuditLog_entity_idx" ON "public"."AuditLog"("entity" ASC);

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "public"."AuditLog"("userId" ASC);

-- CreateIndex
CREATE INDEX "AutoReply_workspaceId_idx" ON "public"."AutoReply"("workspaceId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_nome_key" ON "public"."Campaign"("nome" ASC);

-- CreateIndex
CREATE INDEX "CampaignFieldDefinition_campaignId_idx" ON "public"."CampaignFieldDefinition"("campaignId" ASC);

-- CreateIndex
CREATE INDEX "ClientModuleConfig_workspaceId_idx" ON "public"."ClientModuleConfig"("workspaceId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ClientModuleConfig_workspaceId_moduleName_key" ON "public"."ClientModuleConfig"("workspaceId" ASC, "moduleName" ASC);

-- CreateIndex
CREATE INDEX "Contact_blocked_idx" ON "public"."Contact"("blocked" ASC);

-- CreateIndex
CREATE INDEX "Contact_createdAt_idx" ON "public"."Contact"("createdAt" ASC);

-- CreateIndex
CREATE INDEX "Contact_deletedAt_idx" ON "public"."Contact"("deletedAt" ASC);

-- CreateIndex
CREATE INDEX "Contact_name_idx" ON "public"."Contact"("name" ASC);

-- CreateIndex
CREATE INDEX "Contact_origin_idx" ON "public"."Contact"("origin" ASC);

-- CreateIndex
CREATE INDEX "Contact_sessionId_idx" ON "public"."Contact"("sessionId" ASC);

-- CreateIndex
CREATE INDEX "Contact_updatedAt_idx" ON "public"."Contact"("updatedAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Contact_userId_phoneNumber_workspaceId_key" ON "public"."Contact"("userId" ASC, "phoneNumber" ASC, "workspaceId" ASC);

-- CreateIndex
CREATE INDEX "Contact_workspaceId_idx" ON "public"."Contact"("workspaceId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ContactGroup_contactId_groupId_workspaceId_key" ON "public"."ContactGroup"("contactId" ASC, "groupId" ASC, "workspaceId" ASC);

-- CreateIndex
CREATE INDEX "ContactGroup_contactId_idx" ON "public"."ContactGroup"("contactId" ASC);

-- CreateIndex
CREATE INDEX "ContactGroup_groupId_idx" ON "public"."ContactGroup"("groupId" ASC);

-- CreateIndex
CREATE INDEX "ContactGroup_workspaceId_idx" ON "public"."ContactGroup"("workspaceId" ASC);

-- CreateIndex
CREATE INDEX "ContactTag_contactId_idx" ON "public"."ContactTag"("contactId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ContactTag_contactId_tagId_key" ON "public"."ContactTag"("contactId" ASC, "tagId" ASC);

-- CreateIndex
CREATE INDEX "ContactTag_tagId_idx" ON "public"."ContactTag"("tagId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_userId_contactNumber_key" ON "public"."Conversation"("userId" ASC, "contactNumber" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_wppMessageId_key" ON "public"."ConversationMessage"("wppMessageId" ASC);

-- CreateIndex
CREATE INDEX "GMapLead_extractionId_idx" ON "public"."GMapLead"("extractionId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GMapLead_name_phone_website_key" ON "public"."GMapLead"("name" ASC, "phone" ASC, "website" ASC);

-- CreateIndex
CREATE INDEX "Group_chatId_idx" ON "public"."Group"("chatId" ASC);

-- CreateIndex
CREATE INDEX "Group_sessionId_idx" ON "public"."Group"("sessionId" ASC);

-- CreateIndex
CREATE INDEX "Group_status_idx" ON "public"."Group"("status" ASC);

-- CreateIndex
CREATE INDEX "Group_userId_idx" ON "public"."Group"("userId" ASC);

-- CreateIndex
CREATE INDEX "Group_workspaceId_idx" ON "public"."Group"("workspaceId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Group_workspaceId_name_key" ON "public"."Group"("workspaceId" ASC, "name" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GroupTag_groupId_tag_key" ON "public"."GroupTag"("groupId" ASC, "tag" ASC);

-- CreateIndex
CREATE INDEX "GroupTag_tag_idx" ON "public"."GroupTag"("tag" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Member_userId_key" ON "public"."Member"("userId" ASC);

-- CreateIndex
CREATE INDEX "Notification_timestamp_idx" ON "public"."Notification"("timestamp" ASC);

-- CreateIndex
CREATE INDEX "RagKnowledge_campaignId_idx" ON "public"."RagKnowledge"("campaignId" ASC);

-- CreateIndex
CREATE INDEX "RagKnowledge_status_idx" ON "public"."RagKnowledge"("status" ASC);

-- CreateIndex
CREATE INDEX "RagKnowledge_workspaceId_idx" ON "public"."RagKnowledge"("workspaceId" ASC);

-- CreateIndex
CREATE INDEX "RagVector_status_idx" ON "public"."RagVector"("status" ASC);

-- CreateIndex
CREATE INDEX "RagVector_workspaceId_idx" ON "public"."RagVector"("workspaceId" ASC);

-- CreateIndex
CREATE INDEX "RoleModulePermission_workspaceId_idx" ON "public"."RoleModulePermission"("workspaceId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "RoleModulePermission_workspaceId_role_moduleName_key" ON "public"."RoleModulePermission"("workspaceId" ASC, "role" ASC, "moduleName" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "public"."Session"("token" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "SystemConfig_key_key" ON "public"."SystemConfig"("key" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Tag_name_key" ON "public"."Tag"("name" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "public"."User"("email" ASC);

-- CreateIndex
CREATE INDEX "WhatsappMessage_from_idx" ON "public"."WhatsappMessage"("from" ASC);

-- CreateIndex
CREATE INDEX "WhatsappMessage_whatsappSessionId_idx" ON "public"."WhatsappMessage"("whatsappSessionId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsappMessage_wppMessageId_key" ON "public"."WhatsappMessage"("wppMessageId" ASC);

-- CreateIndex
CREATE INDEX "WhatsappSession_userId_idx" ON "public"."WhatsappSession"("userId" ASC);

-- CreateIndex
CREATE INDEX "WhatsappSessionLog_eventTimestamp_idx" ON "public"."WhatsappSessionLog"("eventTimestamp" ASC);

-- CreateIndex
CREATE INDEX "WhatsappSessionLog_whatsappSessionId_idx" ON "public"."WhatsappSessionLog"("whatsappSessionId" ASC);

-- AddForeignKey
ALTER TABLE "public"."AuditLog" ADD CONSTRAINT "AuditLog_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "public"."Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AuditLog" ADD CONSTRAINT "AuditLog_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "public"."Group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Campaign" ADD CONSTRAINT "Campaign_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Campaign" ADD CONSTRAINT "Campaign_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CampaignFieldDefinition" ADD CONSTRAINT "CampaignFieldDefinition_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "public"."Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CampaignLog" ADD CONSTRAINT "CampaignLog_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CampaignLog" ADD CONSTRAINT "CampaignLog_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "public"."Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Contact" ADD CONSTRAINT "Contact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Contact" ADD CONSTRAINT "Contact_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ContactGroup" ADD CONSTRAINT "ContactGroup_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "public"."Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ContactGroup" ADD CONSTRAINT "ContactGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "public"."Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ContactGroup" ADD CONSTRAINT "ContactGroup_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ContactTag" ADD CONSTRAINT "ContactTag_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "public"."Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ContactTag" ADD CONSTRAINT "ContactTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "public"."Tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Conversation" ADD CONSTRAINT "Conversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ConversationMessage" ADD CONSTRAINT "ConversationMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "public"."Conversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GMapExtraction" ADD CONSTRAINT "GMapExtraction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GMapLead" ADD CONSTRAINT "GMapLead_extractionId_fkey" FOREIGN KEY ("extractionId") REFERENCES "public"."GMapExtraction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Group" ADD CONSTRAINT "Group_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Group" ADD CONSTRAINT "Group_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GroupTag" ADD CONSTRAINT "GroupTag_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "public"."Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Lead" ADD CONSTRAINT "Lead_campanha_id_fkey" FOREIGN KEY ("campanha_id") REFERENCES "public"."Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Member" ADD CONSTRAINT "Member_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Member" ADD CONSTRAINT "Member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Member" ADD CONSTRAINT "Member_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Message" ADD CONSTRAINT "Message_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "public"."Lead"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RagKnowledge" ADD CONSTRAINT "RagKnowledge_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "public"."Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RagVector" ADD CONSTRAINT "RagVector_knowledgeId_fkey" FOREIGN KEY ("knowledgeId") REFERENCES "public"."RagKnowledge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."User" ADD CONSTRAINT "User_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WhatsappMessage" ADD CONSTRAINT "WhatsappMessage_whatsappSessionId_fkey" FOREIGN KEY ("whatsappSessionId") REFERENCES "public"."WhatsappSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WhatsappSession" ADD CONSTRAINT "WhatsappSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WhatsappSessionLog" ADD CONSTRAINT "WhatsappSessionLog_whatsappSessionId_fkey" FOREIGN KEY ("whatsappSessionId") REFERENCES "public"."WhatsappSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

