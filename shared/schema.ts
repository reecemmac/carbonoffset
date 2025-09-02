import { sql, relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  uuid,
  text,
  integer,
  numeric,
  boolean,
  bigserial,
  check,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table (required for Replit Auth)
export const users = pgTable("users", {
  id: varchar("id").primaryKey(),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Companies table
export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  regNumber: text("reg_number"),
  vatNumber: text("vat_number"),
  kycStatus: text("kyc_status").notNull().default('PENDING'),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Company users table (linking Replit users to companies with roles)
export const companyUsers = pgTable("company_users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  role: text("role").notNull(),
  mfaSecret: text("mfa_secret"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  roleCheck: check("role_check", sql`${table.role} IN ('ADMIN', 'OPS', 'CFO')`),
}));

// Projects table
export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  standard: text("standard").notNull(), // Verra/GS/CDM
  registry: text("registry").notNull(), // e.g., Verra Registry
  methodology: text("methodology"),
  country: text("country").notNull(),
  coasEligible: boolean("coas_eligible").notNull().default(true),
});

// Credit lots table
export const creditLots = pgTable("credit_lots", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  vintageYear: integer("vintage_year").notNull(),
  serialStart: text("serial_start").notNull(),
  serialEnd: text("serial_end").notNull(),
  qtyTotal: integer("qty_total").notNull(),
  qtyLocked: integer("qty_locked").notNull().default(0),
  qtyRetired: integer("qty_retired").notNull().default(0),
  custodyStatus: text("custody_status").notNull().default('IN_CUSTODY'), // IN_CUSTODY/EXHAUSTED
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  qtyTotalCheck: check("qty_total_check", sql`${table.qtyTotal} > 0`),
}));

// Orders table
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  qtyTonnes: integer("qty_tonnes").notNull(),
  pricePerT: numeric("price_per_t", { precision: 12, scale: 2 }).notNull(),
  currency: text("currency").notNull().default('ZAR'),
  status: text("status").notNull().default('PENDING_PAYMENT'),
  // Pricing fields
  platformFee: numeric("platform_fee", { precision: 12, scale: 2 }).notNull().default(sql`0`),
  processingFee: numeric("processing_fee", { precision: 12, scale: 2 }).notNull().default(sql`0`),
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default(sql`0`),
  vatRatePct: numeric("vat_rate_pct", { precision: 5, scale: 2 }).notNull().default(sql`0`),
  vatAmount: numeric("vat_amount", { precision: 12, scale: 2 }).notNull().default(sql`0`),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull().default(sql`0`),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  qtyTonnesCheck: check("qty_tonnes_check", sql`${table.qtyTonnes} > 0`),
  statusCheck: check("status_check", sql`${table.status} IN ('PENDING_PAYMENT','PAID','ALLOCATED','RETIREMENT_IN_PROGRESS','COMPLETED','CANCELLED')`),
}));

// Allocations table
export const allocations = pgTable("allocations", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: uuid("order_id").references(() => orders.id).notNull(),
  creditLotId: uuid("credit_lot_id").references(() => creditLots.id).notNull(),
  qtyAllocated: integer("qty_allocated").notNull(),
  serialsJson: jsonb("serials_json").notNull(), // precise serial list
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  qtyAllocatedCheck: check("qty_allocated_check", sql`${table.qtyAllocated} > 0`),
}));

// Retirements table
export const retirements = pgTable("retirements", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: uuid("order_id").references(() => orders.id).notNull(),
  retirementStatus: text("retirement_status").notNull().default('READY'),
  coasReference: text("coas_reference"),
  retiredAt: timestamp("retired_at"),
  approverOne: varchar("approver_one").references(() => users.id),
  approverTwo: varchar("approver_two").references(() => users.id),
  failureReason: text("failure_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  statusCheck: check("retirement_status_check", sql`${table.retirementStatus} IN ('READY','AWAITING_APPROVAL','APPROVED','SENT_TO_REGISTRY','CONFIRMED','FAILED')`),
  approverCheck: check("approver_check", sql`${table.approverOne} != ${table.approverTwo} OR ${table.approverOne} IS NULL OR ${table.approverTwo} IS NULL`),
}));

