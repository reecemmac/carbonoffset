import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  X, 
  Download, 
  ExternalLink, 
  ChevronDown, 
  CheckCircle,
  AlertCircle,
  FileText
} from "lucide-react";
import type { Certificate } from "@shared/schema";

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  certificates: Certificate[];
}

export default function CertificateModal({ isOpen, onClose, certificates }: CertificateModalProps) {
  const [expandedCertificate, setExpandedCertificate] = useState<string | null>(null);

  const handleDownloadCertificate = (certificateId: string) => {
    // In production, this would trigger the actual download
    window.open(`/api/certificates/${certificateId}`, '_blank');
  };

  const handleVerifyOnline = (orderId: string) => {
    window.open(`/api/verify/${orderId}`, '_blank');
  };

  const toggleExpanded = (certificateId: string) => {
    setExpandedCertificate(expandedCertificate === certificateId ? null : certificateId);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl max-h-screen overflow-y-auto" data-testid="certificate-modal">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>COAS Retirement Certificates</DialogTitle>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onClose}
            data-testid="button-close-certificate-modal"
          >
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>
        
        <div className="space-y-4">
          {certificates.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Certificates Available</h3>
              <p className="text-gray-600">
                Complete your orders and retirement process to generate SARS-compliant certificates.
              </p>
            </div>
          ) : (
            certificates.map((certificate: Certificate) => (
              <Card key={certificate.id} className="border border-gray-200">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center mb-3">
                        <h3 className="text-lg font-semibold text-gray-900 mr-3">
                          Certificate #{certificate.orderId.slice(-8)}
                        </h3>
                        <Badge className="bg-green-100 text-green-800">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Verified
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <p className="text-sm text-gray-600">Order ID</p>
                          <p className="font-medium" data-testid={`text-order-id-${certificate.id}`}>
                            #{certificate.orderId.slice(-8)}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Issue Date</p>
                          <p className="font-medium">
                            {new Date(certificate.issuedAt).toLocaleString('en-ZA', {
                              timeZone: 'Africa/Johannesburg',
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })} SAST
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Project</p>
                          <p className="font-medium">Carbon Credit Project</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Tonnes Retired</p>
                          <p className="font-medium">500 tCO₂e</p>
                        </div>
                      </div>
                      
                      {/* Serial Numbers (Collapsible) */}
                      <Collapsible 
                        open={expandedCertificate === certificate.id}
                        onOpenChange={() => toggleExpanded(certificate.id)}
                      >
                        <CollapsibleTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-primary hover:text-primary-dark p-0"
                            data-testid={`button-toggle-serials-${certificate.id}`}
                          >
                            <span>Serial Numbers</span>
                            <ChevronDown className={`ml-1 w-4 h-4 transition-transform ${expandedCertificate === certificate.id ? 'rotate-180' : ''}`} />
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="mt-2">
                          <div className="bg-gray-50 p-3 rounded-md">
                            <p className="text-sm font-mono" data-testid={`text-serials-${certificate.id}`}>
                              VCS2505-2024-ZA-1001-1500 to VCS2505-2024-ZA-2001-2500
                            </p>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                      
                      <div className="mt-4 text-xs text-gray-500">
                        <p>SHA-256: <span className="font-mono">{certificate.sha256Hash}</span></p>
                      </div>
                    </div>
                    
                    {/* Action Buttons */}
                    <div className="ml-6 space-y-2 flex-shrink-0">
                      <Button
                        onClick={() => handleDownloadCertificate(certificate.orderId)}
                        className="w-full"
                        data-testid={`button-download-${certificate.id}`}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download PDF
                      </Button>
                      <Button
                        onClick={() => handleVerifyOnline(certificate.orderId)}
                        variant="outline"
                        className="w-full"
                        data-testid={`button-verify-${certificate.id}`}
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Verify Online
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
        
        {certificates.length > 0 && (
          <div className="mt-6 text-center">
            <div className="flex items-center justify-center text-sm text-gray-600">
              <CheckCircle className="w-4 h-4 text-green-600 mr-2" />
              All certificates are SARS-compliant and can be used for carbon tax offset claims.
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
