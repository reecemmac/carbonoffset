import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { requireRole, requireCompanyAccess } from "./middleware/rbac";
import { auditService } from "./services/auditService";
import { registryService } from "./services/registryService";
import { certificateService } from "./services/certificateService";
import { insertOrderSchema, insertCompanySchema, insertProjectSchema, insertCreditLotSchema, UserRole } from "@shared/schema";
import { z } from "zod";
import { fromZodError } from "zod-validation-error";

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

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const companies = await storage.getCompaniesByUserId(userId);
      
      // Ensure we have company data with roles
      const currentCompany = companies.length > 0 ? companies[0] : null;
      
      res.json({ 
        ...user, 
        companies,
        currentCompany, // Default to first company with role
      });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Companies & Users (ADMIN only)
  app.post('/api/companies', isAuthenticated, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const validation = insertCompanySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const company = await storage.createCompany(validation.data);
      
      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'CREATE_COMPANY',
        entityType: 'company',
        entityId: company.id,
        payloadJson: validation.data,
      });

      res.status(201).json(company);
    } catch (error) {
      console.error("Error creating company:", error);
      res.status(500).json({ message: "Failed to create company" });
    }
  });

  app.post('/api/users', isAuthenticated, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { userId, companyId, role, mfaSecret } = req.body;
      
      if (!Object.values(UserRole).includes(role)) {
        return res.status(400).json({ message: "Invalid role" });
      }

      const companyUser = await storage.createCompanyUser({
        userId,
        companyId,
        role,
        mfaSecret,
      });

      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'ASSIGN_USER_ROLE',
        entityType: 'company_user',
        entityId: companyUser.id,
        payloadJson: { userId, companyId, role },
      });

      res.status(201).json(companyUser);
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  // Catalog & Inventory (OPS/ADMIN)
  app.get('/api/projects', isAuthenticated, requireRole(['OPS', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post('/api/projects', isAuthenticated, requireRole(['OPS', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const validation = insertProjectSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const project = await storage.createProject(validation.data);

      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'CREATE_PROJECT',
        entityType: 'project',
        entityId: project.id,
        payloadJson: validation.data,
      });

      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.get('/api/credit-lots', isAuthenticated, requireRole(['OPS', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const creditLots = await storage.getCreditLots();
      res.json(creditLots);
    } catch (error) {
      console.error("Error fetching credit lots:", error);
      res.status(500).json({ message: "Failed to fetch credit lots" });
    }
  });

  app.post('/api/credit-lots', isAuthenticated, requireRole(['OPS', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const validation = insertCreditLotSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const creditLot = await storage.createCreditLot(validation.data);

      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'CREATE_CREDIT_LOT',
        entityType: 'credit_lot',
        entityId: creditLot.id,
        payloadJson: validation.data,
      });

      res.status(201).json(creditLot);
    } catch (error) {
      console.error("Error creating credit lot:", error);
      res.status(500).json({ message: "Failed to create credit lot" });
    }
  });

  app.get('/api/inventory/summary', isAuthenticated, requireRole(['OPS', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const reconciliation = await storage.getDailyReconciliation();
      
      const summary = reconciliation.reduce((acc, lot) => {
        acc.total += lot.qtyTotal;
        acc.locked += lot.qtyLocked;
        acc.retired += lot.qtyRetired;
        acc.available += lot.qtyFree;
        return acc;
      }, { total: 0, locked: 0, retired: 0, available: 0 });

      res.json(summary);
    } catch (error) {
      console.error("Error fetching inventory summary:", error);
      res.status(500).json({ message: "Failed to fetch inventory summary" });
    }
  });

  // Orders (CFO)
  app.post('/api/orders', isAuthenticated, requireRole('CFO'), requireCompanyAccess, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const validation = insertOrderSchema.safeParse({
        ...req.body,
        companyId: req.user.companyId,
        createdBy: req.user.claims.sub,
        pricePerT: "170.00", // Fixed price for pilot
      });

      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const order = await storage.createOrder(validation.data);

      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'CREATE_ORDER',
        entityType: 'order',
        entityId: order.id,
        payloadJson: validation.data,
      });

      res.status(201).json(order);
    } catch (error) {
      console.error("Error creating order:", error);
      res.status(500).json({ message: "Failed to create order" });
    }
  });

  app.post('/api/orders/:id/pay', isAuthenticated, requireRole('CFO'), requireCompanyAccess, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const order = await storage.getOrder(id);

      if (!order || order.companyId !== req.user.companyId) {
        return res.status(404).json({ message: "Order not found" });
      }

      if (order.status !== 'PENDING_PAYMENT') {
        return res.status(400).json({ message: "Order is not pending payment" });
      }

      await storage.updateOrderStatus(id, 'PAID');

      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'PAYMENT_CONFIRMED',
        entityType: 'order',
        entityId: id,
        payloadJson: { previousStatus: order.status, newStatus: 'PAID' },
      });

      res.json({ message: "Payment confirmed" });
    } catch (error) {
      console.error("Error confirming payment:", error);
      res.status(500).json({ message: "Failed to confirm payment" });
    }
  });

  app.get('/api/orders/:id', isAuthenticated, requireCompanyAccess, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const orderDetails = await storage.getOrderWithDetails(id);

      if (!orderDetails || orderDetails.order.companyId !== req.user.companyId) {
        return res.status(404).json({ message: "Order not found" });
      }

      res.json(orderDetails);
    } catch (error) {
      console.error("Error fetching order:", error);
      res.status(500).json({ message: "Failed to fetch order" });
    }
  });

  // Allocation & Retirement (OPS)
  app.post('/api/orders/:id/allocate', isAuthenticated, requireRole('OPS'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const { allocations } = req.body;

      const order = await storage.getOrder(id);
      if (!order || order.status !== 'PAID') {
        return res.status(400).json({ message: "Order not ready for allocation" });
      }

      // Create allocations and update lot quantities
      for (const alloc of allocations) {
        await storage.createAllocation({
          orderId: id,
          creditLotId: alloc.creditLotId,
          qtyAllocated: alloc.qtyAllocated,
          serialsJson: alloc.serialsJson,
        });

        const lot = await storage.getCreditLot(alloc.creditLotId);
        if (lot) {
          await storage.updateCreditLotQuantities(
            alloc.creditLotId,
            lot.qtyLocked + alloc.qtyAllocated,
            lot.qtyRetired
          );
        }
      }

      await storage.updateOrderStatus(id, 'ALLOCATED');

      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'ALLOCATE_CREDITS',
        entityType: 'order',
        entityId: id,
        payloadJson: { allocations },
      });

      res.json({ message: "Credits allocated successfully" });
    } catch (error) {
      console.error("Error allocating credits:", error);
      res.status(500).json({ message: "Failed to allocate credits" });
    }
  });

  app.post('/api/orders/:id/retirement/request', isAuthenticated, requireRole('OPS'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      
      const order = await storage.getOrder(id);
      if (!order || order.status !== 'ALLOCATED') {
        return res.status(400).json({ message: "Order not ready for retirement" });
      }

      const retirement = await storage.createRetirement({
        orderId: id,
        retirementStatus: 'AWAITING_APPROVAL',
      });

      await storage.updateOrderStatus(id, 'RETIREMENT_IN_PROGRESS');

      await auditService.log({
        actorUserId: req.user.claims.sub,
        action: 'REQUEST_RETIREMENT',
        entityType: 'retirement',
        entityId: retirement.id,
        payloadJson: { orderId: id },
      });

      res.status(201).json(retirement);
    } catch (error) {
      console.error("Error requesting retirement:", error);
      res.status(500).json({ message: "Failed to request retirement" });
    }
  });

  app.post('/api/retirements/:id/approve', isAuthenticated, requireRole('OPS'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const approverId = req.user.claims.sub;

      const retirement = await storage.getRetirement(id);
      if (!retirement || retirement.retirementStatus !== 'AWAITING_APPROVAL') {
        return res.status(400).json({ message: "Retirement not ready for approval" });
      }

      await storage.approveRetirement(id, approverId, false);

      await auditService.log({
        actorUserId: approverId,
        action: 'FIRST_APPROVAL',
        entityType: 'retirement',
        entityId: id,
        payloadJson: { approverId },
      });

      res.json({ message: "First approval recorded" });
    } catch (error) {
      console.error("Error approving retirement:", error);
      res.status(500).json({ message: "Failed to approve retirement" });
    }
  });

  app.post('/api/retirements/:id/approve-second', isAuthenticated, requireRole('OPS'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const approverId = req.user.claims.sub;

      const retirement = await storage.getRetirement(id);
      if (!retirement || !retirement.approverOne || retirement.approverOne === approverId) {
        return res.status(400).json({ message: "Invalid second approval attempt" });
      }

      await storage.approveRetirement(id, approverId, true);

      // Enqueue retirement job
      await registryService.enqueueRetirement(id);

      await auditService.log({
        actorUserId: approverId,
        action: 'SECOND_APPROVAL',
        entityType: 'retirement',
        entityId: id,
        payloadJson: { approverId, enqueuedForRegistry: true },
      });

      res.json({ message: "Second approval recorded, retirement job enqueued" });
    } catch (error) {
      console.error("Error approving retirement:", error);
      res.status(500).json({ message: "Failed to approve retirement" });
    }
  });

  // Worker hooks
  app.post('/api/worker/registry/retire', async (req: Request, res: Response) => {
    try {
      const { retirementId } = req.body;
      
      const retirement = await storage.getRetirement(retirementId);
      if (!retirement) {
        return res.status(404).json({ message: "Retirement not found" });
      }

      await storage.updateRetirementStatus(retirementId, 'SENT_TO_REGISTRY');

      // Mock registry call
      const registryResult = await registryService.retireCredits(retirement);

      if (registryResult.success) {
        await storage.updateRetirementStatus(retirementId, 'CONFIRMED', {
          coasReference: registryResult.coasReference,
          retiredAt: new Date(),
        });

        // Move quantities from locked to retired
        const allocations = await storage.getAllocationsByOrder(retirement.orderId);
        for (const allocation of allocations) {
          const lot = await storage.getCreditLot(allocation.creditLotId);
          if (lot) {
            await storage.updateCreditLotQuantities(
              allocation.creditLotId,
              lot.qtyLocked - allocation.qtyAllocated,
              lot.qtyRetired + allocation.qtyAllocated
            );
          }
        }

        // Generate certificate
        await certificateService.generateCertificate(retirement.orderId);

        await storage.updateOrderStatus(retirement.orderId, 'COMPLETED');

        await auditService.log({
          action: 'RETIREMENT_CONFIRMED',
          entityType: 'retirement',
          entityId: retirementId,
          payloadJson: registryResult,
        });

        res.json({ success: true, coasReference: registryResult.coasReference });
      } else {
        await storage.updateRetirementStatus(retirementId, 'FAILED', {
          failureReason: registryResult.error,
        });

        await auditService.log({
          action: 'RETIREMENT_FAILED',
          entityType: 'retirement',
          entityId: retirementId,
          payloadJson: { error: registryResult.error },
        });

        res.status(500).json({ success: false, error: registryResult.error });
      }
    } catch (error) {
      console.error("Error processing retirement:", error);
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  });

  // Certificates (CFO)
  app.get('/api/certificates/:orderId', isAuthenticated, requireRole('CFO'), requireCompanyAccess, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { orderId } = req.params;
      
      const order = await storage.getOrder(orderId);
      if (!order || order.companyId !== req.user.companyId) {
        return res.status(404).json({ message: "Order not found" });
      }

      const certificate = await storage.getCertificateByOrderId(orderId);
      if (!certificate) {
        return res.status(404).json({ message: "Certificate not found" });
      }

      // Stream PDF file
      res.redirect(certificate.pdfUrl);
    } catch (error) {
      console.error("Error fetching certificate:", error);
      res.status(500).json({ message: "Failed to fetch certificate" });
    }
  });

  app.get('/api/verify/:orderId', async (req: Request, res: Response) => {
    try {
      const { orderId } = req.params;
      
      const certificate = await storage.getCertificateByOrderId(orderId);
      if (!certificate) {
        return res.status(404).json({ message: "Certificate not found" });
      }

      res.json({
        orderId,
        sha256Hash: certificate.sha256Hash,
        issuedAt: certificate.issuedAt,
        verified: true,
      });
    } catch (error) {
      console.error("Error verifying certificate:", error);
      res.status(500).json({ message: "Failed to verify certificate" });
    }
  });

  // Audit & Recon (ADMIN/OPS)
  app.get('/api/audit', isAuthenticated, requireRole(['ADMIN', 'OPS']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { entityType, entityId } = req.query as { entityType?: string; entityId?: string };
      const auditLogs = await storage.getAuditLogs(entityType, entityId);
      res.json(auditLogs);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      res.status(500).json({ message: "Failed to fetch audit logs" });
    }
  });

  app.get('/api/reconciliation/daily', isAuthenticated, requireRole(['ADMIN', 'OPS']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const reconciliation = await storage.getDailyReconciliation();
      res.json(reconciliation);
    } catch (error) {
      console.error("Error fetching reconciliation:", error);
      res.status(500).json({ message: "Failed to fetch reconciliation" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