// Certificates table
export const certificates = pgTable("certificates", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: uuid("order_id").unique().references(() => orders.id).notNull(),
  pdfUrl: text("pdf_url").notNull(),
  sha256Hash: text("sha256_hash").notNull(),
  issuedAt: timestamp("issued_at").defaultNow().notNull(),
});

// Audit log table (append-only)
export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  actorUserId: varchar("actor_user_id").references(() => users.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id"),
  payloadJson: jsonb("payload_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const companiesRelations = relations(companies, ({ many }) => ({
  companyUsers: many(companyUsers),
  orders: many(orders),
}));

export const companyUsersRelations = relations(companyUsers, ({ one }) => ({
  company: one(companies, {
    fields: [companyUsers.companyId],
    references: [companies.id],
  }),
  user: one(users, {
    fields: [companyUsers.userId],
    references: [users.id],
  }),
}));

export const projectsRelations = relations(projects, ({ many }) => ({
  creditLots: many(creditLots),
}));

export const creditLotsRelations = relations(creditLots, ({ one, many }) => ({
  project: one(projects, {
    fields: [creditLots.projectId],
    references: [projects.id],
  }),
  allocations: many(allocations),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  company: one(companies, {
    fields: [orders.companyId],
    references: [companies.id],
  }),
  allocations: many(allocations),
  retirement: one(retirements),
  certificate: one(certificates),
}));

export const allocationsRelations = relations(allocations, ({ one }) => ({
  order: one(orders, {
    fields: [allocations.orderId],
    references: [orders.id],
  }),
  creditLot: one(creditLots, {
    fields: [allocations.creditLotId],
    references: [creditLots.id],
  }),
}));

export const retirementsRelations = relations(retirements, ({ one }) => ({
  order: one(orders, {
    fields: [retirements.orderId],
    references: [orders.id],
  }),
}));

export const certificatesRelations = relations(certificates, ({ one }) => ({
  order: one(orders, {
    fields: [certificates.orderId],
    references: [orders.id],
  }),
}));

// Zod schemas
export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
  createdAt: true,
});

export const insertCompanyUserSchema = createInsertSchema(companyUsers).omit({
  id: true,
  createdAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
});

export const insertCreditLotSchema = createInsertSchema(creditLots).omit({
  id: true,
  createdAt: true,
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
}).extend({
  qtyTonnes: z.number().min(1, "Quantity must be at least 1 tonne"),
});

export const insertAllocationSchema = createInsertSchema(allocations).omit({
  id: true,
  createdAt: true,
});

export const insertRetirementSchema = createInsertSchema(retirements).omit({
  id: true,
  createdAt: true,
});

export const insertCertificateSchema = createInsertSchema(certificates).omit({
  id: true,
  issuedAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Export types
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companies.$inferSelect;

export type InsertCompanyUser = z.infer<typeof insertCompanyUserSchema>;
export type CompanyUser = typeof companyUsers.$inferSelect;

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

export type InsertCreditLot = z.infer<typeof insertCreditLotSchema>;
export type CreditLot = typeof creditLots.$inferSelect;

export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;

export type InsertAllocation = z.infer<typeof insertAllocationSchema>;
export type Allocation = typeof allocations.$inferSelect;

export type InsertRetirement = z.infer<typeof insertRetirementSchema>;
export type Retirement = typeof retirements.$inferSelect;

export type InsertCertificate = z.infer<typeof insertCertificateSchema>;
export type Certificate = typeof certificates.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
// Note: User type already exported above. Avoid duplicate identifier.

export type AuditLogEntry = typeof auditLog.$inferSelect;

// User roles enum
export const UserRole = {
  ADMIN: 'ADMIN',
  OPS: 'OPS',
  CFO: 'CFO',
} as const;

export type UserRole = typeof UserRole[keyof typeof UserRole];
