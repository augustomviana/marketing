// backend/src/routes/publicAuthRoutes.js
import express from "express";
import { resetPasswordPublic } from "../controllers/authController.js";

const router = express.Router();

// Endpoint PÚBLICO de reset de senha (NÃO exige autenticação)
router.post("/reset-password", resetPasswordPublic);

export default router;
