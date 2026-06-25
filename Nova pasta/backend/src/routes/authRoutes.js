// backend/src/routes/authRoutes.js
import express from 'express';
import { register, login, logout } from '../controllers/authController.js'; // Adicionado .js
import { authenticate } from '../middlewares/authMiddleware.js'; // Importação nomeada correta

const router = express.Router();

// Rota para registrar um novo usuário (não requer autenticação)
router.post('/register', register);
router.post('/signup', register); // Adicionada rota /signup que chama o mesmo controller de registro

// Rota para login de usuário (não requer autenticação)
router.post('/login', login);

// Rota para logout (requer autenticação - adiciona o middleware aqui)
router.post('/logout', authenticate, logout); // Usando o nome correto do middleware

export default router; // Exporta o router
