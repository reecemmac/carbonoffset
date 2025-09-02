import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Leaf, ChevronDown, LogOut, Settings, User } from "lucide-react";

interface NavigationHeaderProps {
  user?: any;
  role?: string;
  companyName?: string;
  onShowAuth?: () => void;
}

export default function NavigationHeader({ user, role, companyName, onShowAuth }: NavigationHeaderProps) {
  const handleLogout = async () => {
    try {
      // Call the logout endpoint
      await fetch('/api/logout', { method: 'POST' });
      
      // Remove the token from localStorage
      localStorage.removeItem('token');
      
      // Reload the page to reset the auth state
      window.location.href = '/';
    } catch (error) {
      console.error('Logout error:', error);
      // Even if the API call fails, still remove the token and redirect
      localStorage.removeItem('token');
      window.location.href = '/';
    }
  };

  // Public header for non-authenticated users
  if (!user) {
    return (
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50" data-testid="header-public">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <a href="/" className="flex items-center" data-testid="link-home">
                  <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                    <Leaf className="w-5 h-5 text-white" />
                  </div>
                  <span className="ml-2 text-xl font-bold text-gray-900">CarbonSync</span>
                </a>
              </div>
              <nav className="hidden md:ml-10 md:flex md:space-x-8">
                <a href="#use-cases" className="text-gray-500 hover:text-gray-900 px-3 py-2 text-sm font-medium">
                  Features
                </a>
                <a href="#compliance" className="text-gray-500 hover:text-gray-900 px-3 py-2 text-sm font-medium">
                  COAS Integration
                </a>
                <a href="#pricing" className="text-gray-500 hover:text-gray-900 px-3 py-2 text-sm font-medium">
                  Pricing
                </a>
                <a href="#support" className="text-gray-500 hover:text-gray-900 px-3 py-2 text-sm font-medium">
                  Support
                </a>
              </nav>
            </div>
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                onClick={onShowAuth}
                data-testid="button-sign-in"
              >
                Sign In
              </Button>
              <Button 
                onClick={onShowAuth}
                data-testid="button-get-started"
              >
                Get Started
              </Button>
            </div>
          </div>
        </div>
      </header>
    );
  }

  // Authenticated header
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50" data-testid="header-authenticated">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <a href="/" className="flex items-center" data-testid="link-home-auth">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                  <Leaf className="w-5 h-5 text-white" />
                </div>
                <span className="ml-2 text-xl font-bold text-gray-900">CarbonSync</span>
              </a>
            </div>
            {role && (
              <div className="ml-4">
                <Badge 
                  className={
                    role === 'CFO' ? 'bg-blue-100 text-blue-800' :
                    role === 'OPS' ? 'bg-orange-100 text-orange-800' :
                    role === 'ADMIN' ? 'bg-purple-100 text-purple-800' :
                    'bg-gray-100 text-gray-800'
                  }
                  data-testid="badge-role"
                >
                  {role} Dashboard
                </Badge>
              </div>
            )}
          </div>
          
          <div className="flex items-center space-x-4">
            {companyName && (
              <span className="text-sm text-gray-600" data-testid="text-company-name">
                {companyName}
              </span>
            )}
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center space-x-2" data-testid="button-user-menu">
                  <div className="flex items-center space-x-2">
                    {user.profileImageUrl ? (
                      <img 
                        src={user.profileImageUrl} 
                        alt="Profile" 
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                        <User className="w-4 h-4 text-gray-600" />
                      </div>
                    )}
                    <span className="text-sm font-medium text-gray-700">
                      {user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : user.email}
                      {role && ` (${role})`}
                    </span>
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem data-testid="menu-profile">
                  <User className="w-4 h-4 mr-2" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="menu-settings">
                  <Settings className="w-4 h-4 mr-2" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} data-testid="menu-logout">
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
