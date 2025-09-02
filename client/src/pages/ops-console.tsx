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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import NavigationHeader from "@/components/navigation-header";
import AllocationModal from "@/components/allocation-modal";
import {
  Package,
  CheckCircle,
  Clock,
  AlertTriangle,
  Activity,
  Plus,
} from "lucide-react";

import type { CreditLot, Project, Order, Retirement } from "@shared/schema";

type InventorySummary = {
  total: number;
  locked: number;
  retired: number;
  available: number;
};

type AllocationItem = {
  creditLotId: string;
  qtyAllocated: number;
  serialsJson: unknown;
};

export default function OPSConsole() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("inventory");
  const [showAllocationModal, setShowAllocationModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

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

  // Fetch inventory summary
  const { data: inventorySummary } = useQuery<InventorySummary>({
    queryKey: ["/api/inventory/summary"],
    enabled: !!user,
    retry: false,
  });

  // Fetch credit lots
  const { data: creditLots = [] } = useQuery<CreditLot[]>({
    queryKey: ["/api/credit-lots"],
    enabled: !!user,
    retry: false,
  });

  // Fetch projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    enabled: !!user,
    retry: false,
  });

  // Fetch pending orders (for allocation)
  const { data: pendingOrders = [] } = useQuery<Order[]>({
    queryKey: ["/api/orders", "PAID"],
    enabled: !!user,
    retry: false,
  });

  // Fetch pending retirements
  const { data: pendingRetirements = [] } = useQuery<Retirement[]>({
    queryKey: ["/api/retirements", "AWAITING_APPROVAL"],
    enabled: !!user,
    retry: false,
  });

  // Fetch retirements awaiting second approval
  const { data: secondApprovalRetirements = [] } = useQuery<Retirement[]>({
    queryKey: ["/api/retirements", "APPROVED"],
    enabled: !!user,
    retry: false,
  });

  // Allocate credits mutation
  const allocateCreditsMutation = useMutation<Response, Error, { orderId: string; allocations: AllocationItem[] }>({
    mutationFn: async ({ orderId, allocations }) => {
      return await apiRequest("POST", `/api/orders/${orderId}/allocate`, { allocations });
    },
    onSuccess: () => {
      toast({
        title: "Credits Allocated",
        description: "Credits have been successfully allocated to the order.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credit-lots"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/summary"] });
      setShowAllocationModal(false);
      setSelectedOrder(null);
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
        description: "Failed to allocate credits. Please try again.",
        variant: "destructive",
      });
    },
  });

  // First approval mutation
  const firstApprovalMutation = useMutation({
    mutationFn: async (retirementId: string) => {
      return await apiRequest("POST", `/api/retirements/${retirementId}/approve`);
    },
    onSuccess: () => {
      toast({
        title: "First Approval Recorded",
        description: "Retirement request has received first approval.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/retirements"] });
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
        description: "Failed to approve retirement. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Second approval mutation
  const secondApprovalMutation = useMutation({
    mutationFn: async (retirementId: string) => {
      return await apiRequest("POST", `/api/retirements/${retirementId}/approve-second`);
    },
    onSuccess: () => {
      toast({
        title: "Final Approval Complete",
        description: "Retirement has been approved and sent to registry for processing.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/retirements"] });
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
        description: "Failed to approve retirement. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAllocateCredits = (order: Order) => {
    setSelectedOrder(order);
    setShowAllocationModal(true);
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
        role="OPS"
        companyName="System Operations"
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Operations Console</h1>
          <p className="text-gray-600">Manage credit inventory, process orders, and handle retirement approvals</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="inventory" data-testid="tab-inventory">Inventory</TabsTrigger>
            <TabsTrigger value="orders" data-testid="tab-orders">Orders</TabsTrigger>
            <TabsTrigger value="retirements" data-testid="tab-retirements">Retirements</TabsTrigger>
            <TabsTrigger value="registry" data-testid="tab-registry">Registry Status</TabsTrigger>
          </TabsList>

          <TabsContent value="inventory" className="space-y-6">
            {/* Inventory Summary */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Credits</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {inventorySummary?.total?.toLocaleString() || '0'}
                      </p>
                    </div>
                    <Package className="w-8 h-8 text-gray-400" />
                  </div>
                  <p className="text-sm text-gray-500 mt-1">tonnes CO₂e</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Available</p>
                      <p className="text-2xl font-bold text-accent">
                        {inventorySummary?.available?.toLocaleString() || '0'}
                      </p>
                    </div>
                    <CheckCircle className="w-8 h-8 text-accent" />
                  </div>
                  <p className="text-sm text-gray-500 mt-1">tonnes CO₂e</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Locked</p>
                      <p className="text-2xl font-bold text-warning">
                        {inventorySummary?.locked?.toLocaleString() || '0'}
                      </p>
                    </div>
                    <Clock className="w-8 h-8 text-warning" />
                  </div>
                  <p className="text-sm text-gray-500 mt-1">tonnes CO₂e</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Retired</p>
                      <p className="text-2xl font-bold text-gray-600">
                        {inventorySummary?.retired?.toLocaleString() || '0'}
                      </p>
                    </div>
                    <Activity className="w-8 h-8 text-gray-600" />
                  </div>
                  <p className="text-sm text-gray-500 mt-1">tonnes CO₂e</p>
                </CardContent>
              </Card>
            </div>

            {/* Credit Lots Table */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Credit Lots</CardTitle>
                <Button data-testid="button-add-lot">
                  <Plus className="w-4 h-4 mr-2" />
                  Add New Lot
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Standard</TableHead>
                      <TableHead>Vintage</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Available</TableHead>
                      <TableHead>Locked</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {creditLots.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                          No credit lots found. Add your first lot to get started.
                        </TableCell>
                      </TableRow>
                    ) : (
                      creditLots.map((lot: CreditLot) => (
                        <TableRow key={lot.id} data-testid={`row-lot-${lot.id}`}>
                          <TableCell className="font-medium">
                            {projects.find((p: Project) => p.id === lot.projectId)?.name || 'Unknown Project'}
                          </TableCell>
                          <TableCell>
                            {projects.find((p: Project) => p.id === lot.projectId)?.standard || 'N/A'}
                          </TableCell>
                          <TableCell>{lot.vintageYear}</TableCell>
                          <TableCell>{lot.qtyTotal.toLocaleString()}</TableCell>
                          <TableCell className="text-accent">
                            {(lot.qtyTotal - lot.qtyLocked - lot.qtyRetired).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-warning">
                            {lot.qtyLocked.toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <Badge className="bg-green-100 text-green-800">
                              {lot.custodyStatus}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Orders Ready for Allocation</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order ID</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingOrders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                          No orders ready for allocation.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pendingOrders.map((order: Order) => (
                        <TableRow key={order.id} data-testid={`row-order-${order.id}`}>
                          <TableCell className="font-medium">#{order.id.slice(-8)}</TableCell>
                          <TableCell>
                            {user?.companies?.find((c: { id: string; name: string }) => c.id === order.companyId)?.name || 'Unknown Company'}
                          </TableCell>
                          <TableCell>{order.qtyTonnes} tonnes</TableCell>
                          <TableCell>
                            <Badge className="bg-blue-100 text-blue-800">
                              {order.status.replace(/_/g, ' ').toLowerCase()}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              onClick={() => handleAllocateCredits(order)}
                              data-testid={`button-allocate-${order.id}`}
                            >
                              Allocate Credits
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="retirements" className="space-y-6">
            {/* Pending First Approval */}
            <Card>
              <CardHeader>
                <CardTitle>Pending First Approval</CardTitle>
              </CardHeader>
              <CardContent>
                {pendingRetirements.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No retirements pending first approval.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {pendingRetirements.map((retirement: Retirement) => (
                      <div key={retirement.id} className="flex justify-between items-center p-4 border rounded-lg" data-testid={`retirement-${retirement.id}`}>
                        <div>
                          <h3 className="font-medium text-gray-900">Order #{retirement.orderId.slice(-8)}</h3>
                          <p className="text-sm text-gray-600">Ready for retirement approval</p>
                          <p className="text-sm text-gray-500">Requested: {new Date(retirement.createdAt).toLocaleString()}</p>
                        </div>
                        <div className="flex space-x-3">
                          <Button
                            onClick={() => firstApprovalMutation.mutate(retirement.id)}
                            disabled={firstApprovalMutation.isPending}
                            data-testid={`button-first-approve-${retirement.id}`}
                          >
                            {firstApprovalMutation.isPending ? 'Processing...' : 'First Approval'}
                          </Button>
                          <Button variant="outline" data-testid={`button-details-${retirement.id}`}>
                            View Details
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Awaiting Second Approval */}
            <Card>
              <CardHeader>
                <CardTitle>Awaiting Second Approval</CardTitle>
              </CardHeader>
              <CardContent>
                {secondApprovalRetirements.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No retirements awaiting second approval.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {secondApprovalRetirements.map((retirement: Retirement) => (
                      <div key={retirement.id} className="flex justify-between items-center p-4 border rounded-lg" data-testid={`retirement-second-${retirement.id}`}>
                        <div>
                          <h3 className="font-medium text-gray-900">Order #{retirement.orderId.slice(-8)}</h3>
                          <p className="text-sm text-gray-600">First approval complete - Ready for final approval</p>
                          <p className="text-sm text-gray-500">
                            First approved: {retirement.approverOne ? new Date(retirement.createdAt).toLocaleString() : 'N/A'}
                          </p>
                          <p className="text-sm text-accent">✓ Ready for final approval (different user required)</p>
                        </div>
                        <div className="flex space-x-3">
                          <Button
                            onClick={() => secondApprovalMutation.mutate(retirement.id)}
                            disabled={secondApprovalMutation.isPending}
                            data-testid={`button-second-approve-${retirement.id}`}
                          >
                            {secondApprovalMutation.isPending ? 'Processing...' : 'Final Approval'}
                          </Button>
                          <Button variant="outline" data-testid={`button-details-second-${retirement.id}`}>
                            View Details
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="registry" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Registry Status Feed</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center p-4 bg-green-50 rounded-lg">
                    <CheckCircle className="w-6 h-6 text-green-600 mr-3" />
                    <div>
                      <p className="font-medium text-green-900">COAS Registry Connection: Healthy</p>
                      <p className="text-sm text-green-700">Last sync: {new Date().toLocaleString()}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center p-4 bg-blue-50 rounded-lg">
                    <Activity className="w-6 h-6 text-blue-600 mr-3" />
                    <div>
                      <p className="font-medium text-blue-900">Processing Queue: 2 items</p>
                      <p className="text-sm text-blue-700">Average processing time: 5-10 minutes</p>
                    </div>
                  </div>

                  <div className="flex items-center p-4 bg-yellow-50 rounded-lg">
                    <AlertTriangle className="w-6 h-6 text-yellow-600 mr-3" />
                    <div>
                      <p className="font-medium text-yellow-900">Scheduled Maintenance</p>
                      <p className="text-sm text-yellow-700">COAS registry maintenance window: Sundays 02:00-04:00 SAST</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <AllocationModal
        isOpen={showAllocationModal}
        onClose={() => {
          setShowAllocationModal(false);
          setSelectedOrder(null);
        }}
        order={selectedOrder}
        creditLots={creditLots}
        onSubmit={(allocations) => {
          if (!selectedOrder) return; // Guard against null
          allocateCreditsMutation.mutate({
            orderId: selectedOrder.id,
            allocations,
          });
        }}
        isLoading={allocateCreditsMutation.isPending}
      />
    </div>
  );
}
