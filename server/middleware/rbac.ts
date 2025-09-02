import { Request, Response, NextFunction } from "express";
import { storage } from "../storage";

interface AuthenticatedRequest extends Request {
  user: {
    claims: {
      sub: string;
      email: string;
    };
    companyId?: string;
    role?: string;
  };
}

const DISABLE_AUTH = ['true', '1'].includes(String(process.env.DISABLE_AUTH || '').trim().toLowerCase());

async function ensureDevContext(req: Request, desiredRole: string) {
  // Ensure predictable dev user shape
  const r = req as any as AuthenticatedRequest;
  if (!r.user) {
    (req as any).user = { claims: { sub: 'dev-user', email: 'dev@example.com' } } as any;
  }
  const userId = r.user.claims.sub || 'dev-user';

  // Ensure user has at least one company
  let companies = await storage.getCompaniesByUserId(userId);
  if (companies.length === 0) {
    const company = await storage.createCompany({
      name: 'Dev Company',
      regNumber: 'DEV-REG',
      vatNumber: 'DEV-VAT',
      kycStatus: 'APPROVED',
    });
    // Assign only non-admin roles by default to respect single-ADMIN constraint
    for (const role of ['OPS','CFO'] as const) {
      await storage.createCompanyUser({ userId, companyId: company.id, role });
    }
    // Create ADMIN only if explicitly needed and none exists yet
    if (desiredRole === 'ADMIN') {
      const hasAdmin = await storage.hasAnyAdmin();
      if (!hasAdmin) {
        await storage.createCompanyUser({ userId, companyId: company.id, role: 'ADMIN' });
      }
    }
    // Refetch to include roles in the result type
    companies = await storage.getCompaniesByUserId(userId);
  }

  const companyId = companies[0].id;
  // Ensure user has desired role in the first company
  const existing = await storage.getCompanyUser(userId, companyId);
  if (!existing || existing.role !== desiredRole) {
    // Best-effort: ensure role; avoid creating ADMIN if one already exists elsewhere
    if (desiredRole === 'ADMIN') {
      const hasAdmin = await storage.hasAnyAdmin();
      if (!hasAdmin) {
        await storage.createCompanyUser({ userId, companyId, role: 'ADMIN' });
      }
    } else {
      await storage.createCompanyUser({ userId, companyId, role: desiredRole as any });
    }
  }
  (req as any).user.companyId = companyId;
  (req as any).user.role = desiredRole;
}

export function requireRole(allowedRoles: string | string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (DISABLE_AUTH) {
        const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
        const desiredRole = roles[0];
        await ensureDevContext(req, desiredRole);
        return next();
      }
      const r = req as any as AuthenticatedRequest;
      if (!r.user?.claims?.sub) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const userId = r.user.claims.sub;
      
      // For multi-role endpoints, get user's companies and check roles
      const companies = await storage.getCompaniesByUserId(userId);
      
      if (companies.length === 0) {
        return res.status(403).json({ message: "No company access" });
      }

      // Use first company for now (in production, would handle company selection)
      const companyId = companies[0].id;
      const companyUser = await storage.getCompanyUser(userId, companyId);
      
      if (!companyUser) {
        return res.status(403).json({ message: "No role assigned" });
      }

      const userRole = companyUser.role;
      const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
      
      if (!roles.includes(userRole)) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      // Add company context to request
      (req as any).user.companyId = companyId;
      (req as any).user.role = userRole;
      
      next();
    } catch (error) {
      console.error("Error checking role:", error);
      res.status(500).json({ message: "Authorization error" });
    }
  };
}

export function requireCompanyAccess(req: Request, res: Response, next: NextFunction) {
  if (DISABLE_AUTH) {
    // If RBAC is bypassed, ensure a dev company context exists to avoid downstream nulls
    ensureDevContext(req, ((req as any).user?.role as string) || 'ADMIN')
      .then(() => next())
      .catch((err) => {
        console.error('Error ensuring dev company context:', err);
        res.status(500).json({ message: 'Authorization error' });
      });
    return;
  }
  const r = req as any as AuthenticatedRequest;
  if (!r.user?.claims?.sub) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  if (!r.user.companyId) {
    return res.status(403).json({ message: "Company access required" });
  }
  next();
}
