import { storage } from "../storage";
import { auditService } from "./auditService";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";

class CertificateService {
  async generateCertificate(orderId: string): Promise<void> {
    try {
      const orderDetails = await storage.getOrderWithDetails(orderId);
      if (!orderDetails) {
        throw new Error("Order not found");
      }

      const { order, company, allocations, retirement } = orderDetails;

      // Ensure local certificates directory exists
      // In development: server/services -> .. -> server/public/certificates
      // In production (bundled): dist -> . -> dist/public/certificates
      const certificatesDir = path.resolve(
        import.meta.dirname,
        process.env.NODE_ENV === "development" ? ".." : ".",
        "public",
        "certificates",
      );
      if (!fs.existsSync(certificatesDir)) {
        fs.mkdirSync(certificatesDir, { recursive: true });
      }

      const filename = `${orderId}.pdf`;
      const filePath = path.join(certificatesDir, filename);
      const pdfUrl = `/certificates/${filename}`;

      // Build certificate content and compute its SHA-256, then embed the hash into the PDF
      const baseContent = this.generateCertificateContent(order, company, allocations, retirement);
      const contentHash = crypto.createHash("sha256").update(baseContent).digest("hex");
      const contentWithHash = baseContent.replace("[TO_BE_CALCULATED]", contentHash);

      // Render PDF with PDFKit and collect into a Buffer
      const buffer: Buffer = await new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margin: 50 });
        const chunks: Buffer[] = [];
        doc.on("data", (chunk) => chunks.push(chunk as Buffer));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        // Simple layout using the text content
        doc.fontSize(18).text("CARBON OFFSET RETIREMENT CERTIFICATE", { align: "center" });
        doc.moveDown();
        doc.fontSize(11).text(contentWithHash, { align: "left" });
        doc.end();
      });

      // Write to disk
      await fs.promises.writeFile(filePath, buffer);

      // Use the content hash for verification consistency
      const hash = contentHash;

      // Persist certificate record
      await storage.createCertificate({
        orderId,
        pdfUrl,
        sha256Hash: hash,
      });

      await auditService.log({
        action: "CERTIFICATE_GENERATED",
        entityType: "certificate",
        entityId: orderId,
        payloadJson: { pdfUrl, sha256Hash: hash },
      });
    } catch (error) {
      console.error("Error generating certificate:", error);
      throw error;
    }
  }

  async generateAuditPack(orderId: string): Promise<string> {
    try {
      const orderDetails = await storage.getOrderWithDetails(orderId);
      if (!orderDetails) throw new Error('Order not found');

      const { order, company, allocations, retirement } = orderDetails;

      const certificatesDir = path.resolve(
        import.meta.dirname,
        process.env.NODE_ENV === "development" ? ".." : ".",
        "public",
        "certificates",
      );
      if (!fs.existsSync(certificatesDir)) fs.mkdirSync(certificatesDir, { recursive: true });

      const filename = `${orderId}-audit-pack.pdf`;
      const filePath = path.join(certificatesDir, filename);

      // Create a simple audit pack PDF combining required sections
      const buffer: Buffer = await new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 50 });
        const chunks: Buffer[] = [];
        doc.on('data', (chunk) => chunks.push(chunk as Buffer));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc.fontSize(18).text('CARBONSYNC SARS AUDIT PACK', { align: 'center' });
        doc.moveDown();

        doc.fontSize(12).text('1) Official COAS Retirement Certificate', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10).text(this.generateCertificateContent(order, company, allocations, retirement));
        doc.addPage();

        doc.fontSize(12).text('2) Proof of Transfer and Ownership', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10).text('Proof of transfer: see blockchain/exchange transfer records (placeholder).');
        doc.moveDown();

        doc.fontSize(12).text('3) Extended Letter of Approval (ELoA) from DMRE', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10).text('ELoA: [ELoA document placeholder — attach scanned ELoA here]');
        doc.addPage();

        doc.fontSize(12).text('4) Invoice and Payment Proof', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10).text(`Invoice: Order ${order.id}\nTotal: R${order.totalAmount}\nPayment: ${order.status}`);
        doc.moveDown();

        doc.fontSize(12).text('5) Reconciliation Table', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10).text(`X tonnes retired = R${Number(order.qtyTonnes) * Number(order.pricePerT || 0)} tax offset (illustrative)`);

        doc.end();
      });

      await fs.promises.writeFile(filePath, buffer);

      await auditService.log({
        action: 'AUDIT_PACK_GENERATED',
        entityType: 'certificate',
        entityId: orderId,
        payloadJson: { pdfUrl: `/certificates/${filename}` },
      });

      return `/certificates/${filename}`;
    } catch (error) {
      console.error('Error generating audit pack:', error);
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
