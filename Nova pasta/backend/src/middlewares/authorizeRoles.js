// backend/src/middlewares/authorizeRoles.js

/**
 * Middleware para controle de acesso baseado em roles.
 * Recebe um array de roles permitidas e permite acesso somente
 * se o usuário autenticado possuir uma role válida.
 */

export function authorizeRoles(allowedRoles = []) {
  return (req, res, next) => {
    const userRole = req.user?.role;

    if (!userRole || !allowedRoles.includes(userRole)) {
      return res.status(403).json({ error: "Acesso negado: permissão insuficiente." });
    }

    next();
  };
}
