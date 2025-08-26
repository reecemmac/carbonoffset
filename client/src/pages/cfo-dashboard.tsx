import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";

export default function CFODashboard() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [showCertificateModal, setShowCertificateModal] = useState(false);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, authLoading, toast]);

  // Fetch orders for the company
  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["/api/orders", user?.currentCompany?.id],
    enabled: !!user?.currentCompany?.id,
    retry: false,
  });

  // Fetch certificates for the company
  const { data: certificates = [], isLoading: certificatesLoading } = useQuery({
    queryKey: ["/api/certificates", user?.currentCompany?.id],
    enabled: !!user?.currentCompany?.id,
    retry: false,
  });

  // Calculate dashboard metrics
  const dashboardMetrics = {
    estimatedTax: 2450000, // Mock calculation based on emissions
    offsetsPurchased: orders.reduce((sum: number, order: any) => 
      order.status === 'COMPLETED' ? sum + order.qtyTonnes : sum, 0),
    certificatesReady: certificates.filter((cert: any) => cert.issuedAt).length,
    taxSavings: orders.reduce((sum: number, order: any) => 
      order.status === 'COMPLETED' ? sum + (order.qtyTonnes * 375) : sum, 0),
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
          window.location.href = "/api/login";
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
          window.location.href = "/api/login";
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
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Estimated Carbon Tax (2025)</p>
                  <p className="text-3xl font-bold text-gray-900" data-testid="text-estimated-tax">
                    R {dashboardMetrics.estimatedTax.toLocaleString()}
                  </p>
                </div>
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <TrendingDown className="w-6 h-6 text-red-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">Based on 6,533 tonnes CO₂e @ R375/tonne</p>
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
                R{dashboardMetrics.taxSavings.toLocaleString()} tax savings potential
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
                  {orders.map((order: any) => (
                    <TableRow key={order.id} data-testid={`row-order-${order.id}`}>
                      <TableCell className="font-medium">#{order.id.slice(-8)}</TableCell>
                      <TableCell>{order.qtyTonnes} tonnes</TableCell>
                      <TableCell>R {(order.qtyTonnes * parseFloat(order.pricePerT)).toLocaleString()}</TableCell>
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
