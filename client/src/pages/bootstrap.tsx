import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import NavigationHeader from "@/components/navigation-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function BootstrapPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [vatNumber, setVatNumber] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [errors, setErrors] = useState<{ name?: string; vatNumber?: string; regNumber?: string }>({});

  const validate = () => {
    const next: { name?: string; vatNumber?: string; regNumber?: string } = {};
    const nameTrim = name.trim();
    const vatTrim = vatNumber.trim();
    const regTrim = regNumber.trim();

    if (nameTrim.length < 2) {
      next.name = "Company name must be at least 2 characters";
    }
    if (!/^\d{10}$/.test(vatTrim)) {
      next.vatNumber = "VAT/Tax number must be exactly 10 digits";
    }
    if (regTrim && !/^\d{4}\/\d{6}\/\d{2}$/.test(regTrim)) {
      next.regNumber = "Registration format YYYY/XXXXXX/XX (e.g. 2019/123456/07)";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  useEffect(() => {
    // If already bootstrapped or unauthenticated, redirect to root to let router handle
    if (!isLoading) {
      if (!isAuthenticated) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/?login=true";
        }, 500);
      } else if (user && !user.needsBootstrap) {
        window.location.href = "/";
      }
    }
  }, [isAuthenticated, isLoading, user, toast]);

  const bootstrapMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/auth/bootstrap", {
        name: name.trim(),
        vatNumber: vatNumber.trim(),
        regNumber: regNumber.trim() || undefined,
      });
    },
    onSuccess: async () => {
      toast({ title: "Company created", description: "Your company has been set up and you are assigned as CFO." });
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      // Navigate to root; router will take user to CFO/role dashboard
      window.location.href = "/";
    },
    onError: async (err: any) => {
      const msg = typeof err?.message === "string" ? err.message : "Failed to create company";
      toast({ title: "Error", description: msg, variant: "destructive" });
    },
  });

  const nameInvalid = name.trim().length < 2;
  const vatInvalid = !/^\d{10}$/.test(vatNumber.trim());
  const regInvalid = regNumber.trim() !== "" && !/^\d{4}\/\d{6}\/\d{2}$/.test(regNumber.trim());
  const disabled =
    bootstrapMutation.isPending || nameInvalid || vatInvalid || regInvalid;

  if (isLoading) {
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
      <NavigationHeader user={user || undefined} />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Card className="shadow-sm">
          <CardContent className="p-8">
            <div className="mb-8 text-center">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Set Up Your Company</h1>
              <p className="text-gray-600">Enter your company details to complete signup. VAT/Tax number is required.</p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!validate()) return;
                bootstrapMutation.mutate();
              }}
              className="space-y-6"
            >
              <div className="space-y-2">
                <Label htmlFor="company-name">Company Name</Label>
                <Input
                  id="company-name"
                  placeholder="e.g. Acme (Pty) Ltd"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                  }}
                  required
                />
                {(errors.name || nameInvalid) && (
                  <p className="text-sm text-red-600">{errors.name || "Company name must be at least 2 characters"}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="vat-number">VAT/Tax Number</Label>
                <Input
                  id="vat-number"
                  placeholder="e.g. 4120301234"
                  value={vatNumber}
                  onChange={(e) => {
                    setVatNumber(e.target.value.replace(/[^0-9]/g, ''));
                    if (errors.vatNumber) setErrors((p) => ({ ...p, vatNumber: undefined }));
                  }}
                  required
                />
                {(errors.vatNumber || vatInvalid) && (
                  <p className="text-sm text-red-600">{errors.vatNumber || "VAT/Tax number must be exactly 10 digits"}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="reg-number">Company Registration Number (optional)</Label>
                <Input
                  id="reg-number"
                  placeholder="e.g. 2019/123456/07"
                  value={regNumber}
                  onChange={(e) => {
                    setRegNumber(e.target.value);
                    if (errors.regNumber) setErrors((p) => ({ ...p, regNumber: undefined }));
                  }}
                />
                {(errors.regNumber || regInvalid) && (
                  <p className="text-sm text-red-600">{errors.regNumber || "Format: 2019/123456/07"}</p>
                )}
              </div>

              <div className="pt-2">
                <Button type="submit" className="w-full" disabled={disabled}>
                  {bootstrapMutation.isPending ? "Setting up..." : "Create Company"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
