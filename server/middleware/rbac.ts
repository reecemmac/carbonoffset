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

export function requireRole(allowedRoles: string | string[]) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.user.claims.sub;
      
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
      req.user.companyId = companyId;
      req.user.role = userRole;
      
      next();
    } catch (error) {
      console.error("Error checking role:", error);
      res.status(500).json({ message: "Authorization error" });
    }
  };
}

export function requireCompanyAccess(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user.companyId) {
    return res.status(403).json({ message: "Company access required" });
  }
  next();
}
