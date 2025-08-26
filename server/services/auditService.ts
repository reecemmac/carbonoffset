import { storage } from "../storage";

interface AuditLogEntry {
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  payloadJson: any;
}

class AuditService {
  async log(entry: AuditLogEntry): Promise<void> {
    try {
      await storage.createAuditLog({
        actorUserId: entry.actorUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        payloadJson: entry.payloadJson,
      });
    } catch (error) {
      console.error("Error logging audit entry:", error);
      // Don't throw - audit logging should not break main functionality
    }
  }

  async getAuditTrail(entityType: string, entityId: string): Promise<any[]> {
    return await storage.getAuditLogs(entityType, entityId);
  }

  async getRecentActivity(limit: number = 50): Promise<any[]> {
    const logs = await storage.getAuditLogs();
    return logs.slice(0, limit);
  }
}

export const auditService = new AuditService();
