import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { X, Calculator } from "lucide-react";
import type { Project } from "@shared/schema";

interface OrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (orderData: { qtyTonnes: number; selectedProjectId: string }) => void;
  isLoading: boolean;
}

export default function OrderModal({ isOpen, onClose, onSubmit, isLoading }: OrderModalProps) {
  const [quantity, setQuantity] = useState(100);
  const [selectedProject, setSelectedProject] = useState("");

  // Fetch available projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    enabled: isOpen,
    retry: false,
  });

  useEffect(() => {
    if (projects.length > 0 && !selectedProject) {
      setSelectedProject(projects[0]?.id);
    }
  }, [projects, selectedProject]);

  // Pricing calculations
  const pricePerTonne = 170;
  const platformFeeRate = 0.02;
  const processingFee = 250;
  const TAX_RATE_PER_TON = Number.parseFloat((import.meta as any).env?.VITE_TAX_RATE_PER_TON ?? '236');
  const carbonTaxRate = TAX_RATE_PER_TON;
  const VAT_RATE_PERCENT = Number.parseFloat((import.meta as any).env?.VITE_VAT_RATE_PERCENT ?? '15.5');
  const VAT_RATE = isNaN(VAT_RATE_PERCENT) ? 0.155 : VAT_RATE_PERCENT / 100;

  // Money formatter (2 decimals)
  const formatMoney = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const creditCost = quantity * pricePerTonne;
  const platformFee = creditCost * platformFeeRate;
  const subtotal = creditCost + platformFee + processingFee;
  const vatAmount = subtotal * VAT_RATE;
  const totalCost = subtotal + vatAmount;
  const taxSavings = quantity * carbonTaxRate;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      qtyTonnes: quantity,
      selectedProjectId: selectedProject,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-screen overflow-y-auto" data-testid="order-modal">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>Purchase Carbon Offsets</DialogTitle>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onClose}
            data-testid="button-close-order-modal"
          >
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Quantity Input */}
          <div>
            <Label htmlFor="quantity">Quantity (tonnes CO₂e)</Label>
            <Input 
              id="quantity"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
              data-testid="input-quantity"
            />
            <p className="text-sm text-gray-500 mt-1">Minimum order: 1 tonne</p>
          </div>
          
          {/* Pricing Breakdown */}
          <Card className="bg-gray-50">
            <CardContent className="p-4">
              <div className="flex items-center mb-3">
                <Calculator className="w-5 h-5 text-gray-600 mr-2" />
                <h3 className="font-semibold text-gray-900">Pricing Breakdown</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Credits ({quantity} tonnes @ R{pricePerTonne}/tonne)</span>
                  <span data-testid="text-credit-cost">R {formatMoney(creditCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Platform Fee (2%)</span>
                  <span data-testid="text-platform-fee">R {formatMoney(platformFee)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Processing Fee</span>
                  <span>R {formatMoney(processingFee)}</span>
                </div>
                <div className="flex justify-between">
                  <span>VAT ({VAT_RATE_PERCENT}%)</span>
                  <span>R {formatMoney(vatAmount)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between font-semibold">
                  <span>Total (incl. VAT)</span>
                  <span data-testid="text-total-cost">R {formatMoney(totalCost)}</span>
                </div>
              </div>
              
              <div className="mt-4 p-3 bg-accent bg-opacity-10 rounded-md">
                <p className="text-sm text-accent font-medium">
                  Potential carbon tax savings: <span data-testid="text-tax-savings">R {taxSavings.toLocaleString()}</span>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Available Projects */}
          <div>
            <Label>Available Projects</Label>
            <RadioGroup 
              value={selectedProject} 
              onValueChange={setSelectedProject}
              className="space-y-3 mt-2"
            >
              {projects.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No projects available. Please contact your administrator.
                </div>
              ) : (
                projects.map((project: Project) => (
                  <div key={project.id} className="flex items-center space-x-3 p-4 border rounded-lg">
                    <RadioGroupItem 
                      value={project.id} 
                      id={project.id}
                      data-testid={`radio-project-${project.id}`}
                    />
                    <div className="flex-1">
                      <label htmlFor={project.id} className="cursor-pointer">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-medium text-gray-900">{project.name}</h4>
                            <p className="text-sm text-gray-600">
                              {project.standard} • 2024 Vintage • {project.country}
                            </p>
                            <p className="text-sm text-gray-500">{project.methodology}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-gray-900">R {pricePerTonne}/tonne</p>
                            {project.coasEligible && (
                              <p className="text-xs text-accent">COAS Eligible</p>
                            )}
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>
                ))
              )}
            </RadioGroup>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-4">
            <Button 
              type="button" 
              variant="outline" 
              className="flex-1"
              onClick={onClose}
              data-testid="button-cancel-order"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="flex-1"
              disabled={isLoading || !selectedProject || quantity <= 0}
              data-testid="button-create-order"
            >
              {isLoading ? 'Creating Order...' : 'Create Order'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
