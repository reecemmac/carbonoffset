import { storage } from "../storage";
import { auditService } from "./auditService";
import crypto from "crypto";

class CertificateService {
  async generateCertificate(orderId: string): Promise<void> {
    try {
      const orderDetails = await storage.getOrderWithDetails(orderId);
      if (!orderDetails) {
        throw new Error("Order not found");
      }

      const { order, company, allocations, retirement } = orderDetails;

      // Generate certificate content (in production, would use PDFKit)
      const certificateContent = this.generateCertificateContent(order, company, allocations, retirement);
      
      // Calculate SHA-256 hash
      const hash = crypto.createHash('sha256').update(certificateContent).digest('hex');
      
      // In production, would upload to secure storage (e.g., S3 with object lock)
      const pdfUrl = `/certificates/${orderId}.pdf`;

      await storage.createCertificate({
        orderId,
        pdfUrl,
        sha256Hash: hash,
      });

      await auditService.log({
        action: 'CERTIFICATE_GENERATED',
        entityType: 'certificate',
        entityId: orderId,
        payloadJson: { pdfUrl, sha256Hash: hash },
      });
    } catch (error) {
      console.error("Error generating certificate:", error);
      throw error;
    }
  }

  private generateCertificateContent(order: any, company: any, allocations: any[], retirement: any): string {
    // SARS-compliant certificate content
    const content = `
CARBON OFFSET RETIREMENT CERTIFICATE

Company: ${company.name}
Registration Number: ${company.regNumber || 'N/A'}
VAT Number: ${company.vatNumber || 'N/A'}

Order ID: ${order.id}
Retirement Date: ${retirement.retiredAt}
COAS Reference: ${retirement.coasReference}

Carbon Credits Retired: ${order.qtyTonnes} tonnes CO₂e

Project Details:
${allocations.map((alloc: any) => `
- Serial Numbers: ${JSON.stringify(alloc.serialsJson)}
- Quantity: ${alloc.qtyAllocated} tonnes
`).join('\n')}

This certificate confirms the retirement of the above carbon credits
in accordance with South Africa's Carbon Tax Act and COAS regulations.

Certificate Hash: [TO_BE_CALCULATED]
Verification URL: /verify/${order.id}

Issued by: CarbonSync Platform
FSP License: [LICENSE_NUMBER]
Contact: support@carbonsync.co.za
`;

    return content;
  }

  async verifyCertificate(orderId: string, providedHash: string): Promise<boolean> {
    try {
      const certificate = await storage.getCertificateByOrderId(orderId);
      return certificate?.sha256Hash === providedHash;
    } catch (error) {
      console.error("Error verifying certificate:", error);
      return false;
    }
  }
}

export const certificateService = new CertificateService();
