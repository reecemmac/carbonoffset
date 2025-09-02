import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { X, CheckCircle, AlertTriangle } from "lucide-react";
import type { Order, CreditLot } from "@shared/schema";

type AllocationItem = {
  creditLotId: string;
  qtyAllocated: number;
  serialsJson: { start?: string; end?: string; allocated: number } | unknown;
};

interface AllocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  order?: Order | null;
  creditLots: CreditLot[];
  onSubmit: (allocations: AllocationItem[]) => void;
  isLoading: boolean;
}

export default function AllocationModal({ 
  isOpen, 
  onClose, 
  order, 
  creditLots, 
  onSubmit, 
  isLoading 
}: AllocationModalProps) {
  const [allocations, setAllocations] = useState<{[key: string]: number}>({});
  const [useSuggested, setUseSuggested] = useState(true);

  // Calculate available lots (excluding exhausted ones)
  const availableLots = creditLots.filter(lot => 
    (lot.qtyTotal - lot.qtyLocked - lot.qtyRetired) > 0
  );

  // Auto-suggest allocation when order changes
  useEffect(() => {
    if (order && availableLots.length > 0 && useSuggested) {
      const suggestedAllocation: {[key: string]: number} = {};
      let remainingQty = order.qtyTonnes;
      
      // Sort lots by available quantity (largest first)
      const sortedLots = [...availableLots].sort((a, b) => 
        (b.qtyTotal - b.qtyLocked - b.qtyRetired) - (a.qtyTotal - a.qtyLocked - a.qtyRetired)
      );
      
      for (const lot of sortedLots) {
        if (remainingQty <= 0) break;
        
        const availableQty = lot.qtyTotal - lot.qtyLocked - lot.qtyRetired;
        const allocateQty = Math.min(remainingQty, availableQty);
        
        if (allocateQty > 0) {
          suggestedAllocation[lot.id] = allocateQty;
          remainingQty -= allocateQty;
        }
      }
      
      setAllocations(suggestedAllocation);
    }
  }, [order, availableLots, useSuggested]);

  // Calculate totals
  const totalAllocated = Object.values(allocations).reduce((sum, qty) => sum + (qty || 0), 0);
  const remainingQty = order ? order.qtyTonnes - totalAllocated : 0;

  const handleAllocationChange = (lotId: string, quantity: string) => {
    const qty = parseInt(quantity) || 0;
    setAllocations(prev => ({
      ...prev,
      [lotId]: qty
    }));
    setUseSuggested(false);
  };

  const handleUseSuggested = () => {
    setUseSuggested(true);
    // Trigger re-calculation
    if (order && availableLots.length > 0) {
      const suggestedAllocation: {[key: string]: number} = {};
      let remainingQty = order.qtyTonnes;
      
      const sortedLots = [...availableLots].sort((a, b) => 
        (b.qtyTotal - b.qtyLocked - b.qtyRetired) - (a.qtyTotal - a.qtyLocked - a.qtyRetired)
      );
      
      for (const lot of sortedLots) {
        if (remainingQty <= 0) break;
        
        const availableQty = lot.qtyTotal - lot.qtyLocked - lot.qtyRetired;
        const allocateQty = Math.min(remainingQty, availableQty);
        
        if (allocateQty > 0) {
          suggestedAllocation[lot.id] = allocateQty;
          remainingQty -= allocateQty;
        }
      }
      
      setAllocations(suggestedAllocation);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const allocationList: AllocationItem[] = Object.entries(allocations)
      .filter(([_, qty]) => qty > 0)
      .map(([lotId, qty]) => {
        const lot = creditLots.find((l) => l.id === lotId);
        return {
          creditLotId: lotId,
          qtyAllocated: qty,
          serialsJson: {
            start: lot?.serialStart,
            end: lot?.serialEnd,
            allocated: qty
          }
        };
      });
    
    onSubmit(allocationList);
  };

  if (!order) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl max-h-screen overflow-y-auto" data-testid="allocation-modal">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>Allocate Credits to Order</DialogTitle>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onClose}
            data-testid="button-close-allocation-modal"
          >
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>
        
        {/* Order Details */}
        <Card className="bg-gray-50">
          <CardContent className="p-4">
            <h3 className="font-semibold text-gray-900 mb-2">Order #{order.id.slice(-8)}</h3>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Company:</span>
                <span className="ml-2 font-medium">Company Name</span>
              </div>
              <div>
                <span className="text-gray-600">Quantity:</span>
                <span className="ml-2 font-medium" data-testid="text-order-quantity">
                  {order.qtyTonnes} tonnes
                </span>
              </div>
              <div>
                <span className="text-gray-600">Status:</span>
                <Badge className="ml-2 bg-blue-100 text-blue-800">Paid</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Auto-Suggested Allocation */}
          {useSuggested && totalAllocated === order.qtyTonnes && (
            <Card className="border-accent">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center">
                    <CheckCircle className="w-5 h-5 text-accent mr-2" />
                    Suggested Allocation
                  </CardTitle>
                  <Badge className="bg-accent bg-opacity-20 text-accent">Recommended</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600 mb-3">
                  System has automatically allocated credits from the best available lots.
                </p>
                <Button 
                  type="submit" 
                  disabled={isLoading}
                  data-testid="button-use-suggested"
                >
                  {isLoading ? 'Allocating...' : 'Use Suggested Allocation'}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Manual Allocation */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Available Credit Lots</CardTitle>
              <Button 
                type="button" 
                variant="outline" 
                onClick={handleUseSuggested}
                data-testid="button-auto-suggest"
              >
                Auto-Suggest
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {availableLots.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No credit lots available for allocation.
                  </div>
                ) : (
                  availableLots.map((lot) => {
                    const availableQty = lot.qtyTotal - lot.qtyLocked - lot.qtyRetired;
                    const allocatedQty = allocations[lot.id] || 0;
                    
                    return (
                      <div key={lot.id} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex justify-between items-center">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">Project Credit Lot</h4>
                            <p className="text-sm text-gray-600">
                              Vintage {lot.vintageYear} • Available: {availableQty.toLocaleString()} tonnes
                            </p>
                            <p className="text-xs text-gray-500 font-mono">
                              Serials: {lot.serialStart} - {lot.serialEnd}
                            </p>
                          </div>
                          <div className="flex items-center space-x-3 ml-4">
                            <div className="text-right min-w-[100px]">
                              <Label htmlFor={`allocation-${lot.id}`} className="text-sm">
                                Allocate (tonnes)
                              </Label>
                              <Input
                                id={`allocation-${lot.id}`}
                                type="number"
                                min="0"
                                max={availableQty}
                                value={allocatedQty || ''}
                                onChange={(e) => handleAllocationChange(lot.id, e.target.value)}
                                className="w-24 text-center"
                                data-testid={`input-allocation-${lot.id}`}
                              />
                            </div>
                            <Checkbox 
                              checked={allocatedQty > 0}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  handleAllocationChange(lot.id, Math.min(remainingQty + allocatedQty, availableQty).toString());
                                } else {
                                  handleAllocationChange(lot.id, '0');
                                }
                              }}
                              data-testid={`checkbox-lot-${lot.id}`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>

          {/* Allocation Summary */}
          <Card className={`${remainingQty === 0 ? 'bg-green-50 border-green-200' : remainingQty < 0 ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'}`}>
            <CardContent className="p-4">
              <div className="flex items-center mb-2">
                {remainingQty === 0 ? (
                  <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-yellow-600 mr-2" />
                )}
                <h4 className="font-medium text-gray-900">Allocation Summary</h4>
              </div>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Required:</span>
                  <span className="ml-2 font-medium" data-testid="text-required-qty">
                    {order.qtyTonnes} tonnes
                  </span>
                </div>
                <div>
                  <span className="text-gray-600">Allocated:</span>
                  <span className="ml-2 font-medium" data-testid="text-allocated-qty">
                    {totalAllocated} tonnes
                  </span>
                </div>
                <div>
                  <span className="text-gray-600">Remaining:</span>
                  <span className={`ml-2 font-medium ${remainingQty === 0 ? 'text-green-600' : remainingQty < 0 ? 'text-red-600' : 'text-yellow-600'}`} data-testid="text-remaining-qty">
                    {remainingQty} tonnes
                  </span>
                </div>
              </div>
              {remainingQty < 0 && (
                <p className="text-sm text-red-600 mt-2">
                  Over-allocated! Please reduce allocations.
                </p>
              )}
              {remainingQty > 0 && (
                <p className="text-sm text-yellow-600 mt-2">
                  Incomplete allocation. Please allocate remaining credits.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex space-x-4">
            <Button 
              type="button" 
              variant="outline" 
              className="flex-1"
              onClick={onClose}
              data-testid="button-cancel-allocation"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="flex-1"
              disabled={isLoading || remainingQty !== 0 || totalAllocated === 0}
              data-testid="button-confirm-allocation"
            >
              {isLoading ? 'Allocating...' : 'Confirm Allocation'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
