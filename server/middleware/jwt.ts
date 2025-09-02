import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { storage } from '../storage';

interface JwtPayload {
  userId: string;
  email?: string;
  iat?: number;
  exp?: number;
}

export async function jwtAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // In development mode, if auth is disabled, inject a predictable dev user
      // into every request so the frontend (which doesn't send a JWT) behaves
      // as if an authenticated user is present. This mirrors the logic used
      // in the /api/auth/user endpoint.
      const disableAuth = String(process.env.DISABLE_AUTH || '').trim().toLowerCase();
      // If the developer has explicitly signed out in the browser, the client
      // will have the DEV_SIGNED_OUT cookie set. In that case, do not inject
      // the dev user so the UI can reflect a logged-out state.
      const cookieHeader = String(req.headers.cookie || '');
      const cookies = Object.fromEntries(cookieHeader.split(';').filter(Boolean).map(c => {
        const [k, ...v] = c.trim().split('=');
        return [k, decodeURIComponent(v.join('='))];
      }));

      if (disableAuth === 'true' || disableAuth === '1') {
        if (cookies['DEV_SIGNED_OUT'] === '1') {
          return next();
        }
        const devUserId = 'dev-user';
        // Ensure dev user exists (idempotent)
        try {
          await storage.upsertUser({ id: devUserId, email: 'dev@example.com', firstName: 'Dev', lastName: 'User' });
        } catch (err) {
          // ignore upsert errors in dev
        }
        const companies = await storage.getCompaniesByUserId(devUserId);
        const currentCompany = companies.length > 0 ? companies[0] : null;
        (req as any).user = {
          claims: { sub: devUserId, email: 'dev@example.com' },
          companyId: currentCompany?.id || null,
          role: currentCompany?.role || null,
        };
        return next();
      }
      return next();
    }
    const token = authHeader.slice('Bearer '.length);
    const secret = process.env.JWT_SECRET || 'default_secret';
    const decoded = jwt.verify(token, secret) as JwtPayload;

    // Fetch user's companies to get current company and role
    const companies = await storage.getCompaniesByUserId(decoded.userId);
    const currentCompany = companies.length > 0 ? companies[0] : null;

    (req as any).user = {
      claims: {
        sub: decoded.userId,
        email: decoded.email || '',
      },
      companyId: currentCompany?.id || null,
      role: currentCompany?.role || null,
    };
  } catch (_err) {
    // Ignore invalid tokens and continue without user context
  }
  next();
}
