import {
  users,
  companies,
  companyUsers,
  projects,
  creditLots,
  orders,
  allocations,
  retirements,
  certificates,
  auditLog,
  type User,
  type UpsertUser,
  type Company,
  type CompanyUser,
  type Project,
  type CreditLot,
  type Order,
  type Allocation,
  type Retirement,
  type Certificate,
  type AuditLogEntry,
  type InsertCompany,
  type InsertCompanyUser,
  type InsertProject,
  type InsertCreditLot,
  type InsertOrder,
  type InsertAllocation,
  type InsertRetirement,
  type InsertCertificate,
  type UserRole,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { nanoid } from 'nanoid';

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(userData: { email: string, passwordHash: string, firstName?: string, lastName?: string }): Promise<User>;

  // Company operations
  createCompany(company: InsertCompany): Promise<Company>;
  getCompany(id: string): Promise<Company | undefined>;
  getCompaniesByUserId(userId: string): Promise<(Company & { role: UserRole })[]>;
  updateCompanyKycStatus(id: string, status: string): Promise<void>;

  // Company user operations
  createCompanyUser(companyUser: InsertCompanyUser): Promise<CompanyUser>;
  getCompanyUser(userId: string, companyId: string): Promise<CompanyUser | undefined>;
  getCompanyUsersByCompany(companyId: string): Promise<CompanyUser[]>;
  getUserRole(userId: string, companyId: string): Promise<UserRole | undefined>;
  hasAnyAdmin(): Promise<boolean>;

  // Project operations
  createProject(project: InsertProject): Promise<Project>;
  getProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;

  // Credit lot operations
  createCreditLot(creditLot: InsertCreditLot): Promise<CreditLot>;
  getCreditLots(): Promise<CreditLot[]>;
  getCreditLot(id: string): Promise<CreditLot | undefined>;
  getAvailableCreditLots(): Promise<CreditLot[]>;
  updateCreditLotQuantities(id: string, qtyLocked: number, qtyRetired: number): Promise<void>;

  // Order operations
  createOrder(order: InsertOrder): Promise<Order>;
  getOrder(id: string): Promise<Order | undefined>;
  getOrdersByCompany(companyId: string): Promise<Order[]>;
  getOrdersByCompanyAndStatus(companyId: string, status: string): Promise<Order[]>;
  updateOrderStatus(id: string, status: string): Promise<void>;
  getOrderWithDetails(id: string): Promise<any>;

  // Allocation operations
  createAllocation(allocation: InsertAllocation): Promise<Allocation>;
  getAllocationsByOrder(orderId: string): Promise<Allocation[]>;

  // Retirement operations
  createRetirement(retirement: InsertRetirement): Promise<Retirement>;
  getRetirement(id: string): Promise<Retirement | undefined>;
  getRetirementsByStatus(status: string): Promise<Retirement[]>;
  updateRetirementStatus(id: string, status: string, updates?: Partial<Retirement>): Promise<void>;
  approveRetirement(id: string, approverId: string, isSecondApproval: boolean): Promise<void>;

  // Certificate operations
  createCertificate(certificate: InsertCertificate): Promise<Certificate>;
  getCertificate(id: string): Promise<Certificate | undefined>;
  getCertificateByOrderId(orderId: string): Promise<Certificate | undefined>;
  getCertificatesByCompany(companyId: string): Promise<Certificate[]>;

  // Audit log operations
  createAuditLog(entry: {
    actorUserId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    payloadJson: any;
  }): Promise<void>;
  getAuditLogs(entityType?: string, entityId?: string): Promise<AuditLogEntry[]>;

  // Reconciliation operations
  getDailyReconciliation(): Promise<any[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations (required for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(userData: { email: string, passwordHash: string, firstName?: string, lastName?: string }): Promise<User> {
    const [user] = await db.insert(users).values({ id: nanoid(), ...userData }).returning();
    return user;
  }

  // Company operations
  async createCompany(company: InsertCompany): Promise<Company> {
    const [newCompany] = await db.insert(companies).values(company).returning();
    return newCompany;
  }

  async getCompany(id: string): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.id, id));
    return company;
  }

  async getCompaniesByUserId(userId: string): Promise<(Company & { role: UserRole })[]> {
    const result = await db
      .select({ 
        company: companies,
        role: companyUsers.role 
      })
      .from(companies)
      .innerJoin(companyUsers, eq(companies.id, companyUsers.companyId))
      .where(eq(companyUsers.userId, userId));
    return result.map((r: { company: Company; role: UserRole }) => ({ ...r.company, role: r.role }));
  }

  async updateCompanyKycStatus(id: string, status: string): Promise<void> {
    await db.update(companies).set({ kycStatus: status }).where(eq(companies.id, id));
  }

  // Company user operations
  async createCompanyUser(companyUser: InsertCompanyUser): Promise<CompanyUser> {
    // Enforce single ADMIN globally
    if (companyUser.role === 'ADMIN') {
      const alreadyHasAdmin = await this.hasAnyAdmin();
      if (alreadyHasAdmin) {
        throw new Error('An ADMIN user already exists. Only one ADMIN is allowed.');
      }
    }
    const [newCompanyUser] = await db.insert(companyUsers).values(companyUser).returning();
    return newCompanyUser;
  }

  async getCompanyUser(userId: string, companyId: string): Promise<CompanyUser | undefined> {
    const [companyUser] = await db
      .select()
      .from(companyUsers)
      .where(and(eq(companyUsers.userId, userId), eq(companyUsers.companyId, companyId)));
    return companyUser;
  }

  async getCompanyUsersByCompany(companyId: string): Promise<CompanyUser[]> {
    return await db.select().from(companyUsers).where(eq(companyUsers.companyId, companyId));
  }

  async getUserRole(userId: string, companyId: string): Promise<UserRole | undefined> {
    const companyUser = await this.getCompanyUser(userId, companyId);
    return companyUser?.role as UserRole;
  }

  async hasAnyAdmin(): Promise<boolean> {
    const existing = await db
      .select({ id: companyUsers.id })
      .from(companyUsers)
      .where(eq(companyUsers.role, 'ADMIN'));
    return existing.length > 0;
  }

  // Project operations
  async createProject(project: InsertProject): Promise<Project> {
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects);
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  // Credit lot operations
  async createCreditLot(creditLot: InsertCreditLot): Promise<CreditLot> {
    const [newCreditLot] = await db.insert(creditLots).values(creditLot).returning();
    return newCreditLot;
  }

  async getCreditLots(): Promise<CreditLot[]> {
    return await db.select().from(creditLots);
  }

  async getCreditLot(id: string): Promise<CreditLot | undefined> {
    const [creditLot] = await db.select().from(creditLots).where(eq(creditLots.id, id));
    return creditLot;
  }

  async getAvailableCreditLots(): Promise<CreditLot[]> {
    return await db
      .select()
      .from(creditLots)
      .where(sql`${creditLots.qtyTotal} - ${creditLots.qtyLocked} - ${creditLots.qtyRetired} > 0`);
  }

  async updateCreditLotQuantities(id: string, qtyLocked: number, qtyRetired: number): Promise<void> {
    await db
      .update(creditLots)
      .set({ qtyLocked, qtyRetired })
      .where(eq(creditLots.id, id));
  }

  // Order operations
  async createOrder(order: InsertOrder): Promise<Order> {
    const [newOrder] = await db.insert(orders).values(order).returning();
    return newOrder;
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order;
  }

  async getOrdersByCompany(companyId: string): Promise<Order[]> {
    return await db
      .select()
      .from(orders)
      .where(eq(orders.companyId, companyId))
      .orderBy(desc(orders.createdAt));
  }

  async getOrdersByCompanyAndStatus(companyId: string, status: string): Promise<Order[]> {
    return await db
      .select()
      .from(orders)
      .where(and(eq(orders.companyId, companyId), eq(orders.status, status)))
      .orderBy(desc(orders.createdAt));
  }

  async updateOrderStatus(id: string, status: string): Promise<void> {
    await db.update(orders).set({ status }).where(eq(orders.id, id));
  }

  async getOrderWithDetails(id: string): Promise<any> {
    const result = await db
      .select({
        order: orders,
        company: companies,
        allocations: sql`json_agg(${allocations}) as allocations`,
        retirement: retirements,
        certificate: certificates,
      })
      .from(orders)
      .leftJoin(companies, eq(orders.companyId, companies.id))
      .leftJoin(allocations, eq(orders.id, allocations.orderId))
      .leftJoin(retirements, eq(orders.id, retirements.orderId))
      .leftJoin(certificates, eq(orders.id, certificates.orderId))
      .where(eq(orders.id, id))
      .groupBy(orders.id, companies.id, retirements.id, certificates.id);

    return result[0];
  }

  // Allocation operations
  async createAllocation(allocation: InsertAllocation): Promise<Allocation> {
    const [newAllocation] = await db.insert(allocations).values(allocation).returning();
    return newAllocation;
  }

  async getAllocationsByOrder(orderId: string): Promise<Allocation[]> {
    return await db.select().from(allocations).where(eq(allocations.orderId, orderId));
  }

  // Retirement operations
  async createRetirement(retirement: InsertRetirement): Promise<Retirement> {
    const [newRetirement] = await db.insert(retirements).values(retirement).returning();
    return newRetirement;
  }

  async getRetirement(id: string): Promise<Retirement | undefined> {
    const [retirement] = await db.select().from(retirements).where(eq(retirements.id, id));
    return retirement;
  }

  async getRetirementsByStatus(status: string): Promise<Retirement[]> {
    return await db.select().from(retirements).where(eq(retirements.retirementStatus, status));
  }

  async updateRetirementStatus(id: string, status: string, updates: Partial<Retirement> = {}): Promise<void> {
    await db
      .update(retirements)
      .set({ retirementStatus: status, ...updates })
      .where(eq(retirements.id, id));
  }

  async approveRetirement(id: string, approverId: string, isSecondApproval: boolean): Promise<void> {
    const updateData = isSecondApproval
      ? { approverTwo: approverId, retirementStatus: 'APPROVED' }
      : { approverOne: approverId };

    await db.update(retirements).set(updateData).where(eq(retirements.id, id));
  }

  // Certificate operations
  async createCertificate(certificate: InsertCertificate): Promise<Certificate> {
    const [newCertificate] = await db.insert(certificates).values(certificate).returning();
    return newCertificate;
  }

  async getCertificate(id: string): Promise<Certificate | undefined> {
    const [certificate] = await db.select().from(certificates).where(eq(certificates.id, id));
    return certificate;
  }

  async getCertificateByOrderId(orderId: string): Promise<Certificate | undefined> {
    const [certificate] = await db.select().from(certificates).where(eq(certificates.orderId, orderId));
    return certificate;
  }

  async getCertificatesByCompany(companyId: string): Promise<Certificate[]> {
    const result = await db
      .select({ certificate: certificates })
      .from(certificates)
      .innerJoin(orders, eq(certificates.orderId, orders.id))
      .where(eq(orders.companyId, companyId))
      .orderBy(desc(certificates.issuedAt));
    return result.map((r: { certificate: Certificate }) => r.certificate);
  }

  // Audit log operations
  async createAuditLog(entry: {
    actorUserId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    payloadJson: any;
  }): Promise<void> {
    await db.insert(auditLog).values(entry);
  }

  async getAuditLogs(entityType?: string, entityId?: string): Promise<AuditLogEntry[]> {
    let query = db.select().from(auditLog);

    if (entityType && entityId) {
      query = query.where(and(eq(auditLog.entityType, entityType), eq(auditLog.entityId, entityId)));
    } else if (entityType) {
      query = query.where(eq(auditLog.entityType, entityType));
    }

    const results = await query.orderBy(desc(auditLog.createdAt));
    return results;
  }

  // Reconciliation operations
  async getDailyReconciliation(): Promise<any[]> {
    const result = await db
      .select({
        id: creditLots.id,
        projectName: projects.name,
        standard: projects.standard,
        vintageYear: creditLots.vintageYear,
        qtyTotal: creditLots.qtyTotal,
        qtyLocked: creditLots.qtyLocked,
        qtyRetired: creditLots.qtyRetired,
        qtyFree: sql`${creditLots.qtyTotal} - ${creditLots.qtyLocked} - ${creditLots.qtyRetired}`,
      })
      .from(creditLots)
      .innerJoin(projects, eq(creditLots.projectId, projects.id));

    return result;
  }
}

export const storage = new DatabaseStorage();
