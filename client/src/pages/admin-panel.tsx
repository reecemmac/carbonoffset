import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import NavigationHeader from "@/components/navigation-header";
import {
  Building2,
  Users,
  FileText,
  Activity,
  Plus,
  Shield,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

import type {
  Company,
  Project,
  InsertCompany,
  InsertProject,
  InsertCompanyUser,
  AuditLogEntry,
} from "@shared/schema";

type ReconciliationRow = {
  id: string;
  projectName: string;
  standard: string;
  vintageYear: number;
  qtyTotal: number;
  qtyFree: number;
  qtyLocked: number;
  qtyRetired: number;
};

export default function AdminPanel() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("companies");
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);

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

  // Fetch companies
  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
    enabled: !!user,
    retry: false,
  });

  // Fetch projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    enabled: !!user,
    retry: false,
  });

  // Fetch audit logs
  const { data: auditLogs = [] } = useQuery<AuditLogEntry[]>({
    queryKey: ["/api/audit"],
    enabled: !!user,
    retry: false,
  });

  // Fetch reconciliation data
  const { data: reconciliation = [] } = useQuery<ReconciliationRow[]>({
    queryKey: ["/api/reconciliation/daily"],
    enabled: !!user,
    retry: false,
  });

  // Create company mutation
  const createCompanyMutation = useMutation<Response, Error, InsertCompany>({
    mutationFn: async (companyData) => {
      return await apiRequest("POST", "/api/companies", companyData);
    },
    onSuccess: () => {
      toast({
        title: "Company Created",
        description: "Company has been created successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setShowCompanyModal(false);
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
        description: "Failed to create company. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Create user mutation
  const createUserMutation = useMutation<Response, Error, InsertCompanyUser>({
    mutationFn: async (userData) => {
      return await apiRequest("POST", "/api/users", userData);
    },
    onSuccess: () => {
      toast({
        title: "User Created",
        description: "User has been assigned to company successfully.",
      });
      setShowUserModal(false);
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
        description: "Failed to create user. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Create project mutation
  const createProjectMutation = useMutation<Response, Error, InsertProject>({
    mutationFn: async (projectData) => {
      return await apiRequest("POST", "/api/projects", projectData);
    },
    onSuccess: () => {
      toast({
        title: "Project Created",
        description: "Project has been created successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setShowProjectModal(false);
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
        description: "Failed to create project. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCreateCompany = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = String(formData.get('name') || '');
    const regNumber = formData.get('regNumber');
    const vatNumber = formData.get('vatNumber');
    createCompanyMutation.mutate({
      name,
      regNumber: regNumber ? String(regNumber) : undefined,
      vatNumber: vatNumber ? String(vatNumber) : undefined,
    } as InsertCompany);
  };

  const handleCreateUser = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const userId = String(formData.get('userId') || '');
    const companyId = String(formData.get('companyId') || '');
    const role = String(formData.get('role') || '');
    createUserMutation.mutate({
      userId,
      companyId,
      role,
    } as InsertCompanyUser);
  };

  const handleCreateProject = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createProjectMutation.mutate({
      name: String(formData.get('name') || ''),
      standard: String(formData.get('standard') || ''),
      registry: String(formData.get('registry') || ''),
      methodology: formData.get('methodology') ? String(formData.get('methodology')) : undefined,
      country: String(formData.get('country') || ''),
      coasEligible: formData.get('coasEligible') === 'true',
    } as InsertProject);
  };

  const getKycStatusColor = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-green-100 text-green-800';
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-800';
      case 'REJECTED':
        return 'bg-red-100 text-red-800';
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
        role="ADMIN"
        companyName="System Administration"
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Administration Panel</h1>
          <p className="text-gray-600">Manage companies, users, projects, and system oversight</p>
        </div>

        {/* Admin Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Companies</p>
                  <p className="text-2xl font-bold text-gray-900">{companies.length}</p>
                </div>
                <Building2 className="w-8 h-8 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Active Projects</p>
                  <p className="text-2xl font-bold text-gray-900">{projects.length}</p>
                </div>
                <FileText className="w-8 h-8 text-accent" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">System Health</p>
                  <p className="text-2xl font-bold text-green-600">Healthy</p>
                </div>
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Audit Events</p>
                  <p className="text-2xl font-bold text-gray-900">{auditLogs.length}</p>
                </div>
                <Activity className="w-8 h-8 text-secondary" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="companies" data-testid="tab-companies">Companies</TabsTrigger>
            <TabsTrigger value="projects" data-testid="tab-projects">Projects</TabsTrigger>
            <TabsTrigger value="audit" data-testid="tab-audit">Audit Trail</TabsTrigger>
            <TabsTrigger value="reconciliation" data-testid="tab-reconciliation">Reconciliation</TabsTrigger>
          </TabsList>

          <TabsContent value="companies" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Company Management</CardTitle>
                <Dialog open={showCompanyModal} onOpenChange={setShowCompanyModal}>
                  <DialogTrigger asChild>
                    <Button data-testid="button-add-company">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Company
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Company</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateCompany} className="space-y-4">
                      <div>
                        <Label htmlFor="name">Company Name</Label>
                        <Input id="name" name="name" required data-testid="input-company-name" />
                      </div>
                      <div>
                        <Label htmlFor="regNumber">Registration Number</Label>
                        <Input id="regNumber" name="regNumber" data-testid="input-reg-number" />
                      </div>
                      <div>
                        <Label htmlFor="vatNumber">VAT Number</Label>
                        <Input id="vatNumber" name="vatNumber" data-testid="input-vat-number" />
                      </div>
                      <Button 
                        type="submit" 
                        disabled={createCompanyMutation.isPending}
                        data-testid="button-create-company"
                      >
                        {createCompanyMutation.isPending ? 'Creating...' : 'Create Company'}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Company Name</TableHead>
                      <TableHead>Registration Number</TableHead>
                      <TableHead>VAT Number</TableHead>
                      <TableHead>KYC Status</TableHead>
                      <TableHead>Created Date</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {companies.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                          No companies found. Create your first company to get started.
                        </TableCell>
                      </TableRow>
                    ) : (
                      companies.map((company: Company) => (
                        <TableRow key={company.id} data-testid={`row-company-${company.id}`}>
                          <TableCell className="font-medium">{company.name}</TableCell>
                          <TableCell>{company.regNumber || 'N/A'}</TableCell>
                          <TableCell>{company.vatNumber || 'N/A'}</TableCell>
                          <TableCell>
                            <Badge className={getKycStatusColor(company.kycStatus)}>
                              {company.kycStatus}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {new Date(company.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <Dialog open={showUserModal} onOpenChange={setShowUserModal}>
                              <DialogTrigger asChild>
                                <Button size="sm" variant="outline" data-testid={`button-add-user-${company.id}`}>
                                  Add User
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Add User to {company.name}</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={handleCreateUser} className="space-y-4">
                                  <div>
                                    <Label htmlFor="userId">User ID (Replit)</Label>
                                    <Input id="userId" name="userId" required data-testid="input-user-id" />
                                  </div>
                                  <input type="hidden" name="companyId" value={company.id} />
                                  <div>
                                    <Label htmlFor="role">Role</Label>
                                    <Select name="role" required>
                                      <SelectTrigger data-testid="select-role">
                                        <SelectValue placeholder="Select role" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="CFO">CFO</SelectItem>
                                        <SelectItem value="OPS">Operations</SelectItem>
                                        <SelectItem value="ADMIN">Admin</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <Button 
                                    type="submit" 
                                    disabled={createUserMutation.isPending}
                                    data-testid="button-create-user"
                                  >
                                    {createUserMutation.isPending ? 'Adding...' : 'Add User'}
                                  </Button>
                                </form>
                              </DialogContent>
                            </Dialog>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="projects" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Project Management</CardTitle>
                <Dialog open={showProjectModal} onOpenChange={setShowProjectModal}>
                  <DialogTrigger asChild>
                    <Button data-testid="button-add-project">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Project
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Project</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateProject} className="space-y-4">
                      <div>
                        <Label htmlFor="name">Project Name</Label>
                        <Input id="name" name="name" required data-testid="input-project-name" />
                      </div>
                      <div>
                        <Label htmlFor="standard">Standard</Label>
                        <Select name="standard" required>
                          <SelectTrigger data-testid="select-standard">
                            <SelectValue placeholder="Select standard" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Verra">Verra VCS</SelectItem>
                            <SelectItem value="Gold Standard">Gold Standard</SelectItem>
                            <SelectItem value="CDM">Clean Development Mechanism</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="registry">Registry</Label>
                        <Input id="registry" name="registry" required data-testid="input-registry" />
                      </div>
                      <div>
                        <Label htmlFor="methodology">Methodology</Label>
                        <Input id="methodology" name="methodology" data-testid="input-methodology" />
                      </div>
                      <div>
                        <Label htmlFor="country">Country</Label>
                        <Input id="country" name="country" defaultValue="South Africa" required data-testid="input-country" />
                      </div>
                      <div>
                        <Label htmlFor="coasEligible">COAS Eligible</Label>
                        <Select name="coasEligible" defaultValue="true">
                          <SelectTrigger data-testid="select-coas-eligible">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="true">Yes</SelectItem>
                            <SelectItem value="false">No</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button 
                        type="submit" 
                        disabled={createProjectMutation.isPending}
                        data-testid="button-create-project"
                      >
                        {createProjectMutation.isPending ? 'Creating...' : 'Create Project'}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project Name</TableHead>
                      <TableHead>Standard</TableHead>
                      <TableHead>Registry</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead>COAS Eligible</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {projects.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                          No projects found. Create your first project to get started.
                        </TableCell>
                      </TableRow>
                    ) : (
                      projects.map((project: Project) => (
                        <TableRow key={project.id} data-testid={`row-project-${project.id}`}>
                          <TableCell className="font-medium">{project.name}</TableCell>
                          <TableCell>{project.standard}</TableCell>
                          <TableCell>{project.registry}</TableCell>
                          <TableCell>{project.country}</TableCell>
                          <TableCell>
                            <Badge className={project.coasEligible ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                              {project.coasEligible ? 'Yes' : 'No'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button size="sm" variant="outline" data-testid={`button-edit-project-${project.id}`}>
                              Edit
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

          <TabsContent value="audit" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>System Audit Trail</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {auditLogs.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      No audit logs found.
                    </div>
                  ) : (
                    auditLogs.map((log: AuditLogEntry) => (
                      <div key={log.id} className="flex items-start space-x-3 p-4 border rounded-lg" data-testid={`audit-${log.id}`}>
                        <Activity className="w-5 h-5 text-gray-400 mt-0.5" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <p className="font-medium text-gray-900">{log.action}</p>
                            <span className="text-sm text-gray-500">
                              {new Date(log.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600">
                            {log.entityType}: {log.entityId || 'System'}
                          </p>
                          {log.actorUserId && (
                            <p className="text-xs text-gray-500">User: {log.actorUserId}</p>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reconciliation" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Daily Reconciliation Report</CardTitle>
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
                      <TableHead>Retired</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reconciliation.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                          No data available for reconciliation.
                        </TableCell>
                      </TableRow>
                    ) : (
                      reconciliation.map((item: ReconciliationRow) => (
                        <TableRow key={item.id} data-testid={`recon-${item.id}`}>
                          <TableCell className="font-medium">{item.projectName}</TableCell>
                          <TableCell>{item.standard}</TableCell>
                          <TableCell>{item.vintageYear}</TableCell>
                          <TableCell>{item.qtyTotal.toLocaleString()}</TableCell>
                          <TableCell className="text-accent">{item.qtyFree.toLocaleString()}</TableCell>
                          <TableCell className="text-warning">{item.qtyLocked.toLocaleString()}</TableCell>
                          <TableCell className="text-gray-600">{item.qtyRetired.toLocaleString()}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
