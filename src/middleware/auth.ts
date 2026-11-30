import { Request, Response, NextFunction } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';
import { eq } from 'drizzle-orm';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: typeof profiles.$inferSelect;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireApproved = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, req.user.uid))
      .limit(1);

    if (!profile) {
      return res.status(403).json({ error: 'Perfil não encontrado. Conclua o login primeiro.' });
    }
    const role = (profile.role || 'user').toLowerCase();
    if (profile.is_approved !== true && role !== 'admin') {
      return res.status(403).json({ error: 'Conta aguardando liberação do administrador.' });
    }
    req.profile = profile;
    next();
  } catch (error) {
    console.error('Error checking approved profile:', error);
    return res.status(500).json({ error: 'Erro ao validar permissões do usuário.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    if (!req.profile) {
      const [profile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.uid, req.user.uid))
        .limit(1);
      if (!profile) {
        return res.status(403).json({ error: 'Perfil não encontrado.' });
      }
      req.profile = profile;
    }
    if ((req.profile.role || '').toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Acesso restrito a administradores.' });
    }
    next();
  } catch (error) {
    console.error('Error checking admin role:', error);
    return res.status(500).json({ error: 'Erro ao validar permissões de administrador.' });
  }
};
