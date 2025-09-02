import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { requireRole, requireCompanyAccess } from "./middleware/rbac";
import { auditService } from "./services/auditService";
import { registryService } from "./services/registryService";
import { certificateService } from "./services/certificateService";
import { insertOrderSchema, insertCompanySchema, insertProjectSchema, insertCreditLotSchema, UserRole } from "@shared/schema";
import { z } from "zod";
import { fromZodError } from "zod-validation-error";
import * as bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { jwtAuth } from './middleware/jwt';

// Helper to wrap async middleware
const asyncHandler = (fn: (req: Request, res: Response, next: (err?: any) => void) => Promise<void>) => 
  (req: Request, res: Response, next: (err?: any) => void) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// Helper to consistently access the augmented user in dev/prod
function auth(req: Request) {
  return (req as any).user as {
    claims: { sub: string; email: string };
    companyId?: string;
    role?: string;
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  // await setupAuth(app);
  app.use(asyncHandler(jwtAuth));

  // Auth routes - JWT based
  app.post('/api/logout', (req, res) => {
    // For JWT-based auth, logout is simply removing the token from client-side
    // We don't need to do anything server-side except confirm the logout
    try {
      const disableAuth = String(process.env.DISABLE_AUTH || '').trim().toLowerCase();
      if (disableAuth === 'true' || disableAuth === '1') {
  // In dev, set a cookie so the server knows the developer intentionally signed out
  // and should not auto-inject a dev user on subsequent requests.
  res.cookie('DEV_SIGNED_OUT', '1', { httpOnly: false, sameSite: 'lax' });
      }
    } catch (err) {
      // ignore cookie errors
    }
    res.json({ message: 'Logged out successfully' });
  });

  // Lightweight debug endpoint to inspect auth bypass state in dev
  app.get('/api/dev/info', async (_req, res) => {
    const raw = process.env.DISABLE_AUTH;
    const normalized = String(raw || '').trim().toLowerCase();
    res.json({ DISABLE_AUTH_raw: raw, DISABLE_AUTH_normalized: normalized });
  });

  app.get('/api/auth/user', async (req, res) => {
    try {
      // In development, if auth is disabled and no JWT is present,
      // establish a predictable dev context so the client can load.
      const disableAuth = String(process.env.DISABLE_AUTH || '').trim().toLowerCase();
      if (disableAuth === 'true' || disableAuth === '1') {
        // If developer explicitly signed out, respect that and do not auto-login
        const cookieHeader = String(req.headers.cookie || '');
        const cookies = Object.fromEntries(cookieHeader.split(';').filter(Boolean).map(c => {
          const [k, ...v] = c.trim().split('=');
          return [k, decodeURIComponent(v.join('='))];
        }));
        if (cookies['DEV_SIGNED_OUT'] === '1') {
          return res.status(401).json({ message: 'Unauthorized' });
        }
        const current = (req as any).user;
        const currentSub = current?.claims?.sub as string | undefined;
        let needsDevSeed = !currentSub;
        if (currentSub) {
          const existing = await storage.getUser(currentSub);
          if (!existing) {
            needsDevSeed = true;
          }
        }
        if (needsDevSeed) {
          const devUserId = 'dev-user';
          // Ensure dev user exists
          await storage.upsertUser({
            id: devUserId,
            email: 'dev@example.com',
            firstName: 'Dev',
            lastName: 'User',
          });

          // Ensure at least one company and non-admin roles
          let companies = await storage.getCompaniesByUserId(devUserId);
          if (companies.length === 0) {
            const company = await storage.createCompany({
              name: 'Dev Company',
              regNumber: 'DEV-REG',
              vatNumber: 'DEV-VAT',
              kycStatus: 'APPROVED',
            });
            for (const role of ['OPS', 'CFO'] as const) {
              await storage.createCompanyUser({ userId: devUserId, companyId: company.id, role });
            }
            companies = await storage.getCompaniesByUserId(devUserId);
          }

          (req as any).user = {
            claims: { sub: devUserId, email: 'dev@example.com' },
            companyId: companies[0]?.id,
            role: companies[0]?.role,
          };
        }
      }

      const u = (req as any).user;
      if (!u?.claims?.sub) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      const userId = u.claims.sub;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      const companies = await storage.getCompaniesByUserId(userId);
      const currentCompany = companies.length > 0 ? companies[0] : null;
      const needsBootstrap = companies.length === 0 || !currentCompany?.vatNumber;

      // Prevent caching of auth state
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      return res.json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        companies,
        currentCompany,
        needsBootstrap,
      });
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({ message: 'Failed to fetch user' });
    }
  });

  // First-time bootstrap: create company and link current user as CFO
  // app.post('/api/auth/bootstrap', isAuthenticated, async (req, res) => {
  //   try {
  //     const userId = auth(req).claims.sub;
  //     const existingCompanies = await storage.getCompaniesByUserId(userId);
  //     if (existingCompanies.length > 0) {
  //       return res.status(400).json({ message: 'User already associated with a company' });
  //     }

  //     const bootstrapSchema = z.object({
  //       name: z.string().min(1, 'Company name is required'),
  //       vatNumber: z.string().min(1, 'VAT/Tax number is required'),
  //       regNumber: z.string().optional(),
  //     });
  //     const parsed = bootstrapSchema.safeParse(req.body);
  //     if (!parsed.success) {
  //       return res.status(400).json({ message: fromZodError(parsed.error).toString() });
  //     }

  //     const company = await storage.createCompany({
  //       name: parsed.data.name,
  //       regNumber: parsed.data.regNumber,
  //       vatNumber: parsed.data.vatNumber,
  //       kycStatus: 'PENDING',
  //     });

  //     // Default role for normal users is CFO in this app's model
  //     await storage.createCompanyUser({ userId, companyId: company.id, role: 'CFO' });

  //     await auditService.log({
  //       actorUserId: userId,
  //       action: 'BOOTSTRAP_COMPANY',
  //       entityType: 'company',
  //       entityId: company.id,
  //       payloadJson: { ...parsed.data },
  //     });

  //     res.status(201).json({ company });
  //   } catch (error) {
  //     console.error('Error bootstrapping user/company:', error);
  //     res.status(500).json({ message: error?.message || 'Failed to bootstrap account' });
  //   }
  // });

  // Companies & Users (ADMIN only)
  app.post('/api/companies', async (req, res) => {
    try {
      const validation = insertCompanySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const company = await storage.createCompany(validation.data);
      
      await auditService.log({
        actorUserId: auth(req).claims.sub,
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

  app.post('/api/users', async (req, res) => {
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
        actorUserId: auth(req).claims.sub,
        action: 'ASSIGN_USER_ROLE',
        entityType: 'company_user',
        entityId: companyUser.id,
        payloadJson: { userId, companyId, role },
      });

      res.status(201).json(companyUser);
    } catch (error: any) {
      const msg = typeof error?.message === 'string' ? error.message : 'Failed to create user';
      // Surface single-ADMIN enforcement clearly as 400
      if (msg.includes('Only one ADMIN')) {
        return res.status(400).json({ message: msg });
      }
      console.error("Error creating user:", error);
      res.status(500).json({ message: msg });
    }
  });

  // Catalog & Inventory (OPS/ADMIN)
  app.get('/api/projects', async (req, res) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post('/api/projects', async (req, res) => {
    try {
      const validation = insertProjectSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const project = await storage.createProject(validation.data);

      await auditService.log({
        actorUserId: auth(req).claims.sub,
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

  app.get('/api/credit-lots', async (req, res) => {
    try {
      const creditLots = await storage.getCreditLots();
      res.json(creditLots);
    } catch (error) {
      console.error("Error fetching credit lots:", error);
      res.status(500).json({ message: "Failed to fetch credit lots" });
    }
  });

  app.post('/api/credit-lots', async (req, res) => {
    try {
      const validation = insertCreditLotSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const creditLot = await storage.createCreditLot(validation.data);

      await auditService.log({
        actorUserId: auth(req).claims.sub,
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

  app.get('/api/inventory/summary', async (req, res) => {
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
  app.get('/api/orders', requireCompanyAccess, async (req, res) => {
    try {
      const companyId = auth(req).companyId!;
      const statusQ = (req.query.status as string | undefined)?.toUpperCase();
      if (statusQ) {
        const companyOrders = await storage.getOrdersByCompanyAndStatus(companyId, statusQ);
        return res.json(companyOrders);
      }
      const companyOrders = await storage.getOrdersByCompany(companyId);
      res.json(companyOrders);
    } catch (error) {
      console.error('Error fetching orders:', error);
      res.status(500).json({ message: 'Failed to fetch orders' });
    }
  });
  app.post('/api/orders', requireCompanyAccess, async (req, res) => {
    try {
      const qtyTonnes = Number(req.body?.qtyTonnes ?? 0);
      if (!Number.isFinite(qtyTonnes) || qtyTonnes < 1) {
        return res.status(400).json({ message: 'Quantity must be at least 1 tonne' });
      }

      // Pricing inputs (keep aligned with client UI)
      const pricePerT = 170.0;
      const platformFeeRate = 0.02;
      const processingFeeFixed = 250.0;
      const vatRatePct = Number(
        process.env.VAT_RATE_PERCENT ?? process.env.VITE_VAT_RATE_PERCENT ?? '15.5'
      );
      const vatRate = isNaN(vatRatePct) ? 0.155 : vatRatePct / 100;

      // Calculations
      const creditCost = qtyTonnes * pricePerT;
      const platformFee = creditCost * platformFeeRate;
      const processingFee = processingFeeFixed;
      const subtotal = creditCost + platformFee + processingFee;
      const vatAmount = subtotal * vatRate;
      const totalAmount = subtotal + vatAmount;

      const toMoney = (n: number) => n.toFixed(2);
      const toPct = (n: number) => n.toFixed(2);

      const validation = insertOrderSchema.safeParse({
        ...req.body,
        qtyTonnes,
        companyId: auth(req).companyId,
        createdBy: auth(req).claims.sub,
        pricePerT: toMoney(pricePerT),
        platformFee: toMoney(platformFee),
        processingFee: toMoney(processingFee),
        subtotal: toMoney(subtotal),
        vatRatePct: toPct(vatRatePct),
        vatAmount: toMoney(vatAmount),
        totalAmount: toMoney(totalAmount),
      });

      if (!validation.success) {
        return res.status(400).json({ message: fromZodError(validation.error).toString() });
      }

      const order = await storage.createOrder(validation.data);

      await auditService.log({
        actorUserId: auth(req).claims.sub,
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

  // Market prices - placeholder endpoint for JSE / exchange-sourced carbon prices
  app.get('/api/market/prices', async (_req, res) => {
    try {
      // NOTE: illustrative values. Replace with live JSE/exchange integration in production.
      const sample = {
        source: 'JSE (illustrative)',
        timestamp: new Date().toISOString(),
        prices: [
          { instrument: 'COAS Credit', priceZARPerTonne: 170.0, vintage: '2021', registry: 'VCS' },
          { instrument: 'COAS Credit', priceZARPerTonne: 180.0, vintage: '2022', registry: 'Gold Standard' }
        ],
      };
      res.json(sample);
    } catch (error) {
      console.error('Error fetching market prices placeholder:', error);
      res.status(500).json({ message: 'Failed to fetch market prices' });
    }
  });

  app.post('/api/orders/:id/pay', requireCompanyAccess, async (req, res) => {
    try {
      const { id } = req.params;
      const order = await storage.getOrder(id);

      if (!order || order.companyId !== auth(req).companyId) {
        return res.status(404).json({ message: "Order not found" });
      }

      if (order.status !== 'PENDING_PAYMENT') {
        return res.status(400).json({ message: "Order is not pending payment" });
      }

      await storage.updateOrderStatus(id, 'PAID');

      await auditService.log({
        actorUserId: auth(req).claims.sub,
        action: 'PAYMENT_CONFIRMED',
        entityType: 'order',
        entityId: id,
        payloadJson: { previousStatus: order.status, newStatus: 'PAID' },
      });

      // ---- Auto-allocation + retirement workflow (system agent) ----
      // Try to allocate available credit lots immediately and enqueue retirement.
      try {
        const qtyNeeded = order.qtyTonnes;
        let remaining = qtyNeeded;
        const allocations: any[] = [];

        const availableLots = await storage.getAvailableCreditLots();
        for (const lot of availableLots) {
          if (remaining <= 0) break;
          const free = Number(lot.qtyTotal) - Number(lot.qtyLocked) - Number(lot.qtyRetired);
          if (free <= 0) continue;
          const take = Math.min(free, remaining);

          // For dev: generate a simple serials range for this allocation
          const serialStart = lot.serialStart || 'SER-UNKNOWN';
          // naive end calculation (this assumes contiguous batches)
          const serialsJson = [{ start: serialStart, end: serialStart }];

          await storage.createAllocation({
            orderId: id,
            creditLotId: lot.id,
            qtyAllocated: take,
            serialsJson,
          });

          await storage.updateCreditLotQuantities(lot.id, Number(lot.qtyLocked) + take, Number(lot.qtyRetired));

          allocations.push({ creditLotId: lot.id, qtyAllocated: take, serialsJson });
          remaining -= take;
        }

        if (remaining > 0) {
          console.warn('Auto-allocation: not enough available credits to fully satisfy order', { orderId: id, remaining });
        }

        if (allocations.length > 0) {
          await storage.updateOrderStatus(id, 'ALLOCATED');

          await auditService.log({
            actorUserId: auth(req).claims.sub,
            action: 'AUTO_ALLOCATE',
            entityType: 'order',
            entityId: id,
            payloadJson: { allocations },
          });

          // Create a retirement record and enqueue retirement processing as system agent
          const retirement = await storage.createRetirement({ orderId: id, retirementStatus: 'AWAITING_APPROVAL' });
          await storage.updateOrderStatus(id, 'RETIREMENT_IN_PROGRESS');
          await auditService.log({ action: 'AUTO_CREATE_RETIREMENT', entityType: 'retirement', entityId: retirement.id, payloadJson: { orderId: id } });

          // Enqueue retirement processing (this calls the worker hook to call registry)
          await registryService.enqueueRetirement(retirement.id);
        }
      } catch (allocErr) {
        console.error('Error during auto-allocation/retirement after payment:', allocErr);
      }

      res.json({ message: "Payment confirmed" });
    } catch (error) {
      console.error("Error confirming payment:", error);
      res.status(500).json({ message: "Failed to confirm payment" });
    }
  });

  // Orders filtered by status (place before :id to avoid treating status as UUID)
  app.get('/api/orders/status/:status', requireCompanyAccess, async (req, res) => {
    try {
      const companyId = auth(req).companyId!;
      const status = String(req.params.status || '').toUpperCase();
      const companyOrders = await storage.getOrdersByCompanyAndStatus(companyId, status);
      res.json(companyOrders);
    } catch (error) {
      console.error('Error fetching orders by status:', error);
      res.status(500).json({ message: 'Failed to fetch orders by status' });
    }
  });

  app.get('/api/orders/:id', requireCompanyAccess, async (req, res) => {
    try {
      const { id } = req.params;
      // Guard: ensure id is a UUID to avoid DB errors when strings like "PAID" are passed
      const isUuid = z.string().uuid().safeParse(id).success;
      if (!isUuid) {
        return res.status(400).json({
          message: 'Invalid order id. Use /api/orders?status=PAID or /api/orders/status/PAID for status filtering.',
        });
      }
      const orderDetails = await storage.getOrderWithDetails(id);

      if (!orderDetails || orderDetails.order.companyId !== auth(req).companyId) {
        return res.status(404).json({ message: "Order not found" });
      }

      res.json(orderDetails);
    } catch (error) {
      console.error("Error fetching order:", error);
      res.status(500).json({ message: "Failed to fetch order" });
    }
  });

  // Allocation & Retirement (OPS)
  app.post('/api/orders/:id/allocate', async (req, res) => {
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
        actorUserId: auth(req).claims.sub,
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

  app.post('/api/orders/:id/retirement/request', async (req, res) => {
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
        actorUserId: auth(req).claims.sub,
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

  app.post('/api/retirements/:id/approve', async (req, res) => {
    try {
      const { id } = req.params;
      const approverId = auth(req).claims.sub;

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

  app.post('/api/retirements/:id/approve-second', async (req, res) => {
    try {
      const { id } = req.params;
      const approverId = auth(req).claims.sub;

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

        // Generate SARS-ready audit pack (PDF) and log path
        try {
          const auditPackUrl = await certificateService.generateAuditPack(retirement.orderId);
          await auditService.log({ action: 'AUDIT_PACK_ATTACHED', entityType: 'order', entityId: retirement.orderId, payloadJson: { auditPackUrl } });
        } catch (apErr) {
          console.error('Failed to generate audit pack:', apErr);
        }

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
  app.get('/api/certificates', requireCompanyAccess, async (req, res) => {
    try {
      const companyId = auth(req).companyId!;
      const companyCerts = await storage.getCertificatesByCompany(companyId);
      res.json(companyCerts);
    } catch (error) {
      console.error('Error fetching certificates:', error);
      res.status(500).json({ message: 'Failed to fetch certificates' });
    }
  });
  app.get('/api/certificates/:orderId', requireCompanyAccess, async (req, res) => {
    try {
      const { orderId } = req.params;
      
      const order = await storage.getOrder(orderId);
      if (!order || order.companyId !== auth(req).companyId) {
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

  // Dev-only seed to generate a complete certificate flow quickly
  {
    const disableAuth = String(process.env.DISABLE_AUTH || '').trim().toLowerCase();
    if (disableAuth === 'true' || disableAuth === '1') {
      console.log('[routes] Dev seed route enabled (DISABLE_AUTH=%s)', process.env.DISABLE_AUTH);
      app.post('/api/dev/seed-certificate', async (_req: Request, res: Response) => {
        try {
          const userId = 'dev-user';

          // Ensure user exists
          await storage.upsertUser({
            id: userId,
            email: 'dev@example.com',
            firstName: 'Dev',
            lastName: 'User',
          });

          // Create a company and assign all roles to dev-user
          const company = await storage.createCompany({
            name: 'Dev Company',
            regNumber: 'REG-123',
            vatNumber: 'VAT-123',
            kycStatus: 'APPROVED',
          });

          // Prepare roles to assign. If an ADMIN already exists anywhere in the system,
          // skip attempting to create another ADMIN to keep the dev seed idempotent.
          const rolesToAssignConst = ['ADMIN', 'OPS', 'CFO'] as const;
          // make a mutable copy
          const rolesToAssign = Array.from(rolesToAssignConst) as string[];
          try {
            const hasAdmin = await storage.hasAnyAdmin();
            if (hasAdmin) {
              // remove ADMIN
              rolesToAssign.shift();
              console.warn('Dev seed: detected existing ADMIN, will not assign ADMIN role');
            }
          } catch (err) {
            // If the hasAnyAdmin check fails for any reason, continue and let individual creates fail.
            console.warn('Dev seed: could not check existing ADMIN status, proceeding with role assignment');
          }

          for (const role of rolesToAssign) {
            // If createCompanyUser errors for any other reason, let it bubble up to the
            // outer catch so the seed fails visibly.
            await storage.createCompanyUser({ userId, companyId: company.id, role });
          }

          // Project and inventory
          const project = await storage.createProject({
            name: 'Dev Project',
            standard: 'Verra',
            registry: 'Mock Registry',
            methodology: 'VM0001',
            country: 'ZA',
            coasEligible: true,
          });

          const lot = await storage.createCreditLot({
            projectId: project.id,
            vintageYear: 2022,
            serialStart: 'SER-0001',
            serialEnd: 'SER-0100',
            qtyTotal: 100,
            qtyLocked: 0,
            qtyRetired: 0,
            custodyStatus: 'IN_CUSTODY',
          });

          // Create order and mark as paid
          const seedQty = 10;
          const seedPricePerT = 170.0;
          const seedPlatformRate = 0.02;
          const seedProcessing = 250.0;
          const seedVatPct = Number(process.env.VAT_RATE_PERCENT ?? '15.5');
          const seedVatRate = isNaN(seedVatPct) ? 0.155 : seedVatPct / 100;
          const seedCreditCost = seedQty * seedPricePerT;
          const seedPlatformFee = seedCreditCost * seedPlatformRate;
          const seedSubtotal = seedCreditCost + seedPlatformFee + seedProcessing;
          const seedVatAmount = seedSubtotal * seedVatRate;
          const seedTotal = seedSubtotal + seedVatAmount;

          const order = await storage.createOrder({
            companyId: company.id,
            qtyTonnes: seedQty,
            pricePerT: seedPricePerT.toFixed(2),
            currency: 'ZAR',
            status: 'PAID',
            platformFee: seedPlatformFee.toFixed(2),
            processingFee: seedProcessing.toFixed(2),
            subtotal: seedSubtotal.toFixed(2),
            vatRatePct: seedVatPct.toFixed(2),
            vatAmount: seedVatAmount.toFixed(2),
            totalAmount: seedTotal.toFixed(2),
            createdBy: userId,
          });

          // Allocate credits
          await storage.createAllocation({
            orderId: order.id,
            creditLotId: lot.id,
            qtyAllocated: 10,
            serialsJson: [{ start: 'SER-0001', end: 'SER-0010' }],
          });
          await storage.updateCreditLotQuantities(lot.id, 10, 0);
          await storage.updateOrderStatus(order.id, 'ALLOCATED');

          // Confirm retirement directly and generate certificate
          await storage.createRetirement({
            orderId: order.id,
            retirementStatus: 'CONFIRMED',
            coasReference: 'COAS-DEV-001',
            retiredAt: new Date(),
          });

          await certificateService.generateCertificate(order.id);
          await storage.updateOrderStatus(order.id, 'COMPLETED');

          const cert = await storage.getCertificateByOrderId(order.id);

          res.json({
            orderId: order.id,
            certificatePdfUrl: cert?.pdfUrl,
            verifyUrl: `/api/verify/${order.id}`,
          });
        } catch (error: any) {
          console.error('Dev seed error:', error?.message ?? error);
          if (error && error.stack) console.error(error.stack);
          res.status(500).json({ message: 'Dev seed failed' });
        }
      });
    }
  }

  // Audit & Recon (ADMIN/OPS)
  app.get('/api/audit', async (req, res) => {
    try {
      const { entityType, entityId } = req.query as { entityType?: string; entityId?: string };
      const auditLogs = await storage.getAuditLogs(entityType, entityId);
      res.json(auditLogs);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      res.status(500).json({ message: "Failed to fetch audit logs" });
    }
  });

  app.get('/api/reconciliation/daily', async (req, res) => {
    try {
      const reconciliation = await storage.getDailyReconciliation();
      res.json(reconciliation);
    } catch (error) {
      console.error("Error fetching reconciliation:", error);
      res.status(500).json({ message: "Failed to fetch reconciliation" });
    }
  });

  app.post('/api/signup', async (req, res) => {
    console.log('Signup attempt with email:', req.body.email);
    try {
      const signupSchema = z.object({
        // required
        email: z.string().email(),
        password: z.string().min(8),
        companyName: z.string().min(1),
        taxNumber: z.string().min(1),
        // optional
        regNumber: z.string().optional(),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        username: z.string().optional(),
        companyEmail: z.string().email().optional(),
        contactPhone: z.string().optional(),
        address: z.string().optional(),
        formVersion: z.string().optional(),
      });
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: fromZodError(parsed.error).toString() });
      }

      // Check if email already exists
  let { email, password, companyName, taxNumber, regNumber, firstName, lastName, username, companyEmail, contactPhone, address, formVersion } = parsed.data;
  // Normalize email to lowercase to prevent case-variants from creating duplicates.
  email = String(email || '').trim().toLowerCase();
  // Check for existing email case-insensitively
  const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        console.log('User already exists with email:', email);
        return res.status(400).json({ message: 'Email already in use' });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const newUser = await storage.createUser({
        email,
        passwordHash: hashedPassword,
        firstName,
        lastName,
      }); // Update storage method to handle passwordHash

      // Create company and link user as CFO
      const company = await storage.createCompany({
        name: companyName,
        regNumber,
        vatNumber: taxNumber,
        kycStatus: 'PENDING',
      });
      await storage.createCompanyUser({ userId: newUser.id, companyId: company.id, role: 'CFO' });

      // Audit log (entityId is UUID in schema; user.id is varchar)
      // Avoid UUID type violation by omitting entityId and including userId in payload
      await auditService.log({
        actorUserId: newUser.id,
        action: 'SIGNUP_WITH_COMPANY',
        entityType: 'user',
        payloadJson: {
          userId: newUser.id,
          email,
          companyName,
          companyId: company.id,
          regNumber,
          vatNumber: taxNumber,
          firstName,
          lastName,
          username,
          companyEmail,
          contactPhone,
          address,
          formVersion,
        },
      });

      res.status(201).json({ message: 'Account created successfully', user: { id: newUser.id, email: newUser.email } });
    } catch (error: any) {
      console.error('Database error during signup:', error);
      res.status(500).json({ message: error.message || 'Failed to sign up' });
    }
  });

  app.post('/api/login', async (req, res) => {
    console.log('Login attempt with email:', req.body.email);
    try {
      const { email, password } = req.body;
      const loginSchema = z.object({
        email: z.string().email(),
        password: z.string().min(8),
      });
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: fromZodError(parsed.error).toString() });
      }

      const user = await storage.getUserByEmail(email);
      if (!user || !user.passwordHash) {
        console.log('No user found for email:', req.body.email);
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const match = await bcrypt.compare(password, user.passwordHash);
      if (!match) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Generate JWT token (assume a secret is in .env)
      const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || 'default_secret', { expiresIn: '1d' });
      res.json({ token, user: { id: user.id, email: user.email } });
    } catch (error: any) {
      console.error('Database error during login:', error);
      res.status(500).json({ message: error.message || 'Failed to log in' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
