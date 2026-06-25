//backend/src/routes/llmRoutes.js

import express from "express";
import { sendInitialMessageLLM } from "../controllers/llmController.js";
const router = express.Router();

// Rota protegida, adicione autenticação se necessário
router.post("/send-initial-message", sendInitialMessageLLM);

export default router;