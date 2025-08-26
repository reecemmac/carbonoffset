import { storage } from "../storage";
import { auditService } from "./auditService";

interface RegistryResult {
  success: boolean;
  coasReference?: string;
  error?: string;
}

class RegistryService {
  async enqueueRetirement(retirementId: string): Promise<void> {
    // In production, would use a proper queue like Bull
    setTimeout(() => {
      this.processRetirement(retirementId);
    }, 5000); // 5 second delay to simulate processing
  }

  private async processRetirement(retirementId: string): Promise<void> {
    try {
      // Make actual API call to worker endpoint
      const response = await fetch(`${process.env.BASE_URL || 'http://localhost:5000'}/api/worker/registry/retire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retirementId }),
      });

      const result = await response.json();
      
      if (!result.success) {
        console.error("Retirement processing failed:", result.error);
      }
    } catch (error) {
      console.error("Error processing retirement:", error);
    }
  }

  async retireCredits(retirement: any): Promise<RegistryResult> {
    try {
      // Mock COAS registry integration
      const mockResponse = await this.callMockCOASRegistry(retirement);
      
      await auditService.log({
        action: 'REGISTRY_API_CALL',
        entityType: 'retirement',
        entityId: retirement.id,
        payloadJson: { 
          request: { retirementId: retirement.id },
          response: mockResponse 
        },
      });

      return mockResponse;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async callMockCOASRegistry(retirement: any): Promise<RegistryResult> {
    // Simulate API latency
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Mock success/failure (90% success rate)
    if (Math.random() < 0.9) {
      const coasReference = `COAS-2025-${String(Math.floor(Math.random() * 999999)).padStart(6, '0')}`;
      
      return {
        success: true,
        coasReference,
      };
    } else {
      return {
        success: false,
        error: 'Registry temporarily unavailable',
      };
    }
  }

  // Mock registry endpoint for testing
  async mockRegistryEndpoint(req: any, res: any): Promise<void> {
    const { retirementId, serialNumbers, quantity } = req.body;
    
    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock response
    if (Math.random() < 0.95) { // 95% success rate
      const coasReference = `COAS-2025-${String(Math.floor(Math.random() * 999999)).padStart(6, '0')}`;
      res.json({
        success: true,
        coasReference,
        transactionId: `TXN-${Date.now()}`,
        retiredAt: new Date().toISOString(),
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Registry system maintenance in progress',
      });
    }
  }
}

export const registryService = new RegistryService();
