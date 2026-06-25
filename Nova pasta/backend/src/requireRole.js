// src/middlewares/requireRole.js

export default function requireRole(requiredRole) {
  return (req, res, next) => {
    try {
      if (!req.user || !req.user.role) {
        console.warn('❌ requireRole: No user or role in request.');
        return res.status(403).json({ message: 'Access denied. No role found.' });
      }

      if (req.user.role !== requiredRole) {
        console.warn(`❌ requireRole: User role "${req.user.role}" does not match required "${requiredRole}".`);
        return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
      }

      console.debug(`✅ requireRole: Access granted for role "${req.user.role}".`);
      next();
    } catch (error) {
      console.error('🔥 Error in requireRole middleware:', error);
      res.status(500).json({ message: 'Internal server error in role check.' });
    }
  };
}

