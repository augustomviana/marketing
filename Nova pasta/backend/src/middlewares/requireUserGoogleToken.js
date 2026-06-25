//backend/src/middlewares/requireUserGoogleToken.js

import { prisma } from '../prisma.js';
export async function requireUserGoogleToken(req,res,next){
  const tok = await prisma.googleOAuthToken.findFirst({ where:{ provider:'google', userId:req.user.id }});
  if(!tok) return res.status(403).json({ error:'google_not_connected' });
  req.googleToken = tok; next();
}
