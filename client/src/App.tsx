import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/landing";
import CFODashboard from "@/pages/cfo-dashboard";
import OPSConsole from "@/pages/ops-console";
import AdminPanel from "@/pages/admin-panel";
import NotFound from "@/pages/not-found";
import BootstrapPage from "./pages/bootstrap";
import { useEffect } from "react";

function Router() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const [location, navigate] = useLocation();

  // If unauthenticated and trying to access any non-root route, redirect to landing with login modal
  useEffect(() => {
    if (!isLoading && !isAuthenticated && location !== "/") {
      navigate("/?login=true", { replace: true });
    }
  }, [isLoading, isAuthenticated, location, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-5 h-5 text-white animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <Switch>
      {!isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          {/* If user needs bootstrap, send them to the bootstrap page */}
          {user?.needsBootstrap ? (
            <Route path="/" component={BootstrapPage} />
          ) : (
            <>
              <Route
                path="/"
                component={() => {
                  console.log('Routing to:', user?.needsBootstrap ? 'BootstrapPage' : 'Dashboard based on role');
                  // Route based on user role from current company
                  const role = user?.currentCompany?.role || 'CFO'; // Default to CFO
                  switch (role) {
                    case 'CFO':
                      return <CFODashboard />;
                    case 'OPS':
                      return <OPSConsole />;
                    case 'ADMIN':
                      return <AdminPanel />;
                    default:
                      return <CFODashboard />;
                  }
                }}
              />
              <Route path="/bootstrap" component={BootstrapPage} />
              <Route path="/cfo" component={CFODashboard} />
              <Route path="/ops" component={OPSConsole} />
              <Route path="/admin" component={AdminPanel} />
            </>
          )}
        </>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
