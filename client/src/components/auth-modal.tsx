import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useLocation } from 'wouter';
import { X } from 'lucide-react';
import { queryClient } from '@/lib/queryClient';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState(''); // For sign-up
  const [taxNumber, setTaxNumber] = useState(''); // For sign-up
  const [regNumber, setRegNumber] = useState(''); // For sign-up
  const [companyEmail, setCompanyEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [, navigate] = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLogin) {
      // Login request
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok) {
        localStorage.setItem('token', data?.token); // Store token
        // Invalidate and refetch auth data to update UI
        queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        navigate('/');
      } else {
        alert(data?.message || `Login failed (${response.status})`);
      }
    } else {
      // Sign-up request
      if (password !== confirmPassword) {
        alert('Passwords do not match');
        return;
      }

      const response = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // user details
          email,
          password,
          firstName,
          lastName,
          username,
          // company details
          companyName,
          taxNumber,
          regNumber,
          companyEmail,
          contactPhone,
          address,
          // client form version for audit/debug
          formVersion: 'v1-full-signup'
        }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok) {
        alert('Sign-up successful, please log in');
        setIsLogin(true); // Switch to login tab
      } else {
        alert(data?.message || `Sign-up failed (${response.status})`);
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md" data-testid="auth-modal">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>
            {isLogin ? 'Sign In to CarbonSync' : 'Create Your Account'}
          </DialogTitle>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onClose}
            data-testid="button-close-modal"
          >
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>
        
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input 
                id="email" 
                type="email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                placeholder="Enter your email"
                data-testid="input-email"
              />
            </div>
            
            <div>
              <Label htmlFor="password">Password</Label>
              <Input 
                id="password" 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                placeholder="Enter your password"
                data-testid="input-password"
              />
            </div>
            
            {!isLogin && (
              <>
                <Separator />
                <div className="space-y-2">
                  <h3 className="text-sm font-medium">Company Information</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="companyName">Company Name *</Label>
                      <Input
                        id="companyName"
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="ACME Pty Ltd"
                        data-testid="input-company-name"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="regNumber">Registration Number</Label>
                      <Input
                        id="regNumber"
                        type="text"
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        placeholder="e.g. 2019/123456/07"
                        data-testid="input-reg-number"
                      />
                    </div>
                    <div>
                      <Label htmlFor="taxNumber">Tax Number *</Label>
                      <Input
                        id="taxNumber"
                        type="text"
                        value={taxNumber}
                        onChange={(e) => setTaxNumber(e.target.value)}
                        placeholder="VAT/Tax number"
                        data-testid="input-tax-number"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="contactPhone">Contact Phone</Label>
                      <Input
                        id="contactPhone"
                        type="tel"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="e.g. 082 000 0000"
                        data-testid="input-contact-phone"
                      />
                    </div>
                    <div>
                      <Label htmlFor="companyEmail">Company Email *</Label>
                      <Input
                        id="companyEmail"
                        type="email"
                        value={companyEmail}
                        onChange={(e) => setCompanyEmail(e.target.value)}
                        placeholder="finance@company.co.za"
                        data-testid="input-company-email"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="address">Address</Label>
                      <Input
                        id="address"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Street, City, Postal Code"
                        data-testid="input-address"
                      />
                    </div>
                  </div>
                </div>

                <Separator />
                <div className="space-y-2">
                  <h3 className="text-sm font-medium">User Information</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="firstName">First Name *</Label>
                      <Input
                        id="firstName"
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="First name"
                        data-testid="input-first-name"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="lastName">Last Name *</Label>
                      <Input
                        id="lastName"
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Last name"
                        data-testid="input-last-name"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="username">Username *</Label>
                      <Input
                        id="username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Choose a username"
                        data-testid="input-username"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Email Address *</Label>
                      <Input
                        id="userEmail"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.co.za"
                        data-testid="input-user-email"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="password">Password *</Label>
                      <Input
                        id="signupPassword"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a password"
                        data-testid="input-signup-password"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="confirmPassword">Confirm Password *</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        data-testid="input-confirm-password"
                        required
                      />
                    </div>
                  </div>
                </div>
              </>
            )}
            
            <Button 
              type="submit" 
              className="w-full"
              data-testid="button-email-submit"
            >
              {isLogin ? 'Sign In' : 'Create Account'}
            </Button>
          </form>
          
          <div className="text-center">
            <button 
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm text-primary hover:text-primary-dark"
              data-testid="button-toggle-mode"
            >
              {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </div>

          {isLogin && (
            <div className="text-center">
              <a href="#" className="text-sm text-gray-500 hover:text-gray-700">
                Forgot your password?
              </a>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
