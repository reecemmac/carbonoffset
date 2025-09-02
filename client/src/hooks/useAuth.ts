import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";
import type { User, Company, UserRole } from "@shared/schema";

export type CompanyWithRole = Company & { role: UserRole };
export type AuthUser = User & {
  companies: CompanyWithRole[];
  currentCompany: CompanyWithRole | null;
  needsBootstrap?: boolean;
};

export function useAuth() {
  const { data: user, isLoading } = useQuery<AuthUser | null>({
    queryKey: ["/api/auth/user"],
    retry: false,
    queryFn: getQueryFn<AuthUser | null>({ on401: "returnNull" }),
  });

  console.log('Auth user loaded:', user ? { needsBootstrap: user.needsBootstrap } : 'null');

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
  };
}
