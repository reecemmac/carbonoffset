import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import NavigationHeader from "@/components/navigation-header";
import OrderModal from "@/components/order-modal";
import CertificateModal from "@/components/certificate-modal";
import {
  TrendingDown,
  CheckCircle,
  FileText,
  Plus,
  Download,
  AlertCircle,
  Pencil,
  Check,
  X,
} from "lucide-react";
import type { Order, Certificate } from "@shared/schema";

export default function CFODashboard() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [emissionsTonnes, setEmissionsTonnes] = useState<number>(() => {
    const v = localStorage.getItem('emissionsTonnes');
    return v ? parseFloat(v) : 0;
  });
  // SA Carbon Tax allowances (percent values 0-100)
  const [basicAllowance, setBasicAllowance] = useState<number>(() => {
    const v = localStorage.getItem('allow_basic');
    return v ? parseFloat(v) : 60; // default 60%
  });
  const [tradeExposureAllowance, setTradeExposureAllowance] = useState<number>(() => {
    const v = localStorage.getItem('allow_trade');
    return v ? parseFloat(v) : 0; // up to 10%
  });
  const [performanceAllowance, setPerformanceAllowance] = useState<number>(() => {
    const v = localStorage.getItem('allow_perf');
    return v ? parseFloat(v) : 0; // up to 5%
  });
  const [carbonBudgetAllowance, setCarbonBudgetAllowance] = useState<number>(() => {
    const v = localStorage.getItem('allow_budget');
    return v ? parseFloat(v) : 0; // 5% if participating
  });
  const [offsetAllowance, setOffsetAllowance] = useState<number>(() => {
    const v = localStorage.getItem('allow_offset');
    return v ? parseFloat(v) : 10; // sector dependent 5-10%
  });
  // Manual carbon tax override
  const [manualTaxEnabled, setManualTaxEnabled] = useState<boolean>(() => localStorage.getItem('manualTaxEnabled') === '1');
  const [manualTaxInput, setManualTaxInput] = useState<number>(() => {
    const v = localStorage.getItem('manualTax');
    return v ? parseFloat(v) : 0;
  });
  const [isEditingManualTax, setIsEditingManualTax] = useState<boolean>(false);
  const TAX_RATE_PER_TON = Number.parseFloat((import.meta as any).env?.VITE_TAX_RATE_PER_TON ?? '236'); // ZAR per tonne CO2e

  useEffect(() => {
    localStorage.setItem('emissionsTonnes', String(emissionsTonnes || 0));
  }, [emissionsTonnes]);

  // Persist allowance values
  useEffect(() => {
    localStorage.setItem('allow_basic', String(basicAllowance || 0));
    localStorage.setItem('allow_trade', String(tradeExposureAllowance || 0));
    localStorage.setItem('allow_perf', String(performanceAllowance || 0));
    localStorage.setItem('allow_budget', String(carbonBudgetAllowance || 0));
    localStorage.setItem('allow_offset', String(offsetAllowance || 0));
  }, [basicAllowance, tradeExposureAllowance, performanceAllowance, carbonBudgetAllowance, offsetAllowance]);

  // Persist manual tax override
  useEffect(() => {
    localStorage.setItem('manualTaxEnabled', manualTaxEnabled ? '1' : '0');
    localStorage.setItem('manualTax', String(manualTaxInput || 0));
  }, [manualTaxEnabled, manualTaxInput]);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/?login=true";
      }, 500);
      return;
    }
  }, [isAuthenticated, authLoading, toast]);

  // Fetch orders for the company
  const { data: orders = [], isLoading: ordersLoading } = useQuery<Order[]>({
    queryKey: ["/api/orders"],
    enabled: !!user?.currentCompany?.id,
    retry: false,
  });

  // Fetch certificates for the company
  const { data: certificates = [], isLoading: certificatesLoading } = useQuery<Certificate[]>({
    queryKey: ["/api/certificates"],
    enabled: !!user?.currentCompany?.id,
    retry: false,
  });

  // Calculate dashboard metrics with allowances
  const clampPct = (v: number, max: number) => Math.max(0, Math.min(v, max));
  const aBasic = clampPct(Number.isFinite(basicAllowance) ? basicAllowance : 0, 100) / 100;
  const aTrade = clampPct(Number.isFinite(tradeExposureAllowance) ? tradeExposureAllowance : 0, 100) / 100;
  const aPerf = clampPct(Number.isFinite(performanceAllowance) ? performanceAllowance : 0, 100) / 100;
  const aBudget = clampPct(Number.isFinite(carbonBudgetAllowance) ? carbonBudgetAllowance : 0, 100) / 100;
  const taxFreePctRaw = aBasic + aTrade + aPerf + aBudget;
  const taxFreePct = Math.min(0.95, taxFreePctRaw); // cap combined tax-free allowances at 95%
  const wasCapped = taxFreePctRaw > 0.95;
  const taxableEmissions = Math.max(0, (emissionsTonnes || 0) * (1 - taxFreePct));
  const effectiveRate = TAX_RATE_PER_TON * (1 - taxFreePct);
  const estimatedTax = taxableEmissions * TAX_RATE_PER_TON;
  const offsetsPurchased = orders.reduce((sum: number, order: Order) =>
    order.status === 'COMPLETED' ? sum + order.qtyTonnes : sum, 0);
  const aOffset = clampPct(Number.isFinite(offsetAllowance) ? offsetAllowance : 0, 100) / 100; // 0-1
  // Offset eligibility is typically a % of total emissions, not only taxable emissions
  const maxOffsetEligibleTonnes = Math.max(0, (emissionsTonnes || 0) * aOffset);
  const eligibleOffsetTonnesApplied = Math.min(offsetsPurchased, maxOffsetEligibleTonnes);
  const taxSavings = eligibleOffsetTonnesApplied * TAX_RATE_PER_TON;
  const estimatedTaxDisplay = manualTaxEnabled && Number.isFinite(manualTaxInput)
    ? Math.max(0, manualTaxInput)
    : estimatedTax;
  const netLiability = Math.max(0, estimatedTaxDisplay - taxSavings);

  const dashboardMetrics = {
    estimatedTax,
    estimatedTaxDisplay,
    offsetsPurchased,
    certificatesReady: certificates.filter((cert: Certificate) => !!cert.issuedAt).length,
    taxSavings,
    netLiability,
    taxableEmissions,
    taxFreePct,
    taxFreeWasCapped: wasCapped,
    maxOffsetEligibleTonnes,
    effectiveRate,
    manualTaxEnabled,
  };

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      return await apiRequest("POST", "/api/orders", orderData);
    },
    onSuccess: () => {
      toast({
        title: "Order Created",
        description: "Your carbon offset order has been created successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      setShowOrderModal(false);
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/?login=true";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to create order. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Simulate payment mutation
  const simulatePaymentMutation = useMutation({
    mutationFn: async (orderId: string) => {
      return await apiRequest("POST", `/api/orders/${orderId}/pay`);
    },
    onSuccess: () => {
      toast({
        title: "Payment Confirmed",
        description: "Your payment has been confirmed. Order is now ready for allocation.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/?login=true";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to process payment. Please try again.",
        variant: "destructive",
      });
    },
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-green-100 text-green-800';
      case 'RETIREMENT_IN_PROGRESS':
        return 'bg-yellow-100 text-yellow-800';
      case 'ALLOCATED':
        return 'bg-blue-100 text-blue-800';
      case 'PAID':
        return 'bg-purple-100 text-purple-800';
      case 'PENDING_PAYMENT':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (authLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center mx-auto mb-4">
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <NavigationHeader 
        user={user} 
        role="CFO"
        companyName={user?.currentCompany?.name}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Emissions & Allowances input */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Annual emissions (tonnes CO₂e)
          </label>
          <div className="flex items-center gap-3">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={Number.isFinite(emissionsTonnes) ? emissionsTonnes : 0}
              onChange={(e) => setEmissionsTonnes(parseFloat(e.target.value) || 0)}
              className="w-64"
              data-testid="input-emissions-tonnes"
            />
            <span className="text-sm text-gray-500">Tax rate: R{TAX_RATE_PER_TON}/tonne</span>
          </div>
          {/* Allowances */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div>
              <Label htmlFor="allow-basic">Basic Allowance (%)</Label>
              <Input
                id="allow-basic"
                type="number"
                min="0"
                max="100"
                step="1"
                value={Number.isFinite(basicAllowance) ? basicAllowance : 0}
                onChange={(e) => setBasicAllowance(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                data-testid="input-allow-basic"
                className="w-full"
              />
            </div>
            <div>
              <Label htmlFor="allow-trade">Trade Exposure (%)</Label>
              <Input
                id="allow-trade"
                type="number"
                min="0"
                max="10"
                step="1"
                value={Number.isFinite(tradeExposureAllowance) ? tradeExposureAllowance : 0}
                onChange={(e) => setTradeExposureAllowance(Math.max(0, Math.min(10, parseFloat(e.target.value) || 0)))}
                data-testid="input-allow-trade"
                className="w-full"
              />
            </div>
            <div>
              <Label htmlFor="allow-perf">Performance (%)</Label>
              <Input
                id="allow-perf"
                type="number"
                min="0"
                max="5"
                step="1"
                value={Number.isFinite(performanceAllowance) ? performanceAllowance : 0}
                onChange={(e) => setPerformanceAllowance(Math.max(0, Math.min(5, parseFloat(e.target.value) || 0)))}
                data-testid="input-allow-perf"
                className="w-full"
              />
            </div>
            <div>
              <Label htmlFor="allow-budget">Carbon Budget (%)</Label>
              <Input
                id="allow-budget"
                type="number"
                min="0"
                max="5"
                step="1"
                value={Number.isFinite(carbonBudgetAllowance) ? carbonBudgetAllowance : 0}
                onChange={(e) => setCarbonBudgetAllowance(Math.max(0, Math.min(5, parseFloat(e.target.value) || 0)))}
                data-testid="input-allow-budget"
                className="w-full"
              />
            </div>
            <div>
              <Label htmlFor="allow-offset">Offsets Allowance (%)</Label>
              <Input
                id="allow-offset"
                type="number"
                min="0"
                max="100"
                step="1"
                value={Number.isFinite(offsetAllowance) ? offsetAllowance : 0}
                onChange={(e) => setOffsetAllowance(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                data-testid="input-allow-offset"
                className="w-full"
              />
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">Total tax-free allowances: {(dashboardMetrics.taxFreePct * 100).toFixed(0)}%{dashboardMetrics.taxFreeWasCapped ? ' (95% cap applied)' : ''}. Taxable emissions: {dashboardMetrics.taxableEmissions.toLocaleString()} tCO₂e.</p>
        </div>
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Estimated Carbon Tax (after allowances)</p>
                  <p className="text-3xl font-bold text-gray-900" data-testid="text-estimated-tax">
                    R {dashboardMetrics.estimatedTaxDisplay.toLocaleString()}
                  </p>
                </div>
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <TrendingDown className="w-6 h-6 text-red-600" />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {dashboardMetrics.manualTaxEnabled && !isEditingManualTax && (
                  <Badge variant="secondary">Manual</Badge>
                )}
                {!isEditingManualTax ? (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => setIsEditingManualTax(true)} data-testid="button-edit-manual-tax">
                      <Pencil className="w-4 h-4 mr-1" /> Edit
                    </Button>
                    {dashboardMetrics.manualTaxEnabled && (
                      <Button size="sm" variant="ghost" onClick={() => { setManualTaxEnabled(false); setManualTaxInput(0); }} data-testid="button-clear-manual-tax">
                        <X className="w-4 h-4 mr-1" /> Clear
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={Number.isFinite(manualTaxInput) ? manualTaxInput : 0}
                      onChange={(e) => setManualTaxInput(parseFloat(e.target.value) || 0)}
                      className="w-48"
                      data-testid="input-manual-tax"
                    />
                    <Button size="sm" onClick={() => { setManualTaxEnabled(true); setIsEditingManualTax(false); }} data-testid="button-save-manual-tax">
                      <Check className="w-4 h-4 mr-1" /> Save
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setIsEditingManualTax(false)} data-testid="button-cancel-manual-tax">
                      <X className="w-4 h-4 mr-1" /> Cancel
                    </Button>
                  </>
                )}
              </div>
              <p className="text-sm text-gray-500 mt-2">
                {dashboardMetrics.manualTaxEnabled
                  ? (
                    <>Manual tax override applied: R {dashboardMetrics.estimatedTaxDisplay.toLocaleString()} (pre-offsets). Offsets savings will still apply.</>
                  ) : (
                    <>Based on {Number(emissionsTonnes || 0).toLocaleString()} tCO₂e, tax-free allowances {(dashboardMetrics.taxFreePct * 100).toFixed(0)}%{dashboardMetrics.taxFreeWasCapped ? ' (95% cap applied)' : ''}, taxable {dashboardMetrics.taxableEmissions.toLocaleString()} t @ R{TAX_RATE_PER_TON}/t (effective rate R{dashboardMetrics.effectiveRate.toFixed(2)}/t)</>
                  )}
              </p>
              <p className="text-sm text-gray-500">Net after offsets: <span className="font-semibold">R {dashboardMetrics.netLiability.toLocaleString()}</span></p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Offsets Purchased</p>
                  <p className="text-3xl font-bold text-gray-900" data-testid="text-offsets-purchased">
                    {dashboardMetrics.offsetsPurchased} tonnes
                  </p>
                </div>
                <div className="w-12 h-12 bg-accent bg-opacity-20 rounded-lg flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-accent" />
                </div>
              </div>
              <p className="text-sm text-accent mt-2">
                R{dashboardMetrics.taxSavings.toLocaleString()} eligible tax savings (capped by offsets allowance)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Certificates Ready</p>
                  <p className="text-3xl font-bold text-gray-900" data-testid="text-certificates-ready">
                    {dashboardMetrics.certificatesReady}
                  </p>
                </div>
                <div className="w-12 h-12 bg-primary bg-opacity-20 rounded-lg flex items-center justify-center">
                  <FileText className="w-6 h-6 text-primary" />
                </div>
              </div>
              <p className="text-sm text-primary mt-2">Download PDF certificates</p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Button
                onClick={() => setShowOrderModal(true)}
                className="p-6 h-auto justify-start"
                variant="outline"
                data-testid="button-buy-offsets"
              >
                <div className="text-center w-full">
                  <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mx-auto mb-3">
                    <Plus className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Buy Carbon Offsets</h3>
                  <p className="text-sm text-gray-600">Purchase verified South African credits</p>
                </div>
              </Button>

              <Button
                onClick={() => setShowCertificateModal(true)}
                className="p-6 h-auto justify-start"
                variant="outline"
                data-testid="button-download-certificates"
              >
                <div className="text-center w-full">
                  <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center mx-auto mb-3">
                    <Download className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Download Certificates</h3>
                  <p className="text-sm text-gray-600">Get SARS-compliant retirement certificates</p>
                </div>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Orders</CardTitle>
            <Button variant="outline" size="sm" data-testid="button-view-all-orders">
              View All
            </Button>
          </CardHeader>
          <CardContent>
            {ordersLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span className="ml-2 text-gray-600">Loading orders...</span>
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-8">
                <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No orders found. Create your first order to get started.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Total Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order: Order) => (
                    <TableRow key={order.id} data-testid={`row-order-${order.id}`}>
                      <TableCell className="font-medium">#{order.id.slice(-8)}</TableCell>
                      <TableCell>{order.qtyTonnes} tonnes</TableCell>
                      <TableCell>
                        {(() => {
                          const total = order.totalAmount ? parseFloat(order.totalAmount) : (order.qtyTonnes * parseFloat(order.pricePerT));
                          return `R ${total.toLocaleString()}`;
                        })()}
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(order.status)}>
                          {order.status.replace(/_/g, ' ').toLowerCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(order.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {order.status === 'PENDING_PAYMENT' && (
                          <Button
                            size="sm"
                            onClick={() => simulatePaymentMutation.mutate(order.id)}
                            disabled={simulatePaymentMutation.isPending}
                            data-testid={`button-pay-${order.id}`}
                          >
                            {simulatePaymentMutation.isPending ? 'Processing...' : 'Simulate Payment'}
                          </Button>
                        )}
                        {order.status === 'COMPLETED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            data-testid={`button-certificate-${order.id}`}
                          >
                            Download Certificate
                          </Button>
                        )}
                        {!['PENDING_PAYMENT', 'COMPLETED'].includes(order.status) && (
                          <span className="text-gray-400 text-sm">In Progress</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>

      <OrderModal
        isOpen={showOrderModal}
        onClose={() => setShowOrderModal(false)}
        onSubmit={(orderData) => createOrderMutation.mutate(orderData)}
        isLoading={createOrderMutation.isPending}
      />

      <CertificateModal
        isOpen={showCertificateModal}
        onClose={() => setShowCertificateModal(false)}
        certificates={certificates}
      />
    </div>
  );
}
